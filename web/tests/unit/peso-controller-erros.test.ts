// REL-FIX-027 (B-65, D5): o controle de peso lança `RegistroPesoError` nos cinco
// pontos cujo texto chega à tela, com os MESMOS textos de antes (letra a letra,
// escritos à mão aqui). Nenhum cálculo, validação ou armazenamento muda; o
// componente passa a reconhecer a classe por `instanceof` (guardrail
// erros-nos-componentes.test.ts). Dados sintéticos.
import assert from 'node:assert/strict'
import test from 'node:test'
import * as peso from '../../src/lib/peso-controller.ts'

const STORAGE_KEY = 'vetdorim:peso-historico'

const TEXTO_DATA_INVALIDA = 'Data do registro inválida. Use o formato YYYY-MM-DD.'
const TEXTO_DATA_FUTURA = 'A data do registro não pode estar no futuro.'
const TEXTO_LEITURA = 'O histórico local não pôde ser lido. Exporte uma cópia do armazenamento do navegador antes de limpar ou substituir os dados.'
const TEXTO_LIMITE = 'O limite de 500 registros foi atingido. Exporte o histórico e remova registros conscientemente antes de continuar.'
const TEXTO_GRAVACAO = 'O navegador não permitiu salvar o histórico. Verifique o espaço disponível e as configurações de armazenamento antes de tentar novamente.'

/** Dublê de `localStorage` em memória (padrão de clinical-homologation-gates.test.ts). */
function withMemoryLocalStorage<T>(
  initialStore: Record<string, string>,
  run: (backing: Map<string, string>) => T,
  options: { setItemThrows?: boolean } = {},
): T {
  const backing = new Map(Object.entries(initialStore))
  const fakeStorage = {
    getItem: (key: string) => backing.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (options.setItemThrows) throw new DOMException('SENTINELA_INTERNA_quota', 'QuotaExceededError')
      backing.set(key, String(value))
    },
    removeItem: (key: string) => {
      backing.delete(key)
    },
    clear: () => backing.clear(),
    key: (index: number) => Array.from(backing.keys())[index] ?? null,
    get length() {
      return backing.size
    },
  }
  const descriptorWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const descriptorStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage: fakeStorage } })
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: fakeStorage })
  try {
    return run(backing)
  } finally {
    if (descriptorWindow) Object.defineProperty(globalThis, 'window', descriptorWindow)
    else delete (globalThis as { window?: unknown }).window
    if (descriptorStorage) Object.defineProperty(globalThis, 'localStorage', descriptorStorage)
    else delete (globalThis as { localStorage?: unknown }).localStorage
  }
}

const novoRegistro = (data: string) => ({ especie: 'cao' as const, pesoKg: 10, ecc: 5 as const, data })

function registroGravado(index: number) {
  return { id: `r-${index}`, especie: 'gato', pesoKg: 4, ecc: 5, data: '2026-01-01', criadoEm: index }
}

/** Executa e devolve o que foi lançado (falha se nada for lançado). */
function thrown(run: () => unknown): unknown {
  try {
    run()
  } catch (error) {
    return error
  }
  assert.fail('esperava uma exceção')
}

function assertRegistroPesoError(error: unknown, texto: string, label: string) {
  // Texto primeiro: prova que o texto de hoje é o mesmo (passa antes e depois da mudança).
  assert.ok(error instanceof Error, `${label}: não é Error`)
  assert.equal(error.message, texto, label)
  const RegistroPesoError = (peso as Record<string, unknown>).RegistroPesoError
  assert.equal(typeof RegistroPesoError, 'function', `${label}: RegistroPesoError não exportada por peso-controller.ts`)
  assert.ok(error instanceof (RegistroPesoError as new (...args: never[]) => Error), `${label}: não é RegistroPesoError`)
  assert.equal(error.name, 'RegistroPesoError', label)
}

test('REL-FIX-027 AC13: data inválida → RegistroPesoError com o texto de hoje', () => {
  const error = withMemoryLocalStorage({}, () => thrown(() => peso.salvarPeso(novoRegistro('2026-13-40'))))
  assertRegistroPesoError(error, TEXTO_DATA_INVALIDA, 'data inválida')
})

test('REL-FIX-027 AC13: data no futuro → RegistroPesoError com o texto de hoje', () => {
  const error = withMemoryLocalStorage({}, () => thrown(() => peso.salvarPeso(novoRegistro('2999-01-01'))))
  assertRegistroPesoError(error, TEXTO_DATA_FUTURA, 'data futura')
})

test('REL-FIX-027 AC13: histórico ilegível → RegistroPesoError com o texto de hoje; nada é regravado', () => {
  withMemoryLocalStorage({ [STORAGE_KEY]: '{ não é JSON' }, (backing) => {
    const error = thrown(() => peso.salvarPeso(novoRegistro('2026-01-02')))
    assertRegistroPesoError(error, TEXTO_LEITURA, 'histórico ilegível')
    assert.equal(backing.get(STORAGE_KEY), '{ não é JSON')
  })
})

test('REL-FIX-027 AC13: limite de 500 registros → RegistroPesoError com o texto de hoje; nada é regravado', () => {
  const cheio = JSON.stringify(Array.from({ length: 500 }, (_, index) => registroGravado(index)))
  withMemoryLocalStorage({ [STORAGE_KEY]: cheio }, (backing) => {
    const error = thrown(() => peso.salvarPeso(novoRegistro('2026-01-02')))
    assertRegistroPesoError(error, TEXTO_LIMITE, 'limite')
    assert.equal(backing.get(STORAGE_KEY), cheio)
  })
})

test('REL-FIX-027 AC13: navegador recusa gravar → RegistroPesoError com o texto de hoje, sem o texto do navegador', () => {
  withMemoryLocalStorage({}, (backing) => {
    const error = thrown(() => peso.salvarPeso(novoRegistro('2026-01-02')))
    assertRegistroPesoError(error, TEXTO_GRAVACAO, 'gravação recusada')
    assert.doesNotMatch((error as Error).message, /SENTINELA|Quota/)
    assert.equal(backing.has(STORAGE_KEY), false)
  }, { setItemThrows: true })
})

test('REL-FIX-027 AC13: gravação normal segue igual (sem exceção, registro salvo)', () => {
  withMemoryLocalStorage({}, (backing) => {
    const registro = peso.salvarPeso(novoRegistro('2026-01-02'))
    assert.equal(registro.pesoKg, 10)
    assert.equal(JSON.parse(backing.get(STORAGE_KEY) ?? '[]').length, 1)
    assert.equal(peso.obterErroStorage(), null)
  })
})
