# REL-FIX-013 — O piso de cobertura de `src/lib/**` junta os registros repetidos do mesmo arquivo no lcov (hoje fica com o último, e a ordem muda)

**Status:** Done (2026-12-06; mesclada pelo PR #69, merge `4666861`; gate do `@qa` CONCERNS sem bloqueio, achados de teste fechados depois do gate; CI do PR: run `47690053899` (`pull_request`, cabeça `ad17281`, tentativa 1): 12 jobs success e 1 skipped; "Quality Gates" com 1133 testes; "E2E Public" 178 passed e 4 skipped, os três "E2E Smoke" 3 passed cada, sem teste instável nem repetido; nenhum artefato `playwright-*`. Linha de `src/lib/**` no CI: Node 22.18.0, 83/89 arquivos, linhas 94.03%, branches 93.21%, funções 93.96% (iguais aos locais), no CI do PR e de novo no CI do `main`.. Piso intocado; subida na B-45.)
**Tipo:** correção de confiabilidade do gate (SDC) · **Data:** 2026-12-06 · **Validação:** GO 8/10 pelo @po em 2026-12-06 (ver "Validação do @po"; as decisões de lá prevalecem sobre as recomendações do @sm abaixo)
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

> **Correção do @po (2026-12-06, 6 execuções próprias):** a linha "igual nas três" da união não se repetiu. Com a mesma chave (ordem do bloco na linha, tanto por número do bloco quanto por ordem de aparição), `storage.ts` saiu com **BRF 236, BRH 199 em 4 de 6 execuções e BRF 238, BRH 201 em 2 de 6**; `src/lib/**` fica 93,02% de branches nas duas arredondado, mas os totais de `storage.ts` mudam, e o critério do plano exige os mesmos números de `storage.ts`. A opção A foi trocada pela B (ver "Validação do @po", D2).

A chave de ramo por "linha + ordem do bloco na linha" é **heurística, não provada**: dá o mesmo número nas três execuções, mas não sei se identifica o mesmo ramo em todos os casos (duas expressões na mesma linha com blocos em ordem diferente entre instâncias). Uma variante por linha + índice do ramo, sem a ordem do bloco, dava resultados que variavam de execução para execução (colisão de ramos distintos na mesma linha) e foi descartada. A escolha da chave é decisão do @dev com o @qa, validada pelas ACs 3 e 6.

### Arquivos com registro repetido além de `storage.ts`

Nenhum, nas três execuções (os outros 112 arquivos aparecem uma vez). Nada impede que outro teste passe a importar um módulo com query string e crie o mesmo problema, por isso a regra vale para qualquer arquivo, não só `storage.ts` (AC1 a AC4).

### Onde o piso está

`web/tests/coverage-floor.json`: `src/lib/**` linhas 90, branches 90, funções 92 (`:9-11`); `src/app/api/**` 91/78/93. `historico` com a catraca (`checkCoverageFloorHistory`, `coverage-floor.mjs:294-`): valor não cai sem `motivoBaixa`, e os valores atuais têm de ser iguais aos da última entrada.

## Comportamento esperado

(Reescrito pelo @po: regra B, decisões D1 e D2.)

1. **Arquivo repetido no lcov é juntado, não sobrescrito, por uma regra determinística:**
   - **Linhas: união exata por número de linha (`DA`).** `LF` = número de linhas distintas que aparecem em `DA` em algum registro do arquivo; `LH` = número dessas linhas com acerto `> 0` em algum registro.
   - **Funções: o par `(FNF, FNH)` do registro com maior `FNH`; empate → o de maior `FNF`.** Nenhum par é recalculado; vale o total que o Node escreveu numa instância.
   - **Ramos: o par `(BRF, BRH)` escolhido do mesmo jeito, de forma independente** (maior `BRH`; empate → maior `BRF`). O registro escolhido para ramos pode ser outro que o escolhido para funções.
   - `FN`, `FNDA` e `BRDA` **não são lidos** (nome `anonymous_N` e número de bloco não identificam nada entre instâncias; ver tabela do formato).
2. **O resultado não depende da ordem dos registros** nem da ordem das linhas `DA` dentro de cada um: a união é um conjunto, e a escolha do par depende só dos valores (dois pares empatados em `H` e `F` são iguais).
3. **Arquivo de registro único não muda de comportamento**: continua valendo o total do próprio registro (`LF/LH/...`), mesmo com linhas `DA` presentes; o formato devolvido por `parseLcov` (`{ file, LF, LH, BRF, BRH, FNF, FNH }`) e os testes existentes ficam sem edição.
4. **Recusa só do que a união de linhas não consegue calcular** (D1): se um arquivo tem mais de um registro e algum deles tem número de linhas `DA` diferente do próprio `LF`, `parseLcov` lança `Error` com o caminho relativo do arquivo e o motivo (sem conteúdo do arquivo, sem PII). Conjuntos de linhas `DA` diferentes entre os registros **não** são recusados: a união por número de linha continua definida.
5. **Nenhum piso muda.** `tests/coverage-floor.json` fica como está (D3).

## Critérios de Aceitação

(ACs reescritos pelo @po para a regra B; ver "Validação do @po". Os lcov dos testes são sintéticos, com caminhos fictícios como `src/lib/a.ts`, e trazem `DA` além dos totais.)

1. **AC1 — linhas pela união, caso mínimo.** Teste de unidade do verificador (`web/tests/unit/coverage-floor.test.ts`, ou arquivo ao lado) com lcov de **dois registros do mesmo arquivo em que as linhas executadas de um não estão contidas nas do outro** (ex.: as duas com `DA` das linhas 1 a 5, `LF:5`; o registro A executa 1 a 3 e o B executa 3 a 5). `parseLcov` devolve **um** registro desse arquivo com `LF 5` e `LH 5` (nenhum registro sozinho chega a 5), e `evaluateCoverage` passa a medir esse valor (afirmar `measured.linhasEscopoInteiro` do escopo). No mesmo teste, linha com acerto 0 em todos os registros continua não executada (`LH` menor que `LF` num segundo caso).
2. **AC2 — independência da ordem.** Com **três** registros do mesmo arquivo, todas as 6 ordens dos registros (e, em um caso, as linhas `DA` embaralhadas dentro de um registro) dão **exatamente** o mesmo registro devolvido (`deepEqual`) e o mesmo `measured`. Pelo menos um dos casos tem o registro de maior `FNH` diferente do de maior `BRH`, e nenhum dos dois é o primeiro nem o último na ordem original.
3. **AC3 — funções e ramos pela regra fixa.** Casos com registros repetidos e valores escolhidos para separar as regras:
   - (a) `FNF/FNH` = 10/5 num registro e 2/2 no outro → sai **10/5** (maior `FNH`, não a maior porcentagem); `BRF/BRH` = 4/1 e 8/6 → sai **8/6**, de outro registro que o das funções.
   - (b) empate em `FNH`: 8/4 e 6/4 → sai **8/4** (maior `FNF`), nas duas ordens; o mesmo para ramos.
   - (c) linhas `FN`, `FNDA` e `BRDA` presentes e contraditórias com os totais (nomes `anonymous_N` diferentes, números de bloco diferentes) **não mudam** o resultado: vale o total `FNF/FNH`/`BRF/BRH` do registro escolhido.
4. **AC4 — falha antes, passa depois.** O @dev registra a execução dos testes das AC1 a AC3 e AC8 contra a árvore **sem** a mudança (reprovam: o verificador fica com o último registro e não recusa) e depois com ela (todos verdes), com o comando e a saída resumida no Dev Agent Record.
5. **AC5 — sem regressão.** Os testes existentes de `coverage-floor.test.ts` (inclusive `parseLcov` com `deepEqual` no formato, `:87-99`) continuam verdes **sem edição**. Teste novo: arquivo de **registro único** com `DA` que discorda dos totais (ex.: `DA` com 3 linhas executadas e `LH:2`) mede pelo total (`LH 2`), como hoje.
6. **AC6 — 6 execuções seguidas dão o mesmo número.** Depois da mudança, 6 execuções seguidas de `npm test` na raiz, com os mesmos números em todas: (a) a linha de `src/lib/**` do relatório (linhas, branches, funções); (b) os totais de `src/lib/lab-free/storage.ts` lidos do `coverage/lcov.info` por `parseLcov`, com o comando registrado (o relatório não imprime `storage.ts`, D4). Tabela execução a execução no Dev Agent Record. Se as 6 não forem idênticas, a story não passa. **Valor de referência** (simulação do @po sobre 6 lcov de `6d5fa7a`, Node 22.23.5): `storage.ts` `LF 748 LH 705`, `FNF 69 FNH 51`, `BRF 171 BRH 145`; `src/lib/**` **94,03% / 93,21% / 93,96%**. Diferença contra a referência não reprova por si (a base pode ter mudado), mas o @dev a explica. O @dev ou o @devops registra também a linha de `src/lib/**` do CI do PR (Node 22.18.0); se diferir da local, registra a diferença.
7. **AC7 — nenhum piso mudado, teste das abas intacto.** `web/tests/coverage-floor.json` sem diferença no diff (nem para baixo nem para cima, D3); `web/tests/unit/lab-free-cache-entre-abas.test.ts` e `web/tests/unit/frontend-safety.test.ts` sem diferença no diff.
8. **AC8 — recusa do caso que a união não calcula.** Teste de unidade: dois registros do mesmo arquivo, um deles **sem linhas `DA`** e com `LF > 0` (caso que os lcov sintéticos de hoje produziriam se repetidos) → `parseLcov` lança `Error` cuja mensagem contém o caminho relativo do arquivo e não escolhe registro. Segundo caso: dois registros com conjuntos de `DA` diferentes mas cada um coerente com o próprio `LF` → **não** recusa e une por número de linha. Registro único sem `DA` → não recusa (AC5). O @dev confere uma vez, por execução manual registrada, que `node scripts/check-coverage-floor.mjs --lcov <lcov de recusa>` em `web/` sai com código != 0 (exceção não capturada em `main()` sai com 1; `check-coverage-floor.mjs` não precisa mudar).
9. **AC9 — gate de saída.** Da raiz: `npm run lint`, `npm run typecheck`, `npm test` e `npm run check:migrations` verdes. `npm run check:predeploy` não é exigido (a story não mexe em migration, edge nem build); se o @dev o rodar, registrar.
10. **AC10 — escopo do diff.** `git diff --name-only` contra a base contém só `web/scripts/lib/coverage-floor.mjs`, `web/tests/unit/coverage-floor.test.ts` (ou um arquivo de teste novo ao lado) e esta story. Nada em `src/`, `supabase/`, `.github/`, `docs/plano-conclusao-2026-12.md`, `docs/STATUS.md`, `web/scripts/check-coverage-floor.mjs` ou `run-unit-tests.mjs`. `coverage-floor.mjs` continua sem dependência externa (só `node:`).
11. **AC11 — mutações do @qa** (cada uma aplicada, testes rodados, desfeita; todas mortas pela suíte do verificador):

    | Mut. | Mutação | Teste que deve matar |
    |---|---|---|
    | M1 | Voltar a `records.set(current.file, current)` sem junção (vale o último) | AC1, AC2 |
    | M2 | Guardar o primeiro registro em vez do último | AC1, AC2 |
    | M3 | Linhas por interseção (executada só se todos executaram) | AC1 |
    | M4 | Somar `LF` (ou `LH`) dos registros em vez de contar linhas distintas | AC1 |
    | M5 | Funções ou ramos pelo **menor** `H` | AC3(a) |
    | M6 | Funções ou ramos pela maior porcentagem `H/F` | AC3(a) |
    | M7 | Desempate pelo menor `F`, ou sem desempate (fica o primeiro visto) | AC3(b), AC2 |
    | M8 | Ramos tirados do mesmo registro escolhido para funções | AC3(a), AC2 |
    | M9 | Aplicar a junção a arquivo de registro único (recalcular `LF/LH` por `DA`) | AC5 |
    | M10 | Tirar a recusa (registro sem `DA` entra na união) | AC8 |
    | M11 | Recusar conjuntos de `DA` diferentes | AC8 (segundo caso) |

    Mutantes equivalentes, se houver, são declarados com o motivo.

## Tarefas

- [x] 1. Escrever os testes das AC1 a AC3 e AC8 contra a árvore atual e registrar a falha (AC4).
- [x] 2. `web/scripts/lib/coverage-floor.mjs`: `parseLcov` guarda por registro as linhas `DA` (fora do objeto devolvido) e, no fim, para cada arquivo com mais de um registro, aplica a regra B (união de `DA` para `LF/LH`; par de maior `H`, empate pelo maior `F`, para funções e, à parte, para ramos); mantém o formato `{ file, LF, LH, BRF, BRH, FNF, FNH }` e o comportamento de registro único (AC1, AC2, AC3, AC5).
- [x] 3. Recusa de registro repetido com número de `DA` diferente de `LF` (D1) (AC8).
- [x] 4. Rodar `coverage-floor.test.ts`, depois `npm run lint`, `npm run typecheck`, `npm test` e `npm run check:migrations` na raiz (AC5, AC9).
- [x] 5. 6 execuções seguidas de `npm test` e a tabela (AC6); conferir `git diff --stat` do piso e do teste das abas (AC7, AC10).
- [x] 6. Preparar para o @qa as mutações da AC11, File List, Dev Agent Record, Change Log.

## Riscos

- **Chave de ramo errada** (superado pela D2 do @po: a regra B não usa chave de função nem de ramo; mantido como registro do que levou à escolha). A numeração de bloco do `BRDA` não é estável (nem entre instâncias, nem entre execuções). Uma chave que colapsa ramos distintos subconta (sobe a porcentagem sem merecer); uma que não os junta superconta e derruba o piso de branches de `src/lib/**` de forma enganosa (83,27% medido com a chave literal). Mitigação: AC3 e AC6; o @qa confere a chave com mutações M5 e M6.
- **A junção sobe o número medido sem subir o piso.** `storage.ts` sai de 64,71 a 79,55% para 94,25% de linhas. Com a regra B (D2), `src/lib/**` vai de 92,40/92,33/92,40 ou 93,22/93,21/93,82 para **94,03/93,21/93,96** (folga 4,03/3,21/1,96 contra 90/90/92); com a união heurística seriam 95,65% de funções. Subir o piso é decisão separada (D3, B-45 proposta).
- **Recusa em excesso.** Se a recusa for larga demais, o `npm test` fica vermelho para quem importar um módulo com query string. Mitigação: recusar só o que a união não consegue calcular (D1).
- **Cobertura mascarada pelas abas.** Hoje a cobertura de `storage.ts` já é (por acaso) a de uma instância qualquer; depois será a soma das 49. Isso é o número certo para "o módulo é exercitado pela suíte", mas uma instância sozinha pode não ser (nenhuma passa de 605/748). Não é problema novo, só passa a aparecer.
- **Outro arquivo de teste com query string.** Não existe hoje (só `storage.ts` repete), mas o defeito voltaria sem aviso; a regra geral das AC1 a AC4 cobre.
- **(@po) As instâncias não são as mesmas em toda execução.** Nas 6 execuções do @po, o multiconjunto dos totais dos 49 registros de `storage.ts` foi igual em 4 e diferente em 2: um registro (`LH 543`, `BRF 100`) saiu com `BRH 56` em 4 execuções e `BRH 55` em 2, com `BRDA` executados em linhas diferentes (589, 590, 626 contra 358, 394) e as mesmas linhas `DA`. É variação de execução dentro de uma instância, não só de ordem. A regra B não a sente porque esse registro não é o de maior `FNH` nem o de maior `BRH`; se a variação cair um dia no registro escolhido, o número de funções ou de ramos de `storage.ts` volta a oscilar (em uma unidade). Mitigação: AC6 (6 execuções) e a linha do CI; se acontecer, é achado novo, não reabre esta regra sem medição.
- **(@po) Escolha de uma instância esconde pouco, mas não é a cobertura do módulo.** Funções e ramos de `storage.ts` passam a ser os da instância que mais executou (51/69 funções, 145/171 ramos), abaixo da união heurística em funções (70/76) e perto dela em ramos (199/236). Não infla: nenhum par sai de fora do que o Node escreveu numa instância. A desvantagem é subcontar funções exercitadas só em outras instâncias; aceito (o gate erra para o lado do piso).
- **(@po) Catraca da estratégia (seção 3.5, item 1) contra o escopo do plano.** `docs/qa/estrategia-de-testes-e-cobertura.md:214` manda o @qa subir o piso no mesmo PR quando `floor(medido) − 1` passa o piso. O plano proíbe rebaixar e não pede subir nesta linha; o orquestrador pediu piso intocado. Decisão D3: o piso fica, e a subida vira linha própria do plano (B-45 proposta), para não misturar a mudança da medida com a mudança do limite no mesmo PR.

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
- (@po) A chamada de `parseLcov` em `web/scripts/check-coverage-floor.mjs` está em `:55-58` (`evaluateCoverage({ … lcovRecords: parseLcov(…) … })`), não em `:61-65`.

## Dev Notes (conferido no código, 2026-12-06)

- `parseLcov` é exportado e chamado por `check-coverage-floor.mjs:61-65` e por `coverage-floor.test.ts`; `evaluateCoverage` consome `Map<arquivo, { LF, LH, BRF, BRH, FNF, FNH }>`. Manter esse contrato evita mexer em mais nada.
- `coverage-floor.mjs` não tem dependência externa (só `node:fs`, `node:path`, `node:util`). Manter assim.
- Formato lcov (o que o Node emite aqui): `SF:`, `FN:<linha>,<nome>`, `FNDA:<acertos>,<nome>`, `FNF`, `FNH`, `BRDA:<linha>,<bloco>,<ramo>,<acertos>`, `BRF`, `BRH`, `DA:<linha>,<acertos>`, `LF`, `LH`, `end_of_record`. Em alguns registros as linhas vêm em ordem diferente entre execuções.
- Os testes existentes do verificador usam lcov sintético só com totais; os novos precisam de `DA`, `FN`/`FNDA` e `BRDA`. Não depender da cobertura real da suíte (o arquivo diz isso no cabeçalho, `coverage-floor.test.ts:1-2`).
- Sem PII: os lcov de teste usam caminhos fictícios (`src/lib/a.ts`), sem dado clínico.

## Validação do @po (Pax, 2026-12-06)

Checklist de 10 pontos de `.claude/rules/story-lifecycle.md` (Phase 2), aplicada ao rascunho `c21c69e` com conferência no código do worktree (base `6d5fa7a`) e **6 execuções próprias** de `npm test` na raiz (Node 22.23.5, todas exit 0, 1125 testes cada). Evidências fora do repositório: `/tmp/claude-0/s/414586641564/scratchpad/po-b44/` (`lcov1.info` a `lcov6.info`, `run1.log` a `run6.log`, `analisa.mjs`, `analise.txt`, `exato.txt`, `ms.mjs`, `rec.mjs`). Nota antes das correções; as correções já estão aplicadas no comportamento esperado, nos ACs, nas tarefas e nos riscos.

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título claro e objetivo | 1 | Diz o defeito (fica com o último) e a correção (junta). |
| 2 | Descrição completa | 0,5 | Conferido: `parseLcov` (`coverage-floor.mjs:92-110`, sobrescrita em `:102`, só totais em `:105`), `evaluateCoverage` (`:165-176`, `:203`, `:212-215`, `:236-243`), `run-unit-tests.mjs:45-51`, `lab-free-cache-entre-abas.test.ts:32` e `:37`, `coverage-floor.test.ts:1-2`, `:58-68`, `:87-99`; 49 registros, 1 conjunto de `DA`, `LH` 409 a 605, `FNF` 61 a 71, `BRF` 61 a 171, nenhum `BRDA` com `-`, os outros 112 arquivos idênticos nas 6 execuções. Dois erros: a união "igual nas três" não se repetiu (`BRF/BRH` 236/199 ou 238/201), e o conjunto dos 49 registros **não** é o mesmo em toda execução (ver D2). Linha de `check-coverage-floor.mjs` corrigida (`:55-58`). |
| 3 | ACs testáveis | 0,5 | AC3 e AC6 presos a uma chave heurística que, medida, não dá os mesmos totais de `storage.ts` (AC6(b) reprovaria). Reescritos para a regra B, com valores escolhidos para separar regras (AC3(a) maior `H` contra maior porcentagem), valor de referência no AC6 e casos positivo e negativo da recusa (AC8). |
| 4 | Escopo (dentro e fora) | 1 | Claro; AC10 fechado (plano e `STATUS.md` fora do diff; `frontend-safety.test.ts` também intocado no AC7). |
| 5 | Dependências | 1 | Nenhuma story prévia; independe da B-42 (PR em andamento mexe no plano, este PR não). |
| 6 | Estimativa | 1 | 0,5 d do plano; a regra B é menor que a A. |
| 7 | Valor | 1 | Gate que decide por sorteio a 0,40 ponto do piso de funções. |
| 8 | Riscos | 0,5 | Faltavam: variação de execução dentro de uma instância, efeito da escolha de uma instância, conflito com a catraca da estratégia (3.5). Acrescentados. |
| 9 | Definição de pronto | 0,5 | AC6 sem valor de referência nem registro do CI (Node 22.18.0). Acrescentados. |
| 10 | Alinhamento com a fonte | 1 | B-44 (`docs/plano-conclusao-2026-12.md:103`) admite "junta … ou recusa"; a regra B junta, com linhas pela união de `DA` como o plano pede. Funções e ramos se afastam da redação do plano ("por função (`FNDA`) e por ramo (`BRDA`)"); a divergência está documentada e a linha substituta do plano vai abaixo. |

**Nota: 8/10. Veredito: GO** (≥ 7), com as correções aplicadas nesta revisão. Status: `Draft` → `Ready`.

### Medição do @po (6 execuções, base `6d5fa7a`)

Linha de `src/lib/**` do relatório (linhas / branches / funções), hoje: execuções 1, 3 e 6 → **93,22 / 93,21 / 93,82**; execuções 2, 4 e 5 → **92,40 / 92,33 / 92,40** (último registro de `storage.ts` 595/748 ou 484/748). Metade das vezes no valor baixo, como o @qa mediu.

Simulação das regras sobre os 6 `lcov.info` (o `storage.ts` juntado é posto no `Map` de `parseLcov` e passado ao `evaluateCoverage` real; `exato.txt` tem os valores com 4 casas):

| Regra | `storage.ts` (LF/LH, FNF/FNH, BRF/BRH) | `src/lib/**` linhas / branches / funções | Folga contra 90 / 90 / 92 | Igual nas 6? |
|---|---|---|---|---|
| Hoje (último registro) | 748/484, 65/36, 88/38 ou 748/595, 69/50, 171/145 | 92,40 / 92,33 / 92,40 ou 93,22 / 93,21 / 93,82 | 2,40 / 2,33 / 0,40 no pior caso | não |
| A: união; função por linha + ordem na linha; ramo por linha + ordem do bloco + índice | 748/705, 76/70, **236/199 (4 de 6) ou 238/201 (2 de 6)** | 94,03 / 93,02 / 95,65 (branches 93,0206 ou 93,0246) | 4,03 / 3,02 / 3,65 | **não** (totais de `storage.ts` mudam) |
| **B: união de `DA`; funções e ramos pelo par de maior `H` (empate: maior `F`)** | **748/705, 69/51, 171/145** | **94,03 / 93,21 / 93,96** | **4,03 / 3,21 / 1,96** | **sim** |
| B pelo menor `H` (ou menor porcentagem) | 748/705, 61/25, 88/38 | 94,03 / 92,33 / **91,39** | funções −0,61 | sim, mas **reprova o piso** |

Multiconjunto ordenado dos totais `LF/LH/FNF/FNH/BRF/BRH` dos 49 registros: **igual em 4 das 6 execuções, diferente em 2** (execuções 3 e 6): um único registro troca `748/543/65/40/100/56` por `748/543/65/40/100/55`. Nesse registro as linhas `DA` executadas são as mesmas, e os `BRDA` executados mudam de linha (com `BRH 56`: ramos executados a mais nas linhas 589 (dois), 590 e 626; com `BRH 55`: a mais nas linhas 358 e 394 (dois), e um ramo não executado a mais na 589). Ou seja: além da ordem, uma instância varia de execução para execução. Nenhum dos registros extremos (maior e menor `FNH`, maior e menor `BRH`) variou nas 6.

### Decisões do @po

Prevalecem sobre as recomendações do @sm.

- **D1 → juntar; recusar só registro repetido com número de `DA` diferente do próprio `LF`.** Recusar tudo derruba o `npm test` de hoje (49 registros, teste das abas intocável). A única conta que a regra B refaz é a união de linhas; ela só fica indefinida se faltarem as linhas `DA` (é o que aconteceria com os lcov sintéticos de hoje, só com totais, se repetidos). Conjuntos de `DA` diferentes entre registros não são recusados: o número de linha é identidade estável e a união continua definida (hoje 1 conjunto em 49, nas 6 execuções). Registro único nunca é recusado.
- **D2 → opção B: linhas pela união exata de `DA`; funções e, à parte, ramos pelo par `(F, H)` do registro de maior `H`, empate pelo maior `F`.** Razões, pelos critérios do pedido: (1) **resultado igual em qualquer ordem**: a união é conjunto e a escolha depende só dos valores; nas 6 execuções a B deu os mesmos totais de `storage.ts`, a A não (236/199 ou 238/201); (2) **não infla**: nenhum par de funções ou ramos sai de fora do que o Node escreveu numa instância; funções ficam abaixo da A (51/69 contra 70/76); o critério "maior `H`" em vez de "maior porcentagem" impede que um registro com poucas funções declaradas (o `FNF` vai de 61 a 71 porque o Node só lista o que a instância compilou) ganhe por denominador pequeno; (3) **nenhum piso rebaixado e `npm test` verde com folga conhecida**: 94,03 / 93,21 / 93,96 contra 90 / 90 / 92, folga 4,03 / 3,21 / 1,96; a variante pelo menor reprovaria funções (91,39) e foi descartada; (4) **menor código**: só lê `DA` além do que já lê, sem `FN`/`FNDA`/`BRDA`, sem chave heurística; (5) teste das abas intocado. Limite declarado: o pré-requisito pedido para a B ("o conjunto dos 49 registros é o mesmo entre execuções") **não vale por inteiro**: vale para os registros extremos nas 6 execuções e falhou num registro intermediário em 2 de 6 (ver risco). A A também não resolve isso (foi justamente o que a fez oscilar).
- **D3 → piso fica nesta story; subida vira linha nova B-45.** Medido com a regra B: 94,03 / 93,21 / 93,96. Pela regra da estratégia (`max(piso, floor(medido) − 1)`, `docs/qa/estrategia-de-testes-e-cobertura.md:208` e `:214`): linhas 90 → **93**, branches 90 → **92**, funções 92 → 92 (fica). A seção 3.5, item 1, mandaria o @qa subir no mesmo PR; o plano não pede e o orquestrador pediu piso intocado, então a subida fica para a B-45, medida no CI (Node 22.18.0) depois do merge. Observação, sem ação aqui: mesmo com o valor baixo de hoje, `floor(92,40) − 1 = 91` e `floor(92,33) − 1 = 91` já passavam o piso 90 de linhas e de branches; a catraca não foi aplicada nos gates desde a ITER-004 (o `historico` de `coverage-floor.json` mostra 90/90/92 em todas as entradas desde 2026-12-02).
- **D4 → relatório intocado.** `storage.ts` lido do `lcov.info` por `parseLcov` na AC6(b), com o comando registrado. Imprimir `storage.ts` a cada `npm test` mexeria em `porArquivo` (piso) e fica fora.
- **D5 → linha executada = acerto `> 0` em algum registro.** Soma ou "ou" dão o mesmo `LH`; o @dev escolhe. Não se aplica a funções e ramos (regra B não une).
- **D6 → o plano muda, mas não neste PR.** A redação da B-44 ("união … por função (`FNDA`) e por ramo (`BRDA`)") não corresponde à regra escolhida e omite que linhas e branches também oscilam. O orquestrador aplica a linha substituta abaixo depois do merge; esta story não edita o plano (AC10).

### Regra de merge deste item (`docs/STATUS.md:55`)

Contam como "testes que o PR tocou": **todos os testes de `web/tests/unit/coverage-floor.test.ts`** (e do arquivo de teste novo ao lado, se houver) e o **passo do piso de cobertura** do `npm test` (`check-coverage-floor.mjs`, que passa a usar a regra nova). Falha ou repetição em qualquer um deles no CI bloqueia o merge, inclusive um piso que passe numa tentativa e falhe noutra. `lab-free-cache-entre-abas.test.ts`, `frontend-safety.test.ts` e os E2E não são tocados (AC7, AC10): neles vale a regra do dono (mesclar, registrar no plano com a causa ou "não explicada", avisar).

### O que o @po não conferiu

- Não escrevi nem rodei a implementação da regra B: os números da B vêm de simulação sobre os 6 lcov (`analisa.mjs`, `exato.txt`), com o `evaluateCoverage` real. O AC6 os confirma ou não.
- Não reproduzi o protótipo do @sm: reconstruí a chave da A pela descrição (ordem do bloco por número e por ordem de aparição, mesmo resultado); pode diferir do dele.
- Não investiguei por que um registro varia `BRH` entre execuções (a ordem dos eventos no teste das abas usa `setImmediate`, `lab-free-cache-entre-abas.test.ts:15-16` no comentário; não confirmei a relação).
- Não rodei no Node 22.18.0 do CI nem consultei o CI; não sei se o CI emite os mesmos 49 registros.
- 6 execuções, uma só máquina; nenhuma com carga paralela.
- Não rodei lint, typecheck nem `check:migrations` (a story não tem código ainda).
- Próximo número livre do plano: `B-45`, conferido em todos os ramos locais e remotos (`main` e `local/b44` vão até B-44, sem B-42; `claude/modest-dijkstra-56jew1` traz B-42; nenhum ramo tem B-45; `grep B-45 docs/` vazio).

## Texto proposto para o plano

Para o orquestrador aplicar em `docs/plano-conclusao-2026-12.md` (Sprint B) **depois do merge**, ajustando ao resultado real do AC6. Esta story não edita o plano.

**Substituto da linha B-44:**

| B-44 | Piso de cobertura de `src/lib/**` medido de forma não determinística (achado COV-LF7-01 do gate da `LAB-FIX-007`, medium, pré-existente). O `coverage/lcov.info` do `npm test` traz 49 registros `SF:src/lib/lab-free/storage.ts` (uma instância do módulo por `import` com `?aba=N` em `web/tests/unit/lab-free-cache-entre-abas.test.ts:37`); `parseLcov` (`web/scripts/lib/coverage-floor.mjs:92-110`) fica com o último, e a ordem muda. Medido pelo `@po` em 6 execuções em `6d5fa7a`: `src/lib/**` sai 92,40/92,33/92,40 ou 93,22/93,21/93,82 (linhas, branches e funções oscilam, não só funções). Os registros têm as mesmas linhas `DA`, mas funções (`FNF` 61 a 71, nomes `anonymous_N` em linhas diferentes) e ramos (número de bloco diferente) não têm identidade entre instâncias; a união por `BRDA` literal derruba branches para 83,27%, e uma chave heurística não deu os mesmos totais em 6 execuções. Correção na story `REL-FIX-013` (GO 8/10 do `@po`): linhas pela união exata de `DA`; funções e ramos pelo par do registro de maior número executado (empate: maior total), sem ler `FN`/`BRDA`; recusa só de registro repetido sem `DA` coerente com `LF`. Valor esperado em `6d5fa7a`: 94,03/93,21/93,96 contra o piso 90/90/92; piso intocado (subida na B-45); teste das abas intocado | `@dev` `@qa` | — | 0,5 d | Testes de unidade do verificador (união de linhas com registros não contidos um no outro, 6 ordens de 3 registros, escolha por maior número executado com desempate, recusa) que falham antes e passam depois; 6 execuções seguidas de `npm test` com os mesmos números de `storage.ts` e de `src/lib/**`; linha do CI registrada; `tests/coverage-floor.json` sem diff; lint, typecheck e test verdes |

**Linha nova B-45:**

| B-45 | Subir o piso de `src/lib/**` depois da `REL-FIX-013` (B-44): com a medida determinística, `src/lib/**` mede 94,03/93,21/93,96 (local, `6d5fa7a`, Node 22.23.5) contra o piso 90/90/92; pela regra da estratégia (`max(piso, floor(medido) − 1)`, `docs/qa/estrategia-de-testes-e-cobertura.md:208` e `:214`) o piso iria a 93/92/92. Medir de novo no CI (Node 22.18.0) na cabeça da `main` depois do merge da B-44, aplicar a regra ao valor medido (não a esta estimativa) e registrar a entrada nova no `historico` de `tests/coverage-floor.json` | `@qa` | B-44 | 0,1 d | 6 execuções locais e a do CI com os mesmos números; `tests/coverage-floor.json` com os valores novos e entrada no `historico` (`checkCoverageFloorHistory` sem problema); `npm test` verde |

## Medições (@dev, 2026-12-06, worktree `local/b44`, Node 22.23.5)

6 execuções seguidas de `npm test` na raiz do worktree, cabeça `a60c16e` (correção), todas com exit 0 e `ℹ tests 1130 / pass 1130 / fail 0`. Script: `/tmp/claude-0/s/414586641564/scratchpad/dev-b44/seis.sh` (copia `web/coverage/lcov.info` de cada execução para `lcovN.info`). Números de `storage.ts` lidos por `parseLcov` (o novo) com `node /tmp/claude-0/s/414586641564/scratchpad/dev-b44/storage.mjs` (importa `web/scripts/lib/coverage-floor.mjs` e faz `parseLcov(texto, webRoot).get('src/lib/lab-free/storage.ts')`); linha de `src/lib/**` copiada do relatório do piso em `runN.log`.

| Execução | `SF:` no lcov | `SF:` de `storage.ts` | `storage.ts` LF/LH · FNF/FNH · BRF/BRH | `src/lib/**` (relatório): carregados · linhas · branches · funções | Piso |
|---|---:|---:|---|---|---|
| 1 | 161 | 49 | 748/705 · 69/51 · 171/145 | 83/89 · 94.03% · 93.21% · 93.96% | OK |
| 2 | 161 | 49 | 748/705 · 69/51 · 171/145 | 83/89 · 94.03% · 93.21% · 93.96% | OK |
| 3 | 161 | 49 | 748/705 · 69/51 · 171/145 | 83/89 · 94.03% · 93.21% · 93.96% | OK |
| 4 | 161 | 49 | 748/705 · 69/51 · 171/145 | 83/89 · 94.03% · 93.21% · 93.96% | OK |
| 5 | 161 | 49 | 748/705 · 69/51 · 171/145 | 83/89 · 94.03% · 93.21% · 93.96% | OK |
| 6 | 161 | 49 | 748/705 · 69/51 · 171/145 | 83/89 · 94.03% · 93.21% · 93.96% | OK |

- **Iguais nas 6** e iguais ao valor de referência do @po (AC6): nenhuma diferença a explicar.
- Nas 6: `src/app/api/**` 91.85% / 85.93% / 95.12% (21/21); `src/**` total 43.07% (113/237).
- **Não medido:** CI do PR (Node 22.18.0). A linha de `src/lib/**` do CI fica para o @devops/@qa registrar (AC6, última frase).

## Dev Agent Record

**Agente:** Dex (@dev), modo YOLO, 2026-12-06. Evidências fora do repositório em `/tmp/claude-0/s/414586641564/scratchpad/dev-b44/` (`red.log`, `green.log`, `mutate.mjs`, `mutacoes.txt`, `seis.sh`, `run1.log` a `run6.log`, `lcov1.info` a `lcov6.info`, `exits.txt`, `storage.mjs`, `storage.txt`, `srclib.txt`, `recusa.info`, `recusa.log`, `lint.log`, `typecheck.log`, `migrations.log`, `final-test.log`).

### Implementação

- `parseLcov` passa a agrupar os registros por arquivo (cada um com as suas linhas `DA` num `Map` linha → acerto, fora do objeto devolvido). Grupo de um registro devolve o próprio registro (totais, como antes). Grupo de mais de um passa por `mergeRepeatedRecords`: recusa se algum registro tem número de linhas `DA` distintas diferente do próprio `LF` (`Error` com o caminho relativo e as duas contagens, sem conteúdo); `LF` = linhas distintas da união; `LH` = linhas com acerto `> 0` em algum registro (acerto guardado pelo máximo, D5); `(FNF, FNH)` e, à parte, `(BRF, BRH)` por `pickLargestHit` (maior `H`, empate pelo maior `F`). `FN`, `FNDA` e `BRDA` não são lidos. Sem dependência nova (só `node:`). `check-coverage-floor.mjs` e `run-unit-tests.mjs` intocados.
- IDS: REUSE de `parseLcov`/`evaluateCoverage` e do contrato `{ file, LF, LH, BRF, BRH, FNF, FNH }`; ADAPT de `parseLcov`; CREATE só das duas funções internas (`pickLargestHit`, `mergeRepeatedRecords`), não exportadas. Testes: ADAPT de `coverage-floor.test.ts` (helpers `detailedRecord`, `da`, `permutations` ao lado do `record()` existente, que ficou sem edição).

### AC4 — falha antes, passa depois

Comando (em `web/`): `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/coverage-floor.test.ts`.

- **Antes** (commit `d11b862`, testes novos sobre o `parseLcov` antigo): exit 1, 13 de 17 verdes. Reprovam pelo motivo certo:
  - AC1: `deepEqual` com `LH: 3` no lugar de `5` (ficou o último registro);
  - AC2: `FNF 3 / FNH 3` no lugar de `8 / 4` e `LH 2` no lugar de `4` (último registro);
  - AC3: `FNF 2 / FNH 2` no lugar de `10 / 5` (último registro);
  - AC8: `Missing expected exception.` (não recusa).
  - O teste novo da AC5 passa antes, como esperado (regressão: registro único já valia pelos totais).
- **Depois** (commit `a60c16e`): exit 0, 17 de 17 verdes (`# pass 17`, `# fail 0`).

### AC8 — execução manual da CLI

`recusa.info` (dois registros de `src/lib/a.ts`; o segundo sem `DA` e `LF:3`). Em `web/`: `node scripts/check-coverage-floor.mjs --lcov …/recusa.info --summary …/recusa-summary.md` → **exit 1**, `Error: lcov: src/lib/a.ts tem registros repetidos e um deles traz 0 linhas DA para LF 3; não dá para juntar as linhas` (exceção não capturada em `main()`, sem mudar o script).

### AC11 — mutações (cada uma aplicada sobre `a60c16e`, suíte do verificador rodada, desfeita)

Script: `/tmp/claude-0/s/414586641564/scratchpad/dev-b44/mutate.mjs` (substituição de texto, roda `coverage-floor.test.ts`, restaura o original no `finally`; `git status` limpo depois).

| Mut. | Mutação aplicada | Resultado | Testes que reprovaram |
|---|---|---|---|
| M1 | vale o último registro | morta | AC1, AC2, AC3, AC8 |
| M2 | vale o primeiro registro | morta | AC1, AC2, AC3, AC8 |
| M3 | linhas por interseção (mínimo do acerto) | morta | AC1, AC2 |
| M4a | `LF` pela soma dos `LF` | morta | AC1, AC2, AC3, AC8 |
| M4b | `LH` pela soma dos `LH` | morta | AC1, AC2, AC3 |
| M5 | menor `H` | morta | AC2, AC3 |
| M6 | maior porcentagem `H/F` | morta | AC2, AC3 |
| M7a | desempate pelo menor `F` | morta | AC2, AC3 |
| M7b | sem desempate (fica o primeiro visto) | morta | AC2, AC3 |
| M8 | ramos do registro escolhido para funções | morta | AC2, AC3 |
| M9a | junção em todo arquivo, inclusive registro único | morta | AC5 e 8 testes antigos (registros só com totais passam a ser recusados) |
| M9b | junção em registro único que tem `DA` (variante que não quebra os testes antigos) | morta | AC5 |
| M10 | sem recusa | morta | AC8 |
| M11 | recusa conjuntos de `DA` diferentes | morta | AC8 |

14 de 14 mortas; nenhuma equivalente.

### Critérios de aceitação

- [x] AC1 — `REL-FIX-013 AC1` (união 1–3 ∪ 3–5 → `LF 5 LH 5`, `linhasEscopoInteiro` 100; com a linha 5 sem acerto → `LH 4`, 80).
- [x] AC2 — `REL-FIX-013 AC2`: 3 registros nas 6 ordens + um com `DA` embaralhadas, mesmo registro e mesmo `measured`. Ver desvio 1 sobre "nenhum dos dois é o primeiro nem o último".
- [x] AC3 — `REL-FIX-013 AC3` (a), (b), (c), cada um nas duas ordens.
- [x] AC4 — ver acima.
- [x] AC5 — 11 testes antigos sem edição (`git diff 49506ed -- web/tests/unit/coverage-floor.test.ts` só acrescenta linhas, nenhuma removida); teste novo `REL-FIX-013 AC5` (`DA` com 3 executadas e `LH:2` → `LH 2`; registro único sem `DA` e com `DA` incoerente não é recusado).
- [x] AC6 — local: 6 de 6 iguais (tabela em "Medições"). [ ] linha do CI do PR (Node 22.18.0): **não executado** pelo @dev, fica para o @devops/@qa.
- [x] AC7 — `git diff --stat 49506ed HEAD -- web/tests/coverage-floor.json web/tests/unit/lab-free-cache-entre-abas.test.ts web/tests/unit/frontend-safety.test.ts` vazio.
- [x] AC8 — `REL-FIX-013 AC8` (recusa nas duas ordens, mensagem com `src/lib/a.ts` e sem o caminho absoluto; `DA` diferentes coerentes → une, `LF 5 LH 2`) e execução manual da CLI acima.
- [x] AC9 — da raiz do worktree: `npm run lint` exit 0 (sem aviso); `npm run typecheck` exit 0; `npm run check:migrations` exit 0 (`Migration integrity PASS: 45 active file(s)`); `npm test` exit 0, 1130/1130, piso OK (6 execuções acima e uma final depois da edição desta story). `check:predeploy` não rodado (não exigido).
- [x] AC10 — `git diff --name-only 49506ed` só com `web/scripts/lib/coverage-floor.mjs`, `web/tests/unit/coverage-floor.test.ts` e esta story.
- [x] AC11 — 14 de 14 mortas (tabela acima); a confirmação independente é do @qa.

### Desvios e decisões

1. `[AUTO-DECISION]` AC2 pede um caso com o maior `FNH` e o maior `BRH` em registros diferentes "e nenhum dos dois é o primeiro nem o último na ordem original", mas com **três** registros só uma posição não é primeira nem última → impossível com dois registros distintos. Decisão: o caso de 3 registros nas 6 ordens tem os vencedores em registros diferentes (funções no 2º por desempate de `F`, ramos no 3º por desempate de `F`, ambos com empate de `H`), e acrescentei um caso de **4 registros nas 24 ordens** com o maior `FNH` no 2º e o maior `BRH` no 3º (reason: cumprir as duas exigências sem mudar o AC; o @qa confere).
2. "Número de linhas `DA`" contado como linhas **distintas** por número de linha dentro do registro (o `Map`); uma linha `DA` repetida dentro do mesmo registro conta uma vez. O Node não emite linha repetida nestes lcov; não testado.
3. Contagem do `npm test`: 1125 (medida do @po na base) → 1130 (+5 testes novos).

### Não executado

- CI do PR (Node 22.18.0) e a linha de `src/lib/**` de lá (AC6).
- CodeRabbit (só no WSL do dono).
- `npm run check:predeploy` (não exigido pela AC9).

## File List

| Arquivo | Mudança |
|---|---|
| `web/scripts/lib/coverage-floor.mjs` | `parseLcov` agrupa por arquivo e junta registros repetidos (`mergeRepeatedRecords`, `pickLargestHit`); recusa `DA` incoerente com `LF` em registro repetido |
| `web/tests/unit/coverage-floor.test.ts` | 5 testes novos (AC1, AC2, AC3, AC5, AC8) e helpers `detailedRecord`, `da`, `permutations`; testes existentes sem edição |
| `web/tests/unit/coverage-floor.test.ts` | Depois do gate (orquestrador): 2 testes novos, só inserções, que fecham `TEST-RF13-01` (H e F comparados como número) e `TEST-RF13-02` (recusa com menos e com mais `DA` do que `LF`); registro no bloco `apos_o_gate` do gate |
| `docs/qa/gates/REL-FIX-013-piso-de-cobertura-junta-os-registros-repetidos-do-mesmo-arquivo-no-lcov.yml` | Criado (@qa, `bfffbff`): CONCERNS sem bloqueio; bloco `apos_o_gate` do orquestrador |
| `docs/stories/REL-FIX-013.piso-de-cobertura-junta-os-registros-repetidos-do-mesmo-arquivo-no-lcov.md` | Status, tarefas, Medições, Dev Agent Record, File List, Change Log |

## Registro do @sm

- Rascunho redigido pelo @sm (River) em 2026-12-06 a partir de `docs/plano-conclusao-2026-12.md:103`, de 3 execuções de `npm test` no worktree `local/b44` (base `6d5fa7a`) e da leitura de `coverage-floor.mjs`, `check-coverage-floor.mjs`, `run-unit-tests.mjs`, `tests/coverage-floor.json`, `coverage-floor.test.ts` e `lab-free-cache-entre-abas.test.ts`. Modelos de formato: `REL-FIX-010` e `REL-FIX-011` (a `REL-FIX-012` não existe na base `6d5fa7a`; existe só nos ramos `claude/modest-dijkstra-56jew1` e `local/b18`). Identificador `REL-FIX-013` escolhido por não existir em nenhum ramo local nem remoto no momento da redação.
- `[AUTO-DECISION]` União como regra, recusa só do que não dá para unir → recusar tudo derruba o `npm test` de hoje e o plano proíbe mexer no teste das abas (reason: evidência de 49 registros repetidos).
- `[AUTO-DECISION]` Chave de ramo independente do número do bloco → a chave literal medida derruba o piso de branches (83,27% contra 90) (reason: evidência do protótipo).
- `[AUTO-DECISION]` Piso intocado, sem subir → o plano proíbe rebaixar e não pede subir (reason: escopo do plano).
- `[AUTO-DECISION]` Números de `storage.ts` lidos do lcov, relatório intocado → o relatório não os imprime e imprimir mudaria `porArquivo`/piso (reason: escopo).
- Não conferido: execução de qualquer teste da story (rascunho); 6 execuções; CI; mecanismo do Node; se a chave de ramo proposta identifica o mesmo ramo em todos os casos. Nenhum código de produção ou de teste foi escrito.

## QA Results

### Gate do @qa (Quinn), 2026-12-06: CONCERNS

Arquivo: `docs/qa/gates/REL-FIX-013-piso-de-cobertura-junta-os-registros-repetidos-do-mesmo-arquivo-no-lcov.yml`. Revisão de `49506ed..4de221a`. Evidências fora do repositório em `/tmp/claude-0/s/414586641564/scratchpad/qa-b44/`.

- **ACs:** AC1 a AC5 e AC7 a AC11 atendidas, reconferidas por execução própria. A AC6 está atendida localmente; a linha do CI (Node 22.18.0) fica como condição cnd-1, sem reprovar. O desvio 1 do @dev (AC2 com 3 registros em 6 ordens mais 4 registros em 24 ordens) cobre a intenção da AC. A contagem de `DA` distintas (desvio 2) é coerente com a D1.
- **Código:** `parseLcov` faz a regra B e nada além. A ordem não importa por construção: `pickLargestHit` só troca com `H` maior, ou com `H` igual e `F` maior. O registro único vale pelos totais. Só imports `node:`.
- **Diff:** só 3 arquivos. `coverage-floor.json`, `lab-free-cache-entre-abas.test.ts`, `frontend-safety.test.ts`, `check-coverage-floor.mjs` e `run-unit-tests.mjs` sem diff. O teste só recebe inserções (+164/−0).
- **Vermelho e verde:** com o `coverage-floor.mjs` de `49506ed`, 13/17, e reprovam AC1, AC2, AC3 e AC8 pelo motivo certo. Com o entregue, 17/17. `git status` vazio depois.
- **Mutações do @qa (16):** 9 mortas e 3 vivas equivalentes (`>=` no desempate de `F`; soma em vez de máximo na união; `DA` estrito, sem efeito no dado do Node). Uma viva fica fora do escopo (registro sem `end_of_record`, comportamento anterior). Três vivas têm achado: comparar `H` como texto passa nos testes e, no lcov real, troca os ramos de `storage.ts` de 171/145 para 128/82 (TEST-RF13-01, low); recusar só sem `DA`, ou só com `DA` < `LF`, passa nos testes (TEST-RF13-02, low). Nenhuma das duas bloqueia: o código entregue está certo nos dois casos.
- **Ordem com dado real:** 12 lcov do @po e do @dev × 202 ordens e 4 lcov do @qa × 52 ordens (registros e linhas `DA` embaralhados) dão **um único resultado**: `storage.ts` 748/705, 69/51, 171/145; `src/lib/**` 94,03 / 93,21 / 93,96. A variante intermediária que o @po achou (BRH 55/56) aparece em 3 de 16 lcov e não muda nada. Conclusão: a regra **elimina** a oscilação nos dados disponíveis, mas em princípio só a **reduz**. A folga de funções entre os dois primeiros registros é de 1 (69/51 contra 71/50). Se ela virar, `src/lib/**` vai a 93,82 ou 93,56, ainda acima de 92 (RISK-RF13-03, low, para a medição da B-45).
- **4 execuções de `npm test`:** as 4 com exit 0 e 1130/1130. `src/lib/**` 83/89 · 94.03% · 93.21% · 93.96% e `storage.ts` 748/705 · 69/51 · 171/145 nas 4, iguais aos do @dev. O parser antigo teria dado o valor baixo (92,40 / 92,33 / 92,40) nas 4.
- **Inflação:** a folga contra 90/90/92 passa de 2,40/2,33/0,40 (antigo baixo) ou 3,22/3,21/1,82 (antigo alto) para 4,03/3,21/1,96. Linha nunca executada continua descoberta (43 de 748 em `storage.ts`). Funções e ramos são os de uma instância, então uma função executada só em outra instância não conta (a regra subconta). Nenhum código não testado deixa de ser visto.
- **Gates:** lint 0, typecheck 0, `npm test` 1130/1130 (4×), `check:migrations` PASS (45). A CLI com lcov de recusa sai com 1 e mostra o caminho relativo.
- **Segurança e escopo:** nada do app, banco, migration ou workflow muda; só o script de verificação e o teste.
- **Não executado:** CI do PR, 6 execuções próprias (foram 4), reaplicação uma a uma das 14 mutações do @dev, causa da variante intra-instância, `check:predeploy`, build, E2E, CodeRabbit (só WSL).
- **Status:** o @qa não mudou o Status nem os checkboxes. Recomenda Done depois do merge, com a cnd-1 registrada.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho a partir do item B-44 do plano (COV-LF7-01), com medição de 3 execuções e formato real dos registros repetidos | River (@sm) |
| 2026-12-06 | 0.2 | Validada: GO 8/10. Regra B (união de `DA`; funções e ramos pelo par de maior `H`, empate pelo maior `F`) no lugar da união heurística, que não deu os mesmos totais de `storage.ts` em 6 execuções; ACs 1 a 11 reescritos; recusa só de `DA` incoerente com `LF`; piso intocado e B-45 proposta; regra de merge; Status Ready | Pax (@po) |
| 2026-12-06 | 0.3 | Implementada (regra B em `parseLcov`); testes vermelho `d11b862` e correção `a60c16e`; 14 de 14 mutações mortas; 6 execuções iguais (`storage.ts` 748/705, 69/51, 171/145; `src/lib/**` 94,03 / 93,21 / 93,96); 1125 → 1130 testes; Status InReview; CI do PR pendente | Dex (@dev) |
| 2026-12-06 | 1.0 | Depois do gate: 2 testes (fecham TEST-RF13-01 e TEST-RF13-02). PR #69 mesclado (`4666861`); CI do PR: run `47690053899` (`pull_request`, cabeça `ad17281`, tentativa 1): 12 jobs success e 1 skipped; "Quality Gates" com 1133 testes; "E2E Public" 178 passed e 4 skipped, os três "E2E Smoke" 3 passed cada, sem teste instável nem repetido; nenhum artefato `playwright-*`. Linha de `src/lib/**` no CI (AC6): Node 22.18.0, 83/89 arquivos, linhas 94.03%, branches 93.21%, funções 93.96% (iguais aos locais), no CI do PR e de novo no CI do `main`.. CI do `main` depois do merge, run `47694955779` (`push`, `4666861`, tentativa 1): 12 success e 1 skipped, "E2E Public" 178 passed e 4 skipped, os três "E2E Smoke" 3 passed cada, sem teste instável; a linha de `src/lib/**` repetiu os mesmos números; Vercel no commit: *Deployment has completed*. Plano atualizado (B-44 Concluída, B-45 criada). Status: Done | orquestrador (@devops) |
