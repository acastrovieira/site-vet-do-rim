// Leitura dos formulários da Reposição Eletrolítica, sem React e sem DOM (HOMOL-001 AC16;
// CLIN-009 do QA gate da ITER-005, absorvido para esta calculadora).
//
// Por que existe: os campos antigos eram `type="number"` lidos com `parseFloat`; o navegador
// podia descartar a vírgula e "4,5" virar 45. Os campos do componente novo (Onda C) são de
// texto, lidos aqui por `readDecimalInput` (vírgula ou ponto; entrada malformada recusada).
//
// O que NÃO muda: nenhuma regra clínica. Os únicos limites são os `min`/`max` que o HTML do
// componente antigo impunha (legado `ReposicaoEletroliticaLegado.tsx:89,92,95`, sem
// `noValidate`, então o navegador recusava o envio fora deles): K⁺ sérico, peso e vazão do
// fluido, preservados e inclusivos (pergunta 10). Os limites antigos do HCO₃⁻ medido, do alvo
// e da dose de cálcio 0,1–3 saíram com os campos/regra revogados (revisão do dono, itens 2 e
// 3); a faixa da dose de cálcio é regra do motor (ELE-CA-03). Campos novos: K⁺ do fluido-base
// (obrigatório, 0 válido, sem limite superior; pergunta 2), base excess (com sinal, resposta 6),
// cálcio ionizado, dose de cálcio e fósforo sérico (só positivos), espécie e apresentação (só da lista).
// Nenhum limite novo foi criado (`docs/clinical/eletrolitos/01-especificacao-clinica.md` §5).
//
// Também ficam aqui as funções de exibição (01 §4, arredondamento PROPOSTO a assinar): o
// motor devolve só valores brutos (ELE-GER-02).
import { BAG_SIZES_ML, CALCIO_APRESENTACOES, CALCIO_ESPECIES, KCL_CONCENTRATIONS } from '../reposicao-eletrolitica-calculator.ts'
import { decimalDoNumero, multiplicar, semNotacaoCientifica, textoSemPerda, textoTruncado } from '../clinical/decimal-exato.ts'
import { readDecimalInput, type DecimalInput } from './decimal-input.ts'

/** Limites atuais do HTML (min/max inclusivos), lidos de um único lugar. */
export const ELETROLITOS_LIMITES_ENTRADA = {
  kSerum: { min: 0.5, max: 8 },
  weight: { min: 0.5, max: 200 },
  fluidRate: { min: 1, max: 500 },
} as const

export type CampoComLimite = keyof typeof ELETROLITOS_LIMITES_ENTRADA

/**
 * Mensagens de campo. `malformed` repete as palavras da decisão do dono para a IRIS
 * (`ira-form.ts`); as demais são texto de interface a aprovar no inventário de textos
 * (`docs/clinical/eletrolitos/01-especificacao-clinica.md` §6, TXT-GER-06). Zero ou negativo
 * num campo "só positivo" usa `malformed` (nenhum texto novo).
 */
export const ELETROLITOS_FORM_MESSAGES = {
  malformed: 'Resultado não é válido',
  required: 'Campo obrigatório',
  outOfRange: (min: number, max: number) => `Valor fora do limite aceito (${formatLimit(min)} a ${formatLimit(max)})`,
  notAnOption: 'Escolha uma das opções da lista',
} as const

function formatLimit(value: number): string {
  return String(value).replace('.', ',')
}

export type FieldErrors<K extends string> = Partial<Record<K, string>>
export type ParseResult<K extends string, V> = { errors: FieldErrors<K>; values: V | null }

type Read<T = number> = { value: T } | { error: string }

/**
 * `readDecimalInput` sem perda (PARSE-ELE-01, CLIN-ELE-01): número com mais dígitos
 * significativos do que o double guarda (mais de 15) ou que não volta ao mesmo decimal
 * (estouro, subnormal) é RECUSADO como malformado, em vez de arredondado para a fronteira. Assim
 * o motor lê exatamente o decimal digitado (`clinical/decimal-exato.ts`). Só esta calculadora:
 * `decimal-input.ts` (IRIS, controle de peso) não muda.
 */
function lerDecimalExato(raw: string | null | undefined): DecimalInput {
  const read = readDecimalInput(raw)
  if (read.kind !== 'value') return read
  return textoSemPerda((raw as string).trim(), read.value) ? read : { kind: 'invalid' }
}

/** Campo obrigatório com limite atual: vazio, malformado ou fora do limite é erro. */
export function readLimitedField(raw: string | null | undefined, field: CampoComLimite): Read {
  const read = lerDecimalExato(raw)
  if (read.kind === 'empty') return { error: ELETROLITOS_FORM_MESSAGES.required }
  if (read.kind === 'invalid') return { error: ELETROLITOS_FORM_MESSAGES.malformed }
  const { min, max } = ELETROLITOS_LIMITES_ENTRADA[field]
  if (read.value < min || read.value > max) return { error: ELETROLITOS_FORM_MESSAGES.outOfRange(min, max) }
  return { value: read.value }
}

/** Campo obrigatório só positivo, sem limite superior (nenhum limite inventado). */
export function readPositiveField(raw: string | null | undefined): Read {
  const read = lerDecimalExato(raw)
  if (read.kind === 'empty') return { error: ELETROLITOS_FORM_MESSAGES.required }
  if (read.kind === 'invalid' || read.value <= 0) return { error: ELETROLITOS_FORM_MESSAGES.malformed }
  return { value: read.value }
}

/** K⁺ do fluido-base (ELE-K-06; pergunta 2): obrigatório, 0 válido SÓ aqui, sem limite superior. */
export function readNonNegativeField(raw: string | null | undefined): Read {
  const read = lerDecimalExato(raw)
  if (read.kind === 'empty') return { error: ELETROLITOS_FORM_MESSAGES.required }
  if (read.kind === 'invalid') return { error: ELETROLITOS_FORM_MESSAGES.malformed }
  return { value: read.value }
}

/** Sinais de menos aceitos no base excess (I07): "−" (U+2212, o da gasometria) e "-" (hífen). */
const SINAIS_DE_MENOS = ['\u2212', '-'] as const

/**
 * Base excess (ELE-HC-04, resposta 6 do dono; golden I07): obrigatório e COM SINAL, como sai na
 * gasometria. Um único sinal de menos ("−" ou "-") colado ao número; o resto segue a mesma leitura
 * sem perda dos outros campos. Zero, "−0" e positivo são LIDOS (chegam ao motor, que bloqueia com
 * `ELE_HC_BE_NAO_NEGATIVO`); "−" sozinho, "--5", "− 5" e "1e" são malformados.
 */
export function readBaseExcessField(raw: string | null | undefined): Read {
  const texto = (raw ?? '').trim()
  if (texto === '') return { error: ELETROLITOS_FORM_MESSAGES.required }
  const negativo = (SINAIS_DE_MENOS as readonly string[]).includes(texto[0])
  const modulo = negativo ? texto.slice(1) : texto
  // Depois do sinal vem direto um dígito ou separador (sem espaço e sem segundo sinal).
  if (modulo === '' || modulo !== modulo.trimStart()) return { error: ELETROLITOS_FORM_MESSAGES.malformed }
  const read = lerDecimalExato(modulo)
  if (read.kind !== 'value') return { error: ELETROLITOS_FORM_MESSAGES.malformed }
  return { value: negativo ? -read.value : read.value }
}

/**
 * Valor numérico de `<select>`: tem de ser uma das opções oferecidas. Sem escolha (opção vazia
 * "Escolha") → mensagem de escolha obrigatória (resposta 11; golden I06).
 */
function readOption(raw: string | null | undefined, options: readonly number[]): Read {
  const read = readDecimalInput(raw)
  if (read.kind === 'empty') return { error: ELETROLITOS_FORM_MESSAGES.notAnOption }
  if (read.kind === 'invalid' || !options.includes(read.value)) return { error: ELETROLITOS_FORM_MESSAGES.notAnOption }
  return { value: read.value }
}

/** Valor de grupo de opção (texto exato, sem normalizar): tem de ser uma das opções; sem escolha → I06. */
function readChoice<T extends string>(raw: string | null | undefined, options: readonly T[]): Read<T> {
  if (raw === null || raw === undefined || raw === '') return { error: ELETROLITOS_FORM_MESSAGES.notAnOption }
  if (!(options as readonly string[]).includes(raw)) return { error: ELETROLITOS_FORM_MESSAGES.notAnOption }
  return { value: raw as T }
}

function collect<K extends string, V extends Record<K, unknown>>(reads: { [P in K]: Read<V[P]> }): ParseResult<K, V> {
  const errors: FieldErrors<K> = {}
  const values = {} as V
  for (const key of Object.keys(reads) as K[]) {
    const read = reads[key]
    if ('error' in read) errors[key] = read.error
    else values[key] = read.value
  }
  return Object.keys(errors).length > 0 ? { errors, values: null } : { errors: {}, values }
}

// ─── POTÁSSIO ────────────────────────────────────────────────────────────────

export type PotassioRawForm = {
  kSerum: string | null
  weight: string | null
  fluidRate: string | null
  bagSize: string | null
  kclConc: string | null
  kFluidoBase: string | null
}
export type PotassioFieldKey = keyof PotassioRawForm
/** Mesmo formato da entrada de `calcularPotassio`. */
export type PotassioFormValues = { k: number; w: number; fluidRate: number; bagSize: number; kclConc: number; kFluidoBaseMeqL: number }

export function parsePotassioForm(raw: PotassioRawForm): ParseResult<PotassioFieldKey, PotassioFormValues> {
  const lido = collect<PotassioFieldKey, Record<PotassioFieldKey, number>>({
    kSerum: readLimitedField(raw.kSerum, 'kSerum'),
    weight: readLimitedField(raw.weight, 'weight'),
    fluidRate: readLimitedField(raw.fluidRate, 'fluidRate'),
    bagSize: readOption(raw.bagSize, BAG_SIZES_ML),
    kclConc: readOption(raw.kclConc, KCL_CONCENTRATIONS.map((c) => c.value)),
    kFluidoBase: readNonNegativeField(raw.kFluidoBase),
  })
  if (!lido.values) return { errors: lido.errors, values: null }
  const v = lido.values
  return {
    errors: {},
    values: { k: v.kSerum, w: v.weight, fluidRate: v.fluidRate, bagSize: v.bagSize, kclConc: v.kclConc, kFluidoBaseMeqL: v.kFluidoBase },
  }
}

// ─── BICARBONATO ─────────────────────────────────────────────────────────────

export type BicarbonatoRawForm = { baseExcess: string | null; weight: string | null }
export type BicarbonatoFieldKey = keyof BicarbonatoRawForm
/** Mesmo formato da entrada de `calcularBicarbonato`. */
export type BicarbonatoFormValues = { baseExcessMeqL: number; pesoKg: number }

export function parseBicarbonatoForm(raw: BicarbonatoRawForm): ParseResult<BicarbonatoFieldKey, BicarbonatoFormValues> {
  const lido = collect<BicarbonatoFieldKey, Record<BicarbonatoFieldKey, number>>({
    baseExcess: readBaseExcessField(raw.baseExcess), // resposta 6: com sinal
    weight: readLimitedField(raw.weight, 'weight'),
  })
  if (!lido.values) return { errors: lido.errors, values: null }
  return { errors: {}, values: { baseExcessMeqL: lido.values.baseExcess, pesoKg: lido.values.weight } }
}

// ─── CÁLCIO ──────────────────────────────────────────────────────────────────

const APRESENTACOES = Object.keys(CALCIO_APRESENTACOES) as (keyof typeof CALCIO_APRESENTACOES)[]

export type CalcioRawForm = { especie: string | null; apresentacao: string | null; caIonizado: string | null; weight: string | null; dose: string | null }
export type CalcioFieldKey = keyof CalcioRawForm
/** Mesmo formato da entrada de `calcularCalcio`. */
export type CalcioFormValues = {
  especie: (typeof CALCIO_ESPECIES)[number]
  apresentacao: (typeof APRESENTACOES)[number]
  caIonizado: number
  pesoKg: number
  doseMlKg: number
}

export function parseCalcioForm(raw: CalcioRawForm): ParseResult<CalcioFieldKey, CalcioFormValues> {
  const lido = collect<CalcioFieldKey, { especie: CalcioFormValues['especie']; apresentacao: CalcioFormValues['apresentacao']; caIonizado: number; weight: number; dose: number }>({
    especie: readChoice(raw.especie, CALCIO_ESPECIES),
    apresentacao: readChoice(raw.apresentacao, APRESENTACOES),
    caIonizado: readPositiveField(raw.caIonizado), // resposta 1: mmol/L, sem corte
    weight: readLimitedField(raw.weight, 'weight'),
    dose: readPositiveField(raw.dose), // a faixa é do motor (ELE-CA-03)
  })
  if (!lido.values) return { errors: lido.errors, values: null }
  const v = lido.values
  return { errors: {}, values: { especie: v.especie, apresentacao: v.apresentacao, caIonizado: v.caIonizado, pesoKg: v.weight, doseMlKg: v.dose } }
}

// ─── FÓSFORO IV (leitura; motor `calcularFosforoIV`, Onda F) ─────────────────

export type FosforoRawForm = { fosforoSerico: string | null; weight: string | null }
export type FosforoFieldKey = keyof FosforoRawForm
export type FosforoFormValues = { fosforoSericoMgDl: number; pesoKg: number }

export function parseFosforoForm(raw: FosforoRawForm): ParseResult<FosforoFieldKey, FosforoFormValues> {
  const lido = collect<FosforoFieldKey, Record<FosforoFieldKey, number>>({
    fosforoSerico: readPositiveField(raw.fosforoSerico),
    weight: readLimitedField(raw.weight, 'weight'),
  })
  if (!lido.values) return { errors: lido.errors, values: null }
  return { errors: {}, values: { fosforoSericoMgDl: lido.values.fosforoSerico, pesoKg: lido.values.weight } }
}

// ─── EXIBIÇÃO (01 §4: proposta — PENDENTE de assinatura; vírgula decimal) ────

/** Casas fixas (`toFixed`), como o componente antigo (K⁺: mEq 1, mL 2, mEq/L 2, mEq/h e mEq/kg/h 3). */
export function formatFixo(value: number, casas: number): string {
  const texto = value.toFixed(casas)
  // UX-ELE-02: `toFixed` passa a notação científica a partir de 1e21; aqui nunca.
  const plano = /e/i.test(texto) ? `${semNotacaoCientifica(texto)}${casas > 0 ? `.${'0'.repeat(casas)}` : ''}` : texto
  return plano.replace('.', ',')
}

/** `Math.round(x × 10^casas) ÷ 10^casas`, sem zeros à direita (HCO₃⁻ 1 casa; P IV 2 casas). */
export function formatArredondado(value: number, casas: number): string {
  const fator = 10 ** casas
  const escalado = value * fator
  // Número enorme: `value × fator` pode estourar; acima de 2^53 o double já é inteiro.
  const arredondado = Number.isFinite(escalado) ? Math.round(escalado) / fator : value
  // UX-ELE-02: nunca notação científica (String() a usa abaixo de 1e-6 e a partir de 1e21).
  return semNotacaoCientifica(String(arredondado)).replace('.', ',')
}

export type PotassioExibido = { kclMeqNoFrasco: string; kclMlAdicionar: string; concTotalMeqL: string; doseMeqH: string; doseMeqKgH: string }

export function exibirPotassio(bruto: { kclMeqNoFrasco: number; kclMlAdicionar: number; concTotalMeqL: number; doseMeqH: number; doseMeqKgH: number }): PotassioExibido {
  return {
    kclMeqNoFrasco: formatFixo(bruto.kclMeqNoFrasco, 1),
    kclMlAdicionar: formatFixo(bruto.kclMlAdicionar, 2),
    concTotalMeqL: formatFixo(bruto.concTotalMeqL, 2),
    doseMeqH: formatFixo(bruto.doseMeqH, 3),
    doseMeqKgH: formatFixo(bruto.doseMeqKgH, 3),
  }
}

/** Bicarbonato: extremos 25% e 50% e o total da fórmula (100%, ELE-HC-05), 1 casa (01 §4). Nunca mL. */
export function exibirBicarbonato(bruto: { resultadoFormulaMeq: number; dose25Meq: number; dose50Meq: number }): { totalMeq: string; dose25Meq: string; dose50Meq: string } {
  return {
    totalMeq: formatArredondado(bruto.resultadoFormulaMeq, 1),
    dose25Meq: formatArredondado(bruto.dose25Meq, 1),
    dose50Meq: formatArredondado(bruto.dose50Meq, 1),
  }
}

/** Fósforo IV: taxa absoluta (mmol/h) e total (mmol), 2 casas sem zeros à direita (01 §4, proposta). */
export function exibirFosforo(bruto: { taxaMmolH: number; totalMmol: number }): { taxaMmolH: string; totalMmol: string } {
  return { taxaMmolH: formatArredondado(bruto.taxaMmolH, 2), totalMmol: formatArredondado(bruto.totalMmol, 2) }
}

/**
 * Volume do cálcio (ELE-CA-06, resposta 3 do dono): dose × peso com 2 casas decimais FIXAS,
 * TRUNCADAS (nunca para cima), em decimal exato a partir da dose e do peso recebidos (que o leitor
 * garante serem os decimais digitados). Nunca `Math.floor(volume × 100) ÷ 100` sobre o ponto
 * flutuante: 0,7 × 0,1 dá 0,06999… e mostraria 0,06 em vez de 0,07 (golden C23–C26).
 */
export function exibirVolumeCalcio(bruto: { doseMlKg: number; pesoKg: number }): string {
  const exato = multiplicar(decimalDoNumero(bruto.doseMlKg), decimalDoNumero(bruto.pesoKg))
  return textoTruncado(exato, 2).replace('.', ',')
}
