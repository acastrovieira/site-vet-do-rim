// LAB-FIX-004: na ficha do tutor (`/lab/tutores/[id]`), a idade do pet saía de
// `pet.idade_anos ? ` · ${pet.idade_anos} anos` : ''`: o filhote com 0 ano sumia, os meses não
// eram lidos e 1 ano saía "1 anos". As duas páginas do `/lab` passam a usar um só formatador,
// `formatIdadePaciente`, com a regra que a página do paciente já seguia. Dados sintéticos.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import { formatIdadePaciente, formatResumoPet, formatResumoPetDetalhes } from '../../src/lib/forms/paciente-form.ts'

const webRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

type Idade = number | null | undefined

// Esperados escritos à mão (tabela "Casos de exibição" da story, 19 linhas).
const CASOS: ReadonlyArray<readonly [number, Idade, Idade, string | null]> = [
  [1, 0, 4, '4 meses'],
  [2, 0, 1, '1 mês'],
  [3, 0, 0, null],
  [4, 1, 0, '1 ano'],
  [5, 1, null, '1 ano'],
  [6, 1, 1, '1 ano e 1 mês'],
  [7, 3, 0, '3 anos'],
  [8, 3, 5, '3 anos e 5 meses'],
  [9, 2, 11, '2 anos e 11 meses'],
  [10, null, 6, '6 meses'],
  [11, 2, null, '2 anos'],
  [12, null, null, null],
  [13, 0, null, null],
  [14, null, 0, null],
  [15, undefined, undefined, null],
  [16, 0, 12, '12 meses'],
  [17, 2, 14, '2 anos e 14 meses'],
  [18, 41, null, '41 anos'],
  [19, -1, null, '-1 anos'],
]

test('idade: a tabela tem os 19 casos da story', () => {
  assert.strictEqual(CASOS.length, 19)
  assert.deepEqual(CASOS.map(([n]) => n), Array.from({ length: 19 }, (_, i) => i + 1))
})

for (const [n, anos, meses, esperado] of CASOS) {
  test(`idade: caso ${n} (anos=${String(anos)}, meses=${String(meses)}) → ${JSON.stringify(esperado)}`, () => {
    assert.strictEqual(formatIdadePaciente(anos, meses), esperado)
  })
}

test('idade: argumentos ausentes dão null, não cadeia vazia', () => {
  const semArgumentos = formatIdadePaciente as unknown as () => string | null
  assert.strictEqual(semArgumentos(), null)
})

// Antes, só caracterização: a expressão antiga da ficha do tutor (`tutores/[id]/page.tsx`).
function linhaIdadeTutorAntes(pet: { idade_anos: number | null }): string {
  return pet.idade_anos ? ` · ${pet.idade_anos} anos` : ''
}

test('idade: caracterização do "antes" da ficha do tutor (casos 1, 4 e 8)', () => {
  assert.strictEqual(linhaIdadeTutorAntes({ idade_anos: 0 }), '')
  assert.strictEqual(linhaIdadeTutorAntes({ idade_anos: 1 }), ' · 1 anos')
  assert.strictEqual(linhaIdadeTutorAntes({ idade_anos: 3 }), ' · 3 anos')
  // E o que a ficha passa a mostrar nesses três casos.
  assert.strictEqual(formatIdadePaciente(0, 4), '4 meses')
  assert.strictEqual(formatIdadePaciente(1, 0), '1 ano')
  assert.strictEqual(formatIdadePaciente(3, 5), '3 anos e 5 meses')
})

// Antes, só caracterização: o inline antigo de `pacientes/[petId]/page.tsx` (`idadeStr`).
function idadeStrPacienteAntes(anos: number | null, meses: number | null): string | null {
  return [
    anos ? `${anos} ano${anos !== 1 ? 's' : ''}` : null,
    meses ? `${meses} mês${meses !== 1 ? 'es' : ''}` : null,
  ].filter(Boolean).join(' e ') || null
}

const GRADE_ANOS: ReadonlyArray<number | null> = [null, 0, 1, 2, 3, 40, 41, -1]
const GRADE_MESES: ReadonlyArray<number | null> = [null, 0, 1, 2, 11, 12, -1]
const GRADE = GRADE_ANOS.flatMap((anos) => GRADE_MESES.map((meses) => [anos, meses] as const))

test('idade: a grade de equivalência tem 56 combinações', () => {
  assert.strictEqual(GRADE.length, 56)
})

// Achado na execução (não previsto na story): o inline antigo monta o plural de mês como
// `mês` + `es`, ou seja "4 mêses". A tabela literal da story (esperado primário) pede "4 meses".
test('idade: caracterização do "antes" da página do paciente (plural "mêses")', () => {
  assert.strictEqual(idadeStrPacienteAntes(null, 4), '4 mêses')
  assert.strictEqual(idadeStrPacienteAntes(3, 5), '3 anos e 5 mêses')
  assert.strictEqual(idadeStrPacienteAntes(null, 1), '1 mês')
  assert.strictEqual(idadeStrPacienteAntes(1, null), '1 ano')
})

test('idade: o formatador dá o texto do inline antigo da página do paciente, só com "mêses" corrigido para "meses" (56 combinações)', () => {
  let diferentes = 0
  for (const [anos, meses] of GRADE) {
    const antes = idadeStrPacienteAntes(anos, meses)
    const depois = formatIdadePaciente(anos, meses)
    const combinacao = `anos=${String(anos)}, meses=${String(meses)}`
    assert.strictEqual(depois, antes === null ? null : antes.replace('mêses', 'meses'), combinacao)
    if (depois !== antes) {
      diferentes += 1
      // A única diferença é a grafia do plural de mês, e só quando há meses diferentes de 1.
      assert.ok(meses && meses !== 1, combinacao)
    }
  }
  // meses ∈ {2, 11, 12, -1} × 8 valores de anos.
  assert.strictEqual(diferentes, 32)
})

// QA loop, iteração 2 (TEST-LF4-01): a linha de resumo do cartão da ficha do tutor sai de
// `formatResumoPet`, testada com o texto exibido inteiro (esperados escritos à mão).
const LINHAS_DO_CARTAO: ReadonlyArray<readonly [string, string, string | null, Idade, Idade, string]> = [
  ['filhote, 0 ano', 'cão', 'SRD', 0, 4, 'cão · SRD · 4 meses'],
  ['sem raça', 'gato', null, 1, 1, 'gato · 1 ano e 1 mês'],
  ['sem idade', 'cão', 'SRD', null, null, 'cão · SRD'],
  ['sem raça e sem idade', 'cão', null, null, null, 'cão'],
  ['anos e meses', 'cão', 'SRD', 3, 5, 'cão · SRD · 3 anos e 5 meses'],
  ['raça vazia conta como ausente', 'cão', '', 1, 0, 'cão · 1 ano'],
  ['0 ano e 0 mês: nada depois da raça', 'cão', 'SRD', 0, 0, 'cão · SRD'],
]

for (const [nome, especie, raca, anos, meses, esperado] of LINHAS_DO_CARTAO) {
  test(`cartão do pet: ${nome} → ${JSON.stringify(esperado)}`, () => {
    assert.strictEqual(
      formatResumoPet({ especie, raca, idade: formatIdadePaciente(anos, meses) }),
      esperado,
    )
  })
}

test('cartão do pet: a idade entra como texto, sem filtro próprio', () => {
  assert.strictEqual(formatResumoPet({ especie: 'cão', raca: 'SRD', idade: '4 meses' }), 'cão · SRD · 4 meses')
  assert.strictEqual(formatResumoPet({ especie: 'cão', raca: null, idade: null }), 'cão')
})

// LAB-FIX-009 (B-21): o cartão escreve a espécie seguida de `formatResumoPetDetalhes(...)` (desde a
// REL-FIX-050, a espécie sai por `especieLabel(pet.especie)`, sem `capitalize`). A cauda tem de dar o
// texto de hoje, caractere a caractere: mesmos esperados literais de `LINHAS_DO_CARTAO`, agora
// montados como espécie + cauda (AC4 b).
for (const [nome, especie, raca, anos, meses, esperado] of LINHAS_DO_CARTAO) {
  test(`cartão do pet: espécie + formatResumoPetDetalhes, ${nome} → ${JSON.stringify(esperado)}`, () => {
    assert.strictEqual(
      especie + formatResumoPetDetalhes({ raca, idade: formatIdadePaciente(anos, meses) }),
      esperado,
    )
  })
}

// Casos literais da cauda (AC4 c), esperados escritos à mão.
const CAUDAS: ReadonlyArray<readonly [string | null, string | null, string]> = [
  ['SRD', '3 anos e 5 meses', ' · SRD · 3 anos e 5 meses'],
  ['pastor alemão', null, ' · pastor alemão'],
  ['', '1 ano', ' · 1 ano'],
  [null, null, ''],
]

for (const [raca, idade, esperado] of CAUDAS) {
  test(`cauda do resumo: raça ${JSON.stringify(raca)}, idade ${JSON.stringify(idade)} → ${JSON.stringify(esperado)}`, () => {
    assert.strictEqual(formatResumoPetDetalhes({ raca, idade }), esperado)
  })
}

const IMPORT_FORMATADOR = /import \{[^}]*\bformatIdadePaciente\b[^}]*\} from '@\/lib\/forms\/paciente-form'/
const tutorPage = () => readFileSync(resolve(webRoot, 'src/app/lab/tutores/[id]/page.tsx'), 'utf8')
const pacientePage = () => readFileSync(resolve(webRoot, 'src/app/lab/pacientes/[petId]/page.tsx'), 'utf8')

test('guardrail: a ficha do tutor importa e usa formatIdadePaciente com anos e meses', () => {
  const source = tutorPage()
  assert.ok(IMPORT_FORMATADOR.test(source), 'import de formatIdadePaciente de @/lib/forms/paciente-form')
  assert.ok(source.includes('formatIdadePaciente(pet.idade_anos, pet.idade_meses)'))
})

// LAB-FIX-009 (B-21): trechos de JSX exigidos literalmente, separados só por quebra de linha com
// recuo (que o JSX descarta); espaço na mesma linha viraria texto no DOM. Sem número de linha.
const ENTRE_ELEMENTOS = '(?:\\n\\s*)?'
const escapeRegExp = (texto: string) => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const trechoJsx = (...partes: string[]) => new RegExp(partes.map(escapeRegExp).join(ENTRE_ELEMENTOS))
// REL-FIX-050 (B-47): a espécie sai pelo rótulo do módulo, sem o `<span className="capitalize">` que
// só existia para conter o `capitalize` ("Suíno" e "Réptil" com acento; D2 do `@po`).
const ESPECIE_ROTULO = '{especieLabel(pet.especie)}'
const IMPORT_ROTULO = /^import \{ especieLabel \} from '@\/lib\/lab\/especie-paciente'$/m

// O `<p>` do resumo do cartão, sem `capitalize`: a espécie pelo rótulo e a cauda numa chamada só,
// sem condição em volta (QA-8: `!!pet.idade_anos &&` traria de volta o filhote sumido) e sem
// montagem local da idade (QA-6: `idadeTexto`).
const LINHA_DO_CARTAO = trechoJsx(
  '<p className="text-xs text-slate-400 dark:text-science-400">',
  ESPECIE_ROTULO,
  '{formatResumoPetDetalhes({ raca: pet.raca, idade: formatIdadePaciente(pet.idade_anos, pet.idade_meses) })}',
  '</p>',
)

test('guardrail: a linha do cart\u00e3o da ficha do tutor \u00e9 {especieLabel(pet.especie)} e formatResumoPetDetalhes, sem condi\u00e7\u00e3o sobre a idade', () => {
  const source = tutorPage()
  assert.ok(/import \{[^}]*\bformatResumoPetDetalhes\b[^}]*\} from '@\/lib\/forms\/paciente-form'/.test(source), 'import de formatResumoPetDetalhes')
  assert.ok(IMPORT_ROTULO.test(source), 'import de especieLabel de @/lib/lab/especie-paciente')
  assert.ok(LINHA_DO_CARTAO.test(source), 'linha do cart\u00e3o: <p className="text-xs text-slate-400 dark:text-science-400">{especieLabel(pet.especie)}{formatResumoPetDetalhes({ raca: pet.raca, idade: formatIdadePaciente(pet.idade_anos, pet.idade_meses) })}</p>')
  assert.strictEqual(source.split('especieLabel(').length - 1, 1, 'uma chamada de especieLabel')
  assert.strictEqual(source.split('formatResumoPet(').length - 1, 0, 'nenhuma chamada de formatResumoPet')
  assert.strictEqual(source.split('formatResumoPetDetalhes(').length - 1, 1, 'uma chamada de formatResumoPetDetalhes')
  assert.strictEqual(source.split('formatIdadePaciente(').length - 1, 1, 'uma chamada de formatIdadePaciente')
  assert.ok(!source.includes('idadeTexto'), 'sem montagem local da idade')
  assert.ok(!/pet\.idade_anos\s*(&&|\?|\|\|)/.test(source), 'sem condição sobre pet.idade_anos')
  assert.ok(!/pet\.idade_meses\s*(&&|\?|\|\|)/.test(source), 'sem condição sobre pet.idade_meses')
})

test('guardrail: a ficha do tutor lê idade_meses e não usa mais a expressão antiga', () => {
  const source = tutorPage()
  assert.ok(source.includes(
    ".select('id, nome, especie, raca, idade_anos, idade_meses, status_paciente, peso_atual', { count: 'exact' })",
  ))
  assert.ok(source.includes('idade_meses: number | null'))
  assert.ok(!source.includes('pet.idade_anos ?'))
  assert.ok(!source.includes('} anos'))
})

test('guardrail: a página do paciente usa o formatador, sem o cálculo inline', () => {
  const source = pacientePage()
  assert.ok(IMPORT_FORMATADOR.test(source), 'import de formatIdadePaciente de @/lib/forms/paciente-form')
  assert.ok(source.includes('const idadeStr = formatIdadePaciente(pet.idade_anos, pet.idade_meses)'))
  assert.ok(!source.includes('ano${'))
  assert.ok(!source.includes('mês${'))
})

// LAB-FIX-009 (B-21): no cabeçalho do paciente, raça, idade e peso ("kg") saem como estão; as três
// expressões são as de antes, byte a byte. REL-FIX-050 (B-47): a espécie sai pelo rótulo do módulo,
// sem `capitalize` e sem o `<span>`.
const LINHA_DO_CABECALHO = trechoJsx(
  '<p className="text-sm text-slate-500 dark:text-science-200 mt-0.5">',
  ESPECIE_ROTULO,
  "{pet.raca ? ` · ${pet.raca}` : ''}",
  "{idadeStr ? ` · ${idadeStr}` : ''}",
  "{pet.peso_atual ? ` · ${formatPesoKg(pet.peso_atual)} kg` : ''}",
  '</p>',
)

test('guardrail: a linha do cabe\u00e7alho do paciente \u00e9 {especieLabel(pet.especie)} e a cauda de hoje, sem capitalize', () => {
  const source = pacientePage()
  assert.ok(IMPORT_ROTULO.test(source), 'import de especieLabel de @/lib/lab/especie-paciente')
  assert.ok(LINHA_DO_CABECALHO.test(source), 'linha do cabe\u00e7alho: <p className="text-sm text-slate-500 dark:text-science-200 mt-0.5">{especieLabel(pet.especie)}{pet.raca ? ...}{idadeStr ? ...}{pet.peso_atual ? ...}</p>')
})

// Regra geral (AC6 c da LAB-FIX-009, reescrita pela REL-FIX-050): nenhum `capitalize` nas duas
// páginas, em qualquer forma (classe, `className={...}` de modelo ou `style`), e a espécie sai como
// `{especieLabel(pet.especie)}` exatamente tantas vezes quanto antes saía `{pet.especie}` com
// `capitalize`: 1 no cartão; 2 na página do paciente (linha de resumo e o `<dd>` "Espécie" de
// "Dados clínicos"). Nenhum `{pet.especie}` cru como texto.
for (const [pagina, ler, esperadas] of [
  ['ficha do tutor', tutorPage, 1],
  ['página do paciente', pacientePage, 2],
] as const) {
  test(`guardrail: na ${pagina}, nenhum capitalize e {especieLabel(pet.especie)} ${esperadas} vez(es)`, () => {
    const source = ler()
    assert.strictEqual(source.match(/capitalize/gi)?.length ?? 0, 0, 'nenhum capitalize')
    assert.strictEqual(source.split(ESPECIE_ROTULO).length - 1, esperadas, `{especieLabel(pet.especie)}: ${esperadas}`)
    assert.strictEqual(source.split('especieLabel(').length - 1, esperadas, `especieLabel(: ${esperadas}`)
    assert.doesNotMatch(source, /(?<!=)\{\s*pet\.especie\s*\}/, '{pet.especie} cru como texto')
  })
}
