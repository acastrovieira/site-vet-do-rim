# REL-FIX-013 — O piso de cobertura de `src/lib/**` junta os registros repetidos do mesmo arquivo no lcov (hoje fica com o último, e a ordem muda)

**Status:** Draft
**Tipo:** correção de confiabilidade do gate (SDC) · **Data:** 2026-12-06 · **Validação:** pendente (@po)
**Origem:** item B-44 de `docs/plano-conclusao-2026-12.md:103` ("Piso de cobertura de `src/lib/**` medido de forma não determinística", achado COV-LF7-01 do gate da `LAB-FIX-007`, medium, pré-existente; critério do plano: "Teste de unidade do verificador com lcov de dois registros do mesmo arquivo (cobertura de um não contida no outro) que falha antes e passa depois; 6 execuções seguidas de `npm test` dão os mesmos números de `storage.ts` e de `src/lib/**`; nenhum piso de `tests/coverage-floor.json` rebaixado; lint, typecheck e test verdes").
**Executor:** @dev · **Gate:** @qa · **Estimativa:** 0,5 dia (plano). Sem banco, sem migration, sem E2E, sem mudança de tela, sem código de produção do app.

## Problema

O `npm test` mede a cobertura de `src/**` com a cobertura nativa do Node e grava `web/coverage/lcov.info` (`web/scripts/run-unit-tests.mjs:46-55`). Em seguida o verificador do piso lê esse lcov (`web/scripts/check-coverage-floor.mjs:61-65`).

O lcov traz **vários registros `SF:` do mesmo arquivo**. O teste `web/tests/unit/lab-free-cache-entre-abas.test.ts` importa `src/lib/lab-free/storage.ts` uma vez por "aba" simulada, com query string (`:32` define `STORAGE_MODULE`, `:35-37` faz `import(`${STORAGE_MODULE}?aba=${moduleInstance}`)`). Cada instância do módulo tem a sua cobertura, e o lcov traz uma por registro, com o caminho sem a query.

`parseLcov` (`web/scripts/lib/coverage-floor.mjs:92-110`) guarda **um registro por arquivo**: no `end_of_record` faz `records.set(current.file, current)` (`:102`), que **sobrescreve** o anterior. Vale o último registro do arquivo no lcov, e a ordem dos registros repetidos muda de uma execução para outra. Cada instância cobre uma parte diferente do módulo (o teste de cada aba exercita um caminho), então o número do arquivo, e com ele o de `src/lib/**`, depende de qual instância veio por último.

É um gate que decide por sorteio: o piso de funções de `src/lib/**` (92%) está a 0,40 ponto da medida baixa (92,40%), e qualquer story que tire esse pouco de cobertura de funções fica vermelha só em parte das execuções do CI.

## Valor

O número que o gate compara com o piso passa a depender só do código e dos testes, não da ordem em que o Node escreveu o lcov. O CI deixa de ficar vermelho (ou verde) por acaso, e ninguém precisa repetir a execução para saber se a story piorou a cobertura.

## O que já existe (conferido por leitura e por execução, 2026-12-06, worktree em `6d5fa7a`)

### Medição (o que a linha do plano afirma, conferido)

`npm test` na raiz do worktree, 3 execuções seguidas, todas com exit 0 (o piso passou nas três). `web/coverage/lcov.info` copiado de cada uma e analisado com um script de rascunho fora do repositório.

| Execução | Registros `SF:` no lcov | Arquivos com `SF:` repetido | `storage.ts` (último registro, o que o verificador usa) | `src/lib/**`: linhas / branches / funções | `src/**` (total, só relatório) |
|---|---:|---|---|---|---|
| 1 | 161 | só `src/lib/lab-free/storage.ts`, 49 registros | LF 748, LH 484 (**64,71%**); FNF 65, FNH 36; BRF 88, BRH 38 | 92,40% / 92,33% / **92,40%** | 42,50% |
| 2 | 161 | só `storage.ts`, 49 | LF 748, LH 595 (**79,55%**); FNF 69, FNH 50; BRF 171, BRH 145 | 93,22% / 93,21% / **93,82%** | 42,79% |
| 3 | 161 | só `storage.ts`, 49 | LF 748, LH 484 (**64,71%**); FNF 65, FNH 36; BRF 88, BRH 38 | 92,40% / 92,33% / **92,40%** | 42,50% |

- Confirmado: 49 registros de `storage.ts` nas três execuções; `storage.ts` sai com 64,71% ou 79,55% de linhas (484/748 ou 595/748); `src/lib/**` oscila (funções 92,40% ou 93,82%; o plano cita 92,38% e 93,80%, medidos em cabeças anteriores: a diferença de décimos vem de a base ter mudado, não é contradição). Duas das três execuções caíram no valor baixo.
- **O que a linha do plano não diz:** não é só funções. Linhas e branches de `src/lib/**` também oscilam (92,40% ou 93,22% de linhas; 92,33% ou 93,21% de branches). O piso de linhas é 90 e o de branches 90 (`web/tests/coverage-floor.json:9-11`), então a margem baixa de linhas e de branches é de 2,3 a 2,4 pontos; a de funções (piso 92) é de 0,40.
- O verificador **não imprime** `storage.ts`: o relatório (`formatCoverageReport`, `coverage-floor.mjs:251-`) mostra só a linha do escopo `src/lib/**`, a de `src/app/api/**`, o total `src/**` e os arquivos de `porArquivo` (que não incluem `storage.ts`). Os números de `storage.ts` acima vieram da leitura do `lcov.info` (`parseLcov`), não do relatório. A AC6 trata disso.
- **Não medido:** só 3 execuções, não as 6 do critério do plano (a AC6 as exige do @dev). Não conferi a causa da ordem (o plano atribui ao "Node guarda a cobertura de cada instância separada" e à ordem de leitura dos arquivos de cobertura do V8; observei o efeito, 49 registros com a query removida do `SF:`, não o mecanismo dentro do Node). Não conferi o CI (Node 22.18.0; localmente 22.23.5). Não sei quantas instâncias o teste das abas cria por execução (49 registros inclui, no mínimo, o import sem query, que outros testes também fazem; `frontend-safety.test.ts` também carrega `storage.ts`).

### Formato real dos registros repetidos (das três execuções; mesmos fatos nas três)

Os 49 registros ocupam posições contíguas no arquivo (67 a 115 de 161). Cada um tem `FN`/`FNDA`/`FNF`/`FNH`, `BRDA`/`BRF`/`BRH` e `DA`/`LF`/`LH`.

| Aspecto | O que os 49 registros mostram | Consequência para a junção |
|---|---|---|
| Linhas (`DA`) | **Mesmo conjunto de linhas em todos** (`LF` = 748 em todos; 1 conjunto distinto de números de linha). Muda só o contador e, portanto, quais linhas têm acerto: 33 conjuntos distintos de "linhas executadas", `LH` de 409 a 605. A união tem 748 linhas, **705 executadas (94,25%)** | Junção por linha é segura: soma/`ou` dos acertos por número de linha. Nenhuma instância sozinha chega perto do conjunto unido (máximo 605) |
| Funções (`FN`/`FNDA`) | **Conjuntos diferentes**: `FNF` de 61 a 71, 14 conjuntos distintos de funções declaradas. As funções anônimas têm nome gerado (`anonymous_N`) e o mesmo nome aparece em **linhas diferentes** em instâncias diferentes (24 nomes com mais de uma linha, ex. `anonymous_48` nas linhas 616, 619 e 623). Dentro de um registro nenhum nome se repete | Chave **por nome não serve** (o nome identifica funções diferentes). Chave por `(nome, linha)` infla a contagem (134 pares distintos). Chave por **linha de declaração** (e, na mesma linha, a ordem de declaração) dá 76 funções, 70 executadas, na união |
| Ramos (`BRDA`) | **Numeração de bloco não bate entre instâncias**: das 56 linhas com ramo em dois registros comparados, em 54 o número do bloco é diferente (ex. linha 119: bloco 3 num registro, 2 no outro). 14 variantes de FN e 34 de BRDA. `BRF` de 61 a 171 | Chave literal `(linha, bloco, ramo)` conta o mesmo ramo várias vezes: união de 1.479 ramos, 889 executados, e `src/lib/**` ficaria com **83,27% de branches, abaixo do piso 90** (ver abaixo). A chave tem de ser **independente do número do bloco** |
| Entre execuções | Para os 112 arquivos de registro único, os totais (`LF`, `LH`, `BRF`, `BRH`, `FNF`, `FNH`) são **idênticos nas três execuções**, e o conjunto de linhas, de funções e de ramos executados também. Muda só a **ordem** de `FN`/`BRDA` e, com ela, o número do bloco e o sufixo `anonymous_N` | Reforça: o número do bloco e o nome anônimo não são identidade estável nem entre execuções do mesmo arquivo |
| Hit "`-`" em `BRDA` | Não ocorre nestes lcovs (`grep`: nenhuma linha `BRDA` terminada em `,-`). O formato lcov permite; não sei se o Node o emite em outros casos | Tratar `-` como 0 acerto, por segurança |

### Como o verificador calcula as porcentagens hoje

- **A partir dos totais, não recontando.** `parseLcov` só lê as linhas `LF|LH|BRF|BRH|FNF|FNH:<número>` (`coverage-floor.mjs:105`) e devolve por arquivo `{ file, LF, LH, BRF, BRH, FNF, FNH }`. Ignora `DA`, `FN`, `FNDA` e `BRDA` (`:100-107`).
- `evaluateCoverage` soma esses totais por escopo (`:165-169`): linhas = `ΣLH / (ΣLF + linhas físicas dos arquivos não carregados)`; branches = `ΣBRH/ΣBRF`; funções = `ΣFNH/ΣFNF` (`:171-176`). `exigirTodosCarregados` olha `record.FNH === 0` (`:203`); `porArquivo` usa o mesmo registro (`:212-215`); o total `src/**` usa `LF`/`LH` (`:236-243`).
- O formato devolvido por `parseLcov` é conferido por `deepEqual` em `web/tests/unit/coverage-floor.test.ts:87-99`, e todos os testes existentes do verificador montam lcov **só com os totais** (`record()`, `coverage-floor.test.ts:58-68`, sem `DA`/`FN`/`BRDA`).
- Consequência para a junção: para os arquivos de registro único nada muda (continua valendo o total). Só os arquivos repetidos precisam dos detalhes (`DA`, `FN`/`FNDA`, `BRDA`) para recalcular `LF/LH`, `FNF/FNH`, `BRF/BRH` da união.

### O que a junção muda no número medido (protótipo de rascunho, fora do repositório)

Protótipo que junta os registros repetidos por união e alimenta o `evaluateCoverage` real, sobre os três `lcov.info` acima. **Não é o código da story**; só mostra o tamanho do efeito e que a chave de ramo importa.

| Junção | `storage.ts` | `src/lib/**` linhas / branches / funções | Piso passa? |
|---|---|---|---|
| Hoje (último registro), execuções 1 / 2 / 3 | LH 484, 595, 484 de 748 | 92,40 / 92,33 / 92,40; 93,22 / 93,21 / 93,82; 92,40 / 92,33 / 92,40 | sim nas três |
| União por linha; função por linha de declaração + ordem na linha; ramo por linha + ordem do bloco na linha + índice do ramo, execuções 1 / 2 / 3 | LF 748, LH 705; FNF 76, FNH 70; BRF 238, BRH 201 (**igual nas três**) | **94,03 / 93,02 / 95,64 nas três** | sim |
| Mesma união, mas ramo pela chave literal `(linha, bloco, ramo)` (execução 1) | BRF 1.479, BRH 889 | 94,03 / **83,27** / 95,32 | **não** (branches abaixo de 90) |

A chave de ramo por "linha + ordem do bloco na linha" é **heurística, não provada**: dá o mesmo número nas três execuções, mas não sei se identifica o mesmo ramo em todos os casos (duas expressões na mesma linha com blocos em ordem diferente entre instâncias). Uma variante por linha + índice do ramo, sem a ordem do bloco, dava resultados que variavam de execução para execução (colisão de ramos distintos na mesma linha) e foi descartada. A escolha da chave é decisão do @dev com o @qa, validada pelas ACs 3 e 6.

### Arquivos com registro repetido além de `storage.ts`

Nenhum, nas três execuções (os outros 112 arquivos aparecem uma vez). Nada impede que outro teste passe a importar um módulo com query string e crie o mesmo problema, por isso a regra vale para qualquer arquivo, não só `storage.ts` (AC1 a AC4).

### Onde o piso está

`web/tests/coverage-floor.json`: `src/lib/**` linhas 90, branches 90, funções 92 (`:9-11`); `src/app/api/**` 91/78/93. `historico` com a catraca (`checkCoverageFloorHistory`, `coverage-floor.mjs:294-`): valor não cai sem `motivoBaixa`, e os valores atuais têm de ser iguais aos da última entrada.

## Comportamento esperado

1. **Arquivo repetido no lcov é unido, não sobrescrito.** Para cada arquivo com mais de um registro `SF:`, o verificador calcula `LF/LH`, `FNF/FNH` e `BRF/BRH` da **união**: linha executada se algum registro a executou; função executada se alguma instância a executou; ramo executado se alguma instância o executou. `LF`, `FNF` e `BRF` são o número de elementos distintos da união.
2. **O resultado não depende da ordem dos registros** (nem da ordem das linhas `DA`/`FN`/`BRDA` dentro de cada um).
3. **Arquivo de registro único não muda de comportamento**: continua valendo o total do próprio registro (`LF/LH/...`), o formato devolvido por `parseLcov` e os testes existentes sem edição.
4. **Se a união não puder ser feita com segurança, o verificador recusa** com mensagem objetiva (só caminho do arquivo e motivo; sem PII), em vez de escolher um registro: registros repetidos sem as linhas de detalhe, conjuntos de linhas `DA` diferentes entre os registros do mesmo arquivo (hoje não ocorre: 1 conjunto em 49) ou contagem incoerente. A decisão fina do que é "não pode" fica para o @po (D1, D2).
5. **Nenhum piso muda.** `tests/coverage-floor.json` fica como está (D3).

## Critérios de Aceitação

1. **AC1 — junção por união, caso mínimo.** Teste de unidade do verificador (`web/tests/unit/coverage-floor.test.ts`, ou arquivo ao lado) com lcov sintético de **dois registros do mesmo arquivo em que a cobertura de um não está contida na do outro** (ex.: o registro A executa as linhas 1 a 3 e a função `f`; o registro B executa as linhas 3 a 5 e a função `g`; a união executa 1 a 5, `f` e `g`). `parseLcov` devolve **um** registro desse arquivo, com `LF/LH`, `FNF/FNH` e `BRF/BRH` da união, e `evaluateCoverage` passa a medir esse valor (afirmar `measured.linhasEscopoInteiro`, `funcoes` e `branches` do escopo).
2. **AC2 — independência da ordem.** O mesmo lcov com os dois registros em ordem trocada (e, em outro caso, com as linhas de detalhe embaralhadas dentro de um registro) dá **exatamente** o mesmo registro e o mesmo `measured`. O teste também cobre mais de dois registros (ao menos 3).
3. **AC3 — chave de função e de ramo não depende de nome anônimo nem de número de bloco.** Teste com duas instâncias em que a mesma função anônima tem nomes diferentes (`anonymous_17` numa, `anonymous_18` na outra) e o mesmo ramo tem número de bloco diferente: a união conta **uma** função e **um** ramo, não duas. Teste com dois ramos distintos na mesma linha: contam **dois**.
4. **AC4 — falha antes, passa depois.** O @dev registra a execução dos testes das AC1 a AC3 contra a árvore **sem** a mudança (reprovam: o verificador fica com o último registro) e depois com ela (todos verdes), com o comando e a saída resumida no Dev Agent Record.
5. **AC5 — sem regressão.** Os testes existentes de `coverage-floor.test.ts` (inclusive `parseLcov` com `deepEqual` no formato, `:87-99`) continuam verdes **sem edição**; arquivo de registro único (com ou sem linhas de detalhe) mede o mesmo que hoje.
6. **AC6 — 6 execuções seguidas dão o mesmo número.** Depois da mudança, 6 execuções seguidas de `npm test` na raiz, com os mesmos números em todas: (a) a linha de `src/lib/**` do relatório (linhas, branches, funções); (b) os totais de `src/lib/lab-free/storage.ts` lidos do `coverage/lcov.info` por `parseLcov` (o relatório **não** imprime `storage.ts`; o @dev registra o comando usado). Tabela execução a execução no Dev Agent Record. Se as 6 não forem idênticas, a story não passa.
7. **AC7 — nenhum piso rebaixado, teste das abas intacto.** `web/tests/coverage-floor.json` sem diferença no diff (D3); `web/tests/unit/lab-free-cache-entre-abas.test.ts` sem diferença no diff.
8. **AC8 — caso que não pode ser unido.** Teste de unidade para o caso de recusa decidido em D1 (ex.: dois registros do mesmo arquivo sem linhas de detalhe, ou com conjuntos de linhas `DA` diferentes): o verificador sai com código != 0 e mensagem com o caminho do arquivo, sem escolher um registro.
9. **AC9 — gate de saída.** Da raiz: `npm run lint`, `npm run typecheck`, `npm test` e `npm run check:migrations` verdes. `npm run check:predeploy` não é exigido (a story não mexe em migration, edge nem build); se o @dev o rodar, registrar.
10. **AC10 — escopo do diff.** `git diff --name-only` contém só `web/scripts/lib/coverage-floor.mjs`, `web/tests/unit/coverage-floor.test.ts` (ou arquivo de teste novo ao lado), esta story e, se o @po aceitar (D6), a nota de rastreio do plano. Nada em `src/`, `supabase/`, `.github/`, `web/scripts/check-coverage-floor.mjs` ou `run-unit-tests.mjs` sem justificativa no Dev Agent Record.
11. **AC11 — mutações do @qa** (cada uma aplicada, testes rodados, desfeita; todas mortas pela suíte do verificador):

    | Mut. | Mutação | Teste que deve matar |
    |---|---|---|
    | M1 | Voltar a `records.set(current.file, current)` sem união | AC1 |
    | M2 | Unir com interseção em vez de união (executado só se todos executaram) | AC1 |
    | M3 | Guardar o primeiro registro em vez do último | AC1 e AC2 |
    | M4 | Chave de função por nome anônimo | AC3 |
    | M5 | Chave de ramo `(linha, bloco, ramo)` literal | AC3 |
    | M6 | Chave de ramo só por linha (colapsa ramos distintos da mesma linha) | AC3 (dois ramos na mesma linha) |
    | M7 | Somar `LF` dos registros em vez de contar linhas distintas | AC1 |
    | M8 | Aplicar a junção também a arquivo de registro único e perder o total | AC5 |

    Mutantes equivalentes, se houver, são declarados com o motivo.

## Tarefas

- [ ] 1. Escrever os testes das AC1 a AC3 e AC8 contra a árvore atual e registrar a falha (AC4).
- [ ] 2. `web/scripts/lib/coverage-floor.mjs`: `parseLcov` acumula os registros repetidos do mesmo arquivo e calcula a união de `DA`, `FN`/`FNDA` e `BRDA` com as chaves de D2; mantém o formato `{ file, LF, LH, BRF, BRH, FNF, FNH }` e o comportamento de registro único (AC1, AC2, AC3, AC5).
- [ ] 3. Recusa do caso não unível, se o @po decidir assim (D1) (AC8).
- [ ] 4. Rodar `coverage-floor.test.ts`, depois `npm run lint`, `npm run typecheck`, `npm test` e `npm run check:migrations` na raiz (AC5, AC9).
- [ ] 5. 6 execuções seguidas de `npm test` e a tabela (AC6); conferir `git diff --stat` do piso e do teste das abas (AC7, AC10).
- [ ] 6. Preparar para o @qa as mutações da AC11, File List, Dev Agent Record, Change Log.

## Riscos

- **Chave de ramo errada.** A numeração de bloco do `BRDA` não é estável (nem entre instâncias, nem entre execuções). Uma chave que colapsa ramos distintos subconta (sobe a porcentagem sem merecer); uma que não os junta superconta e derruba o piso de branches de `src/lib/**` de forma enganosa (83,27% medido com a chave literal). Mitigação: AC3 e AC6; o @qa confere a chave com mutações M5 e M6.
- **A junção sobe o número medido sem subir o piso.** `storage.ts` sai de 64,71 a 79,55% para 94,25% de linhas; `src/lib/**` de 92,40 a 93,82% de funções para cerca de 95,6%. O piso de funções (92) passa a ter folga de cerca de 3,6 pontos em vez de 0,40, ou seja, protege menos contra queda real. Subir o piso é decisão separada (D3).
- **Recusa em excesso.** Se a recusa for larga demais, o `npm test` fica vermelho para quem importar um módulo com query string. Mitigação: recusar só o que a união não consegue calcular (D1).
- **Cobertura mascarada pelas abas.** Hoje a cobertura de `storage.ts` já é (por acaso) a de uma instância qualquer; depois será a soma das 49. Isso é o número certo para "o módulo é exercitado pela suíte", mas uma instância sozinha pode não ser (nenhuma passa de 605/748). Não é problema novo, só passa a aparecer.
- **Outro arquivo de teste com query string.** Não existe hoje (só `storage.ts` repete), mas o defeito voltaria sem aviso; a regra geral das AC1 a AC4 cobre.

## Fora de escopo

- Mexer em `web/tests/unit/lab-free-cache-entre-abas.test.ts` ou em qualquer outro teste para evitar as instâncias (o plano proíbe).
- Rebaixar piso de `tests/coverage-floor.json`; subir piso (D3).
- Mudar `run-unit-tests.mjs` (cobertura, reporters, glob) ou `check-coverage-floor.mjs`, a menos que a decisão D4 peça (impressão de `storage.ts`).
- `src/app/api/**` (nenhum arquivo repetido nele).
- CI, E2E, banco, migrations, calculadoras.

## Limites de verificação (declarados)

- 3 execuções do `npm test` no worktree (Node 22.23.5), não 6; nenhuma no CI (Node 22.18.0 segundo o `historico` do piso).
- O mecanismo dentro do Node (por que o lcov traz uma instância por registro e por que a ordem muda) **não** foi investigado; só o efeito.
- O protótipo da união é de rascunho e não está no repositório; os números dele valem como ordem de grandeza e como evidência de que a chave de ramo importa, não como valor esperado das ACs.
- Não conferido: se o Node 22.18.0 do CI emite os mesmos formatos de `FN`/`BRDA` (nomes `anonymous_N`, numeração de bloco) do Node 22.23.5 local.
- CodeRabbit só no WSL do dono: não executado.

## Decisões abertas para o @po

- **D1 — União ou recusa?** O plano admite as duas ("junta … ou recusa lcov com arquivo repetido"). **Evidência:** recusar *tudo* faz o `npm test` falhar hoje (49 registros repetidos de `storage.ts`, e o plano proíbe mexer no teste das abas); logo só a união resolve sem tocar o teste. **Recomendação:** unir; recusar apenas o que a união não consegue calcular com segurança (registros repetidos sem linhas de detalhe, ou com conjuntos de linhas `DA` diferentes entre si; hoje nenhum dos dois ocorre). O @po confirma esse limite.
- **D2 — Chave de função e de ramo.** Nome de função anônima e número de bloco não identificam nada entre instâncias (ver tabela do formato). **Recomendação:** `DA` por número de linha; função por linha de declaração (com a ordem de declaração quando houver duas na mesma linha, o que ocorre em 11 registros do lcov); ramo por linha + ordem do bloco entre os blocos da mesma linha + índice do ramo. É heurística: o @po decide se aceita ou se prefere uma regra mais conservadora para ramos (por exemplo, usar na junção só linhas e funções e deixar o ramo do arquivo repetido como o valor mais baixo entre os registros, o que mantém o determinismo só se a escolha do "mais baixo" for independente da ordem). Se o @po preferir a opção conservadora, a AC3 muda.
- **D3 — Piso.** O plano proíbe rebaixar; subir não é pedido. **Recomendação:** `tests/coverage-floor.json` intocado (AC7). Subir o piso (por exemplo, funções de 92 para algo perto do novo medido) fica para outra story, com a regra `max(provisório, floor(medido) − 1)` do `@qa` e entrada no `historico`.
- **D4 — Relatório mostra `storage.ts`?** Hoje o relatório não imprime `storage.ts`, e o critério do plano cita "os mesmos números de `storage.ts`". **Recomendação:** não mexer no relatório; o @dev lê `storage.ts` do lcov com `parseLcov` na AC6 e registra o comando. Se o @po quiser o número de `storage.ts` impresso a cada `npm test`, é uma entrada em `porArquivo` com `aPartirDe` e fica **fora** desta story (mexe no piso).
- **D5 — Acerto de linha.** O que conta como "executada" na união: contador `> 0` em algum registro. **Recomendação:** sim (soma ou `ou` dão o mesmo resultado para a porcentagem).
- **D6 — Plano.** Mudar a linha B-44 (por exemplo, citar que linhas e branches também oscilam e que a chave de ramo é o ponto delicado)? **Recomendação:** o @po/@pm decide; esta story não edita o plano.

## Fatos do código que divergem do plano ou do achado

- O plano diz que a oscilação é de `storage.ts` e de funções de `src/lib/**`; medi que **linhas e branches** de `src/lib/**` também oscilam (ver tabela de medição), sempre pelo mesmo motivo.
- O plano propõe a união "por ramo (`BRDA`)"; com a chave literal do lcov (`linha,bloco,ramo`), a união **derruba o piso de branches** de `src/lib/**` (83,27% medido contra o piso 90), porque o número do bloco muda entre instâncias. A união por ramo só funciona com chave independente do bloco.
- O plano diz "6 execuções … os mesmos números de `storage.ts`"; o verificador não mostra `storage.ts`, só o escopo. Os números de `storage.ts` têm de vir do lcov (D4).
- As linhas de `parseLcov` citadas no plano (`:92-110`) conferem com o código em `6d5fa7a`.

## Dev Notes (conferido no código, 2026-12-06)

- `parseLcov` é exportado e chamado por `check-coverage-floor.mjs:61-65` e por `coverage-floor.test.ts`; `evaluateCoverage` consome `Map<arquivo, { LF, LH, BRF, BRH, FNF, FNH }>`. Manter esse contrato evita mexer em mais nada.
- `coverage-floor.mjs` não tem dependência externa (só `node:fs`, `node:path`, `node:util`). Manter assim.
- Formato lcov (o que o Node emite aqui): `SF:`, `FN:<linha>,<nome>`, `FNDA:<acertos>,<nome>`, `FNF`, `FNH`, `BRDA:<linha>,<bloco>,<ramo>,<acertos>`, `BRF`, `BRH`, `DA:<linha>,<acertos>`, `LF`, `LH`, `end_of_record`. Em alguns registros as linhas vêm em ordem diferente entre execuções.
- Os testes existentes do verificador usam lcov sintético só com totais; os novos precisam de `DA`, `FN`/`FNDA` e `BRDA`. Não depender da cobertura real da suíte (o arquivo diz isso no cabeçalho, `coverage-floor.test.ts:1-2`).
- Sem PII: os lcov de teste usam caminhos fictícios (`src/lib/a.ts`), sem dado clínico.

## File List

*(vazia; o @dev preenche ao implementar)*

## Registro do @sm

- Rascunho redigido pelo @sm (River) em 2026-12-06 a partir de `docs/plano-conclusao-2026-12.md:103`, de 3 execuções de `npm test` no worktree `local/b44` (base `6d5fa7a`) e da leitura de `coverage-floor.mjs`, `check-coverage-floor.mjs`, `run-unit-tests.mjs`, `tests/coverage-floor.json`, `coverage-floor.test.ts` e `lab-free-cache-entre-abas.test.ts`. Modelos de formato: `REL-FIX-010` e `REL-FIX-011` (a `REL-FIX-012` não existe na base `6d5fa7a`; existe só nos ramos `claude/modest-dijkstra-56jew1` e `local/b18`). Identificador `REL-FIX-013` escolhido por não existir em nenhum ramo local nem remoto no momento da redação.
- `[AUTO-DECISION]` União como regra, recusa só do que não dá para unir → recusar tudo derruba o `npm test` de hoje e o plano proíbe mexer no teste das abas (reason: evidência de 49 registros repetidos).
- `[AUTO-DECISION]` Chave de ramo independente do número do bloco → a chave literal medida derruba o piso de branches (83,27% contra 90) (reason: evidência do protótipo).
- `[AUTO-DECISION]` Piso intocado, sem subir → o plano proíbe rebaixar e não pede subir (reason: escopo do plano).
- `[AUTO-DECISION]` Números de `storage.ts` lidos do lcov, relatório intocado → o relatório não os imprime e imprimir mudaria `porArquivo`/piso (reason: escopo).
- Não conferido: execução de qualquer teste da story (rascunho); 6 execuções; CI; mecanismo do Node; se a chave de ramo proposta identifica o mesmo ramo em todos os casos. Nenhum código de produção ou de teste foi escrito.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho a partir do item B-44 do plano (COV-LF7-01), com medição de 3 execuções e formato real dos registros repetidos | River (@sm) |
