// Story LAB-FIX-012 (B-37): fixture única dos formatos de `extracao_local`
// "não-lista" (lista F da story), compartilhada pelo teste da tabela evolutiva
// (`lab-evolucao-items-nao-lista.test.ts`) e pela caracterização da exportação
// (`api-handlers-lab.test.ts`), para que um formato novo entre nos dois (AC6).
// Story REL-FIX-043 (B-56): acrescenta os dois formatos de objeto que mais parecem
// lista (`items` parecido com lista e `items` com chave `find`).
// Story REL-FIX-071 (B-98): acrescenta `items` com chave `map` e `items` com chave
// `filter` (reescritas `items?.map?.(…)` e `items?.filter?.(…)` não passam em silêncio).
// Story REL-FIX-084 (B-122): acrescenta três entradas de `items` com chaves de
// métodos de `Array.prototype`: os que não alteram a lista, os que alteram e todos
// juntos. Reescritas que, no lugar de `Array.isArray`, chamam um desses métodos lido de
// `items` (`items.find(…)`, `items?.forEach?.(…)`, `items?.sort?.()`), com ou sem
// guarda pela presença de um ou mais deles (`items?.push ?`, `'find' in items`),
// lançam para essas entradas e não passam em silêncio. Ficam de fora as que dão o mesmo
// resultado do código para essas entradas, como `try/catch` em volta da chamada na
// exportação, `items?.find?.call?.(…)` (e o mesmo com `apply` ou `bind`), guarda que
// exige método chamável (`typeof items?.find === 'function'`) e guarda pela ausência da
// chave na tabela (`Object.hasOwn(Object(items), 'find') ? undefined : items?.find?.(…)`).
// Story REL-FIX-087 (B-129): acrescenta `items é um item solto`, o próprio item no lugar
// da lista (objeto com `parametro`, sem lista em volta). Reescritas que, em vez de tratar
// como "sem evidência" o que não passa em `Array.isArray`, embrulham `items` numa lista
// sem descartar o item solto e procuram o parâmetro nela (`[items ?? []].flat()`,
// `[items].flatMap((x) => x ?? [])`, `Array.isArray(items) ? items : items ? [items] : []`)
// devolvem esse item como evidência local e não passam em silêncio. Esta entrada não pega
// embrulho que descarta o item solto: o resultado é o mesmo de tratar `items` como
// "sem evidência".
// Story REL-FIX-091 (B-131): acrescenta `items parecido com lista e com todas as chaves de
// métodos de lista`: as 36 chaves de `Array.prototype` (todas `'x'`) mais `length: 1` e o
// índice `0` com a creatinina de `items parecido com lista`. Reescritas que guardam pela
// presença de uma dessas chaves de método (`items?.find ?`, `'push' in items`, `items?.filter ?`) e
// emprestam o método de `Array.prototype` em vez de lê-lo de `items`
// (`Array.prototype.find.call(items, …)`, `Array.prototype.map.call(items, …)`) leem esse
// item como lista (evidência local na tabela, unidade `µmol/L` na linha do CSV da
// exportação) e não passam em silêncio. Esta entrada não pega guarda que exige método
// chamável (`typeof items?.find === 'function'`): as chaves valem `'x'`, a guarda é falsa
// e o resultado é o de tratar `items` como "sem evidência".
// Dados sintéticos: nenhum nome real, UUID real, texto de laudo ou caminho de storage.

/** Marca "sem a chave `extracao_local`" (diferente de `extracao_local: undefined`). */
export const SEM_EXTRACAO_LOCAL = Symbol('sem-extracao-local')

/**
 * Lista F: `items` que não é lista (texto, número, booleano, `null`, objeto,
 * ausente, objeto parecido com lista `{ length: 1, 0: item }` e objetos com chave
 * `find`, `map` ou `filter`) e `extracao_local` que não é objeto (texto, número, booleano e lista).
 * A entrada `items com chaves de métodos de lista` tem uma chave para cada método
 * de `Array.prototype` que não altera a lista, e a entrada `items com chaves de
 * métodos que alteram a lista`, uma para cada método que altera (`copyWithin`,
 * `fill`, `pop`, `push`, `reverse`, `shift`, `sort`, `splice`, `unshift`). Juntas,
 * cobrem os 36 métodos de `Array.prototype` com chave de texto, fora `constructor`,
 * `toString` e `toLocaleString` (que `Object.prototype` já tem); todas as chaves têm valor `'x'` (verdadeiro e
 * não chamável). Método novo de `Array.prototype` entra à mão na entrada da sua família
 * e nas entradas `items com todas as chaves de métodos de lista`, que repete as 36 num
 * objeto só (reescrita que exige chaves das duas famílias ao mesmo tempo), e `items
 * parecido com lista e com todas as chaves de métodos de lista`, que repete as 36 junto
 * com `length` e o índice `0`.
 * O item do formato parecido com lista é uma creatinina com unidade diferente de
 * `mg/dL`, para que uma leitura que o trate como lista apareça na tabela.
 * A entrada `items é um item solto` repete essa creatinina como o próprio `items` (o
 * objeto do item, sem lista em volta), para que uma leitura da tabela ou da exportação
 * que embrulhe `items` numa lista e procure nela a creatinina a use como evidência local.
 * A entrada `items parecido com lista e com todas as chaves de métodos de lista` repete
 * essa creatinina no índice `0` de um objeto com `length: 1` e as 36 chaves, para que uma
 * leitura que guarde pela presença de uma dessas chaves de método e empreste o método de
 * `Array.prototype` leia esse item como lista.
 * A guarda `isStoredResultadoIA` aceita todos; a exportação os trata como "sem
 * evidência local".
 */
export const FORMATOS_NAO_LISTA: ReadonlyArray<readonly [rotulo: string, extracaoLocal: unknown]> = [
  ["items: 'x'", { reviewed: true, items: 'x' }],
  ['items: 7', { reviewed: true, items: 7 }],
  ['items: true', { reviewed: true, items: true }],
  ['items: null', { reviewed: true, items: null }],
  ['items: {}', { reviewed: true, items: {} }],
  ['items ausente', { reviewed: true }],
  ['items parecido com lista', { reviewed: true, items: { length: 1, 0: { parametro: 'creatinina', valor: 2.1, unidade: 'µmol/L', ref_min: null, ref_max: null } } }],
  ['items com chave find', { reviewed: true, items: { find: 'x' } }],
  ['items com chave map', { reviewed: true, items: { map: 'x' } }],
  ['items com chave filter', { reviewed: true, items: { filter: 'x' } }],
  ['items com chaves de métodos de lista', { reviewed: true, items: { find: 'x', map: 'x', filter: 'x', forEach: 'x', some: 'x', every: 'x', reduce: 'x', reduceRight: 'x', flatMap: 'x', flat: 'x', slice: 'x', at: 'x', entries: 'x', values: 'x', keys: 'x', findIndex: 'x', findLast: 'x', findLastIndex: 'x', includes: 'x', indexOf: 'x', join: 'x', concat: 'x', lastIndexOf: 'x', toReversed: 'x', toSorted: 'x', toSpliced: 'x', with: 'x' } }],
  ['items com chaves de métodos que alteram a lista', { reviewed: true, items: { copyWithin: 'x', fill: 'x', pop: 'x', push: 'x', reverse: 'x', shift: 'x', sort: 'x', splice: 'x', unshift: 'x' } }],
  ['items com todas as chaves de métodos de lista', { reviewed: true, items: { find: 'x', map: 'x', filter: 'x', forEach: 'x', some: 'x', every: 'x', reduce: 'x', reduceRight: 'x', flatMap: 'x', flat: 'x', slice: 'x', at: 'x', entries: 'x', values: 'x', keys: 'x', findIndex: 'x', findLast: 'x', findLastIndex: 'x', includes: 'x', indexOf: 'x', join: 'x', concat: 'x', lastIndexOf: 'x', toReversed: 'x', toSorted: 'x', toSpliced: 'x', with: 'x', copyWithin: 'x', fill: 'x', pop: 'x', push: 'x', reverse: 'x', shift: 'x', sort: 'x', splice: 'x', unshift: 'x' } }],
  ['items é um item solto', { reviewed: true, items: { parametro: 'creatinina', valor: 2.1, unidade: 'µmol/L', ref_min: null, ref_max: null } }],
  ['items parecido com lista e com todas as chaves de métodos de lista', { reviewed: true, items: { find: 'x', map: 'x', filter: 'x', forEach: 'x', some: 'x', every: 'x', reduce: 'x', reduceRight: 'x', flatMap: 'x', flat: 'x', slice: 'x', at: 'x', entries: 'x', values: 'x', keys: 'x', findIndex: 'x', findLast: 'x', findLastIndex: 'x', includes: 'x', indexOf: 'x', join: 'x', concat: 'x', lastIndexOf: 'x', toReversed: 'x', toSorted: 'x', toSpliced: 'x', with: 'x', copyWithin: 'x', fill: 'x', pop: 'x', push: 'x', reverse: 'x', shift: 'x', sort: 'x', splice: 'x', unshift: 'x', length: 1, 0: { parametro: 'creatinina', valor: 2.1, unidade: 'µmol/L', ref_min: null, ref_max: null } } }],
  ["extracao_local: 'x'", 'x'],
  ['extracao_local: 7', 7],
  ['extracao_local: true', true],
  ['extracao_local: []', []],
]

/** Valores esperados escritos à mão (a guarda não é oráculo). */
export const CREATININA_VALOR = 2.1
export const DATA_COLETA = '2025-09-30'
export const DATA_EXIBIDA = '30/09/2025'
export const UNIDADE_CREATININA = 'mg/dL'
export const LABORATORIO_SINTETICO = 'Lab Sintetico'
/** Linha do CSV da exportação para a creatinina, com e sem `unidades`. */
export const LINHA_CSV_COM_UNIDADES = '2025-09-30,Bioquímica Renal,Creatinina,"2,1",mg/dL,,,—,Cão,Lab Sintetico,bioquimica'
export const LINHA_CSV_SEM_UNIDADES = '2025-09-30,Bioquímica Renal,Creatinina,"2,1",,,,—,Cão,Lab Sintetico,bioquimica'

/** `resultado_ia` sintético com creatinina 2,1 e o `extracao_local` pedido. */
export function resultadoSintetico(
  extracaoLocal: unknown,
  opcoes: { unidades?: boolean } = {},
): Record<string, unknown> {
  return {
    bioquimica: { creatinina: CREATININA_VALOR },
    data_coleta: DATA_COLETA,
    laboratorio: LABORATORIO_SINTETICO,
    ...(opcoes.unidades ? { unidades: { creatinina: UNIDADE_CREATININA } } : {}),
    ...(extracaoLocal === SEM_EXTRACAO_LOCAL ? {} : { extracao_local: extracaoLocal }),
  }
}

/** Laudo concluído sintético com o `resultado_ia` de `resultadoSintetico`. */
export function laudoSintetico(
  id: string,
  extracaoLocal: unknown,
  opcoes: { unidades?: boolean } = {},
) {
  return {
    id,
    status: 'concluido',
    nome_arquivo: 'laudo-sintetico.pdf',
    tipo_exame: 'bioquimica',
    created_at: '2025-10-01T12:00:00.000Z',
    resultado_ia: resultadoSintetico(extracaoLocal, opcoes),
  }
}
