import assert from 'node:assert/strict'
import test from 'node:test'

import { isProfessionalRole, requiredRoles, roleHome } from '../../src/lib/route-authorization.ts'

/**
 * ITER-005, AC22 e D15: a regra "veterinário ou admin" vive num helper único
 * de route-authorization.ts, usado pelo VetOnlyGate e pela página da IRA.
 * A regra NÃO muda (não troca profiles.role por membership; isto é gate de
 * exibição, a autorização de dados continua no servidor).
 */

test('AC22/D15: vet e admin são profissionais; tutor, nulo e valores estranhos não', () => {
  assert.equal(isProfessionalRole('vet'), true)
  assert.equal(isProfessionalRole('admin'), true)
  assert.equal(isProfessionalRole('tutor'), false)
  assert.equal(isProfessionalRole(null), false)
  assert.equal(isProfessionalRole(undefined), false)
  assert.equal(isProfessionalRole('VET'), false)
  assert.equal(isProfessionalRole(' vet'), false)
  assert.equal(isProfessionalRole(1), false)
})

test('AC22/D15: o helper concorda com a política de /lab e com roleHome (um lugar só)', () => {
  assert.deepEqual([...(requiredRoles('/lab') ?? [])].sort(), ['admin', 'vet'])
  for (const role of ['admin', 'vet', 'tutor'] as const) {
    assert.equal(isProfessionalRole(role), (requiredRoles('/lab') ?? []).includes(role), role)
    assert.equal(roleHome(role) === '/lab', isProfessionalRole(role), role)
  }
})
