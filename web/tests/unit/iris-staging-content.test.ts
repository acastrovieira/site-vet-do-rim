import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

import {
  IRIS_AVISO,
  IRIS_BP_TEXTS,
  IRIS_CREATININA_ERRO,
  IRIS_PENDENTE_DONO,
  IRIS_PROT_TEXTS,
  IRIS_STAGE_TEXT_SOURCE,
  IRIS_STAGE_TEXTS,
  irisAnnouncement,
  parseCreatinina,
} from '../../src/lib/iris-staging-content.ts'

/**
 * ITER-005, AC12 a AC14 e regra provisória do @po (D5): os três pontos que só
 * o dono decide ficam num módulo único. Este teste fixa a proposta vigente
 * (aguardando aprovação do dono) e prova que nada clínico foi reescrito:
 * cada frase do aviso existe no produto; os textos por estágio são os do
 * IRISStagingModel; a validação da creatinina é a mesma de antes (> 0, sem teto).
 */

const webRoot = resolve(import.meta.dirname, '../..')

test('D5: cada ponto provisório traz a marca "aguardando aprovação do dono"', () => {
  assert.match(IRIS_PENDENTE_DONO, /aguardando aprovação do dono/)
  assert.match(IRIS_PENDENTE_DONO, /bloqueia o merge/)
  const source = readFileSync(resolve(webRoot, 'src/lib/iris-staging-content.ts'), 'utf8')
  // Um marcador por ponto: aviso, fonte dos textos por estágio, validação da creatinina.
  assert.equal([...source.matchAll(/PROVISÓRIO \((aviso|textos por estágio|creatinina)\)/g)].length, 3)
})

test('AC13: aviso = proposta da especificação 3.5, frases já existentes no produto', () => {
  assert.equal(IRIS_AVISO.titulo, 'Aviso')
  assert.deepEqual(IRIS_AVISO.frases, [
    'Ferramenta educativa baseada nas faixas IRIS 2026.',
    'O resultado precisa ser confirmado pelo médico-veterinário.',
    'O estadiamento só se aplica após diagnóstico de DRC em paciente estável e hidratado, com resultados confirmados.',
    'Este resultado isolado não estabelece diagnóstico.',
    'Não substitui avaliação clínica presencial nem o julgamento do médico-veterinário.',
  ])
  // Frase 4: segunda oração de lib/tfg-calculator.ts:123 (só maiúscula e ponto ajustados).
  const lib = readFileSync(resolve(webRoot, 'src/lib/tfg-calculator.ts'), 'utf8')
  assert.ok(lib.includes('este resultado isolado não estabelece diagnóstico.'))
  // Frase 2: introdução da página canônica (continua publicada).
  const page = readFileSync(resolve(webRoot, 'src/app/ferramentas/estadiamento-iris/page.tsx'), 'utf8')
  assert.ok(page.includes('O resultado precisa ser confirmado pelo médico-veterinário.'))
})

test('AC12/AC13 (D5, ponto 2): textos por estágio = os do IRISStagingModel, sem alteração', () => {
  assert.equal(IRIS_STAGE_TEXT_SOURCE, 'IRISStagingModel')
  assert.deepEqual(
    ([1, 2, 3, 4] as const).map((s) => [IRIS_STAGE_TEXTS[s].label, IRIS_STAGE_TEXTS[s].sub]),
    [['Estágio 1', 'Não Azotêmico'], ['Estágio 2', 'Azotemia Leve'], ['Estágio 3', 'Azotemia Moderada'], ['Estágio 4', 'Azotemia Grave']],
  )
  assert.equal(IRIS_STAGE_TEXTS[3].vetDesc, 'Faixa de azotemia moderada. Correlacionar com sinais clínicos, tendência e complicações.')
  assert.equal(IRIS_STAGE_TEXTS[2].tutorDesc, 'A função renal está reduzida, mas muitos pets ainda parecem saudáveis. Pode haver aumento na ingestão de água e na produção de urina.')
  assert.deepEqual(IRIS_STAGE_TEXTS[4].vetRecs, [
    'Avaliar urgência, complicações e necessidade de internação',
    'Diferenciar DRC estável de descompensação ou injúria aguda sobreposta',
    'Individualizar prognóstico e suporte',
  ])
  assert.deepEqual(IRIS_STAGE_TEXTS[1].creat, { cao: '< 1,4 mg/dL', gato: '< 1,6 mg/dL' })
  assert.deepEqual(IRIS_STAGE_TEXTS[3].sdmaRange, { cao: '36–54 μg/dL', gato: '26–38 μg/dL' })
  assert.deepEqual(IRIS_STAGE_TEXTS[3].signs, { tutor: 'Náusea, perda de apetite, perda de peso, letargia', vet: 'Síndrome urêmica inicial; anemia, hiperfosfatemia' })
  for (const s of [1, 2, 3, 4] as const) {
    assert.equal(IRIS_STAGE_TEXTS[s].tutorRecs.length, 3)
    assert.equal(IRIS_STAGE_TEXTS[s].vetRecs.length, 3)
  }
  assert.deepEqual(Object.values(IRIS_PROT_TEXTS).map((p) => p.label), ['Não Proteinúrico', 'Limítrofe', 'Proteinúrico'])
  assert.deepEqual(Object.values(IRIS_BP_TEXTS).map((p) => p.label), ['Normotenso', 'Pré-hipertenso', 'Hipertenso', 'Hiper. Grave'])
  assert.equal(IRIS_BP_TEXTS.H.desc, '160–179 mmHg — risco moderado de lesão orgânica')
})

test('D5, ponto 3: validação da creatinina igual à do IRISStagingModel (> 0, vírgula aceita, sem teto)', () => {
  assert.equal(parseCreatinina('2.4'), 2.4)
  assert.equal(parseCreatinina('2,4'), 2.4)
  assert.equal(parseCreatinina('35'), 35) // sem limite de 30 mg/dL (a tela antiga recusava; decisão do dono)
  assert.equal(parseCreatinina(''), null)
  assert.equal(parseCreatinina('0'), null)
  assert.equal(parseCreatinina('-1'), null)
  assert.equal(parseCreatinina('abc'), null)
  // Mensagem: texto já existente no estado vazio do IRISStagingModel (nenhuma frase nova).
  assert.equal(IRIS_CREATININA_ERRO, 'Insira a creatinina sérica para calcular o estadiamento')
})

test('AC14c: resumo anunciado montado só com rótulos existentes e a frase 2 do aviso', () => {
  assert.equal(
    irisAnnouncement({ stage: 3, basis: 'creatinina', prot: 'P', bp: 'H' }),
    'Estágio 3 — Azotemia Moderada, via creatinina. Proteinúria: Proteinúrico. PA: Hipertenso. O resultado precisa ser confirmado pelo médico-veterinário.',
  )
  assert.equal(
    irisAnnouncement({ stage: 1, basis: 'ambos', prot: null, bp: null }),
    'Estágio 1 — Não Azotêmico, via ambos. O resultado precisa ser confirmado pelo médico-veterinário.',
  )
  assert.equal(
    irisAnnouncement({ stage: 4, basis: 'sdma', prot: 'NP', bp: null }),
    'Estágio 4 — Azotemia Grave, via sdma. Proteinúria: Não Proteinúrico. O resultado precisa ser confirmado pelo médico-veterinário.',
  )
  assert.equal(
    irisAnnouncement({ stage: 2, basis: 'creatinina', prot: null, bp: 'SH' }),
    'Estágio 2 — Azotemia Leve, via creatinina. PA: Hiper. Grave. O resultado precisa ser confirmado pelo médico-veterinário.',
  )
})
