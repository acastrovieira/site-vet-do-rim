# REL-FIX-030 — Guardrail `AC22` (detector de `uses`): fechar a chave escrita com escape, a continuação do valor e o falso positivo de ação com `uses` no nome (B-70, TEST-RF25-04 a 06)

**Status:** Done (2026-12-07; mesclada pelo PR #98, merge `377fb51`; gate do `@qa` PASS na iteração 1; CI do PR: run `47937677178` (`pull_request`, cabeça `2233c8b`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1807 testes, `src/lib/**` 94.68%, 94.16% e 94.79% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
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

> **Corrigido pelo `@po` (D1):** o protótipo abaixo deixa burla: uma âncora entre a tag e a aspa (`- ! &a "u\x73es": <X>`, lida pelos dois analisadores; a `REL-FIX-026` não lê âncora depois de tag local ou não específica, D6 dela) e o atalho de tag com nome (`!e!str "u\x73es"`, com `%TAG` no começo do arquivo). Vale a regra **A4p** do AC2 (posição de nó, depois zero ou mais propriedades, depois a aspa), que substitui `YAML_AFTER_LOCAL_TAG`.

```ts
// Protótipo medido (s30/a4.mjs; não é a implementação). YAML_NODE é o da REL-FIX-026, só lido; a tag local é nova.
const YAML_AFTER_LOCAL_TAG = String.raw`(?<=^|${YAML_WS})!(?:![^\s,\[\]{}]*|<[^>\s]*>|[^\s,\[\]{}!]*)${YAML_WS}+`
const QUOTED_KEY = new RegExp(`(?:${YAML_NODE}|${YAML_AFTER_LOCAL_TAG})"(?:[^"\\n]*\\\\|[^"\\n]*$)`)
```

Cuidados do protótipo (valem para a A4p do AC2, com `YAML_PROPS` no lugar de `YAML_AFTER_LOCAL_TAG`): (a) **não** reescrever `YAML_AFTER_TAG` (`:1122`, da `REL-FIX-026`; D6 dela deixa de fora a tag local de propósito, por causa de `${{ !cancelled() && … }}`): a tag local entra só **neste** detector e só antes de uma aspa dupla, então `${{ !cancelled() && "x" }}` sem barra passa (C12); com a A4p, `${{ !cancelled() && "a\b" == x }}` reprova (`&&` lido como âncora; FP11, falso positivo aceito, hoje 0); (b) o detector fica **depois** do bloco da `REL-FIX-026` (depois de `:1358`), porque `YAML_NODE` é `const` definida em `:1123` e um uso em nível de módulo acima dela daria `ReferenceError`; (c) função separada (`escapeKeyProblems(file, source)`), tabela própria e mensagem própria; o `usesProblems` fica para as partes (2) e (3).

**Falsos positivos aceitos (falha alto; fixar no autoteste), hoje 0:** aspa dupla de YAML com escape de propósito (`run: "echo a\nb"`, `path: "C:\tmp"`: aqui o YAML lê `\t` como tabulação, então a mensagem ajuda), JSON com `\n` dentro de `run:` depois de `{`, `,` ou `:` colado (`{"a":"b\n"}`), rótulo de `case` que abre a linha com barra (`"a\b") ;;`), `[ "a\n" = x ]` e linha de `run:` que abre com `"` sem fechar (heredoc). O conserto é reescrever a linha. Medidos em `s30/risk.mjs`: `echo "a\nb"`, `echo "a\"b"`, `grep -E "^\s+x"`, `sed -E 's/\s+$//'`, `echo "C:\\tmp"`, `if [ "$x" = "a\\b" ]`, `printf "%s\n" "$a"`, `jq -r ".k"` e a continuação `--mount "…" \` **passam** (a aspa não abre em posição de nó).

**O que continua não lido (declarar no (viii)):** `!!binary` e outra tag que produza a palavra sem barra (Q28; D5 do `@po`: também `!<tag:yaml.org,2002:binary>`, `!!%62inary` e `%TAG` que redefine `!` para `tag:yaml.org,2002:`, com `!binary dXNlcw==`; pendência B-79); chave escrita com escape em arquivo fora de `.github/workflows/*.yml` e `.yaml`; posições de nó que a `REL-FIX-026` já declara não ler (item (ix)); como o GitHub Actions trata uma chave escrita com escape (**não conferido**: a página de referência lida, `docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax`, só mostra `uses: {owner}/{repo}@{ref}` e não trata de escape de YAML; a regra reprova todas, então não depende da resposta).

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

1. **AC1 (vermelho primeiro, TDD).** O `@dev` escreve as tabelas e os testes do AC3 a AC9 contra um esqueleto de `escapeKeyProblems` que **não acusa nada** e com o `usesProblems` de hoje, e registra o vermelho **sem tocar workflow**. Ficam vermelhos (medido pelo `@po` com o detector real de `460f52c`): todas as fontes B e FP de `ESCAPE_SOURCES` (31 B e 11 FP); as B e FP de continuação de `USES_SOURCES` (Q23b, Q23, V-cont-dash, N11c, V-blank, CT1, CT2, FP-cmt, FP-fl), que hoje passam; os controles que hoje reprovam e têm de passar (N01, N02, N03, U1, U2); e os testes novos do AC6 com Q23b e V-blank. Já ficam verdes: os controles C de `ESCAPE_SOURCES` e CC1 a CC5, N04, N05 (passam hoje); G1 a G5, N16, N17 e N18 (reprovam hoje: entram para prender mutantes, não para mudar comportamento; **G2 também reprova hoje**, ao contrário do que o rascunho dizia). Registra também as contagens de antes do AC10.
2. **AC2 (escape, regra A4p, D1 do `@po`).** `escapeKeyProblems(file, source)`: função pura de texto (só `node:*`), uma linha por problema `{ file, line, text }` com `text` aparado a 120 caracteres, **nenhuma linha pulada** (nem comentário, nem corpo de `run:`, nem fluxo), sem recorte de `run:`, sem `YAML_NODE`, `YAML_AFTER_TAG` nem `YAML_NAME` editados (só lidos). Regra única: a linha é problema se, onde um nó de YAML começa (`YAML_NODE`), depois de **zero ou mais propriedades** (tag `!…`, `!<…>` ou âncora `&…`, cada uma seguida de espaço ou tabulação), vem uma `"` e, depois dela, uma `\` antes da próxima `"` ou do fim da linha, **ou** nenhuma outra `"` na linha. Letra a letra (as constantes ficam **depois** de `:1358`, porque `YAML_NODE` e `YAML_NAME` são declaradas em `:1123` e `:1126`):

   ```ts
   const YAML_PROPS = String.raw`(?:(?:!<[^>\s]*>|[!&]${YAML_NAME}*)${YAML_WS}+)*`
   const YAML_QUOTED_ESCAPE = new RegExp(`${YAML_NODE}${YAML_PROPS}"(?:[^"\\n]*\\\\|[^"\\n]*$)`)
   ```

   (Nenhum caractere invisível literal: os de `YAML_NODE` já estão como escape.) `YAML_AFTER_LOCAL_TAG` do protótipo do `@sm` **não** entra.
3. **AC3 (workflows reais, sem edição).** Teste novo `AC22 (REL-FIX-030): nenhuma aspa dupla de YAML com escape nem aberta` aplica `escapeKeyProblems` aos 5 workflows de `.github/workflows` (`workflowFiles`) e `usesProblems` já continua no teste `:950-952` e em `:1045-1047`; os **5 passam sem editar nenhum workflow** (0 problema).
4. **AC4 (continuação, parte 2; D2 do `@po`: tratar).** `usesProblems` acusa a **linha seguinte** a uma linha aprovada (a primeira, depois dela, que não seja vazia nem feita só de espaço e tabulação: `/^[ \t]*$/`) quando essa linha **não** casa `/^ *(?:- )*[A-Za-z0-9_-]+:(?: |$)/`; o problema é a linha da continuação (não a do `uses:`); comentário **não** é pulado; fim de arquivo depois da linha aprovada (só linhas em branco até o fim) é aceito. Uma linha acusada duas vezes (continuação que também tem a palavra) sai uma vez só, na ordem das linhas.
5. **AC5 (falso positivo, parte 3; D3 do `@po`: tratar).** `USES_FORM` passa a capturar o prefixo e o sufixo, sem mudar o que casa: `/^( *(?:- )?uses: )[A-Za-z0-9_.-]+\/[A-Za-z0-9_./-]+(@[0-9a-f]{40}(?: +#.*)?)$/`; a palavra `uses` é contada em `prefixo + sufixo` e a contagem continua `=== 1`. N01, N02, N03, U1 e U2 passam; o comentário com a palavra continua reprovando (G1, E9, E9b); um valor com espaço continua reprovando (G5, E2, E7).
6. **AC6 (fontes de reforço e mensagem).** `N16`, `N17` e `N18` (texto da tabela de fontes) entram no grupo B de `USES_SOURCES`. No laço do teste do AC6 (`:1070-1098`): (a) `R1` ganha a asserção `message.includes('nessa linha a palavra "uses" aparece uma vez só')`; (b) `E9` entra no laço, com a mesma asserção, a de `Conserto: escreva` e a de `abra uma story que crie a exceção`; (c) `Q23b` e `V-blank` entram no laço com a linha acusada exata (`CI_LINES + 3` e `CI_LINES + 4`: a da continuação), conferindo que a linha do `uses:` (`CI_LINES + 2`) **não** aparece na mensagem (mata M13). As asserções de hoje não mudam; o `at` de `R1` continua 1.
7. **AC7 (mensagem).** Para o escape e para a continuação, a falha diz **arquivo, linha (a partir de 1) e conserto**, uma linha por problema e depois o conserto, e **nada do workflow além disso** (mesmo molde de `assertUsesForm`, `:942-948`; texto novo do conserto abaixo). O conserto do escape começa por `Conserto: escreva` e termina com `abra uma story que crie a exceção`. Dois testes novos da mensagem do escape (`assertEscapeKeys`, no molde do AC6 da `REL-FIX-025`): `F16` (linha acusada `CI_LINES + 1`) e `E10b` (linha acusada `CI_LINES + 2`, a do `? "u\`; as linhas 1, 3 e 4 da fonte **não** aparecem), cada um conferindo arquivo e linha, a linha aparada, `Conserto: escreva`, `abra uma story que crie a exceção` e a ausência de `actions/checkout@`.
8. **AC8 (comentário de limites).** Item (viii) (`:644-660`): trocar a frase "NÃO é lido: a chave escrita com escape em aspas duplas (…), que não contém a palavra (resíduo declarado, proposta B-70 do plano)" pela regra nova (A4p: aspa dupla de abertura em posição de nó, depois de zero ou mais tags e âncoras, com `\` antes do fecho ou sem fechar na linha, reprova em toda linha, inclusive comentário e `run:`; falsos positivos aceitos: FP1 a FP11); declarar a continuação (tratada: a linha seguinte não vazia tem de ser chave ou item; comentário logo depois de `uses:` e fluxo de várias linhas que fecha `}` na linha seguinte reprovam, FP-cmt e FP-fl) e a ação com `uses` no nome (tratada: a palavra é contada sem o valor). Manter como **NÃO lido**, com a frase "produz a chave sem a palavra e sem barra": tag `!!binary` (`!!binary dXNlcw==`), também `!<tag:yaml.org,2002:binary>`, `!!%62inary` e `%TAG` que redefine `!` (D5; o pacote `yaml` 2.9.0 dá a chave `uses` no objeto; o PyYAML, a chave em bytes; o GitHub Actions não conferido; pendência B-79 do plano). Item (vii) (`:639-643`): a frase "só a chave escrita com escape em aspas duplas escapa (limite (viii))" passa a dizer que a chave escrita com escape **reprova** no detector de escape (REL-FIX-030) e que só a chave fabricada por tag (`!!binary`) não é lida. Cabeçalho `Limites declarados` (`:602`) sem mudança.
9. **AC9 (autoteste do detector).** Tabela `ESCAPE_SOURCES` (grupos B, FP, C) e as fontes novas de `USES_SOURCES`, texto exato abaixo, no molde do `withUsesSource` (o `ci.yml` real **mais** as linhas da fonte no fim, em memória; `ci.yml` nunca é editado). Em cada B e FP: ao menos uma linha acusada e **todas** as acusadas dentro do intervalo da fonte; em cada C: nenhuma acusada. Cada fonte tem a coluna "hoje" medida (abaixo).
10. **AC10 (contagens só crescem).** Antes (medido pelo `@sm` e pelo `@po`): `ci-workflows.test.ts` **256 testes**; `USES_SOURCES` **62 fontes** (50 B, 5 FP, 7 C); `YAML_REF_SOURCES` **110**; `npm test` **1610**. Depois, se feito como está aqui: `USES_SOURCES` **91** (62 + 29), `ESCAPE_SOURCES` **55**, `YAML_REF_SOURCES` **110**, e o arquivo com **346** testes (256 + 29 + 55 fontes + 1 do AC3 + 2 do AC7 de escape + 3 do laço do AC6); se o `@dev` agrupar diferente, registra o número e o motivo, e cada contagem continua **>=** a de antes. Nenhum teste, fonte ou asserção existente é apagado.
11. **AC11 (testes da `REL-FIX-025` e da `REL-FIX-026` sem afrouxar).** Pode, e só isto: **acrescentar** linhas ao fim de `USES_SOURCES`; mudar `USES_FORM` (só os dois grupos de captura do AC5, sem mudar o que casa) e `usesProblems` (só a contagem em `prefixo + sufixo` do AC5 e a olhada na linha seguinte do AC4); acrescentar frases **depois** do texto de hoje em `USES_FIX`, sem mudar nenhuma letra do texto de hoje; no laço do AC6, acrescentar `E9`, `Q23b` e `V-blank` à lista, a asserção da frase "uma vez só" (R1 e E9) e o cálculo da linha esperada de `Q23b` e `V-blank` (o `at` de R1 fica 1, o dos outros fica 0); atualizar os comentários logo acima de `USES_FORM` e de `usesProblems` e os itens (vii) e (viii). **Não pode:** apagar ou editar uma fonte existente (id, grupo, coluna "regex de hoje", linhas); trocar `reprova` por `passa`; tirar ou mudar uma asserção do AC6; tocar `:85-92`; tocar qualquer constante, função, tabela, teste ou comentário da `REL-FIX-026` (`:1100-1358` e o item (ix)); tirar a contagem `=== 1` (só muda **onde** conta).
12. **AC12 (`guardrails-sem-import`).** Nenhum import novo; `guardrails-sem-import.test.ts` verde; nada de `yaml` nem de PyYAML no teste.
13. **AC13 (gate de saída).** Da raiz: `npm run lint`, `npm run typecheck` e `npm test` verdes.
14. **AC14 (escopo).** `git diff --name-only` contra o `main`: só `web/tests/unit/guardrails/ci-workflows.test.ts` e os `docs/` desta story e do gate. **Nada em `.github/`**, `web/src/`, `supabase/`, nem `docs/plano-conclusao-2026-12.md` e `docs/STATUS.md` (o orquestrador atualiza o plano e o gate da `REL-FIX-016` no fecho).
15. **AC15 (CI e fecho).** CI do PR verde nos 9 checks obrigatórios (`REQUIRED_CHECKS`, `:18-28`); o orquestrador registra no Change Log o run do PR e o do `main` e atualiza a linha B-70 (texto abaixo).

### Textos propostos das mensagens (o `@dev` ajusta a redação, mantendo os trechos entre aspas)

- Escape: `aspa dupla de YAML com barra invertida ou aberta sem fechar na linha (AC22, REL-FIX-030). Uma chave escrita assim pode virar "uses" sem conter a palavra (por exemplo "u\x73es", ou ? "u\ com ses" na linha seguinte), e o detector de uses não a vê. Conserto: escreva o trecho sem aspas duplas e sem barra invertida, como o resto do arquivo; se a linha é só texto (run:, name:, comentário), reescreva para que a aspa dupla não venha logo depois de ": ", "- ", "? ", "[", "{", ",", de tag ("!x ") ou de âncora ("&a ") nem no começo da linha, ou use aspas simples. Nenhuma linha é pulada, nem comentário. Para usar aspas duplas com escape de propósito, abra uma story que crie a exceção.`
- Continuação (acrescentar ao fim de `USES_FIX`, depois das frases de hoje): `Depois de uma linha "uses:" aprovada, a próxima linha que não seja em branco tem de ser outra chave ("nome:") ou outro item ("- nome:"); texto na linha seguinte, inclusive comentário, junta-se ao valor e reprova. Na linha aprovada, o nome da ação não conta para a palavra "uses".` (O texto de hoje de `USES_FIX` não muda em nenhuma letra; as duas frases entram depois de "abra uma story que crie a exceção.".)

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
| FP7 | FP | `        run: "echo \"x\""` (uma linha, aspas duplas de YAML com `\"`) | passa |
| FP8 | FP | `        if: "contains(x, '\\')"` | passa |
| FP9 | FP | `      - name: "a \"b\""` | passa |
| FP10 | FP | `      - name: "a` / `          b"` (valor entre aspas que continua na linha seguinte, sem barra: a 1ª linha reprova) | passa |
| FP11 | FP | `        if: ${{ !cancelled() && "a\b" == x }}` (`&&` lido como âncora antes da aspa; novo com a A4p) | passa |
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
| C11 | C | `      - name: "Build"` / `        run: echo ok` (aspas duplas que fecham, sem barra) | passa |
| C12 | C | `        if: ${{ !cancelled() && "x" == y }}` (sem barra) | passa |
| C13 | C | `        run: echo "a\nb"` (a aspa não abre em posição de nó) | passa |
| B-run | B | `        run: \|` / `          x` / `          "u\x73es": <X>` | passa |
| PB1 | B | `      - ! &a "u\x73es": <X>` (tag não específica e âncora antes da aspa; a `REL-FIX-026` não lê essa âncora, D6 dela) | passa |
| PB2 | B | `      - !x &a "u\x73es": <X>` (tag local e âncora) | passa |
| PB3 | B | `      - { name: X, ! &a "u\x73es": <X> }` (PB1 em fluxo) | passa |
| PB4 | B | `      - ! "u\x73es": <X>` (tag não específica) | passa |
| PB5 | B | `      - !<tag:yaml.org,2002:str> "u\x73es": <X>` (tag literal) | passa |
| PB6 | B | `      # nota\u0085      - "u\x73es": <X>` (um elemento; U+0085 como escape) | passa |
| PB7 | B | `      # nota\u2029      - "u\x73es": <X>` (um elemento; U+2029 como escape) | passa |
| PB8 | B | `      - {?"u\x73es": <X>}` (`?` colado em fluxo) | passa |
| PB9 | B | `      - { name: "a` / `          run: \|", if: true }` / `      - "u\x73es": <X>` (cabeçalho `run: \|` falso dentro de aspas, FH2) | passa |
| PB10 | B | `        !e!str "u\x73es": <X>` (atalho de tag com nome; vale com `%TAG !e! tag:yaml.org,2002:` no começo do arquivo, medido em documento próprio) | passa |

C8 mata o mutante "barra em qualquer lugar depois da aspa" (A3: `[^\n]*` no lugar de `[^"\n]*`), que reprova C8 e passa nos 5 workflows de hoje; C7 e C5 matam variantes que contam a aspa de fechamento.

**Fontes novas de `USES_SOURCES`** (no fim da tabela, nesta ordem; a 3ª posição da tupla, "regex de hoje", é a do `AC22` antigo `:85-92`, medida pelo `@po` e copiada na coluna "Regex antiga"; a coluna "Hoje" é o `usesProblems` de `460f52c`, medida com o detector real):

| Id | Grupo | Linhas | Regex antiga | Hoje (`usesProblems`) | Parte |
|---|---|---|---|---|---|
| Q23b | B | `      - name: X` / `        uses: <OK>` / `          @v4` | passa | passa | (2) |
| Q23 | B | `      - name: X` / `        uses: <OK>` / `          x` | passa | passa | (2) |
| V-cont-dash | B | `      - uses: <OK>` / `          @v4` | passa | passa | (2) |
| N11c | B | `      - { name: X,` / `          uses: <OK>` / `          @v4 }` | passa | passa | (2) |
| V-blank | B | `      - name: X` / `        uses: <OK>` / `` (vazia) / `          @v4` | passa | passa | (2) |
| CT1 | B | `      - name: X` / `        uses: <OK>` / `          - v4` (continuação que começa por `- `) | passa | passa | (2) |
| CT2 | B | `      - name: X` / `        uses: <OK>` / `          a:b` (parece chave, sem espaço depois dos dois-pontos) | passa | passa | (2) |
| FP-cmt | FP | `      - name: X` / `        uses: <OK>` / `        # nota` / `        with:` | passa | passa | (2) |
| FP-fl | FP | `      - { name: X,` / `          uses: <OK>` / `        }` (fluxo de várias linhas que fecha na linha seguinte) | passa | passa | (2) |
| CC1 | C | `      - name: X` / `        uses: <OK>` / `        with:` | passa | passa | (2) |
| CC2 | C | `      - name: X` / `        uses: <OK>` / `` (vazia) / `        with:` | passa | passa | (2) |
| CC3 | C | `      - uses: <OK>` / `      - name: Y` | passa | passa | (2) |
| CC4 | C | `      - uses: <OK> # v4.3.0` (última linha do arquivo) | passa | passa | (2) |
| CC5 | C | `      - name: X` / `        uses: <OK>` / `\t` (só uma tabulação) / `        with:` | passa | passa | (2) |
| N01 | C | `      - name: X` / `        uses: octo/uses-x@<SHA>` | passa | **reprova** | (3) |
| N02 | C | `      - name: X` / `        uses: octo/x.uses@<SHA>` | passa | **reprova** | (3) |
| N03 | C | `      - name: X` / `        uses: octo/repo/uses@<SHA>` | passa | **reprova** | (3) |
| U1 | C | `      - name: X` / `        uses: uses/repo@<SHA>` (o `V-uses-dono` do levantamento) | passa | **reprova** | (3) |
| U2 | C | `      - name: X` / `        uses: uses/uses@<SHA>` | passa | **reprova** | (3) |
| N04 | C | `      - name: X` / `        uses: octo/uses_x@<SHA>` | passa | passa | (3) |
| N05 | C | `      - name: X` / `        uses: octo/uses2@<SHA>` | passa | passa | (3) |
| G1 | B | `      - name: X` / `        uses: octo/uses-x@<SHA> # uses` | passa | reprova | (3) |
| G2 | B | `      - { name: X, uses: octo/uses-x@<SHA> }` | passa | reprova (o rascunho dizia "passa") | (3) |
| G3 | B | `      - name: X` / `        uses: octo/uses-x@v4` | morre | reprova | (3) |
| G4 | B | `      - name: X` / `        uses: "octo/uses-x@<SHA>"` | morre | reprova | (3) |
| G5 | B | `      - name: X` / `        uses: octo/x uses/y@<SHA>` (valor com espaço) | morre | reprova | (3) |
| N16 | B | `      - uses: <OK>\r          @v4` (um elemento; `\r` como escape) | passa | reprova | (4) |
| N17 | B | `      - { name: "Extra` / `          uses: <OK> # ", uses: <X>, env: { A: uses } }` | passa | reprova | (4) |
| N18 | B | `      - { name: "Extra` / `# ", uses: <X> }` | passa | reprova | (4) |

(`<SHA>` = a constante `SHA` do teste, `:955`. As linhas CC1 a CC5, FP-cmt e FP-fl moram no fim do `ci.yml` em memória: a "próxima linha" de CC4 é o fim do arquivo. `\t` e `\r` são escapes do TypeScript, nunca o caractere.)

## Mutantes que o `@dev` e o `@qa` devem matar (um por vez, em cópia; lista fechada, refeita pelo `@po`)

Ensaiados pelo `@po` em memória sobre as regras decididas (A4p, continuação e contagem sem o valor), com as fontes da tabela acima e as 62 de hoje; os 5 workflows reais dão 0 problema em todos os mutantes (`po-b70/mutantes-saida.txt`).

| Id | Mutação | Fonte que a mata (medida) |
|---|---|---|
| M1 | sem `YAML_PROPS` (aspa só logo depois de `YAML_NODE`) | V-ltag, PB1, PB2, PB3, PB4, PB10 |
| M1b | propriedades só de tag (sem `&`) | PB1, PB2, PB3 |
| M1c | uma propriedade no máximo (`?` no lugar de `*`) | PB1, PB2, PB3 |
| M2 | só `\x`, `\u`, `\U` (alternativa D) | E10b, E10b-fl, V-q2 (e os FP) |
| M3 | só barra no fim da linha | F16, Q02, V-fl1 (e outras) |
| M4 | sem o ramo "aspa aberta no fim da linha" (A2) | V-lead, FP6, FP10 |
| M5 | `[^"\n]*` vira `[^\n]*` (barra em qualquer lugar depois da aspa) | C6, C8 |
| M6 | só `: ` como posição | F16 (`- `), V-fl1 (`{`), V-colon (`,`), V-mix (começo da linha) |
| M8 | o detector de escape pula linha de comentário | V-cr, V-2028, PB6, PB7 |
| M9 | o detector de escape pula o corpo de `run: \|` (recorte por recuo) | B-run, FP2 a FP6 |
| M10 | continuação: não pula linha em branco | CC2, CC5 (e outros C) |
| M11 | continuação: pula também linha de comentário | FP-cmt |
| M12 | continuação: só recuo maior que a chave (alternativa c) | N11c, FP-cmt, FP-fl |
| M13 | continuação: acusa a linha do `uses:` em vez da seguinte | teste do AC6 com Q23b e V-blank (linha exata); as tabelas sozinhas **não** o matam |
| M14 | continuação: lê além do fim do arquivo (índice fora) | CC4 (e os C de uma linha no fim) |
| M16 | valor aceita espaço | G5, E2 |
| M17 | K8 (flag `m` em `USES_FORM`) | N16, R3 |
| M18 | I15 (`=== 1` vira `!== 2`) | N17 |
| M19 | I06 (pular comentário só na coluna 0) | N18 |
| M20 | I16 (mensagem sem "uma vez só") | asserção nova do AC6 em R1 e E9 |
| M21 | continuação: chave sem exigir espaço ou fim depois dos dois-pontos | CT2 |
| M22 | continuação: linha em branco só com espaço (sem tabulação) | CC5 |

**Equivalente declarado (o `@qa` registra, não precisa matar):** M15, "contar só no sufixo e exigir zero". O prefixo da forma (`uses: ` com recuo e traço opcional) tem a palavra exatamente uma vez, então "prefixo + sufixo `=== 1`" e "sufixo `=== 0`" são a mesma condição. **Fora da lista:** M7 do rascunho (`YAML_NODE` sem U+2028 ou sem CR) muda uma constante da `REL-FIX-026`, que esta story não edita; com U+2028 fora, `V-2028` ainda reprova, porque o `\s` da posição depois de `- ` já cobre U+2028.

## Tarefas

- [x] 1. `@po` valida a story e decide D1 a D7 (2026-12-07; GO 8/10).
- [x] 2. `@dev` (TDD, AC1): registrar as contagens de antes (AC10); escrever `ESCAPE_SOURCES`, as fontes novas de `USES_SOURCES` e os testes do AC3, AC6 e AC9 contra o esqueleto que não acusa nada; rodar e registrar o vermelho **sem tocar workflow**.
- [x] 3. `@dev`: implementar `escapeKeyProblems` e a mensagem (AC2, AC7), depois do bloco da `REL-FIX-026`; teste sobre os workflows reais (AC3).
- [x] 4. `@dev`: mudar `usesProblems` (AC4, AC5) e `USES_FIX` (AC7) conforme D2 e D3.
- [x] 5. `@dev`: comentário de limites (AC8); lint, typecheck e test (AC13); `git diff --name-only` (AC14); contagens de depois (AC10).
- [ ] 6. `@qa`: camada A (as 52 variantes do `@sm` e os casos do ataque do `@po`, `po-b70/bin/attack.ts` e `attack2.ts`, em cópia dos 5 workflows, com os dois analisadores), mutantes da lista fechada (M1 a M22, M15 equivalente), gate em `docs/qa/gates/REL-FIX-030-*.yml`.
- [ ] 7. Orquestrador: PR, CI, fecho no plano e no gate da `REL-FIX-016` (AC15).

## Riscos

- **RISK-B70-01, falso positivo em `run:` com `\n`, `\"`, `\\`, continuação de shell e regex.** Medido (`s30/risk.mjs`): `echo "a\nb"`, `echo "a\"b"`, `grep -E "^\s+x"`, `sed -E 's/\s+$//'`, `echo "C:\\tmp"`, `if [ "$x" = "a\\b" ]`, `printf "%s\n" "$a"`, `jq -r ".k"` e `--mount "…" \` **passam**, porque a aspa não abre em posição de nó de YAML. Reprovam (fixados como FP1 a FP6): `run: "echo a\nb"`, `[ "a\n" = x ]`, JSON `{"a":"b\n"}` no começo de uma linha de `run:` ou depois de `,`/`:` colado, `"a\b") ;;` e linha que abre com `"` sem fechar. Hoje: 0 nos 5 workflows. O `@dev` não "afrouxa" a regra para encaixar um deles: reescreve o `run:`.
- **RISK-B70-02, `with:` com caminho de Windows.** `path: C:\tmp` (sem aspas) **passa** (YAML e regra); `path: "C:\tmp"` reprova (FP2), e aí o YAML leria `\t` como tabulação, o que é erro real. Hoje 0.
- **RISK-B70-03, dependência de `YAML_NODE`.** A regra herda as posições da `REL-FIX-026` e os limites do item (ix) dela. Se a B-71 mudar `YAML_NODE`, `ESCAPE_SOURCES` roda de novo como regressão; o `@dev` não copia `YAML_NODE`.
- **RISK-B70-04, ordem das constantes.** O detector fica depois de `:1358`. Um `RegExp` montado em nível de módulo acima de `:1123` lê `YAML_NODE` ainda não inicializada (`ReferenceError`). Os testes só chamam o detector depois do módulo carregado, mas a montagem do `RegExp` é de módulo.
- **RISK-B70-05, falso positivo da continuação em comentário.** Um comentário logo depois de um `uses:` reprova (FP-cmt). Hoje 0 (36 de 36 seguidas por `with:`). A alternativa de pular comentário é a burla da lição 1.
- **RISK-B70-07, falso positivo novo da A4p (D1).** As propriedades antes da aspa fazem `&&` contar como âncora: `if: ${{ !cancelled() && "a\b" == x }}` reprova (FP11). Hoje 0 (nenhum `"` com barra nas expressões dos workflows). O conserto é tirar a barra ou usar aspas simples na expressão.
- **RISK-B70-08, continuação em fluxo de várias linhas.** `uses: <OK>` numa linha própria dentro de `{ … }` seguido de `}` sozinho reprova (FP-fl). Hoje 0 (nenhum passo em fluxo).
- **RISK-B70-06, o GitHub pode aceitar ou recusar formas que a regra recusa.** A regra reprova todas; o risco é só de recusar o que seria legítimo (hoje, nada).

## Fora de escopo

- **B-71:** chave repetida no mesmo mapa e as fontes `- *z` / `- &z` (`docs/plano-conclusao-2026-12.md:129`). Não tocar `yamlRefProblems` nem `YAML_NODE`.
- `!!binary` e outras tags que fabricam a chave sem barra (D5 do `@po`: declarado no (viii); pendência B-79).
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

## Decisões abertas para o `@po` (propostas do `@sm`; decididas em "Decisões do `@po`", que prevalecem)

- **D1 — Regra do escape.** *Proposta:* **A4** (aspa dupla de abertura em posição de nó, com `\` antes do fecho ou aberta no fim da linha). *Alternativa:* A2 (sem o ramo "aberta"; deixa só V-lead, que é inofensiva, e fica um ramo mais simples). *Motivo:* A4 acusa também uma string de várias linhas, que não existe nos workflows (0 escalar entre aspas duplas), custa uma alternativa na expressão e fecha V-lead e a família Q17. B, B', C, D e E ficam descartadas por reprovar linha de hoje (B: 19; C: 34) ou deixar burla (B', D, E).
- **D2 — Continuação (parte 2).** *Proposta:* **tratar** com a regra (b) (a linha seguinte tem de ser chave ou item). *Alternativa:* só declarar no (viii) (0 código; por decisão escrita do `@po`, como o plano permite). *Motivo:* o risco depende de como o Actions lê `<SHA> @v4`, o que **não foi conferido**; a regra custa cerca de 5 linhas, 0 falso positivo hoje e fecha o único jeito que sobrou de mudar o valor de `uses` com texto legível.
- **D3 — Ação com `uses` no nome (parte 3).** *Proposta:* **tratar** (contar a palavra sem o valor). *Alternativa:* declarar o falso positivo no (viii) e na mensagem. *Motivo:* 3 linhas, sem burla nova (o valor não tem espaço, aspa, `:` nem `#`), e a mensagem de hoje não tem conserto para nome de terceiro.
- **D4 — Fontes e frase (parte 4).** *Proposta:* entrar sem discussão (N16, N17, N18 com o texto desta story; frase no AC6 de R1 e E9). *Motivo:* mata K8, I15, I06 e I16 sem mudar comportamento.
- **D5 — `!!binary` (Q28).** *Proposta:* **declarar** como limite no (viii), junto das outras tags (já está como "tag (`!!binary`)"). *Alternativa:* reprovar `!!binary` e `!!<tag>` em posição de nó (uma regra a mais, a medir contra o `${{ !cancelled() }}`, que a `REL-FIX-026` evitou ler como tag). *Motivo:* fora da linha B-70 (que trata de escape), custa regra nova e a B-71 ainda mexe em `YAML_NODE`; hoje 0 tag nos workflows.
- **D6 — Onde mora o detector de escape.** *Proposta:* função separada `escapeKeyProblems`, tabela e mensagem próprias, depois do bloco da `REL-FIX-026`. *Alternativa:* dentro de `usesProblems` (uma tabela só). *Motivo:* `YAML_NODE` é declarada em `:1123`, depois de `usesProblems` (`:927`); misturar obrigaria montar o `RegExp` por demanda ou mover código da `REL-FIX-026`, que não pode ser editado (AC11).
- **D7 — Estimativa.** *Proposta:* manter **0,15 d** (palpite), registrar o real no Dev Agent Record e, se passar de 0,2 d, avisar. Se D2 e D3 forem "declarar", cai para cerca de 0,1 d.

## Rascunho do `@sm` para o plano (substituído por "Texto proposto para o plano", do `@po`, mais abaixo)

Trocar a primeira frase de (1) por: "A chave `uses` escrita com escape em aspas duplas não contém a palavra `uses` e passa sem SHA: `"u\x73es": actions/download-artifact@v4` num passo (F16), `"\x75ses"`, `"\U00000075ses"`, a chave explícita `? "u\` com `ses"` na linha seguinte (E10b, também em fluxo) e a segunda chave escapada escondida no comentário de uma linha que parece a forma única (N09); `"uses"` sem escape já reprova (é o P3 da B-51); o pacote `yaml` 2.9.0 e o PyYAML 6.0.3 leem `uses` na maioria (E10b em fluxo só o `yaml` lê; CR e U+2028 só o PyYAML; `!!binary dXNlcw==` produz a chave sem barra e fica declarada)". Em (2) acrescentar: "a continuação também vale depois de linha em branco (V-blank) e, em fluxo, só dentro de fluxo de várias linhas (N11c); o comentário encerra o escalar". Em (3) acrescentar: "N04 (`uses_x`) e N05 (`uses2`) passam". Em (4) acrescentar: "N16, N17 e N18 já reprovam hoje; as fontes prendem K8, I15 e I06". Depois de "Nenhum workflow usa escape fora de `run:`", acrescentar: "34 linhas com `\` (26 de continuação de shell, 7 `printf`, 1 `sed`), todas em 11 blocos `run: |`; 0 escalar entre aspas duplas; 36 linhas `uses:`, todas seguidas de `with:`". Conserto (1): "aspa dupla de abertura em posição de nó de YAML (a `YAML_NODE` da B-52) com `\` antes do fecho ou aberta no fim da linha reprova em toda linha, sem recorte de `run:` (0 das 34 linhas de hoje; B reprovaria 19, C reprovaria 34)". Conserto (2) e (3): "tratar (decisão D2 e D3 do `@po`): a linha seguinte a `uses:` tem de ser chave ou item; a palavra é contada sem o valor da ação".

## Validação do `@po`

Pax (`@po`), 2026-12-07, na cabeça `65d7a2a` do worktree `local/b70` (o `main` atual, `07fd286`, não muda `web/tests/unit/guardrails/ci-workflows.test.ts` nem `.github/`: conferido com `git diff --name-only 460f52c 07fd286`, e a linha B-70 do plano é a mesma). Evidências fora do repositório, em `/tmp/claude-0/s/414586641564/scratchpad/po-b70/`: cópia `tree/` (`git archive HEAD`; no fim, `diff -r` de `.github/` contra o worktree: igual); `bin/extract.mjs` (copia do arquivo de teste **real** `usesProblems`, `USES_FORM`, `yamlRefProblems` e as constantes `YAML_*` para `bin/det.ts`, sem reescrever); `bin/proposed.ts` (A4 do `@sm` letra a letra, A4p decidida, continuação e contagem sem o valor); `bin/run.ts`, `bin/pyread.py` (o que o `yaml` 2.9.0 e o PyYAML 6.0.3 leem; só nos meus scripts); `bin/attack.ts` e `bin/attack2.ts` com as saídas `attack-saida.jsonl` e `attack2-saida.jsonl`; `bin/story-fontes.ts`, `bin/fontes.ts` e `fontes-saida.txt` (as fontes desta story e as 62 de hoje); `bin/mutantes.ts` e `mutantes-saida.txt`; `bin/real-run.ts` e `real-run-saida.txt` (o arquivo de guardrails inteiro com a fonte no fim do `ci.yml` da cópia, restaurado no `finally`); `bin/runblk.mjs`, `bin/bin5.mjs`, `bin/bin6.mjs`, `bin/antiga.ts`. Node 22.23.5. A árvore do worktree não foi tocada fora deste arquivo.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Comentário |
|---|---|---|---|
| 1 | Título claro | 1 | Diz o quê (escape, continuação, falso positivo), onde (`AC22`) e a origem (B-70, TEST-RF25-04 a 06). |
| 2 | Descrição completa | 1 | Problema em linguagem simples e no código, com linhas conferidas; levantamento e reprodução por execução. |
| 3 | ACs testáveis | 0,5 | Testáveis e com texto exato, mas o desenho central (A4) deixava uma burla lida pelos dois analisadores (âncora entre a tag e a aspa) e o AC4 e o AC5 eram condicionais; corrigido (D1 a D3, AC2, AC4, AC5). |
| 4 | Escopo (dentro e fora) | 1 | Só o arquivo de teste; B-71 fora; `!!binary` fora com decisão. |
| 5 | Dependências | 1 | B-51 e B-52 no `main`; constantes da B-52 só lidas; ordem das constantes (RISK-B70-04). |
| 6 | Estimativa | 1 | 0,15 d, a do plano, declarada como palpite. |
| 7 | Valor | 1 | Fecha a última grafia legível da chave e o falso positivo, baixo custo, 0 falso positivo hoje. |
| 8 | Riscos | 0,5 | Bem levantados, mas sem o risco de burla por propriedade antes da aspa nem o falso positivo de fluxo da continuação; acrescentados (RISK-B70-07 e 08). |
| 9 | Critério de pronto | 0,5 | Contagens e mutantes presentes, mas a lista de mutantes tinha matadores errados (M8 por N09, M10 por V-blank, M15 por G2: nenhum deles mata), M13 sem matador real e a coluna "hoje" de G2 errada; refeitos por execução. |
| 10 | Alinhamento com o plano | 1 | Divergências 1 a 7 conferidas e corretas; texto do plano ajustado abaixo. |
| | **Total** | **8/10** | **GO** |

### Conferido por execução (afirmações centrais do `@sm`)

- **34 linhas com `\`:** `ci.yml` 17 (`:270`, `:279-282`, `:285-288`, `:291-295`, `:491`, `:544`, `:615`), `deploy-edge-function.yml` 11 (`:61`, `:91-94`, `:96-100`, `:161`), `schema-drift.yml` 1 (`:56`), `staging.yml` 1 (`:48`), `supabase-keep-alive.yml` 4 (`:41-42`, `:70-71`); 26 com `\` no fim da linha. O `yaml` 2.9.0 põe as 34 dentro de 11 escalares `BLOCK_LITERAL` de chave `run`; 0 escalar `QUOTE_DOUBLE` nos 5 arquivos (`runblk.mjs`). Não conferi letra a letra a divisão 7 `printf` + 1 `sed` das 8 do meio.
- **36 linhas `uses:`**, `grep -ciw uses` = 36 (27, 4, 2, 3, 0); a linha seguinte de todas é `with:` (36 de 36).
- **Linha de base:** arquivo de guardrails **256/256** na cópia.
- **F16, E10b e N09 passam hoje:** com a fonte no fim do `ci.yml` da cópia, o arquivo inteiro dá 256/256 nas três; os dois analisadores leem `uses = actions/download-artifact@v4` (`real-run-saida.txt`, `attack-saida.jsonl`). Também passam hoje: Q23b, V-blank, N11c (continuação), PB1 e PB3 (burlas novas, abaixo).
- **N01, N02, N03 e U1 reprovam hoje** (falso positivo: os dois analisadores leem uma ação normal fixada por SHA); **N16, N17 e N18 já reprovam** (192/256 com a fonte no fim do `ci.yml`, porque todas as fontes do autoteste herdam a linha). **G2 também reprova hoje** (a forma em fluxo não é a forma única); a story dizia "passa".
- **Protótipo A4 do `@sm`:** 0 problema nos 5 workflows; decide as 21 fontes B do rascunho, FP1 a FP6 e C1 a C10 como a tabela dizia. A regra decidida (A4p) também dá 0 nos 5 workflows e decide as **55** fontes de `ESCAPE_SOURCES` como a tabela diz. A continuação e a contagem sem o valor: 0 nos 5 workflows; as **62** fontes de hoje ficam no mesmo grupo (50 B e 5 FP reprovam, 7 C passam, todas as linhas acusadas dentro da fonte) e as **29** fontes novas, também (`fontes-saida.txt`).

### Ataque ao desenho, antes de aprovar

Cada caso foi acrescentado ao fim do `ci.yml` da cópia, em memória, e lido pelo `yaml` 2.9.0 (`parseDocument`) e pelo PyYAML 6.0.3 (`safe_load`). "Burla" = um analisador lê uma chave `uses` com valor que não é `<dono>/<repo>@<40 hex>`, e nem as regras de hoje (`usesProblems`, `yamlRefProblems`) nem a regra proposta acusam.

**Burlas reais na A4 do `@sm` (fechadas pela A4p, D1):**

1. **Propriedade entre a tag e a aspa.** `      - ! &a "u\x73es": <X>` (PB1): os dois analisadores leem `uses = <X>`; passa hoje (a `REL-FIX-026` não lê âncora depois de tag local ou não específica, D6 dela) e passa na A4 (a aspa vem depois de `&a `, que não é posição de nó nem tag). Variantes: `!x &a` (PB2, só o `yaml` lê; o PyYAML recusa a tag local), em fluxo (PB3, os dois leem), em bloco sem traço e como chave explícita `? ! &a "…"` (os dois leem). `&a !!str "…"`, `!!str &a "…"` e `&a "…"` sozinho já reprovam na `REL-FIX-026` (a âncora fica em posição de nó).
2. **Atalho de tag com nome.** Com `%TAG !e! tag:yaml.org,2002:` no começo do documento, `!e!str "u\x73es": <X>` é lido como `uses` pelos dois analisadores (documento próprio, `bin5.mjs`); a tag local da A4 exclui `!` do nome e não casa (PB10).

**Fecho (A4p):** depois da posição de nó, aceitar zero ou mais propriedades (`!…`, `!<…>` ou `&…`, cada uma seguida de espaço ou tabulação), com o mesmo nome de caractere da `REL-FIX-026` (`YAML_NAME`). É uma classe a mais no lugar da `YAML_AFTER_LOCAL_TAG`, sem lista de exceções. Custo novo: `${{ !cancelled() && "a\b" == x }}` reprova (FP11; hoje 0).

**Casos que conferi e que a A4p cobre, ou que não fabricam `uses`:**

| Grupo | Casos | Resultado |
|---|---|---|
| Aspas simples | `'u''ses'` (chave `u'ses`), `'u` / `ses'` em duas linhas (chave `u ses`) | não fabricam `uses`; passam (C1) |
| Chave explícita em várias linhas | `? u` / `ses` (plano: `u ses`); `? "u\` / `ses"` (E10b); `? "` / `\x75ses"` (chave ` uses`, V-lead) | plano é inofensivo; os de aspas reprovam |
| Escalar em bloco como chave | `? \|-` / `uses` | já reprova pela palavra; `? >-` / `u` / `ses` dá `u ses` |
| Tags | `!!str`, `!<tag:yaml.org,2002:str>`, `!x`, `!` (não específica) antes de `"u\x73es"` | reprovam (V-tag, PB5, V-ltag, PB4); `!"u\x73es"` colado é erro nos dois |
| Âncora antes da chave | `&a "u\x73es"` | já reprova na `REL-FIX-026`; reprova também na A4p |
| Aspa depois de `- `, `- - `, `{`, `,`, `[`, `{?` colado | V-fl1, V-fl2, V-colon, PB8, `- - "…"`, `[ "…": x ]` | reprovam |
| Barra de continuação dentro da aspa | `"u\` / `\ses"` (erro nos dois), `"u\` / `ses"` (E10b) | reprovam |
| `\N`, `\_`, `\L`, `\P` | `"u\_ses"`, `"us\Les"` (não dão `uses`) | reprovam (barra depois da aspa) |
| Brancos | NBSP e U+200B entre `- ` e a aspa, BOM no começo ou depois de `- ` | os dois leem texto (`\u00a0"u\x73es"` vira parte de uma chave plana), sem `uses`; a regra passa: inofensivo |
| Separadores de linha | CR, U+0085, U+2028, U+2029 no meio da linha (V-cr, PB6, V-2028, PB7) | só o PyYAML lê `uses`; reprovam. Form feed e VT: o PyYAML recusa o arquivo, o `yaml` lê texto; reprovam (barra) |
| Chave escapada dentro de valor de várias linhas | `{ name: "Extra` / `x", "u\x73es": … }`, idem com aspas simples, em três linhas, em bloco (`name: "Extra` / `x"` / `"u\x73es": …`), valor plano em fluxo | todas reprovam: a 1ª linha (aspa aberta) e a da chave (aspa depois de `, ` ou no começo) |
| FH2 | cabeçalho `run: \|` falso dentro de aspas e a chave escapada depois (PB9) | reprova (nenhuma linha é pulada) |
| Job reutilizável | `"u\x73es": octo/repo/.github/workflows/x.yml@v1` em bloco e em fluxo | reprovam |
| Tag que fabrica a chave sem barra | `? !!binary dXNlcw==`, `!!binary dXNlcw==: <X>`, em fluxo, `!<tag:yaml.org,2002:binary>`, `!!%62inary`, `%TAG ! tag:yaml.org,2002:` + `!binary` | **passam** (D5: declarado; B-79). O `yaml` 2.9.0 dá a chave `uses` no objeto (`toJS()`); o PyYAML dá a chave em bytes (`b'uses'`), que não é igual a `'uses'`; o `yaml` não decodifica `%62` dentro de `!<…>` |

**Continuação (regra do AC4):** tentei linha seguinte mais recuada que parece chave (`v4: x`, `v4:`, `- v4: x`, `-v4: x`, `"v4": x`), em fluxo (`v4: y }`, `-v4: y }`), com tabulação, NBSP, linha só com tabulação ou só com CR antes, U+0085 ou U+2028 depois do SHA ou depois do comentário, comentário de fim de linha seguido de `@v4`. Nenhuma burla: ou os dois analisadores dão erro (as que parecem chave), ou o detector acusa (`- v4`, `a:b`, NBSP, CR), ou já reprovava hoje (U+0085 e U+2028 logo depois do SHA, U+2028 depois do comentário); comentário seguido de U+0085 e `@v4` passa, e o `yaml` lê só o comentário enquanto o PyYAML recusa o arquivo (inofensivo). `uses: <OK> # c` + U+0085 + `with: { a: b }` passa e os dois leem um `uses` fixado (inofensivo).

**Contagem sem o valor (AC5):** o valor da forma só tem letras, dígitos, `_`, `.`, `-` e `/`: nenhum indicador de YAML, então não esconde chave. `uses/uses@<SHA>`, `uses.uses/uses@<SHA>` e `./uses@<SHA>` passam e os dois leem um valor fixado (o `./…@<SHA>` já passa hoje, limite da B-51). Valor com espaço (G5), aspas (G4) e comentário com a palavra (G1) continuam reprovando.

**Falsos positivos plausíveis da A4p:** `run: "echo \"x\""` (FP7), `if: "contains(x, '\\')"` (FP8), `path: "C:\\tmp"` (FP2), `name: "a \"b\""` (FP9) e valor entre aspas duplas que continua na linha seguinte (FP10, a 1ª linha reprova) **reprovam**: são aspas duplas de YAML de verdade, e o conserto é aspas simples ou texto sem barra. Passam: `name: "Build"` (C11), `run: echo "a\nb"` (C13), `${{ !cancelled() && "x" == y }}` (C12) e os C1 a C10 do `@sm`. Hoje: 0 nos 5 workflows.

### Divergências achadas (corrigidas na story)

1. A4 deixava burla (propriedade antes da aspa; atalho de tag com nome): AC2, tabela (PB1 a PB10, FP7 a FP11, C11 a C13), mutantes M1b e M1c.
2. G2 reprova hoje (a tabela dizia "passa"); AC1 corrigido.
3. Mutantes: M8 não morre por N09 (a 1ª linha de N09 já reprova pela aspa aberta), M10 não morre por V-blank (a linha em branco acusada fica dentro da fonte), M15 é equivalente (o prefixo tem a palavra uma vez), M13 só morre com a linha exata no teste da mensagem; M7 mexe em constante da `REL-FIX-026`. Lista refeita por execução.
4. AC4 e AC5 eram condicionais; ficam decididos. AC6 ganha E9, Q23b e V-blank; AC11 diz letra a letra o que pode mudar nos testes da `REL-FIX-025`.
5. A coluna "regex de hoje" das fontes novas de `USES_SOURCES` (3ª posição da tupla) não estava dada para G3, G4 e G5 (`morre`); medida e escrita.

## Decisões do `@po`

Prevalecem sobre as propostas do `@sm` em "Decisões abertas".

- **D1 — Regra do escape: A4p** (A4 com zero ou mais propriedades entre a posição de nó e a aspa, no lugar de `YAML_AFTER_LOCAL_TAG`; AC2). *Motivo:* a A4 deixava duas burlas lidas pelos analisadores (PB1 a PB3 pelos dois, PB10 com `%TAG`); a A4p as fecha trocando uma alternativa por outra do mesmo tamanho, sem lista de exceções e sem editar a `REL-FIX-026`. A2 fica descartada: o ramo "aspa aberta" também prende a primeira linha de uma chave escapada escondida em valor de várias linhas (N09) e custa uma alternativa. Custo novo aceito: FP11 (hoje 0).
- **D2 — Continuação: tratar** (AC4). *Motivo:* falha fechado; 0 falso positivo hoje (36 de 36 seguidas por `with:`); o ataque não achou burla; a leitura do GitHub de `<SHA> @v4` não foi conferida, então declarar deixaria o risco sem medida. Pular linha em branco sim (V-blank); comentário não (FP-cmt, lição da B-51); o fluxo de várias linhas que fecha `}` na linha seguinte reprova (FP-fl), porque a forma única já é fora de fluxo. Não muda o grupo de nenhuma das 62 fontes de hoje (medido).
- **D3 — Ação com `uses` no nome: tratar** (AC5). *Motivo:* a mensagem de hoje manda "trocar a palavra", o que não se faz com o nome de um terceiro; o valor da forma não tem indicador de YAML, então tirar o valor da contagem não abre burla (medido: G1 a G5, E9, E9b, R1, R2 e N17 continuam reprovando). Muda em `usesProblems` só **onde** se conta (prefixo + sufixo, `=== 1` mantido) e em `USES_FORM` só os grupos de captura; as 62 fontes de hoje ficam no mesmo grupo (medido).
- **D4 — Fontes e frase: entram.** N16, N17, N18 (B), a frase "uma vez só" no AC6 para R1 e E9. *Motivo:* matam K8, I15, I06 e I16 sem mudar comportamento.
- **D5 — `!!binary`: declarar no item (viii), com pendência B-79 no plano.** *Motivo:* coerência com a B-52, que não criou regra de tag e declarou como limite o que a tag faz; a linha B-70 trata de escape, e fechar a tag pede outra regra (`%` no começo da linha, `!!` e `!<`), que é outra superfície e outro conjunto de falsos positivos. **Diferença em relação à B-52, por isso a linha B-79:** lá o limite era inerte; aqui não é: o `yaml` 2.9.0 entrega a chave `uses` no objeto, e o efeito no GitHub Actions não foi conferido. A regra candidata mede 0 linha nos 5 workflows de hoje (`bin6.mjs`).
- **D6 — Detector separado** (`escapeKeyProblems`, `ESCAPE_SOURCES`, mensagem própria), depois de `:1358`. *Motivo:* o do `@sm`: `YAML_NODE` e `YAML_NAME` vêm depois de `usesProblems`, e a `REL-FIX-026` não pode ser editada.
- **D7 — Estimativa: 0,15 d, a do plano** (palpite, não medido). *Motivo:* as fontes, o protótipo e os mutantes já estão escritos e medidos; o `@dev` transcreve. Se passar de 0,2 d, o `@dev` registra no Dev Agent Record.

**O que o `@dev` pode editar nos testes da `REL-FIX-025` e da `REL-FIX-026`:** só o que o AC11 lista (fim de `USES_SOURCES`, `USES_FORM` com grupos de captura, `usesProblems` no AC4 e no AC5, frases depois do texto de hoje de `USES_FIX`, o laço do AC6 com E9, Q23b e V-blank e a asserção da frase, os comentários acima de `USES_FORM` e de `usesProblems`, os itens (vii) e (viii)). Nada da `REL-FIX-026`, nem o item (ix).

### O que o `@po` não conferiu

- O que o GitHub Actions aceita e qual analisador usa: chave escrita com escape, com tag ou âncora antes, `<SHA> @v4`, chave em bytes. Não li de novo a página de sintaxe (o `@sm` leu); nenhuma variante foi rodada no CI. As regras reprovam todas, menos `!!binary` (D5).
- `npm run lint`, `typecheck` e `npm test` (nenhum código mudou nesta etapa). O arquivo de guardrails só rodou na cópia, com a fonte no fim do `ci.yml`; as regras propostas rodaram em memória, nos meus scripts, com o detector real de hoje extraído do arquivo.
- As 52 variantes do `@sm` fora das que refiz (fiz F16, E10b, N09, Q23b, V-blank, N11c, N01 a N03, U1, G2, N16 a N18 no arquivo inteiro e cerca de 110 casos em memória).
- Analisadores YAML além do `yaml` 2.9.0 e do PyYAML 6.0.3; arquivo em CRLF.

## Pendências registradas

- **B-79 (linha nova, baixa prioridade, texto abaixo):** chave `uses` fabricada por tag (`!!binary` e variantes), D5.
- **B-70:** texto do plano corrigido (abaixo).
- Nenhuma pergunta para o dono: as decisões são técnicas e não mudam o que o site faz.

## Texto proposto para o plano

Para o orquestrador aplicar em `docs/plano-conclusao-2026-12.md` (linha B-70 de `460f52c`, igual à de `07fd286`). Esta story não edita o plano.

**Linha B-70 (divergências 1 a 5 do `@sm`, conferidas):**

1. Em (1), "`"u\x73es": actions/download-artifact@v4` num passo (F16), `"uses"`, `"\U00000075ses"`" → "`"u\x73es": actions/download-artifact@v4` num passo (F16), `"\x75ses"`, `"\U00000075ses"`" e, depois de "linha que parece a forma única", acrescentar "(N09); `"uses"` sem escape já reprova (P3 da B-51)".
2. Em (1), "o pacote `yaml` 2.9.0 e o PyYAML 6.0.3 leem `uses`" → "o pacote `yaml` 2.9.0 e o PyYAML 6.0.3 leem `uses` em F16, `\x75ses`, `\U00000075ses`, E10b em bloco e N09 (E10b em fluxo e a tag local só o `yaml`; CR e U+2028 no meio da linha só o PyYAML)".
3. Em (2), "na linha seguinte, mais recuada ou em fluxo, `@v4`" → "na linha seguinte não vazia, mais recuada, depois de linha em branco ou dentro de um fluxo de várias linhas, `@v4`"; no conserto (2), "(bloco: recuo maior que a chave; fluxo: antes de `,` ou `}`), ou declarar no item (viii)" → "(a linha seguinte não vazia a uma linha aprovada tem de ser chave ou item, `nome:` ou `- nome:`; comentário não é pulado; decisão D2 do `@po`: tratar)".
4. Em (4), "Três fontes que prendem mutantes vivos" → "Três fontes que prendem mutantes vivos (N16, N17 e N18 já reprovam hoje; prendem K8, I15 e I06)".
5. No conserto (1), "sem falso positivo nas 34 linhas com `\` dos workflows de hoje" → "sem falso positivo nas 34 linhas com `\` dos workflows de hoje (26 de continuação de shell e 8 no meio da linha, todas em 11 blocos `run: |`; nenhum escalar entre aspas duplas de YAML): aspa dupla de YAML que abre onde um nó começa, depois de zero ou mais tags e âncoras, com `\` antes do fecho ou sem fechar na linha, reprova (D1 do `@po`)"; no conserto (3), "contar a palavra só fora do valor da forma, ou declarar o falso positivo no (viii) e na mensagem" → "contar a palavra só fora do valor da forma (D3 do `@po`: tratar)". Depois do conserto (4), acrescentar: "`!!binary` (e `!<tag:yaml.org,2002:binary>`, `!!%62inary`, `%TAG`) fabrica a chave sem a palavra e sem barra e fica declarado no item (viii) (D5 do `@po`); vai para a B-79".

**Linha nova B-79** (6 colunas, depois da B-78, ou da última linha usada):

| B-79 | Guardrail `AC22`: a chave `uses` fabricada por tag de YAML (achado do `@po` na validação da `REL-FIX-030`, B-70, D5). `? !!binary dXNlcw==` com `: actions/download-artifact@v4` na linha seguinte (também `!!binary dXNlcw==: …` em bloco e em fluxo, `!<tag:yaml.org,2002:binary>`, `!!%62inary` e `%TAG ! tag:yaml.org,2002:` com `!binary`) não tem a palavra `uses` nem barra invertida e passa em todos os detectores de texto depois da B-70; o pacote `yaml` 2.9.0 entrega a chave `uses` no objeto e o PyYAML 6.0.3 a chave em bytes; como o GitHub Actions trata a chave em bytes não foi conferido. Hoje nenhum workflow usa tag nem diretiva (0 linha com `!!`, `!<` ou `%` no começo). Conserto candidato, medido com 0 falso positivo nos workflows de hoje: reprovar, em toda linha, `%` no começo da linha (diretiva; também depois de CR, U+0085, U+2028 e U+2029) e `!!` ou `!<` em qualquer lugar; a story decide se lê também a tag local depois de `%TAG`. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-70 | 0,1 d | `!!binary dXNlcw==` como chave (bloco, fluxo e `? `), `!<tag:yaml.org,2002:binary>`, `!!%62inary` e `%TAG` reprovam com mensagem que diz o arquivo, a linha e o conserto (ou o limite segue declarado no item (viii), por decisão escrita do `@po`); nenhum falso positivo nos workflows de hoje; os testes da `REL-FIX-025`, da `REL-FIX-026` e da `REL-FIX-030` seguem sem afrouxar; lint, typecheck e test verdes |

## Dev Agent Record

Dex (`@dev`), 2026-12-07, modo YOLO, worktree `local/b70` sobre o `main` `e30e002`. Node 22.23.5. Evidências e scripts fora do repositório, em `/tmp/claude-0/s/414586641564/scratchpad/dev-b70/` (`antes-*.txt`, `vermelho.tap`, `verde*.tap`, `prova-*.jsonl`, `mutantes.json`, `mutantes-saida*.jsonl`, `gate-*.txt`, `bin/`). Nenhum workflow da árvore foi alterado; toda prova com workflow alterado foi feita em cópia `git archive HEAD`, apagada no fim.

### Commits

| Hash | Mensagem |
|---|---|
| `7efbf0e` | `test(ci): autoteste do escape na chave uses, da continuação e do nome da ação [B-70]` (vermelho) |
| `2090520` | `test(ci): guardrail AC22 fecha escape na chave uses, continuação e falso positivo [B-70]` (verde) |
| `33138f2` | `test(ci): reforço do autoteste da REL-FIX-030 contra mutantes vivos [B-70]` |
| `10bd88c` | `test(ci): item (viii) volta a citar o passo repetido por alias [B-70]` (só comentário) |
| (este) | `docs(story): REL-FIX-030 implementada, aguardando gate do @qa [B-70]` |

### Contagens (AC10)

| Medida | Antes (`e30e002`) | Depois |
|---|---|---|
| Testes executados em `ci-workflows.test.ts` | 256 | **354** |
| Chamadas `test(` no arquivo | 44 | 49 |
| Ocorrências de `assert.` no arquivo | 174 | 196 |
| `USES_SOURCES` | 62 (50 B, 5 FP, 7 C) | **94** (62 + 29 da story + 3 de reforço) |
| `ESCAPE_SOURCES` | não existia | **57** (55 da story + 2 de reforço) |
| `YAML_REF_SOURCES` | 110 | 110 |
| `npm test` (total) | **1649** (o `main` andou desde `460f52c`; a story mediu 1610 lá) | **1747** (1649 + 98) |

354 = 256 + 32 fontes de `USES_SOURCES` + 57 de `ESCAPE_SOURCES` + 1 (AC3, 5 workflows) + 1 (`ci.yml` real sem acréscimo, no molde do AC5 da `REL-FIX-025` e da `REL-FIX-026`) + 3 (AC7: F16, E10b, V-long) + 3 (laço do AC6: E9, Q23b, V-blank) + 1 (CT3 sai uma vez só). Nenhum teste, fonte nem asserção existente foi apagado, pulado ou afrouxado.

### Vermelho e verde (AC1)

- **Vermelho** (`7efbf0e`; `escapeKeyProblems` que não acusa nada, `usesProblems` de hoje): 347 testes, **287 passam, 60 falham**, exatamente as previstas no AC1: Q23b, Q23, V-cont-dash, N11c, V-blank, CT1, CT2, FP-cmt, FP-fl (9); os controles N01, N02, N03, U1, U2 (5); o AC6 de Q23b e V-blank (2); as 31 B e 11 FP de `ESCAPE_SOURCES` (42); o AC7 de F16 e E10b (2). Verdes já no vermelho: os 13 C de `ESCAPE_SOURCES`, CC1 a CC5, N04, N05, G1 a G5, N16, N17, N18 e o AC6 de E9 (G2 reprova hoje, como o `@po` corrigiu). Nenhum workflow tocado.
- **Verde** (`2090520`): 347/347. Depois do reforço (`33138f2`, `10bd88c`): 354/354.

### Implementação

- `escapeKeyProblems(file, source)` depois do bloco da `REL-FIX-026`, com `YAML_PROPS` e `YAML_QUOTED_ESCAPE` letra a letra do AC2 (lê `YAML_NODE`, `YAML_WS` e `YAML_NAME`, sem editá-los), `ESCAPE_FIX` (texto da story), `assertEscapeKeys`. Nenhuma linha pulada, sem recorte de `run:`.
- `USES_FORM` com os dois grupos de captura do AC5 (mesmo casamento); `usesProblems` conta a palavra em prefixo + sufixo (`=== 1` mantido) e olha a linha seguinte (AC4) com `USES_BLANK = /^[ \t]*$/` e `USES_NEXT = /^ *(?:- )*[A-Za-z0-9_-]+:(?: |$)/`; linhas acusadas num `Set`, em ordem.
- `USES_FIX`: as duas frases da story acrescentadas depois de "abra uma story que crie a exceção.", sem mudar o texto de hoje.
- Itens (vii) e (viii) reescritos conforme o AC8 (A4p, FP1 a FP11, continuação com FP-cmt e FP-fl, nome da ação, `!!binary` e variantes como NÃO lido com pendência B-79). Item (ix) e todo o bloco da `REL-FIX-026` intocados; `:85-92` intocado.
- Nenhum import novo (`guardrails-sem-import.test.ts` 3/3). Nenhum caractere invisível ou de controle literal no arquivo (varredura por script depois de cada edição: as ferramentas de edição converteram `\u2028` e `\u2029` em literais duas vezes; corrigido por script antes de cada commit).

### Prova em cópia (`git archive HEAD` em `2090520` e de novo em `33138f2`; o `10bd88c` só muda comentário; `bin/prova.mjs`)

Cada fonte inserida como passo novo antes do último `      - name:`/`      - uses:` do `ci.yml` (linha 695) e do `staging.yml` (linha 133) da cópia; arquivo de guardrails inteiro rodado na cópia.

| Caso | `ci.yml` | `staging.yml` | Teste que reprova e mensagem |
|---|---|---|---|
| nenhum | 354/354 | 354/354 | — |
| F16 | reprova | reprova | `AC22 (REL-FIX-030)`: `.github/workflows/<arquivo>:<linha>: - "u\x73es": actions/download-artifact@v4` + `ESCAPE_FIX` |
| E10b | reprova | reprova | `AC22 (REL-FIX-030)`: só a linha `? "u\` |
| N09 | reprova | reprova | `AC22 (REL-FIX-030)`: as duas linhas da fonte |
| PB1 (`- ! &a "u\x73es": …`) | reprova | reprova | `AC22 (REL-FIX-030)` |
| Q23b | reprova | reprova | `AC22 (REL-FIX-025)`: só a linha `@v4` + `USES_FIX` |
| N11c | reprova | reprova | `AC22 (REL-FIX-025)`: só a linha `@v4 }` |
| `octo/uses-x@<SHA>` num passo (com `with:`) | 354/354 | 354/354 | — |

No `ci.yml` alterado também reprovam os autotestes (que leem o `ci.yml` real); no `staging.yml`, só o teste principal (353/354).

### Mutantes (um por vez, em cópia; `bin/mutantes.mjs`, `mutantes.json`)

- **Lista da story (M1 a M22, sem M7):** todos **mortos**, cada um pela fonte que a story indica (M13 pelo AC6 de Q23b e V-blank e pelo teste de CT3; M20 pelo AC6 de R1 e E9). **M15 vivo: equivalente declarado** pelo `@po`.
- **Próprios do `@dev` (14):** O1 (`USES_NEXT` sem `-` na chave), O2 (`USES_NEXT` exige recuo), O3 (aspa aberta exige um caractere), O4 (sem aparar a 120 no escape), O5 (linha a partir de 0), O6 (sem `trim`), O7 (sem ordenar), O8 (sem deduplicar), O9 (conta só no prefixo), O10 (linha vazia não conta como branca), O11 (sem `!<…>` em `YAML_PROPS`), O12 (barra exige caractere antes), O13 (sem aparar a 120 em `usesProblems`), O14 (pula linha com `run: `). Primeira rodada: vivos O1, O2, O4, O7, O8 e O11. Reforço (`33138f2`): CC6 (`timeout-minutes:` depois do `uses:`), CC7 (`env:` na coluna 0), CT3 (continuação que também é forma inválida) e o teste de que ela sai uma vez só, PB11 (`- {!<tag:yaml.org,2002:str> "u\x73es": <X>}`: o pacote `yaml` 2.9.0 e o PyYAML 6.0.3 leem `uses = …@v4`, conferido no meu script) e V-long (linha acusada com mais de 120 caracteres, no AC7). Segunda rodada: **todos mortos, menos O7, equivalente**: os índices entram no `Set` em ordem crescente (a continuação `next` é maior que o índice da linha aprovada e as linhas entre elas são brancas, nunca acusadas), então ordenar não muda nada.
- Nenhuma execução travou (cada mutante levou menos de 1,1 s). Cópia restaurada e apagada no fim.

### Gate local (da raiz do worktree, `10bd88c` + story)

- `npm run lint`: saída 0. `npm run typecheck`: saída 0.
- `npm test`: **1747 testes, 1747 passam**, saída 0; cobertura igual à de antes: `src/lib/**` 94,62% linhas, 94,07% branches, 94,62% funções; `src/app/api/**` 93,92%, 91,65%, 95,12%; "**Piso de cobertura: OK.**"
- `npm run check:migrations`: PASS (45 arquivos).
- `git diff --name-only e30e002..HEAD`: só `web/tests/unit/guardrails/ci-workflows.test.ts` e esta story (AC14).

### Desvios em relação à story

1. **347 testes no verde, não 346:** um teste a mais, `REL-FIX-030 (AC3): o ci.yml real, sem acréscimo, …`, no molde dos testes "AC5" da `REL-FIX-025` e da `REL-FIX-026`. Depois do reforço, 354.
2. **Reforços próprios** (fora da lista da story, por mutantes vivos): CC6, CC7, CT3 em `USES_SOURCES`; PB11 e V-long em `ESCAPE_SOURCES`; V-long no laço do AC7; um teste de deduplicação (AC4). Todos acrescentados; nada existente mudou.
3. **Duas constantes novas** (`USES_BLANK`, `USES_NEXT`) junto de `USES_FORM`, com as regex do AC4 letra a letra, e `usesProblems` reescrito de `flatMap` para laço com `Set` (necessário para olhar a linha seguinte e acusar a linha uma vez só). O AC11 permite mudar `usesProblems` para o AC4 e o AC5; as constantes são só a forma de escrever isso.
4. **Linha de base do `npm test`:** 1649 no `main` `e30e002` (a story mediu 1610 em `460f52c`).
5. Um commit a mais (`10bd88c`, só comentário): a primeira versão do item (viii) deixava de citar o passo repetido por alias; voltou, como reprovado no item (ix).

### Não conferido

- Se o GitHub Actions aceita a chave escrita com escape, com tag ou âncora antes, o valor `<SHA> @v4`, a chave em bytes (`!!binary`) ou a tag literal em fluxo (PB11): nada rodou no CI. As regras reprovam todas, menos a tag que fabrica a chave sem barra (declarada, B-79).
- CI do PR (AC15): fica com o orquestrador.
- As 52 variantes do `@sm` e os casos do ataque do `@po` fora das que refiz no arquivo inteiro (F16, E10b, N09, PB1, Q23b, N11c, `octo/uses-x@<SHA>`): camada A do `@qa` (tarefa 6). O pacote `yaml` e o PyYAML só rodaram nos meus scripts, para PB11, CT3, CC6 e CC7.
- Arquivo em CRLF; analisadores YAML além do `yaml` 2.9.0 e do PyYAML 6.0.3.
- CodeRabbit: não rodado (o ambiente não tem o WSL nem o CLI descritos na skill).
- Tempo real gasto (D7): não medido.

### File List

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/ci-workflows.test.ts` | `escapeKeyProblems`, `YAML_PROPS`, `YAML_QUOTED_ESCAPE`, `ESCAPE_FIX`, `assertEscapeKeys`, `ESCAPE_SOURCES` (57) e testes do AC3, AC7 e AC9 (depois do bloco da `REL-FIX-026`); `USES_FORM` com grupos de captura, `USES_BLANK`, `USES_NEXT`, `usesProblems` (AC4, AC5), duas frases no fim de `USES_FIX`; 32 fontes no fim de `USES_SOURCES`; E9, Q23b e V-blank no laço do AC6 com a frase "uma vez só"; teste de CT3; itens (vii) e (viii) do comentário |
| `docs/stories/REL-FIX-030.guardrail-ac22-fecha-escape-na-chave-uses-continuacao-e-falso-positivo.md` | status, tarefas, Dev Agent Record, Change Log |

## QA Results

Quinn (`@qa`), 2026-12-07, gate da iteração 1, refeito do zero (o gate anterior se perdeu e não foi consultado). Cabeça `3d6a5a4` da `local/b70`, rebaseada sobre o `main` `256e53e`; base `68bd7f8`. Gate: `docs/qa/gates/REL-FIX-030-guardrail-ac22-fecha-escape-na-chave-uses-continuacao-e-falso-positivo.yml`. Tudo em cópia `git archive`, com os detectores reais extraídos do arquivo de teste; o pacote `yaml` 2.9.0 e o PyYAML 6.0.1 só nos scripts do `@qa`. Evidências fora do repositório, em `/tmp/claude-0/s/933048846366/scratchpad/qa-b70/`.

**Veredito: PASS**, com a condição COND-RF30-01 (CI do PR verde na cabeça mesclada) e quatro achados low não bloqueantes.

- **Escopo:** o diff contra `68bd7f8` tem só o arquivo de teste e esta story; nada em `.github/`, `web/src/`, `package.json` nem `supabase/`. As 62 fontes antigas de `USES_SOURCES`, o texto antigo de `USES_FIX`, o `AC22` antigo, o item (ix) e o bloco inteiro da `REL-FIX-026` ficam byte a byte iguais (fronteira B-71). 256 → 354 testes no arquivo; `test(` 44 → 49; `assert.` 174 → 196; nenhum teste pulado ou afrouxado. Nenhum caractere invisível ou de controle literal no teste nem na story.
- **Vermelho e verde:** `6c3d295` dá 347 testes e 60 falhas, exatamente as do AC1; `e08e45d` 347/347; `55a7b3e` e a cabeça 354/354. A cabeça com o detector antigo dá 63 falhas (as 60 mais PB11 e V-long). As 84 fontes da story estão no teste letra a letra, e as regex e mensagens do AC2, AC4, AC5 e AC7 também.
- **Ataque em massa:** 3355 variantes (escapes `\x`, `\u`, `\U`, `\N`, `\_`, `\L`, `\P`, quebra com `\`, `? `, fluxo, tags, âncoras, CR, U+0085, U+2028, U+2029, BOM, NBSP, CRLF, recuos, documento novo, continuação e nome da ação), no fim do `ci.yml` e como passo do `staging.yml`: 6710 casos, 2822 lidos por algum analisador como `uses` sem SHA. A cabeça acusa todos, menos os 10 da família `!!binary` (limite declarado no (viii), D5; linha B-79 confirmada). O detector de `68bd7f8` deixava passar 2246; a story fecha 2236.
- **Camada A:** F16, E10b, N09, PB1, PB11, V-lead, Q23b, V-blank e N11c reprovam como passo novo em cada um dos 5 workflows reais, na linha certa e com o conserto; N01 com `with:` passa nos 5.
- **Falsos positivos:** os 5 workflows passam sem edição (34 linhas com `\`, 36 `uses:` seguidas de `with:`, conferido). De 61 linhas legítimas plausíveis, 16 reprovam, todas na regra declarada; a classe `": "` com aspa e barra em `run:` (`curl -d '{"text": "linha\n"}'`, `jq`, `printf`) não está citada no (viii) (DOC-RF30-02).
- **Mutantes:** a lista fechada (M1 a M22, sem M7) morre inteira; M15 é equivalente (provado: o prefixo tem a palavra uma vez). Dos 20 próprios, 13 morrem; Q01, Q14 e Q15 vivem e viram TEST-RF30-01 e TEST-RF30-02; Q02, Q07, Q08 e Q16 vivem sem burla lida (INFO-RF30-01).
- **Gate local (raiz do worktree):** `npm run lint` 0, `npm run typecheck` 0, `npm test` 1807/1807 (`src/lib/**` 94.68% de linhas, `src/app/api/**` 93.92%), "Piso de cobertura: OK.", `npm run check:migrations` PASS (45 arquivos).

**Achados (todos low ou info, nenhum bloqueante):**

- **TEST-RF30-01 (low):** mutantes vivos que aceitariam burla lida: `USES_NEXT` sem `^` aceita `          x # a: b` depois de `uses: <OK>` (os dois analisadores leem `<OK> x`); `YAML_PROPS` com só espaço aceita `- !x`, tabulação e a chave `"u\x73es"` (o `yaml` lê `uses = …@v4`). A cabeça acusa os dois. Fontes CT4 e PB12 propostas (B-88).
- **TEST-RF30-02 (low):** nenhum teste da mensagem do escape com duas linhas acusadas; o mutante que devolve só a primeira vive. Teste com N09 proposto (B-88).
- **DOC-RF30-01 (low):** o Dev Agent Record e o Change Log 0.3 citam hashes de antes do rebase, que não existem no repositório. Correspondência (mesmas mensagens, mesma ordem): `7efbf0e` → `6c3d295`, `2090520` → `e08e45d`, `33138f2` → `55a7b3e`, `10bd88c` → `b75b287`; base `e30e002` → `256e53e`; a cabeça `65d7a2a` da Validação do `@po` também não existe (a story validada é `68bd7f8`). Na base nova, `npm test` dá 1807 (+98 do arquivo, como antes).
- **DOC-RF30-02 (low):** classe `": "` fora da lista de falsos positivos do (viii) (B-88).
- **INFO-RF30-01 a 03:** mutantes vivos sem burla; `!!binary` como única burla da massa (B-79); CRLF reprova o arquivo inteiro no detector da `REL-FIX-025` (de antes, falha fechado) e o PyYAML do ambiente é 6.0.1.

**Não executado:** CI do PR e do `main`; o que o GitHub Actions aceita; analisadores além do `yaml` 2.9.0 e do PyYAML 6.0.1; os scripts e saídas do `@sm`, do `@po` e do `@dev` (não existem mais: refeitos a partir das tabelas e ampliados pelo gerador); mutantes O1 a O14 do `@dev` um a um; CodeRabbit (CLI só no WSL do dono).

**Fecho (propostas no gate, `closure_proposals`):** linha B-70 inteira (`b_70_implementada`), linha B-79 (`b_79`, confirmada), linha nova B-88 (`b_88`, achados TEST-RF30-01, TEST-RF30-02 e DOC-RF30-02) e o bloco `closure_rel_fix_030` para o fim do gate da `REL-FIX-025` (fecha TEST-RF25-04 a 06; restam `!!binary`, INFO-RF25-02 e a aceitação pelo Actions). [AUTO-DECISION] Status não alterado (Ready for Review) → o `@qa` só preenche esta seção (motivo: restrição do agente; o orquestrador põe Done depois do merge).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Story criada a partir do item B-70 do plano e dos achados TEST-RF25-04 a 06, em cima do `main` `460f52c` (B-51 e B-52 mescladas). Medidos em cópia `git archive HEAD`: 34 linhas com `\` (26 + 7 + 1, todas em `run: \|`), 36 linhas `uses:` (todas seguidas de `with:`), 0 escalar entre aspas duplas, baseline 256 testes no arquivo e 1610 no `npm test`; 52 variantes contra o teste de hoje e contra o `yaml` 2.9.0 e o PyYAML 6.0.3; regras A2, A4, B, B', C, D e E medidas contra os workflows e as variantes; protótipo das três regras (A4, continuação, contagem sem o valor) coerente com as 62 fontes de hoje e com as fontes novas (FP1 a FP6, C1 a C10, B-run, CC1 a CC4, FP-cmt, N01, U1, N04, G1 a G4: 30 de 30 no grupo esperado). Divergências: `"uses"` já reprova; N16 a N18 já reprovam; V-blank e `!!binary` fora do plano. Status Draft. | `@sm` |
| 2026-12-07 | 0.2 | Validada pelo `@po` (Pax): **GO 8/10**, Status Ready. Conferidos por execução em cópia (`po-b70/`): 34 linhas com `\` em 11 blocos `run: \|`, 36 `uses:` seguidas de `with:`, 256/256; F16, E10b e N09 passam hoje e os dois analisadores leem `uses`; N01 a N03 e U1 reprovam hoje; N16 a N18 já reprovam; G2 também (corrigido). Ataque ao desenho: a A4 deixava burla (âncora entre a tag e a aspa, PB1 a PB3; atalho `!e!` com `%TAG`, PB10); decidida a A4p (D1). D2 e D3: tratar (62 fontes de hoje no mesmo grupo, 0 nos workflows). D5: `!!binary` declarado, pendência B-79. Fontes novas: PB1 a PB10, FP7 a FP11, C11 a C13, CT1, CT2, FP-fl, CC5, U2, G5; lista de mutantes refeita (M13 pelo teste da mensagem, M15 equivalente). Seções novas: Validação, Decisões, Pendências, Texto proposto para o plano. | `@po` |
| 2026-12-07 | 0.3 | Implementada pelo `@dev` (Dex), Status Ready for Review. Vermelho `7efbf0e` (347 testes, 60 falhas, as do AC1), verde `2090520` (347/347), reforço `33138f2` e comentário `10bd88c` (354/354). `escapeKeyProblems` (A4p), continuação e contagem sem o valor; 5 workflows sem edição; F16, E10b, N09, PB1, Q23b e N11c reprovam em cópia no `ci.yml` e no `staging.yml`; mutantes M1 a M22 mortos (M15 equivalente) e 14 próprios (O7 equivalente). Gate local: lint, typecheck, `npm test` 1747/1747 com "Piso de cobertura: OK.", `check:migrations` PASS. | `@dev` |
| 2026-12-07 | 1.0 | PR #98 mesclado (`377fb51`); CI do PR: run `47937677178` (`pull_request`, cabeça `2233c8b`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1807 testes, `src/lib/**` 94.68%, 94.16% e 94.79% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47938845459` (`push`, `377fb51`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 1807 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed*. Plano atualizado (B-70 Concluída; linhas novas B-79 e B-88); anotação de fechamento no gate da REL-FIX-025. Status: Done | orquestrador (@devops) |
