// REL-FIX-046 (B-55): cadastro de tutor e de paciente, e inativar paciente.
// Um 503 `AUTHORIZATION_UNAVAILABLE` é recusado pelas rotas antes de gravar,
// então a tela diz que nada foi salvo nesta tentativa e não trava o formulário.
// Os demais resultados ambíguos continuam em "Confirmação pendente" com trava.
//
// REL-FIX-063 (B-101): o 503 `RATE_LIMIT_UNAVAILABLE` também é recusado pelas
// três rotas antes de gravar. Entra no mesmo predicado, com texto próprio
// (mensagem decidida pelo dono em 2026-12-08, título da D1 do `@po`), e também
// não trava o formulário. Pontos da REL-FIX-046 editados por esta story (AC7):
// AC2 (comportamento e guardrail de fonte) e AC3 (o caso da cota saiu do
// "pendente" e foi para o AC1 da REL-FIX-063).
//
// Literais escritos à mão, nunca importados do código de produção (lição da
// TEST-005). Dados sintéticos, sem PII.
//
// Limite declarado: a trava dos componentes é provada por guardrail de fonte
// (forma exata da condição); não há teste de DOM. A conferência visual fica
// com o dono (AC12).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

import * as clientMutation from '../../src/lib/client-mutation.ts'
import {
  getMutationErrorCopy,
  isMutationOutcomeAmbiguous,
  requestJsonMutation,
  type ClientMutationResult,
} from '../../src/lib/client-mutation.ts'

// Acesso pelo namespace para que o arquivo carregue (e os controles rodem)
// mesmo antes de o predicado existir; a ausência derruba os testes que o usam.
const refusedBeforeWrite = (clientMutation as unknown as {
  isMutationRefusedBeforeWrite?: (result: ClientMutationResult) => boolean
}).isMutationRefusedBeforeWrite

function refused(result: ClientMutationResult): boolean {
  assert.equal(typeof refusedBeforeWrite, 'function', 'isMutationRefusedBeforeWrite precisa ser exportada')
  return refusedBeforeWrite!(result)
}

const webRoot = resolve(import.meta.dirname, '../..')
const read = (path: string) => readFileSync(resolve(webRoot, path), 'utf8')

const TITULO_PENDENTE = 'Confirmação pendente'
const MENSAGEM_PENDENTE = {
  tutor: 'Não foi possível confirmar se o cadastro foi concluído. Confira a lista de tutores antes de iniciar outra tentativa.',
  paciente: 'Não foi possível confirmar se o cadastro foi concluído. Confira a lista de pacientes antes de iniciar outra tentativa.',
} as const
const ERRO_DA_ROTA = 'Não foi possível validar a autorização'
const ENTIDADES = ['tutor', 'paciente'] as const

function respostaFalsa(status: number, body: unknown): typeof fetch {
  return (async () => new Response(
    typeof body === 'string' ? body : JSON.stringify(body),
    { status, headers: { 'Content-Type': 'application/json' } },
  )) as typeof fetch
}

function assertTextoNovo(result: ClientMutationResult, entidade: 'tutor' | 'paciente', rotulo: string) {
  const copy = getMutationErrorCopy(result, entidade)
  assert.strictEqual(copy.title, 'Autorização temporariamente indisponível', `${rotulo} (${entidade}): título`)
  assert.strictEqual(
    copy.message,
    'Nada foi salvo nesta tentativa: sua permissão não pôde ser confirmada agora. Os dados preenchidos continuam na tela. Aguarde um pouco e tente de novo.',
    `${rotulo} (${entidade}): mensagem`,
  )
}

function assertPendente(result: ClientMutationResult, rotulo: string) {
  for (const entidade of ENTIDADES) {
    const copy = getMutationErrorCopy(result, entidade)
    assert.strictEqual(copy.title, TITULO_PENDENTE, `${rotulo} (${entidade}): título`)
    assert.strictEqual(copy.message, MENSAGEM_PENDENTE[entidade], `${rotulo} (${entidade}): mensagem`)
  }
}

test('REL-FIX-046 AC1: 503 AUTHORIZATION_UNAVAILABLE pela cadeia real dá o texto próprio para tutor e paciente', async () => {
  const result = await requestJsonMutation('/api/tutores', {}, {
    fetcher: respostaFalsa(503, { ok: false, error: ERRO_DA_ROTA, code: 'AUTHORIZATION_UNAVAILABLE' }),
  })
  assert.equal(result.ok, false)
  assert.equal(result.status, 503)
  assert.equal(result.code, 'AUTHORIZATION_UNAVAILABLE')

  for (const entidade of ENTIDADES) {
    assertTextoNovo(result, entidade, 'AC1 503')
    const copy = getMutationErrorCopy(result, entidade)
    assert.doesNotMatch(copy.message, /duplicad/i)
    assert.doesNotMatch(copy.message, /Confira a lista/i)
    assert.doesNotMatch(copy.message, /cadastro/i)
  }
})

test('REL-FIX-046 AC2: decide só pelo código exato, com qualquer status e qualquer error', async () => {
  for (const status of [503, 500, 502]) {
    for (const error of ['', undefined, 'qualquer texto', ERRO_DA_ROTA]) {
      const body = { ok: false, code: 'AUTHORIZATION_UNAVAILABLE', ...(error === undefined ? {} : { error }) }
      const result = await requestJsonMutation('/api/pets', {}, { fetcher: respostaFalsa(status, body) })
      for (const entidade of ENTIDADES) {
        assertTextoNovo(result, entidade, `AC2 ${status} error=${JSON.stringify(error)}`)
      }
      assert.strictEqual(refused(result), true, `AC2 ${status}`)
    }
  }

  const semStatus: ClientMutationResult = { ok: false, code: 'AUTHORIZATION_UNAVAILABLE' }
  for (const entidade of ENTIDADES) assertTextoNovo(semStatus, entidade, 'AC2 sem status')
  assert.strictEqual(refused(semStatus), true)

  for (const code of [
    'authorization_unavailable',
    'AUTHORIZATION_UNAVAILABLE_X',
    'X_AUTHORIZATION_UNAVAILABLE',
    'AUTHORIZATION',
    'SAVE_FAILED',
    'INTERNAL',
    'DATABASE',
    'FORBIDDEN',
    'UNAUTHENTICATED',
  ]) {
    assert.strictEqual(refused({ ok: false, code, status: 503, error: ERRO_DA_ROTA }), false, code)
    assert.strictEqual(refused({ ok: false, code }), false, `${code} sem status`)
  }

  assert.strictEqual(refused({ ok: true, code: 'AUTHORIZATION_UNAVAILABLE', status: 503 }), false)
  assert.strictEqual(refused({ ok: true, code: 'AUTHORIZATION_UNAVAILABLE' }), false)

  // REL-FIX-063 (AC7): a cota saiu da lista de falsos e passou à de verdadeiros.
  assert.strictEqual(refused({ ok: false, code: 'RATE_LIMIT_UNAVAILABLE', status: 503, error: ERRO_DA_ROTA }), true)
  assert.strictEqual(refused({ ok: false, code: 'RATE_LIMIT_UNAVAILABLE' }), true, 'RATE_LIMIT_UNAVAILABLE sem status')
})

test('REL-FIX-046 AC2 (REL-FIX-063 AC2): literais de código contados em client-mutation.ts e predicado na forma exata', () => {
  const fonte = read('src/lib/client-mutation.ts')
  // Contagem exata do literal entre aspas simples; o comentário cita os códigos
  // entre crases, que não contam. Cota: predicado e escolha do texto.
  assert.strictEqual((fonte.match(/'AUTHORIZATION_UNAVAILABLE'/g) ?? []).length, 1)
  assert.strictEqual((fonte.match(/'RATE_LIMIT_UNAVAILABLE'/g) ?? []).length, 2)
  assert.match(
    fonte,
    /export function isMutationRefusedBeforeWrite\(result: ClientMutationResult\): boolean \{\s*return !result\.ok\s*&&\s*\(\s*result\.code === 'AUTHORIZATION_UNAVAILABLE'\s*\|\|\s*result\.code === 'RATE_LIMIT_UNAVAILABLE'\s*\)\s*\}/,
  )
})

test('REL-FIX-046 AC3: os outros resultados ambíguos mantêm "Confirmação pendente" (controle)', async () => {
  // REL-FIX-063 (AC7): o caso 503 RATE_LIMIT_UNAVAILABLE saiu desta lista e foi
  // para o AC1 da REL-FIX-063, com a mesma entrada.
  const casos: Array<[string, () => Promise<ClientMutationResult>, string]> = [
    ['500 DATABASE', () => requestJsonMutation('/x', {}, {
      fetcher: respostaFalsa(500, { ok: false, error: ERRO_DA_ROTA, code: 'DATABASE' }),
    }), 'DATABASE'],
    ['500 INTERNAL', () => requestJsonMutation('/x', {}, {
      fetcher: respostaFalsa(500, { ok: false, code: 'INTERNAL' }),
    }), 'INTERNAL'],
    ['503 corpo HTML', () => requestJsonMutation('/x', {}, {
      fetcher: respostaFalsa(503, '<html>indisponível</html>'),
    }), 'INVALID_RESPONSE'],
    ['503 JSON sem code', () => requestJsonMutation('/x', {}, {
      fetcher: respostaFalsa(503, { ok: false }),
    }), 'REQUEST_FAILED'],
    ['502 JSON sem code', () => requestJsonMutation('/x', {}, {
      fetcher: respostaFalsa(502, { ok: false }),
    }), 'REQUEST_FAILED'],
    ['503 minúsculas', () => requestJsonMutation('/x', {}, {
      fetcher: respostaFalsa(503, { ok: false, code: 'authorization_unavailable' }),
    }), 'authorization_unavailable'],
    ['503 AUTHORIZATION_UNAVAILABLE_X', () => requestJsonMutation('/x', {}, {
      fetcher: respostaFalsa(503, { ok: false, code: 'AUTHORIZATION_UNAVAILABLE_X' }),
    }), 'AUTHORIZATION_UNAVAILABLE_X'],
    ['503 AUTHORIZATION', () => requestJsonMutation('/x', {}, {
      fetcher: respostaFalsa(503, { ok: false, code: 'AUTHORIZATION', error: ERRO_DA_ROTA }),
    }), 'AUTHORIZATION'],
    ['TIMEOUT', () => requestJsonMutation('/x', {}, {
      fetcher: (async () => {
        const error = new Error('abortado')
        error.name = 'AbortError'
        throw error
      }) as typeof fetch,
    }), 'TIMEOUT'],
    ['NETWORK', () => requestJsonMutation('/x', {}, {
      fetcher: (async () => { throw new TypeError('falha de rede') }) as typeof fetch,
    }), 'NETWORK'],
  ]

  for (const [rotulo, chamar, codigo] of casos) {
    const result = await chamar()
    assert.equal(result.code, codigo, rotulo)
    assert.equal(isMutationOutcomeAmbiguous(result), true, rotulo)
    assertPendente(result, rotulo)
  }
})

test('REL-FIX-046 AC3: isMutationOutcomeAmbiguous não muda (inclusive para AUTHORIZATION_UNAVAILABLE 503)', () => {
  for (const result of [
    { ok: false, code: 'TIMEOUT' },
    { ok: false, code: 'NETWORK' },
    { ok: false, code: 'INVALID_RESPONSE', status: 201 },
    { ok: false, code: 'REQUEST_FAILED', status: 503 },
    { ok: false, code: 'AUTHORIZATION_UNAVAILABLE', status: 503 },
    { ok: false, code: 'RATE_LIMIT_UNAVAILABLE', status: 503 },
  ]) {
    assert.equal(isMutationOutcomeAmbiguous(result), true, result.code)
  }
  for (const result of [
    { ok: true, code: 'OK', status: 201 },
    { ok: false, code: 'VALIDATION', status: 400 },
    { ok: false, code: 'FORBIDDEN', status: 403 },
    { ok: false, code: 'DATABASE_CONFLICT', status: 409 },
    { ok: false, code: 'AUTHORIZATION_UNAVAILABLE' },
  ]) {
    assert.equal(isMutationOutcomeAmbiguous(result), false, result.code)
  }
})

const TRAVA_FORMULARIO = /if \(isMutationOutcomeAmbiguous\(result\) && !isMutationRefusedBeforeWrite\(result\)\) \{\s*releaseSubmission = false\s*setRequiresVerification\(true\)/

test('REL-FIX-046 AC4: trava de TutorForm e PacienteForm na forma exata, liberada só para a recusa antes de gravar', () => {
  for (const path of [
    'src/app/lab/tutores/novo/TutorForm.tsx',
    'src/app/lab/pacientes/novo/PacienteForm.tsx',
  ]) {
    const fonte = read(path)
    assert.match(fonte, TRAVA_FORMULARIO, path)
    assert.strictEqual((fonte.match(/releaseSubmission = false/g) ?? []).length, 2, path)
    assert.strictEqual((fonte.match(/setRequiresVerification\(true\)/g) ?? []).length, 1, path)
  }
})

const PET_ACTIONS = 'src/app/lab/tutores/[id]/TutorPetActions.tsx'

function corpoDe(fonte: string, inicio: string, fim: string): string {
  const i = fonte.indexOf(inicio)
  assert.notStrictEqual(i, -1, inicio)
  const j = fonte.indexOf(fim, i + inicio.length)
  assert.notStrictEqual(j, -1, fim)
  return fonte.slice(i, j)
}

test('REL-FIX-046 AC5: inativar paciente libera a trava só para a recusa antes de gravar (forma exata, com parênteses)', () => {
  const corpo = corpoDe(read(PET_ACTIONS), 'async function handleExcluirPet', '\n  return (')
  assert.match(
    corpo,
    /if \(\(isMutationOutcomeAmbiguous\(result\) && !isMutationRefusedBeforeWrite\(result\)\) \|\| result\.code === 'STATE_CONFLICT'\) \{\s*releaseMutation = false\s*setRequiresVerification\(true\)\s*router\.refresh\(\)/,
  )
  assert.strictEqual((corpo.match(/releaseMutation = false/g) ?? []).length, 2)
  assert.match(corpo, /getMutationErrorCopy\(result, 'paciente'\)/)
})

// REL-FIX-097 (B-116): editado por decisão do dono de 2026-12-15. Antes este
// teste exigia a condição sem o predicado e proibia isMutationRefusedBeforeWrite
// no óbito; agora exige a mesma forma do inativar, com o predicado uma só vez.
test('REL-FIX-046 AC6 (editado pela REL-FIX-097, decisão do dono de 2026-12-15): óbito libera a trava só para a recusa antes de gravar (forma exata, com parênteses)', () => {
  const corpo = corpoDe(read(PET_ACTIONS), 'async function handleRegistrarObito', 'async function handleExcluirPet')
  assert.match(
    corpo,
    /if \(\(isMutationOutcomeAmbiguous\(result\) && !isMutationRefusedBeforeWrite\(result\)\) \|\| result\.code === 'STATE_CONFLICT'\) \{\s*releaseMutation = false\s*setRequiresVerification\(true\)\s*router\.refresh\(\)/,
  )
  assert.strictEqual((corpo.match(/isMutationRefusedBeforeWrite/g) ?? []).length, 1)
})

// ---------------------------------------------------------------------------
// REL-FIX-063 (B-101): cota indisponível (`RATE_LIMIT_UNAVAILABLE`)
// ---------------------------------------------------------------------------

// Mensagem decidida pelo dono em 2026-12-08, caractere por caractere; título da
// D1 do `@po`. Escritos à mão, nunca importados.
const TITULO_COTA = 'Verificação do limite indisponível'
const MENSAGEM_COTA = 'O sistema não conseguiu verificar o limite de operações agora. Tente novamente em instantes.'
const TITULO_AUTORIZACAO = 'Autorização temporariamente indisponível'
const MENSAGEM_AUTORIZACAO = 'Nada foi salvo nesta tentativa: sua permissão não pôde ser confirmada agora. Os dados preenchidos continuam na tela. Aguarde um pouco e tente de novo.'
// Corpo exato de `POST /api/tutores`, `POST /api/pets` e `PATCH /api/pets/[id]`.
const ERRO_DA_ROTA_COTA = 'Não foi possível validar o limite da operação.'
const CORPO_COTA = { ok: false, error: ERRO_DA_ROTA_COTA, code: 'RATE_LIMIT_UNAVAILABLE' }

function assertTextoCota(result: ClientMutationResult, rotulo: string) {
  for (const entidade of ENTIDADES) {
    const copy = getMutationErrorCopy(result, entidade)
    assert.strictEqual(copy.title, 'Verificação do limite indisponível', `${rotulo} (${entidade}): título`)
    assert.strictEqual(
      copy.message,
      'O sistema não conseguiu verificar o limite de operações agora. Tente novamente em instantes.',
      `${rotulo} (${entidade}): mensagem`,
    )
  }
}

test('REL-FIX-063 AC1: 503 RATE_LIMIT_UNAVAILABLE pela cadeia real dá o texto da cota, igual para tutor e paciente', async () => {
  const chamadas: Array<[string, string, 'POST' | 'PATCH', unknown]> = [
    ['POST /api/tutores', '/api/tutores', 'POST', CORPO_COTA],
    ['POST /api/pets', '/api/pets', 'POST', CORPO_COTA],
    ['PATCH /api/pets/[id] (inativar)', '/api/pets/00000000-0000-4000-8000-000000000000', 'PATCH', CORPO_COTA],
    // Mesma entrada que saiu do AC3 da REL-FIX-046 (AC7).
    ['503 com outro error', '/x', 'POST', { ok: false, error: 'Limite indisponível', code: 'RATE_LIMIT_UNAVAILABLE' }],
  ]

  for (const [rotulo, url, method, corpo] of chamadas) {
    const result = await requestJsonMutation(url, {}, { method, fetcher: respostaFalsa(503, corpo) })
    assert.equal(result.ok, false, rotulo)
    assert.equal(result.status, 503, rotulo)
    assert.equal(result.code, 'RATE_LIMIT_UNAVAILABLE', rotulo)
    assert.strictEqual(refused(result), true, rotulo)
    assertTextoCota(result, `AC1 ${rotulo}`)

    const tutor = getMutationErrorCopy(result, 'tutor')
    const paciente = getMutationErrorCopy(result, 'paciente')
    assert.deepStrictEqual(tutor, paciente, `${rotulo}: idênticos para tutor e paciente`)
    for (const texto of [tutor.title, tutor.message]) {
      assert.doesNotMatch(texto, /duplicad/i, rotulo)
      assert.doesNotMatch(texto, /Confira a lista/i, rotulo)
      assert.doesNotMatch(texto, /cadastro/i, rotulo)
      assert.doesNotMatch(texto, /Nada foi salvo/i, rotulo)
    }
    assert.notStrictEqual(tutor.title, TITULO_AUTORIZACAO, rotulo)
    assert.notStrictEqual(tutor.message, MENSAGEM_AUTORIZACAO, rotulo)
    assert.notStrictEqual(tutor.title, TITULO_PENDENTE, rotulo)
    assert.notStrictEqual(tutor.message, MENSAGEM_PENDENTE.tutor, rotulo)
    assert.notStrictEqual(paciente.message, MENSAGEM_PENDENTE.paciente, rotulo)
  }

  // As constantes escritas à mão são as mesmas do texto conferido acima.
  assert.strictEqual(TITULO_COTA, 'Verificação do limite indisponível')
  assert.strictEqual(MENSAGEM_COTA, 'O sistema não conseguiu verificar o limite de operações agora. Tente novamente em instantes.')
})

test('REL-FIX-063 AC2: decide só pelo código exato, com qualquer status e qualquer error', async () => {
  for (const status of [503, 500, 502]) {
    for (const error of ['', undefined, 'qualquer texto', ERRO_DA_ROTA_COTA]) {
      const body = { ok: false, code: 'RATE_LIMIT_UNAVAILABLE', ...(error === undefined ? {} : { error }) }
      const result = await requestJsonMutation('/api/tutores', {}, { fetcher: respostaFalsa(status, body) })
      assertTextoCota(result, `AC2 ${status} error=${JSON.stringify(error)}`)
      assert.strictEqual(refused(result), true, `AC2 ${status} error=${JSON.stringify(error)}`)
    }
  }

  for (const error of [undefined, '', 'qualquer texto', ERRO_DA_ROTA_COTA]) {
    const semStatus: ClientMutationResult = { ok: false, code: 'RATE_LIMIT_UNAVAILABLE', ...(error === undefined ? {} : { error }) }
    assertTextoCota(semStatus, `AC2 sem status error=${JSON.stringify(error)}`)
    assert.strictEqual(refused(semStatus), true, `AC2 sem status error=${JSON.stringify(error)}`)
  }

  // Os dois códigos, e só eles, com `ok: false`.
  assert.strictEqual(refused({ ok: false, code: 'AUTHORIZATION_UNAVAILABLE', status: 503 }), true)
  assert.strictEqual(refused({ ok: false, code: 'RATE_LIMIT_UNAVAILABLE', status: 503 }), true)

  for (const code of [
    'rate_limit_unavailable',
    'Rate_Limit_Unavailable',
    'RATE_LIMIT_UNAVAILABLE_X',
    'X_RATE_LIMIT_UNAVAILABLE',
    'RATE_LIMIT',
    'RATE_LIMITED',
    'LOOKUP_FAILED',
    'SAVE_FAILED',
    'INTERNAL',
    'DATABASE',
    'FORBIDDEN',
    'UNAUTHENTICATED',
    ' RATE_LIMIT_UNAVAILABLE',
    'RATE_LIMIT_UNAVAILABLE ',
    ' AUTHORIZATION_UNAVAILABLE',
    'AUTHORIZATION_UNAVAILABLE ',
  ]) {
    // `error` com o texto da rota da cota: decidir pelo `error` derruba aqui.
    assert.strictEqual(refused({ ok: false, code, status: 503, error: ERRO_DA_ROTA_COTA }), false, code)
    assert.strictEqual(refused({ ok: false, code }), false, `${code} sem status`)
    for (const entidade of ENTIDADES) {
      const copy = getMutationErrorCopy({ ok: false, code, status: 503, error: ERRO_DA_ROTA_COTA }, entidade)
      assert.notStrictEqual(copy.title, TITULO_COTA, `${code} (${entidade}): título`)
      assert.notStrictEqual(copy.message, MENSAGEM_COTA, `${code} (${entidade}): mensagem`)
    }
  }

  for (const code of ['RATE_LIMIT_UNAVAILABLE', 'AUTHORIZATION_UNAVAILABLE']) {
    assert.strictEqual(refused({ ok: true, code, status: 503 }), false, `ok: true ${code}`)
    assert.strictEqual(refused({ ok: true, code }), false, `ok: true ${code} sem status`)
  }

  // O texto da autorização não muda (REL-FIX-046 AC1, sem edição).
  for (const entidade of ENTIDADES) {
    assert.deepStrictEqual(
      getMutationErrorCopy({ ok: false, code: 'AUTHORIZATION_UNAVAILABLE', status: 503 }, entidade),
      { title: TITULO_AUTORIZACAO, message: MENSAGEM_AUTORIZACAO },
      entidade,
    )
  }
})

test('REL-FIX-063 AC2: cada texto de recusa antes de gravar aparece uma única vez em client-mutation.ts', () => {
  const fonte = read('src/lib/client-mutation.ts')
  for (const literal of [`'${TITULO_COTA}'`, `'${MENSAGEM_COTA}'`, `'${TITULO_AUTORIZACAO}'`, `'${MENSAGEM_AUTORIZACAO}'`]) {
    assert.strictEqual(fonte.split(literal).length - 1, 1, literal)
  }
})

test('REL-FIX-063 AC3: os outros ambíguos mantêm "Confirmação pendente"; 429 mantém o texto padrão (controle)', async () => {
  const casos: Array<[string, () => Promise<ClientMutationResult>, string]> = [
    ['500 DATABASE', () => requestJsonMutation('/x', {}, {
      fetcher: respostaFalsa(500, { ok: false, error: ERRO_DA_ROTA_COTA, code: 'DATABASE' }),
    }), 'DATABASE'],
    ['500 INTERNAL', () => requestJsonMutation('/x', {}, {
      fetcher: respostaFalsa(500, { ok: false, code: 'INTERNAL' }),
    }), 'INTERNAL'],
    ['503 corpo HTML', () => requestJsonMutation('/x', {}, {
      fetcher: respostaFalsa(503, '<html>indisponível</html>'),
    }), 'INVALID_RESPONSE'],
    ['503 JSON sem code', () => requestJsonMutation('/x', {}, {
      fetcher: respostaFalsa(503, { ok: false, error: ERRO_DA_ROTA_COTA }),
    }), 'REQUEST_FAILED'],
    ['502 JSON sem code', () => requestJsonMutation('/x', {}, {
      fetcher: respostaFalsa(502, { ok: false }),
    }), 'REQUEST_FAILED'],
    ['TIMEOUT', () => requestJsonMutation('/x', {}, {
      fetcher: (async () => {
        const error = new Error('abortado')
        error.name = 'AbortError'
        throw error
      }) as typeof fetch,
    }), 'TIMEOUT'],
    ['NETWORK', () => requestJsonMutation('/x', {}, {
      fetcher: (async () => { throw new TypeError('falha de rede') }) as typeof fetch,
    }), 'NETWORK'],
    ['503 rate_limit_unavailable', () => requestJsonMutation('/x', {}, {
      fetcher: respostaFalsa(503, { ok: false, error: ERRO_DA_ROTA_COTA, code: 'rate_limit_unavailable' }),
    }), 'rate_limit_unavailable'],
    ['503 RATE_LIMIT_UNAVAILABLE_X', () => requestJsonMutation('/x', {}, {
      fetcher: respostaFalsa(503, { ok: false, error: ERRO_DA_ROTA_COTA, code: 'RATE_LIMIT_UNAVAILABLE_X' }),
    }), 'RATE_LIMIT_UNAVAILABLE_X'],
    ['503 RATE_LIMIT', () => requestJsonMutation('/x', {}, {
      fetcher: respostaFalsa(503, { ok: false, error: ERRO_DA_ROTA_COTA, code: 'RATE_LIMIT' }),
    }), 'RATE_LIMIT'],
  ]

  for (const [rotulo, chamar, codigo] of casos) {
    const result = await chamar()
    assert.equal(result.code, codigo, rotulo)
    assert.equal(isMutationOutcomeAmbiguous(result), true, rotulo)
    assertPendente(result, rotulo)
  }

  // 429 não é ambíguo: texto padrão, que não muda.
  const limitado = await requestJsonMutation('/x', {}, {
    fetcher: respostaFalsa(429, { ok: false, error: 'Muitas operações.', code: 'RATE_LIMITED' }),
  })
  assert.equal(limitado.code, 'RATE_LIMITED')
  assert.equal(isMutationOutcomeAmbiguous(limitado), false)
  assert.deepStrictEqual(getMutationErrorCopy(limitado, 'tutor'), {
    title: 'Erro ao salvar tutor',
    message: 'Não foi possível concluir o cadastro com segurança. Tente novamente em instantes.',
  })
  assert.deepStrictEqual(getMutationErrorCopy(limitado, 'paciente'), {
    title: 'Erro ao salvar paciente',
    message: 'Não foi possível concluir o cadastro com segurança. Tente novamente em instantes.',
  })
})

test('REL-FIX-063 AC3: isMutationOutcomeAmbiguous devolve o mesmo de antes, inclusive verdadeiro para as duas recusas 503', () => {
  const tabela: Array<[ClientMutationResult, boolean]> = [
    [{ ok: false, code: 'RATE_LIMIT_UNAVAILABLE', status: 503 }, true],
    [{ ok: false, code: 'AUTHORIZATION_UNAVAILABLE', status: 503 }, true],
    [{ ok: false, code: 'RATE_LIMIT_UNAVAILABLE', status: 500 }, true],
    [{ ok: false, code: 'RATE_LIMIT_UNAVAILABLE' }, false],
    [{ ok: false, code: 'DATABASE', status: 500 }, true],
    [{ ok: false, code: 'INTERNAL', status: 500 }, true],
    [{ ok: false, code: 'REQUEST_FAILED', status: 503 }, true],
    [{ ok: false, code: 'INVALID_RESPONSE', status: 503 }, true],
    [{ ok: false, code: 'TIMEOUT' }, true],
    [{ ok: false, code: 'NETWORK' }, true],
    [{ ok: false, code: 'RATE_LIMITED', status: 429 }, false],
    [{ ok: false, code: 'VALIDATION', status: 400 }, false],
    [{ ok: false, code: 'FORBIDDEN', status: 403 }, false],
    [{ ok: false, code: 'UNAUTHENTICATED', status: 401 }, false],
    [{ ok: true, code: 'OK', status: 201 }, false],
  ]
  for (const [result, esperado] of tabela) {
    assert.strictEqual(isMutationOutcomeAmbiguous(result), esperado, `${result.code} ${result.status}`)
  }
})

test('REL-FIX-063 AC4: a condição de trava dos componentes só libera as duas recusas antes de gravar', async () => {
  // Mesma expressão de TutorForm, PacienteForm e handleExcluirPet (forma presa
  // pelos guardrails da REL-FIX-046 AC4 e AC5).
  const trava = (r: ClientMutationResult) => isMutationOutcomeAmbiguous(r) && !refused(r)

  const tabela: Array<[string, () => Promise<ClientMutationResult>, boolean]> = [
    ['503 RATE_LIMIT_UNAVAILABLE', () => requestJsonMutation('/api/pets', {}, {
      fetcher: respostaFalsa(503, CORPO_COTA),
    }), false],
    ['503 AUTHORIZATION_UNAVAILABLE', () => requestJsonMutation('/api/pets', {}, {
      fetcher: respostaFalsa(503, { ok: false, error: ERRO_DA_ROTA, code: 'AUTHORIZATION_UNAVAILABLE' }),
    }), false],
    ['500 DATABASE', () => requestJsonMutation('/api/pets', {}, {
      fetcher: respostaFalsa(500, { ok: false, code: 'DATABASE' }),
    }), true],
    ['500 INTERNAL', () => requestJsonMutation('/api/pets', {}, {
      fetcher: respostaFalsa(500, { ok: false, code: 'INTERNAL' }),
    }), true],
    ['503 sem code', () => requestJsonMutation('/api/pets', {}, {
      fetcher: respostaFalsa(503, { ok: false }),
    }), true],
    ['503 HTML', () => requestJsonMutation('/api/pets', {}, {
      fetcher: respostaFalsa(503, '<html>indisponível</html>'),
    }), true],
    ['TIMEOUT', () => requestJsonMutation('/api/pets', {}, {
      fetcher: (async () => {
        const error = new Error('abortado')
        error.name = 'AbortError'
        throw error
      }) as typeof fetch,
    }), true],
    ['NETWORK', () => requestJsonMutation('/api/pets', {}, {
      fetcher: (async () => { throw new TypeError('falha de rede') }) as typeof fetch,
    }), true],
    ['400 VALIDATION', () => requestJsonMutation('/api/pets', {}, {
      fetcher: respostaFalsa(400, { ok: false, code: 'VALIDATION' }),
    }), false],
    ['403 FORBIDDEN', () => requestJsonMutation('/api/pets', {}, {
      fetcher: respostaFalsa(403, { ok: false, code: 'FORBIDDEN' }),
    }), false],
    ['401 UNAUTHENTICATED', () => requestJsonMutation('/api/pets', {}, {
      fetcher: respostaFalsa(401, { ok: false, code: 'UNAUTHENTICATED' }),
    }), false],
  ]

  for (const [rotulo, chamar, esperado] of tabela) {
    assert.strictEqual(trava(await chamar()), esperado, rotulo)
  }
})
