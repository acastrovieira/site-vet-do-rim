# REL-FIX-107 — `populate_exam_result_items` passa a gravar só os números: sem faixa de referência sem fonte e sem status calculado (migration nova, pgTAP e runbook escritos; aplicação em produção é passo do dono)

**Status:** Draft
**Tipo:** correção de dado clínico no SQL (SDC) · **Data:** 2026-12-15
**Origem:** item **B-137** de `docs/plano-conclusao-2026-12.md:187` (linha que começa com `| B-137 |`). Decisões do dono: **D17** (`docs/stories/ITER-001.integridade-dado-clinico.md:81`), **D10** na parte do SQL (`:74`), **D1** (`:65`, "o SQL fica para a Sprint 2"); pacote da B-03, linha **T-06** (`docs/clinical/iter-001-golden-cases-pacote-de-assinatura.md:76`), seções 3.2, 4 (itens 2 e 8) e 7.3; **ADR-005** (`docs/architecture/ADR-005-exam-result-items-destino.md`).
**Executor:** `@data-engineer` (migration e pgTAP) com `@dev` só se a Pergunta 5 do dono mexer na Edge Function · **Gate:** `@qa` · **Estimativa:** 0,5 d (a do plano; palpite, não medido).
**Dependência:** respostas do dono às perguntas 1 a 3 (seção "Perguntas ao dono"); a 5 e a 6 não bloqueiam a migration.
**Árvore do levantamento:** worktree `wt-b137`, branch `local/b137`, base `39f2df0` (`main`). Tudo abaixo foi **lido** nessa árvore; nada foi executado (ver "Como foi conferido").
**Numeração:** `REL-FIX-107` indicada pelo orquestrador; linhas novas do plano **B-166** e **B-167** reservadas para esta story (ver "Textos propostos para o plano").

## Problema

### Em linguagem simples (para o dono)

O sistema tem uma tabela antiga chamada `exam_result_items`: uma linha por número de cada exame (creatinina, ureia, hemácias etc.). Quando foi criada, uma função do banco, a `populate_exam_result_items`, preenchia essa tabela e, junto de cada número, escrevia **uma faixa de normalidade** (mínimo e máximo, por cão e por gato) e **um rótulo calculado** ("baixo", "normal", "alto" ou "indisponível"). Essas faixas foram digitadas dentro da função e **não têm fonte no repositório**. Você já decidiu que não quer isso: "QUERO GRAVAR APENAS OS NUMEROS NO HISTORICO NÃO INTERPRETAÇÕES" (D17).

Hoje isso não chega ao paciente: **nada no site chama essa função** (desde a ITER-002) e **nada lê a coluna do rótulo calculado**. Mas a função continua existindo no banco de produção com as faixas dentro. Se alguém, no futuro, voltar a chamá-la (por exemplo para recuperar histórico), ela gravaria de novo faixas e rótulos sem fonte. Esta story troca a função por uma que **grava só o número** (mais a data da coleta e a espécie do cadastro), sem faixa e sem rótulo.

O que **não** muda: os registros antigos que já têm faixa e rótulo continuam como estão (ninguém os lê), a menos que você peça outra coisa (Pergunta 3). Apagar a tabela inteira **não** está nesta story (Pergunta 4).

Há ainda um segundo ponto do histórico que o plano manda levar a você: o texto de interpretação que a IA pode escrever no laudo (`interpretacao_ia`). Está desligado por padrão, mas o interruptor existe no código. Descrevo o que ele faz e faço perguntas (Perguntas 5 e 6). **Não decido nada sobre isso.**

### No código (lido na cabeça `39f2df0`)

**Versão vigente da função.** `private.populate_exam_result_items(uuid)` é definida em **três** migrations; a **última** é `supabase/migrations/20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql:854-1009` (grants em `:1011-1015`). Nenhuma migration posterior a redefine: `grep` por `populate_exam_result_items` em `supabase/migrations/` acha só quatro arquivos, e o quarto, `20261104000000_safe_parse_date_stable.sql:9`, cita a função só em comentário (o `ALTER` dele, `:15`, muda `private.safe_parse_date`, não a função). As outras duas definições:

| Migration | O que define | Linhas |
|---|---|---|
| `20260823000300_pdf_lifecycle_and_populate.sql` | versão original (espécie não resolvida cai em canino, segundo o pacote `:148`, item 4) | função `:50-204` (status `:120-172`) |
| `20260823234842_sprint0_security_forward_hardening.sql` | só o invólucro público `public.populate_exam_result_items(uuid)`, `SECURITY INVOKER`, que chama a função privada; `EXECUTE` só para `service_role` | `:380-401` |
| `20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql` | **versão vigente** da função privada | `:854-1009` |

**O que a versão vigente contém** (`20260830000000...sql`):

- Bloco de autorização e validação (`:862-901`): exige `service_role` ou sessão `postgres`/`supabase_admin` (`:875-878`), exige laudo `concluido` (`:893-895`) e `resultado_ia` objeto (`:899-901`).
- Espécie (`:903-919`): lê `pets.especie`; `canino`/`cao`/`cão` viram `canino`, `felino`/`gato` viram `felino`, o resto e pet não encontrado viram `outro`.
- **Faixas sem fonte:** `:921-953`, um `VALUES` de **25 parâmetros** com, para cada um, `ref_min_canino`, `ref_max_canino`, `ref_min_felino`, `ref_max_felino` **e a unidade fixa** (por exemplo `'mg/dL'`). Ureia: `:943` (cão 15–40, gato 20–50). Creatinina: `:944` (cão 0,5–1,5, gato 0,8–2,4). O pacote cita só estas quatro faixas e diz "sem fonte no repositório" (`...pacote-de-assinatura.md:104-107`, item 8 da seção 4 em `:155`). **Não conferido:** se as faixas dos outros 21 parâmetros têm fonte em algum documento; o pacote não as lista.
- **Status calculado:** `:972-978`. `indisponivel` se o valor é nulo ou a espécie é `outro`; `baixo` se abaixo do mínimo; `alto` se acima do máximo; senão `normal`.
- Gravação (`:981-1004`): `INSERT ... ON CONFLICT (laudo_id, parametro) DO UPDATE` que regrava `valor`, `ref_min`, `ref_max`, `especie`, `status_ref`, `data_coleta` e `extracted_at`. Sempre insere as 25 linhas, mesmo com valor nulo.
- Tabela: `exam_result_items` tem `ref_min`, `ref_max` (`20260823000200_exam_result_items.sql:71-72`) e `status_ref` com `CHECK` nos quatro rótulos (`:78`) **todos anuláveis**, `unidade text` anulável (`:68`) e `especie` `NOT NULL DEFAULT 'canino'` com `CHECK` (`:73`). Então gravar sem faixa e sem rótulo não exige mudar a tabela.

**Quem chama a função hoje:** ninguém. `grep` em `web/src`, `supabase/functions` e `web/scripts` não acha nenhuma chamada; a Edge Function só deixa um comentário (`supabase/functions/parse-laudo/index.ts:904-905`, "D4/ADR-005 (ITER-002): exam_result_items deixou de ser escrita"). O guardrail `web/tests/unit/guardrails/rotas-e-autorizacao.test.ts:634` e `:1180` exige que as rotas `results-local` e `exames-manuais` não a chamem. O ADR-005 (`:9-13`) lista as três chamadas antigas, todas removidas.

**Quem lê `status_ref` hoje:**

| Onde | O que é | Lê a coluna do banco? |
|---|---|---|
| `web/src/types/database.generated.ts` (3 ocorrências de `status_ref`; função em `:826`) | tipos gerados do replay | só tipo; não lê |
| `web/src/app/api/lab/export/route.ts:171-189` | calcula `status_ref` **na hora**, a partir do laudo revisado (`observation?.assessment.status`), e monta o item em memória; o cabeçalho (`:41-44`) diz que evita depender de `exam_result_items` | **não** |
| `web/src/lib/lab/export-format.ts:21`, `export-csv.ts:44`, `export-xlsx.ts:59` | o campo `status_ref` do item em memória do export | **não** (mesmo nome, outra coisa) |
| `web/tests/unit/lab-export-output.test.ts:231-287`, `lab-export-especie.test.ts:206` | itens de teste do export | não |
| `web/tests/unit/guardrails/referencias-clinicas.test.ts:301-312` (T-06) | reprova qualquer `.from('exam_result_items')` em `web/src` | é a trava |
| `web/scripts/staging-audit/sql/08-producao-tenancy-storage-legado.sql:200,215` e `web/tests/unit/staging-audit-safety.test.ts:103` | auditoria somente leitura lista a tabela e a função | não lê o status |
| Edge Function `parse-laudo` | nenhuma ocorrência de `status_ref` nem de `exam_result_items` | não |

Atenção ao nome repetido: o **status do export** (calculado no app, só pela faixa que veio impressa no laudo, regra D1/D4) é outro conceito que não será tocado. A migration desta story não altera nada do export.

**O que o T-06 e os pgTAP afirmam hoje:**

- **T-06** (`referencias-clinicas.test.ts:301-312`): `files.filter(path != 'types/database.ts').filter(/\.from\(\s*['"`]exam_result_items['"`]\s*\)/)` deve ser `[]`. O comentário (`:302-305`) cita as faixas do SQL "divergentes e sem fonte". Esta story **não** o altera nem o enfraquece; ele continua verde (nada passa a ler a tabela).
- `supabase/tests/sprint0_security_forward_test.sql:126-199`: confere dono `postgres`, `SECURITY INVOKER` e `search_path` vazio do invólucro público, `EXECUTE` só para `service_role` no público e no privado. **Não afirma nada sobre o corpo** (faixas ou status).
- `supabase/tests/tenancy_negative_test.sql:285-300`: `anon` e `authenticated` não executam `populate_exam_result_items`.
- `supabase/tests/laudo_ia_flow_behavior_test.sql:980-985`: as RPCs novas da ITER-002 não escrevem em `exam_result_items`.
- `web/tests/unit/guardrails/sql-e-migrations.test.ts:395-420`: o **texto** da migration `20260823234842` (invólucro e grants). Migration antiga não muda, então fica verde.
- **Nenhum teste, pgTAP ou unitário, executa a função** ou confere que ela grava faixa ou status. Hoje não há cobertura do corpo.

**Edge Function (parte levada ao dono; descrição, sem decisão).** `supabase/functions/parse-laudo/index.ts`:

- `:63` `REQUEST_INTERPRETATION = Deno.env.get("PARSE_LAUDO_INTERPRETATION") === "on"`. Comentário em `:50-62`: modo econômico é o padrão; `on` "restaura o comportamento anterior".
- Com `on`: o schema completo e o `SYSTEM_PROMPT` (`:338`) são pedidos ao modelo (`:373-374`); o prompt manda "listar apenas achados que o próprio laudo sinaliza fora da referência" em `interpretacao_ia` e mantém `estadiamento_iris_sugerido` nulo. O modelo escreve `resumo`, `achados_relevantes` e `alertas`; o código só força `estadiamento_iris_sugerido: null` (`contracts.ts:276-284`). Esse bloco entra em `laudos_pdf.resultado_ia`.
- Sem `on` (padrão): o bloco **não é pedido** ao modelo (`:55-62`) e o servidor grava o bloco neutro vazio `{ resumo: "", achados_relevantes: [], alertas: [], estadiamento_iris_sugerido: null }` (`:347-353`, aplicado em `:833-844`).
- `ia_provenance.interpretation_requested` registra se foi pedido (`:211-213`, `:227`).
- A tela mostra o bloco: `web/src/components/lab/LaudoUploader.tsx:905-980` (resumo, alertas, achados, selo do estadiamento).
- O caminho local e o manual **não** passam pela Edge Function e gravam um texto fixo neutro (`web/src/lib/lab/local-extraction/reviewed-result.ts:220-229`: "Nenhuma interpretação clínica automática foi gerada").
- Produção: `docs/relatorios/reconciliacao-producao-2026-11-04.md:106-110` registra a v11 publicada em 2026-11-05 "no modo econômico (sem `PARSE_LAUDO_INTERPRETATION`: a interpretação textual fica reservada a um futuro plano premium)". `docs/STATUS.md:57`: "Nada verificado depois disso". **Não conferido:** o valor atual da variável em produção.

**Produção × repositório da função.** `docs/STATUS.md:22-23`: repositório e produção têm as mesmas 45 migrations (última `20261204120000`). **Não conferido:** o corpo da função em produção (não há consulta somente leitura registrada para ela). O B-159 do plano (`:206`) já lista divergências de corpo entre produção e repositório em outras duas funções; por prudência o runbook inclui conferir o `md5` do corpo antes de aplicar.

### Como foi conferido

Leitura de arquivo e `grep` na árvore `wt-b137` (base `39f2df0`). **Nenhum teste e nenhum SQL foi executado.**

- **pgTAP:** roda no CI com `supabase db start`, `supabase db reset --local --no-seed` e `supabase test db --local` (`.github/workflows/ci.yml:172-181`, CLI 2.107.0). **Não executado aqui:** não há `supabase` nem `pg_prove` neste ambiente, o daemon do Docker não está ativo (`docker ps` falhou ao conectar em `/var/run/docker.sock`) e o `psql` instalado (cluster PostgreSQL 16 `main`, status `down`) não tem os esquemas `auth`, `storage` e os papéis do Supabase que as migrations exigem. Portanto o pgTAP novo só será executado pelo `@data-engineer` no ambiente dele e pelo CI do PR.
- `npm run check:migrations` (`web/scripts/verify-migration-integrity.mjs --check`) é só de Node; **não** foi rodado porque esta story não muda migration.

## Valor

Fecha a parte do SQL que o D1 deixou "para a Sprint 2" e cumpre o D17: o histórico passa a ser só números. Remove do banco a última cópia viva de faixas sem fonte que contradiz o D1. Risco para o paciente hoje é baixo (ninguém chama a função, ninguém lê o status); o ganho é fechar a porta antes que alguém a reabra.

## Comportamento esperado

Depois da migration, `private.populate_exam_result_items(p_laudo_id)` (mesma assinatura, mesmo retorno `integer`, mesmos privilégios, mesmo invólucro público) grava por laudo, para cada um dos 25 parâmetros: `laudo_id`, `clinic_id`, `pet_id`, `parametro`, `categoria`, `valor`, `especie`, `data_coleta` (e `unidade`, conforme a Pergunta 2). **Não grava** `ref_min`, `ref_max` nem `status_ref` (ficam `NULL`). Nenhum número de faixa e nenhuma das palavras `normal`, `baixo`, `alto`, `indisponivel` aparece no corpo da função.

## Desenho proposto (para o `@data-engineer`; o `@po` fixa as decisões D1 a D6)

1. **Migration nova** `supabase/migrations/20261216120000_rel_fix_107_populate_exam_result_items_so_numeros.sql` (nome e carimbo propostos; o carimbo precisa ser posterior à última migration do `main` no momento do merge; hoje a última é `20261204120000`, `docs/STATUS.md:22`). Uma só migration, transacional (`BEGIN`/`COMMIT`), no estilo de `20261104000000_safe_parse_date_stable.sql`.
2. **Corpo:** `CREATE OR REPLACE FUNCTION private.populate_exam_result_items(uuid)` copiando literalmente de `20260830000000...sql:862-919` o que **não** muda (autorização, validações, espécie), e trocando `:921-1004` por: `VALUES` só com `parametro`, `categoria` e o valor lido (sem colunas de faixa); sem `com_refs` e sem `CASE` de status; `INSERT` sem `ref_min`, `ref_max`, `status_ref`; `ON CONFLICT ... DO UPDATE` regravando `valor`, `especie`, `data_coleta`, `extracted_at` e zerando `ref_min`, `ref_max`, `status_ref` (D2).
3. **Privilégios:** repetir `ALTER FUNCTION ... OWNER TO postgres`, `REVOKE ALL ... FROM PUBLIC, anon, authenticated, service_role` e `GRANT EXECUTE ... TO service_role` como em `20260830000000...sql:1011-1015` (idempotente; `CREATE OR REPLACE` já preserva, repetir deixa a migration auto-contida). Invólucro público **não** muda; assinatura igual, então `web/src/types/database.generated.ts` não deve mudar (o job "Database Types" do CI confirma, `.github/workflows/ci.yml` job `database-types`).
4. **O que a função deixa de gravar:** `ref_min`, `ref_max`, `status_ref` (e `unidade`, se a Pergunta 2 for "sem unidade" ou "unidade do laudo"). As 25 constantes de faixa por espécie saem do código SQL vigente.
5. **Linhas antigas:** **ficam como estão**, sem `UPDATE` e sem `DELETE` (ADR-005 §5, `:48`). Seguem sem leitor (T-06). Só se o dono responder "sim" à Pergunta 3 entra uma segunda migration, separada, que zera `ref_min`, `ref_max` e `status_ref` das linhas antigas (decisão futura; fora do escopo de hoje, ver B-166).
6. **Impacto em quem lê:** nenhum, conforme a tabela "Quem lê `status_ref` hoje". Export, tela e Edge Function não dependem da coluna.
7. **Rollback:** a migration só troca o corpo de uma função que ninguém chama. Reverter = **migration nova** que restaura o corpo de `20260830000000...sql:854-1009` (copiado literalmente) e entrada no manifesto; nunca editar a migration aplicada. Isso reintroduz as faixas sem fonte, por isso só com decisão do dono. Nenhum dado é perdido pela migration (não toca em linhas).
8. **pgTAP novo** `supabase/tests/populate_exam_result_items_so_numeros_test.sql` (BEGIN/ROLLBACK, dados **sintéticos** no estilo de `laudo_ia_flow_behavior_test.sql:1-75`: clínica, tutor, pet e laudo `concluido` com `resultado_ia` sintético; `service_role` simulado com `set_config('request.jwt.claim.role','service_role', true)`). Casos: (a) chamada devolve 25 e todas as linhas têm `ref_min`, `ref_max`, `status_ref` nulos para pet canino; (b) o mesmo para felino e para espécie desconhecida (nenhum ramo por espécie mexe no resultado); (c) `valor` e `data_coleta` gravados batem com o `resultado_ia` sintético; (d) `prosrc` da função não casa `'normal'|'baixo'|'alto'|'indisponivel'` e não tem os literais numéricos de faixa (lista exata fixada pelo `@po`); (e) linha antiga pré-gravada com `status_ref='alto'` num laudo **diferente** continua igual depois da chamada; (f) re-chamada no mesmo laudo zera os três campos da linha pré-gravada (D2); (g) privilégios inalterados (o `sprint0_security_forward_test.sql` existente continua verde, sem editá-lo). Valores clínicos nas amostras: números sintéticos que não parecem faixa nem laudo real.
9. **Manifesto:** acrescentar a entrada da migration em `supabase/migration-integrity.json` (arquivo, `sha256` dos bytes) e rodar `npm run check:migrations`. Guardrails que contam migrations (se houver contagem fixa em testes) precisam do número 46; **não conferido** quais.
10. **Runbook** `docs/runbooks/rel-fix-107-aplicacao-producao.md` (**só escrever**, no modelo de `docs/runbooks/lab-fix-001-aplicacao-producao.md`, seções 0 a 8): (0) o que muda; (1) pré-condições; (3) pré-checagens somente leitura: última migration aplicada, `md5` do corpo atual da função, `count(*)` de `exam_result_items`, `count(*)` por `status_ref` (só contagens, sem PII); (4) aplicação pelo caminho que o dono já usa (bloco SQL gerado como em `docs/runbooks/sql/ops-001-peso-1-migration.sql`, que aborta se a pré-condição mudar); (5) verificação pós-aplicação somente leitura (corpo novo sem `status_ref` calculado; contagens iguais às de antes; privilégios); (6) rollback como no item 7; (7) evidências a colar no STATUS. **O runbook não é executado por esta story.**
11. **Edge Function:** **nenhuma mudança nesta story.** Só mudaria se a Pergunta 5 for "(a)" (ver B-166).

## Critérios de Aceitação

1. **AC1.** Existe uma migration nova, posterior à `20261204120000`, que redefine `private.populate_exam_result_items(uuid)` sem nenhum valor de faixa (`ref_min`, `ref_max` de qualquer espécie) e sem cálculo de status; a assinatura, o retorno, o dono (`postgres`), `SECURITY DEFINER`, `search_path = ''` e a autorização (`service_role`/`postgres`/`supabase_admin`) ficam idênticos aos de `20260830000000...sql:854-919`. Verificação: leitura do diff e pgTAP (d).
2. **AC2.** Depois de chamar a função, nenhuma linha escrita tem `ref_min`, `ref_max` ou `status_ref` diferente de `NULL`, para pet canino, felino e espécie desconhecida. Verificação: pgTAP (a) e (b).
3. **AC3.** `valor`, `categoria`, `especie` e `data_coleta` gravados continuam iguais aos de hoje para o mesmo `resultado_ia`. Verificação: pgTAP (c) com valores sintéticos.
4. **AC4.** Linhas já existentes de **outros** laudos não são alteradas pela migration nem pela chamada. Verificação: pgTAP (e); a migration não contém `UPDATE`, `DELETE`, `TRUNCATE` nem `DROP` (grep no diff).
5. **AC5.** `unidade` segue a resposta à Pergunta 2 (padrão proposto: `NULL`; nenhuma unidade fixa no corpo da função). Verificação: pgTAP.
6. **AC6.** Privilégios inalterados: `EXECUTE` só para `service_role` nas versões pública e privada; `sprint0_security_forward_test.sql` e `tenancy_negative_test.sql` continuam verdes sem edição.
7. **AC7.** O manifesto `supabase/migration-integrity.json` tem a entrada da migration nova e `npm run check:migrations` passa; nenhuma migration existente foi editada.
8. **AC8.** `web/src/types/database.generated.ts` não muda (assinatura igual); o job "Database Types" do CI passa.
9. **AC9.** T-06 (`referencias-clinicas.test.ts:301-312`) e os demais guardrails continuam verdes **sem edição**; nenhum teste foi removido ou afrouxado.
10. **AC10.** O runbook `docs/runbooks/rel-fix-107-aplicacao-producao.md` existe, com pré-checagens somente leitura, aplicação, verificação pós-aplicação, rollback e evidências; **nada é aplicado em produção** por esta story.
11. **AC11.** Nada de PII, de nome de tutor/paciente real, de conteúdo de laudo real nem de faixa clínica nova em migration, teste, runbook ou logs.
12. **AC12.** Gate: `npm run lint`, `npm run typecheck`, `npm test` (total e "Piso de cobertura: OK.") e `npm run check:migrations` verdes; pgTAP verde no CI do PR.

## Riscos

| Risco | Mitigação |
|---|---|
| Alguém depende, sem saber, do `status_ref` da função (por exemplo uma consulta manual no painel) | Conferido no código: sem leitor. O runbook pede `count(*)` por `status_ref` antes e depois; as linhas antigas não mudam |
| Corpo da função em produção diferente do repositório (precedente: B-159) | Runbook compara o `md5` do corpo antes de aplicar; se diferir, parar e chamar o `@data-engineer` |
| `CREATE OR REPLACE` mantendo privilégio antigo diferente do esperado | AC6 e a repetição explícita de `REVOKE`/`GRANT` |
| Carimbo da migration colidir com outra story em andamento | `@po` confirma o carimbo na hora do merge (D1) |
| Re-chamada da função apagar `status_ref` de linha antiga do mesmo laudo | É o comportamento escolhido em D2; ninguém chama a função; teste (f) documenta |
| Reativar a função por engano sem entender | O `COMMENT ON FUNCTION` da migration diz "grava só números; sem faixa e sem status (D17)" |
| Confundir o `status_ref` do export (calculado no app) com o da tabela | Seção "Quem lê" e a "Fora de escopo" explicitam; nada do export muda |

## Fora de escopo

- **Remoção física** da tabela e da função (ADR-005 §4, `:35-44`): só com confirmação explícita do dono, em story própria e pelo runbook. Pergunta 4. Reservada a linha **B-167**.
- Zerar `ref_min`, `ref_max`, `status_ref` das linhas antigas (Pergunta 3). Reservada a linha **B-166**.
- **Qualquer decisão sobre a Edge Function** (`PARSE_LAUDO_INTERPRETATION`, bloco `interpretacao_ia`): só descrita e perguntada. Se o dono pedir mudança, entra em story própria (também na B-166).
- Propor, calcular ou aprovar faixa nova: valor clínico vem do dono, com fonte; a biblioteca de faixas segue como está (T-05).
- Mexer no status calculado do export, na tela, em `web/src`, em `web/tests` (T-06 intacto).
- Aplicar a migration em produção, deploy da Edge Function, mudar variável do Supabase.
- Reativar a função, backfill de `exam_result_items` ou torná-la fonte de verdade (ADR-005 §3).

## Perguntas ao dono (cada uma com resposta curta)

1. **Só números nessa tabela antiga.** Se um dia a função que preenche a tabela de resultados antiga voltar a rodar, você confirma que ela deve guardar **só o número do exame, a data da coleta e a espécie do cadastro**, sem faixa de normalidade e sem "baixo/normal/alto"? **Sim / Não.** (Já foi dito em D17; aqui é a confirmação para escrever o código.)
2. **Unidade ao lado do número.** Hoje a função escreve uma unidade fixa para cada exame (por exemplo mg/dL). O que você prefere? **(a)** não gravar unidade; **(b)** gravar a unidade que consta no laudo já revisado; **(c)** manter a unidade fixa de hoje. Proposta: **(a)**, porque é a que não inventa nada; (b) é possível mas é trabalho a mais.
3. **Registros antigos.** Já existem linhas antigas com faixa e "baixo/normal/alto". Ninguém lê. **(a)** deixar como estão; **(b)** apagar só a faixa e o rótulo delas (os números ficam), num passo separado que só roda com o seu OK. Proposta: **(a)** agora.
4. **Apagar a tabela antiga e a função.** Quer que isso vire uma tarefa à parte, para ser feita só com o seu OK e com cópia de segurança antes? **Sim, abrir a tarefa / Não, deixar como está.**
5. **Texto de interpretação da IA.** Existe um interruptor no leitor de laudos que, se ligado, faz a IA escrever no laudo um resumo, achados e alertas (o selo de estadiamento IRIS é sempre apagado). Por padrão está desligado. Sua regra "só números, não interpretações" vale também para esse texto? **(a)** vale: o sistema nunca deve guardar texto interpretativo da IA (o interruptor sai do código, em tarefa à parte); **(b)** não vale: pode ficar o interruptor, desligado, para um futuro plano premium (como registrado em 2026-11-05); **(c)** decidir depois.
6. **O interruptor já foi ligado alguma vez?** No painel do Supabase, na parte de segredos da função `parse-laudo`, existe um item chamado `PARSE_LAUDO_INTERPRETATION`? **Sim / Não / Não sei.** (Só preciso saber se existe; não envie o valor de nenhum outro segredo.)

## Decisões abertas para o `@po`

| # | Decisão | Proposta | Motivo |
|---|---|---|---|
| D1 | Nome e carimbo da migration | `20261216120000_rel_fix_107_populate_exam_result_items_so_numeros.sql`, reconferido no merge | tem de ser posterior à última do `main` (`20261204120000` na base `39f2df0`); outras stories podem ter migration em andamento (não conferido) |
| D2 | O que o `ON CONFLICT DO UPDATE` faz com `ref_min`/`ref_max`/`status_ref` | zerar (`NULL`) na linha regravada | evita linha com número novo ao lado de faixa e status antigos (seria dado misto); só afeta a função, que ninguém chama |
| D3 | `unidade` | `NULL` (Pergunta 2a), sujeito à resposta do dono | ADR-005 §1 item 3 (`:19`) já diz que unidade fixa contradiz a unidade vinda da revisão |
| D4 | `especie` continua sendo gravada | manter como está (cadastro do pet; `outro` quando não resolvida) | é dado de cadastro, não interpretação; a coluna é `NOT NULL`; sem o uso para escolher faixa, `especie` vira só rótulo |
| D5 | Lista de "literais proibidos" no teste (d) | os 4 rótulos de status mais os números de faixa dos 25 parâmetros, escritos como regex no teste | sem lista exata, a verificação fica subjetiva; o `@po` fixa o texto |
| D6 | Corte da story | esta story só migration, pgTAP, manifesto e runbook escrito; Perguntas 3, 4 e 5 viram linhas B-166 e B-167 conforme a resposta | mantém a story pequena e a decisão do dono separada do código |

## Textos propostos para o plano (o `@sm` não edita o plano; uma linha física cada, 7 barras)

Linha B-137 (substitui a atual; marcadores `{PR}`, `{merge}`, `{CI}` a preencher pelo orquestrador):

```text
| B-137 | **Story escrita (`REL-FIX-107`, Draft):** SQL de `populate_exam_result_items` passa a gravar só números, sem faixa sem fonte e sem status calculado (D17 e D10 da `ITER-001`, com D1; pacote da B-03, linha T-06; ADR-005). Versão vigente `supabase/migrations/20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql:854-1009`; ninguém chama a função (ADR-005) e ninguém lê `status_ref` na tabela; T-06 fica intacto. Migration nova (`20261216120000`, carimbo a reconfirmar), pgTAP novo, manifesto e runbook escrito; remoção física (ADR-005 §4) e zerar linhas antigas ficam em B-166 e B-167 conforme o dono; Edge Function `PARSE_LAUDO_INTERPRETATION` só descrita e perguntada (`supabase/functions/parse-laudo/index.ts:50-63`, `:347-353`). Implementação: {PR}, merge {merge}, CI {CI} | `@sm` `@po` `@data-engineer` `@qa`; `@devops` no PR; dono nas respostas e na aplicação em produção | respostas do dono às perguntas 1 a 3 da story | 0,5 d (palpite, não medido) | migration nova no repositório sem faixa e sem status calculado na função; pgTAP cobrindo; `check:migrations` verde; T-06 verde; runbook em `docs/runbooks/` antes de qualquer aplicação; `lint`, `typecheck` e `test` verdes |
```

Linhas novas reservadas:

```text
| B-166 | **[Dono]** Depois da `REL-FIX-107` (B-137), conforme as respostas 3 e 5: (a) zerar `ref_min`, `ref_max` e `status_ref` das linhas antigas de `exam_result_items`, em migration separada e com runbook; (b) se a resposta 5 for "(a)", retirar da Edge Function `parse-laudo` o interruptor `PARSE_LAUDO_INTERPRETATION` e o bloco que o modelo escreve (`supabase/functions/parse-laudo/index.ts:50-63`, `:338-374`, `:833-844`), com nova contagem de testes e deploy manual da função. Só abrir se o dono responder; sem resposta, não fazer | `@sm` `@po` `@data-engineer` `@dev` `@qa`; dono na decisão | B-137 | não estimado | resposta do dono registrada; migration e/ou mudança da função com teste; runbook antes de qualquer aplicação; `lint`, `typecheck` e `test` verdes |
| B-167 | **[Dono]** Remoção física de `public.exam_result_items` e de `populate_exam_result_items` (ADR-005 §4, `docs/architecture/ADR-005-exam-result-items-destino.md:35-44`): só com confirmação explícita do dono (pergunta 4 da `REL-FIX-107`); conferir só leitura que ninguém chama, `count(*)`, backup lógico fora do Supabase, migration nova com `DROP` e rollback por restauração; guardrails que citam a tabela (T-06, `sprint0_security_forward_test.sql`, `tenancy_negative_test.sql`, `staging-audit-safety.test.ts`) mudam por decisão, editados e não apagados | `@sm` `@po` `@data-engineer` `@qa`; `@devops` no PR; dono na confirmação e na aplicação | B-137 | não estimado | confirmação escrita do dono; runbook com backup e rollback; pgTAP e guardrails ajustados com a decisão citada; nada aplicado sem confirmação |
```

## Tarefas

- [ ] T1 (AC1 a AC5): migration nova com o corpo sem faixa e sem status (`@data-engineer`).
- [ ] T2 (AC2 a AC6): pgTAP novo `supabase/tests/populate_exam_result_items_so_numeros_test.sql`, casos (a) a (g).
- [ ] T3 (AC7): entrada no `supabase/migration-integrity.json` e `npm run check:migrations`.
- [ ] T4 (AC8): conferir que `database.generated.ts` não muda (CI "Database Types").
- [ ] T5 (AC10): runbook `docs/runbooks/rel-fix-107-aplicacao-producao.md` (só escrever).
- [ ] T6 (AC9, AC12): gate local e CI do PR; T-06 e demais guardrails sem edição.
- [ ] T7: levar as Perguntas 1 a 6 ao dono pelo orquestrador; registrar respostas na story.

## Invariantes respeitados

Migrations append-only (nenhuma existente editada, hook e manifesto). Tenancy: a função continua `SECURITY DEFINER` só para `service_role`, sem autorizar por papel de perfil; nenhum código novo no app. Sem service role em código de cliente. Valor clínico não se inventa: a story **tira** faixa sem fonte e não propõe nenhuma. Nada em produção sem runbook e confirmação do dono (AC10). Sem PII (pgTAP sintético, como `laudo_ia_flow_behavior_test.sql:1-9`). Artigo IV: cada afirmação tem arquivo e linha ou está em "Não conferido".

## Não conferido

- Execução de qualquer SQL, pgTAP, teste unitário ou `check:migrations` (ver "Como foi conferido").
- Corpo da função **em produção** (só se sabe que as migrations aplicadas são as mesmas, `docs/STATUS.md:22-23`).
- Fonte das faixas dos 21 parâmetros além de ureia e creatinina (o pacote só lista quatro).
- Valor atual de `PARSE_LAUDO_INTERPRETATION` em produção; existência de laudos gravados com texto interpretativo (consulta proposta para o runbook, **não executada**: contagem em `laudos_pdf` por `ia_provenance->>'interpretation_requested' = 'true'`, só `count(*)`).
- Quantas linhas existem em `exam_result_items` em produção e quantas têm `status_ref`.
- Se algum teste fixa a contagem de migrations em 45 (ficaria 46 depois desta).
- Outras stories com migration em andamento (afeta o carimbo, D1).
- Se alguém consulta `exam_result_items` direto no painel do Supabase (fora do repositório).

## Divergências da linha B-137 do plano (para o orquestrador; o `@sm` não edita o plano)

1. A linha pede ao `@data-engineer` "tirar as faixas e o status da função"; confere com o código, e o **corpo inteiro** (25 parâmetros, `:921-953`) tem faixa, não só ureia e creatinina (o pacote cita só esses dois analitos).
2. A linha fala em `PARSE_LAUDO_INTERPRETATION` e cita `index.ts:50-63` e `:347-353`: confere (o bloco neutro está em `:347-353`, aplicado em `:833-844`).
3. O pacote (`...pacote-de-assinatura.md:146`, item 2) e a linha dizem que as linhas antigas "seguem sem leitor": confere (grep, seção "Quem lê").
4. O pacote (`:148`, item 4) e `docs/clinical/fontes-faixas-referencia-2026-12.md:96` já têm errata sobre a espécie não resolvida (`outro`, não canino); o código vigente confirma `outro` (`20260830000000...sql:910-919`).
5. A estimativa de 0,5 d é palpite do plano; a story acrescenta runbook e pgTAP novo, o que pode ultrapassar (não medido).

## File List

- `docs/stories/REL-FIX-107.populate-exam-result-items-so-numeros-sem-faixa-e-sem-status-calculado.md` (esta story; única alteração desta etapa)

Previstos para a implementação (**não criados agora**): `supabase/migrations/20261216120000_rel_fix_107_populate_exam_result_items_so_numeros.sql`, `supabase/migration-integrity.json`, `supabase/tests/populate_exam_result_items_so_numeros_test.sql`, `docs/runbooks/rel-fix-107-aplicacao-producao.md`, QA gate em `docs/qa/gates/`.

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Meta e contexto | PASS | origem, decisões do dono (D17, D10, D1), ADR-005 e T-06 citados com linha |
| 2. Guia técnico | PASS | versão vigente, linhas da função, leitores e testes conferidos por leitura |
| 3. Referências | PASS | plano `:187`, migration `:854-1009`, ADR-005, pacote `:76`, `:146`, `:155` |
| 4. Auto-contenção | PARTIAL | D1 a D6 e as respostas do dono (perguntas 1 a 3) fecham o desenho |
| 5. Testabilidade | PARTIAL | ACs verificáveis, mas pgTAP e `check:migrations` **não executados aqui**; só no CI e no ambiente do `@data-engineer` |

Resultado: **READY para o `@po`** com D1 a D6 e dependente das respostas do dono. Nada de número, hash ou contagem nesta story vem de memória: tudo é de arquivo citado ou está em "Não conferido".

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Draft inicial (B-137): "hoje" conferido por leitura, desenho, ACs, riscos, perguntas ao dono, decisões do `@po` e texto proposto das linhas B-137, B-166 e B-167 | River (`@sm`) |
