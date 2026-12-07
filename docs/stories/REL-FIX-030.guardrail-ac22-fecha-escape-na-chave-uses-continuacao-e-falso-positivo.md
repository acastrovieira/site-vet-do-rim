# REL-FIX-030 — Guardrail `AC22` (detector de `uses`): fechar a chave escrita com escape, a continuação do valor e o falso positivo de ação com `uses` no nome (B-70, TEST-RF25-04 a 06)

**Status:** Draft (2026-12-07; escrita pelo `@sm`, aguardando a validação do `@po`)
**Tipo:** endurecimento de guardrail de CI (SDC) · **Data:** 2026-12-07
**Origem:** item **B-70** de `docs/plano-conclusao-2026-12.md:128` (resíduos do gate da `REL-FIX-025`: `docs/qa/gates/REL-FIX-025-guardrail-ac22-falha-fechado-em-toda-grafia-da-chave-uses.yml`, achados TEST-RF25-04, 05 e 06 em `:241-288`, `burlas` em `:100-135`, `closure_proposals.b_70` em `:347`; ajuste do `@qa` da `REL-FIX-026` em `docs/qa/gates/REL-FIX-026-guardrail-proibe-ancora-alias-e-merge-de-yaml-nos-workflows.yml:375` e `:852`). Critério do plano: "F16, E10b e a continuação depois de linha reconhecida falham com mensagem que diz o arquivo, a linha e o conserto (ou o limite fica declarado no item (viii), por decisão escrita do `@po`); o falso positivo de ação com `uses` no nome é tratado ou declarado; N16, N17 e N18 reprovam; nenhum falso positivo nos workflows de hoje; os testes da `REL-FIX-025` seguem sem afrouxar; lint, typecheck e test verdes".
**Dependência:** nenhuma pendente. A B-51 (`REL-FIX-025`) e a B-52 (`REL-FIX-026`) estão no `main` (`460f52c`, PR #89; B-51 pelo PR #88). Esta story reaproveita o que elas deixaram em `web/tests/unit/guardrails/ci-workflows.test.ts`: `usesProblems` (`:927-933`), `USES_FIX` (`:935-939`), `USES_SOURCES` (`:965-1043`, 62 fontes: 50 B, 5 FP, 7 C), `withUsesSource` e `CI_LINES` (`:961-962`) e as constantes de "onde um nó de YAML começa" da `REL-FIX-026` (`:1117-1128`), **só para leitura**.
**Executor:** `@dev` (teste) e `@qa` (mutantes e gate) · **Estimativa:** **0,15 d, a do plano** (palpite, não medido: uma função nova de cerca de dez linhas, três linhas mudadas em `usesProblems`, cerca de 45 fontes e o comentário de limites; se o `@po` escolher só declarar as partes (2) e (3), sobra menos; ver D7). Sem banco, sem migration, sem E2E, sem tela, sem código de produção, **sem mudança em `.github/`**. Só `web/tests/unit/guardrails/ci-workflows.test.ts` muda (mais a story e o gate). Prioridade baixa (a do plano).

## Problema

### Em linguagem simples (para o dono)

Os workflows do GitHub Actions são as receitas que rodam sozinhas a cada alteração do site. Cada passo que usa uma ferramenta pronta (uma "ação") a chama com a palavra `uses:`. Para que ninguém troque a ferramenta por uma versão adulterada, o projeto exige que cada `uses:` aponte para uma versão **fixa e conferível** (um código de 40 letras e números, o "SHA"), nunca para uma etiqueta como `@v4`, que o dono da ferramenta pode mudar depois. Um teste automático (o `AC22`) confere isso. A `REL-FIX-025` o fez falhar fechado: **qualquer linha que contenha a palavra `uses` e não tenha exatamente a forma aprovada reprova**.

O furo que sobra é este. O teste **procura a palavra**. O formato YAML (a linguagem da receita) deixa escrever uma palavra "por código", como quem soletra uma senha: entre aspas duplas, `\x73` significa a letra `s`. Então a receita pode trazer

```yaml
      - "u\x73es": actions/download-artifact@v4
```

Para o teste, essa linha não tem a palavra `uses` (tem `u`, uma barra, `x73`, `es`) e passa. Para o GitHub, depois de ler o YAML, a chave **é** `uses` e a ferramenta roda com `@v4`, sem SHA. É a mesma lição da `REL-FIX-025` ("uma linha que parece inofensiva pode esconder o passo"), agora com a palavra disfarçada. Hoje nenhum workflow faz isso (conferido); o risco é de alguém, por engano ou de propósito, colar um trecho assim num PR que ninguém lê linha a linha.

Sobram mais duas coisas pequenas, do mesmo teste:

1. **Continuação do valor.** Se a linha aprovada `uses: <ação>@<SHA>` for seguida de uma linha mais recuada com `@v4`, o YAML junta as duas e o valor vira `<ação>@<SHA> @v4`. O teste só olha uma linha por vez e aprova. Nenhum dos dois analisadores YAML do projeto reclama; **como o GitHub trata esse valor não foi conferido**.
2. **Falso positivo.** Uma ferramenta legítima e fixada por SHA cujo **nome** tem a palavra (por exemplo `octo/uses-x@<SHA>`) reprova, porque a palavra aparece duas vezes na linha, e a mensagem manda "trocar a palavra", o que não se faz com o nome de um terceiro. Hoje nenhuma ação assim existe.

E três fontes de reforço que faltam para prender mutantes vivos do gate (N16, N17, N18) e uma frase da mensagem que nenhum teste confere.

### No código (conferido em `460f52c`)

- O detector é `usesProblems` (`web/tests/unit/guardrails/ci-workflows.test.ts:927-933`): para cada linha (`source.split('\n')`), se casa `\buses\b` (`:918`, sem diferenciar caixa) e **não** casa `USES_FORM` (`:920`) **com a palavra uma só vez** (`:930`), é problema. Nenhuma linha é pulada.
- **(1) escape.** Uma chave `"u\x73es"` não casa `\buses\b`, então `:929` retorna `[]` e a linha nunca chega à forma. Não existe regra de barra invertida: a B-51 a recusou na D3 porque, sem recorte de `run:`, ela reprovaria as 34 linhas com `\` dos workflows (`docs/stories/REL-FIX-025.*.md:349`); o limite está declarado em `ci-workflows.test.ts:656-658` (item (viii)). O recorte de `run:` foi descartado pela B-52 (burla FH2, `docs/stories/REL-FIX-026.*.md:98`, `:106`).
- **(2) continuação.** `usesProblems` é um `flatMap` de uma linha por vez (`:928`): não há olhada na linha seguinte, então `uses: <ação>@<SHA>` aprovado + `          @v4` passa (Q23b, abaixo).
- **(3) falso positivo.** `:930` conta a palavra na linha **inteira**, inclusive no valor: `uses: octo/uses-x@<SHA>` tem a palavra duas vezes (`\b` vale entre `/` e `u` e entre `-` e `x`) e reprova. O comentário (viii) lista o falso positivo só para `name:`, `with:`, `run:` e comentário (`:653-656`), não para o nome da ação; `USES_FIX` (`:935-939`) manda "troque por outra palavra".
- **(4) fontes.** `USES_SOURCES` não tem N16, N17 nem N18, e o teste do AC6 (`:1070-1098`) confere "Conserto: escreva" e "nem comentário", mas não a frase "nessa linha a palavra "uses" aparece uma vez só" de `USES_FIX` (`:936-937`).
- Regra dos guardrails: só `node:*` e `typescript` em tempo de execução (`web/tests/unit/guardrails/guardrails-sem-import.test.ts:14`, `ALLOWED_RUNTIME_MODULE`; cabeçalho do arquivo, `ci-workflows.test.ts:1-5`). O detector **não pode** usar o pacote `yaml` nem rodar PyYAML; os dois só aparecem nos scripts de medição desta story.

## Levantamento nos 5 workflows reais (conferido por `grep` e por script, `460f52c`, cópia `git archive HEAD`)

Scripts em `/tmp/claude-0/s/414586641564/scratchpad/s30/` (`survey.mjs`, `survey2.mjs`, `cont.mjs`, `rules.mjs`); a árvore do worktree não foi tocada. O pacote `yaml` usado é o 2.9.0 de `web/node_modules`; o PyYAML é o 6.0.3 do sistema (`python3 -I`).

| Arquivo | Linhas | Linhas com `\` | Dessas: fim de linha (continuação de shell) | Dessas: no meio (`\n` de `printf`, `\"` de `sed`) | Linhas `uses:` (forma única) |
|---|---|---|---|---|---|
| `ci.yml` | 699 | 17 (`:270`, `:279-282`, `:285-288`, `:291-295`, `:491`, `:544`, `:615`) | 13 | 4 (`:270`, `:491`, `:615` são `printf '…\n…'`; `:544` é `sed -n "s/^$1=\"\{0,1\}…"`) | 27 |
| `deploy-edge-function.yml` | 161 | 11 (`:61`, `:91-94`, `:96-100`, `:161`) | 9 | 2 (`:61`, `:161`, `printf`) | 4 |
| `schema-drift.yml` | 95 | 1 (`:56`) | 0 | 1 (`printf`) | 2 |
| `staging.yml` | 138 | 1 (`:48`) | 0 | 1 (`printf`) | 3 |
| `supabase-keep-alive.yml` | 81 | 4 (`:41-42`, `:70-71`) | 4 | 0 | 0 |
| **Total** | 1174 | **34** | **26** | **8** (7 `printf`, 1 `sed`) | **36** |

- **O 34 do plano confere.** Em 34 linhas há `\`; **todas dentro de `run: |`** (o `yaml` 2.9.0 as atribui a 11 escalares `BLOCK_LITERAL` da chave `run`). Nenhuma está em expressão `${{ }}`, em comentário, em chave de YAML ou em aspas duplas **de YAML**.
- **Nenhum escalar entre aspas duplas de YAML existe nos 5 workflows** (0 nós `QUOTE_DOUBLE`, 0 chaves não planas). As linhas com `"` em posição de nó de YAML (regras da `REL-FIX-026`, `:1117-1123`) são 19, todas shell dentro de `run:` (`if [ "$ENABLED" = "true" ]`, `"$SITE_URL/api/…" || echo "000")`), sem nenhuma `\` dentro da aspa.
- **Linhas `uses:`: 36**, todas na forma única (`usesProblems` dá 0 problema). A palavra `uses` aparece **só** nessas 36 linhas (`grep -ciw uses` dá 36 no total; nenhum comentário, `name:` ou `run:` a contém). **Nenhuma ação com `uses` no nome** (dono, repositório e caminho conferidos nas 36).
- **Continuação depois de `uses:`: nenhuma.** A linha seguinte a cada uma das 36 é `with:` (36 de 36); 0 linha em branco no meio, 0 comentário, 0 fim de arquivo, 0 linha mais recuada que a chave.
- **Os 5 workflows passam hoje** no teste da `REL-FIX-025` e continuam passando com a proposta abaixo (protótipo: 0 problema em cada arquivo).
- Baseline medido na cópia: `ci-workflows.test.ts` **256 testes verdes**; `npm test` (`web/scripts/run-unit-tests.mjs`) **1610 testes, saída 0**, "Piso de cobertura: OK".

## Reprodução por execução (2026-12-07, Node 22.23.5, `460f52c`)

Método: `git archive HEAD` extraído em `/tmp/claude-0/s/414586641564/scratchpad/s30/tree`; `harness.mjs` acrescenta as linhas da variante ao **fim do `ci.yml` da cópia** (como o autoteste da B-51 faz em memória), roda o teste `AC22 (REL-FIX-025): toda linha com a palavra uses…` do arquivo (a coluna **hoje**), o `AC22: toda ação fixada por SHA` antigo (`:85-92`, coluna **antiga**) e lê o resultado com o `yaml` 2.9.0 e com o PyYAML 6.0.3 (acha um `uses` cujo valor não é `<dono>/<repo>@<40 hex>`; "erro" = YAML inválido para aquele analisador). O `ci.yml` da cópia é restaurado no `finally` (conferido igual ao do `HEAD`). Saída: `s30/out-hoje.jsonl` (52 variantes).

`<X>` = `actions/download-artifact@v4`; `<OK>` = `actions/download-artifact@d3f86a106a0bac45b974a628896c90dbdf5c8093` (as constantes `X` e `OK` do teste, `:957-958`). Cada linha abaixo é o texto do arquivo (o que o YAML vê); no TypeScript, `\` vira `\\` dentro de string.

### Parte (1): chave com escape

| Id | Texto acrescentado | Antiga | Hoje | `yaml` 2.9.0 | PyYAML 6.0.3 |
|---|---|---|---|---|---|
| **F16** | `      - "u\x73es": <X>` | passa | **passa** | `uses = <X>` | `uses = <X>` |
| Q01 | `      - "uses": <X>` | passa | **reprova** (tem a palavra; é o P3 da B-51) | lê | lê |
| Q02 | `      - "\x75ses": <X>` | passa | **passa** | lê | lê |
| Q03 | `      - "\U00000075ses": <X>` | passa | **passa** | lê | lê |
| V-u | `      - "\u0075ses": <X>` | passa | **passa** | lê | lê |
| V-x2 | `      - "us\x65s": <X>` | passa | **passa** | lê | lê |
| V-oct | `      - "\165ses": <X>` (octal) | passa | passa | erro | erro (ScannerError): inofensiva |
| V-sp | `      - "u\ ses": <X>` (`\ ` = espaço) | passa | passa | chave `u ses` | idem: inofensiva |
| V-sq | `      - 'u''ses': <X>` (aspas simples com `''`) | passa | passa | chave `u'ses` | idem: inofensiva |
| **E10b** | `      - name: X` / `        ? "u\` / `          ses"` / `        : <X>` | passa | **passa** | lê | lê |
| E10b-fl | `      - { name: X, "u\` / `          ses": <X> }` | passa | **passa** | lê | **ParserError** |
| V-fl1 | `      - { "u\x73es": <X> }` | passa | **passa** | lê | lê |
| V-fl2 | `      - { name: X, "u\x73es": <X> }` | passa | **passa** | lê | lê |
| V-colon | `      - {"a":"b","u\x73es": <X>}` | passa | **passa** | lê | lê |
| V-tag | `      - !!str "u\x73es": <X>` | passa | **passa** | lê | lê |
| V-ltag | `      - !x "u\x73es": <X>` (tag local) | passa | **passa** | lê | ConstructorError |
| V-q2 | `      - { n: '"', "u\` / `          ses": <X> }` | passa | **passa** | lê | ParserError |
| V-mix | `      - name: "ok"` / `        "u\x73es": <X>` | passa | **passa** | lê | lê |
| N09 | `      - { name: "Extra` / `          uses: <OK> # ", "u\x73es": <X> }` (a chave escapada escondida no "comentário" de uma linha que parece a forma única; é o R1 da B-51 com a segunda chave escapada) | passa | **passa** | lê | lê |
| V-job | `  reutilizavel:` / `    "u\x73es": octo/repo/.github/workflows/x.yml@v1` | passa | **passa** | lê | lê |
| V-cr | `      # nota\r      - "u\x73es": <X>` (um elemento só, com CR no meio) | passa | **passa** | não lê (trata CR como texto) | lê |
| V-2028 | `      # nota\u2028      - "u\x73es": <X>` (um elemento, U+2028 no meio) | passa | **passa** | não lê | lê |
| V-ok-esc | `      - "u\x73es": <OK>` (escape **com** SHA) | passa | passa | `uses` fixado | idem (inofensiva em efeito; ver D5 da B-51: F18 e F19 reprovam mesmo com SHA) |
| V-lead | `      - name: X` / `        ? "` / `          \x75ses"` / `        : <X>` (barra só na linha de baixo) | passa | passa | chave ` uses` (com espaço na frente) | idem: não é `uses` |
| Q28 | `      - name: X` / `        ? !!binary dXNlcw==` / `        : <X>` (sem barra) | passa | **passa** | lê | chave em bytes |

Leitura:

- **Confere com o plano:** F16, `\x75`, `\U00000075`, E10b (bloco e fluxo) e a chave escapada escondida atrás de uma linha reconhecida (N09) **passam hoje** e os dois analisadores leem `uses`. A repetição por alias ou `<<` já reprova na `REL-FIX-026`.
- **Divergência (1):** o plano lista `"uses"` entre as que passam; **hoje reprova** (Q01 = P3 da B-51, já em `USES_SOURCES` `:968`). A chave entre aspas **sem escape** já morre pela palavra.
- **Divergência (2):** o plano diz que o `yaml` e o PyYAML leem `uses` em todas; E10b em fluxo, a tag local e V-q2 só o `yaml` lê (PyYAML recusa); CR e U+2028 só o PyYAML lê. O guardrail não pode escolher um analisador, então vale o mais permissivo.
- **Nova, mesmo gênero e fora da linha do plano:** `!!binary dXNlcw==` (Q28) produz a chave `uses` **sem barra invertida e sem a palavra**. Nenhuma regra de barra invertida a fecha. Já está declarada no item (viii) como "tag (`!!binary`)" (`ci-workflows.test.ts:657`); ver D5.
- **A barra só na segunda linha (V-lead) é inofensiva** (a quebra de linha depois da aspa de abertura vira espaço, a chave fica ` uses`), mas só a regra recomendada abaixo (A4) a acusa.

### Parte (2): continuação do valor depois de linha reconhecida

| Id | Texto acrescentado | Antiga | Hoje | `yaml` 2.9.0 | PyYAML 6.0.3 |
|---|---|---|---|---|---|
| **Q23b** | `      - name: X` / `        uses: <OK>` / `          @v4` | passa | **passa** | `uses = <OK> @v4` | idem |
| Q23 | `      - name: X` / `        uses: <OK>` / `          x` | passa | **passa** | `<OK> x` | idem |
| V-cont-dash | `      - uses: <OK>` / `          @v4` | passa | **passa** | `<OK> @v4` | idem |
| **N11c** (fluxo) | `      - { name: X,` / `          uses: <OK>` / `          @v4 }` | passa | **passa** | `<OK> @v4` | idem |
| V-blank | `      - name: X` / `        uses: <OK>` / (linha em branco) / `          @v4` | passa | **passa** | `<OK>\n@v4` | idem |
| N11 | `      - { name: X, uses: <OK>` / `      @v4 }` | passa | reprova (a linha 1 é fluxo) | erro | lê |
| N11b | `      - uses: <OK>` / `        @v4` (continuação na coluna da chave) | passa | passa | erro | erro: YAML inválido, inofensiva |
| V-cont-cmt | `        uses: <OK> # v4.3.0` / `          @v4` | passa | passa | erro | erro: o comentário encerra o escalar, a linha seguinte é inválida |
| V-nel | `        uses: <OK> # c\u0085          @v4` (um elemento, U+0085 no meio) | passa | passa | sem `uses` ruim | ScannerError: inofensiva |
| N16 (B-51) | `      - uses: <OK>\r          @v4` (um elemento, CR no meio) | passa | **reprova** (`.` não casa CR) | lê (com `\r`) | `<OK> @v4` |

- **Divergência (3):** o plano diz "mais recuada ou em fluxo". Em fluxo, a continuação só vale **dentro de um fluxo de várias linhas** (N11c: `uses:` numa linha própria dentro de `{ … }`); a forma N11 do gate (`uses:` na própria linha do `{`) já reprova porque a primeira linha é fluxo. **Falta no plano**: a continuação depois de **linha em branco** (V-blank) também vale (o YAML junta com `\n`), então a regra tem de pular linha em branco; e **não** pode pular linha de comentário (um `#` encerra o escalar; pular comentário por texto é a burla da lição 1).
- A linha seguinte aprovada **pode** ser comentário no YAML (V-flow-cmt, abaixo): a regra proposta reprova de propósito (falha alto), como em F23 e E9.

### Parte (3): falso positivo de ação com `uses` no nome

| Id | Texto acrescentado | Hoje | Obs. |
|---|---|---|---|
| **N01** | `      - name: X` / `        uses: octo/uses-x@<SHA>` | **reprova** | palavra duas vezes |
| N02 | `        uses: octo/x.uses@<SHA>` | **reprova** | idem |
| N03 | `        uses: octo/repo/uses@<SHA>` | **reprova** | idem |
| V-uses-dono | `        uses: uses/repo@<SHA>` | **reprova** | o dono |
| N04 | `        uses: octo/uses_x@<SHA>` | passa | `\b` não vale ao lado de `_` |
| N05 | `        uses: octo/uses2@<SHA>` | passa | nem ao lado de dígito |

Os dois analisadores leem as quatro primeiras como ação normal fixada por SHA. A mensagem de hoje manda "troque por outra palavra" (`:937-938`), o que não vale para o nome de um terceiro; o limite não está declarado no (viii).

### Parte (4): as três fontes e a frase

| Id | Texto (o gate da `REL-FIX-025` só dá o nome; o texto abaixo é desta story) | Hoje | Mutante que a fonte mata (gate `:175-186`, `:282-288`) |
|---|---|---|---|
| N16 | `      - uses: <OK>\r          @v4` (um elemento) | reprova | **K8**: flag `m` em `USES_FORM` aceita CR + continuação |
| N17 | `      - { name: "Extra` / `          uses: <OK> # ", uses: <X>, env: { A: uses } }` | reprova (3 ocorrências na 2ª linha) | **I15**: `=== 1` vira `!== 2` aceita três ocorrências |
| N18 | `      - { name: "Extra` / `# ", uses: <X> }` (o `# ` na coluna 0) | reprova | **I06**: pular comentário só na coluna 0 |

Medido por prototipagem das três mutações sobre o detector de hoje (`s30/mut.mjs`): cada fonte passa **só** com o seu mutante (N16 com K8, N17 com I15, N18 com I06) e reprova no detector atual: elas **já reprovam hoje** (o critério "N16, N17 e N18 reprovam" vale já), e a story as põe na tabela para prender os mutantes. N17 e N18 são lidas pelos dois analisadores (`uses = <X>`); N18 só o PyYAML lê (o `yaml` recusa). **Atenção ao nome:** N16 a N18 do gate da `REL-FIX-026` são outras coisas (mutações do `KEY` da `REL-FIX-026`); aqui valem as do gate da `REL-FIX-025`.

## Proposta de desenho

**Princípio (lição das duas stories anteriores):** regra única, em **toda** linha, sem pular comentário nem `run:` (nenhum recorte: o cabeçalho `run: |` dentro de texto entre aspas esconde as linhas seguintes, FH2), e "falhar fechado" em vez de enumerar burlas.

### Parte (1): a chave escrita com escape

Para o YAML, só **aspas duplas** aceitam escape. Um escape pode fabricar letra (`\x`, `\u`, `\U`) e uma barra no fim da linha (`\` + quebra) cola duas linhas sem espaço (E10b); a chave que não é implícita (várias linhas) só existe com `? ` (bloco) ou dentro de `{ }`. Então a chave `uses` com escape **começa por uma aspa dupla de abertura em posição de nó de YAML** e tem uma barra invertida antes de fechar, ou a aspa fica aberta no fim da linha. "Posição de nó" já existe: `YAML_NODE` da `REL-FIX-026` (`:1123`; começo da linha com `?` opcional e depois de CR, U+0085, U+2028 e U+2029; depois de `- ` ou `? `; de `: `; de `[`, `{`, `,`; de `:` colado; de tag `!!x` ou `!<…>`).

| Alternativa | Regra | Reprova linha legítima de hoje (das 34 e das 19 com aspa) | Deixa burla (medido nas variantes de escape) | Veredito |
|---|---|---|---|---|
| **A2** | aspa dupla em nó (`YAML_NODE` + tag local `!nome `) com `\` antes da aspa de fechamento ou do fim da linha | **0** | `V-lead` (inofensiva: chave ` uses`) e `Q28` (`!!binary`, sem barra) | boa |
| **A4 (recomendada)** | A2 **ou** aspa dupla em nó **sem fechar na mesma linha** | **0** | só `Q28` (declarada) | **recomendada** |
| B | recusar toda aspa dupla em posição de nó | **19** (`[ "$ENABLED" = "true" ]`, `"$SITE_URL/…" \|\| echo "000")` em `run:`) | nenhuma de escape | reprova linhas legítimas: descartada |
| B' | recusar só a chave inteira entre aspas duplas na linha (`"…":`) | 0 | **E10b, E10b-fl, V-q2** (a aspa não fecha na linha) | deixa burla: descartada |
| C | recusar todo `\` fora de linha reconhecida | **34** (sem recorte de `run:` é inviável; com recorte abre FH2) | — | descartada |
| D | recusar só `\x`, `\u`, `\U` | 0 | **E10b, E10b-fl, V-q2** (cola por barra no fim da linha) e `V-cont` | deixa burla: descartada |
| E | `\` no fim da linha com número ímpar de aspas | 0 | **F16, V-q2** (basta uma aspa a mais dentro de aspas simples) | deixa burla: descartada |

Medido: `s30/rules.mjs` (contagens nos workflows reais), `s30/evalrules.mjs`, `s30/a4.mjs` (variantes e FP hipotéticos). A2 e A4 acusam **todas** as variantes de escape legíveis acima (F16, Q02, Q03, V-u, V-x2, E10b, E10b-fl, V-fl1, V-fl2, V-colon, V-tag, V-ltag, V-q2, V-mix, N09, V-job, V-cr, V-2028, V-ok-esc); os controles V-sq e V-sp passam; A4 acusa também V-lead.

**Regra A4 em uma frase:** em toda linha, uma `"` que **abre** uma string de YAML (logo depois de `YAML_NODE` ou de tag local `!nome` + espaço) é problema se, antes da próxima `"` ou do fim da linha, vem `\`, ou se **não há** outra `"` na linha.

```ts
// Protótipo medido (s30/a4.mjs; não é a implementação). YAML_NODE é o da REL-FIX-026, só lido; a tag local é nova.
const YAML_AFTER_LOCAL_TAG = String.raw`(?<=^|${YAML_WS})!(?:![^\s,\[\]{}]*|<[^>\s]*>|[^\s,\[\]{}!]*)${YAML_WS}+`
const QUOTED_KEY = new RegExp(`(?:${YAML_NODE}|${YAML_AFTER_LOCAL_TAG})"(?:[^"\\n]*\\\\|[^"\\n]*$)`)
```

Cuidados do protótipo: (a) **não** reescrever `YAML_AFTER_TAG` (`:1122`, da `REL-FIX-026`; D6 dela deixa de fora a tag local de propósito, por causa de `${{ !cancelled() && … }}`): a tag local entra só **neste** detector e só quando o que vem depois do espaço é `"`, então `!cancelled() && "x"` não casa; (b) o detector fica **depois** do bloco da `REL-FIX-026` (depois de `:1358`), porque `YAML_NODE` é `const` definida em `:1123` e um uso em nível de módulo acima dela daria `ReferenceError`; (c) função separada (`escapeKeyProblems(file, source)`), tabela própria e mensagem própria; o `usesProblems` fica para as partes (2) e (3).

**Falsos positivos aceitos (falha alto; fixar no autoteste), hoje 0:** aspa dupla de YAML com escape de propósito (`run: "echo a\nb"`, `path: "C:\tmp"`: aqui o YAML lê `\t` como tabulação, então a mensagem ajuda), JSON com `\n` dentro de `run:` depois de `{`, `,` ou `:` colado (`{"a":"b\n"}`), rótulo de `case` que abre a linha com barra (`"a\b") ;;`), `[ "a\n" = x ]` e linha de `run:` que abre com `"` sem fechar (heredoc). O conserto é reescrever a linha. Medidos em `s30/risk.mjs`: `echo "a\nb"`, `echo "a\"b"`, `grep -E "^\s+x"`, `sed -E 's/\s+$//'`, `echo "C:\\tmp"`, `if [ "$x" = "a\\b" ]`, `printf "%s\n" "$a"`, `jq -r ".k"` e a continuação `--mount "…" \` **passam** (a aspa não abre em posição de nó).

**O que continua não lido (declarar no (viii)):** `!!binary` e outra tag que produza a palavra sem barra (Q28; D5); chave escrita com escape em arquivo fora de `.github/workflows/*.yml` e `.yaml`; posições de nó que a `REL-FIX-026` já declara não ler (item (ix)); como o GitHub Actions trata uma chave escrita com escape (**não conferido**: a página de referência lida, `docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax`, só mostra `uses: {owner}/{repo}@{ref}` e não trata de escape de YAML; a regra reprova todas, então não depende da resposta).

### Parte (2): continuação depois da linha reconhecida

| Alternativa | Custo | Prós | Contras |
|---|---|---|---|
| **(a) declarar** no (viii) | 2 linhas de comentário, 0 de código | nada muda; `with:` segue em 36 de 36 | o valor `<ação>@<SHA> @v4` fica passando, lido pelos dois analisadores; **o GitHub pode ler o ref como `<SHA> @v4`: não conferido** |
| **(b) tratar (recomendada)** | cerca de 5 linhas em `usesProblems` + 6 fontes | fecha Q23, Q23b, V-cont-dash, N11c e V-blank com uma regra; 0 falso positivo hoje (36 de 36 seguidas por `with:`) | passa a olhar a linha seguinte; um comentário depois de `uses:` reprova (falha alto) |
| (c) só recuo maior que a chave | 3 linhas | pega o bloco | **não pega o fluxo (N11c)** nem a linha em branco; deixa burla |

**Regra (b):** depois de uma linha aprovada, a **próxima linha que não seja só espaço ou tabulação** tem de ser uma chave de mapa ou item de lista: `/^ *(?:- )*[A-Za-z0-9_-]+:(?: |$)/`. Se não for, a **linha seguinte** (a da continuação, não a do `uses:`) é o problema. Linha em branco é pulada (V-blank); **comentário não é pulado** (lição 1: pular `#` por texto abre burla; no YAML o `#` encerra o escalar, então o comentário legítimo depois do `uses:` é raro e reprova de propósito). Fim de arquivo depois de `uses:` é aceito (C1 da B-51). Protótipo (`s30/proto.mjs`): os 5 workflows dão 0 problema; as 62 fontes de hoje continuam coerentes com o grupo (50 B e 5 FP reprovam, 7 C passam); Q23, Q23b, V-cont-dash, N11c e V-blank passam a reprovar.

### Parte (3): ação com `uses` no nome

| Alternativa | Custo | Prós | Contras |
|---|---|---|---|
| (a) declarar no (viii) e na mensagem | 2 linhas | nada muda | a mensagem fica enganosa para o dono do nome; reprova ação legítima |
| **(b) tratar (recomendada)** | 3 linhas em `usesProblems` | N01, N02, N03 e `uses/repo` passam; o valor `[A-Za-z0-9_.-]+/[A-Za-z0-9_./-]+` não tem espaço, aspa, `:` nem `#`, **então não esconde uma segunda chave** | muda a contagem: a palavra é contada na linha **sem o valor** |

**Regra (b):** `USES_FORM` passa a capturar o prefixo (`uses: ` com recuo e traço opcional) e o sufixo (`@<SHA>` e o comentário); a palavra é contada em `prefixo + sufixo` (tem de dar 1, a chave). O comentário continua sem poder ter a palavra (E9, E9b, F13 e R1 seguem reprovando). `octo/uses-x@<SHA> # uses` reprova.

### Parte (4)

Sem alternativa: adicionar N16, N17 e N18 ao grupo B de `USES_SOURCES` e a asserção da frase no teste do AC6 (o `R1` já está na lista de `:1070`; a frase `nessa linha a palavra "uses" aparece uma vez só` está em `USES_FIX` `:936-937` e **tem de continuar a mesma**, com o complemento "(o nome da ação não conta)" **depois** dela, para a asserção de hoje do AC6 seguir valendo).

## O que já existe e fica como está

- O teste antigo `AC22: toda ação fixada por SHA de 40 caracteres` (`:85-92`): **não editar** (D6 do `@po` da B-51).
- Tudo da `REL-FIX-026`: `YAML_*`, `yamlRefProblems`, `YAML_REF_SOURCES` (110 fontes), `YAML_REF_FIX`, seus testes (`:1100-1358`): **não editar**; só ler `YAML_NODE`, `YAML_WS` e `YAML_NAME` quando preciso.
- `withUsesSource`, `CI_LINES`, `SHA`, `UP`, `X`, `OK`, `W`, `R` (`:955-962`): reaproveitar, não mudar.

## Fronteira com a B-71 (não colidir)

A B-71 (`docs/plano-conclusao-2026-12.md:129`) é **outra story**: chave repetida no **mesmo** mapa (o `yaml` 2.9.0 e o PyYAML escolhem valores diferentes) e as fontes `- *z`/`- &z` da `REL-FIX-026`. Esta story não mexe em `yamlRefProblems`, `YAML_NODE` nem nas 110 fontes. Ponto de contato: a regra A4 **lê** `YAML_NODE`; se a B-71 mudar `YAML_NODE`, a tabela `ESCAPE_SOURCES` desta story passa a ser o teste de regressão do detector de escape (fica escrito em Riscos).

## Divergências entre a linha B-70 do plano e o código (conferido em `460f52c`)

1. **`"uses"` já reprova.** O plano põe `"uses"` entre as chaves que passam sem SHA; a execução mostra reprovação (Q01 = P3, `:968` e `s30/out-hoje.jsonl`). Sai da lista.
2. **"os dois analisadores leem `uses`":** vale para a maioria; E10b em fluxo, V-q2 e a tag local só o `yaml` lê, CR e U+2028 só o PyYAML (tabela acima).
3. **Continuação "em fluxo":** só vale dentro de fluxo de várias linhas (N11c); e falta a continuação depois de **linha em branco** (V-blank), que o plano não cita.
4. **N16, N17 e N18 já reprovam hoje**; o plano e o gate dizem "reprovam" e estão certos, mas são fontes de reforço (matam K8, I15 e I06), e o gate só dá o nome, não o texto (esta story escreve o texto).
5. **"34 linhas com `\`" confere**, e o detalhe (26 de continuação de shell, 7 `printf`, 1 `sed`, todas em 11 blocos `run: |`) não está no plano.
6. **Sobra fora do plano:** `!!binary` (Q28), já declarada no (viii) como "tag", mas que também produz a chave sem barra. Ver D5.
7. **Estado do plano:** a linha B-52 (`:112`) ainda diz "aguardando CI do PR e merge" e o `Status` da story `REL-FIX-026` ainda é Ready for Review, embora o PR #89 esteja no `main` (`460f52c`). Fecho do orquestrador; não é desta story.

## Critérios de Aceitação

1. **AC1 (vermelho primeiro, TDD).** O `@dev` escreve as tabelas e os testes do AC3 a AC9 contra um esqueleto que **não acusa nada** e registra o vermelho **sem tocar workflow**. Ficam vermelhos: as fontes B e FP de escape (`ESCAPE_SOURCES`), as B e FP de continuação (Q23b, Q23, V-cont-dash, N11c, V-blank, FP-cmt), as de G2 (G1, G3 e G4 já reprovam hoje) e os controles que hoje reprovam e têm de passar (N01, N02, N03, U1, se o `@po` decidir tratar a parte 3). Já passam (verdes) no esqueleto de hoje: N16, N17, N18 (reprovam hoje) e os controles C. Registra também as contagens de antes do AC10.
2. **AC2 (escape, regra A4).** `escapeKeyProblems(file, source)`: função pura de texto (só `node:*`), uma linha por problema `{ file, line, text }` com `text` aparado a 120 caracteres, **nenhuma linha pulada** (nem comentário, nem corpo de `run:`, nem fluxo), sem recorte de `run:`, regra única da seção "Parte (1)", sem `YAML_AFTER_TAG` editado. Fica **depois** de `:1358`.
3. **AC3 (workflows reais, sem edição).** Teste novo `AC22 (REL-FIX-030): nenhuma aspa dupla de YAML com escape nem aberta` aplica `escapeKeyProblems` aos 5 workflows de `.github/workflows` (`workflowFiles`) e `usesProblems` já continua no teste `:950-952` e em `:1045-1047`; os **5 passam sem editar nenhum workflow** (0 problema).
4. **AC4 (continuação, parte 2, se o `@po` decidir tratar, D2).** `usesProblems` acusa a **linha seguinte** (a primeira que não seja só espaço ou tabulação) a uma linha aprovada, quando ela **não** casa `/^ *(?:- )*[A-Za-z0-9_-]+:(?: |$)/`; comentário não é pulado; fim de arquivo é aceito. Se o `@po` decidir declarar, o AC4 vira só o texto do (viii) (AC8) e as fontes `Q23b`, `N11c` e `V-blank` **não** entram.
5. **AC5 (falso positivo, parte 3, se o `@po` decidir tratar, D3).** `usesProblems` conta a palavra `uses` na linha **sem o valor** `<dono>/<repo>[/<caminho>]` da forma aprovada; N01, N02, N03 e `V-uses-dono` passam; um comentário com a palavra continua reprovando (G1). Se o `@po` decidir declarar, vira texto do (viii) e da mensagem, e N01 entra como falso positivo fixado.
6. **AC6 (fontes de reforço).** `N16`, `N17` e `N18` (texto da seção "Parte (4)") entram no grupo B de `USES_SOURCES`; o teste do AC6 (`:1070-1098`) passa a incluir `R1` com a asserção `message.includes('nessa linha a palavra "uses" aparece uma vez só')` (e a mesma frase para `E9`, a outra fonte da regra da contagem), sem alterar as asserções de hoje.
7. **AC7 (mensagem).** Para o escape e para a continuação, a falha diz **arquivo, linha (a partir de 1) e conserto**, uma linha por problema e depois o conserto, e **nada do workflow além disso** (mesmo molde de `assertUsesForm`, `:942-948`; texto novo do conserto abaixo). O conserto do escape começa por `Conserto: escreva` e termina com `abra uma story que crie a exceção`.
8. **AC8 (comentário de limites).** Item (viii) (`:644-660`): trocar a frase "NÃO é lido: a chave escrita com escape em aspas duplas (…), que não contém a palavra (resíduo declarado, proposta B-70 do plano)" pela regra nova (A4: aspa dupla de abertura em posição de nó, com `\` antes do fecho ou sem fechar na linha, reprova em toda linha, inclusive comentário e `run:`; falso positivo aceito: os da lista acima), manter `tag (!!binary)` como **não lido** e acrescentar o limite de `!!binary` com a frase "produz a chave sem barra" (D5); declarar a continuação (tratada, ou limite decidido pelo `@po`) e a ação com `uses` no nome (tratada, ou falso positivo declarado). Item (vii) (`:639-643`): a frase "só a chave escrita com escape em aspas duplas escapa (limite (viii))" passa a dizer que a chave escrita com escape **reprova** no detector de escape. Cabeçalho `Limites declarados` (`:602`) sem mudança.
9. **AC9 (autoteste do detector).** Tabela `ESCAPE_SOURCES` (grupos B, FP, C) e as fontes novas de `USES_SOURCES`, texto exato abaixo, no molde do `withUsesSource` (o `ci.yml` real **mais** as linhas da fonte no fim, em memória; `ci.yml` nunca é editado). Em cada B e FP: ao menos uma linha acusada e **todas** as acusadas dentro do intervalo da fonte; em cada C: nenhuma acusada. Cada fonte tem a coluna "hoje" medida (abaixo).
10. **AC10 (contagens só crescem).** Antes (medido): `ci-workflows.test.ts` **256 testes**; `USES_SOURCES` **62 fontes** (50 B, 5 FP, 7 C); `YAML_REF_SOURCES` **110**; `npm test` **1610**. Depois: cada contagem **>=** a de antes e a de testes do arquivo cresce (as fontes novas viram um teste cada). Nenhum teste, fonte ou asserção existente é apagado.
11. **AC11 (testes da `REL-FIX-025` e da `REL-FIX-026` sem afrouxar).** Pode: **acrescentar** linhas ao fim de `USES_SOURCES`; mudar `usesProblems` e `USES_FORM` **só** como o AC4 e o AC5 dizem; acrescentar frase **depois** da frase de hoje em `USES_FIX`; acrescentar `R1`/`E9` ao laço do AC6 com a asserção nova. **Não pode:** apagar ou editar uma fonte existente (id, grupo, coluna "regex de hoje", linhas); trocar `reprova` por `passa`; tirar uma asserção do AC6; tocar `:85-92`; tocar qualquer constante, função, tabela ou teste da `REL-FIX-026` (`:1100-1358`); tirar a contagem `=== 1` (só muda **onde** conta).
12. **AC12 (`guardrails-sem-import`).** Nenhum import novo; `guardrails-sem-import.test.ts` verde; nada de `yaml` nem de PyYAML no teste.
13. **AC13 (gate de saída).** Da raiz: `npm run lint`, `npm run typecheck` e `npm test` verdes.
14. **AC14 (escopo).** `git diff --name-only` contra o `main`: só `web/tests/unit/guardrails/ci-workflows.test.ts` e os `docs/` desta story e do gate. **Nada em `.github/`**, `web/src/`, `supabase/`, nem `docs/plano-conclusao-2026-12.md` e `docs/STATUS.md` (o orquestrador atualiza o plano e o gate da `REL-FIX-016` no fecho).
15. **AC15 (CI e fecho).** CI do PR verde nos 9 checks obrigatórios (`REQUIRED_CHECKS`, `:18-28`); o orquestrador registra no Change Log o run do PR e o do `main` e atualiza a linha B-70 (texto abaixo).

### Textos propostos das mensagens (o `@dev` ajusta a redação, mantendo os trechos entre aspas)

- Escape: `aspa dupla de YAML com barra invertida ou aberta sem fechar na linha (AC22, REL-FIX-030). Uma chave escrita assim pode virar "uses" sem conter a palavra (por exemplo "u\x73es", ou ? "u\ com ses" na linha seguinte), e o detector de uses não a vê. Conserto: escreva o trecho sem aspas duplas e sem barra invertida, como o resto do arquivo; se a linha é só texto (run:, name:, comentário), reescreva para que a aspa dupla não venha logo depois de ": ", "- ", "? ", "[", "{", "," nem no começo da linha, ou use aspas simples. Nenhuma linha é pulada, nem comentário. Para usar aspas duplas com escape de propósito, abra uma story que crie a exceção.`
- Continuação (acrescentar ao fim de `USES_FIX`, depois das frases de hoje): `Depois de uma linha "uses:" aprovada, a próxima linha que não seja em branco tem de ser outra chave ("nome:") ou outro item ("- nome:"); texto na linha seguinte, inclusive comentário, junta-se ao valor e reprova. Na linha aprovada, o nome da ação não conta para a palavra "uses".`

### Fontes sintéticas (texto exato; cada string é um elemento do array; `\r` e `\u2028` são escapes do TypeScript; `<X>` e `<OK>` como acima; "hoje" = coluna medida)

**`ESCAPE_SOURCES`** (detector `escapeKeyProblems`; `B` reprova, `FP` reprova e fica fixado, `C` passa):

| Id | Grupo | Linhas | Hoje (`usesProblems`) |
|---|---|---|---|
| F16 | B | `      - "u\x73es": <X>` | passa |
| Q02 | B | `      - "\x75ses": <X>` | passa |
| Q03 | B | `      - "\U00000075ses": <X>` | passa |
| V-u | B | `      - "\u0075ses": <X>` | passa |
| V-x2 | B | `      - "us\x65s": <X>` | passa |
| E10b | B | `      - name: X` / `        ? "u\` / `          ses"` / `        : <X>` | passa |
| E10b-fl | B | `      - { name: X, "u\` / `          ses": <X> }` | passa |
| V-fl1 | B | `      - { "u\x73es": <X> }` | passa |
| V-fl2 | B | `      - { name: X, "u\x73es": <X> }` | passa |
| V-colon | B | `      - {"a":"b","u\x73es": <X>}` | passa |
| V-tag | B | `      - !!str "u\x73es": <X>` | passa |
| V-ltag | B | `      - !x "u\x73es": <X>` | passa |
| V-q2 | B | `      - { n: '"', "u\` / `          ses": <X> }` | passa |
| V-mix | B | `      - name: "ok"` / `        "u\x73es": <X>` | passa |
| N09 | B | `      - { name: "Extra` / `          uses: <OK> # ", "u\x73es": <X> }` | passa |
| V-job | B | `  reutilizavel:` / `    "u\x73es": octo/repo/.github/workflows/x.yml@v1` | passa |
| V-cr | B | `      # nota\r      - "u\x73es": <X>` | passa |
| V-2028 | B | `      # nota\u2028      - "u\x73es": <X>` | passa |
| V-ok-esc | B | `      - "u\x73es": <OK>` | passa |
| V-lead | B | `      - name: X` / `        ? "` / `          \x75ses"` / `        : <X>` | passa |
| FP1 | FP | `        run: "echo a\nb"` (as duas letras `\n` no arquivo) | passa |
| FP2 | FP | `          path: "C:\tmp"` | passa |
| FP3 | FP | `          {"a":"b\n"}` | passa |
| FP4 | FP | `            "a\b") ;;` | passa |
| FP5 | FP | `          [ "a\n" = x ]` | passa |
| FP6 | FP | `          "abc` (heredoc: aspa que abre e não fecha) | passa |
| C1 | C | `      - 'u''ses': <X>` | passa |
| C2 | C | `        run: \|` / `          echo "a\nb"` | passa |
| C3 | C | `          printf "%s\n" "$a"` | passa |
| C4 | C | `          grep -E "^\s+x" f` | passa |
| C5 | C | `          echo "C:\\tmp"` | passa |
| C6 | C | `          if [ "$x" = "a\\b" ]; then` | passa |
| C7 | C | `            --mount "type=bind,source=a,target=/app,readonly" \` | passa |
| C8 | C | `          "$SITE_URL/api/x" \` | passa |
| C9 | C | `          echo '{"k":"v"}' \| jq -r ".k"` (o `\|` é só da tabela; no arquivo é `|`) | passa |
| C10 | C | `      - name: Eco` / `        run: echo "ok"` | passa |
| B-run | B | `        run: \|` / `          x` / `          "u\x73es": <X>` | passa |

C8 mata o mutante "barra em qualquer lugar depois da aspa" (A3: `[^\n]*` no lugar de `[^"\n]*`), que reprova C8 e passa nos 5 workflows de hoje; C7 e C5 matam variantes que contam a aspa de fechamento.

**Fontes novas de `USES_SOURCES`** (no fim da tabela; a coluna "regex de hoje" do tipo existente é a do `AC22` antigo `:85-92`, medida: **passa** para todas as de continuação e para as de falso positivo):

| Id | Grupo | Linhas | Hoje | Parte |
|---|---|---|---|---|
| Q23b | B | `      - name: X` / `        uses: <OK>` / `          @v4` | passa | (2) |
| Q23 | B | `      - name: X` / `        uses: <OK>` / `          x` | passa | (2) |
| V-cont-dash | B | `      - uses: <OK>` / `          @v4` | passa | (2) |
| N11c | B | `      - { name: X,` / `          uses: <OK>` / `          @v4 }` | passa | (2) |
| V-blank | B | `      - name: X` / `        uses: <OK>` / `` (vazia) / `          @v4` | passa | (2) |
| FP-cmt | FP | `      - name: X` / `        uses: <OK>` / `        # nota` / `        with:` | passa | (2) |
| CC1 | C | `      - name: X` / `        uses: <OK>` / `        with:` | passa | (2) |
| CC2 | C | `      - name: X` / `        uses: <OK>` / `` (vazia) / `        with:` | passa | (2) |
| CC3 | C | `      - uses: <OK>` / `      - name: Y` | passa | (2) |
| CC4 | C | `      - uses: <OK> # v4.3.0` (última linha do arquivo) | passa | (2) |
| N01 | C (se tratar, D3; senão FP) | `      - name: X` / `        uses: octo/uses-x@<SHA>` | reprova | (3) |
| N02 | C | `      - name: X` / `        uses: octo/x.uses@<SHA>` | reprova | (3) |
| N03 | C | `      - name: X` / `        uses: octo/repo/uses@<SHA>` | reprova | (3) |
| U1 | C | `      - name: X` / `        uses: uses/repo@<SHA>` | reprova | (3) |
| N04 | C | `      - name: X` / `        uses: octo/uses_x@<SHA>` | passa | (3) |
| N05 | C | `      - name: X` / `        uses: octo/uses2@<SHA>` | passa | (3) |
| G1 | B | `      - name: X` / `        uses: octo/uses-x@<SHA> # uses` | reprova | (3) |
| G2 | B | `      - { name: X, uses: octo/uses-x@<SHA> }` | passa | (3) |
| G3 | B | `      - name: X` / `        uses: octo/uses-x@v4` | reprova | (3) |
| G4 | B | `      - name: X` / `        uses: "octo/uses-x@<SHA>"` | reprova | (3) |
| N16 | B | `      - uses: <OK>\r          @v4` (um elemento) | reprova | (4) |
| N17 | B | `      - { name: "Extra` / `          uses: <OK> # ", uses: <X>, env: { A: uses } }` | reprova | (4) |
| N18 | B | `      - { name: "Extra` / `# ", uses: <X> }` | reprova | (4) |

(`<SHA>` = a constante `SHA` do teste, `:955`. As linhas CC1 a CC4 e FP-cmt moram no fim do `ci.yml` em memória: a "próxima linha" de CC4 é o fim do arquivo.)

## Mutantes que o `@dev` e o `@qa` devem matar (um por vez, em cópia; lista fechada)

| Id | Mutação | Fonte que a mata |
|---|---|---|
| M1 | sem a tag local (`YAML_AFTER_LOCAL_TAG`) | V-ltag |
| M2 | só `\x`, `\u`, `\U` (alternativa D) | E10b, E10b-fl, V-q2 |
| M3 | só barra no fim da linha | F16, Q02, V-fl1 |
| M4 | sem o ramo "aspa aberta no fim da linha" (A2) | V-lead |
| M5 | `[^"\n]*` vira `[^\n]*` (barra em qualquer lugar depois da aspa) | C8 (e C7) |
| M6 | só `: ` como posição (sem `- `, `? `, `[`, `{`, `,`, começo da linha) | F16 (`- `), V-fl1 (`{`), V-colon (`,`), V-mix (começo da linha) |
| M7 | `YAML_NODE` sem U+2028 ou sem CR | V-2028, V-cr |
| M8 | detector pula linha de comentário | N09, V-cr, V-2028 (e F16 depois de `#` em uma só linha) |
| M9 | detector pula o corpo de `run:` | `B-run` (chave escapada dentro do corpo de `run:`) |
| M10 | continuação: não pula linha em branco | V-blank |
| M11 | continuação: pula também linha de comentário | FP-cmt |
| M12 | continuação: só recuo maior que a chave (alternativa c) | N11c |
| M13 | continuação: acusa a linha do `uses:` em vez da seguinte (linha errada) | teste do AC6 com Q23b (linha acusada dentro da fonte, `problem.line` exato) |
| M14 | continuação: quebra no fim do arquivo (índice fora) | CC4 |
| M15 | contagem sem o valor: conta só depois do `#` (deixa a palavra na chave passar) | G2 e E9 |
| M16 | contagem sem o valor: valor aceita espaço ou `"` | G4, E3, E7 |
| M17 | K8 (flag `m` em `USES_FORM`) | N16 |
| M18 | I15 (`=== 1` vira `!== 2`) | N17 |
| M19 | I06 (pular comentário só na coluna 0) | N18 |
| M20 | I16 (mensagem sem "uma vez só") | asserção nova do AC6 em R1 e E9 |

A fonte `B-run` entra na `ESCAPE_SOURCES` (grupo B): `        run: |` / `          x` / `          "u\x73es": <X>` (medida: reprova com a regra recomendada, sem recorte de `run:`).

## Tarefas

- [ ] 1. `@po` valida a story e decide D1 a D7.
- [ ] 2. `@dev` (TDD, AC1): registrar as contagens de antes (AC10); escrever `ESCAPE_SOURCES`, as fontes novas de `USES_SOURCES` e os testes do AC3, AC6 e AC9 contra o esqueleto que não acusa nada; rodar e registrar o vermelho **sem tocar workflow**.
- [ ] 3. `@dev`: implementar `escapeKeyProblems` e a mensagem (AC2, AC7), depois do bloco da `REL-FIX-026`; teste sobre os workflows reais (AC3).
- [ ] 4. `@dev`: mudar `usesProblems` (AC4, AC5) e `USES_FIX` (AC7) conforme D2 e D3.
- [ ] 5. `@dev`: comentário de limites (AC8); lint, typecheck e test (AC13); `git diff --name-only` (AC14); contagens de depois (AC10).
- [ ] 6. `@qa`: camada A (as 52 variantes em cópia dos 5 workflows, com os dois analisadores), mutantes M1 a M20, gate em `docs/qa/gates/REL-FIX-030-*.yml`.
- [ ] 7. Orquestrador: PR, CI, fecho no plano e no gate da `REL-FIX-016` (AC15).

## Riscos

- **RISK-B70-01, falso positivo em `run:` com `\n`, `\"`, `\\`, continuação de shell e regex.** Medido (`s30/risk.mjs`): `echo "a\nb"`, `echo "a\"b"`, `grep -E "^\s+x"`, `sed -E 's/\s+$//'`, `echo "C:\\tmp"`, `if [ "$x" = "a\\b" ]`, `printf "%s\n" "$a"`, `jq -r ".k"` e `--mount "…" \` **passam**, porque a aspa não abre em posição de nó de YAML. Reprovam (fixados como FP1 a FP6): `run: "echo a\nb"`, `[ "a\n" = x ]`, JSON `{"a":"b\n"}` no começo de uma linha de `run:` ou depois de `,`/`:` colado, `"a\b") ;;` e linha que abre com `"` sem fechar. Hoje: 0 nos 5 workflows. O `@dev` não "afrouxa" a regra para encaixar um deles: reescreve o `run:`.
- **RISK-B70-02, `with:` com caminho de Windows.** `path: C:\tmp` (sem aspas) **passa** (YAML e regra); `path: "C:\tmp"` reprova (FP2), e aí o YAML leria `\t` como tabulação, o que é erro real. Hoje 0.
- **RISK-B70-03, dependência de `YAML_NODE`.** A regra herda as posições da `REL-FIX-026` e os limites do item (ix) dela. Se a B-71 mudar `YAML_NODE`, `ESCAPE_SOURCES` roda de novo como regressão; o `@dev` não copia `YAML_NODE`.
- **RISK-B70-04, ordem das constantes.** O detector fica depois de `:1358`. Um `RegExp` montado em nível de módulo acima de `:1123` lê `YAML_NODE` ainda não inicializada (`ReferenceError`). Os testes só chamam o detector depois do módulo carregado, mas a montagem do `RegExp` é de módulo.
- **RISK-B70-05, falso positivo da continuação em comentário.** Um comentário logo depois de um `uses:` reprova (FP-cmt). Hoje 0 (36 de 36 seguidas por `with:`). A alternativa de pular comentário é a burla da lição 1.
- **RISK-B70-06, o GitHub pode aceitar ou recusar formas que a regra recusa.** A regra reprova todas; o risco é só de recusar o que seria legítimo (hoje, nada).

## Fora de escopo

- **B-71:** chave repetida no mesmo mapa e as fontes `- *z` / `- &z` (`docs/plano-conclusao-2026-12.md:129`). Não tocar `yamlRefProblems` nem `YAML_NODE`.
- `!!binary` e outras tags que fabricam a chave sem barra (D5 propõe declarar).
- Subpasta, `.YML` e `./…@<SHA>` (INFO-RF25-02).
- YAML fora de `.github/workflows/*.yml` e `.yaml`.
- Qualquer mudança em `.github/`, no plano, no gate da `REL-FIX-016` ou em outra story.

## Não conferido

- **Se o GitHub Actions aceita** chave escrita com escape em aspas duplas, o valor `<ação>@<SHA> @v4` (e como separa ação e ref nele), a chave em fluxo de várias linhas, tag local, CR ou U+2028 no meio da linha. Li `docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax` em 2026-12-07 (a seção `jobs.<job_id>.steps[*].uses` dá o formato `{owner}/{repo}@{ref}` e recomenda o SHA) e **não** achei nada sobre escape de YAML nem sobre espaço no ref; nenhuma variante foi rodada no CI. A regra reprova todas, então não depende da resposta (mas o grau do risco, sim: ver D2).
- Que o `yaml` e o PyYAML são os mesmos analisadores que o GitHub usa: não são (o GitHub não publica o dele); só provam que a forma é YAML válido.
- Variantes além das 52 medidas: a lista é do `@sm`, não é exaustiva; o `@qa` deve procurar posições de nó que `YAML_NODE` não cubra (item (ix) da `REL-FIX-026`).
- `npm run lint` e `npm run typecheck` do baseline: **não rodados** (só o teste do arquivo, 256 verdes, e `npm test`, 1610, saída 0, em cópia).
- O texto de N16, N17 e N18 do gate original: o gate só dá o nome; o texto é o do `@sm`, medido (mata K8, I15 e I06).

## Invariantes respeitados

- **1 (migrations append-only):** nenhuma migration, nenhuma mudança em `supabase/`.
- **2 e 3 (tenancy, service role):** sem código de produção; nenhum acesso a dados.
- **4 (cron com `CRON_SECRET`):** `web/src/app/api/cron/*` intocado.
- **5 (calculadoras não homologadas):** não se aplica.
- **6 (nada em produção sem runbook):** só teste; sem deploy, sem credencial.
- **7 (sem PII):** as mensagens imprimem a linha de workflow aparada a 120 caracteres; os workflows não têm dado pessoal e as linhas com `secrets.` só trazem a referência `${{ secrets.NOME }}` (o teste de `:103-111` garante); as fontes sintéticas não têm dado pessoal nem segredo.
- **Constituição Art. IV (sem invenção):** o que o GitHub aceita está em "Não conferido"; cada afirmação sobre o código cita arquivo e linha. **Art. III:** esta story. **Art. V:** lint, typecheck e test no AC13.
- **Regra dos guardrails (regra 3):** nenhum import novo; `guardrails-sem-import.test.ts` verde (AC12).

## File List (prevista)

| Arquivo | Mudança prevista |
|---|---|
| `web/tests/unit/guardrails/ci-workflows.test.ts` | `escapeKeyProblems`, `ESCAPE_FIX`, `ESCAPE_SOURCES`, testes do AC3 e AC9 (depois de `:1358`); `usesProblems`, `USES_FORM` e `USES_FIX` (AC4, AC5, AC7, conforme D2 e D3); fontes novas no fim de `USES_SOURCES` (`:1043`); asserção nova no laço do AC6 (`:1070-1098`); itens (vii) e (viii) do comentário (`:627-660`) |
| `docs/stories/REL-FIX-030.guardrail-ac22-fecha-escape-na-chave-uses-continuacao-e-falso-positivo.md` | status, tarefas, Dev Agent Record, QA Results, File List, Change Log |
| `docs/qa/gates/REL-FIX-030-*.yml` | gate do `@qa` (criado pelo `@qa`) |

Nada em `.github/`, `web/src/`, `supabase/`, `docs/plano-conclusao-2026-12.md` nem `docs/STATUS.md`.

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1 — Regra do escape.** *Proposta:* **A4** (aspa dupla de abertura em posição de nó, com `\` antes do fecho ou aberta no fim da linha). *Alternativa:* A2 (sem o ramo "aberta"; deixa só V-lead, que é inofensiva, e fica um ramo mais simples). *Motivo:* A4 acusa também uma string de várias linhas, que não existe nos workflows (0 escalar entre aspas duplas), custa uma alternativa na expressão e fecha V-lead e a família Q17. B, B', C, D e E ficam descartadas por reprovar linha de hoje (B: 19; C: 34) ou deixar burla (B', D, E).
- **D2 — Continuação (parte 2).** *Proposta:* **tratar** com a regra (b) (a linha seguinte tem de ser chave ou item). *Alternativa:* só declarar no (viii) (0 código; por decisão escrita do `@po`, como o plano permite). *Motivo:* o risco depende de como o Actions lê `<SHA> @v4`, o que **não foi conferido**; a regra custa cerca de 5 linhas, 0 falso positivo hoje e fecha o único jeito que sobrou de mudar o valor de `uses` com texto legível.
- **D3 — Ação com `uses` no nome (parte 3).** *Proposta:* **tratar** (contar a palavra sem o valor). *Alternativa:* declarar o falso positivo no (viii) e na mensagem. *Motivo:* 3 linhas, sem burla nova (o valor não tem espaço, aspa, `:` nem `#`), e a mensagem de hoje não tem conserto para nome de terceiro.
- **D4 — Fontes e frase (parte 4).** *Proposta:* entrar sem discussão (N16, N17, N18 com o texto desta story; frase no AC6 de R1 e E9). *Motivo:* mata K8, I15, I06 e I16 sem mudar comportamento.
- **D5 — `!!binary` (Q28).** *Proposta:* **declarar** como limite no (viii), junto das outras tags (já está como "tag (`!!binary`)"). *Alternativa:* reprovar `!!binary` e `!!<tag>` em posição de nó (uma regra a mais, a medir contra o `${{ !cancelled() }}`, que a `REL-FIX-026` evitou ler como tag). *Motivo:* fora da linha B-70 (que trata de escape), custa regra nova e a B-71 ainda mexe em `YAML_NODE`; hoje 0 tag nos workflows.
- **D6 — Onde mora o detector de escape.** *Proposta:* função separada `escapeKeyProblems`, tabela e mensagem próprias, depois do bloco da `REL-FIX-026`. *Alternativa:* dentro de `usesProblems` (uma tabela só). *Motivo:* `YAML_NODE` é declarada em `:1123`, depois de `usesProblems` (`:927`); misturar obrigaria montar o `RegExp` por demanda ou mover código da `REL-FIX-026`, que não pode ser editado (AC11).
- **D7 — Estimativa.** *Proposta:* manter **0,15 d** (palpite), registrar o real no Dev Agent Record e, se passar de 0,2 d, avisar. Se D2 e D3 forem "declarar", cai para cerca de 0,1 d.

## Texto proposto para o plano (linha B-70, o que a execução corrige; o resto do texto do plano fica)

Trocar a primeira frase de (1) por: "A chave `uses` escrita com escape em aspas duplas não contém a palavra `uses` e passa sem SHA: `"u\x73es": actions/download-artifact@v4` num passo (F16), `"\x75ses"`, `"\U00000075ses"`, a chave explícita `? "u\` com `ses"` na linha seguinte (E10b, também em fluxo) e a segunda chave escapada escondida no comentário de uma linha que parece a forma única (N09); `"uses"` sem escape já reprova (é o P3 da B-51); o pacote `yaml` 2.9.0 e o PyYAML 6.0.3 leem `uses` na maioria (E10b em fluxo só o `yaml` lê; CR e U+2028 só o PyYAML; `!!binary dXNlcw==` produz a chave sem barra e fica declarada)". Em (2) acrescentar: "a continuação também vale depois de linha em branco (V-blank) e, em fluxo, só dentro de fluxo de várias linhas (N11c); o comentário encerra o escalar". Em (3) acrescentar: "N04 (`uses_x`) e N05 (`uses2`) passam". Em (4) acrescentar: "N16, N17 e N18 já reprovam hoje; as fontes prendem K8, I15 e I06". Depois de "Nenhum workflow usa escape fora de `run:`", acrescentar: "34 linhas com `\` (26 de continuação de shell, 7 `printf`, 1 `sed`), todas em 11 blocos `run: |`; 0 escalar entre aspas duplas; 36 linhas `uses:`, todas seguidas de `with:`". Conserto (1): "aspa dupla de abertura em posição de nó de YAML (a `YAML_NODE` da B-52) com `\` antes do fecho ou aberta no fim da linha reprova em toda linha, sem recorte de `run:` (0 das 34 linhas de hoje; B reprovaria 19, C reprovaria 34)". Conserto (2) e (3): "tratar (decisão D2 e D3 do `@po`): a linha seguinte a `uses:` tem de ser chave ou item; a palavra é contada sem o valor da ação".

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Story criada a partir do item B-70 do plano e dos achados TEST-RF25-04 a 06, em cima do `main` `460f52c` (B-51 e B-52 mescladas). Medidos em cópia `git archive HEAD`: 34 linhas com `\` (26 + 7 + 1, todas em `run: \|`), 36 linhas `uses:` (todas seguidas de `with:`), 0 escalar entre aspas duplas, baseline 256 testes no arquivo e 1610 no `npm test`; 52 variantes contra o teste de hoje e contra o `yaml` 2.9.0 e o PyYAML 6.0.3; regras A2, A4, B, B', C, D e E medidas contra os workflows e as variantes; protótipo das três regras (A4, continuação, contagem sem o valor) coerente com as 62 fontes de hoje e com as fontes novas (FP1 a FP6, C1 a C10, B-run, CC1 a CC4, FP-cmt, N01, U1, N04, G1 a G4: 30 de 30 no grupo esperado). Divergências: `"uses"` já reprova; N16 a N18 já reprovam; V-blank e `!!binary` fora do plano. Status Draft. | `@sm` |
