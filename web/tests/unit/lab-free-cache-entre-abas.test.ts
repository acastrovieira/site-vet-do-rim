// REL-FIX-001 (AC3): a aba que recebe o lock com a cópia local do
// `localStorage` ainda sem a gravação da outra aba não pode gravar por cima.
//
// No Chromium cada aba lê o `localStorage` de uma cópia própria; a gravação de
// outra aba chega por mensagem assíncrona, sem ordem garantida em relação à
// concessão do Web Lock. Aqui o "processo do navegador" é simulado: um
// armazenamento de verdade (`BrowserStorage`), uma cópia por aba (`FakeTab`) que
// só é atualizada quando o teste chama `deliver()`, e um gerenciador de locks
// único (`FakeLockManager`, com `request` e `query`). Cada aba usa sua própria
// instância do módulo `storage.ts` (import com query string).
//
// A ordem é forçada por eventos do dublê, sem tempo: a aba A conclui a gravação
// inteira; só então a aba B começa, com a cópia antiga; a gravação de A só é
// entregue a B depois que B leu o estado antigo dentro do lock E consultou os
// marcadores (`locks.query`), e depois de o laço de eventos esvaziar as
// microtarefas (`setImmediate`: B já decidiu, ou gravou ou está esperando), ou
// quando B termina. Assim só a lógica nova pode produzir o CONFLICT: a leitura
// dupla de `readFreeLabState` e a guarda de `commitState` já passaram quando a
// entrega acontece. O teto da espera usa o relógio simulado do `node:test`.
import assert from 'node:assert/strict'
import test from 'node:test'
import type * as StorageModule from '../../src/lib/lab-free/storage.ts'
import type { FreeLabExam, FreePatient } from '../../src/lib/lab-free/types.ts'

type StorageApi = typeof StorageModule
type LockMode = 'exclusive' | 'shared'
type LockCallback = (lock: { name: string; mode: LockMode }) => unknown
type LockOptions = { mode?: LockMode; signal?: AbortSignal }

const STATE_KEY = 'vetdorim_free_state_v2'
const MUTATION_LOCK = 'vetdorim:free-lab:state'
const STORAGE_MODULE = new URL('../../src/lib/lab-free/storage.ts', import.meta.url).href

let moduleInstance = 0
async function loadTabModule(): Promise<StorageApi> {
  moduleInstance += 1
  return import(`${STORAGE_MODULE}?aba=${moduleInstance}`)
}

/** Gerenciador de Web Locks do processo do navegador: FIFO por nome, com `query`. */
class FakeLockManager {
  private readonly held: { name: string; mode: LockMode }[] = []
  private readonly queue: { name: string; mode: LockMode; grant: () => void }[] = []

  onQuery: (() => void) | null = null

  heldNames() {
    return this.held.map((lock) => lock.name)
  }

  isHeld(name: string) {
    return this.held.some((lock) => lock.name === name)
  }

  async request(name: string, optionsOrCallback: LockOptions | LockCallback, maybeCallback?: LockCallback) {
    const callback = typeof optionsOrCallback === 'function' ? optionsOrCallback : maybeCallback
    const options = typeof optionsOrCallback === 'function' ? {} : optionsOrCallback
    if (!callback) throw new TypeError('callback ausente')
    const mode = options.mode ?? 'exclusive'
    const entry = { name, mode, grant: () => {} }
    await new Promise<void>((resolve, reject) => {
      entry.grant = resolve
      options.signal?.addEventListener('abort', () => {
        const index = this.queue.indexOf(entry)
        if (index < 0) return
        this.queue.splice(index, 1)
        reject(new DOMException('Aborted', 'AbortError'))
      }, { once: true })
      this.queue.push(entry)
      this.pump()
    })
    try {
      return await callback({ name, mode })
    } finally {
      this.held.splice(this.held.indexOf(entry), 1)
      this.pump()
    }
  }

  async query() {
    this.onQuery?.()
    return {
      held: this.held.map(({ name, mode }) => ({ name, mode })),
      pending: this.queue.map(({ name, mode }) => ({ name, mode })),
    }
  }

  private pump() {
    for (let index = 0; index < this.queue.length;) {
      const waiter = this.queue[index]
      const earlierSameName = this.queue.slice(0, index).some((other) => other.name === waiter.name)
      const holders = this.held.filter((lock) => lock.name === waiter.name)
      const grantable = !earlierSameName && (
        waiter.mode === 'shared'
          ? holders.every((lock) => lock.mode === 'shared')
          : holders.length === 0
      )
      if (!grantable) {
        index += 1
        continue
      }
      this.queue.splice(index, 1)
      this.held.push(waiter)
      waiter.grant()
    }
  }
}

/** Armazenamento do processo do navegador: vale a última escrita recebida. */
class BrowserStorage {
  readonly values = new Map<string, string>()
}

/** Uma aba: cópia local do `localStorage`, `window` com eventos `storage`. */
class FakeTab {
  private readonly browser: BrowserStorage
  private readonly cache: Map<string, string>
  private readonly listeners = new Set<(event: StorageEvent) => void>()
  private readonly onStateRead: () => void
  readonly storage: Storage
  readonly window: Pick<Window, 'addEventListener' | 'removeEventListener'>

  constructor(
    browser: BrowserStorage,
    hooks: { onStateRead?: () => void } = {},
  ) {
    this.browser = browser
    this.cache = new Map(browser.values)
    this.onStateRead = hooks.onStateRead ?? (() => {})
    const cache = this.cache
    const onStateRead = this.onStateRead
    this.storage = {
      get length() { return cache.size },
      clear() {
        cache.clear()
        browser.values.clear()
      },
      key(index: number) { return [...cache.keys()][index] ?? null },
      getItem(key: string) {
        if (key === STATE_KEY) onStateRead()
        return cache.get(key) ?? null
      },
      setItem(key: string, value: string) {
        cache.set(key, value)
        browser.values.set(key, value)
      },
      removeItem(key: string) {
        cache.delete(key)
        browser.values.delete(key)
      },
    }
    this.window = {
      addEventListener: ((type: string, listener: (event: StorageEvent) => void) => {
        if (type !== 'storage') return
        this.listeners.add(listener)
      }) as Window['addEventListener'],
      removeEventListener: ((type: string, listener: (event: StorageEvent) => void) => {
        if (type === 'storage') this.listeners.delete(listener)
      }) as Window['removeEventListener'],
    }
  }

  /** Entrega a esta aba um `clear()` feito em outra aba (um único evento com `key === null`). */
  deliverClear() {
    this.cache.clear()
    const event = { key: null, oldValue: null, newValue: null, storageArea: this.storage } as StorageEvent
    for (const listener of [...this.listeners]) listener(event)
  }

  /** Entrega a esta aba as gravações das outras abas (cópia + evento `storage`). */
  deliver() {
    const keys = new Set([...this.cache.keys(), ...this.browser.values.keys()])
    for (const key of keys) {
      const oldValue = this.cache.get(key) ?? null
      const newValue = this.browser.values.get(key) ?? null
      if (oldValue === newValue) continue
      if (newValue === null) this.cache.delete(key)
      else this.cache.set(key, newValue)
      const event = { key, oldValue, newValue, storageArea: this.storage } as StorageEvent
      for (const listener of [...this.listeners]) listener(event)
    }
  }
}

function installTab(tab: FakeTab, locks: FakeLockManager) {
  Object.defineProperty(globalThis, 'window', { configurable: true, value: tab.window })
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: tab.storage })
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { locks } })
}

function saveGlobals() {
  const descriptors = ['window', 'localStorage', 'navigator'].map((name) => (
    [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const
  ))
  return () => {
    for (const [name, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor)
      else Reflect.deleteProperty(globalThis, name)
    }
  }
}

type Settled<T> = { status: 'fulfilled'; value: T } | { status: 'rejected'; reason: unknown }
type RaceResult = Settled<unknown> | { status: 'pending' }

/** Próxima macrotarefa: as microtarefas pendentes (decisão de B) já rodaram. */
function nextMacrotask() {
  return new Promise<void>((resolve) => { setImmediate(resolve) })
}

/**
 * A aba A faz `seed` e depois `actA` (completa); a aba B nasce depois do `seed`
 * (cópia em dia até ali), não recebe a gravação de `actA` e roda `actB` com a
 * revisão que via. Quando B já leu o estado antigo dentro do lock, consultou os
 * marcadores e esvaziou as microtarefas (ou terminou), roda `whenStalled`
 * (padrão: entregar a B a gravação de A).
 */
async function raceWithStaleTab<T>(options: {
  seed?: (tabA: StorageApi) => Promise<unknown>
  actA: (tabA: StorageApi) => Promise<unknown>
  actB: (tabB: StorageApi) => Promise<T>
  whenStalled?: (tabB: FakeTab) => void
  /** Só para o teto: o desfecho tem de sair das microtarefas disparadas por `whenStalled`. */
  settlesWithinMacrotask?: boolean
}) {
  const restore = saveGlobals()
  const browser = new BrowserStorage()
  const locks = new FakeLockManager()
  try {
    const moduleA = await loadTabModule()
    const moduleB = await loadTabModule()
    const tabA = new FakeTab(browser)
    installTab(tabA, locks)
    await options.seed?.(moduleA)

    let markStaleRead!: () => void
    const staleReadUnderLock = new Promise<void>((resolve) => { markStaleRead = resolve })
    const tabB = new FakeTab(browser, {
      onStateRead: () => { if (locks.isHeld(MUTATION_LOCK)) markStaleRead() },
    })

    installTab(tabA, locks)
    await options.actA(moduleA)
    const committedByA = browser.values.get(STATE_KEY)

    let markQueried!: () => void
    const queriedByB = new Promise<void>((resolve) => { markQueried = resolve })
    locks.onQuery = () => markQueried()
    installTab(tabB, locks)
    const outcome: Promise<Settled<T>> = options.actB(moduleB).then(
      (value) => ({ status: 'fulfilled', value }),
      (reason: unknown) => ({ status: 'rejected', reason }),
    )
    await staleReadUnderLock
    await Promise.race([outcome, queriedByB.then(nextMacrotask)])
    locks.onQuery = null
    ;(options.whenStalled ?? ((tab: FakeTab) => tab.deliver()))(tabB)
    const result: RaceResult = options.settlesWithinMacrotask
      ? await Promise.race([outcome, nextMacrotask().then(() => ({ status: 'pending' as const }))])
      : await outcome
    return { result, browser, committedByA, moduleB, locks }
  } finally {
    restore()
  }
}

function assertConflictWithoutOverwrite(
  run: { result: RaceResult; browser: BrowserStorage; committedByA: string | undefined },
  operation: string,
) {
  assert.equal(
    run.result.status,
    'rejected',
    `${operation}: a aba com cópia antiga gravou com sucesso sobre a revisão confirmada pela outra aba (gravação perdida em silêncio)`,
  )
  assert.ok(run.result.status === 'rejected')
  const reason = run.result.reason as { name?: string; code?: string }
  assert.equal(reason.name, 'FreeLabStorageError')
  assert.equal(reason.code, 'CONFLICT', `${operation}: esperado CONFLICT, recebido ${reason.code}`)
  assert.equal(
    run.browser.values.get(STATE_KEY),
    run.committedByA,
    `${operation}: o documento gravado pela outra aba foi sobrescrito`,
  )
}

function storedState(browser: BrowserStorage) {
  return JSON.parse(browser.values.get(STATE_KEY) ?? 'null') as {
    revision: number
    patients: FreePatient[]
    exams: FreeLabExam[]
  }
}

const createdAt = '2026-12-05T12:00:00.000Z'
function patient(id: string, petName: string, tutorName: string): FreePatient {
  return { id, petName, species: 'Canino', breed: '', sex: 'Macho', birthDate: '', tutorName, createdAt }
}
function exam(id: string, patientId: string): FreeLabExam {
  return {
    id,
    patientId,
    examDate: '2026-12-01',
    labName: 'Laboratório Sintético',
    parameters: [{ name: 'Creatinina', value: '1.2', unit: 'mg/dL' }],
    createdAt,
  }
}

const patientA = patient('patient-aba-a', 'Paciente Aba A', 'Tutor A')
const patientB = patient('patient-aba-b', 'Paciente Aba B', 'Tutor B')

test('REL-FIX-001 savePatient: aba com cópia antiga recebe CONFLICT e o reenvio grava revisão 2', async () => {
  const run = await raceWithStaleTab({
    actA: (tab) => tab.savePatient(patientA, 0),
    actB: (tab) => tab.savePatient(patientB, 0),
  })
  assertConflictWithoutOverwrite(run, 'savePatient')

  // Rascunho preservado: o reenvio com a revisão atualizada grava os dois.
  const restore = saveGlobals()
  try {
    const locks = new FakeLockManager()
    installTab(new FakeTab(run.browser), locks)
    const snapshot = await run.moduleB.getFreeLabSnapshot()
    assert.equal(snapshot.revision, 1)
    const resubmitted = await run.moduleB.savePatient(patientB, snapshot.revision)
    assert.equal(resubmitted.revision, 2)
    assert.deepEqual(storedState(run.browser).patients.map((item) => item.id), [patientA.id, patientB.id])
  } finally {
    restore()
  }
})

test('REL-FIX-001 saveExam: aba com cópia antiga não apaga o exame salvo na outra aba', async () => {
  const run = await raceWithStaleTab({
    seed: (tab) => tab.savePatient(patientA, 0),
    actA: (tab) => tab.saveExam(exam('exam-aba-a', patientA.id), 1),
    actB: (tab) => tab.saveExam(exam('exam-aba-b', patientA.id), 1),
  })
  assertConflictWithoutOverwrite(run, 'saveExam')
  assert.deepEqual(storedState(run.browser).exams.map((item) => item.id), ['exam-aba-a'])
})

test('REL-FIX-001 deletePatient: exclusão com cópia antiga não apaga o que a outra aba acabou de gravar', async () => {
  const run = await raceWithStaleTab({
    seed: (tab) => tab.savePatient(patientA, 0),
    actA: (tab) => tab.saveExam(exam('exam-aba-a', patientA.id), 1),
    actB: (tab) => tab.deletePatient(patientA.id, 1),
  })
  assertConflictWithoutOverwrite(run, 'deletePatient')
  const state = storedState(run.browser)
  assert.deepEqual(state.patients.map((item) => item.id), [patientA.id])
  assert.deepEqual(state.exams.map((item) => item.id), ['exam-aba-a'])
})

test('REL-FIX-001 deleteExam: exclusão com cópia antiga não apaga o exame novo da outra aba', async () => {
  const run = await raceWithStaleTab({
    seed: async (tab) => {
      await tab.savePatient(patientA, 0)
      await tab.saveExam(exam('exam-1', patientA.id), 1)
    },
    actA: (tab) => tab.saveExam(exam('exam-aba-a', patientA.id), 2),
    actB: (tab) => tab.deleteExam('exam-1', 2),
  })
  assertConflictWithoutOverwrite(run, 'deleteExam')
  assert.deepEqual(storedState(run.browser).exams.map((item) => item.id), ['exam-1', 'exam-aba-a'])
})

test('REL-FIX-001 teto: cópia que nunca alcança a gravação publicada termina em BUSY e nada é gravado', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const run = await raceWithStaleTab({
    actA: (tab) => tab.savePatient(patientA, 0),
    actB: (tab) => tab.savePatient(patientB, 0),
    // A gravação de A nunca chega a B; o relógio simulado chega ao teto.
    whenStalled: () => t.mock.timers.tick(3_000),
    settlesWithinMacrotask: true,
  })
  assert.notEqual(run.result.status, 'pending', 'a espera não terminou no teto')
  assert.equal(
    run.result.status,
    'rejected',
    'a aba com cópia antiga gravou sem nunca receber a gravação da outra aba',
  )
  assert.ok(run.result.status === 'rejected')
  assert.equal((run.result.reason as { code?: string }).code, 'BUSY')
  assert.equal(run.browser.values.get(STATE_KEY), run.committedByA, 'algo foi gravado depois do teto')
})

const COMMIT_MARKER_PREFIX = `${MUTATION_LOCK}:commit:`

test('REL-FIX-001 marcador: nova gravação da mesma aba solta o marcador anterior', async () => {
  const restore = saveGlobals()
  try {
    const browser = new BrowserStorage()
    const locks = new FakeLockManager()
    const tab = await loadTabModule()
    installTab(new FakeTab(browser), locks)
    await tab.savePatient(patientA, 0)
    await tab.savePatient(patientB, 1)
    await nextMacrotask()
    const markers = locks.heldNames().filter((name) => name.startsWith(COMMIT_MARKER_PREFIX))
    assert.equal(markers.length, 1, `marcadores da mesma aba acumulados: ${markers.length}`)
    assert.match(markers[0], /:2$/)
  } finally {
    restore()
  }
})

/**
 * Roda `operation` na aba instalada e devolve o desfecho. Se, depois da
 * consulta aos marcadores e de esvaziar as microtarefas, a operação ainda
 * estiver esperando, o relógio simulado vai ao teto (o desfecho vira BUSY).
 */
async function settleOrHitCeiling<T>(
  t: { mock: { timers: { tick: (ms: number) => void } } },
  locks: FakeLockManager,
  operation: () => Promise<T>,
): Promise<RaceResult> {
  let markQueried!: () => void
  const queried = new Promise<void>((resolve) => { markQueried = resolve })
  locks.onQuery = () => markQueried()
  const outcome: Promise<Settled<T>> = operation().then(
    (value) => ({ status: 'fulfilled', value }),
    (reason: unknown) => ({ status: 'rejected', reason }),
  )
  await Promise.race([outcome, queried.then(nextMacrotask)])
  locks.onQuery = null
  t.mock.timers.tick(3_000)
  return Promise.race([outcome, nextMacrotask().then(() => ({ status: 'pending' as const }))])
}

function assertSavedFirstTry(result: RaceResult, via: string) {
  const reason = result.status === 'rejected' ? (result.reason as { code?: string }).code : result.status
  assert.equal(result.status, 'fulfilled', `${via}: a aba não voltou a gravar de primeira (${reason})`)
}

test('REL-FIX-001 dados apagados na própria aba: a aba solta o próprio marcador e grava de primeira', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const restore = saveGlobals()
  try {
    const browser = new BrowserStorage()
    const locks = new FakeLockManager()
    const moduleA = await loadTabModule()
    const tabA = new FakeTab(browser)
    installTab(tabA, locks)
    await moduleA.savePatient(patientA, 0)

    // Na própria aba não há evento `storage`.
    tabA.storage.removeItem(STATE_KEY)
    const snapshot = await moduleA.getFreeLabSnapshot()
    assert.equal(snapshot.revision, 0)
    const result = await settleOrHitCeiling(t, locks, () => moduleA.savePatient(patientB, snapshot.revision))
    assertSavedFirstTry(result, 'apagado na própria aba')
    const state = storedState(browser)
    assert.equal(state.revision, 1)
    assert.deepEqual(state.patients.map((item) => item.id), [patientB.id])
  } finally {
    restore()
  }
})

test('REL-FIX-001 dados apagados em outra aba: o evento storage solta o marcador e as outras abas gravam de primeira', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const restore = saveGlobals()
  try {
    const browser = new BrowserStorage()
    const locks = new FakeLockManager()
    const moduleA = await loadTabModule()
    const moduleC = await loadTabModule()
    const tabA = new FakeTab(browser)
    installTab(tabA, locks)
    await moduleA.savePatient(patientA, 0)

    const tabC = new FakeTab(browser)
    installTab(tabC, locks)
    tabC.storage.removeItem(STATE_KEY)
    tabA.deliver()

    const snapshot = await moduleC.getFreeLabSnapshot()
    assert.equal(snapshot.revision, 0)
    const result = await settleOrHitCeiling(t, locks, () => moduleC.savePatient(patientB, snapshot.revision))
    assertSavedFirstTry(result, 'apagado em outra aba')
    const state = storedState(browser)
    assert.equal(state.revision, 1)
    assert.deepEqual(state.patients.map((item) => item.id), [patientB.id])
  } finally {
    restore()
  }
})

test('REL-FIX-001 dados apagados na própria aba: tentativa com revisão antiga dá CONFLICT e já libera as outras abas', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const restore = saveGlobals()
  try {
    const browser = new BrowserStorage()
    const locks = new FakeLockManager()
    const moduleA = await loadTabModule()
    const moduleC = await loadTabModule()
    const tabA = new FakeTab(browser)
    installTab(tabA, locks)
    await moduleA.savePatient(patientA, 0)

    // A tela de A ainda mostra a revisão 1 quando os dados somem na própria aba.
    tabA.storage.removeItem(STATE_KEY)
    const attemptA = await settleOrHitCeiling(t, locks, () => moduleA.savePatient(patientB, 1))
    assert.equal(attemptA.status, 'rejected')
    assert.ok(attemptA.status === 'rejected')
    assert.equal((attemptA.reason as { code?: string }).code, 'CONFLICT')
    await nextMacrotask()

    // Outra aba, que só vê os dados apagados, grava sem esperar A gravar de novo.
    const tabC = new FakeTab(browser)
    installTab(tabC, locks)
    const result = await settleOrHitCeiling(t, locks, () => moduleC.savePatient(patientB, 0))
    assertSavedFirstTry(result, 'outra aba depois da tentativa de A')
  } finally {
    restore()
  }
})

test('REL-FIX-001 dados trocados por uma revisão anterior do mesmo documento: a aba grava de primeira', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const restore = saveGlobals()
  try {
    const browser = new BrowserStorage()
    const locks = new FakeLockManager()
    const moduleA = await loadTabModule()
    const tabA = new FakeTab(browser)
    installTab(tabA, locks)
    await moduleA.savePatient(patientA, 0)
    const revisionOne = browser.values.get(STATE_KEY) ?? ''
    await moduleA.savePatient(patientB, 1)

    tabA.storage.setItem(STATE_KEY, revisionOne)
    const snapshot = await moduleA.getFreeLabSnapshot()
    assert.equal(snapshot.revision, 1)
    const result = await settleOrHitCeiling(t, locks, () => moduleA.savePatient(patientB, snapshot.revision))
    assertSavedFirstTry(result, 'revisão anterior restaurada')
    assert.equal(storedState(browser).revision, 2)
  } finally {
    restore()
  }
})

/**
 * Roda `operation` na aba instalada; se, depois da consulta aos marcadores e de
 * esvaziar as microtarefas, ela ainda não terminou, roda `whenStalled` (em
 * geral, entregar a gravação pendente) e devolve o desfecho.
 */
async function settleAfterStall<T>(
  locks: FakeLockManager,
  operation: () => Promise<T>,
  whenStalled: () => void,
): Promise<RaceResult> {
  let markQueried!: () => void
  const queried = new Promise<void>((resolve) => { markQueried = resolve })
  locks.onQuery = () => markQueried()
  const outcome: Promise<Settled<T>> = operation().then(
    (value) => ({ status: 'fulfilled', value }),
    (reason: unknown) => ({ status: 'rejected', reason }),
  )
  await Promise.race([outcome, queried.then(nextMacrotask)])
  locks.onQuery = null
  whenStalled()
  return outcome
}

function resultCode(result: RaceResult) {
  return result.status === 'rejected' ? (result.reason as { code?: string }).code : result.status
}

test('REL-FIX-001 marcador mantido: leitura em dia sem gravar (no-op e CONFLICT) não solta o marcador; aba com cópia antiga recebe CONFLICT', async () => {
  const restore = saveGlobals()
  try {
    const browser = new BrowserStorage()
    const locks = new FakeLockManager()
    const moduleA = await loadTabModule()
    const moduleB = await loadTabModule()
    const tabA = new FakeTab(browser)
    const tabB = new FakeTab(browser) // cópia vazia; só recebe a gravação de A no `deliver`
    installTab(tabA, locks)
    await moduleA.savePatient(patientA, 0)
    const committedByA = browser.values.get(STATE_KEY)

    // A lê dentro do lock com a cópia em dia e não grava: exclusão de item inexistente e conflito.
    const noop = await settleAfterStall(locks, () => moduleA.deletePatient('patient-inexistente', 1), () => {})
    assert.equal(noop.status, 'fulfilled')
    const conflict = await settleAfterStall(locks, () => moduleA.savePatient(patientB, 0), () => {})
    assert.equal(resultCode(conflict), 'CONFLICT')
    await nextMacrotask()

    installTab(tabB, locks)
    const result = await settleAfterStall(locks, () => moduleB.savePatient(patientB, 0), () => tabB.deliver())
    assert.equal(
      resultCode(result),
      'CONFLICT',
      'a aba com cópia antiga gravou: a aba A soltou o próprio marcador sem os dados terem sido apagados',
    )
    assert.equal(browser.values.get(STATE_KEY), committedByA)
  } finally {
    restore()
  }
})

test('REL-FIX-001 marcador antigo já solto não faz ignorar o marcador vigente de outra aba', async () => {
  const restore = saveGlobals()
  try {
    const browser = new BrowserStorage()
    const locks = new FakeLockManager()
    const moduleA = await loadTabModule()
    const moduleB = await loadTabModule()
    const tabA = new FakeTab(browser)
    installTab(tabA, locks)
    await moduleA.savePatient(patientA, 0)
    await moduleA.savePatient(patientB, 1) // A solta o próprio marcador da revisão 1
    await nextMacrotask()

    const tabB = new FakeTab(browser) // B em dia na revisão 2
    installTab(tabB, locks)
    await moduleB.saveExam(exam('exam-aba-b', patientA.id), 2) // marcador vigente de B: revisão 3
    const committedByB = browser.values.get(STATE_KEY)

    installTab(tabA, locks) // A não recebeu a revisão 3
    const result = await settleAfterStall(
      locks,
      () => moduleA.saveExam(exam('exam-aba-a', patientA.id), 2),
      () => tabA.deliver(),
    )
    assert.equal(resultCode(result), 'CONFLICT', 'a aba A gravou sobre a revisão 3 da aba B')
    assert.equal(browser.values.get(STATE_KEY), committedByB)
  } finally {
    restore()
  }
})

test('REL-FIX-001 limpeza geral (clear) em outra aba: evento com key null solta o marcador e a outra aba grava de primeira', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const restore = saveGlobals()
  try {
    const browser = new BrowserStorage()
    const locks = new FakeLockManager()
    const moduleA = await loadTabModule()
    const moduleC = await loadTabModule()
    const tabA = new FakeTab(browser)
    installTab(tabA, locks)
    await moduleA.savePatient(patientA, 0)

    const tabC = new FakeTab(browser)
    installTab(tabC, locks)
    tabC.storage.clear()
    tabA.deliverClear()

    const snapshot = await moduleC.getFreeLabSnapshot()
    assert.equal(snapshot.revision, 0)
    const result = await settleOrHitCeiling(t, locks, () => moduleC.savePatient(patientB, snapshot.revision))
    assertSavedFirstTry(result, 'clear em outra aba')
  } finally {
    restore()
  }
})

test('REL-FIX-001 gravação normal de outra aba (newValue não nulo) não solta o marcador próprio', async () => {
  const restore = saveGlobals()
  try {
    const browser = new BrowserStorage()
    const locks = new FakeLockManager()
    const moduleA = await loadTabModule()
    const moduleB = await loadTabModule()
    const tabA = new FakeTab(browser)
    const tabB = new FakeTab(browser) // cópia vazia
    installTab(tabA, locks)
    await moduleA.savePatient(patientA, 0)

    // Aba de versão anterior (sem marcador) grava a revisão 2 diretamente; A recebe o evento.
    const tabOld = new FakeTab(browser)
    const revisionOne = JSON.parse(browser.values.get(STATE_KEY) ?? '{}') as Record<string, unknown> & { patients: FreePatient[] }
    tabOld.storage.setItem(STATE_KEY, JSON.stringify({
      ...revisionOne,
      revision: 2,
      updatedAt: '2026-12-05T13:00:00.000Z',
      patients: [...revisionOne.patients, patient('patient-aba-antiga', 'Paciente Aba Antiga', 'Tutor C')],
    }))
    const committedByOld = browser.values.get(STATE_KEY)
    tabA.deliver()
    await nextMacrotask()

    installTab(tabB, locks)
    const result = await settleAfterStall(locks, () => moduleB.savePatient(patientB, 0), () => tabB.deliver())
    assert.equal(
      resultCode(result),
      'CONFLICT',
      'a aba com cópia antiga gravou: o evento de uma gravação comum fez a aba A soltar o marcador',
    )
    assert.equal(browser.values.get(STATE_KEY), committedByOld)
  } finally {
    restore()
  }
})

test('REL-FIX-001 excluir com cópia antiga um exame que a outra aba já excluiu: sucesso sem gravar', async () => {
  const run = await raceWithStaleTab({
    seed: async (tab) => {
      await tab.savePatient(patientA, 0)
      await tab.saveExam(exam('exam-1', patientA.id), 1)
    },
    actA: (tab) => tab.deleteExam('exam-1', 2),
    actB: (tab) => tab.deleteExam('exam-1', 2),
  })
  assert.equal(run.result.status, 'fulfilled', `esperado sucesso sem gravação, recebido ${resultCode(run.result)}`)
  assert.ok(run.result.status === 'fulfilled')
  const snapshot = run.result.value as { revision: number; exams: FreeLabExam[] }
  assert.equal(snapshot.revision, 3)
  assert.deepEqual(snapshot.exams, [])
  assert.equal(run.browser.values.get(STATE_KEY), run.committedByA, 'a exclusão repetida gravou de novo')
})

// REL-FIX-008 (REL-RF1-06): depois de os dados serem apagados por fora, a aba
// que gravou X solta o marcador; uma aba com a cópia anterior à limpeza não
// pode gravar X por cima do documento novo Y criado por outra aba. A ordem é
// forçada pelo dublê, como acima: a entrega a D só acontece depois de D ter
// lido dentro do lock e consultado os marcadores.

const patientC = patient('patient-aba-c', 'Paciente Aba C', 'Tutor C')
const patientD = patient('patient-aba-d', 'Paciente Aba D', 'Tutor D')

function commitMarkers(locks: FakeLockManager) {
  return locks.heldNames().filter((name) => name.startsWith(COMMIT_MARKER_PREFIX))
}

/**
 * Passos 1 a 5 do AC1: A grava X; D e C nascem com a cópia de X; C apaga a
 * chave v2; A recebe o evento de limpeza; C grava o documento novo Y
 * (`writesByC` vezes). Pré-condição afirmada: só há marcadores de Y. Com
 * `notifyAll`, A e D também recebem a limpeza e as gravações de C.
 */
async function clearThenNewDocument(options: { writesByC?: number; notifyAll?: boolean } = {}) {
  const browser = new BrowserStorage()
  const locks = new FakeLockManager()
  const moduleA = await loadTabModule()
  const moduleC = await loadTabModule()
  const moduleD = await loadTabModule()
  const tabA = new FakeTab(browser)
  installTab(tabA, locks)
  await moduleA.savePatient(patientA, 0)

  const tabD = new FakeTab(browser)
  const tabC = new FakeTab(browser)
  tabC.storage.removeItem(STATE_KEY)
  tabA.deliver()
  if (options.notifyAll) tabD.deliver()
  await nextMacrotask()

  installTab(tabC, locks)
  const writesByC = options.writesByC ?? 1
  for (let revision = 0; revision < writesByC; revision += 1) {
    await moduleC.savePatient(revision === 0 ? patientC : { ...patientC, breed: `Revisão ${revision + 1}` }, revision)
  }
  await nextMacrotask()
  const committedByC = browser.values.get(STATE_KEY)
  const documentY = (JSON.parse(committedByC ?? '{}') as { documentId?: string }).documentId
  const markers = commitMarkers(locks)
  assert.ok(markers.length > 0, 'pré-condição: C não publicou marcador')
  assert.ok(
    markers.every((name) => name.startsWith(`${COMMIT_MARKER_PREFIX}${documentY}:`)),
    `pré-condição: há marcador de outro documento além de Y: ${markers.join(', ')}`,
  )
  if (options.notifyAll) {
    tabA.deliver()
    tabD.deliver()
    await nextMacrotask()
  }
  return { browser, locks, tabA, tabD, moduleA, moduleD, committedByC }
}

function assertNewDocumentKept(browser: BrowserStorage) {
  assert.ok(
    storedState(browser).patients.some((item) => item.id === patientC.id),
    'gravação do documento novo perdida em silêncio',
  )
}

function assertDConcludedOverY(result: RaceResult, browser: BrowserStorage) {
  assert.equal(result.status, 'fulfilled', `D não concluiu (${resultCode(result)})`)
  const state = storedState(browser)
  assert.equal(state.revision, 2)
  assert.deepEqual(state.patients.map((item) => item.id), [patientC.id, patientD.id])
  assert.ok(!state.patients.some((item) => item.id === patientA.id), 'D regravou a cópia anterior à limpeza')
}

test('REL-FIX-008 T1: aba com cópia anterior à limpeza não grava por cima do documento novo de outra aba', async () => {
  const restore = saveGlobals()
  try {
    const { browser, locks, tabD, moduleD } = await clearThenNewDocument()
    installTab(tabD, locks)
    const result = await settleAfterStall(locks, () => moduleD.savePatient(patientD, 1), () => tabD.deliver())
    assertNewDocumentKept(browser)
    assertDConcludedOverY(result, browser)
  } finally {
    restore()
  }
})

test('REL-FIX-008 T1b: D recebe primeiro a limpeza e depois o documento novo, e não perde a gravação de C', async () => {
  const restore = saveGlobals()
  try {
    const { browser, locks, tabD, moduleD } = await clearThenNewDocument()
    installTab(tabD, locks)
    const result = await settleAfterStall(locks, () => moduleD.savePatient(patientD, 1), () => {
      tabD.deliverClear()
      void nextMacrotask().then(() => tabD.deliver())
    })
    assertNewDocumentKept(browser)
    assertDConcludedOverY(result, browser)
  } finally {
    restore()
  }
})

test('REL-FIX-008 T2: documento novo já na revisão 2: D recebe CONFLICT e nada é sobrescrito', async () => {
  const restore = saveGlobals()
  try {
    const { browser, locks, tabD, moduleD, committedByC } = await clearThenNewDocument({ writesByC: 2 })
    installTab(tabD, locks)
    const result = await settleAfterStall(locks, () => moduleD.savePatient(patientD, 1), () => tabD.deliver())
    assertNewDocumentKept(browser)
    assert.equal(resultCode(result), 'CONFLICT')
    assert.equal(browser.values.get(STATE_KEY), committedByC, 'o documento gravado por C foi alterado')
  } finally {
    restore()
  }
})

test('REL-FIX-008 T3: gravação de C nunca chega a D: teto em BUSY e nada é gravado', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const restore = saveGlobals()
  try {
    const { browser, locks, tabD, moduleD, committedByC } = await clearThenNewDocument()
    installTab(tabD, locks)
    const result = await settleOrHitCeiling(t, locks, () => moduleD.savePatient(patientD, 1))
    assertNewDocumentKept(browser)
    assert.equal(resultCode(result), 'BUSY')
    assert.equal(browser.values.get(STATE_KEY), committedByC, 'algo foi gravado depois do teto')
  } finally {
    restore()
  }
})

test('REL-FIX-008 T4: documento escrito por aba sem marcador e nenhum marcador publicado: a aba em dia grava de primeira', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const restore = saveGlobals()
  try {
    const browser = new BrowserStorage()
    const locks = new FakeLockManager()
    const moduleOld = await loadTabModule()
    const moduleB = await loadTabModule()
    // Aba de versão anterior: Web Locks sem `query`, não publica marcador.
    const tabOld = new FakeTab(browser)
    installTab(tabOld, locks)
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { locks: { request: locks.request.bind(locks) } },
    })
    await moduleOld.savePatient(patientA, 0)
    assert.deepEqual(commitMarkers(locks), [])

    installTab(new FakeTab(browser), locks)
    const result = await settleOrHitCeiling(t, locks, () => moduleB.savePatient(patientB, 1))
    assertSavedFirstTry(result, 'documento sem marcador')
    assert.equal(storedState(browser).revision, 2)
  } finally {
    restore()
  }
})

test('REL-FIX-008 T5: limpeza com todas as abas notificadas: A e D, já com o documento novo, gravam de primeira', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const restore = saveGlobals()
  try {
    const { browser, locks, tabA, tabD, moduleA, moduleD } = await clearThenNewDocument({ notifyAll: true })
    installTab(tabA, locks)
    const resultA = await settleOrHitCeiling(t, locks, () => moduleA.savePatient(patientA, 1))
    assertSavedFirstTry(resultA, 'aba A depois da limpeza')
    tabD.deliver()
    await nextMacrotask()

    installTab(tabD, locks)
    const resultD = await settleOrHitCeiling(t, locks, () => moduleD.savePatient(patientD, 2))
    assertSavedFirstTry(resultD, 'aba D depois da limpeza')
    const state = storedState(browser)
    assert.equal(state.revision, 3)
    assert.deepEqual(state.patients.map((item) => item.id), [patientC.id, patientA.id, patientD.id])
  } finally {
    restore()
  }
})

test('REL-FIX-008 T6: outra aba troca o documento por outro (W): a aba dona solta o marcador e a aba nova grava de primeira', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const restore = saveGlobals()
  try {
    const browser = new BrowserStorage()
    const locks = new FakeLockManager()
    const moduleA = await loadTabModule()
    const moduleB = await loadTabModule()
    const tabA = new FakeTab(browser)
    installTab(tabA, locks)
    await moduleA.savePatient(patientA, 0) // A fica parada com o marcador X:1

    const tabOther = new FakeTab(browser)
    const documentX = JSON.parse(browser.values.get(STATE_KEY) ?? '{}') as Record<string, unknown>
    tabOther.storage.setItem(STATE_KEY, JSON.stringify({ ...documentX, documentId: 'documento-w-trocado-por-fora' }))
    tabA.deliver()
    await nextMacrotask()

    installTab(new FakeTab(browser), locks)
    const result = await settleOrHitCeiling(t, locks, () => moduleB.savePatient(patientB, 1))
    assertSavedFirstTry(result, 'documento trocado por outra aba')
    assert.equal(storedState(browser).revision, 2)
  } finally {
    restore()
  }
})

// REL-FIX-008 AC10 (TEST-RF8-01): guardas da A2. Só um documento diferente,
// legível e com `documentId` em texto, gravado na chave v2, solta o marcador
// próprio; qualquer outro evento com `newValue` não nulo o mantém.

test('REL-FIX-008 T7: evento da chave v2 ilegível, sem documentId ou com documentId fora de texto não lança e não solta o marcador próprio', async () => {
  const restore = saveGlobals()
  try {
    const browser = new BrowserStorage()
    const locks = new FakeLockManager()
    const moduleA = await loadTabModule()
    const tabA = new FakeTab(browser)
    installTab(tabA, locks)
    await moduleA.savePatient(patientA, 0) // A fica parada com o marcador X:1
    const markers = commitMarkers(locks)
    assert.equal(markers.length, 1, `pré-condição: esperado um marcador de A, há ${markers.length}`)
    const ownMarker = markers[0]

    const tabOther = new FakeTab(browser)
    const values: [label: string, newValue: string][] = [
      ['ilegível', '{nao-e-json'],
      ['sem documentId', JSON.stringify({ kind: 'x', revision: 3 })],
      ['documentId número', JSON.stringify({ documentId: 42, revision: 3 })],
      ['documentId nulo', JSON.stringify({ documentId: null, revision: 3 })],
      ['JSON null', 'null'],
      ['JSON número', '5'],
      ['JSON array', '[]'],
    ]
    for (const [label, newValue] of values) {
      tabOther.storage.setItem(STATE_KEY, newValue)
      assert.doesNotThrow(() => tabA.deliver(), `o ouvinte de storage lançou exceção com newValue ${label}`)
      await nextMacrotask()
      assert.ok(locks.isHeld(ownMarker), `marcador próprio solto com newValue ${label} na chave v2`)
    }
  } finally {
    restore()
  }
})

test('REL-FIX-008 T8: documento diferente gravado em outra chave (v1 ou alheia) não solta o marcador próprio', async () => {
  const restore = saveGlobals()
  try {
    const browser = new BrowserStorage()
    const locks = new FakeLockManager()
    const moduleA = await loadTabModule()
    const tabA = new FakeTab(browser)
    installTab(tabA, locks)
    await moduleA.savePatient(patientA, 0) // A fica parada com o marcador X:1
    const markers = commitMarkers(locks)
    assert.equal(markers.length, 1, `pré-condição: esperado um marcador de A, há ${markers.length}`)
    const ownMarker = markers[0]

    const tabOther = new FakeTab(browser)
    for (const key of ['vetdorim_free_patients', 'vetdorim_free_state_v1', 'chave-alheia']) {
      tabOther.storage.setItem(key, JSON.stringify({ documentId: 'outro' }))
      tabA.deliver()
      await nextMacrotask()
      assert.ok(locks.isHeld(ownMarker), `marcador próprio solto por evento da chave ${key}`)
    }
  } finally {
    restore()
  }
})

// ---------------------------------------------------------------------------
// REL-FIX-047 (B-50): cada aba registra o token `v2:<documentId>:<revision>` das gravações que
// ela mesma confirmou (`commitState`, depois da conferência e antes do primeiro `await`), e o app
// não mostra "Dados atualizados em outra aba" para um token próprio. Registro por instância do
// módulo (por aba), limitado a 64, o mais antigo sai primeiro. Dados fictícios.
// ---------------------------------------------------------------------------

function storedToken(browser: BrowserStorage) {
  const state = JSON.parse(browser.values.get(STATE_KEY) ?? 'null') as { documentId: string; revision: number }
  return `v2:${state.documentId}:${state.revision}`
}

function tokenParts(token: string) {
  const separator = token.lastIndexOf(':')
  return { prefix: token.slice(0, separator + 1), revision: Number(token.slice(separator + 1)) }
}

test('REL-FIX-047 AC6 (i): as quatro gravações registram o token devolvido; leitura sem gravação não registra', async () => {
  const restore = saveGlobals()
  try {
    const browser = new BrowserStorage()
    const locks = new FakeLockManager()
    const tab = await loadTabModule()
    installTab(new FakeTab(browser), locks)

    const initial = await tab.getFreeLabSnapshot()
    assert.equal(tab.isOwnFreeLabWriteToken(initial.storageToken), false, 'leitura inicial, sem gravação')

    const saved = await tab.savePatient(patientA, 0)
    assert.equal(saved.storageToken, storedToken(browser))
    assert.equal(tab.isOwnFreeLabWriteToken(saved.storageToken), true, 'savePatient')

    const withExam = await tab.saveExam(exam('exam-047', patientA.id), saved.revision)
    assert.equal(withExam.storageToken, storedToken(browser))
    assert.equal(tab.isOwnFreeLabWriteToken(withExam.storageToken), true, 'saveExam')

    const withoutExam = await tab.deleteExam('exam-047', withExam.revision)
    assert.equal(withoutExam.storageToken, storedToken(browser))
    assert.equal(tab.isOwnFreeLabWriteToken(withoutExam.storageToken), true, 'deleteExam')

    const withoutPatient = await tab.deletePatient(patientA.id, withoutExam.revision)
    assert.equal(withoutPatient.storageToken, storedToken(browser))
    assert.equal(withoutPatient.revision, 4)
    assert.equal(tab.isOwnFreeLabWriteToken(withoutPatient.storageToken), true, 'deletePatient')

    const { prefix, revision } = tokenParts(withoutPatient.storageToken)
    assert.equal(tab.isOwnFreeLabWriteToken(`${prefix}${revision + 1}`), false, 'revisão seguinte')
    assert.equal(tab.isOwnFreeLabWriteToken(`v2:documento-alheio:${revision}`), false, 'outro documento')
  } finally {
    restore()
  }
})

test('REL-FIX-047 AC6 (ii): exclusão que não grava, em aba que não gravou a revisão atual, não registra o token', async () => {
  const restore = saveGlobals()
  try {
    const browser = new BrowserStorage()
    const locks = new FakeLockManager()
    const moduleA = await loadTabModule()
    const moduleB = await loadTabModule()
    installTab(new FakeTab(browser), locks)
    const savedByA = await moduleA.savePatient(patientA, 0)

    installTab(new FakeTab(browser), locks)
    const noopPatient = await moduleB.deletePatient('patient-inexistente', savedByA.revision)
    const noopExam = await moduleB.deleteExam('exam-inexistente', savedByA.revision)
    assert.equal(noopPatient.storageToken, savedByA.storageToken, 'pré-condição: nada gravado')
    assert.equal(noopExam.storageToken, savedByA.storageToken, 'pré-condição: nada gravado')
    assert.equal(storedToken(browser), savedByA.storageToken)
    assert.equal(moduleB.isOwnFreeLabWriteToken(noopPatient.storageToken), false, 'deletePatient sem gravação')
    assert.equal(moduleB.isOwnFreeLabWriteToken(noopExam.storageToken), false, 'deleteExam sem gravação')
  } finally {
    restore()
  }
})

test('REL-FIX-047 AC6 (iii): WRITE_FAILED e OUTCOME_UNKNOWN não registram o token da revisão seguinte', async () => {
  const restore = saveGlobals()
  try {
    const browser = new BrowserStorage()
    const locks = new FakeLockManager()
    const tab = await loadTabModule()
    const fakeTab = new FakeTab(browser)
    installTab(fakeTab, locks)
    const saved = await tab.savePatient(patientA, 0)
    const { prefix } = tokenParts(saved.storageToken)
    const nextToken = `${prefix}2`
    const originalSetItem = fakeTab.storage.setItem
    const originalGetItem = fakeTab.storage.getItem

    fakeTab.storage.setItem = () => { throw new Error('cota') }
    await assert.rejects(tab.savePatient(patientB, 1), { code: 'WRITE_FAILED' })
    fakeTab.storage.setItem = originalSetItem
    assert.equal(storedToken(browser), saved.storageToken, 'pré-condição: nada gravado')
    assert.equal(tab.isOwnFreeLabWriteToken(nextToken), false, 'WRITE_FAILED registrou o token')

    for (const verification of ['outro valor', 'exceção'] as const) {
      const before = browser.values.get(STATE_KEY)
      let written = false
      fakeTab.storage.setItem = (key: string, value: string) => {
        originalSetItem.call(fakeTab.storage, key, value)
        if (key === STATE_KEY) written = true
      }
      fakeTab.storage.getItem = (key: string) => {
        if (!written || key !== STATE_KEY) return originalGetItem.call(fakeTab.storage, key)
        if (verification === 'exceção') throw new Error('leitura indisponível')
        return '{"outro":"valor"}'
      }
      await assert.rejects(tab.savePatient(patientB, 1), { code: 'OUTCOME_UNKNOWN' })
      fakeTab.storage.setItem = originalSetItem
      fakeTab.storage.getItem = originalGetItem
      assert.equal(storedToken(browser), nextToken, `pré-condição (${verification}): a revisão seguinte foi gravada`)
      assert.equal(tab.isOwnFreeLabWriteToken(nextToken), false, `OUTCOME_UNKNOWN (${verification}) registrou o token`)
      // Volta ao estado confirmado para a próxima variante.
      if (before !== undefined) originalSetItem.call(fakeTab.storage, STATE_KEY, before)
    }
  } finally {
    restore()
  }
})

test('REL-FIX-047 AC5: duas abas; a gravação de uma não é própria na outra, também na mesma releitura', async () => {
  const restore = saveGlobals()
  try {
    const browser = new BrowserStorage()
    const locks = new FakeLockManager()
    const moduleA = await loadTabModule()
    const moduleB = await loadTabModule()
    const tabA = new FakeTab(browser)
    installTab(tabA, locks)
    const savedByA = await moduleA.savePatient(patientA, 0)

    installTab(new FakeTab(browser), locks)
    const savedByB = await moduleB.savePatient(patientB, savedByA.revision)
    assert.equal(savedByB.revision, 2)

    installTab(tabA, locks)
    tabA.deliver()
    const readByA = await moduleA.getFreeLabSnapshot()
    assert.equal(readByA.storageToken, savedByB.storageToken, 'pré-condição: A lê a gravação de B')
    assert.equal(moduleA.isOwnFreeLabWriteToken(readByA.storageToken), false, 'gravação de B é própria em A')
    assert.equal(moduleA.isOwnFreeLabWriteToken(savedByA.storageToken), true, 'gravação de A em A')
    assert.equal(moduleB.isOwnFreeLabWriteToken(savedByA.storageToken), false, 'gravação de A é própria em B')
    assert.equal(moduleB.isOwnFreeLabWriteToken(savedByB.storageToken), true, 'gravação de B em B')
  } finally {
    restore()
  }
})

test('REL-FIX-047 AC7: o token é registrado antes do primeiro await (marcador da gravação pendente)', async () => {
  const restore = saveGlobals()
  try {
    const browser = new BrowserStorage()
    const locks = new FakeLockManager()
    const tab = await loadTabModule()
    const fakeTab = new FakeTab(browser)
    installTab(fakeTab, locks)
    // Sinal da gravação da chave v2 (sem relógio): o teste espera o `setItem`, não um número de voltas.
    let markWritten!: () => void
    const written = new Promise<void>((resolve) => { markWritten = resolve })
    const originalSetItem = fakeTab.storage.setItem
    fakeTab.storage.setItem = (key: string, value: string) => {
      originalSetItem.call(fakeTab.storage, key, value)
      if (key === STATE_KEY) markWritten()
    }
    // O lock exclusivo da mutação é concedido; o pedido `shared` do marcador nunca é.
    const request = locks.request.bind(locks)
    locks.request = ((name: string, optionsOrCallback: LockOptions | LockCallback, maybeCallback?: LockCallback) => {
      if (typeof optionsOrCallback === 'object' && optionsOrCallback.mode === 'shared') {
        return new Promise(() => {})
      }
      return request(name, optionsOrCallback, maybeCallback)
    }) as FakeLockManager['request']

    let settled = false
    void tab.savePatient(patientA, 0).then(() => { settled = true }, () => { settled = true })
    await written
    // A conferência, o registro e o pedido do marcador rodam nas microtarefas seguintes.
    await nextMacrotask()

    assert.ok(browser.values.has(STATE_KEY), 'pré-condição: a gravação já está no armazenamento')
    assert.equal(settled, false, 'pré-condição: savePatient ainda pendente no marcador')
    assert.equal(tab.isOwnFreeLabWriteToken(storedToken(browser)), true, 'token registrado só depois do await')
  } finally {
    restore()
  }
})

test('REL-FIX-047 AC6 (iv): limite de 64; na 65ª gravação o token mais antigo sai e os demais ficam', async () => {
  const restore = saveGlobals()
  try {
    const browser = new BrowserStorage()
    const locks = new FakeLockManager()
    const tab = await loadTabModule()
    installTab(new FakeTab(browser), locks)
    const tokens: string[] = []
    let revision = 0
    for (let write = 0; write < 65; write += 1) {
      const saved = await tab.savePatient({ ...patientA, petName: `Paciente Aba A ${write}` }, revision)
      revision = saved.revision
      tokens.push(saved.storageToken)
    }
    assert.equal(new Set(tokens).size, 65, 'pré-condição: 65 tokens distintos')
    assert.equal(tab.isOwnFreeLabWriteToken(tokens[0]), false, '1ª gravação continua registrada')
    assert.equal(tab.isOwnFreeLabWriteToken(tokens[1]), true, '2ª gravação saiu antes da hora')
    assert.equal(tab.isOwnFreeLabWriteToken(tokens[64]), true, '65ª gravação não ficou registrada')
  } finally {
    restore()
  }
})

// ---------------------------------------------------------------------------
// REL-FIX-057 (B-108, TEST-RF47-02): a consulta de token próprio compara o token inteiro. A aba A
// grava a revisão 1; a aba B grava até a revisão 10; a revisão 10 (e as seguintes que começam
// com o mesmo texto) não é própria em A. Dados fictícios.
// ---------------------------------------------------------------------------

test('REL-FIX-057 AC2: A grava a revisão 1, B grava até a 10; o token da revisão 10 não é próprio em A', async () => {
  const restore = saveGlobals()
  try {
    const browser = new BrowserStorage()
    const locks = new FakeLockManager()
    const moduleA = await loadTabModule()
    const moduleB = await loadTabModule()
    const tabA = new FakeTab(browser)
    installTab(tabA, locks)
    const savedByA = await moduleA.savePatient(patientA, 0)
    assert.equal(savedByA.revision, 1, 'pré-condição: A gravou a revisão 1')

    installTab(new FakeTab(browser), locks)
    let revisionOfB = savedByA.revision
    const tokensOfB: string[] = []
    for (let write = 2; write <= 10; write += 1) {
      const savedByB = await moduleB.savePatient({ ...patientB, petName: `Paciente Aba B ${write}` }, revisionOfB)
      revisionOfB = savedByB.revision
      tokensOfB.push(savedByB.storageToken)
    }
    assert.equal(revisionOfB, 10, 'pré-condição: B chegou à revisão 10')

    installTab(tabA, locks)
    tabA.deliver()
    const readByA = await moduleA.getFreeLabSnapshot()
    const { prefix, revision } = tokenParts(readByA.storageToken)
    assert.equal(revision, 10, 'pré-condição: A lê a revisão 10')
    assert.equal(prefix, tokenParts(savedByA.storageToken).prefix, 'pré-condição: mesmo documento')
    assert.ok(
      readByA.storageToken.startsWith(savedByA.storageToken),
      'pré-condição: o token da revisão 1 é prefixo do token da revisão 10',
    )
    assert.equal(moduleA.isOwnFreeLabWriteToken(savedByA.storageToken), true, 'a revisão 1 é própria em A')
    for (const token of tokensOfB) {
      assert.equal(moduleA.isOwnFreeLabWriteToken(token), false, `${token} é própria em A`)
    }
    assert.equal(moduleA.isOwnFreeLabWriteToken(readByA.storageToken), false, 'a revisão 10 é própria em A')
  } finally {
    restore()
  }
})
