// HOMOL-001, Ondas C e F (AC18–AC23, AC32 c): HTML do componente novo da Reposição Eletrolítica
// (`src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx`), renderizado com o React
// REAL por `react-dom/server` (harness `support/render/`), sem página: o componente continua
// sem nenhuma página que o monte (guardrail `guardrails/reposicao-eletrolitica-interface.test.ts`).
//
// O que se prova aqui (limite honesto, AC24 c): o HTML do primeiro render de cada módulo e o HTML
// de cada estado de resultado (todos os golden com o estado `pilot` passado pelo teste ao motor, e
// o estado versionado `blocked`). Interação real (digitar, foco, axe nos estados com resultado)
// fica para o spec autenticado da Onda D / [Dono/@qa] (AC24 b).
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import test from 'node:test'

import {
  apresentarBicarbonato,
  apresentarCalcio,
  apresentarFosforo,
  apresentarPotassio,
  TEXTOS_INTERFACE,
  type Apresentacao,
} from '../../src/lib/clinical/eletrolitos-apresentacao.ts'
import { calcularBicarbonato, calcularCalcio, calcularFosforoIV, calcularPotassio } from '../../src/lib/reposicao-eletrolitica-calculator.ts'
import { type Rgb, contrastRatio, loadProjectTheme, truncate2 } from './support/contrast.ts'
import { GOLDEN_BICARBONATO, GOLDEN_CALCIO, GOLDEN_FOSFORO, GOLDEN_POTASSIO } from './support/homologacao/eletrolitos.golden.ts'
import { carregarTsx, renderizar } from './support/render/render.ts'

const componente = await carregarTsx('components/ferramentas/ReposicaoEletroliticaCalculator.tsx')
const FORMULARIOS = ['FormularioPotassio', 'FormularioBicarbonato', 'FormularioCalcio', 'FormularioFosforo'] as const

const HTML_INICIAL = renderizar(componente.ReposicaoEletroliticaCalculator)
/** Primeiro render da calculadora com cada aba ativa (AC36 e). */
const ABAS = ['potassio', 'bicarbonato', 'calcio', 'fosforo'] as const
const HTML_ABAS = Object.fromEntries(ABAS.map((aba) => [aba, renderizar(componente.ReposicaoEletroliticaCalculator, { abaInicial: aba })])) as Record<(typeof ABAS)[number], string>
const HTML_FORMULARIOS = Object.fromEntries(FORMULARIOS.map((nome) => [nome, renderizar(componente[nome])])) as Record<(typeof FORMULARIOS)[number], string>

const apresentacoes: [string, Apresentacao][] = [
  ...GOLDEN_POTASSIO.flatMap((c) => [[c.id, apresentarPotassio(calcularPotassio(c.entrada, 'pilot'))], [`${c.id} blocked`, apresentarPotassio(calcularPotassio(c.entrada))]] as [string, Apresentacao][]),
  ...GOLDEN_BICARBONATO.flatMap((c) => [[c.id, apresentarBicarbonato(calcularBicarbonato(c.entrada, 'pilot'))], [`${c.id} blocked`, apresentarBicarbonato(calcularBicarbonato(c.entrada))]] as [string, Apresentacao][]),
  ...GOLDEN_CALCIO.flatMap((c) => [[c.id, apresentarCalcio(calcularCalcio(c.entrada, 'pilot'))], [`${c.id} blocked`, apresentarCalcio(calcularCalcio(c.entrada))]] as [string, Apresentacao][]),
  ...GOLDEN_FOSFORO.flatMap((c) => [[c.id, apresentarFosforo(calcularFosforoIV(c.entrada, 'pilot'))], [`${c.id} blocked`, apresentarFosforo(calcularFosforoIV(c.entrada))]] as [string, Apresentacao][]),
]
const HTML_RESULTADOS = apresentacoes.map(([id, a]) => [id, renderizar(componente.ResultadoEletrolitos, { apresentacao: a })] as const)

const TODO_HTML = [HTML_INICIAL, ...Object.values(HTML_ABAS), ...Object.values(HTML_FORMULARIOS), ...HTML_RESULTADOS.map(([, html]) => html)]

/** HTML sem marcação: só o texto que a pessoa lê. */
const textoVisivel = (html: string) => html.replace(/<[^>]+>/g, ' ')

/** AC19: nada revogado, contido ou não decidido (lista da story; textos antigos só voltam com aprovação do dono). */
const PROIBIDOS = [
  'mEq/kg/dia', 'MgSO', 'KH₂PO₄', '0,045', 'Grave', 'Moderada', '0,75–1,0', '0,15–0,3', '1,0–2,0', '0,03–0,06', '0,01–0,06',
  '0,25 mEq/kg/h', '0,15 mEq/kg/h', '0,10 mEq/kg/h', '0,05 mEq/kg/h', 'teto da faixa', 'Opção A', 'Opção B', 'mg/kg/h de Ca',
  '9,3', '27,2', 'Ca elementar', '0,1–3', 'apenas IV central', 'Indicação: pH < 7,1', 'alvo', '6 mL/kg/h', '25 mL/kg/h',
  'Protocolo seguro', 'PROTOCOLO REAJUSTADO',
  // Onda E: mL de NaHCO₃ e o fator "1 mEq/mL" (HOMOL-001.2); bomba e infusão separada (HOMOL-001.1).
  'NaHCO₃ 8,4%', '1 mEq/mL', 'infusão separada', 'bomba', 'seringa', 'Déficit de base',
] as const

test('AC19: nenhum módulo e nenhum estado contém texto ou valor revogado, contido ou não decidido', () => {
  assert.ok(HTML_RESULTADOS.length >= 2 * (30 + 8 + 17 + 8))
  const achados: string[] = []
  for (const html of TODO_HTML) {
    const texto = textoVisivel(html).replace(/&lt;/g, '<')
    for (const proibido of PROIBIDOS) if (texto.includes(proibido)) achados.push(proibido)
    // Também sem diferenciar maiúsculas para as palavras (ex.: "grave", "moderada", "Alvo").
    for (const palavra of ['grave', 'moderada', 'alvo', 'elementar', 'opção', 'mgso4', 'magnésio (']) if (texto.toLowerCase().includes(palavra)) achados.push(palavra)
  }
  assert.deepEqual([...new Set(achados)], [])
})

test('AC18/AC19/AC32 c: quatro abas (K⁺, HCO₃⁻, Ca²⁺, fósforo IV) e só a nota do magnésio', () => {
  const abas = [...HTML_INICIAL.matchAll(/<button[^>]*role="tab"[^>]*>([^<]*)<\/button>/g)].map((m) => m[1])
  assert.deepEqual(abas, ['Potássio (K⁺)', 'Bicarbonato (HCO₃⁻)', 'Cálcio (Ca²⁺)', 'Fósforo IV'])
  assert.equal((HTML_INICIAL.match(/Magnésio/g) ?? []).length, 1)
  assert.match(HTML_INICIAL, /<p[^>]*>Magnésio não está disponível nesta versão: permanece em revisão clínica\.<\/p>/)
  // O fósforo só tem fósforo sérico e peso; nada de produto, diluição ou mL (pergunta 12).
  const rotulosP = [...HTML_FORMULARIOS.FormularioFosforo.matchAll(/<label[^>]*>([^<]*)</g)].map((m) => m[1])
  assert.deepEqual(rotulosP, ['Fósforo sérico (mg/dL)', 'Peso (kg)'])
})

test('AC23: abas com tablist/tab/aria-selected/aria-controls e painel ligado à aba ativa; sem emoji', () => {
  assert.match(HTML_INICIAL, /<div role="tablist" aria-label="Módulo da calculadora"/)
  const abas = [...HTML_INICIAL.matchAll(/<button([^>]*)role="tab"([^>]*)>/g)].map((m) => m[1] + m[2])
  assert.equal(abas.length, 4)
  assert.equal(abas.filter((a) => a.includes('aria-selected="true"') && a.includes('tabindex="0"')).length, 1)
  assert.equal(abas.filter((a) => a.includes('aria-selected="false"') && a.includes('tabindex="-1"')).length, 3)
  for (const aba of abas) assert.match(aba, /type="button"/)
  assert.match(HTML_INICIAL, /<div role="tabpanel" id="ele-painel-potassio" aria-labelledby="ele-aba-potassio"/)
  assert.match(HTML_INICIAL, /aria-controls="ele-painel-potassio"/)
  // A aba ativa também se distingue sem cor (negrito e sublinhado).
  assert.match(HTML_INICIAL, /aria-selected="true"[^>]*class="[^"]*font-bold[^"]*underline/)
  for (const html of TODO_HTML) assert.doesNotMatch(html, /\p{Extended_Pictographic}/u)
})

test('AC20: campos de texto com vírgula decimal, rótulo com unidade ligado ao controle; grupos de opção com legenda', () => {
  const rotulosEsperados: Record<(typeof FORMULARIOS)[number], string[]> = {
    FormularioPotassio: ['K⁺ sérico (mEq/L)', 'Peso (kg)', 'Vazão do fluido (mL/h)', 'K⁺ do fluido-base (mEq/L)', 'Frasco (mL)', 'Concentração do KCl'],
    FormularioBicarbonato: ['Base excess (mEq/L)', 'Peso (kg)'],
    FormularioCalcio: ['Cão', 'Gato', 'Gluconato de cálcio 10%', 'Cloreto de cálcio 10%', 'Cálcio ionizado (mmol/L)', 'Peso (kg)', 'Dose IV inicial (mL/kg)'],
    FormularioFosforo: ['Fósforo sérico (mg/dL)', 'Peso (kg)'],
  }
  for (const nome of FORMULARIOS) {
    const html = HTML_FORMULARIOS[nome]
    assert.doesNotMatch(html, /type="number"/, nome)
    const rotulos = [...html.matchAll(/<label[^>]*>(?:<input[^>]*\/>)?([^<]*)</g)].map((m) => m[1])
    assert.deepEqual(rotulos, rotulosEsperados[nome], nome)
    // Todo campo de texto: type="text", inputMode decimal (o base excess, com sinal, usa o teclado
    // de texto: o decimal dos celulares não tem "−"; resposta 6), label for=id, obrigatório.
    for (const [input] of html.matchAll(/<input(?![^>]*type="radio")[^>]*>/g)) {
      assert.match(input, /type="text"/, input)
      assert.match(input, input.includes('id="ele-baseExcess"') ? /inputMode="text"/ : /inputMode="decimal"/, input)
      assert.match(input, /autoComplete="off"/, input)
      const id = input.match(/id="([^"]+)"/)?.[1]
      assert.ok(id && html.includes(`<label id="${id}-rotulo" for="${id}"`), `${nome}: ${id} sem rótulo`)
    }
    for (const [select] of html.matchAll(/<select[^>]*>/g)) {
      const id = select.match(/id="([^"]+)"/)?.[1]
      assert.ok(id && html.includes(`for="${id}"`), `${nome}: ${id} sem rótulo`)
    }
  }
  const ca = HTML_FORMULARIOS.FormularioCalcio
  assert.equal((ca.match(/<fieldset id="ele-(?:especie|apresentacao)">/g) ?? []).length, 2)
  assert.match(ca, /<legend id="ele-especie-rotulo"[^>]*>Espécie<span[^>]*> \(obrigatório\)<\/span><\/legend>/)
  assert.match(ca, /<legend id="ele-apresentacao-rotulo"[^>]*>Apresentação</)
  // Nenhuma opção pré-escolhida: espécie e apresentação são obrigatórias (ELE-CA-02).
  assert.doesNotMatch(ca, /checked/)
  // Tom claro (ilha clara): nenhuma variante dark: nos campos e grupos.
  for (const nome of FORMULARIOS) assert.doesNotMatch(HTML_FORMULARIOS[nome], /dark:/, nome)
})

test('I06 (resposta 11): seletores sem opção pré-marcada; a primeira opção é vazia ("Escolha") e nada nasce selected/checked', () => {
  for (const nome of FORMULARIOS) {
    const html = HTML_FORMULARIOS[nome]
    assert.doesNotMatch(html, /\sselected(?:=|\s|>)|\schecked(?:=|\s|>)/, nome)
    for (const [select] of html.matchAll(/<select[^]*?<\/select>/g)) {
      const opcoes = [...select.matchAll(/<option value="([^"]*)"[^>]*>([^<]*)<\/option>/g)].map((m) => [m[1], m[2]])
      assert.deepEqual(opcoes[0], ['', 'Escolha'], `${nome}: primeira opção`)
      assert.ok(opcoes.slice(1).every(([valor]) => valor !== ''), `${nome}: só a primeira é vazia`)
    }
  }
  assert.equal((HTML_FORMULARIOS.FormularioPotassio.match(/<select/g) ?? []).length, 2)
})

test('AC20/AC21: resumo de erros e região viva do resultado montados (vazios) desde o primeiro render', () => {
  for (const nome of FORMULARIOS) {
    const html = HTML_FORMULARIOS[nome]
    assert.match(html, /^<div><form noValidate=""><div role="status" aria-live="polite" aria-atomic="true"><\/div>/, `${nome}: resumo de erros`)
    assert.match(html, /<\/form><div role="status" aria-live="polite" aria-atomic="true" class="mt-6"><\/div><\/div>$/, `${nome}: região do resultado`)
  }
})

test('AC22: sem action nem method; envio desabilitado até a hidratação; só botões type="button" além do envio', () => {
  for (const nome of FORMULARIOS) {
    const html = HTML_FORMULARIOS[nome]
    assert.doesNotMatch(html, /\baction=|\bmethod=/i, nome)
    const botoes = [...html.matchAll(/<button[^>]*>/g)].map((m) => m[0])
    assert.equal(botoes.length, 1, nome)
    assert.match(botoes[0], /type="submit"/, nome)
    assert.match(botoes[0], /disabled=""/, `${nome}: o envio nativo (GET com os valores na URL) fica impossível antes da hidratação`)
  }
  for (const html of TODO_HTML) assert.doesNotMatch(html, /\bstyle=|<script|<style/i)
})

test('AC21: resultado com linhas, avisos, versões; bloqueio só com a mensagem e o estado dito em texto', () => {
  for (const [id, html] of HTML_RESULTADOS) {
    if (html.includes('Sem resultado')) {
      // Bloqueio: só o título, a mensagem do motor e o aviso fixo de responsabilidade (AC36).
      assert.match(html, /^<div class="[^"]*border-red-300[^"]*"><h2[^>]*>Sem resultado<\/h2><p class="mt-2 text-sm">[^<]+<\/p><div class="mt-4"><p role="note" class="[^"]*">[^<]+<\/p><\/div><\/div>$/, id)
      continue
    }
    assert.match(html, /<h2[^>]*>Resultado<\/h2><dl/, id)
    assert.match(html, /<h3 class="text-sm font-bold text-amber-900">Avisos<\/h3><ul/, id)
    assert.ok((html.match(/<li>/g) ?? []).length >= 2, id)
    assert.match(html, /Versão do motor: eletrolitos-1\.1\.0 · Conjunto de fontes: eletrolitos-fontes-PENDENTE/, id)
  }
  const k01 = HTML_RESULTADOS.find(([id]) => id === 'ELE-G-K01')?.[1] ?? ''
  for (const pedaco of ['20,0 mEq (7,81 mL)', '80,00 mEq/L', '4,000 mEq/h · 0,400 mEq/kg/h', 'teto de 0,5 mEq/kg/h sobre o K total', 'Concentração final de K⁺ acima de 60 mEq/L']) {
    assert.ok(k01.includes(pedaco), pedaco)
  }
  const blocked = HTML_RESULTADOS.filter(([id]) => id.endsWith(' blocked'))
  const totalGolden = GOLDEN_POTASSIO.length + GOLDEN_BICARBONATO.length + GOLDEN_CALCIO.length + GOLDEN_FOSFORO.length
  assert.ok(blocked.length === totalGolden && blocked.every(([, html]) => html.includes('Calculadora indisponível: em revisão clínica.')))
})

// ─── Contraste das classes novas (AC23; mesma força dos iter005-contraste-*) ──

const theme = loadProjectTheme(resolve(import.meta.dirname, '../..'))

/**
 * Cor de texto e fundo EFETIVOS de cada trecho de texto do HTML renderizado (A11Y-ELE-01): a cor
 * vem da própria classe `text-{token}`; sem ela, h1–h4 recebem a regra global `h1–h4 { color:
 * var(--text-heading) }` (globals.css), e os demais herdam do ancestral (no topo, `html { color:
 * var(--text-body) }`). O fundo é o `bg-{token}` do ancestral mais próximo (no topo, a página
 * contida: `bg-science-50`). Variantes (`hover:`, `disabled:` etc.) e texto `sr-only` ficam fora;
 * o envio desabilitado é conferido à parte, abaixo.
 */
type Cor = { tipo: 'token'; token: string } | { tipo: 'var'; nome: string }
type Trecho = { texto: string; cor: Cor; fundo: string; tag: string }

const VAZIOS = new Set(['input', 'br', 'img', 'hr', 'meta', 'link'])
const COR_DE_TEXTO = /^text-((?:[a-z]+-\d{2,3})|white|black)$/
const FUNDO = /^bg-((?:[a-z]+-\d{2,3})|white|black)$/

function trechosDeTexto(html: string): Trecho[] {
  type No = { tag: string; cor: Cor; fundo: string; oculto: boolean }
  const pilha: No[] = [{ tag: '#raiz', cor: { tipo: 'var', nome: '--text-body' }, fundo: 'science-50', oculto: false }]
  const trechos: Trecho[] = []
  for (const parte of html.split(/(<[^>]+>)/)) {
    if (parte === '') continue
    const tag = /^<(\/?)([a-z0-9]+)([^>]*?)(\/?)>$/i.exec(parte)
    if (!tag) {
      const topo = pilha[pilha.length - 1]
      const texto = parte.trim()
      if (texto && !topo.oculto && topo.tag !== 'option') trechos.push({ texto, cor: topo.cor, fundo: topo.fundo, tag: topo.tag })
      continue
    }
    const [, fecha, nome, atributos, autoFecha] = tag
    if (fecha) {
      pilha.pop()
      continue
    }
    const pai = pilha[pilha.length - 1]
    const classes = (/class="([^"]*)"/.exec(atributos)?.[1] ?? '').split(/\s+/)
    const corPropria = classes.map((c) => COR_DE_TEXTO.exec(c)?.[1]).find(Boolean)
    const fundoProprio = classes.map((c) => FUNDO.exec(c)?.[1]).find(Boolean)
    const cor: Cor = corPropria
      ? { tipo: 'token', token: corPropria }
      : /^h[1-4]$/.test(nome)
        ? { tipo: 'var', nome: '--text-heading' }
        : pai.cor
    const no: No = { tag: nome, cor, fundo: fundoProprio ?? pai.fundo, oculto: pai.oculto || classes.includes('sr-only') }
    if (!VAZIOS.has(nome) && !autoFecha) pilha.push(no)
  }
  return trechos
}

function corEfetiva(cor: Cor, escopo: 'light' | 'dark-island'): Rgb {
  return cor.tipo === 'token' ? theme.textColor(cor.token, escopo) : theme.cssVar(cor.nome, escopo)
}

test('AC23/A11Y-ELE-01: todo texto do componente e de cada cartão de resultado ≥ 4,5:1 no tema claro e na ilha clara do tema escuro', () => {
  const problemas = new Set<string>()
  let medidos = 0
  for (const html of TODO_HTML) {
    for (const trecho of trechosDeTexto(html)) {
      for (const escopo of ['light', 'dark-island'] as const) {
        medidos += 1
        const r = truncate2(contrastRatio(corEfetiva(trecho.cor, escopo), theme.paletteColor(trecho.fundo, escopo)))
        const cor = trecho.cor.tipo === 'token' ? trecho.cor.token : `var(${trecho.cor.nome})`
        if (r < 4.5) problemas.add(`<${trecho.tag}> "${trecho.texto}" ${cor} sobre ${trecho.fundo} (${escopo}): ${r}`)
      }
    }
  }
  assert.ok(medidos > 1000, `poucos trechos medidos: ${medidos}`)
  // Os títulos dos cartões (o caso da A11Y-ELE-01) estão entre os trechos medidos.
  const titulos = HTML_RESULTADOS.flatMap(([, html]) => trechosDeTexto(html)).filter((t) => /^h[23]$/.test(t.tag)).map((t) => t.texto)
  for (const titulo of ['Resultado', 'Sem resultado', 'Avisos']) assert.ok(titulos.includes(titulo), titulo)
  // Botão de envio: texto branco sobre brand-600 (ativo) e slate-600 (desabilitado antes da hidratação).
  const branco: Rgb = [255, 255, 255]
  for (const fundo of ['brand-600', 'slate-600']) {
    const r = truncate2(contrastRatio(branco, theme.paletteColor(fundo)))
    if (r < 4.5) problemas.add(`branco sobre ${fundo}: ${r}`)
  }
  assert.deepEqual([...problemas], [])
})

// ─── AC36: aviso fixo de responsabilidade (TXT-GER-08, ELE-GER-04) ─────────────

const AVISO_RESPONSABILIDADE =
  'As doses e os cálculos desta ferramenta são uma recomendação, não uma prescrição. Exigem supervisão e podem ser ajustados pelo clínico. A responsabilidade final é do médico veterinário responsável pela prescrição e pelo uso da ferramenta.'

/** Cada ocorrência do aviso: a tag `<p role="note">` e as tags de abertura dos ancestrais. */
function ocorrenciasDoAviso(html: string): { tag: string; ancestrais: string[] }[] {
  const pilha: string[] = []
  const achados: { tag: string; ancestrais: string[] }[] = []
  let aberto: { tag: string; ancestrais: string[]; texto: string } | null = null
  for (const parte of html.split(/(<[^>]+>)/)) {
    if (parte === '') continue
    const tag = /^<(\/?)([a-z0-9]+)([^>]*?)(\/?)>$/i.exec(parte)
    if (!tag) {
      if (aberto) aberto.texto += parte
      continue
    }
    const [, fecha, nome, , autoFecha] = tag
    if (fecha) {
      const abertura = pilha.pop()
      if (aberto && abertura === aberto.tag) {
        if (aberto.texto === AVISO_RESPONSABILIDADE) achados.push({ tag: aberto.tag, ancestrais: aberto.ancestrais })
        aberto = null
      }
      continue
    }
    if (VAZIOS.has(nome) || autoFecha) continue
    if (nome === 'p' && /role="note"/.test(parte)) aberto = { tag: parte, ancestrais: [...pilha], texto: '' }
    pilha.push(parte)
  }
  return achados
}

/** Nada que esconda: atributo hidden, aria-hidden, sr-only, hidden/invisible do Tailwind, style, inert. */
const ESCONDE = /\shidden(?:=|\s|>)|aria-hidden|\binert\b|style=|class="(?:[^"]*\s)?(?:sr-only|hidden|invisible|opacity-0)(?:\s[^"]*)?"/

test('AC36: o texto TXT-GER-08 é exatamente o proposto (pedido do dono) e está no inventário como proposta — PENDENTE', () => {
  assert.equal(TEXTOS_INTERFACE['TXT-GER-08'], AVISO_RESPONSABILIDADE)
})

test('AC36 (b, e): aviso fixo fora do painel em todas as 4 abas (primeiro render) e uma vez dentro de todo cartão ok e blocked', () => {
  for (const [aba, html] of [['inicial', HTML_INICIAL], ...Object.entries(HTML_ABAS)] as const) {
    const ocorrencias = ocorrenciasDoAviso(html)
    assert.equal(ocorrencias.length, 1, `${aba}: aviso fora do painel`)
    // Fora do painel da aba: nenhum ancestral é o tabpanel; o painel vem depois do aviso.
    assert.ok(!ocorrencias[0].ancestrais.some((t) => /role="tabpanel"/.test(t)), `${aba}: aviso dentro do painel`)
    assert.ok(html.indexOf(AVISO_RESPONSABILIDADE) < html.indexOf('role="tabpanel"'), `${aba}: aviso depois do painel`)
  }
  assert.deepEqual(
    ABAS.map((aba) => (HTML_ABAS[aba].match(/aria-selected="true"[^>]*id="ele-aba-([a-z]+)"|id="ele-aba-([a-z]+)"[^>]*aria-selected="true"/) ?? []).slice(1).find(Boolean)),
    [...ABAS],
  )
  const totalGolden = GOLDEN_POTASSIO.length + GOLDEN_BICARBONATO.length + GOLDEN_CALCIO.length + GOLDEN_FOSFORO.length
  assert.equal(HTML_RESULTADOS.length, 2 * totalGolden)
  let ok = 0
  let blocked = 0
  for (const [id, html] of HTML_RESULTADOS) {
    assert.equal(ocorrenciasDoAviso(html).length, 1, `${id}: aviso no cartão`)
    if (html.includes('>Sem resultado</h2>')) blocked += 1
    else ok += 1
  }
  assert.ok(ok > 0 && blocked > totalGolden, `ok ${ok}, blocked ${blocked}`)
  // Os formulários sozinhos (painéis) não repetem o aviso: ele é da calculadora, fora do painel.
  for (const nome of FORMULARIOS) assert.equal(ocorrenciasDoAviso(HTML_FORMULARIOS[nome]).length, 0, nome)
})

test('AC36 (c): não dispensável: sem hidden, aria-hidden, sr-only, invisible, inert ou style nele ou em ancestral; role="note"; sem botão de fechar', () => {
  const todos = [HTML_INICIAL, ...Object.values(HTML_ABAS), ...HTML_RESULTADOS.map(([, html]) => html)]
  let conferidos = 0
  for (const html of todos) {
    for (const { tag, ancestrais } of ocorrenciasDoAviso(html)) {
      conferidos += 1
      assert.match(tag, /role="note"/)
      for (const t of [tag, ...ancestrais]) assert.doesNotMatch(t, ESCONDE, t)
    }
  }
  assert.ok(conferidos >= todos.length)
  // Nenhum botão além das abas e do envio (nada de "fechar" o aviso).
  for (const html of Object.values(HTML_ABAS)) {
    for (const [botao] of html.matchAll(/<button[^>]*>/g)) assert.match(botao, /role="tab"|type="submit"/, botao)
  }
})
