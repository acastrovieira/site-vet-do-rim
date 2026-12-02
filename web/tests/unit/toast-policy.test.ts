import assert from 'node:assert/strict'
import test from 'node:test'

import {
  TOAST_EXPIRING_MS,
  TOAST_MAX_VISIBLE,
  addToast,
  hiddenToastsLabel,
  isPersistentToast,
  pauseToastTimer,
  resumeToastTimer,
  startToastTimer,
  timerFraction,
  toastAnnouncement,
  toastDuration,
  toastLiveRegion,
  visibleToasts,
  type ToastEntry,
} from '../../src/lib/toast-policy.ts'

/**
 * ITER-005, AC17 (D6; especificação, seção 5.3): política de toasts.
 * Erro e aviso persistem até serem dispensados e nunca são despejados;
 * sucesso e informação expiram em 8 s com pausa; repetidos agrupam; até 5 visíveis.
 */

const ok = (title: string) => ({ type: 'success' as const, title })
const err = (title: string) => ({ type: 'error' as const, title })

function fill(entries: Array<{ type: ToastEntry['type']; title: string }>) {
  let list: ToastEntry[] = []
  entries.forEach((entry, index) => {
    list = addToast(list, entry, `t${index}`).list
  })
  return list
}

test('AC17: error e warning são persistentes; success e info expiram em 8 s', () => {
  assert.equal(TOAST_EXPIRING_MS, 8000)
  assert.equal(TOAST_MAX_VISIBLE, 5)
  assert.equal(toastDuration('error'), null)
  assert.equal(toastDuration('warning'), null)
  assert.equal(toastDuration('success'), 8000)
  assert.equal(toastDuration('info'), 8000)
  assert.equal(isPersistentToast('error'), true)
  assert.equal(isPersistentToast('warning'), true)
  assert.equal(isPersistentToast('success'), false)
  assert.equal(isPersistentToast('info'), false)
})

test('AC17: região viva por tipo (alert para error/warning, status para success/info)', () => {
  assert.equal(toastLiveRegion('error'), 'alert')
  assert.equal(toastLiveRegion('warning'), 'alert')
  assert.equal(toastLiveRegion('success'), 'status')
  assert.equal(toastLiveRegion('info'), 'status')
})

test('AC17: anúncio "{título}. {mensagem}" sem pontuação duplicada', () => {
  assert.equal(toastAnnouncement({ title: 'Erro ao salvar', message: 'Tente novamente.' }), 'Erro ao salvar. Tente novamente.')
  assert.equal(toastAnnouncement({ title: 'Tutor cadastrado!', message: 'Agora cadastre o pet.' }), 'Tutor cadastrado! Agora cadastre o pet.')
  assert.equal(toastAnnouncement({ title: 'Pronto.' }), 'Pronto.')
  assert.equal(toastAnnouncement({ title: '  Salvo  ', message: '   ' }), 'Salvo')
})

test('AC17: novo toast entra no fim com count 1', () => {
  const result = addToast([], ok('Salvo'), 'a')
  assert.deepEqual(result.list, [{ id: 'a', type: 'success', title: 'Salvo', message: undefined, count: 1 }])
  assert.deepEqual(result.evictedIds, [])
  assert.equal(result.grouped, false)
  assert.equal(result.entry.id, 'a')
})

test('AC17: repetido (mesmo tipo, título e mensagem) agrupa, vai para o fim e mantém o id', () => {
  let list = fill([err('Falhou'), ok('Salvo')])
  const result = addToast(list, err('Falhou'), 'novo')
  list = result.list
  assert.equal(result.grouped, true)
  assert.equal(result.entry.id, 't0')
  assert.equal(result.entry.count, 2)
  assert.deepEqual(list.map((t) => t.id), ['t1', 't0'])
  // mensagem diferente não agrupa
  const other = addToast(list, { type: 'error', title: 'Falhou', message: 'Outra causa.' }, 'x')
  assert.equal(other.grouped, false)
  assert.equal(other.list.length, 3)
  // tipo diferente não agrupa
  assert.equal(addToast(list, { type: 'warning', title: 'Falhou' }, 'y').grouped, false)
})

test('AC17: acima de 5, sai o mais antigo que expira; erro nunca é despejado', () => {
  const list = fill([err('E1'), ok('S1'), err('E2'), ok('S2'), ok('S3')])
  const result = addToast(list, ok('S4'), 'novo')
  assert.deepEqual(result.evictedIds, ['t1'])
  assert.deepEqual(result.list.map((t) => t.title), ['E1', 'E2', 'S2', 'S3', 'S4'])

  const errors = addToast(result.list, err('E3'), 'e3')
  assert.deepEqual(errors.evictedIds, ['t3'])
  assert.ok(errors.list.some((t) => t.title === 'E1'))
  assert.ok(errors.list.some((t) => t.title === 'E2'))
})

test('AC17: com só persistentes, ninguém é despejado (a lista cresce e o excesso fica oculto)', () => {
  const list = fill([err('E1'), err('E2'), err('E3'), { type: 'warning', title: 'W1' }, err('E4')])
  const result = addToast(list, err('E5'), 'e5')
  assert.deepEqual(result.evictedIds, [])
  assert.equal(result.list.length, 6)

  // um sucesso que chega com 5 persistentes também não é despejado na entrada
  const withSuccess = addToast(result.list, ok('S1'), 's1')
  assert.deepEqual(withSuccess.evictedIds, [])
  assert.equal(withSuccess.list.length, 7)

  const visible = visibleToasts(withSuccess.list)
  assert.equal(visible.shown.length, 5)
  assert.equal(visible.hiddenCount, 2)
  assert.deepEqual(visible.shown.map((t) => t.title), ['E3', 'W1', 'E4', 'E5', 'S1'])
  // expandido mostra todos
  const expanded = visibleToasts(withSuccess.list, TOAST_MAX_VISIBLE, true)
  assert.equal(expanded.shown.length, 7)
  assert.equal(expanded.hiddenCount, 0)
})

test('AC17: despejo respeita maxVisible customizado e nunca remove o recém-chegado', () => {
  const list = fill([ok('S1'), ok('S2')])
  const result = addToast(list, ok('S3'), 'n', 2)
  assert.deepEqual(result.evictedIds, ['t0'])
  assert.deepEqual(result.list.map((t) => t.title), ['S2', 'S3'])
  const visible = visibleToasts(result.list, 2)
  assert.equal(visible.hiddenCount, 0)
})

test('AC17: rótulo do botão de notificações ocultas', () => {
  assert.equal(hiddenToastsLabel(1), 'Mais 1 notificação')
  assert.equal(hiddenToastsLabel(3), 'Mais 3 notificações')
})

test('AC17: temporizador pausa e retoma do tempo restante', () => {
  const started = startToastTimer(8000, 1000)
  assert.deepEqual(started, { totalMs: 8000, remainingMs: 8000, runningSince: 1000 })
  assert.equal(timerFraction(started, 1000), 1)

  const paused = pauseToastTimer(started, 3000)
  assert.deepEqual(paused, { totalMs: 8000, remainingMs: 6000, runningSince: null })
  assert.equal(timerFraction(paused, 99_999), 0.75)
  // pausar de novo não muda
  assert.deepEqual(pauseToastTimer(paused, 50_000), paused)

  const resumed = resumeToastTimer(paused, 10_000)
  assert.deepEqual(resumed, { totalMs: 8000, remainingMs: 6000, runningSince: 10_000 })
  // retomar o que já corre não muda
  assert.deepEqual(resumeToastTimer(resumed, 12_000), resumed)
  assert.equal(timerFraction(resumed, 13_000), 0.375)

  // nunca negativo
  assert.equal(pauseToastTimer(resumed, 99_000).remainingMs, 0)
  assert.equal(timerFraction(resumed, 99_000), 0)
  assert.equal(timerFraction({ totalMs: 0, remainingMs: 0, runningSince: null }, 0), 0)
})
