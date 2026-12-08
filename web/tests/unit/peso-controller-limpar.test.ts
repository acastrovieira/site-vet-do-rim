// REL-FIX-037 (B-85): "Limpar tudo" com o navegador recusando apagar devolve o aviso
// de apagar em vez de lançar, e o histórico gravado não muda (AC1); com o
// armazenamento normal, apaga como `limparHistorico` sempre fez (AC2).
// `limparHistoricoComAviso` não cria erro nem repassa o do navegador. Texto escrito à
// mão aqui, letra a letra. Dados sintéticos.
import assert from 'node:assert/strict'
import test from 'node:test'
import * as peso from '../../src/lib/peso-controller.ts'

const STORAGE_KEY = 'vetdorim:peso-historico'

const TEXTO_APAGAR = 'O navegador não permitiu apagar o histórico. Verifique as configurações de armazenamento antes de tentar novamente.'

type Opcoes = { removeItemThrows: boolean }
type Chamadas = { getItem: number; setItem: number; removeItem: number }

/**
 * Dublê de `localStorage` em memória (copiado de `comLocalStorage` de
 * peso-controller-exclusao.test.ts), com contagem por método e `removeItem` que pode
 * lançar. `opcoes` é mutável: o teste pode liberar a remoção no meio.
 */
function comLocalStorage<T>(
  inicial: Record<string, string>,
  opcoes: Opcoes,
  run: (backing: Map<string, string>, chamadas: Chamadas, opcoes: Opcoes) => T,
): T {
  const backing = new Map(Object.entries(inicial))
  const chamadas: Chamadas = { getItem: 0, setItem: 0, removeItem: 0 }
  const fakeStorage = {
    getItem: (key: string) => {
      chamadas.getItem += 1
      return backing.get(key) ?? null
    },
    setItem: (key: string, value: string) => {
      chamadas.setItem += 1
      backing.set(key, String(value))
    },
    removeItem: (key: string) => {
      chamadas.removeItem += 1
      if (opcoes.removeItemThrows) throw new DOMException('SENTINELA_INTERNA_remocao', 'SecurityError')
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
    return run(backing, chamadas, opcoes)
  } finally {
    if (descriptorWindow) Object.defineProperty(globalThis, 'window', descriptorWindow)
    else delete (globalThis as { window?: unknown }).window
    if (descriptorStorage) Object.defineProperty(globalThis, 'localStorage', descriptorStorage)
    else delete (globalThis as { localStorage?: unknown }).localStorage
  }
}

function registroGravado(index: number) {
  return { id: `r-${index}`, especie: 'gato', pesoKg: 4 + index / 10, ecc: 5, data: '2026-01-01', criadoEm: index }
}

const HISTORICO_INICIAL = JSON.stringify([registroGravado(1), registroGravado(2)])

test('REL-FIX-037 AC1: removeItem que lança; limpar não lança, devolve o aviso de apagar, o gravado não muda e tentar de novo apaga', () => {
  comLocalStorage({ [STORAGE_KEY]: HISTORICO_INICIAL }, { removeItemThrows: true }, (backing, chamadas, opcoes) => {
    let resultado: unknown
    assert.doesNotThrow(() => {
      resultado = peso.limparHistoricoComAviso()
    })
    assert.deepEqual(resultado, { limpo: false, aviso: TEXTO_APAGAR })
    const aviso = (resultado as { aviso: string }).aviso
    assert.equal(aviso.includes('SENTINELA_INTERNA'), false, 'não repassa a mensagem do navegador')
    assert.equal(aviso.includes('SecurityError'), false, 'não repassa o nome do erro')
    assert.equal(chamadas.removeItem, 1, 'tentou apagar uma vez')
    assert.equal(chamadas.setItem, 0, 'nenhuma regravação como saída alternativa')
    // A string guardada é idêntica à inicial.
    assert.equal(backing.get(STORAGE_KEY), HISTORICO_INICIAL)
    assert.deepEqual([...backing.keys()], [STORAGE_KEY])

    // P7: a falha não "gruda". Com a remoção liberada, a mesma função apaga.
    opcoes.removeItemThrows = false
    assert.deepEqual(peso.limparHistoricoComAviso(), { limpo: true, aviso: null })
    assert.equal(backing.has(STORAGE_KEY), false, 'a chave deixa de existir')
    assert.equal(chamadas.removeItem, 2)
    assert.equal(chamadas.setItem, 0)
  })
})

test('REL-FIX-037 AC2: armazenamento normal apaga a chave e devolve limpo sem aviso', () => {
  comLocalStorage({ [STORAGE_KEY]: HISTORICO_INICIAL, 'outra:chave': 'x' }, { removeItemThrows: false }, (backing, chamadas) => {
    assert.deepEqual(peso.limparHistoricoComAviso(), { limpo: true, aviso: null })
    assert.equal(backing.has(STORAGE_KEY), false, 'a chave do histórico deixa de existir')
    assert.equal(backing.get('outra:chave'), 'x', 'outras chaves ficam')
    assert.equal(chamadas.removeItem, 1)
    assert.equal(chamadas.setItem, 0)
  })
})

test('REL-FIX-037 AC2: com a chave já ausente, o mesmo resultado', () => {
  comLocalStorage({}, { removeItemThrows: false }, (backing, chamadas) => {
    assert.deepEqual(peso.limparHistoricoComAviso(), { limpo: true, aviso: null })
    assert.equal(backing.size, 0)
    assert.equal(chamadas.setItem, 0)
  })
})

test('REL-FIX-037 AC2: sem window (render no servidor), devolve limpo sem tocar no armazenamento', () => {
  assert.equal(typeof (globalThis as { window?: unknown }).window, 'undefined', 'o teste roda sem window')
  // Um localStorage global sem window: a função não deve tocá-lo (como limparHistorico).
  const chamadas = { total: 0 }
  const conta = () => {
    chamadas.total += 1
    return null
  }
  const descriptorStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: conta, setItem: conta, removeItem: conta, clear: conta, key: conta, length: 0 },
  })
  try {
    assert.deepEqual(peso.limparHistoricoComAviso(), { limpo: true, aviso: null })
    assert.equal(chamadas.total, 0, 'nada foi chamado no armazenamento')
  } finally {
    if (descriptorStorage) Object.defineProperty(globalThis, 'localStorage', descriptorStorage)
    else delete (globalThis as { localStorage?: unknown }).localStorage
  }
})

test('REL-FIX-037 AC1: AVISO_FALHA_AO_APAGAR é exportado com o texto de apagar', () => {
  assert.equal(peso.AVISO_FALHA_AO_APAGAR, TEXTO_APAGAR)
})
