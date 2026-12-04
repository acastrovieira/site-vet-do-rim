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
  'ELE-K-01', 'ELE-K-02', 'ELE-K-03', 'ELE-K-04', 'ELE-K-05', 'ELE-K-06', 'ELE-K-07', 'ELE-K-08', 'ELE-K-09', 'ELE-K-10',
  'ELE-HC-01', 'ELE-HC-02', 'ELE-HC-03', 'ELE-HC-04', 'ELE-HC-05', 'ELE-HC-06', 'ELE-HC-07',
  'ELE-CA-01', 'ELE-CA-02', 'ELE-CA-03', 'ELE-CA-04', 'ELE-CA-05', 'ELE-CA-06', 'ELE-CA-07', 'ELE-CA-08',
  'ELE-P-01', 'ELE-P-02', 'ELE-P-03', 'ELE-P-04', 'ELE-P-05', 'ELE-P-06', 'ELE-P-07', 'ELE-P-08',
  'ELE-GER-01', 'ELE-GER-02', 'ELE-GER-03', 'ELE-GER-04', 'ELE-GER-05',
] as const

/** `ruleId`s novos da `HOMOL-001.2` (motor `eletrolitos-1.2.0`): só nos golden candidatos. */
export const RULE_IDS_1_2 = [
  'ELE-K-09', 'ELE-K-10', 'ELE-HC-06', 'ELE-HC-07', 'ELE-CA-07', 'ELE-CA-08', 'ELE-P-06', 'ELE-P-07', 'ELE-P-08', 'ELE-GER-05',
] as const

/**
 * Regras de TELA (não são saída do motor): o aviso fixo de responsabilidade (AC36). O ruleId fica no
 * componente, não no motor; a prova é a suíte da interface (todos os estados das 4 abas), não golden.
 */
export const RULE_IDS_TELA = ['ELE-GER-04'] as const

/**
 * Regras que não estão no motor (HOMOL-001.2): o catálogo de soluções-base (ELE-K-09) só PREENCHE o
 * campo do K⁺ do fluido-base (o motor recebe só o número) e as faixas com confirmação (ELE-GER-05)
 * são do leitor do formulário (o motor não as conhece). O 06 aponta `arquivo:linha` no arquivo dela.
 */
export const RULE_IDS_FORA_DO_MOTOR: Readonly<Record<string, string>> = {
  'ELE-GER-04': 'src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx',
  'ELE-K-09': 'src/lib/clinical/eletrolitos-produtos.ts',
  'ELE-GER-05': 'src/lib/forms/eletrolitos-form.ts',
}

const ARTEFATOS: Record<string, readonly string[]> = {
  '01-especificacao-clinica.md': ['# 01 — Especificação clínica versionada', '`eletrolitos-1.2.2`', '**Estado:** `blocked`', '## 1. Escopo', '## 2. Regras (`ruleId`)', '## 3. Ordem das operações e comparação com o teto (D-T2)', '## 4. Arredondamento de apresentação', '## 5. Limites de entrada', '## 6. Inventário dos textos clínicos exibidos', '## 7. Regras revogadas (não vigentes)', '### 7.2 Delta em relação à linha de base antiga (AC14)', 'decisão de implementação do dono'],
  '02-registro-de-fontes.md': ['# 02 — Registro imutável de fontes', '`eletrolitos-fontes-PENDENTE`', '## Fontes vigentes (como declaradas pelo dono)', '## Notas, não fontes de regra', '## Uma entrada por regra', 'Nenhum agente teve acesso às obras', 'ISBN 978-1-4377-0654-3', 'não usado pelo sistema'],
  '03-matriz-inputs-regras-bloqueios.md': ['# 03 — Matriz de inputs', '## 1. Inputs por módulo', '## 2. Condições de `blocked`', '## 3. Avisos', 'ELE_SUSPENSO', 'ELE_ENTRADA_INVALIDA', 'ELE_K_HIPERCALEMIA', 'ELE_K_ACIMA_TETO', 'ELE_CA_DOSE_FORA_DA_FAIXA', 'ELE_CA_PRODUTO_PENDENTE', 'ELE_CA_PRODUTO_DESCONHECIDO', 'ELE_P_SEM_CALCULO_IV`', 'ELE_P_SEM_CALCULO_IV_ACIMA', '`kFluidoBaseMeqL`', '`baseExcessMeqL`', 'ELE_HC_BE_NAO_NEGATIVO', '`caIonizado`', '`especie`'],
  '04-golden-cases.md': ['# 04 — Golden cases', 'eletrolitos.golden.ts', '## Potássio', '## Bicarbonato', '## Cálcio', '## Fósforo IV', '## Entradas inválidas e limites', '**88 golden**', '## Candidatos da `HOMOL-001.2` (não assinados)', '**70 candidatos**'],
  '05-evidencias-suite.md': ['# 05 — Suíte automatizada e evidência', '## Suítes', '## Execuções'],
  '06-matriz-rastreabilidade.md': ['# 06 — Matriz de rastreabilidade', '## 1. fonte → regra → código → teste → interface', '## 2. Valor no motor × fonte declarada'],
  '07-parecer-lgpd.md': ['# 07 — Parecer de privacidade/LGPD', 'PostHogProvider.tsx', 'K⁺ do fluido-base', 'déficit de base', 'cálcio ionizado', 'envio nativo'],
  '08-termo-de-homologacao.md': ['# 08 — Termo de homologação', 'Status: ', '`eletrolitos-1.2.2`', '## 1. Escopo exato', '## 3. Ressalvas ao plano de revalidação', '## 4. Assinatura', 'Nome / CRMV'],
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
 * "## 7. Regras revogadas (não vigentes)" do 01. O fator 9,3 mg/mL do gluconato saiu desta lista na
 * `HOMOL-001.2`: voltou a ser valor vigente (ELE-CA-07, material §3) e só entra com a linha de fonte
 * no 06 (teste E5). O 27,2 do cloreto continua aqui: segue fora (pergunta 1).
 */
export const MARCAS_REVOGADAS: readonly [string, RegExp][] = [
  ['teto graduado 0,25', /0,25 mEq\/kg\/h/],
  ['teto graduado 0,15', /0,15 mEq\/kg\/h/],
  ['maxRate', /maxRate/],
  ['teto da faixa', /teto da faixa/i],
  ['alvo 14', /alvo\s+(?:padrão\s+)?(?:de\s+)?14\b|\b14 mEq\/L/i],
  ['HCO₃⁻ medido como entrada', /HCO₃⁻ medido/],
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
 * E5 (rodada final) e AC18 b da `HOMOL-001.2`: o 27,2 mg/mL do cloreto e o Plasma-Lyte 148 por marca
 * seguem fora (referência incompleta, pergunta 1): só aparecem como pergunta pendente, na linha marcada
 * "a conferir, não usado", na matriz (06) e na vista do dono. As constantes que o dono trouxe no material
 * de 2026-12-03 só são aceitas com a linha de fonte no 06 (na forma "DECLARADA…", conferência só do
 * dono) e no catálogo versionado da `eletrolitos-1.2.0`; motor, leitor, apresentação e componente não
 * têm literal numérico delas.
 */
const PENDENTE_A_CONFERIR = 'a conferir, não usado'
const ARQUIVOS_COM_PERGUNTA_PENDENTE = ['06-matriz-rastreabilidade.md', 'PARA-O-DONO.md']
const DECLARADA_1_2 = 'DECLARADA pelo dono (respostas de 2026-12-03); marcação formal PENDENTE'
const CATALOGO = resolve(import.meta.dirname, '../../src/lib/clinical/eletrolitos-produtos.ts')

/** Linha do 06 §2 → o que ela tem de dizer → o literal que o catálogo tem de conter. */
export const CONSTANTES_1_2: readonly (readonly [string, RegExp, string])[] = [
  ['K8', /Cloreto de sódio 0,9% \(Fresenius Kabi Brasil\): 0 mEq\/L/, "rotulo: 'Cloreto de sódio 0,9% (Fresenius Kabi Brasil)', kMeqL: 0,"],
  ['K9', /Glicose 5% em água \(Fresenius Kabi Brasil\): 0 mEq\/L/, "rotulo: 'Glicose 5% em água (Fresenius Kabi Brasil)', kMeqL: 0,"],
  ['K10', /Glicofisiológica, glicose 5% \+ NaCl 0,9% \(Fresenius Kabi Brasil\): 0 mEq\/L/, "rotulo: 'Glicofisiológica, glicose 5% + NaCl 0,9% (Fresenius Kabi Brasil)', kMeqL: 0,"],
  ['K11', /Ringer simples \(Fresenius Kabi Brasil\): 4,0 mEq\/L/, "rotulo: 'Ringer simples (Fresenius Kabi Brasil)', kMeqL: 4.0,"],
  ['K12', /Ringer com lactato \(Fresenius Kabi Brasil\): 4,0 mEq\/L/, "rotulo: 'Ringer com lactato (Fresenius Kabi Brasil)', kMeqL: 4.0,"],
  ['HC4', /NaHCO₃ 8,4% = 1 mEq\/mL/, 'export const NAHCO3_8_4_MEQ_POR_ML = 1\n'],
  ['CA5', /9,3 mg de Ca elementar\/mL/, '{ gluconato_10: 9.3 }'],
  ['P5', /1,1 mmol de fosfato\/mL/, 'fosfatoMmolPorMl: 1.1,'],
  ['P6', /2 mEq de K⁺\/mL/, 'potassioMeqPorMl: 2,'],
  ['FX1', /BE −30 a \+30 mEq\/L, no Abbott i-STAT CG8\+/, "baseExcess: { min: -30, max: 30,"],
  ['FX2', /0,25 a 2,50 mmol\/L, no i-STAT CG8\+/, 'caIonizado: { min: 0.25, max: 2.5,'],
  ['FX3', /0,2 a 16,1 mg\/dL, no IDEXX Catalyst Dx/, 'fosforoSerico: { min: 0.2, max: 16.1,'],
  // FX4 (K⁺ do fluido-base 0 a 5 mEq/L) saiu das constantes vigentes na `eletrolitos-1.2.2` (revogação 3):
  // a linha continua no 06 marcada revogada, e o catálogo NÃO pode tê-la (teste "AC12 (1.2.2)" abaixo).
]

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
  assert.ok((secao.match(/2026-12-04/g) ?? []).length >= 3, '01 §7 sem as revogações da HOMOL-001.2')
})

test('E5 / AC18 b: 27,2 e Plasma-Lyte só como pergunta pendente; constantes da 1.2.0 só com linha de fonte no 06', () => {
  for (const file of ARQUIVOS_COM_PERGUNTA_PENDENTE) {
    const linhas = read(file).split('\n').filter((linha) => linha.includes(PENDENTE_A_CONFERIR))
    assert.ok(linhas.length > 0, `${file}: sem a pergunta pendente`)
    for (const linha of linhas) assert.match(linha, /HOMOL-001\.2/, `${file}: linha pendente sem HOMOL-001.2`)
  }
  const [, conferencia] = read('06-matriz-rastreabilidade.md').split('## 2. Valor no motor × fonte declarada')
  for (const id of ['CA6', 'K13']) {
    const [cells] = rows(conferencia, new RegExp(`^${id}$`))
    assert.ok(cells, `06 sem a linha ${id}`)
    assert.ok(cells[1].includes(PENDENTE_A_CONFERIR), `${id}: não marcada "${PENDENTE_A_CONFERIR}"`)
    assert.equal(cells[cells.length - 1], MARCADOR, `${id}: conferência preenchida por agente`)
  }
  assert.match(rows(conferencia, /^CA6$/)[0][1], /27,2 mg/)
  assert.match(rows(conferencia, /^K13$/)[0][1], /Plasma-Lyte 148/)

  const catalogo = readFileSync(CATALOGO, 'utf8')
  assert.match(catalogo, /eletrolitos-1\.2\.0/, 'catálogo sem a versão nova')
  for (const [id, valor, literal] of CONSTANTES_1_2) {
    const [cells] = rows(conferencia, new RegExp(`^${id}$`))
    assert.ok(cells, `06 sem a linha de fonte ${id}`)
    assert.match(cells[1], valor, `${id}: valor da linha`)
    assert.match(cells[1], /`eletrolitos-produtos\.ts`, motor `eletrolitos-1\.2\.0`/, `${id}: sem o arquivo e a versão`)
    assert.equal(cells[3], DECLARADA_1_2, `${id}: status diferente do declarado pelo dono`)
    assert.equal(cells[cells.length - 1], MARCADOR, `${id}: conferência preenchida por agente`)
    assert.ok(catalogo.includes(literal), `${id}: catálogo sem "${literal}"`)
  }
  // Nenhuma das constantes como literal fora do catálogo; 27,2 e Plasma-Lyte em nenhum código.
  for (const arquivo of ['src/lib/reposicao-eletrolitica-calculator.ts', 'src/lib/clinical/eletrolitos-apresentacao.ts', 'src/lib/forms/eletrolitos-form.ts', 'src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx']) {
    const codigo = readFileSync(resolve(import.meta.dirname, '../..', arquivo), 'utf8')
    assert.doesNotMatch(codigo, /(?<![\d.])(?:9\.3|1\.1|27\.2)(?![\d.])|27,2\b|Plasma-Lyte/, arquivo)
  }
  assert.doesNotMatch(catalogo, /27[.,]2\b|Plasma-Lyte 148'|kMeqL: 5/, 'catálogo com valor de referência incompleta')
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
    assert.match(estado, new RegExp(`^(?:removido|proposta — PENDENTE|aprovado \\(texto do dono, ${DATA}\\)|revogado \\(decisão do dono, ${DATA}\\))$`), `${id}: estado "${estado}"`)
    if (onde.startsWith('antigo')) assert.equal(estado, 'removido', `${id}: texto antigo sem fonte conferida sai (pergunta 9)`)
    if (texto.includes('**Novo')) assert.equal(estado, 'proposta — PENDENTE', `${id}: texto novo só com aprovação do dono`)
    if (estado.startsWith('aprovado')) aprovados.push(id)
  }
  // Textos literais do dono: item 4 da revisão (TXT-P-03) e o tempo de infusão do BSAVA (TXT-CA-12,
  // HOMOL-001.2, AC23). Revogado só o TXT-CA-07 (revogação 2 da HOMOL-001.2).
  assert.deepEqual(aprovados, ['TXT-CA-12', 'TXT-P-03'])
  // Revogados: TXT-CA-07 (revogação 2) e, na `eletrolitos-1.2.2`, TXT-GER-11 (revogação 3).
  assert.deepEqual(inventario.filter((cells) => cells[3].startsWith('revogado')).map((cells) => cells[0]), ['TXT-CA-07', 'TXT-GER-11'])
  assert.ok(inventario.find((cells) => cells[0] === 'TXT-CA-12')?.[1].includes(TEXTOS_INTERFACE['TXT-CA-12']))
  assert.ok(inventario.find((cells) => cells[0] === 'TXT-P-03')?.[1].includes(golden.MENSAGEM_DONO_FOSFORO_ACIMA))
  // Resposta 3 do dono: o volume do cálcio é exibido truncado em 2 casas (não é mais PENDENTE).
  assert.match(spec, /\| Ca²⁺ \| Volume \(mL\) \| \*\*2 casas fixas, truncado\*\*/)
})

// ─── 02 ─────────────────────────────────────────────────────────────────────

const CONFERENCIA_POR_FONTE: Record<string, string> = {
  K: 'CONFERIDA em 2026-12-03 (tabela 5-2, p. 107; declaração do dono transcrita em HOMOL-001, "Revisão clínica…", item 1)',
  /** Bryant: referência por capítulo e seção aceita pelo dono em 2026-12-04 ("2 perfeito"); página exata não exigida. */
  HC: 'DECLARADA pelo dono; referência por capítulo e seção aceita pelo dono (2026-12-04); marcação formal PENDENTE',
  CA: 'PENDENTE',
  /** Compendium: conferência DECLARADA pelo dono em 2026-12-04 (material, item 4); CONFERIDA só com a assinatura. */
  P: 'DECLARADA pelo dono ("esta conferência documenta as decisões clínicas acima"; 2026-12-04: "conferi o artigo Hypophosphatemia e a Figura 2 da p. 908"); marcação formal PENDENTE',
  /** HOMOL-001.2, AC14: fontes do material do dono de 2026-12-03 (adotado na resposta 1 aos pontos). */
  D12: 'DECLARADA pelo dono (respostas de 2026-12-03); marcação formal PENDENTE',
}
/** Regras com fonte bibliográfica declarada pelo dono (item 6 da revisão). */
const REGRA_FONTE: Record<string, keyof typeof CONFERENCIA_POR_FONTE> = {
  // ELE-K-08 (aviso de 60 mEq/L) NÃO tem fonte: material de 2026-12-04, item 5 (DOC-ELE-09).
  'ELE-K-01': 'K', 'ELE-K-02': 'K', 'ELE-K-03': 'K',
  'ELE-HC-01': 'HC', 'ELE-HC-02': 'HC', 'ELE-HC-03': 'HC',
  'ELE-CA-03': 'CA', 'ELE-CA-04': 'CA',
  'ELE-P-01': 'P', 'ELE-P-02': 'P',
  'ELE-K-09': 'D12', 'ELE-HC-06': 'D12', 'ELE-CA-07': 'D12', 'ELE-CA-08': 'D12', 'ELE-P-06': 'D12', 'ELE-P-07': 'D12', 'ELE-GER-05': 'D12',
}
/** Identificadores que o material do dono (§7) traz; fora deles, o campo é só do dono. */
const ISBN_DO_MATERIAL: Record<string, string> = {
  HC: 'ISBN 978-0-8138-0586-3 (material do dono de 2026-12-03, §7)',
  CA: 'ISBN 978-1-910443-70-5 (material do dono de 2026-12-03, §7, "conforme o expediente do exemplar consultado")',
}
/**
 * Bryant: capítulo e seção do material de 2026-12-04 (item 1), aceitos pelo dono em 2026-12-04 ("2 perfeito");
 * a página exata deixou de ser pendência. Só este campo perdeu o marcador; os demais campos do dono continuam.
 */
const PAGINA_BRYANT_DO_MATERIAL = 'seção Shock do cap. 30, pp. 301–312 da edição impressa de 2010 (material de 2026-12-04, item 1); referência por capítulo e seção aceita pelo dono (2026-12-04); página exata não exigida'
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
      if (fonte === 'HC') assert.equal(campos.get('Página, seção ou tabela exata da regra'), PAGINA_BRYANT_DO_MATERIAL, `${id}: página exata do Bryant só o dono informa`)
      if (fonte === 'CA' || fonte === 'HC') assert.ok([MARCADOR, ISBN_DO_MATERIAL[fonte]].includes(campos.get('URL primária ou identificador (ISBN, volume/número)') ?? ''), `${id}: identificador fora do material`)
    }
  }
})

test('DOC-ELE-09 e decisões do dono de 2026-12-04: aviso de 60 mEq/L como decisão clínica do dono, sem fonte; Bryant sem a página do arquivo digital; KCl com a referência do material; só os dois e-mails do dono', () => {
  const registro = read('02-registro-de-fontes.md')
  const k08 = subsecoes(registro.split('## Uma entrada por regra')[1] ?? '').get('ELE-K-08') ?? ''
  // Resposta do dono "1 a" (2026-12-04): decisão clínica dele, com o texto atual, sem fonte bibliográfica.
  assert.match(k08, /decisão clínica do dono \(2026-12-04, resposta "1 a"\)/)
  assert.doesNotMatch(k08, /p\. 107|DIBARTOLA|DiBartola SP|pendente de aprovação clínica/)
  // Nenhum documento apoia o aviso na p. 107 nem o chama de fundamentado ou de pendente; todos o registram como decisão clínica do dono.
  for (const file of ['01-especificacao-clinica.md', '03-matriz-inputs-regras-bloqueios.md', '06-matriz-rastreabilidade.md', '08-termo-de-homologacao.md']) {
    const linhas = read(file).split('\n').filter((linha) => /ELE-K-08|TXT-K-11|ELE_K_AVISO_CONCENTRACAO|aviso de concentração sempre/.test(linha))
    assert.ok(linhas.length > 0, file)
    for (const linha of linhas) assert.doesNotMatch(linha, /p\. 107|fundamento informado|pendente de aprovação clínica/, `${file}: ${linha.slice(0, 60)}`)
    assert.ok(linhas.some((linha) => /[Dd]ecisão clínica do dono \(2026-12-04, resposta "1 a"\)/.test(linha)), `${file}: aviso de 60 sem "decisão clínica do dono (2026-12-04, resposta "1 a")"`)
  }
  // O texto do aviso no motor não mudou (o dono o aprovou como decisão clínica dele, com este texto).
  assert.equal(TEXTOS_INTERFACE['TXT-K-11'], 'Concentração final de K⁺ acima de 60 mEq/L: risco de dor e lesão venosa em acesso periférico.')
  // "p. 553" (cópia digital repaginada) saiu de todos os documentos; a página exata segue em aberto.
  for (const file of Object.keys(ARTEFATOS)) assert.doesNotMatch(read(file), /p\. 553|página 553/, file)
  assert.match(registro, /Manual para Preparo e Administração de Medicamentos Intravenosos, Serviço de Farmácia do HUPE\/UERJ, 1ª edição, 2023, entrada 4\.48, p\. 69/)
  assert.match(registro, /"bula Farmarin reproduzida pelo Consulta Remédios", seção Composição \(versão vigente em canal oficial não confirmada\)/)
  // Compendium: declarado, nunca CONFERIDA escrito por agente (a marca só vem com a assinatura).
  for (const file of ['02-registro-de-fontes.md', '06-matriz-rastreabilidade.md', 'PARA-O-DONO.md']) {
    for (const linha of read(file).split('\n').filter((l) => /Hypophosphatemia|Compendium|VISSERTHOOFT/.test(l))) assert.doesNotMatch(linha, /CONFERIDA em/, `${file}: ${linha.slice(0, 60)}`)
  }
  // Canal de suporte: EXATAMENTE os dois endereços do dono (o público do rodapé e o de suporte que ele
  // informou em 2026-12-04); qualquer outro e-mail nos documentos falha. O arranjo entre os dois é do dono.
  const EMAILS_DO_DONO = ['contato@vetdorim.com.br', 'anderflowlabs@gmail.com']
  for (const file of Object.keys(ARTEFATOS)) {
    for (const email of read(file).match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g) ?? []) assert.ok(EMAILS_DO_DONO.includes(email), `${file}: e-mail ${email}`)
  }
  const plano = read('09-plano-monitoramento-rollback.md')
  assert.match(plano, /^- Canal público de suporte \(por onde a queixa chega\): contato@vetdorim\.com\.br/m)
  assert.match(plano, /^- E-mail de suporte informado pelo dono \(2026-12-04, literal: "o e-mail do suport e anderflowlabs@gmail\.com"\): anderflowlabs@gmail\.com\./m)
  assert.match(plano, /^- Arranjo entre os dois endereços \(qual aparece ao usuário e qual recebe o incidente\): \[PREENCHER — DONO\]$/m)
  assert.match(plano, /^- Responsável de plantão: \[PREENCHER — DONO\]$/m)
  for (const email of EMAILS_DO_DONO) assert.ok(read('08-termo-de-homologacao.md').includes(email), `08 sem ${email}`)
  assert.match(read('09-plano-monitoramento-rollback.md'), /^- Função de quem responde: \[PREENCHER — DONO\]$/m)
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

const CANDIDATOS_1_2 = '## Candidatos da `HOMOL-001.2` (não assinados)'

test('AC4: 04 e a fixture têm os mesmos 88 casos, o mesmo estado de assinatura e os mesmos valores', () => {
  const doc = read('04-golden-cases.md').split(CANDIDATOS_1_2)[0]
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
  // HOMOL-001.2 (AC7): os 6 `ok` do bicarbonato mostram também o mL da faixa e do total.
  for (const caso of golden.GOLDEN_BICARBONATO) {
    if (caso.esperado.status !== 'ok') continue
    const linha = (linhaPorId.get(caso.id) ?? []).join(' | ')
    const ml = caso.esperado.exibidoMl
    assert.ok(linha.includes(`faixa **${ml.dose25Ml} a ${ml.dose50Ml} mL**, total **${ml.totalMl} mL**`), `${caso.id}: mL do NaHCO₃`)
  }
})

test('AC16 (HOMOL-001.2): 04 e a fixture têm os mesmos 70 candidatos (63 da 1.2.0 e 7 da 1.2.1), não assinados, com as mesmas regras e o mesmo esperado', () => {
  const secao = read('04-golden-cases.md').split(CANDIDATOS_1_2)[1]
  assert.ok(secao, '04 sem a seção dos candidatos')
  const linhas = rows(secao, /^ELE-G-[A-Z]{1,2}\d{2}$/)
  const candidatos = golden.GOLDEN_CANDIDATOS_1_2
  assert.equal(candidatos.length, 70)
  assert.equal(new Set(candidatos.map((c) => c.id)).size, 70, 'ID repetido nos candidatos')
  assert.deepEqual(linhas.map((cells) => cells[0]), candidatos.map((c) => c.id))
  for (const caso of candidatos) {
    const [, entrada, esperado, regras, origem, bloqueadoPor, assinatura] = linhas.find((cells) => cells[0] === caso.id) ?? []
    assert.equal(entrada, caso.entrada, `${caso.id}: entrada`)
    assert.equal(esperado, caso.esperado.join('; '), `${caso.id}: esperado`)
    assert.equal(regras, caso.regras.join(', '), `${caso.id}: regras`)
    assert.equal(origem, caso.origem, `${caso.id}: origem`)
    assert.equal(bloqueadoPor, caso.bloqueadoPor ?? '—', `${caso.id}: bloqueado por`)
    assert.equal(caso.assinado, false, `${caso.id}: candidato assinado`)
    assert.equal(assinatura, 'PENDENTE', `${caso.id}: assinatura`)
  }
})

test('AC4: todo ruleId (exceto o de estado, coberto pela suíte da homologação, e o de tela, coberto pela suíte da interface) tem golden case', () => {
  const listas = [golden.GOLDEN_POTASSIO, golden.GOLDEN_BICARBONATO, golden.GOLDEN_CALCIO, golden.GOLDEN_FOSFORO, golden.GOLDEN_ENTRADAS_INVALIDAS, golden.GOLDEN_CANDIDATOS_1_2]
  const cobertas = new Set(listas.flatMap((lista) => lista.flatMap((caso) => [...caso.regras])))
  // Os ruleIds novos da 1.2.0 têm candidato (AC16).
  const candidatas = new Set(golden.GOLDEN_CANDIDATOS_1_2.flatMap((caso) => [...caso.regras]))
  for (const id of RULE_IDS_1_2) assert.ok(candidatas.has(id), `${id} sem golden candidato`)
  for (const id of RULE_IDS) if (id !== 'ELE-GER-03' && !(RULE_IDS_TELA as readonly string[]).includes(id)) assert.ok(cobertas.has(id), `${id} sem golden case`)
  for (const id of RULE_IDS_TELA) assert.ok(!cobertas.has(id), `${id} é regra de tela, não do motor`)
  for (const id of cobertas) assert.ok((RULE_IDS as readonly string[]).includes(id), `${id} na fixture não existe na especificação`)
})

// ─── ruleId × código (B5) ───────────────────────────────────────────────────

const MOTOR = resolve(import.meta.dirname, '../../src/lib/reposicao-eletrolitica-calculator.ts')

test('B5: ruleId × código: o motor cita exatamente os ruleIds vigentes; o 06 aponta arquivo:linha com o ruleId', async () => {
  const fonte = readFileSync(MOTOR, 'utf8')
  const linhasMotor = fonte.split('\n')
  const motor = (await import('../../src/lib/reposicao-eletrolitica-calculator.ts')) as Record<string, unknown>
  // ELE-P-* só existem no código a partir da Onda F (quando `calcularFosforoIV` existir).
  const fosforoNoCodigo = 'calcularFosforoIV' in motor
  const esperados = RULE_IDS.filter((id) => fosforoNoCodigo || !id.startsWith('ELE-P-'))
  const foraDoMotor = Object.keys(RULE_IDS_FORA_DO_MOTOR)
  // A regra de tela (ELE-GER-04) continua entre as que ficam fora do motor.
  for (const id of RULE_IDS_TELA) assert.ok(foraDoMotor.includes(id), `${id}: regra de tela sem arquivo próprio`)
  const noCodigo = [...new Set(fonte.match(/ELE-(?:K|HC|CA|P|GER)-\d{2}/g) ?? [])].sort()
  assert.deepEqual(noCodigo, esperados.filter((id) => !foraDoMotor.includes(id)).sort())
  for (const [id, arquivo] of Object.entries(RULE_IDS_FORA_DO_MOTOR)) {
    assert.ok(readFileSync(resolve(import.meta.dirname, '../..', arquivo), 'utf8').includes(id), `${id} ausente de ${arquivo}`)
  }

  const [rastreio] = read('06-matriz-rastreabilidade.md').split('## 2. Valor no motor × fonte declarada')
  for (const cells of rows(rastreio, /^ELE-/)) {
    const [id, , , codigo] = cells
    if (!esperados.includes(id as (typeof RULE_IDS)[number])) {
      assert.equal(codigo, 'Onda F', `${id}: código antes da Onda F`)
      continue
    }
    const arquivo = RULE_IDS_FORA_DO_MOTOR[id]
    if (arquivo) {
      const nome = arquivo.split('/').at(-1) ?? ''
      const linhaFora = codigo.match(new RegExp(`^\`${nome.replace(/\./g, '\\.')}:(\\d+)\`$`))?.[1]
      assert.ok(linhaFora, `${id}: sem arquivo:linha de ${nome} ("${codigo}")`)
      const linhas = readFileSync(resolve(import.meta.dirname, '../..', arquivo), 'utf8').split('\n')
      assert.ok(linhas[Number(linhaFora) - 1]?.includes(id), `${id}: a linha ${linhaFora} de ${nome} não traz o ruleId`)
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

  const linhas = rows(conferencia, /^(?:K|HC|CA|P|FX)\d+$/)
  // HOMOL-001.2 (AC14): uma linha por valor novo (K8–K14, HC4–HC6, CA5–CA7, P5–P7, FX1–FX4).
  assert.deepEqual(linhas.map((cells) => cells[0]), [
    'K1', 'K2', 'K3', 'K4', 'K5', 'K6', 'K7', 'K8', 'K9', 'K10', 'K11', 'K12', 'K13', 'K14',
    'HC1', 'HC2', 'HC3', 'HC4', 'HC5', 'HC6', 'CA1', 'CA2', 'CA3', 'CA4', 'CA5', 'CA6', 'CA7',
    'P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'FX1', 'FX2', 'FX3', 'FX4',
  ])
  const marcacao = new RegExp(`^DONO \\(${DATA}\\): .+ \\(marcação do dono: [^/()]+ / [^/()]+\\)$`)
  for (const cells of linhas) {
    const resultado = cells[cells.length - 1]
    const transcricaoPermitida = ['K1', 'K2', 'K3', 'K4'].includes(cells[0]) && resultado === TRANSCRICAO_POTASSIO
    assert.ok(resultado === MARCADOR || transcricaoPermitida || marcacao.test(resultado), `${cells[0]}: "${resultado}" não é do dono`)
  }
  assert.match(conferencia, /80 \/ 60 \/ 40 \/ 28 \/ 20 mEq\/L \(= 20 \/ 15 \/ 10 \/ 7 \/ 5 mEq por 250 mL/)
  // HOMOL-001.2 (AC14) e material de 2026-12-04 (itens 2 e 3): o KCl com a referência literal do dono.
  assert.match(conferencia, /2,56 mEq\/mL e 10% = 1,34 mEq\/mL.+1,34: Manual para Preparo e Administração de Medicamentos Intravenosos, Serviço de Farmácia do HUPE\/UERJ, 1ª edição, 2023, entrada 4\.48, p\. 69; 2,56: "bula Farmarin reproduzida pelo Consulta Remédios", seção Composição \(versão vigente em canal oficial não confirmada\)/)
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
  for (const arquivo of ['eletrolitos-apresentacao.ts', 'eletrolitos-state.ts', 'decimal-exato.ts', 'eletrolitos-produtos.ts']) assert.match(termo, new RegExp(`\\| \`web/src/lib/clinical/${arquivo.replace('.', '\\.')}\` \\|`), arquivo)
  assert.match(ressalvas[6][1], /tabela 5-2 inclui 5,0 na faixa 3,6–5,0; a P1 bloqueia 5,0/)
  // HOMOL-001.2: o cálcio elementar do gluconato entrou; ficam fora o do cloreto e o Plasma-Lyte (pergunta 1).
  assert.match(termo, /\*\*Exclui:\*\* magnésio; fósforo 0,045 mmol\/kg\/h \("grave"\); cálcio elementar do cloreto de cálcio 10% e Plasma-Lyte 148 \(referência incompleta, pergunta 1 da `HOMOL-001\.2`\); reposição subsequente de cálcio; opções de reajuste do potássio;.*qualquer regra de diluição.*Fluidoterapia; Dieta renal\./)
  assert.match(termo, /assinatura continua PENDENTE/)
})

// ─── PARA-O-DONO ────────────────────────────────────────────────────────────

test('PARA-O-DONO: as 9 perguntas renumeradas em 2026-12-04 (aviso de 60, página do Bryant e limite do fluido-base respondidos; 4 = confirmar a 1.2.2), a diferença 1.2.1 → 1.2.2 no topo, o aviso de responsabilidade e os golden por grupo', () => {
  const vista = read('PARA-O-DONO.md')
  const perguntas = (vista.split('## 4. Perguntas em aberto')[1] ?? '').split(/^## /m)[0]
  const itens = perguntas.split('\n').filter((linha) => /^\d+\. \*\*/.test(linha))
  assert.deepEqual(itens.map((linha) => Number(linha.split('.')[0])), Array.from({ length: 9 }, (_, i) => i + 1))
  // Ordem da seção "Perguntas abertas ao dono" da story HOMOL-001.2 (1 a 7), mais as duas que continuam da HOMOL-001.
  const titulos = ['Cálcio elementar do cloreto e Plasma-Lyte 148', 'Referência completa das fontes novas', 'Suporte e plantão', 'Confirmar a versão 1.2.2', 'Decisões de desenho para confirmar ou trocar', 'Bicarbonato: mEq com 1 casa e mL com 2 casas para baixo', 'Dados formais da assinatura', 'Textos antigos', 'Fontes que faltam da primeira rodada']
  titulos.forEach((titulo, i) => assert.ok(itens[i].startsWith(`${i + 1}. **${titulo}`), `pergunta ${i + 1}: "${itens[i].slice(0, 60)}"`))
  assert.match(itens[2], /anderflowlabs@gmail\.com.+contato@vetdorim\.com\.br.+Qual dos dois aparece ao usuário e qual recebe/)
  // Respondidas não voltam à lista: diluente 0, p. 107 e aprovação do aviso de 60, página do Bryant, Compendium, KCl, limite do fluido-base.
  assert.doesNotMatch(itens.join('\n'), /diluente 0|p\. 107|Aviso de 60|aviso de 60|Bryant|Compendium|HUPE|Farmarin, |KCl\)|limite do K⁺ do fluido-base|0 a 5/)
  // Topo: a diferença 1.2.1 → 1.2.2 em destaque, antes da seção 1, terminando no pedido de confirmação.
  const topo = vista.split('## 1. Casos de referência')[0]
  const quadro = topo.split('\n').filter((linha) => linha.startsWith('>')).join('\n')
  assert.match(quadro, /`eletrolitos-1\.2\.2`/)
  assert.match(quadro, /"Aprovado o texto por mim e assinado os casos"/)
  assert.match(quadro, /"Não precisa de limite do k do fluido base só colocar qual o tipo de fluido e mostrar qto tem de potássio nela"/)
  for (const item of [/1\. \*\*K⁺ do fluido-base sem faixa de conferência\.\*\*/, /2\. \*\*Sai da tela o texto\*\*/, /3\. \*\*Caso F08/, /4\. \*\*Só registro, nada muda na tela:\*\*/, /\*\*Não muda:\*\* os 88 casos, os outros 68 casos novos/]) assert.match(quadro, item)
  assert.match(quadro.trim().split('\n').at(-1) ?? '', /^> \*\*O que preciso do senhor:\*\* responder \*\*"confirmo a 1\.2\.2"\*\* \(pergunta 4\)/)
  assert.match(vista, /Há ainda \*\*70 casos novos para assinar\*\*/)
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

// ─── HOMOL-001.2, `eletrolitos-1.2.2` (revogação 3; AC12, AC14, AC22) ──────────

test('AC12/AC14 (1.2.2): FX4 e a parte do K⁺ do fluido-base em SRC-ELE-GER-FAIXAS-APARELHOS ficam marcadas revogadas, sem apagar; TXT-GER-11 revogado no 01; nenhuma faixa do fluido-base no catálogo', () => {
  const [, conferencia] = read('06-matriz-rastreabilidade.md').split('## 2. Valor no motor × fonte declarada')
  const [fx4] = rows(conferencia, /^FX4$/)
  assert.ok(fx4, '06 sem a linha FX4 (o histórico não é apagado)')
  assert.match(fx4[1], /^\*\*Revogada \(decisão do dono, 2026-12-04; revogação 3 da `HOMOL-001\.2`, `eletrolitos-1\.2\.2`\): não vigente, sem constante no código\.\*\*/)
  assert.equal(fx4[3], 'revogada (decisão do dono, 2026-12-04)')
  assert.equal(fx4[fx4.length - 1], MARCADOR)
  const [faixas] = rows(read('02-registro-de-fontes.md'), /^`SRC-ELE-GER-FAIXAS-APARELHOS`$/)
  assert.match(faixas[2], /a parte do K⁺ do fluido-base está revogada desde a `eletrolitos-1\.2\.2`/)
  const [txt] = rows(read('01-especificacao-clinica.md'), /^TXT-GER-11$/)
  assert.equal(txt[3], 'revogado (decisão do dono, 2026-12-04)')
  const catalogo = readFileSync(CATALOGO, 'utf8')
  assert.doesNotMatch(catalogo, /kFluidoBase\s*:\s*\{|0 a 5 mEq\/L/)
  // Só o BE, o cálcio ionizado e o fósforo têm faixa no 03.
  assert.match(read('03-matriz-inputs-regras-bloqueios.md'), /O K⁺ do fluido-base \*\*não tem faixa\*\* desde a `eletrolitos-1\.2\.2`/)
})

test('AC22 (1.2.2): a declaração do dono de 2026-12-04 fica registrada no 04 e na fixture sem `assinado: true` e sem identificação', () => {
  const declaracao = '"Aprovado o texto por mim e assinado os casos"'
  const doc = read('04-golden-cases.md')
  const fixture = readFileSync(FIXTURE, 'utf8')
  assert.ok(doc.includes(declaracao), '04 sem a declaração literal')
  assert.ok(fixture.includes(declaracao), 'fixture sem a declaração literal')
  // Nenhum caso (linha de dados) com `assinado: true`; os comentários podem citar a regra.
  assert.doesNotMatch(fixture.replace(/\/\/[^\n]*/g, ''), /assinado:\s*true/)
  for (const caso of [...golden.GOLDEN_ASSINATURAS, ...golden.GOLDEN_CANDIDATOS_1_2]) assert.equal(caso.assinado, false, caso.id)
  // Nenhuma linha do 04 troca PENDENTE por "nome / CRMV / data" antes da confirmação da 1.2.2.
  for (const cells of rows(doc, /^ELE-G-[A-Z]{1,2}\d{2}$/)) assert.equal(cells[cells.length - 1], 'PENDENTE', cells[0])
  assert.doesNotMatch(`${doc}\n${fixture}`, /CRMV\s+\d/)
})
