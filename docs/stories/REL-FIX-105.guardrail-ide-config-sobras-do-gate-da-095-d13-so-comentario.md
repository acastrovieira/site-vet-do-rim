# REL-FIX-105 — Guardrail do `core-config.yaml` depois da `REL-FIX-095`: frases do cabeçalho para os 7 alvos, `[` com comentário, fecho com TAB e fecho em coluna sem bloco; limite do arquivo real e pendência nova declarados (só comentário)

**Status:** Done (2026-12-15; PR #177, `11449ba`)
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
4. P5 (R6): aceito com motivo, como frase de limite no parágrafo do recorte. Motivo: a troca do arquivo real pelo recorte deixa o arquivo verde em cada um dos quatro testes que leem o arquivo real e nos quatro juntos (R6, R6a, R6b, R6c e a troca conjunta, medidos pelo `@po`), e a leitura do arquivo real não tem como se provar por dentro. A frase do comentário diz só o fato medido (decisão D6).
5. P12: já fechado na iteração 2 da `REL-FIX-095`; só registro.

**Vai para a linha nova D-19 (texto abaixo):** P4 (aninhado além da A3), P7 e P8 (fluxo na linha de baixo: a medida mostra que a mensagem segue a coluna, mas descrever dá muitas frases), P9 (tags), P10 e P11 ("além de" e "outras" formas), a nova leitura dos números herdados (546 e 334 formas, não conferidos aqui).

**Se a linha D-13 já estivesse vazia de trabalho real:** não está. As frases de P1, P2, P3 e P6 não existem no cabeçalho de hoje, e a última frase diz "outras mensagens" onde a medida mostra que algumas repetem as descritas. A alternativa de fechar sem story é a opção B da decisão D1.

## Valor

O vigia do `core-config.yaml` é o que impede o `ide-sync` de recriar pastas de IDE removidas. O aviso do começo do arquivo é o único lugar onde o limite do vigia está escrito; frase falsa ali já custou três rodadas de gate. Depois desta story cada frase é verdadeira por execução, o que ainda não vale fica separado e numerado (D-19), e o limite do arquivo real está escrito.

## Comportamento esperado

- O arquivo `ide-config-e-agents-md.test.ts` muda **só em comentário**: o código, as amostras, os 8 nomes de teste e as asserções ficam iguais byte a byte (conferência: `diff` do texto a partir de `import assert` dá vazio).
- O cabeçalho passa a trazer as frases da seção "Frases de comentário" (texto fixado pelo `@po`).
- A linha D-13 do plano é substituída (texto abaixo) e a D-19 é criada pelo orquestrador depois do merge.

## Desenho

**Opção fixada pelo `@po` (A): só comentário.** O texto exato é o do diff abaixo (arquivo `/tmp/claude-0/s/944647417887/scratchpad/po-d13/REL-FIX-105.diff`, sha256 `3710e19f9ce4c4a00b822a4bc9824f72ab0f57008b40a00fd738dccccb91f2cb`; aplica com `git apply` na base `6860232`, conferido com `git apply --check`). Contra a base: **17 linhas a mais, 6 a menos**; o arquivo vai de 515 para 526 linhas; sha256 do arquivo resultante **`4eb015149a360255410a20be5166f6dd7c85fc330e4796d783ae32fb783d07f0`**. Substitui o rascunho do `@sm` (o protótipo `sm-d13/proto`, sha `68bb9f8f...`, não vale mais; ver "Validação do `@po`").

```diff
@@ -41,7 +41,11 @@
 // do fluxo. Coleção em fluxo (`{`, `[`, `{` seguido de comentário ou `{` com outro `{` dentro) depois
 // de `ide:`, `configs:`, `ideSync:`, `targets:` ou do nome do alvo `codex`, medida na story
 // REL-FIX-095 (546 formas do `@po`, cada uma em LF e em CRLF, e 334 da sonda do `@qa`, LF e CRLF
-// contados à parte). Com a abertura na mesma linha da chave (depois de um espaço, dois espaços, TAB,
+// contados à parte). Com a abertura na linha da chave depois de um espaço, o que segue vale também para
+// o nome de cada um dos 7 alvos do recorte (`claude-code`, `codex`, `gemini`, `github-copilot`,
+// `cursor`, `antigravity` e `kimi`), numa linha e em várias linhas com o miolo no recuo da chave mais 1
+// ou mais 2, e para `[` seguido de comentário em várias linhas (medido na story REL-FIX-105). Com a
+// abertura na mesma linha da chave (depois de um espaço, dois espaços, TAB,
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
+// com a abertura na linha da chave, numa linha. Com o miolo no recuo da chave mais 1 ou mais 2 e o
+// fecho numa coluna sem bloco, mais rasa que a chave (coluna 1 abaixo de `configs:` ou `targets:`; 1 ou
+// 3 abaixo do nome do alvo), dá `recuo fora do nível` no bloco lido que contém a coluna (`ide`,
+// `ideSync` ou, na coluna 3, `ideSync.targets`) e a linha do fecho. Com o mesmo miolo, o fecho com TAB
+// no começo da linha dá o mesmo que o fecho na coluna 0, e o fecho com espaços no recuo da chave e
+// depois TAB, o mesmo que o fecho no recuo da chave (a linha na mensagem mostra o TAB como `\u{9}`).
+// Ficam sem frase aqui (pendência da D-19), por exemplo: o miolo no recuo da chave ou mais raso, o
+// fluxo da linha de baixo no recuo da chave ou mais raso e o fluxo de várias linhas que começa na linha
+// de baixo; a mensagem depende da posição e algumas repetem uma das descritas aqui. As formas dessas
+// posições medidas na story REL-FIX-105 reprovam, em LF e em CRLF.
 // U+000D sozinho nas posições das amostras do AC4 (num comentário, no recuo de um alvo, no fim de
 // `format:` e no lugar de cada U+000A), só o número da linha.
 // As amostras dos testes REL-FIX-085 e REL-FIX-095 partem de um recorte do core-config.yaml embutido
 // aqui (CORE_CONFIG_RECORTE), não do arquivo real; o arquivo real segue lido pelos dois testes da
 // REL-FIX-078, pelo AC5 e pelo teste REL-FIX-095 (os dois leitores o aprovam e `claude-code` está nos
-// dois mapas).
+// dois mapas). Trocar o arquivo real pelo recorte nesses testes, em um deles ou nos quatro, deixa este
+// arquivo verde (medido na story REL-FIX-105).
 import assert from 'node:assert/strict'
 import { readFileSync } from 'node:fs'
 import { resolve } from 'node:path'
```

Custo (falso positivo em edição legítima futura): comentário não reprova nada. O risco é o inverso, frase que deixa de ser verdadeira quando alguém muda o código do vigia sem reler o cabeçalho; por isso as frases novas citam só o domínio medido, sem número de grade (decisão D5), e o gate refaz a medida.

**Alternativa (B): só declarar.** Não estender as frases de P1 a P3 e P6; só trocar a última frase por uma lista honesta e acrescentar R6. Recusada (D1).

**Alternativa (C): comentário mais 1 teste** (base + 1) com 6 amostras. Recusada (D3): nenhum mutante do código muda de situação com ela.

## Frases de comentário (texto fixado pelo `@po`; cada frase verdadeira por execução, sem "todo", "sempre" nem "nenhum")

| # | Frase (no diff acima) | Sustentação medida pelo `@po` (cópia `po-d13/base`, `rejection` extraído do próprio arquivo, Node v22.23.5) |
|---|---|---|
| F1 | "Com a abertura na linha da chave depois de um espaço, o que segue vale também para o nome de cada um dos 7 alvos do recorte (...), numa linha e em várias linhas com o miolo no recuo da chave mais 1 ou mais 2, e para `[` seguido de comentário em várias linhas (medido na story REL-FIX-105)." | grade própria do `@po` (`_po1.ts`: 11 chaves, aberturas `{`, `[`, `{ # c`, `[ # c`, miolo +1 e +2, 9 posições de fecho, 4 formas numa linha): **740** formas distintas, **0** passaram, LF igual a CRLF nas 740, mensagem **exata** igual ao oráculo em 740 de 740 (0 divergências); com `{` e outro `{` dentro em várias linhas: **914** formas, 0 passaram, 0 divergências |
| F2 | "Com o miolo no recuo da chave mais 1 ou mais 2 e o fecho numa coluna sem bloco, mais rasa que a chave (...), dá `recuo fora do nível` no bloco lido que contém a coluna (`ide`, `ideSync` ou, na coluna 3, `ideSync.targets`) e a linha do fecho." | mesma grade: **128** das 740 dão `recuo fora do nível` (160 das 914), todas iguais ao oráculo (bloco e linha) |
| F3 | "Com o mesmo miolo, o fecho com TAB no começo da linha dá o mesmo que o fecho na coluna 0, e o fecho com espaços no recuo da chave e depois TAB, o mesmo que o fecho no recuo da chave (a linha na mensagem mostra o TAB como `\u{9}`)." | oráculo com TAB = coluna 0 e espaços + TAB = recuo da chave, linha comparada com o `show` do próprio arquivo: 0 divergências |
| F4 | "Ficam sem frase aqui (pendência da D-19), por exemplo: (...); a mensagem depende da posição e algumas repetem uma das descritas aqui." | "por exemplo" deixa a lista aberta (P4, P9 a P11 também vão à D-19); "algumas repetem": na grade ampla, com `{`, o miolo no recuo da chave e o fecho +2, as 6 chaves dão a mensagem descrita para o miolo mais fundo (o bloco que falta, por exemplo `configs`: `core-config.yaml sem ide.configs`; nos alvos `codex` e `gemini`, o bloco e o nome do alvo), e com `[` no mesmo lugar dão `fora de "chave: valor"` (por exemplo `bloco ide: fora de ...`) |
| F5 | "As formas dessas posições medidas na story REL-FIX-105 reprovam, em LF e em CRLF." | grade ampla do `@sm` (`_probe3.ts`, rodada pelo `@po` na própria cópia): **2416** formas, 0 passaram, LF igual a CRLF; 1152 de várias linhas na linha de baixo e 224 numa linha na linha de baixo no recuo da chave ou mais raso |
| F6 | "Trocar o arquivo real pelo recorte nesses testes, em um deles ou nos quatro, deixa este arquivo verde (medido na story REL-FIX-105)." | mutantes: R6 (teste REL-FIX-095) 8/8, R6a (teste (a)) 8/8, R6b (teste (b)) 8/8, R6c (AC5, as duas linhas do arquivo real) 8/8, os quatro juntos 8/8; controle R6d (o arquivo real trocado por `'x'`) 4 pass e 4 fail |

Linhas removidas (6), todas comentário: `:44` volta inteira (quebrada em 5 linhas, mesmo texto mais F1); `:55-58` ("Outras posições ... dão outras mensagens, não descritas aqui (pendência da D-13)"): a única afirmação perdida é "dão outras mensagens", que a medida mostra falsa para parte das formas (F4); os exemplos dela continuam, descritos (F2) ou listados (F4); `:64` volta inteira mais F6.

Frases do cabeçalho de hoje mantidas sem reconferência pelo `@po`: "Segue sem ver" (P11) e a de âncora, alias, aspas abertas, `? x`, U+0085 e U+3000 (P10); números herdados "546" e "334" (D-19).

## Critérios de Aceitação

1. **AC1 (só comentário).** O arquivo resultante tem sha256 `4eb015149a360255410a20be5166f6dd7c85fc330e4796d783ae32fb783d07f0` (17 linhas a mais e 6 a menos contra a base, 526 linhas); o texto a partir da linha `import assert from 'node:assert/strict'` é igual ao da base (`diff` vazio) e a saída do TypeScript sem comentários (`createPrinter({ removeComments: true })`) é igual à da base (sha256 `cbed6ce13a496a6f62d6a21abe191d65b5a13a6f7061704e9345049f90db91d9` nos dois, 966 tokens iguais pelo `createScanner`); o arquivo ainda tem 8 testes com os mesmos 8 nomes.
2. **AC2 (frases verdadeiras).** Cada frase F1 a F6 acima é verdadeira por execução do `@qa`, no domínio que ela declara, com a grade do apêndice ou outra do próprio `@qa` (referência do `@po`: 740 formas, 0 divergências, LF e CRLF; 128 com `recuo fora do nível`; 2416 da grade ampla, 0 passaram); F6 por R6, R6a, R6b, R6c e a troca conjunta (8/8 verde).
3. **AC3 (nenhum teste afrouxado).** Contagens só crescem (aqui: iguais): arquivo **8 de 8** (base 8), suíte **base + 0** (2705 na base `6860232`; no `main` `d8cdd8e`, que não toca o arquivo, base + 0 sobre o total de lá), nomes e asserções iguais; amostras iguais (diff do código vazio).
4. **AC4 (invariantes do gate).** `guardrails-sem-import` verde (3 de 3, medido no protótipo), `npm run lint` 0, `npm run typecheck` 0, `npm test` verde com "Piso de cobertura: OK.", `npm run check:migrations` sem alteração; `web/src` e `.github/` sem diff; só o guardrail e esta story mudam.
5. **AC5 (arquivos reais de hoje).** O `core-config.yaml` e o `AGENTS.md` reais passam sem edição (teste (a), (b), AC5 e `REL-FIX-095` verdes sobre o texto real).
6. **AC6 (linhas do plano).** A linha D-13 vira "concluída" com o texto abaixo (marcadores `{PR}`, `{merge}`, `{CI}` preenchidos pelo orquestrador depois do merge) e a linha D-19 é criada com o texto abaixo.

## Regra de parada do gate (fixada pelo `@po`)

**O `@qa` confere:** (1) sha256 do arquivo igual a `4eb01514...07f0` e numstat 17 e 6; (2) código sem comentários igual ao da base (`diff` a partir de `import assert` vazio, e o TypeScript sem comentários ou a lista de tokens iguais); (3) F1 a F6 verdadeiras no domínio declarado, por grade própria ou a do apêndice; (4) 8 testes, mesmos nomes; (5) `lint`, `typecheck`, `npm test` (base + 0, "Piso de cobertura: OK."), `check:migrations`, `guardrails-sem-import` verdes; (6) só o guardrail e a story mudam (mais o gate do `@qa`).

**Itera (volta ao `@dev`)** só se: frase F1 a F6 falsa dentro do domínio que ela declara; código sem comentários diferente da base; sha256 diferente sem decisão registrada do `@po`; teste, nome ou asserção a menos; gate local vermelho; arquivo fora da lista. **Máximo de 2 iterações do `@dev`**; terceira reprovação vai ao orquestrador (e ao dono se for frase), sem rodada extra.

**Vira linha nova, sem iteração:** forma fora do domínio declarado (é D-19); mutantes vivos (R6 a R6c, M4, M8, M9); números herdados "546" e "334"; formas só à mão (P4, P10, P11); preferência de redação que não torna frase falsa; qualquer número do `@sm` ou do `@po` que o `@qa` não reproduza **fora** das frases do comentário (registra "não reproduzido" no gate).

## Tarefas (ordem TDD; aqui o "teste" é a conferência por execução)

- [x] T1. Refazer a grade das frases (apêndice) sobre a base e confirmar 740 formas, oráculo 0 divergências, 0 passaram, LF e CRLF iguais (vermelho esperado: nenhuma; a frase ainda não existe).
- [x] T2. Aplicar o diff fixado pelo `@po` (`git apply`, texto da seção Desenho) ao guardrail; conferir o sha256 `4eb01514...07f0` e o diff do código vazio.
- [x] T3. Refazer R6, R6a, R6b, R6c e a troca conjunta e confirmar 8/8 verde em cada (F6).
- [x] T4. Rodar `lint`, `typecheck`, `npm test` (2705, "Piso de cobertura: OK."), `check:migrations`, `guardrails-sem-import`.
- [x] T5. Varrer o arquivo e a story com Python (Unicode Cf, Zs fora do espaço comum e CR) antes do commit.
- [x] T6. Atualizar a File List e o Change Log; entregar ao `@qa`.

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

- `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts` (modificado: só comentário, +17 -6; diff do `@po` aplicado com `git apply`, sha256 `4eb015149a360255410a20be5166f6dd7c85fc330e4796d783ae32fb783d07f0`, 526 linhas).
- `docs/stories/REL-FIX-105.guardrail-ide-config-sobras-do-gate-da-095-d13-so-comentario.md` (esta story).
- Depois do gate, fora da story: `docs/qa/gates/REL-FIX-105-*.yml` (`@qa`) e as linhas D-13 e D-19 do plano (orquestrador).

## Decisões do `@po` (D1 a D7)

- **D1. Corte → A.** As frases F1 a F3 e F2 (TEST-RF95-02) são verdadeiras por execução refeita pelo `@po`; B joga fora medida feita; fechar sem story deixaria a frase "dão outras mensagens", falsa para parte das formas.
- **D2. R6 → aceito e declarado, ampliado a R6b e R6c.** O `@po` mediu os quatro testes que leem o arquivo real, um a um e juntos: verde em cada caso. Matar exige teste que lê o próprio texto do teste (desenho novo, falso positivo em refatoração legítima). Fica como limite escrito (F6) e na D-19 não entra (não é forma de YAML).
- **D3. Amostras → nenhuma (base + 0).** 13 mutantes refeitos pelo `@po` (M1 a M11, R6, R6a) dão o mesmo resultado da tabela do `@sm`; os vivos não são de amostra. A opção C não mata nada.
- **D4. "D-19" no comentário → mantido.** Precedente ("pendência da D-13"); o número está livre no plano do `main` `d8cdd8e` (linhas D-13 a D-18 existem; D-19 não). Condição: o orquestrador cria a D-19 no mesmo PR ou antes do merge.
- **D5. Números de grade no comentário → tirados.** "740" e "2416" saem do comentário: quem lê o arquivo não reproduz a grade sem o apêndice da story, e os herdados "546" e "334" já mostram como esse número envelhece (D-19 item 7). O comentário diz o domínio medido (chaves, aberturas, miolo, posições) e "medido na story REL-FIX-105"; os números ficam na story e no gate.
- **D6. "só a revisão do texto do teste pega a troca" → tirado.** É afirmação de processo, não de execução, e envelhece mal (um teste novo que leia o próprio texto a tornaria falsa). Fica só o fato medido: "deixa este arquivo verde".
- **D7. D-20 → não criar.** P10 e P11 cabem na D-19.

## Texto proposto da linha D-13 para o plano (fixado pelo `@po`; o orquestrador completa `{data}`, `{PR}`, `{merge}` e `{CI}`; uma linha física, 7 barras)

```text
| D-13 | **Concluída em {data}** (PR {PR}, `{merge}`; CI do PR {CI}; CI do `main` {CI}) Resíduos do gate da `REL-FIX-095` (D-09), low, só comentário de teste (story `REL-FIX-105`, gate `docs/qa/gates/REL-FIX-105-*.yml`): QA-RF95-R1 já fechado na iteração 2 da `REL-FIX-095`; passaram ao cabeçalho do guardrail `ide-config-e-agents-md.test.ts`, sem número de grade no comentário: coleção em fluxo depois do nome dos 7 alvos do recorte e `[` seguido de comentário (740 formas, 0 passaram, mensagem igual ao oráculo em 740, LF e CRLF), fecho recuado com TAB, TEST-RF95-02 (fecho numa coluna sem bloco: `recuo fora do nível` do bloco lido que contém a coluna, 128 formas); R6 (teste lendo o recorte em vez do arquivo real) aceito e escrito como limite (R6, R6a, R6b, R6c e os quatro juntos: 8 de 8 verde); a frase "dão outras mensagens, não descritas aqui" trocada por lista aberta do que segue sem frase, agora na D-19; código sem comentários igual ao da base; arquivo 8 de 8, `npm test` base + 0, `lint`, `typecheck` e `check:migrations` verdes. Baixa prioridade | `@dev` `@qa` | D-09 | 0,1 d | Cada frase nova verdadeira por execução do `@qa` no domínio que declara; código sem comentários igual ao da base; lint, typecheck e test verdes |
```

## Texto proposto da linha nova D-19 (fixado pelo `@po`; uma linha física, 7 barras)

```text
| D-19 | Resíduos da D-13 (`REL-FIX-105`), low, só comentário ou amostra, sem frase falsa: seguem sem frase no cabeçalho do guardrail `ide-config-e-agents-md.test.ts` (grade ampla do `@sm` em cópia de `6860232`, refeita pelo `@po`: 2416 formas, 0 passaram, LF e CRLF): (1) miolo da coleção em fluxo no recuo da chave ou mais raso (a mensagem depende da posição; com o fecho mais fundo, `{` dá a mensagem descrita para o miolo mais fundo e `[` dá `fora de "chave: valor"`); (2) fluxo numa linha na linha de baixo, no recuo da chave ou mais raso (224 formas); (3) fluxo de várias linhas que começa na linha de baixo (1152 formas; a mensagem depende também do fecho); (4) as tags `!!map`, `!!seq` e `!!str` entre a chave e a abertura (72 formas, 0 passaram); (5) coleção aninhada em várias linhas além da forma A3 e além de `{` com `{` dentro na linha da chave (5 formas à mão do `@sm`); (6) âncora, alias, aspas abertas, `? x` como valor e U+0085 ou U+3000 em valores fora dos lugares que o cabeçalho lista (3 formas do `@sm` que passam: `&a` em `skillsPath` do `claude-code`, em `path` do `gemini` e em `mcp.enabled`), e outras formas de "segue sem ver" além das 5 medidas na `REL-FIX-095`; (7) reconferir as "546 formas do `@po`" e as "334 da sonda do `@qa`" que o cabeçalho cita (scripts não disponíveis). Baixa prioridade | `@dev` `@qa` | D-13 | 0,1 d (palpite, não medido) | Cada forma medida e com amostra, ou declarada no cabeçalho com frase verdadeira sem número de grade; os números herdados do cabeçalho reconferidos ou tirados; lint, typecheck e test verdes |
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

## Validação do `@po` (validate-next-story, 10 pontos)

Refeito por execução em cópia `git archive` de `2e136ba` fora da árvore (`/tmp/claude-0/s/944647417887/scratchpad/po-d13/`), `node_modules` por link só na cópia.

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Título claro e objetivo | PASS | diz o que muda e que é só comentário |
| 2 | Descrição completa (problema, por quê) | PASS | "Em linguagem simples" para o dono, origem no gate da `REL-FIX-095` |
| 3 | Critérios de aceitação testáveis | PASS | AC1 a AC6 com sha256, diff vazio do código, contagens |
| 4 | Escopo (dentro e fora) | PASS | corte A; D-19 recebe o resto |
| 5 | Dependências | PASS | D-09 no `main`; D-19 criada pelo orquestrador (D4) |
| 6 | Estimativa | PASS | 0,1 d (aplicar diff fixado e conferir) |
| 7 | Valor | PASS | aviso do vigia verdadeiro; limite do arquivo real escrito |
| 8 | Riscos | PASS | frase que envelhece: mitigado tirando números de grade e processo (D5, D6) |
| 9 | Critério de pronto | PASS | regra de parada com máximo de iterações |
| 10 | Alinhamento com plano e épico | PARTIAL | a linha D-13 está em `:234` no `main` `d8cdd8e` (`:226` na base); o rascunho do diff na story não era igual ao protótipo `sm-d13/proto` de sha `68bb9f8f...` (o `@sm` mudou o protótipo depois); ambos substituídos pelo texto fixado acima |

**Veredito: GO, 9/10.** Medido pelo `@po` na cópia: grade própria 740 formas (0 passaram, 0 divergências do oráculo de mensagem exata, LF igual a CRLF, 128 com `recuo fora do nível`); 914 com `{` aninhado em várias linhas (0 passaram, 0 divergências); grade ampla do `@sm` refeita, 2416 (0 passaram, LF igual a CRLF); mutantes M1 a M11, R6, R6a iguais à tabela do `@sm`, mais R6b, R6c e os quatro juntos vivos (8/8), controle R6d morto (4/8); com o diff: arquivo 8 de 8 e `guardrails-sem-import` 3 de 3 (11 de 11), `npm run lint` 0, `npm run typecheck` 0, `npm run check:migrations` 0, `npm test` 2705 pass, 0 fail, 0 skipped, "Piso de cobertura: OK."; TypeScript sem comentários igual ao da base; varredura de invisíveis (Cf, Zs fora de U+0020, CR) no arquivo e no diff: nada.

**Não conferido pelo `@po`:** suíte da base `6860232` sem o diff (2705 é do `@sm`; não rodei a base, só a árvore com o diff); total no `main` `d8cdd8e` (2714 dito pelo orquestrador; não reproduzido; conferi só que o guardrail não muda de `6860232` a `d8cdd8e`); P4 (5 formas aninhadas à mão), P10 (V1 a V17), P11, "28 de 28 conferidas" de P7, as leituras de `js-yaml` e `yaml` (1304 e 1000, 128 de 128): não reproduzidos; "546", "334", "220 de 766", "26 formas": não reproduzidos; M4 sem análise de significado; Node da CI (22.18.0), CI, E2E, CodeRabbit: não rodados.

## Apêndice: grade e oráculo (para o `@qa` refazer; o `@qa` pode usar a sua)

Extrair o `rejection` do arquivo, na cópia (nunca na árvore): `sed -n 1,172p` e `sed -n 196,315p` do guardrail mais `export { rejection, variant, section, CORE_CONFIG_RECORTE, REDIRECTS }`, salvo como `_lib.ts` ao lado do guardrail (em cópia; `guardrails-sem-import` falha com ele presente, o que é esperado). Grade das frases: para cada chave (`ide`, `configs`, `ideSync`, `targets` e os 7 alvos), troca o bloco da chave no recorte por `chave: <abertura>`, o miolo (`a: 1,` e `b: 2` para `{`; `a,` e `b` para `[`) no recuo da chave mais 1 ou mais 2, e o fecho em 9 posições (recuo da chave mais 2, mais 1, o da chave, 0, 1, 2, 3, TAB no começo, e espaços do recuo da chave seguidos de TAB); aberturas `{`, `[`, `{ # c` e `[ # c`; mais 4 formas numa linha (`{a: 1, b: 2}`, `[a, b]`, `{x: {a: 1}}`, `[{a: 1}]`); deduplicar por texto; rodar em LF e em CRLF.

Oráculo (coluna absoluta `c` do fecho; `col` = recuo da chave; TAB = 0; espaços e TAB = `col`): nível (`ide`, `configs`, `ideSync`, `targets`) com `c > col`: `core-config.yaml sem <bloco>`; alvo com `c > col`: `bloco ideSync.targets: alvo <nome> com valor na linha do nome`; `c == col`: `bloco <o de cima>: fora de "chave: valor" sem aspas: <linha do fecho>` (`(raiz)` para `ide` e `ideSync`, `ide` para `configs`, `ideSync` para `targets`, `ideSync.targets` para o alvo); `c == 0` e `col > 0`: `bloco (raiz): ...`; alvo com `c == 2`: `bloco ideSync: ...`; `c == 1` abaixo de `configs`: `bloco ide: recuo fora do nível: <fecho>`; `c == 1` abaixo de `targets` ou do alvo: `bloco ideSync: recuo fora do nível: ...`; `c == 3` abaixo do alvo: `bloco ideSync.targets: recuo fora do nível: ...`. Medido: 740 formas, 0 divergências, 0 passaram, LF igual a CRLF.

## Registro do `@dev`

Cópias `git archive` fora da árvore (`/tmp/claude-0/s/944647417887/scratchpad/dev-d13/base`, de `e74bbb3`, e `.../dev-d13/new`, a mesma mais o guardrail com o diff), `node_modules` por link só nas cópias, Node v22.23.5.

- T1: `_lib.ts` extraído da base pelas linhas do apêndice (sha256 igual ao do `@po`, `2b6aee65...13e1`); `_po1.ts` do `@po` rodado na cópia da base: 740 formas, 0 passaram, 0 divergências do oráculo, LF igual a CRLF, 128 com `recuo fora do nível`; com `{` e outro `{` dentro: 914, 0, 0, 160.
- T2: diff sha256 `3710e19f...91f2cb` conferido; `git apply` sem erro; arquivo `4eb01514...07f0`, numstat 17 e 6, 526 linhas; texto a partir de `import assert` igual ao da base; TypeScript sem comentários (`createPrinter({ removeComments: true })`) `cbed6ce1...91d9` na base e no resultado.
- T3: R6, R6a, R6b, R6c e os quatro juntos: 8 pass, 0 fail cada; controle R6d: 4 pass, 4 fail.
- T4: arquivo 8 de 8 (mesmos 8 nomes); `guardrails-sem-import` 3 de 3; `npm run lint` 0; `npm run typecheck` 0; `npm run check:migrations` 0; `npm test` 2705 na base e 2705 com o diff (base + 0), 0 fail, "Piso de cobertura: OK." nos dois.
- T5: varredura (Cf, Zs fora de U+0020, CR) no guardrail e nesta story: nada.
- Não conferido pelo `@dev`: Node da CI (22.18.0), CI, E2E, CodeRabbit (CLI só no WSL do dono); números herdados (546, 334) e os da seção "Não conferido" do `@sm`.

## QA Results

**Gate: CONCERNS (não bloqueante, iteração 0, sem retorno ao `@dev`)** — Quinn (`@qa`), 2026-12-15. Arquivo: `docs/qa/gates/REL-FIX-105-guardrail-ide-config-sobras-do-gate-da-095-d13-so-comentario.yml`. Cabeça `3cb6e5a`, base `6860232`.

Conferido por execução em cópias `git archive` fora da árvore (`/tmp/claude-0/s/944647417887/scratchpad/qa-d13/`), Node v22.23.5:

- **Regra de parada (1) e (2):** sha256 `4eb01514...07f0`, numstat 17 e 6, 526 linhas; `git apply` do diff do `@po` (`3710e19f...91f2cb`) sobre a base dá o mesmo arquivo; texto a partir de `import assert` igual; TypeScript sem comentários `cbed6ce1...91d9` nos dois; 966 tokens iguais; todas as linhas trocadas começam com `// `.
- **(3) F1 a F6:** sonda própria do `@qa` (extração por AST, oráculo de mensagem exata escrito a partir do cabeçalho; controle: com a mensagem alterada, a sonda acusa 864 divergências). F1 a F3: 6912 formas no domínio declarado, 0 passaram, 0 divergências, LF igual a CRLF (F2: 864; F3: 1440); fora do domínio, 7440, idem. F4 e F5: 22144 formas nas três posições sem frase, 0 passaram, LF igual a CRLF, mensagens variam com a posição e algumas repetem a do bloco que falta. F6: os 15 subconjuntos de R6, R6a, R6b e R6c, 8 de 8 verdes; controle `'x'` 4 pass e 4 fail. Scripts do `@sm` (`_probe3.ts`) e do `@po` (`_po1.ts`) reaproveitados só para os números das linhas do plano: 2416, 740, 128, 914 e 160 reproduzidos.
- **(4)** 8 testes, mesmos nomes e ordem. **(5)** no `main` `39f2df0`: `npm test` 2714 sem mudança e 2714 com o arquivo novo (base + 0), 0 fail, "Piso de cobertura: OK."; `lint` 0; `typecheck` 0; `check:migrations` PASS (45); `guardrails-sem-import` 3 de 3. **(6)** só o guardrail e a story (mais este gate).
- **Linhas removidas (6):** só comentário; nenhuma afirmação verdadeira e útil perdida ("dão outras mensagens" era falsa para parte das formas: 254 de 1216 dão a mensagem do bloco que falta).
- **Achado low OBS-RF105-01 (sem iteração):** F4 põe "o fluxo de várias linhas que começa na linha de baixo" entre o que fica sem frase, mas o parágrafo de custo (linhas 39 a 41) já descreve um caso dele (corpo do alvo `codex`, `{` no recuo do corpo, duas linhas). A lista é aberta, por isso não é frase falsa; vai como item (8) da D-19.
- **Condição COND-RF105-01 (bloqueante do PR):** a linha D-19 entra no plano no mesmo PR, porque o comentário cita "pendência da D-19".
- **Não conferido:** suíte de `6860232` (2705); `js-yaml` e `yaml` sobre as formas; 546, 334, 220 de 766, 26 formas; 5 formas à mão do (5) da D-19; M1 a M11 (código igual, nenhum muda de situação); CI, Node 22.18.0, CodeRabbit.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Draft: medição de P1 a P13 em cópia da base `6860232`, corte proposto (A), protótipo do diff (17 e 6), 6 frases, regra de parada, textos das linhas D-13 e D-19, decisões D1 a D7 | River (`@sm`) |
| 2026-12-15 | 0.2.0 | Validated GO (9/10) — Status: Draft → Ready. Texto do comentário fixado (F1 a F6, sem números de grade e sem frase de processo; D5 e D6), R6b, R6c e troca conjunta medidos, regra de parada com até 2 iterações, linhas D-13 e D-19 fixadas | Pax (`@po`) |
| 2026-12-15 | 0.3.0 | Status: Ready → InProgress. Diff do `@po` aplicado ao guardrail (só comentário); T1 a T5 refeitos em cópia (ver "Registro do `@dev`") | Dex (`@dev`) |
| 2026-12-15 | 0.4.0 | Status: InProgress → InReview. File List atualizada; entregue ao `@qa` | Dex (`@dev`) |
| 2026-12-15 | 0.5.0 | QA gate CONCERNS (não bloqueante, iteração 0); QA Results adicionado; condição: D-19 no mesmo PR | Quinn (`@qa`) |
| 2026-12-15 | 0.6.0 | Status: InReview → Done. PR #177 mesclado (`11449ba`); CI do PR run `49547572795` (cabeça `3b8fc93`), tentativa 1: 11 jobs success e 1 skipped, 2718 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; CI do `main`, run `49549380766` (`11449ba`), tentativa 1, 11 jobs success e 1 skipped, 2718 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; deployment de Production `8568378376` success. Total do CI do PR = base do `main` (2718) + 0. Sobras do gate na linha D-19 do plano | Orquestrador |
