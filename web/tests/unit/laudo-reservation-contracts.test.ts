import assert from 'node:assert/strict'
import test from 'node:test'
import {
  mapAbandonLaudoUploadError,
  mapReserveLaudoUploadError,
} from '../../src/lib/lab/laudo-reservation.ts'

// AUDIT-001 Fase 2 (Tarefa 2.5) — contratos da reserva server-side de upload
// de laudo + compensacao deterministica de Storage (P1-3). Fecha o gap
// descoberto na Tarefa 2.2: private.claim_laudo_ia (migration
// 20260718110000) exige storage_path canonico
// clinics/{clinic_id}/laudos/{laudo_id}/original.pdf, mas ate a migration
// 20260718120000 o LaudoUploader gravava {user_id}/{timestamp}_{nome} via
// insert direto no browser.

test('mapReserveLaudoUploadError maps every controlled message to a stable public response', () => {
  assert.deepEqual(mapReserveLaudoUploadError('pet_not_found'), {
    status: 404,
    error: 'Paciente não encontrado.',
    code: 'NOT_FOUND',
  })
  assert.equal(mapReserveLaudoUploadError('tenant_not_ready').status, 409)
  assert.equal(mapReserveLaudoUploadError('tenant_not_ready').code, 'TENANT_NOT_READY')
  assert.equal(mapReserveLaudoUploadError('reservation_limit_exceeded').status, 429)
  assert.equal(mapReserveLaudoUploadError('reservation_limit_exceeded').code, 'RESERVATION_LIMIT')
  assert.equal(mapReserveLaudoUploadError('unauthenticated').status, 401)
  assert.equal(mapReserveLaudoUploadError('invalid_request').status, 400)

  // Mensagens desconhecidas (ou ausentes) nunca vazam detalhe de banco —
  // sempre caem no fallback generico 500/DATABASE.
  const fallback = mapReserveLaudoUploadError('some raw postgres detail leaked')
  assert.equal(fallback.status, 500)
  assert.equal(fallback.code, 'DATABASE')
  assert.doesNotMatch(fallback.error, /postgres|raw/i)

  const nullish = mapReserveLaudoUploadError(null)
  assert.equal(nullish.status, 500)
  assert.equal(mapReserveLaudoUploadError(undefined).status, 500)
})

test('mapAbandonLaudoUploadError maps every controlled message to a stable public response', () => {
  assert.equal(mapAbandonLaudoUploadError('laudo_not_found').status, 404)
  assert.equal(mapAbandonLaudoUploadError('laudo_not_found').code, 'NOT_FOUND')
  assert.equal(mapAbandonLaudoUploadError('tenant_not_ready').status, 409)
  assert.equal(mapAbandonLaudoUploadError('invalid_laudo_state').status, 409)
  assert.equal(mapAbandonLaudoUploadError('invalid_laudo_state').code, 'STATE_CONFLICT')
  assert.equal(mapAbandonLaudoUploadError('unauthenticated').status, 401)
  assert.equal(mapAbandonLaudoUploadError('invalid_request').status, 400)

  const fallback = mapAbandonLaudoUploadError('unexpected internal detail')
  assert.equal(fallback.status, 500)
  assert.equal(fallback.code, 'DATABASE')
  assert.doesNotMatch(fallback.error, /internal detail/i)
})
