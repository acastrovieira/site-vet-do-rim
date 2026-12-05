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
// A ordem é forçada sem tempo: a aba A conclui a gravação inteira; só então a
// aba B começa, com a cópia antiga; a notificação da gravação de A só é
// entregue a B depois que B já leu o estado dentro do lock e, além disso, ou
// terminou a operação ou passou a escutar o evento `storage`. Nenhum
// `setTimeout`, espera fixa ou repetição.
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
  private readonly onStorageListener: () => void
  readonly storage: Storage
  readonly window: Pick<Window, 'addEventListener' | 'removeEventListener'>

  constructor(
    browser: BrowserStorage,
    hooks: { onStateRead?: () => void; onStorageListener?: () => void } = {},
  ) {
    this.browser = browser
    this.cache = new Map(browser.values)
    this.onStateRead = hooks.onStateRead ?? (() => {})
    this.onStorageListener = hooks.onStorageListener ?? (() => {})
    const cache = this.cache
    const onStateRead = this.onStateRead
    this.storage = {
      get length() { return cache.size },
      clear() { cache.clear() },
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
        this.onStorageListener()
      }) as Window['addEventListener'],
      removeEventListener: ((type: string, listener: (event: StorageEvent) => void) => {
        if (type === 'storage') this.listeners.delete(listener)
      }) as Window['removeEventListener'],
    }
  }

  /** Entrega a esta aba as gravações das outras abas (cópia + evento `storage`). */
  deliver() {
    for (const [key, newValue] of this.browser.values) {
      const oldValue = this.cache.get(key) ?? null
      if (oldValue === newValue) continue
      this.cache.set(key, newValue)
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

/**
 * A aba A faz `seed` e depois `actA` (completa); a aba B nasce depois do `seed`
 * (cópia em dia até ali), não recebe a gravação de `actA` e roda `actB` com a
 * revisão que via. A gravação de A só chega a B depois que B leu o estado
 * dentro do lock e terminou ou passou a escutar `storage`.
 */
async function raceWithStaleTab<T>(options: {
  seed?: (tabA: StorageApi) => Promise<unknown>
  actA: (tabA: StorageApi) => Promise<unknown>
  actB: (tabB: StorageApi) => Promise<T>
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
    let markListening!: () => void
    const staleReadUnderLock = new Promise<void>((resolve) => { markStaleRead = resolve })
    const listening = new Promise<void>((resolve) => { markListening = resolve })
    const tabB = new FakeTab(browser, {
      onStateRead: () => { if (locks.isHeld(MUTATION_LOCK)) markStaleRead() },
      onStorageListener: () => markListening(),
    })

    installTab(tabA, locks)
    await options.actA(moduleA)
    const committedByA = browser.values.get(STATE_KEY)

    installTab(tabB, locks)
    const outcome: Promise<Settled<T>> = options.actB(moduleB).then(
      (value) => ({ status: 'fulfilled', value }),
      (reason: unknown) => ({ status: 'rejected', reason }),
    )
    await staleReadUnderLock
    await Promise.race([outcome, listening])
    tabB.deliver()
    const result = await outcome
    return { result, browser, committedByA, moduleB }
  } finally {
    restore()
  }
}

function assertConflictWithoutOverwrite(
  run: { result: Settled<unknown>; browser: BrowserStorage; committedByA: string | undefined },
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
