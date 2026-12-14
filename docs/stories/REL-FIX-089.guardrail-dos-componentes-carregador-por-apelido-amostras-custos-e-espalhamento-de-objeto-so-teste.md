# REL-FIX-089 — Guardrail dos componentes: o carregador por apelido (`LOADER_PROBLEM`): as amostras que faltam, o espalhamento de objeto no alvo e os custos do L10 (2) (só teste)

**Status:** Done (2026-12-14; implementada pelo `@dev` em `cbee578`, ver "Dev Agent Record"; antes: Ready, GO 9/10 do `@po`, ver "Validação do `@po`" e "Decisões do `@po`", que prevalecem sobre o Desenho; a isenção `declaresName` do Desenho **não entra**: D3)
**Tipo:** só teste (SDC) · **Data:** 2026-12-14
**Origem:** item **B-130** de `docs/plano-conclusao-2026-12.md:180` (pendências low TEST-RF83-02 a TEST-RF83-05 do gate do `@qa` da `REL-FIX-083`, B-119, com a iteração 2). Story de origem: `docs/stories/REL-FIX-083.guardrail-dos-componentes-chave-computada-no-next-carregador-por-apelido-e-typeof-error-so-teste.md` (Done, mesclada, `1097db7`), com as seções "Decisão do `@po` pós-gate" e "Decisão do `@po` pós-gate, iteração 2" (que mandaram estes quatro itens para a B-130 e exigem o L10 (2) corrigido); gate `docs/qa/gates/REL-FIX-083-guardrail-dos-componentes-chave-computada-no-next-carregador-por-apelido-e-typeof-error-so-teste.yml` (`issues` TEST-RF83-02 a 05, `mutations.proprios_do_qa`). Convivência com a `REL-FIX-088`: ver "Fronteira com a B-128 e a B-139".
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** **0,1 d** (a da linha; palpite, não medido). Baixa prioridade.
**Dependência:** `REL-FIX-083` (B-119, Done) e `REL-FIX-088` (B-128, mesclada: `origin/main` em `e3b035d`). Árvore do levantamento: `origin/main` em `e3b035d`, worktree `wt-b130`, branch `local/b130`.
**Numeração:** `REL-FIX-089` indicada pelo orquestrador; `REL-FIX-086` e `REL-FIX-087` não existem nesta árvore (`docs/stories/` tem `083`, `084`, `085` e `088`).
**Sem banco, sem migration, sem E2E, sem tela, sem código do app (`web/src`), sem `.github/`.** Muda um único arquivo de teste: `web/tests/unit/guardrails/erros-nos-componentes.test.ts`. Nenhum arquivo de `web/src/` entra no diff.
**Como foi conferido:** leitura mais **execução**, tudo em cópia fora da árvore (`git archive HEAD`, `web/node_modules` por link, Node v22.23.5, TypeScript 5.9.3, `next` 16.4.5). Nela: (a) a base (`npm run lint`, `npm run typecheck`, `npm test` da raiz, pasta `guardrails`, arquivo); (b) uma **sonda** (o verificador `errorUseProblems` recortado do arquivo de teste, em cópia) com 51 fontes de hoje e as 25 fontes exatas do protótipo; (c) **plantio como arquivo real** em `src/components/zz/` (51 formas e, depois, as 25 fontes exatas do protótipo), com `tsc --noEmit -p .` e `eslint` da pasta; (d) **execução no Node** do carregador entregue (as formas de atribuição desestruturada, em CommonJS emitido pelo `tsc` com alvo ES2017 e ES2022), e a sintaxe do espalhamento de objeto também no `swc` do `next` 16.4.5; (e) um **protótipo descartável** (regra, quatro testes e L10) rodado com o arquivo, a pasta `guardrails` e `lint`, `typecheck` e `npm test` da raiz, mais um protótipo **alternativo** (restringir ao receptor `module`) só na sonda; (f) **mutantes**, um por vez, na base (14) e no protótipo (27); (g) varredura de 427 arquivos reais com o verificador da base e o do protótipo. Nada foi aplicado na árvore além desta story. Evidências (scripts, saídas, `proto4.diff`) em `/tmp/claude-0/s/033409223554/scratchpad/sm-b130/`.

## Problema

### Em linguagem simples (para o dono)

O site tem uma regra de proteção: **a mensagem técnica de um erro nunca pode aparecer na tela do usuário nem no log**. Parte dessa proteção é proibir uma biblioteca de tela de erro (`react-error-boundary`). Para o proibido não entrar pela porta dos fundos, o teste também vigia **o "carregador"**, a peça do Node chamada `require`, que carrega qualquer módulo pelo nome: quem pega o carregador emprestado com outro nome (`const req = require`, `const { require: r } = module`) consegue carregar a biblioteca sem escrever a chamada que o teste conhece. A `REL-FIX-083` ensinou o teste a reconhecer esses apelidos.

Esta story fecha o que sobrou, em três frentes. Pense numa portaria que barra quem usa um crachá com o nome `require`:

1. **Faltam fotos no álbum de teste.** Em várias situações a portaria já barra o crachá e nenhum teste confere. Se alguém afrouxar a regra, nada fica vermelho. Exemplo: `const { 'require': r } = module` (o mesmo crachá com o nome entre aspas) é barrado hoje, mas se a regra passar a ver só nomes sem aspas, o teste continua verde. Medido: 14 trocas da regra deixam o arquivo inteiro de testes verde (41 de 41).
2. **A portaria barra gente honesta.** Um formulário com um campo chamado `require` (`function Field({ require: isRequired })`), uma interface com um método `require(campo)` ou uma lista de opções com um item `require` são barrados sem motivo; hoje isso está só declarado como "custo" num comentário. O `@sm` propôs deixar passar três deles (assinatura de método, acessor, membro de enum); o `@po` mediu que cada um desses três, liberado, deixa passar uma forma que entrega o carregador por um apelido de `module` (ver "Validação do `@po`"). Por isso os seis custos **seguem barrados**, agora com teste e com o motivo escrito no comentário (decisão D3 do `@po`).
3. **Uma forma rara passa.** `({ ...{ require: r } } = module)` (espalhar um objeto dentro de outro) passa no teste. Hoje não entrega o carregador (o Node recusa a sintaxe ou devolve vazio), mas é uma porta aberta que só fica fechada por acidente de ferramenta, e o comentário de limites diz "espalhamento" sem dizer qual.

**Hoje nenhum arquivo do site faz nada disto** (0 ocorrência na varredura real); o risco é de uma mudança futura, e o de um teste que não vê uma regressão da própria regra.

### No código (conferido em `e3b035d`)

Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (1869 linhas, **38** `test(` de topo):

| Peça | Linhas | O que importa aqui |
|---|---|---|
| `LOADER_PROBLEM` | `:171` | motivo (sem `conserto:`): `carregador de módulo por apelido: require ou module.require fora de chamada direta, createRequire ou argumento espalhado (L10)` |
| bloco do carregador | `:458-489` | laço de `:477` a `:489`; `directCallee` `:460`; `loaderBad` `:466` (linha do nó que reprova, `lineOf`); `assignmentTarget` `:468-475` |
| (i) `require` fora de nome e de chamada direta | `:478-479` | `named` = identificador ou literal de texto; `isNamePosition` não cobre assinatura de método, acessor nem membro de enum |
| (ii) `createRequire` | `:480` | em qualquer posição |
| (iii) `.require` como valor com receptor `module` | `:481-484` | `receiver.text === 'module'` |
| desestruturação em declaração | `:485` | `BindingElement` com `staticName(node.propertyName) === 'require'`: **não olha o objeto de onde vem** |
| desestruturação em atribuição | `:486-487` | `PropertyAssignment` com `assignmentTarget`; sobe por parênteses, array, `SpreadElement`, objeto aninhado, **não** por `SpreadAssignment` |
| espalhamento em `require`/`import` | `:488` | `loaderCall(unwrap(node.expression))` e argumento espalhado |
| L10 (comentário de limites) | `:17` | uma linha só; o item (2) lista os custos e termina em "(reduzir esses custos é a B-130)" |
| `RF83_LEGIT` | `:1637-1664` | R-L15 a R-L18; `rf83Legit` `:1665`, `rf83Head` `:1667` |
| `REL-FIX-083 AC2` | `:1695-1740` | 32 amostras acusadas, a linha só em "linha do apelido" (`:1737-1738`) |
| `REL-FIX-083 AC4` | `:1753-1764` | exige 13 termos no trecho do L10 em diante (inclui `B-128` e `atribuição`) |
| `REL-FIX-088 AC4` | `:1858-1869` | lê o trecho do L10 até o L11 e exige `não fica mais fora`, `LOADER_ARGUMENT_PROBLEM` e `L11` |

Testes existentes que **não podem mudar** e que limitam o desenho: `REL-FIX-083 AC1` a `AC4`, `REL-FIX-088 AC1` a `AC4`, R-L9, R-L10 e R-L17 (`{ require: 1 }.require`, `p = { require: false }`), `REL-FIX-070 AC5`.

## Estado de hoje, medido (base `e3b035d`)

- **Contagens:** arquivo **38** `test(` (`grep -c '^test('`); arquivo mais `guardrails-sem-import` **41/41**; pasta `web/tests/unit/guardrails/*.test.ts` **928/928**; `npm test` da raiz **2459/2459**, "Piso de cobertura: OK."; `npm run lint` e `npm run typecheck` **0** e **0** (cópia de `HEAD`).
- **Código real:** `REL-FIX-027 AC8/AC10` verde (119 arquivos de `src/components`, `src/hooks` e `src/app` sem `api`); o carregador aparece em `web/src` só em `src/lib/lab/export-xlsx.ts:121` (`require('adm-zip')`, fora do alcance, L7); nenhuma propriedade, ligação, método, acessor ou membro de enum chamado `require` nos três diretórios do alcance. Varredura com o verificador da base e o do protótipo em **427** arquivos `.ts/.tsx` de `src` (248) e `tests` (179): a saída é **idêntica**, arquivo a arquivo, fora do próprio arquivo de teste do guardrail (114 problemas iguais: 54 em `src/app/api`, 8 em `src/lib` e 52 em `tests/`, tudo fora do alcance); dentro do alcance do guardrail, **0**.

## Reprodução, por item da linha B-130 (execução em cópia de `e3b035d`)

Legenda: "base" e "protótipo" são os problemas que o verificador dá à fonte; `tsc` e `eslint` são do plantio como arquivo real (`src/components/zz/`, `tsc --noEmit -p .` e `eslint` da pasta); "Node" é a execução do JavaScript emitido pelo `tsc` em CommonJS (alvo ES2017 e ES2022) com `'react-error-boundary'` trocado por `'node:path'`: "entregue" = o carregador rodou e devolveu o módulo.

### (1) TEST-RF83-02: três mutantes vivos por falta de amostra (o código está certo hoje)

| Forma (fonte) | base | `tsc` | `eslint` | Node | O que prova |
|---|---|---|---|---|---|
| `const { 'require': r } = module` e `r('react-error-boundary')` | 1 | 0 | 0 | entregue | Y1 (chave de texto) |
| `module.require(...['./x'])` | 1 | 0 | 0 | não executada | Y2 (espalhamento em `module.require`); com o pacote no lugar de `'./x'` a base dá 2 problemas (o da 088 também), por isso a amostra usa `'./x'` |
| `export const a = [\n  1,\n  require,\n]` | 1, na linha 3 | 0 | 0 | não executada | Y5a (linha do pai: a do `[` é a 1) |
| `export const a = {\n  load:\n    module.require,\n}` | 1, na linha 3 | 0 | 0 | não executada | Y5b (a do pai `load:` é a 2) |
| `const {\n  require: r,\n} = module` | 1, na linha 2 | 0 | 0 | não executada | Y5c (a do padrão `{` é a 1) |
| `const { require } = module` e `require('./x')` | 1 | 0 | 0 | **Node recusa** (`SyntaxError: Identifier 'require' has already been declared`, o invólucro CommonJS já declara `require`) | amostra de texto de "falha fechado", usada para o mutante N6 (ver D3) |

Mutantes na **base** (arquivo mais `guardrails-sem-import`, 41 testes; um por vez; `mutants.py`): Y1 "desestruturação só com chave identificador", Y2 "espalhamento só com `require` identificador", Y5a, Y5b e Y5c "linha do nó pai" em `:479`, `:483` e `:485`: **vivos 0/41**, os cinco. O `AC2` da `083` tem 32 amostras e nenhuma delas os mata.

### (2) TEST-RF83-03: o `LOADER_PROBLEM` reprova formas legítimas; faltam casos legítimos

| Forma | base | protótipo | `tsc` | `eslint` |
|---|---|---|---|---|
| `function Field({ require: isRequired }: { require: boolean })` | 1 | 1 | 0 | 0 |
| `const { require: r } = rules` | 1 | 1 | 0 | 0 |
| `({ require: r } = rules)` | 1 | 1 | 0 | 0 |
| `const { require } = props` e um uso `require` | 2 | 2 | 0 | 0 |
| `interface Regras { require(campo: string): boolean }` | 1 | **0** | 0 | 0 |
| `get require()` e `set require(v)` em classe | 1 cada | **0** | 0 | 0 |
| `enum Regra { require = 1 }` | 1 | **0** | 0 | 0 |
| `{ 'require': true }` (legítimo, sem teste) | 0 | 0 | 0 | 0 |
| `submodule.require` como valor (legítimo, sem teste) | 0 | 0 | 0 | 0 |
| `{ require() {} }`, `class { require() {} }`, `type T = { require: boolean }`, `class { require = true }` | 0 | 0 | 0 | 0 |

(Nota do `@po`: a coluna "protótipo" é a do `@sm`. No desenho do `@po` as quatro linhas com **0** em negrito seguem **1**, como na base: a isenção não entra, D3.)

Mutantes na base: Y8 "literal de texto `require` acusado também em posição de nome" e Y13 "receptor `module` por texto contido (`includes`)": **vivos 0/41**.

**Por que o conserto candidato da linha não fecha o item.** A linha propõe restringir a desestruturação ao receptor `module` sem reabrir as formas sem receptor direto. Medido num protótipo **alternativo** só na sonda (declaração com inicializador que não é `module`, e atribuição com objeto à esquerda de `=`, isentas):

| Forma | base | receptor |
|---|---|---|
| `const { require: r } = rules` | 1 | **0** |
| `({ require: r } = rules)` | 1 | **0** |
| `const { require } = props` e um uso `require` | 2 | 1 (o uso do nome continua reprovando) |
| `function Field({ require: isRequired })` (o primeiro exemplo da linha) | 1 | 1 (parâmetro: sem receptor) |
| `[module].map(({ require: r }) => r(pkg))` | 1 | 1 |
| `function f({ require: r }) { return r(pkg) }; f(module)` | 1 | 1 |
| **`const m = module; const { require: r } = m`** | 1 | **0 (reaberta)** |

A última forma entrega o carregador no Node (ES2017 e ES2022, medido) e a linha não a cita. O `.require` como valor com outro receptor já passa hoje por desenho (`const m = module; const load = m.require` entrega o carregador e passa; limite declarado no L10 desde a `083`), mas a desestruturação hoje é mais estrita, e a restrição por receptor a igualaria ao limite, abrindo uma porta que hoje está fechada. `catch ({ require: r })` não é reaberta por isso: já é reprovada por outra regra ("catch com desestruturação"), medido.

### (3) TEST-RF83-04: a regra da atribuição desestruturada só tem amostras de objeto imediato

| Forma | base | `tsc` | `eslint` | Node (ES2017 / ES2022) |
|---|---|---|---|---|
| `[{ require: box.r }] = [module]` | 1 | 0 | 0 | entregue / entregue |
| `for ([{ require: box.r }] of [[module]])` | 1 | 0 | 0 | entregue / entregue |
| `[...[{ require: box.r }]] = [module]` | 1 | 0 | 0 | entregue / entregue |
| `({ a: { require: box.r } } = { a: module })` | 1 | 0 | 0 | entregue / entregue |
| objeto alvo em várias linhas (a propriedade na linha 5, o `({` na 4) | 1, na linha 5 | 0 | 0 | entregue / entregue |
| `[{ require: box.r } = module] = []` (valor padrão) | 1 | 0 | 0 | entregue / entregue |
| `for (x of [{ require: 11 }])` e `for (k in { require: 12 })` (legítimo, sem teste) | 0 | 0 | 0 | não executada |
| `({ require: true }) instanceof Object` (legítimo, sem teste) | 0 | 0 | 0 | não executada |

(`box.r` é o destino por membro de objeto: com `let r` o `eslint` dá `prefer-const`.) Mutantes na base, todos **vivos 0/41**: Z7 "subida sem array", Z8 "sem espalhamento de array", Z9 "sem objeto aninhado", Z11 "`for-of` e `for-in` em qualquer parte do laço", Z12 "qualquer operador binário no lugar de `=`", Z13 "linha do objeto em vez da propriedade", Z15 "sem subida nenhuma".

### (4) TEST-RF83-05: o espalhamento de objeto no alvo

| Forma | base | `tsc` | `eslint` | Node ES2017 | Node ES2022 | `swc` do `next` |
|---|---|---|---|---|---|---|
| `({ ...{ require: box.r } } = module)` | **0** | 0 | 0 | roda, `box.r` fica `undefined` (o `__rest` não copia `require`) | `SyntaxError: ... must be followed by an assignable reference in assignment contexts` | recusa nos alvos `es2017` e `es2022` (`Cannot assign to this`) |
| `for ({ ...{ require: box.r } } of [module])` | **0** | 0 | 0 | roda, `undefined` | `SyntaxError` | não medido |
| `const o = { ...{ require: 1 } }` e `p = { ...{ require: 1 } }` (legítimos) | 0 | 0 | 0 | não executada | não executada | não medido |

Confirma a linha: sem efeito hoje. **Novo:** o `swc` do `next` 16.4.5 recusa a sintaxe (o `build` quebraria antes de entregar nada); o **Turbopack** e o `next build` **não** foram rodados.

### Divergências entre a linha B-130 do plano e o código de hoje

1. "medidas em cópias de `d90959a` e `2144113` (base `7db5ecb`)": `d90959a` e `2144113` **não existem** nesta árvore (`git cat-file`: nome inválido); `7db5ecb` existe. Medi tudo em `e3b035d`.
2. "Vem depois da B-128 (`REL-FIX-088`), em story separada: as duas editam a mesma linha física do L10 (`:17`); quem rebasear mantém as duas edições": a B-128 **já está no `main`** (`e3b035d`) e o L10 já traz o fragmento dela ("não fica mais fora: reprova com LOADER_ARGUMENT_PROBLEM (L11, B-128)"). Não há mais rebase com a `088`; a regra "não devolver ao L10 o pacote em expressão" segue valendo e esta story a cumpre (o fragmento fica como está). A colisão que sobra é com a **B-139**, só no fim do arquivo (ver "Fronteira").
3. "(1) ... linha do nó pai": o mutante é mais de um: o `loaderBad(node)` aparece em seis pontos (`:479`, `:480`, `:483`, `:485`, `:487`, `:488`); medi quatro (Y5a, Y5b, Y5c e Z13, este do item (3)), todos vivos na base; `:480` e `:488` não medi.
4. "(2) ... assinatura de método `require` em interface, `get require()` em classe e membro de enum `require`": confirmado; acréscimo: `set require(v)` também reprova; e `const { require } = props` dá **2** problemas (a ligação e cada uso do nome).
5. "(2) conserto: restringir a desestruturação ... ao receptor `module` ... sem reabrir ... (`catch ({ require: r })`, `[module].map(({ require: r }) => …)`, `for ({ require: r } of [module])`)": (a) `catch ({ require: r })` já é reprovada por **outra** regra; (b) a restrição por receptor identificado **reabre** `const m = module; const { require: r } = m`, que entrega o carregador (a linha não a cita); (c) **não resolve** o primeiro exemplo da própria linha (`function Field({ require: isRequired })`: parâmetro, sem receptor) nem `const { require } = props` (o uso do nome continua reprovando). Medido no protótipo "receptor" (tabela acima).
6. "(3) ... todos com `typecheck` e `lint` verdes e o carregador entregue no Node": confirmado para as quatro formas e para a de várias linhas e a de valor padrão (6 de 6 entregues em ES2017 e ES2022).
7. "(4) ... SWC e Turbopack não conferidos": o `swc` do `next` 16.4.5 foi conferido agora e **recusa** a sintaxe; o Turbopack segue não conferido.
8. "dois vivos só de falso positivo sem legítimo (`for-of` aceito em qualquer parte do laço, qualquer operador binário no lugar do `=`)": confirmado (Z11, Z12, 0/41).
9. "Nenhum caso existe hoje": confirmado (varredura real 0; 427 arquivos com saída idêntica entre base e protótipo fora do próprio arquivo de teste).
10. "as amostras ... entram no `REL-FIX-083 AC2`": o `AC2` da `083` já é um teste de 32 amostras e o `RF83_LEGIT` é compartilhado por três testes; o desenho recomendado põe as amostras em **testes novos** (decisão 1), sem editar a `083`. A linha admite as duas formas no critério ("em qualquer caso ...").
11. "(1)... espalhamento só em `require` identificador (deixa passar `module.require(...[...])`)": com o pacote no argumento a `088` já acusa (2 problemas), então a amostra do `AC1` usa `'./x'` para que só o `LOADER_PROBLEM` a acuse.
12. Os totais da base mudaram desde a linha (2444 → **2459**; arquivo 34 → **38**; pasta 919 → **928**): a conta desta story é "base mais 4".

## Valor

O guardrail é a única barreira automática contra o motivo de um erro aparecer na tela do veterinário ou do tutor (invariante 7), e o `LOADER_PROBLEM` é o que impede o pacote proibido de entrar por um carregador com outro nome. A `REL-FIX-083` o criou com o código certo e testes que não fixam a metade das suas decisões: uma regressão da própria regra passa em silêncio (14 trocas vivas na base). Fechar custa uma linha de regra, quatro testes e duas trocas de texto no L10, com falso positivo **0** no código real (saída da varredura de 426 arquivos idêntica à de hoje) e uma frase de custos que passa a dizer por que eles ficam (hoje diz "reduzir esses custos é a B-130"). (Texto do `@po`, decisão D3.)

## Desenho (proposta do `@sm`; "Decisões do `@po`", quando houver, prevalecem)

Princípios: **falhar fechado** (nenhuma forma que entrega o carregador passa a passar); **por acréscimo** (nenhum teste de hoje é editado; a única linha existente que muda é o L10, `:17`); **a regra mais simples**; cada frase do L10 com teste ou execução; amostras como **texto** (o arquivo não pode ter `require(` nem `createRequire(` como código: `guardrails-sem-import.test.ts:38`).

### D1: onde entram as amostras

| Alternativa | Prós | Contras | Medido |
|---|---|---|---|
| **A. Testes novos `REL-FIX-089 AC1` a `AC4` no fim do arquivo (recomendada)** | diff só de linhas `+` (salvo o L10); a `REL-FIX-083` segue sem edição; cada mutante cai com rótulo `REL-FIX-089 …` | contraria a letra da linha ("entram no `AC2`"); +4 testes de topo | protótipo: arquivo 38 → 42; `+72 -1` |
| B. Dentro do `REL-FIX-083 AC2` e do `RF83_LEGIT` (R-L17) | segue a linha; totais não mudam (só o `AC4` do L10 é teste novo: +1) | edita o corpo de dois testes da `083` e a tabela que três testes leem (as novas amostras legítimas passam a valer também no `AC2` da `083` e no `AC2` da `088`); o `AC2` da `083` cresce de 32 para 41 amostras | não prototipada (por leitura) |

### D2: a regra para o espalhamento de objeto (item 4)

| Alternativa | Prós | Contras | Medido |
|---|---|---|---|
| **A. Subir também por `SpreadAssignment` (recomendada)** | uma linha; o "espalhamento" do L10 passa a ser verdade para array e objeto; não depende de ferramenta (Node, `tsc`, `swc`, Turbopack) recusar a sintaxe | nenhum custo medido | protótipo: `({ ...{ require: box.r } } = module)` e a de `for` acusadas (0 → 1); `const o = { ...{ require: 1 } }` e `p = { ...{ require: 1 } }` limpos; 0 achado no real; mutante S1 morto |
| B. Dizer "espalhamento de array" no L10 e declarar o de objeto fora | zero código | deixa a forma passar; depende do `swc`/Turbopack recusarem; precisa de amostra "passa" fixando uma forma que parece burla | não prototipada |

### D3: os custos do item (2)

| Alternativa | Prós | Contras | Medido |
|---|---|---|---|
| **A. Reduzir só o que é declaração de nome e declarar o resto (recomendada)** | três dos seis custos somem (assinatura de método, acessor `get`/`set`, membro de enum) sem abrir nada: o nome declarado nunca lê o carregador; os três que ficam (desestruturar `require` de qualquer objeto em declaração e em atribuição, ligação chamada `require`) viram teste que "reprova" e frase com o motivo | exige uma função local (`declaresName`) e uma linha com `continue`; os três custos que ficam seguem reprovando código honesto | protótipo: l6 de 4 problemas (base) para 0; c1 a c5 seguem acusados; N0 a N4 e N6 mortos |
| B. Só declarar (sem mudar a regra) | zero código de regra | o L10 teria de dizer só o que já diz, sem a remissão "B-130" que fica obsoleta; as seis formas honestas seguem barradas | não prototipada |
| C. Restringir a desestruturação ao receptor `module` (a da linha) | `const { require: r } = rules` e `({ require: r } = rules)` passam | **reabre** `const m = module; const { require: r } = m`, que entrega o carregador; não resolve `function Field({ require: isRequired })` nem `const { require } = props`; mais código | protótipo na sonda: B2 e B3 passam; o alias passa (1 → 0) |

A `declaresName` é **local** ao bloco do carregador (não altera `isNamePosition`, que `AC22` e a leitura das variáveis de erro compartilham). A linha com `continue` não pula nenhuma outra regra do mesmo nó: as seguintes olham `BindingElement`, `PropertyAssignment`, acessos e chamadas, nunca o identificador ou o literal de texto `require`, e `createRequire` exige `named === 'createRequire'` (leitura do bloco).

**Nota do `@po`:** a D3 escolhida é a **B** (só declarar), não a A; a D2 é a A; a D1 é a A. Ver "Decisões do `@po`".

### Protótipo do `@sm` (substituído pelo do `@po`; as fontes exatas valem só as de "Textos exatos e regra de parada do gate")

Três acréscimos (só linhas `+`): a função local `declaresName`, a linha do `SpreadAssignment` em `assignmentTarget` e a linha `continue` no laço do carregador. **Superado:** a `declaresName` e o `continue` não entram (D3 do `@po`).

**Medido no protótipo do `@sm`** (cópia `git archive` de `e3b035d`, diff `proto4.diff`): arquivo 38 → **42** `test(`; arquivo mais `guardrails-sem-import` **45/45**; pasta `guardrails` **932/932**; `npm test` da raiz **2463/2463**, 0 fail, 0 skipped, 0 todo, "Piso de cobertura: OK."; `npm run lint` **0**; `npm run typecheck` **0**; diff do arquivo de teste **+72 -1** (a linha `-` é o L10); vermelho (sem as três linhas de regra e sem a troca do L10): **42/45**, caem `AC1`, `AC3` e `AC4`; as 25 fontes exatas dos testes plantadas como arquivo real: `tsc` 0 e `eslint` 0; 0 caractere invisível no arquivo de teste do protótipo.

## Fronteira com a B-128 e a B-139

A **B-128** (`REL-FIX-088`) já está no `main`: o L10 tem o fragmento "não fica mais fora: reprova com LOADER_ARGUMENT_PROBLEM (L11, B-128)", que **fica como está** (`REL-FIX-088 AC4` e `REL-FIX-083 AC4` o exigem). A **B-139** (`docs/plano-conclusao-2026-12.md:189`; story separada, depois da `088`) mexe em `loaded` e `moduleSpec` (`:357-372`), nas constantes `LOADER_ARGUMENT_*`, no L11 (`:18`), no `AC1` e `AC3` da `088`, e acrescenta amostras (itens 5 e 7).

| | B-130 (esta) | B-139 |
|---|---|---|
| Regra | bloco do carregador (`:458-489`): uma linha (`SpreadAssignment` em `assignmentTarget`) | `loaded`/`moduleSpec` |
| Comentário | L10 (`:17`), dois trechos do item (2) | L11 (`:18`) |
| Testes | `REL-FIX-089 AC1` a `AC4`, no fim do arquivo | amostras no `AC1`/`AC3` da `088` e testes novos, no fim do arquivo |
| **Sobreposição** | só o **fim do arquivo**: as duas acrescentam testes depois do `REL-FIX-088 AC4` (`:1869`): conflito textual simples, resolvido mantendo os dois blocos | idem |

Regras de convivência: (1) a `089` não mexe no L11 nem na linha do L10 que cita a `088`; (2) a B-139 não mexe no item (2) do L10 nem no bloco do carregador; (3) quem entrar depois refaz a base ("base mais N") e mantém os dois blocos de testes; (4) `REL-FIX-083 AC4` segue exigindo `B-128` no trecho do L10 em diante: o L10 o mantém.

## Critérios de Aceitação

(Reescritos pelo `@po` segundo as "Decisões do `@po`"; as fontes são as do bloco T3 de "Textos exatos e regra de parada do gate", letra a letra.)

Todos em `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (e na story). Amostras sintéticas, sem PII, como **texto**. Constantes e funções existentes usadas: `RF41_MODULE = 'src/components/x/reexporta.ts'` (`:1279`), `assertAccused` (`:1283`), `assertClean` (`:1290`), `rf83Head` (`:1667`), `read`, `errorUseProblems`, `LOADER_PROBLEM` (`:171`).

1. **AC1 (acusadas).** O teste `REL-FIX-089 AC1` acusa com `LOADER_PROBLEM` (`assertAccused`) as **12 fontes**: `1a` `const { 'require': r } = module`; `1b` `module.require(...['./x'])`; `1c` `const { require } = module`; `1d` `get require()` que devolve o apelido de `module`; `1e` `interface Loader { require(id: string): unknown }` que tipa o apelido de `module`; `3a` `[{ require: box.r }] = [module]`; `3b` `for ([{ require: box.r }] of [[module]])`; `3c` `[...[{ require: box.r }]] = [module]`; `3d` `({ a: { require: box.r } } = { a: module })`; `4a` `({ ...{ require: box.r } } = module)`; `4b` `for ({ ...{ require: box.r } } of [module])`; `4c` `[{ ...{ ...{ require: box.r } } }] = [module]`. **Hoje 9 de 12** (faltam `4a`, `4b` e `4c`); com a regra, 12 de 12. `1d` e `1e` entregam o carregador no Node e passam em `tsc` e `eslint` (medido); hoje só o nome `require` do acessor ou da assinatura as acusa.
2. **AC2 (linha do nó que reprova, os seis pontos de `loaderBad`).** O teste `REL-FIX-089 AC2` confere, por `rf83Head`, exatamente: `[N]` com `N` = **3** para `require` em linha própria num array; **1 e 4** para `declare const createRequire: unknown` seguido de `createRequire` em linha própria num array; **3** para `module.require` em linha própria; **3** para `module.require(...['./x'])` em linha própria num array; **2** para o elemento `require: r` da desestruturação em linha própria; **5** para a propriedade do objeto alvo em linha própria. Hoje e depois: igual (o código está certo; o teste é o que falta).
3. **AC3 (o que passa e os custos que ficam).** O teste `REL-FIX-089 AC3` passa em `assertClean` as 6 fontes **l1** `{ 'require': true }`, **l2** `submodule.require` como valor, **l3** `for (x of [{ require: 11 }])` e `for (k in { require: 12 })`, **l4** `({ require: true }) instanceof Object`, **l5** `p = { ...{ require: 1 } }` e `const o = { ...{ require: 1 }, p }`, **l6** método e propriedade chamados `require` (objeto, classe e tipo), e acusa por `LOADER_PROBLEM` os 9 custos **c1** `function Field({ require: isRequired })`, **c2** `const { require: r } = rules`, **c3** `({ require: r } = rules)`, **c4** `const { require } = props`, **c5** `const m = module; const { require: r } = m`, **c6** `interface Regras { require(campo: string): boolean }`, **c7** `get require()`, **c8** `set require(v)`, **c9** `enum Nivel { require = 1 }`. Hoje e depois: 6 de 6 limpas, 9 de 9 acusadas.
4. **AC4 (comentário de limites).** O teste `REL-FIX-089 AC4` lê o próprio arquivo, toma o trecho do L10 até o L11 e exige: não contém `reduzir esses custos é a B-130`; cada um destes 6 trechos aparece **exatamente uma vez**: `espalhamento de array ou de objeto`, `const m = module; const { require: r } = m`, `set require(v)`, `get require() que o devolve`, `REL-FIX-089`, `B-130` (contagem, não presença). O texto é o do T1.
5. **AC5 (mensagem de falha).** O `LOADER_PROBLEM` **não muda** (mesma constante, mesmo texto, sem `conserto:`): o `REL-FIX-083 AC2` corta no primeiro `;` e compara por igualdade. As mensagens novas de falha estão em T4.
6. **AC6 (totais só crescendo).** `grep -c '^test('` de **38** para **42**; arquivo mais `guardrails-sem-import` de **41** para **45**; pasta `guardrails` de **928** para **932**; `npm test` de **2459** para **2463** ("2459 + 4"). Se o `main` andar antes, medir de novo a base: "base mais 4".
7. **AC7 (nada removido, pulado nem afrouxado).** `git diff -U0 origin/main -- web/tests/unit/guardrails/erros-nos-componentes.test.ts` mostra só linhas `+`, **exceto uma**: o L10 (`:17`), trocado só nos dois trechos do T1; nenhum `skip`, `todo` ou `only`; os 38 testes de hoje seguem, mesmos nomes, mesma ordem e mesmas asserções; `RF83_LEGIT`, `assertAccused`, `assertClean`, `rf83Head`, `isNamePosition`, `directCallee`, `loaderBad`, `LOADER_PROBLEM`, o comentário de `assignmentTarget` e os testes da `027`, `041`, `070`, `083` e `088` sem edição. **Nenhuma isenção nova** no laço do carregador (nenhum `continue` nem condição que deixe de acusar uma forma que o `main` acusa). Medido no protótipo do `@po`: `+78 -1`.
8. **AC8 (regra da casa).** `guardrails-sem-import.test.ts` verde sem edição (as amostras são texto); imports do arquivo seguem só `node:assert/strict`, `node:fs`, `node:path`, `node:test` e `typescript`; cabeçalho `:1-5` intacto.
9. **AC9 (falso positivo zero, sem exceção).** `REL-FIX-027 AC8/AC10` verde, sem lista de exceção, mínimo ou âncora nova ou mexida; nos 426 arquivos `.ts/.tsx` de `src` e `tests` (fora o próprio arquivo de teste) a saída do verificador é **idêntica** à da base (medido pelo `@po`: 114 problemas iguais, 0 no alcance).
10. **AC10 (cada forma cai pela regra certa, medido).** Cada mutante da tabela "Mutantes que `@dev` e `@qa` devem matar", aplicado **um por vez** em cópia `git archive HEAD` do repositório inteiro, deixa vermelho ao menos o teste `REL-FIX-089` indicado (outro teste `REL-FIX-089` pode cair junto; nenhum teste fora da `089` cai), com a mensagem da regra (`não acusado por "carregador de módulo por apelido…"`, o rótulo da asserção ou da amostra, ou `L10 (2) sem "…"`), e **não** com "trecho não encontrado". O `@dev` registra `falhou/total` e o teste que caiu.
11. **AC11 (vermelho antes do verde).** Com o verificador de hoje e o bloco T3, **sem** a linha do `SpreadAssignment` e **sem** a troca do L10: caem `AC1` (em `4a`) e `AC4` (`L10 (2) ainda manda reduzir os custos na B-130`); `AC2` e `AC3` ficam verdes **por desenho** (o código já acerta a linha e os custos; o vermelho deles são os mutantes). Medido pelo `@po`: 43 de 45 passam, 2 caem. O `@dev` registra.
12. **AC12 (nada fora do arquivo de teste).** `git diff --stat origin/main` mostra só o arquivo de teste e esta story (e, no fim, o gate do `@qa` e o plano, do orquestrador). Nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/` nem em outro teste.
13. **AC13 (sem caractere invisível literal).** Nenhum dos dois arquivos tocados tem caractere de categoria Unicode `Cf`, `Zs` fora de U+0020, `Zl`, `Zp` nem CR (varredura por script Python; o `REL-FIX-027 AC24 (b)` já vigia o arquivo de teste).
14. **AC14 (gate de saída).** Da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK." na saída; `git status --porcelain` limpo ao fim.

## Textos exatos e regra de parada do gate

(Do `@po`; substitui a proposta do `@sm`.) Toda frase abaixo foi conferida no protótipo do `@po` (cópia `git archive` de `HEAD` com o diff `po.diff` em `/tmp/claude-0/s/033409223554/scratchpad/po-b130/`: arquivo mais `guardrails-sem-import` 45/45, pasta 932/932, `npm test` 2463/2463 com "Piso de cobertura: OK.", `lint` 0, `typecheck` 0). O `@dev` escreve **letra a letra**; se a estrutura do código mudar, a frase muda junto e o `@po` é consultado antes do gate.

**T1. L10 (`:17`), a única linha existente que muda.** Duas trocas (cada "De" aparece **uma vez** na linha; o resto fica, inclusive o trecho da B-128):

| # | De | Para |
|---|---|---|
| T1.1 | `subindo parênteses, array, espalhamento e objetos aninhados)` | `subindo parênteses, array, espalhamento de array ou de objeto e objetos aninhados)` |
| T1.2 | `(function Field({ require: isRequired })), ligação chamada require (const { require } = props) e o nome require em assinatura de método, acessor (get require()) e membro de enum (reduzir esses custos é a B-130); ampliar` | `(function Field({ require: isRequired }), const { require: r } = rules), a ligação chamada require (const { require } = props) e o nome require em assinatura de método, acessor (get require(), set require(v)) e membro de enum, porque a regra não lê de onde vem o valor: ler só module deixaria passar const m = module; const { require: r } = m, e isentar o nome em assinatura de método, acessor ou membro de enum deixaria passar uma forma que entrega o carregador pelo apelido de module (get require() que o devolve) (REL-FIX-089, B-130); ampliar` |

| Trecho do L10 | Sustentado por |
|---|---|
| "espalhamento de array ou de objeto" | `AC1` 3c (array), 4a, 4b, 4c (objeto, também aninhado em array); `AC3` l5 (o espalhamento fora do alvo passa); S1, Z8, X1; sonda: espalhamento aninhado e dentro de array acusados (0 → 1) |
| "(function Field({ require: isRequired }), const { require: r } = rules)" | `AC3` c1, c2, c3 |
| "a ligação chamada require (const { require } = props)" | `AC3` c4 |
| "o nome require em assinatura de método, acessor (get require(), set require(v)) e membro de enum" | `AC3` c6 a c9; K1 a K5; X3 |
| "porque a regra não lê de onde vem o valor" | leitura (`:485` só olha `propertyName`; `:478-479` só o nó do nome) |
| "ler só module deixaria passar const m = module; const { require: r } = m" | `AC3` c5 (acusada hoje); sonda com a restrição ao receptor (`vrecv.ts`): c5 1 → 0, `const { require: r } = rules` 1 → 0, `= module` segue 1; Node entrega c5 em ES2017 e ES2022; X2, X8 |
| "isentar o nome em assinatura de método, acessor ou membro de enum deixaria passar uma forma que entrega o carregador pelo apelido de module" | sonda com o protótipo do `@sm` (isenção ligada): `get require()` (classe e objeto literal), `set require(v)`, membro de enum com inicializador computado e assinatura de método que tipa o apelido, cada um 1 → 0; as cinco entregam `node:path` no Node (ES2017 e ES2022) e passam em `tsc` e `eslint` plantadas; `AC1` 1d, 1e; K1 a K5 |
| "(get require() que o devolve)" | `AC1` 1d; X4 |
| "(REL-FIX-089, B-130)" | `AC4`; X5, X6, X7 |
| as frases do item (2) que não mudam | sem mudança de regra fora do `SpreadAssignment`; sonda de 38 formas idêntica à base salvo as quatro de espalhamento de objeto no alvo (0 → 1) |

**T2. Regra.** Uma linha `+` em `assignmentTarget`, entre a do `SpreadElement` e a do objeto literal, **sem comentário novo** (o JSDoc de `assignmentTarget`, "subindo parênteses, array, espalhamento e objetos aninhados", fica como está e passa a valer para os dois espalhamentos):

```ts
      || ts.isSpreadAssignment(top.parent)
```

Nenhuma outra linha de regra. Sustentação: `AC1` 4a, 4b, 4c; S1.

**T3. Constantes e seção dos testes** (fim do arquivo, depois do `REL-FIX-088 AC4`), letra a letra:

```ts
// ---------------------------------------------------------------------------
// REL-FIX-089 (B-130): carregador por apelido, as amostras que faltavam, o espalhamento de objeto e os custos do L10 (2)
// ---------------------------------------------------------------------------

/** Trechos que o L10 (2) tem de trazer (cada um aparece uma vez no L10). */
const RF89_L10_TERMS = ['espalhamento de array ou de objeto', 'const m = module; const { require: r } = m', 'set require(v)', 'get require() que o devolve', 'REL-FIX-089', 'B-130']
const RF89_PKG = "'react-error-boundary'"
/** Destino das atribuições desestruturadas (membro de objeto, para o prefer-const do lint ficar quieto). */
const RF89_BOX = 'const box: { r?: (id: string) => unknown } = {}\n'
/** Problemas do módulo de teste até o primeiro `;`, da fonte dada (arquivo:linha: motivo). */
const rf89Head = (source: string) => rf83Head(errorUseProblems(RF41_MODULE, source))

test('REL-FIX-089 AC1: o carregador por apelido falha fechado também na chave de texto, no espalhamento em module.require, no acessor e na assinatura de método que guardam o apelido de module, no array, no aninhado e no espalhamento de objeto', () => {
  assertAccused([
    ["1a const { 'require': r } = module", RF41_MODULE, `const { 'require': r } = module\nexport const m = r(${RF89_PKG})\n`],
    ["1b module.require(...['./x'])", RF41_MODULE, "export const m = module.require(...['./x'])\n"],
    ['1c const { require } = module', RF41_MODULE, "const { require } = module\nexport const m = require('./x')\n"],
    // 1d e 1e entregam o carregador pelo apelido de module (limite do L10 (2)); só o nome require do acessor ou da assinatura as acusa.
    ['1d get require() que devolve o apelido de module', RF41_MODULE,
      `class K { get require() { const m = module; return m.require.bind(m) } }\nconst load = new K().require\nexport const m = load(${RF89_PKG})\n`],
    ['1e interface com require(id) que tipa o apelido de module', RF41_MODULE,
      `interface Loader { require(id: string): unknown }\nconst m = module\nconst o: Loader = { require: m.require.bind(m) }\nconst load = o.require\nexport const x = load(${RF89_PKG})\n`],
    ['3a [{ require: box.r }] = [module]', RF41_MODULE, `${RF89_BOX};[{ require: box.r }] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
    ['3b for ([{ require: box.r }] of [[module]])', RF41_MODULE, `${RF89_BOX}for ([{ require: box.r }] of [[module]]) break\nexport const m = box.r?.(${RF89_PKG})\n`],
    ['3c [...[{ require: box.r }]] = [module]', RF41_MODULE, `${RF89_BOX};[...[{ require: box.r }]] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
    ['3d ({ a: { require: box.r } } = { a: module })', RF41_MODULE, `${RF89_BOX};({ a: { require: box.r } } = { a: module })\nexport const m = box.r?.(${RF89_PKG})\n`],
    ['4a ({ ...{ require: box.r } } = module)', RF41_MODULE, `${RF89_BOX};({ ...{ require: box.r } } = module)\nexport const m = box.r?.(${RF89_PKG})\n`],
    ['4b for ({ ...{ require: box.r } } of [module])', RF41_MODULE, `${RF89_BOX}for ({ ...{ require: box.r } } of [module]) break\nexport const m = box.r?.(${RF89_PKG})\n`],
    ['4c [{ ...{ ...{ require: box.r } } }] = [module]', RF41_MODULE, `${RF89_BOX};[{ ...{ ...{ require: box.r } } }] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
  ], LOADER_PROBLEM)
})

test('REL-FIX-089 AC2: o problema do carregador traz a linha do nó que reprova, não a do pai', () => {
  assert.deepEqual(rf89Head('export const a = [\n  1,\n  require,\n]\n'), [`${RF41_MODULE}:3: ${LOADER_PROBLEM}`], 'require em linha própria')
  assert.deepEqual(rf89Head('export const a = {\n  load:\n    module.require,\n}\n'), [`${RF41_MODULE}:3: ${LOADER_PROBLEM}`], 'module.require em linha própria')
  assert.deepEqual(rf89Head('declare const createRequire: unknown\nexport const a = [\n  1,\n  createRequire,\n]\n'), [`${RF41_MODULE}:1: ${LOADER_PROBLEM}`, `${RF41_MODULE}:4: ${LOADER_PROBLEM}`], 'createRequire em linha própria')
  assert.deepEqual(rf89Head("export const a = [\n  1,\n  module.require(...['./x']),\n]\n"), [`${RF41_MODULE}:3: ${LOADER_PROBLEM}`], 'chamada com argumento espalhado em linha própria')
  assert.deepEqual(rf89Head(`const {\n  require: r,\n} = module\nexport const m = r(${RF89_PKG})\n`), [`${RF41_MODULE}:2: ${LOADER_PROBLEM}`], 'elemento da desestruturação em linha própria')
  assert.deepEqual(rf89Head(`export const a = 1\n\n${RF89_BOX};({\n  require: box.r,\n} = module)\n`), [`${RF41_MODULE}:5: ${LOADER_PROBLEM}`], 'propriedade do objeto alvo em linha própria')
})

test('REL-FIX-089 AC3: o que o carregador por apelido deixa passar, e os custos que seguem declarados no L10 (2)', () => {
  assertClean([
    ["l1 { 'require': true }", RF41_MODULE, "export const o = { 'require': true }\n"],
    ['l2 submodule.require como valor', RF41_MODULE, 'declare const submodule: { require: number }\nexport const v = submodule.require\n'],
    ['l3 for (x of [{ require: 11 }]) e for (k in { require: 12 })', RF41_MODULE,
      "let x: unknown\nfor (x of [{ require: 11 }]) break\nlet k = ''\nfor (k in { require: 12 }) break\nexport const m = [x, k]\n"],
    ['l4 ({ require: true }) instanceof Object', RF41_MODULE, 'export const b = ({ require: true }) instanceof Object\n'],
    ['l5 objeto espalhado fora do alvo de atribuição', RF41_MODULE, 'let p = {}\np = { ...{ require: 1 } }\nexport const o = { ...{ require: 1 }, p }\n'],
    ['l6 método e propriedade chamados require', RF41_MODULE,
      'export const o = { require() { return 1 } }\nexport class C { require() { return 1 } }\nexport class D { require = true }\nexport type T = { require: boolean }\n'],
  ])
  // Custos aceitos (L10 (2)): reprovam, com o motivo do carregador; o objeto de onde vem a propriedade não é lido.
  assertAccused([
    ['c1 function Field({ require: isRequired })', RF41_MODULE, 'export function Field({ require: isRequired }: { require: boolean }) { return isRequired }\n'],
    ['c2 const { require: r } = rules', RF41_MODULE, 'const rules = { require: true }\nconst { require: r } = rules\nexport const m = r\n'],
    ['c3 ({ require: r } = rules)', RF41_MODULE, 'const rules = { require: true }\nlet r = false\n;({ require: r } = rules)\nexport const m = r\n'],
    ['c4 const { require } = props', RF41_MODULE, 'const props = { require: true }\nconst { require } = props\nexport const m = require\n'],
    // O motivo de o receptor não ser lido: com um apelido de module a mesma desestruturação entrega o carregador.
    ['c5 const m = module; const { require: r } = m', RF41_MODULE, `const m = module\nconst { require: r } = m\nexport const x = r(${RF89_PKG})\n`],
    // O nome require em assinatura de método, acessor e membro de enum segue reprovando: com o nome isento, 1d e 1e (e as mesmas formas com set require(v) ou membro de enum) passariam e entregam o carregador.
    ['c6 assinatura de método require(campo)', RF41_MODULE, 'export interface Regras { require(campo: string): boolean }\n'],
    ['c7 get require()', RF41_MODULE, 'export class Regra { get require() { return true } }\n'],
    ['c8 set require(v)', RF41_MODULE, 'export class Regra { set require(v: boolean) { void v } }\n'],
    ['c9 enum Nivel { require = 1 }', RF41_MODULE, 'export enum Nivel { require = 1 }\n'],
  ], LOADER_PROBLEM)
})

test('REL-FIX-089 AC4: o comentário de limites (L10 (2)) diz o que a REL-FIX-089 fecha, o que passa e o que segue como custo', () => {
  const header = read('tests/unit/guardrails/erros-nos-componentes.test.ts').split('\nimport ')[0]
  const l10 = header.slice(header.indexOf('\n// L10. '), header.indexOf('\n// L11. '))
  assert.ok(!l10.includes('reduzir esses custos é a B-130'), 'L10 (2) ainda manda reduzir os custos na B-130')
  // Cada trecho aparece uma vez: tirar uma de duas ocorrências não pode deixar o teste verde.
  for (const term of RF89_L10_TERMS) assert.equal(l10.split(term).length - 1, 1, `L10 (2) sem "${term}" ou com o trecho mais de uma vez`)
})
```

Comentário que **não** se escreve: "fecha toda forma de carregar o pacote", qualquer frase que afirme cobrir o `.require` em outro receptor ou o apelido de `module`, e qualquer frase que diga que assinatura de método, acessor ou membro de enum "passam".

**T4. Mensagens de falha novas** (as do guardrail não mudam, AC5):

- `AC1`: `<rótulo>: não acusado por "carregador de módulo por apelido: require ou module.require fora de chamada direta, createRequire ou argumento espalhado (L10)"` (do `assertAccused` existente).
- `AC2`: o rótulo da asserção (`require em linha própria`, `createRequire em linha própria`, `module.require em linha própria`, `chamada com argumento espalhado em linha própria`, `elemento da desestruturação em linha própria`, `propriedade do objeto alvo em linha própria`).
- `AC3`: o rótulo da amostra (`l1 …` a `l6 …`, `c1 …` a `c9 …`).
- `AC4`: `L10 (2) ainda manda reduzir os custos na B-130` e `L10 (2) sem "<trecho>" ou com o trecho mais de uma vez`.

**T5. Célula do plano no fechamento:** a coluna "o que cobre" da B-130: "o carregador por apelido: chave de texto, espalhamento em `module.require`, os seis pontos de linha do nó, array, espalhamento de array, objeto aninhado e espalhamento de objeto (também aninhado), com 12 fontes acusadas (`REL-FIX-089 AC1`) e 6 linhas (`AC2`); os custos do (2) seguem declarados no L10 (2) com o motivo e fixados como reprovados (`AC3` c1 a c9): a restrição ao receptor `module` reabre `const m = module; const { require: r } = m`, e isentar o nome em assinatura de método, acessor ou membro de enum deixa passar formas que entregam o carregador pelo apelido de `module` (B-141)" (sustentado por `AC1` a `AC4` e pela "Validação do `@po`").

### Regra de parada do gate

Num gate **CONCERNS** (ou FAIL) do `@qa`, **pede nova iteração do `@dev`** (só estes):
1. **Frase falsa que vai para o `main`:** qualquer trecho de T1 a T5 (ou outro comentário novo) que uma execução desminta (forma que o texto diz reprovar e passa, ou que diz entregar e não entrega).
2. **Regressão contra o `main`:** teste existente vermelho; `lint`, `typecheck` ou `npm test` vermelhos; "Piso de cobertura" falhando; achado no código real (`AC9`); diff fora do arquivo de teste e da story (`AC12`); **qualquer forma que o `main` acusa hoje e deixa de ser acusada** (a implementação certa só acrescenta acusações: a sonda do `@po` com 38 formas é idêntica à base salvo o espalhamento de objeto no alvo, 0 → 1; uma isenção, `continue` ou condição nova no laço do carregador é regressão, entregue ou não o carregador).
3. **Teste removido, pulado ou afrouxado:** qualquer `-` no diff além do L10, `skip`/`todo`/`only`, asserção existente editada, amostra do `AC1` a `AC3` tirada ou trocada de lista (custo `c` movido para limpo).
4. **Burla da classe que a story fecha:** forma que entrega o carregador por desestruturação de `module` em atribuição ou declaração (por array, aninhamento, espalhamento de array ou de objeto, valor padrão, `for-of` ou `for-in`), `module.require(...[…])` ou `const { require } = module`, plantada com `tsc` 0 e `eslint` 0, e que o `LOADER_PROBLEM` não acusa.
5. Mutante **da tabela** vivo e não equivalente.

**Não pede iteração** (vai para a **B-141**, para linha nova do plano, ou fica no gate como observação): o apelido de `module` e o `.require` em outro receptor (`const m = module; m.require`, `super.require`, `process.mainModule.require`: limite declarado desde a `083`, B-141); os custos declarados (c1 a c9); forma nova fora da classe acima e ainda não declarada (o L10 ganha o trecho na linha nova); mutante vivo fora da tabela e fora da classe, ou equivalente; formas que o `tsc` ou o `eslint` do projeto recusam (por exemplo `function f({ ...{ require: r } })`, TS1003; fusão de interface com classe, `no-unsafe-declaration-merging`); frase larga mas verdadeira; números de tempo; CI, Turbopack, `next build` e CodeRabbit não executados localmente.

**Máximo: 2 iterações do `@dev`** depois do primeiro gate. Se o terceiro gate ainda pedir iteração por um item da lista acima, **escalar ao orquestrador** com o achado (sem terceira iteração automática).

## Mutantes que `@dev` e `@qa` devem matar

(Tabela do `@po`; substitui a do `@sm`.) Cada mutante aplicado **sozinho** ao arquivo **depois** da implementação, com a contagem do trecho trocado conferida por script (x1 em todos). Medido pelo `@po` em cópia `git archive` com o protótipo do `@po` (arquivo mais `guardrails-sem-import` = 45 testes; `mutants.py`, saídas `mutants-po.txt` e `mutants-base.txt`). Na base (41 testes), os 16 da regra ficam **vivos 0/41** (Y1, Y2, Y5a, Y5b, Y5c, Y5e, Y5f, Y8, Y13, Z7, Z8, Z9, Z11, Z12, Z13, Z15).

| # | Mutação | Na base (41) | No protótipo do `@po` (45) | Mata |
|---|---|---|---|---|
| Y1 | desestruturação só com chave identificador | vivo | morto (1) | AC1 (1a) |
| Y2 | espalhamento só com o chamador identificador | vivo | morto (2) | AC1 (1b), AC2 (chamada com argumento espalhado) |
| Y5a | `loaderBad(node.parent)` em `require` como valor (`:479`) | vivo | morto (1) | AC2 (`require` em linha própria) |
| Y5e | `loaderBad(node.parent)` em `createRequire` (`:480`) | vivo | morto (1) | AC2 (`createRequire` em linha própria) |
| Y5b | `loaderBad(node.parent)` em `module.require` como valor (`:483`) | vivo | morto (1) | AC2 (`module.require` em linha própria) |
| Y5c | `loaderBad(node.parent)` no elemento da desestruturação (`:485`) | vivo | morto (1) | AC2 (elemento da desestruturação) |
| Z13 | `loaderBad(node.parent)` na propriedade do objeto alvo (`:487`) | vivo | morto (1) | AC2 (propriedade do objeto alvo) |
| Y5f | `loaderBad(node.parent)` na chamada com argumento espalhado (`:488`) | vivo | morto (1) | AC2 (chamada com argumento espalhado) |
| Y8 | acusa o literal de texto `require` também em posição de nome | vivo | morto (1) | AC3 (l1) |
| Y13 | receptor `module` por texto contido (`includes`) | vivo | morto (1) | AC3 (l2) |
| Z7 | subida sem array | vivo | morto (1) | AC1 (3a) |
| Z8 | subida sem espalhamento de array | vivo | morto (1) | AC1 (3c) |
| Z9 | subida sem objeto aninhado | vivo | morto (1) | AC1 (3d) |
| Z11 | `for-of` e `for-in` em qualquer parte do laço | vivo | morto (1) | AC3 (l3) |
| Z12 | qualquer operador binário no lugar de `=` | vivo | morto (1) | AC3 (l4) |
| Z15 | sem subida nenhuma | vivo | morto (1) | AC1 (3a) |
| S1 | sem a linha do `SpreadAssignment` | n/a | morto (1) | AC1 (4a) |
| K1 | isenção nova: nome de assinatura de método (`continue`) | n/a | morto (2) | AC1 (1e), AC3 (c6) |
| K2 | isenção nova: nome de `get` | n/a | morto (2) | AC1 (1d), AC3 (c7) |
| K3 | isenção nova: nome de `set` | n/a | morto (1) | AC3 (c8) |
| K4 | isenção nova: nome de membro de enum | n/a | morto (1) | AC3 (c9) |
| K5 | isenção nova: os quatro (a `declaresName` do `@sm`) | n/a | morto (2) | AC1 (1d), AC3 |
| X1 | L10 sem `espalhamento de array ou de objeto` | n/a | morto (1) | AC4 |
| X2 | L10 sem `ler só module deixaria passar const m = module; const { require: r } = m` | n/a | morto (1) | AC4 |
| X3 | L10 com `(get require())` no lugar de `(get require(), set require(v))` | n/a | morto (1) | AC4 |
| X4 | L10 sem ` (get require() que o devolve)` | n/a | morto (1) | AC4 |
| X5 | L10 sem `B-130` | n/a | morto (1) | AC4 |
| X6 | L10 sem `REL-FIX-089` | n/a | morto (1) | AC4 |
| X7 | L10 volta a dizer `reduzir esses custos é a B-130` | n/a | morto (1) | AC4 |
| X8 | L10 com `const m = module; const { require: r } = m` duas vezes | n/a | morto (1) | AC4 (contagem) |

30 mutantes: 30 mortos pela mensagem da regra, nenhum vivo, nenhum equivalente (o N5 do `@sm` deixa de existir com a `declaresName`). Os textos exatos das trocas estão em `mutants.py`.

## Tarefas (ordem TDD)

- [x] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story (em especial "Decisões do `@po`" e "Textos exatos e regra de parada do gate"), a `REL-FIX-083` (story e gate: `AC2`, `RF83_LEGIT`, os comentários L10, TEST-RF83-02 a 05), a `REL-FIX-088` (seção "Fronteira com a B-130") e `erros-nos-componentes.test.ts` (`:17`, `:458-489`, `:1637-1667`, `:1695-1764`, `:1858-1869`).
- [x] Base: contagens do arquivo (38), do arquivo mais `guardrails-sem-import` (41), da pasta (928) e do `npm test` (2459) na cabeça do worktree; cópia `git archive HEAD` do repositório inteiro fora da árvore, `web/node_modules` por link.
- [x] **Vermelho (AC1, AC4):** o bloco T3, **sem** a linha do `SpreadAssignment` e **sem** a troca do L10; ver `AC1` (4a) e `AC4` caírem (43/45) e `AC2`, `AC3` verdes por desenho.
- [x] **Verde:** a linha do `SpreadAssignment` (T2); ver `AC1` verde; varredura real (`REL-FIX-027 AC8/AC10`) 0 problema.
- [x] **Comentário:** as duas trocas do L10 (T1), exatamente como estão; `AC4` verde; 45/45.
- [x] Conferir AC7 (`git diff -U0`: só `+`, salvo o L10; nenhuma isenção nova), AC6 (contagens), AC8, AC9, AC12, AC13.
- [x] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` ("Piso de cobertura: OK.") e a pasta `guardrails`.
- [x] Mutantes (AC10): cada um sozinho em cópia; registrar `falhou/total` e o teste que caiu; apagar a cópia.
- [x] Frase a frase do L10 (T1): cada trecho conferido por execução na cabeça (a tabela é o roteiro).
- [x] Marcar as caixas, preencher a File List real, o Dev Agent Record e o Change Log.

## Riscos

1. **Frase falsa no comentário de limites.** É o que mais custou rodadas de gate nas stories da família (o L10 (2) da `083`, duas vezes). Mitigação: texto exato em T1, cada trecho com teste ou execução, `AC3` fixando cada custo como reprovado e cada "passa" como limpo, `AC4` contando ocorrências.
2. **Afrouxar a regra por isenção de nome.** (Reescrito pelo `@po`.) A `declaresName` do `@sm` deixava de acusar cinco formas que entregam o carregador pelo apelido de `module` (ver "Validação do `@po`"); não entra (D3). Mitigação: `AC7` proíbe isenção nova; K1 a K5 morrem por `AC1` 1d, 1e e `AC3` c6 a c9; a regra de parada trata qualquer forma que deixa de ser acusada como regressão.
3. **Falso positivo novo.** A única regra que passa a reprovar mais é o espalhamento de objeto no alvo de atribuição; legítimos `l5` limpos (e, na sonda do `@po`, `f({ ...{ require: 1 } })` e `[{ ...{ require: 1 } }]` fora do alvo); 0 no real (saída idêntica em 426 arquivos).
4. **Colisão com a B-139 no fim do arquivo.** Conflito textual simples (ver "Fronteira").
5. **`1c` não roda em CommonJS puro** (o invólucro já declara `require`): é amostra de texto que fixa o "falha fechado" da ligação chamada `require` tirada de `module`; não é prova de entrega (em módulo ES e no bundler: não conferido).
6. **Os custos que ficam** (c1 a c4 e c6 a c9) continuam barrando código honesto; reduzi-los com segurança pede antes fechar o apelido de `module` (B-141). 0 ocorrência no código de hoje.
7. **Totais mudam se o `main` andar.** Base 2459 e pasta 928 são de `e3b035d`: "base mais 4".
8. **Caractere invisível** em edição futura (AC13).

## Fora de escopo

- Qualquer mudança em `web/src`, em `.github/` e em `supabase/`.
- **A B-139** inteira (ajudante, tipo de importação, expressão regular, texto JSX, as testemunhas e o `AC4` por trecho da `088`) e o L11.
- Restringir a desestruturação ao receptor `module` (alternativa C da D3: reabre o alias), isentar o nome `require` em assinatura de método, acessor ou membro de enum (alternativa A da D3: deixa passar formas que entregam) e qualquer leitura de tipo ou de escopo do receptor (B-141).
- `.require` como valor em outro receptor e alias de `module` (`const m = module; const load = m.require`): limite declarado desde a `083`.
- Editar qualquer um dos 38 testes de hoje, `RF83_LEGIT`, `isNamePosition`, `directCallee`, `loaderBad`, `unwrap`, `loaderCall` ou `staticName`; mudar o texto de `LOADER_PROBLEM`.
- Teste de comportamento no navegador, Turbopack e E2E; editar o plano, os gates, os workflows ou `.aiox-core/` (o plano é do orquestrador; o gate é do `@qa`).

## Não conferido (registro do `@sm`)

- **Nenhuma regra, forma ou mutante foi aplicado na árvore**; tudo na cópia. O **protótipo não é a implementação** (três linhas de regra, quatro testes e três trocas de texto; a forma final do código e dos nomes é do `@dev`).
- **Os 27 mutantes são meus**; o `@dev` refaz sobre a implementação real e o `@qa` ataca com os dele. O N5 é equivalente por leitura e pelo `tsc` (`TS18033`); não foi medido o efeito dele no Node.
- **Turbopack e `next build`**: não rodados; o `swc` do `next` foi chamado direto (`transform`), não pelo `build`. Nada foi conferido sobre como o bundler trata `const { require } = module` em módulo ES (a `1c` só passou por `tsc` e `eslint` e pelo verificador).
- **Plantio:** as 25 fontes exatas do protótipo e as 51 formas das tabelas passaram por `tsc` e `eslint` (`tsc` 0 e `eslint` 0, salvo as formas que o `tsc` recusa e que não são prova: `catch ({ require: r })` sobre `throw module` (`TS2339`) e `enum E { a = require }` (`TS18033`); o `eslint` só barra o `require(…)` da forma `require(...[pkg])`). A **varredura real** como arquivo plantado (`REL-FIX-027 AC8/AC10`) **não** foi refeita com as formas; a prova é a sonda por fonte.
- **Execução no Node:** só as formas com o carregador entregue (as de atribuição, `A1`, o alias e a de parâmetro); as de linha e as legítimas não foram executadas (não é o que provam).
- **As frases do L10 que não mudam** foram reconferidas só nas seis do T1 (sonda F1 a F6); as outras não foram refeitas.
- **CI, Node 22.18.0, outros sistemas, CodeRabbit** (CLI só no WSL do dono): não executados. **Máquina compartilhada** (outro agente rodando `npm test` ao mesmo tempo): tempos não valem como medida; só os resultados.
- A **estimativa de 0,1 d** é palpite (a da linha), não medida.
- **O que o dono decide:** nada do que o dono já decidiu foi tocado; as decisões abertas abaixo são do `@po`.

## Invariantes respeitados

Conferidos contra `.claude/CLAUDE.md`: (1) **migrations append-only**: nenhuma tocada; (2) **tenancy por `clinic_id`**: sem dado clínico, rota ou banco; (3) **service role**: não usada; (4) **cron**: não tocado; (5) **calculadoras não homologadas**: não tocadas; (6) **produção**: sem runbook nem produção; nenhum push (a branch é local); (7) **sem PII**: as amostras são código sintético e os testes não registram texto de usuário; o guardrail protege exatamente este invariante. Constituição: Art. III (story antes do código), Art. IV (cada número vem de leitura ou de execução; o que não executei está em "Não conferido"), Art. V (lint, typecheck e test no AC14).

## File List (prevista)

(Real, do `@dev`: igual à prevista; ver "File List (real)" no "Dev Agent Record".)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/erros-nos-componentes.test.ts` | por acréscimo (protótipo do `@po`: `+78 -1`): a linha do `SpreadAssignment` em `assignmentTarget`; `RF89_L10_TERMS`, `RF89_PKG`, `RF89_BOX`, `rf89Head` e os testes `REL-FIX-089 AC1` a `AC4` (fim do arquivo); o L10 (`:17`, só texto, a única linha `-`) |
| `docs/stories/REL-FIX-089.guardrail-dos-componentes-carregador-por-apelido-amostras-custos-e-espalhamento-de-objeto-so-teste.md` | esta story (caixas, File List real, Dev Agent Record, Change Log) |

Nenhum arquivo de `web/src`, `.github/`, `supabase/` nem `.aiox-core/`.

## Decisões abertas para o `@po` (propostas do `@sm`; decididas em "Decisões do `@po`")

| # | Pergunta | Proposta do `@sm` e motivo |
|---|---|---|
| 1 | Onde entram as amostras: testes novos `REL-FIX-089 AC1` a `AC4` (D1-A) ou dentro do `REL-FIX-083 AC2` e do `RF83_LEGIT` (D1-B, a letra da linha)? | **Testes novos.** Diff só de `+` (salvo o L10), a `083` fica sem edição, os mutantes caem com rótulo da `089`; custo: +4 testes de topo (2463). A linha admite os dois no critério |
| 2 | Espalhamento de objeto (item 4): fechar por `SpreadAssignment` (D2-A) ou só "espalhamento de array" no L10 e declarar o de objeto (D2-B)? | **Fechar.** Uma linha, 0 falso positivo, o "espalhamento" do L10 vira verdade para os dois e deixa de depender de o `swc`/Turbopack recusarem a sintaxe (o `swc` recusa; o Turbopack não foi conferido) |
| 3 | Custos do item (2): reduzir só as três declarações de nome (D3-A), só declarar (D3-B) ou restringir ao receptor `module` (D3-C, a da linha)? | **D3-A.** D3-C reabre `const m = module; const { require: r } = m` (entrega o carregador) e não resolve o primeiro exemplo da linha; D3-B deixa seis formas honestas barradas sem necessidade. Os três custos que ficam passam a ser teste (`AC3` c1 a c5) |
| 4 | `declaresName` local ao bloco do carregador ou ampliar o `isNamePosition` compartilhado? | **Local.** O `isNamePosition` também serve ao `AC22` e à leitura das variáveis de erro; mexer nele muda o alcance de outras regras sem ganho aqui. Não medi a alternativa |
| 5 | Texto do `LOADER_PROBLEM`: acrescentar `conserto:`? | **Não.** Um `;` na constante quebra o `REL-FIX-083 AC2` (`rf83Head` corta no primeiro `;`) e exigiria editar teste existente |
| 6 | O N5 (tirar `node.parent.name === node`) fica vivo como equivalente (o `tsc` recusa `enum E { a = require }`) ou entra essa fonte como acusada no `AC1`? | **Deixar vivo, declarado.** Uma fonte que o `tsc` recusa não prova burla; o precedente da `083` (Y6, Y7, CR11) foi o mesmo |
| 7 | A amostra `1c` (`const { require } = module`) fica, embora o Node em CommonJS a recuse? | **Fica**, como texto de "falha fechado": é ela que mata o N6 (isentar qualquer declaração com nome) |
| 8 | Estimativa: manter **0,1 d**? | **Manter** (palpite, não medido): três linhas de regra, quatro testes, mutantes com receita; o protótipo roda verde |
| 9 | Ajustar a linha B-130 do plano no fechamento (divergências acima)? | **Sim.** Quem fecha é o orquestrador; texto em "Texto proposto para o plano" |
| 10 | A regra de parada do gate e o máximo de 2 iterações (seção "Regra de parada do gate") como na `088`? | **Sim.** Mesmo modelo; o item 4 da lista é a família desta story |

## Texto proposto para o plano (proposta do `@sm`, substituída)

**B-130, frases corrigidas** (no fechamento, o orquestrador troca na linha):
1. "medidas em cópias de `d90959a` e `2144113` (base `7db5ecb`)" → "medidas em cópias de `d90959a` e `2144113` (os hashes não existem na árvore; base `7db5ecb`); reconferidas pela `REL-FIX-089` em cópia de `e3b035d`".
2. "Vem depois da B-128 (`REL-FIX-088`), em story separada: as duas editam a mesma linha física do L10 (`:17`); quem rebasear mantém as duas edições, e a B-130 não devolve ao L10 o pacote em expressão entre os que ficam fora." → "A B-128 (`REL-FIX-088`) já está no `main`; o L10 (`:17`) já traz o fragmento dela, que a B-130 mantém. A B-130 e a B-139 só colidem no fim do arquivo (testes novos)."
3. "restringir a desestruturação ... ao receptor `module` por `unwrap` sem reabrir formas já fechadas sem receptor direto (`catch ({ require: r })`, ...)" → "reduzir os custos só nas declarações de nome (assinatura de método, acessor, membro de enum); a restrição ao receptor `module` reabre `const m = module; const { require: r } = m` (entrega o carregador) e não resolve `function Field({ require: isRequired })`; `catch ({ require: r })` já é reprovada por outra regra".
4. "(4) ... SWC e Turbopack não conferidos" → "(4) ... o `swc` do `next` 16.4.5 recusa a sintaxe nos alvos `es2017` e `es2022`; Turbopack não conferido".
5. No critério: "o (4) reprova, com amostra no `AC2`, ou o L10 (2) passa a dizer ..." → "o (4) reprova, com amostra no `REL-FIX-089 AC1`, e o L10 (2) diz 'espalhamento de array ou de objeto'".

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Item | Resultado |
|---|---|---|
| 1. Objetivo e contexto | objetivo, valor, relação com o plano (B-130), dependências (`083`, `088` no `main`), fronteira com a B-139, linguagem simples para o dono | OK |
| 2. Orientação técnica | arquivo e linhas a mudar (`:17`, `:458-489`, fim do arquivo), protótipo, falsos positivos 0, sem variável de ambiente, API nem workflow | OK |
| 3. Referências | linha B-130 do plano, `083` (`AC2`, `RF83_LEGIT`, L10, TEST-RF83-02 a 05), `088` (fronteira, T, regra de parada), com seção | OK |
| 4. Autocontida | reprodução por item com `tsc`, `eslint` e Node; alternativas com medida; 9 fontes, 4 linhas, 7 limpas, 5 custos; divergências numeradas; mutantes com receita | OK |
| 5. Testes | `AC1` a `AC4`, vermelho antes do verde (`AC11`), mutantes pela regra certa (`AC10`), totais (`AC6`), regra de parada | OK |
| 6. CodeRabbit | N/A, mesma prática das stories anteriores (CLI só no WSL do dono) | N/A |
| Sem invenção (Art. IV) | número e hash só de saída de comando; o que não executei está em "Não conferido" | OK |
| Pendências | dez decisões do `@po`; estimativa não medida; os totais 38, 41, 928 e 2459 mudam se outra story entrar antes | registrado |

`[AUTO-DECISION]` Testes novos em vez de editar o `REL-FIX-083 AC2` → motivo: diff só de `+` (salvo o L10) e a `083` sem edição; a linha admite os dois.
`[AUTO-DECISION]` Fechar o espalhamento de objeto em vez de declarar → motivo: uma linha, 0 falso positivo, e o L10 deixa de depender de ferramenta que recusa a sintaxe.
`[AUTO-DECISION]` Reduzir só as três declarações de nome e não restringir ao receptor `module` → motivo: a restrição reabre o alias `const m = module` (entrega o carregador, medido) e não resolve o primeiro exemplo da linha.
`[AUTO-DECISION]` `declaresName` local e `continue` em vez de editar `isNamePosition` → motivo: `isNamePosition` é compartilhado e a linha `if (named === 'require' && …)` existente fica intacta (só `+`).
`[AUTO-DECISION]` Não mudar o texto do `LOADER_PROBLEM` → motivo: o `;` quebraria o `rf83Head` do `REL-FIX-083 AC2`.

## Validação do `@po`

**Veredito: GO 9/10.** Pax (`@po`), 2026-12-14, tarefa `validate-next-story` em modo autônomo, sobre `18f908f` (story Draft em cima de `e3b035d`).

**Como foi conferido.** Cópias `git archive HEAD` do repositório inteiro fora da árvore, em `/tmp/claude-0/s/033409223554/scratchpad/po-b130/`: `base` (hoje), `proto` (com o `proto4.diff` do `@sm`), `popro` (desenho do `@po`, `po.diff`), `red` (bloco T3 sem regra nem L10) e `plant` (plantio em `src/components/zz/`); `web/node_modules` por link; Node v22.23.5. Sonda (`probe/probe.mts`: verificador recortado do arquivo de teste da base, do protótipo do `@sm`, do protótipo do `@po` e de uma variante "receptor") com 38 formas; execução no Node do JavaScript emitido pelo `tsc` em CommonJS (ES2017 e ES2022, `'react-error-boundary'` trocado por `'node:path'`; `node-run.txt`); plantio com `tsc --noEmit -p .` e `eslint` da pasta; mutantes um por vez (`mutants.py`); `npm run lint`, `npm run typecheck`, `npm test` da raiz e a pasta `guardrails`. Nada aplicado na árvore além desta story.

**Afirmações centrais do `@sm`, conferidas por execução:**

| Afirmação | Resultado do `@po` |
|---|---|
| Base: `npm test` 2459/2459 com "Piso de cobertura: OK.", pasta 928, arquivo mais `guardrails-sem-import` 41, arquivo 38 `test(`, `lint` 0, `typecheck` 0 | **Confirmado** (`base-*.log`) |
| Protótipo do `@sm`: 2463/2463 com piso OK, pasta 932, 45/45, 42 `test(`, `lint` 0, `typecheck` 0 | **Confirmado** (`proto-*.log`) |
| Mutantes vivos na base: Y1, Y2, Y5a, Y5b, Y5c, Y8, Y13 e os Z | **Confirmado**: os 14 do `@sm` vivos 0/41 (Z7, Z8, Z9, Z11, Z12, Z13, Z15 inclusive); mais dois que o `@sm` não mediu, **Y5e** (`:480`, `createRequire`) e **Y5f** (`:488`, chamada com argumento espalhado), também vivos 0/41 (`mutants-base.txt`) |
| `({ ...{ require: box.r } } = module)` passa hoje | **Confirmado**: base 0; Node ES2017 roda e devolve `undefined`, ES2022 `SyntaxError` |
| Falso positivo 0 no código real | **Confirmado**: 426 arquivos `.ts/.tsx` de `src` e `tests` (fora o próprio arquivo de teste), saída da base e do protótipo do `@po` **idêntica** (114 problemas, todos fora do alcance; 0 em `components`, `hooks` e `app` sem `api`) |
| A restrição ao receptor `module` reabre `const m = module; const { require: r } = m` | **Confirmado** com a variante `vrecv.ts`: 1 → 0 (e `= rules` 1 → 0; `= module` segue 1); Node entrega |
| A isenção `declaresName` não abre nada ("o nome declarado nunca lê o carregador") | **Refutado** (ver abaixo) |

**Ataque à isenção `declaresName` (o ponto de maior risco).** Sonda base → protótipo do `@sm`, Node, `tsc` e `eslint` plantados:

| Forma (só o nome isento é `require`; a entrega vem do apelido `const m = module`) | base | protótipo `@sm` | `@po` | Node ES2017/ES2022 | `tsc` / `eslint` |
|---|---|---|---|---|---|
| `class K { get require() { const m = module; return m.require.bind(m) } }`, `const load = new K().require`, `load(pacote)` | 1 | **0** | 1 | entregue / entregue | 0 / 0 |
| o mesmo `get require()` em objeto literal | 1 | **0** | 1 | entregue / entregue | 0 / 0 |
| `class S { set require(v: number) { const m = module; box.r = m.require.bind(m); void v } }`, `new S().require = 1` | 1 | **0** | 1 | entregue / entregue | 0 / 0 |
| `enum E { require = asNumber(m.require.bind(m)) }` (inicializador computado) | 1 | **0** | 1 | entregue / entregue | 0 / 0 |
| `interface Loader { require(id: string): unknown }` e `const o: Loader = { require: m.require.bind(m) }` | 1 | **0** | 1 | entregue / entregue | 0 / 0 |
| `get require() { return module.require }` | 3 | 2 | 3 | não executada | não plantada (o corpo é acusado) |
| interface `require(...)` mesclada com classe e `K.prototype.require = …` | 1 | 0 | 1 | entregue | `eslint` recusa (`no-unsafe-declaration-merging`) |
| `enum { require = m.require … as unknown as number }` | 1 | 0 | 1 | entregue | `eslint` recusa (`as unknown as`, ITER-004 AC11) |

Cinco formas que o `main` acusa hoje, que entregam o carregador e que passam em `tsc` e `eslint`, **deixariam de ser acusadas** com a `declaresName` (as quatro espécies: assinatura de método, `get`, `set`, membro de enum). A entrega vem do apelido de `module`, limite declarado desde a `083`: as mesmas formas com outro nome (método `load()`, `set load`, membro `load`, assinatura de **propriedade** `require: (id: string) => unknown`) passam hoje e entregam (controles G1c, S1b, E1c, M4e). Mesmo assim é forma acusada pelo `main` que entrega e deixa de ser acusada, e a linha pede "nenhuma forma fechada pela B-119 reaberta". **Estreitar não resolve:** a assinatura de método é a espécie mais estreita (só existe no tipo) e ainda assim deixa passar a forma da interface que tipa o apelido. Decisão: **sem isenção** (D3); os custos ficam declarados com o motivo, e reduzi-los depende de fechar antes o apelido (B-141). Não são burla da isenção, nem mudam: enum sem inicializador ou com literal, `declare class { get require() }`, `get 'require'()` e `get [require]()` (o identificador da chave computada segue acusado nos três desenhos).

**Ataque ao fechamento do espalhamento de objeto.** Com a linha do `SpreadAssignment` (desenho do `@po`, sonda): espalhamento aninhado `({ ...{ ...{ require: box.r } } } = module)` 0 → 1; dentro de array `[{ ...{ require: box.r } }] = [module]` 0 → 1; em `for…of` com array `for ([{ ...{ require: box.r } }] of [[module]])` 0 → 1; todos com `tsc` 0 e `eslint` 0 e **nenhum entrega** (ES2017 `undefined`, ES2022 `SyntaxError`). Espalhamento com padrão em parâmetro (`function f({ ...{ require: r } })`) e em declaração (`for (const { ...{ require: r } } of [module])`): o `tsc` e o `eslint` recusam a sintaxe (TS1003) e o verificador já acusa (1, pela ligação). `Object.assign(box, module)`, `const { ...rest } = module` e `({ ...box } = module)`: **não entregam** (`require` não é propriedade própria de `module`; Node `undefined` nos dois alvos). `Reflect.get(module, 'require')`: já acusado (literal de texto `require`). Legítimos fora do alvo (`p = { ...{ require: 1 } }`, `{ ...{ require: 1 }, p }`, `f({ ...{ require: 1 } })`, `[{ ...{ require: 1 } }]`): limpos. Nenhuma burla aberta da classe; nada vai para o plano por este item.

**Checklist de 10 pontos (`story-lifecycle`):**

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título claro e objetivo | 1 | forma, arquivo e "só teste" no título |
| 2 | Descrição completa | 1 | linguagem simples para o dono, `arquivo:linha` conferidos, reprodução por item |
| 3 | ACs testáveis | 1 | cada fonte letra a letra, motivo, linha, contagem, vermelho e mutantes |
| 4 | Escopo (dentro e fora) | 1 | um arquivo de teste; fronteira com a B-139 escrita |
| 5 | Dependências | 1 | B-119 e B-128 no `main` (`e3b035d`) |
| 6 | Estimativa | 1 | 0,1 d, palpite declarado |
| 7 | Valor | 1 | invariante 7; 16 mutantes vivos na base; falso positivo 0 medido |
| 8 | Riscos | 1 | frase falsa, afrouxamento, colisão com a B-139, `1c` |
| 9 | Critério de pronto | 1 | AC6, AC7, AC10, AC11, AC14 e regra de parada |
| 10 | Alinhamento com a origem | **0** | o desenho recomendado afrouxava o guardrail (cinco formas que entregam o carregador deixavam de ser acusadas, contra "nenhuma forma fechada pela B-119 reaberta" da linha) e o comentário da isenção afirmava "não lê o carregador"; dois pontos de linha do nó (`:480`, `:488`) sem amostra; corrigido pelas D3 e D11 |

**Total: 9/10, GO.** Nada bloqueia o `@dev`: o desenho do `@po` roda verde (2463/2463, piso OK, `lint` 0, `typecheck` 0, 30 de 30 mutantes mortos).

## Decisões do `@po` (prevalecem sobre o Desenho)

| # | Decisão | Motivo |
|---|---|---|
| D1 | **Testes novos `REL-FIX-089 AC1` a `AC4`** (D1-A) | diff só de `+` (salvo o L10), a `083` sem edição, cada mutante cai com rótulo da `089`; o critério da linha admite ("em qualquer caso") |
| D2 | **Fechar o espalhamento de objeto** pela linha do `SpreadAssignment` (D2-A), com `4c` (aninhado em array) no `AC1` | uma linha; 0 falso positivo real; fecha também o aninhado e o de dentro de array (medido); não depende de o Node, o `swc` ou o Turbopack recusarem a sintaxe |
| D3 | **Só declarar os custos (D3-B)**, sem `declaresName` nem `continue`; o L10 (2) diz por que ficam; `AC3` fixa os nove como reprovados (c6 a c9 novos) e o `AC1` ganha `1d` e `1e` | cada espécie isenta deixa de acusar uma forma que entrega o carregador pelo apelido de `module` (cinco medidas, `tsc` e `eslint` verdes); estreitar até só a assinatura de método ainda deixa a da interface; falhar fechado vale mais que o custo (0 ocorrência hoje); D3-C (receptor) reabre `const m = module; const { require: r } = m` |
| D4 | **Nenhuma função nova** (a pergunta "local ou `isNamePosition`" deixa de existir); `isNamePosition` sem edição | com a D3 não há isenção a escrever |
| D5 | **`LOADER_PROBLEM` sem mudança** | um `;` quebraria o `rf83Head` do `REL-FIX-083 AC2` (corta no primeiro `;`) |
| D6 | **Não há N5**: sem `declaresName`, nenhum mutante equivalente; a tabela tem 30, todos mortos | medido no protótipo do `@po` |
| D7 | **`1c` fica** no `AC1` | fixa o "falha fechado" da ligação chamada `require` tirada de `module`; o Node em CommonJS a recusa, e o comportamento em módulo ES e no bundler não foi conferido: é texto, não prova de entrega |
| D8 | **Manter 0,1 d** (palpite, não medido) | uma linha de regra, quatro testes, duas trocas de texto; protótipo verde |
| D9 | **Sim**, o orquestrador ajusta a linha B-130 no fechamento e cria a B-141 (texto abaixo) | divergências 1 a 12 do `@sm` conferidas (1, 2, 4 a 12 por execução ou leitura; a 3 completada: os seis pontos de `loaderBad` medidos) |
| D10 | **Sim**, regra de parada com máximo de 2 iterações, no modelo da `088`, com a cláusula de regressão "forma acusada hoje que deixa de ser acusada" | o desenho do `@po` só acrescenta acusações (sonda: 38 formas iguais à base salvo as quatro de espalhamento de objeto) |
| D11 | **Acrescentar ao `AC2`** `createRequire` e a chamada com argumento espalhado em linha própria | Y5e e Y5f vivos na base (0/41) e na tabela do `@sm` ficavam fora; a linha pede "linha do nó pai"; duas asserções |

`[AUTO-DECISION]` Isenção do nome em assinatura, acessor e enum → não entra (motivo: cinco formas acusadas hoje que entregam o carregador passariam; falhar fechado; a linha proíbe reabrir forma fechada pela B-119).
`[AUTO-DECISION]` Estreitar a isenção à assinatura de método → não (motivo: `interface Loader { require(id) }` que tipa o apelido de `module` passaria, `tsc` 0, `eslint` 0, entrega).
`[AUTO-DECISION]` Y5e e Y5f → amostras no `AC2` (motivo: mutantes vivos não equivalentes do mesmo item (1) da linha; duas asserções).
`[AUTO-DECISION]` Apelido de `module` → linha nova B-141, não esta story (motivo: limite declarado desde a `083`, fora da classe desta story; fechá-lo pede leitura de escopo e é pré-condição para reduzir os custos).

## Pendências registradas

- **B-141** (nova, baixa prioridade): o carregador pelo apelido de `module` (`const m = module; m.require`), declarado no L10 (2) desde a `083` e sem linha; é ele que impede reduzir os custos do (2). Texto pronto abaixo.
- Turbopack e `next build` com `4a`/`4b`/`4c`: não conferidos (o `swc` do `next` foi medido pelo `@sm` só para `4a`); sem efeito na decisão (a regra acusa).
- `1c` em módulo ES e no bundler: não conferido (amostra de "falha fechado").

## Texto proposto para o plano

(Do `@po`; substitui a proposta do `@sm`.)

**B-130, frases corrigidas** (no fechamento, o orquestrador troca na linha):
1. "medidas em cópias de `d90959a` e `2144113` (base `7db5ecb`)" → "medidas em cópias de `d90959a` e `2144113` (os hashes não existem na árvore; base `7db5ecb`); reconferidas pela `REL-FIX-089` em cópias de `e3b035d`".
2. "(1) … e linha do nó pai (linha errada com `require` em linha própria dentro de expressão de várias linhas)" → "(1) … e linha do nó pai nos seis pontos que acusam (`require` e `createRequire` como valor, `module.require` como valor, elemento e propriedade da desestruturação, chamada com argumento espalhado), todos vivos na base".
3. "restringir a desestruturação (declaração e atribuição) ao receptor `module` por `unwrap` sem reabrir formas já fechadas sem receptor direto (`catch ({ require: r })`, `[module].map(({ require: r }) => …)`, `for ({ require: r } of [module])`) e ampliar a posição de nome do carregador (assinatura de método, acessor, membro de enum), ou manter os custos declarados" → "manter os custos declarados, com o motivo no L10 (2): a restrição ao receptor `module` reabre `const m = module; const { require: r } = m` (entrega o carregador) e não resolve `function Field({ require: isRequired })`; isentar o nome em assinatura de método, acessor ou membro de enum deixa de acusar formas que entregam o carregador pelo apelido de `module` (medido pela `REL-FIX-089`); reduzir os custos depende da B-141; `catch ({ require: r })` já é reprovada por outra regra".
4. "SWC e Turbopack não conferidos" → "o `swc` do `next` 16.4.5 recusa a sintaxe nos alvos `es2017` e `es2022`; Turbopack não conferido".
5. "Vem depois da B-128 (`REL-FIX-088`), em story separada: as duas editam a mesma linha física do L10 (`:17`); quem rebasear mantém as duas edições, e a B-130 não devolve ao L10 o pacote em expressão entre os que ficam fora." → "A B-128 (`REL-FIX-088`) já está no `main`; o L10 (`:17`) traz o fragmento dela, que a B-130 mantém. A B-130 e a B-139 só colidem no fim do arquivo (testes novos)."
6. No critério: "as amostras do (1) e do (3) entram no `REL-FIX-083 AC2`" → "as amostras do (1) e do (3) entram em testes novos (`REL-FIX-089 AC1` e `AC2`)"; "o (4) reprova, com amostra no `AC2`, ou o L10 (2) passa a dizer …" → "o (4) reprova, com amostra no `REL-FIX-089 AC1`, e o L10 (2) diz 'espalhamento de array ou de objeto'"; "os falsos positivos do (2) passam ou seguem declarados no L10" → "os falsos positivos do (2) seguem declarados no L10, com o motivo, e fixados como reprovados (`REL-FIX-089 AC3`)".
7. Coluna "o que cobre" no fechamento: o T5 desta story.

**Linha nova B-141** (6 colunas, 7 barras):

```text
| B-141 | Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-089` (B-130), só teste: o carregador obtido por um apelido de `module` passa no guardrail; está declarado no L10 (2) desde a `REL-FIX-083` (".require como valor em outro receptor") e não tem linha no plano. Medido pelo `@po` da B-130 em cópia de `e3b035d` (sonda, plantio em `src/components/zz/` com `typecheck` 0 e `lint` 0, e o JavaScript emitido em CommonJS, alvos ES2017 e ES2022, entregando o módulo): `const m = module; const load = m.require.bind(m)` e `load(pacote)`; o mesmo apelido dentro de um método, de um `set` ou de um membro de enum de outro nome, ou numa assinatura de propriedade `require: (id: string) => unknown`. É por ele que a B-130 manteve reprovados, como custo, a desestruturação de `require` de qualquer objeto e o nome `require` em assinatura de método, acessor e membro de enum: isentá-los deixaria de acusar formas que entregam o carregador por esse apelido (`const { require: r } = m`; `get require()` que o devolve; `interface Loader { require(id: string): unknown }` que o tipa). Conserto candidato: seguir o apelido de `module` no arquivo (`const m = module`, sem reatribuição) e tratar `m` como `module` no receptor e na desestruturação; só depois reduzir os custos do L10 (2); ou manter declarado. Nenhum caso existe hoje. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-130 | 0,1 d (palpite, não medido) | `const m = module` com `m.require` como valor e `const { require: r } = m` reprovam, ou seguem declarados no L10 (2); se algum custo do (2) for reduzido, as formas que entregam o carregador pelo apelido seguem acusadas; zero ocorrências no código de hoje, sem exceção nova; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

## Não conferido (registro do `@po`)

- `next build`, Turbopack, navegador, E2E, CI (Node 22.18.0) e CodeRabbit: não executados. O `swc` do `next` não foi rodado por mim (número do `@sm`). Máquina compartilhada: tempos não valem como medida.
- As fontes de `AC1` a `AC3` que vêm do `@sm` sem mudança (1a, 1b, 1c, 3a a 3d, 4a, 4b, l1 a l5, l6, c1 a c5) não foram replantadas por mim (o `@sm` plantou: `tsc` 0, `eslint` 0); as novas do `@po` (1d, 1e, 4c, c6 a c9, as duas do `AC2`) foram plantadas: `tsc` 0, `eslint` 0.
- `1c` em módulo ES e no bundler; `super.require` e `process.mainModule.require` como fonte (só por leitura; o L10 já os declara fora).
- A frase do L10 "porque a regra não lê de onde vem o valor" é conferida por leitura do bloco (`:478-487`), não por execução.

## Dev Agent Record

**Agente:** Dex (`@dev`), 2026-12-14, tarefa `dev-develop-story` em modo YOLO, TDD. Worktree `wt-b130`, branch `local/b130`, sobre `a551f0c` (story Ready em cima de `e3b035d`). Node v22.23.5; `web/node_modules` por link temporário, removido antes de cada commit e no fim. Evidências em `/tmp/claude-0/s/033409223554/scratchpad/dev-b130/`.

**IDS.** REUSE: `assertAccused`, `assertClean`, `rf83Head`, `errorUseProblems`, `read`, `RF41_MODULE`, `LOADER_PROBLEM` existentes; o bloco T3 foi extraído desta story por script (`extract.py`) e conferido igual ao `po.diff` do `@po`; a receita de mutantes (`mutants.py`) e o recorte do verificador (`mkverifier.py`) são os do `@po`, reusados sem mudança. CREATE: só o bloco T3 (testes novos, D1) e a linha T2.

**Base** (cabeça `a551f0c`, antes de qualquer mudança): arquivo mais `guardrails-sem-import` **41/41**; arquivo **38** `test(`. (Os totais 928 e 2459 da base não foram refeitos por mim; são do `@sm` e do `@po`.)

**Vermelho antes do verde (AC11).** Só o bloco T3 no fim do arquivo, sem a linha do `SpreadAssignment` e sem a troca do L10: **43/45**, caem `REL-FIX-089 AC1` (`4a ({ ...{ require: box.r } } = module): não acusado por "carregador de módulo por apelido: …"`) e `REL-FIX-089 AC4` (`L10 (2) ainda manda reduzir os custos na B-130`); `AC2` e `AC3` verdes por desenho (`red.log`).

**Verde.** A linha T2 (`      || ts.isSpreadAssignment(top.parent)`, sem comentário) e as duas trocas T1 (cada "De" contado x1 por script antes de trocar, `green.py`): **45/45**. As linhas `+`/`-` do diff são **idênticas**, byte a byte, às do `po.diff` (`cmp`).

**Gate de saída** (da raiz do worktree, com o commit `cbee578`):

| Comando | Resultado |
|---|---|
| `npm run lint` | saída 0 |
| `npm run typecheck` | saída 0 |
| `npm test` | **2463** testes, 2463 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo; "**Piso de cobertura: OK.**" |
| `node --test tests/unit/guardrails/*.test.ts` (pasta) | **932/932** |
| arquivo mais `guardrails-sem-import` | **45/45** |
| `grep -c '^test('` no arquivo | **42** |
| `npm run check:migrations` | "Migration integrity PASS: 45 active file(s)" |

**AC6:** 38 → 42, 41 → 45, 928 → 932, 2459 → 2463 ("base mais 4"). **AC7:** `git diff -U0 e3b035d -- <arquivo de teste>`: `+78 -1`, a única `-` é o L10 (`:17`); três blocos (`@@ -17 +17`, `@@ -470,0 +471`, `@@ -1869,0 +1871,76`); nenhum `skip`, `todo` ou `only`; nenhum `continue`, `isNamePosition` ou `declaresName` nas linhas `+`. **AC8:** imports seguem `node:assert/strict`, `node:fs`, `node:path`, `node:test`, `typescript`; cabeçalho `:1-5` fora do diff; `guardrails-sem-import` verde sem edição. **AC12:** `git diff --stat e3b035d` mostra só o arquivo de teste e esta story. (O `origin/main` local está em `711ca07`, que só acrescenta documentos a `e3b035d`, nada em `web/`, `supabase/` ou `.github/`; por isso a comparação do AC7 e do AC12 foi feita contra `e3b035d`, a base desta branch, e não contra `origin/main`.)

**AC9 (falso positivo zero).** Verificador recortado do arquivo de teste (até o `REL-FIX-027 AC8/AC10`) da base `e3b035d` e o da implementação, aplicados aos **426** arquivos `.ts/.tsx` de `web/src` e `web/tests` (fora o próprio arquivo de teste), em cópia `git archive HEAD`: **114** problemas nos dois, saída **idêntica** linha a linha (`cmp`), e **0** dentro do alcance do guardrail (`src/components`, `src/hooks`, `src/app` sem `api`). Os 114 ficam fora do alcance (`src/app/api`, `src/lib`, `tests/`), como na base. A mesma saída é idêntica à `realscan-base.txt` do `@po`.

**AC10 (mutantes).** Os 30 da tabela, um por vez, na cópia `git archive HEAD` de `cbee578` (`/tmp/claude-0/s/033409223554/scratchpad/dev-b130/mut`, `mutants.py` do `@po`, trecho contado x1 em todos), arquivo mais `guardrails-sem-import` (45): **30 mortos, 0 vivos**; nenhum teste fora da `REL-FIX-089` caiu; nenhum "trecho não encontrado" (`mutants-dev.txt`).

| # | falhou/total | Caiu | Mensagem |
|---|---|---|---|
| Y1 | 1/45 | AC1 | `1a const { 'require': r } = module: não acusado por "carregador de módulo por apelido…` |
| Y2 | 2/45 | AC1, AC2 | `1b module.require(...['./x']): não acusado por…` |
| Y5a | 1/45 | AC2 | `require em linha própria` |
| Y5b | 1/45 | AC2 | `module.require em linha própria` |
| Y5c | 1/45 | AC2 | `elemento da desestruturação em linha própria` |
| Y5e | 1/45 | AC2 | `createRequire em linha própria` |
| Y5f | 1/45 | AC2 | `chamada com argumento espalhado em linha própria` |
| Y8 | 1/45 | AC3 | `l1 { 'require': true }` |
| Y13 | 1/45 | AC3 | `l2 submodule.require como valor` |
| Z7 | 1/45 | AC1 | `3a [{ require: box.r }] = [module]: não acusado por…` |
| Z8 | 1/45 | AC1 | `3c [...[{ require: box.r }]] = [module]: não acusado por…` |
| Z9 | 1/45 | AC1 | `3d ({ a: { require: box.r } } = { a: module }): não acusado por…` |
| Z11 | 1/45 | AC3 | `l3 for (x of [{ require: 11 }]) e for (k in { require: 12 })` |
| Z12 | 1/45 | AC3 | `l4 ({ require: true }) instanceof Object` |
| Z13 | 1/45 | AC2 | `propriedade do objeto alvo em linha própria` |
| Z15 | 1/45 | AC1 | `3a [{ require: box.r }] = [module]: não acusado por…` |
| S1 | 1/45 | AC1 | `4a ({ ...{ require: box.r } } = module): não acusado por…` |
| K1 | 2/45 | AC1, AC3 | `1e interface com require(id) que tipa o apelido de module: não acusado por…` |
| K2 | 2/45 | AC1, AC3 | `1d get require() que devolve o apelido de module: não acusado por…` |
| K3 | 1/45 | AC3 | `c8 set require(v): não acusado por…` |
| K4 | 1/45 | AC3 | `c9 enum Nivel { require = 1 }: não acusado por…` |
| K5 | 2/45 | AC1, AC3 | `1d get require() que devolve o apelido de module: não acusado por…` |
| X1 | 1/45 | AC4 | `L10 (2) sem "espalhamento de array ou de objeto" ou com o trecho mais de uma vez` |
| X2 | 1/45 | AC4 | `L10 (2) sem "const m = module; const { require: r } = m" ou com o trecho mais de uma vez` |
| X3 | 1/45 | AC4 | `L10 (2) sem "set require(v)" ou com o trecho mais de uma vez` |
| X4 | 1/45 | AC4 | `L10 (2) sem "get require() que o devolve" ou com o trecho mais de uma vez` |
| X5 | 1/45 | AC4 | `L10 (2) sem "B-130" ou com o trecho mais de uma vez` |
| X6 | 1/45 | AC4 | `L10 (2) sem "REL-FIX-089" ou com o trecho mais de uma vez` |
| X7 | 1/45 | AC4 | `L10 (2) ainda manda reduzir os custos na B-130` |
| X8 | 1/45 | AC4 | `L10 (2) sem "const m = module; const { require: r } = m" ou com o trecho mais de uma vez` |

**AC13 (invisíveis).** Script Python (`invis.py`: `Cf`, `Zs` fora de U+0020, `Zl`, `Zp`, CR) no arquivo de teste e nesta story: **0** e **0**.

**Textos exatos (T1 a T5).** T1, T2 e T3 escritos letra a letra (T3 extraído desta story por script e igual ao `po.diff`); T4 conferido nas mensagens de falha do vermelho e dos mutantes; T5 é do orquestrador (plano), não tocado. **Nenhum desvio.**

`[AUTO-DECISION]` Um commit de código (teste, regra e L10 juntos) em vez de um commit vermelho separado → motivo: padrão da `REL-FIX-088` (`693f54e`) e branch sem commit vermelho; o vermelho fica registrado aqui e em `red.log`.
`[AUTO-DECISION]` AC7 e AC12 medidos contra `e3b035d` e não contra `origin/main` (`711ca07`) → motivo: o `origin/main` andou só em documentos depois da base; a ordem é não fazer rebase.

**Não conferido pelo `@dev`:** totais da base `928` e `2459` (não refeitos; do `@sm` e do `@po`); plantio das fontes como arquivo real com `tsc`/`eslint` e execução no Node (não refeitos; do `@sm` e do `@po`); `next build`, Turbopack, navegador, E2E, CI (Node 22.18.0) e CodeRabbit (CLI só no WSL do dono): não executados. A frase "porque a regra não lê de onde vem o valor" segue conferida só por leitura (`:478-488`). Máquina compartilhada: tempos não valem como medida.

### File List (real)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/erros-nos-componentes.test.ts` | `+78 -1` (commit `cbee578`): L10 (T1), linha do `SpreadAssignment` (T2), bloco T3 no fim |
| `docs/stories/REL-FIX-089.guardrail-dos-componentes-carregador-por-apelido-amostras-custos-e-espalhamento-de-objeto-so-teste.md` | status InReview, caixas, File List, Dev Agent Record, Change Log |

## QA Results

**Decisão: CONCERNS, não bloqueante, sem iteração do `@dev`.** Quinn (`@qa`), 2026-12-14, gate `docs/qa/gates/REL-FIX-089-guardrail-dos-componentes-carregador-por-apelido-amostras-custos-e-espalhamento-de-objeto-so-teste.yml`. Revisão independente, por execução, em cópias `git archive` fora da árvore (`/tmp/claude-0/s/033409223554/scratchpad/qa-b130/`), cabeça `da1476b`, base `e3b035d`; Node v22.23.5, TypeScript 5.9.3.

| Verificação | Resultado |
|---|---|
| Gate local (cabeça) | `lint` 0; `typecheck` 0; `npm test` 2463/2463, 0 fail, 0 cancelled, 0 skipped, 0 todo, "Piso de cobertura: OK."; `check:migrations` PASS (45) |
| Base `e3b035d` | `npm test` 2459/2459, "Piso de cobertura: OK." (+4). O `origin/main` (`711ca07`) só muda `docs/` desde a base; depois do rebase, o esperado é a base do `main` naquele momento mais 4 |
| Diff | só o arquivo de teste (`+78 -1`, a única `-` é o L10) e a story; 38 testes antigos iguais e na mesma ordem; 0 `skip`/`todo`/`only`/`continue` novo; L10, linha da regra e bloco de testes iguais a T1, T2 e T3 (script) |
| Regressão por afrouxamento | 764 fontes (659 colhidas do próprio arquivo de teste, com as amostras da 070, 083, 088 e 089, mais 105 do `@qa`) no verificador da base e no da cabeça: **0** fonte acusada na base deixa de ser acusada; 15 ganham acusação (espalhamento de objeto no alvo) |
| Classe fechada | 32 burlas do `@qa` com sonda, `tsc`, `eslint` e Node (ES2017/ES2022): **0** aberta; as que entregam e passam no verificador o `tsc` recusa (TS2364, TS2537, TS2352). `({ ...{ a: { require: box.r } } } = { a: module })` entrega em ES2017 e agora é acusada |
| Apelido de `module` (B-141) | seis formas passam na base e na cabeça, `tsc` 0, `eslint` 0, entregues: o texto da B-141 descreve o que passa hoje |
| Frases do L10 e comentários novos | conferidos por execução (sonda com QM1 e K5, Node, `eslint`): nenhuma falsa |
| Vermelho antes do verde | 43/45 (caem `AC1` em `4a` e `AC4`) |
| Mutantes | 27 dos 30 da tabela refeitos, todos mortos pela mensagem da regra; 9 próprios: 4 mortos, 5 vivos sem burla |
| Falso positivo | 426 arquivos de `src` e `tests`: saída idêntica à da base (114 problemas, 0 no alcance) |
| Invisíveis e PII | 0 no arquivo de teste, na story e no gate; sem PII |

**Achados (todos low; nenhum na regra de parada):** TEST-RF89-01 (o `AC4` não conta três trechos novos do L10 (2): três mutantes de comentário vivos) → plano, B-141 (2); TEST-RF89-02 (subida sem parênteses e sem `for-in` vivas; as testemunhas o `tsc` recusa e o Node não entrega) → plano, B-141 (3); DOC-RF89-02 ("assinatura de método" larga: sobrecarga sem corpo, método abstrato e de `declare class` chamados `require` passam) → plano, B-141 (4); DOC-RF89-01 (esta story registra a `4c` com `tsc` 0; o `tsc` dá TS2501) → só registro.

**Não conferido pelo `@qa`:** CI (Node 22.18.0), `next build`, Turbopack, navegador, E2E, CodeRabbit; mutantes X2, X4 e X6; plantio de 1a, 1b, 1c e c1 a c9; `1c` em módulo ES.

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-14 | `@sm` (River) | Rascunho (Draft) do item B-130 a partir da linha do plano, da `REL-FIX-083` e da `REL-FIX-088`: reprodução por execução em cópia de `e3b035d` (formas dos quatro itens com `tsc`, `eslint`, sonda e Node; `swc` do `next` para o espalhamento de objeto), 14 mutantes vivos na base, alternativas D1 a D3 (incluindo a restrição ao receptor `module`, medida e recusada por reabrir o alias), protótipo (arquivo `+72 -1`, 45/45, pasta 932, `npm test` 2463/2463, `lint` 0, `typecheck` 0), 27 mutantes, textos exatos (L10, regra, testes), divergências da linha e dez decisões do `@po`. |
| 2026-12-14 | `@po` (Pax) | Validação GO 9/10, Draft → Ready. Conferência por execução em cópias de `HEAD` (base, protótipo do `@sm`, protótipo do `@po`, vermelho, plantio): base 2459 e protótipo 2463 com piso OK, `lint` 0, `typecheck` 0; 16 mutantes vivos na base (Y5e e Y5f novos). Ataque à isenção `declaresName`: cinco formas que o `main` acusa e que entregam o carregador pelo apelido de `module` deixariam de ser acusadas; D3 trocada para "só declarar" (sem isenção). Espalhamento: fechado também o aninhado e o de dentro de array; vizinhos não entregam ou já são acusados. ACs, textos exatos (T1 com duas trocas, T2 uma linha, T3), mutantes (30, todos mortos), tarefas, riscos e File List reescritos; regra de parada; B-141 proposta. |
| 2026-12-14 | `@dev` (Dex) | Implementada em `cbee578` (`+78 -1` no arquivo de teste, igual ao `po.diff`): vermelho 43/45 (caem `AC1` em `4a` e `AC4`), verde 45/45; `npm test` 2463/2463 com "Piso de cobertura: OK.", pasta 932/932, arquivo 42 `test(`, `lint` 0, `typecheck` 0, `check:migrations` PASS; 30 de 30 mutantes mortos; varredura real 426 arquivos idêntica à base, 0 no alcance; 0 invisível. Ready → InReview. |
| 2026-12-14 | `@qa` (Quinn) | Gate CONCERNS, não bloqueante, sem iteração (`docs/qa/gates/REL-FIX-089-guardrail-dos-componentes-carregador-por-apelido-amostras-custos-e-espalhamento-de-objeto-so-teste.yml`): gate local verde (2463/2463, piso OK; base 2459); 0 forma acusada na base deixa de ser acusada em 764 fontes; 0 burla aberta em 32; 27 mutantes da tabela mortos e 9 próprios (5 vivos sem burla); vermelho 43/45; saída real idêntica em 426 arquivos; achados low TEST-RF89-01, TEST-RF89-02 e DOC-RF89-02 para a B-141 e DOC-RF89-01 de registro; seção QA Results. |
| 2026-12-14 | Orquestrador | Status: InReview → Done. PR #163 mesclado (`0e92097`); CI do PR run `49346298769` (cabeça `0310cfb`), tentativa 1: 11 jobs success e 1 skipped, 2545 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, sem repetição de job nem de teste; CI do `main`, run `49348321654`, tentativa 1, verde, 2545 testes, sem repetição; deployment de Production `8543215111` success. Linha B-141 criada no plano. |
