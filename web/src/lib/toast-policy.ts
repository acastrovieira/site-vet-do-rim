/**
 * Política de toasts (ITER-005, AC17; D6; especificação, seção 5.3).
 * Sem React e sem DOM: testável por `node:test` e contada no piso de `src/lib/**`.
 *
 * - `error` e `warning` são persistentes (ficam até o usuário dispensar).
 * - `success` e `info` expiram em 8 s; o tempo pausa com ponteiro ou foco na área.
 * - Toast idêntico (tipo, título e mensagem) agrupa: `count` sobe, vai para o fim.
 * - Até 5 visíveis; ao passar, sai o mais antigo que expira. Erro e aviso nunca
 *   são despejados: se sobrar persistente demais, o excesso fica oculto atrás de
 *   um botão ("Mais {n} notificações"), sem perder mensagem.
 */

export type ToastType = 'error' | 'success' | 'info' | 'warning'

export interface NewToast {
  type: ToastType
  title: string
  message?: string
}

export interface ToastEntry extends NewToast {
  id: string
  /** Quantas vezes o mesmo toast chegou enquanto visível (agrupamento). */
  count: number
}

export const TOAST_EXPIRING_MS = 8000
export const TOAST_MAX_VISIBLE = 5

export function isPersistentToast(type: ToastType): boolean {
  return type === 'error' || type === 'warning'
}

/** Duração em ms, ou `null` para persistente. */
export function toastDuration(type: ToastType): number | null {
  return isPersistentToast(type) ? null : TOAST_EXPIRING_MS
}

/** Região viva onde o toast é anunciado. */
export function toastLiveRegion(type: ToastType): 'alert' | 'status' {
  return isPersistentToast(type) ? 'alert' : 'status'
}

/** Texto escrito na região viva: "{título}. {mensagem}". */
export function toastAnnouncement(toast: Pick<NewToast, 'title' | 'message'>): string {
  const title = toast.title.trim()
  const message = toast.message?.trim() ?? ''
  if (!message) return title
  const separator = /[.!?…:]$/.test(title) ? ' ' : '. '
  return `${title}${separator}${message}`
}

function sameToast(a: NewToast, b: NewToast): boolean {
  return a.type === b.type && a.title === b.title && (a.message ?? '') === (b.message ?? '')
}

export interface AddToastResult {
  list: ToastEntry[]
  /** Ids que saíram por despejo (só toasts que expiram). */
  evictedIds: string[]
  /** O cartão resultante (novo, ou o existente agrupado, com o id original). */
  entry: ToastEntry
  grouped: boolean
}

export function addToast(
  list: readonly ToastEntry[],
  incoming: NewToast,
  id: string,
  maxVisible: number = TOAST_MAX_VISIBLE,
): AddToastResult {
  const existing = list.find((entry) => sameToast(entry, incoming))
  if (existing) {
    const entry: ToastEntry = { ...existing, count: existing.count + 1 }
    return {
      list: [...list.filter((item) => item.id !== existing.id), entry],
      evictedIds: [],
      entry,
      grouped: true,
    }
  }

  const entry: ToastEntry = {
    id,
    type: incoming.type,
    title: incoming.title,
    message: incoming.message,
    count: 1,
  }
  let next = [...list, entry]
  const evictedIds: string[] = []
  while (next.length > maxVisible) {
    const victim = next.find((item) => item.id !== entry.id && !isPersistentToast(item.type))
    if (!victim) break
    evictedIds.push(victim.id)
    next = next.filter((item) => item.id !== victim.id)
  }
  return { list: next, evictedIds, entry, grouped: false }
}

/** Os mais recentes ficam visíveis; os mais antigos excedentes ficam ocultos. */
export function visibleToasts(
  list: readonly ToastEntry[],
  maxVisible: number = TOAST_MAX_VISIBLE,
  expanded = false,
): { shown: ToastEntry[]; hiddenCount: number } {
  if (expanded || list.length <= maxVisible) return { shown: [...list], hiddenCount: 0 }
  return { shown: list.slice(list.length - maxVisible), hiddenCount: list.length - maxVisible }
}

export function hiddenToastsLabel(count: number): string {
  return `Mais ${count} ${count === 1 ? 'notificação' : 'notificações'}`
}

/* ── Temporizador com pausa ─────────────────────────────── */

export interface ToastTimerState {
  totalMs: number
  remainingMs: number
  /** Instante em que voltou a correr; `null` quando pausado. */
  runningSince: number | null
}

export function startToastTimer(totalMs: number, now: number): ToastTimerState {
  return { totalMs, remainingMs: totalMs, runningSince: now }
}

function remainingAt(state: ToastTimerState, now: number): number {
  if (state.runningSince === null) return state.remainingMs
  return Math.max(0, state.remainingMs - (now - state.runningSince))
}

export function pauseToastTimer(state: ToastTimerState, now: number): ToastTimerState {
  if (state.runningSince === null) return state
  return { totalMs: state.totalMs, remainingMs: remainingAt(state, now), runningSince: null }
}

export function resumeToastTimer(state: ToastTimerState, now: number): ToastTimerState {
  if (state.runningSince !== null) return state
  return { ...state, runningSince: now }
}

/** Fração restante (1 → 0), para a barra de progresso. */
export function timerFraction(state: ToastTimerState, now: number): number {
  if (state.totalMs <= 0) return 0
  return remainingAt(state, now) / state.totalMs
}
