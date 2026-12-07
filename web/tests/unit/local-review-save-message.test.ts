// REL-FIX-019 (B-40): mensagem da tela quando o salvamento dos valores
// conferidos falha. Erro controlado da resposta mostra o texto do servidor;
// qualquer outro motivo (queda de conexão, exceção inesperada) mostra um texto
// fixo em português, nunca o texto cru do navegador. Literais escritos à mão.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  LOCAL_SAVE_FALLBACK_MESSAGE,
  LOCAL_SAVE_UNCONFIRMED_MESSAGE,
  LocalSaveResponseError,
  localSaveFailureMessage,
  localSaveResponseMessage,
} from '../../src/lib/lab/local-extraction/local-review.ts'

const UNCONFIRMED = 'Não foi possível confirmar o salvamento. Os valores continuam na tela. Verifique a conexão e salve de novo: o mesmo envio não será duplicado.'
const FALLBACK = 'Não foi possível salvar os valores revisados.'
const STORAGE_503 = 'Não foi possível conferir o PDF do laudo agora. Nada foi salvo nesta tentativa: aguarde um instante e tente salvar de novo.'

test('REL-FIX-019 AC7: motivo não controlado (rede, exceção, não-Error) recebe o texto fixo, sem texto cru', () => {
  const reasons: Array<[string, unknown]> = [
    ['Chrome/Edge', new TypeError('Failed to fetch')],
    ['Firefox', new TypeError('NetworkError when attempting to fetch resource.')],
    ['Safari', new TypeError('Load failed')],
    ['Node', new TypeError('fetch failed')],
    ['Error interno', new Error('SENTINELA_INTERNA_db')],
    ['Error comum com texto de servidor', new Error('Laudo não encontrado')],
    ['AbortError', new DOMException('x', 'AbortError')],
    ['string', 'texto solto'],
    ['undefined', undefined],
    ['null', null],
  ]
  for (const [label, reason] of reasons) {
    const message = localSaveFailureMessage(reason)
    assert.equal(message, UNCONFIRMED, label)
    for (const forbidden of ['fetch', 'Failed', 'NetworkError', 'Load failed', 'TypeError', 'SENTINELA']) {
      assert.ok(!message.includes(forbidden), `${label}: contém ${forbidden}`)
    }
  }
})

test('REL-FIX-019 AC7: Error com name ou message iguais aos da classe controlada não vira controlado', () => {
  const impostor = new Error('Laudo não encontrado')
  impostor.name = 'LocalSaveResponseError'
  assert.equal(localSaveFailureMessage(impostor), UNCONFIRMED)
  const plain = { name: 'LocalSaveResponseError', message: 'Laudo não encontrado' }
  assert.equal(localSaveFailureMessage(plain), UNCONFIRMED)
})

test('REL-FIX-019 AC8: erro controlado da resposta segue mostrando o texto do servidor, sem alteração', () => {
  assert.equal(localSaveFailureMessage(new LocalSaveResponseError('Laudo não encontrado')), 'Laudo não encontrado')
  assert.equal(localSaveFailureMessage(new LocalSaveResponseError(STORAGE_503)), STORAGE_503)
  assert.equal(localSaveFailureMessage(new LocalSaveResponseError(FALLBACK)), FALLBACK)

  const controlled = new LocalSaveResponseError('Laudo não encontrado')
  assert.ok(controlled instanceof Error)
  assert.equal(controlled.name, 'LocalSaveResponseError')
})

test('REL-FIX-019 AC8: montagem da mensagem controlada (sem JSON, ok falso sem error, ok sem data)', () => {
  assert.equal(localSaveResponseMessage(null), FALLBACK, 'resposta sem JSON')
  assert.equal(localSaveResponseMessage({ ok: false }), FALLBACK, 'ok falso sem error')
  assert.equal(localSaveResponseMessage({ ok: true }), FALLBACK, 'ok verdadeiro sem data')
  assert.equal(localSaveResponseMessage({ ok: false, error: 'Paciente não encontrado' }), 'Paciente não encontrado')
  assert.equal(localSaveResponseMessage({ ok: false, error: STORAGE_503 }), STORAGE_503)
  assert.equal(LOCAL_SAVE_FALLBACK_MESSAGE, FALLBACK)
})

test('REL-FIX-019 AC10: o texto fixo é o da D3, letra a letra, e não afirma causa nem diz "nada foi salvo"', () => {
  assert.equal(LOCAL_SAVE_UNCONFIRMED_MESSAGE, UNCONFIRMED)
  assert.doesNotMatch(LOCAL_SAVE_UNCONFIRMED_MESSAGE, /nada foi salvo/i)
  assert.doesNotMatch(LOCAL_SAVE_UNCONFIRMED_MESSAGE, /[—–]/)
  assert.doesNotMatch(LOCAL_SAVE_UNCONFIRMED_MESSAGE, /fetch|error|network|failed/i)
  assert.match(LOCAL_SAVE_UNCONFIRMED_MESSAGE, /não foi possível confirmar o salvamento/i)
  assert.match(LOCAL_SAVE_UNCONFIRMED_MESSAGE, /continuam na tela/)
  assert.match(LOCAL_SAVE_UNCONFIRMED_MESSAGE, /salve de novo/)
  assert.match(LOCAL_SAVE_UNCONFIRMED_MESSAGE, /não será duplicado/)
})

test('REL-FIX-023 AC7 (D4): error vazio, só espaços ou não string usa a reserva; texto com conteúdo segue igual', () => {
  const fallbackCases: Array<[string, { ok?: boolean; error?: string } | null]> = [
    ['error vazio', { ok: false, error: '' }],
    ['error só com espaços', { ok: false, error: '   ' }],
    ['error só com quebra e tabulação', { ok: false, error: '\n\t' }],
    ['error ausente', { ok: false }],
    // Formas que a rota não emite hoje; o cast é só do teste.
    ['error null', { ok: false, error: null as never }],
    ['corpo null', null],
    ['error número', { ok: false, error: 123 as never }],
    ['error false', { ok: false, error: false as never }],
    ['error objeto', { ok: false, error: {} as never }],
    ['error lista', { ok: false, error: ['x', 'y'] as never }],
  ]
  for (const [label, body] of fallbackCases) {
    const message = localSaveResponseMessage(body)
    assert.equal(message, FALLBACK, label)
    assert.notEqual(message, '', label)
    for (const forbidden of ['123', 'false', '[object Object]', 'x,y']) {
      assert.ok(!message.includes(forbidden), `${label}: contém ${forbidden}`)
    }
  }
  assert.equal(localSaveResponseMessage({ ok: false, error: 'Laudo não encontrado' }), 'Laudo não encontrado')
  // Um único caractere visível já é texto com conteúdo (D4).
  assert.equal(localSaveResponseMessage({ ok: false, error: 'x' }), 'x')
  // Texto com conteúdo é devolvido como veio, sem aparar.
  assert.equal(localSaveResponseMessage({ ok: false, error: '  Laudo não encontrado\n' }), '  Laudo não encontrado\n')
  const shown = localSaveFailureMessage(new LocalSaveResponseError(localSaveResponseMessage({ ok: false, error: '' })))
  assert.equal(shown, FALLBACK)
  assert.notEqual(shown, '')
})

test('REL-FIX-031 AC5 (TEST-RF23-05): error visível sem letra (número, pontuação, símbolo, travessão) volta igual, sem aparar', () => {
  // D5 do @po: cada texto derruba uma regra mais estreita que "algum caractere que não seja espaço":
  // '409' não tem letra; '!!!' nem letra nem número; '+++' nem pontuação; o travessão está fora do ASCII.
  for (const text of ['409', '!!!', '+++', '\u2014']) {
    assert.equal(localSaveResponseMessage({ ok: false, error: text }), text, JSON.stringify(text))
  }
  assert.equal(localSaveResponseMessage({ ok: false, error: '  409\n' }), '  409\n')
  assert.equal(localSaveFailureMessage(new LocalSaveResponseError(localSaveResponseMessage({ ok: false, error: '409' }))), '409')
})
