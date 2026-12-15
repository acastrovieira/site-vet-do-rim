# Runbook REL-FIX-107 — Aplicação em produção da função que grava só números

**Story:** [`docs/stories/REL-FIX-107.populate-exam-result-items-so-numeros-sem-faixa-e-sem-status-calculado.md`](../stories/REL-FIX-107.populate-exam-result-items-so-numeros-sem-faixa-e-sem-status-calculado.md) (AC10, item B-137 do plano)
**Migration:** `supabase/migrations/20261216120000_rel_fix_107_populate_exam_result_items_so_numeros.sql` (sha256 dos bytes `9104d3e8cd3da8465c4eccb99e194e11148777f7e2ace63631c8576cd354f683`, o mesmo do `supabase/migration-integrity.json`)
**Para quem:** o dono executa; o `@devops` (Gage) acompanha e confere as saídas. Nenhum agente tem credencial de produção.
**Escrito em:** 2026-12-15, pelo `@data-engineer` (Dara), na branch local `local/b137`. **Este runbook não foi executado.** Revisão do `@devops` e gate do `@qa` pendentes.

> **Pré-condição absoluta:** o dono escreveu, na conversa, a confirmação explícita (*"Confirmo o runbook REL-FIX-107"*, ou o equivalente) **e** o PR da story está mesclado no `main` com o CI verde. Sem isso, nada daqui é executado. Cole no `docs/STATUS.md` **só** contagens, booleanos, hashes e nomes de objetos, nunca dados de pacientes, tutores, laudos ou chaves.

## 0. O que muda no banco

Só o **corpo** de uma função: `private.populate_exam_result_items(uuid)`. Nada mais.

| Antes (`20260830000000...sql:854-1009`) | Depois (`20261216120000`) |
|---|---|
| Grava, para cada um dos 25 parâmetros, o número, uma unidade fixa, uma faixa mínima e máxima por espécie (digitadas no SQL, sem fonte) e um rótulo calculado (baixo, normal, alto, indisponível) | Grava só o número, a data da coleta e a espécie do cadastro. Unidade, faixa e rótulo ficam vazios (`NULL`) |
| Ao regravar um laudo já gravado, troca número, faixa, espécie, rótulo e data | Ao regravar, troca número, espécie e data e **esvazia** unidade, faixa e rótulo daquela linha (decisão D2 da story) |

O que **não** muda:

- assinatura, retorno, dono (`postgres`), `SECURITY DEFINER`, `search_path` vazio, checagem de autorização (só `service_role` ou sessão `postgres`/`supabase_admin`) e privilégios (`EXECUTE` só para `service_role`);
- o invólucro público `public.populate_exam_result_items(uuid)`;
- **nenhuma linha** de `public.exam_result_items`: a migration não tem `UPDATE`, `DELETE`, `TRUNCATE` nem `DROP`. As linhas antigas, com faixa e rótulo, ficam como estão (Pergunta 3 da story, opção conservadora);
- a tabela, as colunas, os índices, a RLS.

**Quem chama a função hoje:** ninguém no repositório (ADR-005; guardrails `rotas-e-autorizacao.test.ts:634` e `:1180`). Por isso a troca não muda nada que o veterinário vê.

**Medido num Postgres 16.15 local descartável (2026-12-15), com as 45 migrations do repositório reaplicadas sobre um esqueleto mínimo de Supabase:**

| Pergunta | Resultado |
|---|---|
| A migration aplica? | Sim, sem erro |
| `md5(prosrc)` da função **antes** (corpo de `20260830000000`) | `9376ca5a6800cce7fc79386fd6fb5fd2` |
| `md5(prosrc)` da função **depois** (corpo de `20261216120000`) | `69c1196955949d712d2091198f599608` |
| Dono, `SECURITY DEFINER`, `search_path`, ACL depois | `postgres`, `true`, `{"search_path=\"\""}`, `{postgres=X/postgres,service_role=X/postgres}` |
| pgTAP novo (`supabase/tests/populate_exam_result_items_so_numeros_test.sql`) | 29/29 com o corpo novo; 9 falhas com o corpo antigo (o teste distingue os dois) |

**Não verificado:** o corpo da função **em produção** (o repositório não registra consulta dele; o B-159 do plano já achou corpo de função diferente do repositório em outras duas funções). Por isso a seção 3 compara o `md5` antes de qualquer passo. O md5 de produção só bate com o da tabela acima se a migration `20260830000000` foi aplicada com o texto do repositório, byte a byte.

## 1. Pré-condições

| # | Condição | Como conferir |
|---|---|---|
| 1 | PR da story `REL-FIX-107` mesclado no `main` | `git log origin/main` contém o commit do PR |
| 2 | CI do PR verde, incluindo **Database Contract** (pgTAP, `supabase db lint --fail-on warning` e advisors) e **Database Types** | Link do CI anotado no gate do `@qa` |
| 3 | `check:migrations` com **46** migrations, a nova no manifesto | `npm run check:migrations` |
| 4 | Produção com exatamente as 45 migrations do repositório, última `20261204120000` (STATUS, linha "Migrations em produção") | RF-01 da seção 3 |
| 5 | Confirmação explícita do dono, por escrito, na conversa | Frase da pré-condição absoluta |
| 6 | Backup: a migration **não apaga nem altera dado**, só troca o corpo de uma função que ninguém chama. O risco é de função errada, não de perda de dado; mesmo assim, o dono decide se quer janela de backup. **Não crie tabela de cópia no banco** | — |
| 7 | **Data de corte do RF-02** escrita pelo dono, na conversa, no formato AAAA-MM-DD, antes de rodar o RF-02 (story `REL-FIX-114`). Este runbook **não** traz a data: uma data sugerida em story não vale como data de corte | Frase do dono com a data. Sem a frase: **pare** |

## 2. Ordem das migrations

A `20261216120000` é posterior à última aplicada (`20261204120000`). Se, na hora de aplicar, existir outra migration mesclada no `main` e ainda não aplicada, **pare**: cada uma tem o seu runbook, e um `supabase db push` aplicaria todas de uma vez. O `--dry-run` da seção 4 tem de listar **exatamente 1** migration.

## 3. Pré-checagens (somente leitura)

No SQL Editor de **produção**. Cada bloco é uma transação somente leitura e devolve contagens, hashes e nomes de objetos, nenhum dado identificável. Guarde as saídas: a seção 5 compara com elas. Os blocos foram executados **só** no Postgres local descartável; **não** em produção.

**Como rodar cada bloco** (regra do runbook da ITER-003, §0.2): o SQL Editor mostra só o resultado do último comando. Cole o bloco inteiro, **destaque só o `SELECT`** (do `SELECT` até o `;` antes do `ROLLBACK`) e use *Run selected*. Não edite o texto dos blocos. Se vier vazio ou sem as colunas esperadas, **pare** e avise o `@devops`.

**RF-01 — estado da função e das migrations.**

```sql
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '15s';
SELECT
  (SELECT count(*) FROM supabase_migrations.schema_migrations) AS migrations_aplicadas,
  (SELECT max(version) FROM supabase_migrations.schema_migrations) AS ultima_migration,
  (SELECT count(*) FROM supabase_migrations.schema_migrations WHERE version = '20261216120000') AS rel_fix_107_ja_aplicada,
  (SELECT md5(p.prosrc) FROM pg_catalog.pg_proc AS p
    WHERE p.oid = 'private.populate_exam_result_items(uuid)'::regprocedure) AS md5_corpo,
  (SELECT pg_catalog.pg_get_userbyid(p.proowner) || ' / ' || p.prosecdef::text || ' / '
          || coalesce(array_to_string(p.proconfig, ','), '') || ' / ' || coalesce(p.proacl::text, '')
    FROM pg_catalog.pg_proc AS p
    WHERE p.oid = 'private.populate_exam_result_items(uuid)'::regprocedure) AS dono_definer_config_acl,
  (SELECT coalesce(p.proacl::text, '') FROM pg_catalog.pg_proc AS p
    WHERE p.oid = 'public.populate_exam_result_items(uuid)'::regprocedure) AS acl_involucro_publico;
ROLLBACK;
```

| Coluna | Esperado | Se não for |
|---|---|---|
| `migrations_aplicadas` | `45` | **Pare**: produção não está onde o repositório supõe |
| `ultima_migration` | `20261204120000` | **Pare** (seção 2) |
| `rel_fix_107_ja_aplicada` | `0` | **Pare**: alguém já aplicou; vá direto à seção 5 |
| `md5_corpo` | `9376ca5a6800cce7fc79386fd6fb5fd2` | **Pare** e chame o `@data-engineer`: o corpo em produção difere do repositório. Não aplique por cima sem entender a diferença (rollback ficaria impreciso) |
| `dono_definer_config_acl` | `postgres / true / search_path="" / {postgres=X/postgres,service_role=X/postgres}` (a forma exata do `search_path` e a ordem da ACL podem variar; o essencial é dono `postgres`, `true`, `search_path` vazio e `EXECUTE` só de `postgres` e `service_role`) | Anote e chame o `@data-engineer` se houver outro papel com `X` |
| `acl_involucro_publico` | anote o valor | Comparado na seção 5 |

**RF-02 — contagens da tabela (só números).**

```sql
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '15s';
SELECT
  count(*) AS linhas_total,
  count(*) FILTER (WHERE status_ref IS NULL) AS status_nulo,
  count(*) FILTER (WHERE status_ref = 'normal') AS status_normal,
  count(*) FILTER (WHERE status_ref = 'baixo') AS status_baixo,
  count(*) FILTER (WHERE status_ref = 'alto') AS status_alto,
  count(*) FILTER (WHERE status_ref = 'indisponivel') AS status_indisponivel,
  count(*) FILTER (WHERE ref_min IS NOT NULL OR ref_max IS NOT NULL) AS com_faixa,
  count(*) FILTER (WHERE unidade IS NOT NULL) AS com_unidade,
  max(extracted_at) AS ultima_gravacao
FROM public.exam_result_items;
ROLLBACK;
```

Anote todas as colunas. Na seção 5 elas têm de ser **iguais**, caractere por caractere (a migration não toca em linha). `ultima_gravacao` mostra a data e a hora da última vez que a função (ou outra coisa) escreveu na tabela. Compare o **dia** de `ultima_gravacao` com a data de corte que o dono escreveu (pré-condição 7 da seção 1):

- `ultima_gravacao` vazia (tabela sem linhas) ou num dia **anterior** à data de corte: siga;
- `ultima_gravacao` **no dia** da data de corte ou depois: **pare** e avise o `@data-engineer` antes de aplicar. Essa escrita pode vir de um chamador fora do repositório ou da Edge Function `parse-laudo` publicada em produção, que o repositório não consegue verificar; seguir depois disso só com decisão do dono, por escrito, ouvido o `@data-engineer`;
- data de corte não escrita pelo dono: **pare**. Não troque a data de corte por impressão ("faz pouco tempo") nem por uma data sugerida em story;
- na dúvida sobre o dia (horário perto da meia-noite, fuso do SQL Editor): trate como "no dia da data de corte" e **pare**.

Anote em RF-02c (seção 7) só `sim` ou `não` para "anterior à data de corte", sem a data e a hora.

## 4. Aplicação

Escolha **um** caminho com o `@devops`; os dois exigem a confirmação do dono antes do comando que escreve.

**Caminho 1 — CLI** (terminal do dono, na raiz do repositório, com a CLI do Supabase na versão do CI):

```bash
git fetch origin
git checkout <commit-do-main-aprovado>      # o @devops informa o hash
supabase link --project-ref <ref-de-produção>
supabase migration list                      # confere o que está pendente
supabase db push --dry-run                   # mostra o que seria aplicado, sem aplicar
```

Esperado no `--dry-run`: **exatamente 1** migration, `20261216120000`. Qualquer outra lista: **pare** (seção 2).

*O `@devops` pergunta e o dono responde "confirmo o passo 4".* Só então:

```bash
supabase db push
```

A senha do banco é digitada só pelo dono. A migration roda numa transação (`BEGIN`/`COMMIT`): se falhar, nada muda; rode o RF-01 de novo, cole o resultado e chame o `@data-engineer`. Não tente de novo em loop.

**Caminho 2 — SQL Editor com bloco protegido** (o caminho que produção já usou nas janelas da ITER-003, `docs/runbooks/sql/ops-001-gerar-blocos.py`). Este runbook **não** traz o bloco pronto: o `@devops` gera o bloco no momento da aplicação, a partir de `git show <commit-do-main-aprovado>:supabase/migrations/20261216120000_rel_fix_107_populate_exam_result_items_so_numeros.sql`, no mesmo modelo do OPS-001, e o bloco tem de:

1. levar o corpo da migration em base64 e conferir o sha256 `9104d3e8cd3da8465c4eccb99e194e11148777f7e2ace63631c8576cd354f683` antes de executar;
2. abortar se `20261216120000` já estiver registrada ou se a última registrada não for `20261204120000`;
3. abortar se `md5(prosrc)` da função não for `9376ca5a6800cce7fc79386fd6fb5fd2`;
4. usar `SET LOCAL lock_timeout = '5s'`;
5. registrar a versão em `supabase_migrations.schema_migrations` na mesma transação;
6. abortar se o `md5(prosrc)` depois não for `69c1196955949d712d2091198f599608`.

O bloco gerado é revisado pelo `@data-engineer` antes de ir ao dono. Mesma confirmação ("confirmo o passo 4") antes de colar.

## 5. Verificação pós-aplicação (somente leitura)

Rode **RF-01** e **RF-02** de novo e compare:

| Coluna | Esperado |
|---|---|
| `migrations_aplicadas` | `46` |
| `ultima_migration` | `20261216120000` |
| `rel_fix_107_ja_aplicada` | `1` |
| `md5_corpo` | `69c1196955949d712d2091198f599608` |
| `dono_definer_config_acl` | igual ao da seção 3 |
| `acl_involucro_publico` | igual ao da seção 3 |
| todas as colunas do RF-02 | **iguais** às da seção 3 |

**RF-03 — o corpo novo não tem faixa, unidade nem status.**

```sql
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '15s';
SELECT
  p.prosrc !~* '''(normal|baixo|alto|indisponivel)''' AS sem_rotulo_de_status,
  p.prosrc !~* '(ref_m(in|ax)_(canino|felino)|com_refs)' AS sem_faixa_por_especie,
  p.prosrc !~* '\mCASE\M' AS sem_case,
  pg_catalog.obj_description(p.oid, 'pg_proc') LIKE 'REL-FIX-107%' AS comentario_novo
FROM pg_catalog.pg_proc AS p
WHERE p.oid = 'private.populate_exam_result_items(uuid)'::regprocedure;
ROLLBACK;
```

Esperado: as quatro colunas `true`. Se `md5_corpo`, alguma coluna do RF-02 ou do RF-03 não bater: **pare** e chame o `@data-engineer`.

**Não** rode a função em produção para "testar": ela grava em `exam_result_items`. A prova de comportamento é o pgTAP do CI.

## 6. Rollback

**Normalmente não é necessário:** ninguém chama a função, e a migration não mexeu em dado. Reverter **reintroduz as faixas sem fonte** que o dono mandou tirar (D17), então só com **decisão explícita do dono**, por escrito.

1. A reversão entra como **migration nova** (migrations são append-only, invariante 1): um arquivo `supabase/migrations/<carimbo-posterior>_rel_fix_107_rollback_populate_exam_result_items.sql` com `BEGIN;`, o bloco de `supabase/migrations/20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql:854-1015` **copiado literalmente** (o `CREATE OR REPLACE FUNCTION` inteiro, o `ALTER FUNCTION ... OWNER TO postgres`, o `REVOKE` e o `GRANT`), um `COMMENT ON FUNCTION` que diga que é a reversão e `COMMIT;`. Entrada nova no `supabase/migration-integrity.json`, PR, CI e este mesmo runbook (seções 3 a 5, com os md5 trocados).
2. **Nunca** editar nem apagar a `20261216120000`, e nunca colar o corpo antigo solto no SQL Editor.
3. Conferência local já feita (2026-12-15): aplicar o trecho `:854-1015` sobre o corpo novo devolve `md5(prosrc)` = `9376ca5a6800cce7fc79386fd6fb5fd2`, o mesmo de antes. Esse rollback **não** devolve faixa e rótulo às linhas que a função nova tenha regravado nesse intervalo (ninguém chama a função; RF-02 `ultima_gravacao` mostra se houve escrita).
4. O pgTAP `populate_exam_result_items_so_numeros_test.sql` falharia com o corpo antigo (9 de 29, medido). A migration de reversão tem de vir com a decisão do dono citada e o teste ajustado por essa decisão (editado, não apagado).

## 7. Evidências a colar no STATUS

Só contagens, booleanos, hashes e nomes de objetos.

| ID | Verificação | Resultado esperado | Resultado |
|---|---|---|---|
| RF-01a | RF-01 antes | 45, `20261204120000`, `0`, md5 `9376ca5a...` | PENDENTE |
| RF-02a | RF-02 antes | contagens anotadas | PENDENTE |
| RF-02c | `ultima_gravacao` do RF-02a comparada com a data de corte do dono (pré-condição 7) | `sim` (anterior à data de corte, ou tabela vazia) | PENDENTE |
| RF-04 | `--dry-run` (caminho 1) ou bloco revisado (caminho 2) | 1 migration, `20261216120000` | PENDENTE |
| RF-01b | RF-01 depois | 46, `20261216120000`, `1`, md5 `69c11969...`, ACLs iguais | PENDENTE |
| RF-02b | RF-02 depois | contagens iguais às de RF-02a | PENDENTE |
| RF-03 | Corpo novo | quatro `true` | PENDENTE |

## 8. O que este runbook não faz

- Não aplica nada: é um roteiro. Nenhuma credencial de produção foi usada ou vista.
- Não zera faixa e rótulo das linhas antigas (Pergunta 3 da story; linha B-166 do plano).
- Não grava unidade (Pergunta 2; B-166).
- Não apaga a tabela nem a função (Pergunta 4; B-167).
- Não mexe na Edge Function `parse-laudo` nem em `PARSE_LAUDO_INTERPRETATION` (Perguntas 5 e 6; B-166).
- Não executa a função em produção.
