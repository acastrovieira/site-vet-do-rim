# REL-FIX-119 — Guardrail do `core-config.yaml`: resíduos da D-13 (`REL-FIX-105`), um a um, declarados no cabeçalho com frase verdadeira ou cobertos por amostra (só comentário e/ou amostra de teste)

**Status:** Draft (2026-12-15)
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

1. **AC1 (decisões aplicadas).** Para cada ponto (1) a (8), o resultado no arquivo é o que o `@po` fixou em D1 a D8 (frase, amostra, ambas, ou "segue sem frase" com a linha D-22/D-23). Nenhum ponto fica sem decisão registrada.
2. **AC2 (frases verdadeiras).** Cada frase nova de T1 a T8 que o `@po` fixar é verdadeira por execução do `@qa`, no domínio que ela declara, com a grade do apêndice ou outra do próprio `@qa` (referência do `@sm`: `G11` 4916 formas, 0 passaram, LF = CRLF; R2 464 de 464; R3 2176 de 2176 e 176 sem linha; tags 132 de 132; (6) 1080 e 144 passam, 96 reprovam; (8) 56 de 56).
3. **AC3 (código e amostras antigas iguais).** O texto do arquivo a partir de `import assert from 'node:assert/strict'` fica igual ao da base, exceto amostras e testes acrescentados; as 8 chamadas `test(` e seus nomes ficam; nenhuma amostra nem asserção sai. Se só declarar: o TypeScript sem comentários (`createPrinter({ removeComments: true })`) é igual ao da base.
4. **AC4 (contagens só crescem).** Arquivo 8 de 8 (só declarar, ou amostra em teste existente) ou 9 de 9 (teste novo); suíte 2755 + 0 ou 2755 + 1, "Piso de cobertura: OK.".
5. **AC5 (mutantes).** Se o `@po` escolher as amostras `P3` e `P7t`: M8 e M9 morrem (cada um falha só no teste que traz a amostra) e nenhum mutante morto hoje deixa de morrer; o `@qa` refaz M1 a M11 e F1 a F5.
6. **AC6 (números herdados).** Os números "546" e "334" saem do cabeçalho (T7), ou o `@po` registra por que ficam; a lista "sem frase" não repete o que o cabeçalho descreve (T8).
7. **AC7 (invariantes do gate).** `npm run lint` 0, `npm run typecheck` 0, `npm test` verde com "Piso de cobertura: OK.", `npm run check:migrations` sem alteração, `guardrails-sem-import` verde (3 de 3; as amostras novas não importam nada); só o guardrail e esta story mudam (mais o gate do `@qa`); `.aiox-core/`, `.claude/`, `web/src`, `.github/` e `supabase/` sem diff.
8. **AC8 (arquivos reais).** O `core-config.yaml` e o `AGENTS.md` reais passam sem edição (testes (a), (b), AC5 e `REL-FIX-095` verdes sobre o texto real).
9. **AC9 (linhas do plano).** A linha D-19 vira "concluída" (marcadores preenchidos pelo orquestrador depois do merge); D-22 e D-23 são criadas só se o `@po` mantiver o que elas descrevem.

## Regra de parada do gate (proposta; o `@po` fixa)

**O `@qa` confere:** (1) sha256 e numstat do arquivo contra o fixado pelo `@po`; (2) AC3; (3) frases F verdadeiras no domínio declarado, por grade própria; (4) 8 ou 9 testes, nomes antigos iguais; (5) mutantes (AC5); (6) `lint`, `typecheck`, `npm test`, `check:migrations`, `guardrails-sem-import`; (7) só o guardrail e a story mudam.
**Itera (volta ao `@dev`)** só se: frase falsa dentro do domínio que declara; código sem comentários diferente da base (só declarar) ou amostra/asserção antiga a menos; sha256 diferente sem decisão registrada; gate local vermelho; arquivo fora da lista. **Máximo de 2 iterações do `@dev`**; terceira reprovação vai ao orquestrador.
**Vira linha nova, sem iteração:** forma fora do domínio declarado; preferência de redação que não torna frase falsa; número do `@sm` que o `@qa` não reproduza **fora** das frases do comentário (registra "não reproduzido").

## Tarefas (ordem TDD; aqui o "teste" é a conferência por execução)

- [ ] T1. Refazer `G11` e as regras R2 e R3 (apêndice) sobre a base e confirmar 4916 formas, 0 passaram, 464 de 464, 2176 de 2176.
- [ ] T2. Aplicar ao guardrail as decisões D1 a D8 do `@po` (comentário e/ou amostras); conferir o sha256 fixado.
- [ ] T3. Se houver amostra: rodar o arquivo (8 de 8 ou 9 de 9) e refazer M1 a M11 e F1 a F5 (AC5).
- [ ] T4. Rodar `lint`, `typecheck`, `npm test` (2755 + 0 ou + 1, "Piso de cobertura: OK."), `check:migrations`, `guardrails-sem-import`.
- [ ] T5. Varrer o arquivo e a story com Python (Unicode Cf, Zs fora do espaço comum e CR) antes do commit.
- [ ] T6. Atualizar a File List e o Change Log; entregar ao `@qa`.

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

## File List (prevista)

- `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts` (modificado: comentário e/ou amostras, conforme D1 a D8).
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

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Draft: medição dos 8 pontos da D-19 e de "22144" em cópia da base `09dc1a6`, opções declarar x amostra por ponto com custo medido, mutantes M1 a M11 e F1 a F5, protótipo de amostras, contagem esperada, textos T1 a T8 e linhas D-22 e D-23 propostas | River (`@sm`) |
