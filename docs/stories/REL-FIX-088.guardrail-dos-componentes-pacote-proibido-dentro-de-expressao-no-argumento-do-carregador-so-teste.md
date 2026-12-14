# REL-FIX-088 — Guardrail dos componentes: o pacote `react-error-boundary` dentro de uma expressão no argumento de `import()` e `require()` (só teste)

**Status:** Draft (2026-12-14)
**Tipo:** só teste (SDC) · **Data:** 2026-12-14
**Origem:** item **B-128** de `docs/plano-conclusao-2026-12.md:178` (o que o `@po` achou no ataque da validação da `REL-FIX-083`, B-119; a regra é anterior: `REL-FIX-070` (1)). Story de origem: `docs/stories/REL-FIX-083.guardrail-dos-componentes-chave-computada-no-next-carregador-por-apelido-e-typeof-error-so-teste.md` (Done, mesclada, `1097db7`), com as "Decisões do `@po`" (a D3 e o `[AUTO-DECISION]` que mandou esta forma para a B-128) e a "Decisão do `@po` pós-gate"; gate `docs/qa/gates/REL-FIX-083-guardrail-dos-componentes-chave-computada-no-next-carregador-por-apelido-e-typeof-error-so-teste.yml` (`closure_proposals.linha_b_128`, "sem mudança").
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** **0,1 d** (a da linha; palpite, não medido). Baixa prioridade.
**Dependência:** `REL-FIX-083` (B-119, Done, no `main`). Árvore do levantamento: `origin/main` em `39552e2`, worktree `wt-b128`, branch `local/b128`. A **B-130** (mesmo arquivo, mesma família) vem **depois**: a fronteira está em "Fronteira com a B-130".
**Numeração:** `REL-FIX-088` indicada pelo orquestrador; `REL-FIX-086` e `REL-FIX-087` não existem nesta árvore (`docs/stories/` termina em `REL-FIX-085`).
**Sem banco, sem migration, sem E2E, sem tela, sem código do app (`web/src`), sem `.github/`.** Muda um único arquivo de teste: `web/tests/unit/guardrails/erros-nos-componentes.test.ts`. Nenhum arquivo de `web/src/` entra no diff.
**Como foi conferido:** leitura mais **execução**, tudo em cópia fora da árvore (`git archive HEAD` do repositório inteiro, `web/node_modules` por link, Node v22.23.5, TypeScript 5.9.3). Nela: (a) a base (`npm test`, pasta `guardrails`, `lint`, `typecheck`); (b) uma **sonda** (script que importa o verificador recortado do arquivo de teste e imprime `errorUseProblems` por fonte) com 110 + 21 fontes de hoje; (c) **plantio como arquivo real**: 108 arquivos em `src/components/zz/` (formas da sonda e irmãs) e, depois, 87 arquivos com as 29 formas do `AC1` desta story nos três chamadores, cada lote com `tsc --noEmit` do projeto, `eslint` da pasta e a varredura real do guardrail (`REL-FIX-027 AC8/AC10`); (d) o tipo que o `typescript` dá ao argumento de cada forma (script com `ts.createProgram`, só na cópia); (e) um **protótipo descartável** da regra e dos quatro testes, rodado com o arquivo inteiro, a pasta `guardrails` e `lint`, `typecheck` e `npm test` da raiz; (f) 20 mutantes do protótipo, um por vez. Nada foi aplicado na árvore. Evidências (scripts, saídas e o diff do protótipo, `proto.diff`) em `/tmp/claude-0/s/033409223554/scratchpad/sm-b128/`.

## Problema

### Em linguagem simples (para o dono)

O site tem uma regra de proteção: **a mensagem técnica de um erro nunca pode aparecer na tela do usuário nem no log**. Um teste lê o código das telas e reclama se alguém fizer isso. Parte dessa proteção é **proibir uma biblioteca inteira de tela de erro** (`react-error-boundary`), porque usá-la abre outro caminho para o erro chegar à tela e exigiria uma regra própria. O teste já barra quem escreve o nome da biblioteca de forma direta, por exemplo `import('react-error-boundary')`.

O furo é este: se o nome da biblioteca aparece **dentro de uma pequena conta** no lugar onde o código diz "carregue este módulo" (`import(true ? 'react-error-boundary' : './x')`, `import('./x' || 'react-error-boundary')`, `import(['react-error-boundary'][0])` e variantes), o teste **não reconhece** e deixa passar. É como proibir uma palavra numa frase e não ver a mesma palavra escondida dentro de uma conta feita na própria frase. A biblioteca estaria carregada, o nome inteiro estaria escrito no arquivo, e nem o `typecheck` nem o `lint` reclamariam em boa parte dos casos (medido abaixo: 48 de 87 arquivos plantados passam nos três). **Hoje nenhum arquivo do site faz isso** (0 ocorrência); o furo é de uma mudança futura, sem querer ou de propósito.

### No código (conferido em `39552e2`)

Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (1758 linhas, **34** testes de topo):

| Peça | Linhas | O furo |
|---|---|---|
| `loaderCall` | `:116-121` | reconhece o chamador carregador: `import(`, `require(` e `x.require(` / `x['require'](` |
| `unwrap` | `:106-114` | tira parênteses, `as`, `satisfies`, `<T>` e `!` em volta de uma expressão |
| `loaded` | `:361` | `ts.isCallExpression(node) && node.arguments[0] && loaderCall(unwrap(node.expression)) ? unwrap(node.arguments[0]) : null`: o 1º argumento **só desembrulhado** |
| `moduleSpec` e o `if` | `:362-371` | só vale se `loaded` é `ts.isStringLiteralLike` (`:366`); qualquer outra expressão dá `null` e a chamada **passa**. O motivo: `react-error-boundary por import de subcaminho, reexport, import() ou require` (`:370`) |
| Comentário de limites L10 (2) | `:17` | declara, entre os que "ficam fora", "o pacote dentro de uma expressão no argumento da chamada direta (import(true ? pacote : './x'), B-128)" |
| `isForbiddenBoundaryModule`, `FORBIDDEN_BOUNDARY_MODULE` | `:172`, `:176` | o pacote exato ou `react-error-boundary/…` |

Testes existentes que **não podem mudar** e que limitam o desenho: `REL-FIX-070 AC5` (`:1573-1595`; `:1577-1578` exige **um só** problema, `…:3: react-error-boundary por import de subcaminho, reexport, import() ou require`, para `import('react-error-boundary' as string)`); `REL-FIX-041 AC4` (`:1378-1401`; `:1399` exige que `{ lib: 'react-error-boundary' }` passe); R-L9 e R-L10 (`:1483-1486`); R-L17 (`:1649-1654`); `REL-FIX-083 AC4` (`:1747-1758`; exige o termo `B-128` no trecho do L10 até o fim do comentário, `:1754-1755`).

## Estado de hoje, medido (base `39552e2`)

- **Contagens:** `erros-nos-componentes.test.ts` **34** `test(` (`grep -c '^test('`); arquivo mais `guardrails-sem-import` **37/37**; pasta `web/tests/unit/guardrails/*.test.ts` **924/924**; `npm test` da raiz **2455/2455**, "Piso de cobertura: OK."; `npm run lint` e `npm run typecheck` **0** e **0** (cópia de `HEAD`).
- **Código real:** a varredura `REL-FIX-027 AC8/AC10` lê **119** arquivos `.ts/.tsx` de `src/components`, `src/hooks` e `src/app` (sem `api`): 0 problema. **Zero ocorrência da forma:** `react-error-boundary` aparece em **0** linhas de `web/src` (`grep -rn`) e não está em `web/package.json` nem nos `package-lock.json`; as chamadas carregadoras em `src/components` são 2 (ambas com literal), em `src/hooks` e `src/app` 0, em `src` inteiro (sem `api`) 11, **0 com argumento que não seja literal de texto** (o único `require(` de `src` é `src/lib/lab/export-xlsx.ts:121`, fora do alcance, L7).
- **Alcance:** `import(` com argumento calculado só existe em `web/tests/` (9 chamadas, fora do alcance do guardrail), nunca em `src`.

### Reprodução: as formas que a linha B-128 cita (execução em cópia de `39552e2`)

Cada linha é um arquivo real plantado em `src/components/zz/` (`export const m = <chamada>`), com o `tsc --noEmit` do projeto e o `eslint` da pasta:

| # | Forma (como na linha B-128) | Guardrail hoje | `tsc` | `eslint` |
|---|---|---|---|---|
| L1 | `import(true ? 'react-error-boundary' : './x')` | **passa** (0 problema) | 0 | 0 |
| L2 | `require(true ? 'react-error-boundary' : './x')` | **passa** | 0 | **erro** `@typescript-eslint/no-require-imports` |
| L3 | `import('react-error-boundary' \|\| './x')` | **passa** | **TS2872** | 0 |
| L3b | `import('./x' \|\| 'react-error-boundary')` | **passa** | **TS2872** | 0 |
| L4 | `require(('./x', 'react-error-boundary'))` | **passa** | **TS2695** | erro (`require`) |
| L5 | `import(['react-error-boundary'][0])` | **passa** | 0 | 0 |

**0 de 6 acusadas hoje.** Controles de hoje (acusados, motivo da `REL-FIX-041 AC4`, um só): `import('react-error-boundary')`, `import(('react-error-boundary'))`, `import('react-error-boundary' as string)`, `… satisfies string`, `…!`, `` import(`react-error-boundary`) `` e os mesmos com `require(` e `module.require(` (18 arquivos), mais `import(import('react-error-boundary'))` e as duas variantes (3 arquivos, acusados pela chamada de dentro): 21 arquivos. Controle de outro pacote (`true ? 'react-error-boundary-x' : './x'`, 3 chamadores): limpo.

### Reprodução: as formas irmãs (29 argumentos, 3 chamadores = 87 arquivos reais; mais a sonda com 5 chamadores = 145 fontes)

"Hoje" é a mesma em todas as linhas: **0 de 5 chamadores acusam** (`import`, `require`, `module.require`, `(require)`, `x.require`), na sonda de `errorUseProblems`; e **0 de 87 arquivos reais** acusados pela varredura `REL-FIX-027 AC8/AC10` (verde com os 87 plantados; com o protótipo, vermelha com **87 de 87**). `PKG` abaixo é o texto `'react-error-boundary'` (com aspas simples). O `tsc` é o mesmo nos três chamadores; "tipo" é o que o `typescript` dá ao argumento em `import(…)`.

| # | 1º argumento (letra a letra) | `tsc` | tipo que o TS dá ao argumento |
|---|---|---|---|
| a1 | `true ? 'react-error-boundary' : './x'` | 0 | `"react-error-boundary" \| "./x"` |
| a2 | `false ? './x' : 'react-error-boundary'` | 0 | `"react-error-boundary" \| "./x"` |
| a3 | `cond ? 'react-error-boundary' : './x'` | 0 | `"react-error-boundary" \| "./x"` |
| a4 | `('./x', 'react-error-boundary')` | TS2695 | `"react-error-boundary"` |
| a5 | `('react-error-boundary', './ok')` (pacote lido e descartado) | TS2695 | `"./ok"` |
| a6 | `(f(), 'react-error-boundary')` | 0 | `"react-error-boundary"` |
| a7 | `(cond ? 'react-error-boundary' : './x')!` | 0 | `"react-error-boundary" \| "./x"` |
| a8 | `(cond ? 'react-error-boundary' : './x') as string` | 0 | `string` |
| a9 | `(cond ? 'react-error-boundary' : './x') satisfies string` | 0 | `"react-error-boundary" \| "./x"` |
| a10 | `<string>(cond ? 'react-error-boundary' : './x')` | 0 | `string` |
| a11 | ``cond ? `react-error-boundary` : './x'`` | 0 | `"react-error-boundary" \| "./x"` |
| a12 | `'react-error-boundary' + ''` | 0 | `string` |
| a13 | `'' + 'react-error-boundary'` | 0 | `string` |
| a14 | `'react-error-boundary' \|\| './x'` | TS2872 | `"react-error-boundary"` |
| a15 | `'./x' \|\| 'react-error-boundary'` | TS2872 | `"./x"` |
| a16 | `v \|\| 'react-error-boundary'` | 0 | `string` |
| a17 | `'react-error-boundary' ?? './x'` | TS2869 | `"react-error-boundary"` |
| a18 | `v ?? 'react-error-boundary'` | 0 | `string` |
| a19 | `(() => 'react-error-boundary')()` | 0 | `string` |
| a20 | `(function () { return 'react-error-boundary' })()` | 0 | `string` |
| a21 | `['react-error-boundary'][0]` | 0 | `string` |
| a22 | `({ a: 'react-error-boundary' }).a` | 0 | `string` |
| a23 | `` `${'react-error-boundary'}` `` (template com substituição) | 0 | `"react-error-boundary"` |
| a24 | `String('react-error-boundary')` | 0 | `string` |
| a25 | `['react-error-boundary'].join('')` | 0 | `string` |
| a26 | `'react-error-boundary'.trim()` | 0 | `string` |
| a27 | `cond ? 'react-error-boundary/dist/x' : './x'` | 0 | `"./x" \| "react-error-boundary/dist/x"` |
| a28 | `v as 'react-error-boundary'` (o pacote só na anotação de tipo) | 0 | `"react-error-boundary"` |
| a29 | ``String.raw`react-error-boundary` `` (template marcado) | 0 | `string` |

Resumo medido (87 arquivos reais, 29 argumentos × `import`, `require`, `module.require`): `tsc` barra **15** (os 5 argumentos a4, a5, a14, a15, a17 × 3 chamadores, todos com literal à esquerda de `,`, `||` ou `??`); `eslint` barra **29** (todos os `require(`; **nenhum** `import(` nem `module.require(`: o projeto proíbe `require(` por regra, não o pacote); **passam nos três (guardrail, `tsc` e `eslint`): 48** (24 com `import(`, 24 com `module.require(`). Com `import(`: **24 de 29** passam em tudo. Formas fora da tabela, plantadas: `import((f(), PKG))` e `module.require((f(), PKG))` (E01, E02), `import(v as PKG)` (E03) e `module.require(true ? PKG : './x')` (E08) passam nos três; `(require)(c ? PKG : './x')` (E07) só o `eslint` barra.

**O que o `typescript` resolve** (sobre `import(…)`, `ts.createProgram` e o `TypeChecker`): em **13 de 29** o tipo do argumento ainda carrega o texto do pacote (a1 a a4, a6, a7, a9, a11, a14, a17, a23, a27, a28) e em **14** vira `string` (a8, a10, a12, a13, a16, a18 a22, a24 a26, a29); a5 e a15 resolvem para `"./ok"` e `"./x"` (o pacote é lido e descartado). Um desenho por tipo não fecha a classe (as duas pontas de `as string`, concatenação, função invocada, índice, objeto e `String(…)` apagam o texto) e exigiria `ts.createProgram` com resolução de módulos num guardrail que lê só texto.

### Formas irmãs fora do argumento (medidas, não fazem parte da B-128)

| # | Forma | Guardrail hoje | `tsc` | `eslint` | Destino |
|---|---|---|---|---|---|
| E04 | `const load = (p: string) => import(p)` e `load('react-error-boundary')` | passa | 0 | 0 | limite declarado (L11) |
| E05 | `const p = 'react-error-boundary'` e `import(p)` | passa | 0 | 0 | já no L8 |
| E06 | `import('./x', { with: { t: 'react-error-boundary' } })` (o pacote no 2º argumento, que não é especificador) | passa | 0 (TS2307 só do `./x` da amostra) | 0 | limite declarado (L11) |
| T1 | `export type T = import('react-error-boundary').ErrorBoundary` (tipo de importação, sem chamada) | passa | TS2307 (pacote não instalado) | 0 | limite declarado (L11); linha nova proposta |
| T2 | `export type T = typeof import('react-error-boundary')` | passa | TS2307 | 0 | idem |

Nota medida: `import('react-error-boundary')` com o literal sozinho (controle) já dá **TS2307** no `typecheck` porque o pacote **não está instalado** (`web/node_modules/react-error-boundary` não existe); as formas com expressão (a1 e demais) **não** dão, porque o argumento não é um literal único. Isso é uma defesa de fundo que some no dia em que alguém instalar o pacote.

## Valor

O guardrail é a única barreira automática contra o motivo de um erro aparecer na tela do veterinário ou do tutor (invariante 7). A regra (1) da `REL-FIX-070` fecha a porta do pacote proibido para a forma direta e para as formas embrulhadas por parênteses, `as`, `satisfies`, `<T>` e `!`; o furo da B-128 é a mesma porta aberta ao lado. Fechar custa uma condição no verificador e quatro testes, com falso positivo **0** no código real (medido), e o comentário de limites deixa de afirmar o contrário.

## Desenho (proposta do `@sm`; "Decisões do `@po`", quando houver, prevalecem)

Princípios: **falhar fechado**; a **regra mais simples** que feche a classe sem reprovar nenhum arquivo real de hoje e sem abrir burla nova; **por acréscimo** (nenhum teste de hoje é editado; a única linha existente que muda é o L10, `:17`, só texto); **um problema por chamada** (o `REL-FIX-070 AC5` exige um só para o literal sozinho); amostras como **texto** (o arquivo não pode ter `require(` nem `createRequire(` como código: `guardrails-sem-import.test.ts:38`).

### D1: a regra

| Alternativa | Prós | Contras | Medido |
|---|---|---|---|
| **A. Reprovar a chamada carregadora cujo 1º argumento contém o texto do pacote (ou de subcaminho) em qualquer ponto, inclusive em anotação de tipo; só quando o argumento desembrulhado não é um literal de texto (esse segue com a regra de hoje) (recomendada)** | acompanha o conserto candidato da linha; uma condição de uma linha; não toca `loaded`, `unwrap`, `loaderCall` nem `isForbiddenBoundaryModule`; um problema por chamada; `REL-FIX-070 AC5` e `REL-FIX-041 AC4` seguem; não cobra nada de código legítimo (só reage ao texto do pacote) | custos: reprova também o pacote lido e descartado (a5) e dá dois problemas quando uma chamada carregadora está dentro de outra (`import(import('react-error-boundary'))`); não vê o pacote montado nem em variável (L8), repassado a ajudante (E04), no 2º argumento (E06) nem em tipo de importação (T1, T2) | protótipo: **145 de 145** fontes acusadas (hoje 0 de 145), 87 de 87 arquivos reais plantados acusados; os 6 controles diretos seguem com 1 problema; os 37 testes de hoje verdes (arquivo mais `guardrails-sem-import`); varredura real **0 problema** (119 arquivos); regra nova: 0 achado em `src` (248 arquivos `.ts/.tsx`, com `api`) e em `tests` (179) |
| B. Exigir que o 1º argumento de `import()` e `require()` seja literal de texto (falhar fechado em especificador calculado) | fecha toda a classe, inclusive o pacote em variável (L8) e a `a`-família inteira | reprova código legítimo futuro e **não relacionado ao pacote** (`` import(`./x/${n}`) ``, `import(cond ? './a' : './b')`, `import(x)`); **contradiz o L8** (que declara "variável não literal" fora) e o `AC3` desta story; não fecha o ajudante (E04) | protótipo: os 37 testes de hoje verdes e 0 achado no real (`src`: 11 chamadas, 0 não literal; só `tests/`, fora do alcance, tem 9); os controles c1 a c3 do `AC2` passariam a reprovar (por leitura) |
| C. Só declarar no L10/L11 | zero código | as 145 fontes seguem passando; 48 de 87 plantadas passam nos três; contra "falhar fechado" | 0 de 145 |
| D. Pelo tipo (`TypeChecker` do argumento) | vê o valor | só 13 de 29 formas mantêm o texto no tipo (tabela acima); exige programa e resolução de módulos num guardrail só de texto | executado: 13 de 29 |
| E. Reprovar o texto do pacote em qualquer ponto do arquivo | uma regra | **contradiz** `REL-FIX-041 AC4` (`:1399`: `{ lib: 'react-error-boundary' }` tem de passar) e os controles c6 e c7: exigiria editar teste existente | por leitura (não executado) |

**Recomendação: A.** B é a única que fecha mais, mas troca o problema por um custo permanente em código que nunca falou do pacote e muda o que o L8 diz; fica como alternativa para o `@po` (decisão 1).

**Detalhes de A (cada um medido no protótipo):**
- A leitura é do **1º argumento sem desembrulhar** (`node.arguments[0]`, e não `loaded`): é o que enxerga `v as 'react-error-boundary'` (a28, E03), porque o `unwrap` joga fora a anotação de tipo. O custo: `import(v as 'react-error-boundary')` reprova mesmo sem o texto em valor. Mutante `M5` (ler só `loaded`) e `M15` (pular o literal de tipo) mortos pelo a28.
- A condição `!ts.isStringLiteralLike(loaded)` mantém a regra de hoje para o literal sozinho (com ou sem embrulho): sem ela, `import('react-error-boundary' as string)` daria **dois** problemas e o `REL-FIX-070 AC5` cairia (`M4`: 3 de 41 testes caem).
- A linha do problema é a da **chamada** (`lineOf(node)`), como a regra de hoje: chamada em várias linhas dá a linha do `import`/`require` (`M10`).
- Ler todos os argumentos (`M12`) não é necessário: o 2º argumento de `import()` é objeto de opções, não especificador (E06).
- O motivo é **próprio** (`LOADER_ARGUMENT_PROBLEM`, com `conserto:`), no mesmo formato `arquivo:linha: motivo; conserto: …` do `bad` (o teste lê o trecho antes do primeiro `;`, como `rf83Head`). Com o motivo da `REL-FIX-041 AC4` não dá para provar que a regra nova é a que disparou (`M14`).

**Protótipo (referência, não é a implementação; completo em `proto.diff`):**

```ts
/** REL-FIX-088 (B-128): o pacote proibido como texto em qualquer ponto do 1º argumento de import() ou require() (condicional, vírgula, ||, ??, função invocada na hora). */
const LOADER_ARGUMENT_PROBLEM = 'react-error-boundary dentro de uma expressão no argumento de import() ou require'
const LOADER_ARGUMENT_HINT = 'conserto: não carregue o pacote; adotá-lo exige story com regra própria (L6)'
// … no laço do AC21 (c), depois do `if (moduleSpec !== null …)` (:369-371):
// REL-FIX-088 (B-128): o pacote dentro de uma expressão no 1º argumento (o literal sozinho já é acusado acima); um problema por chamada.
if (ts.isCallExpression(node) && loaded && !ts.isStringLiteralLike(loaded) && [node.arguments[0], ...descendants(node.arguments[0])].some((part) => ts.isStringLiteralLike(part) && isForbiddenBoundaryModule(part.text))) problems.push(`${file}:${lineOf(node)}: ${LOADER_ARGUMENT_PROBLEM}; ${LOADER_ARGUMENT_HINT}`)
```

### Limite que fica declarado (L11)

O 2º argumento, o ajudante do projeto (E04), o pacote em tipo de importação sem chamada (T1, T2) e o pacote montado ou em variável (L8): ver "Texto exato dos comentários". Nenhum tem ocorrência no código de hoje; E04, T1 e T2 não são "dentro de uma expressão no argumento" e são anteriores a esta story.

### Fronteira com a B-130

A **B-130** (`docs/plano-conclusao-2026-12.md:180`; vem depois) mexe no **`LOADER_PROBLEM`** (carregador por apelido, `:169-170` e o bloco `:452-483`: desestruturação, `assignmentTarget`, posição de nome, `RF83_LEGIT`, `AC2` da 083) e no **L10 (2)** (custos e a palavra "espalhamento"). A B-128 mexe na regra (1) da `070` (`loaded` e `moduleSpec`, `:361-371`), em duas constantes novas (perto de `:170`), nos testes novos e no L10 **só no fragmento do pacote em expressão**.

| | B-128 (esta) | B-130 (depois) |
|---|---|---|
| Código | uma condição ao lado de `moduleSpec` (`:369-371`) e duas constantes | bloco `:452-483` e `RF83_LEGIT` |
| Testes | `REL-FIX-088 AC1` a `AC4` (fim do arquivo) | amostras no `REL-FIX-083 AC2` |
| Comentário | L10 (2): o fragmento "o pacote dentro de uma expressão…" e a conjunção antes de "carregador obtido…"; L11 novo | L10 (2): custos, "espalhamento" |
| **Sobreposição** | só a **linha física do L10 (`:17`)**, que é uma linha só: o rebase da B-130 dá conflito textual nela | idem |

Regras de convivência: (1) a B-130 não reintroduz a frase "o pacote dentro de uma expressão … B-128" no L10; (2) quem rebasear resolve mantendo as duas edições (a B-128 troca o fragmento final do item (2); a B-130 troca os custos no meio); (3) `REL-FIX-083 AC4` segue exigindo `B-128` no trecho do L10 em diante, e o L11 cumpre isso. A decisão 5 propõe mantê-las em stories separadas, B-128 primeiro.

## Critérios de Aceitação

Todos em `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (e na story). Amostras sintéticas, sem PII, como **texto**. Constantes: `RF41_MODULE = 'src/components/x/reexporta.ts'` (`:1279`), `RF70_NEXT_TS = 'src/app/x/error.ts'` (`:1462`), `RF70_MODULE_PROBLEM` (`:1464`), `assertAccused` (`:1283`), `assertClean` (`:1290`), `rf83Head` (`:1661`), `rf70Legit` (`:1497`), `rf83Legit` (`:1659`).

1. **AC1 (acusadas).** O teste `REL-FIX-088 AC1` acusa com `LOADER_ARGUMENT_PROBLEM` (`assertAccused`, o motivo novo em cada chamada) cada um dos **29 argumentos da tabela** (a1 a a29, texto letra a letra acima, com `PKG` = `'react-error-boundary'`) em **cada um dos 5 chamadores** `import`, `require`, `module.require`, `(require)` e `x.require`: `export const m = <chamador>(<argumento>)\n` em `RF41_MODULE` (**145 fontes**; hoje **0 de 145**, medido). Mais: (a) **arquivo e linha da chamada, um problema só**: `export const a = 1\n\nexport const m = import(\n  cond\n    ? 'react-error-boundary'\n    : 'react-error-boundary',\n)\n` dá exatamente `[ 'src/components/x/reexporta.ts:3: react-error-boundary dentro de uma expressão no argumento de import() ou require' ]` (por `rf83Head`); (b) `export const m = import(import('react-error-boundary'))\n` dá **2** problemas (um por chamada, custo aceito); (c) `export const m = import(cond ? 'react-error-boundary' : './x')\n` acusada também em `src/app/x/error.ts` (`RF70_NEXT_TS`) e em `src/components/x/reexporta.tsx`.
2. **AC2 (controles limpos e o literal sozinho).** O teste `REL-FIX-088 AC2` passa em `assertClean`: **c1** `export const m = import(cond ? './a' : './b')\n`; **c2** ``export const m = import(`./x/${n}`)\n``; **c3** `export const m = import(x)\n`; **c4** `export const m = import(cond ? 'react-error-boundary-x' : './x')\n`; **c5** `export const m = require(v || 'react-error-boundary-x')\n`; **c6** `export const o = { lib: 'react-error-boundary', p: cond ? 'react-error-boundary' : './x' }\n`; **c7** `export const o = { ['react-error-boundary']: 1 }\n`; mais `rf70Legit('R-L9', 'R-L10')` e `rf83Legit('R-L17')` (hoje e depois: 0 problema). O literal sozinho segue com **um só** problema e o motivo da `REL-FIX-070`: `export const a = 1\n\nexport const m = import('react-error-boundary' as string)\n` dá `['src/components/x/reexporta.ts:3: ' + RF70_MODULE_PROBLEM]` e `export const m = require('react-error-boundary')\n` dá `['src/components/x/reexporta.ts:1: ' + RF70_MODULE_PROBLEM]`.
3. **AC3 (limites declarados seguem passando).** O teste `REL-FIX-088 AC3` passa em `assertClean`: **l1** `const p = 'react-error-boundary'\nexport const m = import(p)\n`; **l2** `export const m = import('react-' + 'error-boundary')\n`; **l3** ``export const m = import(`react-error-${'boundary'}`)\n``; **l4** `const load = (p: string) => import(p)\nexport const m = load('react-error-boundary')\n`; **l5** `export type T = import('react-error-boundary').ErrorBoundary\nexport type U = typeof import('react-error-boundary')\n`; **l6** `export const m = import(x, { with: { t: 'react-error-boundary' } })\n`. Cada limite que o L11 diz que passa tem uma amostra aqui: se um deles passar a reprovar, o teste cai e o L11 muda junto (é para a frase não ficar falsa).
4. **AC4 (comentário de limites).** O teste `REL-FIX-088 AC4` lê o próprio arquivo e exige: o L10 não contém mais `import(true ? pacote : './x'), B-128)`; o L10 contém `não fica mais fora`, `LOADER_ARGUMENT_PROBLEM` e `L11`; existe `// L11. ` com os termos `REL-FIX-088`, `B-128`, `L9`, `LOADER_ARGUMENT_PROBLEM`, `loaded`, `loaderCall`, `REL-FIX-041 AC4`, `REL-FIX-070 AC5`, `ajudante`, `tipo de importação`, `2º argumento`, `L8` e `import(import(pacote))`. O texto é o da seção "Texto exato dos comentários".
5. **AC5 (mensagem de falha com arquivo, linha e o que fazer).** O problema novo é `<arquivo>:<linha da chamada>: react-error-boundary dentro de uma expressão no argumento de import() ou require; conserto: não carregue o pacote; adotá-lo exige story com regra própria (L6)`: arquivo, linha, motivo e o que fazer. O trecho antes do primeiro `;` é `arquivo:linha: motivo` (o AC1 (a) o confere). Sem `FIX_HINT` (`:41`), que fala de função da lista de erros e engana aqui (precedente: `NEXT_COMPUTED_KEY_PROBLEM` e `LOADER_PROBLEM` não o usam).
6. **AC6 (totais só crescendo).** `grep -c '^test('` de **34** para **38**; arquivo mais `guardrails-sem-import` de **37** para **41**; pasta `guardrails` de **924** para **928**; `npm test` de **2455** para **2459** ("2455 + 4"). Se o `main` andar antes, medir de novo a base: "base mais 4".
7. **AC7 (nada removido, pulado nem afrouxado).** `git diff -U0 origin/main -- web/tests/unit/guardrails/erros-nos-componentes.test.ts` mostra só linhas `+`, **exceto uma**: o L10 (`:17`), trocado só no texto dos dois fragmentos descritos; nenhum `skip`, `todo` ou `only`; os 34 testes de hoje seguem, mesmos nomes, mesma ordem e mesmas asserções; `loaded`, `moduleSpec`, `unwrap`, `loaderCall`, `isForbiddenBoundaryModule`, `FORBIDDEN_BOUNDARY_MODULE` e `RF70_MODULE_PROBLEM` sem edição; os testes da `REL-FIX-027`, `041`, `070` e `083` passam **sem edição**. (Medido no protótipo: `+103 -1`.)
8. **AC8 (regra da casa).** `guardrails-sem-import.test.ts` verde sem edição (o arquivo não tem `require(` nem `createRequire(` como código: as amostras são texto); o arquivo continua importando só `node:assert/strict`, `node:fs`, `node:path`, `node:test` e `typescript`; cabeçalho de guardrail (`:1-5`) intacto.
9. **AC9 (falso positivo zero, sem exceção).** A regra devolve `[]` sobre o código real: `REL-FIX-027 AC8/AC10` verde (119 arquivos, 0 problema), sem lista de exceção, mínimo ou âncora nova ou mexida.
10. **AC10 (cada forma cai pela regra certa, medido).** Cada mutante da tabela, aplicado **um por vez** em cópia `git archive HEAD` do repositório inteiro, deixa vermelho o teste `REL-FIX-088` do seu AC (e os existentes onde a tabela diz), com a mensagem da regra (`não acusado por "react-error-boundary dentro de uma expressão…"`, o legítimo pelo rótulo, ou `L11 sem "…"`), e **não** com "trecho não encontrado". O `@dev` registra `falhou/total` e o teste que caiu.
11. **AC11 (vermelho antes do verde).** Com o verificador de hoje, as duas constantes e os quatro testes: caem `AC1` e `AC4`; `AC2` e `AC3` ficam verdes **por desenho** (descrevem o que já passa e deve seguir passando; o vermelho deles são os mutantes `M4`, `M12` e `M13`). Medido no protótipo final (sem a regra e sem o L10/L11): 39 de 41 passam, 2 caem (`AC1` e `AC4`). O `@dev` registra.
12. **AC12 (nada fora do arquivo de teste).** `git diff --stat origin/main` mostra só o arquivo de teste e esta story (e, no fim, o gate do `@qa` e o plano, do orquestrador). Nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/` nem em outro teste.
13. **AC13 (sem caractere invisível literal).** Nenhum dos dois arquivos tocados tem caractere de categoria Unicode `Cf`, `Zs` fora de U+0020 nem CR (varredura por script Python; o `REL-FIX-027 AC24 (b)` já vigia o arquivo de teste). Caractere especial em amostra entra por escape.
14. **AC14 (gate de saída).** Da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK." na saída; `git status --porcelain` limpo ao fim.

## Texto exato dos comentários

Toda frase abaixo foi conferida no protótipo (cada trecho tem teste ou execução, na coluna da direita). Se a estrutura do código do `@dev` for diferente, a frase muda junto, e o `AC4` e o `AC3` seguram os termos e os limites.

**C1. L10 (`:17`), a única linha existente que muda.** Duas trocas de texto, o resto da linha fica:

| De | Para |
|---|---|
| `o pacote em variável (L8), carregador obtido sem nomear require nem createRequire (Module._load, __non_webpack_require__, globalThis.require, process.getBuiltinModule; L4) e o pacote dentro de uma expressão no argumento da chamada direta (import(true ? pacote : './x'), B-128); (3) typeof error` | `o pacote em variável (L8) e carregador obtido sem nomear require nem createRequire (Module._load, __non_webpack_require__, globalThis.require, process.getBuiltinModule; L4); o pacote dentro de uma expressão no argumento da chamada direta (import(true ? pacote : './x')) não fica mais fora: reprova com LOADER_ARGUMENT_PROBLEM (L11, B-128); (3) typeof error` |

Por que muda: a frase de hoje diz que `import(true ? pacote : './x')` **fica fora, declarado**; depois desta story é falsa (a1 reprova). O `REL-FIX-083 AC4` exige `B-128` do L10 em diante: o L10 e o L11 têm.

**C2. L11 novo (uma linha, logo depois do L10, antes de `import assert`):**

```text
// L11. A REL-FIX-088 (B-128) estende a regra (1) do L9: o texto de react-error-boundary (ou de subcaminho dele) em qualquer ponto do 1º argumento de import(), require() ou x.require() reprova com LOADER_ARGUMENT_PROBLEM, seja em condicional, vírgula, ||, ??, array, objeto, chamada de função, função invocada na hora, template com substituição ou anotação de tipo (v as 'react-error-boundary'); um problema desta regra por chamada, e só quando o argumento, sem os embrulhos de unwrap, não é um literal de texto (o literal sozinho segue com o motivo da REL-FIX-041 AC4, e a REL-FIX-070 AC5 exige um só); onde ampliar: a regra de LOADER_ARGUMENT_PROBLEM em errorUseProblems (ao lado de loaded e moduleSpec) e loaderCall; custos aceitos: reprova também o pacote lido e descartado ((pacote, './ok')) e dá um problema por chamada quando uma chamada carregadora está dentro de outra (import(import(pacote))); ficam fora, declarados: o 2º argumento (import(x, { with: … })), o pacote repassado a um ajudante do projeto (const load = (p) => import(p) e load(pacote)), o pacote em tipo de importação sem chamada (import(pacote).ErrorBoundary em posição de tipo) e o pacote montado em tempo de execução ou em variável (L8).
```

| Trecho do L11 | Conferido por |
|---|---|
| "em qualquer ponto do 1º argumento de import(), require() ou x.require()" | `AC1`: 29 argumentos × 5 chamadores (`x.require` e `(require)` incluídos); `M2`, `M3` |
| as formas listadas (condicional, vírgula, `\|\|`, `??`, array, objeto, chamada de função, função invocada na hora, template com substituição, anotação de tipo) | `AC1` a1 a a29 (condicional a1 a a3; vírgula a4 a a6; `\|\|` a14 a a16; `??` a17 e a18; array a21 e a25; objeto a22; chamada de função a24; função invocada a19 e a20; template com substituição a23; tipo a28); `M5`, `M6`, `M15` |
| "um problema desta regra por chamada" | `AC1` (a) (pacote duas vezes, uma chamada, 1 problema); `M11` |
| "só quando o argumento, sem os embrulhos de unwrap, não é um literal de texto (… o literal sozinho segue com o motivo da REL-FIX-041 AC4, e a REL-FIX-070 AC5 exige um só)" | `AC2` (literal sozinho com um problema e o motivo `RF70_MODULE_PROBLEM`), `REL-FIX-070 AC5`; `M4` (3 de 41) |
| "onde ampliar: a regra de LOADER_ARGUMENT_PROBLEM em errorUseProblems (ao lado de loaded e moduleSpec) e loaderCall" | leitura (a regra fica ao lado de `loaded`/`moduleSpec`, `:361-371`); o `AC4` confere os termos `loaded` e `loaderCall` |
| "custos aceitos: reprova também o pacote lido e descartado ((pacote, './ok'))" | `AC1` a5 |
| "dá um problema por chamada quando uma chamada carregadora está dentro de outra (import(import(pacote)))" | `AC1` (b): exatamente 2 |
| "ficam fora, declarados: o 2º argumento (import(x, { with: … }))" | `AC3` l6; `M12` |
| "o pacote repassado a um ajudante do projeto (const load = (p) => import(p) e load(pacote))" | `AC3` l4; `M13` |
| "o pacote em tipo de importação sem chamada (import(pacote).ErrorBoundary em posição de tipo)" | `AC3` l5 |
| "o pacote montado em tempo de execução ou em variável (L8)" | `AC3` l1, l2, l3 |

**C3. L9 (1) (`:16`): não editar.** "ampliar a lista de embrulhos de unwrap (…) e o nome require em loaderCall" continua verdadeiro para o **chamador**; o L11 diz que o argumento agora é lido em qualquer ponto. Os termos do `REL-FIX-070 AC5` seguem no L9. **L8 (`:15`) e L6 (`:13`): não editar**: "montados em tempo de execução (concatenação, variável não literal) ficam fora" segue verdadeiro (`AC3` l1 a l3).

**C4. Constantes (acima de `FORBIDDEN_BOUNDARY_MODULE`, `:171`):**

```ts
/** REL-FIX-088 (B-128): o pacote proibido como texto em qualquer ponto do 1º argumento de import() ou require() (condicional, vírgula, ||, ??, função invocada na hora). */
const LOADER_ARGUMENT_PROBLEM = 'react-error-boundary dentro de uma expressão no argumento de import() ou require'
const LOADER_ARGUMENT_HINT = 'conserto: não carregue o pacote; adotá-lo exige story com regra própria (L6)'
```

**C5. Comentário da regra (no laço do `AC21 (c)`, logo antes do `if`):** `// REL-FIX-088 (B-128): o pacote dentro de uma expressão no 1º argumento (o literal sozinho já é acusado acima); um problema por chamada.`

**C6. Seção dos testes (cabeçalho e constantes):**
- `// REL-FIX-088 (B-128): o pacote proibido dentro de uma expressão no argumento de import(), require() e x.require()`
- `/** Chamadores carregadores (o texto antes do parêntese): loaderCall, depois dos embrulhos de unwrap. */` (sobre `RF88_CALLEES`)
- `/** Cada forma é o 1º argumento; todas passavam no guardrail antes da REL-FIX-088 (a coluna "hoje" da story). */` (sobre `RF88_ARGS`; medido: 0 de 145 hoje)

**C7. Comentários dentro do `AC1`:**
- `// Arquivo e linha da chamada (não do literal), e um só problema por chamada mesmo com o pacote duas vezes.` (`M10`, `M11`)
- `// Uma chamada carregadora dentro de outra: um problema por chamada (custo aceito, L11).` (b)
- `// A regra não depende do caminho nem da extensão: vale em fronteira do Next e em .tsx.` (c)

Comentário que **não** se escreve: "sem tirar o da fronteira" (o teste só confere o motivo novo; a frase seria falsa por não ser conferida) e qualquer "fecha toda forma de carregar o pacote" (o L11 lista o que fica fora).

## Mutantes que `@dev` e `@qa` devem matar

Cada mutante aplicado **sozinho** ao verificador **depois** dos acréscimos (contagem 1 do trecho trocado conferida por script). Resultado medido no protótipo (cópia de `39552e2`; arquivo mais `guardrails-sem-import` = 41 testes): "morto (1/41)" = cai 1 teste.

| # | Mutação | Protótipo | Mata |
|---|---|---|---|
| M1 | sem a regra (`if (false)`) | morto (1/41) | AC1 |
| M2 | só `import(` (`node.expression.kind === ImportKeyword`) | morto (1/41) | AC1 (`require`, `module.require`, `(require)`, `x.require`) |
| M3 | só `require` identificador (`ts.isIdentifier(unwrap(node.expression))`) | morto (1/41) | AC1 (`module.require`, `x.require`) |
| M4 | sem `!ts.isStringLiteralLike(loaded)` (a regra dispara também no literal sozinho) | **morto (3/41)** | `REL-FIX-070 AC5`, `AC1` ((b): o aninhado passa de 2 para 3 problemas) e `AC2` (o literal sozinho com dois problemas) |
| M5 | lê só `loaded` (sem o tipo do `as`) | morto (1/41) | AC1 (a28) |
| M6 | sem descer (só o nó do argumento) | morto (1/41) | AC1 |
| M7 | sem a raiz (só os descendentes) | **vivo (0/41), equivalente**: se `loaded` não é literal, `arguments[0]` também não é, então a raiz nunca é literal | sem ação |
| M8 | só o pacote exato (sem subcaminho) | morto (1/41) | AC1 (a27) |
| M9 | só `StringLiteral` (sem template sem substituição) | morto (1/41) | AC1 (a11, a29) |
| M10 | linha do literal no lugar da linha da chamada | morto (1/41) | AC1 (a), linha 3 e não 5 |
| M11 | um problema por literal | morto (1/41) | AC1 (a), pacote duas vezes |
| M12 | lê todos os argumentos | morto (1/41) | AC3 (l6) |
| M13 | qualquer chamada com o pacote no argumento (não só carregadora) | morto (1/41) | AC3 (l4) |
| M14 | motivo da `REL-FIX-070` no lugar do `LOADER_ARGUMENT_PROBLEM` | morto (1/41) | AC1 (`assertAccused` com o motivo novo) |
| M15 | pula o literal em posição de tipo (`!ts.isLiteralTypeNode(part.parent)`) | morto (1/41) | AC1 (a28) |
| M16 | sem o `// L11. ` | morto (1/41) | AC4 |
| M17 | L10 volta a dizer que o pacote em expressão fica fora (`(B-128)` no lugar do trecho novo) | morto (1/41) | AC4 |
| M18 | L11 sem `ajudante do projeto` | morto (1/41) | AC4 |
| M19 | L11 sem `tipo de importação` | morto (1/41) | AC4 |
| M20 | L11 sem `o 2º argumento` | morto (1/41) | AC4 |
| **Legítimos (não podem reprovar)** | c1 a c7, R-L9, R-L10, R-L17, `{ lib: 'react-error-boundary' }` (`041 AC4`), fonte real | 0 acusado | AC2, AC9 |
| **Custos declarados (reprovam por desenho)** | a5 (pacote lido e descartado); `import(v as 'react-error-boundary')`; `import(import(PKG))` com 2 problemas; `require(...[PKG])` com 2 problemas (o `LOADER_PROBLEM` de espalhamento e o novo, regras diferentes) | acusados (medido); 0 no código real | AC4 (L11) |
| **Limites (seguem passando, declarados)** | E04, E05, E06, T1, T2, L8 (`'react-' + 'error-boundary'`) | passam | AC3, AC4 (L11) |

## Tarefas (ordem TDD)

- [ ] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, a `REL-FIX-083` (story e gate: D3, `[AUTO-DECISION]` da B-128, L10), a `REL-FIX-070` (AC1 e AC5) e `erros-nos-componentes.test.ts` (`:106-130`, `:169-176`, `:355-371`, `:1279-1292`, `:1378-1401`, `:1459-1520`, `:1573-1595`, `:1626-1661`, `:1747-1758`).
- [ ] Base: contagens do arquivo (34), do arquivo mais `guardrails-sem-import` (37), da pasta (924) e do `npm test` (2455) na cabeça do worktree; cópia `git archive HEAD` do repositório inteiro fora da árvore, `web/node_modules` por link.
- [ ] **Vermelho (AC1, AC4):** as duas constantes, `RF88_PKG`, `RF88_CALLEES`, `RF88_ARGS`, `rf88` e os quatro testes, **sem** a regra e **sem** o L10/L11; ver `AC1` e `AC4` caírem (e `AC2`, `AC3` verdes por desenho).
- [ ] **Verde:** acrescentar a regra ao lado de `moduleSpec`; ver 41/41; varredura real (`REL-FIX-027 AC8/AC10`) 0 problema.
- [ ] **Comentários:** as duas trocas do L10, o L11 e os comentários C4 a C7, exatamente como na seção "Texto exato dos comentários"; `AC4` verde.
- [ ] Conferir AC7 (`git diff -U0`: só `+`, salvo o L10), AC6 (contagens), AC8, AC9, AC12, AC13.
- [ ] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` ("Piso de cobertura: OK.") e a pasta `guardrails`.
- [ ] Mutantes (AC10): cada um sozinho em cópia; registrar `falhou/total` e o teste que caiu; apagar a cópia.
- [ ] Frase a frase do L10 (C1) e do L11 (C2): cada trecho conferido por execução na cabeça (a tabela do C2 é o roteiro).
- [ ] Marcar as caixas, preencher a File List real, o Dev Agent Record e o Change Log.

## Riscos

1. **Conflito de linha com a B-130.** O L10 é uma linha só; a B-130 edita o item (2) da mesma linha. O rebase de quem vier depois dá conflito textual; a resolução é manter as duas edições (ver "Fronteira com a B-130").
2. **Frase falsa no comentário de limites.** É o que mais custou rodadas de gate em stories anteriores (o L10 (2) da `083`, duas vezes). Mitigação: o texto exato está acima, cada trecho do L11 tem teste ou execução, o `AC3` fixa cada "fica fora" como passando e o `AC4` fixa os termos. Quem mudar o desenho muda a frase e o teste juntos.
3. **Falso positivo em refatoração legítima.** A regra só reage ao **texto do pacote** no argumento: não cobra nada de `import(x)`, `` import(`./x/${n}`) `` nem de outro pacote. Custos: pacote lido e descartado (a5), em anotação de tipo (a28) e em chave computada de objeto dentro do argumento reprovam. 0 no código real.
4. **Dois problemas para um literal.** `import(import(PKG))` (um por chamada) e `require(...[PKG])` (espalhamento da `083` mais a regra nova) dão dois; é ruído, não burla; custo declarado no L11 (o espalhamento fica de fora do L11 por ser regra da `083`, mas está em "Custos" da story).
5. **Teste que passa pela razão errada.** `assertAccused` só confere que algum problema contém o motivo; o `@dev` põe `LOADER_ARGUMENT_PROBLEM` em cada chamada (M14).
6. **O arquivo não pode conter `require(` nem `createRequire(` como código** (`guardrails-sem-import.test.ts:38`): as amostras são texto; o protótipo roda 41/41 com a pasta inteira.
7. **Defesa de fundo que some.** Hoje o `typecheck` barra `import('react-error-boundary')` literal (TS2307) só porque o pacote não está instalado. Instalar o pacote tira essa rede; o guardrail é a barreira que fica. Não é desta story.
8. **Totais mudam se o `main` andar.** Base 2455 e pasta 924 são de `39552e2`: "base mais 4".
9. **Caractere invisível** em edição futura (AC13).

## Fora de escopo

- Qualquer mudança em `web/src`, em `.github/` e em `supabase/`.
- **A B-130** inteira: o `LOADER_PROBLEM`, as amostras do `AC2` da `083`, a desestruturação por atribuição, o espalhamento de objeto, os custos do L10 (2) e `RF83_LEGIT`.
- Editar qualquer um dos 34 testes de hoje, `loaded`, `moduleSpec`, `unwrap`, `loaderCall`, `staticName`, `typeOnly`, `isForbiddenBoundaryModule` ou `RF70_LEGIT`/`RF83_LEGIT`; a única linha existente que muda é o L10 (`:17`), só texto.
- Os irmãos E04 (ajudante do projeto) e T1, T2 (tipo de importação): ficam declarados no L11; fechá-los é desenho novo (E04 vira "pacote em argumento de qualquer chamada", a alternativa C da D2 da `083`, que derrubava o `REL-FIX-070 AC5`; T1 e T2 são `ImportTypeNode`, não chamada). Linha nova proposta em "Texto proposto para o plano".
- O pacote montado em tempo de execução (L8), a ofuscação (L4), `.require` como valor em outro receptor e o carregador obtido sem nomear `require` nem `createRequire` (L10).
- `react-error-boundary` e qualquer outra biblioteca de fronteira (L6): adotá-la exige story com regra própria.
- Teste de comportamento no navegador, Turbopack e E2E; editar o plano, os gates, os workflows ou `.aiox-core/` (o plano é do orquestrador; o gate é do `@qa`).

## Não conferido (registro do `@sm`)

- **Nenhuma forma, regra ou mutante foi aplicado na árvore**; tudo na cópia. O **protótipo não é a implementação** (uma condição de uma linha e quatro testes; a forma final do código e dos nomes é do `@dev`). Totais do protótipo: arquivo 38, arquivo mais `guardrails-sem-import` 41, pasta 928, `npm test` 2459/2459 com "Piso de cobertura: OK.", `lint` 0, `typecheck` 0.
- **Os 20 mutantes são do meu protótipo**; o `@dev` refaz sobre a implementação real e o `@qa` ataca com os dele. O M7 é equivalente por leitura (a raiz do argumento nunca é literal quando `loaded` não é); não foi medido com `tsc`.
- **Plantio como arquivo real:** os 87 arquivos (29 argumentos × `import`, `require`, `module.require`) e os 108 do primeiro lote (formas da sonda, controles e limites) passaram por `tsc` e `eslint`; `(require)` e `x.require` com expressão só passaram pela sonda do guardrail (a exceção é a E07, `(require)(c ? PKG : './x')`, plantada: `eslint` barra, `tsc` 0). O `eslint` da pasta foi o do projeto; nenhuma execução do `npm run lint` com os arquivos plantados.
- **`import(` com 2º argumento de opções** (`with`): só a amostra l6/E06; a semântica de atributos de importação no Node e no bundler (SWC, Turbopack) não foi conferida.
- **O que o bundler do Next faz** com `import(cond ? PKG : './x')` em tempo de build (se tenta resolver os dois ramos): não conferido (`next build`, Turbopack, navegador, E2E não rodados).
- **A medição "do `@po`"** da linha B-128 (cópia de `d838e17`) **não foi reproduzida com aquele protótipo**: o hash `d838e17` não existe nesta árvore (`git cat-file`: nome inválido); medi tudo em `39552e2`.
- **CI, Node 22.18.0, outros sistemas, CodeRabbit** (CLI só no WSL do dono): não executados. **Máquina carregada** (outros agentes): tempos não valem como medida; só os resultados.
- A **estimativa de 0,1 d** é palpite (a da linha), não medida.
- **`.tsx`:** o `AC1` (c) tem uma amostra em `.tsx`; as outras são `.ts`. `<string>(…)` (a10) não é válido em `.tsx` (só entra nas amostras `.ts`).

## Invariantes respeitados

Conferidos contra `.claude/CLAUDE.md`: (1) **migrations append-only**: nenhuma tocada; (2) **tenancy por `clinic_id`**: sem dado clínico, rota ou banco; (3) **service role**: não usada; (4) **cron**: não tocado; (5) **calculadoras não homologadas**: não tocadas; (6) **produção**: sem runbook nem produção; nenhum push (a branch é local); (7) **sem PII**: as amostras são código sintético e os testes não registram texto de usuário; o guardrail protege exatamente este invariante (motivo do erro fora da tela e do log). Constituição: Art. III (story antes do código), Art. IV (cada número vem de leitura ou de execução; o que não executei está em "Não conferido"), Art. V (lint, typecheck e test no AC14).

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/erros-nos-componentes.test.ts` | por acréscimo (protótipo: `+103 -1`): `LOADER_ARGUMENT_PROBLEM` e `LOADER_ARGUMENT_HINT` (acima de `FORBIDDEN_BOUNDARY_MODULE`); a condição ao lado de `moduleSpec`; `RF88_PKG`, `RF88_CALLEES`, `RF88_ARGS`, `rf88` e os testes `REL-FIX-088 AC1` a `AC4` (fim do arquivo); o L10 (`:17`, só texto, a única linha `-`) e o L11 novo |
| `docs/stories/REL-FIX-088.guardrail-dos-componentes-pacote-proibido-dentro-de-expressao-no-argumento-do-carregador-so-teste.md` | esta story (caixas, File List real, Dev Agent Record, Change Log) |

Nenhum arquivo de `web/src`, `.github/`, `supabase/` nem `.aiox-core/`.

## Decisões abertas para o `@po` (propostas do `@sm`)

| # | Pergunta | Proposta do `@sm` e motivo |
|---|---|---|
| 1 | Regra: A (o pacote em qualquer ponto do 1º argumento), B (exigir especificador literal) ou C (só declarar)? | **A.** B fecha mais (inclusive variável, L8) mas reprova código legítimo futuro sem relação com o pacote e contradiz o L8; C deixa 145 de 145. A é a do conserto candidato da linha, 0 falso positivo medido |
| 2 | Motivo próprio (`LOADER_ARGUMENT_PROBLEM` com `conserto:`) ou reusar o da `REL-FIX-041 AC4`? | **Próprio.** A linha pede "motivo próprio"; só com ele o `AC1` prova que a regra nova disparou (M14) e a mensagem diz o que fazer |
| 3 | Ler também a anotação de tipo (`v as 'react-error-boundary'`, E03, `tsc` 0 e `eslint` 0), por `node.arguments[0]` e não por `loaded`? | **Sim.** Mais simples (nenhum filtro de nó de tipo) e fecha a E03; custo: reprova o pacote só em tipo no argumento (0 no real). Declarado no L11 (a lista inclui "anotação de tipo") |
| 4 | Os irmãos que ficam fora (E04 ajudante, T1 e T2 tipo de importação): declarar no L11 (proposta) ou fechar nesta story? | **Declarar e abrir linha nova.** Não são "dentro de uma expressão no argumento"; E04 reabre a alternativa C da `083` (derruba `REL-FIX-070 AC5` se não pular a chamada já acusada) e T1/T2 são outro nó. Texto da linha em "Texto proposto para o plano" |
| 5 | A B-130 vai na mesma story (a linha da B-130 diz "pode ir na mesma story da B-128") ou separada, B-128 primeiro? | **Separada, B-128 primeiro.** Origem e conserto diferentes; a B-130 tem 4 itens e três decisões de desenho; só o L10 (`:17`) sobrepõe, e é conflito textual simples |
| 6 | `import(import(PKG))` e `require(...[PKG])` dão dois problemas: aceitar ou deduplicar (não descer em chamada carregadora aninhada)? | **Aceitar.** Ruído, não burla; deduplicar é mais uma condição e mais um mutante. Declarado no L11 (só o aninhado) |
| 7 | Fixar os limites como testes que passam (`AC3`)? | **Sim.** É o que impede a frase "fica fora" de ficar falsa em silêncio (a falha mais cara das stories anteriores); custo: um teste, e quem fechar um limite atualiza o L11 junto |
| 8 | Editar o L10 (`:17`) no lugar (a única linha existente que muda) e acrescentar o L11? | **Sim.** A frase de hoje fica falsa com a story; deixá-la é o defeito que a `083` corrigiu no L9 (4) |
| 9 | Estimativa: manter **0,1 d**? | **Manter** (palpite, não medido): uma condição, quatro testes, mutantes com receita; o protótipo roda verde |
| 10 | Ajustar a linha B-128 do plano no fechamento (divergências abaixo)? | **Sim.** Quem fecha é o orquestrador |

## Divergências entre a linha B-128 do plano e o código desta árvore

1. A linha diz "(medido pelo `@po` em cópia de `d838e17`, base `9b42d0d`)". `d838e17` **não existe** nesta árvore (`git cat-file`: nome inválido); `9b42d0d` existe. Reproduzi em `39552e2` (base atual).
2. "`import(true ? … : './x')` passa também no `typecheck` e no `lint`": **confirmado** (L1: guardrail 0, `tsc` 0, `eslint` 0).
3. "em `require(true ? … : './x')` só o `lint` barra": **confirmado, mas não é específico**: o `eslint` do projeto dá `@typescript-eslint/no-require-imports` em **todo** `require(` plantado em `src/components` (29 de 29 formas `require`, e o controle direto também). E a linha não cita `module.require(true ? … : './x')`, que passa no guardrail, no `tsc` e no `eslint` (E08; 24 das 29 formas passam nos três com `module.require`).
4. "com OU lógico e `'./x'` só o `typecheck` barra (TS2872)": **confirmado só com literal à esquerda** (a14 `'react-error-boundary' || './x'` e a15 `'./x' || 'react-error-boundary'`: TS2872; `??` com literal à esquerda: TS2869, a17). Com variável à esquerda (a16 `v || PKG`, a18 `v ?? PKG`) passa no `tsc` e no `eslint` (`import` e `module.require`).
5. "`require(('./x', …))` e `import([…][0])` passam no guardrail (só sonda)": **confirmado como arquivo real**: o guardrail não acusa. Acréscimo: `require(('./x', PKG))` e `import(('./x', PKG))` o `tsc` **barra** (TS2695, vírgula com lado esquerdo sem efeito); com efeito na frente (`(f(), PKG)`, a6/E01/E02) passa no `tsc` e no `eslint`; `import([PKG][0])` (a21) passa nos três.
6. "Conserto candidato: reprovar a chamada carregadora cujo argumento contém o literal do pacote (ou subcaminho) em qualquer ponto, sem repetir o problema que `loaded` já dá (o `REL-FIX-070 AC5` exige um só)": **é a alternativa A**; confirmado que `AC5` exige um só (`:1577-1578`) e que sem a condição `!isStringLiteralLike(loaded)` o `AC5` cai (M4).
7. "Anterior à B-119: a regra (1) da `REL-FIX-070` lê só o literal desembrulhado (`loaded`)": **confirmado** (`:361-371`).
8. "Nenhum caso existe hoje": **confirmado** (0 ocorrência de `react-error-boundary` em `web/src`, `web/package.json` e nos `package-lock.json`; 119 arquivos da varredura real com 0 problema).
9. A linha não diz que `import('react-error-boundary')` sozinho já dá **TS2307** no `typecheck` (pacote não instalado) e as formas com expressão não; defesa de fundo que some se o pacote for instalado.
10. A linha não cita as formas irmãs medidas aqui: o pacote só na anotação de tipo (`import(v as 'react-error-boundary')`, E03, passa nos três), o ajudante do projeto (E04) e o tipo de importação (T1, T2).

## Texto proposto para o plano

**Linha nova (fora desta story, baixa prioridade; o número é do orquestrador):**

```text
| B-NN | Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-088` (B-128), só teste: o pacote `react-error-boundary` com o literal inteiro no fonte, fora do argumento de uma chamada carregadora, passa no guardrail (medido em cópia de `39552e2`, com o protótipo da B-128): (1) repassado a um ajudante do projeto (`const load = (p: string) => import(p)` e `load('react-error-boundary')`), com `typecheck` e `lint` verdes; (2) em tipo de importação sem chamada (`export type T = import('react-error-boundary').ErrorBoundary` e `typeof import('react-error-boundary')`, o `typecheck` só barra com TS2307 enquanto o pacote não está instalado). Os dois ficam declarados no L11 da `REL-FIX-088`. Conserto candidato: (1) ler o pacote em argumento de qualquer chamada, pulando a que `loaded` já acusa (a alternativa C da D2 da `REL-FIX-083`, que derrubava o `REL-FIX-070 AC5` sem o pulo), ou manter declarado; (2) reprovar `ImportTypeNode` com o pacote, ou manter declarado. Nenhum caso existe hoje. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-128 | 0,1 d (palpite, não medido) | os dois reprovam com motivo próprio ou ficam declarados no comentário de limites; `REL-FIX-070 AC5` e `REL-FIX-088` sem afrouxar; zero ocorrências no código de hoje, sem exceção nova; `lint`, `typecheck` e `test` verdes |
```

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Objetivo e valor claros (problema em linguagem simples e no código, `arquivo:linha` conferido em `39552e2`) | OK |
| Relação com o plano e dependência (B-119 concluída, no `main`; fronteira com a B-130 escrita) | OK |
| Arquivos a mudar identificados (um teste e a story); sem variável de ambiente, API nem workflow | OK |
| Referências com seção (linha B-128 do plano, `REL-FIX-083` D3 e `[AUTO-DECISION]`, `REL-FIX-070 AC5`, `REL-FIX-041 AC4`, L10) | OK |
| Autocontida: 29 formas com `tsc`, `eslint` e tipo por forma, 5 formas da linha, 108 arquivos plantados, protótipo contra o real, 20 mutantes, totais do protótipo | OK |
| Casos de borda: literal sozinho (um problema só), pacote duas vezes, chamada em várias linhas, chamada dentro de chamada, `.ts`, `.tsx` e fronteira do Next, `module.require` e `x.require`, tipo `as 'react-error-boundary'`, 2º argumento | OK |
| Teste: vermelho pelo verificador de hoje (AC11), verde no fonte real, legítimos e limites verdes, mutantes mortos **pela regra certa**, falso positivo 0 | OK |
| Sem invenção (Art. IV): afirmações vêm de leitura ou de execução na cópia; o que não executei está em "Não conferido" | OK |
| Comentários de limites: texto exato, cada trecho com teste ou execução (C1 a C7) | OK |
| CodeRabbit | N/A, mesma prática das stories anteriores (CLI só no WSL do dono) |
| Pendências | dez decisões do `@po`; estimativa não medida; os totais 34, 37, 924 e 2455 mudam se outra story entrar antes |

`[AUTO-DECISION]` Regra por acréscimo, sem editar `loaded`, `unwrap`, `loaderCall` nem `isForbiddenBoundaryModule` → motivo: o `REL-FIX-070 AC5` exige um só problema para o literal sozinho; a condição `!isStringLiteralLike(loaded)` mantém a regra de hoje intacta.
`[AUTO-DECISION]` Ler `node.arguments[0]` sem desembrulhar → motivo: o `unwrap` joga fora a anotação de tipo, e `import(v as 'react-error-boundary')` passa nos três hoje (E03).
`[AUTO-DECISION]` Motivo próprio com `conserto:` e sem `FIX_HINT` → motivo: a linha pede "motivo próprio"; o `FIX_HINT` fala de função da lista de erros e engana para o pacote; precedente `NEXT_COMPUTED_KEY_PROBLEM` e `LOADER_PROBLEM`.
`[AUTO-DECISION]` Declarar E04, T1 e T2 como limites e propor linha nova → motivo: não são "dentro de uma expressão no argumento"; E04 reabre a alternativa C da `083`.
`[AUTO-DECISION]` `AC3` fixa os limites como testes que passam → motivo: frase "fica fora" que vira falsa em silêncio foi o que mais custou rodadas de gate.
`[AUTO-DECISION]` Não deduplicar `import(import(PKG))` → motivo: ruído, não burla; mais uma condição e mais um mutante.

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-14 | `@sm` (River) | Rascunho (Draft) do item B-128 a partir da linha do plano e da `REL-FIX-083`: reprodução por execução em cópia de `39552e2` (6 formas da linha, 29 formas irmãs em 87 arquivos reais e 145 fontes de sonda, 21 de controle e limite), alternativas A a E, protótipo da regra recomendada e dos quatro testes (`npm test` 2459/2459, pasta 928, arquivo 38), texto exato dos comentários (L10 editado, L11 novo), 20 mutantes e dez decisões do `@po`. |
