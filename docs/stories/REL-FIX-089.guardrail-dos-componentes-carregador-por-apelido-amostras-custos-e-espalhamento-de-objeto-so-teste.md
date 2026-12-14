# REL-FIX-089 — Guardrail dos componentes: o carregador por apelido (`LOADER_PROBLEM`): as amostras que faltam, o espalhamento de objeto no alvo e os custos do L10 (2) (só teste)

**Status:** Draft (2026-12-14; pronta para a validação do `@po`)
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
2. **A portaria barra gente honesta.** Um formulário com um campo chamado `require` (`function Field({ require: isRequired })`), uma interface com um método `require(campo)` ou uma lista de opções com um item `require` são barrados sem motivo; hoje isso está só declarado como "custo" num comentário. Três desses custos são só declaração de nome e podem deixar de ser barrados sem abrir nada; os outros três não podem (ver a decisão 3).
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

O guardrail é a única barreira automática contra o motivo de um erro aparecer na tela do veterinário ou do tutor (invariante 7), e o `LOADER_PROBLEM` é o que impede o pacote proibido de entrar por um carregador com outro nome. A `REL-FIX-083` o criou com o código certo e testes que não fixam a metade das suas decisões: uma regressão da própria regra passa em silêncio (14 trocas vivas na base). Fechar custa três acréscimos de regra, quatro testes e três trocas de texto no L10, com falso positivo **0** no código real e uma frase de custos que passa a dizer o que a regra faz (hoje diz "reduzir esses custos é a B-130").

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

### Protótipo (referência, não é a implementação; as fontes exatas estão em "Textos exatos")

Três acréscimos (só linhas `+`): a função local `declaresName`, a linha do `SpreadAssignment` em `assignmentTarget` e a linha `continue` no laço do carregador. O código e os comentários exatos estão em T2; os quatro testes, em T3.

**Medido no protótipo** (cópia `git archive` de `e3b035d`, diff `proto4.diff`): arquivo 38 → **42** `test(`; arquivo mais `guardrails-sem-import` **45/45**; pasta `guardrails` **932/932**; `npm test` da raiz **2463/2463**, 0 fail, 0 skipped, 0 todo, "Piso de cobertura: OK."; `npm run lint` **0**; `npm run typecheck` **0**; diff do arquivo de teste **+72 -1** (a linha `-` é o L10); vermelho (sem as três linhas de regra e sem a troca do L10): **42/45**, caem `AC1`, `AC3` e `AC4`; as 25 fontes exatas dos testes plantadas como arquivo real: `tsc` 0 e `eslint` 0; 0 caractere invisível no arquivo de teste do protótipo.

## Fronteira com a B-128 e a B-139

A **B-128** (`REL-FIX-088`) já está no `main`: o L10 tem o fragmento "não fica mais fora: reprova com LOADER_ARGUMENT_PROBLEM (L11, B-128)", que **fica como está** (`REL-FIX-088 AC4` e `REL-FIX-083 AC4` o exigem). A **B-139** (`docs/plano-conclusao-2026-12.md:189`; story separada, depois da `088`) mexe em `loaded` e `moduleSpec` (`:357-372`), nas constantes `LOADER_ARGUMENT_*`, no L11 (`:18`), no `AC1` e `AC3` da `088`, e acrescenta amostras (itens 5 e 7).

| | B-130 (esta) | B-139 |
|---|---|---|
| Regra | bloco do carregador (`:458-489`): três linhas | `loaded`/`moduleSpec` |
| Comentário | L10 (`:17`), três trechos do item (2) | L11 (`:18`) |
| Testes | `REL-FIX-089 AC1` a `AC4`, no fim do arquivo | amostras no `AC1`/`AC3` da `088` e testes novos, no fim do arquivo |
| **Sobreposição** | só o **fim do arquivo**: as duas acrescentam testes depois do `REL-FIX-088 AC4` (`:1869`): conflito textual simples, resolvido mantendo os dois blocos | idem |

Regras de convivência: (1) a `089` não mexe no L11 nem na linha do L10 que cita a `088`; (2) a B-139 não mexe no item (2) do L10 nem no bloco do carregador; (3) quem entrar depois refaz a base ("base mais N") e mantém os dois blocos de testes; (4) `REL-FIX-083 AC4` segue exigindo `B-128` no trecho do L10 em diante: o L10 o mantém.

## Critérios de Aceitação

Todos em `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (e na story). Amostras sintéticas, sem PII, como **texto**. Constantes e funções existentes usadas: `RF41_MODULE = 'src/components/x/reexporta.ts'` (`:1279`), `assertAccused` (`:1283`), `assertClean` (`:1290`), `rf83Head` (`:1667`), `LOADER_PROBLEM` (`:171`). As fontes são as do bloco "Textos exatos" (T3), letra a letra.

1. **AC1 (acusadas).** O teste `REL-FIX-089 AC1` acusa com `LOADER_PROBLEM` (`assertAccused`) as **9 fontes**: `1a` `const { 'require': r } = module` (e `r('react-error-boundary')`); `1b` `module.require(...['./x'])`; `1c` `const { require } = module` (e `require('./x')`); `3a` `[{ require: box.r }] = [module]`; `3b` `for ([{ require: box.r }] of [[module]])`; `3c` `[...[{ require: box.r }]] = [module]`; `3d` `({ a: { require: box.r } } = { a: module })`; `4a` `({ ...{ require: box.r } } = module)`; `4b` `for ({ ...{ require: box.r } } of [module])` (com `box` = `const box: { r?: (id: string) => unknown } = {}`). **Hoje 7 de 9** são acusadas (as duas que faltam são `4a` e `4b`); com a regra, 9 de 9, um problema cada.
2. **AC2 (linha do nó que reprova).** O teste `REL-FIX-089 AC2` confere, por `rf83Head`, exatamente `[ 'src/components/x/reexporta.ts:N: carregador de módulo por apelido: require ou module.require fora de chamada direta, createRequire ou argumento espalhado (L10)' ]` com `N` = **3** para `export const a = [\n  1,\n  require,\n]\n`, **3** para `export const a = {\n  load:\n    module.require,\n}\n`, **2** para `const {\n  require: r,\n} = module\nexport const m = r('react-error-boundary')\n` e **5** para o objeto alvo `;({\n  require: box.r,\n} = module)` precedido de `export const a = 1\n\n` e da linha do `box`. Hoje e depois: igual (o código está certo; o teste é o que falta).
3. **AC3 (o que passa e os custos que ficam).** O teste `REL-FIX-089 AC3` passa em `assertClean` as 7 fontes **l1** `{ 'require': true }`, **l2** `submodule.require` como valor, **l3** `for (x of [{ require: 11 }])` e `for (k in { require: 12 })`, **l4** `({ require: true }) instanceof Object`, **l5** `p = { ...{ require: 1 } }` e `const o = { ...{ require: 1 }, p }`, **l6** assinatura de método, `get`/`set` e membro de enum chamados `require`, **l7** método e propriedade chamados `require` (objeto, classe e tipo) e acusa por `LOADER_PROBLEM` as 5 dos custos **c1** `function Field({ require: isRequired })`, **c2** `const { require: r } = rules`, **c3** `({ require: r } = rules)`, **c4** `const { require } = props`, **c5** `const m = module; const { require: r } = m`. Hoje: 6 de 7 limpas (a `l6` dá 4 problemas); 5 de 5 acusadas, e depois igual.
4. **AC4 (comentário de limites).** O teste `REL-FIX-089 AC4` lê o próprio arquivo, toma o trecho do L10 até o L11 e exige: não contém `reduzir esses custos é a B-130`; cada um destes 5 trechos aparece **exatamente uma vez**: `inclusive assinatura de método, acessor e membro de enum`, `espalhamento de array ou de objeto`, `const m = module; const { require: r } = m`, `REL-FIX-089`, `B-130` (contagem, não presença: o `TEST-RF88-03` da `088` mostrou o mutante que tira uma de duas ocorrências ficar verde). O texto é o do T1.
5. **AC5 (mensagem de falha).** O `LOADER_PROBLEM` **não muda** (mesma constante, mesmo texto, sem `conserto:`): o `REL-FIX-083 AC2` compara `${arquivo}:${linha}: ${LOADER_PROBLEM}` por igualdade depois de cortar no primeiro `;`, e um `;` na constante quebraria um teste existente. As mensagens novas de falha estão em T4.
6. **AC6 (totais só crescendo).** `grep -c '^test('` de **38** para **42**; arquivo mais `guardrails-sem-import` de **41** para **45**; pasta `guardrails` de **928** para **932**; `npm test` de **2459** para **2463** ("2459 + 4"). Se o `main` andar antes, medir de novo a base: "base mais 4".
7. **AC7 (nada removido, pulado nem afrouxado).** `git diff -U0 origin/main -- web/tests/unit/guardrails/erros-nos-componentes.test.ts` mostra só linhas `+`, **exceto uma**: o L10 (`:17`), trocado só nos três trechos do T1; nenhum `skip`, `todo` ou `only`; os 38 testes de hoje seguem, mesmos nomes, mesma ordem e mesmas asserções; `RF83_LEGIT`, `assertAccused`, `assertClean`, `rf83Head`, `isNamePosition`, `directCallee`, `loaderBad`, `LOADER_PROBLEM` e os testes da `027`, `041`, `070`, `083` e `088` sem edição. (Medido no protótipo: `+72 -1`.)
8. **AC8 (regra da casa).** `guardrails-sem-import.test.ts` verde sem edição (as amostras são texto); imports do arquivo seguem só `node:assert/strict`, `node:fs`, `node:path`, `node:test` e `typescript`; cabeçalho `:1-5` intacto.
9. **AC9 (falso positivo zero, sem exceção).** `REL-FIX-027 AC8/AC10` verde (119 arquivos, 0 problema), sem lista de exceção, mínimo ou âncora nova ou mexida; nos 427 arquivos de `src` e `tests` a saída do verificador é igual à da base, fora do próprio arquivo de teste.
10. **AC10 (cada forma cai pela regra certa, medido).** Cada mutante da tabela "Mutantes que `@dev` e `@qa` devem matar", aplicado **um por vez** em cópia `git archive HEAD` do repositório inteiro, deixa vermelho o teste `REL-FIX-089` do seu AC (e só ele), com a mensagem da regra (`não acusado por "carregador de módulo por apelido…"`, o legítimo pelo rótulo, ou `L10 sem "…"`), e **não** com "trecho não encontrado". O `@dev` registra `falhou/total` e o teste que caiu.
11. **AC11 (vermelho antes do verde).** Com o verificador de hoje, as constantes e os quatro testes, **sem** as três linhas de regra e **sem** a troca do L10: caem `AC1` (em `4a`), `AC3` (em `l6`) e `AC4` (`L10 (2) ainda manda reduzir os custos na B-130`); `AC2` fica verde **por desenho** (o código já acerta a linha; o vermelho dele são os mutantes Y5a, Y5b, Y5c e Z13). Medido no protótipo: 42 de 45 passam, 3 caem. O `@dev` registra.
12. **AC12 (nada fora do arquivo de teste).** `git diff --stat origin/main` mostra só o arquivo de teste e esta story (e, no fim, o gate do `@qa` e o plano, do orquestrador). Nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/` nem em outro teste.
13. **AC13 (sem caractere invisível literal).** Nenhum dos dois arquivos tocados tem caractere de categoria Unicode `Cf`, `Zs` fora de U+0020, `Zl`, `Zp` nem CR (varredura por script Python; o `REL-FIX-027 AC24 (b)` já vigia o arquivo de teste). Caractere especial em amostra entra por escape.
14. **AC14 (gate de saída).** Da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK." na saída; `git status --porcelain` limpo ao fim.

## Textos exatos e regra de parada do gate (proposta do `@sm`; o `@po` fixa)

Toda frase abaixo foi conferida no protótipo (cópia `git archive` de `e3b035d` com o diff `proto4.diff`: arquivo mais `guardrails-sem-import` 45/45, pasta 932/932, `npm test` 2463/2463). O `@dev` escreve **letra a letra**; se a estrutura do código mudar, a frase muda junto e o `@po` é consultado antes do gate.

**T1. L10 (`:17`), a única linha existente que muda.** Três trocas (cada "De" aparece **uma vez** na linha; o resto fica):

| # | De | Para |
|---|---|---|
| T1.1 | `fora de posição de nome e fora da chamada direta (subindo` | `fora de posição de nome (inclusive assinatura de método, acessor e membro de enum) e fora da chamada direta (subindo` |
| T1.2 | `subindo parênteses, array, espalhamento e objetos aninhados)` | `subindo parênteses, array, espalhamento de array ou de objeto e objetos aninhados)` |
| T1.3 | `(function Field({ require: isRequired })), ligação chamada require (const { require } = props) e o nome require em assinatura de método, acessor (get require()) e membro de enum (reduzir esses custos é a B-130); ampliar` | `(function Field({ require: isRequired }), const { require: r } = rules) e a ligação chamada require (const { require } = props), porque o objeto de onde vem a propriedade não é lido e ler só module deixaria passar const m = module; const { require: r } = m (REL-FIX-089, B-130); ampliar` |

Sustentação: ver a tabela "Trecho do L10" abaixo.

| Trecho do L10 | Sustentado por |
|---|---|
| "(inclusive assinatura de método, acessor e membro de enum)" | `AC3` l6 (base: 4 problemas; protótipo: 0); mutantes N0 a N4; X1 morto pelo `AC4` |
| "espalhamento de array ou de objeto" | `AC1` 3c (array), 4a e 4b (objeto); `AC3` l5 (o espalhamento fora do alvo passa); mutantes Z8, S1; X2 |
| "desestruturar a propriedade require de qualquer objeto, em declaração ou atribuição (function Field({ require: isRequired }), const { require: r } = rules)" | `AC3` c1, c2, c3 |
| "a ligação chamada require (const { require } = props)" | `AC3` c4 |
| "porque o objeto de onde vem a propriedade não é lido" | leitura (`:485` só olha `propertyName`); `AC3` c5 |
| "ler só module deixaria passar const m = module; const { require: r } = m" | `AC3` c5 (acusada hoje); execução (protótipo "receptor": 1 → 0; Node entrega em ES2017 e ES2022); T3 |
| "(REL-FIX-089, B-130)" | `AC4` (T4, T5) |
| as frases que **não** mudam do item (2) (`typeof require`, `require.resolve`, chave de objeto `createRequire`, `x['require']`, `.require` em outro receptor, `Module.prototype.require.call`, `process.mainModule.require`) | reconferidas por execução (sonda F1 a F6): iguais na base e no protótipo; as demais frases do L10 não foram refeitas (a `083` conferiu 42 de 43) |

**T2. Regra e comentários** (três acréscimos, todos linhas `+`; a forma do código é do `@dev`, os comentários são estes):

```ts
// 1) antes de `const loaderBad = …` (bloco do carregador):
  /** REL-FIX-089 (B-130): o nome é o de uma assinatura de método, de um acessor ou de um membro de enum (declara um nome, não lê o carregador). */
  const declaresName = (node: ts.Node) => (ts.isMethodSignature(node.parent) || ts.isGetAccessorDeclaration(node.parent) || ts.isSetAccessorDeclaration(node.parent) || ts.isEnumMember(node.parent))
    && node.parent.name === node
// 2) em `assignmentTarget`, entre a linha do `SpreadElement` e a do objeto literal (a linha nova é só esta):
      || ts.isSpreadAssignment(top.parent)
// 3) no laço do carregador, logo depois de `const named = …`:
    // REL-FIX-089 (B-130): declarar o nome require (assinatura de método, acessor, membro de enum) não é ler o carregador.
    if (named === 'require' && declaresName(node)) continue
```

Sustentação: `AC3` l6 (`declaresName`), `AC1` 4a e 4b (`SpreadAssignment`); mutantes N0 a N6 e S1.

**T3. Constantes e seção dos testes** (fim do arquivo, depois do `REL-FIX-088 AC4`): o bloco completo, abaixo, é o do protótipo (cabeçalho, `RF89_L10_TERMS`, `RF89_PKG`, `RF89_BOX`, `rf89Head`, quatro testes, rótulos e comentários). Comentário que **não** se escreve: "fecha toda forma de carregar o pacote" e qualquer frase que afirme cobrir o `.require` em outro receptor.

```ts
// ---------------------------------------------------------------------------
// REL-FIX-089 (B-130): carregador por apelido, as amostras que faltavam, o espalhamento de objeto e os custos do L10 (2)
// ---------------------------------------------------------------------------

/** Trechos que o L10 (2) tem de trazer (cada um aparece uma vez no L10). */
const RF89_L10_TERMS = ['inclusive assinatura de método, acessor e membro de enum', 'espalhamento de array ou de objeto', 'const m = module; const { require: r } = m', 'REL-FIX-089', 'B-130']
const RF89_PKG = "'react-error-boundary'"
/** Destino das atribuições desestruturadas (membro de objeto, para o prefer-const do lint ficar quieto). */
const RF89_BOX = 'const box: { r?: (id: string) => unknown } = {}\n'
/** Problemas do módulo de teste até o primeiro `;`, da fonte dada (arquivo:linha: motivo). */
const rf89Head = (source: string) => rf83Head(errorUseProblems(RF41_MODULE, source))

test('REL-FIX-089 AC1: o carregador por apelido falha fechado também na chave de texto, no espalhamento em module.require, no array, no aninhado e no espalhamento de objeto', () => {
  assertAccused([
    ["1a const { 'require': r } = module", RF41_MODULE, `const { 'require': r } = module\nexport const m = r(${RF89_PKG})\n`],
    ["1b module.require(...['./x'])", RF41_MODULE, "export const m = module.require(...['./x'])\n"],
    ['1c const { require } = module', RF41_MODULE, "const { require } = module\nexport const m = require('./x')\n"],
    ['3a [{ require: box.r }] = [module]', RF41_MODULE, `${RF89_BOX};[{ require: box.r }] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
    ['3b for ([{ require: box.r }] of [[module]])', RF41_MODULE, `${RF89_BOX}for ([{ require: box.r }] of [[module]]) break\nexport const m = box.r?.(${RF89_PKG})\n`],
    ['3c [...[{ require: box.r }]] = [module]', RF41_MODULE, `${RF89_BOX};[...[{ require: box.r }]] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
    ['3d ({ a: { require: box.r } } = { a: module })', RF41_MODULE, `${RF89_BOX};({ a: { require: box.r } } = { a: module })\nexport const m = box.r?.(${RF89_PKG})\n`],
    ['4a ({ ...{ require: box.r } } = module)', RF41_MODULE, `${RF89_BOX};({ ...{ require: box.r } } = module)\nexport const m = box.r?.(${RF89_PKG})\n`],
    ['4b for ({ ...{ require: box.r } } of [module])', RF41_MODULE, `${RF89_BOX}for ({ ...{ require: box.r } } of [module]) break\nexport const m = box.r?.(${RF89_PKG})\n`],
  ], LOADER_PROBLEM)
})

test('REL-FIX-089 AC2: o problema do carregador traz a linha do nó que reprova, não a do pai', () => {
  assert.deepEqual(rf89Head('export const a = [\n  1,\n  require,\n]\n'), [`${RF41_MODULE}:3: ${LOADER_PROBLEM}`], 'require em linha própria')
  assert.deepEqual(rf89Head('export const a = {\n  load:\n    module.require,\n}\n'), [`${RF41_MODULE}:3: ${LOADER_PROBLEM}`], 'module.require em linha própria')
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
    ['l6 assinatura de método, acessor e membro de enum chamados require', RF41_MODULE,
      'export interface Regras { require(campo: string): boolean }\nexport class Regra { get require() { return true } set require(v: boolean) { void v } }\nexport enum Nivel { require = 1 }\n'],
    ['l7 método e propriedade chamados require', RF41_MODULE,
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

**T4. Mensagens de falha novas** (as do guardrail não mudam, AC5):

- `AC1`: `<rótulo>: não acusado por "carregador de módulo por apelido: require ou module.require fora de chamada direta, createRequire ou argumento espalhado (L10)"` (do `assertAccused` existente).
- `AC2`: o rótulo da asserção (`require em linha própria`, `module.require em linha própria`, `elemento da desestruturação em linha própria`, `propriedade do objeto alvo em linha própria`).
- `AC3`: o rótulo da amostra (`l1 …` a `l7 …`, `c1 …` a `c5 …`).
- `AC4`: `L10 (2) ainda manda reduzir os custos na B-130` e `L10 (2) sem "<trecho>" ou com o trecho mais de uma vez`.

**T5. Célula do plano no fechamento:** a coluna "o que cobre" da B-130: "o carregador por apelido: chave de texto, espalhamento em `module.require`, linha do nó, array, espalhamento de array, objeto aninhado e espalhamento de objeto (9 fontes acusadas, `REL-FIX-089 AC1`); assinatura de método, acessor e membro de enum chamados `require` passam (`AC3`); os três custos que ficam (desestruturar `require` de qualquer objeto, em declaração e em atribuição, e a ligação chamada `require`) declarados no L10 (2) e fixados como reprovados; a restrição ao receptor `module` não foi feita porque reabre `const m = module; const { require: r } = m`" (sustentado por `AC1` a `AC4` e pela tabela do (2)).

### Regra de parada do gate

Num gate **CONCERNS** (ou FAIL) do `@qa`, **pede nova iteração do `@dev`** (só estes):
1. **Frase falsa que vai para o `main`:** qualquer trecho de T1 a T5 (ou outro comentário novo) que uma execução desminta (forma que o texto diz reprovar e passa, ou que diz passar e reprova).
2. **Regressão contra o `main`:** teste existente vermelho; `lint`, `typecheck` ou `npm test` vermelhos; "Piso de cobertura" falhando; achado no código real (`AC9`); diff fora do arquivo de teste e da story (`AC12`).
3. **Teste removido, pulado ou afrouxado:** qualquer `-` no diff além do L10, `skip`/`todo`/`only`, asserção existente editada, amostra do `AC1` a `AC3` tirada.
4. **Burla da família que a story fecha:** forma que entrega o carregador (atribuição ou declaração desestruturada de `module` por array, aninhamento, espalhamento de array ou de objeto; `module.require(...[…])`; `const { require } = module`; o nome `require` em posição de **valor** dentro de assinatura, acessor ou enum) e que o `LOADER_PROBLEM` deixa de acusar.
5. Mutante **da tabela** vivo e não equivalente.

**Não pede iteração** (vai para linha nova do plano ou fica no gate como observação): os custos declarados (c1 a c5); `.require` em outro receptor e o alias (`const m = module; const load = m.require`, limite declarado desde a `083`); forma nova fora da família acima e ainda não declarada (o L10 ganha o trecho na linha nova); mutante vivo fora da tabela e fora da família, ou equivalente (N5); frase larga mas verdadeira; números de tempo; CI, Turbopack e CodeRabbit não executados localmente.

**Máximo: 2 iterações do `@dev`** depois do primeiro gate. Se o terceiro gate ainda pedir iteração por um item da lista acima, **escalar ao orquestrador** com o achado.

## Mutantes que `@dev` e `@qa` devem matar

Cada mutante aplicado **sozinho** ao arquivo **depois** dos acréscimos, com a contagem do trecho trocado conferida por script (x1 em todos). Resultado medido pelo `@sm` em cópia `git archive` de `e3b035d` com o protótipo (arquivo mais `guardrails-sem-import` = 45 testes; script `mutants.py`, saída `mutants-proto.txt`). "morto (1/45)" = cai 1 teste, pela mensagem da regra, nunca por "trecho não encontrado". Na base (41 testes), Y1, Y2, Y5a, Y5b, Y5c, Y8, Y13, Z7, Z8, Z9, Z11, Z12, Z13 e Z15 ficam **vivos 0/41**.

| # | Mutação | Na base (41) | No protótipo (45) | Mata |
|---|---|---|---|---|
| Y1 | desestruturação só com chave identificador | **vivo (0/41)** | morto (1/45) | AC1 (1a) |
| Y2 | espalhamento só com `require` identificador | **vivo (0/41)** | morto (1/45) | AC1 (1b) |
| Y5a | linha do pai, `require` como valor | **vivo (0/41)** | morto (1/45) | AC2 (`require` em linha própria) |
| Y5b | linha do pai, `module.require` como valor | **vivo (0/41)** | morto (1/45) | AC2 (`module.require` em linha própria) |
| Y5c | linha do pai, elemento da desestruturação | **vivo (0/41)** | morto (1/45) | AC2 (elemento da desestruturação em linha própria) |
| Y8 | acusa o literal de texto `require` em posição de nome | **vivo (0/41)** | morto (1/45) | AC3 (l1) |
| Y13 | receptor `module` por texto contido | **vivo (0/41)** | morto (1/45) | AC3 (l2) |
| Z7 | subida sem array | **vivo (0/41)** | morto (1/45) | AC1 (3a) |
| Z8 | subida sem espalhamento de array | **vivo (0/41)** | morto (1/45) | AC1 (3c) |
| Z9 | subida sem objeto aninhado | **vivo (0/41)** | morto (1/45) | AC1 (3d) |
| Z11 | `for-of` e `for-in` em qualquer parte do laço | **vivo (0/41)** | morto (1/45) | AC3 (l3) |
| Z12 | qualquer operador binário no lugar de `=` | **vivo (0/41)** | morto (1/45) | AC3 (l4) |
| Z13 | linha do objeto em vez da propriedade | **vivo (0/41)** | morto (1/45) | AC2 (propriedade do objeto alvo em linha própria) |
| Z15 | sem subida nenhuma | **vivo (0/41)** | morto (1/45) | AC1 (3a) |
| S1 | sem subir pelo `SpreadAssignment` | n/a (a regra ou o texto novo não existe) | morto (1/45) | AC1 (4a) |
| N0 | sem a isenção do nome declarado (`if (false) continue`) | n/a (a regra ou o texto novo não existe) | morto (1/45) | AC3 (l6) |
| N1 | `declaresName` sem assinatura de método | n/a (a regra ou o texto novo não existe) | morto (1/45) | AC3 (l6) |
| N2 | `declaresName` sem `get` | n/a (a regra ou o texto novo não existe) | morto (1/45) | AC3 (l6) |
| N3 | `declaresName` sem `set` | n/a (a regra ou o texto novo não existe) | morto (1/45) | AC3 (l6) |
| N4 | `declaresName` sem membro de enum | n/a (a regra ou o texto novo não existe) | morto (1/45) | AC3 (l6) |
| N5 | `declaresName` sem conferir que é o nome (`node.parent.name === node`) | n/a (a regra ou o texto novo não existe) | **vivo (0/45)** | **vivo, equivalente** (o `tsc` recusa `enum E { a = require }`, `TS18033`) |
| N6 | `declaresName` para qualquer declaração com nome | n/a (a regra ou o texto novo não existe) | morto (1/45) | AC1 (1c) |
| X1 | L10 sem `inclusive assinatura de método, acessor e membro de enum` | n/a (a regra ou o texto novo não existe) | morto (1/45) | AC4 |
| X2 | L10 sem `espalhamento de array ou de objeto` | n/a (a regra ou o texto novo não existe) | morto (1/45) | AC4 |
| X3 | L10 sem `const m = module; const { require: r } = m` | n/a (a regra ou o texto novo não existe) | morto (1/45) | AC4 |
| X4 | L10 sem `B-130` | n/a (a regra ou o texto novo não existe) | morto (1/45) | AC4 |
| X5 | L10 volta a dizer `reduzir esses custos é a B-130` | n/a (a regra ou o texto novo não existe) | morto (1/45) | AC4 |

27 mutantes: 26 mortos pela mensagem da regra, 1 vivo e equivalente (N5).

Mutação de cada um: Y1 `staticName(node.propertyName) === 'require'` → só identificador; Y2 `loaderCall(unwrap(node.expression))` → só `require` identificador; Y5a, Y5b, Y5c e Z13 `loaderBad(node)` → `loaderBad(node.parent)` no ponto correspondente; Y8 acusa o literal de texto `require` também em posição de nome; Y13 `receiver.text === 'module'` → `includes('module')`; Z7 a Z9 tiram da subida o array, o `SpreadElement` e o objeto aninhado; Z11 tira `parent.initializer === top`; Z12 tira `operatorToken.kind === EqualsToken`; Z15 `top = top.parent` → `break`; S1 tira a linha do `SpreadAssignment`; N0 `if (false) continue`; N1 a N4 tiram um dos quatro tipos de `declaresName`; N5 tira `node.parent.name === node`; N6 troca `declaresName` por "qualquer declaração com nome"; X1 a X5 tiram ou desfazem um trecho do L10.

**N5 é equivalente para código que o `tsc` aceita:** o único filho de assinatura, acessor ou enum que não é o nome e é `require` é o inicializador de enum (`enum E { a = require }`), que o `tsc` recusa (`TS18033`, medido); o `@dev` pode deixá-lo vivo ou acrescentar essa fonte ao `AC1` (decisão 6).

## Tarefas (ordem TDD)

- [ ] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, a `REL-FIX-083` (story e gate: `AC2`, `RF83_LEGIT`, os comentários L10, TEST-RF83-02 a 05), a `REL-FIX-088` (seção "Fronteira com a B-130") e `erros-nos-componentes.test.ts` (`:17`, `:458-489`, `:1637-1667`, `:1695-1764`, `:1858-1869`).
- [ ] Base: contagens do arquivo (38), do arquivo mais `guardrails-sem-import` (41), da pasta (928) e do `npm test` (2459) na cabeça do worktree; cópia `git archive HEAD` do repositório inteiro fora da árvore, `web/node_modules` por link.
- [ ] **Vermelho (AC1, AC3, AC4):** as constantes, `rf89Head` e os quatro testes, **sem** as três linhas de regra e **sem** a troca do L10; ver `AC1`, `AC3` e `AC4` caírem (e `AC2` verde por desenho).
- [ ] **Verde:** `declaresName` e a linha `continue`, a linha do `SpreadAssignment`; ver 45/45; varredura real (`REL-FIX-027 AC8/AC10`) 0 problema.
- [ ] **Comentário:** as três trocas do L10 (T1), exatamente como estão; `AC4` verde.
- [ ] Conferir AC7 (`git diff -U0`: só `+`, salvo o L10), AC6 (contagens), AC8, AC9, AC12, AC13.
- [ ] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` ("Piso de cobertura: OK.") e a pasta `guardrails`.
- [ ] Mutantes (AC10): cada um sozinho em cópia; registrar `falhou/total` e o teste que caiu; apagar a cópia.
- [ ] Frase a frase do L10 (T1): cada trecho conferido por execução na cabeça (a tabela é o roteiro).
- [ ] Marcar as caixas, preencher a File List real, o Dev Agent Record e o Change Log.

## Riscos

1. **Frase falsa no comentário de limites.** É o que mais custou rodadas de gate nas stories da família (o L10 (2) da `083`, duas vezes). Mitigação: texto exato em T1, cada trecho com teste ou execução, `AC3` fixando cada custo como reprovado e cada "passa" como limpo, `AC4` contando ocorrências.
2. **`declaresName` isenta nome em posição de valor.** Só se o `node.parent.name === node` for tirado (N5, equivalente pelo `tsc`) ou se a isenção valer para qualquer declaração (N6, morto por `1c`). O `continue` não pula outra regra do mesmo nó.
3. **Falso positivo novo.** A única regra que passa a reprovar mais é o espalhamento de objeto no alvo de atribuição; legítimos `l5` limpos; 0 no real.
4. **Colisão com a B-139 no fim do arquivo.** Conflito textual simples (ver "Fronteira").
5. **`1c` não roda em CommonJS puro** (o invólucro já declara `require`): é amostra de texto que fixa o "falha fechado" (mutante N6); não é prova de entrega.
6. **Os três custos que ficam** continuam barrando código honesto; a única saída segura seria ler o receptor, que reabre o alias (decisão 3).
7. **Totais mudam se o `main` andar.** Base 2459 e pasta 928 são de `e3b035d`: "base mais 4".
8. **Caractere invisível** em edição futura (AC13).

## Fora de escopo

- Qualquer mudança em `web/src`, em `.github/` e em `supabase/`.
- **A B-139** inteira (ajudante, tipo de importação, expressão regular, texto JSX, as testemunhas e o `AC4` por trecho da `088`) e o L11.
- Restringir a desestruturação ao receptor `module` (alternativa C da D3: reabre o alias) e qualquer leitura de tipo ou de escopo do receptor.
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

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/erros-nos-componentes.test.ts` | por acréscimo (protótipo: `+72 -1`): `declaresName` (com comentário), a linha do `SpreadAssignment` em `assignmentTarget` e a linha `continue` no laço do carregador; `RF89_L10_TERMS`, `RF89_PKG`, `RF89_BOX`, `rf89Head` e os testes `REL-FIX-089 AC1` a `AC4` (fim do arquivo); o L10 (`:17`, só texto, a única linha `-`) |
| `docs/stories/REL-FIX-089.guardrail-dos-componentes-carregador-por-apelido-amostras-custos-e-espalhamento-de-objeto-so-teste.md` | esta story (caixas, File List real, Dev Agent Record, Change Log) |

Nenhum arquivo de `web/src`, `.github/`, `supabase/` nem `.aiox-core/`.

## Decisões abertas para o `@po` (propostas do `@sm`)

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

## Texto proposto para o plano (proposta do `@sm`)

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

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-14 | `@sm` (River) | Rascunho (Draft) do item B-130 a partir da linha do plano, da `REL-FIX-083` e da `REL-FIX-088`: reprodução por execução em cópia de `e3b035d` (formas dos quatro itens com `tsc`, `eslint`, sonda e Node; `swc` do `next` para o espalhamento de objeto), 14 mutantes vivos na base, alternativas D1 a D3 (incluindo a restrição ao receptor `module`, medida e recusada por reabrir o alias), protótipo (arquivo `+72 -1`, 45/45, pasta 932, `npm test` 2463/2463, `lint` 0, `typecheck` 0), 27 mutantes, textos exatos (L10, regra, testes), divergências da linha e dez decisões do `@po`. |
