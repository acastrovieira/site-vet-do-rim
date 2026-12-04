/**
 * @file reposicao-eletrolitica-calculator.ts
 * Motor novo da Reposição Eletrolítica (`eletrolitos-1.2.2`: HOMOL-001 e os complementos da
 * HOMOL-001.2, com o catálogo `clinical/eletrolitos-produtos.ts`), escrito no caminho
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
import { CALCIO_ELEMENTAR_MG_POR_ML, FOSFATO_PRODUTOS, NAHCO3_8_4_MEQ_POR_ML, isFosfatoProduto, type FosfatoProduto } from './clinical/eletrolitos-produtos.ts'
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
  ELE_P_SEM_CALCULO_IV: 'Fósforo sérico de 1,5 a menos de 3,0 mg/dL: sem cálculo intravenoso automático. Considere a via oral; se a via oral não for possível, a decisão é clínica individual.', // TXT-P-02 (trecho da faixa: resposta 9 do dono, HOMOL-001.2)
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
  // ELE-K-06, TXT-K-09: desde a 1.2.0 só "outras infusões" (revogação 1 da HOMOL-001.2: o K⁺ do
  // fosfato de potássio entra no teto pela pergunta do ELE-K-10). O código foi mantido (decisão 13).
  infusoesNaoSomadas: 'ELE_K_AVISO_INFUSOES_NAO_SOMADAS',
  concentracaoAcima60: 'ELE_K_AVISO_CONCENTRACAO_ACIMA_60_MEQ_L', // ELE-K-08, TXT-K-11
  totalIncompletoFosfato: 'ELE_K_AVISO_TOTAL_INCOMPLETO_FOSFATO', // ELE-K-10, TXT-K-12 (material §2)
} as const

/**
 * ELE-K-10 (resposta 5 do dono, "entra na soma"; forma a: "a aba de potássio pergunta se o paciente
 * recebe fosfato de potássio, pede a taxa e soma sozinha"): respostas da pergunta obrigatória, sem
 * resposta pré-marcada. A terceira vem do material §2 (total de K⁺ incompleto até identificar a
 * concentração; `[DECISÃO DE DESENHO @po]` 12).
 */
export const K_FOSFATO_RESPOSTAS = ['nao', 'fosfato_potassio_vmg', 'outro_produto'] as const
export type KFosfatoResposta = (typeof K_FOSFATO_RESPOSTAS)[number]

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
  /** ELE-K-10: "O paciente recebe fosfato de potássio?" (uma de `K_FOSFATO_RESPOSTAS`); obrigatória */
  fosfatoK: string | null
  /**
   * ELE-K-10: taxa do fosfato de potássio VMG em mmol/h (`[DECISÃO DE DESENHO @po]` 8); obrigatória e
   * positiva só com `fosfato_potassio_vmg`; ignorada nas outras respostas. A aba não lê a do fósforo.
   */
  fosfatoTaxaMmolH: number | null
}

/** ELE-K-10, só com o fosfato VMG: brutos para a tela e as entradas que a exibição exata usa. */
export type PotassioFosfato = {
  produto: FosfatoProduto
  taxaMmolH: number
  /** K⁺ do fosfato (mEq/h) = taxa ÷ 1,1 × 2 (bruto, ponto flutuante) */
  kMeqH: number
  /** K⁺ total com o fosfato (mEq/kg/h) = (dose da bolsa + K⁺ do fosfato) ÷ peso (bruto) */
  kTotalMeqKgH: number
  pesoKg: number
  vazaoMlH: number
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
  /** Só com a resposta "Sim, fosfato de potássio VMG" (ELE-K-10); ausente nas outras. */
  fosfato?: PotassioFosfato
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

/**
 * ELE-K-03 + ELE-K-10 exato, com o K⁺ do fosfato VMG (resposta 5): (KCl + K⁺ base) × vazão ÷ 1000 +
 * taxa ÷ (mmol/mL) × (mEq/mL) > teto × peso, sem divisão: os dois lados multiplicados por
 * 1000 × mmol/mL. Estrito; igual ao teto não excede.
 */
function excedeTetoComFosfatoExato(kclMeqL: number, kBase: number, fluidRate: number, w: number, taxaMmolH: number, produto: FosfatoProduto): boolean {
  const { fosfatoMmolPorMl, potassioMeqPorMl } = FOSFATO_PRODUTOS[produto]
  const mmolPorMl = decimalDoNumero(fosfatoMmolPorMl)
  const bolsa = multiplicar(somar(decimalDoNumero(kclMeqL), decimalDoNumero(kBase)), decimalDoNumero(fluidRate), mmolPorMl)
  const fosfato = multiplicar(decimalDoNumero(taxaMmolH), decimalDoNumero(potassioMeqPorMl), MIL)
  return maiorQue(somar(bolsa, fosfato), multiplicar(decimalDoNumero(K_TETO_MEQ_KG_H), decimalDoNumero(w), MIL, mmolPorMl))
}

function isKFosfatoResposta(value: unknown): value is KFosfatoResposta {
  return (K_FOSFATO_RESPOSTAS as readonly unknown[]).includes(value)
}

export function calcularPotassio(
  entrada: EntradaPotassio,
  estado: EletrolitosEstado = ELETROLITOS_ESTADO,
): ClinicalEngineResult<PotassioResultado> {
  if (!eletrolitosLiberado(estado)) return bloqueio('ELE_SUSPENSO') // ELE-GER-03
  const invalidos: string[] = CAMPOS_POSITIVOS_K.filter((campo) => !isPositiveFinite(entrada[campo])) // ELE-GER-01
  if (!isNonNegativeFinite(entrada.kFluidoBaseMeqL)) invalidos.push('kFluidoBaseMeqL') // ELE-K-06
  // ELE-K-10: resposta obrigatória (sem padrão); com o VMG, taxa obrigatória e positiva.
  if (!isKFosfatoResposta(entrada.fosfatoK)) invalidos.push('fosfatoK')
  else if (entrada.fosfatoK === 'fosfato_potassio_vmg' && !isPositiveFinite(entrada.fosfatoTaxaMmolH)) invalidos.push('fosfatoTaxaMmolH')
  if (invalidos.length > 0) return bloqueio('ELE_ENTRADA_INVALIDA', invalidos)
  const k = entrada.k as number
  const w = entrada.w as number
  const fluidRate = entrada.fluidRate as number
  const kBase = entrada.kFluidoBaseMeqL as number
  const resposta = entrada.fosfatoK as KFosfatoResposta
  const taxaFosfato = resposta === 'fosfato_potassio_vmg' ? (entrada.fosfatoTaxaMmolH as number) : null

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
  // ELE-K-10: com o fosfato VMG, o K⁺ dele entra na soma do teto (mesmo bloqueio, sem números).
  const excede = taxaFosfato === null
    ? excedeTetoExato(faixa.kclMeqL, kBase, fluidRate, w)
    : excedeTetoComFosfatoExato(faixa.kclMeqL, kBase, fluidRate, w, taxaFosfato, 'fosfato_potassio_vmg')
  if (excede) return bloqueio('ELE_K_ACIMA_TETO') // ELE-K-07

  // ELE-K-02: KCl da faixa escalado ao frasco e convertido em mL.
  const kclMeqNoFrasco = (faixa.kclMeqL * (entrada.bagSize as number)) / 1000
  // ELE-K-08: aviso se KCl da faixa + K⁺ do fluido-base > 60 mEq/L, estrito, em decimal exato, em
  // qualquer faixa (resposta 10 do dono); cálculo e teto não mudam.
  const avisoConcentracao = maiorQue(somar(decimalDoNumero(faixa.kclMeqL), decimalDoNumero(kBase)), AVISO_CONCENTRACAO)
  const avisos: string[] = [K_AVISOS.diureseFuncaoRenal, K_AVISOS.infusoesNaoSomadas]
  if (avisoConcentracao) avisos.push(K_AVISOS.concentracaoAcima60)
  // ELE-K-10 (e): outro produto ou concentração não identificada: o teto usa só a bolsa e o total
  // de K⁺ é sinalizado como incompleto (material §2).
  if (resposta === 'outro_produto') avisos.push(K_AVISOS.totalIncompletoFosfato)

  const doseMeqH = (concTotalMeqL * fluidRate) / 1000
  const valor: PotassioResultado = {
    faixa: faixa.rotulo,
    kclMeqL: faixa.kclMeqL,
    kclMeqNoFrasco,
    kclMlAdicionar: kclMeqNoFrasco / (entrada.kclConc as number),
    kFluidoBaseMeqL: kBase,
    concTotalMeqL,
    doseMeqH,
    doseMeqKgH,
    tetoMeqKgH: K_TETO_MEQ_KG_H,
    avisos,
  }
  if (taxaFosfato !== null) {
    const produto = FOSFATO_PRODUTOS.fosfato_potassio_vmg
    const kMeqH = (taxaFosfato / produto.fosfatoMmolPorMl) * produto.potassioMeqPorMl
    valor.fosfato = { produto: 'fosfato_potassio_vmg', taxaMmolH: taxaFosfato, kMeqH, kTotalMeqKgH: (doseMeqH + kMeqH) / w, pesoKg: w, vazaoMlH: fluidRate }
  }

  return engineOk(
    {
      value: valor,
      ...VERSOES,
      reviewedRuleIds: [
        'ELE-K-01', 'ELE-K-02', 'ELE-K-03', 'ELE-K-05', 'ELE-K-06', 'ELE-GER-02',
        ...(avisoConcentracao ? ['ELE-K-08'] : []),
        // Resposta "Não": resultado idêntico ao da 1.1.0 (AC24 f), inclusive as regras revistas.
        ...(resposta === 'nao' ? [] : ['ELE-K-10']),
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
  /**
   * ELE-HC-07 (HOMOL-001.2, AC26; correção do dono de 2026-12-04, "Diluição do bicarbonato —
   * correção do dono"): volume final TOTAL após a diluição (mL) de cada dose indicada, opcional e
   * independente. Ausente ou null = sem diluição daquela dose. O total (100%) não tem diluição.
   * Menor que o volume calculado da dose (solução a 8,4%) é entrada inválida; igual é aceito.
   */
  volumeFinalDose25Ml?: number | null
  volumeFinalDose50Ml?: number | null
  /**
   * ELE-HC-07 (`eletrolitos-1.2.1`, DIL-ELE-01 do QA): a outra face da diluição, quando é o diluente
   * que manda (dois campos ligados, decisão do dono de 2026-12-04). O volume final EXATO é montado
   * aqui: volume exato da dose + diluente, sem passar por texto truncado. Tem de ser ≥ 0; **0 = sem
   * diluição** (resposta do dono "1 sim", 2026-12-04), resultado idêntico ao sem diluição. Informar
   * volume final e diluente da mesma dose é entrada inválida (um só lado manda).
   */
  diluenteDose25Ml?: number | null
  diluenteDose50Ml?: number | null
}

/** ELE-HC-07: uma dose diluída. Brutos; a tela trunca em decimal exato. */
export type BicarbonatoDiluicao = {
  /** volume final = volume a administrar (mL); com o diluente, volume da dose + diluente (bruto) */
  volumeFinalMl: number
  /** diluente informado (mL), quando foi ele que mandou: a tela monta o volume final exato com ele */
  diluenteMl?: number
  /** concentração após a diluição (mEq/mL) = mEq da dose ÷ volume final */
  concentracaoMeqMl: number
}

export type BicarbonatoResultado = {
  /** Resultado da fórmula (100%); exibido como TOTAL, não como dose (ELE-HC-05, resposta 7). */
  resultadoFormulaMeq: number
  dose25Meq: number
  dose50Meq: number
  /**
   * ELE-HC-06 (HOMOL-001.2, AC7; resposta 7: "bicarbonato sempre 8,4%"): os mesmos três valores
   * em mL da solução a 8,4% (1 mEq/mL), brutos. A tela trunca em 2 casas, em decimal exato a partir
   * do peso e do déficit de base abaixo, nunca destes números.
   */
  volume8_4Ml: { total: number; dose25: number; dose50: number }
  /** Entradas que a exibição exata usa (ELE-HC-06): déficit de base = |BE| e peso, como recebidos. */
  deficitBaseMeqL: number
  pesoKg: number
  avisos: string[]
  /** ELE-HC-07 (AC26): só a dose com volume final informado. */
  diluicao25?: BicarbonatoDiluicao
  diluicao50?: BicarbonatoDiluicao
}

const CAMPOS_DILUICAO_HC = [
  { volumeFinal: 'volumeFinalDose25Ml', diluente: 'diluenteDose25Ml' },
  { volumeFinal: 'volumeFinalDose50Ml', diluente: 'diluenteDose50Ml' },
] as const

function informado(valor: number | null | undefined): boolean {
  return valor !== null && valor !== undefined
}

/** Diluente informado válido: número finito ≥ 0 (DIL-ELE-01; 0 = sem diluição). */
function diluenteValido(valor: number | null | undefined): boolean {
  return typeof valor === 'number' && Number.isFinite(valor) && valor >= 0
}

/** Diluente informado e maior que zero, em decimal exato (0 e "0,00" = sem diluição). */
function diluenteAdicionado(valor: number | null | undefined): valor is number {
  return typeof valor === 'number' && decimalDoNumero(valor).mantissa > BigInt(0)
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
  // ELE-HC-07 (AC26): volume final informado tem de ser positivo e finito; diluente, finito e ≥ 0;
  // os dois na mesma dose é ambíguo (um só lado manda).
  for (const { volumeFinal, diluente } of CAMPOS_DILUICAO_HC) {
    const comVolume = informado(entrada[volumeFinal])
    const comDiluente = informado(entrada[diluente])
    if (comVolume && (comDiluente || !isPositiveFinite(entrada[volumeFinal]))) invalidos.push(volumeFinal)
    if (comDiluente && (comVolume || !diluenteValido(entrada[diluente]))) invalidos.push(diluente)
  }
  if (invalidos.length > 0) return bloqueio('ELE_ENTRADA_INVALIDA', invalidos)
  const baseExcess = entrada.baseExcessMeqL as number
  // ELE-HC-04 (resposta 6): só BE < 0 calcula. O sinal é decidido em decimal exato: zero e "−0"
  // (cuja forma decimal é 0) bloqueiam, como qualquer BE positivo.
  if (!(decimalDoNumero(baseExcess).mantissa < ZERO_EXATO)) return bloqueio('ELE_HC_BE_NAO_NEGATIVO', ['baseExcessMeqL'])
  const deficitBaseMeqL = -baseExcess // |BE| com BE < 0
  const pesoKg = entrada.pesoKg as number
  const resultadoFormulaMeq = BICARBONATO_COEFICIENTE * pesoKg * deficitBaseMeqL
  const dose25Meq = resultadoFormulaMeq * BICARBONATO_FRACOES[0]
  const dose50Meq = resultadoFormulaMeq * BICARBONATO_FRACOES[1]
  const regras = ['ELE-HC-01', 'ELE-HC-02', 'ELE-HC-03', 'ELE-HC-04', 'ELE-HC-05', 'ELE-HC-06']
  // ELE-HC-07 (AC26 c): volume final < volume calculado da dose (exato: volume final × 1 mEq/mL <
  // 0,3 × peso × déficit × fração) é impossível; igual é aceito. Sem número no bloqueio.
  const totalExato = multiplicar(decimalDoNumero(BICARBONATO_COEFICIENTE), decimalDoNumero(pesoKg), decimalDoNumero(deficitBaseMeqL))
  // Com o diluente no comando não há o que comparar: diluente ≥ 0 já garante volume final ≥ dose.
  const menores = CAMPOS_DILUICAO_HC.filter(({ volumeFinal: campo }, i) => {
    const volumeFinal = entrada[campo]
    if (!informado(volumeFinal)) return false
    const doseExata = multiplicar(totalExato, decimalDoNumero(BICARBONATO_FRACOES[i]))
    return menorQue(multiplicar(decimalDoNumero(volumeFinal as number), decimalDoNumero(NAHCO3_8_4_MEQ_POR_ML)), doseExata)
  }).map(({ volumeFinal }) => volumeFinal)
  if (menores.length > 0) return bloqueio('ELE_ENTRADA_INVALIDA', menores)
  const diluir = (volumeFinal: number | null | undefined, diluente: number | null | undefined, doseMeq: number): BicarbonatoDiluicao | undefined => {
    if (informado(volumeFinal)) return { volumeFinalMl: volumeFinal as number, concentracaoMeqMl: doseMeq / (volumeFinal as number) }
    if (!diluenteAdicionado(diluente)) return undefined // diluente vazio ou 0: sem diluição
    const volumeFinalMl = doseMeq / NAHCO3_8_4_MEQ_POR_ML + diluente
    return { volumeFinalMl, diluenteMl: diluente, concentracaoMeqMl: doseMeq / volumeFinalMl }
  }
  const diluicao25 = diluir(entrada.volumeFinalDose25Ml, entrada.diluenteDose25Ml, dose25Meq)
  const diluicao50 = diluir(entrada.volumeFinalDose50Ml, entrada.diluenteDose50Ml, dose50Meq)
  if (diluicao25 || diluicao50) regras.push('ELE-HC-07')
  return engineOk(
    {
      value: {
        resultadoFormulaMeq,
        dose25Meq,
        dose50Meq,
        // ELE-HC-06: mL = mEq ÷ 1 mEq/mL (NaHCO₃ 8,4%).
        volume8_4Ml: { total: resultadoFormulaMeq / NAHCO3_8_4_MEQ_POR_ML, dose25: dose25Meq / NAHCO3_8_4_MEQ_POR_ML, dose50: dose50Meq / NAHCO3_8_4_MEQ_POR_ML },
        deficitBaseMeqL,
        pesoKg,
        avisos: [HC_AVISOS.fracaoLentamente, HC_AVISOS.gasometria30Min],
        ...(diluicao25 ? { diluicao25 } : {}),
        ...(diluicao50 ? { diluicao50 } : {}),
      },
      ...VERSOES,
      reviewedRuleIds: [...regras, 'ELE-GER-02'],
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

/**
 * Avisos fixos do cálcio. O antigo aviso de ECG da mãe (`TXT-CA-07`) foi REVOGADO pelo dono em
 * 2026-12-04 ("Deixa o só o texto do bsava", revogação 2 da HOMOL-001.2): no lugar dele, todo `ok`
 * recebe o texto de tempo de infusão do BSAVA (ELE-CA-08), que já traz "Monitorar o ECG, se possível".
 */
export const CA_AVISOS = {
  interpretarIonizado: 'ELE_CA_AVISO_INTERPRETAR_IONIZADO', // ELE-CA-05, TXT-CA-05
  calcioTotal: 'ELE_CA_AVISO_CALCIO_TOTAL', // ELE-CA-05, TXT-CA-06
  tempoInfusao: 'ELE_CA_AVISO_TEMPO_INFUSAO', // ELE-CA-08, TXT-CA-12 (texto do dono)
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
  /**
   * ELE-CA-07 (HOMOL-001.2, AC5), só com gluconato de cálcio 10%: mg de Ca elementar = volume EXATO
   * (dose × peso) × 9,3 mg/mL, bruto. A tela trunca em 2 casas, em decimal exato a partir da dose e
   * do peso (resposta 6: "usa o volume exato"). Ausente com cloreto (fator oculto, AC6).
   */
  caElementarMg?: number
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

  const volumeMl = doseMlKg * pesoKg
  const gluconato = apresentacao === 'gluconato_10'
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
        volumeMl,
        ...(gluconato ? { caElementarMg: volumeMl * CALCIO_ELEMENTAR_MG_POR_ML.gluconato_10 } : {}), // ELE-CA-07
        // ELE-CA-08: todo `ok` (gluconato cão e gato; cloreto em cão) recebe o texto de infusão.
        avisos: [CA_AVISOS.interpretarIonizado, CA_AVISOS.calcioTotal, CA_AVISOS.tempoInfusao, CA_AVISOS.soAdministracaoInicial],
      },
      ...VERSOES,
      reviewedRuleIds: ['ELE-CA-01', 'ELE-CA-02', 'ELE-CA-03', 'ELE-CA-05', 'ELE-CA-06', ...(gluconato ? ['ELE-CA-07'] : []), 'ELE-CA-08', 'ELE-GER-02'],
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
  /**
   * ELE-P-06 (HOMOL-001.2, AC3): produto de fosfato, opcional. Sem escolha (ausente, null ou ""),
   * só os mmol ("Enquanto o produto estiver indefinido, mostrar apenas os mmol").
   */
  produto?: string | null
  /**
   * ELE-P-08 (AC25): volume final após diluição (mL), opcional e só com produto; ausente ou null =
   * sem diluição. Menor que o volume total do produto (exato) é entrada inválida; igual é aceito.
   */
  volumeFinalMl?: number | null
  /**
   * ELE-P-08 (`eletrolitos-1.2.1`, DIL-ELE-01 do QA): diluente adicionado (mL), quando é ele que manda
   * (dois campos ligados). O volume final EXATO é montado aqui: total ÷ mmol/mL + diluente. Só com
   * produto; finito e ≥ 0; **0 = sem diluição** (resposta do dono "1 sim", 2026-12-04). Informar
   * volume final e diluente juntos é entrada inválida (um só lado manda).
   */
  diluenteMl?: number | null
}

/** ELE-P-06/07/08, só com produto escolhido: brutos para a tela (a tela trunca em decimal exato). */
export type FosforoProduto = {
  produto: FosfatoProduto
  /** volume total do produto a aspirar (mL) = total ÷ mmol/mL */
  volumeMl: number
  /** taxa do produto sem diluição (mL/h) = taxa ÷ mmol/mL */
  taxaMlH: number
  /** K⁺ fornecido (mEq) = volume × mEq/mL */
  kMeq: number
  /** K⁺ por hora (mEq/h) = taxa do produto × mEq/mL */
  kMeqH: number
  /** peso como recebido: a tela recalcula total e taxa em decimal exato */
  pesoKg: number
  /** ELE-P-08: só com volume final informado */
  diluicao?: {
    /** volume final (mL); com o diluente, volume do produto + diluente (bruto) */
    volumeFinalMl: number
    /** diluente informado (mL), quando foi ele que mandou: a tela monta o volume final exato com ele */
    diluenteMl?: number
    /** concentração após a diluição (mmol de fosfato/mL) = total ÷ volume final */
    concentracaoMmolMl: number
    /** taxa ajustada (mL/h) = taxa (mmol/h) ÷ concentração após a diluição */
    taxaMlH: number
  }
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
  /** Só com produto escolhido (AC3); ausente sem produto. */
  produto?: FosforoProduto
}

const CAMPOS_P = ['fosforoSericoMgDl', 'pesoKg'] as const

/** Seletor sem escolha (produto de fosfato). */
function produtoAusente(value: unknown): boolean {
  return value === null || value === undefined || value === ''
}

export function calcularFosforoIV(
  entrada: EntradaFosforoIV,
  estado: EletrolitosEstado = ELETROLITOS_ESTADO,
): ClinicalEngineResult<FosforoIVResultado> {
  if (!eletrolitosLiberado(estado)) return bloqueio('ELE_SUSPENSO') // ELE-GER-03
  const invalidos: string[] = CAMPOS_P.filter((campo) => !isPositiveFinite(entrada[campo])) // ELE-P-01, ELE-GER-01
  const semProduto = produtoAusente(entrada.produto)
  // ELE-P-06: produto informado fora da lista é entrada inválida (só o VMG existe, resposta 4).
  if (!semProduto && !isFosfatoProduto(entrada.produto)) invalidos.push('produto')
  // ELE-P-08: volume final só com produto; informado, tem de ser positivo e finito.
  const volumeFinalInformado = informado(entrada.volumeFinalMl)
  const diluenteInformado = informado(entrada.diluenteMl)
  if (volumeFinalInformado && (semProduto || diluenteInformado || !isPositiveFinite(entrada.volumeFinalMl))) invalidos.push('volumeFinalMl')
  if (diluenteInformado && (semProduto || volumeFinalInformado || !diluenteValido(entrada.diluenteMl))) invalidos.push('diluenteMl')
  if (invalidos.length > 0) return bloqueio('ELE_ENTRADA_INVALIDA', invalidos)
  const fosforo = entrada.fosforoSericoMgDl as number
  if (fosforo >= FOSFORO_CORTE_SEM_CALCULO_MG_DL) return bloqueio('ELE_P_SEM_CALCULO_IV_ACIMA') // ELE-P-04
  if (fosforo >= FOSFORO_CORTE_IV_MG_DL) return bloqueio('ELE_P_SEM_CALCULO_IV') // ELE-P-03
  const pesoKg = entrada.pesoKg as number
  const taxaMmolH = FOSFORO_TAXA_MMOL_KG_H * pesoKg // ELE-P-02
  const totalMmol = taxaMmolH * FOSFORO_DURACAO_H
  const valor: FosforoIVResultado = {
    taxaMmolKgH: FOSFORO_TAXA_MMOL_KG_H,
    taxaMmolH,
    duracaoH: FOSFORO_DURACAO_H,
    totalMmol,
    faixaPublicadaMmolKgH: FOSFORO_FAIXA_PUBLICADA_MMOL_KG_H,
    avisos: [P_AVISOS.indicacaoClinica, P_AVISOS.faixaPublicada, P_AVISOS.novaDosagem6h, P_AVISOS.contraindicacao],
  }
  const regras = ['ELE-P-01', 'ELE-P-02', 'ELE-P-05', 'ELE-GER-02']
  if (!semProduto) {
    const produto = entrada.produto as FosfatoProduto
    const { fosfatoMmolPorMl, potassioMeqPorMl } = FOSFATO_PRODUTOS[produto]
    const volumeMl = totalMmol / fosfatoMmolPorMl // ELE-P-06
    const taxaMlH = taxaMmolH / fosfatoMmolPorMl
    valor.produto = { produto, volumeMl, taxaMlH, kMeq: volumeMl * potassioMeqPorMl, kMeqH: taxaMlH * potassioMeqPorMl, pesoKg } // ELE-P-07
    regras.push('ELE-P-06', 'ELE-P-07')
    if (volumeFinalInformado) {
      const volumeFinalMl = entrada.volumeFinalMl as number
      // ELE-P-08 (c): volume final < volume total do produto (exato: volume final × mmol/mL < total)
      // é impossível (`[DECISÃO DE DESENHO @po]` 10); igual é aceito. Sem número no bloqueio.
      const totalExato = multiplicar(decimalDoNumero(FOSFORO_TAXA_MMOL_KG_H), decimalDoNumero(pesoKg), decimalDoNumero(FOSFORO_DURACAO_H))
      if (menorQue(multiplicar(decimalDoNumero(volumeFinalMl), decimalDoNumero(fosfatoMmolPorMl)), totalExato)) {
        return bloqueio('ELE_ENTRADA_INVALIDA', ['volumeFinalMl'])
      }
      const concentracaoMmolMl = totalMmol / volumeFinalMl
      valor.produto.diluicao = { volumeFinalMl, concentracaoMmolMl, taxaMlH: taxaMmolH / concentracaoMmolMl }
      regras.push('ELE-P-08')
    } else if (diluenteAdicionado(entrada.diluenteMl)) {
      // ELE-P-08 com o diluente no comando (DIL-ELE-01): diluente ≥ 0 já garante volume final ≥ volume
      // do produto; diluente 0 = sem diluição (nem entra aqui).
      const diluenteMl = entrada.diluenteMl
      const volumeFinalMl = volumeMl + diluenteMl
      const concentracaoMmolMl = totalMmol / volumeFinalMl
      valor.produto.diluicao = { volumeFinalMl, diluenteMl, concentracaoMmolMl, taxaMlH: taxaMmolH / concentracaoMmolMl }
      regras.push('ELE-P-08')
    }
  }
  return engineOk({ value: valor, ...VERSOES, reviewedRuleIds: regras }, RESULTADO_INVALIDO)
}
