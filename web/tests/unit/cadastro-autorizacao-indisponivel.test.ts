// REL-FIX-046 (B-55): cadastro de tutor e de paciente, e inativar paciente.
// Um 503 `AUTHORIZATION_UNAVAILABLE` é recusado pelas rotas antes de gravar,
// então a tela diz que nada foi salvo nesta tentativa e não trava o formulário.
// Os demais resultados ambíguos continuam em "Confirmação pendente" com trava.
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
    'RATE_LIMIT_UNAVAILABLE',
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
})

test('REL-FIX-046 AC2: literal AUTHORIZATION_UNAVAILABLE aparece uma única vez em client-mutation.ts, dentro do predicado', () => {
  const fonte = read('src/lib/client-mutation.ts')
  const ocorrencias = fonte.match(/'AUTHORIZATION_UNAVAILABLE'/g) ?? []
  assert.strictEqual(ocorrencias.length, 1)
  assert.match(
    fonte,
    /export function isMutationRefusedBeforeWrite\(result: ClientMutationResult\): boolean \{\s*return !result\.ok && result\.code === 'AUTHORIZATION_UNAVAILABLE'\s*\}/,
  )
})

test('REL-FIX-046 AC3: os outros resultados ambíguos mantêm "Confirmação pendente" (controle)', async () => {
  const casos: Array<[string, () => Promise<ClientMutationResult>, string]> = [
    ['503 RATE_LIMIT_UNAVAILABLE', () => requestJsonMutation('/x', {}, {
      fetcher: respostaFalsa(503, { ok: false, error: 'Limite indisponível', code: 'RATE_LIMIT_UNAVAILABLE' }),
    }), 'RATE_LIMIT_UNAVAILABLE'],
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

test('REL-FIX-046 AC6: óbito intocado (condição de hoje, sem o predicado novo)', () => {
  const corpo = corpoDe(read(PET_ACTIONS), 'async function handleRegistrarObito', 'async function handleExcluirPet')
  assert.match(
    corpo,
    /if \(isMutationOutcomeAmbiguous\(result\) \|\| result\.code === 'STATE_CONFLICT'\) \{\s*releaseMutation = false\s*setRequiresVerification\(true\)\s*router\.refresh\(\)/,
  )
  assert.doesNotMatch(corpo, /isMutationRefusedBeforeWrite/)
})
