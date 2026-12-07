// REL-FIX-034 (B-75): excluir um registro de peso com o navegador recusando gravar
// devolve o aviso de armazenamento em vez de lançar, e o histórico gravado não muda.
// `deletarPesoComAviso` só reconhece `RegistroPesoError` (não cria o erro);
// `avisoDeFalhaDoHistorico` decide o texto. Textos escritos à mão aqui, letra a letra.
// Dados sintéticos.
import assert from 'node:assert/strict'
import test from 'node:test'
import * as peso from '../../src/lib/peso-controller.ts'

const STORAGE_KEY = 'vetdorim:peso-historico'

const TEXTO_GRAVACAO = 'O navegador não permitiu salvar o histórico. Verifique o espaço disponível e as configurações de armazenamento antes de tentar novamente.'
const TEXTO_RESERVA = 'Não foi possível salvar o histórico neste navegador.'
const TEXTO_LEITURA = 'O histórico local não pôde ser lido. Exporte uma cópia do armazenamento do navegador antes de limpar ou substituir os dados.'

type Opcoes = { setItemThrows?: boolean; getItemThrows?: boolean }

/** Dublê de `localStorage` em memória (padrão de peso-controller-erros.test.ts), com contagem de gravações. */
function comLocalStorage<T>(
  inicial: Record<string, string>,
  run: (backing: Map<string, string>, gravacoes: { total: number }, opcoes: Opcoes) => T,
  opcoes: Opcoes = {},
): T {
  const backing = new Map(Object.entries(inicial))
  const gravacoes = { total: 0 }
  const fakeStorage = {
    getItem: (key: string) => {
      if (opcoes.getItemThrows) throw new DOMException('SENTINELA_INTERNA_leitura', 'SecurityError')
      return backing.get(key) ?? null
    },
    setItem: (key: string, value: string) => {
      gravacoes.total += 1
      if (opcoes.setItemThrows) throw new DOMException('SENTINELA_INTERNA_quota', 'QuotaExceededError')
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
    return run(backing, gravacoes, opcoes)
  } finally {
    if (descriptorWindow) Object.defineProperty(globalThis, 'window', descriptorWindow)
    else delete (globalThis as { window?: unknown }).window
    if (descriptorStorage) Object.defineProperty(globalThis, 'localStorage', descriptorStorage)
    else delete (globalThis as { localStorage?: unknown }).localStorage
  }
}

function registroGravado(index: number) {
  return { id: `r-${index}`, especie: 'gato', pesoKg: 4, ecc: 5, data: '2026-01-01', criadoEm: index }
}

const HISTORICO_INICIAL = JSON.stringify([registroGravado(1), registroGravado(2)])

test('REL-FIX-034 AC1/AC2: setItem que lança; excluir não lança, devolve o aviso de gravação e o gravado não muda', () => {
  comLocalStorage({ [STORAGE_KEY]: HISTORICO_INICIAL }, (backing, gravacoes) => {
    let resultado: unknown
    assert.doesNotThrow(() => {
      resultado = peso.deletarPesoComAviso('r-1')
    })
    assert.deepEqual(resultado, { removido: false, aviso: TEXTO_GRAVACAO })
    const aviso = (resultado as { aviso: string }).aviso
    assert.equal(aviso.includes('SENTINELA_INTERNA'), false)
    assert.equal(aviso.includes('QuotaExceededError'), false)
    assert.equal(gravacoes.total, 1, 'tentou gravar uma vez')
    // AC2: a string guardada é idêntica à inicial.
    assert.equal(backing.get(STORAGE_KEY), HISTORICO_INICIAL)
    assert.deepEqual([...backing.keys()], [STORAGE_KEY])
  }, { setItemThrows: true })
})

test('REL-FIX-034 AC3: avisoDeFalhaDoHistorico devolve a reserva para erro que não é RegistroPesoError', () => {
  assert.equal(peso.avisoDeFalhaDoHistorico(new Error('SENTINELA_INTERNA')), TEXTO_RESERVA)
  assert.equal(peso.avisoDeFalhaDoHistorico(new DOMException('SENTINELA_INTERNA', 'QuotaExceededError')), TEXTO_RESERVA)
  assert.equal(peso.avisoDeFalhaDoHistorico('texto'), TEXTO_RESERVA)
  assert.equal(peso.avisoDeFalhaDoHistorico(undefined), TEXTO_RESERVA)
  assert.equal(peso.avisoDeFalhaDoHistorico(null), TEXTO_RESERVA)
  // Objeto com a mesma forma, mas sem ser da classe, não passa.
  assert.equal(peso.avisoDeFalhaDoHistorico({ name: 'RegistroPesoError', message: 'SENTINELA_INTERNA' }), TEXTO_RESERVA)
})

test('REL-FIX-034 AC3: avisoDeFalhaDoHistorico devolve a mensagem de RegistroPesoError', () => {
  assert.equal(peso.avisoDeFalhaDoHistorico(new peso.RegistroPesoError('X')), 'X')
  assert.equal(peso.avisoDeFalhaDoHistorico(new peso.RegistroPesoError(TEXTO_GRAVACAO)), TEXTO_GRAVACAO)
})

test('REL-FIX-034 AC4: armazenamento normal; excluir id existente remove só ele e devolve aviso nulo', () => {
  comLocalStorage({ [STORAGE_KEY]: HISTORICO_INICIAL }, (backing, gravacoes) => {
    assert.deepEqual(peso.deletarPesoComAviso('r-1'), { removido: true, aviso: null })
    assert.equal(gravacoes.total, 1)
    assert.equal(backing.get(STORAGE_KEY), JSON.stringify([registroGravado(2)]))
    assert.equal(peso.obterErroStorage(), null)
  })
})

test('REL-FIX-034 AC4: id inexistente devolve removido falso, aviso nulo e nada é regravado', () => {
  comLocalStorage({ [STORAGE_KEY]: HISTORICO_INICIAL }, (backing, gravacoes) => {
    assert.deepEqual(peso.deletarPesoComAviso('r-inexistente'), { removido: false, aviso: null })
    assert.equal(gravacoes.total, 0)
    assert.equal(backing.get(STORAGE_KEY), HISTORICO_INICIAL)
  })
  // Também com setItem que lança: sem nada a remover, não há gravação nem aviso.
  comLocalStorage({ [STORAGE_KEY]: HISTORICO_INICIAL }, (backing, gravacoes) => {
    assert.deepEqual(peso.deletarPesoComAviso('r-inexistente'), { removido: false, aviso: null })
    assert.equal(gravacoes.total, 0)
    assert.equal(backing.get(STORAGE_KEY), HISTORICO_INICIAL)
  }, { setItemThrows: true })
})

test('REL-FIX-034 AC4: depois de uma falha, uma exclusão bem-sucedida volta obterErroStorage() a null', () => {
  const inicial = { [STORAGE_KEY]: HISTORICO_INICIAL }
  const opcoes: Opcoes = { setItemThrows: true }
  comLocalStorage(inicial, (backing) => {
    assert.deepEqual(peso.deletarPesoComAviso('r-1'), { removido: false, aviso: TEXTO_GRAVACAO })
    assert.equal(peso.obterErroStorage(), TEXTO_GRAVACAO)
    opcoes.setItemThrows = false
    assert.deepEqual(peso.deletarPesoComAviso('r-1'), { removido: true, aviso: null })
    assert.equal(peso.obterErroStorage(), null)
    assert.equal(backing.get(STORAGE_KEY), JSON.stringify([registroGravado(2)]))
  }, opcoes)
})

test('REL-FIX-034 AC4: sem window (render no servidor), excluir devolve removido falso e aviso nulo, como deletarPeso', () => {
  assert.equal(typeof (globalThis as { window?: unknown }).window, 'undefined')
  assert.equal(peso.deletarPeso('r-1'), false)
  assert.deepEqual(peso.deletarPesoComAviso('r-1'), { removido: false, aviso: null })
})

test('REL-FIX-034 AC4: getItem que lança; devolve removido falso e aviso nulo, sem lançar, com o texto de leitura', () => {
  comLocalStorage({ [STORAGE_KEY]: HISTORICO_INICIAL }, (backing, gravacoes) => {
    let resultado: unknown
    assert.doesNotThrow(() => {
      resultado = peso.deletarPesoComAviso('r-1')
    })
    assert.deepEqual(resultado, { removido: false, aviso: null })
    assert.equal(peso.obterErroStorage(), TEXTO_LEITURA)
    assert.equal(gravacoes.total, 0)
    assert.equal(backing.get(STORAGE_KEY), HISTORICO_INICIAL)
  }, { getItemThrows: true })
})
