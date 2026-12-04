// HOMOL-001, achados do QA gate parcial:
// - CLIN-ELE-01: aritmética decimal exata (`src/lib/clinical/decimal-exato.ts`) usada no veredito
//   do teto do potássio (o teste de propriedade com oráculo está em `eletrolitos-teto-exato.test.ts`);
// - PARSE-ELE-01: o leitor RECUSA (mensagem de entrada inválida já existente) número com mais
//   dígitos significativos do que o double guarda sem perda, em vez de arredondar para a fronteira;
// - UX-ELE-02: nenhum número exibido em notação científica, em qualquer magnitude que o leitor
//   aceite (sem limite clínico novo: limites de digitação são pergunta aberta do dono).
import assert from 'node:assert/strict'
import test from 'node:test'

import {
  DIGITOS_SIGNIFICATIVOS_MAX,
  decimalDoNumero,
  dividirTruncado,
  decimalDoTexto,
  digitosSignificativos,
  maiorQue,
  menorQue,
  multiplicar,
  semNotacaoCientifica,
  somar,
  textoSemPerda,
  textoTruncado,
} from '../../src/lib/clinical/decimal-exato.ts'
import { apresentarBicarbonato, apresentarCalcio, apresentarFosforo, apresentarPotassio, type Apresentacao } from '../../src/lib/clinical/eletrolitos-apresentacao.ts'
import {
  ELETROLITOS_FORM_MESSAGES,
  formatArredondado,
  formatFixo,
  parseBicarbonatoForm,
  parseCalcioForm,
  parseFosforoForm,
  parsePotassioForm,
} from '../../src/lib/forms/eletrolitos-form.ts'
import { calcularBicarbonato, calcularCalcio, calcularFosforoIV, calcularPotassio } from '../../src/lib/reposicao-eletrolitica-calculator.ts'

const d = (mantissa: number, expoente: number) => ({ mantissa: BigInt(mantissa), expoente })

// ─── decimal-exato ───────────────────────────────────────────────────────────

test('decimal exato: leitura de número e de texto, normalizada (sem zeros à direita na mantissa)', () => {
  assert.deepEqual(decimalDoNumero(64.6), d(646, -1))
  assert.deepEqual(decimalDoNumero(380), d(38, 1))
  assert.deepEqual(decimalDoNumero(0), d(0, 0))
  assert.deepEqual(decimalDoNumero(1e-7), d(1, -7))
  assert.deepEqual(decimalDoNumero(1.5e30), d(15, 29))
  assert.deepEqual(decimalDoNumero(-2.5), d(-25, -1))
  assert.deepEqual(decimalDoTexto('64,6'), d(646, -1))
  assert.deepEqual(decimalDoTexto('0,50'), d(5, -1))
  assert.deepEqual(decimalDoTexto(',5'), d(5, -1))
  assert.deepEqual(decimalDoTexto('7.'), d(7, 0))
  assert.deepEqual(decimalDoTexto('000,000'), d(0, 0))
  assert.throws(() => decimalDoNumero(Number.NaN), /não finito/)
  assert.throws(() => decimalDoNumero(Number.POSITIVE_INFINITY), /não finito/)
})

test('decimal exato: soma, produto e comparação sem ponto flutuante', () => {
  // 0,1 + 0,2 = 0,3 exato (em ponto flutuante dá 0,30000000000000004).
  assert.deepEqual(somar(decimalDoNumero(0.1), decimalDoNumero(0.2)), d(3, -1))
  assert.deepEqual(somar(decimalDoNumero(80), decimalDoNumero(5)), d(85, 0))
  assert.deepEqual(multiplicar(decimalDoNumero(64.6), decimalDoNumero(1000)), d(646, 2))
  assert.deepEqual(multiplicar(decimalDoNumero(0.5), decimalDoNumero(0.2)), d(1, -1))
  // 85 × 380 = 32.300 = 0,5 × 64,6 × 1000 (o exemplo do @qa): igual, não maior.
  const esquerda = multiplicar(decimalDoNumero(85), decimalDoNumero(380))
  const direita = multiplicar(decimalDoNumero(0.5), decimalDoNumero(64.6), decimalDoNumero(1000))
  assert.deepEqual(esquerda, direita)
  assert.equal(maiorQue(esquerda, direita), false)
  assert.equal(maiorQue(direita, esquerda), false)
  assert.equal(maiorQue(multiplicar(decimalDoNumero(85), decimalDoNumero(380.01)), direita), true)
  assert.equal(maiorQue(d(1, -300), d(0, 0)), true)
  assert.equal(digitosSignificativos(d(0, 0)), 0)
  assert.equal(digitosSignificativos(d(-123, 4)), 3)
})

test('E3 (resposta 3 do dono): textoTruncado trunca na direção do zero com casas fixas, sem ponto flutuante; menorQue exato', () => {
  // Volume do cálcio: 0,256 → "0.25"; 0,07 (que no double é 0,06999…) continua "0.07".
  assert.equal(textoTruncado(decimalDoTexto('0,256'), 2), '0.25')
  assert.equal(textoTruncado(multiplicar(decimalDoNumero(0.7), decimalDoNumero(0.1)), 2), '0.07')
  assert.equal(textoTruncado(decimalDoNumero(15), 2), '15.00')
  assert.equal(textoTruncado(decimalDoNumero(0.025), 2), '0.02')
  assert.equal(textoTruncado(decimalDoNumero(0), 2), '0.00')
  assert.equal(textoTruncado(decimalDoNumero(1.5e3), 1), '1500.0')
  // Zero casas e negativos (aritmética geral, na direção do zero): nunca arredonda.
  assert.equal(textoTruncado(decimalDoNumero(9.99), 0), '9')
  assert.equal(textoTruncado(decimalDoNumero(-2.479), 2), '-2.47')
  assert.equal(textoTruncado(decimalDoNumero(-0.001), 2), '0.00')
  assert.throws(() => textoTruncado(decimalDoNumero(1), -1), /casas inválidas/)
  assert.throws(() => textoTruncado(decimalDoNumero(1), 1.5), /casas inválidas/)
  assert.equal(menorQue(decimalDoNumero(0.04), decimalDoNumero(0.05)), true)
  assert.equal(menorQue(decimalDoNumero(0.05), decimalDoNumero(0.05)), false)
  assert.equal(menorQue(decimalDoNumero(0.1), decimalDoNumero(0.05)), false)
})

test('PARSE-ELE-01: textoSemPerda aceita até 15 dígitos significativos que voltam ao mesmo decimal', () => {
  assert.equal(DIGITOS_SIGNIFICATIVOS_MAX, 15)
  const casos: [string, boolean][] = [
    ['1,9', true],
    ['1,99999999999999', true], // 15 dígitos
    ['1,999999999999999', false], // 16 dígitos
    ['1,9999999999999999', false], // 17 dígitos (viraria 2,0)
    ['2,9999999999999999', false], // viraria 3,0
    ['1,500000000000000000000', true], // zeros à direita não são dígitos significativos
    ['0000000000000000002,5', true], // zeros à esquerda também não
    ['999999999999999', true],
    ['9'.repeat(30), false],
    [`0,${'0'.repeat(400)}1`, false], // abaixo do menor double: viraria 0
    [`0,${'0'.repeat(310)}123456789012345`, false], // subnormal: perde precisão
    [`0,${'0'.repeat(320)}1`, true], // subnormal que volta ao mesmo decimal: sem perda
    [`1${'0'.repeat(400)}`, false], // estouro: Infinity
  ]
  for (const [texto, esperado] of casos) {
    assert.equal(textoSemPerda(texto, Number(texto.replace(',', '.'))), esperado, texto)
  }
})

test('PARSE-ELE-01: o leitor recusa número com perda (mensagem de entrada inválida existente), em vez de arredondar para a fronteira', () => {
  const k = { weight: '10', fluidRate: '50', bagSize: '250', kclConc: '2.56', kFluidoBase: '0', fosfatoK: 'nao' }
  // "1,9999999999999999" arredondava para 2,0 (60 e não 80 mEq/L): agora é recusado.
  assert.deepEqual(parsePotassioForm({ ...k, kSerum: '1,9999999999999999' }).errors, { kSerum: ELETROLITOS_FORM_MESSAGES.malformed })
  // Com 15 dígitos continua lido exatamente e fica na faixa < 2,0.
  const quinze = parsePotassioForm({ ...k, kSerum: '1,99999999999999' })
  assert.equal(quinze.values?.k, 1.99999999999999)
  const resultado = calcularPotassio(quinze.values!, 'pilot')
  assert.equal(resultado.status === 'ok' && resultado.value.kclMeqL, 80)
  // K⁺ do fluido-base: valor minúsculo que viraria 0 é recusado (0 digitado continua válido).
  assert.deepEqual(parsePotassioForm({ ...k, kSerum: '3', kFluidoBase: `0,${'0'.repeat(400)}1` }).errors, { kFluidoBase: ELETROLITOS_FORM_MESSAGES.malformed })
  assert.equal(parsePotassioForm({ ...k, kSerum: '3', kFluidoBase: '0,000' }).values?.kFluidoBaseMeqL, 0)
  // Peso e vazão com limite: 17 dígitos também são recusados (não viram 200 nem 500).
  assert.deepEqual(parsePotassioForm({ ...k, kSerum: '3', weight: '200,00000000000001' }).errors, { weight: ELETROLITOS_FORM_MESSAGES.malformed })
  // Fósforo: "2,9999999999999999" virava 3,0 (mensagem do dono); agora é recusado.
  assert.deepEqual(parseFosforoForm({ fosforoSerico: '2,9999999999999999', weight: '10' }).errors, { fosforoSerico: ELETROLITOS_FORM_MESSAGES.malformed })
  const p = parseFosforoForm({ fosforoSerico: '2,99999999999999', weight: '10' })
  const rp = calcularFosforoIV(p.values!, 'pilot')
  assert.equal(rp.status === 'blocked' && rp.reasonCode, 'ELE_P_SEM_CALCULO_IV')
  // Bicarbonato e cálcio: 30 noves recusados.
  assert.deepEqual(parseBicarbonatoForm({ baseExcess: `−${'9'.repeat(30)}`, weight: '10' }).errors, { baseExcess: ELETROLITOS_FORM_MESSAGES.malformed })
  assert.deepEqual(
    parseCalcioForm({ especie: 'cao', apresentacao: 'gluconato_10', caIonizado: '9'.repeat(30), weight: '10', dose: '1' }).errors,
    { caIonizado: ELETROLITOS_FORM_MESSAGES.malformed },
  )
})

// ─── UX-ELE-02: nunca notação científica ─────────────────────────────────────

const DECIMAL_COMUM = /^-?\d+(?:,\d+)?$/

test('UX-ELE-02: semNotacaoCientifica expande expoentes e não mexe no que já é decimal comum', () => {
  assert.equal(semNotacaoCientifica('1e+21'), '1000000000000000000000')
  assert.equal(semNotacaoCientifica('1.5e-7'), '0.00000015')
  assert.equal(semNotacaoCientifica('1.234e2'), '123.4')
  assert.equal(semNotacaoCientifica('-1.5e+3'), '-1500')
  assert.equal(semNotacaoCientifica('1E-7'), '0.0000001')
  assert.equal(semNotacaoCientifica('123.45'), '123.45')
  assert.throws(() => semNotacaoCientifica('e'), /sem forma decimal/)
})

test('UX-ELE-02: formatFixo e formatArredondado em decimal comum de 1e-300 a 1e308 (casas preservadas)', () => {
  assert.equal(formatFixo(1e21, 3), '1000000000000000000000,000')
  assert.equal(formatFixo(2.5e21, 0), '2500000000000000000000')
  assert.equal(formatFixo(80, 2), '80,00')
  assert.equal(formatArredondado(1.5e30, 1), '1500000000000000000000000000000')
  assert.equal(formatArredondado(1e-7, 2), '0')
  assert.equal(formatArredondado(7.5, 1), '7,5')
  // `valor × 10` estoura: usa o próprio valor (acima de 2^53 o double já é inteiro).
  assert.match(formatArredondado(1.7e308, 1), /^17\d{307}$/)
  for (let expoente = -300; expoente <= 308; expoente += 1) {
    for (const mantissa of [1, 1.5, 9.99]) {
      const valor = mantissa * 10 ** expoente
      if (!Number.isFinite(valor)) continue
      for (const casas of [0, 1, 2, 3]) {
        assert.match(formatFixo(valor, casas), DECIMAL_COMUM, `formatFixo(${valor}, ${casas})`)
        assert.match(formatArredondado(valor, casas), DECIMAL_COMUM, `formatArredondado(${valor}, ${casas})`)
      }
    }
  }
})

function numerosExibidos(a: Apresentacao): string[] {
  if (a.status === 'blocked') return [a.mensagem]
  return a.linhas.map((l) => l.valor)
}

test('UX-ELE-02: leitor → motor → apresentação nunca exibe notação científica, Infinity ou NaN (magnitudes extremas aceitas pelo leitor)', () => {
  const extremos = ['0,0000001', '0,000000000000000000001', '1', '999999999999999', `5${'0'.repeat(307)}`, `999999999999999${'0'.repeat(200)}`, `1${'0'.repeat(300)}`]
  const exibidos: string[] = []
  let oks = 0
  const anotar = (a: Apresentacao) => {
    if (a.status === 'ok') oks += 1
    exibidos.push(...numerosExibidos(a))
  }
  // HOMOL-001.2: fora das faixas documentadas (AC8) o valor só segue confirmado; a confirmação
  // não muda o resultado. BE com mais de uma casa é recusado (AC9 b).
  for (const valor of extremos) {
    const hc = parseBicarbonatoForm({ baseExcess: `−${valor}`, weight: '10', baseExcessConfirmado: 'sim' })
    if (hc.values) anotar(apresentarBicarbonato(calcularBicarbonato(hc.values, 'pilot')))
    const ca = parseCalcioForm({ especie: 'cao', apresentacao: 'gluconato_10', caIonizado: valor, weight: '10', dose: '1', caIonizadoConfirmado: 'sim' })
    if (ca.values) anotar(apresentarCalcio(calcularCalcio(ca.values, 'pilot')))
    const k = parsePotassioForm({ kSerum: '3', weight: '200', fluidRate: '1', bagSize: '250', kclConc: '2.56', kFluidoBase: valor, kFluidoBaseConfirmado: 'sim', fosfatoK: 'nao' })
    if (k.values) anotar(apresentarPotassio(calcularPotassio(k.values, 'pilot')))
    const p = parseFosforoForm({ fosforoSerico: valor, weight: '200', fosforoSericoConfirmado: 'sim' })
    if (p.values) anotar(apresentarFosforo(calcularFosforoIV(p.values, 'pilot')))
  }
  assert.ok(oks >= 12, `poucos resultados ok: ${oks}`)
  for (const texto of exibidos) assert.doesNotMatch(texto, /\d[eE][+-]?\d|Infinity|NaN|undefined/, texto)
  // Cálcio ionizado é mostrado como recebido, em decimal comum.
  const ca = apresentarCalcio(calcularCalcio({ especie: 'cao', apresentacao: 'gluconato_10', caIonizado: 1e-7, pesoKg: 10, doseMlKg: 1 }, 'pilot'))
  assert.ok(ca.status === 'ok' && ca.linhas.some((l) => l.valor === '0,0000001 mmol/L'))
  const caGrande = apresentarCalcio(calcularCalcio({ especie: 'cao', apresentacao: 'gluconato_10', caIonizado: 1e30, pesoKg: 10, doseMlKg: 1 }, 'pilot'))
  assert.ok(caGrande.status === 'ok' && caGrande.linhas.some((l) => l.valor === `1${'0'.repeat(30)} mmol/L`))
})

test('HOMOL-001.2 (AC15 c): dividirTruncado é exato e trunca na direção do zero (divisões por 1,1 e pelo volume final)', () => {
  const n = decimalDoNumero
  // 0,504 ÷ 1,1 = 0,458181…; 1,2 ÷ 1,1 = 1,0909…; 2,2 ÷ 1,1 = 2 exato.
  assert.deepEqual(dividirTruncado(n(0.504), n(1.1), 2), n(0.45))
  assert.deepEqual(dividirTruncado(n(0.504), n(1.1), 6), n(0.458181))
  assert.deepEqual(dividirTruncado(n(1.2), n(1.1), 2), n(1.09))
  assert.deepEqual(dividirTruncado(n(2.2), n(1.1), 2), n(2))
  // 5,5 ÷ 20 = 0,275 (caso do dono); 1,85625 ÷ 3 = 0,61875 → 0,618 (nunca 0,619).
  assert.deepEqual(dividirTruncado(n(5.5), n(20), 3), n(0.275))
  assert.deepEqual(dividirTruncado(n(1.85625), n(3), 3), n(0.618))
  // Expoentes que exigem deslocar o divisor; negativo trunca para o zero.
  assert.deepEqual(dividirTruncado(n(123456), n(0.001), 0), n(123456000))
  assert.deepEqual(dividirTruncado(n(1e-10), n(3), 2), n(0))
  assert.deepEqual(dividirTruncado(n(5e20), n(1e-5), 0), n(5e25))
  assert.deepEqual(dividirTruncado(n(1), n(3e-20), 1), { mantissa: BigInt('333333333333333333333'), expoente: -1 })
  assert.deepEqual(dividirTruncado(n(-1), n(3), 2), n(-0.33))
  assert.deepEqual(dividirTruncado(n(0), n(7), 2), n(0))
  // Ponto flutuante erraria: 0,07 ÷ 1 truncado em 2 casas continua 0,07.
  assert.deepEqual(dividirTruncado(n(0.07), n(1), 2), n(0.07))
  assert.throws(() => dividirTruncado(n(1), n(0), 2), /divisão por zero/)
  assert.throws(() => dividirTruncado(n(1), n(1), -1), /casas inválidas/)
  assert.throws(() => dividirTruncado(n(1), n(1), 1.5), /casas inválidas/)
})
