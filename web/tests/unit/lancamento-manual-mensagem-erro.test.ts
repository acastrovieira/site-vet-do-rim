// LAB-FIX-006 (B-16) e LAB-FIX-013 (B-38): mensagem do lançamento manual quando
// o resultado é ambíguo. Só três códigos, respondidos antes de qualquer gravação,
// trocam o texto de dúvida por "nada foi salvo nesta tentativa", cada um com o
// seu texto: `LOOKUP_FAILED` (B-16), `AUTHORIZATION_UNAVAILABLE` e
// `RATE_LIMIT_UNAVAILABLE` (B-38); todos os outros casos ambíguos mantêm o texto
// atual. Os textos estão escritos à mão aqui, de propósito: o oráculo não é
// importado do código (lição do TEST-005, LAB-FIX-003).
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
// LAB-FIX-013 (B-38), AC1: literais finais do @po, caractere por caractere.
const AUTORIZACAO = 'Nada foi salvo nesta tentativa: o sistema não conseguiu confirmar sua permissão agora. Os valores continuam no formulário. Aguarde um pouco e envie de novo: o mesmo lançamento não será duplicado.'
const COTA = 'Nada foi salvo nesta tentativa: o sistema não conseguiu verificar o limite de lançamentos agora. Os valores continuam no formulário. Aguarde um pouco e envie de novo: o mesmo lançamento não será duplicado.'

function label(expected: string) {
  if (expected === NOVA) return 'texto novo'
  if (expected === AUTORIZACAO) return 'texto da autorização indisponível'
  if (expected === COTA) return 'texto da cota indisponível'
  return 'texto atual'
}

const testsUnitDir = dirname(fileURLToPath(import.meta.url))

// ---------------------------------------------------------------------------
// AC2: tabela código → mensagem (10 linhas da story LAB-FIX-006, 3 do gate
// TEST-LF6-01, 6 da LAB-FIX-013 e 5 do gate TEST-LF13-03; as linhas 8 e 9
// passaram a esperar o texto próprio na LAB-FIX-013, AC3)
// ---------------------------------------------------------------------------

const table: Array<{ row: number; input: ClientMutationResult; expected: string }> = [
  { row: 1, input: { ok: false, code: 'LOOKUP_FAILED', status: 503 }, expected: NOVA },
  { row: 2, input: { ok: false, code: 'SAVE_FAILED', status: 503 }, expected: ATUAL },
  { row: 3, input: { ok: false, code: 'INTERNAL', status: 500 }, expected: ATUAL },
  { row: 4, input: { ok: false, code: 'TIMEOUT' }, expected: ATUAL },
  { row: 5, input: { ok: false, code: 'NETWORK' }, expected: ATUAL },
  { row: 6, input: { ok: false, code: 'INVALID_RESPONSE', status: 503 }, expected: ATUAL },
  { row: 7, input: { ok: false, code: 'INVALID_RESPONSE', status: 201 }, expected: ATUAL },
  { row: 8, input: { ok: false, code: 'AUTHORIZATION_UNAVAILABLE', status: 503 }, expected: AUTORIZACAO },
  { row: 9, input: { ok: false, code: 'RATE_LIMIT_UNAVAILABLE', status: 503 }, expected: COTA },
  { row: 10, input: { ok: false, code: 'REQUEST_FAILED', status: 503 }, expected: ATUAL },
  // TEST-LF6-01 (gate do @qa): só a igualdade exata do código troca o texto.
  { row: 11, input: { ok: false, code: 'lookup_failed', status: 503 }, expected: ATUAL },
  { row: 12, input: { ok: false, code: 'LOOKUP_FAILED_PARTIAL', status: 503 }, expected: ATUAL },
  { row: 13, input: { ok: false, code: 'LOOKUP', status: 503 }, expected: ATUAL },
  // LAB-FIX-013, AC2: igualdade exata também para os dois códigos novos.
  { row: 14, input: { ok: false, code: 'authorization_unavailable', status: 503 }, expected: ATUAL },
  { row: 15, input: { ok: false, code: 'rate_limit_unavailable', status: 503 }, expected: ATUAL },
  { row: 16, input: { ok: false, code: 'AUTHORIZATION_UNAVAILABLE_X', status: 503 }, expected: ATUAL },
  { row: 17, input: { ok: false, code: 'RATE_LIMIT_UNAVAILABLE_X', status: 503 }, expected: ATUAL },
  { row: 18, input: { ok: false, code: 'AUTHORIZATION', status: 503 }, expected: ATUAL },
  { row: 19, input: { ok: false, code: 'RATE_LIMIT', status: 503 }, expected: ATUAL },
  // Gate da LAB-FIX-013, TEST-LF13-03: espaço em volta do código não é o código.
  { row: 20, input: { ok: false, code: ' AUTHORIZATION_UNAVAILABLE', status: 503 }, expected: ATUAL },
  { row: 21, input: { ok: false, code: 'AUTHORIZATION_UNAVAILABLE ', status: 503 }, expected: ATUAL },
  { row: 22, input: { ok: false, code: 'RATE_LIMIT_UNAVAILABLE ', status: 503 }, expected: ATUAL },
  { row: 23, input: { ok: false, code: ' RATE_LIMIT_UNAVAILABLE', status: 503 }, expected: ATUAL },
  { row: 24, input: { ok: false, code: ' LOOKUP_FAILED ', status: 503 }, expected: ATUAL },
]

for (const { row, input, expected } of table) {
  test(`LAB-FIX-006 AC2 linha ${row}: ${input.code} ${input.status ?? 'sem status'} → ${label(expected)}`, () => {
    assert.strictEqual(manualExamAmbiguousMessage(input), expected)
  })
}

test('LAB-FIX-006 AC1: decide só pelo código, não pelo texto do servidor', () => {
  // Texto do servidor do pet (sem "Nada foi salvo") continua com o texto novo.
  assert.strictEqual(
    manualExamAmbiguousMessage({ ok: false, code: 'LOOKUP_FAILED', status: 503, error: 'Não foi possível verificar o paciente' }),
    NOVA,
  )
  // Outro código com texto do servidor dizendo "Nada foi salvo" continua com o texto atual.
  assert.strictEqual(
    manualExamAmbiguousMessage({ ok: false, code: 'SAVE_FAILED', status: 503, error: 'Nada foi salvo nesta tentativa: tente salvar de novo.' }),
    ATUAL,
  )
})

test('LAB-FIX-013 AC1: texto próprio por código, diferente entre si, do texto da B-16 e do texto de dúvida', () => {
  assert.strictEqual(manualExamAmbiguousMessage({ ok: false, code: 'AUTHORIZATION_UNAVAILABLE', status: 503 }), AUTORIZACAO)
  assert.strictEqual(manualExamAmbiguousMessage({ ok: false, code: 'RATE_LIMIT_UNAVAILABLE', status: 503 }), COTA)
  assert.notStrictEqual(AUTORIZACAO, COTA)
  for (const novo of [AUTORIZACAO, COTA]) {
    assert.notStrictEqual(novo, NOVA)
    assert.notStrictEqual(novo, ATUAL)
  }
})

test('LAB-FIX-013 AC2: decide só pelo código, não pelo status nem pelo texto do servidor', () => {
  for (const [code, expected] of [['AUTHORIZATION_UNAVAILABLE', AUTORIZACAO], ['RATE_LIMIT_UNAVAILABLE', COTA]] as const) {
    // Mesmo código com status 500 ou sem status: mesmo texto.
    assert.strictEqual(manualExamAmbiguousMessage({ ok: false, code, status: 500 }), expected, `${code} 500`)
    assert.strictEqual(manualExamAmbiguousMessage({ ok: false, code }), expected, `${code} sem status`)
    // Mesmo código com outro texto do servidor: mesmo texto.
    for (const error of ['Não foi possível validar a autorização', 'Não foi possível validar o limite de lançamento.']) {
      assert.strictEqual(manualExamAmbiguousMessage({ ok: false, code, status: 503, error }), expected, `${code} ${error}`)
    }
  }
  // Outro código com texto do servidor que fala em autorização, limite ou "Nada foi salvo": texto de dúvida.
  for (const code of ['SAVE_FAILED', 'INTERNAL']) {
    for (const error of ['Não foi possível validar a autorização', 'Não foi possível validar o limite de lançamento.', 'Nada foi salvo nesta tentativa: tente salvar de novo.']) {
      assert.strictEqual(manualExamAmbiguousMessage({ ok: false, code, status: code === 'INTERNAL' ? 500 : 503, error }), ATUAL, `${code} ${error}`)
    }
  }
  // 429 não é ambíguo e não chega à função pelo formulário; chamada direta: texto de dúvida.
  assert.strictEqual(manualExamAmbiguousMessage({ ok: false, code: 'RATE_LIMITED', status: 429 }), ATUAL)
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

test('LAB-FIX-006 AC4: 503 LOOKUP_FAILED do paciente (texto do servidor) → texto novo', async () => {
  const result = await requestJsonMutation(URL_MANUAL, PAYLOAD, {
    fetcher: fetcherReturning(jsonResponse({ ok: false, error: 'Não foi possível verificar o paciente', code: 'LOOKUP_FAILED' }, 503)),
  })
  assert.strictEqual(finalMessage(result), NOVA)
})

test('LAB-FIX-006 AC4: 503 LOOKUP_FAILED do tutor → texto novo', async () => {
  const result = await requestJsonMutation(URL_MANUAL, PAYLOAD, {
    fetcher: fetcherReturning(jsonResponse({
      ok: false,
      error: 'Não foi possível consultar o cadastro do tutor. Nada foi salvo nesta tentativa: tente salvar de novo.',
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

test('LAB-FIX-013 AC4: 503 AUTHORIZATION_UNAVAILABLE (texto do servidor com acento) → texto da autorização indisponível', async () => {
  const result = await requestJsonMutation(URL_MANUAL, PAYLOAD, {
    fetcher: fetcherReturning(jsonResponse({ ok: false, error: 'Não foi possível validar a autorização', code: 'AUTHORIZATION_UNAVAILABLE' }, 503)),
  })
  assert.strictEqual(finalMessage(result), AUTORIZACAO)
})

test('LAB-FIX-013 AC4: 503 RATE_LIMIT_UNAVAILABLE → texto da cota indisponível', async () => {
  const result = await requestJsonMutation(URL_MANUAL, PAYLOAD, {
    fetcher: fetcherReturning(jsonResponse({ ok: false, error: 'Não foi possível validar o limite de lançamento.', code: 'RATE_LIMIT_UNAVAILABLE' }, 503)),
  })
  assert.strictEqual(finalMessage(result), COTA)
})

test('LAB-FIX-013 AC4: 500 INTERNAL → texto atual', async () => {
  const result = await requestJsonMutation(URL_MANUAL, PAYLOAD, {
    fetcher: fetcherReturning(jsonResponse({ ok: false, error: 'Erro interno', code: 'INTERNAL' }, 500)),
  })
  assert.strictEqual(finalMessage(result), ATUAL)
})

for (const status of [503, 502]) {
  test(`LAB-FIX-013 AC4: ${status} JSON sem code (REQUEST_FAILED, proxy ou CDN) → texto atual`, async () => {
    const result = await requestJsonMutation(URL_MANUAL, PAYLOAD, {
      fetcher: fetcherReturning(jsonResponse({ ok: false, error: 'Servico indisponivel' }, status)),
    })
    assert.equal(result.code, 'REQUEST_FAILED')
    assert.equal(result.status, status)
    assert.strictEqual(finalMessage(result), ATUAL)
  })
}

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

test('LAB-FIX-013 (gate TEST-LF13-02): o formulário não troca a chave de idempotência depois de falha', () => {
  // Os textos "o mesmo lançamento não será duplicado" dependem de o reenvio usar a
  // mesma chave: nem o ramo de erro nem o catch do envio podem chamar submitter.reset().
  const form = readFileSync(resolve(testsUnitDir, '../../src/components/lab/ManualExamForm.tsx'), 'utf8')
  const start = form.indexOf('async function handleSubmit(')
  assert.ok(start > 0, 'handleSubmit encontrado')
  const handler = form.slice(start, form.indexOf('\n  return (', start))
  const errorBranch = handler.indexOf('if (!result.ok) {')
  const errorReturn = handler.indexOf('return\n', errorBranch)
  const success = handler.indexOf('resetForm()', errorReturn)
  const catchStart = handler.indexOf('} catch (error) {')
  assert.ok(errorBranch > 0 && errorReturn > errorBranch, 'ramo de erro com return')
  assert.ok(success > errorReturn, 'caminho de sucesso depois do ramo de erro')
  assert.ok(catchStart > success, 'catch do envio encontrado')
  const reset = /\bsubmitter\.reset\(|\.reset\(\)/
  assert.doesNotMatch(handler.slice(0, success), reset, 'nova chave antes do sucesso confirmado')
  assert.doesNotMatch(handler.slice(catchStart), reset, 'nova chave no catch do envio')
})
