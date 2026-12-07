/**
 * REL-FIX-022 (B-63), AC4: handler REAL de `POST /auth/redefinir-senha/concluir`
 * (rota de autenticação, fora de `src/app/api/**`), com o harness dos testes de
 * rota e sem tocar a lógica da rota.
 *
 * Fixa: o texto acentuado de cada falha (escrito à mão, nunca lido do código de
 * produção), o status e o `code` de cada ramo, o mesmo texto genérico para os
 * três `code` de autorização e para a falha inesperada (nenhum texto depende de
 * a conta existir ou do papel), e, em TODOS os ramos, `Referrer-Policy`,
 * `Cache-Control` privado e o cookie marcador limpo. Caminho feliz sem mudança.
 * R8.4 (`Destino de recuperação inválido`) é inalcançável com papel válido (D3):
 * coberto só pelo guardrail `mensagens-de-erro-com-acento.test.ts`.
 * Dados 100% sintéticos, sem PII.
 */
import assert from 'node:assert/strict'
import { register } from 'node:module'
import { afterEach, beforeEach, test } from 'node:test'
import {
  EVIL_ORIGIN,
  HOST,
  ORIGIN,
  readJson,
  resetRouteTestState,
  restoreRouteTestState,
  sentinelError,
  setCookies,
  setupClinical,
  type ClinicalSetupInput,
} from './support/route-test-harness.ts'

register('./support/route-module-hooks.mjs', import.meta.url)

// O hook troca `next/server` por `next/server.js` (ESM do Node não resolve sem extensão).
const { NextRequest } = await import('next/server')
const concluirRoute = await import('../../src/app/auth/redefinir-senha/concluir/route.ts')

beforeEach(resetRouteTestState)
afterEach(restoreRouteTestState)

const MARCADOR = 'vetdorim_recovery_verified=1'
const COOKIE_LIMPO = 'vetdorim_recovery_verified=; Path=/auth/redefinir-senha; Max-Age=0; HttpOnly; SameSite=strict'
const CACHE_PRIVADO = 'private, no-store, no-cache, max-age=0, must-revalidate'
const TEXTO_GENERICO = 'Não foi possível concluir a recuperação'

function concluir(headers: { cookie?: string; origin?: string } = {}) {
  const all: Record<string, string> = { host: HOST }
  if (headers.cookie !== undefined) all.cookie = headers.cookie
  if (headers.origin !== undefined) all.origin = headers.origin
  return concluirRoute.POST(new NextRequest(`${ORIGIN}/auth/redefinir-senha/concluir`, { method: 'POST', headers: all }))
}

/** Cabeçalhos e cookie que todo ramo da rota tem de ter (`completionJson`). */
function assertCabecalhos(response: Response, label: string) {
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer', `${label}: Referrer-Policy`)
  assert.equal(response.headers.get('cache-control'), CACHE_PRIVADO, `${label}: Cache-Control`)
  assert.deepEqual(setCookies(response), [COOKIE_LIMPO], `${label}: cookie marcador não foi limpo`)
}

async function assertFalha(response: Response, status: number, error: string, code: string, label: string) {
  const { text, body } = await readJson(response)
  assert.deepEqual({ status: response.status, body }, { status, body: { ok: false, error, code } }, label)
  assert.equal(text.normalize('NFC'), text, `${label}: corpo fora de NFC`)
  assertCabecalhos(response, label)
  return body
}

test('AC4 R8.1: sem o cookie marcador → 403 "Recuperação não autorizada" RECOVERY_NOT_AUTHORIZED, sem consultar a sessão', async () => {
  const ctx = setupClinical()
  await assertFalha(await concluir(), 403, 'Recuperação não autorizada', 'RECOVERY_NOT_AUTHORIZED', 'sem cookie')
  await assertFalha(
    await concluir({ cookie: 'vetdorim_recovery_verified=0', origin: ORIGIN }),
    403,
    'Recuperação não autorizada',
    'RECOVERY_NOT_AUTHORIZED',
    'marcador com outro valor',
  )
  // Ordem (M7): o marcador é conferido antes da origem.
  await assertFalha(
    await concluir({ origin: EVIL_ORIGIN }),
    403,
    'Recuperação não autorizada',
    'RECOVERY_NOT_AUTHORIZED',
    'sem cookie e origem de outro host',
  )
  assert.equal(ctx.user.calls.length, 0, 'a sessão não pode ser lida antes do marcador')
})

test('AC4 R8.2: cookie marcador e origin de outro host → 403 "Origem não autorizada" ORIGIN_NOT_ALLOWED, sem consultar a sessão', async () => {
  const ctx = setupClinical()
  await assertFalha(
    await concluir({ cookie: MARCADOR, origin: EVIL_ORIGIN }),
    403,
    'Origem não autorizada',
    'ORIGIN_NOT_ALLOWED',
    'origem cruzada',
  )
  assert.equal(ctx.user.calls.length, 0, 'a autorização não pode vir antes da origem')
})

test('AC4 R8.3 e R8.5: as falhas de autorização e a falha inesperada usam o mesmo texto genérico; só o code distingue', async () => {
  const casos: Array<[string, ClinicalSetupInput | null, number, string]> = [
    ['sem sessão', { userId: null }, 401, 'UNAUTHENTICATED'],
    ['erro ao ler profiles', { tableErrors: { profiles: sentinelError() } }, 503, 'AUTHORIZATION_UNAVAILABLE'],
    ['papel fora de admin/vet/tutor', { profileRole: 'recepcao' }, 403, 'FORBIDDEN'],
    ['sem perfil (conta sem papel)', { profileRole: null }, 403, 'FORBIDDEN'],
    // R8.5: o dublê de `createClient` lança quando o cliente do usuário não existe.
    ['cliente do usuário lança', null, 503, 'RECOVERY_COMPLETION_UNAVAILABLE'],
  ]
  const textos = new Set<unknown>()
  for (const [label, input, status, code] of casos) {
    resetRouteTestState()
    if (input) setupClinical(input)
    for (const origin of [undefined, ORIGIN]) {
      const body = await assertFalha(
        await concluir({ cookie: MARCADOR, origin }),
        status,
        TEXTO_GENERICO,
        code,
        `${label}${origin ? ' com origin igual' : ''}`,
      )
      textos.add(body.error)
    }
  }
  assert.deepEqual([...textos], [TEXTO_GENERICO], 'os textos de R8.3 e R8.5 são idênticos entre si')
})

test('AC4 caminho feliz sem mudança: vet → 200 /lab; admin → 200 /lab; tutor → 200 /portal; cookie limpo e cabeçalhos', async () => {
  for (const [role, redirectTo] of [['vet', '/lab'], ['admin', '/lab'], ['tutor', '/portal']] as const) {
    resetRouteTestState()
    setupClinical({ profileRole: role })
    const response = await concluir({ cookie: MARCADOR, origin: ORIGIN })
    const { body } = await readJson(response)
    assert.deepEqual({ status: response.status, body }, { status: 200, body: { ok: true, redirectTo } }, role)
    assertCabecalhos(response, role)
  }
})
