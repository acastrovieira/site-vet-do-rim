// HOMOL-001, AC1–AC9 (artefatos da homologação da Reposição Eletrolítica), refeito na tarefa
// A-R1 com as regras da "Revisão clínica do dono após conferência das obras (2026-12-03)".
//
// Confere os 9 artefatos de `docs/clinical/eletrolitos/` e a vista `PARA-O-DONO.md`:
// existência e cabeçalhos; que nenhum campo `[PREENCHER — DONO]` foi preenchido por agente;
// que cada fonte tem exatamente o status que o dono declarou (só o potássio aparece como
// CONFERIDA, na forma que transcreve a declaração dele); que nenhum documento descreve regra
// revogada fora da seção "Regras revogadas (não vigentes)" do 01; o termo com as 7 ressalvas e
// as duas linhas PENDENTE; e o 04 × a fixture executável. Nenhum agente teve acesso às obras:
// o teste impede que o texto diga o contrário.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

import { TEXTOS_INTERFACE } from '../../src/lib/clinical/eletrolitos-apresentacao.ts'
import * as golden from './support/homologacao/eletrolitos.golden.ts'

const DOCS = resolve(import.meta.dirname, '../../../docs/clinical/eletrolitos')
const FIXTURE = resolve(import.meta.dirname, 'support/homologacao/eletrolitos.golden.ts')
const read = (file: string) => readFileSync(resolve(DOCS, file), 'utf8')

const MARCADOR = '[PREENCHER — DONO]'
const DATA = String.raw`\d{4}-\d{2}-\d{2}`
/** Marcação formal do dono (02): data + nome / CRMV. Agente não escreve esta forma. */
const MARCACAO_DO_DONO = new RegExp(`^CONFERIDA em ${DATA} \\(marcação do dono: [^/()]+ / [^/()]+\\)$`)

/** `ruleId`s vigentes (Dev Notes da HOMOL-001); o 01, o 02 e o 06 têm de listar exatamente estes. */
export const RULE_IDS = [
  'ELE-K-01', 'ELE-K-02', 'ELE-K-03', 'ELE-K-04', 'ELE-K-05', 'ELE-K-06', 'ELE-K-07', 'ELE-K-08',
  'ELE-HC-01', 'ELE-HC-02', 'ELE-HC-03', 'ELE-HC-04', 'ELE-HC-05',
  'ELE-CA-01', 'ELE-CA-02', 'ELE-CA-03', 'ELE-CA-04', 'ELE-CA-05', 'ELE-CA-06',
  'ELE-P-01', 'ELE-P-02', 'ELE-P-03', 'ELE-P-04', 'ELE-P-05',
  'ELE-GER-01', 'ELE-GER-02', 'ELE-GER-03', 'ELE-GER-04',
] as const

/**
 * Regras de TELA (não são saída do motor): o aviso fixo de responsabilidade (AC36). O ruleId fica no
 * componente, não no motor; a prova é a suíte da interface (todos os estados das 4 abas), não golden.
 */
export const RULE_IDS_TELA = ['ELE-GER-04'] as const

const ARTEFATOS: Record<string, readonly string[]> = {
  '01-especificacao-clinica.md': ['# 01 — Especificação clínica versionada', '`eletrolitos-1.1.0`', '**Estado:** `blocked`', '## 1. Escopo', '## 2. Regras (`ruleId`)', '## 3. Ordem das operações e comparação com o teto (D-T2)', '## 4. Arredondamento de apresentação', '## 5. Limites de entrada', '## 6. Inventário dos textos clínicos exibidos', '## 7. Regras revogadas (não vigentes)', '### 7.2 Delta em relação à linha de base antiga (AC14)', 'decisão de implementação do dono'],
  '02-registro-de-fontes.md': ['# 02 — Registro imutável de fontes', '`eletrolitos-fontes-PENDENTE`', '## Fontes vigentes (como declaradas pelo dono)', '## Notas, não fontes de regra', '## Uma entrada por regra', 'Nenhum agente teve acesso às obras', 'ISBN 978-1-4377-0654-3', 'não usado pelo sistema'],
  '03-matriz-inputs-regras-bloqueios.md': ['# 03 — Matriz de inputs', '## 1. Inputs por módulo', '## 2. Condições de `blocked`', '## 3. Avisos', 'ELE_SUSPENSO', 'ELE_ENTRADA_INVALIDA', 'ELE_K_HIPERCALEMIA', 'ELE_K_ACIMA_TETO', 'ELE_CA_DOSE_FORA_DA_FAIXA', 'ELE_CA_PRODUTO_PENDENTE', 'ELE_CA_PRODUTO_DESCONHECIDO', 'ELE_P_SEM_CALCULO_IV`', 'ELE_P_SEM_CALCULO_IV_ACIMA', '`kFluidoBaseMeqL`', '`baseExcessMeqL`', 'ELE_HC_BE_NAO_NEGATIVO', '`caIonizado`', '`especie`'],
  '04-golden-cases.md': ['# 04 — Golden cases', 'eletrolitos.golden.ts', '## Potássio', '## Bicarbonato', '## Cálcio', '## Fósforo IV', '## Entradas inválidas e limites', '**88 golden**'],
  '05-evidencias-suite.md': ['# 05 — Suíte automatizada e evidência', '## Suítes', '## Execuções'],
  '06-matriz-rastreabilidade.md': ['# 06 — Matriz de rastreabilidade', '## 1. fonte → regra → código → teste → interface', '## 2. Valor no motor × fonte declarada'],
  '07-parecer-lgpd.md': ['# 07 — Parecer de privacidade/LGPD', 'PostHogProvider.tsx', 'K⁺ do fluido-base', 'déficit de base', 'cálcio ionizado', 'envio nativo'],
  '08-termo-de-homologacao.md': ['# 08 — Termo de homologação', 'Status: ', '`eletrolitos-1.1.0`', '## 1. Escopo exato', '## 3. Ressalvas ao plano de revalidação', '## 4. Assinatura', 'Nome / CRMV'],
  '09-plano-monitoramento-rollback.md': ['# 09 — Plano de monitoramento', 'eletrolitos-state.ts', 'ELETROLITOS_ESTADO', 'ELE_SUSPENSO', '## 5. Log permitido'],
  'PARA-O-DONO.md': ['## 1. Casos de referência', '## 2. Textos da tela para aprovar', '## 3. Fontes: o que está conferido e o que falta', 'Valor no sistema × o que conferir na obra', '## 4. Perguntas em aberto', '## 5. O que assinar e onde'],
}

/** Linhas de tabela markdown cuja primeira célula casa com `firstCell`. */
function rows(markdown: string, firstCell: RegExp): string[][] {
  return markdown
    .split('\n')
    .filter((line) => line.startsWith('|'))
    .map((line) => line.slice(1, line.endsWith('|') ? -1 : undefined).split(/(?<!\\)\|/).map((cell) => cell.trim()))
    .filter((cells) => firstCell.test(cells[0]))
}

/** Seções `### título` de um markdown (até a próxima `##`/`###`). */
function subsecoes(markdown: string): Map<string, string> {
  const secoes = new Map<string, string>()
  for (const parte of markdown.split(/^### /m).slice(1)) secoes.set(parte.split('\n')[0].trim(), parte.split(/^## /m)[0])
  return secoes
}

test('AC1–AC9: os 9 artefatos e a vista do dono existem com os cabeçalhos exigidos', () => {
  for (const [file, required] of Object.entries(ARTEFATOS)) {
    assert.ok(existsSync(resolve(DOCS, file)), `${file} ausente`)
    const text = read(file)
    for (const piece of required) assert.ok(text.includes(piece), `${file}: falta "${piece}"`)
  }
})

test('nenhum documento afirma conferência nas obras feita por agente', () => {
  for (const file of Object.keys(ARTEFATOS)) {
    assert.doesNotMatch(read(file), /confere com (?:a |o )?(?:obra|DiBartola|BSAVA|Bryant|Compendium)|conferid[ao] por agente|agente conferiu/i, file)
  }
})

// ─── Regras revogadas (A-R1) ────────────────────────────────────────────────

/**
 * Marcas de regra revogada (AC "Onda A revisada"): só podem aparecer na seção
 * "## 7. Regras revogadas (não vigentes)" do 01.
 */
export const MARCAS_REVOGADAS: readonly [string, RegExp][] = [
  ['teto graduado 0,25', /0,25 mEq\/kg\/h/],
  ['teto graduado 0,15', /0,15 mEq\/kg\/h/],
  ['maxRate', /maxRate/],
  ['teto da faixa', /teto da faixa/i],
  ['alvo 14', /alvo\s+(?:padrão\s+)?(?:de\s+)?14\b|\b14 mEq\/L/i],
  ['HCO₃⁻ medido como entrada', /HCO₃⁻ medido/],
  ['fator 9,3 mg', /9,3 mg/],
  ['fator 27,2 mg', /27,2 mg/],
  ['faixa comum 0,1–3 mL/kg', /0,1\s*[–-]\s*3 mL\/kg/],
  ['diretriz australiana', /australian/i],
]

function semSecaoRevogada(file: string, text: string): string {
  if (file !== '01-especificacao-clinica.md') return text
  const [antes, depois] = text.split('## 7. Regras revogadas (não vigentes)')
  assert.ok(depois, '01 sem a seção "## 7. Regras revogadas (não vigentes)"')
  return antes + (depois.split(/^## /m).slice(1).map((s) => `## ${s}`).join(''))
}

/**
 * E5 (rodada final): o dono decidiu exibir o cálcio elementar e o mL de NaHCO₃ quando houver fonte
 * (respostas 7 e 8; dado PENDENTE DO DONO, `HOMOL-001.2`). Os fatores só podem ser citados como
 * pergunta pendente, na linha marcada "a conferir, não usado", na matriz (06) e na vista do dono.
 */
const PENDENTE_A_CONFERIR = 'a conferir, não usado'
const ARQUIVOS_COM_PERGUNTA_PENDENTE = ['06-matriz-rastreabilidade.md', 'PARA-O-DONO.md']

function semPerguntaPendente(file: string, text: string): string {
  if (!ARQUIVOS_COM_PERGUNTA_PENDENTE.includes(file)) return text
  return text
    .split('\n')
    .filter((linha) => !linha.includes(PENDENTE_A_CONFERIR))
    .join('\n')
}

test('A-R1: nenhum documento nem a fixture descreve regra revogada fora do 01 §7', () => {
  const textos: [string, string][] = Object.keys(ARTEFATOS).map((file) => [file, semPerguntaPendente(file, semSecaoRevogada(file, read(file)))])
  textos.push(['eletrolitos.golden.ts', readFileSync(FIXTURE, 'utf8')])
  const achados: string[] = []
  for (const [file, text] of textos) {
    for (const [nome, marca] of MARCAS_REVOGADAS) if (marca.test(text)) achados.push(`${file}: ${nome}`)
  }
  assert.deepEqual(achados, [])
  // A seção existe e registra cada revogação com data (o histórico não some).
  const secao = read('01-especificacao-clinica.md').split('## 7. Regras revogadas (não vigentes)')[1]
  for (const [nome, marca] of MARCAS_REVOGADAS.filter(([n]) => !n.startsWith('teto graduado 0,'))) {
    assert.match(secao, marca, `01 §7 não registra "${nome}"`)
  }
  assert.ok((secao.match(/2026-12-03/g) ?? []).length >= 5)
})

test('E5: os fatores 9,3/27,2 e "1 mEq/mL" só aparecem como pergunta pendente, nunca como valor usado', () => {
  for (const file of ARQUIVOS_COM_PERGUNTA_PENDENTE) {
    const linhas = read(file).split('\n').filter((linha) => linha.includes(PENDENTE_A_CONFERIR))
    assert.ok(linhas.length > 0, `${file}: sem a pergunta pendente dos fatores`)
    for (const linha of linhas) assert.match(linha, /HOMOL-001\.2/, `${file}: linha pendente sem HOMOL-001.2`)
  }
  const matriz = read('06-matriz-rastreabilidade.md')
  for (const id of ['HC4', 'CA5']) {
    const [cells] = rows(matriz, new RegExp(`^${id}$`))
    assert.ok(cells, `06 sem a linha ${id}`)
    assert.ok(cells[1].includes(PENDENTE_A_CONFERIR), `${id}: não marcada "${PENDENTE_A_CONFERIR}"`)
    assert.equal(cells[cells.length - 1], MARCADOR, `${id}: conferência preenchida por agente`)
  }
  // O motor e a apresentação não têm constante de conversão (AC15, AC37).
  for (const arquivo of ['src/lib/reposicao-eletrolitica-calculator.ts', 'src/lib/clinical/eletrolitos-apresentacao.ts']) {
    const codigo = readFileSync(resolve(import.meta.dirname, '../..', arquivo), 'utf8')
    assert.doesNotMatch(codigo, /9[.,]3\b|27[.,]2\b|8[.,]4\s*%/, arquivo)
  }
})

test('A-R1: a vazão máxima do fluido da tabela 5-2 só aparece no 02 e no 06, como dado não usado', () => {
  const vazao = /6 \/ 8 \/ 12 \/ 18 \/ 25|\|\s*< 2,0\s*\|\s*80\s*\|\s*6\s*\|/
  for (const file of Object.keys(ARTEFATOS)) {
    const text = read(file)
    if (file === '02-registro-de-fontes.md' || file === '06-matriz-rastreabilidade.md') {
      assert.match(text, vazao, file)
      assert.match(text, /não usad[ao] pelo sistema/, file)
    } else {
      assert.doesNotMatch(text, vazao, file)
    }
  }
})

// ─── 01 ─────────────────────────────────────────────────────────────────────

test('AC1: o 01 lista exatamente os ruleIds; textos antigos removidos; só o texto do dono nasce aprovado', () => {
  const spec = read('01-especificacao-clinica.md')
  assert.deepEqual(rows(spec, /^ELE-(?:K|HC|CA|P|GER)-\d{2}$/).map((cells) => cells[0]), [...RULE_IDS])

  const inventario = rows(spec, /^TXT-[A-Z]+-\d{2}$/)
  assert.ok(inventario.length >= 35, `inventário curto demais: ${inventario.length}`)
  const aprovados: string[] = []
  for (const cells of inventario) {
    const [id, texto, onde, estado] = cells
    assert.match(estado, new RegExp(`^(?:removido|proposta — PENDENTE|aprovado \\(texto do dono, ${DATA}\\))$`), `${id}: estado "${estado}"`)
    if (onde.startsWith('antigo')) assert.equal(estado, 'removido', `${id}: texto antigo sem fonte conferida sai (pergunta 9)`)
    if (texto.includes('**Novo')) assert.equal(estado, 'proposta — PENDENTE', `${id}: texto novo só com aprovação do dono`)
    if (estado.startsWith('aprovado')) aprovados.push(id)
  }
  // Único texto literal do dono (item 4 da revisão).
  assert.deepEqual(aprovados, ['TXT-P-03'])
  assert.ok(inventario.find((cells) => cells[0] === 'TXT-P-03')?.[1].includes(golden.MENSAGEM_DONO_FOSFORO_ACIMA))
  // Resposta 3 do dono: o volume do cálcio é exibido truncado em 2 casas (não é mais PENDENTE).
  assert.match(spec, /\| Ca²⁺ \| Volume \(mL\) \| \*\*2 casas fixas, truncado\*\*/)
})

// ─── 02 ─────────────────────────────────────────────────────────────────────

const CONFERENCIA_POR_FONTE: Record<string, string> = {
  K: 'CONFERIDA em 2026-12-03 (tabela 5-2, p. 107; declaração do dono transcrita em HOMOL-001, "Revisão clínica…", item 1)',
  HC: 'DECLARADA pelo dono; página PENDENTE',
  CA: 'PENDENTE',
  K8: 'PENDENTE',
  P: 'DECLARADA pelo dono ("esta conferência documenta as decisões clínicas acima"); marcação formal PENDENTE',
}
/** Regras com fonte bibliográfica declarada pelo dono (item 6 da revisão). */
const REGRA_FONTE: Record<string, keyof typeof CONFERENCIA_POR_FONTE> = {
  'ELE-K-01': 'K', 'ELE-K-02': 'K', 'ELE-K-03': 'K', 'ELE-K-08': 'K8',
  'ELE-HC-01': 'HC', 'ELE-HC-02': 'HC', 'ELE-HC-03': 'HC',
  'ELE-CA-03': 'CA', 'ELE-CA-04': 'CA',
  'ELE-P-01': 'P', 'ELE-P-02': 'P',
}
/** Campos que só o dono preenche, nunca a partir da declaração transcrita (plano §6). */
const CAMPOS_SO_DO_DONO = [
  'Data de acesso (ISO 8601)',
  'Identificador do artefato verificado ou checksum',
  'Aprovador (Clínico e Administrador) e data',
  'Próxima revisão',
] as const

test('AC2: uma entrada por ruleId, com o status de conferência exatamente como o dono declarou', () => {
  const registro = read('02-registro-de-fontes.md')
  const secoes = subsecoes(registro.split('## Uma entrada por regra')[1] ?? '')
  assert.deepEqual([...secoes.keys()], [...RULE_IDS])

  for (const [id, secao] of secoes) {
    const conferencia = secao.match(/^Conferência do dono: (.*)$/m)?.[1]
    assert.ok(conferencia, `${id}: sem linha "Conferência do dono"`)
    const campos = new Map(rows(secao, /.+/).map((cells) => [cells[0], cells[1]]))
    assert.equal(campos.get('sourceSetVersion'), '`eletrolitos-fontes-PENDENTE`', id)
    assert.equal(campos.get('Nota'), 'nenhum agente teve acesso às obras', id)
    const fonte = REGRA_FONTE[id]
    if (!fonte) {
      assert.equal(campos.get('sourceId'), 'não se aplica', id)
      assert.match(conferencia, /^não se aplica \(.+sem fonte bibliográfica\)$/, id)
      continue
    }
    const marcadoPeloDono = MARCACAO_DO_DONO.test(conferencia)
    assert.ok(conferencia === CONFERENCIA_POR_FONTE[fonte] || marcadoPeloDono, `${id}: conferência "${conferencia}" diferente do que o dono declarou`)
    if (!marcadoPeloDono) {
      for (const campo of CAMPOS_SO_DO_DONO) assert.equal(campos.get(campo), MARCADOR, `${id}: "${campo}" preenchido sem marcação do dono`)
      if (fonte === 'HC') assert.equal(campos.get('Página, seção ou tabela exata da regra'), MARCADOR, `${id}: página do Bryant só o dono informa`)
      if (fonte === 'CA') assert.equal(campos.get('URL primária ou identificador (ISBN, volume/número)'), MARCADOR, id)
    }
  }
})

test('AC2: notas não viram fonte; REFS do componente e a diretriz retirada não aparecem', () => {
  const registro = read('02-registro-de-fontes.md')
  for (const nome of ['Kogika', 'Dhupa', 'Schermerhorn', 'Hopper', 'Epstein']) assert.ok(!registro.includes(nome), nome)
  const notas = registro.split('## Notas, não fontes de regra')[1]?.split(/^## /m)[0] ?? ''
  for (const nota of [/cap\. 10, p\. 270/, /AAHA 2024, tabela 11/, /0,01 a 0,06 mmol\/kg\/h/, /Schenck/]) assert.match(notas, nota)
  const regras = registro.split('## Uma entrada por regra')[1] ?? ''
  for (const nota of [/AAHA/, /Schenck/, /p\. 270/]) assert.doesNotMatch(regras, nota)
})

// ─── 04 × fixture ───────────────────────────────────────────────────────────

const ASSINATURA = new RegExp(`^PENDENTE$|^.+ / .+ / ${DATA}$`)

test('AC4: 04 e a fixture têm os mesmos 88 casos, o mesmo estado de assinatura e os mesmos valores', () => {
  const doc = read('04-golden-cases.md')
  const linhas = rows(doc, /^ELE-G-[A-Z]\d{2}$/)
  assert.equal(golden.GOLDEN_IDS.length, 88)
  assert.deepEqual(
    [golden.GOLDEN_POTASSIO, golden.GOLDEN_BICARBONATO, golden.GOLDEN_CALCIO, golden.GOLDEN_FOSFORO, golden.GOLDEN_ENTRADAS_INVALIDAS].map((l) => l.length),
    [34, 10, 29, 8, 7],
  )
  assert.equal(new Set(golden.GOLDEN_IDS).size, golden.GOLDEN_IDS.length, 'ID repetido na fixture')
  assert.deepEqual(linhas.map((cells) => cells[0]), [...golden.GOLDEN_IDS])

  const porId = new Map(golden.GOLDEN_ASSINATURAS.map((caso) => [caso.id, caso.assinado]))
  const linhaPorId = new Map(linhas.map((cells) => [cells[0], cells]))
  for (const cells of linhas) {
    const assinatura = cells[cells.length - 1]
    assert.match(assinatura, ASSINATURA, `${cells[0]}: assinatura "${assinatura}"`)
    assert.equal(porId.get(cells[0]), assinatura !== 'PENDENTE', `${cells[0]}: fixture e 04 divergem na assinatura`)
  }
  // O 04 mostra o que a fixture (conferida pelo motor) espera: reasonCode ou textos exibidos.
  const casos = [...golden.GOLDEN_POTASSIO, ...golden.GOLDEN_BICARBONATO, ...golden.GOLDEN_CALCIO, ...golden.GOLDEN_FOSFORO]
  for (const caso of casos) {
    const linha = (linhaPorId.get(caso.id) ?? []).join(' | ')
    assert.ok(linha.includes(caso.regras.join(', ')), `${caso.id}: regras divergem`)
    if (caso.esperado.status === 'blocked') assert.ok(linha.includes(`\`${caso.esperado.reasonCode}\``), `${caso.id}: reasonCode`)
    else for (const valor of Object.values(caso.esperado.exibido)) assert.ok(linha.includes(String(valor)), `${caso.id}: falta "${valor}"`)
  }
})

test('AC4: todo ruleId (exceto o de estado, coberto pela suíte da homologação, e o de tela, coberto pela suíte da interface) tem golden case', () => {
  const listas = [golden.GOLDEN_POTASSIO, golden.GOLDEN_BICARBONATO, golden.GOLDEN_CALCIO, golden.GOLDEN_FOSFORO, golden.GOLDEN_ENTRADAS_INVALIDAS]
  const cobertas = new Set(listas.flatMap((lista) => lista.flatMap((caso) => [...caso.regras])))
  for (const id of RULE_IDS) if (id !== 'ELE-GER-03' && !(RULE_IDS_TELA as readonly string[]).includes(id)) assert.ok(cobertas.has(id), `${id} sem golden case`)
  for (const id of RULE_IDS_TELA) assert.ok(!cobertas.has(id), `${id} é regra de tela, não do motor`)
  for (const id of cobertas) assert.ok((RULE_IDS as readonly string[]).includes(id), `${id} na fixture não existe na especificação`)
})

// ─── ruleId × código (B5) ───────────────────────────────────────────────────

const MOTOR = resolve(import.meta.dirname, '../../src/lib/reposicao-eletrolitica-calculator.ts')
const COMPONENTE = resolve(import.meta.dirname, '../../src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx')

test('B5: ruleId × código: o motor cita exatamente os ruleIds vigentes; o 06 aponta arquivo:linha com o ruleId', async () => {
  const fonte = readFileSync(MOTOR, 'utf8')
  const linhasMotor = fonte.split('\n')
  const motor = (await import('../../src/lib/reposicao-eletrolitica-calculator.ts')) as Record<string, unknown>
  // ELE-P-* só existem no código a partir da Onda F (quando `calcularFosforoIV` existir).
  const fosforoNoCodigo = 'calcularFosforoIV' in motor
  const tela = RULE_IDS_TELA as readonly string[]
  const esperados = RULE_IDS.filter((id) => fosforoNoCodigo || !id.startsWith('ELE-P-'))
  const noCodigo = [...new Set(fonte.match(/ELE-(?:K|HC|CA|P|GER)-\d{2}/g) ?? [])].sort()
  assert.deepEqual(noCodigo, esperados.filter((id) => !tela.includes(id)).sort())
  const linhasComponente = readFileSync(COMPONENTE, 'utf8').split('\n')

  const [rastreio] = read('06-matriz-rastreabilidade.md').split('## 2. Valor no motor × fonte declarada')
  for (const cells of rows(rastreio, /^ELE-/)) {
    const [id, , , codigo] = cells
    if (!esperados.includes(id as (typeof RULE_IDS)[number])) {
      assert.equal(codigo, 'Onda F', `${id}: código antes da Onda F`)
      continue
    }
    if (tela.includes(id)) {
      const linhaTela = codigo.match(/^`ReposicaoEletroliticaCalculator\.tsx:(\d+)`$/)?.[1]
      assert.ok(linhaTela, `${id}: regra de tela sem arquivo:linha do componente ("${codigo}")`)
      assert.ok(linhasComponente[Number(linhaTela) - 1]?.includes(id), `${id}: a linha ${linhaTela} do componente não traz o ruleId`)
      continue
    }
    const linha = codigo.match(/^`reposicao-eletrolitica-calculator\.ts:(\d+)`$/)?.[1]
    assert.ok(linha, `${id}: coluna Código sem arquivo:linha ("${codigo}")`)
    assert.ok(linhasMotor[Number(linha) - 1]?.includes(id), `${id}: a linha ${linha} do motor não traz o ruleId`)
  }
})

// ─── 06 ─────────────────────────────────────────────────────────────────────

const TRANSCRICAO_POTASSIO = 'DONO (2026-12-03): conferida, tabela 5-2, p. 107'

test('AC6: a matriz traz todos os ruleIds e a tabela de conferência só com a transcrição do dono', () => {
  const matriz = read('06-matriz-rastreabilidade.md')
  const [rastreio, conferencia] = matriz.split('## 2. Valor no motor × fonte declarada')
  assert.ok(conferencia, 'seção 2 ausente')
  assert.deepEqual(rows(rastreio, /^ELE-/).map((cells) => cells[0]), [...RULE_IDS])

  const linhas = rows(conferencia, /^(?:K|HC|CA|P)\d+$/)
  assert.deepEqual(linhas.map((cells) => cells[0]), ['K1', 'K2', 'K3', 'K4', 'K5', 'K6', 'K7', 'HC1', 'HC2', 'HC3', 'HC4', 'CA1', 'CA2', 'CA3', 'CA4', 'CA5', 'P1', 'P2', 'P3', 'P4'])
  const marcacao = new RegExp(`^DONO \\(${DATA}\\): .+ \\(marcação do dono: [^/()]+ / [^/()]+\\)$`)
  for (const cells of linhas) {
    const resultado = cells[cells.length - 1]
    const transcricaoPermitida = ['K1', 'K2', 'K3', 'K4'].includes(cells[0]) && resultado === TRANSCRICAO_POTASSIO
    assert.ok(resultado === MARCADOR || transcricaoPermitida || marcacao.test(resultado), `${cells[0]}: "${resultado}" não é do dono`)
  }
  assert.match(conferencia, /80 \/ 60 \/ 40 \/ 28 \/ 20 mEq\/L \(= 20 \/ 15 \/ 10 \/ 7 \/ 5 mEq por 250 mL/)
  assert.match(conferencia, /2,56 mEq\/mL e 10% = 1,34 mEq\/mL.+\*\*sem fonte declarada\*\*/)
})

// ─── 08 ─────────────────────────────────────────────────────────────────────

const ACEITA_RESPOSTA_17 = 'sim (resposta 17 do dono, 2026-12-03, "Aceito todas")'

test('AC8: termo aguardando assinatura, com as 7 ressalvas aceitas pela resposta 17 e as duas linhas PENDENTE', () => {
  const termo = read('08-termo-de-homologacao.md')
  const status = termo.match(/^Status: (.*)$/m)?.[1]
  assert.ok(status === 'AGUARDANDO ASSINATURA' || status === 'ASSINADO', `status "${status}"`)
  if (status === 'AGUARDANDO ASSINATURA') {
    assert.match(termo, /^- conferência pessoal das fontes: PENDENTE$/m)
    assert.match(termo, /^- verificação da implementação do potássio e dos limites no código pelo dono: PENDENTE$/m)
  }
  const ressalvas = rows(termo, /^[1-9]$/)
  assert.deepEqual(ressalvas.map((cells) => cells[0]), ['1', '2', '3', '4', '5', '6', '7'])
  for (const cells of ressalvas) {
    // "Aceita" transcreve a resposta 17 do dono ("Aceito todas"); a justificativa é só do dono.
    if (status === 'AGUARDANDO ASSINATURA') assert.deepEqual(cells.slice(2), [ACEITA_RESPOSTA_17, MARCADOR], `ressalva ${cells[0]}: só o dono justifica antes da assinatura`)
  }
  for (const decidido of ['resposta 13 do dono', 'VetOnlyGate', 'resposta 14 do dono', 'resposta 15 do dono', 'TXT-GER-08', 'Módulos liberados (AC37)']) {
    assert.ok(termo.includes(decidido), `termo sem "${decidido}"`)
  }
  for (const arquivo of ['eletrolitos-apresentacao.ts', 'eletrolitos-state.ts', 'decimal-exato.ts']) assert.match(termo, new RegExp(`\\| \`web/src/lib/clinical/${arquivo.replace('.', '\\.')}\` \\|`), arquivo)
  assert.match(ressalvas[6][1], /tabela 5-2 inclui 5,0 na faixa 3,6–5,0; a P1 bloqueia 5,0/)
  assert.match(termo, /\*\*Exclui:\*\* magnésio; fósforo 0,045 mmol\/kg\/h \("grave"\); cálcio elementar; reposição subsequente de cálcio; opções de reajuste do potássio;.*Fluidoterapia; Dieta renal\./)
})

// ─── PARA-O-DONO ────────────────────────────────────────────────────────────

test('PARA-O-DONO: as 9 perguntas abertas (o que vale até a resposta e o que destrava), o aviso de responsabilidade e os golden por grupo', () => {
  const vista = read('PARA-O-DONO.md')
  const perguntas = (vista.split('## 4. Perguntas em aberto')[1] ?? '').split(/^## /m)[0]
  const itens = perguntas.split('\n').filter((linha) => /^\d+\. \*\*/.test(linha))
  assert.deepEqual(itens.map((linha) => Number(linha.split('.')[0])), Array.from({ length: 9 }, (_, i) => i + 1))
  for (const linha of itens) {
    assert.match(linha, /\(Até lá: .+\)/, linha)
    assert.match(linha, /\*Destrava:\* .+/, linha)
  }
  for (const grupo of ['### Potássio', '### Bicarbonato', '### Cálcio', '### Fósforo IV', '### Entradas inválidas']) assert.ok(vista.includes(grupo), grupo)
  assert.ok(vista.includes(golden.MENSAGEM_DONO_FOSFORO_ACIMA))
  // O aviso de responsabilidade aparece em destaque, com o texto exato da proposta (AC36).
  const textos = (vista.split('## 2. Textos da tela para aprovar')[1] ?? '').split(/^## /m)[0]
  assert.ok(textos.includes(`> "${TEXTOS_INTERFACE['TXT-GER-08']}"`), 'aviso de responsabilidade fora do destaque ou diferente da apresentação')
  assert.match(vista, /São 88 casos: potássio 34, bicarbonato 10, cálcio 29, fósforo 8, entradas inválidas 7\./)
})
