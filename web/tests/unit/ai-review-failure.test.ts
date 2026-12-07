// REL-FIX-027 (B-65): mensagem da revisão da leitura por IA quando confirmar ou
// descartar falha. Resposta do servidor que chegou e não confirmou mostra o
// texto do servidor (ou a reserva da ação); qualquer outro motivo (queda de
// conexão, exceção de `onConfirmed`/`onRejected`, não-Error) mostra um texto fixo
// em português, nunca o texto cru do navegador. Literais escritos à mão, nunca
// importados do código de produção. Dados sintéticos.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  AiReviewResponseError,
  aiReviewFailureMessage,
  aiReviewResponseMessage,
} from '../../src/lib/lab/ai-review-failure.ts'

type Action = 'confirm' | 'reject'

const UNCONFIRMED: Record<Action, string> = {
  confirm: 'Não foi possível saber se a revisão foi registrada. Os valores continuam na tela. Verifique a conexão e confirme de novo: a revisão não será registrada duas vezes.',
  reject: 'Não foi possível saber se a leitura foi descartada. Verifique a conexão e rejeite de novo.',
}
const FALLBACK: Record<Action, string> = {
  confirm: 'Não foi possível confirmar a revisão. Tente novamente.',
  reject: 'Não foi possível descartar a leitura. Tente novamente.',
}
const ACTIONS: Action[] = ['confirm', 'reject']

test('REL-FIX-027 AC1: queda de conexão, exceção e não-Error recebem o texto fixo da ação, nunca reason.message', () => {
  const reasons: Array<[string, unknown]> = [
    ['TypeError sentinela', new TypeError('SENTINELA_INTERNA_rede')],
    ['Chrome/Edge', new TypeError('Failed to fetch')],
    ['Safari', new TypeError('Load failed')],
    ['Firefox', new TypeError('NetworkError when attempting to fetch resource.')],
    ['exceção de onConfirmed', new Error('SENTINELA_INTERNA_callback')],
    ['DOMException NetworkError', new DOMException('SENTINELA_INTERNA_rede', 'NetworkError')],
    ['DOMException AbortError', new DOMException('x', 'AbortError')],
    ['Error com name igual', Object.assign(new Error('SENTINELA_INTERNA_rede'), { name: 'AiReviewResponseError' })],
    ['objeto com name igual', { name: 'AiReviewResponseError', message: 'SENTINELA_INTERNA_rede' }],
    ['string', 'SENTINELA_INTERNA_rede'],
    ['undefined', undefined],
    ['null', null],
    ['número', 42],
  ]
  for (const action of ACTIONS) {
    for (const [label, reason] of reasons) {
      const message = aiReviewFailureMessage(action, reason)
      assert.equal(message, UNCONFIRMED[action], `${action} / ${label}`)
      assert.doesNotMatch(message, /SENTINELA|Failed|Load|NetworkError|fetch/i, `${action} / ${label}`)
    }
  }
})

test('REL-FIX-027 AC2: os textos fixos não afirmam o que o código não prova', () => {
  const confirm = aiReviewFailureMessage('confirm', new TypeError('x'))
  const reject = aiReviewFailureMessage('reject', new TypeError('x'))
  assert.equal(confirm, 'Não foi possível saber se a revisão foi registrada. Os valores continuam na tela. Verifique a conexão e confirme de novo: a revisão não será registrada duas vezes.')
  assert.equal(reject, 'Não foi possível saber se a leitura foi descartada. Verifique a conexão e rejeite de novo.')
  for (const text of [confirm, reject]) {
    assert.doesNotMatch(text, /nada foi|não foi (registrad|descartad|gravad|salv)|falhou|erro|requisição|idempotent/i, text)
    assert.match(text, /^Não foi possível saber se /, text)
    assert.match(text, /de novo/, text)
    assert.doesNotMatch(text, /[—–]|fetch|network|failed/i, text)
    assert.ok(!text.startsWith('Não foi possível confirmar a revisão'), text)
    assert.ok(!text.startsWith('Não foi possível descartar a leitura'), text)
  }
  assert.ok(confirm.includes('Os valores continuam na tela.'))
  assert.ok(confirm.includes('não será registrada duas vezes'))
  for (const promise of ['valores', 'duas vezes', 'não altera']) {
    assert.ok(!reject.includes(promise), `descartar sem promessa: ${promise}`)
  }
})

test('REL-FIX-027 AC3: o texto do servidor segue letra a letra (sem aparar), também pela classe controlada', () => {
  const texts = [
    'Laudo não encontrado.',
    'Este laudo já foi revisado com outros valores. Recarregue a página.',
    '409',
    '!!!',
    '  texto com espaços nas pontas  ',
    'x',
    'Muitas confirmações em sequência. Aguarde e tente novamente.',
  ]
  for (const action of ACTIONS) {
    for (const error of texts) {
      const body = { ok: false, error }
      assert.equal(aiReviewResponseMessage(action, body), error, `${action} / ${JSON.stringify(error)}`)
      assert.equal(
        aiReviewFailureMessage(action, new AiReviewResponseError(aiReviewResponseMessage(action, body))),
        error,
        `${action} / classe / ${JSON.stringify(error)}`,
      )
    }
  }
})

test('REL-FIX-027 AC4: error vazio, só espaços, ausente ou não string usa a reserva da ação, nunca string vazia', () => {
  const errors: Array<[string, unknown]> = [
    ['vazio', ''],
    ['três espaços', '   '],
    ['quebra e tab', '\n\t'],
    ['NBSP', '\u00A0'],
    ['EM SPACE', '\u2003'],
    ['BOM', '\uFEFF'],
    ['null', null],
    ['123', 123],
    ['0', 0],
    ['false', false],
    ['true', true],
    ['objeto', {}],
    ['lista', ['x', 'y']],
  ]
  for (const action of ACTIONS) {
    for (const [label, error] of errors) {
      const message = aiReviewResponseMessage(action, { ok: false, error })
      assert.equal(message, FALLBACK[action], `${action} / ${label}`)
      assert.notEqual(message, '')
      for (const raw of ['123', 'false', '[object Object]', 'x,y']) assert.notEqual(message, raw, `${action} / ${label}`)
      assert.equal(
        aiReviewFailureMessage(action, new AiReviewResponseError(message)),
        FALLBACK[action],
        `${action} / classe / ${label}`,
      )
    }
    for (const [label, body] of [
      ['corpo null', null],
      ['corpo sem error', { ok: false }],
      ['corpo texto', 'texto'],
      ['corpo número', 42],
      ['corpo lista', []],
      ['corpo undefined', undefined],
    ] as Array<[string, unknown]>) {
      assert.equal(aiReviewResponseMessage(action, body), FALLBACK[action], `${action} / ${label}`)
    }
    // A função não confia na classe: mensagem vazia ou só espaços usa a reserva.
    assert.equal(aiReviewFailureMessage(action, new AiReviewResponseError('')), FALLBACK[action], `${action} / classe vazia`)
    assert.equal(aiReviewFailureMessage(action, new AiReviewResponseError('   ')), FALLBACK[action], `${action} / classe só espaços`)
  }
})

test('REL-FIX-027 AC4: caracteres invisíveis voltam como vieram', () => {
  // INFO-RF23-01: decisão da D3 da REL-FIX-027 (mesma regra da D4 da REL-FIX-023:
  // typeof string e trim() !== ''; invisíveis não são tratados como vazio).
  const invisibles = ['\u200B', '\u200C', '\u200D', '\u2060', '\u00AD', '\u3164', '\u2800']
  for (const action of ACTIONS) {
    for (const error of invisibles) {
      const label = `${action} / U+${error.codePointAt(0)?.toString(16).toUpperCase()}`
      assert.equal(aiReviewResponseMessage(action, { ok: false, error }), error, label)
      assert.equal(aiReviewFailureMessage(action, new AiReviewResponseError(error)), error, label)
    }
  }
})

test('REL-FIX-027 AC5: a classe controlada se reconhece só por instanceof; subclasse vale; Error comum nunca', () => {
  const error = new AiReviewResponseError('Laudo não encontrado.')
  assert.equal(error.name, 'AiReviewResponseError')
  assert.ok(error instanceof Error)
  class SubResponseError extends AiReviewResponseError {}
  for (const action of ACTIONS) {
    assert.equal(aiReviewFailureMessage(action, new SubResponseError('Texto do servidor.')), 'Texto do servidor.', action)
    assert.equal(aiReviewFailureMessage(action, new Error('Laudo não encontrado.')), UNCONFIRMED[action], action)
    const lookalike = Object.assign(new Error('SENTINELA_INTERNA_codigo'), { code: 'AiReviewResponseError', name: 'AiReviewResponseError' })
    assert.equal(aiReviewFailureMessage(action, lookalike), UNCONFIRMED[action], action)
    const prototypeless = Object.create(null) as Record<string, unknown>
    prototypeless.message = 'SENTINELA_INTERNA_objeto'
    assert.equal(aiReviewFailureMessage(action, prototypeless), UNCONFIRMED[action], action)
  }
})

test('REL-FIX-027: as ações não se misturam (texto fixo e reserva de uma não valem para a outra)', () => {
  assert.notEqual(aiReviewFailureMessage('confirm', null), aiReviewFailureMessage('reject', null))
  assert.notEqual(aiReviewResponseMessage('confirm', null), aiReviewResponseMessage('reject', null))
  assert.equal(aiReviewResponseMessage('confirm', null), 'Não foi possível confirmar a revisão. Tente novamente.')
  assert.equal(aiReviewResponseMessage('reject', null), 'Não foi possível descartar a leitura. Tente novamente.')
})
