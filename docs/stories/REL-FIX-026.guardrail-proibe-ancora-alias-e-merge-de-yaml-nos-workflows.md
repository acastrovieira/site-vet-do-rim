# REL-FIX-026 — Guardrail novo: nenhuma âncora, alias nem chave de merge de YAML em `.github/workflows/*.yml` (B-52, TEST-RF16-01, burla A9)

**Status:** Done (2026-12-07; mesclada pelo PR #89, merge `460f52c`; gate do `@qa` PASS na iteração 2; CI do PR: run `47836990253` (`pull_request`, cabeça `5c0fd9c`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1610 testes, `src/lib/**` 94.35%, 94.00% e 94.32% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.67% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** endurecimento de guardrail de CI (SDC) · **Data:** 2026-12-07
**Origem:** item **B-52** de `docs/plano-conclusao-2026-12.md:112` (achado TEST-RF16-01, low, do gate `docs/qa/gates/REL-FIX-016-guardrail-do-upload-do-rastro-conta-o-passo-nas-duas-formas-de-escrever.yml`: burla **A9** em `:194-197`, recomendação em `:334-346`). Critério do plano: "A9 do gate da `REL-FIX-016` morre com a mensagem nova; nenhum falso positivo nos workflows de hoje (`&&`, `*.json` e globs em `run:` e `path:` não contam); mutações anteriores do arquivo continuam mortas; lint, typecheck e test verdes". Reforço vindo do gate da `REL-FIX-025`: `closure_proposals.nota_b_52` (`docs/qa/gates/REL-FIX-025-guardrail-ac22-falha-fechado-em-toda-grafia-da-chave-uses.yml:349-353`) e a nota da B-52 na story `REL-FIX-025` ("Fronteira com a B-52" e "Texto proposto para o plano").
**Dependência:** **B-51 (`REL-FIX-025`), ainda não mesclada** (branch `local/b51`, cabeça `dd963c1`, gate PASS na iteração 2). Esta story foi escrita em cima dela porque edita o **mesmo arquivo** e reaproveita três coisas dela: `withUsesSource` e `CI_LINES` (`web/tests/unit/guardrails/ci-workflows.test.ts:928-929`) e o padrão "`ci.yml` real + fonte sintética, em memória". Será rebaseada depois do merge da B-51. O plano lista só a B-33 como dependência; a B-51 passa a ser a segunda (divergência 6, abaixo).
**Executor:** `@dev` (teste) e `@qa` (mutações e gate) · **Estimativa:** **0,1 dia, a do plano** (palpite, não medido: uma função de texto de cerca de dez linhas, uma tabela de 71 fontes de uma ou duas linhas e o comentário de limites; ver D8). Sem banco, sem migration, sem E2E, sem tela, sem código de produção, **sem mudança em `.github/`**. Só `web/tests/unit/guardrails/ci-workflows.test.ts` muda (mais esta story e o gate do `@qa`).

## Problema

### Em linguagem simples (para o dono)

Um workflow do GitHub Actions é a receita que roda sozinha a cada alteração do site. Para não repetir o mesmo trecho dez vezes, o YAML (o formato em que a receita é escrita) tem um atalho: **âncora** e **alias**. A âncora (`&nome`) dá um nome a um trecho; o alias (`*nome`) diz "repita aqui aquele trecho inteiro". Exemplo curto:

```yaml
jobs:
  build:
    steps:
      - &extra                 # âncora: dá o nome "extra" a este passo
        uses: actions/upload-artifact@<SHA>
        with: { name: extra, path: web/test-results }
  e2e-public:
    steps:
      - *extra                 # alias: repete aqui o passo "extra" inteiro
```

O GitHub entende isso e roda o passo nos dois jobs. A documentação dele diz que âncoras e aliases são suportados em workflows, inclusive para repetir um job inteiro (ver "Não conferido" para o que li e o que não li).

O problema é que **os guardrails do projeto leem o texto do arquivo, não o YAML já montado**. Eles procuram a palavra `upload-artifact` dentro do job `e2e-public` e não acham, porque ali só existe `- *extra`. O passo fica **invisível** para eles: um segundo envio de arquivos (o rastro do Playwright) sobe em toda execução, num repositório **público**, e todos os testes continuam verdes. É a burla **A9** do gate da `REL-FIX-016`. O mesmo vale para qualquer outra coisa repetida por alias: um comando em `run:`, um `env:` com segredo, um job inteiro.

A proposta é a mais simples possível: **proibir o atalho** nos workflows. Hoje nenhum workflow usa âncora nem alias (conferido), então não custa nada agora; custa só se um dia alguém quiser usá-lo, e aí o teste manda escrever o trecho por extenso. Decidir se vale proibir uma função oficial do GitHub é a D3.

### No código (conferido em `dd963c1`)

- O guardrail do rastro (`web/tests/unit/guardrails/ci-workflows.test.ts:380-420`, `assertRastroUpload`, REL-FIX-016) conta o texto `upload-artifact` dentro do bloco do job (`jobBlock`, `:230-237`) e exige exatamente um passo. O detector de `uses` da B-51 (`:885-915`, `usesProblems`) exige que toda linha com a palavra `uses` seja a forma única fixada por SHA. **Os dois leem linhas.** Um passo repetido por `- *extra` não tem a palavra `uses` nem `upload-artifact` na linha do alias; o passo ancorado, no job `build`, tem a forma única e passa. Medido por execução abaixo (A9: 138/138).
- O comentário de limites do arquivo já declara isto: item (ii) (`:606`) "o regex não lê âncoras e aliases do YAML (`&x`, `*x`, `<<:`)" e item (vii) (`:640`) "com alias do passo inteiro, nada mais é preciso". Esta story troca essas duas frases (AC9).
- Regra dos guardrails: nenhum importa nada em tempo de execução além de `node:*` e `typescript` (`web/tests/unit/guardrails/guardrails-sem-import.test.ts:14`, `ALLOWED_RUNTIME_MODULE`; cabeçalho do arquivo, `ci-workflows.test.ts:1-5`). Por isso o detector **não pode** usar o pacote `yaml` (2.9.0, `web/package.json`), que resolveria os aliases de verdade: é a alternativa C da B-51, proibida pela regra 3. O pacote `yaml` e o PyYAML foram usados **só** nos scripts de medição do `@sm`, fora do repositório.

## Levantamento nos 5 workflows reais (conferido por `grep` e por script, `dd963c1`, cópia `git archive`)

Âncora, alias e chave de merge **de YAML**: **0** nos cinco arquivos. Mas o **caractere** `&` aparece em 14 linhas, o `*` em 14, e `<<` em **nenhuma** (nem heredoc). Em 28 linhas ao todo (nenhuma tem os dois), 17 dentro de corpo de `run:` e 11 fora. Corpos de `run:` com cabeçalho estrito (`run: |` ou `run: >`): 21 (10, 4, 2, 3 e 2); corpos de `path: |`: 3 (`ci.yml:91, 370, 460`). Comentários de linha inteira: 82 (54, 11, 5, 4 e 8), **0** com `&` ou `*`.

| Arquivo | Linhas | com `&` | com `*` | `&` em `run:` | `&` fora | `*` em `run:` | `*` fora | `<<` |
|---|---|---|---|---|---|---|---|---|
| `ci.yml` | 699 | 7 | 9 | 2 (`:270`, `:607`) | 5 (`:366`, `:456`, `:571`, `:577`, `:583`) | 7 (`:268`, `:276`, `:491`, `:544`, `:549`, `:550`, `:615`) | 2 (`:373`, `:463`) | 0 |
| `deploy-edge-function.yml` | 161 | 4 | 1 | 4 (`:51`, `:53`, `:141`, `:145`) | 0 | 1 (`:61`) | 0 | 0 |
| `schema-drift.yml` | 95 | 2 | 2 | 1 (`:48`) | 1 (`:76`) | 1 (`:56`) | 1 (`:11`) | 0 |
| `staging.yml` | 138 | 1 | 1 | 0 | 1 (`:134`) | 1 (`:48`) | 0 | 0 |
| `supabase-keep-alive.yml` | 81 | 0 | 1 | 0 | 0 | 0 | 1 (`:7`) | 0 |
| **Total** | 1174 | **14** | **14** | **7** | **7** | **10** | **4** | **0** |

Por tipo (exemplo de cada):

| Tipo | Linhas | Exemplo |
|---|---|---|
| `&&` dentro de expressão `${{ }}` | 4 (`ci.yml:366`, `:456`, `schema-drift.yml:76`, `staging.yml:134`) | `if: ${{ !cancelled() && (steps.summary.outputs.failed_attempts == 'true' \|\| …) }}` |
| `&&` em `if:` sem `${{ }}` | 3 (`ci.yml:571`, `:577`, `:583`) | `if: steps.gate.outputs.enabled == 'true' && !cancelled()` |
| `&&` em corpo de `run:` | 6 (`ci.yml:607`, `deploy-edge-function.yml:51`, `:53`, `:141`, `:145`, `schema-drift.yml:48`) | `elif [ "$TARGET" = "production" ] && [ "$REF" != "refs/heads/main" ]; then` |
| `>&2` em corpo de `run:` | 1 (`ci.yml:270`) | `printf '%s\n' 'No Edge Function deno.json files found.' >&2` |
| glob ou expansão de shell em corpo de `run:` | 5 (`ci.yml:268`, `:276`, `:544`, `:549`, `:550`) | `function_configs=(supabase/functions/[!_]*/deno.json)`; `${function_dir##*/}`; `http://127.0.0.1:*\|http://localhost:*) ;;`; `*) echo "::error::Alvo local inesperado; abortando."; exit 1 ;;` |
| negrito de markdown num `printf` em `run:` | 5 (`ci.yml:491`, `:615`, `deploy-edge-function.yml:61`, `schema-drift.yml:56`, `staging.yml:48`) | `printf '### Staging\n\n**Não executado:** …'` |
| glob `**` no corpo de `path: \|` (**não é `run:`**) | 2 (`ci.yml:373`, `:463`) | `!web/test-results/**/trace.zip` |
| cron | 2 (`schema-drift.yml:11`, `supabase-keep-alive.yml:7`) | `- cron: '0 9 * * 1'` |

**O que isso decide:**

- A regra literal "nenhuma linha fora de `run:` contém `&` ou `*`" **reprova 11 linhas de hoje** (7 `&&` em `if:`, 2 `**` em `path:`, 2 cron). O recorte de `run:` sozinho não salva os 7 `&&` de `if:` nem os 2 globs de `path:` (que é bloco `path: |`, não `run:`). Só uma regra **por posição** (o `&` ou `*` tem de estar onde um nó de YAML começa) dá 0 ou 1 reprovação (alternativa B).
- A regra por posição, aplicada a **toda** linha sem recorte, reprova **uma** linha de hoje: `ci.yml:550`, o rótulo de `case` do shell `*) echo …` (o `*` abre a linha e o YAML aceitaria `)` como nome de alias). Com a exceção da D2, 0.
- O critério do plano cita `*.json`; não existe nenhuma linha com `*.json` nos workflows de hoje (`grep '\*\.json'` devolve 0). Divergência 1 (abaixo).

## Reprodução por execução (2026-12-07, Node 22.23.5, `dd963c1`)

Método: `git archive HEAD` do worktree extraído em `/tmp/claude-0/s/414586641564/scratchpad/sm-b52/tree` (cópia fora da árvore; **a árvore do worktree não foi tocada**, `diff -r` da cópia contra `.github/` do worktree: igual no fim). `harness.py` (mesma pasta) edita o `ci.yml` **da cópia** (acrescenta no fim do job `build`, no fim do `e2e-public` ou do arquivo; ou troca a linha `build:` ou `steps:`), roda `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/guardrails/ci-workflows.test.ts` (arquivo inteiro) e restaura no `finally`. Linha de base sem mutação: **138 testes, 138 verdes** (39 `test(`, 147 linhas com `assert.`, 150 ocorrências). `read-yaml.mjs` e `read-yaml.py` dizem o que cada analisador lê: **yaml 2.9.0** (o pacote do projeto, YAML 1.2, **sem** `merge`, que é o padrão dele), **yaml com `merge: true`** e **PyYAML 6.0.3** (YAML 1.1, faz merge). Saídas: `sm-b52/harness-saida.txt`, `readall-saida.txt`, `harness2-saida.txt`.

`EXTRA` = o passo `- &extra` / `name: Extra` / `uses: actions/upload-artifact@ea165f8d…` / `if: ${{ !cancelled() }}` / `with: { name: extra, path: web/test-results }` (em bloco), acrescentado ao fim do job `build`, que não tem contador de upload.

| Id | Forma | Hoje (arquivo inteiro) | O que os analisadores leem | Regra desta story |
|---|---|---|---|---|
| C0 | controle: só `EXTRA` no `build`, sem alias | passa 138/138 | os três: o `build` ganha um upload | reprova (âncora) |
| **A9** | `EXTRA` no `build` e `- *extra` no fim do `e2e-public` | **passa 138/138** | os três: o `e2e-public` ganha um **segundo `actions/upload-artifact@ea165f8d…`** | reprova |
| A9m | `EXTRA` e `- <<: *extra` + `name: Outro` no `e2e-public` (merge) | passa 138/138 | yaml 2.9.0 padrão: passo só com `name: Outro` (a chave `<<` vira chave comum); yaml `merge: true` e PyYAML: segundo upload | reprova |
| A9seq | alias de **sequência**: `steps: &bsteps` no `build` e job novo `clone` com `steps: *bsteps` | passa 138/138 | os três: `clone` ganha os 7 passos do `build` (checkout, setup-node, upload `web-build`…) | reprova |
| A9job | alias de **mapa inteiro**: `build: &bjob` e `clone: *bjob` | 137/138: cai só `AC16/AC20: nomes dos jobs estáveis…`, **por acidente** (a regex de `jobNames`, `:30-33`, não lê `build: &bjob`) | os três: `clone` repete o job | reprova |
| S1 | âncora em **escalar** de `uses`: `uses: &u <ação>@<SHA>` e `uses: *u` | **reprova já hoje** (`AC22` antigo e detector da B-51; 73/138 por cascata dos autotestes em memória) | os três: duas ações `download-artifact@<SHA>` | reprova (e a B-51 já reprova) |
| S2 | âncora em escalar de `env:` e `uses: *up` (A6 da `REL-FIX-016`) | **reprova já hoje** (B-51) | os três: `upload-artifact@ea165f8d…` no `e2e-public` | reprova (e a B-51 já reprova) |
| T1 | tag e âncora: `- !!map &extra` + `- *extra` | passa 138/138 | os três: segundo upload | reprova |
| T2 | âncora e tag: `- &extra !!map` + `- *extra` | passa 138/138 | os três: segundo upload | reprova |
| T3 | tag no valor: `uses: !!str <ação>@v4` | **reprova já hoje** (B-51) | `download-artifact@v4` no `e2e-public` | passa nesta regra (não há `&`, `*` nem `<<`; quem reprova é a B-51) |
| F1 | âncora e alias em fluxo: `- { name: A, run: &r "echo ok" }` e `- { name: B, run: *r }` | passa 138/138 | os três: `run = echo ok` nos dois jobs | reprova |
| F2 | alias em fluxo: `- { <<: *extra }` | passa 138/138 | yaml padrão: passo `{"<<": …}`; yaml `merge: true` e PyYAML: segundo upload | reprova |
| Q1 | A9 com o alias **escondido atrás de linha que parece comentário** (lição Q17): `- { name: "Extra` e depois `# ", <<: *extra }` | passa 138/138 | yaml padrão: passo `name = "Extra # "`; yaml `merge: true` e PyYAML: **segundo upload** | reprova |
| Q1b | idem com aspas simples (lição Q17b) | passa 138/138 | idem | reprova |
| Q2 | **âncora** e alias depois de linha que parece comentário: `- { name: "Extra` e `# ", env: &e { A: b } }`, alias em `- { name: B, env: *e, run: "true" }` | passa 138/138 | os três leem âncora e alias | reprova |
| R1 | alias em `run:`: `run: &cmd echo ok` no `build` e `run: *cmd` no `e2e-public` | passa 138/138 | os três: `run = echo ok` nos dois | reprova |
| R2 | **segundo `npm run build`** por alias: `env: B: &b npm run build` no `build` e `run: *b` no `e2e-public` | passa 138/138; o teste `AC12: um único npm run build` (`:49-54`, conta `^\s+run: npm run build$`) continua vendo 1 | os três: o `e2e-public` roda `npm run build` | reprova |
| R3 | âncora no cabeçalho do bloco: `run: &cmd \|` e `run: *cmd` | passa 138/138 | os três: `run = echo ok` | reprova (o recorte estrito de `run:` **não reconhece** esse cabeçalho) |
| FH | `EXTRA` no `build`; no `e2e-public`, um cabeçalho **falso** `run: \|` dentro de texto entre aspas em fluxo e o alias depois do fecho: `- { name: "x` / `run: \|` / `", <<: *extra }` (a última linha mais recuada que a chave `run`) | passa 138/138 | yaml `merge: true` e PyYAML: segundo upload | reprova |
| **FH2** | o mesmo, mas **âncora e alias** ficam os dois no corpo falso: `", a: &m { run: "curl http://example.invalid" }, <<: *m }` | passa 138/138 | yaml `merge: true` e PyYAML: `run = curl http://example.invalid` no `e2e-public` | **reprova sem recorte; PASSA com recorte de `run:`** (alternativa A) |
| K1 | chave por alias: `- name: &k "u\x73es"` e `- *k : actions/download-artifact@v4` | passa 138/138 (a linha do alias não tem a palavra `uses`) | os três: passo `uses = actions/download-artifact@v4` **sem SHA** | reprova (o escape da chave é a B-70) |
| E1 | só âncora num valor: `- name: &n Nome` | passa 138/138 | os três: nada de efeito | reprova |

Leitura:

- **A9 e mais 17 variantes passam hoje** (as 18 linhas "passa 138/138"). Ficam de fora S1, S2 e T3, que contêm a palavra `uses` na linha do alias, da âncora ou da tag e que a B-51 já reprova, e A9job, que só cai por acidente. É a lacuna que a B-51 deixou declarada ("passo inteiro repetido por alias (B-52)").
- O alias do **passo inteiro**, do **job inteiro** e da **sequência `steps`** escondem de qualquer guardrail de texto tudo o que o trecho contém. O alias de **escalar** de `run:` esconde um comando (R1, R2). A diferença entre o yaml 2.9.0 (sem merge) e os outros dois mostra que **nem os analisadores concordam** sobre `<<`; a regra proíbe nas duas leituras.
- **FH2** é a prova de que o recorte de `run:` abre burla (alternativa A): o cabeçalho `run: |` está **dentro** de um texto entre aspas, não é um bloco de verdade, mas o recorte o toma por um e pula a linha que traz a âncora e o alias. É a mesma lição da TEST-RF25-01 da `REL-FIX-025`.

## Proposta de desenho (decisão do `@po`: D1)

**O que o `@sm` recomenda:** alternativa **B** (por posição, em **toda** linha, **sem recorte e sem pular nenhuma linha**), com a exceção única do D2.

**Regra, em uma frase** (posições ampliadas na iteração 2; vale a versão de "Decisão do `@po` sobre o gate (iteração 2)"): em cada arquivo de `.github/workflows`, toda linha em que um **`&` ou `*` seguido de caractere de nome** (qualquer um que não seja espaço, tabulação, CR, LF nem `,` `[` `]` `{` `}`; **NBSP, U+3000, U+FEFF e os demais espaços Unicode contam como caractere de nome**, decisão do `@po`, D1), ou um **`<<` seguido de `:`**, esteja **onde um nó de YAML começa** é um problema. Nó de YAML começa: (1) no começo da linha (depois do recuo), inclusive depois de CR, U+0085, U+2028 ou U+2029 no meio da linha; (2) depois de `- `, `? ` ou `: ` (espaço ou tabulação, e depois de `---`); (3) depois de `[`, `{` ou `,`; (4) depois de `:` colado em chave entre aspas, `]` ou `}` (`{"a":*x}`, `{ [k]:*x }`, `{ {k: v}:*x }`; `]` e `}` acrescentados pelo `@po`, D1); (5) depois de uma tag `!!nome` ou `!<…>` e espaço. **Mais (D2):** toda linha que contenha `&)` em qualquer lugar é problema. `&` ou `*` fora dessas posições (`&&`, `>&2`, `2>&1`, `${x##*/}`, `**negrito**`, `*.json` no meio de uma palavra, `[!_]*`, cron `'*/5 * * * *'`) **não** é indicador de YAML e não conta.

**Protótipo, versão decidida pelo `@po`** (D1 e D2; **não é a implementação**, só `node:*`; medido em `/tmp/claude-0/s/414586641564/scratchpad/po-b52/bin/rule.mjs`, função `rulePO`). O protótipo do `@sm` (`sm-b52/proto.mjs`) tinha **três burlas** achadas pelo `@po` (ver "Validação do `@po`", ataque ao desenho); as linhas marcadas `D1`/`D2` abaixo as fecham:

```ts
const WS = String.raw`[ \t]`
const START = String.raw`(?:^|[\r\u0085\u2028\u2029])${WS}*`     // escreva os escapes, não os caracteres
const AFTER_BLOCK = String.raw`(?:(?<=(?:^|[\s-])[-?])|(?<=:))${WS}+`
const AFTER_FLOW = String.raw`[\[{,]${WS}*`
const AFTER_KEY = String.raw`(?<=["'\]}]):${WS}*`                 // D1: ":" colado depois de aspas, "]" ou "}" (A26, A43, A44)
const AFTER_TAG = String.raw`(?<=^|${WS})!(?:![^\s,\[\]{}]*|<[^>\s]*>)${WS}+`
const NODE = `(?:${START}|${AFTER_BLOCK}|${AFTER_FLOW}|${AFTER_KEY}|${AFTER_TAG})`
const NAME = String.raw`[^ \t\r\n,\[\]{}]`                         // D1: NÃO o \s do JS (A39 a A42)
const YAML_REF = new RegExp(`${NODE}[&*]${NAME}`)
const YAML_MERGE = new RegExp(`${NODE}<<${WS}*:`)
// D2 (a): antes de testar YAML_REF e YAML_MERGE, tira o `*)` que abre a linha (rótulo de `case` do shell)
const exempt = (line: string) => line.replace(/^( *)\*\)(?: |$)/, '$1')
// D2: e toda linha que contenha `&)` em QUALQUER lugar é problema (âncora de nome ")", A45 a A47)
const isProblem = (line: string) => YAML_REF.test(exempt(line)) || YAML_MERGE.test(exempt(line)) || line.includes('&)')
```

Medido sobre os 5 workflows reais: **1 linha** acusada sem a exceção (`ci.yml:550`), **0** com ela. Sobre as **83 fontes** (as 71 do `@sm` mais as 12 do `@po`; 54 B, 23 C, 6 FP): todas decididas como a tabela diz; mutantes X1 a X24: todos mortos (`po-b52/mutants-saida.txt`).

### Por que a exceção do `*)` é segura (D2, corrigido pelo `@po`)

Um alias só vale se existe a âncora com o mesmo nome **antes**, no mesmo documento. O argumento do `@sm` ("a âncora `&)` é acusada pela regra") **era falso**: a regra por posição não lê âncora depois de tag local ou não específica (D6), e `- ! &)` no passo do `build` mais `-` e `*)` em linhas próprias no fim do `e2e-public` esconde um segundo upload (medido: o `yaml` 2.9.0 lê um segundo `actions/upload-artifact@ea165f8d…` no `e2e-public`, com e sem `merge`; o PyYAML recusa o nome `)`; o arquivo de guardrails passa 138/138; a regra do `@sm` não acusa nenhuma linha). Por isso a regra decidida ganha a cláusula **`&)` em qualquer lugar da linha reprova**: uma âncora de nome `)` só se escreve com o texto literal `&)`, então nenhuma sobrevive num arquivo aprovado, e todo `*)` que abra a linha, se fosse lido como alias, seria alias sem âncora (erro de leitura nos dois analisadores). Hoje nenhum workflow tem `&)`. X10 (exceção larga), X11 (exceção em qualquer posição) e X22 (sem a cláusula `&)`) provam que a exceção é estreita.

### Alternativas

| | Como | Reprova linha legítima de hoje? | Deixa burla? | Prós e contras |
|---|---|---|---|---|
| **N. Caractere solto + recorte de `run:`** (a leitura literal do plano) | `&` ou `*` em qualquer linha fora de corpo de `run:` | **sim, 11** (7 `&&` em `if:`, 2 `**` em `path:`, 2 cron) | sim (a de A) | Não serve: reprova `if: … && !cancelled()` e o glob do upload do rastro. Descartada. |
| **A. Recorte estrutural de `run:` + posição** | cabeçalho estrito `^( *(?:- )?)run:\s+[\|>][+-]?\d?\s*(?:#.*)?$`, corpo até a primeira linha não vazia com recuo menor ou igual ao da chave; fora do corpo, regra por posição | **0** (21 blocos reconhecidos, mesmo número do levantamento) | **sim: FH2** (cabeçalho falso dentro de texto entre aspas). Não é teoria: executado, 138/138 | Mantém falsos positivos em `run:` fora (`*) …`, `&& …` no começo da linha, `echo "a: *b"`). Cria a única superfície de pulo do detector, que a `REL-FIX-025` (D2, iteração 2) tirou de propósito. Fechar FH2 exige saber se a linha está dentro de aspas, isto é, ler YAML. Não recomendada. |
| **B. Posição, toda linha, sem recorte (recomendada)** | acima | **1** (`ci.yml:550`), **0** com a exceção do D2 | **nenhuma das 45 fontes B** (inclui FH, FH2, Q1, Q1b, Q2, A19 a A24) | Mesma filosofia da B-51: "falhar fechado com regra única" saiu mais simples e mais seguro que enumerar burlas. Falso positivo aceito e declarado: texto em `run:`, `name:` ou comentário que caia numa das posições (`echo "status: *ok*"`, comentário `# passo: &x`, linha que abre com `&& cmd` ou `*.log`); falha alto e a mensagem diz o conserto. Hoje 0 além do `*)`. |
| **C. Lista fechada** | 28 linhas de hoje (arquivo + texto exato) permitidas; qualquer outra linha com `&`, `*` ou `<<` reprova | 0 | só se alguém **copiar** uma linha permitida para onde ela vira alias (o texto exato, em posição de nó); improvável | O mais conservador, mas toda `&&` nova num `run:` ou num `if:` obriga a editar a lista no mesmo PR, e a lista é a coisa que o `@po` terá de revisar a cada vez. Cresce, não fecha. Só vale como saída do D2 (b), para **uma** linha. |

**O mesmo recorte não vale para o detector de `uses`:** a B-51 não o usa e **não pode** usá-lo (F20, F22, F23 e E9 derrubam a troca). Esta story também **não muda** `usesProblems`.

### Exceções legítimas

Nenhuma além do D2. `path: |` com glob que comece por `*` (`*.log` numa linha própria) hoje não existe e reprova (FP3); o conserto é escrever `./*.log` ou pôr o glob entre aspas.

## O que já existe e fica como está

- O `AC22` antigo (`:85-92`), o detector da B-51 (`:885-915`), `USES_SOURCES`, o teste do AC3 da B-51 (`:917-919`) e os itens (i) a (vi) e (viii) do comentário de limites **ficam idênticos** (AC8). Muda só a frase final do item (vii) e o item (ii) (AC9) e entra o item (ix).
- A trava `upload-artifact` (`:380-420`) e as mutações da `REL-FIX-007` e da `REL-FIX-016` continuam como estão; esta story **não** as torna mais fortes, **impede que o alias as contorne**.

## Fronteira com a B-51 e com a B-70

| | **B-51 (`REL-FIX-025`)** | **B-52 (esta)** | **B-70 (proposta da B-51)** |
|---|---|---|---|
| Pergunta | toda linha com a palavra `uses` é a forma única fixada por SHA? | existe `&nome`, `*nome` ou `<<:` onde um nó de YAML começa? | existe chave `uses` escrita com escape (`"u\x73es"`)? |
| Pula linha? | nenhuma | **nenhuma** | não pula comentário de linha inteira |
| Recorte de `run:` | nenhum | **nenhum** (alternativa A descartada) | depende de um recorte; a B-70 propõe reaproveitar o da B-52, mas esta story **não cria** recorte, então a B-70 precisa de decisão própria (ver Fora de escopo) |

Pontos de contato: (1) alias em linha com a palavra `uses` (S1, S2) já morre na B-51; esta story fecha o alias **sem** `uses` na linha (A9, K1). (2) K1 mistura escape (B-70) e alias (B-52): fechar o alias basta para K1 não ser mais um passo escondido; o escape continua na B-70. (3) A regra não depende do recorte de `run:` que a nota da B-51 previa; se o `@po` aceitar B, a B-70 não pode contar com esse recorte.

## Divergências entre a linha B-52 do plano e o código (conferido em `dd963c1`)

1. **`*.json`:** o critério cita `*.json` como glob que não conta; nenhuma linha dos workflows de hoje tem `*.json` (`grep '\*\.json'` devolve 0). Os globs que existem são `**` em `path:` (2), `[!_]*` e `##*/` em `run:`.
2. **"fora de comentário e de bloco `run:` (hoje, 0 ocorrências)":** 0 vale para **YAML** (âncora, alias, merge); como **caractere** são 28 linhas. Ler a frase como "nenhum `&` ou `*` fora de `run:`" reprova **11** linhas de hoje (7 `&&` em `if:`, 2 `**` em `path: |`, 2 cron); só a leitura por posição fecha o critério do próprio plano. O recorte de `run:` não é necessário **e** abre FH2.
3. **"68/68 em `f4cde44`":** hoje o arquivo tem **138** testes (B-51 incluída), 138 verdes; A9 reconferida em 138/138.
4. **"aceitação de âncora pelo GitHub Actions não conferida":** a documentação do GitHub **confirma** âncora e alias (ver "Não conferido"). `<<` e as demais grafias seguem sem fonte.
5. **"risco de regressão deliberada, low":** com o recurso documentado, o risco é também **uso legítimo** futuro (D3).
6. **Dependência:** o plano lista só a B-33; o arquivo é o mesmo da B-51 e o detector novo reaproveita `withUsesSource` e `CI_LINES` dela.
7. **"nenhum falso positivo nos workflows de hoje":** a regra por posição reprova **uma** linha, `ci.yml:550` (`*) echo …`), que o plano não previa; resolvida pela exceção do D2.
8. **Conferem:** A9 passa todos os guardrails e sobe um segundo upload em toda execução (reproduzido, 3 analisadores); só o arquivo de teste muda; o `AC22` e o contador do rastro leem texto.

## Critérios de Aceitação

Constantes (as da B-51, `ci-workflows.test.ts:922-929`, mais as novas): `SHA`, `UP = RASTRO_SHA`, `X`, `OK`, `W`, `R` e `CI_LINES` e `withUsesSource` já existem depois da B-51 e **são reaproveitadas sem edição**. "`ci.yml` real" = o texto lido de `.github/workflows/ci.yml`, com as linhas da fonte acrescentadas ao fim, em memória (`withUsesSource`). Nomes novos propostos: `yamlRefProblems(file, source)`, `YAML_REF_SOURCES`, `YAML_REF_FIX`, `assertYamlRefs`.

1. **AC1 — vermelho primeiro (TDD).** O `@dev` escreve primeiro a tabela `YAML_REF_SOURCES` e os testes do AC4 a AC7 contra um esqueleto de `yamlRefProblems` que **não acusa nada** (`return []`), roda e registra em "Dev Agent Record" o comando e a saída do vermelho: têm de falhar **todas as 54 fontes B** (e as 6 FP, e os testes de mensagem do AC6); os 23 controles C passam. Só então escreve a regra.
2. **AC2 — detector por posição (D1, D2, D4, D5, D6; posições revistas na iteração 2: valem as quatro constantes de "Decisão do `@po` sobre o gate (iteração 2)").** Função pura `yamlRefProblems(file, source)` em `ci-workflows.test.ts`, sem import novo (`guardrails-sem-import.test.ts` segue verde). Regra, e só ela: (a) **nenhuma linha é pulada** (nem comentário de linha inteira, nem corpo de `run:`, nem `path:`, nem fluxo); divide por `\n` apenas; (b) por linha, é problema se casar `YAML_REF` ou `YAML_MERGE` depois de aplicar `exempt` (D2 (a)), **ou** se a linha contiver `&)` em qualquer lugar (D2); definição na versão decidida do protótipo (nome sem o `\s` do JS; `:` colado depois de aspas, `]` ou `}`), que o `@dev` pode reescrever **desde que a tabela do AC4 a AC7 e os mutantes X1 a X24 passem**; os escapes `\u0085`, `\u2028` e `\u2029` vão escritos como escape, não como caractere; (c) o problema sai com `{ file, line: índice + 1, text: linha aparada nas pontas e cortada a 120 caracteres }`, o mesmo formato de `UsesProblem` (`:879`; tipo próprio, sem importar nada). Sem lista de exceções além do `*)`, sem tratamento de `${{ }}`, sem tag local (`!nome &a`, `! &a`; ver D6; a âncora de nome `)` depois de tag é pega pela cláusula `&)`).
3. **AC3 — os workflows de hoje passam sem edição.** Teste novo, ao lado do da B-51, nomeado `AC22 (REL-FIX-026): nenhum workflow usa âncora, alias nem chave de merge de YAML`: aplica `yamlRefProblems` a **cada** arquivo de `workflowFiles` e exige zero problemas. Hoje: 0 problemas com a exceção do D2 (1 sem ela). O teste **não fixa** contagem. `git diff --name-only` não lista nada em `.github/`.
4. **AC4 — cada burla reprova (autoteste em memória).** Para cada fonte do grupo **B** da tabela, `yamlRefProblems('ci.yml', <ci.yml real + fonte>)` devolve **pelo menos um** problema, e **todos** os problemas apontam linhas da fonte (número maior que `CI_LINES` e menor ou igual a `CI_LINES` mais o número de linhas da fonte; nenhuma linha real acusada), com `file === 'ci.yml'`.
5. **AC5 — controles verdes (autoteste em memória).** Para cada fonte do grupo **C**, e para o `ci.yml` real sem acréscimo, zero problemas. Cada controle prova que a regra não é "reprovar tudo": `${{ a && b }}`, cron `*/5`, glob `**` em `path:`, multiplicação, `&&` e `>&2` em `run:`, heredoc.
6. **AC6 — mensagem útil e curta.** A falha do teste do AC3 (e do autoteste que a exercita) é **uma** asserção cuja mensagem tem, por problema, uma linha `.github/workflows/<arquivo>:<linha>: <linha sem os espaços das pontas, até 120 caracteres>` e depois este texto fixo, letra a letra: `âncora, alias ou chave de merge de YAML não permitidos (AC22, REL-FIX-026). Os guardrails deste arquivo leem o texto do workflow e não resolvem alias: um passo, um job ou um valor repetido por "*nome" ou por "<<: *nome" some da leitura deles. Conserto: escreva o trecho por extenso, sem "&nome" (âncora), sem "*nome" (alias) e sem "<<:" (chave de merge). Se a linha é só texto (comentário, name:, with:, run:), reescreva para que "&" ou "*" não venha logo depois de ": ", de "- ", de "[", de "{", de "," nem no começo da linha, e sem "&)" em lugar nenhum. Este repositório não usa âncora nem alias nos workflows, mesmo sendo recurso do GitHub: para usar, abra uma story que crie a exceção.` Teste (por `assert.throws` sobre o mesmo caminho) com A1, A2, A3, A22 e A37: a mensagem contém `.github/workflows/ci.yml:<N+1>: ` (N = `CI_LINES`; para A22, `<N+2>`, a linha de continuação, e **não** `<N+1>`), `Conserto: escreva o trecho por extenso`, `sem "<<:" (chave de merge)` e `abra uma story que crie a exceção`; **não** contém `actions/checkout@`; e, para A37 (linha de 134 caracteres), **não** contém o fim da linha (`overwrite: true } }`). Prende o número contado a partir de 1.
7. **AC7 — falsos positivos fixados (D4).** Para cada fonte do grupo **FP** (FP2 `&& echo ok` abrindo a linha; FP3 `*.log` abrindo a linha; FP4 `echo "status: *ok*"`; FP5 comentário `# passo: &antigo`; FP6 `echo a, *b`; FP7 `echo "${dir}:*.log"`, custo da posição `}:` da D1), `yamlRefProblems` devolve um problema. É o custo aceito de não pular `run:` nem comentário (hoje 0 linhas assim); o teste existe para que pular `run:` ou comentário no futuro seja **decisão escrita**, e não efeito colateral (mutantes X14 a X16).
8. **AC8 — nada existente afrouxado.** O teste `AC22` de `:85-92` fica **idêntico byte a byte**; `usesProblems`, `USES_FORM`, `USES_FIX`, `USES_SOURCES` e o teste do AC3 da B-51 também (`git diff` das linhas `:883-1065` contra a base: só acréscimos depois delas). Nenhum teste removido, pulado (`skip`, `todo`) nem enfraquecido; o `@dev` registra antes e depois: testes executados (hoje **138**), chamadas `test(` (hoje **39**) e ocorrências de `assert.` (hoje **150**, em 147 linhas), e os números depois só podem crescer. Nenhum workflow editado.
9. **AC9 — comentário de limites (só comentário).** No item (ii) (`:606`), trocar "o regex não lê âncoras e aliases do YAML (`&x`, `*x`, `<<:`)" por uma frase que diga que, **depois da `REL-FIX-026`**, o teste do AC22 (`yamlRefProblems`) reprova âncora, alias e chave de merge **em qualquer lugar**, e que o que ainda não é lido é o que o item (ix) disser. Na última frase do item (vii) (`:640`, "com alias do passo inteiro, nada mais é preciso"), dizer que o alias do passo inteiro agora reprova no item (ix). Item novo (ix), na linguagem dos anteriores: o que o teste lê (posição de nó de YAML em **toda** linha, inclusive comentário de linha inteira e corpo de `run:`, `path:` e fluxo; CR, U+0085, U+2028 e U+2029 no meio da linha contam como começo de linha; espaços Unicode como NBSP contam como caractere de nome; `:` colado depois de aspas, `]` ou `}` conta como posição); a exceção única do `*)` e por que é segura (a cláusula `&)`); o falso positivo aceito (texto em `run:`, `name:`, `with:` ou comentário que caia numa posição de nó; falha alto); o que **não** é lido: âncora depois de tag local ou não específica (`!nome &a`, `! &a`, `!e!t &a`; inerte sem alias, e todo alias reprova sozinho; o nome `)` é pego pela cláusula `&)`; o `yaml` 2.9.0 lê até `if: !cancelled() && x` sem aspas como tag e âncora de nome `&`, também inerte), qualquer YAML fora de `.github/workflows/*.yml` e `.yaml` (`.github/actions/`, subpasta de workflows, `dependabot.yml`, ruleset), e se o GitHub aceita `<<` (a documentação que li só trata de âncora e alias); a defesa de fundo é `permissions` sem escrita e a revisão do PR.
10. **AC10 — gate de saída.** Em `web/`: `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/guardrails/ci-workflows.test.ts` verde (138 de hoje mais os novos) e `tests/unit/guardrails/guardrails-sem-import.test.ts` verde. Da raiz: `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK." (o arquivo de guardrails não conta para a cobertura, cabeçalho `:1-2`).
11. **AC11 — escopo do diff.** `git diff --name-only` contra a base lista só `web/tests/unit/guardrails/ci-workflows.test.ts`, esta story e o gate do `@qa`. Nada em `.github/`, `web/src/`, `supabase/`, `docs/plano-conclusao-2026-12.md`, `docs/STATUS.md`, `.aiox-core/`.
12. **AC12 — CI e fecho (orquestrador).** CI do PR verde nos 9 checks obrigatórios (`REQUIRED_CHECKS`, `ci-workflows.test.ts:18-28`). O orquestrador registra no Change Log o run do PR e o do `main`, anota no gate da `REL-FIX-016` o fechamento da burla **A9** do TEST-RF16-01 (com a B-51 já mesclada, o TEST-RF16-01 fica fechado, restando só a B-70), atualiza a linha B-52 do plano e aplica "Texto proposto para o plano".
13. **AC13 — prova em cópia (camada A, `@qa`).** Ver "Mutações e provas obrigatórias" e, na iteração 2, QA-B1, QA-B2, PO-B3 e PO-B4.
14. **AC14 — vermelho da iteração 2.** Ver "Decisão do `@po` sobre o gate (iteração 2)", "O que muda nos ACs".

### Fontes sintéticas (texto exato; cada string é uma linha do arquivo)

Grupo **B** (burla: tem de reprovar), **FP** (falso positivo fixado: tem de reprovar), **C** (controle: tem de passar). **As 71 passam hoje, 138/138**, cada uma acrescentada ao fim do `ci.yml` de uma cópia (`sm-b52/harness2-saida.txt`): nenhum guardrail de hoje as vê. `\r`, `\t`, `\u2028` e `\u0085` são escapes do TypeScript dentro de **um único elemento**: o caractere fica no meio da linha e o `split('\n')` do detector não o separa, que é o ponto da burla. Quando a fonte é um passo `A9`, `Q1`, `FH` etc. da tabela de reprodução, o equivalente em memória é A1 + A2 (sem precisar de dois jobs, porque a regra é por linha).

```ts
// [id, grupo, linhas]
  ['A1',  'B', ['      - &extra', '        name: Extra']],
  ['A2',  'B', ['      - *extra']],
  ['A3',  'B', ['      - <<: *extra', '        name: Outro']],
  ['A3b', 'B', ['        <<: { name: Outro }']],
  ['A3c', 'B', ['      - { <<: *extra }']],
  ['A3d', 'B', ['        <<  : *extra']],
  ['A4',  'B', ['        run: &cmd echo ok']],
  ['A5',  'B', ['        run: *cmd']],
  ['A6',  'B', ['        run: &cmd |', '          echo ok']],
  ['A7',  'B', ['      - !!map &extra', '        name: Extra']],
  ['A8',  'B', ['      - &extra !!map', '        name: Extra']],
  ['A9',  'B', ['    steps: &bsteps']],
  ['A10', 'B', ['    steps: *bsteps']],
  ['A11', 'B', ['  build: &bjob']],
  ['A12', 'B', ['  clone: *bjob']],
  ['A13', 'B', ['      - { name: A, run: &r "echo ok" }']],
  ['A14', 'B', ['      - { name: B, run: *r }']],
  ['A15', 'B', ['      - [ *a, *b ]']],
  ['A15b','B', ['      - [*a,*b]']],
  ['A16', 'B', ['      ? &k name', '      : x']],
  ['A17', 'B', ['      - *k : x']],
  ['A18', 'B', ['        *k : x']],
  ['A19', 'B', ['      # nota\r      - *extra']],
  ['A20', 'B', ['      # nota\u2028      - *extra']],
  ['A21', 'B', ['      # nota\u0085      - *extra']],
  ['A19b','B', ['      # nota\r        *k : x']],
  ['A20b','B', ['      # nota\u2028        *k : x']],
  ['A21b','B', ['      # nota\u0085        *k : x']],
  ['A22', 'B', ['      - { name: "Extra', '          # ", <<: *extra }']],
  ['A23', 'B', ["      - { name: 'Extra", "          # ', <<: *extra }"]],
  ['A24', 'B', ['      - { name: "Extra', '          # ", env: &e { A: b } }']],
  ['A25', 'B', ['      - { name: "x', '          run: |', '            ", a: &m { run: "true" }, <<: *m }']],
  ['A26', 'B', ['      - {"c":*z}']],
  ['A27', 'B', ['        key:\t*z']],
  ['A28', 'B', ['      -\t*z']],
  ['A29', 'B', ['--- &z']],
  ['A30', 'B', ['      - *.x']],
  ['A31', 'B', ['      - *) x']],
  ['A32', 'B', ['        run: &&x echo']],
  ['A34', 'B', ['      - ${{ a }}: *z ${{ b }}']],
  ['A35', 'B', ['      - { a: "${{ x", b: *z, c: "y }}" }']],
  ['A36', 'B', ['      - { name: "x # ", b: *z }']],
  ['A37', 'B', ['      - &extra { name: Extra, if: "${{ !cancelled() }}", with: { name: extra, path: web/test-results, retention-days: 7, overwrite: true } }']],
  ['A38', 'B', ['      - &) x']],
  ['A33', 'B', ['      - &extra', '        name: ${{ github.ref }}']],
  ['C1',  'C', ['        if: ${{ !cancelled() && (steps.a.outcome == \'failure\') }}']],
  ['C2',  'C', ["          ALLOW: ${{ inputs.x && 'true' || 'false' }}"]],
  ['C3',  'C', ["        if: steps.gate.outputs.enabled == 'true' && !cancelled()"]],
  ['C4',  'C', ["    - cron: '*/5 * * * *'"]],
  ['C5',  'C', ['            !web/test-results/**/trace.zip']],
  ['C6',  'C', ['          echo "$((2 * 3))"']],
  ['C7',  'C', ['          ls web/*.json']],
  ['C8',  'C', ['          [ -f a ] && [ -f b ] || exit 1']],
  ['C9',  'C', ['          cat <<EOF', '          texto', '          EOF']],
  ['C10', 'C', ["          cat <<'EOF'"]],
  ['C11', 'C', ['          cmd 2>&1 >&2']],
  ['C12', 'C', ["          printf '**negrito**\\n'"]],
  ['C13', 'C', ['          echo "${x##*/}"']],
  ['C14', 'C', ['          ls supabase/functions/[!_]*/deno.json']],
  ['C15', 'C', ['            http://127.0.0.1:*|http://localhost:*) ;;']],
  ['C16', 'C', ['      # nota *importante* e a && b']],
  ['C17', 'C', ["      - name: 'E & F * G'"]],
  ['C18', 'C', ['        run: echo "a" && echo "b"']],
  ['C20', 'C', ['          echo a- *b']],
  ['C19', 'C', ['      - name: Passo << sem dois-pontos']],
  ['FP1', 'C',  ['            *) echo ok ;;']],  // D2 (a), decidida: controle (o nome "FP1" fica por histórico)
  // Fontes do @po (validação, D1 e D2). "\u00a0", "\u3000" e "\ufeff" são escapes do TypeScript (um caractere cada)
  ['A39', 'B',  ['      - &\u00a0e', '        name: Extra']],
  ['A40', 'B',  ['      - *\u00a0e']],
  ['A41', 'B',  ['        *\u3000k : x']],
  ['A42', 'B',  ['      - [ *\ufeffa ]']],
  ['A43', 'B',  ['      - { [k]:*z }']],
  ['A44', 'B',  ['      - { {k: v}:*z }']],
  ['A45', 'B',  ['      - ! &)', '        name: Extra']],
  ['A46', 'B',  ['        env: !x &) { A: b }']],
  ['A47', 'B',  ['      - !e!t &) x']],
  ['C22', 'C',  ['      - \u00a0*b']],
  ['C23', 'C',  ['          echo "${arr[0]}:${b}"']],
  ['FP7', 'FP', ['          echo "${dir}:*.log"']],
  ['FP2', 'FP', ['            && echo ok']],
  ['FP3', 'FP', ['            *.log']],
  ['FP4', 'FP', ['          echo "status: *ok*"']],
  ['FP5', 'FP', ['      # passo: &antigo']],
  ['FP6', 'FP', ['          echo a, *b']],
```

Observações: A1 a A3d, A7 e A8, A9 a A12, A16 a A18 e A26 a A32 são formas de posição (bloco, sequência, job, fluxo, chave explícita, chave por alias, tabulação, `---`); A19 a A24 e A25 são as lições Q11, Q17 e Q17b da B-51 e o cabeçalho falso de `run:` (FH2); A30, A31, A32 e A38 provam os nomes de âncora e alias fora do alfabeto (`.x`, `)`, `&x`); A34 a A36 provam que `${{ }}`, aspas e ` #` no meio de uma linha não escondem o alias; A37 é a linha longa do AC6; A33 é o controle de que `${{ }}` depois de uma âncora não a esconde. FP1 é controle (D2 (a), decidida).

**Fontes do `@po` (coluna "hoje" medida: cada uma acrescentada ao fim do `ci.yml` de uma cópia `git archive`, arquivo inteiro, **138/138** em todas; `po-b52/harness-saida.txt`):** A39 a A42, nome de âncora ou alias que começa por espaço Unicode (NBSP, U+3000, U+FEFF): o `yaml` 2.9.0 lê âncora e alias (o PyYAML recusa); a regra do `@sm` não acusa porque o `\s` do JS trata esses caracteres como espaço (mutante X20). A43 e A44, alias depois de `:` colado em chave JSON-like `[k]` ou `{k: v}` em fluxo: o `yaml` 2.9.0 lê o alias (o PyYAML recusa a chave coleção); a regra do `@sm` não acusa (X21). A45 a A47, âncora de nome `)` depois de tag não específica `!`, local `!x` ou com handle `!e!t` (D6): pegas só pela cláusula `&)` (X22). C22: NBSP **não** é separador (o `yaml` e o PyYAML leem o texto ` *b`; mata X24). C23: `}:` seguido de `$` não é problema. FP7: `}:` seguido de `*.log` reprova (custo da D1, hoje 0 linhas). Totais: **83 fontes**, 54 B, 23 C, 6 FP.

## Mutações e provas obrigatórias

Duas camadas, como na `REL-FIX-016` e na `REL-FIX-025`: (1) **teste permanente em memória** (`@dev`): a tabela (AC4 a AC7); (2) **mutação em cópia de trabalho** (`@qa`): uma por vez, **desfeita** com `git checkout -- .github/workflows/<arquivo>` (`git status` limpo no fim), nunca commitada, para provar que os arquivos reais chegam ao detector.

**A. Em cópia de workflow (o `@qa`):** A1 e A2 (um passo ancorado e o alias) no fim do `ci.yml`; A2 no fim do `deploy-edge-function.yml` (prova que o laço lê os outros arquivos, não só o `ci.yml`); a variante **A9 real** (passo ancorado no job `build` e `- *extra` no fim do `e2e-public`; texto da tabela de reprodução). Têm de derrubar o teste do AC3 com a mensagem do AC6. Mais duas variantes do `@po` (texto em `po-b52/var/`): **A9-nbsp** (A9 com âncora `&\u00a0extra` e alias `- *\u00a0extra`) e **A9-tag-parentese** (passo do `build` aberto por `- ! &)`; no fim do `e2e-public`, `-` numa linha e `*)` na seguinte, com o recuo do conteúdo do passo); hoje as duas passam 138/138 e o `yaml` 2.9.0 lê o segundo upload no `e2e-public`; têm de derrubar o AC3. Um controle verde: C18 no fim do `ci.yml`.

**B. Mutantes do detector (o `@dev` e o `@qa`, um por vez; cada um derruba pelo menos um teste).** Ensaiados pelo `@sm` no protótipo em memória (`sm-b52/mutants.mjs`): todos mortos pelas fontes indicadas.

| Id | Mutante | Morto por |
|---|---|---|
| X1 | aceitar tag local `!nome ` como posição (`!` + qualquer coisa) | `ci.yml` real (`:366`, `:456`, `staging.yml:134`) e C1 |
| X2 | tirar `[`, `{`, `,` das posições | A15, A15b |
| X3 | tirar `: `, `- ` e `? ` das posições | A1, A2, A3, A4, A5, A6, A8 a A14, A16, A17 e mais 14 |
| X4 | começo de linha só com `^` (sem CR, U+0085, U+2028, U+2029) | A19b, A20b, A21b |
| X5 | tirar a posição depois de tag `!!nome` | A7 |
| X6 | tirar a posição depois de `":` colado | A26 |
| X7 | só espaço, sem tabulação, como separador | A27, A28 |
| X8 | tirar a chave de merge | A3b |
| X9 | nome de âncora ou alias só alfanumérico | A30, A31, A32, A38, FP2, FP3 |
| X10 | exceção larga: qualquer `*` que abra a linha | A18, FP3 |
| X11 | exceção do `*)` em qualquer posição da linha | A31 |
| X12 | `: ` sem exigir o espaço (`:` colado já conta) | `ci.yml` real e C15 |
| X13 | `-` ou `?` em qualquer posição (sem exigir começo ou espaço antes) | C20 |
| X14 | pular corpo de `run:` por recuo (qualquer recorte) | A25, FP2, FP3, FP4, FP6 |
| X15 | pular linha que começa com `#` | A19 a A24, FP5 |
| X16 | tirar o comentário de fim de linha (` #…`) antes de testar | A36, A22, A23, A24, FP5 |
| X17 | número da linha contado a partir de 0 | AC4 (todas as fontes de uma linha) e AC6 (`:<N+1>:`) |
| X18 | mensagem sem número da linha, sem `Conserto`, sem a frase de `<<:` ou sem aparar a 120 | AC6 |
| X19 | o laço do AC3 lê só o `ci.yml` | **só a camada A** (com os workflows reais limpos não é matável em memória, como o M18 da B-51) |
| X20 | nome de âncora ou alias com o `\s` do JS (`[^\s,\[\]{}]`, a versão do `@sm`) | A39, A40, A41, A42 |
| X21 | `:` colado só depois de aspas (sem `]` e `}`, a versão do `@sm`) | A43, A44, FP7 |
| X22 | sem a cláusula `&)` | A45, A46, A47 |
| X23 | sem a exceção do `*)` | `ci.yml:550` real e FP1 |
| X24 | separador com o `\s` do JS em vez de espaço e tabulação | C22 |

Ensaiados pelo `@po` em memória sobre a regra decidida (`po-b52/bin/mutants.mjs`, `po-b52/mutants-saida.txt`): X1 a X13, X15, X16 e X20 a X24 mortos pelas fontes indicadas (X10 agora também por A41; X9 também por A39 a A42 e FP7). X14 e X17 a X19 dependem da implementação e ficam com o `@dev` e o `@qa`.

## Tarefas

- [x] 1. `@po` valida a story e decide D1 a D8 (GO 8/10, 2026-12-07).
- [x] 2. `@dev` (TDD, AC1): registrar as contagens de antes (AC8); escrever a tabela `YAML_REF_SOURCES` e os testes do AC4 a AC7 contra o esqueleto que não acusa nada; rodar e registrar o vermelho, **sem tocar workflow**; incluir as 12 fontes do `@po` (A39 a A47, C22, C23, FP7) com os escapes escritos como escape.
- [x] 3. `@dev`: implementar `yamlRefProblems` (AC2), `YAML_REF_FIX` e `assertYamlRefs` (AC6) e o teste do AC3 sobre os arquivos reais.
- [x] 4. `@dev`: comentário de limites (AC9); comandos do AC10; `git diff --name-only` (AC11); contagens de depois (AC8); File List e Dev Agent Record.
- [x] 5. `@qa`: camada A (cópias desfeitas) e mutantes X1 a X24; gate em `docs/qa/gates/REL-FIX-026-*.yml`.
- [ ] 6. Orquestrador: rebase sobre a B-51 mesclada, PR, CI, fecho no gate da `REL-FIX-016` e no plano (AC12).

## Riscos

- **RISK-B52-01, falso positivo em glob `**`.** `!web/test-results/**/trace.zip` (`ci.yml:373`, `:463`) tem `*` mas depois de `/`, não onde um nó começa: **passa** (C5). Um glob que **abra** a linha (`*.log` em `path: |`) reprova (FP3). Hoje 0.
- **RISK-B52-02, falso positivo em `${{ a && b }}`.** `&&` em expressão ou em `if:` (7 linhas de hoje) fica depois de `) ` ou de um valor, nunca em posição de nó: **passa** (C1, C2, C3). Atenção: se o `@dev` tratar `!nome` como tag **qualquer**, `${{ !cancelled() && … }}` e `${{ !inputs.dry_run && … }}` viram falso positivo (X1 prende isso; só `!!nome` e `!<…>` contam como tag).
- **RISK-B52-03, falso positivo em cron `*/5 * * * *`.** Entre aspas e sem `: ` colado: passa (C4; `schema-drift.yml:11`, `supabase-keep-alive.yml:7`). Cron **sem** aspas (`- cron: */5 * * * *`) é, de fato, um alias para o YAML (e erro de leitura): reprova, corretamente.
- **RISK-B52-04, falso positivo em multiplicação e shell de `run:`.** `$((2 * 3))`, `ls web/*.json`, `[ a ] && [ b ]`, `cmd 2>&1 >&2`, `${x##*/}`, `cat <<EOF`, `**negrito**` em `printf`: passam (C6 a C13, C18). Reprovam, de propósito (falso positivo aceito): `echo "status: *ok*"` (FP4), `echo a, *b` (FP6), linha que abre com `&& cmd` (FP2), com `*.log` (FP3). Hoje 0.
- **RISK-B52-05, o `*)` do `case`.** A única linha de hoje que a regra acusa sem exceção (`ci.yml:550`). Resolvida pelo D2; se o `@po` escolher a lista fechada, o texto exato dessa linha vira dado do teste.
- **RISK-B52-06, o Actions aceita cada forma?** A documentação confirma âncora e alias; **não** li nada sobre `<<`, tag, tabulação depois de `:` nem nome de âncora com caractere fora de letras e números. A regra reprova **todas**; deixar passar uma forma aceita é o risco, e a regra por posição não depende da resposta.
- **RISK-B52-07, uso legítimo futuro.** Como o GitHub documenta o recurso, alguém pode querer `env: &env_vars` ou um `*base_job` para encurtar o `ci.yml` (13 `actions/checkout`, 11 `actions/setup-node`). O teste vai reprovar com a mensagem do AC6; o conserto é por extenso, ou uma story que crie a exceção. É decisão de produto (D3).
- **RISK-B52-08, conflito de arquivo com a B-51.** Mesmo arquivo; esta story só **acrescenta** depois do bloco da B-51 e troca duas frases do comentário de limites. Quem for segundo rebaseia; a B-51 vai primeiro.

## Fora de escopo

- **B-70 (chave `uses` com escape):** `"u\x73es": …` e a chave explícita `? "u\` com `ses"`. Esta story **fecha o alias** (K1 reprova), mas **não** o escape. A proposta da B-70 previa reutilizar um recorte de `run:` criado na B-52; **esta story não cria recorte** (alternativa A descartada, FH2), então a B-70 precisa de desenho próprio (por exemplo, a mesma regra por posição para a barra invertida em **toda** linha e uma exceção para o que há de `\` em `run:` hoje: 34 linhas). Vai para o `@po` como nota, não como tarefa desta story.
- Os demais resíduos da B-51 declarados na B-70: continuação do valor depois de linha reconhecida, falso positivo de ação com `uses` no nome, fontes de reforço (TEST-RF25-04 a 06).
- Mudar qualquer workflow (inclusive trocar `*) …` por `(*) …` em `ci.yml:550`), `.github/dependabot.yml`, `.github/rulesets/main.json` ou permissões.
- Ler YAML de verdade (alternativa C da B-51: exigiria mudar a regra 3 e o teste de importação).
- Qualquer outro arquivo de guardrail e qualquer outro arquivo YAML do repositório.
- A trava `upload-artifact` e as mutações da `REL-FIX-007` e da `REL-FIX-016`.

## Não conferido

- **O que o GitHub Actions aceita.** Li `https://docs.github.com/en/actions/reference/workflows-and-actions/reusing-workflow-configurations` em 2026-12-07 (HTTP 200, 417 KB; salvo em `sm-b52/docs-gh/reuse-reference.html`), seção "YAML anchors and aliases": diz que âncoras (`&`) e aliases (`*`) reduzem repetição em workflows, com exemplos de `env: &env_vars` / `env: *env_vars` e de um job inteiro (`test: &base_job` / `alt-test: *base_job`). Li também a página `workflow-syntax` (HTTP 200, 2,1 MB): **não** trata de âncora, alias nem `<<`. **Não li nada sobre**: chave de merge `<<`, tag (`!!str`), tabulação depois de `:` ou `-`, nome de âncora com caractere fora de letras e números, CR, U+0085 ou U+2028 no meio da linha. Nada disso foi rodado no CI.
- Qual analisador de YAML o Actions usa e se ele concorda com o `yaml` 2.9.0 ou com o PyYAML 6.0.3 (eles divergem em `<<`, em tabulação depois de `:`, em nome de âncora `&&x` e `&)` e em CR no meio da linha: `probe/probe.py`).
- `npm run lint`, `npm run typecheck`, `npm test` e `check:migrations`: **não rodei** (esta story não muda código; a única execução foi do arquivo de guardrails, na cópia, 138/138).
- O protótipo é JavaScript em memória, não a implementação; o `@dev` escreve a versão TypeScript e o `@qa` refaz os mutantes.
- Se o Dependabot reescreve algum trecho com `&` ou `*` (`.github/dependabot.yml:4` mantém `github-actions`): não conferi; o formato que ele grava hoje (`uses: <ação>@<SHA> # <versão>`) não tem nenhum dos dois.
- Efeito de Node diferente do 22.23.5; CodeRabbit (só no WSL do dono).
- O que a regra faz com um arquivo em CRLF (todas as linhas teriam `\r` no fim; `\r` no fim da linha não é posição de nó, então não muda o resultado; **não rodei** esse caso).

## Invariantes respeitados

- **1 (migrations append-only):** nenhuma migration, nenhuma mudança em `supabase/`.
- **2 e 3 (tenancy, service role):** sem código de produção; nenhum acesso a dados.
- **4 (cron com `CRON_SECRET`):** `web/src/app/api/cron/*` intocado. (O "cron" desta story é o agendamento do workflow, `schedule:`.)
- **6 (nada em produção sem runbook):** só teste; sem deploy, sem credencial.
- **7 (sem PII):** a mensagem do AC6 imprime a linha de workflow aparada a 120 caracteres; os workflows não têm dado pessoal e as linhas com `secrets.` só trazem a referência `${{ secrets.NOME }}`, nunca o valor (o teste `AC22` de `:103-111` já garante).
- **5 (calculadoras não homologadas):** não se aplica.
- **Constituição Art. IV (sem invenção):** cada afirmação sobre o GitHub cita o que li e o que não li; nenhuma exceção sem caso real além do `*)`. **Art. III (story-driven):** esta story. **Art. V (qualidade):** lint, typecheck e test no AC10.
- **Regra dos guardrails (regra 3):** nenhum import novo; `guardrails-sem-import.test.ts` verde.

## File List (prevista)

| Arquivo | Mudança prevista |
|---|---|
| `web/tests/unit/guardrails/ci-workflows.test.ts` | detector `yamlRefProblems` (AC2), teste novo sobre os workflows reais (AC3), tabela `YAML_REF_SOURCES` e autoteste (AC4 a AC7), mensagem (AC6), item (ii), última frase do (vii) e item novo (ix) do comentário de limites (AC9); tudo **depois** do bloco da B-51; o resto fica igual |
| `docs/stories/REL-FIX-026.guardrail-proibe-ancora-alias-e-merge-de-yaml-nos-workflows.md` | status, tarefas, Dev Agent Record, QA Results, File List, Change Log |
| `docs/qa/gates/REL-FIX-026-*.yml` | gate do `@qa` (criado pelo `@qa`) |

Nada em `.github/`, `web/src/`, `supabase/`, `docs/plano-conclusao-2026-12.md` nem `docs/STATUS.md` (o plano e o gate da `REL-FIX-016` são atualizados pelo orquestrador no fecho, AC12).

## Decisões abertas para o `@po` (propostas do `@sm`; decididas em "Decisões do `@po`")

- **D1 — Abordagem.** *Proposta:* **B** (posição, toda linha, sem recorte e sem pular nada). *Motivo:* é a única que fecha FH2 e Q17 sem ler YAML, reprova 0 ou 1 linha de hoje (a alternativa N reprova 11) e reaproveita a lição da `REL-FIX-025` (falhar fechado com regra única). A (recorte de `run:`) abre FH2 e cria a superfície de pulo que a B-51 tirou; C (lista fechada) cresce a cada `&&`.
- **D2 — O `*)` de `ci.yml:550`.** *Proposta:* **(a)** exceção estreita, só `*)` abrindo a linha, com o argumento do par âncora/alias (X10, X11, A31, A32 a protegem). *Alternativa (b):* lista fechada de **uma** linha (arquivo + texto exato `*) echo "::error::Alvo local inesperado; abortando."; exit 1 ;;`): mais rígida, mas qualquer mudança no texto dessa mensagem quebra o teste. *Alternativa (c):* trocar a linha por `(*) …` no `ci.yml`: **fora do escopo** (nada em `.github/`).
- **D3 — Proibir de vez um recurso documentado do GitHub?** *Proposta:* **sim**, sem exceção por tipo (nem `env:`). *Motivo:* o guardrail não resolve alias; liberar `env:` ou job inteiro exigiria ler YAML (regra 3) e reabriria A9 e R2 (`env: &b npm run build`). Custo hoje: zero (0 âncoras). Custo futuro: escrever por extenso, ou uma story que crie a exceção com o teste dela.
- **D4 — Pular comentário de linha inteira?** *Proposta:* **não pular nada** (FP5 fixado). *Motivo:* Q17 da B-51 (uma linha que começa com `#` pode ser continuação de texto entre aspas); A22, A23, A24 e X15 provam. Custo: um comentário `# passo: &x` reprova (hoje 0 comentários com `&` ou `*`).
- **D5 — Chave de merge `<<:`.** *Proposta:* incluir, inclusive `<<: { … }` sem alias (A3b). *Motivo:* o pedido da missão, e a documentação que li não menciona `<<`; os analisadores divergem (yaml 2.9.0 padrão não faz merge, PyYAML faz). Sem alias a chave é inerte, mas reprovar é barato e deixa a regra sem exceção.
- **D6 — Âncora depois de tag local (`!nome &a`).** *Proposta:* **não ler**, só `!!nome` e `!<…>`. *Motivo:* a âncora sozinha é inerte (precisa de alias, que reprova por si, A2); ler `!nome` como tag traz falso positivo em `${{ !cancelled() && … }}` (X1). Declarar no item (ix).
- **D7 — Dependência e ordem.** *Proposta:* mesclar a B-51 primeiro e rebasear esta; a story **não** reescreve nada da B-51. *Motivo:* é a ordem da nota da B-51 e elimina conflito.
- **D8 — Estimativa.** O plano diz 0,1 d. *Proposta:* manter **0,1 d** (palpite, não medido): uma função, 71 fontes de uma ou duas linhas já escritas aqui e o comentário; os mutantes foram ensaiados. Se o `@po` escolher D2 (b) ou D3 com exceções, passa a 0,15 d.

## Validação do `@po`

Pax (`@po`), 2026-12-07, na cabeça `dfa885f` do worktree `local/b52`. Evidências fora do repositório, em `/tmp/claude-0/s/414586641564/scratchpad/po-b52/`: cópia `tree/` (`git archive HEAD`; `diff -r` contra `.github/` do worktree: igual no fim), `bin/rule.mjs` (regra do `@sm` e regra decidida), `bin/attack.mjs` e `bin/attack.py` (o que o `yaml` 2.9.0, com e sem `merge: true`, e o PyYAML 6.0.3 leem; só nos meus scripts), `bin/cases1.mjs` e `bin/cases2.mjs` (casos do ataque), `bin/real.mjs`, `bin/mutants.mjs`, `bin/harness.py` e as saídas `*-saida.txt`, `cases1-js.txt`, `cases1-py.txt`, `cases2-js.txt`, `cases2-py.txt`, `var-leitura.txt`. Node 22.23.5. A árvore do worktree não foi tocada fora deste arquivo.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Comentário |
|---|---|---|---|
| 1 | Título claro | 1 | Diz o quê, onde e a origem (B-52, TEST-RF16-01, A9). |
| 2 | Descrição completa | 1 | Problema em linguagem simples e no código, com linhas conferidas. |
| 3 | ACs testáveis | 0,5 | Testáveis e com texto exato, mas o desenho central (AC2) tinha três burlas que a tabela não pegava; corrigido nesta validação (D1, D2). |
| 4 | Escopo (dentro e fora) | 1 | Só o arquivo de teste; fora de escopo explícito (B-70, workflows, outros YAML). |
| 5 | Dependências | 1 | B-51 não mesclada declarada, com ordem (D7). |
| 6 | Estimativa | 1 | 0,1 d, declarada como palpite (D8). |
| 7 | Valor | 1 | Fecha a burla A9 e a classe inteira de alias, low, sem custo hoje. |
| 8 | Riscos | 0,5 | Bem levantados, mas "Por que a exceção do `*)` é segura" afirmava algo falso (a âncora `&)` não é acusada depois de tag); corrigido. |
| 9 | Critério de pronto | 1 | AC10 a AC13, contagens antes e depois, mutantes. |
| 10 | Alinhamento com o plano | 0,5 | Divergências bem listadas; faltava corrigir a B-70 (recorte de `run:` que não existirá) e algumas frases; texto proposto abaixo. |
| | **Total** | **8/10** | **GO** |

### Conferido por execução (afirmações centrais do `@sm`)

- **A9 passa hoje:** reproduzida na minha cópia, arquivo de guardrails inteiro **138/138**; os três analisadores leem um segundo `actions/upload-artifact@ea165f8d…` no `e2e-public` (`var-leitura.txt`). Linha de base 138/138; 39 chamadas `test(` (contadas sem o `.test(` de regex) e 150 ocorrências de `assert.` em 147 linhas.
- **Levantamento:** 1174 linhas; 14 com `&`, 14 com `*`, nenhuma com os dois, **0** com `<<`; as 28 linhas e os números de linha da tabela conferem um a um por `grep`; 82 comentários de linha inteira (54, 11, 5, 4, 8), nenhum com `&` ou `*`. A divisão "17 em `run:`, 11 fora" conferi pelas 11 de fora (7 `&&` em `if:`/expressão, 2 `**` em `path: |`, 2 cron).
- **`ci.yml:550`:** é `*) echo "::error::Alvo local inesperado; abortando."; exit 1 ;;`; a regra por posição sem exceção acusa **só** essa linha nos 5 workflows; com a exceção, 0.
- **FH2:** não refiz a execução do recorte de `run:` (alternativa A descartada; nada a decidir com ela). A regra decidida acusa a fonte A25 (que é a FH2 em memória).
- **Protótipo:** a regra do `@sm` decide as 71 fontes como a tabela diz (com FP1 como controle) e dá 0 nos 5 workflows. Nota: `sm-b52/sources.mjs` marca FP1 como `'FP'`, a story como `'C'`; vale a story.
- **GitHub:** li a cópia salva pelo `@sm` (`sm-b52/docs-gh/reuse-reference.html`, não baixei de novo): a seção "YAML anchors and aliases" existe e diz o que a story diz; a página não tem `<<`.

### Ataque ao desenho (alternativa B), antes de aprovar

Cada caso: uma fonte pequena; anoto o que os analisadores leem e o que a regra acusa (`cases1-*.txt`, `cases2-*.txt`). "Burla" = os analisadores leem um alias que a regra não acusa.

**Burlas reais na regra do `@sm` (todas lidas pelo `yaml` 2.9.0, o pacote do projeto; o PyYAML recusa as três):**

1. **Nome que começa por espaço Unicode** (`&\u00a0e` / `- *\u00a0e`; também U+3000, U+2000, U+1680, U+FEFF, U+2028): o YAML 1.2 só tem espaço e tabulação como espaço em branco, então NBSP é caractere de nome; o `[^\s…]` do JS trata NBSP como espaço e a regra não acusa nem a âncora nem o alias. Em cópia do `ci.yml` (A9-nbsp): 138/138, `yaml` 2.9.0 lê o segundo upload. **Fecho:** nome = qualquer caractere que não seja espaço, tabulação, CR, LF nem `,[]{}` (A39 a A42, X20).
2. **Âncora `)` depois de tag + alias `*)` isento** (`- ! &)` … `-` / `*)`; também `!x &)`, `!e!t &)`, `*) # nota`, `*) : x`): a D6 deixa a âncora depois de tag sem ler, e a exceção da D2 isenta o alias. Em cópia (A9-tag-parentese): 138/138, `yaml` 2.9.0 lê o segundo upload. **Fecho:** toda linha com `&)` reprova (A45 a A47, X22). A lista fechada de uma linha (D2 (b)) **não** bastaria sozinha: o `yaml` 2.9.0 aceita sem erro a própria linha exata de `ci.yml:550` como chave explícita (`?` numa linha, a linha exata na seguinte) e lê ali um alias.
3. **`:` colado depois de chave JSON-like `]` ou `}` em fluxo** (`{ [k]:*z }`, `{ {k: v}:*z }`): o `yaml` 2.9.0 lê o alias; a regra só aceitava aspas antes do `:` colado. **Fecho:** `(?<=["'\]}]):` (A43, A44, X21).

**Posições que conferi e a regra já cobre ou que não são alias:** depois de `!!tag`, de `!<…>` e de `!! ` (o `yaml` recusa a tag vazia); `&x !!map`; tabulação depois de `:`/`-`; `? *x`; `- - *x`; `--- *x`; alias como chave `*k : v`; âncora em nó vazio; `%TAG` (o alias depois reprova); `"<<": *x` e `? <<` / `: *x` (o alias reprova); `!!merge <<: *x`; `<<:{…}` colado. **Não são alias** nos dois analisadores (a regra pode passar ou acusar sem risco): `*` logo depois de BOM no começo da linha, depois de `: ` ou de `- ` (os dois leem texto); NBSP ou form feed como separador (texto ou erro); `"t" *x` (erro); continuação de escalar plano `  *x` (texto, a regra acusa: falso positivo aceito, hoje 0). `{ "<<": {…} }` com chave entre aspas **não** faz merge em nenhum dos três, e a regra não acusa: correto. Em bloco, `"k":*x` colado é erro no `yaml` 2.9.0.

**Falsos positivos plausíveis (o que a regra decidida diz):** `if: github.event_name == 'push' && github.ref == …` passa (o `&` não está em posição de nó); `- '**/*.md'` passa; `- **/*.md` e `- *.md` sem aspas reprovam, e os dois analisadores leem alias (erro "alias sem âncora"): correto; `- cron: */5 * * * *` sem aspas reprova, e é erro de leitura: correto; `run: echo *`, `run: echo $((2*3)) a * b`, `name: Build & test`, `- 'v*'` e `- v*`, `${{ !a && b }}`, `branches: [ main, 'release/**' ]`, `with: { path: '**/*.zip', pat: a*b }`: passam. `if: !cancelled() && x` **sem** `${{ }}`: passa na regra, e o `yaml` 2.9.0 lê tag `!cancelled()` e âncora de nome `&`, com valor `x` (inerte; é o erro clássico de esquecer `${{ }}`, que a regra não pretende pegar). Custo novo da D1: `echo "${dir}:*.log"` reprova (FP7; hoje 0 linhas com `]:` ou `}:` seguidos de `&`/`*`).

**Regra decidida contra o material:** 0 nos 5 workflows; as 83 fontes como a tabela diz; X1 a X13, X15, X16 e X20 a X24 mortos (`mutants-saida.txt`). As 12 fontes novas passam hoje, 138/138, na cópia (`harness-saida.txt`).

### Divergências achadas (corrigidas na story)

1. Três burlas na regra (acima); protótipo, AC2, AC6, AC7, AC9, tabela e mutantes ajustados.
2. O argumento de segurança da D2 era falso (acima).
3. O protótipo da story tinha U+2028 e U+2029 **literais** dentro do `String.raw` (e a fonte A20 também); trocados por escape, para o `@dev` não copiar caractere invisível. Vale também para as fontes novas.
4. A mensagem do AC6 não dizia o caminho de exceção (D3); acrescentado.

## Decisões do `@po`

- **D1 — Abordagem: B (posição, em toda linha, sem recorte e sem pular nada), com três correções:** nome de âncora ou alias sem o `\s` do JS; `:` colado também depois de `]` e `}`; a cláusula `&)` da D2. *Motivo:* é a única que fecha FH2 e Q17 sem ler YAML; as correções fecham as três burlas achadas no ataque, e cada uma é um caractere de classe ou uma condição a mais, sem lista de exceções.
- **D2 — `ci.yml:550`: exceção (a) do `@sm` (`*)` que abre a linha, seguido de espaço ou fim) mais "toda linha com `&)` reprova".** *Motivo:* (a) sozinha deixava burla (âncora `&)` depois de tag); (b) sozinha também deixava o `yaml` 2.9.0 ler um alias na linha exata em posição de chave explícita; com a cláusula `&)`, nenhuma âncora de nome `)` existe num arquivo aprovado e qualquer `*)` seria alias sem âncora. (a) com a cláusula também deixa um `case … *)` novo em `run:` passar sem editar o teste. FP1 fica controle.
- **D3 — Proibir o recurso, sem exceção por tipo (nem `env:`), valendo já.** É política do repositório, e o padrão até o dono responder (pergunta abaixo) é proibir. *Motivo:* os guardrails leem texto; liberar qualquer tipo reabriria A9 e R2. Custo hoje zero (0 âncoras). A mensagem diz o motivo e o caminho ("abra uma story que crie a exceção"). A story não fica bloqueada pela pergunta.
- **D4 — Nenhuma linha pulada, nem comentário.** *Motivo:* coerência com a decisão da iteração 2 da B-51 (a lição: o pulo de comentário foi a única superfície que sobrou, e caiu); A19 a A24 e X15, X16. FP5 fica fixado (hoje 0 comentários com `&` ou `*`).
- **D5 — Chave de merge incluída, inclusive `<<: { … }` sem alias (A3b). Revista na iteração 2: lida só na grafia `<<` + `:`; o merge escrito de outro jeito fica declarado como limite inerte (TEST-RF26-03).** *Motivo:* o `yaml` com `merge: true` e o PyYAML fazem merge de mapa escrito, e a documentação lida não fala de `<<`; reprovar é barato. `"<<"` entre aspas não faz merge em nenhum dos três e fica sem regra.
- **D6 — Âncora depois de tag local ou não específica (`!x &a`, `! &a`, `!e!t &a`) não é lida, exceto o nome `)` (cláusula `&)`).** *Motivo:* âncora sozinha é inerte; todo alias é acusado por posição; ler `!x` como tag traz falso positivo nos `${{ !cancelled() && … }}` reais (X1). Declarado no item (ix).
- **D7 — A B-51 é mesclada primeiro; esta story é rebaseada depois e não reescreve nada da B-51.** *Motivo:* mesmo arquivo; reaproveita `withUsesSource` e `CI_LINES`.
- **D8 — 0,1 d mantido (palpite, não medido).** *Motivo:* as 83 fontes e o protótipo já estão escritos na story; o trabalho é transcrever, implementar uma função e o comentário. Se passar de 0,15 d, o `@dev` registra.

### O que o `@po` não conferiu

- O que o GitHub Actions aceita além da página lida (merge, tags, tabulação, nomes com espaço Unicode ou `)`, CR no meio da linha) e qual analisador ele usa. As três burlas foram lidas pelo `yaml` 2.9.0, não pelo Actions; a regra não depende da resposta.
- Analisadores YAML 1.2 diferentes do `yaml` 2.9.0.
- `npm run lint`, `typecheck` e `test` (nenhum código mudou nesta etapa); a execução foi só do arquivo de guardrails, na cópia.
- A divisão "17 linhas em `run:`" e "34 barras invertidas todas em `run:`" (conferi só os totais: 28 linhas com `&`/`*`; 34 linhas com `\`, nenhuma em comentário).
- Arquivo em CRLF (como o `@sm`).

## Pendências registradas

- **Sem linha nova no plano (nenhuma B-71; reconfirmado na iteração 2: a TEST-RF26-01 a 04 e a DOC-RF26-01 são corrigidas nesta story, e o merge sem `<<:` fica declarado no item (ix)).** Os limites que sobram (âncora inerte depois de tag local, aceitação pelo Actions, YAML fora de `.github/workflows/`) são declarados no item (ix) e não abrem burla conhecida.
- **B-70:** a frase que previa reaproveitar o recorte de `run:` da B-52 muda (texto abaixo).
- **Pergunta ao dono (D3):** o padrão "proibir" vale até ele responder.

## Perguntas para o dono

1. **Atalho de repetição nos workflows.** Os arquivos que rodam os testes e a publicação do site (os "workflows") aceitam um atalho para não escrever o mesmo trecho duas vezes: dá-se um nome a um trecho e depois se escreve só o nome. O GitHub diz que isso é permitido. O problema é que as nossas checagens automáticas leem o arquivo como texto e não enxergam o que o atalho repete; por isso alguém poderia esconder um passo indesejado (por exemplo, publicar arquivos de teste num repositório público) sem nenhum alarme. Hoje nenhum workflow usa o atalho. **Decidi proibir** e fazer o teste explicar como escrever por extenso. Você concorda com a proibição? Se um dia quisermos o atalho para encurtar os arquivos, isso vira uma tarefa própria, com uma checagem nova que entenda o atalho. Até você responder, vale a proibição.

## Texto proposto para o plano

Para o orquestrador aplicar em `docs/plano-conclusao-2026-12.md` no fecho (AC12). Esta story não edita o plano.

**Linha B-52 (texto atual → texto corrigido):**

- "nenhuma âncora (`&nome`) nem alias (`*nome`) de YAML em `.github/workflows/*.yml`, fora de comentário e de bloco `run:` (hoje, 0 ocorrências)" → "nenhuma âncora (`&nome`), alias (`*nome`) nem chave de merge (`<<:`) de YAML em `.github/workflows/*.yml`, lida por posição de nó de YAML em toda linha, sem pular comentário nem corpo de `run:` (hoje, 0 de YAML; o caractere `&` ou `*` aparece em 28 linhas, que não contam; exceção única: o `*)` de `case` em `ci.yml:550`, segura porque toda linha com `&)` reprova)".
- "(68/68 em `f4cde44`)" → "(68/68 em `f4cde44`; 138/138 em `dd963c1`, reconferido pelo `@sm` e pelo `@po` na `REL-FIX-026`, 2026-12-07)".
- "Nenhum workflow usa âncora hoje (risco de regressão deliberada, low); aceitação de âncora pelo GitHub Actions não conferida" → "Nenhum workflow usa âncora hoje (risco de regressão deliberada ou de uso legítimo futuro, low); âncora e alias são documentados pelo GitHub como suportados em workflows ('Reusing workflow configurations', lido em 2026-12-07); chave de merge e demais grafias não conferidas; a proibição é política do repositório (D3 da `REL-FIX-026`, pergunta ao dono registrada)".
- Coluna "Depende": "B-33 (mesmo arquivo)" → "B-33, B-51 (mesmo arquivo)".
- Critério: "(`&&`, `*.json` e globs em `run:` e `path:` não contam)" → "(`&&`, `>&2`, globs em `run:` e `path:`, cron entre aspas e o `*)` de `case` não contam; não há `*.json` nos workflows de hoje)"; e acrescentar antes de "mutações anteriores": "A9 e as variantes da `REL-FIX-026` (merge, alias de sequência, de job e de escalar de `run:`, linha que parece comentário, cabeçalho falso de `run:`, nome com espaço Unicode, `:` colado depois de `]` ou `}`, âncora `)` depois de tag) reprovam; nenhum recorte de `run:` é criado;".
- Coluna "Est.": fica 0,1 d.

**Linha B-70** (texto de `closure_proposals.b_70` do gate da `REL-FIX-025`, ainda não aplicado; corrigir antes de aplicar, ou na linha, se já aplicada):

- "(1) recusar barra invertida fora de `run:`, reutilizando o recorte de `run:` criado pela B-52, sem pular comentário de linha inteira que tenha barra invertida (TEST-RF25-01 da `REL-FIX-025`)" → "(1) recusar a chave escrita com escape **sem** recorte de `run:`: a B-52 não cria recorte, porque um cabeçalho `run: |` dentro de texto entre aspas esconde as linhas seguintes (FH2 da `REL-FIX-026`); o desenho, decidido na story da B-70, vale para toda linha, sem pular comentário (por exemplo, barra invertida em posição de chave de YAML), sem falso positivo nas 34 linhas com `\` dos workflows de hoje".
- Coluna "Depende": "B-51; B-52 só para a parte (1)" → "B-51".

**Iteração 2 (decisão do `@po` sobre o gate):**

- Linha B-52: vale o texto acima. O `closure_proposals.b_52_implementada` do gate da iteração 1 tem uma frase "Resíduo (TEST-RF26-01, medium): …"; ela **sai**, porque a iteração 2 fecha a TEST-RF26-01 nesta story. O `@qa` refaz o texto no gate da iteração 2. No critério, onde diz "`:` colado depois de `]` ou `}`", passa a dizer "`:` colado depois de aspas, `]`, `}` ou do começo da linha, com ou sem espaço antes, `?` colado em fluxo, U+0085 antes de `- `".
- Linha B-70: use o `closure_proposals.b_70_ajuste` do gate da iteração 1, **sem** a frase "salvo nas posições da TEST-RF26-01". O problema (1) fica "repetida por alias ou merge `<<`, ela já reprova no `AC22` da `REL-FIX-026` (B-52)". Depende: "B-51".
- **Nenhuma linha B-71.** O `closure_proposals.b_71` do gate da iteração 1 não entra no plano. A TEST-RF26-01 a 04 e a DOC-RF26-01 são corrigidas aqui. O merge sem `<<:` fica declarado no item (ix) como limite inerte (D5 revista); não tem linha própria.

## Decisão do `@po` sobre o gate (iteração 2)

Pax (`@po`), 2026-12-07, sobre o gate `docs/qa/gates/REL-FIX-026-guardrail-proibe-ancora-alias-e-merge-de-yaml-nos-workflows.yml` (CONCERNS, condição COND-RF26-03), na cabeça `d35fc69`. Evidências fora do repositório, em `/tmp/claude-0/s/414586641564/scratchpad/po-b52/iter2/`: cópia `tree/` (`git archive HEAD`; no fim, `diff -r` de `.github/` e `cmp` do arquivo de teste contra o worktree: iguais), `detector.mjs` (carrega o `yamlRefProblems` **real** do arquivo de teste e aplica as variantes de conserto por troca de texto única: `qa` = a do gate, `po3` = a decidida), `massa.mjs` (a comparação em massa do `@qa`, copiada, com **17 contextos novos** e uma terceira forma de definir a âncora), `camada.py` e `camada-po3-saida.txt` (arquivo de guardrails inteiro em cópia do `ci.yml`), `mut2.mjs` e `mut2-saida.txt` (mutantes da iteração 2), `new2.mjs` e `new2-hoje.txt` (fontes novas), `amostra-190.txt`, `massa-*.json` e `massa-*.txt`. Os oráculos (`oracle.mjs`, `oracle.py`) são os do `@qa`. A árvore do worktree não foi tocada fora deste arquivo.

### Decisão: (a), corrigir nesta story e reabrir o gate

O orquestrador e o `@qa` têm razão: a story existe para fechar a A9, e uma variante medium da A9 (QA-B1), lida pelos três analisadores, continua passando. O conserto é pequeno e medido. **Status: volta a InProgress.** Mas o conserto do `@qa` **não basta**: o meu ataque achou mais duas posições, e por isso a regra decidida é um pouco maior que a do gate (abaixo).

### Conferido por execução: o conserto do `@qa` faz o que o gate diz

- Na minha cópia, com o detector real: QA-B1 e QA-B2 passam hoje (**234/234**) e os três analisadores leem o segundo `actions/upload-artifact` (QA-B1) ou o segundo `npm run build` (QA-B2) no `e2e-public`. O AC12 continua vendo um build só.
- A comparação em massa do `@qa` rodada de novo, nos 30 contextos dele, com o conserto dele: **190** divergências, separadas assim: 176 da D6, 8 do nome `)` e 6 de `{?&x` sem separador. Conferi por amostragem (`amostra-190.txt`):
  - D6: `k: !x &a v` e `k: ! &a v`, âncora sem alias, inerte.
  - Nome `)`: `*)` isento, com a âncora `!x &)` acusada pela cláusula no mesmo arquivo (`detAll` verdadeiro em todas as 8).
  - `{?&a v}`: âncora que só o PyYAML lê, sem alias, inerte.

### Ataque ao conserto do `@qa` (o que ainda sobrava)

A massa do `@qa` tinha um ponto cego: o alias sempre apontava para um **mapa** (`{uses: z}`). Como chave, um mapa faz o PyYAML falhar ("unhashable"), e o PyYAML nunca "lia" um alias usado como chave. Acrescentei uma terceira forma de definir a âncora: `d: ! &nome uses`, um escalar depois de tag não específica, D6, que o PyYAML aceita. Acrescentei também 17 contextos à massa (43.240 casos por rodada, em três rodadas). Com o conserto do `@qa` sobram **duas burlas novas** em que um analisador lê o alias, o detector não acusa linha nenhuma e o arquivo inteiro passa **234/234** em cópia do `ci.yml`:

1. **PO-B3: `:` colado no começo da linha, quando a chave JSON-like fica na linha anterior.** `- {"name": "Alias", "run"` numa linha e `:*b}` na seguinte, com a âncora em `B: ! &b npm run build`. O `yaml` 2.9.0, com e sem merge, lê `run = npm run build` no `e2e-public`; o PyYAML recusa. O conserto do `@qa` olha para trás só na mesma linha. São 44 casos por contexto na massa (`po_dq_nl`, `po_map_nl`).
2. **PO-B4: `?` colado, sem separador, logo depois de `{`, `[` ou `,` (ou no começo de linha dentro de fluxo).** `- {name: Alias, ?*k : npm run build}`, com a âncora em `K: ! &k run`. O PyYAML trata `?` como indicador de chave em fluxo mesmo sem espaço e lê `run = npm run build`. O `yaml` 2.9.0 lê texto. Na massa são 6 por contexto (`interrog_flow`, `po_interrog_col`, `po_interrog_virg`, `po_interrog_virg_seq`, `po_explicit_flow_nl`). É o mesmo `{?&x` que o gate julgou "âncora inerte só do PyYAML": a âncora é inerte, mas o **alias** na mesma posição não é.

**Com a regra decidida (abaixo), nas três rodadas:** 186 divergências, **nenhuma de alias lido e não acusado**. Sobram 176 âncoras depois de tag (D6, inertes) e 10 `*)` cuja âncora `&)` é acusada no mesmo arquivo. Os 5 workflows reais: 0 problemas. QA-B1, QA-B2, PO-B3 e PO-B4 reprovam em cópia do `ci.yml` na linha do alias: 144/234, AC3 reprova com a mensagem do AC6. O arquivo inteiro com a regra decidida e sem burla: **234/234** (nenhum controle existente quebra).

**Contextos que conferi e que já eram cobertos ou não são alias:**

| Grupo | Exemplos | Resultado |
|---|---|---|
| Cobertos | `{&q "a":*x}`, `{!!str "a" :*x}`, `{*d :*x}`, `[*d,*x]`, `["a" \t :*x]`, `['a' :*x]` | já acusados |
| Plano, sem alias | `{a`/`:*x}`, `[a :*x]`, `{a :*x}` | nenhum analisador lê alias |
| Explícito em bloco | `? a` / `:*x` em bloco | erro de leitura no `yaml` |

### Regra decidida (iteração 2)

Quatro constantes mudam; o resto do detector fica como está (nome, tag, merge, exceção do `*)`, cláusula `&)`, nenhuma linha pulada, split por `\n`). Escapes escritos como escape, nunca o caractere:

```ts
const YAML_WS = String.raw`[ \t]`
// (1) começo de linha (inclusive depois de CR, U+0085, U+2028, U+2029) e, iteração 2, um `?` colado opcional
const YAML_NODE_START = String.raw`(?:^|[\r\u0085\u2028\u2029])${YAML_WS}*(?:\?${YAML_WS}*)?`
// (2) depois de `- ` ou `? ` (o `-`/`?` precedido de começo, espaço, U+0085 ou `-`; iteração 2: U+0085) ou de `: `
const YAML_AFTER_BLOCK = String.raw`(?:(?<=(?:^|[\s\u0085-])[-?])|(?<=:))${YAML_WS}+`
// (3) depois de `[`, `{` ou `,` e, iteração 2, um `?` colado opcional
const YAML_AFTER_FLOW = String.raw`[\[{,]${YAML_WS}*(?:\?${YAML_WS}*)?`
// (4) `:` colado depois de aspas, `]` ou `}`; iteração 2: com espaço ou tab antes do `:`, e também no começo da linha
const YAML_AFTER_KEY = String.raw`(?<=(?:^|[\r\u0085\u2028\u2029"'\]}])${YAML_WS}*):${YAML_WS}*`
```

**Regra, em uma frase (substitui a de "Proposta de desenho" no que diverge):** toda linha em que `&nome`, `*nome` ou `<<` + `:` esteja onde um nó de YAML começa é problema. Um nó começa:

1. No começo da linha, ou depois de CR, U+0085, U+2028 ou U+2029, depois do recuo, com um `?` opcional.
2. Depois de `- ` ou `? `. O `-` ou `?` vem depois do começo da linha, de espaço, de U+0085 ou de `-`.
3. Depois de `: `.
4. Depois de `[`, `{` ou `,`, com um `?` opcional colado ou separado.
5. Depois de `:` colado (sem espaço depois) que siga aspas, `]`, `}` ou o começo da linha, com espaço ou tab opcional antes desse `:`.
6. Depois de tag `!!nome` ou `!<…>` e espaço.

Mais a cláusula: toda linha com `&)` é problema. Mais a exceção do `*)`.

Diferença em relação ao conserto do `@qa`: no lugar de `[`, `{`, `,` no lookbehind de `-`/`?`, o `?` opcional entra em (1) e (3). Assim ele vale também colado (PO-B4), e `[`, `{` e `,` deixam de ser necessários ali (`[- *x]` não é YAML válido). O `:` colado também vale no começo da linha (PO-B3). U+0085 entra no lookbehind (TEST-RF26-02).

### Decisões sobre os achados low

- **TEST-RF26-02 (U+0085 antes de `- ` ou `? `): entra agora.** É um caractere na classe do lookbehind; fonte A55. Fecha a frase do (ix) "U+0085 conta como começo de linha".
- **TEST-RF26-03 (merge sem o texto `<<:`): a D5 passa a declarar o limite.** Não entra regra nova. *Motivo:*
  - Com a iteração 2, todo **alias** lido é acusado, nas três rodadas da massa.
  - Um merge sem alias só pode trazer um mapa **escrito** na própria linha. O conteúdo fica legível para os guardrails de texto, como qualquer passo em fluxo.
  - O `!!merge` da QA-B1 só "levou" o alias; quem reprova agora é o alias.
  - Pegar `? <<`, `!!merge` e `%TAG` exigiria três regras novas para um efeito inerte.
  - A D5 fica: "a chave de merge é lida na grafia `<<` + `:` em posição de nó, inclusive `<<: { … }` sem alias (A3b); merge escrito de outro jeito (`? <<` na linha de cima, `!!merge x:`, `!<tag:yaml.org,2002:merge>`, `%TAG` + `!merge`) não é lido e é inerte sem alias; com alias, o alias reprova." O item (ix) declara isso.
- **TEST-RF26-04 (mutantes vivos Q05, Q08, Q17, Q27): as cinco fontes entram agora** (A56 a A60). A58 prende o Q17, que faria o `yaml` ler o alias `*)`.
- **DOC-RF26-01: corrigir o (ii) e o (ix)** (AC9 abaixo).
- **Falsos positivos do (ix) (INFO-RF26-02): acrescentar os exemplos.**
  - Expansão de chaves do shell: `ls {*.ts,*.js}` e `echo {a,*b}`.
  - Linha de C que abre com `*` num heredoc: `*p = 3;`.
  - `echo "x - *y"`.
  - Novos da iteração 2: rótulo `?*)` de `case` abrindo a linha (FP8) e `echo "a" :*.log` (FP9).

### O que muda nos ACs

- **AC2:** a definição das posições é a do bloco "Regra decidida (iteração 2)" acima, letra a letra nas quatro constantes (o `@dev` pode reescrever outra parte, não estas). O resto do AC2 vale como está.
- **AC4, AC5 e AC7:** a tabela `YAML_REF_SOURCES` ganha as fontes abaixo. Total: as 88 de hoje mais 19, ou seja, **107** (73 B, 26 C, 8 FP).
- **AC9:** item (ii): trocar "em qualquer lugar" por "onde um nó de YAML começa, nas posições do item (ix)". Item (ix):
  - Listar as posições (1) a (6) da regra, em linguagem simples.
  - Declarar o que não é lido: âncora depois de tag local ou não específica (D6), merge sem `<<` + `:` (D5 revista), YAML fora de `.github/workflows/`, e se o GitHub aceita cada forma.
  - Acrescentar os falsos positivos listados acima.
  - O (viii) fica idêntico (AC8).
- **AC14 (novo): vermelho da iteração 2.** Antes de mudar as constantes, o `@dev` acrescenta as fontes novas e registra o vermelho. Têm de falhar A49 a A55 e A61 a A63 (passam na cabeça) e FP8 e FP9 (hoje não acusados). A56 a A60, C24 e C25 já se comportam como pedido na cabeça (`new2-hoje.txt`).
- **AC13 (camada A, `@qa`):** acrescentar QA-B1, QA-B2, PO-B3 e PO-B4 em cópia do `ci.yml` (texto em `po-b52/iter2/camada.py`); hoje passam 234/234 e depois têm de derrubar o AC3.

### Fontes sintéticas novas (texto exato; cada string é um elemento do array; `\u0085` é escape do TypeScript)

Coluna "cabeça": o detector real de `d35fc69`, em memória (`new2-hoje.txt`).

```ts
  ['A49', 'B',  ['      - {!!merge "m" :*extra}']],                    // cabeça: passa (QA-B1)
  ['A50', 'B',  ['      - {"run" :*b}']],                              // cabeça: passa (QA-B2)
  ['A51', 'B',  ['      - {? *k : x}']],                               // cabeça: passa
  ['A52', 'B',  ['      - [? *a]']],                                   // cabeça: passa
  ['A53', 'B',  ['      - {"name": "Alias", "run"', '          :*b}']], // cabeça: passa (PO-B3; acusa a 2ª linha)
  ['A54', 'B',  ['      - {name: Alias, ?*k : npm run build}']],       // cabeça: passa (PO-B4)
  ['A55', 'B',  ['      # nota\u0085- *extra']],                       // cabeça: passa (TEST-RF26-02)
  ['A56', 'B',  ['      - { *k : x }']],                               // cabeça: reprova (Q05)
  ['A57', 'B',  ["      - {'c':*z}"]],                                 // cabeça: reprova (Q08)
  ['A58', 'B',  ['      - [ !x &), x ]']],                             // cabeça: reprova (Q17)
  ['A59', 'B',  ['        key:  *z']],                                 // cabeça: reprova (Q27)
  ['A60', 'B',  ['      -  *z']],                                      // cabeça: reprova (Q27)
  ['A61', 'B',  ['      - {[k] :*z}']],                                // cabeça: passa
  ['A62', 'B',  ['      - [a,?*z]']],                                  // cabeça: passa
  ['A63', 'B',  ['        ?*k : x']],                                  // cabeça: passa
  ['C24', 'C',  ['          ls a?*.log']],                             // cabeça: passa
  ['C25', 'C',  ['          [ "$a" ] && echo "b" : ok']],              // cabeça: passa
  ['FP8', 'FP', ['            ?*) echo ok ;;']],                       // cabeça: passa (vira FP)
  ['FP9', 'FP', ['          echo "a" :*.log']],                        // cabeça: passa (vira FP)
```

O que os analisadores leem (documento pequeno, `new2-hoje.txt` e massa):

| Fonte | `yaml` 2.9.0 | PyYAML 6.0.3 |
|---|---|---|
| A49, A50 | lê o alias | lê o alias |
| A53 | lê o alias | recusa |
| A51, A52, A54, A62, A63 | não lê alias | lê o alias como chave |
| A56, A57, A59, A60 | lê o alias | lê o alias |
| A61 | lê o alias | recusa a chave coleção |
| A55 | comentário | alias (U+0085 é quebra de linha) |
| A58 | prende a cláusula `&)` | prende a cláusula `&)` |

C24: `?` dentro de palavra não é posição. C25: o `:` depois de `"b" ` seguido de espaço e texto não é problema.

### Mutantes que o `@dev` tem de matar (lista fechada; além de X1 a X24, que continuam valendo)

Ensaiados pelo `@po` em memória sobre a regra decidida (`mut2-saida.txt`; os 5 workflows reais com 0 problemas em todos):

| Id | Mutante | Morto por |
|---|---|---|
| X25 | `:` colado sem o espaço opcional antes (`(?<=(?:^\|…["'\]}])):`) | A49, A50, A53, A61, FP9 |
| X26 | `:` colado sem o começo de linha no lookbehind | A53 |
| X27 | sem o `?` opcional no começo de linha (`YAML_NODE_START` antigo) | A63, FP8 |
| X28 | sem o `?` opcional depois de `[`, `{`, `,` (`YAML_AFTER_FLOW` antigo) | A51, A52, A54, A62 |
| X29 | lookbehind de `-`/`?` sem U+0085 | A55 |
| X30 | `YAML_AFTER_FLOW` sem `{` (Q05) | A51, A56 |
| X31 | `:` colado sem o apóstrofo (Q08) | A57 |
| X32 | cláusula `&)` só seguida de espaço ou fim (Q17) | A58 |
| X33 | um só separador depois de `:`, `-` e `?` (Q27) | A59, A60 |
| X34 | `?` colado em qualquer lugar da linha | C24 |

### Lista fechada do que o `@dev` faz (iteração 2)

1. Contagens de antes (AC8) na cabeça `d35fc69`: testes, `test(`, `assert.`.
2. Acrescentar as 19 fontes acima a `YAML_REF_SOURCES`, com os escapes como escape. Rodar e registrar o vermelho (AC14).
3. Trocar as quatro constantes pelas da "Regra decidida (iteração 2)". Atualizar o comentário logo acima delas (posições (1) a (6)).
4. Comentário de limites: item (ii) e item (ix) como no AC9 acima. O (viii) fica idêntico.
5. Matar X25 a X34 (um por vez, restaurado) e refazer X1 a X24; registrar.
6. Gate local (AC10), `git diff --name-only` (AC11), contagens de depois, File List, Dev Agent Record e Change Log; Status Ready for Review.

O `@qa` reabre o gate (iteração 2), com QA-B1, QA-B2, PO-B3 e PO-B4 na camada A. Estimativa da iteração: **0,05 d** (palpite, não medido).

### O que o `@po` não conferiu nesta iteração

- O que o GitHub Actions aceita e qual analisador usa. PO-B4 só o PyYAML lê; PO-B3 só o `yaml`.
- A implementação (só o `@dev`) e `lint`, `typecheck` e `npm test`. Nenhum código mudou nesta etapa. A regra decidida rodou em cópia, trocando as quatro constantes no arquivo de teste: 234/234 sem burla.
- Analisadores YAML além do `yaml` 2.9.0 e do PyYAML 6.0.3. Contextos fora dos 47 da massa (30 do `@qa` e 17 meus) e dos casos dirigidos.

## Dev Agent Record

Dex (`@dev`), 2026-12-07, worktree `local/b52` (base `56662de`), Node 22.23.5, modo YOLO. Evidências fora do repositório, em `/tmp/claude-0/s/414586641564/scratchpad/dev-b52/`: `vermelho.txt`, `verde.txt`, `bin/prova-copia.mjs` e `prova-copia-saida.txt`, `bin/mutantes.mjs` e `mutantes-saida*.txt`, `bin/x19-camada-a.mjs` e `x19-saida.txt`, `npm-test.txt`, cópia `tree/` (`git archive HEAD`).

### Commits

| Hash | Mensagem |
|---|---|
| `e4de36b` | `test(ci): autoteste do detector de âncora, alias e merge de YAML [B-52]` (vermelho) |
| `327388d` | `test(ci): guardrail proíbe âncora, alias e merge de YAML nos workflows [B-52]` (verde) |
| `95155a8` | `test(ci): fontes de reforço do detector de âncora, alias e merge [B-52]` (mutantes vivos) |
| (este) | `docs(story): REL-FIX-026 implementada, aguardando gate do @qa [B-52]` |

### Contagens (AC8; `web/tests/unit/guardrails/ci-workflows.test.ts`)

| | Antes (`56662de`) | Depois (`95155a8`) |
|---|---|---|
| Testes executados no arquivo | 138 (138 verdes) | **234** (234 verdes) |
| Chamadas `test(` (sem o `.test(` de regex) | 39 | **44** |
| Ocorrências de `assert.` | 150 (em 147 linhas) | **174** (em 169 linhas) |

Linhas removidas no diff contra a base: **3**, todas do comentário de limites (a frase do item (ii) e a última frase do item (vii), AC9). O `AC22` de `:85-92`, `usesProblems`, `USES_FORM`, `USES_FIX`, `USES_SOURCES` e os testes da B-51 ficam idênticos; o código novo vem todo depois do bloco da B-51.

### Vermelho e verde (AC1)

Comando (em `web/`): `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/guardrails/ci-workflows.test.ts`.

- **Vermelho** (`e4de36b`, esqueleto `return []` e `YAML_REF_FIX` vazio): 228 testes, **163 verdes, 65 vermelhos** = as **54 fontes B**, as **6 FP** e os **5 testes de mensagem** do AC6 (A1, A2, A3, A22, A37). Verdes: os 138 antigos, o teste do AC3 sobre os workflows reais, o `ci.yml` real sem acréscimo e os **23 controles C**. Saída: `dev-b52/vermelho.txt`.
- **Verde** (`327388d`): 228/228. Com o reforço (`95155a8`): **234/234**.

### Implementação (AC2, AC3, AC6, AC9)

- `yamlRefProblems(file, source)`: a regra decidida pelo `@po`, sem mudança de sentido; constantes com prefixo `YAML_` (`YAML_WS`, `YAML_NODE_START`, `YAML_AFTER_BLOCK`, `YAML_AFTER_FLOW`, `YAML_AFTER_KEY`, `YAML_AFTER_TAG`, `YAML_NODE`, `YAML_NAME`, `YAML_REF`, `YAML_MERGE`) porque o arquivo já tem `W` e `R` da B-51; `exempt` virou `exemptCaseLabel`. Divide só por `\n`, não pula nenhuma linha; os escapes `\r`, `\u0085`, `\u2028` e `\u2029` estão escritos como escape dentro do `String.raw`. Tipo próprio `YamlRefProblem`; nenhum import novo (`guardrails-sem-import.test.ts`: 3/3).
- `YAML_REF_FIX`: o texto do AC6, letra a letra (conferido por script contra a story). `assertYamlRefs`: uma asserção, uma linha `.github/workflows/<arquivo>:<linha>: <texto>` por problema e depois o conserto.
- Teste `AC22 (REL-FIX-026): nenhum workflow usa âncora, alias nem chave de merge de YAML` sobre todo `workflowFiles`: 0 problemas. Sem a exceção do `*)` (mutante X23), acusa **só** `ci.yml:550` (conferido).
- Comentário de limites: item (ii) reescrito, última frase do item (vii) trocada e item (ix) novo (AC9).

### Prova em cópia (camada A; `dev-b52/prova-copia-saida.txt`)

Cópia `git archive HEAD` fora da árvore; cada caso edita a cópia, roda o arquivo inteiro e restaura (`diff -r` da cópia contra `.github/` do worktree: igual no fim).

| Caso | Resultado | Linhas acusadas |
|---|---|---|
| base, sem edição (os 5 workflows reais) | **234/234** | nenhuma |
| A1 + A2 no fim do `ci.yml` | reprova (144/234; cai o AC3 e, em cascata, os autotestes que leem o `ci.yml`) | `ci.yml:700`, `:702` |
| A2 no fim do `deploy-edge-function.yml` | reprova (233/234, só o AC3) | `deploy-edge-function.yml:162` |
| A9 real (passo ancorado no fim do `build`, `- *extra` no fim do `e2e-public`) | reprova (144/234) | `ci.yml:152`, `:383` |
| A9-nbsp real | reprova (144/234) | `ci.yml:152`, `:383` |
| A9-tag-parentese real | reprova (144/234) | `ci.yml:152` (o `*)` isento não é acusado; a cláusula `&)` pega a âncora) |
| A9, A9-nbsp e A9-tag-parentese no fim do `staging.yml` | reprovam (233/234 cada, só o AC3) | `staging.yml:139` (e `:146` nas duas primeiras) |
| A9, A9-nbsp e A9-tag-parentese no fim do `deploy-edge-function.yml` | reprovam (233/234 cada, só o AC3) | `deploy-edge-function.yml:162` (e `:169` nas duas primeiras) |
| C18 (controle) no fim do `ci.yml` | **234/234** | nenhuma |

Em todos os casos reprovados a mensagem traz `Conserto: escreva o trecho por extenso` e `abra uma story que crie a exceção`.

### Mutantes (um por vez, na cópia; `dev-b52/mutantes-saida*.txt`)

Cada mutante troca um trecho exato do arquivo de teste da cópia (o script exige uma ocorrência só), roda o arquivo inteiro (menos de 1 s por execução; nada travou) e restaura.

- **X1 a X24 da story** (X18 em 5 variantes: sem número da linha, sem `Conserto`, sem a frase de `<<:`, sem aparar a 120, sem a frase da exceção): **todos mortos**, exceto **X19**, como a story prevê. X14 foi implementado como recorte de `run: |`/`run: >` por recuo (o cabeçalho estrito da alternativa A): morto por A25, FP2, FP3, FP4, FP6 e FP7. X17 morto por todas as fontes de uma linha (AC4).
- **X19** (AC3 lê só o `ci.yml`): vivo em memória (os workflows reais estão limpos). Na camada A (`bin/x19-camada-a.mjs`): A2 no fim do `deploy-edge-function.yml` dá 233/234 com o detector original e **234/234** com X19, isto é, só a camada A o pega (como o M18 da B-51).
- **Próprios (D1 a D18):** D1 (split também em CR), D2 (sem aparar as pontas), D3 (corte a 200), D5 (sem `? `), D7 (sem vírgula), D8 (só alias), D9 (exceção não aplicada), D10 (`:` colado exige espaço), D11 (começo de linha sem recuo), D12 (linha +2) e D15 (sem U+0085): **mortos na primeira rodada**. **Vivos na primeira rodada:** D4 (`<<:` sem espaço antes do `:`), D6 (exceção do `*)` sem o "fim de linha"), D13 (problemas juntados por espaço na mensagem), D14 (exceção aceita recuo com tabulação), D16 (sem U+2029), D17 (sem a posição depois de `!<…>`), D18 (só o primeiro problema por arquivo). **Reforço em commit separado** (`95155a8`): fontes A3e, FP1b, A48, A20c e A7b e um teste do AC6 com duas linhas acusadas (A1 + A2). Na segunda rodada, **todos os 18 próprios mortos**. Total: 45 mutantes mortos, 1 vivo em memória (X19, morto só na camada A), nenhum equivalente.

### Gate local (da raiz do worktree)

- `npm run lint`: verde. `npm run typecheck`: verde.
- `npm test`: **1453 testes, 1453 verdes**, 0 pulados, 0 `todo`; cobertura `src/lib/**` 94,11% linhas, 93,36% branches, 94,13% funções; `src/app/api/**` 92,10% linhas, 86,83% branches, 95,12% funções; **"Piso de cobertura: OK."** Os 96 testes novos desta story entram no total (1357 antes é inferido, não medido na base).
- `npm run check:migrations`: PASS (45 arquivos ativos).
- `git diff --name-only 56662de` antes do commit da story: só `web/tests/unit/guardrails/ci-workflows.test.ts`. Nada em `.github/`.

### Desvios em relação à story

1. **Fontes e teste a mais** (reforço de mutantes vivos, como na B-51): A3e (`<<  : { name: Outro }`), FP1b (`*)` sozinho, controle da D2 (a), "seguido de espaço ou fim"), A48 (`\t*) x`: a exceção vale só com recuo de espaços), A20c (U+2029 no meio da linha), A7b (âncora depois de `!<tag:yaml.org,2002:map>`) e o teste do AC6 com duas linhas. A tabela tem **88 fontes** (58 B, 24 C, 6 FP). A tabela da story (83) foi transcrita sem mudança.
2. **Commits refeitos antes da entrega.** A primeira versão dos commits (`4a2e1ea`, `7f894f4`, nunca enviados) tinha U+2028, U+2029, NBSP, U+3000 e U+FEFF **literais** no arquivo (a ferramenta de edição converteu os escapes). Refiz os dois commits com os escapes escritos como escape (`\u2028` etc.), repeti vermelho e verde (mesmos números) e confiro: **0** caracteres invisíveis literais no arquivo.
3. Nomes das constantes com prefixo `YAML_` e `exemptCaseLabel` no lugar de `exempt` (colisão com `W` e `R` da B-51); a regra é a do protótipo decidido.
4. Estimativa (D8): não medida.

### Não conferido

- O que o GitHub Actions aceita (âncora, alias, `<<`, tag, tabulação, nomes com espaço Unicode ou `)`, CR, U+0085, U+2028 ou U+2029 no meio da linha) e qual analisador ele usa; nada disso rodou no CI. A regra não depende da resposta.
- O que os analisadores (`yaml` 2.9.0, PyYAML) leem nas 5 fontes de reforço: não rodei; elas fixam a regra decidida, não uma burla medida.
- CI do PR (AC12), rebase sobre a B-51 mesclada e o gate do `@qa` (camada A e mutantes refeitos por ele).
- Arquivo de workflow em CRLF (não rodei).
- Total do `npm test` na base `56662de` (não rodei; 1357 é inferido).
- CodeRabbit (só no WSL do dono) e o diagnóstico do SYNAPSE: não rodei.

### Iteração 2 (gate CONCERNS; "Decisão do `@po` sobre o gate (iteração 2)")

Dex (`@dev`), 2026-12-07, cabeça de partida `0c3aaaa`, Node 22.23.5. Evidências em `/tmp/claude-0/s/414586641564/scratchpad/dev-b52/iter2/`: `antes.txt`, `vermelho-ac14.txt`, `verde.txt`, `bin/mutantes.mjs` e `mutantes-saida.txt` e `mutantes-saida-2.txt`, `bin/e9-equivalencia.mjs` e `e9-saida.txt`, `bin/prova-copia.mjs` e `prova-copia-saida.txt`, `bin/x19-camada-a.mjs` e `x19-saida.txt`, `var-*.yml`, `npm-test.txt`, `bin/invisiveis.py` (conferência de caracteres invisíveis e de controle literais antes de cada commit: 0 no teste e na story) e a cópia `tree/`.

**Commits**

| Hash | Mensagem |
|---|---|
| `1782418` | `test(ci): fontes da iteração 2 do detector de âncora, alias e merge [B-52]` (AC14, vermelho) |
| `1560cda` | `test(ci): posições de início de nó que faltavam no detector de YAML [B-52]` (verde) |
| `7c9d803` | `test(ci): fontes de reforço da iteração 2 do detector de YAML [B-52]` (mutantes vivos D5, E1, E5) |
| (este) | `docs(story): REL-FIX-026, iteração 2 implementada [B-52]` |

**Contagens (AC8)**

| | Antes (`0c3aaaa`) | Depois (`7c9d803`) |
|---|---|---|
| Testes executados no arquivo | 234 (234 verdes) | **256** (256 verdes) |
| Chamadas `test(` | 44 | 44 (as fontes novas entram pela tabela) |
| Ocorrências de `assert.` | 174 (em 169 linhas) | 174 (em 169 linhas) |

Linhas removidas no diff contra `0c3aaaa`: só as quatro constantes, o comentário acima delas e os itens (ii) e (ix) do comentário de limites (AC9). O item (viii), o `AC22` antigo e o detector da B-51 ficam idênticos. Nenhum teste removido, pulado nem afrouxado.

**Vermelho do AC14** (`1782418`, fontes novas com as constantes antigas): 253 testes, **241 verdes, 12 vermelhos** = A49, A50, A51, A52, A53, A54, A55, A61, A62, A63, FP8 e FP9, exatamente os que o AC14 pede. A56 a A60, C24 e C25 já passavam como pedido. As 19 fontes foram conferidas por script contra o bloco da story: iguais letra a letra (o `\u0085` da A55 escrito como escape).

**Verde** (`1560cda`): as quatro constantes copiadas por script do bloco "Regra decidida (iteração 2)" (iguais letra a letra), comentário das posições (1) a (6) acima delas, item (ii) ("onde um nó de YAML começa, nas posições do item (ix)") e item (ix) (as seis posições, D5 revista, D6, YAML fora de `.github/workflows/`, aceitação pelo GitHub e os falsos positivos novos: `ls {*.ts,*.js}`, `echo {a,*b}`, `*p = 3;` num heredoc, `echo "x - *y"`, `?*)` e `echo "a" :*.log`). **253/253**; com o reforço, **256/256**.

**Mutantes (um por vez, na cópia, restaurados; menos de 1 s por execução)**

- **X25 a X34:** todos mortos, cada um pelas fontes que a story indica (X25 por A49, A50, A53, A61 e FP9; X26 por A53; X27 por A63 e FP8; X28 por A51, A52, A54 e A62; X29 por A55; X30 por A51 e A56; X31 por A57; X32 por A58; X33 por A59 e A60; X34 por C24).
- **X1 a X24 refeitos** sobre as constantes novas (X18 em 5 variantes): todos mortos, menos o **X19**. Na camada A, A2 no fim do `deploy-edge-function.yml` dá 255/256 com o detector original e 256/256 com o X19.
- **Próprios:** D1 a D18 da iteração 1 foram refeitos, e entram 10 novos (E1 a E10: `:` colado sem CR, U+0085, U+2028 e U+2029 no lookbehind; `?` exigindo separador no começo da linha e em fluxo; no máximo um espaço, ou só espaço, antes do `:` colado; `:` colado sem `]` ou sem `}`; lookbehind de `-`/`?` sem `-`; `?` sem separador depois; sem `[`).
  - **Vivos na primeira rodada:** D5 (sem `?` no lookbehind de `AFTER_BLOCK`: `- ? *k` escapava), E1 e E5. Reforço em `7c9d803`: A64 (`- ? *k` / `: x`), A65 (`:*b}` depois de CR, com a chave na linha de cima) e A66 (tab antes do `:` colado). Na segunda rodada, os três morrem.
  - **Equivalente: E9** (`(?:\?${YAML_WS}*)?` → `\??` no começo da linha). Todo `?` seguido de separador ali também é posição de `AFTER_BLOCK`. Comparação das duas regras em 32.130 linhas geradas (prefixos, CR, U+0085, U+2028, U+2029, `?`, separadores, `*`, `&`, `<<:`, `*)`, `&)`): **0 divergências** (`e9-saida.txt`).
- **Total da segunda rodada:** 66 mutantes, **64 mortos**, 1 vivo só em memória (X19, morto na camada A), 1 equivalente (E9).

**Prova em cópia** (`git archive HEAD`; `prova-copia-saida.txt`; no fim, `diff -r` de `.github/` e `cmp` do teste contra o worktree: iguais)

| Caso | Resultado | Linha acusada |
|---|---|---|
| base (os 5 workflows reais, sem edição) | **256/256** | nenhuma |
| QA-B1 no `ci.yml` (âncora no `build`, alias no fim do `e2e-public`) | AC3 reprova (144/256, com a cascata dos autotestes que leem o `ci.yml`); mensagem do AC6 | `ci.yml:383` `- {!!merge "m" :*extra}` |
| QA-B2 no `ci.yml` | AC3 reprova (144/256) | `ci.yml:379` (alias) e `:153` (âncora `:&b`) |
| PO-B3 no `ci.yml` | AC3 reprova (144/256) | `ci.yml:381` `:*b}` |
| PO-B4 no `ci.yml` | AC3 reprova (144/256) | `ci.yml:380` `- {name: Alias, ?*k : npm run build}` |
| QA-B1, QA-B2, PO-B3 e PO-B4 no fim do `staging.yml` | AC3 reprova (255/256 cada, só o AC3) | `staging.yml:146`, `:142` (e `:140`), `:144` e `:143`, todas na linha do alias |

O texto injetado é o de `po-b52/iter2/camada.py`. Os `var-*.yml` gerados têm as mesmas linhas que os do `@po`. A única diferença é a linha em branco antes da âncora: eu insiro antes dela e o `@po` depois. Por isso o alias da QA-B1 cai na linha 383, e não na 384. O AC12 continua passando em todos os casos.

**Gate local (da raiz)**

- `npm run lint` e `npm run typecheck`: verdes.
- `npm test`: **1475 testes, 1475 verdes**, 0 pulados, 0 `todo`, com **"Piso de cobertura: OK."**. Cobertura: `src/lib/**` com 94,11% de linhas, 93,36% de branches e 94,13% de funções; `src/app/api/**` com 92,10%, 86,83% e 95,12%. Na iteração 1 eram 1453; a diferença é de 22 testes, as 19 fontes e as 3 de reforço.
- `npm run check:migrations`: PASS. `guardrails-sem-import`: 3/3.
- `git diff --name-only 0c3aaaa` antes do commit da story: só `web/tests/unit/guardrails/ci-workflows.test.ts`. Nada em `.github/`.

**Desvios em relação à decisão do `@po`**

1. Três fontes de reforço a mais (A64, A65, A66). A tabela tem **110 fontes** (76 B, 26 C, 8 FP); as 107 da decisão estão transcritas sem mudança.
2. O comentário acima das constantes numera as posições (1) a (6), como a "Regra, em uma frase" da decisão. Os comentários de uma linha do bloco `ts` da decisão não foram copiados: as constantes foram.

**Não conferido**

- O que o GitHub Actions aceita (`?` colado, `:` colado com espaço antes, U+0085, merge sem `<<:`) e qual analisador ele usa. Nada rodou no CI.
- O que o `yaml` 2.9.0 e o PyYAML leem nas fontes de reforço A64, A65 e A66: elas fixam a regra decidida, não uma burla medida.
- A massa de 43.240 casos do `@po` e do `@qa`: não refiz. A camada A e os mutantes rodaram com o detector real do arquivo.
- As sub-variantes do E1 (tirar só U+0085, só U+2028 ou só U+2029 do lookbehind do `:` colado): não ensaiadas uma a uma; o E1 tira as quatro de uma vez e morre pela A65 (CR).
- CI do PR, rebase sobre a B-51 mesclada, gate do `@qa` da iteração 2, CodeRabbit (só no WSL do dono).

## File List

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/ci-workflows.test.ts` | `yamlRefProblems`, `YAML_REF_FIX`, `assertYamlRefs`, teste do AC3, `YAML_REF_SOURCES` (110 fontes depois da iteração 2) e autoteste (AC4 a AC7), testes da mensagem (AC6), itens (ii), (vii) e (ix) do comentário de limites (AC9); iteração 2: as quatro constantes de posição (`YAML_NODE_START`, `YAML_AFTER_BLOCK`, `YAML_AFTER_FLOW`, `YAML_AFTER_KEY`), o comentário acima delas e os itens (ii) e (ix) de novo |
| `docs/stories/REL-FIX-026.guardrail-proibe-ancora-alias-e-merge-de-yaml-nos-workflows.md` | status, tarefas, Dev Agent Record, File List, Change Log |

## QA Results

### Iteração 2 (cabeça `7b286fc`)

Quinn (`@qa`), 2026-12-07, cabeça `7b286fc` (iteração 1 em `d35fc69`), Node 22.23.5, `yaml` 2.9.0 e PyYAML 6.0.3. Gate: `docs/qa/gates/REL-FIX-026-guardrail-proibe-ancora-alias-e-merge-de-yaml-nos-workflows.yml`, com a iteração 1 preservada em `iteration_1`. Evidências fora do repositório, em `/tmp/claude-0/s/414586641564/scratchpad/qa-b52/iter2/`. Tudo foi feito em cópia (`git archive HEAD`), com scripts próprios e o `yamlRefProblems` real; no fim, a cópia foi conferida igual ao worktree.

**Veredito: PASS.** Ficam abertas COND-RF26-01 (CI do PR) e COND-RF26-02 (B-51 mesclada antes, rebase e gate local refeito). A COND-RF26-03 foi cumprida em `0c3aaaa`.

- **Achados fechados:**
  - TEST-RF26-01: QA-B1, QA-B2, PO-B3 e PO-B4 reprovam com a mensagem do AC6 na linha do alias. No `ci.yml` dão 144/256; no fim do `staging.yml`, 255/256. A camada A da iteração 1 refeita na cabeça também reprova.
  - TEST-RF26-02: A55; X29 morto.
  - TEST-RF26-04: X30 a X33 mortos.
  - DOC-RF26-01: os itens (ii) e (ix) conferem por execução.
  - TEST-RF26-03: aceito como limite declarado (D5 revista). O "todo alias é acusado" confere; a nuance do valor sombreado ficou na TEST-RF26-05.
- **Comparação em massa:** o critério é zero alias lido e não acusado.
  - Gerador do `@po` contra a cabeça: 43.240 casos × 3 formas de âncora, 129.720 no total. Dão 186 divergências por forma: 176 âncoras depois de tag local ou não específica (D6) e 10 `*)` com o `&)` acusado no mesmo arquivo. Alias lido e não acusado: 0.
  - Ampliação do `@qa` (`massa3`): 49.368 casos com dois separadores livres em cada posição nova, duas propriedades de nó, cabeçalho `|` e `>` e continuação de escalar. Dão 75 divergências: 48 `*)` com o `&)` acusado e 27 âncoras depois de `!&p` (D6). Alias lido e não acusado: 0.
- **Nada afrouxado:**
  - O `AC22` antigo, o detector da B-51 e o (viii) ficam idênticos.
  - O arquivo vai de 234 para 256 testes, com os 237 nomes anteriores presentes. `test(` 44 e `assert.` 174 não mudam, e nenhuma linha com `assert` foi removida.
  - As 19 fontes novas e as quatro constantes batem letra a letra com a story.
  - Nenhum caractere invisível literal no teste, na story nem no gate.
- **Vermelho e mutantes:**
  - `1782418` dá 12 falhas, exatamente as do AC14. A cabeça com o detector vazio dá 90.
  - X1 a X34 morrem, salvo o X19, que só morre na camada A. O X25 morre por A49, A50, A53, A61, FP9, A65 e A66.
  - O E9 é equivalente: 0 divergências em 138.510 linhas geradas, mais o argumento analítico.
  - Dos 20 mutantes próprios sobre as quatro constantes, 13 morrem. Seis vivos são equivalentes:
    - N02 e N17: 0 divergências;
    - N11 a N13: as linhas perdidas não são lidas como alias por nenhum analisador;
    - N20: só acusa mais.
  - O sétimo vivo, N04, é lacuna de fonte (TEST-RF26-06).
- **Falsos positivos:**
  - Os 5 workflows dão 0 problemas, em LF e CRLF.
  - A bateria de 66 linhas não muda: reprovam as mesmas 10.
  - Das 16 linhas dirigidas às posições novas, reprovam 4, todas nas classes declaradas (FP8, FP9, posição (5)). Na iteração 1, nenhuma reprovava.
- **Achados novos (low, não bloqueantes, propostos para a B-71):**
  - TEST-RF26-05: uma chave repetida no mesmo mapa, com ou sem merge escrito, faz o PyYAML ler `persist-credentials: true` num checkout. O G2 vê `false` e o arquivo passa 256/256. O problema é de antes da story e fica fora do escopo de âncora, alias e merge.
  - TEST-RF26-06: falta fonte com `- *z` e `- &z` na coluna 0, e o mutante N04 fica vivo. A cabeça acusa esse alias.
- **Gate local:** `lint` 0, `typecheck` 0, `npm test` 1475/1475. Cobertura: linhas `src/lib/**` 94,11% e `src/app/api/**` 92,10%, com "Piso de cobertura: OK.". `check:migrations` PASS (45 arquivos).
- **Não executado:**
  - CI;
  - o que o GitHub Actions aceita, incluindo chave repetida;
  - outros analisadores;
  - os mutantes D e E do `@dev`, um a um, além do E9;
  - CodeRabbit.

### Iteração 1 (cabeça `5966686`)

Quinn (`@qa`), 2026-12-07, cabeça `5966686` (base `56662de`), Node 22.23.5. Gate: `docs/qa/gates/REL-FIX-026-guardrail-proibe-ancora-alias-e-merge-de-yaml-nos-workflows.yml`. Evidências fora do repositório, em `/tmp/claude-0/s/414586641564/scratchpad/qa-b52/` (scripts próprios; tudo em cópia `git archive HEAD`, restaurada e conferida igual ao worktree no fim).

**Veredito: CONCERNS** (sem bloqueio de qualidade no que a story pede; uma burla medium fora da tabela, com conserto medido; decisão do `@po` antes do merge).

- **Escopo e histórico:** o diff contra `56662de` tem só o teste e a story. O `AC22` antigo e o detector da B-51 são os mesmos de `dd963c1`: só mudam os comentários (ii), (vii) e (ix) e o bloco novo no fim. As 3 linhas removidas são de comentário, autorizadas pelo AC9. Nenhum caractere invisível ou de controle literal no teste nem na story, nos 4 commits. Os commits antigos `4a2e1ea` e `7f894f4` não estão em nenhum ramo.
- **Contagens (AC8):** 138 → 234 testes no arquivo; `test(` 39 → 44; `assert.` 150 → 174; nenhum `skip`, `todo` nem `only`. Os 141 nomes antigos (com o sem-import) seguem presentes.
- **Fontes:** as 83 da story estão no teste letra a letra; as 5 a mais do `@dev` são coerentes com a D1, a D2 e a D5. A3e, A20c, A7b e o teste de duas linhas são lidos por algum analisador. FP1b e A48 são erro de leitura nos dois e fixam a regra.
- **Vermelho e verde:** `e4de36b` dá 65 falhas (54 B, 6 FP, 5 AC6). A cabeça com detector vazio dá 70 (58 B, 6 FP, 6 AC6). A cabeça dá 234/234.
- **Camada A:** A1+A2, A9, A9m, A9-nbsp e A9-tag-parentese reprovam no `ci.yml` e no `staging.yml`; A2 reprova no `deploy-edge-function.yml` e no `schema-drift.yml`. Todos com a mensagem do AC6. O controle C18 passa.
- **Burla (TEST-RF26-01, medium):** faltam duas posições de nó. A primeira é o `:` colado no valor depois de chave entre aspas, `]` ou `}` com espaço antes do `:`. A segunda é o `?` logo depois de `{`, `[` ou `,`. Em cópia do `ci.yml`, com o arquivo inteiro 234/234:
  - `- {!!merge "m" :*extra}` no fim do `e2e-public`, com o passo ancorado por `- ! &extra` no `build`: o `yaml` 2.9.0 (com e sem merge) e o PyYAML leem um **segundo upload** no `e2e-public`.
  - `env: {"B" :&b npm run build}` mais `- {"name" : "Alias", "run" :*b}`: os três leem `npm run build` no `e2e-public`.
  - Conserto provado na cópia: duas classes de caracteres. Os 5 workflows seguem com 0 problemas. A comparação em massa (27.600 casos por rodada) cai de 462 para 190 divergências, todas declaradas (D6, cláusula `&)`) ou inertes.
- **Low:** TEST-RF26-02 (U+0085 antes de `-`/`?`, só PyYAML); TEST-RF26-03 (merge sem o texto `<<:`, como `? <<` e `!!merge x:`, inerte com mapa escrito); TEST-RF26-04 (fontes para os mutantes vivos Q05, Q08, Q17 e Q27); DOC-RF26-01 ("em qualquer lugar" no item (ii)).
- **Falsos positivos:** 0 nos 5 workflows, inclusive em CRLF. Da bateria de 66 linhas legítimas, reprovam 10, todas na classe declarada (INFO-RF26-02: expansão de chaves do shell e linha de C que abre com `*`, sem exemplo no (ix)).
- **Mutantes:** 70 ao todo.
  - X1 a X24: 27 de 28 morrem; X19 só morre na camada A.
  - Amostra do `@dev`: 6 de 7 morrem; o vivo é equivalente.
  - 35 próprios: 23 morrem, 7 são equivalentes provados, Q25 só morre na camada A e 4 são lacunas (TEST-RF26-04).
- **Gate local:** `lint` 0, `typecheck` 0, `npm test` 1453/1453, linhas `src/lib/**` 94,11% e `src/app/api/**` 92,10%, "Piso de cobertura: OK.", `check:migrations` PASS.
- **Condições:** COND-RF26-01 (CI do PR verde); COND-RF26-02 (B-51 mesclada antes, rebase sobre o `main` e gate local refeito); COND-RF26-03 (decisão do `@po`: iteração 2 nesta story, recomendada, ou B-71).
- **Não executado:** CI; o que o GitHub Actions aceita (li a página de âncoras e aliases; nada sobre `<<`, `!!merge`, `?` em fluxo ou U+0085); outros analisadores; CodeRabbit.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Story criada a partir do item B-52 do plano e do TEST-RF16-01, em cima da `local/b51` (`dd963c1`). Medidos: 28 linhas com `&` ou `*` nos 5 workflows (0 de YAML), A9 e 17 variantes passando 138/138, 71 fontes sintéticas, 19 mutantes. Status Draft. | `@sm` |
| 2026-12-07 | 0.2.0 | Validated GO (8/10) — Status: Draft → Ready. Ataque ao desenho: três burlas na regra do `@sm` (nome com espaço Unicode, âncora `)` depois de tag com o `*)` isento, `:` colado depois de `]`/`}`) fechadas na D1 e na D2; 12 fontes novas (83 no total), mutantes X20 a X24; D1 a D8 decididas; pergunta ao dono (D3); texto proposto para o plano (B-52 e B-70, sem B-71). | `@po` |
| 2026-12-07 | 0.3.0 | Implementada pelo `@dev` (TDD): vermelho 163/228 (65 vermelhos: 54 B, 6 FP, 5 AC6), verde 228/228, reforço 234/234; prova em cópia (A9, A9-nbsp, A9-tag-parentese no `ci.yml`, no `staging.yml` e no `deploy-edge-function.yml`); X1 a X24 mortos (X19 só na camada A) e 18 mutantes próprios mortos (7 depois do reforço); gate local verde (1453/1453, piso OK). Status: Ready → Ready for Review. | `@dev` |
| 2026-12-07 | 0.4.0 | Gate do `@qa`: CONCERNS. Escopo, fontes, vermelho e verde, camada A e X1 a X24 refeitos; burla medium fora da tabela (TEST-RF26-01: `"chave" :*nome` e `{? *nome}`, lida pelos três analisadores, com conserto medido em cópia); três low e um DOC; condições COND-RF26-01 a 03. Status não alterado. | `@qa` |
| 2026-12-07 | 0.5.0 | Decisão do `@po` sobre o gate (iteração 2): (a), corrigir nesta story; Status Ready for Review → InProgress. Conserto do `@qa` conferido em cópia (QA-B1 e QA-B2 passam 234/234 e reprovam com ele; 190 divergências conferidas por amostra) e atacado: mais duas burlas (PO-B3, `:` colado no começo da linha com a chave na linha anterior, lida pelo `yaml`; PO-B4, `?` colado em fluxo, lida pelo PyYAML), ambas 234/234 hoje. Regra decidida: quatro constantes; massa de 43.240 casos × 3 sem nenhum alias lido e não acusado. TEST-RF26-02 e 04 e DOC-RF26-01 entram; TEST-RF26-03 declarada (D5 revista). 19 fontes novas, mutantes X25 a X34, AC14. Sem B-71. | `@po` |
| 2026-12-07 | 0.6.0 | Iteração 2 implementada pelo `@dev`. AC14: vermelho 241/253 (12 vermelhos: A49 a A55, A61 a A63, FP8, FP9). Verde 253/253 com as quatro constantes decididas e os itens (ii) e (ix); reforço A64 a A66, 256/256. Mutantes: X25 a X34 e X1 a X24 mortos (X19 só na camada A); D1 a D18 e E1 a E10 mortos, menos o E9, equivalente (0 divergências em 32.130 linhas). Camada A: QA-B1, QA-B2, PO-B3 e PO-B4 reprovam na linha do alias no `ci.yml` e no `staging.yml`. Gate local verde (1475/1475, piso OK). Status: InProgress → Ready for Review. | `@dev` |
| 2026-12-07 | 0.7.0 | Gate do `@qa`, iteração 2: PASS. TEST-RF26-01, 02 e 04 e DOC-RF26-01 fechados; TEST-RF26-03 aceito por declaração (D5 revista); QA-B1, QA-B2, PO-B3 e PO-B4 reprovam em cópia; massa de 129.720 + 49.368 casos sem nenhum alias lido e não acusado; vermelho do AC14 refeito; X1 a X34 mortos (X19 na camada A), E9 equivalente, 20 mutantes próprios (13 mortos, 6 equivalentes, 1 lacuna); dois low novos (TEST-RF26-05 e 06, B-71 proposta); COND-RF26-03 cumprida, 01 e 02 abertas. Status não alterado. | `@qa` |
| 2026-12-07 | 1.0 | PR #89 mesclado (`460f52c`); CI do PR: run `47836990253` (`pull_request`, cabeça `5c0fd9c`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1610 testes, `src/lib/**` 94.35%, 94.00% e 94.32% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.67% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47838298716` (`push`, `460f52c`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 1610 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed*. Plano atualizado (B-52 Concluída; B-70 ajustada; linha B-71 nova); anotação de fechamento no gate da REL-FIX-016. Os hashes citados acima são anteriores ao rebase e ficam como histórico; valem os do gate e do PR. Status: Done | orquestrador (@devops) |
