# REL-FIX-107 — `populate_exam_result_items` passa a gravar só os números: sem faixa de referência sem fonte e sem status calculado (migration nova, pgTAP e runbook escritos; aplicação em produção é passo do dono)

**Status:** Done (2026-12-15; PR #180, `5a1a4ff`)
**Tipo:** correção de dado clínico no SQL (SDC) · **Data:** 2026-12-15
**Origem:** item **B-137** de `docs/plano-conclusao-2026-12.md:187` (linha que começa com `| B-137 |`). Decisões do dono: **D17** (`docs/stories/ITER-001.integridade-dado-clinico.md:81`), **D10** na parte do SQL (`:74`), **D1** (`:65`, "o SQL fica para a Sprint 2"); pacote da B-03, linha **T-06** (`docs/clinical/iter-001-golden-cases-pacote-de-assinatura.md:76`), seções 3.2, 4 (itens 2 e 8) e 7.3; **ADR-005** (`docs/architecture/ADR-005-exam-result-items-destino.md`).
**Executor:** `@data-engineer` (migration e pgTAP) com `@dev` só se a Pergunta 5 do dono mexer na Edge Function · **Gate:** `@qa` · **Estimativa:** 0,5 d (a do plano; palpite, não medido).
**Dependência:** nenhuma resposta pendente bloqueia a implementação (corrigido pelo `@po`; ver "Decisões do `@po`"). As Perguntas 1 a 6 **não foram respondidas**; a story segue a decisão escrita D17 e, nas Perguntas 2 e 3, a opção **mais conservadora e reversível** (sem unidade; linhas antigas intocadas). Se o dono responder "Não" à 1 ou (b)/(c) à 2 **antes do merge**, o trabalho para (regra de parada).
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
- Tabela: `exam_result_items` tem `ref_min`, `ref_max` (`20260823000200_exam_result_items.sql:71-72`) e `status_ref` com `CHECK` nos quatro rótulos (`:78`) **todos anuláveis**, `unidade text` anulável (`:68`) e `especie` `NOT NULL DEFAULT 'canino'` com `CHECK` (`:73-74`). Então gravar sem faixa e sem rótulo não exige mudar a tabela.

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
| Edge Function `parse-laudo` | nenhuma ocorrência de `status_ref`; `exam_result_items` só no comentário `index.ts:904-905` (correção do `@po`) | não |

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

- [x] T1 (AC1 a AC5): migration nova com o corpo sem faixa e sem status (`@data-engineer`).
- [x] T2 (AC2 a AC6): pgTAP novo `supabase/tests/populate_exam_result_items_so_numeros_test.sql`, casos (a) a (g).
- [x] T3 (AC7): entrada no `supabase/migration-integrity.json` e `npm run check:migrations`.
- [ ] T4 (AC8): conferir que `database.generated.ts` não muda (CI "Database Types"). Parcial: arquivo sem diff nesta branch; o job do CI só roda no PR.
- [x] T5 (AC10): runbook `docs/runbooks/rel-fix-107-aplicacao-producao.md` (só escrever).
- [ ] T6 (AC9, AC12): gate local e CI do PR; T-06 e demais guardrails sem edição. Parcial: gate local verde (ver "Registro do `@data-engineer`"); CI do PR pendente.
- [ ] T7: levar as Perguntas 1 a 6 ao dono pelo orquestrador; registrar respostas na story.

## Invariantes respeitados

Migrations append-only (nenhuma existente editada, hook e manifesto). Tenancy: a função continua `SECURITY DEFINER` só para `service_role`, sem autorizar por papel de perfil; nenhum código novo no app. Sem service role em código de cliente. Valor clínico não se inventa: a story **tira** faixa sem fonte e não propõe nenhuma. Nada em produção sem runbook e confirmação do dono (AC10). Sem PII (pgTAP sintético, como `laudo_ia_flow_behavior_test.sql:1-9`). Artigo IV: cada afirmação tem arquivo e linha ou está em "Não conferido".

## Não conferido

- Execução de qualquer SQL, pgTAP, teste unitário ou `check:migrations` (ver "Como foi conferido").
- Corpo da função **em produção** (só se sabe que as migrations aplicadas são as mesmas, `docs/STATUS.md:22-23`).
- Fonte das faixas dos 21 parâmetros além de ureia e creatinina (o pacote só lista quatro).
- Valor atual de `PARSE_LAUDO_INTERPRETATION` em produção; existência de laudos gravados com texto interpretativo (consulta proposta para o runbook, **não executada**: contagem em `laudos_pdf` por `ia_provenance->>'interpretation_requested' = 'true'`, só `count(*)`).
- Quantas linhas existem em `exam_result_items` em produção e quantas têm `status_ref`.
- ~~Se algum teste fixa a contagem de migrations em 45 (ficaria 46 depois desta).~~ Resolvido pelo `@po`: nenhum fixa 45 (ver "Validação do `@po`").
- Outras stories com migration em andamento (afeta o carimbo, D1).
- Se alguém consulta `exam_result_items` direto no painel do Supabase (fora do repositório).

## Divergências da linha B-137 do plano (para o orquestrador; o `@sm` não edita o plano)

1. A linha pede ao `@data-engineer` "tirar as faixas e o status da função"; confere com o código, e o **corpo inteiro** (25 parâmetros, `:921-953`) tem faixa, não só ureia e creatinina (o pacote cita só esses dois analitos).
2. A linha fala em `PARSE_LAUDO_INTERPRETATION` e cita `index.ts:50-63` e `:347-353`: confere (o bloco neutro está em `:347-353`, aplicado em `:833-844`).
3. O pacote (`...pacote-de-assinatura.md:146`, item 2) e a linha dizem que as linhas antigas "seguem sem leitor": confere (grep, seção "Quem lê").
4. O pacote (`:148`, item 4) e `docs/clinical/fontes-faixas-referencia-2026-12.md:96` já têm errata sobre a espécie não resolvida (`outro`, não canino); o código vigente confirma `outro` (`20260830000000...sql:910-919`).
5. A estimativa de 0,5 d é palpite do plano; a story acrescenta runbook e pgTAP novo, o que pode ultrapassar (não medido).

## File List

- `docs/stories/REL-FIX-107.populate-exam-result-items-so-numeros-sem-faixa-e-sem-status-calculado.md` (esta story; `@sm`, `@po` e checkboxes, File List, registro e Change Log do `@data-engineer`)
- `supabase/migrations/20261216120000_rel_fix_107_populate_exam_result_items_so_numeros.sql` (nova; `@data-engineer`)
- `supabase/migration-integrity.json` (entrada nova da migration; nenhuma entrada existente mudou)
- `supabase/tests/populate_exam_result_items_so_numeros_test.sql` (novo pgTAP, 29 asserções, casos a a g)
- `docs/runbooks/rel-fix-107-aplicacao-producao.md` (novo runbook, só escrito, não executado)

Previsto para o `@qa`: gate em `docs/qa/gates/`.

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Meta e contexto | PASS | origem, decisões do dono (D17, D10, D1), ADR-005 e T-06 citados com linha |
| 2. Guia técnico | PASS | versão vigente, linhas da função, leitores e testes conferidos por leitura |
| 3. Referências | PASS | plano `:187`, migration `:854-1009`, ADR-005, pacote `:76`, `:146`, `:155` |
| 4. Auto-contenção | PARTIAL | D1 a D6 e as respostas do dono (perguntas 1 a 3) fecham o desenho |
| 5. Testabilidade | PARTIAL | ACs verificáveis, mas pgTAP e `check:migrations` **não executados aqui**; só no CI e no ambiente do `@data-engineer` |

Resultado: **READY para o `@po`** com D1 a D6 e dependente das respostas do dono. Nada de número, hash ou contagem nesta story vem de memória: tudo é de arquivo citado ou está em "Não conferido".

## Validação do `@po`

**Veredito: GO 8/10** (não condicionado a resposta do dono; ver a regra de parada). Pax (`@po`), 2026-12-15, tarefa `validate-next-story` em modo autônomo, sobre `9a3e777` (`local/b137`).

**Como foi conferido.** Leitura e `grep` na árvore `wt-b137`. Executado: `node scripts/verify-migration-integrity.mjs --check` em `web/` na cabeça (saída: "Migration integrity PASS: 45 active file(s), SHA-256 raw bytes, 7 disclosed transition(s)."). Sonda numa cópia `git archive HEAD` fora da árvore (`/tmp/claude-0/s/944647417887/scratchpad/po-b137-probe/`, apagada depois), com `git init` e a cabeça como base: (1) migration nova sem entrada no manifesto: falha com "active migration files differ from the SHA-256 manifest"; (2) com a entrada e `MIGRATION_BASE_REF` = base: "PASS: 46 active file(s)", exit 0; (3) carimbo `20261204115959` (anterior ao último): exit 1 (regra de `web/scripts/lib/migration-integrity.mjs:201-208`). **Nenhum SQL e nenhum pgTAP foi executado** (sem `supabase`/`pg_prove` aqui, como o `@sm` registrou).

**Afirmações do `@sm`, reconferidas:**

| Afirmação | Resultado do `@po` |
|---|---|
| Versão vigente em `20260830000000...sql:854-1009`, sem redefinição posterior | **Confirmado**: `grep` em `supabase/migrations/` acha `CREATE OR REPLACE FUNCTION private.populate_exam_result_items` só em `20260823000300...sql:50` e `20260830000000...sql:854`; `20261104000000...sql:9` é comentário |
| 25 parâmetros com faixa | **Confirmado**: `:924-930` (7), `:932-938` (7), `:940-941` (2), `:943-949` (7), `:951-952` (2); cada linha com unidade fixa e 4 números de faixa |
| Ninguém chama a função | **Confirmado** em `web/src`, `web/scripts`, `supabase/functions`: só o comentário `parse-laudo/index.ts:904-905`; guardrails `rotas-e-autorizacao.test.ts:634` (rotas `results-local` e `exames-manuais`) e `:1180` (Edge Function, `.rpc("populate_exam_result_items"`) |
| Nenhum código lê `status_ref` do banco | **Confirmado**: em `web/src` só `database.generated.ts:163,180,197` (tipo) e o export (`export/route.ts:188`, calculado na hora; `export-csv.ts:44`, `export-xlsx.ts:59`, `export-format.ts:21`) |
| pgTAP existentes não executam o corpo | **Confirmado**: `sprint0_security_forward_test.sql:126-199` (metadados e privilégios), `tenancy_negative_test.sql:288-301` (privilégio de `anon`/`authenticated`), `laudo_ia_flow_behavior_test.sql:980-985` (contagem 0 na tabela). **Achado novo:** nenhum pgTAP afirma `SECURITY DEFINER`, dono e `search_path` da função **privada** (o `:126-143` só afirma isso do invólucro público); o caso (g) passa a afirmar (D5) |
| T-06 em `referencias-clinicas.test.ts:301-312` | **Confirmado** (o teste se chama "ITER-001 AC5"; o pacote `:76` o chama T-06) |
| Tabela "Quem lê": Edge Function sem `exam_result_items` | **Corrigido**: aparece no comentário `index.ts:904-905` |
| `especie` com `CHECK` em `:73` | **Corrigido**: `:73-74` |
| "Não conferido: teste que fixe 45 migrations" | **Resolvido**: nenhum fixa 45. `schema-drift.test.ts:22-28` exige repositório = manifesto e `>= 44`; `especie-paciente.test.ts:203` e `status-paciente.test.ts:60` exigem `> 20`; `tipos-do-banco.test.ts:52-66` só procura `DEFAULT NULL` de funções `public`. A migration nova só precisa da entrada no manifesto (sonda acima) |
| pgTAP roda no CI como está | **Confirmado**: job `database-contract` (`.github/workflows/ci.yml:153-191`) faz `supabase db reset --local --no-seed` e `supabase test db --local` (`:179-181`), que pega arquivo novo em `supabase/tests/`. **Não citado pelo `@sm`:** o mesmo job roda `supabase db lint --schema public,private --level warning --fail-on warning` e os advisors de segurança e desempenho (`:184-190`): o corpo novo tem de passar sem aviso |
| Fixtures para o caso que executa o corpo | **Existem no padrão**: `tenancy_negative_test.sql:100-111` insere, como `postgres`, laudo `concluido` e linha de `exam_result_items` direto; `laudo_ia_flow_behavior_test.sql:38-103` cria usuário, clínica, membership, tutor, pet e laudo sintéticos. **Não conferido por execução:** gravar `resultado_ia` direto no `INSERT` do laudo (o `grep` só achou o gatilho `trg_laudos_pdf_updated_at` em `laudos_pdf`). Restrições a respeitar: `fk_exam_items_laudo_same_clinic` e `fk_exam_items_pet_same_clinic` (`20261118120000...sql:439-461`): laudo, pet e linha antiga na mesma clínica |

**Checklist de 10 pontos (`story-lifecycle`), sobre o Draft recebido:**

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título claro e objetivo | 1 | diz o que muda e o que fica com o dono |
| 2 | Descrição completa | 1 | linguagem simples para o dono; `arquivo:linha` conferidos; dois deslizes pequenos corrigidos (Edge Function, `:73-74`) |
| 3 | ACs testáveis | **0** | AC5 dependia da Pergunta 2; a lista do caso (d) ficava "fixada pelo `@po`"; AC6 confiava em pgTAP que não afirma `SECURITY DEFINER`/`search_path` da função privada. Corrigido por D3 e D5 |
| 4 | Escopo (dentro e fora) | 1 | "Fora de escopo" explícito; Edge Function só descrita |
| 5 | Dependências | **0** | o cabeçalho dizia "depende das respostas 1 a 3", incompatível com Ready; corrigido: nada pendente bloqueia (D3, D6, regra de parada) |
| 6 | Estimativa | 1 | 0,5 d, palpite declarado |
| 7 | Valor | 1 | fecha a parte SQL de D1/D17 |
| 8 | Riscos | 1 | completos; acrescento o `db lint` em nível de aviso (D6) |
| 9 | Critério de pronto | 1 | AC12 com pgTAP no CI; regra de parada abaixo |
| 10 | Alinhamento com a origem | 1 | linha B-137 (`plano:187`), D17 (`ITER-001:81`), D1 (`:65`), D10 (`:74`), ADR-005 §2, §4 e §5 |

**Total: 8/10, GO.** Status Draft → Ready. As Decisões do `@po` prevalecem sobre o Desenho e os ACs.

## Decisões do `@po` (prevalecem sobre o Desenho e os ACs)

| # | Decisão | Motivo |
|---|---|---|
| D1 | Migration `supabase/migrations/20261216120000_rel_fix_107_populate_exam_result_items_so_numeros.sql`. Se o `main` ganhar migration com carimbo igual ou posterior antes do merge, o `@data-engineer` troca o carimbo (arquivo e manifesto) **antes** do merge; nunca depois de aplicada | o nome casa `MIGRATION_FILE_RE` (`migration-integrity.mjs:6`); é posterior a `20261204120000` (última de 45); nenhuma branch local nem remota acrescenta migration em relação ao `main` (`git diff --diff-filter=A main...<ref> -- supabase/migrations` vazio em todas); o CI recusa carimbo não posterior à base (`ci.yml:54-57`; sonda (3)) |
| D2 | `ON CONFLICT (laudo_id, parametro) DO UPDATE` regrava `valor`, `especie`, `data_coleta`, `extracted_at` e põe `NULL` em `ref_min`, `ref_max`, `status_ref` **e `unidade`** (hoje `unidade` não é regravada, `20260830000000...sql:997-1004`) | evita linha com número novo ao lado de faixa, rótulo ou unidade antigos. Só age se alguém chamar a função de novo para um laudo que já tem linhas (ninguém chama); **não** é a Pergunta 3 (não varre linhas antigas). Reversível: o que é apagado era função fixa de `parametro`, `especie` e `valor` pelas constantes de `:921-978`, recuperável pela migration de rollback; o número do exame (`valor`) nunca é apagado |
| D3 | `unidade` = `NULL` em toda linha gravada; nenhuma unidade no corpo. **A Pergunta 2 não foi respondida; esta é a opção mais conservadora e reversível**: não inventa unidade (a fixa não vem do laudo, ADR-005 `:19`), e uma migration futura pode gravar a unidade revisada se o dono pedir (B-166). Resposta (b) ou (c) antes do merge: parar | No Invention; ADR-005 §1 item 3 |
| D4 | `especie` continua gravada, com o mapeamento de `:903-919` copiado literalmente (`canino`, `felino`, `outro`) | coluna `NOT NULL` com `CHECK` (`20260823000200...sql:73-74`); é dado do cadastro, não interpretação; mudar o mapeamento seria escopo novo |
| D5 | **Lista fechada do pgTAP (d)**, sobre `prosrc` de `private.populate_exam_result_items(uuid)`: (d1) `prosrc !~* '''(normal\|baixo\|alto\|indisponivel)'''`; (d2) `prosrc !~* '(ref_m(in\|ax)_(canino\|felino)\|com_refs)'`; (d3) depois de tirar comentários (`--[^\n]*`) e, em seguida, literais entre apóstrofos (`'[^']*'`), todo número que sobra (`\m[0-9]+(\.[0-9]+)?\M`) é `0` (o contador inicial); (d4) nenhum literal entre apóstrofos com `/` ou `%`, e nenhum `'fL'` ou `'pg'`; (d5) `prosrc !~* '\mCASE\M'`. **Caso (g) no arquivo novo**: função privada com dono `postgres`, `prosecdef = true`, `proconfig` de `search_path` vazio (mesma lista de `sprint0_security_forward_test.sql:135-139`), sem `EXECUTE` para `PUBLIC`, `anon` e `authenticated`, com `EXECUTE` para `service_role`. Casos (a) e (b) também afirmam `unidade IS NULL`; (b) usa pet de espécie aceita pelo cadastro e fora de `canino`/`felino` (por exemplo `equino`) | (d3) cobre os 100 números de faixa e (d4) as unidades sem copiar nenhum número clínico para o teste; nenhum pgTAP existente afirma `SECURITY DEFINER`/`search_path` da privada. Amostras: números sintéticos (nenhum valor clínico), UUIDs próprios do arquivo; `BEGIN`/`ROLLBACK` |
| D6 | Corte: só migration, pgTAP novo, manifesto e runbook escrito. Nada em `web/src`, `web/tests`, `supabase/functions` nem `database.generated.ts`. O comentário do T-06 (`referencias-clinicas.test.ts:302-305`) **não** é editado: as linhas antigas ainda têm `status_ref`, e a trava continua valendo. Perguntas 2 (b/c), 3, 5 e 6 → B-166; Pergunta 4 → B-167. O corpo novo precisa passar no `supabase db lint ... --fail-on warning` e nos advisors (`ci.yml:184-190`): nenhuma variável sem uso | mantém a story pequena e a decisão do dono separada do código |

**Ajustes nos ACs pelas decisões:** AC5 passa a ser "`unidade` é `NULL` em toda linha gravada (D3)". AC6 inclui o caso (g) do arquivo novo. AC12 exige o job "Database Contract" inteiro verde no CI do PR (pgTAP, `db lint`, advisors), não só o pgTAP. O caso (d) usa a lista D5, sem acréscimo.

## Regra de parada do gate (`@qa`)

- **FAIL (volta ao `@data-engineer`, no máximo 2 iterações; a terceira escala ao orquestrador):** qualquer migration existente com bytes diferentes (`check:migrations` com `MIGRATION_BASE_REF` falha); carimbo não posterior à última do `main`; manifesto sem a entrada; migration com `UPDATE`, `DELETE`, `TRUNCATE`, `DROP` ou qualquer comando fora de `CREATE OR REPLACE FUNCTION`, `ALTER FUNCTION ... OWNER`, `REVOKE`, `GRANT`, `COMMENT ON FUNCTION`, `BEGIN`/`COMMIT`; corpo da função com qualquer item da lista D5; assinatura, retorno, dono, `SECURITY DEFINER`, `search_path` ou bloco de autorização (`:862-901`) diferentes do texto de `20260830000000...sql`; qualquer arquivo alterado em `web/src`, `web/tests`, `supabase/functions` ou `web/src/types/database.generated.ts`; teste existente removido, pulado ou editado; número clínico, PII ou conteúdo de laudo real em migration, pgTAP ou runbook; runbook ausente ou com passo que aplica algo sem confirmação do dono.
- **Sem PASS antes do CI:** o pgTAP só roda no CI. Antes do job "Database Contract" verde no PR, o máximo é CONCERNS ("aguardando CI"); PASS exige o link do CI verde (Database Contract, Database Types e o job de Node com `npm test` e "Piso de cobertura: OK.").
- **Para tudo e devolve ao `@po` (não ao `@data-engineer`):** se, antes do merge, o dono responder "Não" à Pergunta 1 ou (b)/(c) à Pergunta 2. Resposta a 3, 4, 5 ou 6 não para esta story: vai para B-166 ou B-167.
- **Vira linha nova, não reabre:** dúvida sobre a fonte das faixas (sai tudo, então não importa aqui), corpo da função em produção diferente do repositório (o runbook para e chama o `@data-engineer`), CodeRabbit não executado (só no WSL do dono).

## Perguntas ao dono: o que bloqueia (registro do `@po`; respostas ainda pendentes)

**Bloqueia a implementação:** nenhuma. A 1 já tem resposta escrita sua (D17); a 2 e a 3 seguem a opção que não inventa nada e pode ser desfeita depois. **Só se você responder "Não" à 1, ou (b)/(c) à 2, antes de o código entrar, paramos.**

**Não bloqueia (vira tarefa nova, B-166 ou B-167):** 3 (limpar faixa e rótulo dos registros antigos), 4 (apagar a tabela antiga e a função), 5 (texto de interpretação da IA), 6 (se o interruptor existe no painel).

## Textos exatos para o plano (`@po`; substituem os do `@sm`; uma linha física cada, 7 barras)

```text
| B-137 | **Story `REL-FIX-107` (Ready, `@po` GO 8/10):** `private.populate_exam_result_items` passa a gravar só números (valor, data da coleta, espécie do cadastro), sem faixa sem fonte, sem unidade fixa e sem status calculado (D17 e D10 da `ITER-001`, com D1; pacote da B-03, linha T-06; ADR-005). Versão vigente `supabase/migrations/20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql:854-1009` (25 parâmetros com faixa em `:921-953`, status em `:972-978`); ninguém chama a função e ninguém lê `status_ref` da tabela; T-06 intacto. Migration nova `20261216120000_rel_fix_107_populate_exam_result_items_so_numeros.sql`, pgTAP novo (casos a a g, lista D5), manifesto e runbook só escrito; perguntas do dono não respondidas, opções conservadoras (sem unidade; linhas antigas intocadas). Implementação: {PR}, merge {merge}, CI {CI} | `@sm` `@po` `@data-engineer` `@qa`; `@devops` no PR; dono na aplicação em produção | — | 0,5 d (palpite, não medido) | migration nova sem faixa, sem unidade e sem status na função; pgTAP novo verde no job Database Contract do CI (com `db lint` e advisors); `check:migrations` verde; T-06 e guardrails sem edição; `database.generated.ts` sem mudança; runbook em `docs/runbooks/` antes de qualquer aplicação; `lint`, `typecheck` e `test` verdes |
| B-166 | **[Dono]** Pendências do histórico depois da `REL-FIX-107` (B-137), cada uma só se o dono responder: (a) Pergunta 3 "(b)": zerar `ref_min`, `ref_max` e `status_ref` das linhas antigas de `exam_result_items` em migration separada, com contagem antes e depois e runbook; (b) Pergunta 2 "(b)" ou "(c)" depois do merge: gravar a unidade revisada do laudo ou a fixa, em migration nova; (c) Pergunta 5 "(a)": tirar da Edge Function `parse-laudo` o interruptor `PARSE_LAUDO_INTERPRETATION` e o pedido do bloco interpretativo (`supabase/functions/parse-laudo/index.ts:50-63`, `:338`, `:373-374`, `:833-844`), com deploy manual da função; Pergunta 6 registrada como informação. Sem resposta, não fazer | `@sm` `@po` `@data-engineer` `@dev` `@qa`; dono na decisão | B-137 | não estimado | resposta do dono registrada na story; uma story por item respondido; migration ou mudança da função com teste; runbook antes de qualquer aplicação; `lint`, `typecheck` e `test` verdes |
| B-167 | **[Dono]** Remoção física de `public.exam_result_items` e de `public`/`private.populate_exam_result_items(uuid)` (ADR-005 §4, `docs/architecture/ADR-005-exam-result-items-destino.md:35-44`), só com confirmação escrita do dono (Pergunta 4 da `REL-FIX-107`): conferência somente leitura de que nada chama, `count(*)`, backup lógico fora do Supabase, migration nova com `DROP` e rollback por restauração; guardrails que citam a tabela ou a função (T-06 em `referencias-clinicas.test.ts:301-312`, `sprint0_security_forward_test.sql`, `tenancy_negative_test.sql`, `staging-audit-safety.test.ts:103`, `sql-e-migrations.test.ts:395-420`) mudam por decisão citada, editados e não apagados | `@sm` `@po` `@data-engineer` `@qa`; `@devops` no PR; dono na confirmação e na aplicação | B-137 | não estimado | confirmação escrita do dono; runbook com backup e rollback; pgTAP e guardrails ajustados com a decisão citada; nada aplicado sem confirmação |
```

## Não conferido (registro do `@po`)

- Execução de qualquer SQL ou pgTAP (sem `supabase`/`pg_prove` aqui): o caso que executa o corpo, a gravação de `resultado_ia` direto no `INSERT` do laudo, o comportamento de RLS com `FORCE` dentro da função (só a evidência indireta de `tenancy_negative_test.sql:109-111`, que grava na tabela como `postgres`), o `supabase db lint` e os advisors sobre o corpo novo.
- `npm run lint`, `npm run typecheck` e `npm test` (a story do `@po` só muda este arquivo).
- Corpo da função em produção, valor de `PARSE_LAUDO_INTERPRETATION` em produção, contagens de `exam_result_items` em produção.
- Stories com migration em andamento fora deste clone (só branches locais e `origin` daqui foram vistas).
- CodeRabbit (só no WSL do dono).

## Registro do `@data-engineer` (Dara, 2026-12-15)

**Base:** `local/b137` em `49e2e08`. Decisões D1 a D6 do `@po` seguidas sem desvio.

**O que foi feito.**

- Migration `20261216120000`: `CREATE OR REPLACE FUNCTION private.populate_exam_result_items(uuid)` com cabeçalho, `DECLARE`, autorização, validações e mapeamento de espécie copiados de `20260830000000...sql:854-919`; `VALUES` só com `parametro`, `categoria` e `valor`; `INSERT` sem `unidade`, `ref_min`, `ref_max`, `status_ref`; `ON CONFLICT ... DO UPDATE` regrava `valor`, `especie`, `data_coleta`, `extracted_at` e põe `NULL` em `unidade`, `ref_min`, `ref_max`, `status_ref` (D2, D3). Depois: `ALTER FUNCTION ... OWNER TO postgres`, `REVOKE`/`GRANT` iguais a `:1011-1015`, `COMMENT ON FUNCTION` novo. Comandos de topo: só `BEGIN`, `CREATE OR REPLACE FUNCTION`, `ALTER FUNCTION`, `REVOKE`, `GRANT`, `COMMENT ON FUNCTION`, `COMMIT`. A única palavra `UPDATE` do arquivo é o `ON CONFLICT ... DO UPDATE` dentro do corpo (D2), não um comando de dados da migration.
- pgTAP `populate_exam_result_items_so_numeros_test.sql`, `plan(29)`: (a) 3, (b) 6, (c) 6, (d) 5 (d1 a d5 da lista D5, sem acréscimo), (e) 2, (f) 2, (g) 5 (dono, `SECURITY DEFINER`, `search_path`, assinatura e retorno, `PUBLIC`, `anon`/`authenticated`, `service_role`). Fixtures sintéticas (clínica, tutor, 3 pets canino/felino/equino, 5 laudos `concluido` com `origem_resultado = 'manual'` e `resultado_ia` gravado direto no `INSERT`); números sintéticos (`101.0101`, `202.0202`, `303.0303`, `909.0909`, `111.1111`, `222.2222`), nenhum valor clínico. Chamada pelo invólucro público com `SET LOCAL ROLE service_role` e o claim.
- Manifesto: entrada nova com sha256 `9104d3e8cd3da8465c4eccb99e194e11148777f7e2ace63631c8576cd354f683`.
- Runbook `docs/runbooks/rel-fix-107-aplicacao-producao.md`, seções 0 a 8, com `md5(prosrc)` antes e depois, rollback por migration nova e confirmação explícita do dono. Não executado.

**Executado localmente** (Postgres 16.15 descartável em `/tmp`, `pgtap` 1.3.2 instalado por `apt`; esqueleto mínimo de Supabase escrito para o ensaio: papéis `anon`/`authenticated`/`service_role`, `auth.users`, `auth.jwt()`, `auth.uid()`, `storage.objects`; as 45 migrations do repositório reaplicadas, com uma adaptação **só na cópia do ensaio**: `MAINTAIN` retirado de `20260717114916` porque é privilégio do Postgres 17):

| Verificação | Resultado |
|---|---|
| Migration nova aplicada sobre as 45 | sem erro; `md5(prosrc)` antes `9376ca5a6800cce7fc79386fd6fb5fd2`, depois `69c1196955949d712d2091198f599608`; dono `postgres`, `prosecdef` `true`, `proconfig` `{"search_path=\"\""}`, ACL `{postgres=X/postgres,service_role=X/postgres}` |
| pgTAP novo, corpo novo | **29/29 ok** |
| pgTAP novo, corpo antigo (banco clonado com `:854-1015` reaplicado) | **9 falhas** (3, 6, 7, 16 a 20, 24): o teste distingue os corpos; os casos (c) passam nos dois, o que confirma AC3 |
| Rollback por reaplicação de `:854-1015` | `md5(prosrc)` volta a `9376ca5a6800cce7fc79386fd6fb5fd2` |
| Suíte pgTAP inteira (18 arquivos, 546 asserções) | iguais com corpo novo e antigo, exceto o arquivo novo: 2 falhas do ambiente nos dois (`tenancy_negative_test.sql` teste 32, `DELETE` em `storage.objects`, que o esqueleto não protege; `active_clinic_admin_race_test.sql`, conexões `dblink`); `sprint0_security_forward_test.sql` 17/17 e `laudo_ia_flow_behavior_test.sql` 110/110 |
| Blocos RF-01, RF-02 e RF-03 do runbook | rodam sem erro no banco local (sem dado real) |
| `npm run check:migrations` | PASS, 46 arquivos; também com `MIGRATION_BASE_REF` = `49e2e08...` e = `39f2df0...` (hashes completos): PASS 46, exit 0 |
| `npm run lint` / `npm run typecheck` | exit 0 / exit 0 |
| `npm test` | 2714 testes, 2714 pass, 0 fail, "Piso de cobertura: OK." (base + 0: nenhum arquivo de `web/` mudou) |
| Varredura de invisíveis (Cf, Zs fora de U+0020, CR) nos 3 arquivos novos e nos 2 editados | 0 |

**Não executado:** `supabase test db --local`, `supabase db lint --schema public,private --level warning --fail-on warning` e os advisors (sem CLI `supabase` e sem Docker ativo; o `plpgsql_check` do `apt` não carrega neste servidor: `undefined symbol: heap_datum_check`). O ensaio local difere do Supabase real em pontos que importam: Postgres 16 (o CI usa a imagem da CLI 2.107.0), `postgres` superusuário (RLS e `FORCE` não exercitados de verdade dentro da função) e esqueleto de `auth`/`storage` escrito à mão. Database Types e a contagem do CI também só no PR.

**Riscos para o job "Database Contract".** (1) `db lint` com `plpgsql_check`: o corpo novo usa todas as variáveis declaradas (as mesmas do corpo vigente, que passa no CI); `v_laudo.created_at` continua lido e não usado, como hoje. (2) A gravação de `resultado_ia` direto no `INSERT` de `laudos_pdf` funcionou localmente; se alguma política ou gatilho do Supabase real a impedir, o pgTAP quebra nas fixtures. (3) A saída de `SELECT set_config(...)` aparece no TAP como linha solta, igual a `laudo_ia_flow_behavior_test.sql:140`; o `pg_prove` local aceitou.

## QA Results

**Gate: CONCERNS ("aguardando CI", iteração 0, sem retorno ao `@data-engineer`).** Quinn (`@qa`), 2026-12-15, cabeça `ecc600a`, base `39f2df0`. Arquivo de gate: `docs/qa/gates/REL-FIX-107-populate-exam-result-items-so-numeros-sem-faixa-e-sem-status-calculado.yml`. Pela regra de parada do `@po`, não há PASS antes do job Database Contract verde no PR; nenhum item de FAIL foi acionado.

Medido pelo `@qa` (cópias `git archive` em `/tmp/claude-0/s/944647417887/scratchpad/qa-b137/`; PostgreSQL 16.15 local descartável com `pgtap` e `pg_prove` do `apt` e esqueleto de Supabase escrito pelo `@qa`; nada reaproveitado do ensaio do `@data-engineer`):

| Checagem | Resultado |
|---|---|
| Migration contra o corpo vigente | `diff` de `20260830000000...sql:854-920` contra a nova `:31-97`: vazio (assinatura, retorno, `SECURITY DEFINER`, `search_path`, autorização, validações, espécie); grants `:1011-1015` iguais; 25 de 25 parâmetros com o mesmo caminho do `resultado_ia` |
| Comandos e palavras | topo: só `BEGIN`, `CREATE OR REPLACE FUNCTION`, `ALTER FUNCTION ... OWNER`, `REVOKE`, `GRANT`, `COMMENT ON FUNCTION`, `COMMIT`; fora de comentários `UPDATE` 1 (o `DO UPDATE` do `ON CONFLICT`, D2), `DELETE`/`TRUNCATE`/`DROP`/`CASE` 0; lista D5 limpa por script |
| Escopo | `web/src`, `web/tests`, `supabase/functions`, `database.generated.ts`, `.github` sem diff; nenhuma migration existente alterada; carimbo posterior à última de `39f2df0` e de `origin/main` `6e7ceca`; entrada no manifesto = `sha256sum` do arquivo |
| pgTAP novo | corpo novo 29/29; corpo antigo 9 falhas (3, 6, 7, 16 a 20, 24): **reproduzido**. Suíte de 18 arquivos, 546 asserções, igual nos dois corpos fora do arquivo novo (2 falhas do ambiente local, as mesmas declaradas) |
| Mutantes do `@qa` | 8 de 9 mortos (DO UPDATE sem `unidade`/`ref_min`/`status_ref` nulos, valor antigo mantido, espécie, `GRANT` a `authenticated`, `search_path`); vivo: caminho trocado de parâmetro ausente da fixture (TEST-RF107-01, low) |
| Catálogo local | `md5(prosrc)` `9376ca5a…` → `69c11969…`; dono `postgres`, `prosecdef` true, `search_path` vazio, ACL só `postgres` e `service_role`; rollback local volta ao md5 antigo |
| Runbook | só documento, confirmação explícita do dono antes de qualquer escrita, rollback por migration nova, sem segredo e sem PII; RF-01 a RF-03 rodam no clone local |
| Gate local | `lint` 0, `typecheck` 0, `npm test` 2714/2714 na cabeça e na base `39f2df0` (+ 0), "Piso de cobertura: OK.", `check:migrations` PASS (46, também com `MIGRATION_BASE_REF` = `39f2df0`) |
| Invisíveis e PII | 0 nos 5 arquivos do diff; só números e nomes sintéticos |

Riscos do job Database Contract: (1) `db lint`/`plpgsql_check` baixo (não reproduzido: a extensão do `apt` não carrega; o corpo novo é subconjunto do antigo, que passa no `main`); (2) fixtures como `postgres` sem exercitar RLS/`FORCE` baixo (os vizinhos fazem o mesmo e passam; atributos do papel `postgres` na imagem da CLI não conferidos); (3) linha solta do `set_config` muito baixo (`laudo_ia_flow_behavior_test.sql:140` igual). Nenhum provável de quebrar o CI.

Condições: rebase e reconferência do carimbo (COND-RF107-01); PASS só com o link do CI verde (COND-RF107-02); **a migration não foi aplicada em staging nem em produção, e aplicar exige o runbook e a confirmação explícita do dono** (COND-RF107-03). Achados low na linha nova **B-160** (texto no gate). Status Ready → InReview pelo `@qa` (o `@data-engineer` deixou Ready; OBS-RF107-01).

Não conferido: CI do PR; `supabase test db`, `db lint` e advisors; Postgres e papéis da imagem Supabase; corpo e contagens em produção ou staging; bloco SQL do caminho 2 do runbook (ainda não existe); CodeRabbit (só no WSL do dono).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Draft inicial (B-137): "hoje" conferido por leitura, desenho, ACs, riscos, perguntas ao dono, decisões do `@po` e texto proposto das linhas B-137, B-166 e B-167 | River (`@sm`) |
| 2026-12-15 | 0.2.0 | Validated GO (8/10) — Status: Draft → Ready. Decisões D1 a D6 fixadas (D3 e Pergunta 3: opções conservadoras e reversíveis, perguntas do dono não respondidas); lista fechada do pgTAP (d) e caso (g) da função privada; correções da Edge Function (`index.ts:904-905`) e do `CHECK` (`:73-74`); `check:migrations` e sonda de migration nova executados; regra de parada do gate; textos B-137, B-166 e B-167 | Pax (`@po`) |
| 2026-12-15 | 0.3.0 | Implementação: migration `20261216120000`, pgTAP novo (29 asserções, casos a a g), entrada no manifesto e runbook escrito; pgTAP executado num Postgres 16 local (29/29; 9 falhas com o corpo antigo); `check:migrations` PASS 46; `lint`, `typecheck` e `test` (2714) verdes; `supabase test db`, `db lint` e advisors não executados (só no CI) | Dara (`@data-engineer`) |
| 2026-12-15 | 0.4.0 | Gate do `@qa`: CONCERNS aguardando CI, iteração 0; pgTAP reproduzido (29/29 no corpo novo, 9 falhas no antigo), 8 de 9 mutantes mortos, `npm test` 2714 = base, `check:migrations` PASS 46; achados low na linha nova B-160; Status Ready → InReview | Quinn (`@qa`) |
| 2026-12-15 | 0.5 | Status: InReview → Done. PR #180 mesclado (`5a1a4ff`); CI do PR run `49568894917` (cabeça `690bbc2`), tentativa 1: 11 jobs success e 1 skipped, 2718 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; CI do `main`, run `49571063603` (`5a1a4ff`), tentativa 1, 11 jobs success e 1 skipped, 2718 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; deployment de Production `8571309430` success. Total do CI do PR = base do `main` (2718) + 0; job "Database Contract" success (pgTAP: 18 arquivos, 559 testes, `Result: PASS`, com `populate_exam_result_items_so_numeros_test.sql` ok; `db lint` e advisors sem falha) e "Database Types" success. A migration NÃO foi aplicada em staging nem em produção: aplicar exige o runbook `docs/runbooks/rel-fix-107-aplicacao-producao.md` e a confirmação explícita do dono. Sobras nas linhas B-160, B-166 e B-167 do plano | Orquestrador |
