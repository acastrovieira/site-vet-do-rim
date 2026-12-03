/**
 * @file reposicao-eletrolitica-calculator.ts
 * Motor novo da Reposição Eletrolítica (`eletrolitos-1.1.0`, HOMOL-001), escrito no caminho
 * antigo (AC17 c). O código antigo inteiro foi movido por `git mv` para
 * `reposicao-eletrolitica-legado.ts` (linha de base congelada) e NÃO é importado aqui.
 *
 * Regras: só as decisões do dono registradas na story e os padrões conservadores das
 * perguntas abertas, cada uma com `ruleId` (`docs/clinical/eletrolitos/01-especificacao-clinica.md`
 * §2). Nenhum valor, limite ou texto clínico foi criado por agente (Artigo IV).
 *
 * Contrato (`clinical/engine-result.ts`): `ok` com valores BRUTOS (arredondar é só da
 * apresentação, ELE-GER-02) ou `blocked` sem nenhum número.
 *
 * Estado (ELE-GER-03): cada chamada lê o estado; fora de `pilot`/`released` devolve
 * `ELE_SUSPENSO`. O parâmetro `estado` tem como padrão a constante versionada
 * `ELETROLITOS_ESTADO`; só os testes passam outro valor (a interface nunca passa).
 *
 * Fósforo IV (Onda F): só a regra da resposta A e do item 4 da revisão (0,02 mmol/kg/h por 6 h
 * com P < 1,5 mg/dL). Magnésio continua contido (fora do motor).
 */
import { decimalDoNumero, maiorQue, menorQue, multiplicar, somar } from './clinical/decimal-exato.ts'
import { engineBlocked, engineOk, isPositiveFinite, type ClinicalEngineResult } from './clinical/engine-result.ts'
import { ELETROLITOS_ESTADO, eletrolitosLiberado, type EletrolitosEstado } from './clinical/eletrolitos-state.ts'
import { ELETROLITOS_ENGINE_VERSION, ELETROLITOS_SOURCE_SET_VERSION } from './clinical/eletrolitos-versions.ts'

// ─── Mensagens de bloqueio (inventário do 01 §6; todas `proposta — PENDENTE`) ──────────────

export const ELETROLITOS_MENSAGENS = {
  ELE_SUSPENSO: 'Calculadora indisponível: em revisão clínica.', // TXT-GER-05
  ELE_ENTRADA_INVALIDA: 'Entrada ausente ou inválida. Confira os campos indicados.', // TXT-GER-04
  ELE_K_HIPERCALEMIA: 'K⁺ sérico igual ou acima de 5,0 mEq/L: a calculadora não calcula suplementação de potássio para este valor.', // TXT-K-06
  ELE_K_ACIMA_TETO: 'O esquema passa de 0,5 mEq/kg/h. Revise a vazão ou a dose.', // TXT-K-07 (resposta 4 do dono: bloqueia sem números)
  ELE_HC_BE_NAO_NEGATIVO: 'Base excess igual a zero ou positivo: a calculadora não calcula bicarbonato para este valor.', // TXT-HC-08 (resposta 6 do dono)
  ELE_CA_DOSE_FORA_DA_FAIXA: 'Dose fora da faixa de administração inicial para esta espécie e apresentação: a calculadora não calcula o volume.', // TXT-CA-09
  ELE_CA_PRODUTO_PENDENTE: 'Cloreto de cálcio 10% no gato: pendente, a calculadora não calcula.', // TXT-CA-10
  ELE_CA_PRODUTO_DESCONHECIDO: 'Apresentação de cálcio não reconhecida. Escolha gluconato de cálcio 10% ou cloreto de cálcio 10%.', // TXT-CA-11
  ELE_P_SEM_CALCULO_IV: 'Fósforo sérico de 1,5 a 3,0 mg/dL: sem cálculo intravenoso automático. Considere a via oral; se a via oral não for possível, a decisão é clínica individual.', // TXT-P-02
  ELE_P_SEM_CALCULO_IV_ACIMA: 'Sem cálculo de reposição intravenosa para este valor.', // TXT-P-03, texto do dono (aprovado)
} as const

export type EletrolitosReasonCode = keyof typeof ELETROLITOS_MENSAGENS

function bloqueio(reasonCode: EletrolitosReasonCode, campos: readonly string[] = []) {
  return engineBlocked({ reasonCode, userMessage: ELETROLITOS_MENSAGENS[reasonCode], missingOrInvalidFields: campos })
}

/** Resultado com número não finito ou negativo vira entrada inválida (fail-closed). */
const RESULTADO_INVALIDO = { reasonCode: 'ELE_ENTRADA_INVALIDA', userMessage: ELETROLITOS_MENSAGENS.ELE_ENTRADA_INVALIDA } as const

const VERSOES = { engineVersion: ELETROLITOS_ENGINE_VERSION, sourceSetVersion: ELETROLITOS_SOURCE_SET_VERSION } as const

/** Número finito e ≥ 0 (só o K⁺ do fluido-base aceita 0; ELE-K-06). */
function isNonNegativeFinite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

// ─── POTÁSSIO ────────────────────────────────────────────────────────────────

/**
 * Tabela 5-2 (p. 107) como declarada pelo dono (ELE-K-01, ELE-K-02): por faixa, o limite
 * superior EXCLUSIVO (fronteira ↓, decisão de implementação do dono), o KCl em mEq/L e o
 * rótulo. A coluna de vazão do fluido da obra não entra no sistema (decisão do dono).
 */
export const K_TABELA_5_2 = [
  { limiteSuperiorExclusivo: 2.0, kclMeqL: 80, rotulo: '< 2,0' },
  { limiteSuperiorExclusivo: 2.5, kclMeqL: 60, rotulo: '2,1–2,5' },
  { limiteSuperiorExclusivo: 3.0, kclMeqL: 40, rotulo: '2,6–3,0' },
  { limiteSuperiorExclusivo: 3.5, kclMeqL: 28, rotulo: '3,1–3,5' },
  { limiteSuperiorExclusivo: 5.0, kclMeqL: 20, rotulo: '3,6–5,0' },
] as const

/** P1 (ELE-K-04): K⁺ ≥ 5,0 mEq/L bloqueia sem dose. */
export const K_HIPERCALEMIA_BLOQUEIO_MEQ_L = 5.0

/** Teto único sobre o K total, `>` estrito sobre o bruto (ELE-K-03). */
export const K_TETO_MEQ_KG_H = 0.5

/**
 * ELE-K-08 (resposta 10 do dono, "Sempre que passar de 60"): aviso quando o K⁺ final na bolsa
 * (KCl da faixa + K⁺ do fluido-base) passa de 60 mEq/L, estrito, em decimal exato, em qualquer
 * faixa de K⁺ sérico. Não bloqueia e não muda cálculo nem teto.
 */
export const K_AVISO_CONCENTRACAO_MEQ_L = 60

// Concentrações de KCl e frascos oferecidos (mesmos valores e rótulos do código antigo, `:28-33`;
// concentrações sem fonte declarada: pergunta 8e).
export const KCL_CONCENTRATIONS = [
  { label: 'KCl 10% (1,34 mEq/mL)',   value: 1.34 },
  { label: 'KCl 19,1% (2,56 mEq/mL)', value: 2.56 },
] as const

export const BAG_SIZES_ML = [100, 250, 500, 1000] as const

/** Códigos dos avisos fixos do potássio (texto na interface; 01 §6). */
export const K_AVISOS = {
  diureseFuncaoRenal: 'ELE_K_AVISO_DIURESE_FUNCAO_RENAL', // ELE-K-05 (P2), TXT-K-08
  infusoesNaoSomadas: 'ELE_K_AVISO_INFUSOES_NAO_SOMADAS', // ELE-K-06, TXT-K-09
  concentracaoAcima60: 'ELE_K_AVISO_CONCENTRACAO_ACIMA_60_MEQ_L', // ELE-K-08, TXT-K-11
} as const

export type EntradaPotassio = {
  /** K⁺ sérico (mEq/L) */
  k: number | null
  /** peso (kg) */
  w: number | null
  /** vazão do fluido (mL/h) */
  fluidRate: number | null
  /** frasco (mL) */
  bagSize: number | null
  /** concentração do KCl (mEq/mL) */
  kclConc: number | null
  /** K⁺ do fluido-base (mEq/L); obrigatório, 0 válido */
  kFluidoBaseMeqL: number | null
}

export type PotassioResultado = {
  faixa: string
  kclMeqL: number
  kclMeqNoFrasco: number
  kclMlAdicionar: number
  kFluidoBaseMeqL: number
  concTotalMeqL: number
  doseMeqH: number
  doseMeqKgH: number
  tetoMeqKgH: number
  avisos: string[]
}

const CAMPOS_POSITIVOS_K = ['k', 'w', 'fluidRate', 'bagSize', 'kclConc'] as const

const MIL = decimalDoNumero(1000)
const AVISO_CONCENTRACAO = decimalDoNumero(K_AVISO_CONCENTRACAO_MEQ_L)

/**
 * ELE-K-03 exato: (kclMeqL + kBase) × vazão > teto × peso × 1000, em decimal exato (BigInt),
 * com o teto `K_TETO_MEQ_KG_H` lido do mesmo jeito. Peso > 0 já foi validado.
 */
function excedeTetoExato(kclMeqL: number, kBase: number, fluidRate: number, w: number): boolean {
  const concTotal = somar(decimalDoNumero(kclMeqL), decimalDoNumero(kBase))
  return maiorQue(
    multiplicar(concTotal, decimalDoNumero(fluidRate)),
    multiplicar(decimalDoNumero(K_TETO_MEQ_KG_H), decimalDoNumero(w), MIL),
  )
}

export function calcularPotassio(
  entrada: EntradaPotassio,
  estado: EletrolitosEstado = ELETROLITOS_ESTADO,
): ClinicalEngineResult<PotassioResultado> {
  if (!eletrolitosLiberado(estado)) return bloqueio('ELE_SUSPENSO') // ELE-GER-03
  const invalidos: string[] = CAMPOS_POSITIVOS_K.filter((campo) => !isPositiveFinite(entrada[campo])) // ELE-GER-01
  if (!isNonNegativeFinite(entrada.kFluidoBaseMeqL)) invalidos.push('kFluidoBaseMeqL') // ELE-K-06
  if (invalidos.length > 0) return bloqueio('ELE_ENTRADA_INVALIDA', invalidos)
  const k = entrada.k as number
  const w = entrada.w as number
  const fluidRate = entrada.fluidRate as number
  const kBase = entrada.kFluidoBaseMeqL as number

  if (k >= K_HIPERCALEMIA_BLOQUEIO_MEQ_L) return bloqueio('ELE_K_HIPERCALEMIA') // ELE-K-04

  // ELE-K-01: primeira faixa com K⁺ < limite superior exclusivo (K⁺ < 5,0 garante uma).
  const faixa = K_TABELA_5_2.find((linha) => k < linha.limiteSuperiorExclusivo) as (typeof K_TABELA_5_2)[number]
  // ELE-K-03, na ordem do 01 §3, antes de qualquer arredondamento e sem tolerância (D-T2):
  // o VEREDITO do teto é decidido em aritmética decimal exata (CLIN-ELE-01), sem ponto
  // flutuante: (KCl da faixa + K⁺ do fluido-base) × vazão > 0,5 × peso × 1000. Igual ao teto
  // não excede. Cada número é lido pelo decimal que o representa (`clinical/decimal-exato.ts`),
  // que é o texto digitado para toda entrada aceita pelo leitor. Os valores devolvidos (e
  // exibidos) continuam em ponto flutuante, como antes.
  const concTotalMeqL = faixa.kclMeqL + kBase
  const doseMeqKgH = (concTotalMeqL * fluidRate) / (w * 1000)
  if (excedeTetoExato(faixa.kclMeqL, kBase, fluidRate, w)) return bloqueio('ELE_K_ACIMA_TETO') // ELE-K-07

  // ELE-K-02: KCl da faixa escalado ao frasco e convertido em mL.
  const kclMeqNoFrasco = (faixa.kclMeqL * (entrada.bagSize as number)) / 1000
  // ELE-K-08: aviso se KCl da faixa + K⁺ do fluido-base > 60 mEq/L, estrito, em decimal exato, em
  // qualquer faixa (resposta 10 do dono); cálculo e teto não mudam.
  const avisoConcentracao = maiorQue(somar(decimalDoNumero(faixa.kclMeqL), decimalDoNumero(kBase)), AVISO_CONCENTRACAO)
  const avisos: string[] = [K_AVISOS.diureseFuncaoRenal, K_AVISOS.infusoesNaoSomadas]
  if (avisoConcentracao) avisos.push(K_AVISOS.concentracaoAcima60)

  return engineOk(
    {
      value: {
        faixa: faixa.rotulo,
        kclMeqL: faixa.kclMeqL,
        kclMeqNoFrasco,
        kclMlAdicionar: kclMeqNoFrasco / (entrada.kclConc as number),
        kFluidoBaseMeqL: kBase,
        concTotalMeqL,
        doseMeqH: (concTotalMeqL * fluidRate) / 1000,
        doseMeqKgH,
        tetoMeqKgH: K_TETO_MEQ_KG_H,
        avisos,
      },
      ...VERSOES,
      reviewedRuleIds: [
        'ELE-K-01', 'ELE-K-02', 'ELE-K-03', 'ELE-K-05', 'ELE-K-06', 'ELE-GER-02',
        ...(avisoConcentracao ? ['ELE-K-08'] : []),
      ],
    },
    RESULTADO_INVALIDO,
  )
}

// ─── BICARBONATO ─────────────────────────────────────────────────────────────

/** ELE-HC-01: NaHCO₃ (mEq) = 0,3 × peso (kg) × déficit de base (mEq/L), déficit = |BE| (ELE-HC-04). */
export const BICARBONATO_COEFICIENTE = 0.3
/** ELE-HC-02: extremos "um quarto a metade"; o sistema não escolhe a fração. */
export const BICARBONATO_FRACOES = [0.25, 0.5] as const

export const HC_AVISOS = {
  fracaoLentamente: 'ELE_HC_AVISO_FRACAO_LENTAMENTE', // ELE-HC-03, TXT-HC-05
  gasometria30Min: 'ELE_HC_AVISO_GASOMETRIA_30_MIN', // ELE-HC-03, TXT-HC-06
} as const

export type EntradaBicarbonato = {
  /** base excess (mEq/L) COM SINAL, como sai na gasometria (resposta 6 do dono) */
  baseExcessMeqL: number | null
  /** peso (kg) */
  pesoKg: number | null
}

export type BicarbonatoResultado = {
  /** Resultado da fórmula (100%); exibido como TOTAL, não como dose (ELE-HC-05, resposta 7). */
  resultadoFormulaMeq: number
  dose25Meq: number
  dose50Meq: number
  avisos: string[]
}

const ZERO_EXATO = BigInt(0)

export function calcularBicarbonato(
  entrada: EntradaBicarbonato,
  estado: EletrolitosEstado = ELETROLITOS_ESTADO,
): ClinicalEngineResult<BicarbonatoResultado> {
  if (!eletrolitosLiberado(estado)) return bloqueio('ELE_SUSPENSO') // ELE-GER-03
  // ELE-GER-01: BE ausente ou não finito; peso ausente, zero, negativo ou não finito.
  const invalidos = [
    ...(typeof entrada.baseExcessMeqL === 'number' && Number.isFinite(entrada.baseExcessMeqL) ? [] : ['baseExcessMeqL']),
    ...(isPositiveFinite(entrada.pesoKg) ? [] : ['pesoKg']),
  ]
  if (invalidos.length > 0) return bloqueio('ELE_ENTRADA_INVALIDA', invalidos)
  const baseExcess = entrada.baseExcessMeqL as number
  // ELE-HC-04 (resposta 6): só BE < 0 calcula. O sinal é decidido em decimal exato: zero e "−0"
  // (cuja forma decimal é 0) bloqueiam, como qualquer BE positivo.
  if (!(decimalDoNumero(baseExcess).mantissa < ZERO_EXATO)) return bloqueio('ELE_HC_BE_NAO_NEGATIVO', ['baseExcessMeqL'])
  const deficitBaseMeqL = -baseExcess // |BE| com BE < 0
  const resultadoFormulaMeq = BICARBONATO_COEFICIENTE * (entrada.pesoKg as number) * deficitBaseMeqL
  return engineOk(
    {
      value: {
        resultadoFormulaMeq,
        dose25Meq: resultadoFormulaMeq * BICARBONATO_FRACOES[0],
        dose50Meq: resultadoFormulaMeq * BICARBONATO_FRACOES[1],
        avisos: [HC_AVISOS.fracaoLentamente, HC_AVISOS.gasometria30Min],
      },
      ...VERSOES,
      reviewedRuleIds: ['ELE-HC-01', 'ELE-HC-02', 'ELE-HC-03', 'ELE-HC-04', 'ELE-HC-05', 'ELE-GER-02'],
    },
    RESULTADO_INVALIDO,
  )
}

// ─── CÁLCIO ──────────────────────────────────────────────────────────────────

export const CALCIO_ESPECIES = ['cao', 'gato'] as const
export type CalcioEspecie = (typeof CALCIO_ESPECIES)[number]

/** ELE-CA-02: a saída identifica o sal e a concentração. */
export const CALCIO_APRESENTACOES = {
  gluconato_10: { sal: 'gluconato de cálcio', concentracao: '10%' },
  cloreto_10: { sal: 'cloreto de cálcio', concentracao: '10%' },
} as const
export type CalcioApresentacao = keyof typeof CALCIO_APRESENTACOES

/**
 * ELE-CA-03: faixa da dose IV INICIAL (mL/kg da solução a 10%), limites inclusivos, como
 * declarada pelo dono (BSAVA, p. 60). Cloreto no gato ausente de propósito (ELE-CA-04).
 */
export const CALCIO_FAIXAS_INICIAIS_ML_KG: {
  readonly [E in CalcioEspecie]: { readonly [A in CalcioApresentacao]?: readonly [number, number] }
} = {
  cao: { gluconato_10: [0.5, 1.5], cloreto_10: [0.05, 0.1] },
  gato: { gluconato_10: [1.0, 1.5] },
}

/** ELE-CA-01: unidade do cálcio ionizado (resposta 1 do dono, 2026-12-03). */
export const CALCIO_IONIZADO_UNIDADE = 'mmol/L'

export const CA_AVISOS = {
  interpretarIonizado: 'ELE_CA_AVISO_INTERPRETAR_IONIZADO', // ELE-CA-05, TXT-CA-05
  calcioTotal: 'ELE_CA_AVISO_CALCIO_TOTAL', // ELE-CA-05, TXT-CA-06
  ecg: 'ELE_CA_AVISO_ECG', // ELE-CA-05, TXT-CA-07
  soAdministracaoInicial: 'ELE_CA_AVISO_SO_ADMINISTRACAO_INICIAL', // ELE-CA-05, TXT-CA-08
} as const

export type EntradaCalcio = {
  especie: string | null
  apresentacao: string | null
  /** cálcio ionizado medido, em mmol/L (resposta 1); sem corte */
  caIonizado: number | null
  /** peso (kg) */
  pesoKg: number | null
  /** dose (mL/kg da solução a 10%) */
  doseMlKg: number | null
}

export type CalcioResultado = {
  especie: CalcioEspecie
  apresentacao: CalcioApresentacao
  sal: string
  concentracao: string
  caIonizado: number
  caIonizadoUnidade: string
  doseMlKg: number
  /** peso (kg) como recebido: a apresentação calcula o volume exibido em decimal exato (ELE-CA-06). */
  pesoKg: number
  faixaMlKg: readonly [number, number]
  /**
   * Volume bruto (ponto flutuante). ELE-CA-06 (resposta 3): a tela mostra dose × peso com 2 casas
   * TRUNCADAS, em decimal exato a partir de `doseMlKg` e `pesoKg`, nunca a partir deste número.
   */
  volumeMl: number
  avisos: string[]
}

function isEspecie(value: unknown): value is CalcioEspecie {
  return (CALCIO_ESPECIES as readonly unknown[]).includes(value)
}

function isApresentacao(value: unknown): value is CalcioApresentacao {
  return typeof value === 'string' && Object.hasOwn(CALCIO_APRESENTACOES, value)
}

/** Seletor sem escolha: nada enviado (null/undefined) ou a opção vazia (""). */
function apresentacaoAusente(value: unknown): boolean {
  return value === null || value === undefined || value === ''
}

const CAMPOS_POSITIVOS_CA = ['caIonizado', 'pesoKg', 'doseMlKg'] as const

export function calcularCalcio(
  entrada: EntradaCalcio,
  estado: EletrolitosEstado = ELETROLITOS_ESTADO,
): ClinicalEngineResult<CalcioResultado> {
  if (!eletrolitosLiberado(estado)) return bloqueio('ELE_SUSPENSO') // ELE-GER-03
  const invalidos: string[] = []
  if (!isEspecie(entrada.especie)) invalidos.push('especie') // ELE-CA-02
  // Resposta 11 (seletor sem escolha): apresentação AUSENTE é entrada obrigatória que falta, não
  // produto desconhecido; este fica só para valor informado fora da lista (golden C29, I06).
  if (apresentacaoAusente(entrada.apresentacao)) invalidos.push('apresentacao') // ELE-CA-02, ELE-GER-01
  for (const campo of CAMPOS_POSITIVOS_CA) if (!isPositiveFinite(entrada[campo])) invalidos.push(campo) // ELE-CA-01, ELE-GER-01
  if (invalidos.length > 0) return bloqueio('ELE_ENTRADA_INVALIDA', invalidos)
  if (!isApresentacao(entrada.apresentacao)) return bloqueio('ELE_CA_PRODUTO_DESCONHECIDO', ['apresentacao']) // ELE-CA-02
  const especie = entrada.especie as CalcioEspecie
  const apresentacao = entrada.apresentacao
  const faixa = CALCIO_FAIXAS_INICIAIS_ML_KG[especie][apresentacao]
  if (!faixa) return bloqueio('ELE_CA_PRODUTO_PENDENTE') // ELE-CA-04
  const doseMlKg = entrada.doseMlKg as number
  const pesoKg = entrada.pesoKg as number
  // ELE-CA-03 (resposta 2): dose digitada, sem arredondar, limites inclusivos, comparada em decimal
  // exato; abaixo do mínimo ou acima do máximo bloqueia.
  const dose = decimalDoNumero(doseMlKg)
  if (menorQue(dose, decimalDoNumero(faixa[0])) || maiorQue(dose, decimalDoNumero(faixa[1]))) {
    return bloqueio('ELE_CA_DOSE_FORA_DA_FAIXA', ['doseMlKg'])
  }

  return engineOk(
    {
      value: {
        especie,
        apresentacao,
        ...CALCIO_APRESENTACOES[apresentacao],
        caIonizado: entrada.caIonizado as number,
        caIonizadoUnidade: CALCIO_IONIZADO_UNIDADE,
        doseMlKg,
        pesoKg,
        faixaMlKg: faixa,
        volumeMl: doseMlKg * pesoKg,
        avisos: [CA_AVISOS.interpretarIonizado, CA_AVISOS.calcioTotal, CA_AVISOS.ecg, CA_AVISOS.soAdministracaoInicial],
      },
      ...VERSOES,
      reviewedRuleIds: ['ELE-CA-01', 'ELE-CA-02', 'ELE-CA-03', 'ELE-CA-05', 'ELE-CA-06', 'ELE-GER-02'],
    },
    RESULTADO_INVALIDO,
  )
}

// ─── FÓSFORO IV (Onda F) ─────────────────────────────────────────────────────

/** ELE-P-01: cálculo IV só com fósforo sérico < 1,5 mg/dL (resposta A). */
export const FOSFORO_CORTE_IV_MG_DL = 1.5
/** ELE-P-04: fósforo ≥ 3,0 mg/dL (inclusive 3,0) recebe só a mensagem exata do dono (item 4). */
export const FOSFORO_CORTE_SEM_CALCULO_MG_DL = 3.0
/** ELE-P-02: taxa inicial do projeto, escolha de protocolo do dono (resposta A). */
export const FOSFORO_TAXA_MMOL_KG_H = 0.02
/** ELE-P-02: duração da taxa (resposta A). */
export const FOSFORO_DURACAO_H = 6
/** ELE-P-05: faixa publicada informada pelo dono; só exibição, nunca usada no cálculo. */
export const FOSFORO_FAIXA_PUBLICADA_MMOL_KG_H = [0.01, 0.03] as const

export const P_AVISOS = {
  indicacaoClinica: 'ELE_P_AVISO_INDICACAO_CLINICA', // ELE-P-05, TXT-P-04
  faixaPublicada: 'ELE_P_AVISO_FAIXA_PUBLICADA', // ELE-P-05, TXT-P-05
  novaDosagem6h: 'ELE_P_AVISO_NOVA_DOSAGEM_6H', // ELE-P-05, TXT-P-06
  contraindicacao: 'ELE_P_AVISO_CONTRAINDICACAO', // ELE-P-05, TXT-P-07
} as const

export type EntradaFosforoIV = {
  /** fósforo sérico (mg/dL) */
  fosforoSericoMgDl: number | null
  /** peso (kg) */
  pesoKg: number | null
}

export type FosforoIVResultado = {
  /** Taxa por kg (mmol/kg/h); sempre `FOSFORO_TAXA_MMOL_KG_H`. */
  taxaMmolKgH: number
  /** Taxa absoluta (mmol/h), campo distinto da taxa por kg. */
  taxaMmolH: number
  duracaoH: number
  totalMmol: number
  faixaPublicadaMmolKgH: readonly [number, number]
  avisos: string[]
}

const CAMPOS_P = ['fosforoSericoMgDl', 'pesoKg'] as const

export function calcularFosforoIV(
  entrada: EntradaFosforoIV,
  estado: EletrolitosEstado = ELETROLITOS_ESTADO,
): ClinicalEngineResult<FosforoIVResultado> {
  if (!eletrolitosLiberado(estado)) return bloqueio('ELE_SUSPENSO') // ELE-GER-03
  const invalidos = CAMPOS_P.filter((campo) => !isPositiveFinite(entrada[campo])) // ELE-P-01, ELE-GER-01
  if (invalidos.length > 0) return bloqueio('ELE_ENTRADA_INVALIDA', invalidos)
  const fosforo = entrada.fosforoSericoMgDl as number
  if (fosforo >= FOSFORO_CORTE_SEM_CALCULO_MG_DL) return bloqueio('ELE_P_SEM_CALCULO_IV_ACIMA') // ELE-P-04
  if (fosforo >= FOSFORO_CORTE_IV_MG_DL) return bloqueio('ELE_P_SEM_CALCULO_IV') // ELE-P-03
  const taxaMmolH = FOSFORO_TAXA_MMOL_KG_H * (entrada.pesoKg as number) // ELE-P-02
  return engineOk(
    {
      value: {
        taxaMmolKgH: FOSFORO_TAXA_MMOL_KG_H,
        taxaMmolH,
        duracaoH: FOSFORO_DURACAO_H,
        totalMmol: taxaMmolH * FOSFORO_DURACAO_H,
        faixaPublicadaMmolKgH: FOSFORO_FAIXA_PUBLICADA_MMOL_KG_H,
        avisos: [P_AVISOS.indicacaoClinica, P_AVISOS.faixaPublicada, P_AVISOS.novaDosagem6h, P_AVISOS.contraindicacao],
      },
      ...VERSOES,
      reviewedRuleIds: ['ELE-P-01', 'ELE-P-02', 'ELE-P-05', 'ELE-GER-02'],
    },
    RESULTADO_INVALIDO,
  )
}
