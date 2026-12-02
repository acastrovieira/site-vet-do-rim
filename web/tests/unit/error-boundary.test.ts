import assert from 'node:assert/strict'
import test from 'node:test'

import { errorBoundaryLogContext, errorDigest } from '../../src/lib/error-boundary.ts'

/**
 * ITER-005, AC18: o que as páginas de erro (`app/error.tsx`, `app/lab/error.tsx`)
 * podem logar e mostrar. Só `digest` e o nome do tipo; nunca `message` nem `stack`.
 * No Next 16 o valor recebido pode não ser `Error` (lançado em Client Component).
 */

test('AC18: Error do servidor com digest → só digest e tipo', () => {
  const error = Object.assign(new TypeError('dado sensível de paciente'), { digest: 'abc123' })
  const context = errorBoundaryLogContext(error)
  assert.deepEqual(context, { digest: 'abc123', type: 'TypeError' })
  assert.doesNotMatch(JSON.stringify(context), /sensível|paciente|stack/)
  assert.equal(errorDigest(error), 'abc123')
})

test('AC18: Error sem digest → "unavailable" no log e nenhum digest exibido', () => {
  assert.deepEqual(errorBoundaryLogContext(new Error('x')), { digest: 'unavailable', type: 'Error' })
  assert.equal(errorDigest(new Error('x')), null)
})

test('AC18: valor que não é Error (string, objeto, null) não vaza conteúdo', () => {
  assert.deepEqual(errorBoundaryLogContext('mensagem com e-mail fulano@example.com'), { digest: 'unavailable', type: 'string' })
  assert.deepEqual(errorBoundaryLogContext(null), { digest: 'unavailable', type: 'null' })
  assert.deepEqual(errorBoundaryLogContext(undefined), { digest: 'unavailable', type: 'undefined' })
  assert.deepEqual(errorBoundaryLogContext({ digest: 'd1', message: 'x' }), { digest: 'd1', type: 'object' })
  assert.equal(errorDigest({ digest: 'd1' }), 'd1')
  assert.equal(errorDigest('texto'), null)
  assert.equal(errorDigest({ digest: 42 }), null)
  assert.equal(errorDigest({ digest: '' }), null)
})

test('AC18: digest com formato inesperado ou longo demais não é repassado', () => {
  assert.equal(errorDigest({ digest: 'a b <script>' }), null)
  assert.equal(errorDigest({ digest: 'x'.repeat(200) }), null)
  assert.equal(errorDigest({ digest: 'NEXT_REDIRECT;123-ab' }), null)
  assert.equal(errorDigest({ digest: '2345678901' }), '2345678901')
})
