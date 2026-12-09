// Story LAB-FIX-016 (B-41), AC16: comportamento de `ExportDownloadLinks` no clique, no
// download, na falha, num novo render e no desmonte. Executa o fonte real do componente e o
// `src/lib/lab/export-download.ts` real com o React simulado de `support/componente/`, sem DOM.
// `fetch`, `document`, `URL` e `window.setTimeout` são falsos só dentro de cada caso e
// restaurados ao fim dele. Dados sintéticos; esperados literais escritos à mão; comparação
// por igualdade.
import assert from 'node:assert/strict'
import test from 'node:test'

import {
  carregarComponente,
  elementoPorProp,
  elementos,
  esvaziarFila,
  montar,
  texto,
  trocarGlobais,
  type Montagem,
  type NoJsx,
} from './support/componente/componente.ts'

const SENTINELA = 'SENTINELA_INTERNA_export'
const PET = '11111111-2222-4333-8444-555555555555'
const URL_CSV = `/api/lab/export?petId=${PET}&format=csv`
const URL_XLSX = `/api/lab/export?petId=${PET}&format=xlsx`
const CSV_TYPE = 'text/csv; charset=utf-8'
const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const BLOB_URL = 'blob:teste-1'

// Textos da tabela final da story, letra a letra.
const TEXTO = {
  progress: 'Preparando o arquivo.',
  success: 'Arquivo pronto. Se o download não aparecer, tente de novo.',
  empty: 'Não há resultados para baixar deste paciente. Algum laudo concluído pode não ter sido lido pelo sistema: atualize a página e confira os laudos nesta ficha.',
  unavailable: 'O sistema está indisponível no momento. Tente de novo em instantes.',
  unexpected: 'Não foi possível baixar o arquivo. Atualize a página e tente de novo.',
  network: 'Não foi possível falar com o sistema. Verifique a conexão e tente de novo.',
}

// Classes da região de status, como escritas no componente.
const CLASSE_NEUTRA = 'mt-2 text-xs text-slate-600 dark:text-science-200'
const CLASSE_AVISO = 'mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300'

const { ExportDownloadLinks } = await carregarComponente('components/lab/ExportDownloadLinks.tsx')

type Chamada = { url: string; signal: AbortSignal; resolver: (r: unknown) => void; rejeitar: (e: unknown) => void }
type Agendado = { fn: () => void; ms: number }
type Cenario = {
  chamadas: Chamada[]
  registro: string[]
  agendados: Agendado[]
  revogadas: string[]
  links: { href: string; download: string }[]
}

/** Dublês do navegador para um caso; `falharCriacao` faz `createObjectURL` lançar. */
function navegadorFalso(opcoes: { falharCriacao?: boolean } = {}): { cenario: Cenario; restaurar: () => void } {
  const cenario: Cenario = { chamadas: [], registro: [], agendados: [], revogadas: [], links: [] }
  const restaurar = trocarGlobais({
    fetch: (url: string, init: { signal: AbortSignal }) =>
      new Promise((resolver, rejeitar) => {
        cenario.chamadas.push({ url, signal: init.signal, resolver, rejeitar })
      }),
    document: {
      createElement(tag: string) {
        cenario.registro.push(`createElement:${tag}`)
        const link = {
          href: '',
          download: '',
          click() {
            cenario.registro.push('click')
          },
          remove() {
            cenario.registro.push('remove')
          },
        }
        cenario.links.push(link)
        return link
      },
      body: {
        appendChild(no: unknown) {
          cenario.registro.push('appendChild')
          return no
        },
      },
    },
    URL: {
      createObjectURL() {
        cenario.registro.push('createObjectURL')
        if (opcoes.falharCriacao) throw new Error(SENTINELA)
        return BLOB_URL
      },
      revokeObjectURL(url: string) {
        cenario.registro.push(`revokeObjectURL:${url}`)
        cenario.revogadas.push(url)
      },
    },
    window: {
      setTimeout(fn: () => void, ms: number) {
        cenario.registro.push(`setTimeout:${ms}`)
        cenario.agendados.push({ fn, ms })
        return 1
      },
    },
  })
  return { cenario, restaurar }
}

/** Resposta falsa da rota: corpo de erro e `statusText` com a sentinela, leitores de texto que lançam. */
function resposta(status: number, contentType: string | null, disposition: string | null = null) {
  const cabecalhos: Record<string, string | null> = { 'content-type': contentType, 'content-disposition': disposition }
  return {
    status,
    ok: status >= 200 && status < 300,
    statusText: SENTINELA,
    headers: { get: (nome: string) => cabecalhos[nome.toLowerCase()] ?? null },
    json: () => {
      throw new Error(SENTINELA)
    },
    text: () => {
      throw new Error(SENTINELA)
    },
    blob: async () => new Blob(['a;b']),
  }
}

type EventoFalso = {
  button: number
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  altKey: boolean
  defaultPrevented: boolean
  cancelamentos: number
  preventDefault(): void
}

function cliqueSimples(): EventoFalso {
  return {
    button: 0,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    altKey: false,
    defaultPrevented: false,
    cancelamentos: 0,
    preventDefault() {
      this.cancelamentos++
    },
  }
}

const links = (m: Montagem): NoJsx[] => elementos(m.arvore, 'a')

function clicar(m: Montagem, indice: 0 | 1): EventoFalso {
  const evento = cliqueSimples()
  const link = links(m)[indice]
  assert.ok(link, `link ${indice} ausente`)
  ;(link.props.onClick as (e: EventoFalso) => void)(evento)
  return evento
}

function regiao(m: Montagem): NoJsx {
  const status = elementoPorProp(m.arvore, 'role', 'status')
  assert.ok(status, 'região role="status" ausente')
  return status
}

const textoDoStatus = (m: Montagem) => texto(regiao(m).props.children)
const classeDoStatus = (m: Montagem) => regiao(m).props.className
const ariaDisabled = (m: Montagem) => links(m).map((link) => link.props['aria-disabled'])

/** Monta o componente com os dublês, roda `corpo` e sempre desmonta e restaura os globais. */
async function comComponente(
  corpo: (m: Montagem, cenario: Cenario) => Promise<void>,
  opcoes: { falharCriacao?: boolean } = {},
): Promise<void> {
  const { cenario, restaurar } = navegadorFalso(opcoes)
  const m = montar(ExportDownloadLinks, { petId: PET })
  try {
    await corpo(m, cenario)
  } finally {
    m.desmontar()
    restaurar()
  }
}

test('LAB-FIX-016 AC16: os globais falsos existem só dentro do caso e são restaurados ao fim', async () => {
  const fetchReal = globalThis.fetch
  const urlReal = globalThis.URL
  assert.equal('document' in globalThis, false)
  assert.equal('window' in globalThis, false)
  await comComponente(async () => {
    assert.notEqual(globalThis.fetch, fetchReal)
    assert.notEqual(globalThis.URL, urlReal)
    assert.equal('document' in globalThis, true)
    assert.equal('window' in globalThis, true)
  })
  assert.equal(globalThis.fetch, fetchReal)
  assert.equal(globalThis.URL, urlReal)
  assert.equal('document' in globalThis, false)
  assert.equal('window' in globalThis, false)
})

for (const [indice, nome, url] of [[0, 'Baixar CSV', URL_CSV], [1, 'Baixar Excel', URL_XLSX]] as const) {
  test(`LAB-FIX-016 AC16 (a): clique simples em "${nome}" cancela a navegação, pede a URL exata e desabilita os dois links`, async () => {
    await comComponente(async (m, cenario) => {
      assert.equal(textoDoStatus(m), '')
      assert.equal(classeDoStatus(m), undefined)
      assert.deepEqual(ariaDisabled(m), [undefined, undefined])

      const evento = clicar(m, indice)
      await esvaziarFila()

      assert.equal(evento.cancelamentos, 1)
      assert.equal(cenario.chamadas.length, 1)
      assert.equal(cenario.chamadas[0].url, url)
      assert.ok(cenario.chamadas[0].signal instanceof AbortSignal)
      assert.equal(cenario.chamadas[0].signal.aborted, false)
      assert.equal(textoDoStatus(m), TEXTO.progress)
      assert.equal(classeDoStatus(m), CLASSE_NEUTRA)
      assert.deepEqual(ariaDisabled(m), ['true', 'true'])
    })
  })
}

test('LAB-FIX-016 AC16 (b): durante o download, clique simples no mesmo link e no outro é cancelado e não pede de novo', async () => {
  await comComponente(async (m, cenario) => {
    clicar(m, 0)
    await esvaziarFila()
    assert.equal(cenario.chamadas.length, 1)

    const mesmo = clicar(m, 0)
    const outro = clicar(m, 1)
    await esvaziarFila()

    assert.equal(mesmo.cancelamentos, 1)
    assert.equal(outro.cancelamentos, 1)
    assert.equal(cenario.chamadas.length, 1)
    assert.equal(cenario.chamadas[0].url, URL_CSV)
    assert.equal(textoDoStatus(m), TEXTO.progress)
    assert.deepEqual(ariaDisabled(m), ['true', 'true'])
  })
})

const SUCESSOS = [
  {
    indice: 0,
    nome: 'Baixar CSV',
    url: URL_CSV,
    tipo: CSV_TYPE,
    disposition: 'attachment; filename="resultados_Rex_2026-12-07_parcial.csv"',
    arquivo: 'resultados_Rex_2026-12-07_parcial.csv',
  },
  {
    indice: 1,
    nome: 'Baixar Excel',
    url: URL_XLSX,
    tipo: XLSX_TYPE,
    disposition: 'attachment; filename="../pasta/resultados_Rex_2026-12-07.xlsx"',
    arquivo: 'resultados_Rex_2026-12-07.xlsx',
  },
] as const

for (const caso of SUCESSOS) {
  test(`LAB-FIX-016 AC16 (c): sucesso em "${caso.nome}" baixa com o nome higienizado, revoga só no timer de 60000 ms e libera os links`, async () => {
    await comComponente(async (m, cenario) => {
      clicar(m, caso.indice)
      await esvaziarFila()
      assert.equal(cenario.chamadas.length, 1)
      assert.equal(cenario.chamadas[0].url, caso.url)

      cenario.chamadas[0].resolver(resposta(200, caso.tipo, caso.disposition))
      await esvaziarFila()

      assert.deepEqual(cenario.registro, [
        'createObjectURL',
        'createElement:a',
        'appendChild',
        'click',
        'remove',
        'setTimeout:60000',
      ])
      assert.equal(cenario.links.length, 1)
      assert.equal(cenario.links[0].href, BLOB_URL)
      assert.equal(cenario.links[0].download, caso.arquivo)
      assert.deepEqual(cenario.revogadas, [])
      assert.equal(cenario.agendados.length, 1)
      assert.equal(cenario.agendados[0].ms, 60000)

      cenario.agendados[0].fn()
      assert.deepEqual(cenario.revogadas, [BLOB_URL])

      assert.equal(textoDoStatus(m), TEXTO.success)
      assert.equal(classeDoStatus(m), CLASSE_NEUTRA)
      assert.deepEqual(ariaDisabled(m), [undefined, undefined])
      assert.equal(JSON.stringify(m.arvore).includes('Rex'), false)
    })
  })
}

for (const [status, esperado, nomeDoTexto] of [[404, TEXTO.empty, 'empty'], [503, TEXTO.unavailable, 'unavailable']] as const) {
  test(`LAB-FIX-016 AC16 (d): ${status} mostra o texto ${nomeDoTexto} com a classe de aviso, sem a sentinela, e libera os links`, async () => {
    await comComponente(async (m, cenario) => {
      clicar(m, 0)
      await esvaziarFila()
      cenario.chamadas[0].resolver(resposta(status, 'application/json', `attachment; filename="${SENTINELA}.csv"`))
      await esvaziarFila()

      assert.equal(textoDoStatus(m), esperado)
      assert.equal(classeDoStatus(m), CLASSE_AVISO)
      assert.deepEqual(ariaDisabled(m), [undefined, undefined])
      assert.equal(JSON.stringify(m.arvore).includes(SENTINELA), false)
      assert.deepEqual(cenario.registro, [])
    })
  })
}

test('LAB-FIX-016 AC16 (e): createObjectURL que lança mostra unexpected com a classe de aviso, nunca success', async () => {
  await comComponente(
    async (m, cenario) => {
      clicar(m, 0)
      await esvaziarFila()
      cenario.chamadas[0].resolver(resposta(200, CSV_TYPE, 'attachment; filename="resultados_Rex_2026-12-07.csv"'))
      await esvaziarFila()

      assert.equal(textoDoStatus(m), TEXTO.unexpected)
      assert.notEqual(textoDoStatus(m), TEXTO.success)
      assert.equal(classeDoStatus(m), CLASSE_AVISO)
      assert.deepEqual(ariaDisabled(m), [undefined, undefined])
      assert.deepEqual(cenario.registro, ['createObjectURL'])
      assert.deepEqual(cenario.revogadas, [])
      assert.deepEqual(cenario.agendados, [])
      assert.equal(JSON.stringify(m.arvore).includes(SENTINELA), false)
    },
    { falharCriacao: true },
  )
})

test('LAB-FIX-016 AC16 (f): novo render durante o download não aborta o signal passado ao fetch', async () => {
  await comComponente(async (m, cenario) => {
    clicar(m, 0)
    await esvaziarFila()
    const { signal } = cenario.chamadas[0]
    const rendersAntes = m.renders

    m.renderizarDeNovo()
    m.renderizarDeNovo()
    await esvaziarFila()

    assert.equal(m.renders, rendersAntes + 2)
    assert.equal(signal.aborted, false)
    assert.equal(textoDoStatus(m), TEXTO.progress)

    cenario.chamadas[0].resolver(resposta(200, CSV_TYPE, 'attachment; filename="resultados_Rex_2026-12-07.csv"'))
    await esvaziarFila()

    assert.equal(signal.aborted, false)
    assert.equal(textoDoStatus(m), TEXTO.success)
    assert.equal(cenario.links[0].download, 'resultados_Rex_2026-12-07.csv')
    assert.deepEqual(ariaDisabled(m), [undefined, undefined])
  })
})

test('LAB-FIX-016 AC16 (g): desmonte durante o download aborta o signal e nada mais muda o estado', async () => {
  const { cenario, restaurar } = navegadorFalso()
  try {
    const m = montar(ExportDownloadLinks, { petId: PET })
    clicar(m, 0)
    await esvaziarFila()
    const { signal } = cenario.chamadas[0]
    assert.equal(signal.aborted, false)
    const rendersAntes = m.renders

    m.desmontar()
    assert.equal(signal.aborted, true)

    cenario.chamadas[0].resolver(resposta(200, CSV_TYPE, 'attachment; filename="resultados_Rex_2026-12-07.csv"'))
    await esvaziarFila()

    assert.equal(m.setStateDepoisDoDesmonte, 0)
    assert.equal(m.renders, rendersAntes)
    assert.deepEqual(cenario.registro, [])
  } finally {
    restaurar()
  }
})

test('LAB-FIX-016 AC16 (g): desmonte sem download em curso não lança nem muda o estado', async () => {
  const { cenario, restaurar } = navegadorFalso()
  try {
    const m = montar(ExportDownloadLinks, { petId: PET })
    m.desmontar()
    await esvaziarFila()
    assert.equal(m.setStateDepoisDoDesmonte, 0)
    assert.equal(m.renders, 1)
    assert.deepEqual(cenario.chamadas, [])
  } finally {
    restaurar()
  }
})

// REL-FIX-067 (B-90), AC3: queda de conexão e segunda tentativa.

test('REL-FIX-067 AC3 (h): fetch que rejeita mostra o texto network com a classe de aviso, sem a sentinela, e libera os links', async () => {
  await comComponente(async (m, cenario) => {
    clicar(m, 0)
    await esvaziarFila()
    assert.equal(cenario.chamadas.length, 1)

    cenario.chamadas[0].rejeitar(new Error(SENTINELA))
    await esvaziarFila()

    assert.equal(textoDoStatus(m), TEXTO.network)
    assert.equal(classeDoStatus(m), CLASSE_AVISO)
    assert.deepEqual(ariaDisabled(m), [undefined, undefined])
    assert.equal(JSON.stringify(m.arvore).includes(SENTINELA), false)
    assert.deepEqual(cenario.registro, [])
  })
})

test('REL-FIX-067 AC3 (i): depois de um sucesso, clique no outro formato pede de novo, trava os links e baixa de novo', async () => {
  await comComponente(async (m, cenario) => {
    clicar(m, 0)
    await esvaziarFila()
    cenario.chamadas[0].resolver(resposta(200, CSV_TYPE, 'attachment; filename="resultados_Rex_2026-12-07.csv"'))
    await esvaziarFila()
    assert.equal(textoDoStatus(m), TEXTO.success)
    assert.deepEqual(ariaDisabled(m), [undefined, undefined])

    const evento = clicar(m, 1)
    await esvaziarFila()

    assert.equal(evento.cancelamentos, 1)
    assert.equal(cenario.chamadas.length, 2)
    assert.equal(cenario.chamadas[1].url, URL_XLSX)
    assert.equal(cenario.chamadas[1].signal.aborted, false)
    assert.equal(textoDoStatus(m), TEXTO.progress)
    assert.equal(classeDoStatus(m), CLASSE_NEUTRA)
    assert.deepEqual(ariaDisabled(m), ['true', 'true'])

    cenario.chamadas[1].resolver(resposta(200, XLSX_TYPE, 'attachment; filename="resultados_Rex_2026-12-07.xlsx"'))
    await esvaziarFila()

    assert.equal(cenario.chamadas[1].signal.aborted, false)
    assert.equal(cenario.links.length, 2)
    assert.equal(cenario.links[1].download, 'resultados_Rex_2026-12-07.xlsx')
    assert.equal(textoDoStatus(m), TEXTO.success)
    assert.equal(classeDoStatus(m), CLASSE_NEUTRA)
    assert.deepEqual(ariaDisabled(m), [undefined, undefined])
  })
})

test('REL-FIX-067 AC3 (j): depois de uma falha 503, novo clique pede de novo a URL do formato clicado e trava os links', async () => {
  await comComponente(async (m, cenario) => {
    clicar(m, 0)
    await esvaziarFila()
    cenario.chamadas[0].resolver(resposta(503, 'application/json'))
    await esvaziarFila()
    assert.equal(textoDoStatus(m), TEXTO.unavailable)
    assert.deepEqual(ariaDisabled(m), [undefined, undefined])

    const evento = clicar(m, 0)
    await esvaziarFila()

    assert.equal(evento.cancelamentos, 1)
    assert.equal(cenario.chamadas.length, 2)
    assert.equal(cenario.chamadas[1].url, URL_CSV)
    assert.equal(cenario.chamadas[1].signal.aborted, false)
    assert.equal(textoDoStatus(m), TEXTO.progress)
    assert.equal(classeDoStatus(m), CLASSE_NEUTRA)
    assert.deepEqual(ariaDisabled(m), ['true', 'true'])
  })
})
