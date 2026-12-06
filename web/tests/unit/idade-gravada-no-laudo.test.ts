// LAB-FIX-008: o texto de idade gravado em `resultado_ia.paciente.idade` pelas rotas sem IA
// (`exames-manuais` e `results-local`) saía de duas cópias locais de `formatAge`, com regra
// diferente da tela ("0 anos e 4 meses", "1 ano e 0 meses"). Passa a sair de uma só função,
// `idadeParaLaudo`, que delega a `formatIdadePaciente` (LAB-FIX-004) e grava '' quando não há
// nada a mostrar. Dados sintéticos.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import { idadeParaLaudo } from '../../src/lib/lab/local-extraction/reviewed-result.ts'

const webRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

type Idade = number | null

// Esperados escritos à mão (tabela do AC2 da story, 13 linhas). A última coluna é o texto que a
// cópia antiga gravava, só como registro.
const CASOS: ReadonlyArray<readonly [number, Idade, Idade, string, string]> = [
  [1, 0, 4, '4 meses', '0 anos e 4 meses'],
  [2, 0, 1, '1 mês', '0 anos e 1 mês'],
  [3, 0, 0, '', '0 anos e 0 meses'],
  [4, 1, 0, '1 ano', '1 ano e 0 meses'],
  [5, 1, null, '1 ano', '1 ano'],
  [6, 7, 1, '7 anos e 1 mês', '7 anos e 1 mês'],
  [7, null, 5, '5 meses', '5 meses'],
  [8, 3, 5, '3 anos e 5 meses', '3 anos e 5 meses'],
  [9, 2, 11, '2 anos e 11 meses', '2 anos e 11 meses'],
  [10, 2, null, '2 anos', '2 anos'],
  [11, null, null, '', ''],
  [12, 0, null, '', '0 anos'],
  [13, null, 0, '', '0 meses'],
]

test('idade gravada: a tabela tem os 13 casos da story', () => {
  assert.equal(CASOS.length, 13)
  assert.deepEqual(CASOS.map(([n]) => n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13])
})

for (const [n, anos, meses, esperado, antigo] of CASOS) {
  test(`idade gravada, caso ${n}: (${anos}, ${meses}) → '${esperado}' (antes: '${antigo}')`, () => {
    assert.strictEqual(idadeParaLaudo(anos, meses), esperado)
  })
}

// Guardrail de fonte mínimo (AC3): as duas rotas usam a função única, sem cópia da regra.
const ROTAS = [
  'src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts',
  'src/app/api/laudos/[id]/results-local/route.ts',
] as const

for (const rota of ROTAS) {
  test(`idade gravada, fonte: ${rota} chama idadeParaLaudo uma vez e não tem cópia da regra`, () => {
    const fonte = readFileSync(resolve(webRoot, rota), 'utf8')
    assert.doesNotMatch(fonte, /function formatAge/)
    assert.doesNotMatch(fonte, /idade_anos !== null/)
    assert.doesNotMatch(fonte, /years !== null/)
    const chamadas = fonte.match(/idadeParaLaudo\(pet\.idade_anos, pet\.idade_meses\)/g) ?? []
    assert.equal(chamadas.length, 1)
  })
}
