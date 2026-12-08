# REL-FIX-044 — Guardrail do `dependabot.yml`: a falha diz a linha, o motivo e o conserto (número e motivo por linha recusada, conserto na falha de (i), peças da mensagem com contexto) (só teste)

**Status:** Done (2026-12-08; mesclada pelo PR #110, merge `9fdbaf9`; gate do `@qa` CONCERNS, não bloqueante; CI do PR: run `47983350542` (`pull_request`, cabeça `1871d45`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2030 testes, `src/lib/**` 94.93%, 94.36% e 95.03% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.64% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC) · **Data:** 2026-12-08
**Origem:** item **B-81** de `docs/plano-conclusao-2026-12.md:138`; **DOC-RF29-01, parte 1** (`docs/qa/gates/REL-FIX-029-guardrail-do-dependabot-recusa-forma-nao-reconhecida-no-corpo-do-grupo.yml:338-347`) e **TEST-RF29-03** (mesmo gate, `:348-367`; mutantes Y30d e Y30f, `:489-492`); lição **INFO-RF40-01** do gate da `REL-FIX-040` (a ligação do G1 à mensagem que nenhum teste vê com o arquivo real verde).
**Executor:** `@dev` (teste) e `@qa` (mutações e gate) · **Estimativa:** **0,4 d** (decidida pelo `@po`, D6; a linha dizia 0,25 d). Palpite, não medido.
**Dependência:** `REL-FIX-029` (Done, B-53) e `REL-FIX-040` (B-74, mesclada pelo PR #105; gate PASS). Árvore do levantamento: `main` em `f1d4375`. Na validação, `origin/main` estava em `136d8b7` (PR #106, B-76), sem diff em `dependabot.test.ts` nem em `.github/dependabot.yml` desde `f1d4375`; o `@dev` rebaseia.
**Numeração:** `REL-FIX-044` indicada pelo orquestrador.
**Sem banco, sem migration, sem E2E, sem tela, sem código do app (`web/src`).** Muda um arquivo de teste (`web/tests/unit/guardrails/dependabot.test.ts`). O `.github/dependabot.yml` **não** muda: está certo.

## Problema

### Em linguagem simples (para o dono)

O arquivo `.github/dependabot.yml` configura o **Dependabot**, o robô do GitHub que abre, toda segunda-feira, os pedidos de atualização das bibliotecas do site. Um teste automático lê esse arquivo e **reprova** se alguém o escrever de um jeito que ele não sabe ler com segurança (porque, em certas formas, o `@playwright/test` poderia cair num grupo e travar as atualizações). Quando o teste reprova, ele escreve uma mensagem para quem editou o arquivo.

Essa mensagem tem três buracos, todos de **clareza**, não de segurança:

1. Ela copia a linha recusada, mas **não diz o número da linha** nem **por que** aquela linha foi recusada. Se a mesma linha aparece em três lugares, o teste mostra uma só e quem editou não sabe qual das três. É como o corretor ortográfico que sublinha a palavra sem dizer a página nem o erro.
2. Quando o teste não encontra o bloco do site (`/web`) onde espera, ele só diz "esperado exatamente um item ... achados 0". Não diz **o que fazer**. Isso acontece, por exemplo, se o bloco ficar fora da lista `updates:`, se a lista estiver mais recuada do que deve, ou se alguém escrever um comentário no fim da linha `directory: /web`.
3. Duas frases da própria mensagem (uma que cita a regra do arquivo e a história que a criou, outra sobre "um só item `directory: /web`") podem **sumir sem que nenhum teste fique vermelho**, porque as mesmas palavras aparecem em outra frase da mensagem. O `@qa` mediu isso na `REL-FIX-029` (mutantes Y30d e Y30f) e deixou como pendência de baixa prioridade.

Nada disso muda o que o teste aprova ou reprova hoje. Só muda **o que ele diz quando reprova**, e o teste da mensagem fica mais exigente.

### No código (conferido em `f1d4375`, arquivo de 819 linhas, 16 testes)

- `web/tests/unit/guardrails/dependabot.test.ts:152-244`, `fileShapeProblems(text): string[]`: marca as linhas recusadas num `Set<number>` de índices (`rejected`, `:154`) em **nove** pontos `rejected.add(index)` (`:159`, `:179`, `:180`, `:185`, `:187`, `:188`, `:204`, `:214`, `:232`) e, no fim (`:242-243`), devolve só o **texto** de cada linha (`shown`, `:132`), **sem repetir linha igual** (`indexOf(line) === position`). O índice se perde aí; o motivo nunca é guardado.
- `:247-266`, `analyze(text)`: `unrecognized` (`:253-254`) = `fileShapeProblems` mais as linhas da regra do nome de grupo (`groupsOf`, `:104`) que a lista ainda não tem. Medido: em todos os 16 testes essa junção nunca acrescentou linha (as 8 chamadas em que `nameLines` veio não vazio já estavam na lista da forma do arquivo); é só rede de segurança.
- `:268-285`, `unrecognizedShapeMessage(lines: string[])`: `lines.map((line) => `"${line}"`).join(', ')` e o texto fixo (1.968 caracteres com `['x']`). Sem número, sem motivo.
- `:319-335`, G1: (i) `assert.equal(webItems.length, 1, `...esperado exatamente um item npm com directory /web, achados ${webItems.length}`)` em `:321`, sem conserto; a asserção de recusadas em `:322`. O G1 **só lê o arquivo real** (`:320`), que hoje passa em tudo: **nenhum teste exercita a mensagem de (i) nem a ligação do G1 à mensagem de recusadas**.
- Chamadores de `unrecognizedShapeMessage`: `:322`, `:373`, `:586-587`, `:592`, `:697` e `:814` (este da `REL-FIX-040`). Todos passam `string[]`.
- Peças da mensagem conferidas só por presença: G2 `:374` e `:378`, teste `REL-FIX-029 AC7` `:590-610` (lista `pieces` em `:593-606`) e `REL-FIX-029 AC18` `:696-701`.

## O que a `REL-FIX-040` já mudou (e o que não tocou)

A `REL-FIX-040` (B-74, `main` com ela em `f1d4375`) acrescentou ao arquivo: `globMatchesAnyCase`, `caseNote` e `capturingMessage` (a mensagem da asserção `capturing` do G1, `:289-317`), três testes (13 para 16) e comentários. Ela **não tocou** em `fileShapeProblems`, `unrecognizedShapeMessage`, na asserção (i) nem na de recusadas, e deixou para a B-81, por escrito (story 040, D2 e Risco 4), o número da linha. Consequências para esta story:

- as 7 chamadas de `unrecognizedShapeMessage` e os 16 testes de hoje são a **base** que não pode mudar de resultado;
- o G1 de hoje tem agora uma função pura de mensagem (`capturingMessage`) cuja ligação ao G1 ficou sem teste que a veja (INFO-RF40-01); esta story **não repete** esse ponto cego (ver AC5);
- o "número da linha" que a 040 deixou para a B-81 vale para **linhas recusadas** (o que a linha B-81 pede). A mensagem do `capturing` mostra o **texto** do padrão (D2 da 040), não o número; isso fica fora (Fora de escopo).

## Reprodução por execução (2026-12-08, Node 22.23.5, `f1d4375`)

**Método.** Cópia `git archive HEAD` fora da árvore (`web/node_modules` por link). O `dependabot.yml` da cópia foi trocado caso a caso e rodou-se `node --test --test-name-pattern='REL-FIX-010 AC3 G1' tests/unit/guardrails/dependabot.test.ts` dentro de `web/`; o arquivo foi restaurado e conferido por `cmp` depois. Scripts e saídas em `/tmp/claude-0/s/933048846366/scratchpad/sm-b81/` (`repro.py`, `repro.out`, `repro2.py`, `repro2.out`, `mut.py`, `mut-y30.out`, `sites.py`, `sites.out`, `proto.py`, `proto.out`, `msg_today.txt`). Base: `dependabot.test.ts` **16/16**, e o `.github/dependabot.yml` real passa (0 linhas recusadas, `webItems` 1).

### A. Linhas recusadas: o que a mensagem diz hoje

| Caso | Edição no `.yml` da cópia | O que a mensagem mostra hoje (começo) |
|---|---|---|
| R1 | linha 20 vira `open-pull-requests-limit: 5 # max` | `...: "open-pull-requests-limit: 5 # max". Conserto: escreva o grupo em forma de bloco...` (sem número, sem motivo; 2.000 caracteres no total) |
| R2 | R1 e linha 18 vira `time: 09:15` | `"time: 09:15", "open-pull-requests-limit: 5 # max"` (duas linhas, sem número, sem motivo) |
| R3 | as três linhas `open-pull-requests-limit: 3` (11, 42 e 55) ganham ` # max` | **uma só** linha: `"open-pull-requests-limit: 3 # max"` (a lista não repete linha igual; quem edita não sabe qual das três) |
| R13 | arquivo inteiro em CRLF | 33 linhas distintas, 2.970 caracteres, cada uma com `\u000d` e nada mais |

Confirma a frase da linha B-81 "hoje a linha mostrada é única no arquivo" **só para o arquivo real**: R3 mostra que, com a mesma linha em dois ou mais lugares, a lista as funde.

### B. A falha de (i): o que a mensagem diz hoje

Em todos os casos abaixo, a falha é **só** `.github/dependabot.yml: esperado exatamente um item npm com directory /web, achados N` mais o diff `N !== 1` do Node. Nenhum conserto.

| Caso | Edição | `achados` | Linhas recusadas que o teste já calculou (e escondeu, porque (i) reprova antes) |
|---|---|---|---|
| R4 | `updates:` com recuo de 4 (`    - package-ecosystem: npm`) | 0 | 8: `- package-ecosystem: npm`, `directory: /web`, `schedule:`... |
| R5 | o item `/web` posto sob `x:` (chave de topo) | 0 | nenhuma |
| R7 | dois itens npm com `directory: /web` | 2 | `directory: /web` (o segundo) |
| R8 | `directory: /web # principal` | 0 | `directory: /web # principal` |
| R9 | `directory: /web/` | 0 | `directory: /web/` |
| R10 | `package-ecosystem: NPM` | 0 | nenhuma |
| R11 | item sem `directory` | 0 | nenhuma |
| R12 | `directories:` com `- "/web"` | 0 | `directories:`, `- "/web"` |

Duas coisas além do que a linha B-81 descreve: (1) **oito formas** (não duas) fazem (i) reprovar sem dizer o que fazer; o texto "o item tem de ser da lista `updates:` com 2 espaços" cobre R4 e R5, não R7 a R12; (2) em R4, R7, R8, R9 e R12 o teste **já sabe** quais linhas estão fora da forma e não as mostra (o G1 reprova em (i) antes de chegar à asserção de recusadas).

### C. Mutantes Y30d e Y30f sobre o arquivo atual (TEST-RF29-03)

Reconstruídos em cópia, um por vez, sobre `f1d4375` (`mut.py`, `mut-y30.out`). **Vivem os dois, com 16/16.**

| Id | Mudança no texto da mensagem | Resultado hoje |
|---|---|---|
| Y30d | `Regra do arquivo (story REL-FIX-029): o teste lê...` perde `(story REL-FIX-029)` | **VIVO 16/16** |
| Y30f | `directory: /web, directory na forma /pasta/sub` vira `o diretório /web, directory na forma /pasta/sub` (sai a 1ª ocorrência, como no gate) | **VIVO 16/16** |
| Y30f* | sai a regra inteira `Um só item com directory: /web,` | **VIVO 16/16** |
| Y30d2 / Y30f2 | saem as duas ocorrências de `REL-FIX-029` / de `directory: /web` | MORTOS (15/16 e 14/16) |

**Mesma lacuna em outras peças** (não estão no gate; medidas aqui): a mensagem repete `dependency-type` (2 vezes) e `entre aspas` (3 vezes) e o teste confere ambas só por presença. Sair uma das ocorrências também deixa **16/16**:

| Id | Mudança | Hoje |
|---|---|---|
| Y30g1 | sai `dependency-type` de `as chaves (dependency-type, patterns, update-types, exclude-patterns)` | VIVO 16/16 |
| Y30g2 | sai `dependency-type` de `com 8, só dependency-type, applies-to, ...` | VIVO 16/16 |
| Y30h1, Y30h2, Y30h3 | sai `entre aspas` de `entre aspas duplas`, de `entre aspas simples` ou de `exclude-patterns entre aspas.` | VIVOS 16/16 |

**Protótipo descartável do conserto (só as peças, na cópia):** acrescentar à lista `pieces` do teste AC7 `'Regra do arquivo (story REL-FIX-029)'` e `'Um só item com directory: /web'` mata Y30d, Y30f e Y30f* (15/16) e a suíte limpa fica 16/16. Acrescentar também `'(dependency-type, patterns, update-types, exclude-patterns)'`, `'com 8, só dependency-type, applies-to'`, `'entre aspas duplas sem barra invertida'`, `'entre aspas simples, ou lista'` e `'exclude-patterns entre aspas.'` mata Y30g1, Y30g2, Y30h1, Y30h2 e Y30h3. (Cuidado de método: o mutante tem de ser aplicado **antes** de acrescentar a peça, senão a troca de texto muda também a peça e o mutante parece vivo; foi o que aconteceu na primeira tentativa.)

### D. Os 15 pontos de recusa de `fileShapeProblems`

Instrumentei a cópia para registrar **qual ponto** recusa cada linha (`sites.py`, `sites.out`). Há **15 pontos**, e **cada um é alcançado por ao menos uma fonte que já existe no teste**; portanto a tabela de motivos pode reaproveitar fontes, sem inventar caso:

| # | Ponto de recusa (passo) | Motivo curto proposto | Fontes existentes que o alcançam |
|---|---|---|---|
| 1 | caractere proibido (1) | caractere proibido (CR, tabulação, controle ou espaço fora do ASCII) | X1 a X6, Q9, W1 |
| 2 | nome de grupo fora da forma (2) | nome de grupo fora da forma (6 espaços, nome sozinho antes dos dois-pontos) | Q15, G2 `E2` |
| 3 | linha em `groups:` antes de um nome (2) | linha dentro de `groups:` antes de um nome de grupo | N1 |
| 4 | chave fora das cinco do corpo (2) | chave fora das cinco do corpo do grupo | A3, A4, F4, F5, F6, O1, M2, N4, N10 |
| 5 | lista em fluxo com padrão sem aspas (2) | lista em fluxo com padrão sem aspas | A1, A3, F1, F2, Z1, Z2, V2, L2 |
| 6 | item de `patterns` sem aspas (2) | item de `patterns` ou `exclude-patterns` sem aspas | A2, F3, Q3, N7 |
| 7 | recuo fora do corpo do grupo (2) | recuo fora do corpo do grupo (8 espaços para chave, 10 para item) | F1, C1, N3, N3b, L1 |
| 8 | nem chave nem item (3) | nem `chave: valor` nem item de lista | H2, H4, H5, H7, H8b, U3, U4, S1, V1 |
| 9 | valor fora da forma simples (3) | valor fora da forma simples (comentário, âncora, fluxo, aspas ou várias linhas) | F7, F8, H1, H6, U2, I2, I3, I4, S1 |
| 10 | recuo inesperado (3) | recuo inesperado (só cresce depois de `chave:`) | F7, F8, U3, I1, N2, Q10, `lista compacta` |
| 11 | chave com aspas ou fora de `[a-z][a-z0-9-]*` (3) | chave com aspas ou fora de `[a-z][a-z0-9-]*` | H3, H8, I5, `chave com maiúscula` |
| 12 | chave repetida (3) | chave repetida no mesmo mapa | F6, R1, R2, R3, G1, U1, U3, I6, N5 |
| 13 | `directories` (3) | `directories` não é lido | I1, Q10 |
| 14 | `directory` fora da forma (3) | `directory` fora da forma `/pasta/sub` | I7, `directory com ..`, `directory com .` |
| 15 | segundo `directory: /web` (3) | segundo `directory: /web` | U1, I4, I8, Q8, Q8b |

(As fontes são as das tabelas da `REL-FIX-029`, no teste; a lista de cada linha está truncada em nove na saída do instrumento. Os textos dos motivos são **proposta**; ver D7.)

### E. Protótipo descartável do desenho (só para medir; nada foi entregue)

Na cópia, troquei o `Set` por um `Map` índice para motivo e guardei, ao lado da lista de hoje, uma lista de `{ número, linha, motivo }` (`proto.py`, `proto.out`). **A suíte inteira do arquivo continuou 16/16**, ou seja, `unrecognized` não mudou em nenhuma das 130+ fontes. Exemplos do que o desenho produz:

- R1: `[{ número: 20, linha: "open-pull-requests-limit: 5 # max", motivo: valor fora da forma simples }]`
- R3: as três entradas, **11, 42 e 55**, com a mesma linha e o mesmo motivo
- R4: 8 entradas, a primeira (13) `- package-ecosystem: npm` com `recuo inesperado`; as seguintes (15, 20) saem como `chave repetida`, consequência do primeiro erro, não causa (Risco 2)
- R13 (CRLF): 60 entradas (as 33 linhas distintas de hoje, mais as repetidas e as em branco)
- arquivo real: nenhuma entrada

## Valor

Fecha a parte 1 da DOC-RF29-01 e o TEST-RF29-03: quem edita o `dependabot.yml` e vê o G1 vermelho passa a achar a linha, entender o motivo e saber o conserto sem abrir o código do teste. Custo: uma função de detalhes, uma tabela de 15 motivos reaproveitando fontes, uma frase de conserto, duas a sete peças de mensagem e uma refatoração de organização do G1, só em teste. Prioridade **baixa**.

## Desenho (proposta do `@sm`; a decisão é do `@po`, D1 a D7)

**Recomendado: detalhes em paralelo, `unrecognized` intacto.**

1. **Novo `fileShapeDetails(text)`** devolve `{ number, line, reason }[]`, uma entrada por linha recusada, **em ordem numérica crescente, sem tirar repetidas**. `number` é o índice do texto cru dividido por `\n`, mais 1. `line` é o `shown` de hoje. `reason` é o motivo do **primeiro** ponto que recusou a linha (cada índice é recusado uma vez só: o passo seguinte pula o que o anterior recusou, `skip`, `:155`). Cada `rejected.add(index)` vira uma marca com o motivo da tabela D.
2. **`fileShapeProblems(text): string[]` continua devolvendo o mesmo de hoje**, agora derivado de `fileShapeDetails` (as mesmas `line`, sem repetir). `analyze().unrecognized` continua `string[]` e idêntico; `analyze()` **ganha** o campo `details`. Assim os 16 testes, as 130+ fontes, a tabela do G2 e as 7 chamadas de `unrecognizedShapeMessage(string[])` ficam como estão. (Medido: protótipo 16/16.)
3. **`unrecognizedShapeMessage(lines, details?)`**: com `details`, cada linha aparece como `linha N: "texto" (motivo)` (formato exato em D7), na ordem do número; sem `details`, a lista é a de hoje. O resto do texto da mensagem fica intacto. Só o G1 e os testes novos passam `details`.
4. **Mensagem de (i), só por acréscimo**: o texto de hoje `...esperado exatamente um item npm com directory /web, achados N` fica como **prefixo** e ganha uma frase com o conserto. Ela precisa dizer: o item tem de ser **item da lista `updates:`** (a chave `updates:` na coluna 0, sem outra chave de topo entre ela e o item); escrito `  - package-ecosystem: npm` (2 espaços, traço, espaço) e, na linha de baixo, `    directory: /web` (4 espaços), **sem comentário no fim**, sem barra no fim, `npm` em minúsculas; **e um só** item assim (`achados` 2 ou mais: sobrar um); e que um item recuado a 4 espaços ou posto sob outra chave não conta. Cobre R4 a R12 (a linha B-81 cobria R4 e R5).
5. **(D3) Em (i), listar também as linhas recusadas** (com número e motivo), quando houver: em R4, R7, R8, R9 e R12 o teste já calculou a causa e a escondia.
6. **Tornar o G1 testável (D2):** mover as seis asserções do G1 (`:321-334`) para uma função `g1(text)` (mesmas asserções, mesma ordem, mesmas mensagens, mais os acréscimos acima); o teste `REL-FIX-010 AC3 G1` passa a chamar `g1(readFileSync(...))`. Os testes novos chamam `g1(textoRuim)` dentro de `assert.throws` e conferem a mensagem **do próprio G1**. Sem isso, a ligação do G1 à mensagem e a mensagem de (i) ficam sem teste que as veja (o G1 só lê o arquivo real, que passa), que é o INFO-RF40-01 da `REL-FIX-040`.
7. **TEST-RF29-03:** acrescentar à lista `pieces` do teste AC7 (`:593-606`) as peças com contexto `'Regra do arquivo (story REL-FIX-029)'` e `'Um só item com directory: /web'`; mais, se D5 = sim, as cinco peças irmãs do item C.

**Alternativas e por que não:**

| Alt | O que é | Por que não (ou quando valeria) |
|---|---|---|
| B | `fileShapeProblems` e `unrecognized` passam a `{ número, linha, motivo }[]` | É o que a linha B-81 temia: muda o tipo que as 130+ fontes comparam por `deepEqual` e o `JSON.stringify` do `checkShapeSources`; a `REL-FIX-029` o manteve de propósito. Valeria se o `@po` quiser um só canal e aceitar reescrever as tabelas. |
| C | só funções puras de mensagem (como `capturingMessage`), sem extrair o G1 | Mais barato, mas deixa a ligação do G1 sem teste (INFO-RF40-01). |
| D | motivo em código (`'char'`, `'indent'`) e texto só na mensagem | Mais estável, mas o teste das 15 amostras passa a conferir um código que ninguém lê; o texto é o que o dono vê. |
| E | motivo detalhado por linha (por exemplo, qual caractere proibido) | O `shown` já escreve o caractere como `\uxxxx` na própria linha; mais detalhe infla a tabela sem ganho. |

**Limites do desenho (declarados):** (1) o número conta quebras `\n`; um editor que também quebra em CR sozinho, U+0085, U+2028 ou U+2029 (fontes X1 a X6, W1) mostra outra contagem, e a linha mostrada traz o `\uxxxx` que explica; (2) o motivo é o do **primeiro** ponto que recusou a linha; linhas depois dela podem ser consequência (R4); (3) sem teto no tamanho da lista (D4); (4) o motivo diz a regra, não o conserto de cada caso (o conserto continua no texto geral da mensagem); (5) só a lista de recusadas e a falha de (i); as demais mensagens do G1 não mudam.

**O teste só pode importar o que já importa hoje** (`dependabot.test.ts:41-44`): `node:assert/strict`, `node:fs`, `node:path`, `node:test`. `guardrails-sem-import.test.ts` tem de continuar verde sem edição.

## O que já existe e fica como está

- Os 16 testes, a tabela do G2, as 130+ fontes da `REL-FIX-029`, as amostras P1 a P20 e o P21 da `REL-FIX-040`: **mesmo resultado, nenhuma tabela editada**.
- `unrecognized` (`string[]`), `fileShapeProblems` (devolve o mesmo), a regra de captura, `globMatches`, `globMatchesAnyCase`, `caseNote`, `capturingMessage` (a mensagem do `capturing` não ganha número: fora de escopo).
- O `.github/dependabot.yml` e as demais asserções do G1.

## Critérios de Aceitação

1. **AC1 (número e ordem):** `fileShapeDetails(text)` devolve uma entrada por linha recusada, **em ordem numérica**, com `number` = posição da linha no texto cru, contada a partir de 1 por `\n`, e `line` = o texto que `fileShapeProblems` mostra hoje. Amostras (tabela nova): R1 (`[número 20]` no arquivo real trocado), **R3** (a mesma linha em três lugares: números **11, 42 e 55**, três entradas), R2 (18 e 20, nessa ordem), uma amostra com rejeição nas linhas **9, 10 e 11** (mata ordem por texto tanto sobre o número quanto sobre o índice de base 0: `"10" < "9"`; com só 9 e 10, os índices 8 e 9 não trocam de ordem, decisão do `@po`), a amostra **J1** (linha que só a regra do nome recusa; ver AC3) e uma com linha em branco e comentário **antes** da recusada (mata a contagem só de linhas úteis). Nenhuma linha repetida some da lista de detalhes.
2. **AC2 (`unrecognized` intacto):** `fileShapeProblems(text)` e `analyze(text).unrecognized` continuam `string[]` e iguais aos de hoje em **toda** fonte existente (as 130+ da `REL-FIX-029`, as 18 amostras do G2, P1 a P20 da `REL-FIX-040`, K1 a K15); nenhuma tabela existente é editada. O arquivo real devolve `details` vazio.
3. **AC3 (motivo por ponto de recusa):** os **15** pontos de recusa da tabela D, mais a **junção da regra do nome** em `analyze` (16º motivo, `nome de grupo fora da forma (regra do nome, REL-FIX-017)` ou texto equivalente pinado), devolvem cada um o seu motivo. Uma tabela nova de **16 amostras**, cada uma reaproveitando uma fonte existente (coluna de fontes da tabela D), confere **número e motivo exatos** (texto literal, escrito no teste, não lido do código). Dois motivos diferentes nunca têm o mesmo texto. Cada índice é recusado **uma vez só** (o passo seguinte pula o que o anterior recusou): o `@dev` prova com a sonda do MB7 (recusa dupla lança erro; a suíte inteira fica verde), e o MB7 fica equivalente com essa prova. A amostra da junção é **J1** (`version: 2`, `updates:`, `  - package-ecosystem: npm`, `    directory: /web` seguido de U+00A0 escrito por escape, `    groups:`, `      - x`, `      dev:`, `        patterns: ["*"]`): `fileShapeProblems` não tem `- x` e `analyze().unrecognized` tem (medido pelo `@po`); `details` traz `- x` com o número **6** e o motivo da junção.
4. **AC4 (mensagem da recusa):** `unrecognizedShapeMessage(lines, details)`, com `details`, mostra cada linha como `linha N: "texto" (motivo)` na ordem do número, incluindo as repetidas (R3 mostra 11, 42 e 55); sem `details` devolve **exatamente** o que devolve hoje (comparação por igualdade com o texto de `f1d4375` para `['x']` e para a lista do AC7). Todas as peças que o G2, o AC7 e o AC18 conferem hoje continuam na mensagem. A mensagem não tem caractere de controle literal. Sem teto (D4).
5. **AC5 (G1 testável, ligação):** as seis asserções do G1 passam a uma função `g1(text)`, **mesma ordem, mesmas condições e mesmas mensagens**, salvo os acréscimos dos AC4, AC6 e AC7; o teste `REL-FIX-010 AC3 G1` chama `g1` com o arquivo real. Testes novos chamam `g1` com os textos R1, R2, R3, R4, R5 dentro de `assert.throws` e conferem, **na mensagem do AssertionError**: para R1 a R3, `linha N`, o texto da linha e o motivo; para R4 e R5, o prefixo `esperado exatamente um item npm com directory /web, achados 0` mais as peças do AC6. O G1 sobre o arquivo real segue verde. **Ligação (decisão do `@po`, D2):** um teste lê o próprio arquivo de teste como texto (`readFileSync(import.meta.filename)`, só `node:fs`) e confere que o corpo do teste `REL-FIX-010 AC3 G1` é só a chamada `g1(readFileSync(resolve(repoRoot, DEPENDABOT), 'utf8'))` e que o texto da mensagem de (i) aparece uma vez só no arquivo (em `g1`); sem isso, um G1 que volte ao corpo antigo ou chame `g1` com outro texto passa (MB19, medido vivo pelo `@po` sem esse teste). **Capturing (INFO-RF40-01, Q-M3 da `REL-FIX-040`):** `g1` com o texto do P21 (o arquivo real com `patterns:` `- "@Playwright/*"` no lugar da exclusão) reprova com `sem caixa` e `"@Playwright/*"` na mensagem (MB20).
6. **AC6 (conserto na falha de (i)):** a mensagem de (i) mantém o prefixo de hoje (`${DEPENDABOT}: esperado exatamente um item npm com directory /web, achados ${n}`) e acrescenta, depois dele, o conserto do desenho (item 4), conferido por peças **com contexto**: `updates:`, `package-ecosystem: npm`, `directory: /web`, `2 espaços`, `4 espaços`, `comentário` e `um só`. Amostras: R4, R5 (achados 0), R7 (achados 2), R8, R9, R10, R11, R12. Para cada uma, a falha de `g1` é a de (i) (não a de recusadas).
7. **AC7 (D3, se aceita):** na falha de (i), quando `unrecognized` não é vazio, a mensagem lista as linhas com número e motivo (R4: a primeira entrada é a linha 13, `- package-ecosystem: npm`, `recuo inesperado`; R8: `directory: /web # principal`; R9: `directory: /web/`; R12: `directories:`); quando é vazio (R5, R10, R11), não acrescenta lista.
8. **AC8 (TEST-RF29-03; Y30d e Y30f morrem):** a lista `pieces` do teste AC7 ganha `'Regra do arquivo (story REL-FIX-029)'` e `'Um só item com directory: /web'` (e, se D5 = sim, as cinco peças irmãs do item C); o G2, o AC7 e o AC18 existentes ficam como estão. Y30d, Y30f e Y30f* (e, com D5, Y30g1, Y30g2, Y30h1, Y30h2 e Y30h3) deixam vermelho ao menos um teste; Y30d2 e Y30f2 seguem mortos.
9. **AC9 (nada afrouxado):** `git diff -U0` do arquivo de teste: `-` só na assinatura de `fileShapeProblems` e na criação de `rejected` (`:152`, `:154`), nas linhas dos nove `rejected.add(index)` (`:159`, `:179`, `:180`, `:185`, `:187`, `:188`, `:204`, `:214`, `:232`), nas condições que juntam motivos diferentes num só `if` (`:203` e `:226-231`, que precisam separar o motivo), no retorno de `fileShapeProblems` (`:242-243`), em `analyze` (`:253-254`, `:265`), na assinatura e na lista de `unrecognizedShapeMessage` (`:269-270`), no G1 (`:319-335`: o `@po` recomenda transformar o corpo do teste em `g1(text)` **no lugar**, de modo que só `:319-322` saiam, medido no protótipo do `@po`; as quatro asserções de `:323-334` ficam com o mesmo texto; nenhuma asserção muda de condição nem perde texto de mensagem, só ganha o acréscimo do AC4 e do AC6), nos comentários do cabeçalho (`:13`, `:21-24`) e em `pieces` (`:593-606`) só para acrescentar; **todo o resto só `+`**. Nenhum `skip`/`todo`/`only`; `grep -c '^test('` sobe de 16 para **pelo menos 20** (tabela de números, tabela de motivos, mensagem numerada e G1 com texto ruim, ligação do G1); `grep -c 'assert\.'` só cresce; nenhuma fonte nem amostra existente editada.
10. **AC10 (casa):** só os quatro módulos `node:*` de hoje; `guardrails-sem-import.test.ts` verde sem edição; cabeçalho de guardrail (`:1-4`) intacto; o cabeçalho de limites ganha duas frases curtas (número conta `\n`; cada linha é recusada uma vez, pelo primeiro ponto).
11. **AC11 (mutantes):** cada mutante da tabela abaixo, aplicado **um por vez** a uma cópia `git archive HEAD` fora da árvore (e, para o item C, **antes** de acrescentar a peça), deixa vermelho ao menos um teste de `dependabot.test.ts`, exceto os marcados equivalentes; o `@dev` registra `pass/tests` e o teste que falhou.
12. **AC12 (gate de saída):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK."; o total sobe em **pelo menos 4** em relação à base (medir antes). `npm run check:predeploy` recomendado. Reprodução fecha por execução: em cópia, R1 a R5 e R7 a R12 dão as mensagens dos AC5 a AC7; o arquivo real fica **verde**, sem edição do `.yml` (`git diff origin/main -- .github` vazio). `git status --porcelain` limpo ao fim; `git diff --stat` só com o arquivo de teste, esta story e, no fim, o gate do `@qa` e o plano (do orquestrador).
13. **AC13 (sem invisível, sem PII):** nenhum arquivo tocado tem caractere invisível literal (conferir com o `rg -nP` da `REL-FIX-031` AC10; `\u000d` e semelhantes só como escape escrito); amostras sintéticas; nenhum `console.*` novo; nenhum arquivo escrito fora de `web/tests/unit/`.

## Mutantes e reescritas que `@dev` e `@qa` devem matar

Sobre o fonte do teste depois da implementação. Cada um em cópia, um por vez.

| Id | Mudança | Esperado | Quem mata |
|---|---|---|---|
| MB1 | número sem o `+1` (começa em 0) | vermelho | AC1 (R1: 19 em vez de 20) |
| MB2 | número conta só linhas úteis (sem brancas e comentários) | vermelho | AC1 (amostra com branca e comentário antes) |
| MB3 | `details` tira linha repetida (como `unrecognized`) | vermelho | AC1 e AC4 (R3: 11, 42, 55) |
| MB4 | `details` ordenado por texto, não por número | vermelho | AC1 (linhas 9 e 10) |
| MB5 | motivo fixo para todas as linhas | vermelho | AC3 (15 amostras) |
| MB6 | dois motivos trocados (por exemplo 12 e 13) | vermelho | AC3 |
| MB7 | motivo do último ponto, não do primeiro | **equivalente**, com prova: a sonda (recusa dupla lança erro) deixa a suíte verde. Medido pelo `@po` no protótipo: sonda 20/20 e MB7 20/20 | — |
| MB8 | a mensagem sem o número, ou sem o motivo | vermelho | AC4, AC5 |
| MB9 | a mensagem emparelha número com a linha seguinte (deslocado em um) | vermelho | AC4 (R2: 18 com `time`, 20 com `open-pull...`) |
| MB10 | `unrecognizedShapeMessage` sem `details` muda o texto de hoje | vermelho | AC4 (igualdade com o texto de `f1d4375`) |
| MB11 | `unrecognized` ou `fileShapeProblems` passa a devolver objeto/trazer número | vermelho | AC2 (as 130+ fontes) |
| MB12 | o G1 chama a mensagem sem `details` (esquece de passar) | vermelho | AC5 (R1 a R3 via `g1`) |
| MB13 | o G1 sem a asserção (i) acrescentada, ou com o prefixo de hoje mudado (`achados` vira `encontrados`) | vermelho | AC5, AC6 |
| MB14 | a frase de (i) sem `updates:`, sem `2 espaços`, sem `4 espaços` ou sem `comentário` | vermelho | AC6 (peças com contexto) |
| MB15 | (D3) a lista de recusadas some da falha de (i) | vermelho | AC7 (R4, R8, R9, R12) |
| MB16 | (D3) a lista aparece em (i) mesmo com `unrecognized` vazio (R5, R10, R11) | vermelho | AC7 |
| MB17 | `g1` troca a ordem de (i) e da asserção de recusadas | vermelho | AC5 (R4: a falha é a de (i)) |
| MB18 | a linha que só a junção da regra do nome acrescenta fica sem entrada em `details` (ou a junção é removida) | vermelho | AC1, AC3 (J1) |
| MB19 | o teste `REL-FIX-010 AC3 G1` volta ao corpo antigo (com `g1` só para os testes novos), ou chama `g1` com outro texto | vermelho | AC5 (ligação). Sem esse teste, **vivo** (medido pelo `@po`, PO-M5 e PO-M5b) |
| MB20 | `g1` troca `capturingMessage(capturing, groups)` por texto fixo | vermelho | AC5 (P21 via `g1`; Q-M3 da `REL-FIX-040`) |
| Y30d, Y30f, Y30f* | do gate da `REL-FIX-029` (item C) | vermelho | AC8 |
| Y30g1, Y30g2, Y30h1, Y30h2, Y30h3 | irmãos medidos no item C (D5) | vermelho | AC8 |
| Y30a a Y30c, Y30d2, Y30f2, MR-m e N9, N10 | do gate da `REL-FIX-029` (mensagem) | seguem mortos | testes de hoje |
| M12, M13, M18, M19 | da `REL-FIX-040` (mensagem do `capturing`) | seguem mortos | testes de hoje |

O `@qa` ainda aplica, no `.yml` da cópia, R1 a R5 e R7 a R13 e confere, **pelo texto do AssertionError**, que cada um reprova onde o AC diz.

## Tarefas (TDD)

- [x] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story inteira, `dependabot.test.ts` inteiro (819 linhas), o gate da `REL-FIX-029` (DOC-RF29-01, TEST-RF29-03, `:489-492`) e a story e o gate da `REL-FIX-040` (INFO-RF40-01).
- [x] Cópia `git archive HEAD` fora da árvore, `web/node_modules` por link; medir a base: `dependabot.test.ts` **16/16**, `npm test` (anotar o total), `assert.` (37) e `^test(` (16).
- [x] **Vermelho:** escrever os testes novos contra o código de hoje: tabela de números (AC1) e de 15 motivos (AC3), mensagem numerada (AC4), `g1` com R1 a R5 e R7 a R12 (AC5 a AC7), peças com contexto (AC8). Ver todos vermelhos pelo motivo certo (falta de `details`, de motivo, de conserto), e os 16 de hoje verdes.
- [x] **Verde, passo 1:** `fileShapeDetails` com motivo por ponto; `fileShapeProblems` derivado; `analyze().details`; suíte 16/16 (AC2).
- [x] **Verde, passo 2:** `unrecognizedShapeMessage(lines, details?)`; conferir a igualdade com o texto de hoje sem `details` (AC4).
- [x] **Verde, passo 3:** extrair `g1(text)` no lugar; frase de (i); (D3) lista em (i); testes do AC5 a AC7 verdes, inclusive a ligação (leitura do próprio arquivo) e o P21 via `g1`.
- [x] Junção da regra do nome: **não** remover; dar número e motivo à linha que ela acrescenta (J1); sonda do MB7 rodada em cópia e registrada.
- [x] **Verde, passo 4:** as peças do AC8 (e as irmãs, D5), acrescentadas **depois** de rodar os mutantes de cada uma sem a peça (ver o vivo, depois a peça, ver o morto).
- [x] Comentário do cabeçalho: duas frases (AC10).
- [x] Aplicar MB1 a MB20, Y30d, Y30f, Y30f*, os irmãos (D5) e as regressões da tabela, em cópia, um por vez; R1 a R5 e R7 a R13 no `.yml` da cópia; registrar `pass/tests` e o teste que falhou.
- [x] Conferir AC9, AC10 e AC13 (`git diff -U0`, contagens, `rg -nP`).
- [x] Da raiz: `npm run lint`, `npm run typecheck`, `npm test` (procurar "Piso de cobertura: OK.").
- [x] Marcar as caixas, preencher a File List e o Dev Agent Record.

## Riscos

1. **Teste que passa pela razão errada.** Os 15 motivos são pinados por amostra com texto literal; o risco é trocar dois e ninguém ver (MB6). A tabela do AC3 tem uma amostra por ponto e confere número **e** motivo.
2. **Motivo em cascata engana.** Em R4 (item de `updates` com recuo de 4), a primeira linha recusada (13) diz `recuo inesperado`, e as seguintes (15, 20) dizem `chave repetida`, consequência do primeiro erro. O número ordena a leitura: o primeiro é a causa. Declarado nos limites e na mensagem de (i) (a frase de conserto vem **antes** da lista).
3. **Mensagem longa.** Com CRLF, a lista passa de 33 linhas distintas (2.970 caracteres hoje) para 60 entradas numeradas: **8.440 caracteres** no protótipo do `@po` (o `@sm` estimava 5 a 6 mil; o número exato depende do texto dos motivos). A `REL-FIX-029` decidiu "sem teto" (`[AUTO-DECISION]` do `@dev`); D4.
4. **Extrair o G1 mexe em linhas existentes.** As seis asserções são movidas, não alteradas; o AC9 diz onde `-` é permitido e o AC5 pede o mesmo resultado sobre o arquivo real. Quem revisa o `git diff` deve ler como "movido".
5. **Numeração diferente do editor** (CR sozinho, U+0085, U+2028, U+2029): limite 1; a linha mostrada traz o `\uxxxx`.
6. **Texto do motivo muda depois.** Um motivo reescrito exige editar a tabela do AC3: é o efeito desejado (mudança por escrito), como no grupo Q da `REL-FIX-029`.
7. **Conflito de rebase.** Outra story no mesmo arquivo (a `REL-FIX-040` acabou de mexer) muda as mesmas regiões; quem entrar depois reconcilia o `git diff`.
8. **Contagem de testes** muda sozinha se outra story entrar antes: o AC12 usa "pelo menos" e diferença.
9. **(`@po`) `g1` que não é o G1.** Extrair a função cria um jeito novo de errar: o teste do arquivo real deixar de passar por ela (MB19). A ligação do AC5 fecha isso por leitura do próprio arquivo; o custo é que renomear o teste G1 ou a chamada exige editar esse teste, por escrito.

## Fora de escopo

- Qualquer mudança em `.github/dependabot.yml`, em `web/src`, `supabase/`, workflows ou `.aiox-core/`; editar o plano, os gates ou as stories anteriores (do orquestrador e do `@qa`).
- **Número da linha na mensagem do `capturing`** (a da `REL-FIX-040`): os grupos vêm de `updateItems`/`groupsOf`, que tiram comentários e o `- ` e perdem o índice; trazer o número exige carregar o índice em `Group`. A 040 decidiu mostrar o texto do padrão (D2) e basta para achar a linha num arquivo de 60. Se o `@po` quiser, **B-99**, baixa prioridade; esta story não a abre (D8).
- Afrouxar a gramática da `REL-FIX-029` (grupo Q: comentário no fim, `directories`, `group-by`...); a mensagem continua mandando abrir story.
- `capturingMessage` e `caseNote` (`REL-FIX-040`), exceto não quebrá-los.
- Motivo por **caractere** dentro de uma linha (o `\uxxxx` do `shown` já o mostra).
- O resíduo da B-13 (PR individual real do `@playwright/test`).

## Não conferido

- `npm test` da raiz, `lint` e `typecheck` com o protótipo: **não rodados**; rodei só `dependabot.test.ts` (16/16 na base e no protótipo). O `@dev` mede.
- CI do PR e do `main`; Windows e macOS; Node diferente de 22.23.5.
- Como cada editor numera linhas com CR sozinho, U+0085, U+2028 e U+2029 (limite 1): por raciocínio, não medido.
- O tamanho da mensagem com 60 entradas (estimativa; AC12 pede a medida).
- ~~Se algum dia a junção `nameLines` de `analyze` acrescenta uma linha que `fileShapeProblems` não tem.~~ **Respondido pelo `@po`:** acrescenta, na amostra J1 (o passo 1 recusa `directory: /web` com U+00A0 no fim, o passo 2 deixa de ver o item como `/web`, e o `scalar` de `analyze`, que apara com `\s`, ainda vê `/web`); a junção **fica** e a linha ganha número e motivo (AC3, MB18).
- O que o Dependabot de verdade faz com cada uma das formas R4 a R12: nada rodou nele; a mensagem só diz o que o **teste** exige.

## Invariantes respeitados

Conferidos contra `.claude/CLAUDE.md`: (1) **migrations append-only**: nenhuma tocada; (2) **tenancy**: sem dado clínico, rota nem banco; (3) **service role**: não usada; (4) **cron**: não tocado; (5) **calculadoras não homologadas**: não tocadas; (6) **nada em produção sem runbook**: só teste unitário, sem credencial e sem rede em tempo de teste; (7) **sem PII**: o teste lê só o `dependabot.yml` (texto de configuração público) e a mensagem mostra linhas dele; amostras sintéticas. Constituição: III (story-driven), IV (sem invenção: cada afirmação tem execução, linha de arquivo ou está em "Não conferido"), V (qualidade: gate `lint`, `typecheck`, `test`).

## File List (prevista)

- `web/tests/unit/guardrails/dependabot.test.ts` (função `fileShapeDetails`, retorno de `fileShapeProblems`, `analyze().details`, assinatura de `unrecognizedShapeMessage`, função `g1`, frase de conserto de (i), tabela de 15 motivos, tabela de números, testes de mensagem e de `g1`, peças do AC8, cabeçalho)
- `docs/stories/REL-FIX-044.guardrail-dependabot-mensagem-numero-e-motivo.md` (esta story: caixas, File List, Dev Agent Record, Change Log, Status)
- no fim, pelo orquestrador e pelo `@qa`: `docs/qa/gates/REL-FIX-044-...yml` e `docs/plano-conclusao-2026-12.md` (B-81 Concluída)

Nenhum arquivo de `web/src`, `supabase/`, `.github/` nem `.aiox-core/` muda.

## Decisões abertas para o `@po` (propostas do `@sm`; decididas em "Decisões do `@po`", que prevalece)

| # | Decisão | Proposta do `@sm` | Motivo |
|---|---|---|---|
| D1 | Desenho: detalhes em paralelo (`unrecognized` intacto), ou mudar o tipo de `fileShapeProblems`/`unrecognized` | **Paralelo** | Protótipo 16/16; as 130+ fontes seguem comparando `string[]`, que é o que a linha B-81 pede ("seguem com o mesmo `unrecognized`") |
| D2 | Extrair o G1 numa função `g1(text)` | **Sim** | É o único jeito de testar a mensagem de (i) e a ligação do G1 à mensagem; sem isso, repete o INFO-RF40-01. Custo: seis asserções movidas |
| D3 | A falha de (i) também lista as linhas recusadas (número e motivo) | **Sim** | O teste já as calculou e as esconde em R4, R7, R8, R9 e R12; uma linha de código a mais |
| D4 | Teto no tamanho da lista | **Sem teto** | Mantém a decisão da `REL-FIX-029`; o CRLF é o pior caso e é raro. Se o `@po` preferir teto (por exemplo, 20 e "e mais N"), vira mutante a mais |
| D5 | Peças irmãs de Y30 (`dependency-type` ×2, `entre aspas` ×3) entram no AC8 | **Sim** | Mesma causa, cinco peças a mais, medidas vivas (item C) e mortas com a peça. Sem elas, o TEST-RF29-03 fecha só em 2 de 7 |
| D6 | Estimativa | **0,4 d** (a linha diz 0,25 d) | 15 motivos com amostra, números, mensagem, `g1`, 17 mutantes novos e a bateria R1 a R13; se D2 = não e D3 = não, 0,3 d |
| D7 | Formato `linha N: "texto" (motivo)` e os 15 textos do item D | **Como propostos**, ajustáveis pelo `@dev` desde que pinados no teste | O dono lê o texto; o teste o fixa |
| D8 | Abrir **B-99** para o número da linha no `capturing` | **Não** | O texto do padrão basta (D2 da 040); reabrir se alguém tropeçar |

## Validação do `@po`

**Veredito: GO, 8/10** (2026-12-08, Pax). Story só de teste, bem levantada: a reprodução (R1 a R13), os Y30 vivos, as cinco peças irmãs e os 15 pontos de recusa conferem por execução. O `@po` fez um protótipo completo e descartável do desenho (detalhes em paralelo, mensagem numerada, `g1` extraído, frase de (i), lista em (i), peças) com testes, e achou quatro coisas que a story não pegava: (1) um `g1` que não é o G1 do arquivo real passa sem teste vermelho (MB19); (2) a junção da regra do nome em `analyze` **não** é morta (J1), e a story deixava o `@dev` removê-la; (3) a amostra "linhas 9 e 10" não mata ordem por texto sobre o índice; (4) o AC9 não liberava linhas que o desenho precisa mudar. Corrigidos nos AC1, AC3, AC5, AC9 e AC12, nos mutantes MB7 e MB18 a MB20, nas tarefas, nos riscos e no "Não conferido".

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Título claro e objetivo | PASS | Diz o que muda (número, motivo, conserto, peças) e que é só teste |
| 2 | Descrição completa | PASS | Linguagem simples e código; linhas citadas conferidas nesta árvore (`rejected.add` em `:159`, `:179`, `:180`, `:185`, `:187`, `:188`, `:204`, `:214`, `:232`; chamadores de `unrecognizedShapeMessage` em `:322`, `:373`, `:586`, `:587`, `:592`, `:697`, `:814`; 16 testes; `assert.` 37) |
| 3 | ACs testáveis | PARCIAL (corrigido pelo `@po`) | AC1: "linhas 9 e 10" não mata ordenação por texto do índice de base 0 (índices 8 e 9); passa a 9, 10 e 11. AC3: "linha recusada em dois passos" não acontece (sonda), virou prova de equivalência; ganhou o 16º motivo (junção, J1). AC5: faltava prender que o G1 do arquivo real **é** o `g1` testado |
| 4 | Escopo (dentro e fora) | PASS | Um arquivo de teste; `.yml`, `web/src`, `capturing` com número e B-13 fora |
| 5 | Dependências | PASS | `REL-FIX-029` Done e `REL-FIX-040` Done (PR #105); `origin/main` em `136d8b7` sem diff no teste nem no `.yml` desde `f1d4375` |
| 6 | Estimativa | PASS (decidida) | 0,4 d (D6) |
| 7 | Valor | PASS | Fecha a parte 1 da DOC-RF29-01, o TEST-RF29-03 e, de quebra, o Q-M3 do INFO-RF40-01 |
| 8 | Riscos | PARCIAL (corrigido) | Riscos 1 a 8 certos; o 3 medido (8.440 caracteres, não 5 a 6 mil); o `@po` acrescentou o 9 (`g1` que não é o G1) |
| 9 | Critério de pronto | PASS | `lint`, `typecheck`, `test` com "Piso de cobertura: OK.", `^test(` pelo menos 20, mutantes com `pass/tests` |
| 10 | Alinhamento com o plano | PASS | Divergências conferidas abaixo; linha B-81 corrigida em "Texto proposto para o plano" |

Executor `@dev`, gate `@qa`. Sem UI, sem segurança nova, sem banco, sem PII. CodeRabbit: não se aplica.

### Conferido por execução

Cópias `git archive HEAD` de `f832974` fora da árvore (`base`, `work`, `proto`), `web/node_modules` por link, Node 22.23.5. Scripts e saídas no rascunho `po-b81/` da sessão (não versionado): `h/cases.mjs`, `h/repro.ts`, `h/g1run.mjs`, `h/mut.mjs`, `h/y30.json`, `h/proto.py`, `h/newtests.ts`, `h/pomut.json`, `h/pomut2.json`, `h/junction.ts`, `h/len.ts`. O `.yml` e o teste das cópias foram restaurados e conferidos por `cmp`; a árvore de trabalho não foi tocada fora desta story.

1. **Base:** `dependabot.test.ts` 16/16; `^test(` 16; `assert.` 37; `.github/dependabot.yml` com 60 linhas, 0 recusas.
2. **Lista funde linhas iguais:** R3 (as três `open-pull-requests-limit: 3` com ` # max`, linhas 11, 42 e 55) dá **uma** entrada em `unrecognized`. R1 dá 1, R2 dá 2 (`time: 09:15` antes), R13 (CRLF) dá 33 e mensagem de 2.970 caracteres. Confere com o `@sm`.
3. **Oito formas da falha de (i) sem conserto:** o G1 rodado com o `.yml` da cópia trocado reprova em R4, R5, R7 a R12 com **só** `esperado exatamente um item npm com directory /web, achados N` (N = 2 em R7, 0 nos demais) mais o diff `N !== 1`. Linhas recusadas já calculadas e escondidas: R4 (8), R7 (1), R8 (1), R9 (1), R12 (2); nenhuma em R5, R10, R11. Confere.
4. **Y30 e irmãos vivos hoje:** Y30d, Y30f, Y30f*, Y30g1, Y30g2, Y30h1, Y30h2 e Y30h3 **16/16 (vivos)**; Y30d2 15/16 e Y30f2 14/16 (mortos). (O Y30h2 tem de ser aplicado sobre `entre aspas simples, ' +`, porque o texto está partido em duas linhas do fonte.) Confere.
5. **Protótipo do `@po`** (desenho completo, não só os detalhes): `Map` índice para motivo, `fileShapeDetails`, `fileShapeProblems` derivado, `analyze().details` com a junção, `unrecognizedShapeMessage(lines, details?)`, `g1(text)` feito do corpo do teste G1 no lugar, frase de (i), lista em (i), peças do AC8 e quatro testes novos mais o de ligação. Os **16 testes de hoje seguem verdes sem edição** de tabela, e a suíte fica **20/20**; `tsc --noEmit` e `eslint` do arquivo, verdes. `git diff -U0` do protótipo: `-` só em `:152`, `:154`, `:159`, `:179-180`, `:185`, `:187-188`, `:203-204`, `:214`, `:226-232`, `:242-243`, `:254`, `:265`, `:269-270` e `:319-322` (daí o AC9 corrigido). R13 com detalhes: 60 entradas, **8.440 caracteres**.
6. **Pontos de recusa:** com uma amostra por ponto tirada das fontes existentes (X1, Q15, N1, F4, A1, A2, C1, H2, F7, F7 2ª linha, `chave com maiúscula`, R1, I1, `directory com ..`, Q8b), cada um dá o seu motivo e os 15 textos são distintos. Confere com a tabela D do `@sm`. A sonda (recusa dupla lança erro) deixa a suíte **20/20**: nenhum índice é recusado duas vezes em nenhuma fonte; o MB7 é equivalente.
7. **Junção viva (J1):** `fileShapeProblems` = `directory: /web\u00a0`, `dev:`, `patterns: ["*"]`; `analyze().unrecognized` acrescenta `- x`; `webItems` 1. A junção não é rede morta.

### Mutantes próprios do `@po` (no protótipo, um por vez, suíte do arquivo)

| Id | Mudança | Resultado | Quem matou |
|---|---|---|---|
| PO-M1 | `details` ordenado pelo texto da linha | MORTO 18/20 | fontes da `REL-FIX-029` (via `fileShapeProblems` derivado) |
| PO-M1b | `sort()` sem comparador (índice como texto) | MORTO 19/20 | só as burlas; a amostra 9, 10, 11 de `analyze` não o vê porque `analyze` reordena (por isso o AC1 pede a amostra na própria `fileShapeDetails`) |
| PO-M2 | número a partir de 0 | MORTO 18/20 | números e mensagem do G1 |
| PO-M3 | motivos de "chave repetida" e "directories" trocados | MORTO 18/20 | tabela de motivos e G1 (R12) |
| PO-M3b | "valor fora da forma" trocado por "recuo inesperado" | MORTO 18/20 | tabela de motivos e G1 (R1) |
| PO-M4 | `details` volta a fundir linhas iguais | MORTO 18/20 | números (R3) e G1 (11, 42, 55) |
| PO-M5 | teste G1 volta ao corpo antigo, `g1` só para os testes novos | **VIVO 19/19** sem o teste de ligação; MORTO 19/20 com ele | ligação (AC5) |
| PO-M5b | teste G1 chama `g1` com o texto real alterado | **VIVO 19/19** sem o teste de ligação; MORTO 19/20 com ele | ligação (AC5) |
| PO-M6 | primeiro motivo vence em vez do último (MB7) | equivalente 20/20 | sonda: nenhuma recusa dupla |
| PO-M7 | junção sem entrada em `details` (MB18) | MORTO 19/20 | J1 |
| PO-M8 | G1 sem `details` (MB12) | MORTO 19/20 | G1 (R1 a R3) |
| PO-M9 | lista em (i) mesmo vazia (MB16) | MORTO 19/20 | G1 (R5, R10, R11) |
| PO-M10 | recusadas antes de (i) (MB17) | MORTO 19/20 | G1 (R4) |
| PO-M11 | número conta só linhas úteis (MB2) | MORTO 18/20 | branca e comentário antes |
| PO-M12 | G1 sem `capturingMessage` (MB20, Q-M3) | MORTO 19/20 | P21 via `g1` |
| PO-M13 | número emparelhado com a linha seguinte (MB9) | MORTO 11/20 | fontes, números e G1 |
| Y30d, Y30f, Y30f*, Y30g1, Y30g2, Y30h1, Y30h2, Y30h3 | com as sete peças do AC8 | MORTOS 19/20 (Y30f2 18/20) | AC7 da `REL-FIX-029` |

### Divergências do `@sm` (a) a (f)

1. **(a) a lista funde linhas iguais:** confirmada (R3).
2. **(b) oito formas em (i), não duas:** confirmada (R4, R5, R7 a R12).
3. **(c) "o desenho evita as duas coisas":** **meia verdade.** Evita mudar o tipo de `fileShapeProblems` e de `unrecognized` (protótipo 20/20 sem tabela editada). Mas muda, sim, o argumento de mensagem do G1: em (i) e na asserção de recusadas, só por acréscimo (prefixo de (i) igual; a lista de recusadas no G1 troca `"texto"` por `linha N: "texto" (motivo)`, que ainda contém `"texto"`). É o que a linha B-81 pede; a linha corrigida diz isso.
4. **(d) o que a `REL-FIX-040` mudou:** confirmada (16 testes, `assert.` 37, `capturingMessage`/`caseNote`, número só nas recusadas).
5. **(e) `closure_rel_fix_040` fora do gate da 029:** **desatualizada.** Valia em `f1d4375`; o bloco está no gate da `REL-FIX-029` em `origin/main` `136d8b7` (e na branch `claude/modest-dijkstra-56jew1`), colado pelo orquestrador depois do merge do PR #105. Nada a fazer nesta story.
6. **(f) estimativa:** 0,4 d (D6).

### Não conferido pelo `@po`

- A implementação do `@dev`: o protótipo é descartável; textos, nomes e forma das tabelas são do `@dev`, dentro dos AC.
- `npm test` da raiz, `npm run lint` e `npm run typecheck` da raiz com o protótipo: rodei só o arquivo (`node --test`), `tsc --noEmit` do `web/` e `eslint` do arquivo.
- CI, outras plataformas, Node diferente de 22.23.5; o que o Dependabot real faz com R4 a R12.

## Decisões do `@po`

Prevalecem sobre as propostas do `@sm` e sobre o texto antigo da story onde houver conflito.

| # | Decisão | Motivo |
|---|---|---|
| D1 | **Paralelo**: `fileShapeDetails` ao lado; `fileShapeProblems` e `unrecognized` seguem `string[]` e iguais | Protótipo do `@po`: os 16 testes e as 130+ fontes sem edição, 20/20; mudar o tipo reescreveria as tabelas e o `JSON.stringify` do `checkShapeSources` sem ganho |
| D2 | **Sim, extrair `g1(text)`, no lugar, com o teste de ligação** | Só **reorganiza**, não afrouxa: as seis asserções ficam com a mesma condição e a mesma ordem; as quatro de `:323-334` nem mudam de texto (protótipo: `-` só em `:319-322`); as mensagens de (i) e de recusadas só ganham texto. O risco novo é o G1 do arquivo real deixar de ser o `g1` testado (PO-M5 e PO-M5b vivos sem ligação); por isso o AC5 exige o teste que lê o próprio arquivo. Sem extrair, a mensagem de (i) e a ligação ficam sem teste (INFO-RF40-01); com ela, o Q-M3 da `REL-FIX-040` também morre (P21 via `g1`) |
| D3 | **Sim**, (i) lista as recusadas quando houver | Em R4, R7, R8, R9 e R12 a causa já está calculada; o protótipo mostra R4 (linha 13, recuo inesperado) e R7 (linha 63, segundo `directory: /web`) |
| D4 | **Sem teto** | Mantém a decisão da `REL-FIX-029`; o pior caso (CRLF) mede 8.440 caracteres e é raro; o motivo `caractere proibido` repetido em 60 entradas é feio mas exato |
| D5 | **Sim**, as cinco peças irmãs entram no AC8 | Medidas vivas hoje e mortas com a peça; a mesma causa do TEST-RF29-03 |
| D6 | **0,4 d** (a linha dizia 0,25 d) | 16 motivos com amostra, números, mensagem, `g1` com ligação, frase de (i), 20 mutantes novos e a bateria R1 a R13; o protótipo do `@po` mostra que cabe, mas não é 0,25 d |
| D7 | **Formato `linha N: "texto" (motivo)` e os textos da tabela D**, mais o 16º (junção); ajustáveis pelo `@dev` desde que pinados no teste e distintos | O dono lê o texto; o teste o fixa |
| D8 | **Sem B-99** | O texto do padrão basta para achar a linha do `capturing` num arquivo de 60 linhas (D2 da `REL-FIX-040`); nada medido pede mais. Reabrir se alguém tropeçar |

**Arquivo que o `@dev` toca:** `web/tests/unit/guardrails/dependabot.test.ts` (16 para pelo menos 20 testes; `-` só nas linhas do AC9), mais esta story (caixas, File List, Dev Agent Record). A File List prevista não muda.

## Texto proposto para o plano

**Decisão do `@po`:** a linha B-81 precisa de correção (oito formas em (i), linhas iguais fundidas, `g1` com ligação, junção da regra do nome, peças irmãs, estimativa 0,4 d). **Nenhuma linha nova** (D8: sem B-99).

**Linha B-81 corrigida** (substitui a de `docs/plano-conclusao-2026-12.md:138`; 6 colunas e 7 barras, nenhuma barra dentro de célula):

```
| B-81 | Guardrail do `dependabot.yml` depois da `REL-FIX-029` (B-53) e da `REL-FIX-040` (B-74), story `REL-FIX-044`, GO 8/10 do `@po`, mensagem da falha (parte 1 da DOC-RF29-01 e TEST-RF29-03 do gate `docs/qa/gates/REL-FIX-029-guardrail-do-dependabot-recusa-forma-nao-reconhecida-no-corpo-do-grupo.yml`; Q-M3 do INFO-RF40-01 do gate da `REL-FIX-040`): a lista de linhas recusadas não traz o número da linha (contado a partir de 1) nem o motivo de cada linha, e funde linhas iguais (as três `open-pull-requests-limit: 3 # max` aparecem como uma); a falha da asserção (i) do G1 ("esperado exatamente um item npm com directory /web, achados 0") não diz o que fazer em oito formas (item fora de `updates`, `updates` com recuo de 4, dois itens, comentário no fim de `directory`, `/web/`, `NPM`, sem `directory`, `directories`) e esconde as linhas recusadas que já calculou; nenhum teste vê a mensagem de (i) nem a ligação do G1 às mensagens, porque o G1 só lê o arquivo real, verde. Y30d e Y30f (e as peças `dependency-type` e `entre aspas`, repetidas na mensagem) vivem com 16/16. Conserto: o teste guarda número e motivo por linha (15 pontos de recusa e a junção da regra do nome, que não é rede morta) ao lado do `unrecognized`, que não muda de tipo nem de conteúdo; a recusa passa a mostrar `linha N: "texto" (motivo)`, inclusive as repetidas; a mensagem de (i) ganha, só por acréscimo, o conserto (item da lista `updates:`, `  - package-ecosystem: npm`, `    directory: /web`, um só, sem comentário no fim) e a lista das recusadas; o G1 vira a função `g1`, chamada pelo teste do arquivo real (ligação conferida lendo o próprio arquivo) e pelos testes com texto ruim; o teste da mensagem confere `Regra do arquivo (story REL-FIX-029)`, `Um só item com directory: /web` e as cinco peças irmãs com contexto. Só o arquivo de teste muda. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-53 | 0,4 d | cada linha recusada aparece na mensagem com o número e o motivo (a repetida, em cada lugar); a falha de (i) diz o conserto nas oito formas; o teste do G1 do arquivo real só chama `g1`; as fontes da `REL-FIX-029` e as amostras da `REL-FIX-040` seguem com o mesmo `unrecognized`; o `dependabot.yml` atual continua verde; os mutantes Y30d e Y30f morrem; lint, typecheck e test verdes |
```

**Quando implementada:** o `@qa` preenche o veredito e o `N/N` do `npm test` no início da célula de descrição, como nas demais linhas; as outras colunas ficam como acima.

## Registro do `@sm`

Lista de conferência `story-draft-checklist` (seções 1 a 5; a 6, CodeRabbit, é condicional e as stories deste projeto não a usam): (1) objetivo, origem e dependências: sim; (2) arquivos, interfaces e exceções ao padrão (`unrecognized` intacto, `details` em paralelo, `g1` extraído): sim; (3) referências com arquivo:linha de `f1d4375`, dos gates das 029 e 040 e do protótipo medido: sim; (4) autossuficiente, com termos explicados, 15 motivos, limites e 13 casos de reprodução: sim; (5) testes: 13 casos medidos, 17 mutantes novos mais os de regressão, 13 critérios: sim. Veredito do `@sm`: **pronta para o `@po`**, com D1 a D8 abertas.

**Divergências entre a linha B-81 e o código:**

(a) A linha diz "hoje a linha mostrada é única no arquivo": vale para o arquivo real, mas a lista **funde linhas iguais** (R3), então o número é necessário mesmo com 60 linhas. (b) A linha cobre (i) para "item fora de `updates` e `updates` com recuo de 4" (R5, R4); medi **oito formas** que reprovam (i) sem dizer o conserto (R4, R5, R7 a R12). (c) A linha diz que a mudança "mexe no argumento de mensagem do G1 ou no tipo do que `fileShapeProblems` devolve": o desenho evita as duas coisas (`details` em paralelo; `fileShapeProblems` e `unrecognized` iguais), mas **extrai o G1** numa função, porque sem isso a mensagem de (i) e a ligação do G1 não têm como ser testadas (o G1 só lê o arquivo real, verde). (d) O que a `REL-FIX-040` já mudou: 13 para 16 testes (a base do AC9 e do AC12 é 16 e `assert.` 37), a mensagem do `capturing` virou `capturingMessage`/`caseNote`, e ela deixou o número da linha para a B-81 **só nas linhas recusadas**; a lista de linhas do arquivo mudou de lugar (a linha B-81 não cita linha de arquivo, então nada a corrigir, mas as citações dos gates da 029 estão desatualizadas). (e) O bloco `closure_rel_fix_040`, proposto no gate da 040 (`closure_proposals`), **ainda não está no gate da 029** no `main` (`grep` sem achado): é pendência do orquestrador, não desta story. (f) A linha B-81 estima 0,25 d; D6 propõe 0,4 d.

## Dev Agent Record

**Agente:** Dex (`@dev`), modelo Claude Opus 5.5, 2026-12-08, modo YOLO com TDD. Worktree `local/b81`, rebaseado sobre `origin/main` `136d8b7` no início e de novo sobre `6e867d3` (PR #107, B-77, que entrou durante o trabalho; nenhum arquivo em comum). Evidências (não versionadas): rascunho `dev-b81/` da sessão (`red.out`, `green.out`, `j2-red.out`, `base-y30.out`, `red-y30.out`, `mb-final.out`, `y30-final.out`, `reg-final.out`, `mb18-reforco.out`, `battery.out`, `r13-msg.txt`, `base-dump.json`, `work-dump.json`, `gate-*.out`, `base2-npm-test.out`; scripts em `h/`). Mutantes e bateria em cópias `git archive` fora da árvore, `web/node_modules` por link; o teste e o `.yml` da cópia restaurados e conferidos por `cmp` depois de cada lote.

### Base medida

`dependabot.test.ts` 16/16; `^test(` 16; `assert.` 37; 819 linhas. `npm test` da raiz: 1969/1969 sobre `136d8b7` e **1972/1972** sobre `6e867d3` (a base do gate final). Y30d, Y30f, Y30f*, Y30g1, Y30g2, Y30h1, Y30h2 e Y30h3 vivos 16/16; Y30d2 15/16 e Y30f2 14/16 (confere com o `@sm` e o `@po`).

### Vermelho, depois verde

1. **Vermelho** (commit `6a3fe5c`): seis testes novos e as sete peças do AC8. Saída: 16 de hoje verdes, 6 novos vermelhos pelo motivo certo: `fileShapeDetails is not defined` (AC1), `details` indefinido (AC3), a mensagem com `details` igual à de hoje (AC4, R2), `g1 is not defined` (AC5, AC6/AC7) e o corpo antigo do G1 (ligação). As duas igualdades sem `details` do AC4 já passavam (o texto de hoje copiado confere). As peças do AC8 passam por natureza (estão na mensagem); o vermelho delas é o dos mutantes: com as peças, Y30d, Y30f, Y30f* e os cinco irmãos morrem no teste `REL-FIX-029 AC7` (antes, vivos 16/16).
2. **Verde** (commit `e1a7377`): o desenho D1 a D3. 22/22; `tsc` e `eslint` verdes.
3. **Reforço J2** (commit `3b9dcae`): achei, ao escrever os mutantes, que uma linha de nome com tabulação no fim (`      - x` seguida de U+0009) é recusada pelo passo 1 como `- x\u0009` e acrescentada pela junção como `- x`; a minha primeira busca do número pulava as linhas já recusadas e dava **0**. Teste J2 primeiro (vermelho: `[0, '- x', ...]`), depois o conserto: a junção pula só as linhas que ela mesma já usou, e não acrescenta entrada quando a linha escolhida já está nos detalhes com o mesmo texto. No mesmo commit, duas conferências em todas as fontes (129 da `REL-FIX-029`, mais J1 a J3): cada número aponta a linha do texto cru que a entrada mostra, e os textos de `details` (sem repetir) são os de `unrecognized`.
4. **Reforço J3** (commit `2b6260a`): o mutante MB18d (junção sem o conjunto das linhas usadas) vivia 22/22; J3 (`- x` duas vezes, só a junção recusa) o mata 21/22.

### Decisões

- [AUTO-DECISION] Textos dos motivos (D7) → os da tabela D da story, com os parênteses propostos, mais o 16º `nome de grupo fora da forma (regra do nome, REL-FIX-017)`; pinados como texto literal no teste do AC3 (16 distintos). (motivo: o `@po` aceitou a tabela D; o parêntese diz a regra ao dono)
- [AUTO-DECISION] Primeiro motivo vence, com a guarda `if (!rejected.has(index))` → mantida, embora a sonda prove que não há recusa dupla (MB7 equivalente). (motivo: o código diz a regra da story, "cada linha é recusada uma vez, pelo primeiro ponto", sem depender da prova)
- [AUTO-DECISION] Mensagem de (i) → o prefixo de hoje, seguido de `. Conserto: ...` (item da lista `updates:`, `updates:` na coluna 0, `"  - package-ecosystem: npm"` com 2 espaços e `npm` em minúsculas, `"    directory: /web"` com 4 espaços, sem barra e sem comentário no fim, um só item, recuado a 4 ou sob outra chave não conta) e, com linha recusada, ` Linhas fora da forma (a primeira é a causa provável; as seguintes podem ser consequência): linha N: "texto" (motivo), ...` (Risco 2 dito na própria mensagem). O teste confere o começo `achados N. Conserto: ` (MB13) e nove peças com contexto.
- [AUTO-DECISION] AC4, "igualdade com o texto de `f1d4375`" → o texto de hoje copiado no teste, palavra por palavra, como função da lista (`today(list)`); com `details`, a mensagem inteira é `today(lista numerada)`. (motivo: o teste só importa `node:*`; sem hash nem `git`, a cópia literal é a única igualdade que não compara a função com ela mesma; mudar a mensagem exige editar o teste, por escrito, como no grupo Q)
- [AUTO-DECISION] Número da linha da junção → a próxima linha de 6 espaços com o mesmo texto aparado que a junção ainda não usou. Limite (comentário no código): com o mesmo texto num grupo de outro item antes do `/web`, o número pode ser o de lá; a linha e o motivo seguem certos.
- [AUTO-DECISION] Segundo rebase, sobre `6e867d3` → feito antes do gate final. (motivo: o `origin/main` andou durante o trabalho; o rebase foi limpo e o gate vale sobre o `main` atual)

### Mutantes (cabeça final, um por vez, suíte do arquivo, `pass/tests` e o teste que falhou)

| Id | Mudança | Resultado | Quem matou |
|---|---|---|---|
| MB1 | número sem o `+1` | MORTO 17/22 | AC1, AC3, AC4, AC5, AC6/AC7 |
| MB2 | número conta só linhas úteis | MORTO 18/22 | AC1, AC4, AC5, AC6/AC7 |
| MB3 | `details` tira linha repetida | MORTO 19/22 | AC1, AC4, AC5 |
| MB4 | `fileShapeDetails` ordenado por texto | MORTO 19/22 | REL-FIX-029 AC4 (B), AC6 (Q), AC1 |
| MB4b | `sort()` sem comparador (índice como texto) | MORTO 20/22 | REL-FIX-029 AC4 (B), AC1 (9, 10, 11) |
| MB4c | `analyze` ordena `details` por texto | MORTO 18/22 | AC1, AC4, AC5, AC6/AC7 |
| MB4d | `analyze` sem ordenar `details` | MORTO 21/22 | AC1 (J1) |
| MB5 | motivo fixo | MORTO 19/22 | AC1 (J2), AC3, AC6/AC7 |
| MB6 | motivos 12 e 13 trocados | MORTO 20/22 | AC3, AC6/AC7 (R12) |
| MB6b | motivos 9 e 10 trocados | MORTO 18/22 | AC3, AC4, AC5, AC6/AC7 |
| MB6c | motivo 4 vira o 5 | MORTO 21/22 | AC3 |
| MB6d | motivo 14 vira o 15 | MORTO 20/22 | AC3, AC6/AC7 (R9) |
| MB6e | motivo 16 vira o 2 | MORTO 20/22 | AC1 (J2), AC3 |
| MB7 | sem a guarda: o último motivo vence | **equivalente** 22/22 | prova: a sonda (recusa dupla lança erro) fica 22/22 |
| MB7-sonda | `throw` na recusa dupla | 22/22 (nenhuma recusa dupla em nenhuma fonte) | — |
| MB8, MB8b | mensagem sem número; sem motivo | MORTOS 19/22 e 19/22 | AC4, AC5, AC6/AC7 |
| MB9 | número emparelhado com a entrada seguinte | MORTO 19/22 | AC4 (R2), AC5, AC6/AC7 |
| MB10 | sem `details`, `", "` vira `"; "` | MORTO 21/22 | AC4 (igualdade) |
| MB10b | sem `details`, lista numerada vazia | MORTO 19/22 | G2, REL-FIX-029 AC7, AC4 |
| MB11 | `fileShapeProblems` traz o número | MORTO 14/22 | G2, os grupos B, P, B2, Q, reforço e iteração 2 da REL-FIX-029, AC1 |
| MB12 | G1 sem `details` | MORTO 21/22 | AC5 |
| MB13 | `achados` vira `encontrados` | MORTO 20/22 | AC6/AC7, ligação |
| MB13b | sem a asserção (i) (`assert.equal(1, 1)`) | MORTO 21/22 | AC6/AC7 |
| MB14 a MB14g | conserto de (i) sem `updates:`, sem `2 espaços`, sem `4 espaços`, sem `comentário`, sem `um só`, sem `minúsculas`, sem `recuado a 4` | MORTOS 21/22 (os sete) | AC6/AC7 |
| MB15 | sem a lista em (i) | MORTO 21/22 | AC6/AC7 (R4, R7, R8, R9, R12) |
| MB16 | lista em (i) mesmo vazia | MORTO 21/22 | AC6/AC7 (R5, R10, R11) |
| MB17 | recusadas antes de (i) | MORTO 21/22 | AC6/AC7 (R4) |
| MB18, MB18b | junção sem entrada em `details`; junção removida | MORTOS 20/22 e 20/22 | AC1 (J1, J2, J3), AC3 |
| MB18c | junção pula pelo texto (a primeira versão) | MORTO 21/22 | AC1 (J2) |
| MB18d | junção sem o conjunto das linhas usadas | MORTO 21/22 (vivo 22/22 antes do J3) | AC1 (J3) |
| MB19, MB19b | G1 volta ao corpo antigo; G1 chama `g1` com outro texto | MORTOS 21/22 e 21/22 | ligação |
| MB20 | `g1` com texto fixo no lugar de `capturingMessage` | MORTO 21/22 | AC5 (P21) |
| Y30d, Y30f, Y30f* | do gate da `REL-FIX-029` | MORTOS 20/22 (os três) | REL-FIX-029 AC7, AC4 |
| Y30g1, Y30g2, Y30h1, Y30h2, Y30h3 | irmãos (D5) | MORTOS 20/22 (os cinco) | REL-FIX-029 AC7, AC4 |
| Y30d2, Y30f2 | regressão | MORTOS 20/22 e 19/22 | REL-FIX-029 AC7, AC4 (Y30f2 também G2) |
| Y30a, Y30b, Y30c | reconstruídos: sem `comentário no fim`, sem `chave repetida`, sem `CR` | MORTOS 19/22 (os três) | G2, REL-FIX-029 AC7, AC4 |
| MR-m | sem `abra uma story` | MORTO 20/22 | REL-FIX-029 AC18, AC4 |
| N9 (REL-FIX-017) | regra do nome sem tirar comentários | MORTO 20/22 | G2, REL-FIX-029 AC16 |
| N10, N10', N10a | sem `Conserto`; sem a linha; sem `forma de grupo não reconhecida` | MORTOS 19/22, 19/22, 18/22 | G2, REL-FIX-029 AC7, AC4 |
| M12a, M12c | `caseNote` sem o texto do padrão; sem `Conserto` | MORTOS 19/22 e 21/22 | REL-FIX-040 AC4 (M12a também P21 e AC5 desta) |
| M12b | `caseNote` sem as duas ocorrências de `sem caixa` | MORTO 19/22 | REL-FIX-040 AC4, P21, AC5 desta |
| M12b (uma só) | sem a primeira das duas ocorrências de `sem caixa` | **VIVO 22/22**; já vivo na base (16/16 em `6e867d3`) | declarado abaixo |
| M13 | prefixo do capturing: `captura` vira `pega` | MORTO 21/22 | REL-FIX-040 AC4 |
| M18 | sem a parte da exclusão | MORTO 21/22 | REL-FIX-040 AC4 |
| M19a, M19b | acréscimo sem caso de caixa (`>= 0`; sem `!globMatches`) | MORTOS 21/22 e 21/22 | REL-FIX-040 AC4 |

Total: 41 MB (MB1 a MB20 e variantes), 10 Y30 e 15 de regressão. Vivos: MB7 (equivalente provado) e M12b com uma só ocorrência (lacuna anterior, abaixo).

### Bateria no `.yml` da cópia (G1 pelo `node --test --test-name-pattern`)

R1: `linha 20: "open-pull-requests-limit: 5 # max" (valor fora da forma simples (...))`, 2.092 caracteres. R2: linhas 18 e 20, nessa ordem. R3: linhas 11, 42 e 55. R4: `achados 0. Conserto: ...` e a lista a partir de `linha 13: "- package-ecosystem: npm" (recuo inesperado (...))`. R5, R10, R11: `achados 0`, conserto, sem lista (533 caracteres). R7: `achados 2`, `linha 63: "directory: /web" (segundo directory: /web)`. R8: `linha 14: "directory: /web # principal"`. R9: `linha 14: "directory: /web/"`. R12: `linha 14: "directories:"`. **R13 (CRLF): 60 entradas, 8.440 caracteres**, sem teto (D4). O `.yml` real: verde, sem diff.

### Fontes da `REL-FIX-029` (iterações 1 e 2) e da `REL-FIX-040`

Em cópia da base (`6e867d3`) e da cabeça, 129 fontes (grupos B, P, B2, Q, K, iteração 2 com T1 a T7, as de forma e K15, e P1 a P20): `analyze().unrecognized`, `fileShapeProblems`, `webItems` e `capturing` **idênticos** (`cmp` da saída JSON). As fontes do teste de reforço seguem pinadas pela lista exata.

### Gate local (raiz do worktree, sobre `6e867d3`)

`npm run lint` verde; `npm run typecheck` verde; `npm test` **1978/1978** (base 1972, +6), `src/lib/**` 94,92% linhas, 94,35% branches, 95,02% funções; `src/app/api/**` 93,92%, 91,65%, 95,12%; **"Piso de cobertura: OK."**; `npm run check:migrations` PASS (45 arquivos). `git diff origin/main -- web/src .github supabase` vazio. `check:predeploy` não rodado (recomendado, não exigido).

### AC9, AC10, AC13

- `git diff -U0 origin/main` do teste: `-` só em `:152`, `:154`, `:159`, `:179-180`, `:185`, `:187-188`, `:203-204`, `:214`, `:226-232`, `:242`, `:254`, `:265`, `:269-270` e `:319-322`; o resto só `+` (o `})` de `:335` fecha agora o teste G1, depois do `}` novo de `g1`). Nenhuma fonte nem amostra existente editada. `^test(` 16 para **22**; `assert.` 37 para **80**; `skip`/`todo`/`only` 0; nenhum `console.*`.
- Só os quatro `node:*`; `guardrails-sem-import.test.ts` verde sem edição (no `npm test`); `:1-4` iguais; duas frases novas no cabeçalho (número conta `\n`; recusa uma vez, pelo primeiro ponto).
- `rg -nP` dos caracteres invisíveis (faixas do passo 1, mais U+00AD) no teste e nesta story: nenhum achado. Amostras sintéticas, sem PII.

### Desvios e limites declarados

- **Segundo rebase** (sobre `6e867d3`): os hashes acima são os de depois dele.
- **Y30a a Y30c, N9, N10, N10a, M12, M18 e M19 reconstruídos**: os textos exatos não estão nos gates; usei a descrição de cada um (gate da `REL-FIX-029`, stories da `REL-FIX-017` e da `REL-FIX-040`).
- **M12b com uma só ocorrência vive**: `caseNote` diz `sem caixa` duas vezes e o teste da `REL-FIX-040` confere a peça só por presença (mesma lacuna do TEST-RF29-03). Já vivia na base; `caseNote` está fora de escopo ("exceto não quebrá-los"). Fica para o `@qa` decidir se vira achado.
- **Junção com o mesmo texto em outro item**: o número pode ser o da outra linha (comentário no código); nada medido mostra o caso no arquivo real.

### File List

- `web/tests/unit/guardrails/dependabot.test.ts` (modificado): `REASON`, `Detail`, `fileShapeDetails`, `fileShapeProblems` derivado, `analyze().details` com a junção numerada, `detailList`, `unrecognizedShapeMessage(lines, details?)`, `WEB_ITEM_FIX`, `webItemLines`, `g1(text)` e o teste G1 que só a chama, as sete peças do AC8, duas frases do cabeçalho, `realVariants`, `J1`, `g1Failure` e seis testes novos (AC1/AC2 com J2 e J3, AC3, AC4, AC5, AC6/AC7, ligação).
- `docs/stories/REL-FIX-044.guardrail-dependabot-mensagem-numero-e-motivo.md` (esta story: Status, caixas, Dev Agent Record, Change Log).

## QA Results

**Gate do `@qa` (Quinn, 2026-12-08): CONCERNS, não bloqueante.** Arquivo: `docs/qa/gates/REL-FIX-044-guardrail-dependabot-mensagem-numero-e-motivo.yml`. Base `4ff003d`, cabeça `15dda55`. Evidências fora da árvore em `/tmp/claude-0/s/933048846366/scratchpad/qa-b81/` (cópias `git archive` da cabeça e da base, `web/node_modules` por link; a árvore nunca foi mutada).

**A story está cumprida (AC1 a AC13).**

- **Escopo:** `git diff 4ff003d..HEAD` só com o teste e esta story; `web/src`, `.github/`, `supabase/` e `.aiox-core/` sem diff. Linhas removidas só nas que o AC9 libera; as seis asserções do G1 em `g1` com a mesma condição e a mesma ordem (D2). `unrecognized`, `fileShapeProblems`, `webItems`, `capturing`, `unquoted`, `groups` e `multiEcosystem` iguais aos da base, em tipo e conteúdo, nos 209 textos que o arquivo de teste lê (fontes da `REL-FIX-029`, G2, P1 a P21 da `REL-FIX-040`, K, J1 a J3, R1 a R12). Só os quatro `node:*`; sem invisível literal; `test(` 16 para 22, `assert.` 37 para 80, sem `skip`, `todo`, `only` ou `console`.
- **Vermelho/verde:** o arquivo de `6a3fe5c` sobre a árvore de `4ff003d` dá 16/22, com os 6 novos vermelhos pelo motivo certo; a cabeça, 22/22.
- **Mutantes:** MB1 a MB20 (com variantes), Y30d, Y30f, Y30f\*, as cinco irmãs, Y30d2, Y30f2 e os de regressão (Y30a a Y30c, MR-m, N10, M12a, M12b, M13, M18) refeitos: todos mortos, salvo MB7 (equivalente; a sonda dá 22/22) e M12b de uma ocorrência (já vivo na base, 16/16).
- **Ataque:** 18 entradas próprias (CRLF, CR sozinho, U+2028 no meio e como quebra, tabulação, linha vazia e só com espaços, comentário no fim, linhas iguais em itens diferentes, `/web` duplicado antes do real, recuo de 5, de 9 e com tabulação, BOM, NEL em comentário, junção com CR, chave repetida, espaço no fim) dão número e motivo certos. Exceção: com `- x` sob `ignore:` do mesmo item antes de `groups:`, a junção aponta a linha de `ignore:` (TEST-RF44-02). R1 a R13 pelo teste G1 real: como no Dev Agent Record (R4 com 8 entradas a partir da 13; R13 com 60 e 8.440 caracteres).
- **Gate local (raiz):** `lint` 0, `typecheck` 0, `npm test` **1978/1978** (base `4ff003d` refeita: 1972) com "Piso de cobertura: OK." (`src/lib/**` 94,92%, `src/app/api/**` 93,92% em linhas), `check:migrations` PASS.

**Desvios do `@dev`:** erro J2 consertado com teste (aceito); MB7 equivalente (aceito); M12b vivo (aceito como anterior); limite da junção aceito com ressalva (TEST-RF44-02); mutantes de regressão reconstruídos pela descrição (aceito, refeitos e mortos).

**Achados (nenhum bloqueante), para a B-99:**

- **TEST-RF44-01 (low):** a lista da mensagem pode perder linhas com o arquivo de teste verde: na falha de (i) o teste confere só a primeira entrada (cortar a lista na primeira, nas duas primeiras ou sem a última vive 22/22; em R4 somem sete das oito linhas); na recusa, teto de 3 ou de 8 entradas vive 22/22 (contra a D4). O código atual está certo.
- **TEST-RF44-02 (low):** o número da linha que só a junção da regra do nome recusa pode ser o de outra chave do mesmo item (fora do limite declarado); a busca sem o filtro de 6 espaços vive 22/22.
- **INFO-RF44-01 (low):** asserções 3, 4 e 6 do G1 sem teste com texto ruim (anterior; `g1` agora permite); `skip`/`todo` na linha do `test(` do G1 passa na ligação.
- **INFO-RF44-02 (info):** M12b de uma ocorrência (mensagem da `REL-FIX-040`).

**Condição:** COND-RF44-01 (CI do PR verde na cabeça mesclada). **Não executado:** CI, Dependabot real, numeração dos editores, alguns mutantes extras do `@dev`, `check:predeploy`, CodeRabbit (ver `not_executed` no gate). Status não alterado (Ready for Review).

Gate: CONCERNS → docs/qa/gates/REL-FIX-044-guardrail-dependabot-mensagem-numero-e-motivo.yml

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-08 | 0.1 | Rascunho (Draft) a partir do item B-81: reprodução por execução (R1 a R13; Y30d e Y30f vivos 16/16, mais cinco peças irmãs vivas), 15 pontos de recusa medidos, protótipo descartável 16/16, desenho com `details` em paralelo, 13 ACs, 17 mutantes novos, 8 decisões para o `@po` | River (`@sm`) |
| 2026-12-08 | 0.2.0 | Validated GO (8/10) — Status: Draft → Ready. Reprodução (R1 a R13), Y30 e irmãos, pontos de recusa refeitos; protótipo completo do `@po` 20/20 com `tsc` e `eslint` verdes; 16 mutantes próprios (PO-M5 e PO-M5b vivos sem ligação, PO-M6 equivalente provado); junção da regra do nome viva (J1); AC1, AC3, AC5, AC9 e AC12 ajustados; MB7 equivalente, MB18 a MB20 novos; risco 9; D1 a D8 decididas; linha B-81 corrigida, sem B-99 | Pax (`@po`) |
| 2026-12-08 | 0.3.0 | Implementada (Ready → Ready for Review): `fileShapeDetails` com 16 motivos, `analyze().details`, mensagem numerada, `g1` com ligação, conserto e lista em (i), sete peças do AC8; reforços J2 (número 0 na junção, corrigido) e J3 (MB18d); 41 MB, 10 Y30 e 15 de regressão, vivos só MB7 (equivalente) e M12b de uma ocorrência (anterior, fora de escopo); bateria R1 a R13; gate local 1978/1978, piso OK | Dex (`@dev`) |
| 2026-12-08 | 1.0 | PR #110 mesclado (`9fdbaf9`); CI do PR: run `47983350542` (`pull_request`, cabeça `1871d45`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2030 testes, `src/lib/**` 94.93%, 94.36% e 95.03% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.64% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47984340914` (`push`, `9fdbaf9`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2030 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment rate limited — retry in 24 hours* (04:09 UTC), sem publicação; produção segue em `6e867d3` (ainda sem a mudança de log do PR #109); este PR só muda teste e documentação. Plano atualizado (B-81 Concluída; linha nova B-99); anotação de fechamento no gate da REL-FIX-029. Status: Done | orquestrador (@devops) |
