// REL-FIX-033 (B-73): `error` vazio do servidor no lançamento manual e na
// reserva do envio de laudo. Regra única (D4 da REL-FIX-023, D3 da REL-FIX-027,
// D4 do @po desta story): o `error` do servidor só é mostrado se for
// `typeof error === 'string' && error.trim() !== ''`, com o texto original, sem
// aparar; qualquer outro caso usa a reserva do envio.
//
// Literais escritos à mão, nunca importados do código de produção (a única
// exceção é o AC10, que compara a regra das três cópias e não o texto).
// Caracteres invisíveis e de controle só por escape \uXXXX. Dados sintéticos.
//
// L-B73-1 (limite declarado): invisíveis de formatação e largura zero, glifos
// em branco e caracteres de controle (por exemplo \u200B, \u2060, \u00AD,
// \u3164, \u2800, \u0000, \u0085, \u202E) voltam como vieram, porque o `trim`
// do JS não os remove. É a mesma regra da INFO-RF23-01 (REL-FIX-023) e da D3
// da REL-FIX-027; decidido na D4 do @po da REL-FIX-033. Nenhum fica pior do
// que antes.
//
// L-B73-2 (limite declarado, reduzido na iteração 2): a prova de que os
// componentes usam a função (AC6) é por fonte, com contagem exata de trechos,
// sem renderizar o componente (mesma família do L1 e do L4 de
// tests/unit/guardrails/erros-nos-componentes.test.ts). Na reserva do laudo,
// todo uso de `reserveBody` é preso pelo AC13 (lista fechada; um segundo
// caminho cru por desestruturação, `!`, colchete, `as`, espalhamento ou apelido
// reprova) e a expressão é presa ao `throw new LaudoUserError(` pelo AC14.
// Ficam declarados, por serem burla deliberada ou caminho que não passa por
// `reserveBody`: no manual, o resultado cru guardado dentro do callback de
// `submitter.submit` por `.then` e lido no alerta (B04); a leitura do `result`
// já limpo por desestruturação e `String()` (B06, não é caminho cru);
// `throw new LaudoUserError(await reserveRes.clone().text())` (B18, também L2
// do guardrail erros-nos-componentes); trecho exigido só em comentário que
// ainda mantenha todas as contagens. A regra em si é provada rodando as
// funções (AC1 a AC5, AC15) e o fluxo real de `requestJsonMutation` (AC3, AC4).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  isMutationOutcomeAmbiguous,
  requestJsonMutation,
  type ClientMutationResult,
} from '../../src/lib/client-mutation.ts'
import {
  MANUAL_EXAM_UNKNOWN_OUTCOME_MESSAGE,
  manualExamAmbiguousMessage,
} from '../../src/lib/lab/manual-entry-input.ts'
import {
  usableServerErrorText,
  withUsableServerError,
} from '../../src/lib/lab/server-error-text.ts'
import {
  LOCAL_SAVE_FALLBACK_MESSAGE,
  localSaveResponseMessage,
} from '../../src/lib/lab/local-extraction/local-review.ts'
import {
  AI_REVIEW_FALLBACK_MESSAGE,
  aiReviewResponseMessage,
} from '../../src/lib/lab/ai-review-failure.ts'

const testsUnitDir = dirname(fileURLToPath(import.meta.url))
const webDir = resolve(testsUnitDir, '../..')
const MODULE_PATH = resolve(webDir, 'src/lib/lab/server-error-text.ts')
const MANUAL_FORM = resolve(webDir, 'src/components/lab/ManualExamForm.tsx')
const UPLOADER = resolve(webDir, 'src/components/lab/LaudoUploader.tsx')
const THIS_TEST = resolve(testsUnitDir, 'server-error-text.test.ts')
const STORY = resolve(webDir, '../docs/stories/REL-FIX-033.error-vazio-do-servidor-no-lancamento-manual-e-na-reserva-do-envio-de-laudo.md')

// Reservas, escritas à mão (não mudam: AC3, AC5, AC6, M14).
const RESERVA_MANUAL = 'Não foi possível salvar o lançamento manual.'
const RESERVA_LAUDO = 'Não foi possível enviar o PDF. Verifique sua conexão e tente novamente.'

// Ramo ambíguo do lançamento manual (AC4), escrito à mão.
const AMBIGUO_LOOKUP = 'Nada foi salvo nesta tentativa: o sistema não conseguiu consultar o cadastro agora. Os valores continuam no formulário. Envie de novo: o mesmo lançamento não será duplicado.'
const AMBIGUO_AUTORIZACAO = 'Nada foi salvo nesta tentativa: o sistema não conseguiu confirmar sua permissão agora. Os valores continuam no formulário. Aguarde um pouco e envie de novo: o mesmo lançamento não será duplicado.'
const AMBIGUO_COTA = 'Nada foi salvo nesta tentativa: o sistema não conseguiu verificar o limite de lançamentos agora. Os valores continuam no formulário. Aguarde um pouco e envie de novo: o mesmo lançamento não será duplicado.'
const AMBIGUO_GENERICO = 'Não foi possível confirmar o salvamento. Envie de novo: o mesmo lançamento não será duplicado.'
const DESCONHECIDO = 'Não foi possível saber se o lançamento foi salvo. Confira a planilha evolutiva antes de lançar de novo.'

const PONTAS = '  texto com espaços nas pontas  '

// ---------------------------------------------------------------------------
// Entradas do AC1
// ---------------------------------------------------------------------------

/** Texto com conteúdo: volta letra a letra, sem aparar. */
const USAVEIS: readonly string[] = [
  '409',
  'x',
  '!!!',
  'Paciente não encontrado.',
  PONTAS,
  // L-B73-1: invisíveis e controles voltam como vieram (INFO-RF23-01, D4 do @po).
  '\u200B',
  '\u200C',
  '\u200D',
  '\u200E',
  '\u2060',
  '\u00AD',
  '\u180E',
  '\u3164',
  '\u2800',
  '\u0000',
  '\u0085',
  '\u202E',
  ' \u200B ',
]

/** Strings sem conteúdo para o `trim` do JS: usam a reserva. */
const VAZIAS: readonly string[] = [
  '',
  ' ',
  '   ',
  '\n\t',
  '\r\n',
  '\u000B\u000C',
  '\u00A0',
  '\u1680',
  '\u2003',
  '\u2028',
  '\u2029',
  '\u202F',
  '\u3000',
  '\uFEFF',
]

/** Não string (por cast, só no teste): usam a reserva. */
const NAO_STRING: readonly unknown[] = [
  null,
  undefined,
  123,
  0,
  false,
  true,
  {},
  ['x', 'y'],
  Symbol('x'),
]

function show(value: unknown): string {
  if (typeof value === 'string') return JSON.stringify(value)
  if (typeof value === 'symbol') return value.toString()
  if (value === undefined) return 'undefined'
  return JSON.stringify(value)
}

// ---------------------------------------------------------------------------
// AC1: a regra, função pura
// ---------------------------------------------------------------------------

test('REL-FIX-033 AC1: texto com conteúdo volta letra a letra, sem aparar (inclusive invisíveis, L-B73-1)', () => {
  for (const value of USAVEIS) {
    assert.strictEqual(usableServerErrorText(value), value, show(value))
  }
  // Literais repetidos à mão: nada de aparar nem de normalizar.
  assert.strictEqual(usableServerErrorText('  texto com espaços nas pontas  '), '  texto com espaços nas pontas  ')
  assert.strictEqual(usableServerErrorText('\u200B'), '\u200B')
  assert.strictEqual(usableServerErrorText(' \u200B '), ' \u200B ')
})

test('REL-FIX-033 AC1: vazio, só espaços (inclusive Unicode e quebras) e não string dão undefined', () => {
  for (const value of VAZIAS) {
    assert.strictEqual(usableServerErrorText(value), undefined, show(value))
  }
  for (const value of NAO_STRING) {
    assert.strictEqual(usableServerErrorText(value), undefined, show(value))
  }
})

// ---------------------------------------------------------------------------
// AC2: withUsableServerError
// ---------------------------------------------------------------------------

test('REL-FIX-033 AC2: error utilizável e ok sem error voltam com valor igual', () => {
  const comTexto: ClientMutationResult = { ok: false, code: 'VALIDATION', error: '409', status: 409 }
  assert.deepStrictEqual(withUsableServerError(comTexto), { ok: false, code: 'VALIDATION', error: '409', status: 409 })

  const comPontas: ClientMutationResult = { ok: false, code: 'PET_NOT_FOUND', error: PONTAS, status: 404 }
  assert.deepStrictEqual(withUsableServerError(comPontas), { ok: false, code: 'PET_NOT_FOUND', error: '  texto com espaços nas pontas  ', status: 404 })

  const sucesso: ClientMutationResult = { ok: true, id: '11111111-1111-4111-8111-111111111111', code: 'OK', status: 201 }
  assert.deepStrictEqual(withUsableServerError(sucesso), { ok: true, id: '11111111-1111-4111-8111-111111111111', code: 'OK', status: 201 })
})

test('REL-FIX-033 AC2: error sem texto utilizável vira undefined e o resto fica igual, campo a campo', () => {
  for (const error of ['', '   ', '\u00A0']) {
    const input: ClientMutationResult = { ok: false, id: 'id-sintetico', code: 'VALIDATION', error, status: 409 }
    const r = withUsableServerError(input)
    assert.strictEqual(r.error, undefined, show(error))
    assert.strictEqual(r.ok, false, show(error))
    assert.strictEqual(r.code, 'VALIDATION', show(error))
    assert.strictEqual(r.status, 409, show(error))
    assert.strictEqual(r.id, 'id-sintetico', show(error))
    // O objeto recebido não é alterado.
    assert.strictEqual(input.error, error, show(error))
    assert.strictEqual(input.code, 'VALIDATION', show(error))
  }
})

test('REL-FIX-033 AC2: o objeto recebido não é alterado (objeto congelado)', () => {
  for (const error of ['', '   ', '\u00A0', '409']) {
    const input = Object.freeze({ ok: false, id: 'id-sintetico', code: 'VALIDATION', error, status: 409 }) as ClientMutationResult
    let r: ClientMutationResult | undefined
    assert.doesNotThrow(() => { r = withUsableServerError(input) }, show(error))
    assert.ok(r, show(error))
    assert.strictEqual(input.ok, false)
    assert.strictEqual(input.id, 'id-sintetico')
    assert.strictEqual(input.code, 'VALIDATION')
    assert.strictEqual(input.error, error)
    assert.strictEqual(input.status, 409)
  }
})

// ---------------------------------------------------------------------------
// AC3 e AC4: lançamento manual, fluxo real das funções puras
// ---------------------------------------------------------------------------

function fakeFetch(status: number, body: unknown): typeof fetch {
  return (async () => new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })) as typeof fetch
}

/** Mesma escolha de ManualExamForm.tsx (ramo `if (!result.ok)`), com o resultado religado. */
function manualMessage(raw: ClientMutationResult): string {
  const r = withUsableServerError(raw)
  return isMutationOutcomeAmbiguous(r)
    ? manualExamAmbiguousMessage(r)
    : r.error ?? 'Não foi possível salvar o lançamento manual.'
}

const AUSENTE = Symbol('ausente')

async function manualFor(status: number, code: string, error: unknown): Promise<string> {
  const body: Record<string, unknown> = { ok: false, code }
  if (error !== AUSENTE) body.error = error
  const raw = await requestJsonMutation('/api/lab/pacientes/sintetico/exames-manuais', {}, {
    fetcher: fakeFetch(status, body),
  })
  assert.strictEqual(raw.ok, false)
  return manualMessage(raw)
}

const MANUAL_CASOS: ReadonlyArray<readonly [unknown, string]> = [
  ['', RESERVA_MANUAL],
  ['   ', RESERVA_MANUAL],
  ['\n\t', RESERVA_MANUAL],
  ['\u00A0', RESERVA_MANUAL],
  ['\u2003', RESERVA_MANUAL],
  ['\u2028', RESERVA_MANUAL],
  ['\u3000', RESERVA_MANUAL],
  ['\uFEFF', RESERVA_MANUAL],
  // Caracterização: não string já usava a reserva antes desta story.
  [AUSENTE, RESERVA_MANUAL],
  [null, RESERVA_MANUAL],
  [123, RESERVA_MANUAL],
  [0, RESERVA_MANUAL],
  [false, RESERVA_MANUAL],
  [{}, RESERVA_MANUAL],
  [['x', 'y'], RESERVA_MANUAL],
  // Texto com conteúdo volta letra a letra.
  ['409', '409'],
  [PONTAS, '  texto com espaços nas pontas  '],
  ['Paciente não encontrado.', 'Paciente não encontrado.'],
  // L-B73-1: invisíveis e controles voltam como vieram.
  ['\u200B', '\u200B'],
  ['\u0085', '\u0085'],
]

for (const [status, code] of [[409, 'VALIDATION'], [404, 'PET_NOT_FOUND']] as const) {
  test(`REL-FIX-033 AC3: lançamento manual com HTTP ${status} (${code}) mostra a reserva para error vazio e o texto como veio`, async () => {
    for (const [error, expected] of MANUAL_CASOS) {
      const label = error === AUSENTE ? 'ausente' : show(error)
      assert.strictEqual(await manualFor(status, code, error), expected, label)
    }
  })
}

test('REL-FIX-033 AC4: ramo ambíguo do lançamento manual intacto, com error vazio e com texto', async () => {
  const porHttp: ReadonlyArray<readonly [number, string, string]> = [
    [503, 'SAVE_FAILED', AMBIGUO_GENERICO],
    [500, 'VALIDATION', AMBIGUO_GENERICO],
    [503, 'LOOKUP_FAILED', AMBIGUO_LOOKUP],
    [503, 'AUTHORIZATION_UNAVAILABLE', AMBIGUO_AUTORIZACAO],
    [503, 'RATE_LIMIT_UNAVAILABLE', AMBIGUO_COTA],
  ]
  for (const [status, code, expected] of porHttp) {
    for (const error of ['', 'texto']) {
      const raw = await requestJsonMutation('/api/sintetico', {}, { fetcher: fakeFetch(status, { ok: false, code, error }) })
      const label = `${status} ${code} ${show(error)}`
      assert.strictEqual(manualMessage(raw), expected, label)
      // Igual ao de antes (sem withUsableServerError).
      assert.strictEqual(manualExamAmbiguousMessage(raw), expected, label)
    }
  }

  // Códigos produzidos pelo próprio cliente, com error vazio e com texto (sintético).
  for (const code of ['TIMEOUT', 'NETWORK', 'INVALID_RESPONSE']) {
    for (const error of ['', 'texto']) {
      assert.strictEqual(manualMessage({ ok: false, code, error }), AMBIGUO_GENERICO, `${code} ${show(error)}`)
    }
  }

  // E pelo fluxo real de requestJsonMutation.
  const network = await requestJsonMutation('/api/sintetico', {}, {
    fetcher: (async () => { throw new TypeError('falha sintética') }) as typeof fetch,
  })
  assert.strictEqual(network.code, 'NETWORK')
  assert.strictEqual(manualMessage(network), AMBIGUO_GENERICO)
  const invalid = await requestJsonMutation('/api/sintetico', {}, {
    fetcher: (async () => new Response('não é JSON', { status: 409 })) as typeof fetch,
  })
  assert.strictEqual(invalid.code, 'INVALID_RESPONSE')
  assert.strictEqual(manualMessage(invalid), AMBIGUO_GENERICO)

  assert.strictEqual(MANUAL_EXAM_UNKNOWN_OUTCOME_MESSAGE, DESCONHECIDO)
})

// ---------------------------------------------------------------------------
// AC5: reserva do envio de laudo
// ---------------------------------------------------------------------------

test('REL-FIX-033 AC5: reserva do envio de laudo usa a reserva para error sem texto e devolve o texto como veio', () => {
  /** Mesma expressão de LaudoUploader.tsx, com o corpo como chega de `reserveRes.json()`. */
  function reserveMessage(error: unknown): string {
    const payload: Record<string, unknown> = { ok: false }
    if (error !== AUSENTE) payload.error = error
    const reserveBody = JSON.parse(JSON.stringify(payload)) as { ok?: boolean; error?: string } | null
    return usableServerErrorText(reserveBody?.error) ?? RESERVA_LAUDO
  }

  const reserva: readonly unknown[] = ['', '   ', '\n\t', '\u00A0', '\u3000', null, AUSENTE, 123, {}, ['x', 'y']]
  for (const error of reserva) {
    assert.strictEqual(reserveMessage(error), 'Não foi possível enviar o PDF. Verifique sua conexão e tente novamente.', error === AUSENTE ? 'ausente' : show(error))
  }

  const comoVeio: readonly string[] = [
    '409',
    '  texto  ',
    'Sessão expirada. Faça login novamente.',
    'Limite de reservas pendentes para este paciente foi atingido. Conclua ou aguarde antes de tentar novamente.',
    '\u200B', // L-B73-1
  ]
  for (const error of comoVeio) {
    assert.strictEqual(reserveMessage(error), error, show(error))
  }
})

// ---------------------------------------------------------------------------
// AC6: os componentes usam a função (prova por fonte, contagem exata; L-B73-2)
// ---------------------------------------------------------------------------

function count(source: string, snippet: string): number {
  return source.split(snippet).length - 1
}

test('REL-FIX-033 AC6: ManualExamForm religa o resultado com withUsableServerError e mantém a expressão da reserva', () => {
  const form = readFileSync(MANUAL_FORM, 'utf8')
  assert.strictEqual(count(form, 'withUsableServerError(await submitter.submit('), 1, 'withUsableServerError(await submitter.submit(')
  assert.strictEqual(count(form, 'submitter.submit('), 1, 'um único submitter.submit(')
  assert.strictEqual(count(form, 'requestJsonMutation('), 1, 'um único requestJsonMutation(')
  assert.strictEqual(count(form, 'result.error'), 1, 'uma única result.error')
  assert.strictEqual(count(form, "result.error ?? 'Não foi possível salvar o lançamento manual.'"), 1, 'expressão da reserva do manual')
  assert.strictEqual(count(form, "import { withUsableServerError } from '@/lib/lab/server-error-text'"), 1, 'import do módulo')
  assert.strictEqual(count(form, 'Não foi possível salvar o lançamento manual.'), 1, 'texto da reserva do manual')
})

test('REL-FIX-033 AC6: LaudoUploader passa o error da reserva por usableServerErrorText, sem caminho cru', () => {
  const uploader = readFileSync(UPLOADER, 'utf8')
  assert.strictEqual(count(uploader, 'usableServerErrorText(reserveBody?.error) ?? GENERIC_UPLOAD_ERROR'), 1, 'expressão da reserva do laudo')
  assert.strictEqual(count(uploader, 'reserveBody?.error'), 1, 'uma única reserveBody?.error')
  assert.strictEqual(count(uploader, 'reserveBody.error'), 0, 'nenhuma reserveBody.error')
  assert.strictEqual(count(uploader, 'typeof reserveBody?.error'), 0, 'nenhum typeof reserveBody?.error')
  assert.strictEqual(count(uploader, "import { usableServerErrorText } from '@/lib/lab/server-error-text'"), 1, 'import do módulo')
  assert.strictEqual(count(uploader, "const GENERIC_UPLOAD_ERROR = 'Não foi possível enviar o PDF. Verifique sua conexão e tente novamente.'"), 1, 'constante da reserva do laudo')
  assert.strictEqual(count(uploader, 'Não foi possível enviar o PDF. Verifique sua conexão e tente novamente.'), 1, 'texto da reserva do laudo')
})

// ---------------------------------------------------------------------------
// AC7: sem log novo; módulo puro
// ---------------------------------------------------------------------------

test('REL-FIX-033 AC7: módulo puro, sem console, fetch, use client nem import de valor', () => {
  const source = readFileSync(MODULE_PATH, 'utf8')
  assert.doesNotMatch(source, /console/)
  assert.doesNotMatch(source, /fetch/)
  assert.doesNotMatch(source, /use client/)
  const imports = source.split('\n').filter((line) => /^\s*import\b/.test(line))
  for (const line of imports) {
    assert.match(line, /^import type /, line)
  }
})

test('REL-FIX-033 AC7: os dois componentes não ganham console novo', () => {
  assert.strictEqual(count(readFileSync(MANUAL_FORM, 'utf8'), 'console.'), 0, 'ManualExamForm sem console')
  // Os dois registros de LaudoUploader são anteriores a esta story (upload e análise).
  assert.strictEqual(count(readFileSync(UPLOADER, 'utf8'), 'console.'), 2, 'LaudoUploader com os mesmos dois console')
})

// ---------------------------------------------------------------------------
// AC10: as três cópias da regra dão o mesmo valor (D6 do @po)
// ---------------------------------------------------------------------------

test('REL-FIX-033 AC10: a regra nova, a da REL-FIX-023 e a da REL-FIX-027 dão o mesmo valor para todas as entradas do AC1', () => {
  const entradas: readonly unknown[] = [...USAVEIS, ...VAZIAS, ...NAO_STRING]
  assert.strictEqual(entradas.length, 41)
  for (const e of entradas) {
    const body = { ok: false, error: e as string }
    assert.strictEqual(usableServerErrorText(e) ?? LOCAL_SAVE_FALLBACK_MESSAGE, localSaveResponseMessage(body), `local-review ${show(e)}`)
    assert.strictEqual(usableServerErrorText(e) ?? AI_REVIEW_FALLBACK_MESSAGE.confirm, aiReviewResponseMessage('confirm', body), `ai-review ${show(e)}`)
  }
})

// ---------------------------------------------------------------------------
// AC12: sem caractere invisível literal
// ---------------------------------------------------------------------------

test('REL-FIX-033 AC12: módulo, teste, componentes e story sem caractere invisível literal', () => {
  const invisible = /[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F-\u00A0\u00AD\u034F\u115F\u1160\u1680\u180E\u2000-\u200F\u2028-\u202F\u205F-\u206F\u2800\u3000\u3164\uFE00-\uFE0F\uFEFF\uFFA0\u{E0000}-\u{E007F}]/u
  for (const file of [MODULE_PATH, THIS_TEST, MANUAL_FORM, UPLOADER, STORY]) {
    const lines = readFileSync(file, 'utf8').split('\n')
    const found = lines.flatMap((line, index) => (invisible.test(line) ? [index + 1] : []))
    assert.deepStrictEqual(found, [], file)
  }
})

// ---------------------------------------------------------------------------
// AC13 (iteração 2, TEST-RF33-01): lista fechada de usos de `reserveBody`
// ---------------------------------------------------------------------------

test('REL-FIX-033 AC13: LaudoUploader usa reserveBody só na declaração, na única leitura de error e em campos que não são error', () => {
  const uploader = readFileSync(UPLOADER, 'utf8')
  const declaracao = count(uploader, 'const reserveBody = ')
  const leitura = count(uploader, 'usableServerErrorText(reserveBody?.error)')
  const outrosCampos = [...uploader.matchAll(/\breserveBody(?:\?\.|\.)(?!error\b)[A-Za-z_$][\w$]*/g)].length
  const usos = [...uploader.matchAll(/\breserveBody\b/g)].length
  assert.strictEqual(declaracao, 1, 'uma única declaração de reserveBody')
  assert.strictEqual(leitura, 1, 'uma única leitura de error, dentro de usableServerErrorText')
  assert.ok(outrosCampos > 0, 'acessos a campos que não são error encontrados')
  assert.strictEqual(
    usos,
    declaracao + leitura + outrosCampos,
    'todo uso de reserveBody é a declaração, a leitura de error pela função ou um campo que não é error',
  )
})

// ---------------------------------------------------------------------------
// AC14 (iteração 2, TEST-RF33-02): a expressão é o argumento do LaudoUserError
// ---------------------------------------------------------------------------

test('REL-FIX-033 AC14: a expressão da reserva é o argumento de throw new LaudoUserError(', () => {
  const uploader = readFileSync(UPLOADER, 'utf8')
  const lancamento = /throw new LaudoUserError\(\s*usableServerErrorText\(reserveBody\?\.error\) \?\? GENERIC_UPLOAD_ERROR,?\s*\)/g
  assert.strictEqual([...uploader.matchAll(lancamento)].length, 1)
})

// ---------------------------------------------------------------------------
// AC15 (iteração 2, TEST-RF33-03): texto longo volta inteiro
// ---------------------------------------------------------------------------

test('REL-FIX-033 AC15: texto de 1000 caracteres volta idêntico na função, nos dois envios e nas duas cópias antigas', async () => {
  const LONGO = 'Paciente não encontrado. '.repeat(40)
  assert.strictEqual(LONGO.length, 1000)

  assert.strictEqual(usableServerErrorText(LONGO), LONGO, 'função')

  const reserveBody = JSON.parse(JSON.stringify({ ok: false, error: LONGO })) as { ok?: boolean; error?: string } | null
  assert.strictEqual(usableServerErrorText(reserveBody?.error) ?? RESERVA_LAUDO, LONGO, 'reserva do laudo')

  assert.strictEqual(await manualFor(409, 'VALIDATION', LONGO), LONGO, 'lançamento manual')

  assert.strictEqual(localSaveResponseMessage({ ok: false, error: LONGO }), LONGO, 'local-review')
  assert.strictEqual(aiReviewResponseMessage('confirm', { ok: false, error: LONGO }), LONGO, 'ai-review')
})
