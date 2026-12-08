import assert from 'node:assert/strict'
import { test } from 'node:test'
import { safeLogCode } from '../../src/lib/safe-log-code.ts'

/**
 * REL-FIX-045 (B-58): `safeLogCode` só deixa ir ao log uma string curta no
 * alfabeto do código (letras ASCII, dígitos, `_`, `.`, `-`; 1 a 32
 * caracteres); qualquer outra coisa vira 'UNKNOWN', sem lançar.
 * Literais escritos à mão, não derivados da regex de produção. Amostras
 * sintéticas; caracteres de controle e não ASCII só por escape `\u`.
 */

// Exatamente 32 e 33 caracteres no alfabeto, escritos à mão.
const TRINTA_E_DOIS = 'abcdefghijABCDEFGHIJ012345678-_.'
const TRINTA_E_TRES = 'abcdefghijABCDEFGHIJ012345678-_.x'

test('REL-FIX-045 AC1: as amostras de 32 e 33 caracteres têm o tamanho declarado', () => {
  assert.equal(TRINTA_E_DOIS.length, 32)
  assert.equal(TRINTA_E_TRES.length, 33)
})

const ACEITOS: Array<[string, string]> = [
  ['"500"', '500'],
  ['"404"', '404'],
  ['"NoSuchBucket"', 'NoSuchBucket'],
  ['"Not_Found"', 'Not_Found'],
  ['"a.b-c"', 'a.b-c'],
  ['"x" (1 caractere)', 'x'],
  ['32 caracteres', TRINTA_E_DOIS],
]

for (const [label, value] of ACEITOS) {
  test(`REL-FIX-045 AC1: safeLogCode aceita ${label} e devolve o próprio valor`, () => {
    assert.equal(safeLogCode(value), value, label)
  })
}

const RECUSADOS: Array<[string, unknown]> = [
  ['string vazia', ''],
  ['33 caracteres', TRINTA_E_TRES],
  ['300 caracteres', 'X'.repeat(300)],
  ['espaço antes', ' 500'],
  ['espaço depois', '500 '],
  ['quebra de linha no fim', '500\n'],
  ['linha forjada', '500\nerror [POST /api/x] linha forjada'],
  ['ESC, NUL e BEL', '500\u001b[31m\u0000\u0007'],
  ['path sintético', 'clinics/aaaa/laudos/bbbb/original.pdf'],
  ['frase com espaço', 'Object not found'],
  // Curtos de propósito: o path acima passa de 32 e seria recusado só pelo
  // tamanho; estes prendem a barra e os dois-pontos fora do alfabeto (M5).
  ['barra curta', 'a/b'],
  ['dois-pontos curto', 'a:b'],
  ['colchetes (entre Z e a)', 'a[0]'],
  ['circunflexo (entre Z e a)', 'x^y'],
  ['crase (entre Z e a)', 'a`b'],
  ['barra invertida (entre Z e a)', 'a\\b'],
  ['e-mail sintético', 'a@b.c'],
  ['UUID sintético (36 caracteres)', '11111111-2222-4333-8444-555555555555'],
  ['não ASCII', 'caf\u00e9'],
  ['dígitos de largura total', '\uFF15\uFF10\uFF10'],
  ['undefined', undefined],
  ['null', null],
  ['número 500', 500],
  ['true', true],
  ['lista ["500"]', ['500']],
  ['objeto vazio', {}],
  ['objeto com toString "500"', { toString() { return '500' } }],
  ['símbolo', Symbol('x')],
  ['objeto cujo toString lança', { toString() { throw new Error('x') } }],
  // REL-FIX-053 (TEST-RF45-01): objeto `String` não é string; o primeiro
  // prende o `typeof` (mutante que aceita `instanceof String`), o segundo é o
  // controle simétrico com valor fora do alfabeto.
  ['objeto String("500")', new String('500')],
  ['objeto String("a/b")', new String('a/b')],
]

for (const [label, value] of RECUSADOS) {
  test(`REL-FIX-045 AC2: safeLogCode recusa ${label} com 'UNKNOWN', sem lançar`, () => {
    let result: unknown
    assert.doesNotThrow(() => { result = safeLogCode(value) }, label)
    assert.equal(result, 'UNKNOWN', label)
  })
}
