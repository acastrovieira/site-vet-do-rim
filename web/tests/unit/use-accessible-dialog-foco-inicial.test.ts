// REL-FIX-052 (B-27), AC2 a AC7: o foco inicial de `useAccessibleDialog` não rouba o campo
// que a pessoa (ou ditado, leitor de tela, extensão) já escolheu dentro do diálogo.
// Executa o hook REAL de `src/hooks/useAccessibleDialog.ts` com o React simulado de
// `support/componente/`, sem DOM: `document`, `HTMLElement` e `window.setTimeout` são falsos
// só dentro de cada caso e restaurados ao fim dele. O timer do foco inicial é guardado e
// disparado à mão, para separar a montagem do disparo. Dados sintéticos.
import assert from 'node:assert/strict'
import test from 'node:test'

import { carregarComponente, montar, trocarGlobais, type Montagem } from './support/componente/componente.ts'

const mod = await carregarComponente('hooks/useAccessibleDialog.ts')
const useAccessibleDialog = mod.useAccessibleDialog as (opcoes: Record<string, unknown>) => { current: unknown }

/** Documento falso: só o que o hook lê. */
type DocumentoFalso = {
  activeElement: Elemento | null
  body: Elemento
  contains(no: Elemento | null): boolean
  addEventListener(): void
  removeEventListener(): void
}

let documento: DocumentoFalso
/** Nomes dos elementos que receberam `.focus()`, em ordem. */
let focos: string[] = []

/** Elemento falso. Sem propriedades de parâmetro (o runner usa `--experimental-strip-types`). */
class Elemento {
  nome: string
  filhos: Elemento[]
  pai: Elemento | null = null
  focavel: boolean
  style: Record<string, string> = {}

  constructor(nome: string, filhos: Elemento[] = [], focavel = true) {
    this.nome = nome
    this.filhos = filhos
    this.focavel = focavel
    for (const filho of filhos) filho.pai = this
  }

  get isConnected() {
    return true
  }

  focus() {
    focos.push(this.nome)
    documento.activeElement = this
  }

  contains(no: Elemento | null): boolean {
    for (let atual = no; atual; atual = atual.pai) if (atual === this) return true
    return false
  }

  /** Primeiro descendente focável, em ordem de documento (como o `FOCUSABLE_SELECTOR`). */
  querySelector(): Elemento | null {
    for (const filho of this.filhos) {
      if (filho.focavel) return filho
      const achado = filho.querySelector()
      if (achado) return achado
    }
    return null
  }

  querySelectorAll(): Elemento[] {
    return []
  }

  getClientRects() {
    return [1]
  }
}

type Cenario = {
  primeiro: Elemento
  segundo: Elemento
  alvoInicial: Elemento
  raiz: Elemento
  abridor: Elemento
  body: Elemento
  desmontar: () => void
  timersPendentes: () => number
  dispararTimers: () => void
  encerrar: () => void
}

/**
 * Monta o hook com o diálogo aberto. A raiz do diálogo tem um texto (não focável) seguido de
 * três campos; o abridor fica fora do diálogo. `focoNaMontagem` decide onde está o foco
 * quando o efeito roda (padrão: o abridor).
 */
function cenario(opcoes: { comInitialFocusRef?: boolean; focoNaMontagem?: 'abridor' | 'segundo' } = {}): Cenario {
  const texto = new Elemento('texto', [], false)
  const primeiro = new Elemento('primeiro')
  const segundo = new Elemento('segundo')
  const alvoInicial = new Elemento('alvoInicial')
  const raiz = new Elemento('raiz', [texto, primeiro, segundo, alvoInicial], false)
  const abridor = new Elemento('abridor')
  const body = new Elemento('body', [abridor, raiz], false)
  focos = []
  documento = {
    activeElement: opcoes.focoNaMontagem === 'segundo' ? segundo : abridor,
    body,
    contains: (no: Elemento | null) => body.contains(no),
    addEventListener() {},
    removeEventListener() {},
  }

  const timers = new Map<number, () => void>()
  let proximoId = 0
  const restaurar = trocarGlobais({
    document: documento,
    HTMLElement: Elemento,
    window: {
      setTimeout: (callback: () => void) => {
        proximoId += 1
        timers.set(proximoId, callback)
        return proximoId
      },
      clearTimeout: (id: number) => {
        timers.delete(id)
      },
    },
  })

  const initialFocusRef = opcoes.comInitialFocusRef === false ? undefined : { current: alvoInicial }
  let montagem: Montagem
  try {
    montagem = montar(() => {
      const dialogRef = useAccessibleDialog({ open: true, onClose() {}, initialFocusRef })
      dialogRef.current = raiz
      return null
    })
  } catch (erro) {
    restaurar()
    throw erro
  }

  let desmontado = false
  return {
    primeiro,
    segundo,
    alvoInicial,
    raiz,
    abridor,
    body,
    desmontar: () => {
      desmontado = true
      montagem.desmontar()
    },
    timersPendentes: () => timers.size,
    dispararTimers: () => {
      for (const [id, callback] of [...timers]) {
        timers.delete(id)
        callback()
      }
    },
    encerrar: () => {
      if (!desmontado) montagem.desmontar()
      restaurar()
    },
  }
}

test('(a) foco no abridor, fora do diálogo: o foco inicial vai ao initialFocusRef, só no disparo do timer', () => {
  const c = cenario()
  try {
    assert.deepEqual(focos, [], 'nenhum .focus() antes do disparo do timer')
    assert.equal(c.timersPendentes(), 1)
    c.dispararTimers()
    assert.deepEqual(focos, ['alvoInicial'])
  } finally {
    c.encerrar()
  }
})

test('(b) foco movido para um campo do diálogo depois da montagem e antes do disparo: nenhum .focus()', () => {
  const c = cenario()
  try {
    documento.activeElement = c.segundo
    c.dispararTimers()
    assert.deepEqual(focos, [])
    assert.equal(documento.activeElement, c.segundo)
  } finally {
    c.encerrar()
  }
})

test('(b2) foco num campo do diálogo na montagem e no disparo: nenhum .focus()', () => {
  const c = cenario({ focoNaMontagem: 'segundo' })
  try {
    c.dispararTimers()
    assert.deepEqual(focos, [])
    assert.equal(documento.activeElement, c.segundo)
  } finally {
    c.encerrar()
  }
})

test('(c) foco na raiz do diálogo: não conta como dentro, o foco inicial vai ao initialFocusRef', () => {
  const c = cenario()
  try {
    documento.activeElement = c.raiz
    c.dispararTimers()
    assert.deepEqual(focos, ['alvoInicial'])
  } finally {
    c.encerrar()
  }
})

test('(d) sem initialFocusRef e foco fora: o foco inicial vai ao primeiro focável do diálogo', () => {
  const c = cenario({ comInitialFocusRef: false })
  try {
    c.dispararTimers()
    assert.deepEqual(focos, ['primeiro'])
  } finally {
    c.encerrar()
  }
})

test('(e) desmonte antes do disparo cancela o timer: o foco inicial não acontece', () => {
  const c = cenario()
  try {
    assert.equal(c.timersPendentes(), 1)
    c.desmontar()
    assert.equal(c.timersPendentes(), 0)
    c.dispararTimers()
    assert.deepEqual(focos, ['abridor'], 'só a restauração do foco ao abridor')
  } finally {
    c.encerrar()
  }
})

test('(f) foco no body: o foco inicial vai ao initialFocusRef', () => {
  const c = cenario()
  try {
    documento.activeElement = c.body
    c.dispararTimers()
    assert.deepEqual(focos, ['alvoInicial'])
  } finally {
    c.encerrar()
  }
})

test('(g) document.activeElement nulo: o foco inicial vai ao initialFocusRef', () => {
  const c = cenario()
  try {
    documento.activeElement = null
    c.dispararTimers()
    assert.deepEqual(focos, ['alvoInicial'])
  } finally {
    c.encerrar()
  }
})

test('(h) foco dentro na montagem e fora no disparo: a decisão é do disparo, o foco inicial acontece', () => {
  const c = cenario({ focoNaMontagem: 'segundo' })
  try {
    documento.activeElement = c.abridor
    c.dispararTimers()
    assert.deepEqual(focos, ['alvoInicial'])
  } finally {
    c.encerrar()
  }
})
