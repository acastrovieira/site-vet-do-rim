// HOMOL-001, CLIN-ELE-01 (QA gate parcial): o veredito do teto do potássio (ELE-K-03, "> 0,5
// mEq/kg/h", estrito, sem tolerância, antes de arredondar; "igual ao teto não excede") é EXATO para
// toda entrada decimal que o leitor aceita.
//
// Teste de propriedade: o motor (pelo leitor do formulário, como a tela faz) é comparado com um
// ORÁCULO em aritmética racional exata (BigInt) escrito aqui, a partir do texto digitado, sem
// importar nada do motor para calcular. A tabela 5-2 do oráculo é a da decisão do dono (ELE-K-01),
// repetida de propósito. Zero divergência nos dois sentidos:
// - nunca liberar dose cujo valor exato passa de 0,5;
// - nunca bloquear por teto dose cujo valor exato é igual (ou inferior) a 0,5.
//
// Grade (regenera o censo do @qa, `ceil2.mjs`): K⁺ 1,9 / 2,3 / 2,8 / 3,2 / 4,0 (as 5 faixas),
// peso de 0,5 a 200 kg (passo 0,1), K⁺ do fluido-base de 0 a 10 mEq/L, vazões de 2 casas na
// igualdade exata e nos vizinhos ±0,01, e vazões de 12 casas logo abaixo/acima da igualdade.
import assert from 'node:assert/strict'
import test from 'node:test'

import { parsePotassioForm } from '../../src/lib/forms/eletrolitos-form.ts'
import { calcularPotassio } from '../../src/lib/reposicao-eletrolitica-calculator.ts'

// ─── Oráculo (racional exato a partir do texto) ───────────────────────────────

type Fracao = { n: bigint; d: bigint }
const DEZ = BigInt(10)

function fracaoDoTexto(texto: string): Fracao {
  const [inteira, decimal = ''] = texto.replace(',', '.').split('.')
  return { n: BigInt(`${inteira}${decimal}` || '0'), d: DEZ ** BigInt(decimal.length) }
}

/** Tabela 5-2 como o dono declarou (limite superior exclusivo; KCl em mEq/L). */
const TABELA_ORACULO: [Fracao, bigint][] = [
  [fracaoDoTexto('2,0'), BigInt(80)],
  [fracaoDoTexto('2,5'), BigInt(60)],
  [fracaoDoTexto('3,0'), BigInt(40)],
  [fracaoDoTexto('3,5'), BigInt(28)],
  [fracaoDoTexto('5,0'), BigInt(20)],
]

function kclDaFaixa(k: Fracao): bigint {
  for (const [limite, kcl] of TABELA_ORACULO) if (k.n * limite.d < limite.n * k.d) return kcl
  throw new Error('K⁺ fora da tabela no oráculo')
}

/** (kcl + base) × vazão ÷ (peso × 1000) > 1/2  ⇔  2 × (kcl + base) × vazão > 1000 × peso. */
function oraculoExcede(t: { k: string; w: string; r: string; base: string }): boolean {
  const k = fracaoDoTexto(t.k)
  const w = fracaoDoTexto(t.w)
  const r = fracaoDoTexto(t.r)
  const base = fracaoDoTexto(t.base)
  const conc: Fracao = { n: kclDaFaixa(k) * base.d + base.n, d: base.d }
  const esquerda = BigInt(2) * conc.n * r.n * w.d
  const direita = BigInt(1000) * w.n * conc.d * r.d
  return esquerda > direita
}

// ─── Motor pelo leitor (como a tela) ─────────────────────────────────────────

type Veredito = 'libera' | 'teto'

function vereditoDoMotor(t: { k: string; w: string; r: string; base: string }): Veredito {
  const lido = parsePotassioForm({ kSerum: t.k, weight: t.w, fluidRate: t.r, bagSize: '250', kclConc: '2.56', kFluidoBase: t.base, kFluidoBaseConfirmado: 'sim', fosfatoK: 'nao' })
  if (!lido.values) throw new Error(`leitor recusou ${JSON.stringify(t)}: ${JSON.stringify(lido.errors)}`)
  const resultado = calcularPotassio(lido.values, 'pilot')
  if (resultado.status === 'ok') return 'libera'
  if (resultado.reasonCode === 'ELE_K_ACIMA_TETO') return 'teto'
  throw new Error(`bloqueio inesperado ${resultado.reasonCode} em ${JSON.stringify(t)}`)
}

/** Texto com vírgula e `casas` casas a partir de um inteiro escalado (ex.: 646, 1 → "64,6"). */
function texto(escalado: bigint, casas: number): string {
  if (casas === 0) return escalado.toString()
  const s = escalado.toString().padStart(casas + 1, '0')
  return `${s.slice(0, -casas)},${s.slice(-casas)}`
}

const FAIXAS = [
  { k: '1,9', kcl: BigInt(80) },
  { k: '2,3', kcl: BigInt(60) },
  { k: '2,8', kcl: BigInt(40) },
  { k: '3,2', kcl: BigInt(28) },
  { k: '4,0', kcl: BigInt(20) },
] as const

type Contagem = { casos: number; iguais: number; liberouAcima: string[]; bloqueouSemExceder: string[] }

function conferir(contagem: Contagem, t: { k: string; w: string; r: string; base: string }, igual = false) {
  contagem.casos += 1
  if (igual) contagem.iguais += 1
  const excede = oraculoExcede(t)
  const veredito = vereditoDoMotor(t)
  const rotulo = `K⁺ ${t.k}, ${t.w} kg, ${t.r} mL/h, fluido-base ${t.base}`
  if (excede && veredito === 'libera') contagem.liberouAcima.push(rotulo)
  if (!excede && veredito === 'teto') contagem.bloqueouSemExceder.push(rotulo)
}

const novaContagem = (): Contagem => ({ casos: 0, iguais: 0, liberouAcima: [], bloqueouSemExceder: [] })
const MIN_R = BigInt(100) // 1 mL/h em centésimos
const MAX_R = BigInt(50000) // 500 mL/h em centésimos

test('CLIN-ELE-01: exemplo do @qa (64,6 kg, 380 mL/h, K⁺ 1,9, fluido-base 5) dá exatamente 0,5 e NÃO excede o teto', () => {
  const t = { k: '1,9', w: '64,6', r: '380', base: '5' }
  assert.equal(oraculoExcede(t), false)
  assert.equal(vereditoDoMotor(t), 'libera')
  // Vizinhos de 0,01 mL/h: acima bloqueia, abaixo libera.
  assert.equal(vereditoDoMotor({ ...t, r: '380,01' }), 'teto')
  assert.equal(vereditoDoMotor({ ...t, r: '379,99' }), 'libera')
})

test('CLIN-ELE-01: censo de toda dose exatamente igual a 0,5 (vazão de até 2 casas) e vizinhos ±0,01: 0 divergência', () => {
  const contagem = novaContagem()
  for (const faixa of FAIXAS) {
    for (let b10 = 0; b10 <= 100; b10 += 1) {
      const conc10 = faixa.kcl * DEZ + BigInt(b10) // concentração total em décimos de mEq/L
      for (let w10 = 5; w10 <= 2000; w10 += 1) {
        // vazão exata (centésimos) = 500 × peso ÷ conc = 50000 × w10 ÷ conc10
        const numerador = BigInt(50000) * BigInt(w10)
        if (numerador % conc10 !== BigInt(0)) continue
        const r100 = numerador / conc10
        if (r100 < MIN_R || r100 > MAX_R) continue
        const base = texto(BigInt(b10), 1)
        const w = texto(BigInt(w10), 1)
        conferir(contagem, { k: faixa.k, w, r: texto(r100, 2), base }, true)
        if (r100 - BigInt(1) >= MIN_R) conferir(contagem, { k: faixa.k, w, r: texto(r100 - BigInt(1), 2), base })
        if (r100 + BigInt(1) <= MAX_R) conferir(contagem, { k: faixa.k, w, r: texto(r100 + BigInt(1), 2), base })
      }
    }
  }
  // O censo do @qa: 6.012 combinações exatamente iguais a 0,5 (antes, 44 eram bloqueadas).
  assert.equal(contagem.iguais, 6012)
  assert.deepEqual(contagem.liberouAcima, [], 'liberou dose exata acima de 0,5')
  assert.deepEqual(contagem.bloqueouSemExceder, [], 'bloqueou dose exata igual ou abaixo de 0,5')
})

test('CLIN-ELE-01: varredura de vizinhança (todo peso de 0,5 a 200 kg, 5 faixas, fluido-base 0 a 10): 0 divergência', () => {
  const contagem = novaContagem()
  for (const faixa of FAIXAS) {
    for (let b10 = 0; b10 <= 100; b10 += 5) {
      const conc10 = faixa.kcl * DEZ + BigInt(b10)
      const base = texto(BigInt(b10), 1)
      for (let w10 = 5; w10 <= 2000; w10 += 1) {
        const numerador = BigInt(50000) * BigInt(w10)
        const piso = numerador / conc10 // maior vazão de 2 casas com dose ≤ 0,5
        const w = texto(BigInt(w10), 1)
        for (const r100 of [piso, piso + BigInt(1)]) {
          if (r100 < MIN_R || r100 > MAX_R) continue
          conferir(contagem, { k: faixa.k, w, r: texto(r100, 2), base })
        }
      }
    }
  }
  assert.ok(contagem.casos > 100_000, `grade pequena demais: ${contagem.casos}`)
  assert.deepEqual(contagem.liberouAcima, [], 'liberou dose exata acima de 0,5')
  assert.deepEqual(contagem.bloqueouSemExceder, [], 'bloqueou dose exata igual ou abaixo de 0,5')
})

test('CLIN-ELE-01: vazões de 12 casas logo abaixo e logo acima da igualdade: 0 divergência', () => {
  const contagem = novaContagem()
  const ESCALA = DEZ ** BigInt(12)
  for (const faixa of FAIXAS) {
    for (const b10 of [0, 5, 37, 100]) {
      const conc10 = faixa.kcl * DEZ + BigInt(b10)
      const base = texto(BigInt(b10), 1)
      for (let w10 = 5; w10 <= 2000; w10 += 3) {
        // vazão exata em unidades de 10⁻¹² mL/h = 500 × w10 × 10¹² ÷ conc10
        const numerador = BigInt(500) * BigInt(w10) * ESCALA
        const piso = numerador / conc10
        const w = texto(BigInt(w10), 1)
        for (const r of [piso - BigInt(1), piso, piso + BigInt(1)]) {
          if (r < ESCALA || r > BigInt(500) * ESCALA) continue
          // 1 a 3 dígitos inteiros + 12 casas = até 15 dígitos significativos (PARSE-ELE-01).
          conferir(contagem, { k: faixa.k, w, r: texto(r, 12), base })
        }
      }
    }
  }
  assert.ok(contagem.casos > 9_000, `grade pequena demais: ${contagem.casos}`)
  assert.deepEqual(contagem.liberouAcima, [], 'liberou dose exata acima de 0,5')
  assert.deepEqual(contagem.bloqueouSemExceder, [], 'bloqueou dose exata igual ou abaixo de 0,5')
})

test('CLIN-ELE-01: motor chamado direto com números (sonda do @qa, vazão de muitas casas): o veredito segue o decimal do número', () => {
  // Fora do leitor, o motor lê cada número pelo decimal mais curto que o representa
  // (`String(numero)`); o oráculo usa o mesmo texto. Nenhuma dose exata acima de 0,5 é liberada.
  let casos = 0
  const divergencias: string[] = []
  for (let w10 = 5; w10 <= 2000; w10 += 7) {
    for (const [k, kcl] of [[1.9, 80], [2.3, 60], [4, 20]] as const) {
      const w = w10 / 10
      const r0 = (500 * w) / kcl
      for (const eps of [0, 1e-9, 1e-11, 1e-12, 1e-13, -1e-13]) {
        const r = r0 + eps * r0
        const textoR = String(r)
        if (!/^\d+(?:\.\d+)?$/.test(textoR) || r < 1 || r > 500) continue
        casos += 1
        const excede = oraculoExcede({ k: String(k), w: String(w), r: textoR, base: '0' })
        const resultado = calcularPotassio({ k, w, fluidRate: r, bagSize: 250, kclConc: 2.56, kFluidoBaseMeqL: 0, fosfatoK: 'nao', fosfatoTaxaMmolH: null }, 'pilot')
        const teto = resultado.status === 'blocked' && resultado.reasonCode === 'ELE_K_ACIMA_TETO'
        if (excede !== teto) divergencias.push(`${k} ${w} ${textoR}`)
      }
    }
  }
  assert.ok(casos > 1_000, `grade pequena demais: ${casos}`)
  assert.deepEqual(divergencias, [])
})

// ─── ELE-K-08: aviso de concentração > 60 mEq/L (resposta 10 do dono) ─────────
//
// Mesmo método: o motor (pelo leitor) contra o oráculo racional exato `KCl da faixa + K⁺ do
// fluido-base > 60`, estrito, em qualquer faixa. Vazão de 1 mL/h e 10 kg para nunca chegar ao teto.

function oraculoAviso60(t: { k: string; base: string }): boolean {
  const base = fracaoDoTexto(t.base)
  return kclDaFaixa(fracaoDoTexto(t.k)) * base.d + base.n > BigInt(60) * base.d
}

function avisoDoMotor(t: { k: string; base: string }): boolean {
  const lido = parsePotassioForm({ kSerum: t.k, weight: '10', fluidRate: '1', bagSize: '250', kclConc: '2.56', kFluidoBase: t.base, kFluidoBaseConfirmado: 'sim', fosfatoK: 'nao' })
  if (!lido.values) throw new Error(`leitor recusou ${JSON.stringify(t)}: ${JSON.stringify(lido.errors)}`)
  const resultado = calcularPotassio(lido.values, 'pilot')
  if (resultado.status !== 'ok') throw new Error(`bloqueio inesperado ${resultado.reasonCode} em ${JSON.stringify(t)}`)
  return resultado.value.avisos.includes('ELE_K_AVISO_CONCENTRACAO_ACIMA_60_MEQ_L')
}

test('ELE-K-08: aviso > 60 mEq/L exato contra o oráculo racional (5 faixas × fluido-base 0 a 70 em centésimos e vizinhos de 12 casas): 0 divergência', (t) => {
  let casos = 0
  let avisos = 0
  const divergencias: string[] = []
  const conferirAviso = (t: { k: string; base: string }) => {
    casos += 1
    const esperado = oraculoAviso60(t)
    if (esperado) avisos += 1
    if (avisoDoMotor(t) !== esperado) divergencias.push(`K⁺ ${t.k}, fluido-base ${t.base}`)
  }
  for (const faixa of FAIXAS) {
    for (let b100 = 0; b100 <= 7000; b100 += 1) conferirAviso({ k: faixa.k, base: texto(BigInt(b100), 2) })
    // Vizinhos de 12 casas da fronteira 60 − KCl (quando ≥ 0): logo abaixo, igual e logo acima.
    const fronteira = (BigInt(60) - faixa.kcl) * DEZ ** BigInt(12)
    for (const b of [fronteira - BigInt(1), fronteira, fronteira + BigInt(1)]) if (b >= BigInt(0)) conferirAviso({ k: faixa.k, base: texto(b, 12) })
  }
  t.diagnostic(`ELE-K-08: ${casos} casos, ${avisos} com aviso, ${divergencias.length} divergências`)
  assert.ok(casos > 35_000, `grade pequena demais: ${casos}`)
  assert.ok(avisos > 0 && avisos < casos)
  assert.deepEqual(divergencias, [])
})

test('ELE-K-08: motor chamado direto com números logo acima de 60 − KCl (o ponto flutuante arredondaria a soma para 60): o aviso segue o decimal do número', () => {
  // Ex.: 40 + 20,000000000000004 dá exatamente 60 em ponto flutuante (empate arredondado para o
  // par), mas o decimal do número digitado passa de 60: o aviso tem de aparecer.
  assert.equal(40 + 20.000000000000004, 60)
  const divergencias: string[] = []
  let casos = 0
  for (const faixa of FAIXAS.slice(1)) {
    const k = Number(faixa.k.replace(',', '.'))
    let base = 60 - Number(faixa.kcl)
    for (let passo = 0; passo < 8; passo += 1) {
      for (const candidato of [base, base + Number.EPSILON * base, base - Number.EPSILON * base]) {
        const textoBase = String(candidato)
        if (!/^\d+(?:\.\d+)?$/.test(textoBase) || candidato < 0) continue
        casos += 1
        const esperado = oraculoAviso60({ k: faixa.k, base: textoBase })
        const r = calcularPotassio({ k, w: 10, fluidRate: 1, bagSize: 250, kclConc: 2.56, kFluidoBaseMeqL: candidato, fosfatoK: 'nao', fosfatoTaxaMmolH: null }, 'pilot')
        const aviso = r.status === 'ok' && r.value.avisos.includes('ELE_K_AVISO_CONCENTRACAO_ACIMA_60_MEQ_L')
        if (aviso !== esperado) divergencias.push(`${faixa.k} + ${textoBase}`)
      }
      base += Number.EPSILON * 4 * base
    }
  }
  assert.ok(casos >= 60, `poucos casos: ${casos}`)
  assert.deepEqual(divergencias, [])
})

// ─── ELE-CA-06: volume do cálcio truncado em 2 casas (resposta 3 do dono) ──────
//
// O volume exibido (leitor → motor → apresentação, como a tela) é comparado com um oráculo racional
// exato: dose × peso sobre o texto digitado, truncado (piso, valores positivos) em centésimos. Grade:
// toda espécie/apresentação calculável, toda dose da faixa em milésimos, peso de 0,5 a 50 kg em
// décimos e de 50 a 200 kg em unidades. Zero divergência; também conta quantos casos o
// `Math.floor(volume × 100) ÷ 100` em ponto flutuante teria errado (proibido pelo AC15).

function oraculoVolumeTruncado(dose: string, peso: string): string {
  const d = fracaoDoTexto(dose)
  const p = fracaoDoTexto(peso)
  const centesimos = (d.n * p.n * BigInt(100)) / (d.d * p.d) // piso: positivos
  return texto(centesimos, 2)
}

test('ELE-CA-06: volume do cálcio exibido = dose × peso truncado em 2 casas, exato, contra o oráculo racional: 0 divergência', async (t) => {
  const { parseCalcioForm } = await import('../../src/lib/forms/eletrolitos-form.ts')
  const { calcularCalcio } = await import('../../src/lib/reposicao-eletrolitica-calculator.ts')
  const { apresentarCalcio } = await import('../../src/lib/clinical/eletrolitos-apresentacao.ts')
  // Faixas da decisão do dono (ELE-CA-03), repetidas de propósito, em milésimos de mL/kg.
  const FAIXAS_CA = [
    { especie: 'cao', apresentacao: 'gluconato_10', min: 500, max: 1500 },
    { especie: 'gato', apresentacao: 'gluconato_10', min: 1000, max: 1500 },
    { especie: 'cao', apresentacao: 'cloreto_10', min: 50, max: 100 },
  ] as const
  const pesos: string[] = []
  for (let p10 = 5; p10 <= 500; p10 += 1) pesos.push(texto(BigInt(p10), 1))
  for (let p = 51; p <= 200; p += 1) pesos.push(String(p))
  let casos = 0
  let floatIngenuoErraria = 0
  const divergencias: string[] = []
  for (const faixa of FAIXAS_CA) {
    const passo = faixa.apresentacao === 'cloreto_10' ? 1 : 10
    for (let d1000 = faixa.min; d1000 <= faixa.max; d1000 += passo) {
      const dose = texto(BigInt(d1000), 3)
      for (const peso of pesos) {
        casos += 1
        const lido = parseCalcioForm({ especie: faixa.especie, apresentacao: faixa.apresentacao, caIonizado: '1', weight: peso, dose })
        if (!lido.values) throw new Error(`leitor recusou dose ${dose}, peso ${peso}`)
        const r = calcularCalcio(lido.values, 'pilot')
        const a = apresentarCalcio(r)
        const exibido = a.status === 'ok' ? a.linhas[2].valor : `bloqueado ${r.status === 'blocked' ? r.reasonCode : ''}`
        const esperado = `${oraculoVolumeTruncado(dose, peso)} mL`
        if (exibido !== esperado) divergencias.push(`dose ${dose} × peso ${peso}: ${exibido} ≠ ${esperado}`)
        if (r.status === 'ok') {
          const ingenuo = (Math.floor(r.value.volumeMl * 100) / 100).toFixed(2).replace('.', ',')
          if (`${ingenuo} mL` !== esperado) floatIngenuoErraria += 1
        }
      }
    }
  }
  t.diagnostic(`ELE-CA-06: ${casos} casos, ${divergencias.length} divergências; Math.floor em ponto flutuante erraria ${floatIngenuoErraria}`)
  assert.ok(casos > 100_000, `grade pequena demais: ${casos}`)
  assert.ok(floatIngenuoErraria > 0, 'a grade deveria conter casos em que o ponto flutuante erra')
  assert.deepEqual(divergencias.slice(0, 10), [])
})

test('ELE-CA-03: limites da faixa comparados em decimal exato: vizinhos de 12 casas de cada limite', async () => {
  const { calcularCalcio } = await import('../../src/lib/reposicao-eletrolitica-calculator.ts')
  const base = { caIonizado: 1, pesoKg: 10 }
  const casos: [string, string, string, string][] = []
  for (const [especie, apresentacao, min, max] of [['cao', 'gluconato_10', '0,5', '1,5'], ['gato', 'gluconato_10', '1,0', '1,5'], ['cao', 'cloreto_10', '0,05', '0,10']] as const) {
    for (const limite of [min, max]) {
      const l = fracaoDoTexto(limite)
      const escalado = (l.n * DEZ ** BigInt(12)) / l.d
      for (const delta of [-1, 0, 1]) casos.push([especie, apresentacao, texto(escalado + BigInt(delta), 12), limite])
    }
  }
  const divergencias: string[] = []
  for (const [especie, apresentacao, doseTexto] of casos) {
    const d = fracaoDoTexto(doseTexto)
    const faixa = { cao: { gluconato_10: ['0,5', '1,5'], cloreto_10: ['0,05', '0,10'] }, gato: { gluconato_10: ['1,0', '1,5'] } } as const
    const [min, max] = (faixa as Record<string, Record<string, readonly [string, string]>>)[especie][apresentacao].map(fracaoDoTexto)
    const dentro = d.n * min.d >= min.n * d.d && d.n * max.d <= max.n * d.d
    const r = calcularCalcio({ ...base, especie, apresentacao, doseMlKg: Number(doseTexto.replace(',', '.')) }, 'pilot')
    const motorDentro = r.status === 'ok'
    if (motorDentro !== dentro) divergencias.push(`${especie} ${apresentacao} ${doseTexto}`)
  }
  assert.equal(casos.length, 18)
  assert.deepEqual(divergencias, [])
})
