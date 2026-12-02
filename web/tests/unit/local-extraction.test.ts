import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseLocalNumber } from '../../src/lib/lab/local-extraction/number-parser.ts'
import { parseLocalLabText } from '../../src/lib/lab/local-extraction/text-parser.ts'
import {
  buildReviewedLocalResult,
  parseReviewedLocalExtractionPayload,
} from '../../src/lib/lab/local-extraction/reviewed-result.ts'
import { parseManualLabEntryPayload } from '../../src/lib/lab/manual-entry.ts'
import { STATIC_ASSET_CONTENT_SECURITY_POLICY, buildContentSecurityPolicy } from '../../src/lib/security-headers.ts'

test('local number parser handles pt-BR and en-US without guessing ambiguous thousands', () => {
  assert.equal(parseLocalNumber('2,15').value, 2.15)
  assert.equal(parseLocalNumber('2.15').value, 2.15)
  assert.equal(parseLocalNumber('1.234,56').value, 1234.56)
  assert.equal(parseLocalNumber('1,234.56').value, 1234.56)
  assert.equal(parseLocalNumber('12.000').value, null)
  assert.equal(parseLocalNumber('12.000').ambiguous, true)
  assert.equal(parseLocalNumber('< 1,2').value, null)
  assert.equal(parseLocalNumber('< 1,2').qualifier, '<')
})

test('digital parser extracts supported values and preserves laboratory evidence', () => {
  const draft = parseLocalLabText([
    [
      'Laboratório: Vet Teste',
      'Data de coleta: 23/08/2026',
      'Creatinina: 2,1 mg/dL 0,5 - 1,8',
      'Ureia: 85 mg/dL 21 - 60',
      'Fósforo: 5.2 mg/dL',
      'Hematócrito: 31 % 37 - 55',
    ].join('\n'),
  ], 'pdf-text')

  assert.equal(draft.source, 'pdf-text')
  assert.equal(draft.metadata.laboratory, 'Vet Teste')
  assert.equal(draft.metadata.collectionDate, '2026-08-23')
  assert.equal(draft.items.find((item) => item.key === 'creatinina')?.value, 2.1)
  assert.equal(draft.items.find((item) => item.key === 'creatinina')?.unit, 'mg/dL')
  assert.equal(draft.items.find((item) => item.key === 'creatinina')?.referenceMin, 0.5)
  assert.equal(draft.items.find((item) => item.key === 'creatinina')?.referenceMax, 1.8)
  assert.equal(draft.items.find((item) => item.key === 'hematocrito')?.value, 31)
})

test('parser ignores numeric unit scales and prefers absolute leukocyte counts over percentages', () => {
  const draft = parseLocalLabText([
    'Hemácias x10^6/µL 6,50 5,50 - 8,50',
    'Neutrófilos segmentados 70 % 7000 /µL 3000 - 11500',
  ], 'pdf-text')

  const hemacias = draft.items.find((item) => item.key === 'hemacias')
  const neutrofilos = draft.items.find((item) => item.key === 'neutrofilos_segmentados')

  assert.equal(hemacias?.value, 6.5)
  assert.equal(hemacias?.unit, '×10⁶/µL')
  assert.equal(neutrofilos?.value, 7000)
  assert.equal(neutrofilos?.unit, '/µL')
})

test('parser preserves platelet, leukogram and renal units without rescaling values', () => {
  const draft = parseLocalLabText([
    [
      'Plaquetas 250 x10^3/µL 175 - 500',
      'Leucócitos totais 8000 células/mm³ 6000 - 17000',
      'Ureia 8,2 mmol/L 3,1 - 10,4',
      'Creatinina 110 µmol/L 40 - 130',
    ].join('\n'),
  ], 'pdf-text')

  const platelets = draft.items.find((item) => item.key === 'plaquetas_contagem')
  const leukocytes = draft.items.find((item) => item.key === 'leucocitos_totais')
  const urea = draft.items.find((item) => item.key === 'ureia')
  const creatinine = draft.items.find((item) => item.key === 'creatinina')

  assert.equal(platelets?.value, 250)
  assert.equal(platelets?.unit, '×10³/µL')
  assert.equal(platelets?.referenceText, '175 - 500')
  assert.equal(leukocytes?.value, 8000)
  assert.equal(leukocytes?.unit, '/µL')
  assert.equal(urea?.unit, 'mmol/L')
  assert.equal(creatinine?.unit, 'µmol/L')
})

test('parser refuses ambiguous, percentage-only absolute counts and conflicting duplicates', () => {
  const draft = parseLocalLabText([
    'Leucócitos: 65 %\nPlaquetas: 12.000 /µL\nCreatinina: 1,2 mg/dL\nCreatinina: 2,4 mg/dL',
  ], 'ocr')

  const leucocytes = draft.items.find((item) => item.key === 'leucocitos_totais')
  const platelets = draft.items.find((item) => item.key === 'plaquetas_contagem')
  const creatinine = draft.items.filter((item) => item.key === 'creatinina')
  assert.equal(leucocytes?.selected, false)
  assert.ok(leucocytes?.flags.includes('percentage_not_absolute'))
  assert.equal(platelets?.value, null)
  assert.ok(platelets?.flags.includes('ambiguous_number'))
  assert.equal(creatinine.length, 2)
  assert.ok(creatinine.every((item) => !item.selected && item.flags.includes('conflicting_duplicate')))
})

test('reviewed payload is strict and produces a neutral local result', () => {
  const payload = parseReviewedLocalExtractionPayload({
    items: [
      { key: 'creatinina', value: 2.1, valueText: '2,1', unit: 'mg/dL', referenceMin: 0.5, referenceMax: 1.8, referenceText: '0,5 - 1,8', page: 1 },
      { key: 'ureia', value: 85, valueText: '85', unit: 'mg/dL', referenceMin: 21, referenceMax: 60, referenceText: '21 - 60', page: 1 },
    ],
    laboratory: 'Vet Teste',
    collectionDate: '2026-08-23',
    resultDate: null,
    source: 'pdf-text',
  })
  const result = buildReviewedLocalResult(payload, {
    name: 'Paciente teste', species: 'canino', breed: '', age: '', weightKg: null, tutor: '',
  })

  assert.equal(result.bioquimica.creatinina, 2.1)
  assert.equal(result.bioquimica.ureia, 85)
  assert.equal(result.interpretacao_ia.estadiamento_iris_sugerido, null)
  assert.match(result.interpretacao_ia.resumo, /Nenhuma interpretação clínica automática/i)
  assert.equal(result.extracao_local?.reviewed, true)
  assert.equal(result.extracao_local?.schema_version, 2)
  assert.equal(result.extracao_local?.items[0]?.valor_texto, '2,1')
  assert.equal(result.extracao_local?.items[0]?.referencia_texto, '0,5 - 1,8')
  assert.equal(result.extracao_local?.items[0]?.observation?.assessment.status, 'above')
  assert.throws(() => parseReviewedLocalExtractionPayload({
    items: [
      { key: 'creatinina', value: 1, valueText: '1', unit: null, referenceMin: null, referenceMax: null, referenceText: null, page: 0 },
      { key: 'creatinina', value: 2, valueText: '2', unit: null, referenceMin: null, referenceMax: null, referenceText: null, page: 0 },
    ],
    laboratory: null, collectionDate: null, resultDate: null, source: 'pdf-text',
  }))
  assert.throws(() => parseReviewedLocalExtractionPayload({
    items: [
      { key: 'creatinina', value: 2.1, valueText: '2,1', unit: 'mg/dL', referenceMin: 0.5, referenceMax: 1.8, referenceText: '99 - 100', page: 1 },
    ],
    laboratory: null, collectionDate: null, resultDate: null, source: 'pdf-text',
  }), /Evidencia da referencia/i)
})

test('local flow stays provider-free and server persistence is narrowly authorized', () => {
  const component = readFileSync(
    resolve(import.meta.dirname, '../../src/components/lab/LocalExtractionReview.tsx'),
    'utf8',
  )
  const extractor = readFileSync(
    resolve(import.meta.dirname, '../../src/lib/lab/local-extraction/pdf-extractor.client.ts'),
    'utf8',
  )
  const route = readFileSync(
    resolve(import.meta.dirname, '../../src/app/api/laudos/[id]/results-local/route.ts'),
    'utf8',
  )
  // ITER-003 (AC24): fonte única de headers em security-headers.ts; o worker
  // de OCR/PDF precisa de worker-src na CSP de documento e na de estáticos.
  const csp = [
    buildContentSecurityPolicy({ nonce: 'dGVzdC1ub25jZS0xMjM0NTY=', env: { NODE_ENV: 'production' } }),
    STATIC_ASSET_CONTENT_SECURITY_POLICY,
  ]

  assert.doesNotMatch(component, /functions\.invoke|OPENAI_API_KEY|GEMINI_API_KEY/)
  assert.doesNotMatch(extractor, /openai|gemini|cdn\.jsdelivr|unpkg/i)
  // LAB-ING-002 (AC4): o fluxo de foto segue a mesma regra, sem provedor nem CDN.
  for (const photoModule of [
    'image-extractor.client.ts',
    'ocr-worker.client.ts',
    'photo-intake.ts',
    'photo-pdf.ts',
    'photo-preprocess.ts',
    'photo-confidence.ts',
    'local-review.ts',
  ]) {
    const source = readFileSync(
      resolve(import.meta.dirname, '../../src/lib/lab/local-extraction', photoModule),
      'utf8',
    )
    assert.doesNotMatch(source, /openai|gemini|cdn\.jsdelivr|unpkg/i, photoModule)
  }
  assert.match(
    readFileSync(resolve(import.meta.dirname, '../../src/lib/lab/local-extraction/ocr-worker.client.ts'), 'utf8'),
    /workerPath: '\/vendor\/tesseract\/worker\.min\.js'/,
  )
  assert.match(component, /Conferi os parâmetros selecionados/)
  // ITER-003 (AC11): o helper único exige membership vet/clinic_admin na
  // clínica ativa (testado em clinic-required-routes.test.ts).
  assert.match(route, /authorizeClinicalRoute\(supabase, \{ mutation: true \}\)/)
  assert.match(route, /authorization\.clinicId/)
  assert.match(route, /authorization\.membershipRole !== 'clinic_admin'/)
  // ITER-002 (AC12): o UPDATE condicional virou a RPC transacional, que só
  // aceita laudo 'pendente' (ou reenvio idempotente da mesma chave).
  assert.match(route, /\.rpc\('save_local_laudo_result'/)
  assert.match(route, /laudo\.status !== 'pendente' && laudo\.status !== 'concluido'/)
  assert.match(route, /expectedPath = `clinics\/\$\{authorization\.clinicId\}\/laudos\/\$\{id\}\/original\.pdf`/)
  for (const policy of csp) assert.match(policy, /worker-src 'self' blob:/)
})

test('parser reads the printed reference interval even when it precedes the result', () => {
  const draft = parseLocalLabText([
    [
      'Creatinina  0,5 - 1,8  mg/dL  2,1',
      'Ureia  21 a 60  mg/dL  85',
    ].join('\n'),
  ], 'pdf-text')

  const creatinina = draft.items.find((item) => item.key === 'creatinina')
  const ureia = draft.items.find((item) => item.key === 'ureia')

  assert.equal(creatinina?.value, 2.1)
  assert.equal(creatinina?.referenceMin, 0.5)
  assert.equal(creatinina?.referenceMax, 1.8)
  assert.equal(ureia?.value, 85)
  assert.equal(ureia?.referenceMin, 21)
  assert.equal(ureia?.referenceMax, 60)
})

test('a line carrying only the reference interval never yields a measured value', () => {
  const draft = parseLocalLabText([
    'Hemoglobina 12 - 18 g/dL',
  ], 'pdf-text')

  assert.equal(draft.items.find((item) => item.key === 'hemoglobina'), undefined)
})

test('longest alias wins over catalog order, so band cells never land in segmented', () => {
  const draft = parseLocalLabText([
    [
      'Neutrófilos bastonetes 120 /µL 0 - 300',
      'Neutrófilos 7000 /µL 3000 - 11500',
    ].join('\n'),
  ], 'pdf-text')

  const bastoes = draft.items.find((item) => item.key === 'neutrofilos_bastoes')
  const segmentados = draft.items.find((item) => item.key === 'neutrofilos_segmentados')

  assert.equal(bastoes?.value, 120)
  assert.equal(segmentados?.value, 7000)
})

test('parser matches Brazilian laboratory naming and hyphen-separated enzyme labels', () => {
  const draft = parseLocalLabText([
    [
      'ALT-TGP 45 U/L 10 - 125',
      'Volume globular 31 % 37 - 55',
      'Glóbulos brancos 12000 /µL 6000 - 17000',
      'Trombócitos 210000 /µL 175000 - 500000',
      'Proteínas plasmáticas totais 6,2 g/dL 5,4 - 7,1',
    ].join('\n'),
  ], 'pdf-text')

  assert.equal(draft.items.find((item) => item.key === 'alt_tgp')?.value, 45)
  assert.equal(draft.items.find((item) => item.key === 'hematocrito')?.value, 31)
  assert.equal(draft.items.find((item) => item.key === 'leucocitos_totais')?.value, 12000)
  assert.equal(draft.items.find((item) => item.key === 'plaquetas_contagem')?.value, 210000)
  assert.equal(draft.items.find((item) => item.key === 'proteina_total')?.value, 6.2)
})

test('manual lab entry reuses the reviewed item validation and demands a collection date', () => {
  const validItem = {
    key: 'creatinina',
    value: 2.1,
    valueText: '2,1',
    unit: 'mg/dL',
    referenceMin: 0.5,
    referenceMax: 1.8,
    referenceText: '0,5 - 1,8',
    page: 0,
  }

  const payload = parseManualLabEntryPayload({
    items: [validItem],
    laboratory: 'Lab Teste',
    collectionDate: '2026-08-23',
    resultDate: '2026-08-25',
  })
  assert.equal(payload.source, 'manual')
  assert.equal(payload.collectionDate, '2026-08-23')
  assert.equal(payload.items[0].value, 2.1)

  // Data de coleta e o eixo da planilha evolutiva: sem ela o ponto nao tem lugar.
  assert.throws(() => parseManualLabEntryPayload({ items: [validItem] }), /Data de coleta/)
  assert.throws(
    () => parseManualLabEntryPayload({ items: [validItem], collectionDate: '2026-08-23', resultDate: '2026-08-22' }),
    /anterior a data de coleta/,
  )
  // Um lancamento manual nunca aponta para pagina de PDF.
  assert.throws(
    () => parseManualLabEntryPayload({ items: [{ ...validItem, page: 2 }], collectionDate: '2026-08-23' }),
    /pagina de PDF/,
  )
  // As travas do fluxo de PDF valem igual: transcricao tem de bater com o numero.
  assert.throws(
    () => parseManualLabEntryPayload({ items: [{ ...validItem, valueText: '9,9' }], collectionDate: '2026-08-23' }),
    /Evidencia do valor/,
  )
  assert.throws(
    () => parseManualLabEntryPayload({ items: [{ ...validItem, key: 'sdma' }], collectionDate: '2026-08-23' }),
    /Parametro/,
  )
  assert.throws(
    () => parseManualLabEntryPayload({
      items: [validItem, validItem],
      collectionDate: '2026-08-23',
    }),
    /apenas uma vez/,
  )
})

test('the PDF review flow never accepts a manual provenance, and manual results stay interpretation-free', () => {
  // 'manual' e exclusivo do lancamento digitado: o payload de revisao de PDF
  // continua restrito a pdf-text/ocr.
  assert.throws(
    () => parseReviewedLocalExtractionPayload({
      items: [{
        key: 'ureia', value: 85, valueText: '85', unit: 'mg/dL',
        referenceMin: null, referenceMax: null, referenceText: null, page: 1,
      }],
      source: 'manual',
    }),
    /Origem da extracao invalida/,
  )

  const result = buildReviewedLocalResult(
    parseManualLabEntryPayload({
      items: [{
        key: 'ureia', value: 85, valueText: '85', unit: 'mg/dL',
        referenceMin: null, referenceMax: null, referenceText: null, page: 0,
      }],
      collectionDate: '2026-08-23',
    }),
    { name: 'Lava', species: 'canino', breed: '', age: '', weightKg: null, tutor: '' },
  )

  assert.equal(result.bioquimica.ureia, 85)
  assert.equal(result.data_coleta, '2026-08-23')
  assert.equal(result.extracao_local?.source, 'manual')
  assert.equal(result.extracao_local?.items[0]?.observation?.measurement.value, 85)
  assert.deepEqual(result.interpretacao_ia.achados_relevantes, [])
  assert.equal(result.interpretacao_ia.estadiamento_iris_sugerido, null)
  assert.match(result.interpretacao_ia.resumo, /lançados manualmente/)
})

// ── ITER-001 / AC1 ─────────────────────────────────────────────────────────
// Regressão do P0-1: 'Ureia 21 até 60 mg/dL 85' era lido como valor 21 com
// referência 60–85, e o item ia pré-selecionado para a planilha.

test('ITER-001 P0-1: reference interval written with "até" is never read as the patient value', () => {
  for (const line of [
    'Ureia 21 até 60 mg/dL 85',
    'Ureia 21 ate 60 mg/dL 85',
    'Ureia 21 ATÉ 60 mg/dL 85',
    'Ureia 85 mg/dL 21 até 60',
  ]) {
    const ureia = parseLocalLabText([line], 'pdf-text').items.find((item) => item.key === 'ureia')
    assert.equal(ureia?.value, 85, line)
    assert.equal(ureia?.referenceMin, 21, line)
    assert.equal(ureia?.referenceMax, 60, line)
    assert.equal(ureia?.referenceText, '21 - 60', line)
  }
})

test('ITER-001 P0-1: "até" and "a" produce the same reading', () => {
  const read = (line: string) => {
    const item = parseLocalLabText([line], 'pdf-text').items[0]
    return [item?.value, item?.referenceMin, item?.referenceMax, item?.selected]
  }
  assert.deepEqual(read('Creatinina 0,5 até 1,8 mg/dL 2,1'), read('Creatinina 0,5 a 1,8 mg/dL 2,1'))
  assert.deepEqual(read('Creatinina 0,5 até 1,8 mg/dL 2,1'), [2.1, 0.5, 1.8, true])
})

test('ITER-001: one-sided "até N" is never stored as the lower limit nor as the measured value', () => {
  const after = parseLocalLabText(['Ureia 85 mg/dL VR: até 60'], 'pdf-text').items[0]
  assert.equal(after?.value, 85)
  assert.equal(after?.referenceMin, null)
  assert.equal(after?.referenceMax, null)
  assert.equal(after?.referenceText, null)

  const before = parseLocalLabText(['Ureia até 60 mg/dL 85'], 'pdf-text').items[0]
  assert.equal(before?.value, 85)
  assert.equal(before?.referenceMin, null)
  assert.equal(before?.referenceMax, null)

  // Só a faixa unilateral, sem resultado: não existe valor medido na linha.
  assert.equal(parseLocalLabText(['Ureia até 60 mg/dL'], 'pdf-text').items.length, 0)
})

// ── ITER-001 / QA gate, achado 1 ───────────────────────────────────────────
// A primeira correção do "até" lia 'valor + unidade + até + limite' como faixa
// bilateral: o resultado sumia sem aviso ou era trocado pelo "Anterior".

test('ITER-001 QA-1: a measured value followed by a unit and "até N" is never swallowed as an interval', () => {
  for (const [line, expected] of [
    ['Ureia 85 mg/dL até 60 mg/dL', 85],
    ['Creatinina 2,1 mg/dL até 1,8 mg/dL', 2.1],
    ['Ureia 85 mg/dL - 60', 85],
    ['Ureia 85 até 60', 85],
  ] as const) {
    const item = parseLocalLabText([line], 'pdf-text').items[0]
    assert.equal(item?.value, expected, line)
    assert.equal(item?.referenceMin, null, line)
    assert.equal(item?.referenceMax, null, line)
  }
})

test('ITER-001 QA-1: a previous-result column never replaces the current value', () => {
  // 'Anterior: 1,1' é resultado antigo: nunca é o valor atual nem um limite.
  const withRange = parseLocalLabText(
    ['Creatinina 2,1 mg/dL 0,5 a 1,8 Anterior: 1,1'],
    'pdf-text',
  ).items[0]
  assert.deepEqual(
    [withRange?.value, withRange?.referenceMin, withRange?.referenceMax],
    [2.1, 0.5, 1.8],
  )

  const upperLimit = parseLocalLabText(
    ['Ureia 85 mg/dL até 60 mg/dL Resultado anterior: 70 mg/dL'],
    'pdf-text',
  ).items[0]
  assert.deepEqual(
    [upperLimit?.value, upperLimit?.referenceMin, upperLimit?.referenceMax],
    [85, null, null],
  )

  // Sem o resultado anterior, sobra 'N até M': indecidível, vai para conferência.
  for (const line of [
    'Creatinina 1,5 até 1,8 Anterior: 1,1',
    'Creatinina 1,5 mg/dL até 1,8 mg/dL Anterior: 1,1',
    'Creatinina 1,5 mg/dL até 1,8 mg/dL',
  ]) {
    const item = parseLocalLabText([line], 'pdf-text').items[0]
    assert.equal(item?.value, null, line)
    assert.equal(item?.selected, false, line)
    assert.ok(item?.flags.includes('ambiguous_upper_limit'), line)
  }
})

test('ITER-001 QA-1: "N até M" with nothing else is kept for review, unselected, never dropped silently', () => {
  // Sem unidade nem outro número não dá para saber se 1,5 é o resultado (com
  // limite superior 1,8) ou o início da faixa. Vai para conferência manual.
  const draft = parseLocalLabText(['Creatinina 1,5 até 1,8'], 'pdf-text')
  const item = draft.items[0]
  assert.equal(item?.value, null)
  assert.equal(item?.valueText, '1,5')
  assert.equal(item?.selected, false)
  assert.equal(item?.confidence, 'low')
  assert.ok(item?.flags.includes('ambiguous_upper_limit'))
  assert.equal(item?.referenceMin, null)
  assert.equal(item?.referenceMax, null)
  assert.ok(draft.warnings.some((warning) => /não foram pré-selecionados/.test(warning)))
})

test('ITER-001 QA-1/QA-4: an inverted or date-polluted reference is discarded instead of stored', () => {
  const dated = parseLocalLabText(
    ['Creatinina 2,1 mg/dL Ref: até 1,8 Liberado até 31/12/2026'],
    'pdf-text',
  ).items[0]
  assert.equal(dated?.value, 2.1)
  assert.equal(dated?.referenceMin, null)
  assert.equal(dated?.referenceMax, null)
  assert.equal(dated?.referenceText, null)

  // Formas corretas continuam lidas como antes.
  const ok = parseLocalLabText(['Fósforo 7,2 mg/dL 2,6 a 6,2'], 'pdf-text').items[0]
  assert.deepEqual([ok?.value, ok?.referenceMin, ok?.referenceMax], [7.2, 2.6, 6.2])
})

// ── ITER-001 / QA gate, achado 2 ───────────────────────────────────────────

test('ITER-001 QA-2: a malformed thousands group is never silently merged into the number', () => {
  for (const raw of ['12.5,3', '1.8,5', '1.23,4', '1,23.4', '1234.567,8']) {
    for (const options of [{}, { decimalComma: true }]) {
      const parsed = parseLocalNumber(raw, options)
      assert.equal(parsed.value, null, raw)
      assert.equal(parsed.ambiguous, true, raw)
    }
  }
  assert.equal(parseLocalNumber('1.234,56').value, 1234.56)
  assert.equal(parseLocalNumber('1.234.567,8').value, 1234567.8)
  assert.equal(parseLocalNumber('1,234.56').value, 1234.56)
  assert.equal(parseLocalNumber('12.500,5', { decimalComma: true }).value, 12500.5)
})

// ── ITER-001 / QA gate 2, achados N1, N2 e N4 ──────────────────────────────
// Layouts que o parser de 6af9705 lia corretamente e que precisam continuar
// assim: faixa com a unidade repetida em cada limite.

test('ITER-001 QA-N1: an interval whose limits each carry the unit is still an interval', () => {
  const cases: Array<[line: string, value: number, min: number, max: number]> = [
    ['Creatinina 0,5 mg/dL - 1,8 mg/dL 2,1', 2.1, 0.5, 1.8],
    ['Creatinina 0,5 mg/dL a 1,8 mg/dL 2,1', 2.1, 0.5, 1.8],
    ['Potassio 3,5 mEq/L a 5,8 mEq/L 6,1 mEq/L', 6.1, 3.5, 5.8],
    ['Leucocitos 6000 /µL a 17000 /µL 12000', 12000, 6000, 17000],
    ['Hematocrito 37 % - 55 % 45', 45, 37, 55],
    ['Ureia VR: 21 mg/dL a 60 mg/dL Resultado: 85', 85, 21, 60],
    ['Ureia 21 mg/dL até 60 mg/dL 85', 85, 21, 60],
    ['Ureia 85 mg/dL 21 mg/dL até 60 mg/dL', 85, 21, 60],
    ['Creatinina 2,1 mg/dL (0,5 – 1,8)', 2.1, 0.5, 1.8],
    ['Hemácias x10^6/µL 6,50 5,50 - 8,50', 6.5, 5.5, 8.5],
    ['Plaquetas 250 x10^3/µL 175 - 500', 250, 175, 500],
    ['Neutrofilos segmentados 8400 /µL 70 % 3000 - 11500', 8400, 3000, 11500],
    ['Linfocitos 25% 1500 1000 - 4800 /mm3', 1500, 1000, 4800],
  ]
  for (const [line, value, min, max] of cases) {
    const item = parseLocalLabText([line], 'pdf-text').items[0]
    assert.deepEqual([item?.value, item?.referenceMin, item?.referenceMax], [value, min, max], line)
    assert.equal(item?.selected, true, line)
  }
})

test('ITER-001 QA-N2: a lone leftover number is never stored as a one-sided reference', () => {
  for (const line of ['Ureia 85 mg/dL - 60', 'Creatinina 2,1 mg/dL 1,1', 'Ureia 85 mg/dL VR: até 60']) {
    const item = parseLocalLabText([line], 'pdf-text').items[0]
    assert.equal(item?.referenceMin, null, line)
    assert.equal(item?.referenceMax, null, line)
    assert.equal(item?.referenceText, null, line)
  }
})

test('ITER-001 QA-N4: a thousands group cannot start with zero', () => {
  for (const raw of ['0.123,4', '00.500', '0,123.4']) {
    for (const options of [{}, { decimalComma: true }]) {
      assert.equal(parseLocalNumber(raw, options).value, null, raw)
    }
  }
  assert.equal(parseLocalNumber('0,125').value, 0.125)
  assert.equal(parseLocalNumber('0.5').value, 0.5)
})

// ── ITER-001 / QA gate 3, achados R1 e R2 ──────────────────────────────────

test('ITER-001 QA-R1: a value separated from its interval by a dash is never taken as the lower limit', () => {
  // Só aparece com resultado ABAIXO da faixa: o valor baixo sumia e o limite
  // superior entrava como resultado do paciente.
  const cases: Array<[line: string, value: number, min: number, max: number]> = [
    ['Albumina 2,1 g/dL – 2,6 a 3,3', 2.1, 2.6, 3.3],
    ['Albumina 2,1 g/dL — 2,6 a 3,3', 2.1, 2.6, 3.3],
    ['Albumina 2,1 g/dL - 2,6 a 3,3', 2.1, 2.6, 3.3],
    ['Creatinina 0,3 mg/dL — 0,5 a 1,8', 0.3, 0.5, 1.8],
    ['Albumina 2,1 - 2,6 a 3,3', 2.1, 2.6, 3.3],
    ['Albumina 2,1 g/dL - 2,6-3,3', 2.1, 2.6, 3.3],
    ['Albumina 2,6-3,3 - 2,1 g/dL', 2.1, 2.6, 3.3],
    ['Creatinina 0,5 mg/dL-1,8 - 0,3', 0.3, 0.5, 1.8],
  ]
  for (const [line, value, min, max] of cases) {
    const item = parseLocalLabText([line], 'pdf-text').items[0]
    assert.deepEqual([item?.value, item?.referenceMin, item?.referenceMax], [value, min, max], line)
  }
})

test('ITER-001 QA-R1: three chained numbers with the same kind of dash are sent to review, never guessed', () => {
  // '0,3 – 0,5 – 1,8' (resultado abaixo da faixa) e '0,5 – 1,8 – 2,1'
  // (resultado acima) têm a mesma forma. Nenhuma leitura é presumida.
  for (const line of [
    'Creatinina 0,3 mg/dL – 0,5 – 1,8',
    'Creatinina 0,5 – 1,8 – 2,1 mg/dL',
    'Albumina 2,1 – 2,6 – 3,3 g/dL',
    'Creatinina 0,3 - 0,5 mg/dL - 1,8',
  ]) {
    const draft = parseLocalLabText([line], 'pdf-text')
    const item = draft.items[0]
    assert.equal(item?.value, null, line)
    assert.equal(item?.selected, false, line)
    assert.equal(item?.confidence, 'low', line)
    assert.ok(item?.flags.includes('ambiguous_interval'), line)
    assert.equal(item?.referenceMin, null, line)
    assert.ok(draft.warnings.some((warning) => /não foram pré-selecionados/.test(warning)), line)
  }
})

test('ITER-001 QA-R2: only a labelled previous-result column is removed', () => {
  const reference = parseLocalLabText(['Ureia ref. anterior 21 a 60 mg/dL 85'], 'pdf-text').items[0]
  assert.deepEqual(
    [reference?.value, reference?.referenceMin, reference?.referenceMax],
    [85, 21, 60],
  )
  const loose = parseLocalLabText(['Creatinina anterior 2,1 mg/dL 0,5 a 1,8'], 'pdf-text').items[0]
  assert.deepEqual([loose?.value, loose?.referenceMin, loose?.referenceMax], [2.1, 0.5, 1.8])

  for (const line of [
    'Creatinina 2,1 mg/dL 0,5 a 1,8 Anterior: 1,1',
    'Creatinina 2,1 mg/dL 0,5 a 1,8 Resultados anteriores: 1,1',
    'Creatinina 2,1 mg/dL 0,5 a 1,8 Anterior = 1,1 mg/dL',
  ]) {
    const item = parseLocalLabText([line], 'pdf-text').items[0]
    assert.deepEqual([item?.value, item?.referenceMin, item?.referenceMax], [2.1, 0.5, 1.8], line)
  }
})

// ── ITER-001 / QA gate 4 ───────────────────────────────────────────────────
// Texto solto na linha (data, jejum, lote, idade, página) nunca vence a faixa
// impressa: a força do conector só desempata números encadeados.

test('ITER-001 QA-4th: dates, fasting hours, lot, age and page numbers never replace the printed interval', () => {
  const cases: Array<[line: string, value: number, min: number, max: number]> = [
    ['Ureia 21 - 60 mg/dL 85 Coleta 2026-11-15', 85, 21, 60],
    ['Ureia 21 - 60 mg/dL 85 15-11-2026', 85, 21, 60],
    ['Ureia 21 - 60 mg/dL 85 Jejum 8-12h', 85, 21, 60],
    ['Creatinina 0,5 - 1,8 mg/dL 2,1 (cães 1 a 7 anos)', 2.1, 0.5, 1.8],
    ['Ureia 85 mg/dL 21 - 60 Coleta 2026-11-15', 85, 21, 60],
    ['Ureia 85 mg/dL 21 - 60 15-11-2026', 85, 21, 60],
    ['Ureia 85 mg/dL 21 - 60 Jejum 8-12h', 85, 21, 60],
    ['Ureia 85 mg/dL 21 - 60 Amostra 1 a 2', 85, 21, 60],
    ['Creatinina 2,1 mg/dL 0,5 - 1,8 (cães 1 a 7 anos)', 2.1, 0.5, 1.8],
    ['Creatinina 2,1 mg/dL 0,5 - 1,8 Lote 12-34', 2.1, 0.5, 1.8],
    ['Creatinina 2,1 mg/dL 0,5 - 1,8 Tel 3333-4444', 2.1, 0.5, 1.8],
    ['Creatinina 2,1 mg/dL 0,5 - 1,8 Pag 1 a 3', 2.1, 0.5, 1.8],
    ['Creatinina 2,1 mg/dL 0,5 - 1,8 Método Jaffé 37ºC 2-8', 2.1, 0.5, 1.8],
    ['Ureia 85 mg/dL 21 - 60 Liberado em 01/12/2026', 85, 21, 60],
    ['Ureia 85 mg/dL Coleta 15/11/2026 21 a 60', 85, 21, 60],
  ]
  for (const [line, value, min, max] of cases) {
    const item = parseLocalLabText([line], 'pdf-text').items[0]
    assert.deepEqual([item?.value, item?.referenceMin, item?.referenceMax], [value, min, max], line)
    assert.equal(item?.selected, true, line)
  }
})

// ── ITER-001 / QA gate 5 ───────────────────────────────────────────────────

test('ITER-001 QA-5th F1: a tight interval with dot decimals is never mistaken for a date', () => {
  const cases: Array<[line: string, value: number, min: number, max: number]> = [
    ['VCM 60.0-77.0 fL 70', 70, 60, 77],
    ['Hemoglobina 12.0-18.0 g/dL 14.5', 14.5, 12, 18],
    ['Hemacias 5.5-10.5 x10^6/µL 6.5', 6.5, 5.5, 10.5],
    ['VCM 70 fL 60.0-77.0', 70, 60, 77],
    ['Hemoglobina 14.5 g/dL 12.0-18.0', 14.5, 12, 18],
    ['Hemacias 6.5 x10^6/µL 5.5-10.5', 6.5, 5.5, 10.5],
    ['Sodio 148.0 mEq/L 140.0-155.0', 148, 140, 155],
  ]
  for (const [line, value, min, max] of cases) {
    const item = parseLocalLabText([line], 'pdf-text').items[0]
    assert.deepEqual([item?.value, item?.referenceMin, item?.referenceMax], [value, min, max], line)
  }
  // Datas de verdade continuam fora da evidência.
  for (const tail of ['2026-11-15', '15-11-2026', '15/11/2026', '2.1.2026', '1/2/26']) {
    const line = `Ureia 85 mg/dL 21 - 60 Coleta ${tail}`
    const item = parseLocalLabText([line], 'pdf-text').items[0]
    assert.deepEqual([item?.value, item?.referenceMin, item?.referenceMax], [85, 21, 60], line)
  }
})

test('ITER-001 QA-5th F2: the laboratory "H" (high) flag never erases the flagged result', () => {
  const cases: Array<[line: string, value: number]> = [
    ['Creatinina 2,1 H 0,5 - 1,8 mg/dL', 2.1],
    ['Creatinina 0,5 - 1,8 2,1 H', 2.1],
    ['Creatinina 2,1H mg/dL 0,5 - 1,8', 2.1],
    ['Creatinina 2,1 H mg/dL 0,5 - 1,8', 2.1],
    ['Creatinina 2,1 mg/dL H 0,5 - 1,8', 2.1],
    ['Creatinina 0,3 L 0,5 - 1,8 mg/dL', 0.3],
    ['Ureia 85 h 21 - 60', 85],
  ]
  for (const [line, value] of cases) {
    const item = parseLocalLabText([line], 'pdf-text').items[0]
    assert.equal(item?.value, value, line)
    assert.equal(item?.selected, true, line)
  }
  // Horas de jejum e temperatura de método continuam fora da evidência.
  for (const tail of ['Jejum 8-12h', 'Jejum de 12 horas', 'jejum 8 a 12 h', 'Método Jaffé 37ºC 2-8']) {
    const line = `Ureia 85 mg/dL 21 - 60 ${tail}`
    const item = parseLocalLabText([line], 'pdf-text').items[0]
    assert.deepEqual([item?.value, item?.referenceMin, item?.referenceMax], [85, 21, 60], line)
  }
})

// ── ITER-001 / QA gate 6 ───────────────────────────────────────────────────

test('ITER-001 QA-6th J1: the word "jejum" never erases or truncates the result that follows it', () => {
  const cases: Array<[line: string, value: number, min: number, max: number]> = [
    ['Creatinina em jejum 2,1 mg/dL 0,5 - 1,8', 2.1, 0.5, 1.8],
    ['Creatinina pos-jejum 2,1 mg/dL 0,5 a 1,8', 2.1, 0.5, 1.8],
    ['Ureia (jejum) 85 mg/dL 21 a 60', 85, 21, 60],
    ['Ureia em jejum: 85 mg/dL 21 - 60', 85, 21, 60],
    ['Ureia jejum 85 21 a 60 mg/dL', 85, 21, 60],
    ['Creatinina 2,1 mg/dL Jejum 0,5 - 1,8', 2.1, 0.5, 1.8],
    ['Ureia JEJUM 85 H 21 a 60 mg/dL', 85, 21, 60],
    // J2: faixa colada seguida de 'h' não é hora de jejum.
    ['Ureia 85 mg/dL 21-60h', 85, 21, 60],
  ]
  for (const [line, value, min, max] of cases) {
    const item = parseLocalLabText([line], 'pdf-text').items[0]
    assert.deepEqual([item?.value, item?.referenceMin, item?.referenceMax], [value, min, max], line)
    assert.equal(item?.selected, true, line)
  }
})
