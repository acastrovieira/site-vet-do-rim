/**
 * @file decimal-exato.ts
 * Aritmética decimal EXATA (inteiro escalado em BigInt) para o veredito do teto do potássio e
 * para a leitura sem perda dos campos da Reposição Eletrolítica (HOMOL-001, CLIN-ELE-01,
 * PARSE-ELE-01, UX-ELE-02 do QA gate parcial). Nenhuma regra clínica aqui: só aritmética.
 *
 * Semântica: um número JS é lido como o decimal MAIS CURTO que o representa (`String(numero)`,
 * que o JavaScript garante voltar ao mesmo número). Para todo texto decimal que o leitor do
 * formulário aceita (até 15 dígitos significativos e sem perda na volta, `textoSemPerda`), esse
 * decimal é exatamente o que a pessoa digitou. Logo, comparações feitas aqui são exatas sobre o
 * valor digitado, sem tolerância e sem arredondamento.
 */

/** valor = mantissa × 10^expoente, normalizado (mantissa sem zeros à direita; zero tem expoente 0). */
export type DecimalExato = { readonly mantissa: bigint; readonly expoente: number }

const ZERO = BigInt(0)
const DEZ = BigInt(10)

/** Máximo de dígitos significativos que um double distingue sem perda (DBL_DIG). */
export const DIGITOS_SIGNIFICATIVOS_MAX = 15

function normalizar(mantissa: bigint, expoente: number): DecimalExato {
  if (mantissa === ZERO) return { mantissa: ZERO, expoente: 0 }
  let m = mantissa
  let e = expoente || 0 // sem -0
  while (m % DEZ === ZERO) {
    m /= DEZ
    e += 1
  }
  return { mantissa: m, expoente: e }
}

const NOTACAO_JS = /^(-?)(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/

/** Decimal exato a partir de texto no formato de `String(numero)` (com ou sem expoente). */
function decimalDaNotacaoJs(texto: string): DecimalExato {
  const partes = NOTACAO_JS.exec(texto)
  if (!partes) throw new Error(`número sem forma decimal: ${texto}`)
  const [, sinal, inteira, fracao = '', expoente = '0'] = partes
  const mantissa = BigInt(`${sinal}${inteira}${fracao}`)
  return normalizar(mantissa, Number(expoente) - fracao.length)
}

/** Decimal mais curto que representa o número (finito). Não finito é erro de programação. */
export function decimalDoNumero(valor: number): DecimalExato {
  if (!Number.isFinite(valor)) throw new Error('número não finito não tem decimal exato')
  return decimalDaNotacaoJs(String(valor))
}

/**
 * Decimal exato do texto digitado, já no formato aceito pelo leitor (`decimal-input.ts`: só
 * dígitos e no máximo um separador, vírgula ou ponto).
 */
export function decimalDoTexto(texto: string): DecimalExato {
  const [inteira, fracao = ''] = texto.trim().replace(',', '.').split('.')
  return normalizar(BigInt(`${inteira}${fracao}` || '0'), -fracao.length)
}

/** Dígitos significativos (do primeiro ao último dígito não nulo). */
export function digitosSignificativos(decimal: DecimalExato): number {
  if (decimal.mantissa === ZERO) return 0
  const m = decimal.mantissa < ZERO ? -decimal.mantissa : decimal.mantissa
  return m.toString().length
}

function iguais(a: DecimalExato, b: DecimalExato): boolean {
  return a.mantissa === b.mantissa && a.expoente === b.expoente
}

/**
 * O texto digitado (formato do leitor) vira número SEM PERDA: tem até 15 dígitos significativos
 * e o número lido volta exatamente ao mesmo decimal (exclui também estouro e subnormais).
 */
export function textoSemPerda(texto: string, valor: number): boolean {
  if (!Number.isFinite(valor)) return false
  const digitado = decimalDoTexto(texto)
  if (digitosSignificativos(digitado) > DIGITOS_SIGNIFICATIVOS_MAX) return false
  return iguais(digitado, decimalDoNumero(valor))
}

/** Soma exata. */
export function somar(a: DecimalExato, b: DecimalExato): DecimalExato {
  const e = Math.min(a.expoente, b.expoente)
  return normalizar(a.mantissa * DEZ ** BigInt(a.expoente - e) + b.mantissa * DEZ ** BigInt(b.expoente - e), e)
}

/** Produto exato. */
export function multiplicar(...fatores: DecimalExato[]): DecimalExato {
  let mantissa = BigInt(1)
  let expoente = 0
  for (const f of fatores) {
    mantissa *= f.mantissa
    expoente += f.expoente
  }
  return normalizar(mantissa, expoente)
}

/** a > b, exato. */
export function maiorQue(a: DecimalExato, b: DecimalExato): boolean {
  const e = Math.min(a.expoente, b.expoente)
  return a.mantissa * DEZ ** BigInt(a.expoente - e) > b.mantissa * DEZ ** BigInt(b.expoente - e)
}

/** a < b, exato. */
export function menorQue(a: DecimalExato, b: DecimalExato): boolean {
  return maiorQue(b, a)
}

/**
 * Quociente `a ÷ b` TRUNCADO na direção do zero em `casas` casas decimais, exato (BigInt), sem
 * ponto flutuante (HOMOL-001.2, AC15 c: divisões por 1,1 mmol/mL e pelo volume final; resposta 6
 * do dono, "Arredonda para Baixo"). Divisor zero e casas inválidas são erro de programação.
 */
export function dividirTruncado(a: DecimalExato, b: DecimalExato, casas: number): DecimalExato {
  if (!Number.isInteger(casas) || casas < 0) throw new Error(`casas inválidas: ${casas}`)
  if (b.mantissa === ZERO) throw new Error('divisão por zero')
  const deslocamento = a.expoente - b.expoente + casas
  const numerador = deslocamento >= 0 ? a.mantissa * DEZ ** BigInt(deslocamento) : a.mantissa
  const denominador = deslocamento >= 0 ? b.mantissa : b.mantissa * DEZ ** BigInt(-deslocamento)
  return normalizar(numerador / denominador, -casas) // BigInt: trunca na direção do zero
}

/**
 * Texto do decimal TRUNCADO (na direção do zero, nunca arredondado) com exatamente `casas` casas
 * decimais fixas, ponto como separador. Exato: nenhum ponto flutuante (resposta 3 do dono para o
 * volume do cálcio; nunca `Math.floor(x × 100) ÷ 100` sobre o double, que erra em 0,07 → 0,06).
 */
export function textoTruncado(decimal: DecimalExato, casas: number): string {
  if (!Number.isInteger(casas) || casas < 0) throw new Error(`casas inválidas: ${casas}`)
  const deslocamento = decimal.expoente + casas
  const escalado =
    deslocamento >= 0 ? decimal.mantissa * DEZ ** BigInt(deslocamento) : decimal.mantissa / DEZ ** BigInt(-deslocamento) // BigInt: trunca na direção do zero
  const negativo = escalado < ZERO
  const digitos = (negativo ? -escalado : escalado).toString().padStart(casas + 1, '0')
  const corpo = casas === 0 ? digitos : `${digitos.slice(0, -casas)}.${digitos.slice(-casas)}`
  return `${negativo ? '-' : ''}${corpo}`
}

/**
 * Texto de um número sempre em notação decimal comum, nunca científica (UX-ELE-02): expande
 * `1e+21`, `1.5e-7` etc. Aceita a saída de `String()` e de `toFixed()`; ponto como separador.
 */
export function semNotacaoCientifica(texto: string): string {
  if (!/e/i.test(texto)) return texto
  const { mantissa, expoente } = decimalDaNotacaoJs(texto.toLowerCase())
  const negativo = mantissa < ZERO
  const digitos = (negativo ? -mantissa : mantissa).toString()
  let corpo: string
  if (expoente >= 0) corpo = digitos + '0'.repeat(expoente)
  else if (digitos.length > -expoente) corpo = `${digitos.slice(0, expoente)}.${digitos.slice(expoente)}`
  else corpo = `0.${'0'.repeat(-expoente - digitos.length)}${digitos}`
  return `${negativo ? '-' : ''}${corpo}`
}
