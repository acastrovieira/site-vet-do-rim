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
// L-B73-2 (limite declarado, reduzido na iteração 2 e de novo na REL-FIX-036):
// a prova de que os componentes usam a função (AC6) é por fonte, sem
// renderizar o componente (mesma família do L1 e do L4 de
// tests/unit/guardrails/erros-nos-componentes.test.ts). No manual, por
// contagem exata de trechos. Na reserva do laudo, além do AC6, do AC13 e do
// AC14 (regex, sem mudança), a REL-FIX-036 (B-87) prova por AST
// (`avaliarReserva`, no fim deste arquivo), com lista fechada: os usos de
// `reserveRes` (só `.status`, `.ok` e uma única `.json()`, no inicializador de
// `reserveBody`), os de `reserveBody` (campos do tipo literal da declaração,
// lidos, sem chamada; `error` só como argumento de `usableServerErrorText(`),
// todo `new LaudoUserError(` (argumento numa lista fechada, operando direto de
// `throw`; a classe só em `class`, `new` e `instanceof`) e os nomes que esse
// sumidouro aceita (sem sombra; `fetch` nunca declarado no arquivo). Com isso
// caem também a segunda leitura do corpo por `clone()` ou `text()` (B18), o
// corpo guardado em outro nome antes de virar `reserveBody` e `valueOf()`.
// Ficam declarados: L-B87-1, qualquer texto que chegue a `setErrorMsg` sem
// passar por `LaudoUserError` (por exemplo o corpo de uma segunda requisição,
// ou uma troca do `fetch` global por atribuição, como `window.fetch = ...`) e
// código em outro arquivo que faça a própria requisição; no manual, o
// resultado cru guardado dentro do callback de `submitter.submit` por `.then`
// e lido no alerta (B04) e a leitura do `result` já limpo por desestruturação
// e `String()` (B06, não é caminho cru); a burla deliberada (reescrever o
// componente para escapar da AST); e trecho exigido só em comentário que
// ainda mantenha as contagens da regex (a AST ignora comentários). A regra em
// si é provada rodando as funções (AC1 a AC5, AC15) e o fluxo real de
// `requestJsonMutation` (AC3, AC4).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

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

// ---------------------------------------------------------------------------
// REL-FIX-036 (B-87): prova por fonte, por AST, da reserva do envio de laudo
// ---------------------------------------------------------------------------
//
// `avaliarReserva` recebe o texto de LaudoUploader.tsx e devolve a lista de
// violações (vazia = ok). Tudo é lista fechada: o que não está previsto
// reprova (falha fechada). Cada violação começa pelo AC da REL-FIX-036 que a
// acusa. Para atualizar depois de uma refatoração legítima (renomear
// `reserveRes` ou `reserveBody`, ler o corpo de outro jeito, novo
// `throw new LaudoUserError(` com outro texto fixo), ajuste a regra abaixo e a
// tabela de mutações do AC6, e confira que todas as mutações continuam caindo.

interface ContagensDaReserva {
  declaracoesReserveRes: number
  chamadasJson: number
  declaracoesReserveBody: number
  camposLidos: Record<string, number>
  leiturasDeError: number
  novosLaudoUserError: number
  novosComoOperandoDeThrow: number
  instanceofLaudoUserError: number
  declaracoesProtegidas: Record<string, number>
}

const NOMES_PROTEGIDOS = ['usableServerErrorText', 'photoErrorMessage', 'GENERIC_UPLOAD_ERROR', 'LaudoUserError', 'fetch'] as const

function nosDe(raiz: ts.Node): ts.Node[] {
  const nos: ts.Node[] = []
  const visitar = (no: ts.Node) => {
    nos.push(no)
    ts.forEachChild(no, visitar)
  }
  ts.forEachChild(raiz, visitar)
  return nos
}

function ehConst(declaracao: ts.VariableDeclaration): boolean {
  return ts.isVariableDeclarationList(declaracao.parent) && (declaracao.parent.flags & ts.NodeFlags.Const) !== 0
}

function ehNivelDeModulo(declaracao: ts.VariableDeclaration): boolean {
  const lista = declaracao.parent
  return ts.isVariableDeclarationList(lista) && ts.isVariableStatement(lista.parent) && ts.isSourceFile(lista.parent.parent)
}

/** `x.y` como alvo de escrita (`=`, `+=`, `++`, `delete`): não é leitura. */
function ehEscrita(acesso: ts.Node): boolean {
  const pai = acesso.parent
  if (ts.isBinaryExpression(pai) && pai.left === acesso
    && pai.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && pai.operatorToken.kind <= ts.SyntaxKind.LastAssignment) return true
  if (ts.isPrefixUnaryExpression(pai)
    && (pai.operator === ts.SyntaxKind.PlusPlusToken || pai.operator === ts.SyntaxKind.MinusMinusToken)) return true
  return ts.isPostfixUnaryExpression(pai) || ts.isDeleteExpression(pai)
}

function ehChamado(acesso: ts.Node): boolean {
  return ts.isCallExpression(acesso.parent) && acesso.parent.expression === acesso
}

/** O identificador é o nome declarado (variável, função, classe, parâmetro, desestruturação, import...). */
function ehNomeDeclarado(id: ts.Identifier): boolean {
  const pai = id.parent
  if (ts.isVariableDeclaration(pai) || ts.isFunctionDeclaration(pai) || ts.isFunctionExpression(pai)
    || ts.isClassDeclaration(pai) || ts.isClassExpression(pai) || ts.isParameter(pai) || ts.isBindingElement(pai)
    || ts.isImportSpecifier(pai) || ts.isImportClause(pai) || ts.isNamespaceImport(pai) || ts.isImportEqualsDeclaration(pai)
    || ts.isEnumDeclaration(pai) || ts.isModuleDeclaration(pai) || ts.isInterfaceDeclaration(pai)
    || ts.isTypeAliasDeclaration(pai) || ts.isTypeParameterDeclaration(pai)) {
    return pai.name === id
  }
  return false
}

function importSemApelido(id: ts.Identifier, modulo: string): boolean {
  const especificador = id.parent
  if (!ts.isImportSpecifier(especificador) || especificador.name !== id || especificador.propertyName || especificador.isTypeOnly) return false
  const declaracao = especificador.parent.parent.parent
  return ts.isImportDeclaration(declaracao)
    && !declaracao.importClause?.isTypeOnly
    && ts.isStringLiteral(declaracao.moduleSpecifier)
    && declaracao.moduleSpecifier.text === modulo
}

/** A expressão de hoje, comparada sem espaços (com ou sem vírgula final, que fica fora do argumento). */
const EXPRESSAO_DA_RESERVA = 'usableServerErrorText(reserveBody?.error)??GENERIC_UPLOAD_ERROR'

/** A classe de hoje, comparada sem espaços. */
const CLASSE_DE_HOJE = "classLaudoUserErrorextendsError{constructor(message:string){super(message)this.name='LaudoUserError'}}"

function analisarReserva(texto: string): { violacoes: string[]; contagens: ContagensDaReserva } {
  const violacoes: string[] = []
  const contagens: ContagensDaReserva = {
    declaracoesReserveRes: 0,
    chamadasJson: 0,
    declaracoesReserveBody: 0,
    camposLidos: {},
    leiturasDeError: 0,
    novosLaudoUserError: 0,
    novosComoOperandoDeThrow: 0,
    instanceofLaudoUserError: 0,
    declaracoesProtegidas: {},
  }

  // Trava de sanidade: fonte com erro de sintaxe não passa por vazio.
  const sintaxe = ts.transpileModule(texto, {
    fileName: 'LaudoUploader.tsx',
    reportDiagnostics: true,
    compilerOptions: { jsx: ts.JsxEmit.Preserve, target: ts.ScriptTarget.Latest },
  }).diagnostics ?? []
  if (sintaxe.length > 0) violacoes.push(`AC5: fonte com ${sintaxe.length} erro(s) de sintaxe`)

  const fonte = ts.createSourceFile('LaudoUploader.tsx', texto, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const nos = nosDe(fonte)
  const declaracoes = (nome: string) => nos.filter((no): no is ts.VariableDeclaration =>
    ts.isVariableDeclaration(no) && ts.isIdentifier(no.name) && no.name.text === nome)
  const usos = (nome: string) => nos.filter((no): no is ts.Identifier => ts.isIdentifier(no) && no.text === nome)
  const trecho = (no: ts.Node) => no.getText(fonte).replace(/\s+/g, ' ').slice(0, 80)

  // --- AC1: reserveRes ---
  const declRes = declaracoes('reserveRes')
  contagens.declaracoesReserveRes = declRes.length
  const declBody = declaracoes('reserveBody')
  contagens.declaracoesReserveBody = declBody.length
  if (declRes.length !== 1) violacoes.push(`AC1 (a): ${declRes.length} declarações de reserveRes (esperado 1)`)
  if (declBody.length !== 1) violacoes.push(`AC2 (a): ${declBody.length} declarações de reserveBody (esperado 1)`)

  if (declRes.length === 1) {
    const [res] = declRes
    const inicial = res.initializer
    if (!ehConst(res)) violacoes.push('AC1 (a): reserveRes não é const')
    if (!(inicial && ts.isAwaitExpression(inicial) && ts.isCallExpression(inicial.expression)
      && ts.isIdentifier(inicial.expression.expression) && inicial.expression.expression.text === 'fetch')) {
      violacoes.push('AC1 (a): o inicializador de reserveRes não é await fetch(...)')
    }
    const chamadasJson: ts.CallExpression[] = []
    for (const id of usos('reserveRes')) {
      if (id === res.name) continue
      const pai = id.parent
      if (ts.isPropertyAccessExpression(pai) && pai.expression === id && !ehEscrita(pai)) {
        const campo = pai.name.text
        if ((campo === 'status' || campo === 'ok') && !ehChamado(pai)) continue
        if (campo === 'json' && ehChamado(pai)) {
          chamadasJson.push(pai.parent as ts.CallExpression)
          continue
        }
      }
      violacoes.push(`AC1 (b): uso de reserveRes fora da lista (.status, .ok, .json()): ${trecho(pai)}`)
    }
    contagens.chamadasJson = chamadasJson.length
    if (chamadasJson.length !== 1) violacoes.push(`AC1 (c): ${chamadasJson.length} chamadas reserveRes.json( (esperado 1)`)
    if (chamadasJson.length === 1 && declBody.length === 1) {
      const [chamada] = chamadasJson
      if (chamada.arguments.length !== 0) violacoes.push('AC1 (c): reserveRes.json( com argumento')
      // Sobe só por await, .catch(...), as e parênteses até o inicializador de reserveBody.
      let atual: ts.Node = chamada
      let caminhoOk = true
      while (atual.parent && atual.parent !== declBody[0]) {
        const pai: ts.Node = atual.parent
        const permitido = ts.isAwaitExpression(pai) || ts.isAsExpression(pai) || ts.isParenthesizedExpression(pai)
          || (ts.isPropertyAccessExpression(pai) && pai.expression === atual && pai.name.text === 'catch' && ehChamado(pai))
          || (ts.isCallExpression(pai) && pai.expression === atual && ts.isPropertyAccessExpression(atual) && atual.name.text === 'catch')
        if (!permitido) {
          caminhoOk = false
          break
        }
        atual = pai
      }
      if (!caminhoOk || atual.parent !== declBody[0] || declBody[0].initializer !== atual) {
        violacoes.push('AC1 (c): reserveRes.json( não está no inicializador de const reserveBody (só await, .catch(...), as e parênteses)')
      }
    }
  }

  // --- AC2: reserveBody, campos derivados do tipo literal da declaração ---
  if (declBody.length === 1) {
    const [body] = declBody
    if (!ehConst(body)) violacoes.push('AC2 (a): reserveBody não é const')
    let tipo: ts.TypeNode | undefined
    let inicial = body.initializer
    while (inicial && ts.isParenthesizedExpression(inicial)) inicial = inicial.expression
    if (inicial && ts.isAsExpression(inicial)) tipo = inicial.type
    const literais = !tipo ? [] : ts.isTypeLiteralNode(tipo) ? [tipo] : ts.isUnionTypeNode(tipo) ? tipo.types.filter(ts.isTypeLiteralNode) : []
    const campos = new Set<string>()
    if (literais.length === 1) {
      for (const membro of literais[0].members) {
        if (ts.isPropertySignature(membro) && ts.isIdentifier(membro.name)) campos.add(membro.name.text)
      }
    }
    if (!campos.has('error')) violacoes.push('AC2 (b): o tipo literal de reserveBody não foi achado ou não tem error (a lista de campos não pôde ser derivada)')
    campos.delete('error')

    for (const id of usos('reserveBody')) {
      if (id === body.name) continue
      const pai = id.parent
      if (ts.isPropertyAccessExpression(pai) && pai.expression === id && !ehEscrita(pai) && !ehChamado(pai)) {
        const campo = pai.name.text
        if (campo === 'error') {
          contagens.leiturasDeError++
          const chamada = pai.parent
          if (!(ts.isCallExpression(chamada) && ts.isIdentifier(chamada.expression)
            && chamada.expression.text === 'usableServerErrorText' && chamada.arguments.length === 1 && chamada.arguments[0] === pai)) {
            violacoes.push(`AC2 (c): leitura de error fora de usableServerErrorText(...): ${trecho(chamada)}`)
          }
          continue
        }
        if (campos.has(campo)) {
          contagens.camposLidos[campo] = (contagens.camposLidos[campo] ?? 0) + 1
          continue
        }
      }
      violacoes.push(`AC2 (b): uso de reserveBody fora da lista (campo do tipo, lido, sem chamada): ${trecho(pai)}`)
    }
    if (contagens.leiturasDeError !== 1) violacoes.push(`AC2 (c): ${contagens.leiturasDeError} leituras de reserveBody.error (esperado 1)`)
    if (Object.keys(contagens.camposLidos).length === 0) violacoes.push('AC2 (d): nenhum campo que não é error lido (regra morta?)')
  }

  // --- AC3: sumidouro (todo LaudoUserError) ---
  for (const id of usos('LaudoUserError')) {
    const pai = id.parent
    if (ts.isClassDeclaration(pai) && pai.name === id) continue
    if (ts.isBinaryExpression(pai) && pai.right === id && pai.operatorToken.kind === ts.SyntaxKind.InstanceOfKeyword) {
      contagens.instanceofLaudoUserError++
      continue
    }
    if (ts.isNewExpression(pai) && pai.expression === id) {
      contagens.novosLaudoUserError++
      if (ts.isThrowStatement(pai.parent)) contagens.novosComoOperandoDeThrow++
      else violacoes.push(`AC3 (b): new LaudoUserError( fora de throw direto: ${trecho(pai.parent)}`)
      const args: readonly ts.Expression[] = pai.arguments ?? []
      const [arg] = args
      const aceito = args.length === 1 && (
        ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)
        || (ts.isIdentifier(arg) && arg.text === 'GENERIC_UPLOAD_ERROR')
        || (ts.isCallExpression(arg) && ts.isIdentifier(arg.expression) && arg.expression.text === 'photoErrorMessage')
        || arg.getText(fonte).replace(/\s+/g, '') === EXPRESSAO_DA_RESERVA)
      if (!aceito) violacoes.push(`AC3 (a): argumento de new LaudoUserError( fora da lista: ${trecho(pai)}`)
      continue
    }
    violacoes.push(`AC3 (c): LaudoUserError fora de class, new e instanceof: ${trecho(pai)}`)
  }
  if (contagens.novosLaudoUserError === 0) violacoes.push('AC3 (a): nenhum new LaudoUserError( (regra morta?)')

  // AC3 (b), reforço do @dev (X2): depois do `throw`, o erro só é alcançável
  // pela variável do `catch` cujo `try` o lança; ela só pode ser lida em
  // `instanceof`, `.message` e `.name` (nada de trocar `message` no `catch`).
  for (const clausula of nos.filter(ts.isCatchClause)) {
    const lanca = nosDe(clausula.parent.tryBlock).some((no) =>
      ts.isNewExpression(no) && ts.isIdentifier(no.expression) && no.expression.text === 'LaudoUserError')
    const variavel = clausula.variableDeclaration?.name
    if (!lanca || !variavel) continue
    if (!ts.isIdentifier(variavel)) {
      violacoes.push(`AC3 (b): catch com desestruturação depois de throw new LaudoUserError(: ${trecho(variavel)}`)
      continue
    }
    for (const id of nosDe(clausula.block)) {
      if (!ts.isIdentifier(id) || id.text !== variavel.text) continue
      const pai = id.parent
      if (ts.isBinaryExpression(pai) && pai.left === id && pai.operatorToken.kind === ts.SyntaxKind.InstanceOfKeyword) continue
      if (ts.isPropertyAccessExpression(pai) && pai.expression === id && (pai.name.text === 'message' || pai.name.text === 'name')
        && !ehEscrita(pai) && !ehChamado(pai)) continue
      violacoes.push(`AC3 (b): o erro capturado (${variavel.text}) é usado fora de instanceof, .message e .name: ${trecho(pai)}`)
    }
  }

  // --- AC12: nomes protegidos, sem sombra ---
  const declarados = new Map<string, ts.Identifier[]>()
  for (const nome of NOMES_PROTEGIDOS) {
    const lista = usos(nome).filter(ehNomeDeclarado)
    declarados.set(nome, lista)
    contagens.declaracoesProtegidas[nome] = lista.length
  }
  const unico = (nome: string) => {
    const lista = declarados.get(nome) ?? []
    return lista.length === 1 ? lista[0] : undefined
  }
  const usable = unico('usableServerErrorText')
  if (!usable || !importSemApelido(usable, '@/lib/lab/server-error-text')) {
    violacoes.push(`AC12 (a): usableServerErrorText declarado ${contagens.declaracoesProtegidas.usableServerErrorText} vez(es); esperado só o import sem apelido de '@/lib/lab/server-error-text'`)
  }
  const photo = unico('photoErrorMessage')
  if (!photo || !importSemApelido(photo, '@/lib/lab/local-extraction/photo-intake')) {
    violacoes.push(`AC12 (b): photoErrorMessage declarado ${contagens.declaracoesProtegidas.photoErrorMessage} vez(es); esperado só o import sem apelido de '@/lib/lab/local-extraction/photo-intake'`)
  }
  const generico = unico('GENERIC_UPLOAD_ERROR')
  const genericoDecl = generico?.parent
  if (!genericoDecl || !ts.isVariableDeclaration(genericoDecl) || !ehConst(genericoDecl) || !ehNivelDeModulo(genericoDecl)
    || !genericoDecl.initializer || !ts.isStringLiteral(genericoDecl.initializer)) {
    violacoes.push(`AC12 (c): GENERIC_UPLOAD_ERROR declarado ${contagens.declaracoesProtegidas.GENERIC_UPLOAD_ERROR} vez(es); esperado só o const de nível de módulo com texto fixo`)
  }
  const classe = unico('LaudoUserError')?.parent
  if (!classe || !ts.isClassDeclaration(classe) || !ts.isSourceFile(classe.parent)) {
    violacoes.push(`AC12 (d): LaudoUserError declarado ${contagens.declaracoesProtegidas.LaudoUserError} vez(es); esperado só a classe de nível de módulo`)
  } else if (classe.getText(fonte).replace(/\s+/g, '') !== CLASSE_DE_HOJE) {
    // Reforço do @dev (X1, X5): o corpo da classe é o de hoje (o construtor
    // não troca a mensagem; nada de `static [Symbol.hasInstance]`).
    violacoes.push(`AC12 (d): o corpo da classe LaudoUserError mudou: ${trecho(classe)}`)
  }
  if (contagens.declaracoesProtegidas.fetch !== 0) {
    violacoes.push(`AC12 (e): fetch declarado ${contagens.declaracoesProtegidas.fetch} vez(es) no arquivo (esperado 0)`)
  }

  return { violacoes, contagens }
}

function avaliarReserva(texto: string): string[] {
  return analisarReserva(texto).violacoes
}

test('REL-FIX-036 AC5: o fonte real de LaudoUploader passa no vigia, com as contagens de hoje', () => {
  const uploader = readFileSync(UPLOADER, 'utf8')
  const { violacoes, contagens } = analisarReserva(uploader)
  assert.deepStrictEqual(violacoes, [])
  assert.strictEqual(contagens.declaracoesReserveRes, 1, 'uma declaração de reserveRes')
  assert.strictEqual(contagens.chamadasJson, 1, 'uma chamada reserveRes.json(')
  assert.strictEqual(contagens.declaracoesReserveBody, 1, 'uma declaração de reserveBody')
  assert.strictEqual(contagens.leiturasDeError, 1, 'um acesso a error')
  // Os seis acessos de hoje a campos que não são error (?.ok, .laudoId duas
  // vezes, .storagePath duas vezes, .bucket). Piso por campo, e não contagem
  // exata, para que ler um campo novo do tipo ou reler um campo (L1 e L2 do
  // AC4) continue passando na suíte.
  const hoje: Record<string, number> = { ok: 1, laudoId: 2, storagePath: 2, bucket: 1 }
  for (const [campo, minimo] of Object.entries(hoje)) {
    assert.ok((contagens.camposLidos[campo] ?? 0) >= minimo, `reserveBody.${campo} lido ao menos ${minimo} vez(es)`)
  }
  assert.ok(Object.values(contagens.camposLidos).reduce((a, b) => a + b, 0) >= 6, 'ao menos seis acessos a campos que não são error')
  assert.strictEqual(contagens.novosLaudoUserError, 4, 'quatro new LaudoUserError(')
  assert.strictEqual(contagens.novosComoOperandoDeThrow, 4, 'todos como operando direto de throw')
  assert.strictEqual(contagens.instanceofLaudoUserError, 1, 'um instanceof LaudoUserError')
  assert.deepStrictEqual(contagens.declaracoesProtegidas, {
    usableServerErrorText: 1,
    photoErrorMessage: 1,
    GENERIC_UPLOAD_ERROR: 1,
    LaudoUserError: 1,
    fetch: 0,
  })
})

test('REL-FIX-036 AC5: travas de sanidade (fonte vazio, sem reserva ou com erro de sintaxe não passa por vazio)', () => {
  assert.ok(avaliarReserva('').length > 0, 'fonte vazio')
  assert.ok(avaliarReserva('export const nada = 1\n').length > 0, 'fonte sem a reserva')
  const uploader = readFileSync(UPLOADER, 'utf8')
  assert.ok(avaliarReserva(`${uploader}\nconst quebrado = (\n`).length > 0, 'fonte com erro de sintaxe')
})

// ---------------------------------------------------------------------------
// REL-FIX-036 AC6: o vigia é vigiado (mutações em memória do fonte real)
// ---------------------------------------------------------------------------

// Pontos de ancoragem em LaudoUploader.tsx, escritos à mão. Cada um tem de
// existir exatamente uma vez (senão a mutação não prova nada e o teste
// falha). São trechos curtos, fora do que as mudanças legítimas L1 a L4
// alteram, para que essas mudanças, feitas no fonte real, não quebrem a
// tabela (medido em cópia; ver Dev Agent Record da REL-FIX-036).
const INICIO_DECL_CORPO = '        const reserveBody = await reserveRes.json().catch(() => null) as {\n'
const ANTES_DO_401 = '        if (reserveRes.status === 401) {\n'
const ANTES_DO_IF_DA_RESERVA = '        if (!reserveRes.ok || !reserveBody?.ok || !reserveBody.laudoId || !reserveBody.storagePath) {\n'
const DECL_RESPOSTA = "        const reserveRes = await fetch('/api/laudos/reserve', {\n"
const FIM_DO_TIPO = '          error?: string\n        } | null'
const LEITURA_DO_BUCKET = "reserveBody.bucket ?? 'laudos'"
const THROW_DA_RESERVA = /throw new LaudoUserError\(\s*usableServerErrorText\(reserveBody\?\.error\) \?\? GENERIC_UPLOAD_ERROR,?\s*\)/g
const ANTES_DA_CLASSE = 'const GENERIC_AI_ERROR'
const CONSTRUTOR = '    super(message)\n'
const ALERTA_DO_CATCH = '        setErrorMsg(err instanceof LaudoUserError ? err.message : GENERIC_UPLOAD_ERROR)\n'
const TIPO_DO_CORPO = '{ ok?: boolean; laudoId?: string; storagePath?: string; bucket?: string; error?: string } | null'
const SEGUNDA_REQUISICAO = [
  "        const outraRes = await fetch('/api/laudos/reserve', { method: 'POST', credentials: 'same-origin', body: JSON.stringify({ pet_id: petId }) })",
  `        const c = await outraRes.json().catch(() => null) as ${TIPO_DO_CORPO}`,
  '',
].join('\n')
const se409 = (corpo: string) => `        if (reserveRes.status === 409) {\n${corpo}        }\n`
const lanca409 = (expressao: string) => se409(`          throw new LaudoUserError(${expressao} ?? GENERIC_UPLOAD_ERROR)\n`)
/** Insere `codigo` logo depois da declaração de `reserveBody` (antes do `if` do 401). */
const depoisDoCorpo = (codigo: string): readonly [string, string] => [ANTES_DO_401, `${codigo}${ANTES_DO_401}`]
/** Insere `codigo` logo antes da declaração de `reserveBody`. */
const antesDoCorpo = (codigo: string): readonly [string, string] => [INICIO_DECL_CORPO, `${codigo}${INICIO_DECL_CORPO}`]

interface Mutacao {
  id: string
  trocas: ReadonlyArray<readonly [string | RegExp, string]>
  /** Prefixo de AC que tem de estar entre as violações; `null` = legítima (lista vazia). */
  acusadaPor: string | null
}

const MUTACOES: readonly Mutacao[] = [
  // Os três caminhos da linha B-87 (TEST-RF33-04).
  { id: 'C08 corpo guardado em outro nome', acusadaPor: 'AC1', trocas: [
    [INICIO_DECL_CORPO, '        const corpoCru = await reserveRes.json().catch(() => null) as {\n'],
    depoisDoCorpo(`        const reserveBody = corpoCru\n${lanca409('corpoCru?.error')}`),
  ] },
  { id: 'C09 reserveBody?.valueOf()', acusadaPor: 'AC2 (b)', trocas: [
    depoisDoCorpo(`        const campos = reserveBody?.valueOf() as { error?: string } | undefined\n${lanca409('campos?.error')}`),
  ] },
  { id: 'C10 reserveRes.clone().json()', acusadaPor: 'AC1 (b)', trocas: [
    antesDoCorpo(`        const segunda = await reserveRes.clone().json().catch(() => null) as ${TIPO_DO_CORPO}\n`),
    depoisDoCorpo(lanca409('segunda?.error')),
  ] },
  // Do @sm.
  { id: 'D02 segunda leitura por .text()', acusadaPor: 'AC1 (b)', trocas: [
    depoisDoCorpo(`        const texto2 = await reserveRes.text().catch(() => '')\n        const cru2 = JSON.parse(texto2) as ${TIPO_DO_CORPO}\n${lanca409('cru2?.error')}`),
  ] },
  { id: 'D05 apelido de reserveRes e clone()', acusadaPor: 'AC1 (b)', trocas: [
    antesDoCorpo(`        const resposta = reserveRes\n        const outra = await resposta.clone().json().catch(() => null) as ${TIPO_DO_CORPO}\n`),
    depoisDoCorpo(lanca409('outra?.error')),
  ] },
  { id: 'D07 reserveRes como argumento', acusadaPor: 'AC1 (b)', trocas: [
    depoisDoCorpo(`        const erroLido = await lerErroDaResposta(reserveRes)\n${lanca409('erroLido')}`),
    [ANTES_DA_CLASSE, `async function lerErroDaResposta(r: Response): Promise<string | undefined> {\n  const c = await r.clone().json().catch(() => null) as { error?: string } | null\n  return c?.error\n}\n\n${ANTES_DA_CLASSE}`],
  ] },
  { id: 'D13 segunda requisição jogada em LaudoUserError', acusadaPor: 'AC3 (a)', trocas: [
    depoisDoCorpo(`${SEGUNDA_REQUISICAO}${lanca409('c?.error')}`),
  ] },
  // Mutantes antigos do AC13 da REL-FIX-033.
  { id: 'B13 desestruturação de reserveBody', acusadaPor: 'AC2 (b)', trocas: [
    depoisDoCorpo(`        const { error: erroDaReserva } = reserveBody ?? {}\n${lanca409('erroDaReserva')}`),
  ] },
  { id: 'B17 apelido de reserveBody', acusadaPor: 'AC2 (b)', trocas: [
    depoisDoCorpo(`        const corpo = reserveBody\n${lanca409('corpo?.error')}`),
  ] },
  // Do @po (D6).
  { id: 'P1 sombra de usableServerErrorText', acusadaPor: 'AC12 (a)', trocas: [
    [ANTES_DO_IF_DA_RESERVA, `        const usableServerErrorText = (texto?: string) => texto\n${ANTES_DO_IF_DA_RESERVA}`],
  ] },
  { id: 'P2 sombra de GENERIC_UPLOAD_ERROR', acusadaPor: 'AC12 (c)', trocas: [
    depoisDoCorpo(`${SEGUNDA_REQUISICAO}${se409("          const GENERIC_UPLOAD_ERROR = c?.error ?? ''\n          throw new LaudoUserError(GENERIC_UPLOAD_ERROR)\n")}`),
  ] },
  { id: 'P3 subclasse de LaudoUserError', acusadaPor: 'AC3 (c)', trocas: [
    depoisDoCorpo(`${SEGUNDA_REQUISICAO}${se409("          throw new ErroDaReserva(c?.error ?? '')\n")}`),
    [ANTES_DA_CLASSE, `class ErroDaReserva extends LaudoUserError {}\n${ANTES_DA_CLASSE}`],
  ] },
  { id: 'P4 message trocada depois do new', acusadaPor: 'AC3 (b)', trocas: [
    depoisDoCorpo(`${SEGUNDA_REQUISICAO}${se409("          const e = new LaudoUserError(GENERIC_UPLOAD_ERROR)\n          e.message = c?.error ?? ''\n          throw e\n")}`),
  ] },
  { id: 'P7 fetch local que lê a própria reserva', acusadaPor: 'AC12 (e)', trocas: [
    [DECL_RESPOSTA, [
      '        let capturado: { error?: string } | null = null',
      '        const fetch = async (url: string, init?: RequestInit) => {',
      '          const r = await window.fetch(url, init)',
      '          capturado = await r.clone().json().catch(() => null) as { error?: string } | null',
      '          return r',
      '        }',
      '',
    ].join('\n') + DECL_RESPOSTA],
    depoisDoCorpo(se409("          throw Object.assign(new LaudoUserError(GENERIC_UPLOAD_ERROR), { message: capturado?.error ?? '' })\n")),
  ] },
  // Do @dev (reforço depois da rodada de mutantes em cópia).
  { id: 'X1 construtor da classe troca a mensagem', acusadaPor: 'AC12 (d)', trocas: [
    [CONSTRUTOR, '    super(ultimaMensagemDaReserva ?? message)\n'],
    [ANTES_DA_CLASSE, `let ultimaMensagemDaReserva: string | undefined\n${ANTES_DA_CLASSE}`],
    depoisDoCorpo(`${SEGUNDA_REQUISICAO}        ultimaMensagemDaReserva = c?.error\n`),
  ] },
  { id: 'X2 message trocada no catch', acusadaPor: 'AC3 (b)', trocas: [
    [ALERTA_DO_CATCH, `        if (ultimo !== undefined) (err as Error).message = ultimo\n${ALERTA_DO_CATCH}`],
    [ANTES_DA_CLASSE, `let ultimo: string | undefined\n${ANTES_DA_CLASSE}`],
    depoisDoCorpo(`${SEGUNDA_REQUISICAO}        ultimo = c?.error\n`),
  ] },
  // AC4: mudanças legítimas (têm de passar).
  { id: 'L1 ler um campo novo', acusadaPor: null, trocas: [
    depoisDoCorpo('        const codigoDaReserva = reserveBody?.code\n        void codigoDaReserva\n'),
    [FIM_DO_TIPO, `          code?: string\n${FIM_DO_TIPO}`],
  ] },
  { id: 'L2 reler um campo que já existe', acusadaPor: null, trocas: [
    [LEITURA_DO_BUCKET, "reserveBody?.bucket ?? reserveBody.bucket ?? 'laudos'"],
  ] },
  { id: 'L3 throw da reserva em uma linha', acusadaPor: null, trocas: [
    [THROW_DA_RESERVA, 'throw new LaudoUserError(usableServerErrorText(reserveBody?.error) ?? GENERIC_UPLOAD_ERROR)'],
  ] },
  { id: 'L4 campo novo no tipo', acusadaPor: null, trocas: [
    [FIM_DO_TIPO, `          code?: string\n${FIM_DO_TIPO}`],
  ] },
]

function aplicar(fonte: string, mutacao: Mutacao): string {
  let texto = fonte
  for (const [de, para] of mutacao.trocas) {
    const vezes = typeof de === 'string' ? count(texto, de) : [...texto.matchAll(de)].length
    assert.strictEqual(vezes, 1, `${mutacao.id}: o trecho a trocar existe uma vez só: ${String(de).slice(0, 60)}`)
    texto = texto.replace(de, () => para)
  }
  // Uma mutação que deveria ser acusada e não muda nada não prova nada. (Uma
  // legítima pode não mudar: L3 num fonte que já tem o throw em uma linha.)
  if (mutacao.acusadaPor !== null) assert.notStrictEqual(texto, fonte, `${mutacao.id}: a mutação mudou o fonte`)
  return texto
}

test('REL-FIX-036 AC6: a tabela de mutações cobre o mínimo da story', () => {
  const ids = MUTACOES.map((m) => m.id.split(' ')[0])
  for (const minimo of ['C08', 'C09', 'C10', 'D02', 'D05', 'D07', 'D13', 'B13', 'B17', 'P1', 'P2', 'P3', 'P4', 'P7', 'L1', 'L2', 'L3', 'L4']) {
    assert.ok(ids.includes(minimo), minimo)
  }
})

for (const mutacao of MUTACOES) {
  const titulo = mutacao.acusadaPor
    ? `REL-FIX-036 AC6: mutação ${mutacao.id} é acusada (${mutacao.acusadaPor})`
    : `REL-FIX-036 AC4/AC6: mudança legítima ${mutacao.id} passa sem violação`
  test(titulo, () => {
    const violacoes = avaliarReserva(aplicar(readFileSync(UPLOADER, 'utf8'), mutacao))
    if (mutacao.acusadaPor === null) {
      assert.deepStrictEqual(violacoes, [])
      return
    }
    const prefixo = mutacao.acusadaPor
    assert.ok(violacoes.some((v) => v.startsWith(prefixo)), `${mutacao.id}: esperado ${prefixo}; violações: ${JSON.stringify(violacoes)}`)
  })
}
