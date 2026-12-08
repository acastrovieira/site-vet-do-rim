// REL-FIX-049 (B-57): revisão do laudo lido pela IA. Se o link temporário do PDF original
// não puder ser gerado, a página mostra um aviso e registra só o código do erro; com o link
// gerado, a página fica igual à de antes (golden literal gravado da página anterior à
// mudança). A página real é executada com React real (`support/pagina/`, D3 opção A).
// Dados sintéticos.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

import { createElement, type FunctionComponent } from 'react'

import { carregarModulo, definirContexto, html } from './support/pagina/pagina.ts'

// AC4: a página formata `created_at` no fuso do processo; o golden é em UTC.
process.env.TZ = 'UTC'

const webRoot = resolve(import.meta.dirname, '../..')
const PAGINA = 'app/lab/pacientes/[petId]/laudos/[laudoId]/revisao/page.tsx'
const FUNCAO = '../../src/lib/lab/laudo-pdf-link.ts'
const COMPONENTE = 'components/lab/PdfOriginalIndisponivelAviso.tsx'

const PET = '11111111-1111-4111-8111-111111111111'
const LAUDO = '22222222-2222-4222-8222-222222222222'
const CLINICA = '33333333-3333-4333-8333-333333333333'
const CAMINHO = 'clinics/caminho-reconhecivel/laudos/arquivo-reconhecivel/original.pdf'
const MENSAGEM = 'mensagem-reconhecivel-do-storage'
const NOME_ARQUIVO = 'Arquivo Sintetico.pdf'
const URL_ASSINADA = 'https://exemplo.invalid/assinado?token=abc'

const AVISO = 'Não foi possível abrir o PDF original agora. Recarregue a página para tentar de novo.'
const BOTAO = 'Abrir PDF original para conferir'
const ETIQUETA = '[lab laudo review page] original PDF signed url failed'
const PROIBIDOS_NO_LOG = [CAMINHO, 'reconhecivel', MENSAGEM, LAUDO, PET, CLINICA, NOME_ARQUIVO]

// HTML da página com o link gerado, capturado da página ANTES desta story (`main` 47b1831,
// mesmo `page.tsx` de 9fdbaf9), com TZ=UTC e os dados acima. Literal: não derive do código novo.
const GOLDEN_SUCESSO =
  '<div class="space-y-6"><a href="/lab/pacientes/11111111-1111-4111-8111-111111111111/laudos" class="inline-flex items-center gap-1.5 text-sm text-slate-500 transition-colors hover:text-slate-900 dark:text-science-200 dark:hover:text-white">' +
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-left h-4 w-4" aria-hidden="true"><path d="m12 19-7-7 7-7"></path><path d="M19 12H5"></path></svg>Laudos do paciente</a>' +
  '<div><h1 class="font-display text-2xl font-bold text-slate-900 dark:text-white">Revisar laudo lido pela IA</h1><p class="mt-1 text-sm text-slate-500 dark:text-science-200">Arquivo Sintetico.pdf · enviado em 20/11/2026</p></div>' +
  '<a href="https://exemplo.invalid/assinado?token=abc" target="_blank" rel="noopener noreferrer" class="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-science-100">' +
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-external-link h-4 w-4" aria-hidden="true"><path d="M15 3h6v6"></path><path d="M10 14 21 3"></path><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path></svg>Abrir PDF original para conferir</a>' +
  '<div data-stub="ai-review" data-laudo="22222222-2222-4222-8222-222222222222"></div></div>'

// AC7: HTML inteiro do aviso, escrito à mão (classes, `role`, ícone `triangle-alert` do lucide).
const AVISO_HTML =
  '<div role="note" class="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">' +
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-triangle-alert mt-0.5 h-5 w-5 shrink-0" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"></path><path d="M12 9v4"></path><path d="M12 17h.01"></path></svg>' +
  `<p>${AVISO}</p></div>`

// REL-FIX-055 (AC1 b): a página com o aviso é o golden do sucesso com o botão trocado pelo
// aviso, no mesmo lugar. Cada limite do botão tem de aparecer uma vez só no golden: um
// `indexOf` de -1 geraria um golden errado em silêncio.
const INICIO_BOTAO = `<a href="${URL_ASSINADA}"`
const FIM_BOTAO = `${BOTAO}</a>`
function goldenDoErro() {
  for (const limite of [INICIO_BOTAO, FIM_BOTAO]) {
    assert.equal(GOLDEN_SUCESSO.split(limite).length - 1, 1, `limite do bot\u00e3o fora do golden ou repetido: ${limite}`)
  }
  return (
    GOLDEN_SUCESSO.slice(0, GOLDEN_SUCESSO.indexOf(INICIO_BOTAO)) +
    AVISO_HTML +
    GOLDEN_SUCESSO.slice(GOLDEN_SUCESSO.indexOf(FIM_BOTAO) + FIM_BOTAO.length)
  )
}
const GOLDEN_ERRO = goldenDoErro()

type Resposta = unknown | (() => Promise<unknown>)

/**
 * Duplo do `supabase.storage`. `createSignedUrl` lê `this` (o objeto do storage), como o
 * `storage-js` faz em `from`: desestruturar `supabase.storage` quebra a chamada (M24).
 */
class StorageDuplo {
  readonly chamadas: unknown[][] = []
  private readonly resposta: Resposta

  constructor(resposta: Resposta) {
    this.resposta = resposta
  }

  from(bucket: string) {
    return {
      createSignedUrl: async (...args: unknown[]) => {
        this.chamadas.push([bucket, ...args])
        return typeof this.resposta === 'function' ? (this.resposta as () => Promise<unknown>)() : this.resposta
      },
    }
  }
}

type Log = [nivel: string, args: unknown[]]
const NIVEIS = ['error', 'warn', 'log', 'info', 'debug'] as const
// REL-FIX-055 (AC2): os dois fluxos também, para pegar quem escreve neles por outro nome
// (`console.dir`, `import { stderr } from 'node:process'`, `globalThis`); entram em `logs`
// como `process.stdout` e `process.stderr`.
const FLUXOS = ['stdout', 'stderr'] as const

// Limites da captura (AC9, medidos): ela NÃO vê escrita direta no descritor
// (`fs.writeSync(2, ...)`), log adiado para depois de `fn` (`setImmediate`), nem
// `process.emitWarning`; também não vê logger com destino próprio (arquivo ou rede) nem
// processo filho. A janela vale só durante `fn`: esperar uma macrotarefa dentro dela
// engoliria os relatórios do próprio runner.
async function capturandoConsole<T>(fn: () => Promise<T>, logs: Log[] = []): Promise<{ valor: T; logs: Log[] }> {
  const originais = NIVEIS.map((nivel) => [nivel, console[nivel]] as const)
  const fluxos = FLUXOS.map((fluxo) => [fluxo, process[fluxo].write] as const)
  for (const nivel of NIVEIS) console[nivel] = (...args: unknown[]) => void logs.push([nivel, args])
  for (const fluxo of FLUXOS) {
    process[fluxo].write = ((...args: unknown[]) => {
      logs.push([`process.${fluxo}`, args.filter((a) => typeof a === 'string' || a instanceof Uint8Array)])
      return true
    }) as typeof process.stdout.write
  }
  try {
    return { valor: await fn(), logs }
  } finally {
    for (const [nivel, original] of originais) console[nivel] = original
    for (const [fluxo, original] of fluxos) process[fluxo].write = original
  }
}

async function rodarPagina(resposta: Resposta, opcoes: { status?: string; storage_path?: string | null } = {}) {
  const storage = new StorageDuplo(resposta)
  const laudo = {
    id: LAUDO,
    pet_id: PET,
    nome_arquivo: NOME_ARQUIVO,
    status: opcoes.status ?? 'aguardando_revisao',
    created_at: '2026-11-20T10:00:00Z',
    storage_path: opcoes.storage_path === undefined ? CAMINHO : opcoes.storage_path,
    resultado_ia: {},
  }
  const consulta = {
    select: () => consulta,
    eq: () => consulta,
    maybeSingle: async () => ({ data: laudo, error: null }),
  }
  definirContexto({ activeClinic: { clinicId: CLINICA }, supabase: { from: () => consulta, storage } })
  const pagina = (await carregarModulo(PAGINA)).default as (props: unknown) => Promise<unknown>
  const { valor, logs } = await capturandoConsole(async () =>
    html(await pagina({ params: Promise.resolve({ petId: PET, laudoId: LAUDO }) })),
  )
  return { saida: valor, logs, chamadas: storage.chamadas }
}

function assertLogSoDoCodigo(logs: Log[], codigo: string) {
  assert.equal(logs.length, 1, JSON.stringify(logs))
  const [nivel, args] = logs[0]
  assert.equal(nivel, 'error')
  assert.equal(args.length, 2)
  assert.equal(args[0], ETIQUETA)
  assert.deepEqual(args[1], { code: codigo })
  const serializado = JSON.stringify(args)
  for (const proibido of PROIBIDOS_NO_LOG) assert.ok(!serializado.includes(proibido), `log com dado proibido: ${proibido}`)
}

function assertAvisoSemBotao(saida: string) {
  assert.ok(saida.includes(AVISO_HTML), saida)
  assert.equal(saida.split(AVISO).length - 1, 1, 'um único aviso')
  assert.ok(!saida.includes(BOTAO), saida)
  assert.ok(saida.includes(`<div data-stub="ai-review" data-laudo="${LAUDO}"></div>`), 'AiReviewStandalone continua')
  assert.ok(saida.includes('Revisar laudo lido pela IA'), saida)
  // REL-FIX-055 (AC1 a): título, aviso e AiReviewStandalone, uma vez cada e nessa ordem.
  const marcas = ['Revisar laudo lido pela IA', AVISO, '<div data-stub="ai-review"']
  const indices = marcas.map((marca) => {
    assert.equal(saida.split(marca).length - 1, 1, `marca fora do HTML ou repetida: ${marca}`)
    return saida.indexOf(marca)
  })
  assert.deepEqual(
    indices,
    [...indices].sort((a, b) => a - b),
    `ordem t\u00edtulo < aviso < AiReviewStandalone: ${indices.join(' < ')}`,
  )
  // REL-FIX-055 (AC1 b): o aviso no lugar do botão, sem embrulho nem mudança de lugar.
  assert.equal(saida, GOLDEN_ERRO)
}

const erroDoStorage = (statusCode?: unknown) => {
  const error: Record<string, unknown> = { name: 'StorageApiError', message: `${MENSAGEM} ${CAMINHO}`, status: 500 }
  if (statusCode !== undefined) error.statusCode = statusCode
  return { data: null, error }
}

// AC2: `code` = safeLogCode(statusCode).
const CODIGOS: Array<[string, unknown, string]> = [
  ['"500"', '500', '500'],
  ['"404"', '404', '404'],
  ['ausente', undefined, 'UNKNOWN'],
  ['vazio', '', 'UNKNOWN'],
  ['número', 500, 'UNKNOWN'],
  ['lista', ['500'], 'UNKNOWN'],
  ['objeto', { codigo: '500' }, 'UNKNOWN'],
  ['texto com /', 'a/b', 'UNKNOWN'],
  ['texto com espaço', 'a b', 'UNKNOWN'],
  ['33 caracteres', 'x'.repeat(33), 'UNKNOWN'],
  ['o caminho', CAMINHO, 'UNKNOWN'],
]

const FORA_DO_CONTRATO: Array<[string, unknown]> = [
  ['data nulo', { data: null, error: null }],
  ['data sem signedUrl', { data: {}, error: null }],
  ['signedUrl vazio', { data: { signedUrl: '' }, error: null }],
]

// ── Função `createLaudoPdfLink` (T2, objeto simples, sem o harness `fake-supabase`) ──────

test('função: link gerado devolve ready com a URL, uma chamada com laudos/caminho/300 e sem log', async () => {
  const { createLaudoPdfLink } = await import(FUNCAO)
  const storage = new StorageDuplo({ data: { signedUrl: URL_ASSINADA }, error: null })
  const { valor, logs } = await capturandoConsole(() => createLaudoPdfLink(storage, CAMINHO))
  assert.deepEqual(valor, { status: 'ready', url: URL_ASSINADA })
  assert.deepEqual(storage.chamadas, [['laudos', CAMINHO, 300]])
  assert.deepEqual(logs, [])
})

for (const [nome, statusCode, codigo] of CODIGOS) {
  test(`função: erro com statusCode ${nome} devolve unavailable e loga só { code: ${codigo} }`, async () => {
    const { createLaudoPdfLink } = await import(FUNCAO)
    const storage = new StorageDuplo(erroDoStorage(statusCode))
    const { valor, logs } = await capturandoConsole(() => createLaudoPdfLink(storage, CAMINHO))
    assert.deepEqual(valor, { status: 'unavailable' })
    assertLogSoDoCodigo(logs, codigo)
  })
}

for (const [nome, resposta] of FORA_DO_CONTRATO) {
  test(`função: ${nome} sem erro devolve unavailable e loga { code: UNKNOWN }`, async () => {
    const { createLaudoPdfLink } = await import(FUNCAO)
    const { valor, logs } = await capturandoConsole(() => createLaudoPdfLink(new StorageDuplo(resposta), CAMINHO))
    assert.deepEqual(valor, { status: 'unavailable' })
    assertLogSoDoCodigo(logs, 'UNKNOWN')
  })
}

test('função (AC11): exceção lançada pelo storage continua sendo lançada, sem log', async () => {
  const { createLaudoPdfLink } = await import(FUNCAO)
  const falha = new TypeError('falha sintetica')
  const storage = new StorageDuplo(() => Promise.reject(falha))
  const logs: Log[] = []
  await assert.rejects(
    capturandoConsole(() => createLaudoPdfLink(storage, CAMINHO), logs),
    (erro) => erro === falha,
  )
  assert.deepEqual(logs, [])
})

// ── Página real: AC1 a AC6 e AC11 ──────────────────────────────────────────

for (const [nome, statusCode, codigo] of CODIGOS) {
  test(`AC1/AC2: erro do storage com statusCode ${nome}: aviso no lugar do botão e log só { code: ${codigo} }`, async () => {
    const r = await rodarPagina(erroDoStorage(statusCode))
    assertAvisoSemBotao(r.saida)
    assertLogSoDoCodigo(r.logs, codigo)
    assert.deepEqual(r.chamadas, [['laudos', CAMINHO, 300]])
  })
}

for (const [nome, resposta] of FORA_DO_CONTRATO) {
  test(`AC3: ${nome} sem erro: mesmo aviso e log { code: UNKNOWN }`, async () => {
    const r = await rodarPagina(resposta)
    assertAvisoSemBotao(r.saida)
    assertLogSoDoCodigo(r.logs, 'UNKNOWN')
  })
}

test('AC4: com o link gerado, a página é idêntica à de antes (golden), sem aviso e sem log', async () => {
  const r = await rodarPagina({ data: { signedUrl: URL_ASSINADA }, error: null })
  assert.equal(r.saida, GOLDEN_SUCESSO)
  assert.ok(!r.saida.includes(AVISO))
  assert.deepEqual(r.logs, [])
})

const FORA_DO_RAMO: Array<[string, string | null]> = [
  ['concluido', CAMINHO],
  ['erro', CAMINHO],
  ['aguardando_revisao', null],
  ['aguardando_revisao', ''],
]

for (const [status, caminho] of FORA_DO_RAMO) {
  test(`AC5: status ${status} com storage_path ${JSON.stringify(caminho === CAMINHO ? 'presente' : caminho)}: sem chamada, aviso, botão nem log`, async () => {
    const r = await rodarPagina(erroDoStorage('500'), { status, storage_path: caminho })
    assert.deepEqual(r.chamadas, [])
    assert.ok(!r.saida.includes(AVISO), r.saida)
    assert.ok(!r.saida.includes('role="note"'), r.saida)
    assert.ok(!r.saida.includes(BOTAO), r.saida)
    assert.deepEqual(r.logs, [])
  })
}

test('AC6: uma chamada a createSignedUrl, com bucket laudos, o storage_path do laudo e 300 s', async () => {
  const r = await rodarPagina({ data: { signedUrl: URL_ASSINADA }, error: null })
  assert.deepEqual(r.chamadas, [['laudos', CAMINHO, 300]])
})

test('AC11: se createSignedUrl rejeitar, a página continua rejeitando (como antes)', async () => {
  const falha = new TypeError('falha sintetica')
  await assert.rejects(
    rodarPagina(() => Promise.reject(falha)),
    (erro) => erro === falha,
  )
})

// ── AC7: componente do aviso, sozinho ────────────────────────────────────

test('AC7: o aviso sozinho é exatamente o HTML esperado (texto, classes, role e ícone), sem link nem botão', async () => {
  const modulo = await carregarModulo(COMPONENTE)
  const Aviso = modulo.PdfOriginalIndisponivelAviso as FunctionComponent
  assert.equal(typeof Aviso, 'function')
  assert.equal(Aviso.length, 0, 'sem props')
  const saida = html(createElement(Aviso))
  assert.equal(saida, AVISO_HTML)
  assert.ok(!/<a\b|<button\b|href=/.test(saida), saida)
})

// ── AC8: guardrail de fonte da página ───────────────────────────────────

test('AC8: a página usa a função e o aviso uma vez cada, sem createSignedUrl nem console', () => {
  const fonte = readFileSync(resolve(webRoot, 'src', PAGINA), 'utf8')
  assert.ok(!fonte.includes('createSignedUrl'), 'chamada direta ao storage na página')
  assert.ok(!fonte.includes('console.'), 'log na página')
  assert.equal(fonte.split('<PdfOriginalIndisponivelAviso').length - 1, 1, 'um único uso do aviso')
  assert.equal(fonte.split('createLaudoPdfLink(').length - 1, 1, 'uma única chamada da função')
})

// ── REL-FIX-055 (AC3): o próprio capturador ─────────────────────────────

test('capturador: console.dir, table, trace, process.stdout e process.stderr entram no log, e tudo volta ao original', async () => {
  const antes = [console.dir, console.table, console.trace, process.stdout.write, process.stderr.write]
  const { logs } = await capturandoConsole(async () => {
    console.dir({ a: 1 })
    console.table([{ a: 1 }])
    console.trace('t')
    process.stdout.write('x')
    process.stderr.write('y')
  })
  // Roteamento medido no Node 22.23.5: `dir` escreve no stdout; `table` chama `log`; `trace`
  // chama `error`. Se uma versão nova do Node mudar isso, este teste falha de propósito (R3).
  assert.deepEqual(
    logs.map(([nivel]) => nivel),
    ['process.stdout', 'log', 'error', 'process.stdout', 'process.stderr'],
  )
  assert.deepEqual([console.dir, console.table, console.trace, process.stdout.write, process.stderr.write], antes)
})

test('capturador: se fn rejeitar, a mesma falha chega e o console e os dois write voltam ao original', async () => {
  const antes = [console.dir, console.error, console.log, process.stdout.write, process.stderr.write]
  const falha = new Error('falha sintetica')
  await assert.rejects(
    capturandoConsole(async () => {
      process.stderr.write('z')
      throw falha
    }),
    (erro) => erro === falha,
  )
  assert.deepEqual([console.dir, console.error, console.log, process.stdout.write, process.stderr.write], antes)
})
