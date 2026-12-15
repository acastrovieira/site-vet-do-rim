# REL-FIX-119 — Guardrail do `core-config.yaml`: resíduos da D-13 (`REL-FIX-105`), um a um, declarados no cabeçalho com frase verdadeira ou cobertos por amostra (só comentário e/ou amostra de teste)

**Status:** Done (2026-12-15; PR #191, `477e044`)
**Tipo:** comentário de teste e/ou amostras no guardrail (SDC); o que entra de cada tipo é decisão do `@po` (D1 a D8 abaixo) · **Data:** 2026-12-15
**Origem:** item **D-19** de `docs/plano-conclusao-2026-12.md:262` (linha que começa com `| D-19 |`), resíduos da D-13 (`REL-FIX-105`, Done, PR #177, `11449ba`, ancestral da base por `git merge-base --is-ancestor`): story `docs/stories/REL-FIX-105.guardrail-ide-config-sobras-do-gate-da-095-d13-so-comentario.md` e gate `docs/qa/gates/REL-FIX-105-guardrail-ide-config-sobras-do-gate-da-095-d13-so-comentario.yml` (CONCERNS não bloqueante; OBS-RF105-01 vira o item (8) da D-19).
**Executor:** `@dev` · **Gate:** `@qa` · **Validação:** `@po` · **Estimativa:** 0,1 d (a do plano, "palpite, não medido"; ver Riscos: a estimativa só vale se o `@po` escolher "declarar" na maioria dos pontos).
**Dependência:** D-13 no `main` (acima). Sem dependência de outra linha. Toca o mesmo arquivo que a D-21 (1) tocaria, se o dono autorizar: ver Riscos.
**Árvore do levantamento:** worktree `wt-d19`, branch `local/d19`, base `09dc1a647ea0bfecdc8d68aa9f5c2d5ec6a469e5` (`main` de 2026-12-15, merge do PR #186). Sem push. O guardrail na base tem sha256 `4eb015149a360255410a20be5166f6dd7c85fc330e4796d783ae32fb783d07f0`, 526 linhas, 8 testes (o mesmo texto fixado na `REL-FIX-105`).
**Numeração:** `REL-FIX-119` indicada pelo orquestrador. Linhas novas do plano propostas (opcionais, só conforme a escolha do `@po`): **D-22** e **D-23** (texto no fim).
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `.github/`, sem `supabase/`, sem `.aiox-core/` e sem `.claude/`.** Muda um arquivo de teste: `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts`. Nada depende de autorização do dono.
**Como foi conferido:** execução em cópias `git archive` de `09dc1a6` fora da árvore (`/tmp/claude-0/s/944647417887/scratchpad/sm-d19/base` para medir e `.../clean` para a suíte), `web/node_modules` por link só nas cópias (o worktree não recebeu link), Node v22.23.5. O `rejection` foi extraído do próprio arquivo por AST (script do `@qa` da `REL-FIX-105`, `qa-d13/tools/extract.cjs`, reusado). Duas profundidades, ditas ao lado do número: **arquivo** (`node --test tests/unit/guardrails/ide-config-e-agents-md.test.ts`) e **suíte** (`npm test` da raiz). Scripts e saídas ficam no scratchpad (não versionados); a grade e as regras de leitura estão no apêndice para o `@qa` refazer.

## Problema

### Em linguagem simples

O projeto tem um teste-vigia que lê o arquivo de configuração das IDEs (`.aiox-core/core-config.yaml`) "à mão", linha por linha, e reprova qualquer escrita estranha em vez de adivinhar. No começo do teste há um **texto de aviso** que diz o que o vigia faz com cada escrita estranha. É uma promessa: cada frase dele tem de ser verdadeira quando alguém roda o vigia. Na `REL-FIX-105` o aviso ganhou frases verdadeiras para parte das formas e passou a listar, "sem frase", as que ainda não têm: a linha D-19 do plano é essa lista, mais um erro de redação e dois números herdados que ninguém consegue reconferir.

Nesta medição o vigia **reprovou todas as formas estranhas testadas** (4916 formas da grade desta story, 22144 da sonda do `@qa`, cada uma em LF e em CRLF): não há buraco de segurança novo. O que falta é só o aviso dizer a verdade completa, ou o teste ganhar uma amostra que prenda o comportamento. Para cada ponto da lista, esta story põe lado a lado "escrever uma frase no aviso" e "pôr uma amostra no teste", com o custo medido, e deixa a escolha ao `@po`.

### No código (lido na base `09dc1a6`)

- `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts:1-75`: cabeçalho (só comentário). Trechos que a D-19 toca: `:21-26` (âncora, alias, aspas abertas, `? x`, U+0085 e U+3000 "passam" em lugares listados), `:34-41` (parágrafo de custo, com o caso do corpo do alvo `codex` em fluxo), `:43-44` ("546 formas do `@po` ... e 334 da sonda do `@qa`"), `:44-64` (frases das posições medidas, lista de aberturas em `:48-49`), `:65-68` ("Ficam sem frase aqui (pendência da D-19)").
- Código lido: `childBlock` (`:91-104`), `show` (`:107-108`), `directChildren` (`:113-132`), `ideConfigs` (`:149`), `ideSyncTargets` (`:164`), `variant` (`:274`), `section` (`:281`), `rejection` (`:296`), `Sample` e `unrejected` (`:309-319`), AC4 (`:383-441`), teste `REL-FIX-095` (`:494-526`).
- Arquivo na base: **526 linhas**, **8 testes** (`node --test`: 8 pass, 0 fail). Suíte: **2755 testes**, 2755 pass, 0 fail, 0 skipped, "Piso de cobertura: OK." (`npm test` na cópia limpa de `09dc1a6`, `ℹ tests 2755`, `ℹ pass 2755`).

## Estado de hoje, medido (cada ponto da linha D-19)

"Passou" = `rejection` devolveu `''`. Grade `G6`: 6 chaves (`ide`, `configs`, `ideSync`, `targets`, `codex`, `gemini`; a do `@sm` da D-13 refeita). Grade `G11`: as 4 de nível mais os 7 alvos do recorte (11 chaves). LF e CRLF dão a mesma mensagem em todas.

| # | Ponto da linha D-19 | Forma medida | O guardrail hoje | Medida | Reproduzido |
|---|---|---|---|---|---|
| (1) | miolo da coleção em fluxo no recuo da chave ou mais raso, abertura na linha da chave | 4 aberturas (`{`, `[`, `{ # c`, `[ # c`), miolo no recuo da chave e na coluna 0, 9 posições de fecho | reprova; 12 formas de mensagem na `G6`; com o miolo no recuo da chave e o fecho mais fundo: `{` dá a mensagem descrita para o miolo mais fundo, `[` dá `fora de "chave: valor"` | `G6`: 296 formas, 0 passaram; `G11`: 656, 0 passaram. A frase da linha (`{` e `[` com o fecho mais fundo) vale em 96 de 96 combinações (chave, abertura, fecho) da `G11` | sim |
| (2) | fluxo numa linha na linha de baixo, no recuo da chave ou mais raso | `{a: 1, b: 2}` e `[a, b]`; 8 separadores depois dos dois-pontos (nada, 2 espaços, TAB, comentário, `&a`, `!t`, `!!map`, `!!seq`); recuo da chave, -1 e -2 | reprova; a mensagem é função da chave e da coluna do fluxo (ver regra R2 no apêndice) e cita a linha do fluxo | `G6`: 224 formas ("224 formas" da linha D-19: reproduzido), 0 passaram; `G11`: 464, 0 passaram, regra R2 em 464 de 464 | sim |
| (3) | fluxo de várias linhas que começa na linha de baixo | mesmos 8 separadores, 2 aberturas, primeira linha no recuo da chave mais 2, mais 1, no da chave, -1 e -2, miolo +2, 3 posições de fecho | reprova; 15 formas de mensagem na `G6`; a mensagem depende também do fecho | `G6`: 1152 formas ("1152": reproduzido), 0 passaram; `G11`: 2352, 0 passaram. Regra R3 (a linha citada é a de menor recuo entre a primeira e o fecho, a primeira se empatam): 2176 de 2176 que citam linha; as outras 176 não citam linha (ver R3) | sim |
| (4) | tags `!!map`, `!!seq` e `!!str` entre a chave e a abertura | 3 tags x 2 aberturas x chaves x numa linha e em várias | reprova; mesma mensagem que com um espaço depois dos dois-pontos | `G6`: 72 de 72 ("72 formas": reproduzido), 0 passaram; `G11`: 132 de 132 (44 por tag) iguais ao um espaço; `&a` e `!t`: 44 de 44 cada | sim |
| (5) | aninhado em várias linhas além da A3 e além de `{` com `{` dentro na linha da chave | 7 formas à mão: as 5 da `REL-FIX-105` (P4: `{ a: { } }`, `{ [ ] }`, `}` interno no recuo da chave, 3 níveis, aninhado no alvo `codex`) mais `configs: { vscode: { x: 1 } }` numa linha e `configs: { vscode: {` com o `}` interno na linha de baixo | reprova as 7 (6 com o bloco de cima e a linha do fecho; a de uma linha com `core-config.yaml sem ide.configs`) | 7 de 7 reprovam, LF = CRLF; o `js-yaml` 4.3.2 lê as 7 e o `yaml` 2.9.0 recusa 2 (a do `}` interno no recuo da chave e a segunda com `{` na linha da chave) | sim, só à mão |
| (6) | âncora, alias, aspas abertas, `? x` como valor, U+0085 ou U+3000 fora dos lugares do cabeçalho | as 6 formas (`&a V`, `*a`, `"abc`, `? x`, `V` + U+0085, `V` + U+3000) em cada linha `chave: valor` do recorte | passam em 24 das 40 linhas (todas as que não são `enabled` de alvo nem valor de `ide.configs`, entre elas `skillsPath` do `claude-code`, `path` do `gemini` e `enabled` de `mcp`: as 3 formas V15 a V17 da linha); reprovam nas 16 que o cabeçalho já diz (os 9 valores de `ide.configs` e o `enabled` de cada um dos 7 alvos) | recorte: 240 formas, 144 passam, 96 reprovam, LF = CRLF. **Arquivo real** (`.aiox-core/core-config.yaml` na base): 196 linhas `chave: valor`, 1176 formas, 1080 passam, 96 reprovam, nas mesmas 16 linhas | sim |
| (7) | "546 formas do `@po`" e "334 da sonda do `@qa`" | reconferir | **não reconferível**: os 546 são 426 + 20 + 100 (story `REL-FIX-095` `:643`) e os 334 são parte das 766 da sonda `probe-it2.ts` (`:640`); nenhum dos dois scripts está no scratchpad | busca por `probe-it2*` e `domain_check*` no scratchpad: nada | sim |
| (8) | OBS-RF105-01: o "fluxo de várias linhas que começa na linha de baixo" da lista "sem frase" já tem um caso no parágrafo de custo | corpo do alvo com `{` ou `[` no recuo do corpo, duas linhas, fecho no recuo do corpo, depois dos dois-pontos nada, 2 espaços, TAB ou comentário | `bloco ideSync.targets.<alvo>: fora de "chave: valor" sem aspas:` e a primeira linha do fluxo (o que o parágrafo de custo diz para `codex`) | 7 alvos x 2 aberturas x 4 separadores = 56 de 56; com `&a`, `!t`, `!!map` ou `!!seq` no lugar: 0 de 56 dão essa mensagem (dão `alvo ... com valor na linha do nome`) | sim |
| (D-19, "22144") | sonda do `@qa` nas posições de (1) a (3) | script `_qa_f45.ts` do `@qa` da `REL-FIX-105`, copiado para a cópia | reprova | 1216 + 1008 + 19920 = 22144 formas, 0 passaram, LF = CRLF | sim |

Totais: a `G6` tem **2416** formas distintas ("2416" da linha: reproduzido; 296 + 224 + 1152 + 72 dos pontos (1) a (4), mais 672 das posições que o cabeçalho já descreve), 0 passaram; a `G11` tem **4916**, 0 passaram.

Divergências entre a linha D-19 e o código: nenhuma, número a número, entre os que reproduzi (2416, 224, 1152, 72, 22144, as 3 formas de passagem de (6)). Os 546 e os 334 não reproduzi (ponto 7).

## Opções por ponto: declarar no cabeçalho × amostra (escolha do `@po`)

"Declarar" = frase de comentário, sem número de grade, verdadeira por execução no domínio que diz. "Amostra" = entrada em `samples` (ou teste novo) com `expect`. Custo de declarar: linhas de comentário e o risco de a frase ficar falsa se o código do vigia mudar sem reler o cabeçalho (comentário não reprova nada). Custo de amostra: linhas de teste e acoplamento do texto da mensagem (já existente nas 40 amostras de hoje). Medida das amostras: protótipo na cópia (`_proto.test.ts`: +23 linhas, 1 teste novo com 7 amostras de reprovação, 1 `assert.throws` direto e 3 amostras de "passa"; arquivo 9 de 9 verde; `npx eslint` do arquivo: saída vazia, exit 0).

| Ponto | Declarar (texto proposto na seção seguinte) | Amostra | Inclinação do `@sm` (o `@po` decide) |
|---|---|---|---|
| (1) | só a parte medida e simples: com o miolo no recuo da chave e o fecho mais fundo que a chave, `{` dá a mensagem descrita para o miolo mais fundo e `[` dá `fora de "chave: valor"` (T1); o resto de (1) fica na lista "sem frase": **não achei regra curta** (a regra da linha de menor recuo falha em 98 de 490 combinações da `G11`: 80 com `{`, 18 com `[`) | 1 amostra (`P1`: `configs: [` com o miolo no recuo da chave e o fecho mais fundo) | declarar T1 e deixar o resto em D-22 (ou 1 amostra se o `@po` quiser prender); custo T1: 3 linhas de comentário |
| (2) | regra R2 em frase (T2): 5 linhas de comentário; verdadeira em 464 de 464 (`G11`) | 1 amostra (`P2`) | declarar T2 |
| (3) | regra R3 em frase (T3): 3 linhas; verdadeira em 2352 de 2352 (`G11`) | 1 amostra de fecho na coluna 0 (`P3`) e 1 de `targets` com `assert.throws` direto em `ideSyncTargets` (`P7t`): **são as únicas que matam mutante vivo** (M8 e M9, tabela abaixo) | declarar T3 e **acrescentar `P3` e `P7t`** (matam M8 e M9; a D-13 deixou os dois vivos) |
| (4) | acrescentar `!!map`, `!!seq` e `!!str` à lista da abertura (T4): 1 linha | 1 amostra (`P4`) | declarar T4 (custo zero de risco: 132 de 132 iguais) |
| (5) | frase com as 7 formas por tipo (T5): 3 linhas | 1 amostra (`P5`, 3 níveis) | amostra `P5` ou frase T5; sem preferência forte |
| (6) | frase T6 (24 linhas passam, 16 reprovam; lista de exemplos, não completa): 4 linhas | 3 amostras de "passa" (V15 a V17): prende um **limite conhecido** (se alguém endurecer o vigia, o teste reprova) | declarar T6; não prender limite em teste |
| (7) | **tirar os números** do cabeçalho (T7): 0 linhas novas, 1 trocada | reconferir: impossível (scripts não existem) | T7 (tirar) |
| (8) | ressalva no item da lista "sem frase" (T8): 2 linhas | 1 amostra (`P6`, corpo do `codex`, duas linhas, 2ª no mesmo recuo) | declarar T8 |

Cada texto de T1 a T8 é **proposta** do `@sm`, medida por execução (coluna "Medida" acima e apêndice); o texto final e o sha256 são do `@po`, como na `REL-FIX-105`.

## Mutantes e sondas (medidos na cópia da base e no protótipo)

Mutantes do código (troca de texto que casa; os M1 a M11 são os da `REL-FIX-105`, refeitos; os F1 a F5 são do `@sm`, só para os pontos (1) a (3)). "Grade" = quantas das 2416 formas da `G6` passam com o mutante; "base" = testes do arquivo que falham (de 8); "protótipo" = idem com o teste novo (de 9).

| Id | Troca | Grade (passam) | Base (falham) | Protótipo (falham) |
|---|---|---|---|---|
| M1 | `indentOf` conta TAB | 0 | 1 | 1 |
| M2 | `isIgnorable` com `\s` | 0 | 1 | 1 |
| M3 | `directChildren` pula linha no recuo (`>=`) | 888 | 7 | 8 |
| M4 | tira o aparo do fim da linha | 0 | **0 (vivo)** | 0 (vivo) |
| M5 | tira a recusa de valor na linha do alvo | 0 | 1 | 1 |
| M6 | `childBlock` sem âncora de fim | 0 | 1 | 2 |
| M7 | `childBlock` para só em recuo menor | 0 | 8 | 9 |
| **M8** | `ideConfigs` sem a leitura da raiz | 0 | **0 (vivo)** | **1 (só o teste novo)** |
| **M9** | `ideSyncTargets` sem a leitura da raiz | 0 | **0 (vivo)** | **1 (só o teste novo)** |
| M10 | `unpairedEnabled` vazio | 0 | 1 | 1 |
| M11 | `ide.configs` aceita linha mais funda | 0 | 1 | 1 |
| F1 | `isIgnorable` aceita linha só de fecho | 0 | 1 | 2 |
| F2 | `directChildren` pula linha que começa com `{ [ } ]` | 64 | 1 | 2 |
| F3 | `directChildren`: "fora de chave: valor" não reprova | 64 | 3 | 4 |
| F4 | `directChildren`: "recuo fora do nível" não reprova | 0 | 2 | 2 |
| F5 | raiz lida sem `deeper` | 0 | 8 | 9 |

Leitura: nenhum mutante do código deixa passar forma da grade e ao mesmo tempo escapa dos 8 testes de hoje (os que deixam passar, M3, F2 e F3, já morrem nos testes existentes); o ganho das amostras é **matar M8 e M9** (e reforçar mortes já feitas). Só o `P3` mata M8 sozinho; M9 só morre com chamada direta a `ideSyncTargets` (em `rejection` o `ideConfigs` roda antes e reprova a raiz primeiro, então M9 é equivalente por esse caminho). M4 só muda o **texto** da mensagem (na forma testada, `}` com um espaço no fim aparece com o espaço): ver D-23. R6 a R6c seguem aceitos como limite (D-13), não entram.

Sondas (cada uma refeita pelo `@qa`; as minhas estão no apêndice):

| Sonda | Domínio | Resultado medido |
|---|---|---|
| S1 grade `G6` e `G11` | pontos (1) a (4) | 0 passaram em 2416 e em 4916; LF = CRLF |
| S2 sonda do `@qa` reaproveitada | 22144 formas de (1) a (3) | 0 passaram, LF = CRLF |
| S3 regras R2 e R3 | (2) e (3), `G11` | 464 de 464 e 2176 de 2176 (+176 sem linha) |
| S4 varredura de (6) | 40 linhas do recorte, 196 do arquivo real, 6 formas | 144 e 1080 passam; 96 e 96 reprovam, só nas 16 linhas esperadas |
| S5 formas à mão de (5) e de (8) | 7 e 8 | 7 de 7 reprovam; (8): 56 de 56 e 0 de 56 |
| S6 mutantes da tabela | M1 a M11, F1 a F5 | tabela acima |

## Contagem esperada

| Escolha do `@po` | Arquivo | Suíte |
|---|---|---|
| só declarar (T1 a T8, sem amostra) | 8 de 8 | 2755 + 0 |
| amostras dentro de teste existente (AC4 ou o `REL-FIX-095`) | 8 de 8 | 2755 + 0 |
| amostras em teste novo (como o protótipo) | 9 de 9 | 2755 + 1 = **2756** |

Referência medida: 2755 na base (`npm test`, 141 arquivos, "Piso de cobertura: OK."); protótipo no arquivo isolado 9 de 9 (não rodei a suíte com o protótipo: **2756 é conta**, não medida). Em qualquer escolha, nenhum teste, nome ou asserção sai.

## Comportamento esperado

- O código do guardrail sem comentários e as 8 chamadas `test(` de hoje ficam iguais, com ou sem amostra (amostra só acrescenta).
- Cada ponto (1) a (8) termina como o `@po` decidir (D1 a D8): frase verdadeira no cabeçalho, amostra, ou ambas; o que ficar sem nenhuma vai para D-22/D-23 e continua na lista "sem frase".
- A linha D-19 do plano vira "concluída" (orquestrador, depois do merge).

## Textos propostos de comentário (T1 a T8; o `@po` fixa o texto final)

Todos sem número de grade e sem "todo", "sempre" nem "nenhum"; domínio dito na frase.

- **T1 (ponto 1, parcial).** "Com a abertura na linha da chave, o miolo no recuo da chave e o fecho mais fundo que a chave, `{` dá o mesmo que o miolo mais fundo (o bloco que falta; no alvo, o bloco e o nome) e `[` dá `fora de "chave: valor"` (medido na story REL-FIX-119)." Domínio: 11 chaves, 4 aberturas.
- **T2 (ponto 2).** "Com `{` ou `[` e o fluxo inteiro numa linha só, na linha de baixo, no recuo da chave ou mais raso (depois dos dois-pontos nada, dois espaços, TAB, comentário, `&a`, `!t`, `!!map` ou `!!seq`), dá `fora de "chave: valor"` no bloco lido cujos filhos ficam na coluna do fluxo (coluna 0: `(raiz)`; coluna 2: `ide` abaixo de `configs:`, `ideSync` abaixo de `targets:` ou do nome do alvo; coluna 4, no nome do alvo: `ideSync.targets`) ou `recuo fora do nível` quando a coluna fica entre dois níveis (1 abaixo de `configs:` ou `targets:`; 3 abaixo do nome do alvo), e a linha do fluxo." Domínio: 11 chaves, `{a: 1, b: 2}` e `[a, b]`.
- **T3 (ponto 3).** "Com o fluxo de várias linhas que começa na linha de baixo (primeira linha no recuo da chave mais 2, mais 1, no da chave ou mais rasa; miolo mais fundo), a linha que a mensagem cita é a de menor recuo entre a primeira e o fecho, a primeira se empatam; com `&a`, `!t`, `!!map` ou `!!seq` depois dos dois-pontos e o fecho mais fundo que a chave, a mensagem não cita linha (o bloco que falta, ou o alvo e o nome)." Domínio: 11 chaves, `{` e `[`.
- **T4 (ponto 4).** Na lista da abertura (`:48-49`), depois de "âncora `&a` ou tag `!t`", acrescentar ", `!!map`, `!!seq` ou `!!str`". Domínio: 11 chaves, numa linha e em várias com o miolo e o fecho mais fundos.
- **T5 (ponto 5).** "Coleção aninhada em várias linhas (as 7 formas medidas à mão na story REL-FIX-119: `{` com `{` ou `[` dentro em dois e em três níveis, no alvo `codex`, com o `}` interno no recuo da chave, e `{` com `{` dentro na linha da chave) reprova; seis dão o bloco de cima e a linha do fecho e a de uma linha só dá o bloco que falta."
- **T6 (ponto 6).** "Âncora `&a` antes do valor, alias `*a`, aspas abertas, `? x` e U+0085 ou U+3000 depois do valor só reprovam nos valores de `ide.configs` e no `enabled` de cada alvo (por `readBoolean`); passam nas demais linhas `chave: valor` do recorte (`path`, `skillsPath` e `format` de cada alvo, `source`, `enabled` de `mcp` e de `ideSync`, `redirects`, as de `validation`, `markdownExploder` e `squadsLocation`). A lista de formas que o vigia não vê é de exemplos medidos, não é completa."
- **T7 (ponto 7).** Trocar "(546 formas do `@po`, cada uma em LF e em CRLF, e 334 da sonda do `@qa`, LF e CRLF contados à parte)" por "medida na story REL-FIX-095, cada forma em LF e em CRLF". (Os números ficam na story `REL-FIX-095`, `:640-643`.)
- **T8 (ponto 8).** No "Ficam sem frase aqui", depois de "o fluxo de várias linhas que começa na linha de baixo": ", exceto o corpo do alvo com `{` ou `[` no recuo do corpo e o fecho no recuo do corpo, com nada, dois espaços, TAB ou comentário depois do nome, que dá o bloco do alvo e a primeira linha do fluxo (descrito acima para o `codex`)".

## Critérios de Aceitação

Fixados pelo `@po` (versão 0.2.0); o texto, o diff e os números estão em "Validação do `@po`".

1. **AC1 (decisões aplicadas).** O guardrail fica byte a byte igual ao texto fixado pelo `@po` (sha256 `ffa8382954ec21b0e588e06873ee8e1faabe249a60615316adccb2f4ef5fad4c`, 560 linhas, numstat 48 e 14 contra a base), que aplica D1 a D9. Depois da iteração 1 do gate: sha256 `3bca68526ad6cd11b31bca6c88150a98107366ce6a3fdbd15fe5125dae260bb6`, 565 linhas, numstat 53 e 14 contra a base e 8 e 3 contra `37fd0f9` (diff em "Correção do `@po` após o gate").
2. **AC2 (frases verdadeiras).** S1 a S8 são verdadeiras por execução do `@qa`, no domínio que cada uma diz, com grade própria (referência do `@po`: S1 61632 de 61632 com o texto da iteração 1, incluindo chave repetida; a S1 de `37fd0f9` só valia no miolo das grades; S2 522 de 522; S3 23568 de 23568 com linha e 2640 de 2640 sem linha; S4 1912 de 1912 por tag e 66 de 66; S5 N1 a N7; S6 240 e 1176 formas, reprovação só nas 16 linhas; S8 0 passaram nas grades e o `codex` 8 de 8; LF = CRLF em todas).
3. **AC3 (código e amostras antigas iguais).** O texto do arquivo a partir de `import assert from 'node:assert/strict'` fica igual ao da base, exceto amostras e testes acrescentados; as 8 chamadas `test(` e seus nomes ficam; nenhuma amostra nem asserção sai. Se só declarar: o TypeScript sem comentários (`createPrinter({ removeComments: true })`) é igual ao da base.
4. **AC4 (contagens só crescem).** Arquivo 9 de 9 (teste novo, D9); suíte base + 1 (2755 → 2756 sobre `09dc1a6`), "Piso de cobertura: OK.".
5. **AC5 (mutantes).** Os 17 mutantes da lista fechada do `@po` (M1 a M11, M4b, F1 a F5) morrem; M4, M4b, M8 e M9 falham só no teste `REL-FIX-119`; nenhum mutante morto na base revive.
6. **AC6 (números herdados).** Os números "546" e "334" saem do cabeçalho (S7); a lista "sem frase" (S8) não repete o que o cabeçalho descreve.
7. **AC7 (invariantes do gate).** `npm run lint` 0, `npm run typecheck` 0, `npm test` verde com "Piso de cobertura: OK.", `npm run check:migrations` sem alteração, `guardrails-sem-import` verde (3 de 3; as amostras novas não importam nada); só o guardrail e esta story mudam (mais o gate do `@qa`); `.aiox-core/`, `.claude/`, `web/src`, `.github/` e `supabase/` sem diff.
8. **AC8 (arquivos reais).** O `core-config.yaml` e o `AGENTS.md` reais passam sem edição (testes (a), (b), AC5 e `REL-FIX-095` verdes sobre o texto real).
9. **AC9 (linhas do plano).** A linha D-19 vira "concluída" com o texto fixado pelo `@po` (marcadores preenchidos pelo orquestrador depois do merge); D-22 e D-23 não são criadas (D1 e o M4 morto); a D-22 só nasce pela regra de parada do `@qa`.

## Regra de parada do gate (proposta; o `@po` fixa)

**O `@qa` confere:** (1) sha256 e numstat do arquivo contra o fixado pelo `@po`; (2) AC3; (3) frases F verdadeiras no domínio declarado, por grade própria; (4) 8 ou 9 testes, nomes antigos iguais; (5) mutantes (AC5); (6) `lint`, `typecheck`, `npm test`, `check:migrations`, `guardrails-sem-import`; (7) só o guardrail e a story mudam.
**Itera (volta ao `@dev`)** só se: frase falsa dentro do domínio que declara; código sem comentários diferente da base (só declarar) ou amostra/asserção antiga a menos; sha256 diferente sem decisão registrada; gate local vermelho; arquivo fora da lista. **Máximo de 2 iterações do `@dev`**; terceira reprovação vai ao orquestrador.
**Vira linha nova, sem iteração:** forma fora do domínio declarado; preferência de redação que não torna frase falsa; número do `@sm` que o `@qa` não reproduza **fora** das frases do comentário (registra "não reproduzido").

## Tarefas (ordem TDD; aqui o "teste" é a conferência por execução)

- [ ] T1. Rodar as sondas do `@po` (`po-d19/tools/`) sobre a base e confirmar os números de AC2. (Não rodado pelo `@dev`: fora do pedido do orquestrador; fica com o `@qa`, item (3) da regra de parada. Ver "Dev Agent Record".)
- [x] T2. Aplicar o diff fixado pelo `@po` (`git apply`) e conferir o sha256 `ffa83829...fad4c`.
- [x] T3. Rodar o arquivo (9 de 9) e a lista fechada de 17 mutantes (AC5).
- [x] T4. Rodar `lint`, `typecheck`, `npm test` (base + 1, "Piso de cobertura: OK."), `check:migrations`, `guardrails-sem-import`.
- [x] T5. Varrer o arquivo e a story com Python (Unicode Cf, Zs fora do espaço comum e CR) antes do commit.
- [x] T6. Atualizar a File List e o Change Log; entregar ao `@qa`.
- [x] T7. Iteração 1 do gate: aplicar o diff da "Correção do `@po` após o gate" sobre `37fd0f9` e conferir o sha256 `3bca6852...60bb6`; refazer o gate local (2756); entregar ao `@qa` (re-gate, iteração 2 de 2).

## Riscos

- **Mesmo arquivo que a D-21 (1).** Se o dono autorizar trocar o comentário do alvo `github-copilot` e a cópia dele no recorte (`:247`), o guardrail muda de novo, e a troca no recorte é **código**, não comentário: quem entrar depois refaz o sha256 e a conferência "código sem comentários igual". Ordem sugerida: a que o orquestrador mergear primeiro fixa a base da outra.
- **Frase que envelhece.** T2 e T3 citam nomes de bloco (`ide`, `ideSync`, `ideSync.targets`) e o formato da mensagem; renomear no código exige reler o cabeçalho (mesmo risco das frases de hoje). Mitigação: domínio dito na frase, sem número de grade; a amostra `P2`/`P3` é o alarme se o `@po` quiser prender.
- **Estimativa de 0,1 d** é palpite do plano; com amostras e refazer mutantes passa disso (não medi).
- **Amostra que prende limite** (ponto 6): se o vigia for endurecido no futuro, o teste reprova por boa razão; por isso a inclinação é declarar.
- **`G11` só tem a forma de recorte** (7 alvos do recorte, não o arquivo real inteiro): o ponto (6) foi varrido também no arquivo real, os demais não.

## Fora de escopo

- Código do guardrail (só amostras novas, se o `@po` quiser), `ide-sync`, `loadConfig`, `.aiox-core/`, `.claude/CLAUDE.md`, AGENTS.md e arquivos de configuração de IDE.
- Matar R6 a R6c por teste (aceitos na D-13); descrever formas de YAML que o `ide-sync` real leria de outro modo (não rodei o `ide-sync`).
- Plano, STATUS, push, PR.

## Não conferido (registro do `@sm`)

- **"546 formas do `@po`" e "334 da sonda do `@qa`"**: scripts não existem no scratchpad; só a composição (426 + 20 + 100 e as 334 das 766) lida na story `REL-FIX-095`.
- **`ide-sync` real** lendo as formas: não rodei; leitura por `js-yaml` 4.3.2 e `yaml` 2.9.0 só nas 7 formas de (5) e nas V18 a V22 de (6) (resultados no apêndice); nas grades `G6` e `G11` guardei a leitura mas não a usei.
- **Suíte com o protótipo** (2756): não rodei; só o arquivo isolado (9 de 9) e `eslint` do arquivo.
- **`typecheck` do protótipo**, `check:migrations` e `lint` do repositório: não rodei (nada foi alterado no worktree além desta story).
- **Mutantes só dos 16 listados**: outras trocas de código não medidas; o ganho das amostras além de M8 e M9 não está excluído.
- **Chaves além de 11 e formas além das grades** (por exemplo `{}` e `[]` vazios em (2), separadores fora dos 8, miolo de 3 ou mais linhas): fora do domínio das frases; a sonda do `@qa` cobre `{}` e `[]` e 4 separadores.
- **Node da CI (22.18.0), CI, E2E, CodeRabbit** (CLI só no WSL do dono): não rodados.
- **Regra de (1) completa**: não achei; a linha de menor recuo falha em 98 de 490 combinações.

## Invariantes respeitados

Migrations não tocadas (1); tenancy, service role, cron (2 a 4) sem relação; calculadoras (5) sem relação; nada em produção, nenhuma credencial (6); sem PII nem conteúdo clínico no texto, nos números ou nas amostras (7). Constitution: Story-Driven (III), No Invention (IV: números só de saída de comando, o que não conferi está acima), Quality First (V).

## File List

- `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts` (modificado pelo diff fixado do `@po`: frases S1 a S8 no cabeçalho e teste novo `REL-FIX-119`; commit `37fd0f9`, numstat 48/14; iteração 1 do gate: S1 e o comentário de seção do teste novo, numstat 8/3 sobre `37fd0f9`, commit `5b9f3e1`).
- `docs/stories/REL-FIX-119.guardrail-ide-config-residuos-da-d13-declarar-ou-amostra-d19.md` (esta story).
- Depois do gate, fora da story: `docs/qa/gates/REL-FIX-119-*.yml` (`@qa`) e as linhas D-19, D-22 e D-23 do plano (orquestrador).

## Decisões pedidas ao `@po` (D1 a D8, uma por ponto)

Para cada ponto: **declarar** (T), **amostra** (P), **ambos**, ou **segue sem frase** (vai à D-22/D-23). O `@sm` não decide.

- **D1** ponto (1): T1 + D-22 para o resto, ou `P1`, ou ambos.
- **D2** ponto (2): T2, `P2` ou ambos.
- **D3** ponto (3): T3; `P3` e `P7t` entram ou não (matam M8 e M9).
- **D4** ponto (4): T4, `P4` ou ambos.
- **D5** ponto (5): T5, `P5` ou ambos.
- **D6** ponto (6): T6, as amostras de "passa" ou nenhuma.
- **D7** ponto (7): T7 (tirar) ou registrar por que ficam.
- **D8** ponto (8): T8, `P6` ou ambos.
- **D9** amostra em teste novo (2755 + 1) ou dentro de teste existente (2755 + 0).

## Textos propostos das linhas novas do plano (uma linha física, 7 barras; só se o `@po` mantiver o que descrevem)

```text
| D-22 | Resíduo da D-19 (`REL-FIX-119`), low, só comentário ou amostra: com o miolo da coleção em fluxo no recuo da chave ou mais raso e o fecho no recuo da chave ou mais raso, a mensagem não segue a regra da linha de menor recuo em 98 de 490 combinações (chave, abertura, miolo, fecho) da grade de 11 chaves (80 com `{`, 18 com `[`); segue sem frase no cabeçalho do guardrail `ide-config-e-agents-md.test.ts`. Criar só se o `@po` escolher "declarar só T1" no ponto (1). Baixa prioridade | `@dev` `@qa` | D-19 | 0,1 d (palpite, não medido) | Regra achada e declarada com frase verdadeira sem número de grade, ou amostra por classe; lint, typecheck e test verdes |
| D-23 | Mutante vivo M4 do guardrail `ide-config-e-agents-md.test.ts` (`directChildren` sem o aparo do fim da linha): na forma testada só muda o texto da mensagem (a linha ofensora aparece com o espaço do fim). Decidir matar (amostra com espaço no fim da linha ofensora e `expect` exato) ou aceitar como limite, como R6. Baixa prioridade | `@po`, `@dev` `@qa` | D-19 | 0,05 d (palpite, não medido) | Decisão registrada; se matar, M4 morre e lint, typecheck e test verdes com base + 0 ou + 1 |
```

## Apêndice: grade, regras e protótipo (para o `@qa` refazer; o `@qa` pode usar a sua)

Cópia: `git archive 09dc1a6 | tar -x -C <pasta fora da árvore>`, link para `web/node_modules` só na cópia. `_lib.ts`: o guardrail com as chamadas `test(` e o `import` de `node:test` tirados por AST, mais `export { rejection, variant, section, CORE_CONFIG_RECORTE, ... }`. Em cópia, `guardrails-sem-import` falha com `_lib.ts` presente (esperado).

- **Grade `G11`**: para cada chave (`ide`, `configs`, `ideSync`, `targets`, `claude-code`, `codex`, `gemini`, `github-copilot`, `cursor`, `antigravity`, `kimi`), trocar o bloco da chave no recorte por: (G1) `chave: <abertura>`, miolo (`a: 1,` e `b: 2` para `{`; `a,` e `b` para `[`) no recuo da chave mais 2, mais 1, no da chave e na coluna 0, e o fecho em 9 posições (recuo da chave mais 2, mais 1, o da chave, 0, 1, 2, 3, TAB no começo, espaços do recuo e TAB), aberturas `{`, `[`, `{ # c`, `[ # c`; (G2 numa linha) `chave:<sep>` e na linha de baixo `{a: 1, b: 2}` ou `[a, b]` no recuo da chave mais 2, mais 1, no da chave, -1 e -2; (G2 várias linhas) o mesmo com a abertura sozinha na linha de baixo, miolo mais 2 e fecho no recuo da chave mais 2, no da chave e -2; (G3) `chave:<sep><abertura>` numa linha e em três linhas com `<sep>` = um espaço, 2 espaços, TAB, espaço e TAB, `&a`, `!t`, `!!map`, `!!seq`, `!!str`; `<sep>` de G2 = nada, 2 espaços, TAB, comentário, `&a`, `!t`, `!!map`, `!!seq`. Deduplicar por texto; rodar em LF e em CRLF. Resultado: 4916 formas, 0 passaram, LF = CRLF.
- **R2** (ponto 2): o bloco da mensagem é o bloco lido cujos filhos ficam na coluna do fluxo; `fora de` se a coluna é um nível, `recuo fora do nível` se está entre dois (1 abaixo de `configs:` e de `targets:`: `ide` e `ideSync`; 3 abaixo do nome do alvo: `ideSync.targets`); a mensagem termina na linha do fluxo. 464 de 464.
- **R3** (ponto 3): a linha citada é a de menor recuo entre a primeira e o fecho (a primeira se empatam); não cita linha só com `&a`, `!t`, `!!map` ou `!!seq` depois dos dois-pontos, a primeira linha mais funda que a chave e o fecho mais fundo que a chave (176 de 176 formas); nas outras 2176 a regra vale (2176 de 2176).
- **(6)**: para cada linha `chave: valor` (fora de comentário) do recorte e do arquivo real, trocar o valor por `&a V`, `*a`, `"abc`, `? x`, `V` + U+0085, `V` + U+3000 e rodar `rejection`.
- **Protótipo** (`_proto.test.ts` na cópia, 1 teste novo ao fim do arquivo): amostras `P1` (`configs: [` com `a,` e `b` no recuo da chave e `]` mais fundo), `P2` (`configs:` e na linha de baixo `{a: 1, b: 2}` no recuo da chave), `P3` (`configs:` e na linha de baixo `{`, miolo mais fundo e `}` na coluna 0: `bloco (raiz): fora de "chave: valor" sem aspas: }`), `P4` (`configs: !!map {`), `P5` (3 níveis), `P7t` (o mesmo de `P3` em `targets:`, mais `assert.throws(() => ideSyncTargets(texto), /bloco \(raiz\): fora de/)`), `P6` (corpo do `codex`, duas linhas) e as 3 de "passa" (V15 a V17). Arquivo 9 de 9; M8 morre só em `P3` e M9 só no `assert.throws`.

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Meta e contexto | PASS | origem (D-19, `plano:262`), dependência (D-13 no `main`), valor e corte claros |
| 2. Guia técnico | PASS | arquivo, linhas, grades, regras R2 e R3, mutantes com troca de texto e protótipo medido |
| 3. Referências | PASS | plano, story e gate da `REL-FIX-105`, story `REL-FIX-095` `:640-643`, arquivo `:21-68`, `:274`, `:296`, `:309` conferidos na base |
| 4. Auto-contenção | PARTIAL | o texto final das frases e as escolhas D1 a D9 são do `@po`; a grade e as regras vêm no apêndice |
| 5. Testabilidade | PASS | cada AC com número medido (2755; 4916; 464; 2176; 1080; 56; M8 e M9) e regra de parada |
| 6. CodeRabbit | N/A | só teste e comentário; CLI só no WSL do dono |

Resultado: **READY para o `@po`** (GO condicionado às decisões D1 a D9). Números só de saída de comando desta sessão; o que não conferi está em "Não conferido".

## Validação do `@po` (validate-next-story, 10 pontos)

Refeito por execução em cópias `git archive` de `4630888` (base `09dc1a6` mais esta story) fora da árvore: `/tmp/claude-0/s/944647417887/scratchpad/po-d19/base` (sondas e mutantes), `.../po-d19/fin` (o arquivo fixado abaixo) e `.../po-d19/clean` (suíte da base); `web/node_modules` por link só nas cópias; Node v22.23.5. Sondas do `@po` em `.../po-d19/tools/` (`_pogrid.ts`, `_pop123.ts`, `_pop3b.ts`, `_pot1.ts`, `_pop58.ts`, `_pop6.ts`; `_polib.ts` é o guardrail com `import test` trocado por função vazia e `export` no fim, gerado por `sed`; `mut.py` roda a lista fechada de mutantes). Em cópia, `guardrails-sem-import` falha com esses arquivos presentes (esperado; o `fin` não os tem).

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Título claro e objetivo | PASS | diz o arquivo, os resíduos e o tipo de mudança |
| 2 | Descrição completa | PASS | "Em linguagem simples" para o dono; origem na linha D-19 (`plano:262`, conferida) |
| 3 | Critérios de aceitação testáveis | PARTIAL | o T3 do `@sm` é falso fora de um domínio que ele não diz (abaixo); AC2, AC4, AC5, AC6 e AC9 reescritos pelo `@po` com o texto fixado |
| 4 | Escopo | PASS | um arquivo de teste mais a story; fora de escopo explícito |
| 5 | Dependências | PASS | `11449ba` ancestral de `4630888` (`git merge-base --is-ancestor`); risco com a D-21 (1) escrito |
| 6 | Estimativa | PASS | 0,1 d: aplicar o diff fixado e refazer a conferência |
| 7 | Valor | PASS | o aviso do vigia diz a verdade sobre os 8 pontos; 3 mutantes vivos morrem |
| 8 | Riscos | PASS | frase que envelhece, mesmo arquivo que a D-21 |
| 9 | Critério de pronto | PASS | regra de parada fixada abaixo |
| 10 | Alinhamento com plano | PASS | linha D-19 em `docs/plano-conclusao-2026-12.md:262`; critério dela atendido ponto a ponto |

**Veredito: GO, 9/10.** Status: Draft → Ready.

### Achado do `@po` no rascunho

O T3 do `@sm` ("a linha citada é a de menor recuo entre a primeira e o fecho") só vale com o fecho no recuo da chave mais 2, no da chave ou menos 2, domínio que a frase não diz. Grade do `@po` (11 chaves, 9 separadores, `{` e `[`, abertura de k-2 a k+2, miolo de 1 a 4 colunas mais fundo que a abertura, fecho com espaços em cada coluna de 0 a k+3): 23568 formas citam linha e a regra de menor recuo acerta 22064; no domínio do `@sm`, 2176 de 2176 (reproduzido). Falha, por exemplo, com `ide:` e a abertura na coluna 2 e o fecho na 1 (cita a abertura). A regra fixada (grupos de colunas) acerta 23568 de 23568.

### Decisões (D1 a D9 e as três perguntas do `@sm`)

Critério: frase só com medida do `@po` no domínio que ela diz; número não reconferível sai; nenhum teste existente muda; mutante vivo que amostra barata mata, morre.

- **D1 (ponto 1): frase S1 (o caso medido) e o resto como limite aceito na frase S8, sem linha D-22.** S1: 96 de 96 (48 com `{`: mensagem igual à da forma numa linha; 48 com `[`: `bloco <o de cima>: fora de "chave: valor" sem aspas: <recuo da chave>a,`). O resto reprova (grade G1 do `@po`: 1912 formas, 0 passaram, LF igual a CRLF), mas a mensagem não tem regra curta. Motivo de não abrir a D-22: o que protege é a reprovação, medida; descrever a mensagem de cada posição é diagnóstico e a cadeia D-09 → D-13 → D-19 já mostrou custo crescente. O dono pode reabrir.
- **D2 (ponto 2): frase S2, sem amostra.** 522 de 522 com mensagem exata (464 nos 8 separadores do `@sm`, reproduzido, mais 58 com `!!str`), 0 passaram, LF igual a CRLF.
- **D3 (ponto 3): frase S3 (regra do `@po`, não o T3) e as amostras de raiz `P3` e `P7t`, no teste novo, como `assert.throws` direto em `ideConfigs` e em `ideSyncTargets` com a mensagem exata.** S3: 26208 formas, 0 passaram, LF igual a CRLF; 23568 de 23568 citam a linha do grupo mais raso; 2640 de 2640 sem linha dão a mensagem da forma numa linha.
- **D4 (ponto 4): frase S4 (lista da abertura), sem amostra.** Com `!!map`, `!!seq`, `!!str`, `&a` e `!t` no lugar do espaço, a mensagem é igual à do espaço em 1912 de 1912 formas cada (G1 do `@po`: miolo de k-2 a k+2 e coluna 0, 11 posições de fecho), LF e CRLF; numa linha, 66 de 66. Por isso a extensão vale para todas as frases do parágrafo da abertura na linha da chave.
- **D5 (ponto 5): frase S5, sem amostra.** As 7 formas, escritas abaixo para reconferência, reprovam em LF e em CRLF com a mensagem que S5 diz.
- **D6 (ponto 6): frase S6 (edita a frase existente), sem amostra de "passa".** Recorte: 40 linhas `chave: valor` x 6 formas = 240, 144 passam, 96 reprovam, só nas 16 linhas lidas por `readBoolean` (9 valores de `ide.configs` e o `enabled` dos 7 alvos), 6 de 6 em cada; arquivo real da base: 196 linhas, 1176 formas, 1080 passam, 96 reprovam nas mesmas 16; LF igual a CRLF. Não prender limite em teste (concordo com o `@sm`).
- **D7 (ponto 7): tirar "546" e "334" (S7).** Fica "medida na story REL-FIX-095, em LF e em CRLF"; a grade G1 do `@po` (inclui `ide`, `configs`, `ideSync`, `targets` e `codex` com `{`, `[` e `{ # c`) e N6 e N7 reprovam em LF e em CRLF.
- **D8 (ponto 8): ressalva dentro de S8.** O corpo do `codex` do parágrafo de custo (`{` no recuo do corpo, numa linha e em duas) dá o bloco do alvo e a primeira linha do fluxo: 4 de 4 separadores (nada, dois espaços, TAB, comentário) com `{` e 4 de 4 com `[`, e a forma numa linha.
- **D9: teste novo**, `REL-FIX-119: ...` (nome exato no diff). Contagem: arquivo 9 de 9; suíte **base + 1** (medido: 2755 em `clean`, 2756 em `fin`).
- **Mutante M4 (D-23 do rascunho): morre agora**, com uma amostra de uma linha no mesmo teste (fecho seguido de TAB, mensagem exata); mata também M4b (aparo só de espaço). Sem linha D-23.
- **Perguntas do `@sm`:** (a) declarar (2), (3), (4), (6), (7) e (8): sim, com o texto do `@po` (S2, S3, S4, S6, S7, S8), mais (1) e (5) (S1, S5); (b) `P3` e `P7t`: sim, na forma acima; `P1`, `P2`, `P4`, `P5`, `P6` e V15 a V17 não entram; (c) tirar 546 e 334: sim.
- **Linhas novas do plano: nenhuma.** D-22 e D-23 não são criadas; o `@qa` só usa a D-22 pela regra de parada.

### Formas do ponto 5 (S5), na sintaxe do arquivo

`CFG = section('  configs:\n', 'mcp:\n')`; `CODEX = '    codex:\n      enabled: false\n      path: .codex/agents\n      format: full-markdown-yaml\n'`.

| Id | Forma (`variant`) | Mensagem medida (LF = CRLF) |
|---|---|---|
| N1 | `variant(CFG, '  configs: {\n    vscode: {\n      x: 1\n    },\n    claude-code: true\n  }\n')` | `bloco ide: fora de "chave: valor" sem aspas:   }` |
| N2 | `variant(CFG, '  configs: {\n    vscode: [\n      x\n    ],\n    claude-code: true\n  }\n')` | `bloco ide: fora de "chave: valor" sem aspas:   }` |
| N3 | `variant(CFG, '  configs: {\n    vscode: {\n  x: 1\n  },\n    claude-code: true\n  }\n')` | `bloco ide: fora de "chave: valor" sem aspas:   },` |
| N4 | `variant(CFG, '  configs: {\n    vscode: {\n      x: {\n        y: 1\n      }\n    }\n  }\n')` | `bloco ide: fora de "chave: valor" sem aspas:   }` |
| N5 | `variant(CODEX, '    codex: {\n      enabled: false,\n      path: {\n        a: 1\n      }\n    }\n')` | `bloco ideSync.targets: fora de "chave: valor" sem aspas:     }` |
| N6 | `variant(CFG, '  configs: { vscode: { x: 1 } }\n')` | `core-config.yaml sem ide.configs` |
| N7 | `variant(CFG, '  configs: { vscode: {\n    x: 1\n  }\n  }\n')` | `bloco ide: fora de "chave: valor" sem aspas:   }` |

### Texto fixado (diff exato)

Arquivo do diff: `/tmp/claude-0/s/944647417887/scratchpad/po-d19/final.diff` (sha256 `66ac99393219f49a04b89cc477bf748536bf86b7df6f4b933213705bc8febee7`; `git apply --check` limpo no worktree em `4630888`). Contra a base: **48 linhas a mais, 14 a menos**; o arquivo vai de 526 para **560 linhas**; sha256 do arquivo resultante **`ffa8382954ec21b0e588e06873ee8e1faabe249a60615316adccb2f4ef5fad4c`**. Frases: S6 em `:21-28`, S7 em `:45-46`, S4 em `:50-51`, S1 e S5 em `:67-71`, S2 em `:72-78`, S3 em `:79-84`, S8 em `:85-89`; teste novo em `:549-560`. Substitui T1 a T8 e o protótipo do `@sm`.

```diff
diff --git a/web/tests/unit/guardrails/ide-config-e-agents-md.test.ts b/web/tests/unit/guardrails/ide-config-e-agents-md.test.ts
index 23b1fa5..b3eae05 100644
--- a/web/tests/unit/guardrails/ide-config-e-agents-md.test.ts
+++ b/web/tests/unit/guardrails/ide-config-e-agents-md.test.ts
@@ -18,12 +18,14 @@
 // `ideSync.validation`; linha funda sob `squadsLocation`, sob o item de `ide.selected` e sob
 // `ideSync.source`; o `ide-sync` cai no padrão com tudo ligado; ver `core-config-yaml-valido.test.ts`
 // (`REL-FIX-093`, D-08), que lê o arquivo com um leitor de YAML e declara os limites dele no
-// cabeçalho). Âncora ou alias antes de um valor escalar na mesma linha (`&a x`, `*a`): em `enabled` do
-// corpo do alvo e nos valores de `ide.configs` reprovam por `readBoolean`; em `path` e `format` do
-// alvo `codex`, em `source` e `enabled` de `ideSync` e em `markdownExploder` e `squadsLocation` da
-// raiz passam, como passam ali aspas abertas, `? x` como valor e U+0085 ou U+3000 depois do valor (ver
-// `core-config-yaml-valido.test.ts` (`REL-FIX-093`, D-08), que lê o arquivo com um leitor de YAML e
-// declara os limites dele no cabeçalho); YAML 1.1 além do que o `js-yaml` aceita.
+// cabeçalho). Âncora ou alias antes de um valor escalar na mesma linha (`&a x`, `*a`), aspas abertas,
+// `? x` como valor e U+0085 ou U+3000 depois do valor: em `enabled` do corpo do alvo e nos valores de
+// `ide.configs` reprovam por `readBoolean`; nas demais linhas `chave: valor` do recorte (`path`,
+// `skillsPath` e `format` dos alvos, `enabled`, `source` e `redirects` de `ideSync`, as três de
+// `ideSync.validation`, `mcp.enabled`, `markdownExploder` e `squadsLocation`) passam (medido na story
+// REL-FIX-119; ver `core-config-yaml-valido.test.ts` (`REL-FIX-093`, D-08), que lê o arquivo com um
+// leitor de YAML e declara os limites dele no cabeçalho); YAML 1.1 além do que o `js-yaml` aceita.
+// A lista do que segue sem ver é das formas medidas, não de todas.
 // REL-FIX-095 (D-09), RF78-04 reaberto: alvo ligado em `ideSync.targets` sem chave em `ide.configs`
 // reprova, no arquivo real e nas amostras do teste REL-FIX-095 (alvo novo ligado, `gemini` tirado de
 // `ide.configs` e ligado, `kimi` ligado); o teste (a) só compara alvo com chave nos dois. A regra não
@@ -40,13 +42,13 @@
 // corpo (numa linha, ou em duas com a segunda no mesmo recuo), com o bloco do alvo e a primeira linha
 // do fluxo. Coleção em fluxo (`{`, `[`, `{` seguido de comentário ou `{` com outro `{` dentro) depois
 // de `ide:`, `configs:`, `ideSync:`, `targets:` ou do nome do alvo `codex`, medida na story
-// REL-FIX-095 (546 formas do `@po`, cada uma em LF e em CRLF, e 334 da sonda do `@qa`, LF e CRLF
-// contados à parte). Com a abertura na linha da chave depois de um espaço, o que segue vale também para
+// REL-FIX-095, em LF e em CRLF. Com a abertura na linha da chave depois de um espaço, o que segue
+// vale também para
 // o nome de cada um dos 7 alvos do recorte (`claude-code`, `codex`, `gemini`, `github-copilot`,
 // `cursor`, `antigravity` e `kimi`), numa linha e em várias linhas com o miolo no recuo da chave mais 1
 // ou mais 2, e para `[` seguido de comentário em várias linhas (medido na story REL-FIX-105). Com a
-// abertura na mesma linha da chave (depois de um espaço, dois espaços, TAB,
-// espaço e TAB, âncora `&a` ou tag `!t`): numa linha, o nível dá só o bloco que falta (por exemplo
+// abertura na mesma linha da chave (depois de um espaço, dois espaços, TAB, espaço e TAB, âncora `&a`
+// ou tag `!t`, `!!map`, `!!seq` ou `!!str`): numa linha, o nível dá só o bloco que falta (por exemplo
 // `core-config.yaml sem ide.configs`) e o alvo dá o bloco e o nome do alvo, sem a linha; em várias
 // linhas com o miolo mais fundo que a chave, dá o mesmo quando o fecho (`}` ou `]`) fica mais fundo
 // que a chave, o bloco de cima e a linha do fecho quando o fecho fica no recuo da chave (amostras F3 e
@@ -62,10 +64,29 @@
 // `ideSync` ou, na coluna 3, `ideSync.targets`) e a linha do fecho. Com o mesmo miolo, o fecho com TAB
 // no começo da linha dá o mesmo que o fecho na coluna 0, e o fecho com espaços no recuo da chave e
 // depois TAB, o mesmo que o fecho no recuo da chave (a linha na mensagem mostra o TAB como `\u{9}`).
-// Ficam sem frase aqui (pendência da D-19), por exemplo: o miolo no recuo da chave ou mais raso, o
-// fluxo da linha de baixo no recuo da chave ou mais raso e o fluxo de várias linhas que começa na linha
-// de baixo; a mensagem depende da posição e algumas repetem uma das descritas aqui. As formas dessas
-// posições medidas na story REL-FIX-105 reprovam, em LF e em CRLF.
+// Com a abertura na linha da chave, o miolo no recuo dela e o fecho mais fundo que ela, `{` dá o mesmo
+// que com o miolo mais fundo e `[` dá o bloco de cima e a primeira linha do miolo. Com outra coleção
+// (`{` ou `[`) aninhada no miolo, em dois ou três níveis, inclusive no alvo `codex` e com `{` dentro na
+// linha da chave, as formas medidas na story REL-FIX-119 dão o bloco que falta numa linha e, em várias,
+// o bloco de cima e a linha do primeiro fecho no recuo da chave.
+// Com `{` ou `[` e o fluxo inteiro numa linha só, logo abaixo da chave, no recuo dela ou até 2 colunas
+// mais raso (depois dos dois-pontos nada, dois espaços, TAB, comentário, âncora `&a` ou tag `!t`,
+// `!!map`, `!!seq` ou `!!str`), dá a linha do fluxo e, pela coluna dela: na 0, `fora de "chave: valor"`
+// em `(raiz)`; na 2, `fora de "chave: valor"` em `ide` (abaixo de `configs:`) ou em `ideSync` (abaixo
+// de `targets:` ou do nome do alvo); na 4 (abaixo do nome do alvo), `fora de "chave: valor"` em
+// `ideSync.targets`; na 1, `recuo fora do nível` em `ide` (abaixo de `configs:`) ou em `ideSync`
+// (abaixo de `targets:`); na 3 (abaixo do nome do alvo), `recuo fora do nível` em `ideSync.targets`.
+// Com o fluxo de várias linhas que começa na linha de baixo (`{` ou `[` sozinho, no recuo da chave ou
+// até 2 colunas mais fundo ou mais raso, o miolo mais fundo que ele e o fecho com espaços em qualquer
+// coluna até 3 além da chave; os mesmos separadores), a mensagem cita a abertura ou o fecho: o que fica
+// no grupo de colunas mais raso (0; 1 e 2; 3 e 4; 5 em diante), a abertura se os dois ficam no mesmo
+// grupo; com âncora ou tag depois dos dois-pontos e a abertura e o fecho mais fundos que a chave, não
+// cita linha e dá o mesmo que a abertura na linha da chave, numa linha.
+// Fica sem frase aqui, como limite aceito na story REL-FIX-119 (sem regra curta): a mensagem com a
+// abertura na linha da chave e o miolo no recuo da chave ou mais raso, fora do caso descrito acima, e o
+// bloco que a mensagem cita no fluxo de várias linhas que começa na linha de baixo (salvo o corpo do
+// alvo `codex` do parágrafo de custo). Essas formas, medidas nas stories REL-FIX-105 e REL-FIX-119,
+// reprovam, em LF e em CRLF.
 // U+000D sozinho nas posições das amostras do AC4 (num comentário, no recuo de um alvo, no fim de
 // `format:` e no lugar de cada U+000A), só o número da linha.
 // As amostras dos testes REL-FIX-085 e REL-FIX-095 partem de um recorte do core-config.yaml embutido
@@ -524,3 +545,16 @@ test('REL-FIX-095: alvo ligado em ideSync.targets sem chave em ide.configs repro
   })
   assert.deepEqual(flagged, [])
 })
+
+// --- REL-FIX-119 (D-19): cada leitor lê a raiz; a linha citada sai sem espaço ou TAB no fim. -------
+
+test('REL-FIX-119: fluxo abaixo de configs: ou targets: fechado na coluna 0 reprova pela raiz nos dois leitores', () => {
+  const below = (key: string, end = '') => `  ${key}:\n    {\n      a: 1,\n      b: 2\n}${end}\n`
+  const configsBlock = section('  configs:\n', 'mcp:\n')
+  const root = 'bloco (raiz): fora de "chave: valor" sem aspas: }'
+  // Mutantes M8 e M9 da story REL-FIX-119: um dos leitores sem a própria leitura da raiz.
+  assert.throws(() => ideConfigs(variant(configsBlock, below('configs'))), { message: root })
+  assert.throws(() => ideSyncTargets(variant(section('  targets:\n', REDIRECTS), below('targets'))), { message: root })
+  // Mutante M4 da story REL-FIX-119: a linha citada sai sem o TAB do fim.
+  assert.equal(rejection(variant(configsBlock, below('configs', '\t'))), root)
+})
```

### Lista fechada de mutantes (troca de texto em `mut.py`; cópia da base e cópia com o arquivo fixado)

| Id | Troca | Base: falham (de 8) | Fixado: falham (de 9) |
|---|---|---|---|
| M1 | `indentOf` com `/^[ \t]+/` | 1 | 1 |
| M2 | `isIgnorable` com `\s` | 1 | 1 |
| M3 | raiz com `>=` em `deeper` | 7 | 8 |
| M4 | `const line = raw` (sem aparo) | **0 (vivo)** | 1 (só `REL-FIX-119`) |
| M4b | aparo só de espaço (`/ +$/`) | **0 (vivo)** | 1 (só `REL-FIX-119`) |
| M5 | sem a recusa de valor na linha do alvo | 1 | 1 |
| M6 | `childBlock` sem `\s*(#.*)?$` | 1 | 1 |
| M7 | `childBlock` para só em `<` | 8 | 8 |
| M8 | `ideConfigs` sem a leitura da raiz | **0 (vivo)** | 1 (só `REL-FIX-119`) |
| M9 | `ideSyncTargets` sem a leitura da raiz | **0 (vivo)** | 1 (só `REL-FIX-119`) |
| M10 | `unpairedEnabled` com `false` | 1 | 1 |
| M11 | `ide.configs` com `deeper` | 1 | 1 |
| F1 | `isIgnorable` aceita linha só de fecho | 1 | 2 |
| F2 | `directChildren` pula linha que começa com `{ [ } ]` | 1 | 2 |
| F3 | "fora de chave: valor" não reprova | 3 | 4 |
| F4 | "recuo fora do nível" não reprova | 2 | 2 |
| F5 | raiz sem `deeper` (2 trocas) | 8 | 9 |

Base: 4 vivos (M4, M4b, M8, M9); fixado: 17 de 17 mortos, nenhum morto na base revive. A coluna "Base" reproduz a do `@sm` nos 16 dele.

### Regra de parada do gate do `@qa` (fixada)

**Confere:** (1) sha256 do arquivo `ffa83829...fad4c`, numstat 48 e 14, 560 linhas, e `git apply` do diff sobre a base dá o mesmo arquivo; (2) TypeScript sem comentários (`createPrinter({ removeComments: true })`) da base é prefixo exato do resultado e o resto é só o teste novo; as 8 chamadas `test(` antigas com nomes e ordem iguais; (3) S1 a S8 verdadeiras no domínio que cada uma diz, por grade própria do `@qa`; (4) arquivo 9 de 9; (5) os 17 mutantes da lista acima, com o resultado da coluna "Fixado"; (6) `npm run lint` 0, `npm run typecheck` 0, `npm test` base + 1 com "Piso de cobertura: OK.", `npm run check:migrations` 0, `guardrails-sem-import` 3 de 3; (7) só o guardrail e esta story mudam (mais o gate).
**Volta ao `@dev` (máximo 2 iterações; a terceira reprovação vai ao orquestrador):** sha256 diferente do fixado; código sem comentários diferente do descrito em (2); teste, amostra ou asserção antiga a menos; mutante da lista vivo; gate local vermelho; arquivo fora da lista. Frase falsa dentro do domínio que ela diz volta ao `@po` (texto) e conta como iteração.
**Vira linha nova sem iteração (D-22, low):** forma fora do domínio declarado com outra mensagem; mutante fora da lista vivo; preferência de redação que não torna frase falsa; número do `@sm` ou do `@po` fora do cabeçalho que o `@qa` não reproduza (registra "não reproduzido").
**Teto do veredito:** PASS só com (1) a (7) conferidos e nenhuma linha nova; com linha nova, CONCERNS; após 2 iterações sem fechar, FAIL ao orquestrador.

### Linha D-19 do plano (proposta, para o orquestrador depois do merge)

```text
| D-19 | **Concluída em 2026-12-15** (story `REL-FIX-119` Done; PR #{PR}, merge `{merge}`, {CI}). Resíduos da D-13 (`REL-FIX-105`), low, só comentário e amostra, sem frase falsa, no guardrail `ide-config-e-agents-md.test.ts` (story `REL-FIX-119`, GO 9/10 do `@po`): no cabeçalho, sem número de grade, (1) miolo no recuo da chave com o fecho mais fundo (`{` como o miolo mais fundo, `[` com o bloco de cima e a primeira linha do miolo) e o resto como limite aceito (reprova, mensagem sem regra curta); (2) fluxo numa linha na linha de baixo: bloco e tipo da mensagem pela coluna do fluxo; (3) fluxo de várias linhas que começa na linha de baixo: a linha citada é a do grupo de colunas mais raso (0; 1 e 2; 3 e 4; 5 em diante), sem linha com âncora ou tag e abertura e fecho mais fundos que a chave; (4) `!!map`, `!!seq` e `!!str` na lista da abertura; (5) coleção aninhada, 7 formas escritas na story; (6) âncora, alias, aspas abertas, `? x`, U+0085 e U+3000 reprovam só nos valores de `ide.configs` e no `enabled` dos alvos e passam nas outras 24 linhas `chave: valor` do recorte; (7) "546" e "334" tirados; (8) a lista "sem frase" ressalva o corpo do `codex` do parágrafo de custo; teste novo `REL-FIX-119` mata M8, M9 e M4, vivos na base (17 de 17 mutantes da lista mortos); código anterior sem comentários igual ao da base; arquivo 9 de 9, `npm test` base + 1, `lint`, `typecheck` e `check:migrations` verdes. Baixa prioridade | `@dev` `@qa` | D-13 | 0,1 d (palpite, não medido) | Cada forma medida e com amostra, ou declarada no cabeçalho com frase verdadeira sem número de grade; os números herdados do cabeçalho reconferidos ou tirados; a lista "sem frase" sem sobrepor o que o cabeçalho já descreve; lint, typecheck e test verdes |
```

### Medido pelo `@po`

Arquivo fixado na cópia `fin`: 9 de 9 (`node --test`), `npx eslint` do arquivo 0; `npm run lint` 0, `npm run typecheck` 0, `npm run check:migrations` 0 (46 ativos), `npm test` 2756 pass, 0 fail, 0 skipped, "Piso de cobertura: OK."; `guardrails-sem-import` 3 de 3. Base `clean`: `npm test` 2755, "Piso de cobertura: OK.". Varredura de invisíveis (Cf, Zs fora de U+0020, CR) no arquivo fixado, no diff e nesta story: nada; U+0085 e U+3000 só aparecem escritos como texto.

### Não conferido pelo `@po`

- "4916" (`G11`), "2416" (`G6`) e "22144" (sonda do `@qa` da `REL-FIX-105`): não refiz as grades do `@sm` nem a sonda; refiz as minhas (números acima).
- "98 de 490" (ponto 1, regra de menor recuo com o miolo raso) e os 176 sem linha no domínio do `@sm`: não reproduzidos.
- Leitura de `js-yaml` e `yaml` nas formas de (5) e (6); `ide-sync` real.
- Ponto 8 nos 7 alvos (56 de 56 do `@sm`): só o `codex` (8 de 8).
- Node da CI (22.18.0), CI, E2E, CodeRabbit.

### Correção do `@po` após o gate (iteração 1 de 2, QA-RF119-01)

Pax (`@po`), 2026-12-15, modo YOLO. Muda só a frase S1 do cabeçalho e o comentário de seção do teste `REL-FIX-119`; nenhuma linha de código nem de teste muda. Substitui, para o re-gate, o "Texto fixado", a "Regra de parada" e a "Linha D-19" acima (que ficam como registro de `37fd0f9`).

**Como foi medido.** Cópias `git archive` de `57ddf5c` fora da árvore: `/tmp/claude-0/s/944647417887/scratchpad/po2-d19/head` (sondas) e `.../po2-d19/new` (com o texto novo; mutantes), `web/node_modules` por link só nas cópias, Node v22.23.5. Scripts próprios em `.../po2-d19/tools/` (`mklib.py`, `strip.cjs`) e `.../po2-d19/head/web/tests/unit/guardrails/` (`_po2s1.ts`, `_po2old.ts`, `_po2qarule.ts`, `_po2rest.ts`, `_po2s2.ts`); oráculo escrito a partir do texto da frase. Grade da S1: 11 chaves (`ide`, `configs`, `ideSync`, `targets` e os 7 alvos do recorte), os 9 separadores da lista da abertura na linha da chave, 4 aberturas (`{`, `[`, `{ # c`, `[ # c`), 16 miolos fixos (`a: 1,`/`b: 2`; `a,`/`b`; `"vscode": false,`/`"zed": false`; `vscode: false,`/`zed: false`; `a: 1,`/`"b": 2`; `'a': 1,`/`b: 2`; `a: 1, b: 2`; `"a"`; `zz: 1,`/`yy: [1, 2]`; `a: 1`/`# c`/`b: 2`; `? a`/`: 1`; `a:1`; `a:`/`b: 2`; `a: 1,`/`a: 2`; a própria chave com e sem valor) mais até 4 com chave do bloco de cima (a irmã anterior e a posterior, quando existem, sozinhas e com uma linha entre aspas), fecho de k+1 a k+4, LF e CRLF.

**Medida do achado (frase antiga, abertura com um espaço, LF).** `{` com o miolo em estilo JSON: 0 de 44 dão o mesmo que o miolo mais fundo (o `@qa`: 0 de 33, com 3 fechos); `[` com `a: 1,`/`b: 2`: 0 de 44 dão o bloco de cima e a primeira linha do miolo (dão o bloco que falta); com o miolo das grades, 44 de 44 em cada. Reproduzido. **Conferido além do `@qa`:** com chave repetida no miolo, ou chave do miolo igual a outra do bloco de cima, a mensagem é `bloco <o de cima>: chave <nome> repetida`: a frase antiga erra nessas formas e a regra proposta no gate também (30816 formas em LF, a regra do `@qa` acerta 21888; as 8928 que erra são todas de chave repetida; nas sem repetição acerta todas).

**Frase S1 nova, medida:** 61632 de 61632 formas (LF e CRLF) dão a mensagem que a frase diz, 0 passaram: 24768 com linha fora de `chave: valor` sem aspas, 17856 com chave repetida, 19008 sem reprovação no bloco de cima (iguais ao miolo mais fundo, k+2; e o miolo mais fundo igual à forma numa linha, `{}` ou `[]`, em 9504 de 9504).

**S2 a S8 relidas procurando o mesmo defeito** (afirmação mais larga que a grade, por conteúdo do miolo ou do fluxo): S2, S3 e S4 não dependem do conteúdo nos miolos acima (16 a 20 por chave), comparados com o miolo das grades: S2 20232 de 20232 (mesmo bloco e tipo, a linha citada é a do fluxo), S3 1016640 de 1016640 e S4 236160 de 236160 (mensagem igual; S3 com abertura de k-2 a k+2, miolo 1 a 4 colunas mais fundo e fecho de 0 a k+3; S4 com os 9 separadores da lista, o espaço contado duas vezes, miolo 1 a 4 mais fundo e fecho de 0 a k+3), LF e CRLF. S5 e S8 já se restringem às formas medidas; S6 lista as linhas; S7 é ausência de número. Nenhuma outra frase trocada.

**Comentário da linha 549 (agora 554), X1 e X2 do `@qa`:** corrigido agora, só comentário: "a linha citada sai sem espaço ou TAB no fim" vira "a linha citada sai sem o TAB do fim", que é o que a amostra prende (mesmo número de caracteres na linha). X1 e X2 seguem vivos (matar pede amostra nova, fora desta iteração) e ficam na D-22, com o item (1) reescrito.

#### Texto fixado da iteração 1 (diff exato sobre `37fd0f9`)

Arquivo do diff: `/tmp/claude-0/s/944647417887/scratchpad/po2-d19/fix1.diff` (sha256 `30781cd082ee1c8580b08b77fc87db50b0bf5a23259d7b4e3cd15b382b6eac7f`). Contra `37fd0f9`: **8 linhas a mais, 3 a menos**; contra a base `09dc1a6`: 53 e 14; o arquivo vai de 560 para **565 linhas**; sha256 do arquivo resultante **`3bca68526ad6cd11b31bca6c88150a98107366ce6a3fdbd15fe5125dae260bb6`**. S1 em `:67-73`; comentário de seção do teste novo em `:554`.

```diff
diff --git a/web/tests/unit/guardrails/ide-config-e-agents-md.test.ts b/web/tests/unit/guardrails/ide-config-e-agents-md.test.ts
index b3eae05..7d9dce3 100644
--- a/web/tests/unit/guardrails/ide-config-e-agents-md.test.ts
+++ b/web/tests/unit/guardrails/ide-config-e-agents-md.test.ts
@@ -64,8 +64,13 @@
 // `ideSync` ou, na coluna 3, `ideSync.targets`) e a linha do fecho. Com o mesmo miolo, o fecho com TAB
 // no começo da linha dá o mesmo que o fecho na coluna 0, e o fecho com espaços no recuo da chave e
 // depois TAB, o mesmo que o fecho no recuo da chave (a linha na mensagem mostra o TAB como `\u{9}`).
-// Com a abertura na linha da chave, o miolo no recuo dela e o fecho mais fundo que ela, `{` dá o mesmo
-// que com o miolo mais fundo e `[` dá o bloco de cima e a primeira linha do miolo. Com outra coleção
+// Com a abertura na linha da chave (depois de um dos separadores listados acima para ela), o miolo
+// no recuo dela e o fecho mais fundo que ela, cada linha do miolo é lida como filha do bloco de cima,
+// com a regra do nível, e a primeira linha desse bloco que a regra reprova dá a mensagem: fora de
+// `chave: valor` sem aspas, o bloco de cima e a linha; chave repetida (inclusive chave do miolo igual
+// a outra do bloco de cima ou do próprio miolo), `bloco <o de cima>: chave <nome> repetida`. Se
+// nenhuma reprova, `{` e `[` dão o mesmo que com o miolo mais fundo (formas medidas na story
+// REL-FIX-119, miolo de uma a três linhas). Com outra coleção
 // (`{` ou `[`) aninhada no miolo, em dois ou três níveis, inclusive no alvo `codex` e com `{` dentro na
 // linha da chave, as formas medidas na story REL-FIX-119 dão o bloco que falta numa linha e, em várias,
 // o bloco de cima e a linha do primeiro fecho no recuo da chave.
@@ -546,7 +551,7 @@ test('REL-FIX-095: alvo ligado em ideSync.targets sem chave em ide.configs repro
   assert.deepEqual(flagged, [])
 })
 
-// --- REL-FIX-119 (D-19): cada leitor lê a raiz; a linha citada sai sem espaço ou TAB no fim. -------
+// --- REL-FIX-119 (D-19): cada leitor lê a raiz; a linha citada sai sem o TAB do fim. ---------------
 
 test('REL-FIX-119: fluxo abaixo de configs: ou targets: fechado na coluna 0 reprova pela raiz nos dois leitores', () => {
   const below = (key: string, end = '') => `  ${key}:\n    {\n      a: 1,\n      b: 2\n}${end}\n`
```

**Conferido no texto novo** (cópia `new` e worktree com link temporário, removido): TypeScript sem comentários (`createPrinter({ removeComments: true })`) igual ao de `37fd0f9` (25220 caracteres nos dois); arquivo 9 de 9; lista fechada 17 de 17 mortos e os 22 extras do `@qa` com o mesmo resultado do gate (10 vivos, mais X6 e X20 equivalentes; script `qa-d19/tools/qamut.py`, lido antes); no worktree, `npm run lint` 0, `npm run typecheck` 0, `npm run check:migrations` 0 ("Migration integrity PASS: 46 active file(s)"), `npm test` `ℹ tests 2756`, `ℹ pass 2756`, `ℹ fail 0`, `ℹ skipped 0`, "Piso de cobertura: OK.".

#### Regra de parada do re-gate (iteração 2 de 2, fixada)

**Confere:** (1) sha256 do arquivo `3bca6852...60bb6`, 565 linhas, numstat 8 e 3 contra `37fd0f9` (53 e 14 contra `09dc1a6`), e `git apply` do diff acima sobre o arquivo de `37fd0f9` dá o mesmo arquivo; (2) TypeScript sem comentários igual ao de `37fd0f9` (e o da base prefixo dele); 9 chamadas `test(` com nomes e ordem iguais; (3) a S1 nova verdadeira no domínio que diz, por grade própria do `@qa` (incluindo chave repetida), e o comentário da linha 554 verdadeiro; S2 a S8 com texto igual ao do gate da iteração 1; (4) arquivo 9 de 9; (5) os 17 mutantes da lista com a coluna "Fixado"; (6) `npm run lint` 0, `npm run typecheck` 0, `npm test` 2756 (base + 1) com "Piso de cobertura: OK.", `npm run check:migrations` 0, `guardrails-sem-import` 3 de 3; (7) só o guardrail e esta story mudam (mais o gate).
**Falha em qualquer item (frase falsa no domínio que diz, inclusive a S1 nova; sha256 diferente; código diferente; mutante da lista vivo; gate local vermelho; arquivo fora da lista):** FAIL, volta ao orquestrador; não há terceira iteração.
**Vira linha nova sem iteração:** a D-22 (texto abaixo) e o que a regra anterior já mandava para linha nova (forma fora do domínio declarado; mutante fora da lista vivo; preferência de redação; número não reproduzido fora do cabeçalho).
**Teto do veredito:** CONCERNS (a D-22 existe); PASS não cabe.

#### Linha D-22 (decisão do `@po` sobre QA-RF119-02)

A `linha_d_22` do gate **não vale como está**: o item (1) cita o comentário "sem espaço ou TAB no fim", que esta iteração troca. Vale com o item (1) reescrito e a cabeça nova citada; o resto é do `@qa` (efeitos dos mutantes medidos por ele, não refeitos aqui):

```text
| D-22 | Resíduos do gate da D-19 (`REL-FIX-119`, gate `docs/qa/gates/REL-FIX-119-guardrail-ide-config-residuos-da-d13-declarar-ou-amostra-d19.yml`), low, só teste: mutantes fora da lista fechada do `@po`, vivos na base `09dc1a6` (arquivo 8 de 8) e na cabeça `753088f` (9 de 9), e com o texto da iteração 1 do `@po` (9 de 9), do guardrail `ide-config-e-agents-md.test.ts`, nenhum revivido pela D-19: (1) aparo da linha citada só de TAB ou de um caractere (a linha sai com o espaço do fim; a amostra do teste `REL-FIX-119` só tem TAB no fim, e o comentário dele foi restringido ao TAB pelo `@po` na iteração 1 do gate); (2) `rejectLoneCr` tirado de um só leitor (a mensagem troca `U+000D sozinho` por outra); (3) valor sem o aparo do fim (`enabled: false` seguido de dois espaços e comentário, que o `js-yaml` lê como `false`, passaria a reprovar); (4) `ideSync.targets` sem filhos aceito (com o mutante, o recorte com `targets:` vazio passa); (5) `ide.configs` sem filhos aceito (com o mutante, passa com todos os alvos desligados); (6) corpo do alvo lido com `deeper` (com o mutante, linha mais funda no corpo do `gemini` passa); (7) leitores em ordem trocada em `rejection` e cabeçalho de bloco aceito em qualquer recuo (mudam a mensagem ou reprovam a mais). Equivalentes por leitura, fora da linha: partição só em CRLF e LF e `!entries.get(name)`. Decidir, por item, amostra que mata ou limite declarado no cabeçalho com frase verdadeira. Baixa prioridade | `@po`, `@dev` `@qa` | D-19 | 0,1 d (palpite, não medido) | Cada mutante morto por amostra ou declarado como limite com frase verdadeira; nenhum mutante morto na base revive; lint, typecheck e test verdes |
```

#### Linha D-19 do plano (substitui a de cima; para o orquestrador depois do merge)

```text
| D-19 | **Concluída em 2026-12-15** (story `REL-FIX-119` Done; PR #{PR}, merge `{merge}`, {CI}). Resíduos da D-13 (`REL-FIX-105`), low, só comentário e amostra, sem frase falsa, no guardrail `ide-config-e-agents-md.test.ts` (story `REL-FIX-119`, GO 9/10 do `@po`; S1 refeita pelo `@po` na iteração 1 do gate, QA-RF119-01): no cabeçalho, sem número de grade, (1) abertura na linha da chave, miolo no recuo dela e fecho mais fundo: o miolo é lido como filho do bloco de cima, com a regra do nível (a primeira linha que ela reprova dá a mensagem, fora de `chave: valor` ou chave repetida; sem reprovação, `{` e `[` como o miolo mais fundo), e o resto do miolo no recuo da chave ou mais raso como limite aceito (reprova, mensagem sem regra curta); (2) fluxo numa linha na linha de baixo: bloco e tipo da mensagem pela coluna do fluxo; (3) fluxo de várias linhas que começa na linha de baixo: a linha citada é a do grupo de colunas mais raso (0; 1 e 2; 3 e 4; 5 em diante), sem linha com âncora ou tag e abertura e fecho mais fundos que a chave; (4) `!!map`, `!!seq` e `!!str` na lista da abertura; (5) coleção aninhada, 7 formas escritas na story; (6) âncora, alias, aspas abertas, `? x`, U+0085 e U+3000 reprovam só nos valores de `ide.configs` e no `enabled` dos alvos e passam nas outras 24 linhas `chave: valor` do recorte; (7) "546" e "334" tirados; (8) a lista "sem frase" ressalva o corpo do `codex` do parágrafo de custo; teste novo `REL-FIX-119` (comentário restrito ao TAB do fim) mata M8, M9 e M4, vivos na base (17 de 17 mutantes da lista mortos); código anterior sem comentários igual ao da base; arquivo 9 de 9, `npm test` base + 1, `lint`, `typecheck` e `check:migrations` verdes. Baixa prioridade | `@dev` `@qa` | D-13 | 0,1 d (palpite, não medido) | Cada forma medida e com amostra, ou declarada no cabeçalho com frase verdadeira sem número de grade; os números herdados do cabeçalho reconferidos ou tirados; a lista "sem frase" sem sobrepor o que o cabeçalho já descreve; lint, typecheck e test verdes |
```

#### Não conferido pelo `@po` nesta iteração

- Miolo com mais de três linhas, com linhas em recuos diferentes, com U+000D sozinho, com espaço ou TAB no fim, e fecho além de k+4: fora da grade (a frase diz "formas medidas", miolo de uma a três linhas).
- Efeitos dos mutantes vivos descritos nos itens (2) a (7) da D-22: só refiz vivo ou morto, não o efeito.
- Leitura do `js-yaml` e do `yaml` nas formas novas; `ide-sync` real; Node da CI (22.18.0), CI, CodeRabbit (CLI só no WSL do dono).
- Diagnóstico SYNAPSE e `checklist-runner` anexados ao pedido: fora da missão (correção de texto), não executados.

## Dev Agent Record

**Agente:** Dex (`@dev`), 2026-12-15, modo YOLO. Worktree `wt-d19`, branch `local/d19`, sobre `60eb78d`. Node v22.23.5.

### Implementação

- Diff do `@po`: a cópia `po-d19/final.diff` tem sha256 `66ac99393219f49a04b89cc477bf748536bf86b7df6f4b933213705bc8febee7` e é byte a byte igual ao bloco `diff` embutido nesta story (`cmp` sem diferença). Guardrail antes: sha256 `4eb015149a360255410a20be5166f6dd7c85fc330e4796d783ae32fb783d07f0`, 526 linhas. `git apply --check` limpo; depois de `git apply`: sha256 `ffa8382954ec21b0e588e06873ee8e1faabe249a60615316adccb2f4ef5fad4c`, 560 linhas, `git diff --numstat` 48/14. Nada adaptado.
- Commit do teste: `37fd0f9` (`test(guardrails): ...`). Nenhum outro arquivo de código ou teste mudou; `.claude/`, `.aiox-core/`, AGENTS.md e configuração de IDE não tocados.
- IDS: REUSE (o texto e o diff são os fixados pelo `@po`; script de mutantes `po-d19/tools/mut.py` e `strip.cjs` reusados, lidos antes). Nenhum arquivo criado na árvore.

### Mutantes (AC5)

Cópias `git archive` fora da árvore: `dev-d19/base` (`09dc1a6`) e `dev-d19/head` (`60eb78d` mais o diff fixado, sha256 conferido `ffa83829...fad4c`), `web/node_modules` por link só nas cópias; `python3 -I po-d19/tools/mut.py <cópia>/web`. Cada troca casou (F5 com 2 trocas, as outras com 1).

| Id | Base: falham (de 8) | Cabeça: falham (de 9) | Testes que falham na cabeça |
|---|---|---|---|
| M1 | 1 | 1 | REL-FIX-085 |
| M2 | 1 | 1 | REL-FIX-085 |
| M3 | 7 | 8 | REL-FIX-078, REL-FIX-085 (5), REL-FIX-095, REL-FIX-119 |
| M4 | **0 (vivo)** | 1 | só REL-FIX-119 |
| M4b | **0 (vivo)** | 1 | só REL-FIX-119 |
| M5 | 1 | 1 | REL-FIX-085 |
| M6 | 1 | 1 | REL-FIX-085 |
| M7 | 8 | 8 | REL-FIX-078 (2), REL-FIX-085 (5), REL-FIX-095 |
| M8 | **0 (vivo)** | 1 | só REL-FIX-119 |
| M9 | **0 (vivo)** | 1 | só REL-FIX-119 |
| M10 | 1 | 1 | REL-FIX-095 |
| M11 | 1 | 1 | REL-FIX-085 |
| F1 | 1 | 2 | REL-FIX-085, REL-FIX-119 |
| F2 | 1 | 2 | REL-FIX-085, REL-FIX-119 |
| F3 | 3 | 4 | REL-FIX-085 (3), REL-FIX-119 |
| F4 | 2 | 2 | REL-FIX-085 (2) |
| F5 | 8 | 9 | todos |

Base: 4 vivos (M4, M4b, M8, M9); cabeça: 17 de 17 mortos; nenhum morto na base revive. Igual à coluna "Fixado" do `@po`. Sem mutante, o arquivo dá 8 de 8 na base e 9 de 9 na cabeça (`node --test`).

### AC3 (código sem comentários)

`po-d19/tools/strip.cjs` (TypeScript com `createPrinter({ removeComments: true })`): o da base é prefixo exato do da cabeça (`true`) e o resto começa em `test('REL-FIX-119: ...`. As 8 linhas `test(` da base ficam com nomes e ordem iguais; a única nova é a do `REL-FIX-119`.

### Gate local (raiz do worktree, link temporário para `web/node_modules`, removido antes dos commits)

- `npm run lint`: exit 0. `npm run typecheck`: exit 0.
- `npm test`: exit 0; `ℹ tests 2756`, `ℹ pass 2756`, `ℹ fail 0`, `ℹ skipped 0`, "Piso de cobertura: OK."; os 3 testes `AC6` de `guardrails-sem-import` e o `REL-FIX-119` com ✔.
- `npm run check:migrations`: exit 0, "Migration integrity PASS: 46 active file(s)".
- Varredura de invisíveis (Python: Cf, Zs fora de U+0020, CR) no guardrail e nesta story: 0 achados.

### Não conferido pelo `@dev`

- Sondas e grades de AC2 (S1 a S8, `po-d19/tools/_po*.ts`): não rodei (tarefa T1 aberta; é o item (3) do `@qa`).
- Mutantes fora da lista fechada; Node da CI (22.18.0), CI, E2E, CodeRabbit (CLI só no WSL do dono).

### [AUTO-DECISION]

- Trailer dos commits → o do lembrete do sistema (`Claude Opus 5.5`), aceito pelo orquestrador (razão: o pedido diz que esse trailer é aceito; o de `regras-comuns.md` cita outro modelo).

### Iteração 1 do gate (T7, QA-RF119-01)

Dex (`@dev`), 2026-12-15, modo YOLO, sobre `c9bdd6c` (guardrail igual ao de `37fd0f9`: `git diff --quiet` sem diferença, sha256 `ffa83829...fad4c`, 560 linhas). Node v22.23.5.

- **Diff.** O bloco `diff` de "Texto fixado da iteração 1" (extraído desta story com `awk`) é byte a byte igual a `po2-d19/fix1.diff` (`cmp` sem diferença; sha256 dos dois `30781cd082ee1c8580b08b77fc87db50b0bf5a23259d7b4e3cd15b382b6eac7f`). `git apply --check` limpo; depois de `git apply`: sha256 `3bca68526ad6cd11b31bca6c88150a98107366ce6a3fdbd15fe5125dae260bb6`, 565 linhas, `git diff --numstat` 8/3 contra `37fd0f9` e 53/14 contra `09dc1a6`. Nada adaptado. Commit `5b9f3e1` (`test(guardrails): ...`), só o guardrail.
- **Código sem comentários.** Script próprio `dev2-d19/tools/strip2.cjs` (`createPrinter({ removeComments: true })`): o de `37fd0f9` e o novo são iguais (`true`, 25220 caracteres nos dois); 9 chamadas `test(` nos dois, nomes e ordem iguais.
- **Mutantes.** Cópias `git archive` de `c9bdd6c` fora da árvore: `dev2-d19/old` (como está) e `dev2-d19/new` (com o diff aplicado, sha256 conferido `3bca6852...60bb6` e igual ao do worktree por `cmp`), `web/node_modules` por link só nas cópias; script próprio `python3 -I dev2-d19/tools/mut2.py <cópia>/web`, com as trocas da lista fechada. Sem mutante: 9 de 9 nas duas. Cada troca casou (F5 com 2, as outras com 1). **17 de 17 mortos nas duas cópias**, com os mesmos testes que falham da tabela de "Mutantes (AC5)" acima: M4, M4b, M8 e M9 só no `REL-FIX-119`; M3 8, M7 8, F1 2, F2 2, F3 4, F4 2, F5 9, os outros 1.
- **Gate local** (raiz do worktree, link temporário para `web/node_modules`, removido antes dos commits): `npm run lint` exit 0; `npm run typecheck` exit 0; `npm run check:migrations` exit 0, "Migration integrity PASS: 46 active file(s)"; `npm test` exit 0, `ℹ tests 2756`, `ℹ pass 2756`, `ℹ fail 0`, `ℹ skipped 0`, "Piso de cobertura: OK."; os 3 testes `AC6` de `guardrails-sem-import` e o `REL-FIX-119` com ✔.
- **Invisíveis.** Script próprio `dev2-d19/tools/scan2.py` (Cf, Zs fora de U+0020, Zl, Zp, U+0085, CR) no guardrail e nesta story: 0 achados.
- IDS: REUSE (diff fixado pelo `@po`; as trocas de texto dos mutantes são as da lista fechada, reescritas em script próprio). Nenhum arquivo criado na árvore.

**Não conferido pelo `@dev` nesta iteração:** a S1 nova e o comentário da linha 554 contra grade (é o item (3) do re-gate do `@qa`); os 22 mutantes extras do `@qa`; Node da CI (22.18.0), CI, E2E, CodeRabbit (CLI só no WSL do dono); diagnóstico SYNAPSE e `checklist-runner` anexados ao pedido (fora da missão, não executados).

## QA Results

**Revisor:** Quinn (`@qa`), 2026-12-15. Gate: `docs/qa/gates/REL-FIX-119-guardrail-ide-config-residuos-da-d13-declarar-ou-amostra-d19.yml`. **Decisão: FAIL (NEEDS_WORK), iteração 1 de 2, volta ao `@po` (texto).** Cabeça revisada `753088f`, base `09dc1a6`. Sondas e mutantes com scripts próprios em cópias `git archive` (`/tmp/claude-0/s/944647417887/scratchpad/qa-d19/`), Node v22.23.5. A tarefa T1 (sondas da AC2) foi feita pelo `@qa` com grade própria, não com as sondas do `@po`.

**Confere (regra de parada, itens 1, 2 e 4 a 7):**

- sha256 do guardrail `ffa83829...fad4c`, 560 linhas, numstat 48 e 14; o bloco `diff` desta story é igual a `po-d19/final.diff` e, aplicado à base, dá o mesmo arquivo.
- Código sem comentários (`createPrinter({ removeComments: true })`): o da base é prefixo exato do da cabeça e o resto é só o teste `REL-FIX-119`; 8 nomes antigos na mesma ordem.
- Arquivo 9 de 9 (base 8 de 8). `npm run lint` 0, `npm run typecheck` 0, `npm test` 2756 pass, 0 fail, 0 skipped, "Piso de cobertura: OK." (base medida: 2755), `npm run check:migrations` 0 (46 ativos), `guardrails-sem-import` 3 de 3. Só o guardrail e esta story mudam.
- Lista fechada: 17 de 17 mutantes mortos na cabeça; M4, M4b, M8 e M9 vivos na base e mortos só pelo `REL-FIX-119`; nenhum morto na base revive.

**Frases (item 3):** S2 522 de 522; S3 23568 de 23568 com linha e 2640 de 2640 sem linha; S4 7254 de 7254 iguais ao espaço, 198 de 198 numa linha e 4320 de 4320 na regra do fecho; S5 7 de 7; S6 recorte 240 formas (144 passam, 96 reprovam só nas 16 linhas de `readBoolean`) e arquivo real 1176 (1080 e 96, as mesmas 16); S7 sem "546" nem "334"; S8 23328 formas, 0 passaram, e o corpo do alvo 112 de 112. LF e CRLF iguais em todas.

**Achados:**

- **QA-RF119-01 (bloqueante pela regra de parada; impacto low):** S1 é falsa no domínio que diz, porque não restringe o miolo. Com o miolo das grades vale (88 de 88 com um espaço; 792 de 792 com os 9 separadores). Com o miolo do `{` com chaves entre aspas, no estilo JSON (`"vscode": false,`), 0 de 33 formas dão "o mesmo que com o miolo mais fundo": dão o bloco de cima e a primeira linha do miolo. O `js-yaml` lê essa forma. Com o miolo do `[` em `chave: valor`, a mensagem é a do bloco que falta. Nada passa. A proposta medida está no gate (regra "o miolo é lido como filho do bloco de cima", 15840 de 15840), e o item (1) da linha D-19 precisa mudar do mesmo modo.
- **QA-RF119-02 (low, sem iteração):** 12 mutantes fora da lista fechada vivem na base e na cabeça. Dois deles (X6 e X20) são equivalentes por leitura. Nenhum revive por causa desta story. Eles viram a linha nova D-22 (texto no gate).

**Não conferido:** CI e Node 22.18.0; `ide-sync` real; as grades do `@sm` e do `@po` (números próprios no gate); chave do miolo repetindo chave do bloco de cima; CodeRabbit (CLI só no WSL do dono).

### Re-gate (iteração 2 de 2)

**Revisor:** Quinn (`@qa`), 2026-12-15. Cabeça revisada `ee2c74a` (guardrail em `5b9f3e1`), base `09dc1a6`. **Decisão: CONCERNS (aprovado, não bloqueante)**, no teto fixado pela regra do re-gate (a D-22 existe). QA-RF119-01 resolvido. Gate atualizado com o histórico da iteração 1 preservado em `history.iteration_1`. Sondas, mutantes e cópias em `/tmp/claude-0/s/944647417887/scratchpad/qa2-d19/`, com scripts próprios. Node v22.23.5.

**Regra do re-gate, item por item:**

1. sha256 `3bca6852...60bb6`, 565 linhas, numstat 8/3 contra `37fd0f9` e 53/14 contra `09dc1a6`. O bloco `diff` desta story é igual a `po2-d19/fix1.diff` (`cmp`). Aplicado com `git apply` ao arquivo de `37fd0f9`, dá o arquivo da cabeça.
2. TypeScript sem comentários: o de `37fd0f9` e o da cabeça são iguais (25220 caracteres nos dois), e o da base (24561) é prefixo deles. Há 9 chamadas `test(` com nomes e ordem iguais.
3. **S1 nova: verdadeira no domínio que diz**, pela grade do `@qa`: 11 chaves, um alfabeto de 27 linhas de miolo (válidas, fora da forma, comentário e 4 de chave repetida: a própria chave, chave repetida dentro do miolo e as irmãs anterior e posterior), LF e CRLF.
   - Miolo de 1 e 2 linhas, com os 9 separadores, 4 aberturas e fecho de k+1 a k+4: 2348352 de 2348352.
   - Miolo de 3 linhas, com um espaço, `{` e `[` e fecho em k+1: 840768 de 840768.
   - Nas formas que reprovam, a mensagem bate com a primeira linha do bloco de cima que a regra reprova: fora da forma em 2274168 formas, chave repetida em 572272.
   - Nas 342680 que não reprovam, a mensagem é igual à do miolo em k+2, à do miolo em k+1 e à da forma numa linha.
   - Nenhuma forma passou.

   **Comentário da linha 554: verdadeiro.** M8 e M9 morrem só no `REL-FIX-119`, e M4 e M4b também. X1 e X2 vivem, o que a frase restrita ao TAB admite. As frases S2 a S8 têm o mesmo texto da iteração 1.
4. Arquivo 9 de 9; `guardrails-sem-import` 3 de 3.
5. Os 17 mutantes da lista morrem, com os números da coluna "Fixado". M4, M4b, M8 e M9 morrem só no `REL-FIX-119`. Nenhum mutante morto na base vive na cabeça. Os 12 extras do gate anterior vivem na base e na cabeça, como diz a D-22.
6. `npm run lint` 0, `npm run typecheck` 0, `npm test` 2756 pass, 0 fail, 0 skipped e "Piso de cobertura: OK." (a base medida dá 2755), `npm run check:migrations` 0 (46 ativos).
7. Só o guardrail e esta story mudam, mais o gate.

**Para o orquestrador:** `closure_proposals` do gate traz as linhas D-19 (linha 512 desta story, com `{PR}`, `{merge}` e `{CI}`) e D-22 (linha 506), copiadas byte a byte. Cada uma ocupa uma linha física com 7 barras.

**Não conferido nesta iteração:**
- S2 a S8 não foram medidas de novo, porque o texto não mudou.
- Ficaram fora da grade da S1: miolo de 4 linhas ou mais, U+000D sozinho no miolo e fecho além de k+4.
- Os efeitos dos mutantes extras (itens 2 a 7 da D-22) não foram medidos de novo.
- Não conferidos: `js-yaml` nas formas novas, `ide-sync` real, CI, Node 22.18.0 e CodeRabbit (CLI só no WSL do dono).
- O diagnóstico SYNAPSE e o `checklist-runner` anexados ao pedido não foram executados (fora da missão).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Draft: medição dos 8 pontos da D-19 e de "22144" em cópia da base `09dc1a6`, opções declarar x amostra por ponto com custo medido, mutantes M1 a M11 e F1 a F5, protótipo de amostras, contagem esperada, textos T1 a T8 e linhas D-22 e D-23 propostas | River (`@sm`) |
| 2026-12-15 | 0.2.0 | Validated GO (9/10) — Status: Draft → Ready. D1 a D9 decididos; T3 do `@sm` reprovado (falso fora do domínio não dito) e trocado pela regra por grupos de colunas; texto exato fixado (S1 a S8 e teste novo `REL-FIX-119` com M8, M9 e M4), sha256 `ffa83829...fad4c`; lista fechada de 17 mutantes; regra de parada; linha D-19; sem D-22 e D-23 | Pax (`@po`) |
| 2026-12-15 | 0.3.0 | Implementada: diff fixado do `@po` aplicado sem adaptação (sha256 `ffa83829...fad4c`, 560 linhas, 48/14, commit `37fd0f9`); 17 mutantes reproduzidos (base 4 vivos, cabeça 17 de 17 mortos); lint, typecheck, `npm test` 2756 com "Piso de cobertura: OK." e `check:migrations` verdes; Status: Ready → InReview | Dex (`@dev`) |
| 2026-12-15 | 0.3.1 | Gate do `@qa`: FAIL (NEEDS_WORK), iteração 1 de 2, devolvida ao `@po` por QA-RF119-01 (frase S1 falsa no domínio que diz: miolo não restrito). O resto confere: sha256, AC3, S2 a S8, 17 de 17 mutantes, 2755 → 2756, lint, typecheck e `check:migrations` verdes. QA-RF119-02 (mutantes fora da lista vivos) vira proposta da linha D-22. Status mantido em InReview | Quinn (`@qa`) |
| 2026-12-15 | 0.3.2 | Iteração 1 do gate (QA-RF119-01): S1 refeita (o miolo é lido como filho do bloco de cima; linha fora de `chave: valor` ou chave repetida dá a mensagem; senão, como o miolo mais fundo), medida em 61632 de 61632 formas, incluindo chave repetida (não conferida pelo `@qa`; a regra do gate erra nelas); S2 a S8 relidas, sem outro defeito; comentário de seção do teste novo restrito ao TAB do fim; diff novo sobre `37fd0f9` (8/3, sha256 do arquivo `3bca6852...60bb6`, 565 linhas), regra de parada do re-gate (iteração 2 de 2, falha vai ao orquestrador), D-22 decidida com o item (1) reescrito e linha D-19 refeita. Status: InReview → Ready | Pax (`@po`) |
| 2026-12-15 | 0.3.3 | T7: diff da iteração 1 aplicado sem adaptação (igual a `fix1.diff`, sha256 `30781cd0...6eac7f`; arquivo `3bca6852...60bb6`, 565 linhas, 8/3 contra `37fd0f9` e 53/14 contra `09dc1a6`; commit `5b9f3e1`); código sem comentários igual ao de `37fd0f9`; 17 de 17 mutantes mortos; lint, typecheck, `npm test` 2756 com "Piso de cobertura: OK." e `check:migrations` verdes. Status: Ready → InReview (re-gate, iteração 2 de 2) | Dex (`@dev`) |
| 2026-12-15 | 0.3.4 | Re-gate do `@qa`, iteração 2 de 2: CONCERNS (aprovado, não bloqueante; teto pela D-22). sha256, numstat, `git apply` e código sem comentários conferidos; S1 nova verdadeira em 3189120 de 3189120 formas da grade do `@qa` (chave repetida incluída); comentário da linha 554 verdadeiro; 17 de 17 mutantes; 2755 → 2756, lint, typecheck e `check:migrations` verdes. QA-RF119-01 resolvido; QA-RF119-02 vira D-22. Linhas D-19 e D-22 em `closure_proposals` do gate. Status mantido em InReview | Quinn (`@qa`) |
| 2026-12-15 | 0.3.5 | Status: InReview → Done. PR #191 mesclado (`477e044`); CI do PR run `49618554123` (cabeça `b18f452`), tentativa 1: 11 jobs success e 1 skipped, 2778 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; CI do `main`, run `49633012371` (`477e044`), tentativa 1, 11 jobs success e 1 skipped, 2778 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; deployment de Production `8579254571` success. Total do CI do PR = base do `main` (2777) + 1. O status `Vercel` do commit do PR ficou `failure` por limite da conta (mais de 100 deployments no dia), sem Preview; o CI do repositório não depende do Preview e o PR só muda teste e documento. Sobra na linha D-22 do plano | Orquestrador |
