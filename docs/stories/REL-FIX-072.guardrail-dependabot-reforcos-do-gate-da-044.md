# REL-FIX-072 — Guardrail do `dependabot.yml`: reforços do gate da `REL-FIX-044` (lista inteira na mensagem, número da junção no bloco certo, asserções 3 e 4 do G1, ligação à linha do `test(`, peças de `caseNote`) (só teste)

**Status:** Done (2026-12-09; mesclada pelo PR #139, merge `6db0897`; gate do `@qa` PASS; CI do PR: run `48393347762` (`pull_request`, cabeça `81644b3`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2275 testes, "Piso de cobertura: OK."; "E2E Public" 224 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC) · **Data:** 2026-12-09
**Base da medição:** `origin/main` em `f0d4a9c` (Node v22.23.5; `web/node_modules` do repositório): `npm test` **2264/2264**, "Piso de cobertura: OK." (1 min 4 s); `web/tests/unit/guardrails/dependabot.test.ts` **22/22** isolado (cerca de 0,36 s).
**Origem:** item **B-99** de `docs/plano-conclusao-2026-12.md:152`; achados **TEST-RF44-01**, **TEST-RF44-02**, **INFO-RF44-01** e **INFO-RF44-02** do gate `docs/qa/gates/REL-FIX-044-guardrail-dependabot-mensagem-numero-e-motivo.yml` (`issues:`, linhas 218 a 268).
**Executor:** `@dev` (teste) e `@qa` (mutantes e gate) · **Estimativa:** **0,2 d** (a linha B-99 diz 0,15 d; subida pelo `@po` na D4; palpite, não medido).
**Dependência:** `REL-FIX-044` (B-81), mesclada pelo PR #110 (`9fdbaf9`) e já no `main` (`f0d4a9c`). Nenhuma outra.
**Numeração:** `REL-FIX-072` indicada pelo orquestrador.
**Sem banco, sem migration, sem E2E, sem tela, sem código do app (`web/src`).** Muda um arquivo de teste (`web/tests/unit/guardrails/dependabot.test.ts`). O `.github/dependabot.yml` **não** muda e nenhum PR do Dependabot é tocado: a linha B-99 diz "código atual certo" e nada nela pede edição do arquivo de configuração (conferido; se aparecer um caso que peça, parar e relatar).
**CodeRabbit:** o CLI roda só no WSL do dono; não exigido aqui (mesma prática das stories anteriores).

## Problema

### Em linguagem simples (para o dono)

O teste do `dependabot.yml` reprova quando alguém escreve o arquivo de um jeito que ele não sabe ler com segurança, e a mensagem de reprovação diz agora a linha, o motivo e o conserto (`REL-FIX-044`). O `@qa` conferiu e deixou quatro buracos pequenos, todos **no próprio teste**, nenhum no arquivo de configuração:

1. **A mensagem pode perder linhas sem que o teste note.** Se alguém cortar a lista de linhas recusadas (só a primeira, ou no máximo oito), o teste continua verde, porque confere só o começo da lista e, na recusa, no máximo três linhas. É como conferir só a primeira página de um relatório.
2. **O número da linha pode sair errado num caso raro.** Quando o teste precisa achar a linha por busca no texto, ele pega a primeira linha igual do arquivo inteiro. Se a mesma frase existe antes, noutro lugar (outro bloco, outra chave do mesmo bloco), a mensagem aponta a linha errada e a certa fica sem número.
3. **Três verificações do G1 não têm teste com texto ruim** (grupo `development-minor-patch` lido, `multi-ecosystem-group`, exclusão sem aspas), e o teste que prende o G1 ao arquivo real não olha a linha do `test(`: poria `skip` ali e o relatório mostraria "1 pulado" com saída 0.
4. **Uma frase da mensagem sobre maiúsculas e minúsculas** (`sem caixa`) aparece duas vezes e o teste confere só que ela existe: dá para apagar uma das duas e nada reprova.

Nada disso muda o que o teste aprova ou reprova hoje. O trabalho é deixar o teste mais exigente e consertar a busca do número.

### No código (conferido em `f0d4a9c`, arquivo de 1174 linhas, 22 testes)

- `:331`, `detailList(details)`: junta `linha N: "texto" (motivo)` de todas as entradas, sem teto. Usada pela recusa (`unrecognizedShapeMessage`, `:335-336`) e pela falha de (i) (`webItemLines`, `:391-392`).
- `TEST-RF44-01`: o teste AC6/AC7 (`:1128-1162`) confere da lista de (i) só `includes(listHead + primeira entrada)` (`:1160`); o maior caso da recusa é R3, com três entradas (`:1108-1121`). Medido (tabela de mutantes): lista de (i) só com a 1ª ou as 2 primeiras entradas, sem a última (com a guarda `Math.max(1, ...)`), teto de 3, de 8 ou de 59 em `detailList`, ou teto só na (i) ou só na recusa, ficam todos **22/22**. R4 tem exatamente 8 entradas (linhas 13 a 20), então um teto de 8 não aparece nele; o CRLF do arquivo real tem 60 (R13 do gate, `bateria_R`, linha 181).
- `TEST-RF44-02`: `analyze` (`:294-328`) acha o número da linha que só a junção da regra do nome recusa com `rawLines.findIndex(... !used.has(at) && /^ {6}\S/.test(raw) && shown(raw.trim()) === line)` (`:311`), no **arquivo inteiro**. Reproduzido hoje (amostras abaixo, com `\u00a0` só por escape): `- x` sob `ignore:` do mesmo item, antes de `groups:`, dá "linha 6" (a do `ignore:`, aceita) em vez da 8; `- x` sob `labels:` de **outro** item dá "linha 6" em vez da 10. Tirar o filtro `/^ {6}\S/` fica 22/22. O limite declarado em `analyze` (`:301-303`) fala só de "outro item"; o medido é mais largo.
- `INFO-RF44-01`: `g1` (`:395-415`) tem seis asserções; o teste G1 (`:417-419`) só a chama com o arquivo real, verde. Sem as asserções 3, 4 ou 6, ou com `{ skip: true }`, `{ todo: true }` ou `{ skip: 'x' }` na linha do `test(`, fica 22/22 (com 1 pulado ou 1 todo, saída 0): a ligação (`:1164-1174`) lê o corpo do teste, não a linha.
- `INFO-RF44-02`: `caseNote` (`:355-374`) diz `sem caixa` duas vezes na nota de `patterns` (`:363` e `:364`) e uma na de `exclude-patterns` (`:369`); o teste REL-FIX-040 AC4 (`:866`) confere só `'sem caixa'`. Tirar qualquer uma das três fica 22/22.

## Reprodução por execução (2026-12-09)

**Método.** Cópia `git archive HEAD` do **repositório inteiro** (os guardrails leem `docs/`, `supabase/` e `.github/`, não só `web/`), fora da árvore, com `web/node_modules` por link; cada mutante é uma troca de trecho no arquivo da cópia, rodado com `node --test tests/unit/guardrails/dependabot.test.ts` dentro de `web/` e restaurado e conferido por `cmp` depois. Cada trecho casa **uma vez** no arquivo de hoje (a execução recusa o mutante se casar 0 ou 2 vezes) e a troca vale para a primeira ocorrência, que é a do código acima do primeiro `test(`: as peças dos testes novos copiam frases da mensagem, e uma troca que as alcançasse mudaria a peça junto e faria o mutante parecer vivo (a mesma armadilha do protótipo da `REL-FIX-044`). Rascunho em `/tmp/claude-0/s/745113839148/scratchpad/b99-sm/` (apagado no fim; nada versionado).

### Amostras de hoje (a execução mostrou)

| Caso | Texto | O que `analyze(...).details` dá hoje | O certo |
|---|---|---|---|
| R4 (i) | `updates:` com recuo de 4 | `achados 0`, 8 entradas (linhas 13 a 20; motivos: recuo inesperado e chave repetida) | igual |
| R4 em CRLF (i) | R4 com cada `\n` trocado por `\r\n` | `achados 0`, **60** entradas (1 a 60), mensagem de 7111 caracteres | igual |
| CRLF (recusa) | arquivo real em CRLF | 60 entradas (1 a 60), todas "caractere proibido", mensagem de 9646 caracteres | igual |
| O12 | item `/web` com `directory: /web\u00a0`, `    ignore:` com `      - x`, depois `    groups:` com `      - x` (linha 8) | `- x` na **linha 6** | linha **8** |
| O12b | item docker com `    labels:` e `      - x` (linha 6), depois item `/web` (mesmo `\u00a0`), `    groups:`, `      - x` (linha 10) | `- x` na **linha 6** | linha **10** |
| O12c | item `/web` (`\u00a0`), `groups:`, `      dev:`, `        a: x` (linha 7), `      a: x` (linha 8) | `a: x` na linha 8 (o filtro de 6 espaços acerta) | linha 8 (igual) |
| O12e | como O12, com `    # - x` (comentário) antes de `groups:` | linha 7 | linha 7 (igual) |
| O12f (`@po`) | como O12, com `  # c` (comentário de 2 espaços) logo depois de `    groups:` e antes de `      - x` (linha 9) | `- x` na **linha 6** | linha **9** |

Texto exato das amostras de junção (cada `\n` é quebra de linha; `\u00a0` só por escape; sintéticas):

- O12: `version: 2\nupdates:\n  - package-ecosystem: npm\n    directory: /web\u00a0\n    ignore:\n      - x\n    groups:\n      - x\n      dev:\n        patterns: ["*"]\n`
- O12b: `version: 2\nupdates:\n  - package-ecosystem: docker\n    directory: /\n    labels:\n      - x\n  - package-ecosystem: npm\n    directory: /web\u00a0\n    groups:\n      - x\n      dev:\n        patterns: ["*"]\n`
- O12c: `version: 2\nupdates:\n  - package-ecosystem: npm\n    directory: /web\u00a0\n    groups:\n      dev:\n        a: x\n      a: x\n`
- O12e: `version: 2\nupdates:\n  - package-ecosystem: npm\n    directory: /web\u00a0\n    # - x\n    groups:\n      - x\n      dev:\n        patterns: ["*"]\n`
- O12f (acrescentada pelo `@po`): `version: 2\nupdates:\n  - package-ecosystem: npm\n    directory: /web\u00a0\n    ignore:\n      - x\n    groups:\n  # c\n      - x\n      dev:\n        patterns: ["*"]\n`

Por que o `\u00a0`: a linha `directory: /web\u00a0` é recusada pelo passo 1 (caractere proibido) e some da visão do passo 2, que então não vê o item como `/web` e não recusa o `- x`; o `analyze` ainda vê o item (o `\s` do JavaScript apara o espaço) e a recusa de `- x` vem só da regra do nome, pela junção. É o único caminho em que a junção age (o gate registrou "raro").

### A asserção 6 do G1 não é alcançável por `g1` (achado do `@sm`, a decidir: D1)

A linha B-99 pede que `g1` com texto ruim reprove "nas asserções 3, 4 e 6". Medi dez formas de exclusão sem aspas ou torta no arquivo real (item sem aspas, aspas desiguais, fluxo sem aspas, valor direto, itens com 9 e 12 espaços, sem aspas ao lado de com aspas, sem aspas com `patterns`, fluxo com aspas, aspas simples). Nas quatro em que `analyze(...).unquoted` é não vazio (`development-minor-patch`: item sem aspas, fluxo sem aspas, sem aspas ao lado de com aspas, sem aspas com `patterns`), `unrecognized` também é não vazio (o passo 2 recusa o item sem aspas), então `g1` reprova na **asserção 2** e nunca chega à 6; nas outras seis, `unquoted` é vazio (duas passam em `g1`: fluxo com aspas e aspas simples). Não provei que nenhum texto chega à 6; só não achei. As asserções 3 e 4 são alcançáveis (medido: grupo renomeado, `multi-ecosystem-group: infra` antes de `groups:`). Consequência: a asserção 6 só é coberta pelo cálculo de `unquoted`, que hoje ninguém lê além do `g1`: o mutante `unquoted` sempre vazio (MX20) fica **22/22 hoje** e morre com um teste que lê `analyze(texto).unquoted`.

### Protótipo descartável (só para medir; nada foi entregue)

Na cópia, acrescentei cinco testes (lista inteira, junção, `g1` ruim, linha do `test(`, peças de `caseNote`) e a correção da busca (região do bloco `groups:` do item `/web`): o arquivo foi de 22 para **27 testes verdes**, e cada mutante MX1 a MX20, MX24 a MX27 e MX28 a MX36 reprovou ao menos um dos 27. Os cinco testes e a correção **não** estão no repositório; o `@dev` escreve os dele em TDD.

## Mutantes que `@dev` e `@qa` devem matar

"Hoje" = arquivo de `f0d4a9c`, 22 testes: **22/22** quer dizer vivo. "Protótipo" = 27 testes da cópia. Trecho `de` e `para` na parte de código do arquivo (acima do primeiro `test(`), uma troca por vez. Âncora única em `f0d4a9c`.

### Lista da mensagem (TEST-RF44-01)

| Id | Mudança (trecho) | Hoje | Protótipo | AC |
|---|---|---|---|---|
| MX1 | em `webItemLines`, `detailList(details)` vira `detailList(details.slice(0, 1))` (âncora: `as seguintes podem ser consequência): ${detailList(details)}.`) | 22/22 | morto | AC1 |
| MX2 | o mesmo com `slice(0, 2)` | 22/22 | morto | AC1 |
| MX3 | o mesmo com `slice(0, Math.max(1, details.length - 1))` (sem a última, mantendo uma) | 22/22 | morto | AC1 |
| MX4 | em `detailList`, `details.map(` vira `details.slice(0, 3).map(` (âncora: `const detailList = (details: Detail[]) => details.map(`) | 22/22 | morto | AC1, AC2 |
| MX5 | o mesmo com `slice(0, 8)` | 22/22 | morto | AC1, AC2 |
| MX6 | o mesmo com `slice(0, 59)` | 22/22 | morto | AC1, AC2 |
| MX7 | só na (i): `detailList(details.slice(0, 8))` na âncora do MX1 | 22/22 | morto | AC1 |
| MX8 | só na recusa: `detailList(details.slice(0, 3))` em `${details ? detailList(details) : lines.map(` | 22/22 | morto | AC2 |
| MX9 | só na recusa, `slice(0, 8)` | 22/22 | morto | AC2 |
| MX10 | só na recusa, `slice(0, 59)` | 22/22 | morto | AC2 |

Controles que **já** morrem e têm de continuar morrendo (medidos hoje): `slice(0, -1)` na (i) (21/22) e `slice(1)` na (i) (21/22); `slice(0, 1)` em `detailList` (20/22); `slice(0, -1)` e `slice(0, Math.max(1, length - 1))` na recusa (20/22).

### Junção da regra do nome (TEST-RF44-02)

| Id | Mudança | Hoje | Protótipo | AC |
|---|---|---|---|---|
| MX11 | na busca do número, tirar `/^ {6}\S/.test(raw) && ` (âncora: `!used.has(at) && /^ {6}\S/.test(raw) && shown(`) | 22/22 | morto (O12c) | AC3 |
| MX12 | a busca volta ao arquivo inteiro (é o código de hoje: O12 e O12b ficam **vermelhos hoje**, e verdes depois da correção) | vermelho pelo teste novo | morto (O12, O12b) | AC3 |
| MX13 | região da busca começa no item `/web` e não em `groups:` (`ignore:` do mesmo item entra) | n/a (não existe hoje) | morto (O12) | AC3 |
| MX13b | tirar `!used.has(at) && ` (J3: a mesma linha duas vezes) | morto hoje (21/22) | morto | AC3 (controle) |
| MX13c (`@po`) | a região termina na primeira linha não vazia sem 5 espaços **sem pular comentário** (o `withoutComments` tira os comentários antes de `groupsOf`, o texto cru não) | n/a (não existe hoje) | medido pelo `@po` num protótipo próprio: O12f dá **linha 0**; com o pulo de comentário, linha 9 | AC3 |

Equivalente por construção, não exigido: a região da busca vai até o fim do item e não até o fim do bloco `groups:` (a linha recusada está dentro do bloco e é achada antes de qualquer linha de fora; no protótipo, 27/27). O `@dev` o confere e o declara no Dev Agent Record.

### Asserções do G1 e ligação (INFO-RF44-01)

| Id | Mudança (trecho) | Hoje | Protótipo | AC |
|---|---|---|---|---|
| MX14 | `groups.some((group) => group.name === 'development-minor-patch'),` vira `true,` | 22/22 | morto | AC4 |
| MX15 | o mesmo, com `'production-minor-patch'` no lugar | 22/22 | morto | AC4 |
| MX16 | na mensagem da asserção 3, sai `(grupos lidos: [${groups.map((group) => group.name).join(', ')}]); ` | 22/22 | morto | AC4, AC7 |
| MX17 | `assert.equal(multiEcosystem, false, ` vira `assert.equal(false, false, ` | 22/22 | morto | AC4 |
| MX18 | `assert.equal(multiEcosystem, false, ` vira `assert.equal(multiEcosystem, multiEcosystem, ` | 22/22 | morto | AC4 |
| MX19 | na mensagem da asserção 4, sai `não pode ter multi-ecosystem-group (fora do escopo da REL-FIX-010)` | 22/22 | morto | AC4, AC7 |
| MX20 | `unquoted` sempre vazio: `.filter((group) => group.excludes.some((item) => unquote(item) === PACKAGE && !/^(["']).*\1$/.test(item)))` vira `.filter(() => false)` | 22/22 | morto | AC5 |
| MX24 | no `test(` do G1, `', () => {` vira `', { skip: true }, () => {` | 21/22 + 1 pulado | morto | AC6 |
| MX25 | o mesmo com `{ todo: true }` | 21/22 + 1 todo | morto | AC6 |
| MX26 | o mesmo com `{ skip: 'x' }` | 21/22 + 1 pulado | morto | AC6 |
| MX27 | o mesmo com `async () => {` (bônus: o corpo da ligação o pega só pela linha inteira) | 22/22 | morto | AC6 |

Controles que já morrem (medidos hoje): `test.skip(`, `test.todo(`, `test.only(` e o nome do teste trocado no `test(` do G1 (ligação, 20 a 21/22); `unquoted` sem exigir "sem aspas" (20/22).

Não exigidos (sombra da asserção 2, ver D1): sem a asserção 6 (`assert.deepEqual(unquoted, [], ` vira `assert.deepEqual([], [], `), `assert.deepEqual(unquoted, unquoted, ` e a mensagem da 6 sem `tem de estar entre aspas`: **22/22 hoje e 27/27 no protótipo**, e nenhum texto que o `analyze` leia faz o `g1` reprovar ali sem reprovar antes na asserção 2. Também não exigido: `g1` que volta cedo quando o texto é o do arquivo real (o resultado é o mesmo com o arquivo verde; só a leitura do código o pegaria).

### Peças de `caseNote` (INFO-RF44-02)

| Id | Mudança (trecho) | Hoje | Protótipo | AC |
|---|---|---|---|---|
| MX28 | na nota de `patterns`, sai a 1ª `sem caixa`: `que casa ${PACKAGE} sem caixa: o Dependabot compara ` vira `que casa ${PACKAGE}: o Dependabot compara ` | 22/22 | morto | AC8 |
| MX29 | sai a 2ª: `'sem caixa (WildcardMatcher, ` vira `'(WildcardMatcher, ` | 22/22 | morto | AC8 |
| MX30 | na nota de `exclude-patterns`, `que só exclui ${PACKAGE} sem caixa: o teste ` vira `que só exclui ${PACKAGE}: o teste ` | 22/22 | morto | AC8 |
| MX31 | `(minúsculas, entre aspas)` vira `(minúsculas)` | 22/22 | morto | AC8 (D2) |
| MX32 | sai a frase inteira `(alarme falso aceito); não afrouxe o teste. ` da nota de `exclude-patterns` | 22/22 | morto | AC8 (D2) |
| MX33 | `(alarme falso aceito); não afrouxe o teste. ` vira `(alarme falso aceito). ` | 22/22 | morto | AC8 (D2) |
| MX34 | `o Dependabot compara ` + (fim de linha) vira `o Dependabot ` + | 22/22 | morto | AC8 (D2) |
| MX35 | `com caixa exata, de propósito (alarme` vira `com caixa exata (alarme` | 22/22 | morto | AC8 (D2) |
| MX36 | `em minúsculas.\`,` (conserto da exclusão) vira `em.\`,` | 22/22 | morto | AC8 (D2) |

Controles que já morrem: tirar `caixa exata`, `Conserto: ` da nota de `patterns`, o item mostrado, `WildcardMatcher` e as duas `sem caixa` juntas (19 a 21/22). MX28 a MX30 são os que a linha B-99 cita (M12b de uma ocorrência) e o seu irmão da exclusão; MX31 a MX36 são os irmãos que as mesmas peças com contexto matam sem custo (D2).

## Critérios de Aceitação

Todos em `web/tests/unit/guardrails/dependabot.test.ts`; amostras sintéticas; `\u00a0` e qualquer caractere invisível só por escape.

- [x] **AC1 (lista inteira na falha de (i); TEST-RF44-01).** Teste novo confere, para R4, R12 e R7, a lista da falha de (i) **inteira**: a quantidade de entradas, o número, o texto e o motivo de cada uma, na ordem, e que não há outra além delas (R4: linhas 13 a 20; R12: 14 e 15; R7: 63). Para R4 em CRLF (cada `\n` de R4 trocado por `\r\n`; `achados 0`), confere 60 entradas, números 1 a 60 em ordem. Mata MX1 a MX7.
- [x] **AC2 (lista inteira na recusa; TEST-RF44-01).** Teste novo confere que a mensagem do G1 para o arquivo real em CRLF traz as 60 entradas, números 1 a 60 em ordem, cada uma com o motivo `caractere proibido (...)`, sem teto. R3 (11, 42 e 55) segue como está. Mata MX4 a MX6 e MX8 a MX10.
- [x] **AC3 (junção só no bloco certo; TEST-RF44-02).** A busca do número da linha que só a regra do nome recusa passa a procurar **só nas linhas do bloco `groups:` do item `/web`** (depois de `    groups:` e até a primeira linha não vazia **e não comentário** (`/^\s*#/`, as que `withoutComments` tira antes de `groupsOf`) sem 5 espaços de recuo, como `groupsOf` vê o bloco), mantendo o filtro de 6 espaços e o conjunto de linhas já usadas. Amostras novas: O12 (`- x` sob `ignore:` antes de `groups:`) dá a linha 8; O12b (`- x` sob `labels:` de outro item) dá a linha 10; O12c dá a linha 8 (mata MX11); O12e (comentário) dá a linha 7; O12f (comentário de 2 espaços dentro do bloco) dá a linha 9 (hoje 6; mata MX13c). Em todas, o `unrecognized` é o de hoje e todo `number` de `details` é inteiro de 1 até o total de linhas (asserção explícita: nunca 0 nem negativo). O comentário de `analyze` (`:301-303`) e a nota do limite declarado passam a dizer o que vale (a região). Se o `@dev` não provar que a região é sempre achada quando `groupsOf` devolve nomes, a busca cai no arquivo inteiro (nunca número 0 ou negativo) e ele registra isso. Mata MX11 a MX13 e MX13c; J1, J2 e J3 seguem iguais.
- [x] **AC4 (asserções 3 e 4 do G1 com texto ruim; INFO-RF44-01).** Teste novo chama `g1` com (a) o arquivo real com o grupo `development-minor-patch` renomeado para `dev-minor-patch` (troca de `      development-minor-patch:` por `      dev-minor-patch:`, conferida, casa uma vez) e confere a mensagem inteira da asserção 3: `o analisador não leu o grupo development-minor-patch do bloco npm de /web`, `(grupos lidos: [production-minor-patch, dev-minor-patch])`, `indentação mudou?` e o `FIX`; (b) o arquivo real com `    multi-ecosystem-group: infra` antes de `    groups:` e confere a mensagem da asserção 4 (`não pode ter multi-ecosystem-group (fora do escopo da REL-FIX-010)`). Em ambos, a falha é a da asserção esperada e não a da 1 nem a da 2 (conferido pelo começo da mensagem). Mata MX14 a MX19.
- [x] **AC5 (`unquoted` lido; INFO-RF44-01).** Teste novo confere que `analyze(texto).unquoted` é `['development-minor-patch']` para o arquivo real com a exclusão sem aspas (`- @playwright/test`) e `[]` para a exclusão entre aspas duplas e entre aspas simples (formas legítimas). Mata MX20. A asserção 6 do `g1` fica como está (D1).
- [x] **AC6 (ligação à linha do `test(`; INFO-RF44-01).** A ligação (`REL-FIX-044 AC5 (ligação)`) passa a conferir também que a **linha inteira** do `test(` do G1 é a esperada, sem opção entre o nome e `() =>` (ou que existe exatamente uma linha assim). Acréscimo de asserção; as três de hoje ficam. Mata MX24 a MX26 (MX27 morre junto pela linha inteira, mas não é exigido; D5 do `@po`).
- [x] **AC7 (mensagem de falha certa e onde ampliar).** Cada asserção nova diz o **motivo certo** e **onde ampliar**: nomeia o caso (R4, CRLF, O12, ...), mostra esperado e lido, e aponta a função (`detailList`, `webItemLines`, `analyze` na junção, `g1`, `caseNote`) ou a tabela onde acrescentar mais um caso. Nenhuma asserção nova depende de a lista estar certa para dizer que está certa (a lista esperada é literal no teste, não `detailList(analyze(...).details)`, que um mutante em `detailList` alteraria igual nos dois lados).
- [x] **AC8 (peças de `caseNote` com contexto; INFO-RF44-02).** Teste novo confere, na nota de `patterns` e na de `exclude-patterns`, cada frase da nota com contexto (por exemplo `que casa @playwright/test sem caixa: o Dependabot compara sem caixa (WildcardMatcher, dependabot-core d516f7f)` e `que só exclui @playwright/test sem caixa: o teste compara a exclusão com caixa exata, de propósito (alarme falso aceito); não afrouxe o teste.`, mais os dois consertos), de modo que sair uma das duas `sem caixa` da nota de `patterns` reprove. O limite de 600 caracteres e o acréscimo vazio sem caso de caixa (REL-FIX-040 AC4) ficam. Mata MX28 a MX30 (e MX31 a MX36, D2).
- [x] **AC9 (formas legítimas continuam passando).** Nenhum dos itens abaixo muda de resultado:
  - o `.github/dependabot.yml` real: `g1` passa, `fileShapeDetails` e `analyze().details` vazios;
  - R5, R10 e R11 (falha de (i) sem linha recusada): mensagem sem a cabeça `Linhas fora da forma`;
  - R1, R2 e R3 e a mensagem sem `details` igual à de hoje (REL-FIX-044 AC4);
  - J1 (linha 6), J2 (linha 6 duas vezes, motivos `caractere proibido` e `regra do nome`) e J3 (linhas 6 e 7);
  - O12e: comentário `# - x` antes de `groups:` não é confundido com a linha recusada;
  - `unrecognized` e `fileShapeProblems` iguais, em tipo e conteúdo, nos textos que o arquivo já lê (as fontes da REL-FIX-029, P1 a P21, K1 a K15, J1 a J3, R1 a R12), conferido pelos testes existentes e, na junção, pelas verificações `misplaced` e `unlisted` do AC1/AC2 da REL-FIX-044 (cada número aponta a linha mostrada; os textos de `details` sem repetir são os de `unrecognized`);
  - `caseNote` sem caso de caixa devolve cadeia vazia; nota de grupo com até 600 caracteres.
- [x] **AC10 (mutantes).** Cada mutante exigido (MX1 a MX20, MX13c, MX24 a MX26, MX28 a MX36; D2 do `@po`) é refeito pelo `@dev` e pelo `@qa` em cópia do **repositório inteiro** (não só `web/`), com o trecho casando **uma vez** na base e a troca na primeira ocorrência (a do código), e fica vermelho contra o mutante e verde no código. MX27 (não exigido, D5) e os controles que já morrem seguem como estão. O `@dev` declara no Dev Agent Record o que for equivalente, com a prova.
- [x] **AC11 (escopo).** `git diff origin/main..HEAD --name-only` lista só `web/tests/unit/guardrails/dependabot.test.ts` e esta story. `.github/dependabot.yml`, `web/src`, `supabase/`, outros testes e PRs do Dependabot sem diff. Nenhuma tabela existente editada (`shapeSources`, `shapeSourcesIteration2`, `caseSamples`, `realVariants`, a tabela do AC3 da REL-FIX-044); testes existentes só ganham asserção (a ligação, AC6), nenhum perde, relaxa, pula ou ganha `only`/`skip`/`todo`. O código do arquivo muda só na busca do número da junção (e no comentário dela). Só `node:*` nos imports.
- [x] **AC12 (gate de saída).** Da raiz do worktree: `npm run lint`, `npm run typecheck` e `npm test` verdes, "Piso de cobertura: OK."; `npm test` = **2264 + N** testes, com N = número de `test(` novos pelo diff (o desenho pede 4 testes novos mais a asserção da ligação, 2268; outro valor, justificado no Dev Agent Record). `dependabot.test.ts` isolado: 22 + N, em menos de 1 s.
- [x] **AC13 (higiene).** Sem PII; sem caractere invisível literal (conferido por ponto de código no arquivo e na story); sem `console.`; amostras sintéticas.

## Tarefas (ordem TDD)

- [x] **T1 (vermelho).** Escrever os testes novos do AC1, AC2, AC4, AC5, AC6 e AC8 e as amostras O12, O12b, O12c e O12e do AC3. Contra o código de hoje: AC3 (O12, O12b) vermelho pelo motivo certo (número 6 em vez de 8 e 10); AC1, AC2, AC4, AC5, AC6 e AC8 passam contra o código de hoje (testam a mensagem e o `g1`, que estão certos) e valem pelos mutantes: cada um é conferido no T3.
- [x] **T2 (verde).** Corrigir a busca do número da junção (AC3) e o comentário do limite; rodar o arquivo isolado e `npm test`.
- [x] **T3 (mutantes).** Refazer os mutantes do AC10 na cópia (repositório inteiro, `web/node_modules` por link, sem commitar nada); apagar a cópia. Conferir `lint`, `typecheck` e `test` da raiz. Marcar checkboxes, File List, Dev Agent Record, Change Log.

## Riscos

- **R1. Peça do teste copiando frase da mensagem.** O arquivo tem código e teste juntos; uma peça que copia a frase torna "casa uma vez" falso no arquivo novo. Mitigação: a regra do AC10 (trecho único na base, troca na primeira ocorrência, a do código).
- **R2. Teste novo que depende de `detailList` para dizer que `detailList` está certo.** Mitigação: AC7 (lista esperada literal).
- **R3. A correção da busca muda algum número existente.** Mitigação: o protótipo deixou os 22 testes de hoje verdes (`misplaced`, `unlisted`, J1 a J3); o `@dev` repete.
- **R4. Mensagem de CRLF grande (9646 e 7111 caracteres) nos testes.** Compará-la inteira com literal é inviável; AC1 e AC2 contam e ordenam as entradas (números 1 a 60) e conferem o motivo de cada uma, não o texto todo.
- **R5. Regra "só `\n`" do número.** O limite declarado da `REL-FIX-044` (CR, NEL, LS e PS sozinhos contam diferente no editor) continua; esta story não o muda.

## Fora de escopo

- `.github/dependabot.yml` e qualquer PR do Dependabot (regra do dono; a linha diz "código atual certo").
- Os 16 motivos, as tabelas de fontes e o texto da mensagem da `REL-FIX-044` (nenhuma tabela existente editada).
- A asserção 6 do `g1` por texto ruim (sombra da 2; D1) e o `g1` que volta cedo com o arquivo real.
- A frase `Número da linha na mensagem do capturing` (D8 da `REL-FIX-044`, fora).
- Prova com o Dependabot de verdade (B-13).
- Plano, gates e `docs/STATUS.md`: o orquestrador cuida.

## Não conferido (registro do `@sm`)

- Os mutantes MX11 a MX13 e o protótipo foram medidos na cópia com a minha correção da busca; a do `@dev` pode ser diferente (outra forma de achar a região) e os mutantes MX12 e MX13 valem pelo efeito (O12 e O12b), não pelo trecho.
- `npm run lint` e `npm run typecheck` do protótipo: não rodados (o protótipo é descartável).
- `npm test` completo com cada mutante: só o arquivo isolado (22 ou 27 testes).
- Outras versões do Node e outros sistemas operacionais.
- Como cada editor numera linhas com CR sozinho, NEL, LS e PS (limite declarado da `REL-FIX-044`).

## Invariantes respeitados

Só teste, sem migration, sem `web/src`, sem credencial, sem produção (invariantes 1 a 4, 6 e 7 do `CLAUDE.md`: nada a tocar). O arquivo de configuração do Dependabot e os PRs dele ficam como estão. Sem PII: todas as amostras são sintéticas.

## File List

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/dependabot.test.ts` | modificado: 4 testes novos (`REL-FIX-072 AC1, AC2`, `AC3`, `AC4, AC5`, `AC8`), amostras O12, O12b, O12c, O12e e O12f (AC3), asserção a mais na ligação (AC6); função `webGroupsRegion` e busca do número da junção só no bloco `groups:` do item `/web` (com queda no arquivo inteiro) e o comentário dela |
| `docs/stories/REL-FIX-072.guardrail-dependabot-reforcos-do-gate-da-044.md` | checkboxes, Dev Agent Record, File List, Change Log |

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1. Asserção 6 do `g1`.** A linha B-99 pede texto ruim nas asserções 3, 4 e 6; a 6 fica atrás da 2 (medido em dez formas). Proposta: cobrir o **cálculo** de `unquoted` (AC5, mata MX20), manter a asserção 6 como defesa em profundidade e declarar sem exigência os mutantes que só a tiram. Alternativa: extrair a mensagem da 6 numa função (como `capturingMessage`) e testá-la com a ligação ao `g1`; custa mais escopo.
- **D2. Irmãos de `caseNote` (MX31 a MX36).** A linha cita só a repetição de `sem caixa`; as mesmas peças com contexto matam os irmãos sem custo. Proposta: exigir (já nos ACs).
- **D3. R4 em CRLF na falha de (i).** A linha pede "R4 com as oito entradas" e "um texto com mais de oito recusadas" na recusa; R4 tem exatamente 8, então o teto de 8 só na (i) (MX7) viveria. Proposta: acrescentar R4 em CRLF (60 entradas, `achados 0`, medido).
- **D4. Estimativa.** A linha diz 0,15 d. Há uma correção de código (a busca da junção), cinco testes e 36 mutantes; o protótipo de medição já existe. Proposta: manter 0,15 d e deixar o `@po` subir para 0,2 d se achar apertado (palpite, não medido).

## Texto proposto para o plano

Linha B-99 inteira, para o orquestrador (6 colunas, 7 barras, sem barra dentro de célula):

| B-99 | Guardrail do `dependabot.yml` depois da `REL-FIX-044` (B-81), reforços do gate do `@qa` (TEST-RF44-01, TEST-RF44-02, INFO-RF44-01 e INFO-RF44-02 do gate `docs/qa/gates/REL-FIX-044-guardrail-dependabot-mensagem-numero-e-motivo.yml`). Story `REL-FIX-072` (Ready; validada pelo `@po` em 2026-12-09, GO 9/10). Medido pelo `@sm` e conferido pelo `@po` em `f0d4a9c` (arquivo 22/22): (1) lista da mensagem: cortar a lista de (i) na 1ª ou nas 2 primeiras entradas, sem a última, ou pôr teto de 3, 8 ou 59 (em `detailList`, só na (i) ou só na recusa) fica 22/22; R4 tem 8 entradas e o CRLF do arquivo real tem 60; (2) a busca do número da junção da regra do nome olha o arquivo inteiro: `- x` sob `ignore:` do mesmo item dá a linha 6 em vez da 8, e `- x` sob `labels:` de outro item dá a 6 em vez da 10 (a correção procura só no bloco `groups:` do item `/web`, pulando linha de comentário como o `groupsOf`: sem o pulo, um comentário de 2 espaços dentro do bloco dá linha 0, medido pelo `@po`); (3) as asserções 3 e 4 do `g1` e o cálculo de `unquoted` sem teste com texto ruim, e a linha do `test(` do G1 fora da ligação (`skip`, `todo` e `skip: 'x'` ali passam); a asserção 6 fica atrás da 2 (dez formas medidas) e não é alcançável por `g1` (decisão do `@po`: cobre-se o cálculo de `unquoted` e a asserção 6 fica como defesa em profundidade, sem mutante exigido); (4) `caseNote` com `sem caixa` duas vezes na nota de `patterns` e uma na de `exclude-patterns`, conferidas só por presença. Só teste, um arquivo; `.github/dependabot.yml` e PRs do Dependabot não mudam. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-81 | 0,2 d | o teste da falha de (i) confere a lista inteira (R4 com as oito entradas e R4 em CRLF com 60, na ordem) e a recusa do CRLF confere as 60; a junção procura o número só no bloco `groups:` do item `/web`, com amostras de `- x` sob `ignore:`, sob `labels:` de outro item e depois de comentário dentro do bloco, e nenhum número 0; `g1` com texto ruim reprova nas asserções 3 e 4 com a mensagem de cada uma e `unquoted` é lido; a ligação confere a linha inteira do `test(` do G1; peças de `caseNote` com contexto; os mutantes MX1 a MX20, MX13c, MX24 a MX26 e MX28 a MX36 morrem (trecho único na base); nenhuma tabela existente editada; lint, typecheck e test verdes |

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Objetivo e valor claros (problema em linguagem simples e no código, arquivo:linha conferido em `f0d4a9c`) | OK |
| Relação com o épico/plano e dependência (B-99 depende da B-81, já no `main`) | OK |
| Arquivos a mudar identificados (um teste e a story); sem variável de ambiente, sem API | OK |
| Referências com seção (gate `issues:`, linhas do arquivo de teste, linha 152 do plano) e contexto de por que valem | OK |
| Autocontida: amostras com texto exato, tabela de mutantes com trecho, hoje e protótipo; o método (repositório inteiro, trecho único) explicado | OK |
| Casos de borda: asserção 6 inalcançável (D1), comentário antes de `groups:` (O12e), linha repetida (J3), CRLF de 60 | OK |
| Teste: abordagem TDD, cenários, critérios de sucesso, mutantes a matar e formas legítimas que seguem passando (AC9) | OK |
| Sem invenção (Art. IV): toda afirmação vem de leitura do arquivo e do gate ou de execução na cópia; o que não foi executado está em "Não conferido" | OK |
| CodeRabbit | N/A, mesma prática das stories anteriores (CLI só no WSL do dono) |
| Pendências | D1 a D4 do `@po`; a correção da busca é proposta, a do `@dev` pode diferir; estimativa não medida |

`[AUTO-DECISION]` Asserção 6 do `g1` → cobrir o cálculo de `unquoted` e não exigir a mensagem da 6 (motivo: medido inalcançável por `g1`, sombra da 2; D1 deixa a alternativa).
`[AUTO-DECISION]` R4 em CRLF na falha de (i) → entra (motivo: sem ele o teto de 8 só na (i) vive; medido 60 entradas, `achados 0`).
`[AUTO-DECISION]` Lista esperada literal nos testes novos → não usar `detailList` para conferir `detailList` (motivo: o mutante em `detailList` mudaria os dois lados).
`[AUTO-DECISION]` Região da busca = bloco `groups:` do item `/web` → a mesma da linha B-99 e de `groupsOf` (motivo: é o que o plano pede e o protótipo manteve 22/22 verdes).
`[AUTO-DECISION]` Irmãos de `caseNote` entram nos ACs → decisão do `@po` na D2 (motivo: custo zero com peças com contexto).
`[AUTO-DECISION]` Manter 0,15 d → coerência com a linha (motivo: palpite; D4).

## Decisões do `@po` (2026-12-09; prevalecem sobre o desenho, os ACs e as tarefas do `@sm`)

Conferido por execução pelo `@po` em cópia própria de `git archive HEAD` (`c7fd4c3`; `web/`, `docs/`, `supabase/` e `.github/` iguais ao `main` `f0d4a9c`), fora da árvore, `web/node_modules` por ligação simbólica, Node 22.23.5; sonda e protótipo próprios, não os do `@sm`; cópia apagada ao fim. `.github/dependabot.yml` não foi editado em lugar nenhum; nenhum PR do Dependabot tocado.

**O que o `@po` conferiu**

- **Base:** `npm test` do worktree **2264/2264**, "Piso de cobertura: OK."; `dependabot.test.ts` isolado **22/22**.
- **Amostras da junção (hoje):** O12 dá `- x` na linha **6** (certo 8), O12b na **6** (certo 10), O12c na 8 e O12e na 7, como o `@sm` mediu. O achado do `@sm` está confirmado: a busca de `analyze` (`rawLines.findIndex(...)`, no próprio `dependabot.test.ts`) olha o arquivo inteiro. A correção fica **dentro do arquivo de teste**: `analyze`, `groupsOf`, `updateItems` e `withoutComments` estão todos em `web/tests/unit/guardrails/dependabot.test.ts`; nada em `web/src` nem em `.github/`.
- **Achado novo (C1):** o `groupsOf` lê o item depois do `withoutComments` (que **tira** as linhas de comentário), e a busca do número lê o texto **cru**. Uma região "até a primeira linha não vazia sem 5 espaços" no texto cru, como o AC3 do `@sm` descrevia, para num comentário de 2 espaços dentro do bloco. Medido com dois protótipos próprios da região: O12f (hoje linha 6, certo 9) dá **linha 0** com a região sem pular comentário e **linha 9** com o pulo; O12, O12b, O12c e O12e dão 8, 10, 8 e 7 nos dois; os 22 testes de hoje verdes nos dois.
- **Listas (D3):** R4 dá `achados 0`, 8 entradas (13 a 20); R4 em CRLF dá `achados 0`, **60** entradas (1 a 60), mensagem de 7111 caracteres; o arquivo real em CRLF dá 60 entradas, todas `caractere proibido`; R12 dá 14 e 15; R7 dá 63.
- **D1:** formas medidas: exclusão sem aspas e fluxo sem aspas dão `unquoted = ['development-minor-patch']` e reprovam o `g1` na **asserção 2** (linha 34 e linha 33 recusadas); aspas simples e fluxo com aspas dão `unquoted = []` e o `g1` **passa** (formas legítimas do AC5/AC9). Grupo renomeado para `dev-minor-patch` reprova na 3 com `(grupos lidos: [production-minor-patch, dev-minor-patch])`; `multi-ecosystem-group: infra` antes de `groups:` reprova na 4.
- **Mutantes por amostragem** (trecho casando uma vez, troca na primeira ocorrência, arquivo isolado, restaurado e conferido por `cmp`): vivos hoje (**22/22**): MX1, MX3, MX5, MX7, MX9, MX11, MX14, MX17, MX20, MX27, MX28, MX29, MX32 e a asserção 6 removida; MX24 dá 21 + **1 pulado**, saída 0. Controles que já morrem: MX13b (21/22) e `slice(1)` na (i) (21/22). Bate com a tabela do `@sm`. Não refeitos pelo `@po`: MX2, MX4, MX6, MX8, MX10, MX12, MX13, MX15, MX16, MX18, MX19, MX25, MX26, MX30, MX31, MX33 a MX36 e o protótipo de 27 testes do `@sm`.

**Decisões**

- **D1. Asserção 6 do `g1` → aceita a proposta do `@sm`.** Cobre-se o cálculo de `unquoted` (AC5, MX20) e não se exige mutante que só tire a asserção 6. Motivo: medido que as formas que tornam `unquoted` não vazio caem antes na asserção 2; exigir a 6 por `g1` pediria inventar texto que talvez não exista ou extrair função nova (escopo). Divergência com o critério da linha B-99 ("reprova nas asserções 3, 4 e 6") declarada no texto proposto para o plano.
- **D2. MX31 a MX36 → mantidos e exigidos.** Motivo: as peças com contexto do AC8 os matam sem custo; deixar irmãos vivos repetiria o INFO-RF44-02.
- **D3. R4 em CRLF na falha de (i) → entra.** Motivo: medido 60 entradas e `achados 0`; sem ele o teto de 8 só na (i) (MX7, medido 22/22) sobrevive, porque R4 tem exatamente 8.
- **D4. Estimativa → 0,2 d.** Motivo: além dos testes há uma correção de código de teste (a região, agora com o pulo de comentário), cinco amostras de junção e 33 mutantes exigidos a refazer por `@dev` e `@qa`. Palpite, não medido.
- **D5. MX27 (`async () => {`) → não exigido.** Motivo: não pula nem esconde o teste (o G1 continua rodando); a conferência da linha inteira do AC6 o pega de graça, mas exigir é ruído. Corrige a contradição entre o AC6 ("Mata MX24 a MX27") e o AC10 do Draft.

**Correções do `@po`**

- **C1. AC3:** a região pula linhas de comentário (`/^\s*#/`) como o `groupsOf` as vê; amostra nova **O12f** (linha 9); mutante novo **MX13c** (região sem pular comentário: linha 0); asserção explícita de que todo `number` é inteiro de 1 até o total de linhas.
- **C2. AC4:** o nome renomeado é fixado (`dev-minor-patch`), para a peça `(grupos lidos: [production-minor-patch, dev-minor-patch])` ser literal e conferível.
- **C3. AC6 e AC10:** coerência do MX27 (D5) e lista exigida MX1 a MX20, MX13c, MX24 a MX26, MX28 a MX36.
- **C4. Texto proposto para o plano:** Ready e GO, 0,2 d, comentário dentro do bloco, decisão da asserção 6 e lista de mutantes.

`[AUTO-DECISION]` Asserção 6 → não exigida por `g1` (motivo: medida a sombra da asserção 2; D1).
`[AUTO-DECISION]` Comentário dentro do bloco `groups:` → a região pula comentário (motivo: medido "linha 0" sem o pulo; viola "nunca número 0" do próprio AC3).
`[AUTO-DECISION]` Estimativa 0,15 d → 0,2 d (motivo: correção a mais e 33 mutantes; palpite).

## Validação do `@po` (checklist de 10 pontos, `validate-next-story`)

| # | Ponto | Resultado |
|---|---|---|
| 1 | Título claro e objetivo | OK |
| 2 | Descrição completa (linguagem simples e código, arquivo:linha conferidos em `f0d4a9c`) | OK |
| 3 | ACs testáveis (esperado literal, amostras com texto exato, mutantes com trecho) | OK |
| 4 | Escopo (um arquivo de teste; `.github/dependabot.yml`, `web/src` e PRs do Dependabot fora, regra do dono) | OK |
| 5 | Dependências (B-81 no `main` `f0d4a9c`) | OK |
| 6 | Estimativa | Parcial: 0,15 d apertado para correção + 33 mutantes; subida para 0,2 d (D4) |
| 7 | Valor (fecha TEST-RF44-01, TEST-RF44-02, INFO-RF44-01 e INFO-RF44-02) | OK |
| 8 | Riscos (R1 a R5) | OK |
| 9 | Critério de pronto (AC10 a AC12, T3, gate do `@qa`) | OK |
| 10 | Alinhamento com a linha B-99 e o gate da `REL-FIX-044` | Parcial: a região descrita no AC3 dava linha 0 com comentário dentro do bloco (C1) e o AC6 contradizia o AC10 no MX27 (D5); asserção 6 diverge da linha, declarada (D1); corrigido |

**Nota: 9/10. GO.** Status: Draft → Ready. Confiança alta: o achado da junção foi reproduzido, a correção mora no arquivo de teste e a amostragem de mutantes bate com a tabela.

- Executor e gate: `@dev` executa, `@qa` faz o gate (prática do projeto; os campos `executor`/`quality_gate` do template não são usados nas stories `REL-FIX`).
- CodeRabbit: habilitado em `core-config.yaml` (`installation_mode: wsl`), CLI só no WSL do dono; não exigido, como nas stories anteriores.
- Segurança: só teste; amostras sintéticas; sem autorização, `clinic_id`, service role, cron nem migration.
- Não conferido pelo `@po`: os mutantes listados acima como não refeitos, `npm run lint` e `npm run typecheck` de protótipo, outras versões do Node.

## Dev Agent Record

**Agente:** `@dev` (Dex) · **Data:** 2026-12-09 · **Worktree:** `/home/user/wt/b99`, branch `local/b99` · Node v22.23.5, `web/node_modules` do repositório por link.

### O que mudou (um arquivo: `web/tests/unit/guardrails/dependabot.test.ts`)

- **Código do arquivo (só a busca da junção, AC3).** Função nova `webGroupsRegion(text)`, logo acima de `analyze`: devolve os índices, no texto cru, das linhas que o `groupsOf` lê no bloco `groups:` do item npm de `/web`. Refaz o `updateItems` linha a linha sobre as linhas que não são comentário (`/^\s*#/`, o mesmo filtro de `withoutComments`; os índices crus ficam guardados), acha `updates:`, o fim do corpo (próxima linha de coluna 0), os itens (`  - `), o item npm de `/web` (mesmo `scalar`/`unquote`) e, nele, o laço do `groupsOf` (depois de `    groups:`, pula linha vazia, para na primeira sem 5 espaços). Em `analyze`, a busca do número usa a mesma condição de hoje (`!used.has(at) && /^ {6}\S/.test(raw) && shown(raw.trim()) === line`) primeiro só na região e, se não achar, no arquivo inteiro. Comentário de `analyze` (antes `:301-303`) reescrito para dizer a região.
- **Testes novos (4 `test(`):** `REL-FIX-072 AC1, AC2` (listas inteiras de (i) para R4, R12, R7 e R4 em CRLF, e da recusa para o arquivo real em CRLF; esperado literal por `listEntry`, não `detailList`); `REL-FIX-072 AC3` (O12, O12b, O12c, O12e, O12f com `unrecognized` e `details` inteiros, mais a asserção de número inteiro de 1 até o total de linhas em O12 a O12f e J1 a J3); `REL-FIX-072 AC4, AC5` (`g1` com `dev-minor-patch` e com `multi-ecosystem-group: infra`, mensagem inteira; `analyze().unquoted` sem aspas, aspas duplas e aspas simples); `REL-FIX-072 AC8` (`caseNote` com texto inteiro para nota de `patterns`, de `exclude-patterns` e as duas juntas).
- **Asserção a mais num teste existente (AC6):** a ligação `REL-FIX-044 AC5 (ligação)` confere a linha inteira do `test(` do G1. As três asserções de antes ficam.
- **Apoio do teste:** `ownMessage` corta a mensagem do `AssertionError` na primeira quebra: o Node 22 acrescenta `\n\n0 !== 1\n` à mensagem própria do `assert.equal` (visto na primeira execução vermelha); as mensagens do G1 não têm `\n` cru, então a comparação por igualdade vale para o texto inteiro do G1.
- Nenhuma tabela existente editada; nenhum teste existente perdeu, relaxou, pulou ou ganhou `only`/`skip`/`todo`; imports só `node:*` (sem mudança). `.github/dependabot.yml`, `web/src`, `supabase/` e PRs do Dependabot sem diff.

### TDD (executado)

- **T1 (vermelho):** com os testes novos e o código de hoje, 23/26: `AC3` vermelho pelo motivo certo (O12 com `- x` na linha 6, esperado 8, na saída do `deepEqual`); `AC1, AC2` e `AC4, AC5` vermelhos por causa do sufixo `0 !== 1` / `true !== false` que o Node acrescenta à mensagem (defeito do teste, não do código): corrigido com `ownMessage`; depois disso só o `AC3` vermelho (25/26).
- **T2 (verde):** com `webGroupsRegion` e a busca em duas etapas, **26/26** isolado.
- **T3:** mutantes abaixo; gate da raiz abaixo.

### Mutantes (executados; AC10)

Cópia do **repositório inteiro** (`git archive HEAD` de `77df40d` mais o arquivo de teste novo, `web/node_modules` por link) em `/tmp/claude-0/s/745113839148/scratchpad/b99-dev/` (apagada no fim). Script: para cada mutante, o trecho tem de casar **uma vez** no arquivo da base `f0d4a9c` (para os trechos do código novo, MX12, MX13 e MX13c, uma vez na parte de código do arquivo novo), a troca vale para a primeira ocorrência e ela tem de estar acima do primeiro `test(` (exceto MX24 a MX27, que mudam a linha do `test(` do G1, trecho único); roda `node --test tests/unit/guardrails/dependabot.test.ts` em `web/`, restaura e confere por igualdade de conteúdo e por `cmp` com o worktree. Rodado duas vezes (a segunda depois de trocar 5 U+00A0 literais por escape, AC13); mesmo resultado. "Morto" = saída diferente de 0 e ao menos 1 falha.

| Id | Resultado | Teste que reprova |
|---|---|---|
| MX1 a MX10 | **morto** cada um (25/26, 1 falha) | `REL-FIX-072 AC1, AC2` |
| MX11 | **morto** (25/26) | `REL-FIX-072 AC3` (O12c) |
| MX12 (busca só no arquivo inteiro: `find((at) => region.has(at))` vira `find(() => true)`) | **morto** (25/26) | `REL-FIX-072 AC3` |
| MX13 (região = item `/web` inteiro: `position <= groupsAt || ` sai e o `break` vira `if (false) break`) | **morto** (25/26) | `REL-FIX-072 AC3` |
| MX13b (controle) | **morto** (25/26) | `REL-FIX-044 AC1, AC2` |
| MX13c (sem pular comentário: `(/^\s*#/.test(line) ? [] : [at])` vira `(false ? [] : [at])`) | **morto** (25/26); O12f dá linha **6** (não 0: a região fica vazia e a busca cai no arquivo inteiro), esperado 9 | `REL-FIX-072 AC3` |
| MX14 a MX20 | **morto** cada um (25/26) | `REL-FIX-072 AC4, AC5` |
| MX24 (`{ skip: true }`) | **morto** (24 pass, 1 falha, 1 pulado, saída 1) | `REL-FIX-044 AC5 (ligação)` |
| MX25 (`{ todo: true }`) | **morto** (24 pass, 1 falha, 1 todo, saída 1) | ligação |
| MX26 (`{ skip: 'x' }`) | **morto** (24 pass, 1 falha, 1 pulado, saída 1) | ligação |
| MX27 (não exigido, D5) | morto (25/26) | ligação |
| MX28 a MX36 | **morto** cada um (25/26) | `REL-FIX-072 AC8` |

Exigidos: **33 de 33 mortos** (MX1 a MX20, MX13c, MX24 a MX26, MX28 a MX36). Controles que já morriam, refeitos: `slice(0, -1)` e `slice(1)` na (i) (24/26), `slice(0, 1)` em `detailList` (23/26), `slice(0, -1)` na recusa (23/26), `unquoted` sem exigir "sem aspas" (23/26), `test.skip(` no G1 (24 pass, 1 falha, 1 pulado): todos mortos. Não refeitos: `test.todo(`, `test.only(`, nome do G1 trocado, `slice(0, Math.max(1, length - 1))` na recusa e os controles de `caseNote` da tabela do `@sm`.

**Equivalentes declarados (vivos, 26/26, executados):**

- **Região até o fim do item** (o `break` do laço vira `if (false) break`): equivalente por construção, como a story previa. As linhas que só a regra do nome recusa vêm do bloco `groups:` e o laço as percorre na ordem; a primeira linha da região com o texto procurado e ainda não usada está dentro do bloco, antes de qualquer linha de fora.
- **Sem a queda no arquivo inteiro** (`const index = inRegion >= 0 ? inRegion : find(() => true)` vira `const index = inRegion`): equivalente nos textos que o arquivo lê, porque a região é feita das mesmas linhas que o `groupsOf` lê (mesmo filtro de comentário, mesma `updates:`, mesmo corte do corpo, mesmo `slice(4)` da primeira linha do item, mesmo `scalar`, mesmo laço), então todo nome recusado está nela. Não provei formalmente que a réplica de `updateItems` linha a linha é idêntica à versão por regex multilinha em todo texto possível (argumento: `^updates:\s*$` com `m` só casa numa linha que, sozinha, casa o mesmo padrão; o que o `\s*` come a mais são linhas só de espaço, sem item nem coluna 0). Por isso a queda fica (AC3: "nunca número 0 ou negativo"); o MX13c mostra que ela age quando a região falha (linha 6 em vez de 0).

### Gate de saída (executado da raiz do worktree, depois da troca do U+00A0)

- `npm run lint`: verde (sem saída do ESLint).
- `npm run typecheck`: verde (`tsc --noEmit` sem erro).
- `npm test`: **2268/2268** (pass 2268, fail 0, skipped 0, todo 0, cerca de 48 s), "**Piso de cobertura: OK.**". 2264 + 4 `test(` novos (o `grep -c '^test('` do arquivo foi de 22 para 26).
- `dependabot.test.ts` isolado: **26/26**, cerca de 0,2 a 0,4 s.

### Higiene (AC13, executado)

Ponto de código no arquivo de teste e na story: nenhum caractere de categoria Cc, Cf, Zs (fora o espaço), Zl, Zp ou Co (o `\u00a0` das amostras está por escape; 5 literais da primeira versão foram trocados). `console.`: 0 ocorrências. Amostras sintéticas; sem PII.

### Escopo (AC11)

`git diff f0d4a9c..HEAD --name-only` (base da branch; conferido depois do segundo commit): só o arquivo de teste e esta story. O `origin/main` local já avançou para `03b4da1` (PR #137, `f0d4a9c` é ancestral dele), então `git diff origin/main..HEAD` lista também 11 arquivos de outros itens mesclados depois da base (stories, gates e E2E das REL-FIX-065, 068 e 069, `docs/STATUS.md`, plano); nenhum é desta branch. O `@qa` deve comparar com `f0d4a9c` ou com `git diff origin/main...HEAD` (três pontos). A correção mora no arquivo de teste, como o `@po` registrou; nada em `web/src` nem em `.github/`.

### Não executado

- CodeRabbit (CLI só no WSL do dono; mesma prática das stories anteriores).
- E2E (não se aplica: só teste unitário).
- `npm test` completo com cada mutante (só o arquivo isolado).
- Outras versões do Node e outros sistemas.
- Os passos de diagnóstico do SYNAPSE e o `checklist-runner` como skill: o checklist de DoD foi aplicado à mão (abaixo).

### DoD (story-dod-checklist, aplicado pelo `@dev`)

Requisitos (AC1 a AC13) atendidos e conferidos por execução; padrões do arquivo seguidos (mensagens em português, esperado literal, só `node:*`); testes novos e mutantes; lint, typecheck e test verdes; story atualizada (checkboxes, File List, Change Log); sem dependência nova; sem documentação de usuário a mudar. Pendente fora do `@dev`: gate do `@qa`.

`[AUTO-DECISION]` Forma da região → refazer `updateItems` e `groupsOf` linha a linha guardando o índice cru, em vez de mudar `updateItems`/`groupsOf` (motivo: AC11 permite mudar só a busca da junção; as funções lidas pelos outros testes ficam iguais).
`[AUTO-DECISION]` Queda no arquivo inteiro → mantida (motivo: AC3 pede nunca 0; a prova de que a região sempre tem a linha é argumento, não demonstração formal).
`[AUTO-DECISION]` Mensagem do `AssertionError` → comparar só até a primeira quebra (`ownMessage`) (motivo: o Node 22 acrescenta `actual !== expected` à mensagem própria; as do G1 não têm quebra crua, então nada do G1 fica de fora).
`[AUTO-DECISION]` AC8 por texto inteiro de `caseNote` → uma igualdade por nota em vez de peças soltas (motivo: cobre cada frase com contexto e as três `sem caixa` de uma vez; mata MX28 a MX36).
`[AUTO-DECISION]` Linhas de entrada da lista em CRLF → montadas do texto (`linha crua sem recuo` + `\u000d`) e não literais uma a uma (motivo: R4 da story, 60 entradas; a montagem não usa `shown` nem `detailList`).

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-09 | `@sm` (River) | Rascunho (Draft) do item B-99 a partir do gate da `REL-FIX-044`; mutantes medidos em `f0d4a9c`; protótipo descartável em cópia; Status Draft. |
| 2026-12-09 | `@po` (Pax) | Validated GO (9/10) — Status: Draft → Ready. D1 a D5 e C1 a C4: região da junção pula comentário (O12f, MX13c; sem o pulo, linha 0, medido), nome do grupo renomeado fixado, MX27 não exigido, MX31 a MX36 exigidos, R4 em CRLF, estimativa 0,2 d; texto da linha B-99 corrigido. |
| 2026-12-09 | `@dev` (Dex) | Implementada em TDD: 4 testes novos, asserção da linha do `test(` na ligação, `webGroupsRegion` (região da junção, pula comentário, queda no arquivo inteiro); 33 de 33 mutantes exigidos mortos; `npm test` 2268/2268, lint e typecheck verdes. Status: Ready → Ready for Review. |
| 2026-12-09 | orquestrador (`@devops`) | PR #139 mesclado (`6db0897`); CI do PR: run `48393347762` (`pull_request`, cabeça `81644b3`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2275 testes, "Piso de cobertura: OK."; "E2E Public" 224 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48395261898` (`push`, `6db0897`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2275 testes, "Piso de cobertura: OK.", "E2E Public" 224 passed e 4 skipped; Vercel: deployment de Production `8421581213` success (20:14 UTC) no commit. Plano atualizado (B-99 concluída); Status: Ready for Review → Done |

## QA Results

**Revisor:** `@qa` (Quinn) · **Data:** 2026-12-09 · **Cabeça:** `6cbdfdd` · **Base:** `f0d4a9c` · **Gate:** `docs/qa/gates/REL-FIX-072-guardrail-dependabot-reforcos-do-gate-da-044.yml`

**Veredito: CONCERNS (não bloqueante).** AC1 a AC13 cumpridos; três achados low sem ocorrência no arquivo real, propostos na linha nova B-120.

- **Escopo:** `git diff f0d4a9c..HEAD` toca só `web/tests/unit/guardrails/dependabot.test.ts` (+231, -2) e esta story; `.github/dependabot.yml` e `web/src` sem diff; as 2 linhas removidas são o comentário e a busca antiga da junção; nenhuma tabela existente editada; 22 → 26 `test(`, sem `skip`/`only`/`todo`; imports só `node:*`; 0 caractere invisível no teste e na story (script do `@qa`).
- **Gate local (executado pelo `@qa`, raiz do worktree):** `npm run lint` 0; `npm run typecheck` 0; `npm test` **2268/2268**, "Piso de cobertura: OK."; arquivo isolado 26/26 em 559 ms.
- **Mutantes (cópia do repositório inteiro, script próprio, apagada no fim):** os **33 exigidos refeitos todos** (não só amostragem), **33 mortos**, incluindo MX7, MX13c, MX20 e MX24 a MX26; MX13b e MX27 também mortos. Próprios do `@qa`: Q6, Q12 e Q14 mortos; Q5, Q8, Q10 e Q13 vivos e equivalentes; **Q1 a Q4, Q7 e Q11 vivos e não equivalentes** (achados abaixo); Q9 vivo, só pela queda.
- **(a) `ownMessage`:** hoje não esconde nada do texto do G1 (as mensagens do G1 não têm `\n` cru; confirmado que o Node 22 acrescenta `\n\n0 !== 1\n` ao `assert.equal` e o diff ao `deepEqual`). Passa só texto acrescentado **depois** de uma quebra nova (Q1 a Q3 vivos): **TEST-RF72-03** (low).
- **(b) Queda no arquivo inteiro:** pode esconder número errado. CR, U+2028 ou U+2029 no meio de uma linha fazem `updateItems` (com `^` multilinha) ver um item `/web` que `webGroupsRegion` não vê; a região fica vazia e a queda devolve a primeira `- x` de 6 espaços do arquivo. Sonda CR2/LS2: **linha 6 em vez de 11**. **TEST-RF72-01** (low).
- **(c) Equivalentes declarados:** "região até o fim do item" é equivalente (confirmado). "Sem a queda" **não é**: CR1, CR2 e LS2 dão **linha 0**. A queda está certa e precisa ficar, mas nenhum teste a segura. Q7 (índice sem comentário) e Q11 (região sem conferir `directory`) também ficam vivos (sondas C4 e N2: 6 em vez de 12): **TEST-RF72-02** (low).
- **(d) ACs:** ver `ac_trace` do gate; todos cumpridos. AC3 cumprido na letra (a queda era permitida e foi registrada); fora da letra, TEST-RF72-01 e 02.
- **Condição:** COND-RF72-01: CI do PR verde na cabeça mesclada (base do main + 4, "Piso de cobertura: OK.", `.github/dependabot.yml` sem diff).
- **Não executado:** CI do PR; rebase; suíte inteira por mutante; U+2029 e NEL não sondados; CodeRabbit (só no WSL do dono); diagnóstico SYNAPSE e `checklist-runner` (fora da missão de gate).
- **Status:** mantido em Ready for Review (`[AUTO-DECISION]`: o `@qa` só escreve o gate e esta seção; o orquestrador põe Done depois do merge).
