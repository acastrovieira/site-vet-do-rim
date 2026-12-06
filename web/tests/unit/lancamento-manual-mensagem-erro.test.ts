// LAB-FIX-006 (B-16): mensagem do lançamento manual quando o resultado é
// ambíguo. Só o código `LOOKUP_FAILED` (503 antes de qualquer gravação) troca
// o texto de dúvida por "nada foi salvo nesta tentativa"; todos os outros casos
// ambíguos mantêm o texto atual. Os dois textos estão escritos à mão aqui, de
// propósito: o oráculo não é importado do código (lição do TEST-005, LAB-FIX-003).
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
import { manualExamAmbiguousMessage } from '../../src/lib/lab/manual-entry-input.ts'

const NOVA = 'Nada foi salvo nesta tentativa: o sistema não conseguiu consultar o cadastro agora. Os valores continuam no formulário. Envie de novo: o mesmo lançamento não será duplicado.'
const ATUAL = 'Não foi possível confirmar o salvamento. Envie de novo: o mesmo lançamento não será duplicado.'

const testsUnitDir = dirname(fileURLToPath(import.meta.url))

// ---------------------------------------------------------------------------
// AC2: tabela código → mensagem (10 linhas da story)
// ---------------------------------------------------------------------------

const table: Array<{ row: number; input: ClientMutationResult; expected: string }> = [
  { row: 1, input: { ok: false, code: 'LOOKUP_FAILED', status: 503 }, expected: NOVA },
  { row: 2, input: { ok: false, code: 'SAVE_FAILED', status: 503 }, expected: ATUAL },
  { row: 3, input: { ok: false, code: 'INTERNAL', status: 500 }, expected: ATUAL },
  { row: 4, input: { ok: false, code: 'TIMEOUT' }, expected: ATUAL },
  { row: 5, input: { ok: false, code: 'NETWORK' }, expected: ATUAL },
  { row: 6, input: { ok: false, code: 'INVALID_RESPONSE', status: 503 }, expected: ATUAL },
  { row: 7, input: { ok: false, code: 'INVALID_RESPONSE', status: 201 }, expected: ATUAL },
  { row: 8, input: { ok: false, code: 'AUTHORIZATION_UNAVAILABLE', status: 503 }, expected: ATUAL },
  { row: 9, input: { ok: false, code: 'RATE_LIMIT_UNAVAILABLE', status: 503 }, expected: ATUAL },
  { row: 10, input: { ok: false, code: 'REQUEST_FAILED', status: 503 }, expected: ATUAL },
  // TEST-LF6-01 (gate do @qa): só a igualdade exata do código troca o texto.
  { row: 11, input: { ok: false, code: 'lookup_failed', status: 503 }, expected: ATUAL },
  { row: 12, input: { ok: false, code: 'LOOKUP_FAILED_PARTIAL', status: 503 }, expected: ATUAL },
  { row: 13, input: { ok: false, code: 'LOOKUP', status: 503 }, expected: ATUAL },
]

for (const { row, input, expected } of table) {
  test(`LAB-FIX-006 AC2 linha ${row}: ${input.code} ${input.status ?? 'sem status'} → ${expected === NOVA ? 'texto novo' : 'texto atual'}`, () => {
    assert.strictEqual(manualExamAmbiguousMessage(input), expected)
  })
}

test('LAB-FIX-006 AC1: decide só pelo código, não pelo texto do servidor', () => {
  // Texto do servidor do pet (sem "Nada foi salvo") continua com o texto novo.
  assert.strictEqual(
    manualExamAmbiguousMessage({ ok: false, code: 'LOOKUP_FAILED', status: 503, error: 'Nao foi possivel verificar o paciente' }),
    NOVA,
  )
  // Outro código com texto do servidor dizendo "Nada foi salvo" continua com o texto atual.
  assert.strictEqual(
    manualExamAmbiguousMessage({ ok: false, code: 'SAVE_FAILED', status: 503, error: 'Nada foi salvo: tente salvar de novo.' }),
    ATUAL,
  )
})

// ---------------------------------------------------------------------------
// AC4: cadeia real com o cliente HTTP (sem DOM)
// ---------------------------------------------------------------------------

const URL_MANUAL = '/api/lab/pacientes/00000000-0000-4000-8000-0000000000a1/exames-manuais'
const PAYLOAD = { idempotencyKey: '00000000-0000-4000-8000-0000000000b1' }

function jsonResponse(body: unknown, status: number) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function fetcherReturning(response: Response) {
  return (async () => response) as typeof fetch
}

/** Mesma escolha que o `ManualExamForm.tsx` faz no ramo de erro. */
function finalMessage(result: ClientMutationResult) {
  assert.equal(result.ok, false)
  return isMutationOutcomeAmbiguous(result) ? manualExamAmbiguousMessage(result) : result.error
}

test('LAB-FIX-006 AC4: 503 LOOKUP_FAILED do paciente (texto do servidor sem acento) → texto novo', async () => {
  const result = await requestJsonMutation(URL_MANUAL, PAYLOAD, {
    fetcher: fetcherReturning(jsonResponse({ ok: false, error: 'Nao foi possivel verificar o paciente', code: 'LOOKUP_FAILED' }, 503)),
  })
  assert.strictEqual(finalMessage(result), NOVA)
})

test('LAB-FIX-006 AC4: 503 LOOKUP_FAILED do tutor → texto novo', async () => {
  const result = await requestJsonMutation(URL_MANUAL, PAYLOAD, {
    fetcher: fetcherReturning(jsonResponse({
      ok: false,
      error: 'Não foi possível consultar o cadastro do tutor. Nada foi salvo: tente salvar de novo.',
      code: 'LOOKUP_FAILED',
    }, 503)),
  })
  assert.strictEqual(finalMessage(result), NOVA)
})

test('LAB-FIX-006 AC4: 503 SAVE_FAILED → texto atual', async () => {
  const result = await requestJsonMutation(URL_MANUAL, PAYLOAD, {
    fetcher: fetcherReturning(jsonResponse({ ok: false, error: 'Falha ao salvar', code: 'SAVE_FAILED' }, 503)),
  })
  assert.strictEqual(finalMessage(result), ATUAL)
})

test('LAB-FIX-006 AC4: tempo esgotado (AbortError) → texto atual', async () => {
  const fetcher = ((_url: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => {
      const error = new Error('aborted')
      error.name = 'AbortError'
      reject(error)
    })
  })) as typeof fetch
  const result = await requestJsonMutation(URL_MANUAL, PAYLOAD, { fetcher, timeoutMs: 5 })
  assert.equal(result.code, 'TIMEOUT')
  assert.strictEqual(finalMessage(result), ATUAL)
})

test('LAB-FIX-006 AC4: rede fora (TypeError) → texto atual', async () => {
  const fetcher = (async () => {
    throw new TypeError('fetch failed')
  }) as typeof fetch
  const result = await requestJsonMutation(URL_MANUAL, PAYLOAD, { fetcher })
  assert.equal(result.code, 'NETWORK')
  assert.strictEqual(finalMessage(result), ATUAL)
})

test('LAB-FIX-006 AC4: 503 com corpo não JSON (INVALID_RESPONSE) → texto atual', async () => {
  const result = await requestJsonMutation(URL_MANUAL, PAYLOAD, {
    fetcher: fetcherReturning(new Response('<html>Service Unavailable</html>', { status: 503, headers: { 'Content-Type': 'text/html' } })),
  })
  assert.equal(result.code, 'INVALID_RESPONSE')
  assert.strictEqual(finalMessage(result), ATUAL)
})

test('LAB-FIX-006 AC4: 409 IDEMPOTENCY_CONFLICT (não ambíguo) → texto do servidor', async () => {
  const serverText = 'Esta chave já foi usada com outro conteúdo.'
  const result = await requestJsonMutation(URL_MANUAL, PAYLOAD, {
    fetcher: fetcherReturning(jsonResponse({ ok: false, error: serverText, code: 'IDEMPOTENCY_CONFLICT' }, 409)),
  })
  assert.strictEqual(finalMessage(result), serverText)
})

// ---------------------------------------------------------------------------
// AC3: guardrail de fonte do componente (sem DOM)
// ---------------------------------------------------------------------------

test('LAB-FIX-006 AC3: o formulário usa manualExamAmbiguousMessage só no ramo ambíguo e não tem a frase inline', () => {
  const form = readFileSync(resolve(testsUnitDir, '../../src/components/lab/ManualExamForm.tsx'), 'utf8')
  const start = form.indexOf('async function handleSubmit(')
  assert.ok(start > 0, 'handleSubmit encontrado')
  const handler = form.slice(start, form.indexOf('\n  return (', start))

  assert.match(
    form,
    /import \{[^}]*\bmanualExamAmbiguousMessage\b[^}]*\} from '@\/lib\/lab\/manual-entry-input'/,
    'import da função pelo módulo do lançamento manual',
  )
  assert.match(
    handler,
    /isMutationOutcomeAmbiguous\(result\)\s*\?\s*manualExamAmbiguousMessage\(result\)\s*:\s*result\.error \?\? 'Não foi possível salvar o lançamento manual\.'/,
    'ramo ambíguo usa a função; ramo não ambíguo mostra o texto do servidor',
  )
  assert.equal([...handler.matchAll(/manualExamAmbiguousMessage\(/g)].length, 1, 'a função é chamada uma única vez')
  assert.doesNotMatch(form, /confirmar o salvamento/)
  assert.doesNotMatch(form, /Nada foi salvo/)
})
