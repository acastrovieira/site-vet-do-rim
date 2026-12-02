import assert from 'node:assert/strict'
import test from 'node:test'
import { ApiValidationError } from '../../src/lib/api-validation.ts'
import {
  mapRecordPetDeathError,
  parsePetDeathPayload,
  PET_DEATH_REASON_PRESETS,
  todayCivilDateSaoPaulo,
} from '../../src/lib/lab/pet-death.ts'

test('parsePetDeathPayload enforces civil dates, bounds, reason length and strict keys', () => {
  const valid = parsePetDeathPayload(
    {
      data_obito: '2026-11-18',
      motivo: PET_DEATH_REASON_PRESETS[0],
      observacoes: 'Acompanhamento encerrado junto ao tutor.',
      confirm_pet_name: 'Rex',
    },
    '2026-11-19',
  )

  assert.deepEqual(valid, {
    data_obito: '2026-11-18',
    motivo: PET_DEATH_REASON_PRESETS[0],
    observacoes: 'Acompanhamento encerrado junto ao tutor.',
    confirm_pet_name: 'Rex',
  })

  assert.match(todayCivilDateSaoPaulo(new Date('2026-11-19T23:00:00.000Z')), /^\d{4}-\d{2}-\d{2}$/)

  assert.throws(
    () =>
      parsePetDeathPayload(
        {
          data_obito: '2026-11-20',
          motivo: 'Evolução clínica',
          confirm_pet_name: 'Rex',
        },
        '2026-11-19',
      ),
    ApiValidationError,
  )

  assert.throws(
    () =>
      parsePetDeathPayload(
        {
          data_obito: '1989-12-31',
          motivo: 'Evolução clínica',
          confirm_pet_name: 'Rex',
        },
        '2026-11-19',
      ),
    ApiValidationError,
  )

  assert.throws(
    () =>
      parsePetDeathPayload(
        {
          data_obito: '2026-11-18',
          motivo: 'ab',
          confirm_pet_name: 'Rex',
        },
        '2026-11-19',
      ),
    ApiValidationError,
  )

  assert.throws(
    () =>
      parsePetDeathPayload(
        {
          data_obito: '2026-11-18',
          motivo: 'Evolução clínica',
          confirm_pet_name: 'Rex',
          clinic_id: '00000000-0000-4000-8000-000000000001',
        },
        '2026-11-19',
      ),
    ApiValidationError,
  )
})

test('mapRecordPetDeathError translates every SQL exception cleanly without raw internals', () => {
  assert.equal(mapRecordPetDeathError('actor_not_authorized').status, 403)
  assert.equal(mapRecordPetDeathError('pet_not_found').status, 404)
  assert.equal(mapRecordPetDeathError('pet_already_deceased').status, 409)
  assert.equal(mapRecordPetDeathError('invalid_death_date').status, 400)
  assert.equal(mapRecordPetDeathError('invalid_death_reason').status, 400)
  assert.equal(mapRecordPetDeathError('invalid_death_notes').status, 400)
  assert.equal(mapRecordPetDeathError('invalid_request').status, 400)
  assert.equal(mapRecordPetDeathError('unexpected_pg_detail').code, 'DATABASE')
})
