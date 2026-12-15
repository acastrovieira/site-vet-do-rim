# Runbook OPS-003: saneamento do laudo preso do PROD-1 (destino `abandonado`)

- **Origem:** incidente de 2026-12-15 no passo §2.1(d) do [runbook ITER-002](iter-002-aplicacao-producao.md). O cron `recover-laudo-claims` respondeu `200` com `failed: 1`, e o §3 daquele runbook mostrou `prod1_preso = 1`.
- **Nome:** `ops-002` já é usado pela story [`OPS-002`](../stories/OPS-002.backup-logico-agendado-e-06.md) (backup lógico); por isso este é o `ops-003`.
- **SQL de escrita:** [`sql/ops-003-saneamento.sql`](sql/ops-003-saneamento.sql) (Passo 1). Tem **254 linhas**; sha256 `0ad432b6c122ad31f837e960ad0054a414697abdc1de46d2d27a65278efa4d83`.
- **Autor:** @data-engineer, 2026-12-15. **Revisão:** gate do @qa (CONCERNS) incorporado em 2026-12-15 (achados D1 a D6, L1 a L8).
- **Quem executa:** só o dono, no SQL Editor do Supabase. Nenhum agente recebe credencial nem executa em produção (invariante 6). **Os dois passos 🔒 (1 e 3)** exigem, cada um, a frase de confirmação escrita do dono na conversa antes de rodar.
- **Como conduzir:** quem conduz entrega cada bloco **na conversa**, pronto para copiar, **um por vez e na ordem**. O bloco seguinte só sai depois de receber a saída do anterior. Valem as regras do [runbook ITER-003 §0.2 a §0.4](iter-003-aplicacao-producao.md), salvo o que este runbook diz sobre o aviso de operação destrutiva no Passo 1.

## Ordem

| Passo | O quê | Escreve? |
|---|---|---|
| 0 | Pré-checagem da linha e fotografia dos números | não |
| 0b | Versão do trigger de imutabilidade e do reaper em produção; decide se o Passo 1 pode rodar | não |
| 1 🔒 | Saneamento (uma transação) | sim, 1 linha e a recriação da restrição |
| 2 | Pós-checagem | não |
| 3 🔒 | *Run* do cron `recover-laudo-claims` | sim (o cron) |

## 1. Contexto

**O que aconteceu.** Um laudo está preso em `processando` sem claim desde antes da ITER-002 (STATUS P-05, PROD-1). A ITER-002 deu ao reaper (`private.recover_expired_laudo_claims`) um segundo laço que devolve esses laudos para `erro`. Em produção, o `UPDATE` desse laço falha para essa linha. O bloco `EXCEPTION WHEN OTHERS` do laço (`supabase/migrations/20261201120400_iter002_reaper_lint_fix.sql:176-179`) só incrementa `failed` e não grava o motivo.

**Causa, confirmada por consulta somente leitura em 2026-12-15.** A restrição `chk_laudos_pdf_canonical_storage_path` foi criada `NOT VALID` em `20261118120000_security_audit_total_hardening.sql:157-172` e nunca foi validada. Uma restrição `NOT VALID` não confere as linhas antigas, mas o Postgres a confere em **todo UPDATE** de qualquer linha. O laudo é anterior à reserva canônica e tem `storage_path` no formato antigo `{user_id}/...` (descrito em `20260718120000_laudo_upload_reservation.sql:4-10`). Por isso qualquer `UPDATE` nele falha com 23514, seja para `erro`, seja para `abandonado`.

**Evidência** (só contagens e booleanos, da consulta de diagnóstico do @data-engineer):

| Coluna | Valor | Leitura |
|---|---|---|
| `a_candidatas_laco2` | 1 | uma linha no predicado do laço 2 |
| `b1`, `b2`, `b3` | 0 | as CHECKs de status e de origem não são violadas |
| `b4_viola_chk_canonical_storage_path` | 1 | a linha viola a restrição canônica |
| `b4a` origem `pdf_ia` / `b4b` path nulo / `b4c` canônico / `b4d` canônico de outra clínica | 1 / 0 / 0 / 0 | — |
| `b4e_path_formato_legado_uid` | 1 | path no formato antigo |
| `c1`–`c8` (FKs) | 0 | nenhuma referência quebrada |
| `e1` | canônica, `fk_laudos_pdf_created_by` e `fk_laudos_pdf_vet_membership` com `validada=f`; demais `t` | como no repositório |
| `e2` | `laudos_pdf_clinic_id_fkey` | existe só em produção (seção 9) |
| `e4`–`e7` | `true` | as 4 CHECKs têm a definição do repositório |
| `f1`, `f2`, `f3` | 2 triggers habilitadas, nenhuma extra, `set_updated_at` igual | — |
| `f4`, `g1` | `false` | o corpo de `private.enforce_tenant_row_immutability()` e o do reaper diferem do repositório; o Passo 0b decide |
| `g2`, `g3`, `g4`, `h1` | `true` | reaper SECURITY DEFINER, dono `postgres`, `search_path` vazio; FORCE RLS; a sessão vê todas as linhas |
| `g5` | só a policy de SELECT | — |

**Decisão do dono** (literal, no chat, 2026-12-15): *"é um envio antigo, pode ficar como abandonado"*. O PDF fica onde está no Storage e nada é apagado.

**Para registro:** um laudo legado com origem `pdf_local` e path fora do formato canônico também cairia no predicado do Passo 1. Hoje há só uma candidata e ela é `pdf_ia` (`b4a = 1`).

## 2. Estado final comparado ao abandono pelo fluxo normal

No fluxo normal, só o `LaudoUploader` chama `POST /api/laudos/:id/abandon` (`web/src/app/api/laudos/[id]/abandon/route.ts`), e só para a reserva que ele mesmo acabou de criar. Essa rota chama `private.abandon_laudo_upload` (versão vigente em `20261118120000:322-404`), que:

- exige `auth.uid()`, membership `vet` ou `clinic_admin`, e ser autor ou `clinic_admin`;
- exige **path canônico** (senão devolve `invalid_storage_path`);
- só aceita laudo em `pendente`;
- grava `status='abandonado'`, `abandoned_at = clock_timestamp()` e `abandoned_by = auth.uid()`;
- **não** mexe em `erro_ia`, claims, cota nem itens.

Depois disso, a rota tenta remover o PDF do Storage.

| Campo / efeito | Fluxo normal | Este runbook | Quebra alguma leitura? |
|---|---|---|---|
| `status` | `abandonado` | `abandonado` | — |
| `abandoned_at` | `clock_timestamp()` | `clock_timestamp()` | — |
| `abandoned_by` | `auth.uid()` do ator | **`NULL`** | Não. No SQL Editor não há `auth.uid()`, e digitar o id de alguém seria id digitado e PII. A coluna já admite `NULL` (`ON DELETE SET NULL`, `20260718120000:101-103`). O app só a declara nos tipos (`web/src/types/database.generated.ts`), e nenhuma função SQL a lê |
| `erro_ia` e demais colunas | inalteradas | inalteradas (o Passo 1 confere por impressão digital) | — |
| `updated_at` | `now()` pelo trigger | `now()` pelo trigger | — |
| Estado de origem | `pendente` | **`processando`** | Não; nada registra o estado anterior |
| `storage_path` | canônico (exigido) | **legado, inalterado** | Não. A lista mostra "Descartado" (`web/src/app/lab/pacientes/[petId]/laudos/page.tsx:33`). Não existe ação de descartar para laudo listado, então ninguém chega à RPC por esse laudo |
| PDF no Storage | a rota tenta remover | **fica** (decisão do dono) | Não. O cron `cleanup-storage` hoje não remove nada ("preservação ativa") |
| Claim / cota | nenhum efeito | nenhum efeito | — |

**Reenvio pela IA:** não existe, nem antes nem depois do saneamento. Na versão vigente de `private.claim_laudo_ia` (`20261201120500_iter002_review_fixes.sql:270`), a primeira recusa para essa linha é `path_mismatch` (`:364-366`), porque o path não é canônico. Depois do saneamento, o status `abandonado` também seria recusado, com `already_processing` (`:480-481`).

**Claims, cota e itens:** nenhuma CHECK ou trigger exige ou proíbe claim, cota ou item de exame para o status `abandonado`. A linha não tem claim aberto reservado (é o predicado do laço 2). O Passo 0 mostra quantos claims, em qualquer estado, e quantos itens ela tem. O Passo 1 aborta se mudarem:

- a cota de qualquer perfil (impressão digital por perfil, não só a soma);
- o total de claims, de eventos de claim ou de itens de exame;
- o total de pets ou de tutores;
- qualquer outra coluna da linha alvo ou qualquer outra linha de `laudos_pdf`.

## 3. Por que derrubar a restrição em vez de outra saída

Não há forma segura de alterar essa linha com a restrição no lugar.

- Uma CHECK, mesmo `NOT VALID`, é conferida em todo `UPDATE`. `session_replication_role` e `DISABLE TRIGGER` não desligam CHECK.
- As únicas formas de satisfazê-la seriam:
  - reescrever `storage_path` para um path canônico que não existe no Storage, perdendo o ponteiro do PDF;
  - declarar `origem_resultado='manual'` com path nulo, o que é falso.
- `DELETE` não confere CHECK, mas foi descartado pelo dono.
- Não conferi se a versão de produção aceita CHECK `NOT ENFORCED`, então o runbook não depende disso.

O `DROP` e o `ADD ... NOT VALID` ficam na mesma transação, sob `ACCESS EXCLUSIVE`. Nenhuma outra sessão vê a tabela sem a restrição.

## 4. Janela, lock e riscos

- **Lock:** `ACCESS EXCLUSIVE` em `public.laudos_pdf`, do `LOCK TABLE` até o fim da transação.
  - Localmente, a parte com o lock levou milissegundos.
  - Se outra sessão estiver usando a tabela, o `LOCK` espera até 5 s (`lock_timeout`) e então aborta sem mudar nada. **Enquanto ele espera, as leituras de laudos do app fazem fila atrás dele.** No teste local do @qa, uma leitura de `laudos_pdf` que chegou durante a espera aguardou cerca de 4 s.
  - `statement_timeout` de 15 s.
- **Janela:** fora do expediente da clínica, longe das 06:30 UTC (cron diário `recover-laudo-claims`), sem ninguém enviando laudo.
- **Riscos e travas:**
  - **Restrição recriada diferente:** o bloco confere o md5 da definição antes e depois, e `convalidated = false`.
  - **Outra linha ou outra coluna alterada**, por exemplo por um trigger de produção diferente do repositório:
    - impressão digital da linha alvo, sem `status`, `abandoned_at`, `abandoned_by` e `updated_at`;
    - impressão digital de todas as demais linhas;
    - a linha alvo precisa terminar exatamente em `abandonado`, com `abandoned_at` preenchido e `abandoned_by` nulo;
    - contagem por status, cota por perfil e totais de claims, eventos, itens, pets e tutores.

    Qualquer diferença aborta o bloco. Os hashes ficam em variáveis e nunca são impressos.
  - **Trigger que falha:** o bloco relança só `sqlstate` e o nome da restrição, nunca a mensagem original.
  - **Trigger de produção desconhecido:** o Passo 0b decide se o Passo 1 pode rodar.
  - **Aviso de operação destrutiva:** o Supabase **pode** avisar por causa do `DROP CONSTRAINT`; isso não foi verificado. **Só no Passo 1**, e só se o texto colado for o arquivo inteiro e sem alteração, o dono confirma. Em qualquer outro passo, vale a regra do ITER-003 §0.3: cancelar e parar.

## 5. Passo 0: pré-checagem (somente leitura)

**Como rodar:** cole o bloco inteiro, **destaque do `WITH` até o `;` que vem antes do `ROLLBACK`** e use *Run selected*.

```sql
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '15s';
WITH cand AS (
  SELECT l.id, l.storage_path, l.origem_resultado, l.clinic_id, l.abandoned_at
  FROM public.laudos_pdf AS l
  WHERE l.status = 'processando'
    AND l.updated_at <= now() - interval '15 minutes'
    AND NOT EXISTS (
      SELECT 1 FROM private.laudo_ia_claims AS c
      WHERE c.laudo_id = l.id
        AND c.state IN ('processing', 'retryable_error')
        AND c.quota_state = 'reserved'
    )
),
viola AS (
  SELECT x.* FROM cand AS x
  WHERE ((x.origem_resultado = 'manual'
           AND (x.storage_path IS NULL OR x.storage_path LIKE 'manual://%'))
         OR (x.origem_resultado IN ('pdf_ia', 'pdf_local')
           AND x.storage_path = format('clinics/%s/laudos/%s/original.pdf', x.clinic_id, x.id))
        ) IS FALSE
)
SELECT
  (SELECT count(*) FROM cand) AS a_candidatas_laco2,
  (SELECT count(*) FROM viola) AS b4_viola_canonica,
  (SELECT count(*) FROM viola WHERE abandoned_at IS NOT NULL) AS alvo_ja_tem_abandoned_at,
  (SELECT count(*) FROM private.laudo_ia_claims AS c JOIN viola AS v ON v.id = c.laudo_id) AS alvo_claims_qualquer_estado,
  (SELECT count(*) FROM public.exam_result_items AS i JOIN viola AS v ON v.id = i.laudo_id) AS alvo_itens_exame,
  (SELECT md5(pg_get_constraintdef(k.oid)) = '1b92aa304b2ad4c48020686fd581ca9a' AND NOT k.convalidated
     FROM pg_constraint AS k
     WHERE k.conrelid = 'public.laudos_pdf'::regclass
       AND k.conname = 'chk_laudos_pdf_canonical_storage_path') AS restricao_ok,
  (SELECT string_agg(format('%s=%s', s.st, COALESCE(n.qtd, 0)), '; ' ORDER BY s.ord)
     FROM unnest(ARRAY['pendente','processando','aguardando_revisao','concluido','erro','abandonado'])
          WITH ORDINALITY AS s(st, ord)
     LEFT JOIN (SELECT status, count(*) AS qtd FROM public.laudos_pdf GROUP BY status) AS n
       ON n.status = s.st) AS laudos_por_status,
  (SELECT count(*) || '/' || COALESCE(sum(ai_quota_used), 0) FROM public.profiles) AS perfis_e_soma_cota,
  (SELECT count(*) FROM public.exam_result_items) AS itens_exame_total,
  (SELECT count(*) FROM private.laudo_ia_claims) AS claims_total,
  (SELECT count(*) FROM private.laudo_ia_claim_events) AS eventos_claim_total,
  (SELECT count(*) FROM public.pets) AS pets_total,
  (SELECT count(*) FROM public.tutores) AS tutores_total,
  (SELECT count(*) FROM public.laudos_pdf
     WHERE status = 'abandonado' AND abandoned_at IS NOT NULL AND abandoned_by IS NULL) AS abandonados_sem_ator_antes;
ROLLBACK;
```

**Esperado:**

- `a_candidatas_laco2 = 1`, `b4_viola_canonica = 1`, `alvo_ja_tem_abandoned_at = 0`, `restricao_ok = true`.
- `alvo_claims_qualquer_estado` e `alvo_itens_exame` são informativos; o esperado é 0, mas não bloqueiam.
- Guarde, para o Passo 2, estes valores (todos são números): `laudos_por_status`, `perfis_e_soma_cota`, `itens_exame_total`, `claims_total`, `eventos_claim_total`, `pets_total`, `tutores_total` e `abandonados_sem_ator_antes`.

**PARE** se `a_candidatas_laco2 <> 1`, `b4_viola_canonica <> 1`, `alvo_ja_tem_abandoned_at <> 0` ou `restricao_ok` não for `true`, e chame o @data-engineer.

## 6. Passo 0b: versão do trigger de imutabilidade e do reaper (somente leitura)

**Por que existe:** a consulta de diagnóstico mostrou que, em produção, o corpo de `private.enforce_tenant_row_immutability()` (f4) e o do reaper (g1) diferem do repositório. O trigger roda no `UPDATE` do Passo 1. A consulta separa diferença de espaçamento ou de fim de linha (por exemplo, migration colada no SQL Editor) de diferença real, e reconhece as versões anteriores conhecidas. Para o trigger, um comentário a mais **não** é reconhecido: dá `false`, e a regra manda parar. Os hashes foram calculados em Postgres 16 local, sobre o texto exato das migrations.

**Como rodar:** cole o bloco inteiro, **destaque do `WITH` até o `;` que vem antes do `ROLLBACK`** e use *Run selected*.

```sql
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '15s';
WITH f AS (
  SELECT p.oid,
         md5(p.prosrc) AS bruto,
         md5(btrim(regexp_replace(p.prosrc, '\s+', ' ', 'g'))) AS sem_espaco,
         md5(btrim(regexp_replace(regexp_replace(p.prosrc, '--[^\n]*', '', 'g'), '\s+', ' ', 'g'))) AS sem_comentario,
         p.prosecdef, p.proconfig
  FROM pg_proc AS p
  WHERE p.oid IN (to_regprocedure('private.enforce_tenant_row_immutability()'),
                  to_regprocedure('private.recover_expired_laudo_claims(integer)'))
),
imut AS (
  SELECT
    bruto = 'd67b1eb76bd9b18d246955b2a4e7ae3d' AS v20261118_bruto,
    sem_espaco = '39fb009f017d157a0f92834aafd033f3' AS v20261118_normalizado,
    bruto = 'ceefdf891727af1564a1e768a5bb771e' AS v20260830_bruto,
    sem_espaco = 'b9009f8eda767eac3eb85b0968071328' AS v20260830_normalizado,
    (NOT prosecdef AND COALESCE(proconfig @> ARRAY['search_path=""']::text[], false)) AS invoker_path_vazio
  FROM f WHERE oid = to_regprocedure('private.enforce_tenant_row_immutability()')
),
reaper AS (
  SELECT
    bruto = '20fdd3919f09f70b9e6c20ad70374a61' AS v20261201120400_bruto,
    sem_espaco = '3971c21fabab5c5dbe6dca36b5265beb' AS v20261201120400_normalizado,
    sem_comentario = '19df40a0ad56e4af3675463275f0fcf6' AS v20261201120400_sem_comentario,
    bruto = '49bdf2afe0860cdf4e2990201c925e35' AS v20261201120200_bruto,
    sem_espaco = '81beaa91010de95c5351ad61106289ed' AS v20261201120200_normalizado,
    sem_comentario = '38278d3a8b001b5f24ec3bf77ff0dfaf' AS v20261201120200_sem_comentario
  FROM f WHERE oid = to_regprocedure('private.recover_expired_laudo_claims(integer)')
)
SELECT
  COALESCE((SELECT (v20261118_bruto OR v20261118_normalizado OR v20260830_bruto OR v20260830_normalizado)
                   AND invoker_path_vazio FROM imut), false) AS pode_seguir_passo1,
  (SELECT v20261118_bruto FROM imut) AS imut_hash_20261118_bruto,
  (SELECT v20261118_normalizado FROM imut) AS imut_hash_20261118_normalizado,
  (SELECT v20260830_bruto FROM imut) AS imut_hash_20260830_bruto,
  (SELECT v20260830_normalizado FROM imut) AS imut_hash_20260830_normalizado,
  (SELECT invoker_path_vazio FROM imut) AS imut_invoker_path_vazio,
  COALESCE((SELECT v20261201120400_bruto OR v20261201120400_normalizado OR v20261201120400_sem_comentario
                   OR v20261201120200_bruto OR v20261201120200_normalizado OR v20261201120200_sem_comentario
            FROM reaper), false) AS reaper_corpo_conhecido,
  (SELECT v20261201120400_bruto OR v20261201120400_normalizado OR v20261201120400_sem_comentario FROM reaper) AS reaper_hash_20261201120400,
  (SELECT v20261201120200_bruto OR v20261201120200_normalizado OR v20261201120200_sem_comentario FROM reaper) AS reaper_hash_20261201120200,
  (SELECT length(prosrc) FROM pg_proc WHERE oid = to_regprocedure('private.enforce_tenant_row_immutability()')) AS imut_tamanho_corpo,
  (SELECT length(prosrc) FROM pg_proc WHERE oid = to_regprocedure('private.recover_expired_laudo_claims(integer)')) AS reaper_tamanho_corpo,
  (SELECT position('stale_processing_recovered' IN prosrc) > 0 FROM pg_proc WHERE oid = to_regprocedure('private.recover_expired_laudo_claims(integer)')) AS reaper_tem_laco2,
  (SELECT position('15 minutes' IN prosrc) > 0 FROM pg_proc WHERE oid = to_regprocedure('private.recover_expired_laudo_claims(integer)')) AS reaper_idle_15min,
  (SELECT pg_get_constraintdef(k.oid) LIKE 'FOREIGN KEY (clinic_id) REFERENCES %clinics(id)%'
     FROM pg_constraint AS k
     WHERE k.conrelid = 'public.laudos_pdf'::regclass AND k.conname = 'laudos_pdf_clinic_id_fkey') AS fk_extra_clinic_id_para_clinics;
ROLLBACK;
```

**Como ler:**

- **`pode_seguir_passo1`** é a decisão. É `true` quando duas condições valem ao mesmo tempo:
  - o corpo do trigger de imutabilidade bate, em md5 bruto ou normalizado sem espaços, com a versão do repositório de `20261118120000` ou de `20260830000000`. As duas saem cedo quando `SESSION_USER` é `postgres`, o caso do SQL Editor;
  - a função é SECURITY INVOKER com `search_path=""`.
- **PARE se `pode_seguir_passo1` não for `true`** e chame o @data-engineer.
- As colunas `imut_hash_*` e `imut_invoker_path_vazio` só mostram qual das condições falhou.
- **`reaper_corpo_conhecido`** é `true` quando o reaper bate, em md5 bruto, normalizado ou sem comentários, com a versão de `20261201120400` ou de `20261201120200`. **Não bloqueia o Passo 1**, que não chama o reaper; só informa o Passo 3. Se for `false`, o resultado do Passo 3 não é previsível; registre e siga.
- **`reaper_tem_laco2` e `reaper_idle_15min`:** informativos.
- **Tamanhos no repositório:** `imut_tamanho_corpo = 980` e `reaper_tamanho_corpo = 4863`.
- **`fk_extra_clinic_id_para_clinics`:** informativo (seção 9).

## 7. Passo 1 🔒: saneamento (escrita, uma transação)

**Pré-condições:**

1. Passo 0 conforme.
2. Passo 0b com `pode_seguir_passo1 = true`.
3. O dono escreveu na conversa: *"Confirmo o saneamento do laudo PROD-1 para abandonado"*.

**Como rodar:**

1. Abra **uma aba nova e vazia** do SQL Editor (*New query*).
2. Se houver seletor de papel no editor, ele deve estar em `postgres`. Não verifiquei se esse seletor existe na versão atual do painel.
3. Cole o conteúdo **inteiro** de [`sql/ops-003-saneamento.sql`](sql/ops-003-saneamento.sql), sem mudar nenhuma letra. São **254 linhas** (o editor pode mostrar 255, com a última vazia): a primeira é `-- ====...` e a última termina em `AS abandonados_sem_ator;`.
4. Use *Run*, sem destacar nada.
5. Se aparecer aviso de operação destrutiva, ele vem do `DROP CONSTRAINT` e é aceitável **só aqui** (seção 4).

**O que o bloco faz**, nesta ordem, numa única transação. Qualquer guarda que falhe aborta com `RAISE EXCEPTION`.

1. Define `statement_timeout = 15s` e `lock_timeout = 5s`, e faz `LOCK TABLE public.laudos_pdf IN ACCESS EXCLUSIVE MODE`.
2. Confere que a restrição existe, tem o md5 do repositório (`1b92aa30…`) e está `NOT VALID`.
3. Conta as candidatas do laço 2 e quantas violam a restrição canônica. Exige 1 e 1.
4. Escolhe a linha pelo próprio predicado, nunca por id digitado, e exige `abandoned_at IS NULL`.
5. Fotografa, sem imprimir nada:
   - laudos por status e total de laudos;
   - impressão digital da cota por perfil;
   - totais de itens, claims, eventos, pets e tutores;
   - impressão digital da linha alvo e das demais linhas.
6. `DROP CONSTRAINT`, depois `UPDATE` só dessa linha (`status='abandonado'`, `abandoned_at=clock_timestamp()`, `abandoned_by=NULL`). Se o `UPDATE` falhar, relança só `sqlstate` e o nome da restrição. Exige exatamente 1 linha afetada.
7. Recalcula as impressões digitais. A linha alvo tem de estar exatamente em `abandonado`, com `abandoned_at` preenchido e `abandoned_by` nulo, e todo o resto tem de estar idêntico.
8. Recria a restrição com a definição exata de `20261118120000:157-172`, `NOT VALID`. Exige o mesmo md5 e `convalidated = false`.
9. Fotografa de novo e compara:
   - status: só `processando` −1 e `abandonado` +1;
   - total de laudos, cota por perfil, itens, claims, eventos, pets e tutores: iguais.
10. `COMMIT` e uma conferência somente leitura. É ela que o SQL Editor mostra.

**Esperado:** uma linha com:

- `prod1_preso = 0`;
- `restricao_ok = true`;
- `abandonados_sem_ator` igual ao `abandonados_sem_ator_antes` do Passo 0 **+ 1**.

**Se a tela não responder:** **não** rode de novo. Rode o Passo 2; ele mostra se o saneamento foi gravado.

**Se rodou duas vezes** e a segunda deu `ops003_candidatas: ... achado 0 e 0`, isso é o esperado depois de um sucesso: siga para o Passo 2.

**Se aparecer erro (texto vermelho):** nada mudou, nem a linha nem a restrição. A primeira linha do erro é uma destas:

- começa com `ops003_` e traz só contagens, `sqlstate` ou o nome da restrição;
- `canceling statement due to lock timeout`: outra sessão estava usando a tabela;
- `canceling statement due to statement timeout`;
- `permission denied ...` ou `must be owner ...`: a aba não está rodando como `postgres`.

Em todos esses casos, o `COMMIT` e a conferência final **não rodam**.

Se a próxima consulta na mesma aba responder `current transaction is aborted`, rode `ROLLBACK;` sozinho. Se ele responder `there is no transaction in progress`, é normal.

Copie para a conversa só a primeira linha do erro. Não use o assistente de IA do Supabase. Pare e chame o @data-engineer.

## 8. Passo 2: pós-checagem (somente leitura)

**Como rodar:** cole o bloco inteiro, **destaque do `SELECT` até o `;` que vem antes do `ROLLBACK`** e use *Run selected*.

```sql
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '15s';
SELECT
  (SELECT count(*) FROM public.laudos_pdf AS l
     WHERE l.status = 'processando' AND l.updated_at <= now() - interval '15 minutes'
       AND NOT EXISTS (SELECT 1 FROM private.laudo_ia_claims AS c WHERE c.laudo_id = l.id
         AND c.state IN ('processing', 'retryable_error') AND c.quota_state = 'reserved')) AS prod1_preso_esperado_0,
  (SELECT count(*) FROM pg_constraint AS k
     WHERE k.conrelid = 'public.laudos_pdf'::regclass
       AND k.conname = 'chk_laudos_pdf_canonical_storage_path') AS restricao_presente_esperado_1,
  (SELECT NOT k.convalidated FROM pg_constraint AS k
     WHERE k.conrelid = 'public.laudos_pdf'::regclass
       AND k.conname = 'chk_laudos_pdf_canonical_storage_path') AS restricao_not_valid_esperado_true,
  (SELECT md5(pg_get_constraintdef(k.oid)) = '1b92aa304b2ad4c48020686fd581ca9a' FROM pg_constraint AS k
     WHERE k.conrelid = 'public.laudos_pdf'::regclass
       AND k.conname = 'chk_laudos_pdf_canonical_storage_path') AS restricao_md5_igual_esperado_true,
  (SELECT string_agg(format('%s=%s', s.st, COALESCE(n.qtd, 0)), '; ' ORDER BY s.ord)
     FROM unnest(ARRAY['pendente','processando','aguardando_revisao','concluido','erro','abandonado'])
          WITH ORDINALITY AS s(st, ord)
     LEFT JOIN (SELECT status, count(*) AS qtd FROM public.laudos_pdf GROUP BY status) AS n
       ON n.status = s.st) AS laudos_por_status,
  (SELECT count(*) || '/' || COALESCE(sum(ai_quota_used), 0) FROM public.profiles) AS perfis_e_soma_cota,
  (SELECT count(*) FROM public.exam_result_items) AS itens_exame_total,
  (SELECT count(*) FROM private.laudo_ia_claims) AS claims_total,
  (SELECT count(*) FROM private.laudo_ia_claim_events) AS eventos_claim_total,
  (SELECT count(*) FROM public.pets) AS pets_total,
  (SELECT count(*) FROM public.tutores) AS tutores_total,
  (SELECT count(*) FROM public.laudos_pdf
     WHERE status = 'abandonado' AND abandoned_at IS NOT NULL AND abandoned_by IS NULL) AS abandonados_sem_ator;
ROLLBACK;
```

**Esperado:**

- `prod1_preso_esperado_0 = 0`;
- `restricao_presente_esperado_1 = 1`;
- `restricao_not_valid_esperado_true = true`;
- `restricao_md5_igual_esperado_true = true`;
- `laudos_por_status` igual ao do Passo 0, exceto `processando` com 1 a menos e `abandonado` com 1 a mais;
- `perfis_e_soma_cota`, `itens_exame_total`, `claims_total`, `pets_total` e `tutores_total` iguais aos do Passo 0;
- `abandonados_sem_ator` igual a `abandonados_sem_ator_antes` + 1;
- `eventos_claim_total` igual ao do Passo 0. Só pode ter aumentado se a aplicação registrou claims entre os passos, o que não deve acontecer na janela.

Qualquer outra diferença: pare e chame o @data-engineer.

## 9. Passo 3 🔒: cron de novo

**Pré-condições:**

1. Passo 2 conforme.
2. O dono escreveu na conversa: *"Confirmo rodar o cron recover-laudo-claims depois do saneamento"*.

**Como rodar:** o dono usa *Run* em Vercel → *Cron Jobs* → `/api/cron/recover-laudo-claims`.

**Esperado:**

- Resposta `200` com `{"ok":true,"recovered":N,"failed":0,"orphansReleased":0,"timestamp":"..."}`. `recovered` pode ser maior que 0 se houver claims vencidos novos.
- Nenhum aviso `recovery_failed` no log da função.
- Em seguida, repetir o §3 do runbook ITER-002. Esperado: `prod1_preso_esperado_0_apos_cron = 0` e `falhas_reaper_24h_esperado_0 = 0`.

Se o Passo 0b deu `reaper_corpo_conhecido = false` e `failed > 0` voltar, a causa é outra: pare e chame o @data-engineer.

O registro em `docs/STATUS.md` (PROD-1 encerrado, com as saídas dos Passos 0, 0b, 2 e 3, só números e booleanos) fica com quem conduz, depois da evidência.

## 10. Testes locais do Passo 1

Executados pelo @data-engineer em 2026-12-15, em Postgres 16.15 descartável.

**Montagem:**

- Banco com `laudos_pdf` e as 4 CHECKs, FKs e 2 triggers copiadas das migrations, com FORCE RLS.
- Stubs de `profiles` (com `ai_quota_used`), `pets`, `tutores`, `exam_result_items`, `laudo_ia_claims` e `laudo_ia_claim_events`.
- Linhas de fundo: um laudo `concluido` com item de exame, um `erro` com claim terminal, um perfil com cota 2.
- A linha legada é inserida com a restrição canônica removida e depois recriada `NOT VALID`.

**Comando:** `psql -h <socket> -U postgres -d <banco> -X -f docs/runbooks/sql/ops-003-saneamento.sql`

| Caso | Resultado |
|---|---|
| (i) 1 legada em `processando` há 20 dias | `ops003_ok`, `COMMIT`. Conferência `0 / t / 1`. A linha virou `abandonado`, com `abandoned_at` preenchido e `abandoned_by` nulo. A restrição voltou com `convalidated=f` e md5 `1b92aa30…`. Cota, itens e claims inalterados |
| reexecução depois de (i) | `ops003_candidatas: ... achado 0 e 0`, `ROLLBACK`, nada mudou |
| (ii) nenhuma candidata | `ops003_candidatas: ... achado 0 e 0`, `ROLLBACK` |
| (iii) 2 legadas | `ops003_candidatas: ... achado 2 e 2`, `ROLLBACK`. As duas seguem `processando` |
| (iv) só 1 canônica em `processando` há 20 dias | `ops003_candidatas: ... achado 1 e 0`, `ROLLBACK`. A linha não foi tocada |
| (iv-b) 1 legada antiga + 1 canônica em `processando` recente | `ops003_ok`. Só a legada mudou |
| (v) trigger que falha pondo path e nome de arquivo na mensagem | `ops003_update_falhou: sqlstate=42501 restricao=-`, `ROLLBACK`. Nenhum dado da linha apareceu |
| (vi) candidata com `abandoned_at` já preenchido | `ops003_alvo: ...`, `ROLLBACK` |
| (ix) trigger BEFORE UPDATE que muda `erro_ia`, `vet_id` e `tipo_exame` | `ops003_linha_alterada_alem_do_previsto`, `ROLLBACK`. A linha segue `processando` |
| (x) trigger que tira 1 de cota de um perfil e põe em outro (soma igual) | `ops003_efeito_colateral`, `ROLLBACK`. A cota de cada perfil ficou como antes |
| outra sessão lendo `laudos_pdf` em transação aberta | `canceling statement due to lock timeout` em 5 s; o resto foi ignorado (`current transaction is aborted`) e nada mudou |

**Passos 0, 0b e 2:** rodados inteiros e só com o trecho que o runbook manda destacar; dão o mesmo resultado, sem erro.

**`pode_seguir_passo1` com variações do trigger:**

| Variação | Resultado |
|---|---|
| versão do repositório | `true` |
| versão `20260830000000` | `true` |
| versão do repositório com espaços alterados | `true` |
| corpo com uma mensagem trocada | `false` |
| versão do repositório como SECURITY DEFINER | `false` |

## 11. Fora deste runbook

### 11.1 Divergências `e2`, `f4` e `g1`

- **`e2`, `laudos_pdf_clinic_id_fkey`:** existe em produção e não no repositório. É uma FK em `clinic_id`, coluna que o saneamento não altera; o Postgres só reconfere uma FK no UPDATE quando a chave muda. Não afeta o Passo 1. Falta trazê-la para uma migration ou removê-la, com decisão própria.
- **`f4` e `g1`:** o Passo 0b distingue espaçamento e fim de linha de diferença real (comentário a mais conta como diferença) e decide se o Passo 1 pode rodar. Se o Passo 0b mostrar diferença apenas de espaçamento ou uma versão anterior conhecida, falta registrar no STATUS a diferença entre produção e repositório. Se mostrar corpo desconhecido, é preciso investigar antes de qualquer escrita.

### 11.2 Lacuna de observabilidade do laço 2

O laço 2 do reaper não grava o SQLSTATE nem o nome da restrição (`20261201120400:176-179`), e não teria onde gravar: `laudo_ia_claim_events.claim_id` é `NOT NULL` com FK (`20260718110000:152`). Por isso o alarme `falhas_reaper_24h` do ITER-002 §3 não enxerga esse laço.

**Proposta para o plano:** uma migration nova que registre, sem PII, `RETURNED_SQLSTATE` e `CONSTRAINT_NAME` das falhas do laço 2. **Nunca** `MESSAGE_TEXT` nem `PG_EXCEPTION_DETAIL`: o DETAIL de um 23514 traz a linha inteira.

### 11.3 Teste pgTAP com path legado

Todas as fixtures do pgTAP usam o path canônico (`supabase/tests/laudo_ia_flow_behavior_test.sql:96`). Falta um cenário com uma linha legada que viole a restrição canônica `NOT VALID`, no laço 2, conferindo `failed = 1`, a linha intacta e, depois da 11.2, o SQLSTATE `23514` registrado.

## 12. Rollback

- **Se o Passo 1 abortar:** nada mudou (seção 7, "Se aparecer erro").
- **Depois do `COMMIT`:** voltar a `processando` recriaria o defeito (laudo preso, reaper falhando todo dia) e exigiria o mesmo `DROP`/`UPDATE`/`ADD NOT VALID`. Não é recomendado. Só faz sentido se o dono mudar a decisão. Nesse caso, o @data-engineer escreve um bloco espelhado, com as mesmas guardas e impressões digitais (alvo: `abandonado` com `abandoned_by IS NULL` e path não canônico, exatamente 1), que zera `abandoned_at`.
- **Laudo analisável de novo:** exigiria mover o PDF para o path canônico pela API de Storage e só então corrigir a linha. Fica fora deste runbook.

## 13. O que nunca colar na conversa

- A mensagem de erro de um 23514 (`violates check constraint ...`) e qualquer DETAIL: trazem a linha inteira, com ids, path de storage e nome de arquivo.
- Ids de laudo, pet, clínica ou usuário, paths, nomes de arquivo, `resultado_ia` e `erro_ia` livre.
- Chaves e segredos (ITER-003 §0.4).
- Se uma saída parecer conter algo assim, troque o trecho por `<oculto>` antes de colar.

As saídas dos Passos 0, 0b e 2 e a conferência do Passo 1 trazem só contagens, booleanos e nomes de objetos do banco. As impressões digitais do Passo 1 nunca são impressas.
