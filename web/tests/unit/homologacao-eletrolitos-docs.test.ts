// HOMOL-001, AC2/AC4/AC6 (artefatos da homologação da Reposição Eletrolítica).
//
// Confere os 9 artefatos de `docs/clinical/eletrolitos/`: existência e cabeçalhos; que nenhum
// campo `[PREENCHER — DONO]` foi preenchido por agente; que nenhuma fonte aparece como
// conferida sem a marcação datada do dono; que o 04 e a fixture executável têm os mesmos
// casos e o mesmo estado de assinatura; e a matriz de rastreabilidade × `ruleId`.
// Nenhum agente teve acesso às obras citadas: o teste impede que o texto diga o contrário.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

import { GOLDEN_ASSINATURAS, GOLDEN_IDS } from './support/homologacao/eletrolitos.golden.ts'

const DOCS = resolve(import.meta.dirname, '../../../docs/clinical/eletrolitos')
const read = (file: string) => readFileSync(resolve(DOCS, file), 'utf8')

const MARCADOR = '[PREENCHER — DONO]'
const DATA = String.raw`\d{4}-\d{2}-\d{2}`

/** `ruleId`s da story (Dev Notes da HOMOL-001); o 01 tem de listar exatamente estes. */
const RULE_IDS = [
  'ELE-K-01', 'ELE-K-02', 'ELE-K-03', 'ELE-K-04', 'ELE-K-05', 'ELE-K-06',
  'ELE-HC-01', 'ELE-HC-02', 'ELE-HC-03', 'ELE-HC-04',
  'ELE-CA-01', 'ELE-CA-02', 'ELE-CA-03',
  'ELE-P-01', 'ELE-P-02', 'ELE-P-03', 'ELE-P-04', 'ELE-P-05',
  'ELE-GER-01', 'ELE-GER-02', 'ELE-GER-03',
] as const

const ARTEFATOS: Record<string, readonly string[]> = {
  '01-especificacao-clinica.md': ['# 01 — Especificação clínica versionada', '`eletrolitos-1.0.0`', '**Estado:** `blocked`', '## 1. Escopo', '## 2. Regras (`ruleId`)', '## 3. Ordem das operações e comparação com o teto (D-T2)', '## 4. Arredondamento de apresentação', '## 5. Limites de entrada preservados', '## 6. Inventário dos textos clínicos exibidos', '## 7. Delta em relação ao comportamento antigo (AC14)'],
  '02-registro-de-fontes.md': ['# 02 — Registro imutável de fontes', '`eletrolitos-fontes-PENDENTE`', '"Ainda vou conferir"', 'citada, incompleta', 'Nenhum agente teve acesso às obras'],
  '03-matriz-inputs-regras-bloqueios.md': ['# 03 — Matriz de inputs', '## 1. Inputs por motor', '## 2. Condições de `blocked`', '## 3. Avisos', 'ELE_K_HIPERCALEMIA', 'ELE_HC_SEM_DEFICIT', 'ELE_CA_PRODUTO_DESCONHECIDO', 'ELE_P_SEM_CALCULO_IV', 'ELE_P_SEM_REGRA', 'ELE_ENTRADA_INVALIDA', 'ELE_SUSPENSO'],
  '04-golden-cases.md': ['# 04 — Golden cases', 'eletrolitos.golden.ts', '## Potássio: fronteiras de faixa', '## Bicarbonato', '## Cálcio', '## Fósforo IV', '## Entradas inválidas'],
  '05-evidencias-suite.md': ['# 05 — Suíte automatizada e evidência', '## Suítes', '## Execuções'],
  '06-matriz-rastreabilidade.md': ['# 06 — Matriz de rastreabilidade', '## 1. fonte → regra → código → teste → interface', '## 2. Valor no código × o que conferir na obra', 'velocidade máxima do fluido (mL/kg/h)'],
  '07-parecer-lgpd.md': ['# 07 — Parecer de privacidade/LGPD', 'PostHogProvider.tsx', 'Não há dado identificável', 'envio nativo'],
  '08-termo-de-homologacao.md': ['# 08 — Termo de homologação', 'Status: ', '`eletrolitos-1.0.0`', '## 3. Ressalvas ao plano de revalidação', '## 4. Assinatura', 'Nome / CRMV'],
  '09-plano-monitoramento-rollback.md': ['# 09 — Plano de monitoramento', 'eletrolitos-state.ts', 'ELETROLITOS_ESTADO', 'ELE_SUSPENSO', '## 5. Log permitido'],
  'PARA-O-DONO.md': ['## 1. Casos de referência', '## 2. Valor no sistema × o que conferir na obra', '## 3. Perguntas em aberto', '## 4. O que assinar e onde'],
}

/** Linhas de tabela markdown que começam com a primeira célula pedida. */
function rows(markdown: string, firstCell: RegExp): string[][] {
  return markdown
    .split('\n')
    .filter((line) => line.startsWith('|'))
    .map((line) => line.slice(1, line.endsWith('|') ? -1 : undefined).split(/(?<!\\)\|/).map((cell) => cell.trim()))
    .filter((cells) => firstCell.test(cells[0]))
}

test('AC1–AC9: os 9 artefatos e a vista do dono existem com os cabeçalhos exigidos', () => {
  for (const [file, required] of Object.entries(ARTEFATOS)) {
    assert.ok(existsSync(resolve(DOCS, file)), `${file} ausente`)
    const text = read(file)
    for (const piece of required) assert.ok(text.includes(piece), `${file}: falta "${piece}"`)
  }
})

test('nenhum artefato afirma conferência nas obras feita por agente', () => {
  for (const file of Object.keys(ARTEFATOS)) {
    const text = read(file)
    assert.doesNotMatch(text, /confere com (o )?DiBartola|conferid[ao] por agente|agente conferiu/i, file)
  }
})

test('AC1: o 01 lista exatamente os ruleIds da story; textos novos não nascem aprovados', () => {
  const spec = read('01-especificacao-clinica.md')
  const ids = rows(spec, /^ELE-(?:K|HC|CA|P|GER)-\d{2}$/).map((cells) => cells[0])
  assert.deepEqual(ids, [...RULE_IDS])

  const inventario = rows(spec, /^TXT-[A-Z]+-\d{2}$/)
  assert.ok(inventario.length >= 25, `inventário curto demais: ${inventario.length}`)
  for (const cells of inventario) {
    const estado = cells[cells.length - 1]
    assert.match(estado, /^(?:mantido|removido|proposta — PENDENTE|aprovado pelo dono em \d{4}-\d{2}-\d{2})\b/, `${cells[0]}: estado "${estado}"`)
    // Texto novo só vira aprovado por marcação datada do dono (AC21, AC28).
    if (cells[1].includes('**Novo')) assert.match(estado, /^(?:proposta — PENDENTE|aprovado pelo dono em \d{4}-\d{2}-\d{2})/, cells[0])
  }
})

/** Campos do registro de fontes que só o dono preenche (plano §6; AC2). */
const CAMPOS_DO_DONO = [
  'URL primária ou identificador (ISBN, volume/número)',
  'Data de acesso (ISO 8601)',
  'Página, seção ou tabela exata da regra',
  'Regra ou dado extraído da obra',
  'Unidade exatamente como publicada',
  'Método de conversão, se houver',
  'País, espécie, produto e apresentação',
  'Identificador do artefato verificado ou checksum',
  'Aprovador (Clínico e Administrador) e data',
  'Próxima revisão',
] as const

function secoesDeRegra(markdown: string): Map<string, string> {
  const secoes = new Map<string, string>()
  const partes = markdown.split(/^### /m).slice(1)
  for (const parte of partes) secoes.set(parte.split('\n')[0].trim(), parte)
  return secoes
}

test('AC2: uma entrada por ruleId; campos do dono intocados enquanto a conferência está PENDENTE', () => {
  const registro = read('02-registro-de-fontes.md')
  const secoes = secoesDeRegra(registro)
  assert.deepEqual([...secoes.keys()], [...RULE_IDS])

  for (const [id, secao] of secoes) {
    const conferencia = secao.match(/^Conferência do dono: (.*)$/m)?.[1]
    assert.ok(conferencia, `${id}: sem linha "Conferência do dono"`)
    assert.match(conferencia, new RegExp(`^(?:PENDENTE|CONFERIDA em ${DATA})$`), `${id}: conferência "${conferencia}"`)
    const campos = new Map(rows(secao, /.+/).map((cells) => [cells[0], cells[1]]))
    assert.equal(campos.get('sourceSetVersion'), '`eletrolitos-fontes-PENDENTE`', id)
    assert.equal(campos.get('Nota'), 'nenhum agente teve acesso às obras', id)
    for (const campo of CAMPOS_DO_DONO) assert.ok(campos.has(campo), `${id}: falta o campo "${campo}"`)
    if (conferencia === 'PENDENTE') {
      for (const campo of CAMPOS_DO_DONO) assert.equal(campos.get(campo), MARCADOR, `${id}: "${campo}" preenchido sem conferência do dono`)
      assert.equal(campos.get('Status'), 'informada pelo dono; conferência pessoal nas obras PENDENTE', id)
    }
  }
})

test('AC2: as referências do REFS do componente não entram como fonte de regra', () => {
  const registro = read('02-registro-de-fontes.md')
  for (const nome of ['Kogika', 'Dhupa', 'Schermerhorn', 'Hopper', 'Epstein']) {
    assert.ok(!registro.includes(nome), `${nome} não pode aparecer no registro de fontes`)
  }
  assert.match(registro, /0,01 a 0,06 mmol\/kg\/h/)
  assert.match(registro, /Contexto informado pelo dono, não fonte de regra/)
})

const ASSINATURA = new RegExp(`^PENDENTE$|^.+ / .+ / ${DATA}$`)

test('AC4: 04 e a fixture têm os mesmos casos e o mesmo estado de assinatura', () => {
  const doc = read('04-golden-cases.md')
  const linhas = rows(doc, /^ELE-G-[A-Z]\d{2}$/)
  assert.deepEqual(linhas.map((cells) => cells[0]).sort(), [...GOLDEN_IDS].sort())
  assert.equal(new Set(GOLDEN_IDS).size, GOLDEN_IDS.length, 'ID repetido na fixture')

  const porId = new Map(GOLDEN_ASSINATURAS.map((caso) => [caso.id, caso.assinado]))
  for (const cells of linhas) {
    const assinatura = cells[cells.length - 1]
    assert.match(assinatura, ASSINATURA, `${cells[0]}: assinatura "${assinatura}"`)
    assert.equal(porId.get(cells[0]), assinatura !== 'PENDENTE', `${cells[0]}: fixture e 04 divergem na assinatura`)
  }
})

test('AC4: todo ruleId (exceto o de estado, coberto pela suíte da homologação) tem caso na fixture', async () => {
  const { GOLDEN_POTASSIO, GOLDEN_BICARBONATO, GOLDEN_CALCIO, GOLDEN_FOSFORO, GOLDEN_ENTRADAS_INVALIDAS } = await import('./support/homologacao/eletrolitos.golden.ts')
  const cobertas = new Set([GOLDEN_POTASSIO, GOLDEN_BICARBONATO, GOLDEN_CALCIO, GOLDEN_FOSFORO, GOLDEN_ENTRADAS_INVALIDAS].flatMap((lista) => lista.flatMap((caso) => [...caso.regras])))
  for (const id of RULE_IDS) {
    if (id === 'ELE-GER-03') continue
    assert.ok(cobertas.has(id), `${id} sem golden case`)
  }
  for (const id of cobertas) assert.ok((RULE_IDS as readonly string[]).includes(id), `${id} na fixture não existe na especificação`)
})

test('AC6: a matriz traz todos os ruleIds e a tabela de conferência do dono intocada', () => {
  const matriz = read('06-matriz-rastreabilidade.md')
  const [rastreio, conferencia] = matriz.split('## 2. Valor no código × o que conferir na obra')
  assert.ok(conferencia, 'seção 2 ausente')
  assert.deepEqual([...new Set(rows(rastreio, /^ELE-/).map((cells) => cells[0]))], [...RULE_IDS])

  const linhas = rows(conferencia, /^(?:K|HC|CA|P)\d+$/)
  const ids = linhas.map((cells) => cells[0])
  for (const id of ['K1', 'K2', 'K3', 'K4', 'K5', 'HC1', 'HC2', 'HC3', 'HC4', 'CA1', 'CA2', 'CA3', 'CA4', 'CA5', 'P1', 'P2', 'P3']) {
    assert.ok(ids.includes(id), `linha ${id} ausente`)
  }
  for (const cells of linhas) {
    const resultado = cells[cells.length - 1]
    // Só o dono preenche: valor livre exige o prefixo datado "DONO (AAAA-MM-DD):".
    assert.match(resultado, new RegExp(`^(?:\\[PREENCHER — DONO\\]|DONO \\(${DATA}\\): .+)$`), `${cells[0]}: "${resultado}"`)
  }
  const k3 = linhas.find((cells) => cells[0] === 'K3')?.join(' ') ?? ''
  assert.match(k3, /teto de K⁺ \(mEq\/kg\/h\) ou como velocidade máxima do fluido \(mL\/kg\/h\)/)
  assert.match(conferencia, /20 \/ 15 \/ 10 \/ 7 \/ 5 mEq \*\*por 250 mL\*\* \(= 80 \/ 60 \/ 40 \/ 28 \/ 20 mEq\/L\)/)
})

test('AC8: termo aguardando assinatura, com as 6 ressalvas e a linha da conferência das fontes', () => {
  const termo = read('08-termo-de-homologacao.md')
  const status = termo.match(/^Status: (.*)$/m)?.[1]
  assert.ok(status === 'AGUARDANDO ASSINATURA' || status === 'ASSINADO', `status "${status}"`)
  if (status === 'AGUARDANDO ASSINATURA') {
    assert.match(termo, /^- conferência pessoal das fontes: PENDENTE$/m)
  }
  const ressalvas = rows(termo, /^[1-6]$/)
  assert.equal(ressalvas.length, 6)
  for (const cells of ressalvas) {
    if (status === 'AGUARDANDO ASSINATURA') assert.equal(cells[2], MARCADOR, `ressalva ${cells[0]} preenchida antes da assinatura`)
  }
  assert.match(termo, /\*\*Exclui:\*\* magnésio; fósforo 0,045 mmol\/kg\/h \("grave"\); Fluidoterapia; Dieta renal\./)
})
