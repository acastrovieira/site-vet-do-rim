# REL-FIX-082 — Guardrail do `dependabot.yml`: número da linha certo com CR, U+2028 e U+2029 no meio da linha, e mensagem do G1 conferida inteira (pendências low do gate da `REL-FIX-072`) (só teste)

**Status:** Done (2026-12-12; mesclada pelo PR #151, merge `7db5ecb`; gate do `@qa` CONCERNS, não bloqueante; CI do PR: run `48989819360` (`pull_request`, cabeça `cabc88a`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2440 testes, "Piso de cobertura: OK."; "E2E Public" 226 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC) · **Data:** 2026-12-12
**Base da medição:** `origin/main` em `8edb32e` (Node v22.23.5; `web/node_modules` do repositório por link). Medido em cópia de `git archive HEAD` do repositório inteiro, fora da árvore: `web/tests/unit/guardrails/dependabot.test.ts` **26/26** isolado (cerca de 0,37 s; 1403 linhas); pasta `web/tests/unit/guardrails/` (`node --test tests/unit/guardrails/*.test.ts`, 25 arquivos) **843/843**; `npm test` da raiz **2368/2368**, "Piso de cobertura: OK.". O `.github/dependabot.yml` real passa (o teste G1 está nos 26).
**Origem:** item **B-120** de `docs/plano-conclusao-2026-12.md:170`; achados **TEST-RF72-01**, **TEST-RF72-02** e **TEST-RF72-03** do gate `docs/qa/gates/REL-FIX-072-guardrail-dependabot-reforcos-do-gate-da-044.yml` (`issues:`, linhas 158 a 209; `closure_proposals.linha_nova`, linha 257); story `docs/stories/REL-FIX-072.guardrail-dependabot-reforcos-do-gate-da-044.md` (B-99, Done, PR #139).
**Executor:** `@dev` (teste) e `@qa` (mutantes e gate) · **Estimativa:** **0,15 d** (a da linha B-120; palpite, não medido; mantida pelo `@po`, D5). Baixa prioridade.
**Dependência:** `REL-FIX-072` (B-99), já no `main`. Nenhuma outra.
**Numeração:** `REL-FIX-082` indicada pelo orquestrador.
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`.** Muda um arquivo de teste (`web/tests/unit/guardrails/dependabot.test.ts`). O `.github/dependabot.yml` **não** muda e nenhum PR do Dependabot é tocado (a linha B-120 diz só teste).
**CodeRabbit:** o CLI roda só no WSL do dono; não exigido aqui (mesma prática das stories anteriores).

## Problema

### Em linguagem simples (para o dono)

O teste do `dependabot.yml` reprova quando alguém escreve o arquivo de um jeito que ele não sabe ler com segurança, e a mensagem diz a linha, o motivo e o conserto. A revisão da `REL-FIX-072` deixou três buracos pequenos, todos **no próprio teste**, nenhum no arquivo de configuração (que hoje passa):

1. **O número da linha pode sair errado.** Para dizer "a linha 11 está errada", o teste primeiro descobre qual trecho do arquivo é o bloco que interessa. Ele conta as linhas de um jeito, e o leitor de texto que ele usa por baixo conta de outro: um retorno de carro (CR) ou um separador Unicode (U+2028, U+2029) no meio de uma linha é "fim de linha" para um e não para o outro. Quando os dois discordam, o teste não acha o bloco e **chuta**: aponta a primeira linha parecida do arquivo inteiro. Medido: a linha 11 sai como linha 6, e a mensagem diz que essa é "a causa provável", mandando quem edita para o lugar errado.
2. **O chute não é vigiado.** Esse plano B (procurar no arquivo todo) dá "linha 0" quando falta, e nenhum teste o exerce; dois erros pequenos na busca do bloco também passam sem que o teste note (quatro comentários antes de `groups:` e outro item npm com `groups:` antes do `/web`).
3. **A mensagem de falha é conferida só até a primeira quebra de linha.** Se alguém acrescentar uma linha a mais depois de uma quebra, o teste continua verde. É como conferir só a primeira linha de uma carta.

Nada disso muda o que o teste aprova ou reprova hoje; o `dependabot.yml` real não tem nenhuma dessas formas (0 ocorrência). O trabalho é fazer o número ser sempre o certo (ou dizer que não é) e fechar as duas conferências que faltam.

### No código (conferido em `8edb32e`, arquivo de 1403 linhas, 26 testes)

- **TEST-RF72-01.** `updateItems` (`dependabot.test.ts:67-70`) lê o texto sem comentários com `split(/^updates:\s*$/m)`, `split(/^\S/m)` e `split(/^ {2}- /m)` (`:68-69`); no JavaScript o `^` multilinha começa linha depois de `\n`, `\r`, U+2028 e U+2029. `groupsOf` (`:95-119`) lê o item com `item.split('\n')` (`:96`). `webGroupsRegion` (`:293-322`) refaz a divisão **linha a linha por `\n`** (`rawLines = text.split('\n')`, `:298`). Com CR, U+2028 ou U+2029 no meio da linha de um item, `updateItems` vê um item `/web` que `webGroupsRegion` não vê: a região fica vazia (`:312`, `:321`) e a busca do número em `analyze` cai no arquivo inteiro (`:346-347`: `const index = inRegion >= 0 ? inRegion : find(() => true)`), que devolve a primeira `- x` de 6 espaços do arquivo. O comentário de `analyze` diz "não deveria: as linhas são as mesmas" (`:335`) e não vale. O número é o de `\n` (limite declarado em `:21-22`).
- **TEST-RF72-02.** A queda (`:347`) nunca é exercida por teste; `webGroupsRegion` tem dois pontos sem amostra: o índice cru `kept[span[position]]` (`:317`) e a conferência `directory: /web` (`:310`). As amostras do teste `REL-FIX-072 AC3` (`:1289-1347`) não os distinguem.
- **TEST-RF72-03.** `ownMessage` (`:1225`: `message.split('\n')[0]`) corta a mensagem na primeira quebra e é usado nas listas de (i) (`:1261`) e nas mensagens das asserções 3 (`:1356`) e 4 (`:1367-1369`). As mensagens do G1 não têm `\n` hoje (`g1`, `:431-451`), então nada fica de fora; texto acrescentado depois de uma quebra passa.

## Reprodução por execução (2026-12-12)

**Método.** Cópia `git archive HEAD` do **repositório inteiro** fora da árvore, `web/node_modules` por link; um `test(` de sonda acrescentado só na cópia imprime `analyze(texto).details` das amostras; cada mutante é uma troca de trecho no arquivo da cópia, rodada com `node --test tests/unit/guardrails/dependabot.test.ts` dentro de `web/` e restaurada e conferida por igualdade. Cada trecho casa **uma vez** no arquivo de hoje. Roteiro e sondas em `/tmp/claude-0/s/720494000742/scratchpad/sm-b120/` (rascunho do `@sm`, nada versionado). Textos sintéticos; CR, U+2028, U+2029 e U+00A0 só por escape.

### Amostras (a execução mostrou)

`G` = `'version: 2\nupdates:\n  - package-ecosystem: docker\n    directory: /\n    labels:\n      - x\n'` (a `- x` sob `labels:` é a linha 6) e `W` = `'    directory: /web\n    open-pull-requests-limit: 5\n    groups:\n      - x\n      dev:\n        patterns: ["*"]\n'`.

| Caso | Texto | `- x` do bloco `groups:` do `/web` no texto cru | Hoje (`analyze(...).details`, entrada da regra do nome) |
|---|---|---|---|
| CR2 | `G` + `'    ignore: a\r  - package-ecosystem: npm\n'` + `W` | linha **11** (14 linhas) | `- x` na linha **6**; `webGroupsRegion` devolve `[]`; 5 entradas: 6, 7, 8, 12, 13 |
| LS2 | CR2 com `\u2028` no lugar do `\r` | linha 11 | linha **6** |
| PS2 | CR2 com `\u2029` no lugar do `\r` | linha 11 | linha **6** (a linha B-120 e o gate não mediram U+2029: medido agora) |
| NEL2 | CR2 com `\u0085` | n/a | `webItems` 0 (NEL não é fim de linha do `^` do JavaScript): cai no "achados 0", **sem** o defeito |
| CR1 | `'version: 2\nupdates:\n  - package-ecosystem: docker\r  - package-ecosystem: npm\n    directory: /web\n    groups:\n      - x\n      dev:\n        patterns: ["*"]\n'` | linha 6 | linha 6 (certo, por sorte: a queda acha a única `- x`); **sem a queda, linha 0** |
| C4 | `'version: 2\nupdates:\n  - package-ecosystem: npm\n    directory: /web\u00a0\n    ignore:\n      - x\n# c1\n# c2\n# c3\n# c4\n    groups:\n      - x\n      dev:\n        patterns: ["*"]\n'` | linha 12 | linha 12 (certo; região `[12, 13, 14]`) |
| C0 (`@po`) | `'version: 2\n# comentário longo, de coluna 0, antes de updates:\nupdates:\n# c2\n# c3\n  - package-ecosystem: npm\n    directory: /web\u00a0\n    groups:\n      - x\n      dev:\n        patterns: ["*"]\n'` | linha 9 | linha 9 (certo); mata o mutante M14 (contagem no texto cru), que sem ela fica vivo |
| CR3 (`@po`) | `G` + `'  - package-ecosystem: npm\n    directory: /web\n    groups:\n      - x\r  - package-ecosystem: docker\n      dev:\n        patterns: ["*"]\n'` (CR dentro do bloco `groups:` fecha o item no meio da linha de `- x`) | linha 10 | linha **6**, com a região de hoje **não vazia** (`[10, 11, 12]`): a busca por texto compara a linha crua inteira (`- x` seguido de CR e do resto) com `- x` e cai no arquivo inteiro |
| N2 | `'version: 2\nupdates:\n  - package-ecosystem: npm\n    directory: /docs\n    groups:\n      - x\n  - package-ecosystem: npm\n    directory: /web\u00a0\n    open-pull-requests-limit: 5\n    target-branch: main\n    groups:\n      - x\n      dev:\n        patterns: ["*"]\n'` | linha 12 | linha 12 (certo; região `[12, 13, 14]`) |

Em CR2, LS2 e PS2 a entrada errada abre a lista da recusa e da falha de (i) como "a primeira é a causa provável" (`webItemLines`, `:427-428`). O caractere proibido (CR, U+2028, U+2029) é recusado pelo passo 1, então o arquivo reprova de qualquer jeito; o defeito é só o **número e a ordem** da lista.

### Mutantes vivos hoje (arquivo de `8edb32e`, 26 testes)

| Id | Mudança (trecho) | Hoje | Medida do defeito |
|---|---|---|---|
| M1 | sem a queda: `const index = inRegion >= 0 ? inRegion : find(() => true)` vira `const index = inRegion` (`:347`) | **26/26 vivo** (o `@dev` o declarou equivalente; não é) | CR1, CR2 e LS2: `- x` na linha **0** |
| M2 | índice sem comentário no lugar do cru: `region.push(kept[span[position]])` vira `region.push(span[position])` (`:317`) | **26/26 vivo** | C4: linha **6** em vez de 12 |
| M3 | região sem conferir `/web`: `\|\| unquote(scalar(item, 'directory', 4) ?? '') !== '/web') continue` vira `) continue` (`:310`) | **26/26 vivo** | N2: linha **6** em vez de 12 |
| M4 | linha extra depois de uma quebra na mensagem da asserção 3: `indentação mudou? ${FIX}` + `\n(linha extra)` (`:441-442`) | **26/26 vivo** | `ownMessage` corta antes |
| M5 | o mesmo com `\n\n(linha extra)` | **26/26 vivo** | |
| M6 | idem na mensagem da asserção 4 (`multi-ecosystem-group`, `:444`), `\n(linha extra)` | **26/26 vivo** | |
| M7 | o mesmo com `\n\n(linha extra)` | **26/26 vivo** | |
| M8 | linha extra depois da lista de (i): `${detailList(details)}.` + `\nlinha 99: "x" (extra)` (`webItemLines`, `:428`) | **26/26 vivo** | |
| M9 | o mesmo com `\n\n` | **26/26 vivo** | |

Os 9 ficam vivos (26/26, saída 0). Equivalentes que o gate já confirmou e **não** entram: região até o fim do item e `bottom` sem corte (Q5, Q8, Q10, Q13 do gate), e a linha `  -x` de 2 espaços (Q9).

## Desenho: alternativas e recomendação

### A. Número da linha (TEST-RF72-01 e TEST-RF72-02)

| Opção | O que muda | Prós | Contras |
|---|---|---|---|
| **A1 (recomendada): posição direta, fonte única.** `updateItems` devolve, com cada item, `rawAt(linhaDoItem)` (linha crua contada em `\n`, por deslocamento, com os **mesmos** regex de hoje); `groupsOf` devolve também `unrecognizedAt` (posição, no item, de cada linha recusada pela regra do nome); `analyze` lê `webSpans[0].rawAt(unrecognizedAt[k])`. Some `webGroupsRegion`, a busca por texto, o conjunto `used` e a queda | Uma só leitura do arquivo: o número sai da mesma divisão de linhas que `updateItems` e `groupsOf` usaram, por construção; CR, U+2028 e U+2029 deixam de importar; sem queda não há número 0 nem chute; cerca de 30 linhas de código a menos | Mexe em `updateItems` e `groupsOf` (lidas por todo o arquivo; os 26 testes e a AC9 as guardam); a story `REL-FIX-072` AC11 dizia "o código muda só na busca do número", aqui muda um pouco mais; o mutante "sem a queda" da linha B-120 deixa de existir (a queda sai; ver D1) |
| A2: manter região e queda, mas a região por deslocamento com os mesmos regex de `updateItems` | `analyze` quase igual; só `webGroupsRegion` muda | Toque menor; a queda continua | Duas leituras da mesma divisão (regex e réplica); depois do conserto a queda fica **sem caso alcançável** e "sem a queda" vira equivalente (o `@qa` já criticou declarar equivalente sem prova); **não prototipada** |
| A3: manter tudo e **dizer que o número é aproximado** quando a região não tem a linha (marca na entrada, como a linha B-120 admite) | Cinco linhas | Barato; mantém a queda e as amostras CR1, CR2 e LS2 com a marca | O número segue errado e a entrada errada ainda abre a lista como "causa provável"; muda o texto da mensagem e do `Detail` (pinados); **não prototipada** |
| A4: trocar CR, U+2028 e U+2029 por outro caractere antes de ler | Uma linha | Divisão igual por construção | Muda o que `analyze` vê em **todo** texto (R4 em CRLF, o arquivo real em CRLF, mensagens de (i)); risco alto; descartada, **não prototipada** |

Falhar fechado: em todas as opções o teste continua reprovando o arquivo (a recusa vem do passo 1); o que muda é só o número. Em A1 não há plano B que invente número: se a posição não existisse, o AC pede inteiro de 1 até o total de linhas (um `undefined` virar `NaN` reprova).

### B. Mensagem do G1 inteira (TEST-RF72-03)

| Opção | O que muda | Prós | Contras |
|---|---|---|---|
| **B1 (recomendada): `ownMessage(error)` tira só o sufixo que o Node gera** (o `AssertionError` refeito com os mesmos `actual`, `expected` e `operator` e uma marca no lugar da mensagem; o sufixo é o que vem depois da marca) **e exige que o resto seja uma linha só** | Auxiliar novo no lugar do `ownMessage` de hoje; `g1Own(texto)` no lugar de `ownMessage(g1Failure(texto))` nos 3 usos | Pega linha extra depois de uma quebra (M4 a M9); vale para `equal`, `deepEqual` e `ok`; o sufixo vem do próprio Node (não amarra ao formato) | Depende de `AssertionError.actual/expected/operator` (API estável); se uma mensagem do G1 virar de várias linhas de propósito, o auxiliar deve ser atualizado |
| B2: comparar `esperado + sufixo literal` (`\n\n0 !== 1\n`) | Cada caso carrega o sufixo | Simples de ler | Amarra ao formato do Node 22; o `deepEqual` tem diff longo; frágil; não prototipada |
| B3: extrair as mensagens do G1 em funções puras (como `capturingMessage`) e testá-las sem `assert` | `g1` muda | Mais limpo | Escopo maior, mexe em `g1` e na ligação; não prototipada |

### Protótipo descartável (A1 e B1; nada entregue)

Na cópia (`/tmp/claude-0/s/720494000742/scratchpad/sm-b120/proto/`): A1 e B1 aplicados, mais **2 testes novos** (`REL-FIX-082 AC1, AC2`, amostras CR2, LS2, PS2, CR1, C4 e N2; `REL-FIX-082 AC4`, auto-teste de `ownMessage`). Medido:

- **Vermelho contra o código de hoje** (testes novos sobre o código de `8edb32e`): 27 de 28; o teste das amostras reprova em CR2 com `esperado 11, lido 6`, pelo motivo certo.
- **Verde com A1 e B1:** arquivo **28/28** (0,28 s); pasta **845/845**; `npm test` da raiz **2370/2370** (2368 + 2), "Piso de cobertura: OK."; `npm run lint` e `npm run typecheck` com saída 0; o `.github/dependabot.yml` real passa; os 26 testes de hoje seguem verdes sem edição (só as 3 chamadas a `ownMessage(g1Failure(...))` trocadas por `g1Own(...)`).
- **Números:** CR2, LS2 e PS2 dão a entrada `- x` na linha **11** (nunca 6 nem 0); CR1 dá 6; C4 dá 12; N2 dá 12; lista de CR2: 7, 8, 11, 12, 13. NEL2 segue em `webItems` 0.
- **Mutantes:** M2 e M3 (como `rawAt` sem `kept` e filtro do item sem `directory`, no desenho A1) mortos; M4 a M9 mortos (27/28 cada); mutantes próprios do A1 mortos: posição sem o `+ 1` (24/28), primeira linha sem o deslocamento de `updates:` (24/28), primeira linha deslocada em 1 (24/28), corpo sem o corte da próxima chave de coluna 0 (26/28), itens sem a flag `m` (15/28), índice errado de `unrecognizedAt` (27/28). Vivo (igual ao código de hoje, sem teste): `updates:` duas vezes no arquivo (só a primeira conta; ver D4).
- **Código de hoje com os testes novos** (valor para a opção A2): M1, M2 e M3 morrem (27/28) pelas amostras CR1, C4 e N2.

## Mutantes que `@dev` e `@qa` devem matar

Decidido na D1: opção **A1**. "Hoje" = arquivo de `8edb32e` (26 testes). "Protótipo" = protótipo do `@sm` com os ajustes do `@po` (amostras C0 e CR3 e o caso "sem o sufixo" no auto-teste), 28 testes, medido pelo `@po` em cópia do repositório inteiro. Trecho único na base; troca na primeira ocorrência. O `@dev` refaz os de A1 com os trechos do desenho que escrever (os nomes abaixo são os do protótipo).

| Id | Mudança (no protótipo) | Hoje | Protótipo | AC |
|---|---|---|---|---|
| M2 | `rawAt: (line: number) => kept[firstLine + line]` vira `rawAt: (line: number) => firstLine + line` (índice sem comentário) | vivo (o análogo `region.push(span[position])`) | morto (26/28) | AC2 |
| M3 | filtro de `webSpans` sem `&& unquote(scalar(item, 'directory', 4) ?? '') === '/web'` | vivo (o análogo na região) | morto (20/28) | AC2 |
| M3b | `webSpans[0].rawAt(...)` vira `updateItems(text)[0].rawAt(...)` (número do primeiro item, não do `/web`; o análogo fiel de "região sem `directory`") | n/a | morto (26/28) | AC2 |
| M4, M5 | linha extra (`\n` e `\n\n`) na mensagem da asserção 3 | vivos | mortos (27/28) | AC4 |
| M6, M7 | o mesmo na asserção 4 | vivos | mortos (27/28) | AC4 |
| M8, M9 | linha extra (`\n` e `\n\n`) depois da lista de (i) em `webItemLines` | vivos | mortos (27/28) | AC4 |
| M10 | `unrecognizedAt.push(start + 1 + offset)` vira `start + offset` | n/a | morto (24/28) | AC1 |
| M11 | `flat.slice(0, from + at)` vira `flat.slice(0, at)` | n/a | morto (24/28) | AC1 |
| M12 | `...split('\n').length - 1` perde o `- 1` | n/a | morto (24/28) | AC1 |
| M13 | `unrecognizedAt[k]` vira `unrecognizedAt[0]` | n/a | morto (27/28) | AC1 |
| M14 | `flat.slice(0, from + at)` vira `text.slice(0, from + at)` (conta no texto cru, com os comentários) | n/a | morto (27/28) só com a amostra C0; **vivo (28/28) sem ela** | AC2 |
| MB1 | `ownMessage` sem a conferência de quebra de linha | n/a | morto (27/28) | AC4 |
| MB2 | `ownMessage` sem a conferência de que a mensagem termina com o sufixo | n/a | morto (27/28) só com o caso "sem o sufixo"; **vivo (28/28) sem ele** | AC4 |
| MB3 | `ownMessage` sem tirar o sufixo (`const own = error.message`) | n/a | morto (25/28) | AC4 |

M1 ("sem a queda") **não existe em A1** (a queda sai; D1). Controles que já morrem hoje e no protótipo (medidos pelo `@po`; não exigidos como mutantes novos, só como registro do ataque): texto antes da mensagem 3 e da 4, espaço no fim da mensagem 3 e da lista de (i), quebra no meio da lista de (i), linha extra antes da cabeça da lista, CR ou U+2028 seguidos de texto no fim das mensagens 3 e 4 (25/26 hoje, 27/28 no protótipo). Controles medidos pelo `@sm` e não refeitos pelo `@po`: corpo sem o corte da próxima chave de coluna 0 (26/28) e itens sem a flag `m` (15/28). Não exigido: `updates:` duas vezes (D4).

## Critérios de Aceitação

Todos em `web/tests/unit/guardrails/dependabot.test.ts`; amostras sintéticas; CR, U+2028, U+2029 e U+00A0 só por escape. Os ACs valem para a opção **A1** e **B1** (D1, D2 do `@po`).

- [x] **AC1 (número certo com CR, U+2028 e U+2029; TEST-RF72-01).** Teste novo confere que, em CR2, LS2 e PS2 (tabela acima), `analyze(texto).details` tem **uma** entrada com o motivo `REASON.nameRule` e o número é **11**, e que a lista de `details` tem os números 7, 8, 11, 12 e 13 nessa ordem; em CR1 o número é **6**; em CR3 (CR dentro do bloco `groups:`) o número é **10**. Em todas as amostras do teste todo `number` de `details` é inteiro de 1 até o total de linhas do texto (nunca 0, nunca `NaN`). O número continua contando só `\n` (limite declarado de `:21-22`).
- [x] **AC2 (região e índice; TEST-RF72-02).** O mesmo teste confere C4 (quatro comentários de coluna 0 antes de `groups:`) e N2 (item npm `/docs` com `groups:` e `- x` antes do `/web`): número **12** nos dois; e C0 (comentário longo de coluna 0 antes de `updates:` e dois antes do item `/web`): número **9**. Mata M2, M3, M3b e M14.
- [x] **AC3 (sem plano B que invente número).** Em A1, `analyze` não tem busca por texto no arquivo inteiro nem conjunto `used`: o número de cada linha da regra do nome sai da posição que `groupsOf` leu, mapeada para a linha crua por `updateItems`. O comentário de `analyze` (hoje `:332-335`, que diz "não deveria: as linhas são as mesmas") passa a dizer de onde vem o número; nenhuma frase do arquivo afirma que as divisões coincidem. `webGroupsRegion` some do arquivo inteiro (busca por texto: 0 ocorrência), inclusive do comentário do teste `REL-FIX-072 AC3` (hoje `:1294-1295`, "a busca do número é a da junção em `analyze` (webGroupsRegion)"), que passa a citar a posição lida por `groupsOf`. O protótipo do `@sm` não corrigiu esses dois comentários: o `@dev` corrige.
- [x] **AC4 (mensagem do G1 inteira; TEST-RF72-03).** `ownMessage` passa a receber o `AssertionError`, tira dele **só** o sufixo que o Node gera (por `new assert.AssertionError({ message: marca, actual, expected, operator })`, a mesma classe, para os mesmos valores) e exige que o resto tenha **uma linha só** (sem `\n`). As três chamadas de hoje (`:1261`, `:1356`, `:1367`) passam a usá-lo (por um `g1Own(texto)`); `g1Failure` fica para os demais usos. Teste novo (auto-teste do auxiliar) confere: `assert.equal(0, 1, 'texto')`, `assert.deepEqual(['a'], [], 'texto')` e `assert.ok(false, 'texto')` devolvem `texto`; mensagens `texto\nextra` e `texto\n\nextra` são recusadas com a razão "quebra de linha"; um erro de `assert.equal(0, 1, 'texto')` com `message` trocada por `'texto'` (sem o sufixo do Node) é recusado com a razão "sufixo". Mata M4 a M9 e MB1 a MB3.
- [x] **AC5 (mensagem de falha certa e onde ampliar).** Cada asserção nova diz o motivo certo e onde ampliar (a tabela de amostras, `analyze` na junção, `ownMessage`); a lista esperada de `details` é literal no teste (não `detailList`).
- [x] **AC6 (nenhum teste enfraquecido).** `git diff origin/main...HEAD` no arquivo de teste: nenhum `test(` existente removido, renomeado, pulado, com `only`, `skip` ou `todo`; nenhuma asserção existente removida ou afrouxada; as linhas removidas são só as de `webGroupsRegion`, da busca por texto, do `ownMessage` antigo (e seus 3 usos, trocados por `g1Own`) e dos comentários que citam a região (AC3). Mudam de código existente só `updateItems` (devolve também `rawAt`), `groupsOf` (devolve também `unrecognizedAt`) e o laço da junção em `analyze`; nenhuma asserção existente muda. Nenhuma tabela existente editada (`shapeSources`, `shapeSourcesIteration2`, `caseSamples`, `realVariants`, a tabela do AC3 da `REL-FIX-044`, as amostras do teste `REL-FIX-072 AC3`); as amostras novas ficam em teste novo.
- [x] **AC7 (totais só crescendo).** Arquivo **26 + N**, pasta **843 + N** e `npm test` da raiz **2368 + N**, com N = número de `test(` novos pelo diff (o desenho pede N = 2: 28, 845 e 2370, medidos pelo `@po` no protótipo ajustado; outro valor, justificado no Dev Agent Record). Nenhum total cai.
- [x] **AC8 (formas legítimas continuam passando).** O `.github/dependabot.yml` real passa no `g1`; R1 a R12, J1 a J3, O12 a O12f, `misplaced` e `unlisted` (`REL-FIX-044` AC1 e AC2), a recusa do CRLF (60 entradas) e as listas de (i) (R4, R12, R7, R4 em CRLF) dão o mesmo resultado de hoje, conferido pelos testes existentes sem edição.
- [x] **AC9 (`guardrails-sem-import`).** `web/tests/unit/guardrails/guardrails-sem-import.test.ts` verde: o arquivo abre com o cabeçalho de guardrail, só importa `node:*` e `typescript`; o pacote `yaml` não entra na pasta (só nos scripts de sonda).
- [x] **AC10 (mutantes).** Cada mutante exigido (M2, M3, M3b, M4 a M14, MB1 a MB3; tabela acima) é refeito pelo `@dev` e pelo `@qa` em cópia do **repositório inteiro** (os guardrails leem `docs/`, `supabase/` e `.github/`), com o trecho casando **uma vez** na base e a troca na primeira ocorrência, e fica vermelho contra o mutante e verde no código. Equivalentes declarados no Dev Agent Record **com a prova** (medida), não por argumento.
- [x] **AC11 (escopo).** `git diff origin/main...HEAD --name-only` lista só `web/tests/unit/guardrails/dependabot.test.ts` e esta story. Nada em `.github/` nem em `web/src` (nem `supabase/`, outros testes, plano, gates ou `docs/STATUS.md`). Imports só `node:*`.
- [x] **AC12 (gate de saída).** Da raiz do worktree: `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK."; `dependabot.test.ts` isolado em menos de 1 s.
- [x] **AC13 (higiene).** Sem PII; **nenhum caractere invisível literal** no teste e nesta story (categorias Cc fora o `\n`, Cf, Zl, Zp, Co e Zs fora o espaço: 0, por ponto de código); CR, U+2028, U+2029 e U+00A0 só como escape (`\r`, `\u2028`, `\u2029`, `\u00a0`); sem `console.`; amostras sintéticas.

## Tarefas (ordem TDD)

- [x] **T1 (vermelho).** Escrever o teste das amostras CR2, LS2, PS2, CR1, CR3, C0, C4 e N2 (AC1, AC2). Contra o código de hoje: reprova em CR2 com esperado 11 e lido 6 (medido: 27/28 com o resto igual).
- [x] **T2 (auxiliar).** Escrever `ownMessage(error)` e `g1Own`, o auto-teste (AC4, com o caso "sem o sufixo") e trocar as 3 chamadas. Verde; os mutantes M4 a M9 passam a morrer (conferidos no T4).
- [x] **T3 (verde).** Implementar a opção escolhida na D1 (A1: `updateItems` com `rawAt`, `groupsOf` com `unrecognizedAt`, `analyze` lendo a posição; apagar `webGroupsRegion` e a busca; corrigir o comentário de `analyze` e o do teste `REL-FIX-072 AC3`). Rodar o arquivo isolado e `npm test`.
- [x] **T4 (mutantes).** Refazer os mutantes do AC10 em cópia do repositório inteiro (sem commitar nada, `web/node_modules` por link) e apagar a cópia. Conferir `lint`, `typecheck` e `test` da raiz. Marcar checkboxes, File List, Dev Agent Record, Change Log.

## Riscos

- **R1. Mexer em `updateItems` e `groupsOf` muda algum número existente.** Mitigação: o protótipo deixou os 26 testes de hoje verdes sem edição; a AC8 lista o que repetir; `groupsOf` ganha um campo e nenhum chamador é quebrado (único chamador: `analyze`, `:329`).
- **R2. Formato do sufixo do Node muda.** Mitigação: o sufixo vem da mesma classe, regerado por teste; o auto-teste (AC4) falha se a regeração deixar de bater.
- **R3. Peça do teste copiando frase da mensagem.** O arquivo tem código e teste juntos; uma peça que copia a frase torna "casa uma vez" falso. Mitigação: trecho único na base e troca na primeira ocorrência (a do código), como nas stories anteriores.
- **R4. Número conta só `\n`.** Um editor que também quebra em CR, NEL, LS ou PS mostra outro número (limite declarado da `REL-FIX-044`, `:21-22`); esta story não o muda.
- **R5. `updateItems` e `groupsOf` mexidos por quem herdar a story.** Uma segunda leitura (a réplica `webGroupsRegion`) é justamente o que volta a divergir; a recomendação (A1) tira a réplica.

## Fora de escopo

- `.github/dependabot.yml`, PRs do Dependabot e qualquer arquivo fora de `web/tests/unit/guardrails/dependabot.test.ts`.
- Os 16 motivos, as tabelas de fontes e o texto das mensagens da `REL-FIX-044` e `REL-FIX-072`.
- A asserção 6 do `g1` (sombra da 2; D1 da `REL-FIX-072`).
- Contar as quebras de CR, NEL, LS e PS como o editor (o número segue contando `\n`).
- Os equivalentes já confirmados pelo gate (Q5, Q8, Q10, Q13) e a linha `  -x` (Q9).
- Prova com o Dependabot de verdade (B-13).
- Plano, gates e `docs/STATUS.md`: o orquestrador cuida.

## Não conferido (registro do `@sm`)

- **Como o Dependabot (leitor de YAML do serviço) lê CR, U+2028 e U+2029 no meio da linha:** não conferido; nenhum leitor local é o Dependabot. `docs.github.com` está liberado na rede, mas não li a documentação para isso; a documentação provavelmente não detalha o leitor.
- Como cada editor numera linhas com CR sozinho, NEL, LS e PS (limite declarado da `REL-FIX-044`).
- As opções A2, A3, A4, B2 e B3 **não foram prototipadas**; só A1 e B1. A afirmação de que M1, M2 e M3 morrem "em A2" vem de rodar os testes novos sobre o código de hoje (que é A2 sem o conserto da região), não de um A2 pronto.
- `npm test` completo com cada mutante: só o arquivo isolado (26 ou 28 testes). `lint`, `typecheck` e `npm test` da raiz foram rodados na base e no protótipo, não por mutante.
- Outras versões do Node (a regeração do sufixo foi medida no Node v22.23.5) e outros sistemas operacionais.
- CR, U+2028 e U+2029 fora de uma linha de item npm (por exemplo no meio de um comentário ou de `groups:`): a posição direta os trata como `updateItems` e `groupsOf` os tratam, mas não montei amostra para cada uma além das seis da tabela.
- CodeRabbit (CLI só no WSL do dono).

## Invariantes respeitados

Só teste, sem migration, sem `web/src`, sem credencial, sem produção (invariantes 1 a 4, 6 e 7 do `CLAUDE.md`: nada a tocar). O arquivo de configuração do Dependabot e os PRs dele ficam como estão. Sem PII: todas as amostras são sintéticas; sem caractere invisível literal (invariante de higiene da pasta e AC13).

## File List

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/dependabot.test.ts` | modificado: `updateItems` com a linha crua de cada linha do item, `groupsOf` com a posição das linhas da regra do nome, `analyze` lendo a posição (some `webGroupsRegion` e a busca por texto), comentário de `analyze` corrigido (opção A1; D1); `ownMessage(error)` e `g1Own` no lugar do `ownMessage` por primeira quebra; 2 testes novos (`REL-FIX-082 AC1, AC2` e `REL-FIX-082 AC4`, este com a ligação de `g1Own` e dos três usos, reforço do mutante D12); comentário do teste `REL-FIX-072 AC3` corrigido (AC3) |
| `docs/stories/REL-FIX-082.guardrail-dependabot-numero-da-juncao-com-cr-e-ls-e-mensagem-do-g1-inteira-so-teste.md` | esta story: checkboxes, Dev Agent Record, File List, Change Log |

## Decisões abertas para o `@po` (propostas do `@sm`; decididas em "Decisões do @po")

- **D1. Opção do número da linha.** A linha B-120 pede "a região segue a mesma divisão de linhas do `updateItems` (ou a entrada diz que o número é aproximado)" **e** "amostras novas da queda" **e** "mutante sem a queda morre". Os três não cabem juntos: depois de consertar a divisão, a queda não tem caso alcançável (em A2 o mutante vira equivalente, o que o gate de `REL-FIX-072` criticou; em A1 a queda some). Proposta: **A1** (posição direta, fonte única), e reescrever o critério da linha B-120 para "amostras CR2, LS2, PS2, CR1, C4 e N2; os mutantes índice sem comentário e filtro sem `directory` morrem; não há queda". Motivo: é a solução mais simples (menos código, uma só leitura) e a única em que o número não depende de a região e o leitor coincidirem. Alternativas: A2 (toque menor, queda sem teste possível) e A3 (marca de aproximado, número ainda errado); com A2 ou A3 os ACs 1 a 3 e a tabela de mutantes são reescritos.
- **D2. Auxiliar da mensagem.** Proposta: **B1** (sufixo regerado pelo próprio Node, resto de uma linha só). Motivo: pega M4 a M9 sem amarrar ao formato do Node; alternativas B2 e B3 acima.
- **D3. Recusa em CRLF.** O teste `REL-FIX-072 AC1, AC2` confere a recusa do CRLF com `g1Failure` (mensagem inteira com o sufixo, `message.includes(tail)`). Proposta: **não mudar** (a linha B-120 pede só as mensagens 3 e 4 e a lista de (i)). Motivo: escopo; o `g1Own` pode ser usado lá numa story futura.
- **D4. `updates:` duas vezes.** `updateItems` só lê até a segunda `updates:`; nenhum teste o cobre (vivo hoje e em A1). Proposta: **não exigir** amostra. Motivo: fora dos achados do gate; é comportamento antigo. Alternativa: uma amostra no mesmo teste, com mutante.
- **D5. Estimativa.** A linha diz 0,15 d. Há um conserto de código de teste, 2 testes, 3 trocas de chamada e 12 mutantes; o protótipo já existe. Proposta: **manter 0,15 d** (palpite, não medido) e deixar o `@po` subir para 0,2 d, como na B-99.

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Objetivo e valor claros (problema em linguagem simples e no código, arquivo:linha conferido em `8edb32e`) | OK |
| Relação com o plano e dependência (B-120 depende da B-99, já no `main`) | OK |
| Arquivos a mudar identificados (um teste e a story); sem variável de ambiente, sem API | OK |
| Referências com seção (gate `issues:` e `closure_proposals`, story `REL-FIX-072`, linhas do arquivo de teste, linha 170 do plano) | OK |
| Autocontida: texto exato das amostras, mutantes com trecho e medida, protótipo com números, alternativas com prós e contras | OK |
| Casos de borda: CR, U+2028, U+2029, NEL (sem defeito), comentários antes de `groups:`, outro item npm, mensagem multilinha | OK |
| Teste: vermelho pelo motivo certo (27/28), verde (28/28, 845, 2370), mutantes mortos, formas legítimas (AC8) | OK |
| Sem invenção (Art. IV): afirmações vêm de leitura ou de execução na cópia; o que não foi executado está em "Não conferido" | OK |
| CodeRabbit | N/A, mesma prática das stories anteriores (CLI só no WSL do dono) |
| Pendências | D1 a D5 do `@po`; alternativas A2, A3, A4, B2 e B3 não prototipadas; estimativa não medida |

`[AUTO-DECISION]` Recomendar A1 (posição direta, sem queda) → motivo: a solução mais simples e a única sem segunda leitura da divisão de linhas; medido 28/28 e 2370/2370.
`[AUTO-DECISION]` Recomendar B1 (sufixo regerado pelo Node + uma linha) → motivo: pega as linhas extras sem amarrar ao formato do Node.
`[AUTO-DECISION]` N2 com duas linhas de enchimento (`open-pull-requests-limit`, `target-branch`) → motivo: levar o `- x` do `/web` à linha 12, como pede a linha B-120.
`[AUTO-DECISION]` Não exigir `g1Own` na recusa do CRLF nem amostra de `updates:` duplicado → motivo: fora dos três achados (D3, D4).
`[AUTO-DECISION]` Registrar a incoerência entre "amostras da queda" e "mutante sem a queda morre" na D1 e não escolher sozinho a reescrita do critério da linha → motivo: o plano é do orquestrador e a escolha é do `@po`.

## Validação do @po

**Veredito: GO, 9/10.** Status Draft → Ready. Medido pelo `@po` em 2026-12-12, em cópias de `git archive HEAD` do repositório inteiro fora da árvore (`web/node_modules` por link; Node v22.23.5), roteiros e saídas em `/tmp/claude-0/s/720494000742/scratchpad/po-b120/` (nada versionado). `web/` e `.github/` da cabeça idênticos a `8edb32e`.

| # | Ponto | Nota | Evidência |
|---|---|---|---|
| 1 | Título claro e objetivo | 1 | Diz o que muda (número da linha com CR, U+2028, U+2029; mensagem do G1 inteira) e que é só teste |
| 2 | Descrição completa | 1 | Problema em linguagem simples e no código, com arquivo:linha conferidos por leitura (`:67-70`, `:95-119`, `:293-322`, `:346-347`, `:1225`) |
| 3 | ACs testáveis | 1 | Números literais por amostra, listas literais, mutantes com trecho; ajustados pelo `@po` (CR3, C0, caso "sem o sufixo") |
| 4 | Escopo (dentro e fora) | 1 | Um arquivo de teste e a story (AC11); "Fora de escopo" explícito |
| 5 | Dependências | 1 | B-99 (`REL-FIX-072`) já no `main` |
| 6 | Estimativa | 1 | 0,15 d (palpite; D5) |
| 7 | Valor | 1 | Baixa prioridade declarada; o valor é o número certo na mensagem de quem edita o arquivo |
| 8 | Riscos | 1 | R1 a R5; R1 mitigado por medição diferencial (abaixo) |
| 9 | Critério de pronto | 1 | AC6, AC7, AC10, AC12 e AC13 |
| 10 | Alinhamento com o plano | 0 | O critério da linha B-120 é incoerente ("amostras da queda" e "mutante sem a queda morre" com a queda consertada); resolvido pela D1 e pela reescrita em "Texto proposto para o plano", mas a story diverge do texto atual da linha até o orquestrador aplicar |

**Afirmações centrais conferidas por execução:**

- Base: arquivo **26/26**; pasta `web/tests/unit/guardrails/` **843/843**. Protótipo do `@sm` (A1 + B1): **28/28** e **845/845**. Protótipo ajustado pelo `@po` (mais as amostras C0 e CR3 e o caso "sem o sufixo"): **28/28**, **845/845**, `npm test` da raiz **2370/2370** com "Piso de cobertura: OK.", `npm run lint` e `npm run typecheck` com saída 0.
- CR2, LS2 e PS2 saem hoje com a entrada da regra do nome na linha **6** (lista 6, 7, 8, 12, 13); no protótipo, **11** (lista 7, 8, 11, 12, 13). CR1 6, C4 12, N2 12 nos dois. NEL2 e uma tabulação no lugar do CR: `webItems` 0 nos dois (sem o defeito).
- Os 9 mutantes vivos de hoje (M1 a M9) ficam vivos com 26/26; no protótipo, M2, M3 e M4 a M9 morrem; M1 não existe.
- O protótipo edita código existente do verificador: `updateItems` (passa a devolver `{ item, rawAt }`), `groupsOf` (ganha `unrecognizedAt`), o laço da junção em `analyze` (sai `webGroupsRegion`, a busca por texto, o conjunto `used` e a queda) e `ownMessage` (passa a receber o erro). Nenhuma tabela de amostras nem asserção existente muda; as 3 chamadas `ownMessage(g1Failure(...))` viram `g1Own(...)`. O protótipo **não** corrigiu o comentário de `analyze` (`:332-335`) nem o do teste `REL-FIX-072 AC3` (`:1294-1295`): o AC3 agora os nomeia.

**Medição diferencial de A1 (o que A1 muda no que os testes antigos conferem).** 4000 textos sintéticos (o arquivo real e a amostra O12b com 1 a 4 edições aleatórias de semente fixa: CR, U+2028, U+2029, comentário, linha apagada, linha duplicada, tabulação, item npm, `- x`, `groups:`), `analyze` de hoje contra `analyze` do protótipo ajustado: `webItems`, `groups`, `capturing`, `unquoted`, `multiEcosystem` e `unrecognized` **idênticos nos 4000**; `details` difere em **16**, todos com CR, U+2028 ou U+2029 no texto; números fora de 1 até o total de linhas: **14** textos hoje (linha 0), **0** no protótipo; 1285 textos com entrada da regra do nome. Isso é amostragem, não prova; somada aos 26 testes de hoje verdes sem edição, sustenta que A1 só muda o número nas junções com CR, U+2028 e U+2029.

### Ataque ao desenho (medido em cópia; hoje e protótipo)

| Forma | Hoje | Protótipo (A1) | Destino |
|---|---|---|---|
| CR dentro do bloco `groups:` fechando o item no meio da linha de `- x` (CR3) | linha **6** errada, com a região **não vazia** (`[10, 11, 12]`) | 10 (certo) | amostra nova (AC1). Prova que consertar só a região (A2) não basta: a busca por texto não casa a linha crua |
| CR antes e duas `- x` iguais no bloco | 6 e 11 (errado) | 11 e 12 | coberto pelo desenho; sem amostra própria |
| Comentário longo antes de `updates:` e do item (C0) | 9 | 9 | amostra nova (AC2): sem ela, M14 (contar no texto cru) fica vivo |
| BOM no início (com e sem CR) | com CR, 6 (errado); sem, certo | certo | coberto; sem amostra |
| CRLF no arquivo inteiro (com e sem CR no meio) | com CR no meio, 6 (errado); sem, certo | certo | coberto; a linha aparece duas vezes (caractere proibido e regra do nome), como a J2 já pina de propósito |
| Arquivo sem LF final (com e sem CR) | com CR, 6 (errado); sem, certo | certo | coberto |
| `groups:` em fluxo `{ }` | sem entrada da regra do nome; recusa da forma | igual | nada a fazer |
| Item `/web` repetido | `webItems` 2, (i) reprova, sem número da regra do nome | igual | nada a fazer |
| `updates:` duas vezes (D4) | número certo (a forma recusa a chave repetida; `/web` só na segunda dá "achados 0") | igual | limite declarado (D4) |
| Tabulação no meio ou no fim de linha | sem defeito de número | igual | nada a fazer |
| `#` dentro de aspas (`- "#x"`) | certo | certo | nada a fazer |
| Linha de 20000 caracteres | certo | certo | nada a fazer |
| U+2028 dentro de linha de comentário | certo | certo | nada a fazer |
| Mensagem: texto antes da 1.ª linha (asserções 3 e 4), espaço no fim (3 e lista de (i)), quebra no meio da lista de (i), linha antes da cabeça da lista, CR ou U+2028 mais texto no fim | **mortos hoje** (25/26) | mortos (27/28) | já fechado; registrado como controle |
| Mensagem: linha extra depois de `\n` (M4 a M9) | vivos | mortos | AC4 |
| `ownMessage` sem conferir o sufixo (MB2) | n/a | vivo sem o caso novo; morto com ele | caso "sem o sufixo" no AC4 |

Nenhuma burla ficou aberta que justifique linha nova no plano.

## Decisões do @po

- **D1 → A1 (posição direta, sem queda).** (a) A1 não afrouxa nenhum teste: nenhuma asserção nem tabela muda, os 26 testes passam sem edição, e a medição diferencial mostra o mesmo resultado de `analyze` fora do número das junções com CR, U+2028 e U+2029. As 3 chamadas trocadas para `g1Own` ficam **mais fortes**: devolvem a mesma cadeia sempre que a mensagem é de uma linha com o sufixo do Node (as comparações literais de hoje seguem verdes) e passam a reprovar quando há quebra de linha ou falta o sufixo. (b) A1 é menor e mais segura que A2: tira a réplica que divergiu e cerca de 30 linhas; A2 mantém duas leituras e uma queda sem caso alcançável (mutante equivalente, o que o gate da `REL-FIX-072` criticou) e **não conserta CR3**, em que a região de hoje já tem a linha e mesmo assim o número sai 6, porque a busca é por texto. O "código muda só na busca do número" (AC11 da `REL-FIX-072`) era o escopo daquela story; esta muda `updateItems`, `groupsOf` e `analyze` de propósito, só em teste, com o AC6 limitando o que pode sair. O critério incoerente da linha B-120 vai reescrito em "Texto proposto para o plano".
- **D2 → B1**, com um caso a mais no auto-teste (mensagem sem o sufixo do Node é recusada), que mata MB2. Motivo: pega linha extra depois de quebra sem amarrar ao formato do Node; B2 amarra ao formato, B3 cresce o escopo.
- **D3 → não mudar a recusa em CRLF.** Motivo: a mensagem 2 já é conferida inteira como função pura (`unrecognizedShapeMessage`, testes em `:1123-1130`); a B-120 pede só as mensagens 3 e 4 e a lista de (i).
- **D4 → não exigir amostra de `updates:` duas vezes.** Motivo: medido, o número não sai errado (a forma recusa a segunda `updates:`; com `/web` só nela, (i) reprova com "achados 0"); fica como limite declarado, sem linha nova.
- **D5 → manter 0,15 d** (palpite, não medido). Motivo: o protótipo existe e as duas amostras e o caso novo são linhas de tabela; não deixar o item de baixa prioridade crescer.

`[AUTO-DECISION]` Acrescentar CR3 e C0 às amostras e o caso "sem o sufixo" ao auto-teste → motivo: três linhas fecham um defeito real de hoje (CR3) e dois mutantes vivos no desenho (M14, MB2).
`[AUTO-DECISION]` Não criar linha nova no plano → motivo: o ataque não deixou burla aberta.

## Pendências registradas

- O texto da linha B-120 no plano precisa da reescrita abaixo (o `@po` não edita o plano; o orquestrador aplica).
- Limites declarados, sem linha nova: o número conta só `\n` (`REL-FIX-044`); `updates:` duas vezes (D4); a linha com caractere proibido que também cai na regra do nome aparece duas vezes na lista (comportamento pinado pela J2).
- Não conferido pelo `@po`: A2 e A3 prontos (a conclusão sobre A2 vem de CR3 medido no código de hoje, cuja região já contém a linha); outras versões do Node para o sufixo do `AssertionError`; `npm test` da raiz por mutante (só o arquivo isolado); os controles "corte da próxima chave" e "flag `m`" (medidos só pelo `@sm`); CodeRabbit.

## Texto proposto para o plano

Critério da linha B-120, no lugar do atual:

> o número da linha que só a regra do nome recusa sai da posição que `groupsOf` leu, mapeada para a linha crua por `updateItems` (sem busca por texto e sem queda no arquivo inteiro; some `webGroupsRegion`); amostras CR2, LS2 e PS2 (linha 11), CR1 (6), CR3, CR dentro do bloco `groups:` (10), C0, comentários antes do item (9), quatro comentários antes de `groups:` e item npm `/docs` antes do `/web` (12); todo número de 1 até o total de linhas, nunca 0; a mensagem do G1 é conferida inteira (só o sufixo do Node sai; quebra de linha ou falta do sufixo reprova); os mutantes índice sem comentário, item sem `directory`, número de outro item, deslocamentos da posição, contagem no texto cru, linha extra nas mensagens 3 e 4 e na lista de (i) e as três conferências de `ownMessage` morrem; comentários de `analyze` e do teste `REL-FIX-072 AC3` corrigidos; nenhuma tabela nem asserção existente editada (mudam `updateItems`, `groupsOf` e o laço da junção); lint, typecheck e test verdes

Nenhuma linha nova.

## Dev Agent Record

**Agente:** `@dev` (Dex), modo YOLO, 2026-12-12. Worktree `local/b120` sobre `8edb32e` (Node v22.23.5, `web/node_modules` por link). Roteiros e saídas em `/tmp/claude-0/s/720494000742/scratchpad/dev-b120/` (nada versionado).

### Commits

| Hash | Mensagem |
|---|---|
| `65e4b22` | `test(ci): testes vermelhos do número da junção e da mensagem do G1 no guardrail do dependabot [B-120]` |
| `00d5622` | `test(ci): guardrail do dependabot lê a linha da junção por posição e confere a mensagem do G1 inteira [B-120]` |
| `b1a301e` | `test(ci): ligação de g1Own com ownMessage e dos três usos no guardrail do dependabot (mutante vivo D12) [B-120]` |
| (este) | `docs(story): REL-FIX-082 implementada, aguardando gate do @qa [B-120]` |

### Contagens

| Medida | Antes (`8edb32e`) | Depois |
|---|---|---|
| `dependabot.test.ts`: testes executados | 26/26 | **28/28** (N = 2, os dois `test(` novos do diff) |
| `dependabot.test.ts`: `test(` no início da linha | 26 | 28 |
| `dependabot.test.ts`: ocorrências de `assert.` | 103 | 130 |
| `dependabot.test.ts`: linhas | 1403 | 1534 |
| Pasta `web/tests/unit/guardrails/` (`node --test tests/unit/guardrails/*.test.ts`) | 843/843 | **845/845** |
| `npm test` da raiz | 2368/2368 | **2370/2370**, "Piso de cobertura: OK." |

Os 26 nomes de `test(` de antes seguem iguais e na mesma ordem (conferido por `diff`).

### Vermelho e verde

- **Vermelho** (`65e4b22`, testes novos sobre o código de `8edb32e`): 26/28. `REL-FIX-082 AC1, AC2` reprova em CR2: "uma entrada da regra do nome, na linha 11 do texto cru (lidas: [6])". Sonda à parte no código de hoje: CR2, LS2, PS2 e CR3 dão 6; CR1 6, C0 9, C4 12 e N2 12 já certos. `REL-FIX-082 AC4` reprova com `TypeError: message.split is not a function` (o `ownMessage` de hoje recebe cadeia; o teste novo passa o erro): vermelho pela API nova, não por asserção.
- **Verde** (`00d5622`): 28/28 (cerca de 0,35 s). CR2, LS2 e PS2: lista 7, 8, 11, 12, 13, entrada da regra do nome na 11; CR1 6; CR3 10 (a linha 10 aparece duas vezes, caractere proibido e regra do nome, como a J2 já pina); C0 9; C4 12; N2 12. O teste confere `details` inteiro (número, linha e motivo) de cada amostra, literal, mais a faixa de 1 até o total de linhas.

### Classificação das linhas `-` (`git diff -U0 8edb32e..HEAD` no arquivo de teste: 63 linhas)

| Classe | Linhas | Quais |
|---|---|---|
| Código de verificador substituído | 48 | `updateItems` (2: as duas linhas de `split`, refeitas por deslocamento com os mesmos regex); `groupsOf` (6: assinatura, retorno cedo, `for`, `else if`, `else` reescrito como `} else`, retorno); `webGroupsRegion` inteira (27, com a linha em branco depois dela); `analyze` (3: filtro de `webItems` e chamada de `groupsOf`; 9: `rawLines`, `region`, `used`, `find`, `inRegion`, a queda e `used.add`); o `ownMessage` antigo (1) |
| Chamada trocada por `g1Own` | 5 | `REL-FIX-072 AC1, AC2` (1); `REL-FIX-072 AC4, AC5` (`renamed` 1, `multi` 3) |
| Comentário | 10 | o de `groupsOf` (1, ganhou `unrecognizedAt`); o de `webGroupsRegion` (4); o de `analyze` (3, o que dizia "não deveria: as linhas são as mesmas"); o do `ownMessage` antigo (1); o do teste `REL-FIX-072 AC3` que citava `webGroupsRegion` (1) |

Nenhuma linha `-` é asserção (a única com `assert.` é o comentário do `ownMessage` antigo), nenhum `test(` removido, renomeado, com `only`, `skip` ou `todo`; nenhuma tabela de amostras editada. `webGroupsRegion`: 0 ocorrência no arquivo.

### Comparação `analyze` de hoje × novo

6000 textos sintéticos de semente fixa (o `dependabot.yml` real, a O12b e uma variante de N2 com 1 a 4 edições aleatórias: linha apagada ou duplicada, CR, U+2028, U+2029, NEL, tabulação, comentário, item npm, `- x`, `groups:`, `updates:`, espaço; 2488 com CR, U+2028 ou U+2029). `webItems`, `groups`, `capturing`, `unquoted`, `multiEcosystem` e `unrecognized`: **idênticos nos 6000**. `details` difere em **59**, **todos** com CR, U+2028 ou U+2029 no texto (0 sem eles), e nos 59 só muda número e ordem (mesmas linhas e motivos). Números fora de 1 até o total de linhas: **59** textos hoje (linha 0), **0** no novo. 1058 textos com entrada da regra do nome. Amostragem, não prova. O `.github/dependabot.yml` real passa (teste G1 nos 28).

### Mutantes

Um por vez, em cópia de `git archive HEAD` do repositório inteiro, `web/node_modules` por link, `timeout 120`, trecho casando uma vez e troca na primeira ocorrência, arquivo restaurado e conferido por igualdade; controle 28/28 antes e depois; cópia apagada. Medido em `b1a301e`.

| Id | Mudança | Resultado |
|---|---|---|
| M2 | `rawAt` sem `kept` (`firstLine + line`) | morto 26/28 |
| M3 | filtro de `webSpans` sem `directory` | morto 20/28 |
| M3b | `webSpans[0].rawAt(` vira `updateItems(text)[0].rawAt(` | morto 26/28 |
| M4, M5 | linha extra (uma e duas quebras) na mensagem da asserção 3 | mortos 27/28 |
| M6, M7 | o mesmo na asserção 4 | mortos 27/28 |
| M8, M9 | linha extra depois da lista de (i) | mortos 27/28 |
| M10 | `start + 1 + offset` vira `start + offset` | morto 24/28 |
| M11 | `flat.slice(0, from + at)` vira `flat.slice(0, at)` | morto 24/28 |
| M12 | sem o `- 1` da contagem de linhas | morto 24/28 |
| M13 | `unrecognizedAt[k]` vira `unrecognizedAt[0]` | morto 27/28 |
| M14 | contagem no texto cru (`text.slice`) | morto 27/28 (pela C0) |
| MB1 | `ownMessage` sem a conferência de quebra | morto 27/28 |
| MB2 | `ownMessage` sem a conferência do sufixo | morto 27/28 |
| MB3 | `ownMessage` sem tirar o sufixo | morto 25/28 |
| D1 | `from` sem o comprimento de `updates:` | morto 13/28 |
| D2 | corpo sem o corte da próxima chave de coluna 0 | morto 26/28 |
| D3 | itens sem a flag `m` | morto 13/28 |
| D4 | `rawAt` deslocado em 1 | morto 24/28 |
| D5 | item até o fim do corpo (sem o próximo item) | morto 27/28 |
| D6 | início do item sem pular `  - ` | morto 13/28 |
| D7 | `start + 2 + offset` | morto 24/28 |
| D8 | `kept` só com comentário de coluna 0 (`/^#/`) | morto 27/28 |
| D9 | número sem o `+ 1` na entrada da regra do nome | morto 24/28 |
| D10 | sufixo um caractere mais curto | morto 25/28 |
| D11 | sufixo regerado com `operator` fixo `strictEqual` | morto 26/28 |
| D12 | `g1Own` devolve `error.message.split('\n')[0]` (atalho do `ownMessage` antigo) | **vivo 28/28 em `00d5622`**; reforço `b1a301e` (ligação no teste `REL-FIX-082 AC4`: corpo de `g1Own` literal e os três usos); morto 27/28 |
| D13 | sufixo vazio | morto 25/28 |
| D14 | item começando um caractere antes | morto 13/28 |
| D15 | `groupsOf` sem o `break` da linha sem 5 espaços | morto 25/28 |
| D16, D17, D18 | cada um dos três usos de `g1Own` revertido para `g1Failure(...)` cortado na primeira quebra | mortos 27/28 (pela ligação de `b1a301e`) |
| CD4 (controle D4) | `updates:` duas vezes: corpo até o fim do texto | **vivo 28/28**; não exigido (D4 do `@po`), igual ao código de hoje; não é equivalente |

Exigidos (M2, M3, M3b, M4 a M14, MB1 a MB3): 17 de 17 mortos. Próprios: 18 (D1 a D18), todos mortos depois do reforço. Equivalentes declarados: nenhum.

### Gate local (da raiz do worktree, em `b1a301e`)

- `npm run lint`: saída 0. `npm run typecheck`: saída 0. `npm run check:migrations`: saída 0 ("Migration integrity PASS: 45 active file(s)").
- `npm test`: **2370/2370**, 0 falha, 0 pulado; cobertura `src/lib/**` linhas 95,06% (piso 93), branches 94,40% (92), funções 94,87% (92); `src/app/api/**` linhas 93,95% (91), branches 91,94% (84), funções 95,12% (94); "Piso de cobertura: OK.".
- `dependabot.test.ts` isolado: 28/28 em cerca de 0,35 s; `guardrails-sem-import.test.ts` verde (só `node:*`).
- AC11: `git diff origin/main...HEAD --name-only` lista só o arquivo de teste e esta story. AC13: varredura por ponto de código (Cc fora o `\n`, Cf, Zl, Zp, Co, Zs fora o espaço) no teste e nesta story: 0; sem `console.`.

### Desvios em relação à story

- **Reforço fora do desenho:** a ligação de `g1Own` (corpo literal e os três usos, por leitura do próprio arquivo, no estilo do teste `REL-FIX-044 AC5 (ligação)`) entrou no teste `REL-FIX-082 AC4`, em commit separado, para matar D12 a D18. N continua 2. A ligação é textual: reformatar `g1Own` ou as três linhas de uso exige atualizar a lista do teste (a mensagem diz onde).
- **Asserção mais forte que o AC1 pede:** cada amostra confere `details` inteiro (número, linha e motivo, literal), não só os números.
- **Commits refeitos localmente:** a primeira versão dos commits vermelho e verde (nunca enviados) tinha U+00A0, U+2028 e U+2029 literais no teste, vindos da camada do shell que decodificou os escapes do texto do comando; troquei-os pela forma de escape e refiz os dois commits sobre `8dd909a` (`git reset --mixed` só dos meus commits locais). Os hashes acima são os refeitos.
- **Vermelho do AC4 por `TypeError`** (assinatura nova), não por asserção; `lint` e `typecheck` não foram rodados no commit vermelho.
- Corpus da comparação gerado por mim (6000 textos), não o corpus do `@po` (4000).

### Achados para `@qa` e `@po` (não implementados)

- CD4 (`updates:` duas vezes) segue vivo, como a D4 registra.
- `g1Failure` e `g1Own` repetem o mesmo `try`/`catch`; a recusa do CRLF segue em `g1Failure` (D3).

### Não conferido

- Como o Dependabot (leitor de YAML do serviço) lê CR, U+2028 e U+2029 no meio da linha; nenhum leitor local é o Dependabot.
- Como cada editor numera linhas com CR sozinho, NEL, LS e PS.
- Outras versões do Node (o sufixo do `AssertionError` foi medido no v22.23.5) e outros sistemas operacionais.
- `npm test` da raiz, `lint` e `typecheck` por mutante (só o arquivo isolado); `lint` e `typecheck` no commit vermelho.
- CodeRabbit (CLI só no WSL do dono).

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-12 | `@sm` (River) | Rascunho (Draft) do item B-120 a partir do gate da `REL-FIX-072`; defeitos reproduzidos por execução em `8edb32e`; protótipo descartável (A1 e B1) em cópia, 28/28, 845/845, 2370/2370; Status Draft. |
| 2026-12-12 | `@po` (Pax) | Validação GO 9/10, Status Draft → Ready. D1 A1, D2 B1 (com caso "sem o sufixo"), D3 e D4 sem mudança, D5 0,15 d. Amostras CR3 e C0 e mutantes M3b, M14 e MB1 a MB3 acrescentados; AC1 a AC4, AC6, AC7, AC10 e T1 a T3 ajustados; ataque medido em cópia; texto proposto para o critério da linha B-120. |
| 2026-12-12 | `@dev` (Dex) | Implementada (A1 e B1): vermelho `65e4b22`, verde `00d5622`, reforço da ligação de `g1Own` `b1a301e`; arquivo 28/28, pasta 845/845, `npm test` 2370/2370 com "Piso de cobertura: OK."; 17 mutantes exigidos e 18 próprios mortos (CD4 vivo, D4); Status Ready → Ready for Review. |
| 2026-12-12 | `@po` (Pax) | Decisão pós-gate (CONCERNS): mesclar como está, sem iteração 2; TEST-RF82-01 a 03 vão para a linha nova B-127; INFO-RF82-01 aceito. TEST-RF82-03 atacado contra o AC1 a AC3: não os contradiz (testemunhas medidas na cabeça dão a linha certa). Linhas B-120 (implementada) e B-127 para o plano; `B-NN` trocado por `B-127` no gate e `closure_proposals.linha_nova` com o texto do `@po`. Status não alterado. |
| 2026-12-12 | orquestrador (`@devops`) | PR #151 mesclado (`7db5ecb`); CI do PR: run `48989819360` (`pull_request`, cabeça `cabc88a`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2440 testes, "Piso de cobertura: OK."; "E2E Public" 226 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48990707820` (`push`, `7db5ecb`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2440 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped; Vercel: deployment de Production `8497465317` success (15:20 UTC) no commit. Plano atualizado (B-120 concluída; linha nova B-127); anotação de fechamento no gate da REL-FIX-072; Status: Ready for Review → Done |

## QA Results

**Gate: CONCERNS, não bloqueante** (`@qa` Quinn, 2026-12-12). Arquivo: `docs/qa/gates/REL-FIX-082-guardrail-dependabot-numero-da-juncao-com-cr-e-ls-e-mensagem-do-g1-inteira-so-teste.yml`. Revisado `8dd909a..3ada32c` (65e4b22, 00d5622, b1a301e, 3ada32c). Status não alterado pelo `@qa`.

- **Escopo:** só o arquivo de teste e esta story; `.github/`, `web/src` e `package.json` sem diff; imports só `node:*`; `guardrails-sem-import` 3/3. 0 caractere invisível literal no teste e na story em todos os commits da faixa; histórico linear sobre `8dd909a`.
- **Nada afrouxou:** as 63 linhas removidas, classificadas pelo `@qa`, são 48 de verificador substituído, 5 de chamada trocada por `g1Own` (mais forte: mesma cadeia quando a mensagem é de uma linha com o sufixo do Node, recusa com quebra ou sem sufixo) e 10 de comentário; 0 asserção, 0 tabela, 0 `test(` removido; os 26 testes antigos com o mesmo nome, ordem e corpo.
- **Comparação diferencial própria** (`analyze` de `8dd909a` × cabeça, 40000 textos de gerador do `@qa`, com o arquivo real, vazio, só comentários, BOM, CRLF, sem LF final, CR, U+2028, U+2029, U+0085 e outros separadores, comentários, `groups:` em fluxo, `/web` e `updates:` repetidos, tabulação e linhas longas): veredito do g1 e campos que decidem idênticos em todos; `details` difere em 282, todos com CR, U+2028 ou U+2029: 233 só no número e na ordem, 49 com uma entrada a menos (a da regra do nome que o antigo punha em número errado, já presente pela forma; INFO-RF82-01). Número fora de 1 até o total: 166 no antigo, 0 no novo; oráculo de linha 1916/1916 e oráculo causal 16539/16539. CR3 com a linha 10 duas vezes: desejado (dois motivos da mesma linha crua, como a J2 pina).
- **Vermelho e verde:** 65e4b22 26/28 (AC1, AC2 por asserção, "lidas: [6]"; AC4 por TypeError de assinatura, aceito: M4, M6 e M8 ficam vivos na base e morrem na cabeça); 00d5622 e b1a301e 28/28. Arquivo 28/28 em Node 22.18.0 (a do CI), 22.23.5 e 24.22.3; sufixo do `AssertionError` igual nas três.
- **Mutantes:** 17/17 exigidos mortos; amostra do `@dev` 6/6 mortos (CD4 vivo pela D4, número certo conferido). 22 próprios: 15 mortos, Q15 equivalente provado, Q21 da classe D4, 5 vivos não equivalentes com testemunha: TEST-RF82-01 (ramo sem `updates:` sem amostra; arquivo vazio lança TypeError), TEST-RF82-02 (par entre `unrecognized` e `unrecognizedAt` sem amostra com duas linhas distintas), TEST-RF82-03 (`kept` repete a divisão e o regex de `withoutComments` sem amostra que os guarde). Todos low, propostos como linha nova B-NN.
- **Ligação textual de `b1a301e`:** aceita (falha fechado, precedente REL-FIX-044 AC5, sem formatador automático no repositório).
- **Gate local** (raiz do worktree, `3ada32c`): lint 0, typecheck 0, `npm test` 2370/2370 com "Piso de cobertura: OK." (`src/lib/**` linhas 95,06%, `src/app/api/**` linhas 93,95%), `check:migrations` 0; pasta de guardrails 845/845.
- **Condições:** COND-RF82-01 (CI do PR verde, total da base do main mais 2, piso OK) e COND-RF82-02 (rebase sobre o `main` e gate local refeito).
- **Não executado:** CI do PR; leitura do Dependabot e dos editores para CR, U+2028, U+2029 e U+0085; suíte inteira por mutante; CodeRabbit.

## Decisão do `@po` pós-gate

**Decisão: mesclar como está, sem iteração 2 do `@dev`.** Os achados TEST-RF82-01, TEST-RF82-02 e TEST-RF82-03 (low, não bloqueantes) vão para a linha nova **B-127** do plano; o INFO-RF82-01 (49 entradas a menos) é **aceito**. Status segue Ready for Review; COND-RF82-01 e COND-RF82-02 continuam bloqueantes do merge. (`@po` Pax, 2026-12-12; sondas em `/tmp/claude-0/s/720494000742/scratchpad/po-b120/pos-gate/`, nada versionado.)

**Por quê.**

1. **Nada afrouxou.** O gate classificou as 63 linhas removidas (48 de verificador substituído, 5 de chamada trocada por `g1Own`, que fica mais forte, e 10 de comentário): 0 asserção, 0 tabela, 0 `test(`. Em 40000 textos, nenhum veredito do g1 nem campo que decide mudou. A regra "nunca afrouxar teste" está cumprida; os três achados são **guardas sem amostra** no código novo, não buracos que deixem passar um arquivo errado.
2. **Ataque ao desenho: o TEST-RF82-03 contradiz algum AC?** Não. O objeto desta story é o número da linha, e o AC1 e o AC2 pinam o número em amostras nomeadas (CR2, LS2, PS2, CR1, CR3, C0, C4, N2): todas certas na cabeça. O 7 → 6 do achado só aparece **com os mutantes** Q18 e Q22. No código entregue, `kept` e `withoutComments` usam a mesma divisão (`split('\n')`) e o mesmo predicado (`/^\s*#/`), `dependabot.test.ts:58` e `:72`. Medi na cabeça `3ada32c` as duas testemunhas do gate: com `#c` sem espaço antes do item `/web`, a entrada da regra do nome sai na linha **7**; com CR antes e comentário logo acima da linha recusada, também **7**. As duas estão certas. O achado é uma coincidência que hoje vale por construção e que nenhuma amostra guarda; não é número errado.
   - **AC3 e a frase "uma só divisão de linhas".** O AC3 proíbe afirmar que **duas** divisões coincidem: a frase antiga ("as linhas são as mesmas") era falsa, porque as divisões divergiam. A frase nova é verdadeira no efeito (uma divisão por LF e um predicado) e imprecisa na forma (a divisão está escrita duas vezes). É ressalva de texto, não descumprimento. A correção entra no critério da B-127.
   - **O risco é o mesmo da TEST-RF72-01?** É da mesma classe (duas leituras), mas o grau é outro. Lá a réplica usava **outra** divisão (`^` multilinha contra `split('\n')`) e o número saía errado em texto alcançável. Aqui as duas leituras são a mesma expressão, e o número só erra se alguém editar uma sem a outra, que é justamente o que a B-127 passa a vigiar.
   - Uma iteração 2 seria barata, mas reabriria o ciclo de 17 mutantes exigidos e o gate por três guardas low. Pela regra do projeto, achado low e não bloqueante vira linha nova.
3. **TEST-RF82-01 e TEST-RF82-02 também não mudam nada hoje.** Medido na cabeça: o texto vazio e o texto só de comentário dão `webItems` 0 e `details` vazio, sem exceção. A exceção só aparece no mutante Q3, sem o `return []`. A troca do par k (Q8, Q9) só aparece com duas linhas distintas no mesmo bloco, forma que nenhuma amostra tem.
4. **INFO-RF82-01 aceito.** A entrada que some nos 49 textos é a da regra do nome que o código antigo punha num número errado. A mesma linha crua, no número certo, já estava na lista pelo motivo da forma do arquivo. Com o número certo, a regra existente de não repetir linha (`sameLine` na mesma linha crua) passa a valer. Não é campo que decide, o veredito não muda e nenhuma linha recusada deixa de aparecer na lista. É consequência do conserto, não perda.

`[AUTO-DECISION]` Iteração 2 ou linha nova → linha nova B-127 (motivo: nenhum AC contradito, medido na cabeça; achados low e não bloqueantes).
`[AUTO-DECISION]` Texto da B-127 → o do gate, mais o estado medido na cabeça e a correção do comentário de `analyze` no critério (motivo: a ressalva do AC3 precisa de dono).
`[AUTO-DECISION]` Estimativa da B-127 → 0,1 d, a do gate (palpite, não medido).

**Não conferido pelo `@po`:** a comparação de 40000 textos e os mutantes Q3, Q8, Q9, Q18 e Q22 não foram refeitos (vêm do gate; só as testemunhas de TEST-RF82-01 e TEST-RF82-03 foram medidas na cabeça). Que B-123 a B-126 estejam usadas no `main` também não foi conferido: este branch só tem até B-124, e o número B-127 foi indicado pelo orquestrador. O CI do PR e o rebase (COND-RF82-01 e COND-RF82-02) também ficaram de fora.

### Linhas para o plano

B-120 (no lugar da atual):

```text
| B-120 | **Implementada em 2026-12-12, aguardando CI do PR e merge** (story `REL-FIX-082`, GO 9/10 do `@po`; gate do `@qa` CONCERNS, não bloqueante, `docs/qa/gates/REL-FIX-082-guardrail-dependabot-numero-da-juncao-com-cr-e-ls-e-mensagem-do-g1-inteira-so-teste.yml`: AC1 a AC13 cumpridos; só `web/tests/unit/guardrails/dependabot.test.ts` e a story mudam, `.github/dependabot.yml` e `web/src` sem diff; o número da junção sai da posição lida por `groupsOf` (opção A1, sem `webGroupsRegion`, busca por texto nem queda) e a mensagem do G1 é conferida inteira (opção B1); nenhuma asserção nem tabela existente removida; comparação diferencial do `@qa` em 40000 textos sem mudança de veredito nem de campo que decide; 17 de 17 mutantes exigidos refeitos pelo `@qa` e mortos; `npm test` 2370/2370 no worktree (base 2368, +2), "Piso de cobertura: OK."; pendências low na B-127). Guardrail do `dependabot.yml` depois da `REL-FIX-072` (B-99), só teste, pendências low do gate do `@qa` (`docs/qa/gates/REL-FIX-072-guardrail-dependabot-reforcos-do-gate-da-044.yml`), medidas em cópia de `6cbdfdd`. (1) TEST-RF72-01: a busca do número da junção cai no arquivo inteiro quando a região do bloco `groups:` fica vazia, e ela fica vazia com CR, U+2028 ou U+2029 no meio de uma linha (o `^` multilinha do JavaScript usado em `updateItems` começa linha depois deles; a réplica linha a linha de `webGroupsRegion` não): com o item `/web` depois de `ignore: a` seguido de CR ou U+2028 na linha do item anterior, `- x` do bloco (linha 11) sai como linha 6 (`- x` sob `labels:` do outro item) e abre a lista da recusa; o comentário de `analyze` diz que não deveria. (2) TEST-RF72-02: sem a queda a mesma amostra dá linha 0 (o `@dev` declarou o mutante equivalente; não é), e os mutantes índice sem comentário no lugar do cru (quatro comentários antes de `groups:`: 6 em vez de 12) e região sem conferir `directory: /web` (item npm `/docs` com `groups:` antes do `/web`: 6 em vez de 12) ficam vivos. (3) TEST-RF72-03: `ownMessage` compara a mensagem do G1 só até a primeira quebra; linha extra depois de uma quebra nova nas mensagens das asserções 3 e 4 ou depois da lista de (i) passa. Hoje 0 ocorrência; o arquivo real passa. Baixa prioridade | `@dev` `@qa` | B-99 | 0,15 d | o número da linha que só a regra do nome recusa sai da posição que `groupsOf` leu, mapeada para a linha crua por `updateItems` (sem busca por texto e sem queda no arquivo inteiro; some `webGroupsRegion`); amostras CR2, LS2 e PS2 (linha 11), CR1 (6), CR3, CR dentro do bloco `groups:` (10), C0, comentários antes do item (9), quatro comentários antes de `groups:` e item npm `/docs` antes do `/web` (12); todo número de 1 até o total de linhas, nunca 0; a mensagem do G1 é conferida inteira (só o sufixo do Node sai; quebra de linha ou falta do sufixo reprova); os mutantes índice sem comentário, item sem `directory`, número de outro item, deslocamentos da posição, contagem no texto cru, linha extra nas mensagens 3 e 4 e na lista de (i) e as três conferências de `ownMessage` morrem; comentários de `analyze` e do teste `REL-FIX-072 AC3` corrigidos; nenhuma tabela nem asserção existente editada (mudam `updateItems`, `groupsOf` e o laço da junção); lint, typecheck e test verdes |
```

B-127 (nova, depois da B-126):

```text
| B-127 | Guardrail do `dependabot.yml` depois da `REL-FIX-082` (B-120), só teste, pendências low do gate do `@qa` (`docs/qa/gates/REL-FIX-082-guardrail-dependabot-numero-da-juncao-com-cr-e-ls-e-mensagem-do-g1-inteira-so-teste.yml`), medidas em cópia de `3ada32c`; nenhuma muda número, lista nem veredito no código entregue, todas são guarda sem amostra (decisão do `@po` pós-gate: a B-120 mescla como está). (1) TEST-RF82-01: o ramo novo de `updateItems` para texto sem `updates:` não tem amostra; sem ele, `analyze` lança TypeError no arquivo vazio ou só de comentários em vez de dar "achados 0" (falha fechado, sem a mensagem de (i)); na cabeça dá `webItems` 0 e `details` vazio. (2) TEST-RF82-02: o par entre a k-ésima linha de `unrecognized` e a k-ésima posição de `unrecognizedAt` não é pinado; com duas linhas distintas na junção (`- x` e `- y`), gravar as posições em ordem inversa ou ler o par invertido em `analyze` troca os números (10 e 11) e o teste fica verde. (3) TEST-RF82-03: `kept` repete a divisão por LF e o regex de comentário de `withoutComments` em vez de derivar deles; hoje coincidem (mesma expressão) e a cabeça dá a linha certa (7) nas duas testemunhas, mas exigir espaço depois do cerquilha em `kept` ou dividi-lo também por CR fica verde e leva a entrada da linha 7 para a 6 (comentário `#c` antes do item `/web`; CR antes e comentário logo acima da linha recusada); o comentário de `analyze` ("uma só divisão de linhas") não diz que a divisão é escrita duas vezes. Hoje 0 ocorrência; o arquivo real passa. Baixa prioridade | `@dev` `@qa` | B-120 | 0,1 d | amostras de texto vazio e só de comentários (`webItems` 0, `details` vazio, sem exceção), da junção com duas linhas distintas (10 e 11), de comentário `#c` sem espaço e de CR antes de comentário logo acima da linha recusada (linha 7 nas duas), ou `kept` e o texto sem comentários derivados de uma só função com as amostras; os mutantes sem o retorno para texto sem `updates:`, posições em ordem inversa, par invertido em `analyze`, `kept` com espaço depois do cerquilha e `kept` dividido também por CR morrem; o comentário de `analyze` diz de onde vem `kept` sem afirmar mais do que o código faz; nenhuma tabela nem asserção existente editada; lint, typecheck e test verdes |
```
