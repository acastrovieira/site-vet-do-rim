/**
 * Conteúdo da tela única de estadiamento IRIS (ITER-005, AC12 a AC14, D4, D5).
 *
 * Ponto ÚNICO dos três itens que só o dono decide (especificação ITER-005,
 * seção 9; regra provisória do @po no AC13). Nenhuma frase aqui foi escrita
 * por agente: todas já existiam no produto (origem anotada em cada item).
 *
 * Trocas previstas (registradas no Dev Agent Record da story):
 * 1. Aviso: substituir `IRIS_AVISO.frases` pelo texto aprovado.
 * 2. Textos por estágio: trocar `IRIS_STAGE_TEXTS`/`IRIS_PROT_TEXTS`/`IRIS_BP_TEXTS`
 *    (e `IRIS_STAGE_TEXT_SOURCE`) pelos textos escolhidos. Os da lib
 *    (`src/lib/tfg-calculator.ts`) continuam lá, intactos, sem tocar a lib.
 * 3. Creatinina: se o dono escolher o teto de 30 mg/dL, `parseCreatinina` passa
 *    a recusar valores > 30 e `IRIS_CREATININA_ERRO` vira a mensagem existente
 *    "Creatinina inválida (0–30 mg/dL)" (antiga tela da calculadora), com teste.
 *
 * Sem React e sem DOM: testável por `node:test` e contado no piso de `src/lib/**`.
 */
import type { IRISStage, Species } from './tfg-calculator'

export const IRIS_PENDENTE_DONO = 'aguardando aprovação do dono — bloqueia o merge (ITER-005, AC13, D5)'

export type IrisProtSubstage = 'NP' | 'BP' | 'P'
export type IrisBPSubstage = 'NT' | 'PH' | 'H' | 'SH'
export type IrisBasis = 'creatinina' | 'sdma' | 'ambos'

// ---------------------------------------------------------------------------
// PROVISÓRIO (aviso) — aguardando aprovação do dono — bloqueia o merge.
// Proposta da especificação, seção 3.5. Origem de cada frase:
// 1. src/app/ferramentas/calculadora-tfg/page.tsx:63 (rodapé, sem o emoji; página removida no AC21)
// 2. src/app/ferramentas/estadiamento-iris/page.tsx:47 (introdução, continua publicada)
// 3. src/app/ferramentas/calculadora-tfg/page.tsx:63-64
// 4. src/lib/tfg-calculator.ts:123 (segunda oração; só maiúscula inicial e ponto)
// 5. src/app/ferramentas/calculadora-tfg/page.tsx:64-65
// Título "Aviso": rótulo de interface (novo, sem conteúdo clínico).
// ---------------------------------------------------------------------------
export const IRIS_AVISO = {
  titulo: 'Aviso',
  frases: [
    'Ferramenta educativa baseada nas faixas IRIS 2026.',
    'O resultado precisa ser confirmado pelo médico-veterinário.',
    'O estadiamento só se aplica após diagnóstico de DRC em paciente estável e hidratado, com resultados confirmados.',
    'Este resultado isolado não estabelece diagnóstico.',
    'Não substitui avaliação clínica presencial nem o julgamento do médico-veterinário.',
  ],
} as const

export interface IrisStageTexts {
  label: string
  sub: string
  creat: Record<Species, string>
  sdmaRange: Record<Species, string>
  tutorDesc: string
  vetDesc: string
  tutorRecs: readonly string[]
  vetRecs: readonly string[]
  signs: { tutor: string; vet: string }
}

// ---------------------------------------------------------------------------
// PROVISÓRIO (textos por estágio) — aguardando aprovação do dono — bloqueia o merge.
// Fonte escolhida (proposta da especificação 3.6): os textos que o
// IRISStagingModel já publicava na URL canônica, movidos sem alteração do
// componente para cá. Alternativa do dono: os da lib (`tfg-calculator.ts`).
// ---------------------------------------------------------------------------
export const IRIS_STAGE_TEXT_SOURCE = 'IRISStagingModel' as const

export const IRIS_STAGE_TEXTS: Record<IRISStage, IrisStageTexts> = {
  1: {
    label: 'Estágio 1',
    sub: 'Não Azotêmico',
    creat: { cao: '< 1,4 mg/dL', gato: '< 1,6 mg/dL' },
    sdmaRange: { cao: '< 18 μg/dL', gato: '< 18 μg/dL' },
    tutorDesc: 'A função renal ainda está relativamente preservada. Alterações precoces podem ser detectadas pelos exames antes de qualquer sintoma aparecer.',
    vetDesc: 'Faixa não azotêmica; exige outro indício de doença renal e confirmação em paciente estável.',
    tutorRecs: ['Leve o resultado ao veterinário antes de mudar dieta ou medicação', 'Confirme os exames no intervalo definido pelo profissional', 'Observe mudanças de apetite, sede, urina e peso'],
    vetRecs: ['Confirmar DRC em paciente estável e hidratado', 'Repetir creatinina/SDMA e investigar causas pré e pós-renais', 'Avaliar UPC e pressão arterial de forma padronizada'],
    signs: { tutor: 'Geralmente ausentes', vet: 'Não azotêmico; USG ↓ pode estar presente' },
  },
  2: {
    label: 'Estágio 2',
    sub: 'Azotemia Leve',
    creat: { cao: '1,4–2,8 mg/dL', gato: '1,6–2,8 mg/dL' },
    sdmaRange: { cao: '18–35 μg/dL', gato: '18–25 μg/dL' },
    tutorDesc: 'A função renal está reduzida, mas muitos pets ainda parecem saudáveis. Pode haver aumento na ingestão de água e na produção de urina.',
    vetDesc: 'Faixa de azotemia leve. O estadiamento só se aplica após confirmação de DRC em paciente estável.',
    tutorRecs: ['Agende avaliação veterinária para confirmar e contextualizar o resultado', 'Não altere dieta ou medicação sem orientação', 'Monitore apetite, sede, urina e peso'],
    vetRecs: ['Confirmar persistência e estabilidade clínica', 'Subestadiar por UPC e pressão arterial', 'Definir manejo individual pelas recomendações IRIS vigentes'],
    signs: { tutor: 'Possível aumento na sede e na urina', vet: 'PU/PD pode estar presente; perda de peso leve' },
  },
  3: {
    label: 'Estágio 3',
    sub: 'Azotemia Moderada',
    creat: { cao: '2,9–5,0 mg/dL', gato: '2,9–5,0 mg/dL' },
    sdmaRange: { cao: '36–54 μg/dL', gato: '26–38 μg/dL' },
    tutorDesc: 'A função renal está comprometida de forma significativa. Sintomas como náusea, perda de apetite e cansaço podem afetar a qualidade de vida.',
    vetDesc: 'Faixa de azotemia moderada. Correlacionar com sinais clínicos, tendência e complicações.',
    tutorRecs: ['Procure avaliação veterinária em curto prazo', 'Não administre fluidos ou medicamentos sem prescrição', 'Registre alterações de apetite, vômitos, hidratação e atividade'],
    vetRecs: ['Avaliar complicações e tendência dos marcadores', 'Subestadiar por UPC e pressão arterial', 'Individualizar suporte e monitoramento conforme o paciente'],
    signs: { tutor: 'Náusea, perda de apetite, perda de peso, letargia', vet: 'Síndrome urêmica inicial; anemia, hiperfosfatemia' },
  },
  4: {
    label: 'Estágio 4',
    sub: 'Azotemia Grave',
    creat: { cao: '> 5,0 mg/dL', gato: '> 5,0 mg/dL' },
    sdmaRange: { cao: '> 54 μg/dL', gato: '> 38 μg/dL' },
    tutorDesc: 'A função renal está gravemente comprometida. Seu pet precisa de cuidados intensivos. Converse com o veterinário sobre as melhores opções de conforto e qualidade de vida.',
    vetDesc: 'Faixa de azotemia grave. Requer avaliação imediata do estado clínico e das complicações.',
    tutorRecs: ['Procure atendimento veterinário imediato, especialmente se houver vômitos ou prostração', 'Não administre fluidos ou medicamentos por conta própria', 'Leve exames anteriores para comparação'],
    vetRecs: ['Avaliar urgência, complicações e necessidade de internação', 'Diferenciar DRC estável de descompensação ou injúria aguda sobreposta', 'Individualizar prognóstico e suporte'],
    signs: { tutor: 'Vômitos frequentes, prostração, possível recusa alimentar', vet: 'Uremia grave, acidose, hipocalemia, anemia grave' },
  },
}

export const IRIS_PROT_TEXTS: Record<IrisProtSubstage, { label: string; desc: string }> = {
  NP: { label: 'Não Proteinúrico', desc: 'UPC < 0,2 — sem perda proteica significativa' },
  BP: { label: 'Limítrofe', desc: 'Faixa limítrofe específica da espécie' },
  P: { label: 'Proteinúrico', desc: 'Acima da faixa limítrofe da espécie' },
}

export const IRIS_BP_TEXTS: Record<IrisBPSubstage, { label: string; desc: string }> = {
  NT: { label: 'Normotenso', desc: '< 140 mmHg — pressão arterial normal' },
  PH: { label: 'Pré-hipertenso', desc: '140–159 mmHg — risco baixo de lesão orgânica' },
  H: { label: 'Hipertenso', desc: '160–179 mmHg — risco moderado de lesão orgânica' },
  SH: { label: 'Hiper. Grave', desc: '≥ 180 mmHg — risco alto de lesão orgânica' },
}

// ---------------------------------------------------------------------------
// PROVISÓRIO (creatinina) — aguardando aprovação do dono — bloqueia o merge.
// Regra atual do IRISStagingModel, sem alteração (antes: `parseFloat(creat.replace(',', '.'))`
// e `if (isNaN(c) || c <= 0) return null`): aceita qualquer valor > 0, sem teto.
// Mensagem: o texto que o estado vazio do componente já mostrava.
// ---------------------------------------------------------------------------
export const IRIS_CREATININA_ERRO = 'Insira a creatinina sérica para calcular o estadiamento'

export function parseCreatinina(raw: string): number | null {
  const c = parseFloat(raw.replace(',', '.'))
  if (isNaN(c) || c <= 0) return null
  return c
}

export interface IrisAnnouncementInput {
  stage: IRISStage
  basis: IrisBasis
  prot: IrisProtSubstage | null
  bp: IrisBPSubstage | null
}

/**
 * Resumo para a região viva (especificação 3.3), montado só com rótulos
 * existentes e a frase 2 do aviso: "{label} — {sub}, via {basis}.
 * Proteinúria: {prot}. PA: {bp}. {aviso 2}", omitindo o que não foi informado.
 */
export function irisAnnouncement({ stage, basis, prot, bp }: IrisAnnouncementInput): string {
  const texts = IRIS_STAGE_TEXTS[stage]
  const parts = [`${texts.label} — ${texts.sub}, via ${basis}.`]
  if (prot) parts.push(`Proteinúria: ${IRIS_PROT_TEXTS[prot].label}.`)
  if (bp) parts.push(`PA: ${IRIS_BP_TEXTS[bp].label}.`)
  parts.push(IRIS_AVISO.frases[1])
  return parts.join(' ')
}
