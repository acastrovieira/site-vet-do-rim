// Story REL-FIX-067 (B-90), AC2: autoteste do React simulado de `support/componente/stubs/react.mjs`.
// O stub sustenta os testes de comportamento de componente; um defeito nele enfraqueceria
// esses testes sem ninguém ver. Aqui ele é exercitado sozinho, com componentes de função
// mínimos escritos neste arquivo. Esperados escritos à mão; comparação por igualdade.
import assert from 'node:assert/strict'
import { setImmediate as proximaVolta } from 'node:timers/promises'
import test from 'node:test'

type Montagem = {
  readonly arvore: unknown
  readonly renders: number
  readonly setStateDepoisDoDesmonte: number
  renderizarDeNovo(): void
  desmontar(): void
}

type Setter<T> = (proximo: T | ((anterior: T) => T)) => void

// Cast duplo, como em `support/componente/componente.ts`: o módulo `.mjs` não tem tipos.
const stub = (await import('./support/componente/stubs/react.mjs')) as unknown as {
  useState: <T>(inicial: T | (() => T)) => [T, Setter<T>]
  useRef: <T>(inicial: T) => { current: T }
  useEffect: (efeito: () => void | (() => void), deps?: readonly unknown[]) => void
  montar: (componente: (props: Record<string, unknown>) => unknown, props?: Record<string, unknown>) => Montagem
}

test('REL-FIX-067 AC2 (1): efeito com lista roda de novo só quando a lista muda, com a limpeza anterior antes e a final no desmonte', async () => {
  const registro: string[] = []
  let mudar: Setter<number> = () => {}
  function Componente() {
    const [valor, setValor] = stub.useState(0)
    mudar = setValor
    stub.useEffect(() => {
      registro.push(`efeito:${valor}`)
      return () => {
        registro.push(`limpeza:${valor}`)
      }
    }, [valor])
    return valor
  }

  const m = stub.montar(Componente)
  assert.deepEqual(registro, ['efeito:0'])

  m.renderizarDeNovo()
  assert.deepEqual(registro, ['efeito:0'])

  mudar(1)
  await proximaVolta()
  assert.equal(m.arvore, 1)
  assert.deepEqual(registro, ['efeito:0', 'limpeza:0', 'efeito:1'])

  m.desmontar()
  assert.deepEqual(registro, ['efeito:0', 'limpeza:0', 'efeito:1', 'limpeza:1'])
})

test('REL-FIX-067 AC2 (2): efeito sem lista roda a cada render; lista vazia roda uma vez', () => {
  const registro: string[] = []
  function Componente() {
    stub.useEffect(() => {
      registro.push('sem-lista')
      return () => {
        registro.push('limpeza-sem-lista')
      }
    })
    stub.useEffect(() => {
      registro.push('lista-vazia')
    }, [])
    return null
  }

  const m = stub.montar(Componente)
  m.renderizarDeNovo()
  m.renderizarDeNovo()

  assert.equal(m.renders, 3)
  assert.deepEqual(registro, [
    'sem-lista',
    'lista-vazia',
    'limpeza-sem-lista',
    'sem-lista',
    'limpeza-sem-lista',
    'sem-lista',
  ])
})

test('REL-FIX-067 AC2 (3): dois setState no mesmo instante fazem um render só, depois da microtarefa; valor igual não renderiza', async () => {
  let mudarA: Setter<string> = () => {}
  let mudarB: Setter<string> = () => {}
  function Componente() {
    const [a, setA] = stub.useState('a0')
    const [b, setB] = stub.useState(() => 'b0')
    mudarA = setA
    mudarB = setB
    return `${a}|${b}`
  }

  const m = stub.montar(Componente)
  assert.equal(m.renders, 1)
  assert.equal(m.arvore, 'a0|b0')

  mudarA('a1')
  mudarB((anterior) => `${anterior}+b1`)
  assert.equal(m.renders, 1)
  assert.equal(m.arvore, 'a0|b0')

  await proximaVolta()
  assert.equal(m.renders, 2)
  assert.equal(m.arvore, 'a1|b0+b1')

  mudarA('a1')
  await proximaVolta()
  assert.equal(m.renders, 2)
})

test('REL-FIX-067 AC2 (4): setState depois do desmonte não renderiza e é contado; render já agendado é descartado no desmonte', async () => {
  let mudar: Setter<number> = () => {}
  function Componente() {
    const [valor, setValor] = stub.useState(0)
    mudar = setValor
    return valor
  }

  const m = stub.montar(Componente)
  mudar(1)
  m.desmontar()
  await proximaVolta()
  assert.equal(m.renders, 1)
  assert.equal(m.arvore, 0)
  assert.equal(m.setStateDepoisDoDesmonte, 0)

  mudar(2)
  await proximaVolta()
  assert.equal(m.renders, 1)
  assert.equal(m.arvore, 0)
  assert.equal(m.setStateDepoisDoDesmonte, 1)
})

test('REL-FIX-067 AC2 (5): useRef é o mesmo objeto entre renders e hook trocado de lugar falha alto', () => {
  const refs: { current: number }[] = []
  let trocar = false
  function Componente() {
    if (trocar) stub.useState(0)
    else refs.push(stub.useRef(7))
    return null
  }

  const m = stub.montar(Componente)
  m.renderizarDeNovo()
  assert.equal(refs.length, 2)
  assert.equal(refs[0], refs[1])
  assert.equal(refs[1].current, 7)

  trocar = true
  assert.throws(() => m.renderizarDeNovo(), { message: 'hook 0 mudou de useRef para useState' })
})

test('REL-FIX-080 AC1 (6): setState e renderizarDeNovo() no mesmo instante fazem um render só; a microtarefa agendada não renderiza de novo', async () => {
  let mudar: Setter<number> = () => {}
  function Componente() {
    const [valor, setValor] = stub.useState(0)
    mudar = setValor
    return valor
  }

  const m = stub.montar(Componente)
  mudar(1)
  m.renderizarDeNovo()
  assert.equal(m.renders, 2)
  assert.equal(m.arvore, 1)

  await proximaVolta()
  assert.equal(m.renders, 2)
  assert.equal(m.arvore, 1)
})

test('REL-FIX-080 AC2 (7): o desmonte roda a limpeza de todos os efeitos, na ordem, e pula o efeito sem limpeza', () => {
  const registro: string[] = []
  function Componente() {
    stub.useEffect(() => () => {
      registro.push('limpeza:a')
    }, [])
    stub.useEffect(() => {
      registro.push('efeito:b')
    }, [])
    stub.useEffect(() => () => {
      registro.push('limpeza:c')
    }, [])
    return null
  }

  const m = stub.montar(Componente)
  assert.deepEqual(registro, ['efeito:b'])

  m.desmontar()
  assert.deepEqual(registro, ['efeito:b', 'limpeza:a', 'limpeza:c'])
})

test('REL-FIX-080 AC3 (8): setState num efeito da montagem renderiza depois da microtarefa; setState na limpeza do desmonte é contado e não renderiza', async () => {
  function Componente() {
    const [valor, setValor] = stub.useState(0)
    stub.useEffect(() => {
      setValor(1)
      return () => {
        setValor(2)
      }
    }, [])
    return valor
  }

  const m = stub.montar(Componente)
  assert.equal(m.renders, 1)
  assert.equal(m.arvore, 0)

  await proximaVolta()
  assert.equal(m.renders, 2)
  assert.equal(m.arvore, 1)

  m.desmontar()
  await proximaVolta()
  assert.equal(m.renders, 2)
  assert.equal(m.arvore, 1)
  assert.equal(m.setStateDepoisDoDesmonte, 1)
})

test('REL-FIX-080 reforço (9): setState depois do desmonte é contado mesmo com valor igual e não chama a função de atualização', async () => {
  let mudar: Setter<number> = () => {}
  let chamadas = 0
  function Componente() {
    const [valor, setValor] = stub.useState(0)
    mudar = setValor
    return valor
  }

  const m = stub.montar(Componente)
  m.desmontar()
  mudar(0)
  mudar((anterior) => {
    chamadas++
    return anterior + 1
  })
  await proximaVolta()
  assert.equal(m.renders, 1)
  assert.equal(m.arvore, 0)
  assert.equal(chamadas, 0)
  assert.equal(m.setStateDepoisDoDesmonte, 2)
})
