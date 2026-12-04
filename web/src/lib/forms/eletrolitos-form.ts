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
//
// HOMOL-001.2 (`eletrolitos-1.2.0`): faixas de digitação com confirmação (ELE-GER-05, AC8–AC12),
// BE com no máximo uma casa decimal (AC9), fósforo com sinal recusado (AC11), pergunta do fosfato de
// potássio na aba de potássio (ELE-K-10, AC24), produto e volume final do fosfato (AC3, AC25) e as
// exibições truncadas dos valores novos (resposta 6 do dono), todas em decimal exato. A faixa e a
// confirmação são do formulário: o motor não conhece faixas de aparelho e recebe só números válidos.
import { BAG_SIZES_ML, CALCIO_APRESENTACOES, CALCIO_ESPECIES, FOSFORO_DURACAO_H, FOSFORO_TAXA_MMOL_KG_H, K_FOSFATO_RESPOSTAS, KCL_CONCENTRATIONS, BICARBONATO_COEFICIENTE, BICARBONATO_FRACOES } from '../reposicao-eletrolitica-calculator.ts'
import { decimalDoNumero, dividirTruncado, maiorQue, menorQue, multiplicar, semNotacaoCientifica, somar, textoSemPerda, textoTruncado, type DecimalExato } from '../clinical/decimal-exato.ts'
import {
  FAIXAS_DE_DIGITACAO,
  FOSFATO_PRODUTOS,
  NAHCO3_8_4_MEQ_POR_ML,
  calcioElementarMg,
  fosfatoMl,
  fosfatoPotassioMeq,
  nahco3Ml,
  type CampoComFaixa,
  type FosfatoProduto,
} from '../clinical/eletrolitos-produtos.ts'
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
  // HOMOL-001.2 (inventário do 01 §6, TXT-GER-10 a TXT-GER-14; todos `proposta — PENDENTE`).
  /** TXT-GER-10 (AC8 b; material §5: "pedir conferência do método e da unidade"). */
  foraDaFaixa: (descricao: string) => `Fora da faixa documentada (${descricao}): confira o método e a unidade. Se o valor estiver correto, marque "Conferi o valor e a unidade".`,
  /** TXT-GER-11 (AC12; material §5: "pedir conferência do rótulo e se a bolsa já foi suplementada"). */
  foraDaFaixaFluidoBase: (descricao: string) => `Fora da faixa documentada (${descricao}): confira o rótulo e se a bolsa já foi suplementada. Se o valor estiver correto, marque "Conferi o valor e a unidade".`,
  /** TXT-GER-12 (AC9 b; resposta 2: "recusa e Ped uma casa"). */
  umaCasaDecimal: 'Use no máximo uma casa decimal (ex.: −7,5).',
  /** TXT-GER-13 (AC11; resposta 3: "recusa e não calcula pede pra corrigir"). */
  resultadoComSinal: 'Resultado com sinal (> ou <) não é aceito: corrija para um valor numérico.',
  /** TXT-GER-14 (AC25 c; `[DECISÃO DE DESENHO @po]` 10). */
  volumeFinalMenor: 'Volume final menor que o volume total do produto: corrija o volume final.',
  /** TXT-GER-15 (AC26; correção do dono de 2026-12-04: volume final menor que o da dose é inválido). */
  volumeFinalMenorDose: 'Volume final menor que o volume da dose na solução a 8,4%: corrija o volume final.',
} as const

function formatLimit(value: number): string {
  return String(value).replace('.', ',')
}

export type FieldErrors<K extends string> = Partial<Record<K, string>>
/**
 * `foraDaFaixa` (HOMOL-001.2, AC8): campos com valor fora da faixa documentada, confirmados ou não;
 * a tela mostra a confirmação "Conferi o valor e a unidade" junto de cada um. Ausente quando vazio.
 */
export type ParseResult<K extends string, V> = { errors: FieldErrors<K>; values: V | null; foraDaFaixa?: K[] }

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
  // AC9 (resposta 4 aos pontos; resposta 2): no máximo UMA casa decimal; mais casas são recusadas,
  // sem arredondar (resolve o UX-ELE-03: o menor BE negativo aceito é −0,1).
  const casas = modulo.replace(',', '.').split('.')[1] ?? ''
  if (casas.length > 1) return { error: ELETROLITOS_FORM_MESSAGES.umaCasaDecimal }
  return { value: negativo ? -read.value : read.value }
}

/** Sinais de laudo que a tela recusa no fósforo (AC11): ">16,1", "<0,2" e qualquer valor precedido deles. */
const SINAIS_DE_LAUDO = ['>', '<'] as const

/**
 * Fósforo sérico (AC11, resposta 3 do dono): resultado com sinal ("&gt;16,1", "&lt;0,2") é RECUSADO,
 * sem cálculo, com pedido de correção; 16,1 ou 0,2 nunca viram valor exato. Senão, só positivo.
 */
export function readFosforoSericoField(raw: string | null | undefined): Read {
  const texto = (raw ?? '').trim()
  if ((SINAIS_DE_LAUDO as readonly string[]).includes(texto[0])) return { error: ELETROLITOS_FORM_MESSAGES.resultadoComSinal }
  return readPositiveField(raw)
}

/** Checkbox "Conferi o valor e a unidade" marcado (valor enviado pelo formulário). */
function confirmado(raw: string | null | undefined): boolean {
  return typeof raw === 'string' && raw !== ''
}

/**
 * ELE-GER-05 (AC8): valor lido fora da faixa documentada (limites INCLUÍDOS, comparação em decimal
 * exato) pede conferência; com a confirmação marcada, segue sem mudar o valor. Devolve a leitura
 * (talvez com o erro de conferência) e se está fora da faixa.
 */
export function conferirFaixa(read: Read, campo: CampoComFaixa, confirmacao: string | null | undefined): { read: Read; fora: boolean } {
  if ('error' in read) return { read, fora: false }
  const { min, max, descricao } = FAIXAS_DE_DIGITACAO[campo]
  const valor = decimalDoNumero(read.value)
  const fora = menorQue(valor, decimalDoNumero(min)) || maiorQue(valor, decimalDoNumero(max))
  if (!fora || confirmado(confirmacao)) return { read, fora }
  const mensagem = campo === 'kFluidoBase' ? ELETROLITOS_FORM_MESSAGES.foraDaFaixaFluidoBase(descricao) : ELETROLITOS_FORM_MESSAGES.foraDaFaixa(descricao)
  return { read: { error: mensagem }, fora }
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

/** Acrescenta `foraDaFaixa` ao resultado só quando há campo fora da faixa (contrato anterior intacto). */
function comFaixa<K extends string, V>(resultado: ParseResult<K, V>, fora: K[]): ParseResult<K, V> {
  return fora.length > 0 ? { ...resultado, foraDaFaixa: fora } : resultado
}

/** Campo opcional: vazio → `null` (sem valor); preenchido, só positivo. */
function readOptionalPositiveField(raw: string | null | undefined): Read<number | null> {
  const read = lerDecimalExato(raw)
  if (read.kind === 'empty') return { value: null }
  if (read.kind === 'invalid' || read.value <= 0) return { error: ELETROLITOS_FORM_MESSAGES.malformed }
  return { value: read.value }
}

/** Diluente opcional: vazio → `null`; preenchido, número ≥ 0 (o leitor não aceita sinal; 0 é válido). */
function readOptionalDiluenteField(raw: string | null | undefined): Read<number | null> {
  const read = lerDecimalExato(raw)
  if (read.kind === 'empty') return { value: null }
  if (read.kind === 'invalid') return { error: ELETROLITOS_FORM_MESSAGES.malformed }
  return { value: read.value }
}

/**
 * Diluição em dois campos ligados (AC25 e AC26; "Diluição — dois campos ligados", decisão do dono
 * de 2026-12-04). DIL-ELE-01 do QA (`eletrolitos-1.2.1`): vai ao motor SÓ o lado que manda, como a
 * pessoa digitou, e nunca o texto recalculado (truncado em 2 casas) do outro campo. `manda` é o lado
 * editado por último, que a tela informa; com o diluente no comando, o motor monta o volume final
 * exato (dose exata + diluente). Sem `manda` (chamada direta), o volume final preenchido manda; senão,
 * o diluente. Os dois vazios = sem diluição; diluente 0 = sem diluição (resposta do dono "1 sim").
 */
function lerDiluicao(volumeFinalRaw: string | null | undefined, diluenteRaw: string | null | undefined, manda: string | null | undefined): { volumeFinal: Read<number | null>; diluente: Read<number | null> } {
  const vazio = { value: null }
  const diluente = readOptionalDiluenteField(diluenteRaw)
  if (manda === 'diluente') return { volumeFinal: vazio, diluente }
  const volumeFinal = readOptionalPositiveField(volumeFinalRaw)
  if (manda === 'volumeFinal') return { volumeFinal, diluente: vazio }
  // Sem `manda`: o volume final preenchido manda (o diluente malformado ainda é recusado); vazio, manda o diluente.
  const volumeFinalVazio = 'value' in volumeFinal && volumeFinal.value === null
  return volumeFinalVazio ? { volumeFinal, diluente } : { volumeFinal, diluente: 'error' in diluente ? diluente : vazio }
}

// ─── POTÁSSIO ────────────────────────────────────────────────────────────────

export type PotassioRawForm = {
  kSerum: string | null
  weight: string | null
  fluidRate: string | null
  bagSize: string | null
  kclConc: string | null
  kFluidoBase: string | null
  /** HOMOL-001.2, AC12: confirmação "Conferi o valor e a unidade" do K⁺ do fluido-base acima de 5. */
  kFluidoBaseConfirmado?: string | null
  /** ELE-K-10 (AC24 a): resposta obrigatória, sem padrão. */
  fosfatoK?: string | null
  /** ELE-K-10 (AC24 b): taxa do fosfato VMG em mmol/h; lida só com essa resposta. */
  fosfatoTaxa?: string | null
}
export type PotassioFieldKey = 'kSerum' | 'weight' | 'fluidRate' | 'bagSize' | 'kclConc' | 'kFluidoBase' | 'fosfatoK' | 'fosfatoTaxa'
/** Mesmo formato da entrada de `calcularPotassio`. */
export type PotassioFormValues = {
  k: number
  w: number
  fluidRate: number
  bagSize: number
  kclConc: number
  kFluidoBaseMeqL: number
  fosfatoK: (typeof K_FOSFATO_RESPOSTAS)[number]
  fosfatoTaxaMmolH: number | null
}

export function parsePotassioForm(raw: PotassioRawForm): ParseResult<PotassioFieldKey, PotassioFormValues> {
  const base = conferirFaixa(readNonNegativeField(raw.kFluidoBase), 'kFluidoBase', raw.kFluidoBaseConfirmado) // AC12
  const resposta = readChoice(raw.fosfatoK, K_FOSFATO_RESPOSTAS) // AC24 a
  const comTaxa = 'value' in resposta && resposta.value === 'fosfato_potassio_vmg'
  const lido = collect<PotassioFieldKey, { kSerum: number; weight: number; fluidRate: number; bagSize: number; kclConc: number; kFluidoBase: number; fosfatoK: PotassioFormValues['fosfatoK']; fosfatoTaxa: number | null }>({
    kSerum: readLimitedField(raw.kSerum, 'kSerum'),
    weight: readLimitedField(raw.weight, 'weight'),
    fluidRate: readLimitedField(raw.fluidRate, 'fluidRate'),
    bagSize: readOption(raw.bagSize, BAG_SIZES_ML),
    kclConc: readOption(raw.kclConc, KCL_CONCENTRATIONS.map((c) => c.value)),
    kFluidoBase: base.read,
    fosfatoK: resposta,
    // AC24 b: com o VMG, taxa obrigatória e positiva; nas outras respostas não é pedida.
    fosfatoTaxa: comTaxa ? readPositiveField(raw.fosfatoTaxa) : { value: null },
  })
  const fora: PotassioFieldKey[] = base.fora ? ['kFluidoBase'] : []
  if (!lido.values) return comFaixa({ errors: lido.errors, values: null }, fora)
  const v = lido.values
  return comFaixa({
    errors: {},
    values: { k: v.kSerum, w: v.weight, fluidRate: v.fluidRate, bagSize: v.bagSize, kclConc: v.kclConc, kFluidoBaseMeqL: v.kFluidoBase, fosfatoK: v.fosfatoK, fosfatoTaxaMmolH: v.fosfatoTaxa },
  }, fora)
}

// ─── BICARBONATO ─────────────────────────────────────────────────────────────

export type BicarbonatoRawForm = {
  baseExcess: string | null
  weight: string | null
  /** HOMOL-001.2, AC9 d: confirmação do BE fora de −30 a +30 mEq/L. */
  baseExcessConfirmado?: string | null
  /** AC26: volume final TOTAL após a diluição da dose de 25% (mL), opcional. */
  volumeFinal25?: string | null
  /** AC26 (dois campos ligados): diluente adicionado à dose de 25% (mL). */
  diluente25?: string | null
  /** AC26: volume final TOTAL após a diluição da dose de 50% (mL), opcional. */
  volumeFinal50?: string | null
  /** AC26 (dois campos ligados): diluente adicionado à dose de 50% (mL). */
  diluente50?: string | null
  /** DIL-ELE-01: lado editado por último na dose de 25% ('volumeFinal' ou 'diluente'), informado pela tela. */
  diluicaoManda25?: string | null
  /** DIL-ELE-01: lado editado por último na dose de 50%. */
  diluicaoManda50?: string | null
}
export type BicarbonatoFieldKey = 'baseExcess' | 'weight' | 'volumeFinal25' | 'diluente25' | 'volumeFinal50' | 'diluente50'
/** Mesmo formato da entrada de `calcularBicarbonato`; volume final OU diluente de cada dose, só quando informado. */
export type BicarbonatoFormValues = {
  baseExcessMeqL: number
  pesoKg: number
  volumeFinalDose25Ml?: number
  volumeFinalDose50Ml?: number
  diluenteDose25Ml?: number
  diluenteDose50Ml?: number
}

export function parseBicarbonatoForm(raw: BicarbonatoRawForm): ParseResult<BicarbonatoFieldKey, BicarbonatoFormValues> {
  // Resposta 6: com sinal; AC9: uma casa e faixa −30 a +30 (um BE > +30 confirmado segue ao motor,
  // que o bloqueia por ser positivo).
  const be = conferirFaixa(readBaseExcessField(raw.baseExcess), 'baseExcess', raw.baseExcessConfirmado)
  const d25 = lerDiluicao(raw.volumeFinal25, raw.diluente25, raw.diluicaoManda25)
  const d50 = lerDiluicao(raw.volumeFinal50, raw.diluente50, raw.diluicaoManda50)
  const lido = collect<BicarbonatoFieldKey, { baseExcess: number; weight: number; volumeFinal25: number | null; diluente25: number | null; volumeFinal50: number | null; diluente50: number | null }>({
    baseExcess: be.read,
    weight: readLimitedField(raw.weight, 'weight'),
    volumeFinal25: d25.volumeFinal,
    diluente25: d25.diluente,
    volumeFinal50: d50.volumeFinal,
    diluente50: d50.diluente,
  })
  const fora: BicarbonatoFieldKey[] = be.fora ? ['baseExcess'] : []
  if (!lido.values) return comFaixa({ errors: lido.errors, values: null }, fora)
  const v = lido.values
  return comFaixa({
    errors: {},
    values: {
      baseExcessMeqL: v.baseExcess,
      pesoKg: v.weight,
      ...(v.volumeFinal25 === null ? {} : { volumeFinalDose25Ml: v.volumeFinal25 }),
      ...(v.volumeFinal50 === null ? {} : { volumeFinalDose50Ml: v.volumeFinal50 }),
      ...(v.diluente25 === null ? {} : { diluenteDose25Ml: v.diluente25 }),
      ...(v.diluente50 === null ? {} : { diluenteDose50Ml: v.diluente50 }),
    },
  }, fora)
}

// ─── CÁLCIO ──────────────────────────────────────────────────────────────────

const APRESENTACOES = Object.keys(CALCIO_APRESENTACOES) as (keyof typeof CALCIO_APRESENTACOES)[]

export type CalcioRawForm = {
  especie: string | null
  apresentacao: string | null
  caIonizado: string | null
  weight: string | null
  dose: string | null
  /** HOMOL-001.2, AC10: confirmação do cálcio ionizado fora de 0,25 a 2,50 mmol/L. */
  caIonizadoConfirmado?: string | null
}
export type CalcioFieldKey = 'especie' | 'apresentacao' | 'caIonizado' | 'weight' | 'dose'
/** Mesmo formato da entrada de `calcularCalcio`. */
export type CalcioFormValues = {
  especie: (typeof CALCIO_ESPECIES)[number]
  apresentacao: (typeof APRESENTACOES)[number]
  caIonizado: number
  pesoKg: number
  doseMlKg: number
}

export function parseCalcioForm(raw: CalcioRawForm): ParseResult<CalcioFieldKey, CalcioFormValues> {
  // Resposta 1: mmol/L, sem corte clínico; AC10: faixa do aparelho com confirmação.
  const ionizado = conferirFaixa(readPositiveField(raw.caIonizado), 'caIonizado', raw.caIonizadoConfirmado)
  const lido = collect<CalcioFieldKey, { especie: CalcioFormValues['especie']; apresentacao: CalcioFormValues['apresentacao']; caIonizado: number; weight: number; dose: number }>({
    especie: readChoice(raw.especie, CALCIO_ESPECIES),
    apresentacao: readChoice(raw.apresentacao, APRESENTACOES),
    caIonizado: ionizado.read,
    weight: readLimitedField(raw.weight, 'weight'),
    dose: readPositiveField(raw.dose), // a faixa é do motor (ELE-CA-03)
  })
  const fora: CalcioFieldKey[] = ionizado.fora ? ['caIonizado'] : []
  if (!lido.values) return comFaixa({ errors: lido.errors, values: null }, fora)
  const v = lido.values
  return comFaixa({ errors: {}, values: { especie: v.especie, apresentacao: v.apresentacao, caIonizado: v.caIonizado, pesoKg: v.weight, doseMlKg: v.dose } }, fora)
}

// ─── FÓSFORO IV (leitura; motor `calcularFosforoIV`, Onda F) ─────────────────

export type FosforoRawForm = {
  fosforoSerico: string | null
  weight: string | null
  /** HOMOL-001.2, AC11: confirmação do fósforo fora de 0,2 a 16,1 mg/dL. */
  fosforoSericoConfirmado?: string | null
  /** AC3: produto de fosfato, opcional (opção vazia = só os mmol). */
  produto?: string | null
  /** AC25: volume final total após diluição (mL), opcional; lido só com produto escolhido. */
  volumeFinal?: string | null
  /** AC25 (dois campos ligados, decisão do dono de 2026-12-04): diluente adicionado (mL), ligado ao volume final. */
  diluente?: string | null
  /** DIL-ELE-01: lado editado por último ('volumeFinal' ou 'diluente'), informado pela tela. */
  diluicaoManda?: string | null
}
export type FosforoFieldKey = 'fosforoSerico' | 'weight' | 'produto' | 'volumeFinal' | 'diluente'
/** Mesmo formato da entrada de `calcularFosforoIV`; `produto` e volume final OU diluente só quando informados. */
export type FosforoFormValues = { fosforoSericoMgDl: number; pesoKg: number; produto?: FosfatoProduto; volumeFinalMl?: number; diluenteMl?: number }

const PRODUTOS_FOSFATO = Object.keys(FOSFATO_PRODUTOS) as FosfatoProduto[]

export function parseFosforoForm(raw: FosforoRawForm): ParseResult<FosforoFieldKey, FosforoFormValues> {
  const fosforo = conferirFaixa(readFosforoSericoField(raw.fosforoSerico), 'fosforoSerico', raw.fosforoSericoConfirmado) // AC11
  const semProduto = raw.produto === null || raw.produto === undefined || raw.produto === ''
  const diluicao = semProduto ? { volumeFinal: { value: null }, diluente: { value: null } } : lerDiluicao(raw.volumeFinal, raw.diluente, raw.diluicaoManda)
  const lido = collect<FosforoFieldKey, { fosforoSerico: number; weight: number; produto: FosfatoProduto | null; volumeFinal: number | null; diluente: number | null }>({
    fosforoSerico: fosforo.read,
    weight: readLimitedField(raw.weight, 'weight'),
    produto: semProduto ? { value: null } : readChoice(raw.produto, PRODUTOS_FOSFATO),
    volumeFinal: diluicao.volumeFinal,
    diluente: diluicao.diluente,
  })
  const fora: FosforoFieldKey[] = fosforo.fora ? ['fosforoSerico'] : []
  if (!lido.values) return comFaixa({ errors: lido.errors, values: null }, fora)
  const v = lido.values
  return comFaixa({
    errors: {},
    values: {
      fosforoSericoMgDl: v.fosforoSerico,
      pesoKg: v.weight,
      ...(v.produto === null ? {} : { produto: v.produto }),
      ...(v.volumeFinal === null ? {} : { volumeFinalMl: v.volumeFinal }),
      ...(v.diluente === null ? {} : { diluenteMl: v.diluente }),
    },
  }, fora)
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

// ─── EXIBIÇÃO DOS VALORES NOVOS (HOMOL-001.2; resposta 6: truncados; casas: decisão 9 do @po) ─

/** Decimal exato truncado → texto com casas fixas e vírgula. */
function truncado(valor: DecimalExato, casas: number): string {
  return textoTruncado(valor, casas).replace('.', ',')
}

/**
 * Cálcio elementar do gluconato 10% (ELE-CA-07, AC5): volume EXATO (dose × peso, não o exibido) ×
 * 9,3 mg/mL, 2 casas truncadas (2,645 mL → 24,59 mg, e não 24,55).
 */
export function exibirCalcioElementar(bruto: { doseMlKg: number; pesoKg: number }): string {
  return truncado(calcioElementarMg(multiplicar(decimalDoNumero(bruto.doseMlKg), decimalDoNumero(bruto.pesoKg)), 2), 2)
}

/**
 * NaHCO₃ 8,4% em mL (ELE-HC-06, AC7): total (100%) e os extremos 25% e 50% da fórmula, recalculados
 * em decimal exato a partir do peso e do déficit de base (0,3 × peso × déficit × fração ÷ 1 mEq/mL),
 * 2 casas truncadas.
 */
export function exibirVolumesBicarbonato(bruto: { deficitBaseMeqL: number; pesoKg: number }): { totalMl: string; dose25Ml: string; dose50Ml: string } {
  const total = multiplicar(decimalDoNumero(BICARBONATO_COEFICIENTE), decimalDoNumero(bruto.pesoKg), decimalDoNumero(bruto.deficitBaseMeqL))
  const ml = (meq: DecimalExato) => truncado(nahco3Ml(meq, 2), 2)
  return {
    totalMl: ml(total),
    dose25Ml: ml(multiplicar(total, decimalDoNumero(BICARBONATO_FRACOES[0]))),
    dose50Ml: ml(multiplicar(total, decimalDoNumero(BICARBONATO_FRACOES[1]))),
  }
}

/**
 * Diluição de uma dose do bicarbonato (ELE-HC-07, AC26): volume a administrar = volume final (2
 * casas) e concentração = mEq da dose ÷ volume final (mEq/mL, 3 casas), ambos truncados e exatos
 * (0,3 × peso × déficit × fração, nunca o mEq exibido). Com o diluente no comando (DIL-ELE-01), o
 * volume final exato é a fração (dose + diluente × 1 mEq/mL) ÷ 1 mEq/mL, nunca um texto truncado.
 */
export function exibirDiluicaoBicarbonato(bruto: { deficitBaseMeqL: number; pesoKg: number; fracao: number; volumeFinalMl: number; diluenteMl?: number }): { volumeMl: string; concentracaoMeqMl: string } {
  const dose = multiplicar(decimalDoNumero(BICARBONATO_COEFICIENTE), decimalDoNumero(bruto.pesoKg), decimalDoNumero(bruto.deficitBaseMeqL), decimalDoNumero(bruto.fracao))
  const v = volumeFinalExato({ numerador: dose, denominador: decimalDoNumero(NAHCO3_8_4_MEQ_POR_ML) }, bruto)
  // dose ÷ (N ÷ D) = dose × D ÷ N
  return { volumeMl: truncado(dividirTruncado(v.numerador, v.denominador, 2), 2), concentracaoMeqMl: truncado(dividirTruncado(multiplicar(dose, v.denominador), v.numerador, 3), 3) }
}

/** Conversão do fosfato a partir dos mmol (AC3 a, AC4): mL (2 casas) e K⁺ (3 casas), truncados. */
export function exibirConversaoFosfato(totalMmol: DecimalExato, produto: FosfatoProduto): { volumeMl: string; kMeq: string } {
  return { volumeMl: truncado(fosfatoMl(totalMmol, produto, 2), 2), kMeq: truncado(fosfatoPotassioMeq(totalMmol, produto, 3), 3) }
}

/**
 * Diluição (ELE-P-08, AC25 b): concentração = total ÷ volume final (3 casas) e taxa ajustada =
 * taxa ÷ concentração diluída, com taxa = total ÷ duração (ELE-P-02), 2 casas; ambas truncadas e
 * exatas (equivale a volume final ÷ duração). O volume final é decimal (digitado) ou fração exata
 * (dose ÷ 1,1 + diluente, DIL-ELE-01).
 */
export function exibirDiluicaoFosfato(totalMmol: DecimalExato, duracaoH: DecimalExato, volumeFinalMl: DecimalExato | VolumeExato): { concentracaoMmolMl: string; taxaMlH: string } {
  const v: VolumeExato = 'numerador' in volumeFinalMl ? volumeFinalMl : { numerador: volumeFinalMl, denominador: decimalDoNumero(1) }
  return {
    // total ÷ (N ÷ D) = total × D ÷ N
    concentracaoMmolMl: truncado(dividirTruncado(multiplicar(totalMmol, v.denominador), v.numerador, 3), 3),
    // (total ÷ duração) ÷ (total ÷ volume final) = (total × N) ÷ (duração × total × D)
    taxaMlH: truncado(dividirTruncado(multiplicar(totalMmol, v.numerador), multiplicar(duracaoH, totalMmol, v.denominador), 2), 2),
  }
}

export type FosfatoProdutoExibido = {
  volumeMl: string
  taxaMlH: string
  kMeq: string
  kMeqH: string
  diluicao?: { concentracaoMmolMl: string; taxaMlH: string }
}

/**
 * Cartão do fósforo com produto (AC3, AC4, AC25): total e taxa recalculados em decimal exato a
 * partir do peso (0,02 × peso e × 6 h), nunca dos brutos em ponto flutuante.
 */
export function exibirFosfatoProduto(bruto: { produto: FosfatoProduto; pesoKg: number; diluicao?: { volumeFinalMl: number; diluenteMl?: number } }): FosfatoProdutoExibido {
  const taxa = multiplicar(decimalDoNumero(FOSFORO_TAXA_MMOL_KG_H), decimalDoNumero(bruto.pesoKg))
  const duracao = decimalDoNumero(FOSFORO_DURACAO_H)
  const total = multiplicar(taxa, duracao)
  const conversao = exibirConversaoFosfato(total, bruto.produto)
  const porHora = exibirConversaoFosfato(taxa, bruto.produto)
  return {
    volumeMl: conversao.volumeMl,
    taxaMlH: porHora.volumeMl,
    kMeq: conversao.kMeq,
    kMeqH: porHora.kMeq,
    ...(bruto.diluicao
      ? { diluicao: exibirDiluicaoFosfato(total, duracao, volumeFinalExato({ numerador: total, denominador: decimalDoNumero(FOSFATO_PRODUTOS[bruto.produto].fosfatoMmolPorMl) }, bruto.diluicao)) }
      : {}),
  }
}

/**
 * K⁺ do fosfato na aba de potássio (ELE-K-10, AC24 d), 3 casas truncadas, exato: K⁺ do fosfato
 * (mEq/h) = taxa ÷ 1,1 × 2; K⁺ total com o fosfato (mEq/kg/h) = ((KCl + K⁺ base) × vazão ÷ 1000 +
 * K⁺ do fosfato) ÷ peso, na forma sem divisão intermediária.
 */
export function exibirPotassioComFosfato(bruto: { kclMeqL: number; kFluidoBaseMeqL: number; fosfato: { produto: FosfatoProduto; taxaMmolH: number; pesoKg: number; vazaoMlH: number } }): { kMeqH: string; kTotalMeqKgH: string } {
  const { produto, taxaMmolH, pesoKg, vazaoMlH } = bruto.fosfato
  const p = FOSFATO_PRODUTOS[produto]
  const taxa = decimalDoNumero(taxaMmolH)
  const mmolPorMl = decimalDoNumero(p.fosfatoMmolPorMl)
  const mil = decimalDoNumero(1000)
  const conc = somar(decimalDoNumero(bruto.kclMeqL), decimalDoNumero(bruto.kFluidoBaseMeqL))
  const numerador = somar(multiplicar(conc, decimalDoNumero(vazaoMlH), mmolPorMl), multiplicar(taxa, decimalDoNumero(p.potassioMeqPorMl), mil))
  return {
    kMeqH: truncado(fosfatoPotassioMeq(taxa, produto, 3), 3),
    kTotalMeqKgH: truncado(dividirTruncado(numerador, multiplicar(decimalDoNumero(pesoKg), mil, mmolPorMl), 3), 3),
  }
}

// ─── DILUIÇÃO: DOIS CAMPOS LIGADOS (AC25, AC26; decisão do dono de 2026-12-04) ──────────────

/** Volume EXATO da dose como fração (numerador ÷ denominador): o do fosfato tem dízima (÷ 1,1). */
export type VolumeExato = { readonly numerador: DecimalExato; readonly denominador: DecimalExato }

/** Lado que a pessoa editou por último: ele manda, o outro é recalculado. */
export type LadoDiluicao = 'volumeFinal' | 'diluente'

const negativo = (d: DecimalExato): DecimalExato => ({ mantissa: -d.mantissa, expoente: d.expoente })

/**
 * Volume final EXATO (DIL-ELE-01): com o diluente no comando, (dose + diluente × denominador) ÷
 * denominador, a partir do volume exato da dose (fração; o do fosfato tem dízima); senão, o volume
 * final digitado. Nunca o texto truncado do campo recalculado.
 */
export function volumeFinalExato(dose: VolumeExato, diluicao: { volumeFinalMl: number; diluenteMl?: number }): VolumeExato {
  if (diluicao.diluenteMl === undefined) return { numerador: decimalDoNumero(diluicao.volumeFinalMl), denominador: decimalDoNumero(1) }
  return { numerador: somar(dose.numerador, multiplicar(decimalDoNumero(diluicao.diluenteMl), dose.denominador)), denominador: dose.denominador }
}

/**
 * Volume exato do produto de fosfato (AC3 a): 0,02 × peso × 6 h ÷ mmol/mL. `null` sem produto
 * válido ou com peso inválido (a tela então não recalcula o outro campo).
 */
export function volumeDoseFosfato(raw: { weight: string | null | undefined; produto: string | null | undefined }): VolumeExato | null {
  const peso = readLimitedField(raw.weight, 'weight')
  if (!('value' in peso) || !(PRODUTOS_FOSFATO as readonly string[]).includes(raw.produto ?? '')) return null
  const total = multiplicar(decimalDoNumero(FOSFORO_TAXA_MMOL_KG_H), decimalDoNumero(peso.value), decimalDoNumero(FOSFORO_DURACAO_H))
  return { numerador: total, denominador: decimalDoNumero(FOSFATO_PRODUTOS[raw.produto as FosfatoProduto].fosfatoMmolPorMl) }
}

/**
 * Volume exato de uma dose do bicarbonato em solução a 8,4% (AC7): 0,3 × peso × |BE| × fração ÷
 * 1 mEq/mL. `null` com BE ou peso inválido, BE não negativo ou fora da faixa sem confirmação.
 */
export function volumeDoseBicarbonato(raw: { baseExcess: string | null | undefined; weight: string | null | undefined; baseExcessConfirmado?: string | null }, fracao: number): VolumeExato | null {
  const be = conferirFaixa(readBaseExcessField(raw.baseExcess), 'baseExcess', raw.baseExcessConfirmado).read
  const peso = readLimitedField(raw.weight, 'weight')
  if (!('value' in be) || !('value' in peso) || !(be.value < 0)) return null
  const dose = multiplicar(decimalDoNumero(BICARBONATO_COEFICIENTE), decimalDoNumero(peso.value), decimalDoNumero(-be.value), decimalDoNumero(fracao))
  return { numerador: dose, denominador: decimalDoNumero(NAHCO3_8_4_MEQ_POR_ML) }
}

/**
 * Texto do OUTRO campo da diluição (volume final = volume exato da dose + diluente), calculado em
 * decimal exato e exibido com 2 casas TRUNCADAS (`[AUTO-DECISION]` técnica: mesma regra dos mL
 * novos, resposta 6 do dono). Vazio quando não há o que calcular: campo editado vazio (os dois
 * vazios = sem diluição) ou malformado, dose desconhecida, ou volume final menor que a dose
 * (diluente seria negativo; o motor recusa esse volume final, AC25 c / AC26).
 */
export function ligarDiluicao(dose: VolumeExato | null, manda: LadoDiluicao, texto: string | null | undefined): string {
  const lido = lerDecimalExato(texto)
  if (dose === null || lido.kind !== 'value') return ''
  const valor = multiplicar(decimalDoNumero(lido.value), dose.denominador)
  const outro = manda === 'volumeFinal' ? somar(valor, negativo(dose.numerador)) : somar(valor, dose.numerador)
  if (outro.mantissa < BigInt(0)) return ''
  return truncado(dividirTruncado(outro, dose.denominador, 2), 2)
}

/** Nomes dos dois campos ligados de um grupo de diluição (fosfato; cada dose do bicarbonato). */
export type GrupoCamposDiluicao = { readonly volumeFinal: string; readonly diluente: string }

/** Resultado da sincronização: quem manda agora e o que escrever, em qual campo (ou nada). */
export type SincronizacaoDiluicao = { readonly manda: LadoDiluicao | null; readonly escrever: { readonly nome: string; readonly texto: string } | null }

/**
 * Sincronização dos dois campos ligados (TEST-ELE-03 do QA; decisão do dono de 2026-12-04: "se
 * mexe em um mexe no outro"), sem DOM: a tela só lê os textos e aplica o resultado. `nomeEditado`
 * é o campo que a pessoa acabou de mudar; se for um dos dois do grupo, ele passa a mandar. Se for
 * outro (peso, BE, produto, que mudam a dose), manda quem já mandava. Com alguém no comando, o
 * OUTRO campo é recalculado a partir do que manda e da dose atual (`ligarDiluicao`: vazio quando
 * não há o que calcular). Ninguém no comando (nenhum dos dois editado ainda): nada a escrever.
 */
export function sincronizarDiluicao(
  grupo: GrupoCamposDiluicao,
  valores: Readonly<Record<string, string>>,
  mandaAtual: LadoDiluicao | null,
  nomeEditado: string,
  dose: VolumeExato | null,
): SincronizacaoDiluicao {
  const editado: LadoDiluicao | null = nomeEditado === grupo.volumeFinal ? 'volumeFinal' : nomeEditado === grupo.diluente ? 'diluente' : null
  const manda = editado ?? mandaAtual
  if (manda === null) return { manda: null, escrever: null }
  const outro = manda === 'volumeFinal' ? grupo.diluente : grupo.volumeFinal
  return { manda, escrever: { nome: outro, texto: ligarDiluicao(dose, manda, valores[grupo[manda]] ?? '') } }
}

// ─── LIGAÇÃO DOS GRUPOS AO FORMULÁRIO (TEST-ELE-08 do QA, iteração 2) ─────────────────────────
//
// Configuração dos grupos e aplicação da sincronização sobre um MAPA de campos (nome → texto), sem
// DOM: o componente só lê o formulário para esse mapa, chama `aplicarDiluicao` e escreve as escritas
// devolvidas. Nenhuma regra clínica nova: a dose de cada grupo é a mesma de `volumeDoseFosfato` e
// `volumeDoseBicarbonato`, com a fração da dose (25% e 50%) do motor (`BICARBONATO_FRACOES`).

/** Lê o texto de um campo do formulário ('' quando ausente: campo não montado ou caixa desmarcada). */
export type LerCampo = (nome: string) => string

/**
 * Um grupo de diluição ligado ao formulário: os dois campos, o campo do envio que informa ao leitor
 * quem manda (DIL-ELE-01) e a dose exata, lida dos outros campos (peso, BE, produto).
 */
export type GrupoDiluicao<C extends string = string> = GrupoCamposDiluicao & {
  readonly comando: C
  readonly dose: (ler: LerCampo) => VolumeExato | null
}

/** Grupo de uma dose do bicarbonato: guarda a fração (0,25 ou 0,5) com que a dose é calculada. */
export type GrupoDiluicaoBicarbonato = GrupoDiluicao<'diluicaoManda25' | 'diluicaoManda50'> & { readonly fracao: number }

function grupoBicarbonato(volumeFinal: string, diluente: string, comando: 'diluicaoManda25' | 'diluicaoManda50', fracao: number): GrupoDiluicaoBicarbonato {
  return {
    volumeFinal,
    diluente,
    comando,
    fracao,
    dose: (ler) => volumeDoseBicarbonato({ baseExcess: ler('baseExcess'), weight: ler('weight'), baseExcessConfirmado: ler('baseExcessConfirmado') }, fracao),
  }
}

/** Fosfato (AC25): um grupo; a dose é o volume exato do produto escolhido. */
export const DILUICAO_FOSFATO: readonly GrupoDiluicao<'diluicaoManda'>[] = [
  { volumeFinal: 'volumeFinal', diluente: 'diluente', comando: 'diluicaoManda', dose: (ler) => volumeDoseFosfato({ weight: ler('weight'), produto: ler('produto') }) },
]

/** Bicarbonato (AC26): um grupo por dose, 25% e 50% do total da fórmula, cada um com os seus nomes. */
export const DILUICAO_BICARBONATO: readonly GrupoDiluicaoBicarbonato[] = [
  grupoBicarbonato('volumeFinal25', 'diluente25', 'diluicaoManda25', BICARBONATO_FRACOES[0]),
  grupoBicarbonato('volumeFinal50', 'diluente50', 'diluicaoManda50', BICARBONATO_FRACOES[1]),
]

/** Quem manda em cada grupo (mesma ordem dos grupos); `null` = nenhum dos dois editado ainda. */
export type MandaDiluicao = readonly (LadoDiluicao | null)[]

/** Resultado de aplicar a ligação: quem manda agora em cada grupo e o que escrever (nome → texto). */
export type AplicacaoDiluicao = { readonly manda: MandaDiluicao; readonly escritas: readonly { readonly nome: string; readonly texto: string }[] }

/**
 * Aplica a sincronização a TODOS os grupos para qualquer campo editado (TEST-ELE-08): um campo do
 * grupo passa a mandar nele; outro campo (peso, BE, produto, confirmação) muda a dose e o lado que
 * já mandava recalcula o outro. Os textos vêm do mapa `campos`; a escrita de um grupo não altera a
 * leitura do outro (os grupos não compartilham campos). Não muta a entrada.
 */
export function aplicarDiluicao(
  grupos: readonly GrupoDiluicao[],
  mandaAtual: MandaDiluicao,
  nomeEditado: string,
  campos: Readonly<Record<string, string>>,
): AplicacaoDiluicao {
  const ler: LerCampo = (nome) => campos[nome] ?? ''
  const manda: (LadoDiluicao | null)[] = []
  const escritas: { nome: string; texto: string }[] = []
  grupos.forEach((grupo, i) => {
    const valores = { [grupo.volumeFinal]: ler(grupo.volumeFinal), [grupo.diluente]: ler(grupo.diluente) }
    const r = sincronizarDiluicao(grupo, valores, mandaAtual[i] ?? null, nomeEditado, grupo.dose(ler))
    manda[i] = r.manda
    if (r.escrever) escritas.push(r.escrever)
  })
  return { manda, escritas }
}

/** Campos do envio que dizem ao leitor quem manda em cada grupo (DIL-ELE-01). */
export function comandoDaDiluicao<C extends string>(grupos: readonly GrupoDiluicao<C>[], manda: MandaDiluicao): Partial<Record<C, LadoDiluicao | null>> {
  const comando: Partial<Record<C, LadoDiluicao | null>> = {}
  grupos.forEach((grupo, i) => {
    comando[grupo.comando] = manda[i] ?? null
  })
  return comando
}

/** Ligação com estado de um formulário: guarda quem manda em cada grupo entre um evento e outro. */
export type LigacaoDiluicao<C extends string> = {
  /** Campo editado + textos atuais do formulário → o que escrever (e quem manda passa a valer). */
  readonly aplicar: (nomeEditado: string, campos: Readonly<Record<string, string>>) => AplicacaoDiluicao['escritas']
  /** Campos de comando para o envio ao leitor. */
  readonly comando: () => Partial<Record<C, LadoDiluicao | null>>
}

/**
 * Cria a ligação de um formulário (uma por formulário montado). O componente só a guarda, lê o
 * formulário para um mapa de textos e escreve as escritas devolvidas; nenhum estado da ligação fica
 * no componente (TEST-ELE-08).
 */
export function criarLigacaoDiluicao<C extends string>(grupos: readonly GrupoDiluicao<C>[]): LigacaoDiluicao<C> {
  let manda: MandaDiluicao = []
  return {
    aplicar: (nomeEditado, campos) => {
      const aplicada = aplicarDiluicao(grupos, manda, nomeEditado, campos)
      manda = aplicada.manda
      return aplicada.escritas
    },
    comando: () => comandoDaDiluicao(grupos, manda),
  }
}
