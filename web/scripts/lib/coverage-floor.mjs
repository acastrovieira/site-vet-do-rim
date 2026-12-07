// Verificador do piso de cobertura (ITER-004, AC3; regra do @qa em
// docs/qa/estrategia-de-testes-e-cobertura.md, seções 3.3 a 3.6).
//
// - O piso vem só de tests/coverage-floor.json (sem variável de ambiente).
// - "linhasEscopoInteiro": arquivos .ts/.tsx do escopo ausentes do lcov entram
//   no denominador com todas as linhas físicas descobertas (0%).
// - "branches"/"funcoes": só sobre os arquivos carregados (o Node não mede
//   arquivo não carregado). null = só relatório.
// - Escopo sem nenhum registro no lcov é violação (glob quebrado ou relatório vazio).
import { readdirSync, readFileSync } from 'node:fs'
import { join, matchesGlob, relative, sep } from 'node:path'
import { isDeepStrictEqual } from 'node:util'

const SOURCE_EXTENSIONS = ['.ts', '.tsx']
const SCOPE_METRICS = ['linhasEscopoInteiro', 'branches', 'funcoes']
const FILE_METRICS = ['linhas', 'branches', 'funcoes']

function toPosix(path) {
  return path.split(sep).join('/')
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function isThreshold(value) {
  return value === null || (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100)
}

/** Lança Error com a lista de problemas se a configuração for inválida. */
export function validateCoverageFloorConfig(config) {
  const problems = []
  if (!isPlainObject(config)) throw new Error('configuração de piso deve ser um objeto')
  if (config.schema !== 1) problems.push('schema deve ser 1')
  if (!['provisorio', 'final'].includes(config.fase)) problems.push('fase deve ser "provisorio" ou "final"')
  if (typeof config.lcov !== 'string' || config.lcov.length === 0) problems.push('lcov deve ser um caminho')
  if (!isPlainObject(config.escopos) || Object.keys(config.escopos).length === 0) {
    problems.push('escopos deve ter ao menos um escopo')
  } else {
    for (const [scope, rule] of Object.entries(config.escopos)) {
      if (!isPlainObject(rule)) {
        problems.push(`escopo ${scope} deve ser objeto`)
        continue
      }
      for (const metric of SCOPE_METRICS) {
        if (!(metric in rule) || !isThreshold(rule[metric])) {
          problems.push(`escopo ${scope}: ${metric} deve ser número entre 0 e 100 ou null`)
        }
      }
      if ('exigirTodosCarregados' in rule && typeof rule.exigirTodosCarregados !== 'boolean') {
        problems.push(`escopo ${scope}: exigirTodosCarregados deve ser booleano`)
      }
      if (!Array.isArray(rule.excluir ?? [])) {
        problems.push(`escopo ${scope}: excluir deve ser lista`)
      } else {
        for (const [index, item] of (rule.excluir ?? []).entries()) {
          if (!isPlainObject(item) || typeof item.glob !== 'string' || !item.glob) {
            problems.push(`escopo ${scope}: excluir[${index}].glob obrigatório`)
          }
          if (!isPlainObject(item) || typeof item.motivo !== 'string' || !item.motivo.trim()) {
            problems.push(`escopo ${scope}: excluir[${index}].motivo obrigatório`)
          }
        }
      }
    }
  }
  if (config.porArquivo !== undefined) {
    if (!isPlainObject(config.porArquivo)) {
      problems.push('porArquivo deve ser objeto')
    } else {
      for (const [file, rule] of Object.entries(config.porArquivo)) {
        if (!isPlainObject(rule)) {
          problems.push(`porArquivo ${file} deve ser objeto`)
          continue
        }
        for (const metric of FILE_METRICS) {
          if (!(metric in rule) || !isThreshold(rule[metric])) {
            problems.push(`porArquivo ${file}: ${metric} deve ser número entre 0 e 100 ou null`)
          }
        }
      }
    }
  }
  if (!Array.isArray(config.historico) || config.historico.length === 0) {
    problems.push('historico deve ter ao menos uma entrada')
  }
  if (problems.length > 0) throw new Error(`configuração de piso inválida: ${problems.join('; ')}`)
  return config
}

/** Par (F, H) do registro de maior H; empate pelo maior F. Não depende da ordem. */
function pickLargestHit(group, found, hit) {
  let best = group[0].record
  for (const { record } of group) {
    if (record[hit] > best[hit] || (record[hit] === best[hit] && record[found] > best[found])) best = record
  }
  return [best[found], best[hit]]
}

/**
 * Junta os registros repetidos do mesmo arquivo (REL-FIX-013): linhas pela união
 * de DA (executada se acerto > 0 em algum registro); funções e, à parte, ramos
 * pelo par do registro de maior H. FN, FNDA e BRDA não são lidos.
 */
function mergeRepeatedRecords(file, group) {
  const union = new Map()
  for (const { record, lines } of group) {
    if (lines.size !== record.LF) {
      throw new Error(
        `lcov: ${file} tem registros repetidos e um deles traz ${lines.size} linhas DA para LF ${record.LF}; não dá para juntar as linhas`,
      )
    }
    for (const [line, hits] of lines) union.set(line, Math.max(union.get(line) ?? 0, hits))
  }
  const [FNF, FNH] = pickLargestHit(group, 'FNF', 'FNH')
  const [BRF, BRH] = pickLargestHit(group, 'BRF', 'BRH')
  const LH = [...union.values()].filter((hits) => hits > 0).length
  return { file, LF: union.size, LH, BRF, BRH, FNF, FNH }
}

/**
 * Interpreta lcov (SF/LF/LH/BRF/BRH/FNF/FNH) em Map caminho-relativo → totais.
 * Registro único vale pelos totais; registros repetidos do mesmo arquivo são
 * juntados por mergeRepeatedRecords (resultado independente da ordem).
 */
export function parseLcov(text, webRoot) {
  const groups = new Map()
  let current = null
  let lines = null
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (line.startsWith('SF:')) {
      const source = line.slice(3)
      const rel = toPosix(source.startsWith('/') || /^[A-Za-z]:[\\/]/.test(source) ? relative(webRoot, source) : source)
      current = { file: rel, LF: 0, LH: 0, BRF: 0, BRH: 0, FNF: 0, FNH: 0 }
      lines = new Map()
    } else if (line === 'end_of_record') {
      if (current) {
        const group = groups.get(current.file) ?? []
        group.push({ record: current, lines })
        groups.set(current.file, group)
      }
      current = null
    } else if (current) {
      const match = /^(LF|LH|BRF|BRH|FNF|FNH):(\d+)$/.exec(line)
      if (match) current[match[1]] = Number(match[2])
      const daLine = /^DA:(\d+),(\d+)/.exec(line)
      if (daLine) lines.set(Number(daLine[1]), Math.max(lines.get(Number(daLine[1])) ?? 0, Number(daLine[2])))
    }
  }
  const records = new Map()
  for (const [file, group] of groups) {
    records.set(file, group.length === 1 ? group[0].record : mergeRepeatedRecords(file, group))
  }
  return records
}

/** Número de linhas físicas como o Node conta no lcov (equivale a `wc -l` com \n final). */
export function physicalLineCount(content) {
  if (content.length === 0) return 0
  const lines = content.split('\n')
  if (lines[lines.length - 1] === '') lines.pop()
  return lines.length
}

function listSourceFiles(webRoot) {
  const out = []
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (entry.isFile() && SOURCE_EXTENSIONS.some((ext) => entry.name.endsWith(ext))) {
        out.push(toPosix(relative(webRoot, full)))
      }
    }
  }
  walk(join(webRoot, 'src'))
  return out.sort()
}

function percent(hit, found) {
  return found === 0 ? null : (hit / found) * 100
}

function formatPercent(value) {
  return value === null ? 'n/a' : `${value.toFixed(2)}%`
}

/**
 * Medida na mensagem de violação (REL-FIX-020): duas casas e, quando duas casas
 * empatariam com o piso, as casas necessárias (até 12) para ficar estritamente
 * abaixo dele; depois disso, o número exato. Só formata: o veredito é `value < floor`.
 */
function formatBelowFloor(value, floor) {
  if (value === null) return 'n/a'
  for (let digits = 2; digits <= 12; digits += 1) {
    const text = value.toFixed(digits)
    if (Number(text) < floor) return `${text}%`
  }
  return `${String(value)}%`
}

/** Piso como fração exata [num, den] do decimal de String(floor), inclusive `7e-8` (REL-FIX-024, D2). */
function floorAsFraction(floor) {
  const [, integer, fraction = '', exponent = '0'] = /^(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/.exec(String(floor))
  const scale = Number(exponent) - fraction.length
  const digits = BigInt(integer + fraction)
  return scale >= 0 ? [digits * 10n ** BigInt(scale), 1n] : [digits, 10n ** BigInt(-scale)]
}

/**
 * Veredito exato (REL-FIX-024): reprova se e só se hit * 100 < piso * found, em BigInt.
 * Recusa (Error de texto fixo, sem número do lcov) contagem fora do inteiro seguro (D3)
 * e o caso em que o exato reprova mas o double `value` não fica abaixo do piso (D4).
 */
function isBelowFloor(hit, found, floor, value, label) {
  const refusal = `piso de cobertura: contagem do lcov grande demais para comparar com exatidão (${label})`
  if (!Number.isSafeInteger(hit) || !Number.isSafeInteger(found)) throw new Error(refusal)
  const [num, den] = floorAsFraction(floor)
  const below = BigInt(hit) * 100n * den < num * BigInt(found)
  if (below && !(value < floor)) throw new Error(refusal)
  return below
}

function formatFloor(value) {
  return value === null || value === undefined ? 'só relatório' : `${value}%`
}

/**
 * Avalia o lcov contra a configuração. Não lê variável de ambiente.
 * Devolve { ok, violations, scopes, files, total }.
 */
export function evaluateCoverage({ config, lcovRecords, webRoot }) {
  validateCoverageFloorConfig(config)
  const read = (file) => readFileSync(join(webRoot, file), 'utf8')
  const sourceFiles = listSourceFiles(webRoot)
  const violations = []
  const scopes = []

  for (const [scope, rule] of Object.entries(config.escopos)) {
    const excludes = (rule.excluir ?? []).map((item) => item.glob)
    const inScope = sourceFiles.filter(
      (file) => matchesGlob(file, scope) && !excludes.some((glob) => matchesGlob(file, glob)),
    )
    const loaded = inScope.filter((file) => lcovRecords.has(file))
    const notLoaded = inScope.filter((file) => !lcovRecords.has(file))
    const sum = { LF: 0, LH: 0, BRF: 0, BRH: 0, FNF: 0, FNH: 0 }
    for (const file of loaded) {
      const record = lcovRecords.get(file)
      for (const key of Object.keys(sum)) sum[key] += record[key]
    }
    const notLoadedLines = notLoaded.reduce((acc, file) => acc + physicalLineCount(read(file)), 0)
    const measured = {
      linhasEscopoInteiro: percent(sum.LH, sum.LF + notLoadedLines),
      linhasCarregados: percent(sum.LH, sum.LF),
      branches: percent(sum.BRH, sum.BRF),
      funcoes: percent(sum.FNH, sum.FNF),
    }
    const summary = {
      scope,
      filesInScope: inScope.length,
      filesLoaded: loaded.length,
      notLoaded,
      measured,
      floor: { linhasEscopoInteiro: rule.linhasEscopoInteiro, branches: rule.branches, funcoes: rule.funcoes },
      counts: { ...sum, notLoadedLines },
    }
    scopes.push(summary)

    if (loaded.length === 0) {
      violations.push(`${scope}: nenhum registro no lcov (relatório vazio ou glob quebrado)`)
      continue
    }
    for (const metric of SCOPE_METRICS) {
      const floor = rule[metric]
      if (floor === null) continue
      const value = measured[metric]
      const [hit, found] = { linhasEscopoInteiro: [sum.LH, sum.LF + notLoadedLines], branches: [sum.BRH, sum.BRF], funcoes: [sum.FNH, sum.FNF] }[metric]
      if (value === null || isBelowFloor(hit, found, floor, value, `${scope}: ${metric}`)) {
        violations.push(`${scope}: ${metric} ${formatBelowFloor(value, floor)} abaixo do piso ${floor}%`)
      }
    }
    if (rule.exigirTodosCarregados) {
      for (const file of inScope) {
        const record = lcovRecords.get(file)
        if (!record || record.FNH === 0) {
          violations.push(`${scope}: ${file} sem nenhuma função executada (exigirTodosCarregados)`)
        }
      }
    }
  }

  const files = []
  for (const [file, rule] of Object.entries(config.porArquivo ?? {})) {
    const record = lcovRecords.get(file)
    const pending = !record && Boolean(rule.aPartirDe)
    const measured = record
      ? { linhas: percent(record.LH, record.LF), branches: percent(record.BRH, record.BRF), funcoes: percent(record.FNH, record.FNF) }
      : { linhas: null, branches: null, funcoes: null }
    files.push({ file, measured, floor: rule, pending })
    if (pending) continue
    if (!record) {
      violations.push(`${file}: arquivo com piso próprio não carregado por nenhum teste`)
      continue
    }
    for (const metric of FILE_METRICS) {
      const floor = rule[metric]
      if (floor === null) continue
      const value = measured[metric]
      // Sem branches/funções no arquivo não há o que exigir (denominador zero).
      if (value === null) continue
      const [hit, found] = { linhas: [record.LH, record.LF], branches: [record.BRH, record.BRF], funcoes: [record.FNH, record.FNF] }[metric]
      if (isBelowFloor(hit, found, floor, value, `${file}: ${metric}`)) {
        violations.push(`${file}: ${metric} ${formatBelowFloor(value, floor)} abaixo do piso ${floor}%`)
      }
    }
  }

  const srcAll = sourceFiles.filter((file) => matchesGlob(file, 'src/**'))
  const total = { LF: 0, LH: 0, notLoadedLines: 0, loaded: 0, files: srcAll.length }
  for (const file of srcAll) {
    const record = lcovRecords.get(file)
    if (record) {
      total.LF += record.LF
      total.LH += record.LH
      total.loaded += 1
    } else {
      total.notLoadedLines += physicalLineCount(read(file))
    }
  }
  total.linhasEscopoInteiro = percent(total.LH, total.LF + total.notLoadedLines)

  return { ok: violations.length === 0, violations, scopes, files, total }
}

/** Tabela em Markdown (serve ao terminal e ao GITHUB_STEP_SUMMARY). Só caminhos e percentuais. */
export function formatCoverageReport(result, config) {
  const lines = []
  lines.push(`### Cobertura de testes unitários (piso ${config.fase}, fonte: tests/coverage-floor.json)`)
  lines.push('')
  lines.push('| Escopo | Arquivos carregados | Linhas (escopo inteiro) | Piso | Branches | Piso | Funções | Piso |')
  lines.push('|---|---:|---:|---:|---:|---:|---:|---:|')
  for (const scope of result.scopes) {
    lines.push(
      `| \`${scope.scope}\` | ${scope.filesLoaded}/${scope.filesInScope} | ${formatPercent(scope.measured.linhasEscopoInteiro)} | ${formatFloor(scope.floor.linhasEscopoInteiro)} | ${formatPercent(scope.measured.branches)} | ${formatFloor(scope.floor.branches)} | ${formatPercent(scope.measured.funcoes)} | ${formatFloor(scope.floor.funcoes)} |`,
    )
  }
  lines.push(
    `| \`src/**\` (total, só relatório) | ${result.total.loaded}/${result.total.files} | ${formatPercent(result.total.linhasEscopoInteiro)} | só relatório | | | | |`,
  )
  if (result.files.length > 0) {
    lines.push('')
    lines.push('| Arquivo com piso próprio | Linhas | Piso | Branches | Piso | Funções | Piso | Situação |')
    lines.push('|---|---:|---:|---:|---:|---:|---:|---|')
    for (const file of result.files) {
      const status = file.pending ? `pendente (a partir de ${file.floor.aPartirDe})` : 'exigido'
      lines.push(
        `| \`${file.file}\` | ${formatPercent(file.measured.linhas)} | ${formatFloor(file.floor.linhas)} | ${formatPercent(file.measured.branches)} | ${formatFloor(file.floor.branches)} | ${formatPercent(file.measured.funcoes)} | ${formatFloor(file.floor.funcoes)} | ${status} |`,
      )
    }
  }
  lines.push('')
  if (result.ok) {
    lines.push('**Piso de cobertura: OK.**')
  } else {
    lines.push('**Piso de cobertura: FALHOU.**')
    lines.push('')
    for (const violation of result.violations) lines.push(`- ${violation}`)
  }
  return `${lines.join('\n')}\n`
}

const HISTORY_METRICS = [...SCOPE_METRICS]

/**
 * Catraca (seção 3.5): cada entrada de `historico` traz `valores`; nenhum valor
 * cai sem `motivoBaixa`, e os valores atuais são iguais aos da última entrada.
 * Devolve a lista de problemas (vazia = ok).
 */
export function checkCoverageFloorHistory(config) {
  const problems = []
  const history = config.historico ?? []
  const snapshot = (escopos) =>
    Object.fromEntries(
      Object.entries(escopos).map(([scope, rule]) => [
        scope,
        Object.fromEntries(HISTORY_METRICS.map((metric) => [metric, rule[metric] ?? null])),
      ]),
    )
  for (const [index, entry] of history.entries()) {
    if (!isPlainObject(entry) || !isPlainObject(entry.valores)) {
      problems.push(`historico[${index}] sem valores`)
      continue
    }
    for (const field of ['data', 'story', 'por', 'fase', 'motivo']) {
      if (typeof entry[field] !== 'string' || !entry[field].trim()) problems.push(`historico[${index}].${field} obrigatório`)
    }
    if (index === 0) continue
    const previous = history[index - 1]?.valores ?? {}
    for (const [scope, metrics] of Object.entries(entry.valores)) {
      for (const metric of HISTORY_METRICS) {
        const before = previous[scope]?.[metric]
        const after = metrics?.[metric]
        if (typeof before === 'number' && (after === null || after === undefined || after < before)) {
          if (typeof entry.motivoBaixa !== 'string' || !entry.motivoBaixa.trim()) {
            problems.push(`historico[${index}]: ${scope} ${metric} caiu de ${before} sem motivoBaixa`)
          }
        }
      }
    }
    for (const scope of Object.keys(previous)) {
      if (!(scope in entry.valores) && (typeof entry.motivoBaixa !== 'string' || !entry.motivoBaixa.trim())) {
        problems.push(`historico[${index}]: escopo ${scope} removido sem motivoBaixa`)
      }
    }
  }
  const last = history[history.length - 1]
  if (last && isPlainObject(last.valores) && isPlainObject(config.escopos)) {
    if (!isDeepStrictEqual(snapshot(config.escopos), last.valores)) {
      problems.push('valores atuais de escopos diferem da última entrada de historico')
    }
    if (last.fase !== config.fase) problems.push('fase atual difere da última entrada de historico')
  }
  return problems
}
