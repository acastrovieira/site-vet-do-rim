# REL-FIX-105 — Guardrail do `core-config.yaml` depois da `REL-FIX-095`: frases do cabeçalho para os 7 alvos, `[` com comentário, fecho com TAB e fecho em coluna sem bloco; limite do arquivo real e pendência nova declarados (só comentário)

**Status:** Draft
**Tipo:** só comentário de teste (SDC) · **Data:** 2026-12-15
**Origem:** item **D-13** de `docs/plano-conclusao-2026-12.md:226` (linha que começa com `| D-13 |`), resíduos do gate da `REL-FIX-095` (D-09): `docs/qa/gates/REL-FIX-095-guardrail-ide-config-regra-do-rf78-04-amostra-de-divergencia-e-cabecalho-verdadeiro-so-teste.yml` (veredito PASS na iteração 4; `issues:` QA-RF95-R1, TEST-RF95-02 e TEST-RF95-03 fechados, `closure_proposals.linha_d_13`).
**Executor:** `@dev` · **Gate:** `@qa` · **Validação:** `@po` · **Estimativa:** 0,1 d (a do plano; mantida: só comentário, com a medida já feita nesta story).
**Dependência:** D-09 (`REL-FIX-095`) no `main` (PR #168, `e7fb80d`, ancestral da base por `git merge-base --is-ancestor`). Sem dependência de outra linha; cria a linha **D-19** (texto abaixo).
**Árvore do levantamento:** worktree `wt-d13`, branch `local/d13`, base `6860232` (merge do PR #170). O `main` avançou sem tocar o guardrail: o arquivo na base tem sha256 `fed15dd6328f148db509a79b6194fcfc0aab6adcfbffc331ecd761c098ebc81b`, o mesmo do texto que o `@qa` aprovou na iteração 4 da `REL-FIX-095`. Sem rebase, sem push.
**Numeração:** `REL-FIX-105` indicada pelo orquestrador; linhas novas do plano: **D-19** (usada aqui) e **D-20** (não precisa).
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `.github/`, sem `supabase/`, sem `.aiox-core/` e sem `.claude/`.** A linha D-13 não pede mudança em `.claude/CLAUDE.md` nem em `.aiox-core/`: nada nesta story depende de autorização do dono. Muda um arquivo: `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts`, só comentário (o código sem comentários fica igual).
**Como foi conferido:** leitura mais **execução**. Cópias `git archive HEAD` fora da árvore (`/tmp/claude-0/s/944647417887/scratchpad/sm-d13/base` para medir e `.../proto` para o protótipo do diff), `web/node_modules` por link só nas cópias (a árvore não recebeu link), Node v22.23.5, `js-yaml` 4.3.2 e `yaml` 2.9.0 (lidos de `node_modules`). Duas profundidades, ditas ao lado do número: **arquivo** (`node --test tests/unit/guardrails/ide-config-e-agents-md.test.ts`) e **suíte** (`npm test` da raiz). Os scripts e as saídas ficam no scratchpad (não versionados); a grade e o oráculo estão no apêndice para o `@qa` refazer.

## Problema

### Em linguagem simples

O projeto tem um teste-vigia que lê o arquivo de configuração das IDEs (`.aiox-core/core-config.yaml`) e reprova a configuração que faria o programa `ide-sync` recriar pastas de IDE que o dono mandou tirar. O vigia lê o arquivo "à mão", linha por linha, e por isso reprova qualquer escrita estranha em vez de tentar adivinhar. O teste tem, no começo, um **texto de aviso** que diz exatamente o que o vigia faz com cada escrita estranha. Esse aviso é uma promessa: cada frase dele tem de ser verdadeira quando alguém roda o vigia.

No gate da `REL-FIX-095` o aviso foi corrigido três vezes até as frases ficarem verdadeiras. Sobraram dois tipos de coisa: (a) formas de escrita que o aviso nunca mediu e por isso não menciona (o que muda se o bloco fosse do alvo `gemini` e não do `codex`, se a abertura fosse `[` com comentário, se o fecho viesse recuado com TAB, se o fecho ficasse numa coluna que não é de nenhum bloco); (b) um limite do próprio teste, que nunca foi escrito: o teste não consegue provar sozinho que está lendo o arquivo real e não a cópia embutida dele.

Nesta medição o vigia **reprovou as formas testadas**: 0 passaram em 2416 formas da grade ampla e em 740 da grade das frases, cada uma em LF e em CRLF. Ou seja, não há buraco de segurança novo: falta só o aviso dizer a verdade completa sobre o que mediu. A story corrige o aviso e anota o que continua sem frase.

### No código (lido na base `6860232`)

- `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts:41-58`: o trecho do cabeçalho sobre "coleção em fluxo" (`{`, `[`, `{` com comentário, `{` dentro de `{`). Cita só o alvo `codex` (`:42`) e termina em `:55-58` com "Outras posições do miolo, do fecho ou do fluxo na linha de baixo ... dão outras mensagens, não descritas aqui (pendência da D-13)".
- `:61-64`: o parágrafo sobre o recorte embutido (`CORE_CONFIG_RECORTE`, `:200`) e o arquivo real; não diz que trocar um pelo outro passa.
- Código lido: `directChildren` (`:102-121`), `childBlock` (`:80-93`), `ideConfigs` (`:138`), `ideSyncTargets` (`:153`), `rejection` (`:285-296`), teste `REL-FIX-095` (`:483-515`, linha `:484` lê o arquivo real).
- Arquivo na base: **515 linhas**, **8 testes** (`node --test`: 8 pass, 0 fail). Suíte: **2705 testes**, 2705 pass, 0 fail, 0 skipped, "Piso de cobertura: OK." (`npm test` sobre a base, cópia `sm-d13/base`; o número do orquestrador, 2680 em `d7eba56`, é o de antes do avanço do `main`).

## Estado de hoje, medido (cada ponto da linha D-13)

Medido na cópia da base (`sm-d13/base`) com um `rejection` extraído do próprio arquivo (as linhas 1-172 e 196-315 mais um `export`), e com `js-yaml` 4.3.2 e `yaml` 2.9.0 lendo o mesmo texto. "Passou" = `rejection` devolveu `''`.

| # | Ponto da linha D-13 | Forma medida | O guardrail hoje | Medida | Reproduzido |
|---|---|---|---|---|---|
| P1 | fluxo depois do nome de alvo que não seja `codex` | os 7 alvos do recorte, 4 aberturas (`{`, `[`, `{ # c`, `[ # c`), miolo mais fundo que a chave (+1 e +2), 9 posições de fecho, e 4 formas numa linha; LF e CRLF | reprova; mensagem igual à prevista pelo cabeçalho para `codex` | 740 formas distintas, 0 passaram; oráculo do apêndice: 0 divergências; `gemini` igual a `codex` em 144 de 144 (grade 1) | sim |
| P2 | fecho recuado com TAB | `}` ou `]` com TAB no começo; e com espaços do recuo da chave e depois TAB | reprova; TAB no começo dá a mensagem do fecho na coluna 0 (`bloco (raiz)`), espaços e TAB dão a do fecho no recuo da chave | 88 de 88 e 88 de 88 (grade 1); parte das 740 | sim |
| P3 | `[` seguido de comentário | `chave: [ # c`, 2 linhas e fecho em 9 posições | reprova; mesma mensagem que `[` sem comentário | 164 de 164 (grade 1); parte das 740 | sim |
| P4 | aninhado em várias linhas além da forma A3 | 5 formas à mão (`{ a: { } }`, `{ [ ] }`, `}` interno no recuo da chave, 3 níveis, aninhado no alvo `codex`) | reprova nas 5 (bloco de cima e a linha do fecho; no alvo, `ideSync.targets`); `js-yaml` lê as 5, o `yaml` recusa 1 | 5 de 5 reprovam; não entrou na grade | sim (só à mão) |
| P5 | R6: teste `REL-FIX-095` lendo o recorte no lugar do arquivo real | troca de `ideConfigs()` e `ideSyncTargets()` por `...(CORE_CONFIG_RECORTE)` na linha `:484` | arquivo **8/8 verde**: mutante vivo; o mesmo no teste (a) (`:174-175`, R6a): 8/8 verde | 2 mutantes vivos na base | sim |
| P6 | TEST-RF95-02: fecho mais raso que a chave numa coluna sem bloco | coluna 1 abaixo de `configs:`/`targets:`, 1 e 3 abaixo do alvo; miolo +1 e +2; `{`, `[`, com e sem comentário | `bloco X: recuo fora do nível: <linha do fecho>`, com X = `ide` (`configs`), `ideSync` (`targets`; alvo na coluna 1) ou `ideSync.targets` (alvo na coluna 3) | 128 formas, 0 passaram, oráculo 0 divergências; `js-yaml` lê 128 de 128 e o `yaml` recusa 128 de 128. **"220 de 766": não reproduzido** (a sonda de 766 era do `@qa`, não disponível) | qualitativo |
| P7 | fluxo na linha de baixo no recuo da chave ou mais raso (as "26 formas do `@po`") | 8 separadores (nada, 2 espaços, TAB, comentário, `&a`, `!t`, `!!map`, `!!seq`), `{` e `[`, 6 chaves, recuo da chave, -1 e -2 | reprova; a mensagem é a do fecho na mesma coluna (28 de 28 conferidas, separador nenhum) | 224 formas, 0 passaram; **"26 formas": não reproduzido** (outra grade) | parcial |
| P8 | fluxo de várias linhas que começa na linha de baixo | 8 separadores, 2 aberturas, 6 chaves, 5 recuos da primeira linha, 3 posições de fecho | reprova; a mensagem depende também do fecho (a mesma primeira linha dá mensagens diferentes conforme a coluna do fecho; por exemplo `ide`, `{`, recuo da chave mais 2: fecho mais 2 dá o bloco `ide`, fecho na coluna 0 dá `(raiz)`) | 1152 formas, 0 passaram | sim; não descrito |
| P9 | o que vem entre a chave e a abertura, além dos 6 separadores | `!!map`, `!!seq`, `!!str` antes da abertura, numa linha e em várias | reprova; mesma categoria de mensagem que com um espaço | 72 de 72 (3 tags x 2 aberturas x 6 chaves x numa linha e em várias) | sim |
| P10 | âncora, alias, aspas abertas, `? x` como valor, U+0085 e U+3000 em valores fora dos 7 lugares listados | 17 formas à mão: as das frases de hoje (V1 a V14) e 3 fora da lista (V15 a V17: `&a` em `skillsPath` do `claude-code`, em `path` do `gemini` e em `mcp.enabled`) | V1 a V3 reprovam por `readBoolean`; V4 a V14 passam (como o cabeçalho diz); V15 a V17 passam e o `js-yaml` e o `yaml` leem as três | 17 de 17 como previsto | sim |
| P11 | "segue sem ver": outras formas além das 5 medidas na story | as 5 (`mcp` e `ideSync.validation` com chave repetida; linha funda sob `squadsLocation`, sob o item de `ide.selected` e sob `ideSync.source`) | passam (`''`); `js-yaml` e `yaml` recusam as 5 (como o cabeçalho diz) | 5 de 5 | sim; "outras" ficam sem medida |
| P12 | QA-RF95-R1 (mutante QA6) | `rejection` devolve só a divergência (QA6a) ou só o alvo ligado sem chave (QA6b) | QA6a morre em 1 teste (`REL-FIX-095`); QA6b morre em 2 (`REL-FIX-085 AC4` e `REL-FIX-095`) | 7/8 e 6/8 | sim; **já fechado** |
| P13 | última frase do cabeçalho ("dão outras mensagens, não descritas aqui") | miolo no recuo da chave: `{` com o fecho mais fundo dá a mensagem descrita (`core-config.yaml sem ide.configs`) | a frase "outras mensagens" não vale para cada forma fora do domínio: algumas repetem uma descrita | exemplo na grade ampla (`configs`, `{`, miolo no recuo da chave, fecho mais 2: o bloco que falta) | sim |

Totais da grade ampla (apêndice, `probe3`): 2416 formas distintas = 632 (abertura na linha da chave) + 108 + 108 (tags `!!map`, `!!seq`, `!!str`) + 416 (fluxo numa linha na linha de baixo) + 1152 (várias linhas na linha de baixo); em LF e em CRLF a mensagem é a mesma nas 2416; 0 passaram; o `js-yaml` lê 1304 e o `yaml` lê 1000 (as outras são YAML inválido para o leitor).

Mutantes do código, base e protótipo (troca de texto que casa uma vez; só os de interesse da linha):

| Id | Troca | Base | Com o diff |
|---|---|---|---|
| M1 | `indentOf` conta TAB como recuo | morto (1 teste) | igual |
| M2 | `isIgnorable` com `\s` | morto (1) | igual |
| M3 | `directChildren` pula linha no recuo (`>=`) | morto (7) | igual |
| M5 | tira a recusa de valor na linha do alvo | morto (1) | igual |
| M6 | `childBlock` sem âncora de fim no cabeçalho | morto (1) | igual |
| M7 | `childBlock` para só em recuo menor | morto (8) | igual |
| M10 | `unpairedEnabled` devolve vazio | morto (1) | igual |
| M11 | `ide.configs` aceita linha mais funda | morto (1) | igual |
| QA6a, QA6b | ver P12 | mortos | iguais |
| **R6** | teste `REL-FIX-095` lê o recorte | **vivo (8/8)** | vivo (aceito) |
| **R6a** | teste (a) lê o recorte | **vivo (8/8)** | vivo (aceito) |
| M4, M8, M9 | tira o aparo do fim da linha; tira a leitura da raiz em `ideConfigs` ou em `ideSyncTargets` | vivos | vivos; fora da linha D-13 (M8 e M9 são redundantes entre si, `rejection` chama os dois leitores; M4 não analisado) |

O diff é só comentário: nenhum mutante muda de situação, e é por isso que a story **não acrescenta amostra** (decisão D3 abaixo): entre os 15 mutantes do código medidos, os vivos (R6, R6a, M4, M8, M9) não são de amostra das formas de P1 a P3 e P6.

## Corte proposto (decisão do `@po`)

**Entra agora (REL-FIX-105, só comentário, sem desenho novo, base + 0 testes):**
1. P1, P2, P3: o cabeçalho passa a dizer que as mensagens já descritas valem também para `[` com comentário e para os 7 alvos (740 formas), e descreve o fecho com TAB.
2. P6 (TEST-RF95-02): uma frase para o fecho numa coluna sem bloco (128 formas).
3. P13 e a pendência: a última frase ("dão outras mensagens, não descritas aqui") é trocada por uma lista do que fica sem frase e uma frase verdadeira sobre elas; "pendência da D-13" passa a "pendência da D-19".
4. P5 (R6): aceito com motivo, como frase de limite no parágrafo do recorte. Motivo: a troca do arquivo real pelo recorte passa em qualquer teste que leia o arquivo real (R6 e R6a vivos), e a leitura do arquivo real não tem como se provar por dentro; quem pega é a revisão do texto do teste (o gate confere o sha256 fixado).
5. P12: já fechado na iteração 2 da `REL-FIX-095`; só registro.

**Vai para a linha nova D-19 (texto abaixo):** P4 (aninhado além da A3), P7 e P8 (fluxo na linha de baixo: a medida mostra que a mensagem segue a coluna, mas descrever dá muitas frases), P9 (tags), P10 e P11 ("além de" e "outras" formas), a nova leitura dos números herdados (546 e 334 formas, não conferidos aqui).

**Se a linha D-13 já estivesse vazia de trabalho real:** não está. As frases de P1, P2, P3 e P6 não existem no cabeçalho de hoje, e a última frase diz "outras mensagens" onde a medida mostra que algumas repetem as descritas. A alternativa de fechar sem story é a opção B da decisão D1.

## Valor

O vigia do `core-config.yaml` é o que impede o `ide-sync` de recriar pastas de IDE removidas. O aviso do começo do arquivo é o único lugar onde o limite do vigia está escrito; frase falsa ali já custou três rodadas de gate. Depois desta story cada frase é verdadeira por execução, o que ainda não vale fica separado e numerado (D-19), e o limite do arquivo real está escrito.

## Comportamento esperado

- O arquivo `ide-config-e-agents-md.test.ts` muda **só em comentário**: o código, as amostras, os 8 nomes de teste e as asserções ficam iguais byte a byte (conferência: `diff` do texto a partir de `import assert` dá vazio).
- O cabeçalho passa a trazer as frases da seção "Frases de comentário (rascunho)".
- A linha D-13 do plano é substituída (texto abaixo) e a D-19 é criada pelo orquestrador depois do merge.

## Desenho

**Opção recomendada (A): só comentário.** Diff proposto (protótipo em `sm-d13/proto`, **não** aplicado à árvore). `git diff --no-index --numstat` contra a base: **17 linhas a mais, 6 a menos**; o arquivo vai de 515 para 526 linhas; sha256 do protótipo `68bb9f8fb4ca501137c78c4a81b290f7205fce2f2dc1e2c0c50e60989eefc4bf` (o `@po` pode fixar outro texto; aí o sha muda).

```diff
@@ -41,7 +41,11 @@
 // do fluxo. Coleção em fluxo (`{`, `[`, `{` seguido de comentário ou `{` com outro `{` dentro) depois
 // de `ide:`, `configs:`, `ideSync:`, `targets:` ou do nome do alvo `codex`, medida na story
 // REL-FIX-095 (546 formas do `@po`, cada uma em LF e em CRLF, e 334 da sonda do `@qa`, LF e CRLF
-// contados à parte). Com a abertura na mesma linha da chave (depois de um espaço, dois espaços, TAB,
+// contados à parte). As mensagens abaixo valem também para `[` seguido de comentário e para o nome de
+// cada um dos 7 alvos do recorte (`claude-code`, `codex`, `gemini`, `github-copilot`, `cursor`,
+// `antigravity` e `kimi`), com um espaço antes da abertura e o miolo no recuo da chave mais 1 ou mais
+// 2 (740 formas do `@sm`, cada uma em LF e em CRLF, story REL-FIX-105). Com a abertura na mesma linha
+// da chave (depois de um espaço, dois espaços, TAB,
 // espaço e TAB, âncora `&a` ou tag `!t`): numa linha, o nível dá só o bloco que falta (por exemplo
 // `core-config.yaml sem ide.configs`) e o alvo dá o bloco e o nome do alvo, sem a linha; em várias
 // linhas com o miolo mais fundo que a chave, dá o mesmo quando o fecho (`}` ou `]`) fica mais fundo
@@ -52,16 +56,23 @@
 // mais 1 ou mais 2): se depois dos dois-pontos da chave não há nada, ou há dois espaços, um TAB ou um
 // comentário, o nível dá o próprio bloco e a linha do fluxo (por exemplo `bloco ide.configs:` e a
 // linha) e o alvo dá o bloco do alvo e a linha do fluxo; se há âncora `&a` ou tag `!t`, dá o mesmo que
-// com a abertura na linha da chave, numa linha. Outras posições do miolo, do fecho ou do fluxo na linha
-// de baixo (por exemplo o fecho numa coluna sem bloco, como 1 ou 3, o miolo no recuo da chave ou mais
-// raso, o fluxo da linha de baixo no recuo da chave, mais raso ou em várias linhas) dão outras
-// mensagens, não descritas aqui (pendência da D-13).
+// com a abertura na linha da chave, numa linha. Com o miolo mais fundo que a chave e o fecho numa
+// coluna sem bloco, mais rasa que a chave (coluna 1 abaixo de `configs:` ou `targets:`; 1 ou 3 abaixo
+// do nome do alvo), a mensagem é `recuo fora do nível` do bloco lido que contém a coluna (`ide`,
+// `ideSync` ou, na coluna 3, `ideSync.targets`) e a linha do fecho. Com o mesmo miolo, o fecho com TAB
+// no começo da linha dá a mensagem do fecho na coluna 0 e o fecho com espaços no recuo da chave e
+// depois TAB dá a do fecho no recuo da chave. Sem frase aqui (pendência da D-19): o miolo no recuo da
+// chave ou mais raso, o fluxo da linha de baixo no recuo da chave ou mais raso e o fluxo de várias
+// linhas que começa na linha de baixo; a mensagem depende da posição e algumas repetem uma das
+// descritas aqui. O guardrail reprova as 2416 formas da grade ampla do `@sm` (cada uma em LF e em
+// CRLF, story REL-FIX-105).
 // U+000D sozinho nas posições das amostras do AC4 (num comentário, no recuo de um alvo, no fim de
 // `format:` e no lugar de cada U+000A), só o número da linha.
 // As amostras dos testes REL-FIX-085 e REL-FIX-095 partem de um recorte do core-config.yaml embutido
 // aqui (CORE_CONFIG_RECORTE), não do arquivo real; o arquivo real segue lido pelos dois testes da
 // REL-FIX-078, pelo AC5 e pelo teste REL-FIX-095 (os dois leitores o aprovam e `claude-code` está nos
-// dois mapas).
+// dois mapas). Trocar o arquivo real pelo recorte no teste (a) ou no teste REL-FIX-095 deixa o
+// arquivo verde (8 de 8 na story REL-FIX-105): só a revisão do texto do teste pega a troca.
 import assert from 'node:assert/strict'
 import { readFileSync } from 'node:fs'
 import { resolve } from 'node:path'
```

Custo (falso positivo em edição legítima futura): comentário não reprova nada. O risco é o inverso, frase que deixa de ser verdadeira quando alguém muda o código do vigia sem reler o cabeçalho; por isso cada frase nova tem a medida na tabela "Frase e medida" e o gate refaz a grade.

**Alternativa (B): só declarar.** Não estender as frases de P1 a P3 e P6; só trocar a última frase por uma lista honesta (sem as mensagens medidas) e acrescentar R6. Custo menor (menos frases a conferir), mas o cabeçalho perde 4 medidas já feitas e a D-19 nasce maior.

**Alternativa (C): comentário mais 1 teste** (`REL-FIX-105`, base + 1) com 6 amostras (`gemini` com `}` no recuo do nome, `[ # c` com fecho mais fundo, fecho com TAB, fecho com espaços e TAB, fecho na coluna 1 abaixo de `configs:`, fecho na coluna 3 abaixo do alvo). Custo: mais um teste a manter, sem matar mutante novo do código (ver tabela), e cada amostra nova é frase que o gate tem de reler.

## Frases de comentário (rascunho; cada frase é verdadeira por execução, sem "todo", "sempre" nem "nenhum")

Texto exato do protótipo, por frase; o `@po` fixa o texto final.

| # | Frase (no diff acima) | Sustentação medida |
|---|---|---|
| 1 | "As mensagens abaixo valem também para `[` seguido de comentário e para o nome de cada um dos 7 alvos do recorte (`claude-code`, `codex`, `gemini`, `github-copilot`, `cursor`, `antigravity` e `kimi`), com um espaço antes da abertura e o miolo no recuo da chave mais 1 ou mais 2 (740 formas do `@sm`, cada uma em LF e em CRLF, story REL-FIX-105)." | grade das frases: 740 distintas (696 em várias linhas, 44 numa linha), oráculo 0 divergências, 0 passaram; `claude-code` e os outros 6 alvos entram, o recorte tem 7 alvos (AC5 do arquivo: `targets.length === 7`) |
| 2 | "Com o miolo mais fundo que a chave e o fecho numa coluna sem bloco, mais rasa que a chave (coluna 1 abaixo de `configs:` ou `targets:`; 1 ou 3 abaixo do nome do alvo), a mensagem é `recuo fora do nível` do bloco lido que contém a coluna (`ide`, `ideSync` ou, na coluna 3, `ideSync.targets`) e a linha do fecho." | 128 formas com essa mensagem; blocos conferidos: `configs`/coluna 1: `ide`; `targets`/coluna 1: `ideSync`; alvo/coluna 1: `ideSync`; alvo/coluna 3: `ideSync.targets`; a mensagem termina na linha do fecho (`  }`, `    ]`, conferido em amostras) |
| 3 | "Com o mesmo miolo, o fecho com TAB no começo da linha dá a mensagem do fecho na coluna 0 e o fecho com espaços no recuo da chave e depois TAB dá a do fecho no recuo da chave." | 88 de 88 e 88 de 88 (grade 1) e as 740 (oráculo com TAB = coluna 0 e espaços + TAB = recuo da chave) |
| 4 | "Sem frase aqui (pendência da D-19): o miolo no recuo da chave ou mais raso, o fluxo da linha de baixo no recuo da chave ou mais raso e o fluxo de várias linhas que começa na linha de baixo; a mensagem depende da posição e algumas repetem uma das descritas aqui." | P7, P8, P13: formas sem frase, medidas; "algumas repetem" por exemplo `configs`, `{`, miolo no recuo da chave, fecho +2: bloco que falta, mensagem descrita |
| 5 | "O guardrail reprova as 2416 formas da grade ampla do `@sm` (cada uma em LF e em CRLF, story REL-FIX-105)." | 2416 distintas, 0 passaram, LF e CRLF iguais |
| 6 | "Trocar o arquivo real pelo recorte no teste (a) ou no teste REL-FIX-095 deixa o arquivo verde (8 de 8 na story REL-FIX-105): só a revisão do texto do teste pega a troca." | R6 e R6a: 8/8 verde (mutantes vivos); "só a revisão pega" é a leitura do gate (sha256 do texto fixado), não uma execução: o `@po` pode trocar por "deixa o arquivo verde (8 de 8 ...)" e tirar a parte depois dos dois-pontos |

Frases do cabeçalho de hoje **conferidas e mantidas**: "Segue sem ver" (P11, 5 de 5) e a de âncora, alias, aspas abertas, `? x`, U+0085 e U+3000 (P10, V1 a V14 como previsto). Números herdados que **não** foram reconferidos e ficam como estão: "546 formas do `@po`" e "334 da sonda do `@qa`" (ver "Não conferido").

## Critérios de Aceitação

1. **AC1 (só comentário).** `git diff --numstat` do arquivo contra a base dá exatamente o diff fixado pelo `@po` (protótipo: 17 e 6); o texto do arquivo a partir da linha `import assert from 'node:assert/strict'` é igual ao da base (`diff` vazio); o arquivo ainda tem 8 testes com os mesmos 8 nomes.
2. **AC2 (frases verdadeiras).** Cada frase 1 a 6 acima é verdadeira por execução do `@qa` com a grade do apêndice ou outra do próprio `@qa`: 0 divergências do oráculo nas 740 formas (LF e CRLF), 128 formas com `recuo fora do nível` nos blocos ditos, 0 passaram nas 2416; a frase 6 confere por R6 e R6a (8/8 verde).
3. **AC3 (nenhum teste afrouxado).** Contagens só crescem (aqui: iguais): arquivo **8 de 8** (base 8), suíte **2705 = base + 0** (base `6860232`: 2705), nomes e asserções iguais; amostras iguais (diff do código vazio).
4. **AC4 (invariantes do gate).** `guardrails-sem-import` verde (3 de 3, medido no protótipo), `npm run lint` 0, `npm run typecheck` 0, `npm test` verde com "Piso de cobertura: OK.", `npm run check:migrations` sem alteração; `web/src` e `.github/` sem diff; só o guardrail e esta story mudam.
5. **AC5 (arquivos reais de hoje).** O `core-config.yaml` e o `AGENTS.md` reais passam sem edição (teste (a), (b), AC5 e `REL-FIX-095` verdes sobre o texto real).
6. **AC6 (linhas do plano).** A linha D-13 vira "concluída" com o texto abaixo (marcadores `{PR}`, `{merge}`, `{CI}` preenchidos pelo orquestrador depois do merge) e a linha D-19 é criada com o texto abaixo.

## Regra de parada do gate (proposta)

O `@qa` **devolve** (uma única iteração do `@dev`; segunda falha vai ao dono) se: (1) alguma das frases 1 a 6 é falsa **dentro do domínio que ela declara**; (2) o texto do arquivo a partir de `import assert` difere da base; (3) o sha256 difere do texto fixado pelo `@po`; (4) 8 testes viram menos, ou um nome ou asserção some; (5) `lint`, `typecheck` ou `test` não ficam verdes, ou a suíte não é 2705 (base + 0, na base do momento do gate); (6) algum arquivo além do guardrail e da story muda.

O `@qa` **não devolve** por: forma fora do domínio declarado (é D-19); R6, R6a, M4, M8 ou M9 vivos; frase herdada ("546", "334") não reconferida; forma só à mão (P4, P10, P11).

## Tarefas (ordem TDD; aqui o "teste" é a conferência por execução)

- [ ] T1. Refazer a grade das frases (apêndice) sobre a base e confirmar 740 formas, oráculo 0 divergências, 0 passaram, LF e CRLF iguais (vermelho esperado: nenhuma; a frase ainda não existe).
- [ ] T2. Aplicar o diff fixado pelo `@po` ao guardrail; conferir o sha256 e o diff do código vazio.
- [ ] T3. Refazer R6 e R6a e confirmar 8/8 verde nos dois (frase 6).
- [ ] T4. Rodar `lint`, `typecheck`, `npm test` (2705, "Piso de cobertura: OK."), `check:migrations`, `guardrails-sem-import`.
- [ ] T5. Varrer o arquivo e a story com Python (Unicode Cf, Zs fora do espaço comum e CR) antes do commit.
- [ ] T6. Atualizar a File List e o Change Log; entregar ao `@qa`.

## Riscos

- Frase com número do `@sm` (740, 2416) que o `@qa` não reproduz sem a grade: mitigado pelo apêndice; decisão D5 oferece tirar os números.
- A frase 2 depende dos nomes dos blocos (`ide`, `ideSync`, `ideSync.targets`) que são os de `directChildren`; renomeá-los exige reler o cabeçalho (risco igual ao das frases de hoje).
- A pendência "D-19" no comentário exige a linha criada no plano antes do merge (decisão D4).
- Se o `@po` escolher (C), cada amostra nova vira frase a conferir.

## Fora de escopo

- Código do guardrail, amostras, asserções e nomes de teste (só comentário).
- Descrever P4, P7, P8, P9, P10 (além dos lugares listados) e P11 ("outras"): D-19.
- Matar R6 por teste (desenho novo; decisão D2).
- Reconferir "546" e "334"; reproduzir "220 de 766", "432 de 766" e "26 formas".
- `ide-sync`, `loadConfig`, `.aiox-core/`, `.claude/CLAUDE.md` (D-12 e D-16 são de outra linha).
- Plano, STATUS, push, PR.

## Não conferido (registro do `@sm`)

- **"546 formas do `@po`" e "334 da sonda do `@qa`"** (citadas no cabeçalho de hoje e mantidas): os scripts delas não estão disponíveis; não reproduzi.
- **"220 de 766" (TEST-RF95-02), "432 de 766" fora do domínio, "368" e "64"**: números da linha D-13 não reproduzidos; reproduzi só a natureza (128 formas na minha grade, `js-yaml` lê 128 e o `yaml` recusa 128).
- **"26 formas medidas pelo `@po`"** (fluxo na linha de baixo): não reproduzido como contagem; medi 224 formas do mesmo tipo.
- **Node da CI (22.18.0), CI do PR, E2E**: não rodados; medi em Node v22.23.5 local.
- **`ide-sync` real** lendo as formas: não rodei; só `js-yaml` e `yaml` sobre o texto.
- **CodeRabbit**: CLI só no WSL do dono; não rodado.
- **Miolo no recuo da chave ou mais raso, nos 7 alvos**: medido só em `codex` e `gemini` (grade ampla); fica na D-19.
- **Significado dos mutantes M4, M8 e M9**: M8 e M9 são redundantes entre si por leitura de `rejection`; M4 não analisado.

## Divergências da linha D-13 do plano (para o orquestrador; o `@sm` não edita o plano)

1. A linha tem um `.;` no meio ("além das 5 medidas na story.; TEST-RF95-03"): ponto antes do ponto e vírgula; o texto proposto abaixo corrige.
2. "ficam sem medida": hoje medidas (P1 a P3, P6 a P9); a linha passa a dizer o que foi medido e o que não.
3. "220 de 766 formas", "432 das 766", "26 formas": não reproduzidos (scripts de outras sessões); a natureza reproduz (P6, P7).
4. "mensagens variadas" (fluxo na linha de baixo no recuo da chave ou mais raso): na medição a mensagem é a do fecho na mesma coluna (28 de 28 conferidas), não variada ao acaso.
5. Base de testes: o orquestrador cita 2680 (`d7eba56`); na base `6860232` a suíte tem **2705**.
6. O cabeçalho diz "pendência da D-13" (`:58`); a linha D-13 fecha aqui, então a referência passa a D-19 (decisão D4).
7. A linha D-13 não pede mudança em `.claude/CLAUDE.md` nem em `.aiox-core/`: nada "depende de autorização do dono".

## Invariantes respeitados

Migrations não tocadas (1); tenancy, service role, cron (2 a 4) sem relação; calculadoras (5) sem relação; nada em produção, nenhuma credencial (6); sem PII nem conteúdo clínico no texto, nos números ou nas amostras (7). Constitution: Story-Driven (III, esta story), No Invention (IV, números só de saída de comando, o que não conferiu está acima), Quality First (V, gate local). Sem `import` novo no guardrail (`guardrails-sem-import` 3 de 3).

## File List (prevista)

- `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts` (modificado: só comentário, +17 -6 no protótipo).
- `docs/stories/REL-FIX-105.guardrail-ide-config-sobras-do-gate-da-095-d13-so-comentario.md` (esta story).
- Depois do gate, fora da story: `docs/qa/gates/REL-FIX-105-*.yml` (`@qa`) e as linhas D-13 e D-19 do plano (orquestrador).

## Decisões abertas para o `@po` (cada uma com proposta e motivo)

- **D1. Corte.** Proposta: **A** (entram P1, P2, P3, P6, P13, R6 e a D-19). Motivo: as quatro medidas já estão feitas e cada uma é só acréscimo ao que o cabeçalho já descreve; **B** (só declarar) deixa o cabeçalho sem frases que já são verdadeiras e faz a D-19 maior; fechar a D-13 sem story não vale porque a última frase de hoje está imprecisa.
- **D2. R6.** Proposta: aceitar com motivo (frase 6). Motivo: R6 e R6a são o mesmo defeito (nenhuma leitura do arquivo real prova a si mesma); matar exigiria um teste que lê o texto do próprio arquivo de teste, desenho novo e frágil a refatoração (falso positivo em edição legítima: renomear `ideConfigs` ou reformatar a chamada).
- **D3. Amostras.** Proposta: nenhuma (base + 0). Motivo: entre os 15 mutantes medidos, os vivos não são de amostra de P1 a P3 e P6; a frase fica sustentada pela grade do gate, como as demais do cabeçalho; opção C acrescenta um teste sem matar mutante.
- **D4. "D-19" no comentário.** Proposta: manter o número. Motivo: precedente "pendência da D-13"; o orquestrador cria a linha D-19 antes do merge. Alternativa: texto sem número ("pendência registrada no plano").
- **D5. Números da grade no comentário (740 e 2416).** Proposta: manter. Motivo: o precedente do cabeçalho cita as formas medidas; o apêndice dá a grade para o `@qa` refazer. Risco: o número vira texto a conferir; alternativa: tirar os números e deixar só "medida na story REL-FIX-105".
- **D6. Frase 6, parte depois dos dois-pontos.** Proposta: manter "só a revisão do texto do teste pega a troca". Motivo: diz como a troca é pega hoje. Risco: é afirmação de processo, não de execução; alternativa: tirar a parte depois dos dois-pontos.
- **D7. Linha nova D-20.** Proposta: não criar. Motivo: P10 e P11 ("além de" e "outras") cabem na D-19; V15 a V17 passam e são YAML válido (âncora em texto), sem risco novo.

## Texto proposto da linha D-13 para o plano (o orquestrador completa; uma linha física, 7 barras)

```text
| D-13 | **Concluída em {data} (PR {PR}, `{merge}`; CI do PR {CI}; CI do `main` {CI})** Resíduos do gate da `REL-FIX-095` (D-09), low, só comentário de teste (story `REL-FIX-105`, `docs/qa/gates/REL-FIX-105-*.yml`): QA-RF95-R1 já fechado na iteração 2; medidos e passados ao cabeçalho do guardrail (`ide-config-e-agents-md.test.ts`): coleção em fluxo depois do nome dos 7 alvos do recorte, `[` seguido de comentário e fecho recuado com TAB (740 formas do `@sm`, LF e CRLF, 0 passaram, mensagens iguais às já descritas para `codex`), TEST-RF95-02 (fecho numa coluna sem bloco: `recuo fora do nível` do bloco lido que contém a coluna, 128 formas); R6 (teste lendo o recorte em vez do arquivo real) aceito com motivo e escrito como limite (R6 e R6a: 8 de 8 verde); a última frase do cabeçalho, que dizia "outras mensagens, não descritas aqui", foi trocada por lista do que segue sem frase, agora na D-19; arquivo 8 de 8, `npm test` 2705 + 0, `lint`, `typecheck` e `check:migrations` verdes. Baixa prioridade | `@dev` `@qa` | D-09 | 0,1 d | Cada frase nova verdadeira por execução do `@qa` (740 formas, 0 divergências); o texto do arquivo, a partir de `import assert`, igual ao da base; R6 e R6a declarados; lint, typecheck e test verdes |
```

## Texto proposto da linha nova D-19 (número do orquestrador, próximo livre hoje D-19; uma linha física, 7 barras)

```text
| D-19 | Resíduos da D-13 (`REL-FIX-105`), low, só comentário ou amostra, sem frase falsa: ficam sem frase no cabeçalho do guardrail `ide-config-e-agents-md.test.ts` (medidos pelo `@sm` em cópia de `6860232`, 0 formas passaram em 2416, LF e CRLF): (1) miolo da coleção em fluxo no recuo da chave ou mais raso (a mensagem depende da posição; `[` dá outra mensagem que `{` no recuo da chave); (2) fluxo numa linha na linha de baixo, no recuo da chave ou mais raso (224 formas: a mensagem é a do fecho na mesma coluna, 28 de 28 conferidas); (3) fluxo de várias linhas que começa na linha de baixo (1152 formas; a mensagem depende também do fecho); (4) as tags `!!map`, `!!seq` e `!!str` entre a chave e a abertura (72 formas, mesma categoria de mensagem que um espaço); (5) coleção aninhada em várias linhas além da forma A3 (5 formas à mão, 5 reprovam); (6) âncora, alias, aspas abertas, `? x` como valor e U+0085 ou U+3000 em valores fora de `path` e `format` do alvo `codex`, `source` e `enabled` de `ideSync`, `markdownExploder` e `squadsLocation` (3 formas fora da lista passam e o `js-yaml` e o `yaml` as leem: `&a` em `skillsPath` do `claude-code`, em `path` do `gemini` e em `mcp.enabled`), e outras formas de "segue sem ver" além das 5 medidas na `REL-FIX-095`; (7) reconferir as "546 formas do `@po`" e as "334 da sonda do `@qa`" que o cabeçalho cita (scripts não disponíveis). Baixa prioridade | `@dev` `@qa` | D-13 | 0,1 d (palpite, não medido) | Cada forma medida e com amostra, ou declarada no cabeçalho com frase verdadeira; os números herdados do cabeçalho reconferidos ou tirados; lint, typecheck e test verdes |
```

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Meta e contexto | PASS | origem (D-13, gate da `REL-FIX-095`), dependência (D-09 no `main`), valor e corte claros |
| 2. Guia técnico | PASS | arquivo, linhas, diff exato em protótipo (17 e 6), sha256, mutantes com troca de texto |
| 3. Referências | PASS | plano `:226`, gate, arquivo `:41-64`, `:200`, `:285`, `:483`; conferidas na base |
| 4. Auto-contenção | PARTIAL | texto final das frases e do sha256 é do `@po` (decisões D1 a D7); a grade vem no apêndice |
| 5. Testabilidade | PASS | cada AC com número medido (8 de 8; 2705 + 0; 740; 128; 2416) e regra de parada |
| 6. CodeRabbit | N/A | só comentário; CLI só no WSL do dono |

Resultado: **READY para o `@po`** (GO condicionado às decisões D1 a D7). Números só de saída de comando desta sessão; o que não conferiu está em "Não conferido".

## Apêndice: grade e oráculo (para o `@qa` refazer; o `@qa` pode usar a sua)

Extrair o `rejection` do arquivo, na cópia (nunca na árvore): `sed -n 1,172p` e `sed -n 196,315p` do guardrail mais `export { rejection, variant, section, CORE_CONFIG_RECORTE, REDIRECTS }`, salvo como `_lib.ts` ao lado do guardrail (em cópia; `guardrails-sem-import` falha com ele presente, o que é esperado). Grade das frases: para cada chave (`ide`, `configs`, `ideSync`, `targets` e os 7 alvos), troca o bloco da chave no recorte por `chave: <abertura>`, o miolo (`a: 1,` e `b: 2` para `{`; `a,` e `b` para `[`) no recuo da chave mais 1 ou mais 2, e o fecho em 9 posições (recuo da chave mais 2, mais 1, o da chave, 0, 1, 2, 3, TAB no começo, e espaços do recuo da chave seguidos de TAB); aberturas `{`, `[`, `{ # c` e `[ # c`; mais 4 formas numa linha (`{a: 1, b: 2}`, `[a, b]`, `{x: {a: 1}}`, `[{a: 1}]`); deduplicar por texto; rodar em LF e em CRLF.

Oráculo (coluna absoluta `c` do fecho; `col` = recuo da chave; TAB = 0; espaços e TAB = `col`): nível (`ide`, `configs`, `ideSync`, `targets`) com `c > col`: `core-config.yaml sem <bloco>`; alvo com `c > col`: `bloco ideSync.targets: alvo <nome> com valor na linha do nome`; `c == col`: `bloco <o de cima>: fora de "chave: valor" sem aspas: <linha do fecho>` (`(raiz)` para `ide` e `ideSync`, `ide` para `configs`, `ideSync` para `targets`, `ideSync.targets` para o alvo); `c == 0` e `col > 0`: `bloco (raiz): ...`; alvo com `c == 2`: `bloco ideSync: ...`; `c == 1` abaixo de `configs`: `bloco ide: recuo fora do nível: <fecho>`; `c == 1` abaixo de `targets` ou do alvo: `bloco ideSync: recuo fora do nível: ...`; `c == 3` abaixo do alvo: `bloco ideSync.targets: recuo fora do nível: ...`. Medido: 740 formas, 0 divergências, 0 passaram, LF igual a CRLF.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Draft: medição de P1 a P13 em cópia da base `6860232`, corte proposto (A), protótipo do diff (17 e 6), 6 frases, regra de parada, textos das linhas D-13 e D-19, decisões D1 a D7 | River (`@sm`) |
