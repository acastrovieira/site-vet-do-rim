# ADR-002 — Integridade append-only das migrations e tratamento de drift

- **Status:** aceito como baseline local; reconciliação remota feita em 2026-11-04 até a migration `20261104000000` ([relatório](../relatorios/reconciliacao-producao-2026-11-04.md)); migrations posteriores sem evidência em produção — ver [`docs/STATUS.md`](../STATUS.md) (nota de 2026-12-01)
- **Data:** 2026-07-17
- **Story:** `AUDIT-001`
- **Escopo:** `supabase/migrations/*.sql`

## Contexto

A lista de versões do Supabase compara timestamps, não o conteúdo byte a byte. O repositório também contém uma alteração histórica confirmada em `20260625051920_rls_performance_advisor_cleanup.sql`: o SQL original pressupunha a existência de `public.subscriptions`, embora nenhuma migration ativa crie essa tabela. O guard atual preserva a policy quando a tabela existe e permite replay limpo quando ela não existe.

Três migrations de 2026-08-23 também continham bloqueadores objetivos de replay
local: nomes de coluna inválidos no catálogo, referência a helper no schema antigo
e `CREATE INDEX CONCURRENTLY` dentro de transação explícita. As correções
mínimas estão registradas como novas transições no mesmo ledger.

O SHA-256 dos artefatos efetivamente aplicados em staging/produção não foi
recuperado. Portanto, nem o conteúdo original do Git nem o conteúdo local atual
podem ser apresentados como prova do estado remoto.

## Decisão

1. `supabase/migration-integrity.json` passa a ser a baseline canônica **do repositório**, usando SHA-256 dos bytes brutos e entradas ordenadas.
2. O manifesto declara obrigatoriamente `remoteAttestation: false`; sua aprovação não significa igualdade com staging ou produção.
3. Migrations presentes na base Git são append-only: não podem ser modificadas,
   removidas ou renomeadas, exceto por uma transição histórica que satisfaça
   integralmente os itens 5 e 6.
4. Novas migrations devem usar versão superior à maior versão da base.
5. Cada transição histórica é permitida somente para o par exato
   `hash-da-base → hash-atual` registrado no ledger. Toda linha histórica
   alterada deve ter exatamente um novo evento correspondente; eventos sem
   mudança real falham.
6. O ledger de transições também é append-only: os eventos publicados formam
   prefixo imutável e novos eventos só podem ser anexados. Nunca se reordena ou
   substitui um evento antigo para fazer um gate passar.
7. Não se usa `migration repair`, `db push` ou reescrita remota para mascarar divergência. A reconciliação começa por consulta read-only, inventário e diff autorizado em staging isolado.
8. O diretório `supabase/migrations_archive` permanece fora da cadeia executável e do manifesto ativo.

## Consequências

- Alterações acidentais em SQL histórico passam a falhar localmente e no CI.
- A adoção inicial mantém uma exceção explícita, limitada e revisável em vez de normalizar silenciosamente o drift.
- O manifesto reduz deriva futura, mas não substitui replay PostgreSQL, pgTAP, lint, advisors, diff de schema ou teste de isolamento multi-tenant.
- Branch protection e revisão obrigatória de DB/Security continuam necessárias. `CODEOWNERS` não será inventado sem o identificador real do time responsável.

## Gate

```text
node web/scripts/verify-migration-integrity.mjs --check
node web/scripts/verify-migration-integrity.mjs --check --base-ref <commit-base-completo>
```

O primeiro comando prova autoconsistência local. O segundo compara a branch com a base Git e impõe a política append-only. Nenhum deles consulta ou altera ambiente remoto.

## Reconciliação remota obrigatória antes do GO

1. Confirmar project ref e ambiente de staging sem expor credenciais.
2. Executar o pack `audit:staging` em modo read-only autorizado.
3. Comparar catálogo, policies, grants, funções e schema efetivo com a baseline esperada.
4. Registrar o hash do artefato remoto apenas se houver evidência byte a byte confiável; caso contrário, manter `remoteArtifactSha256: null` e reconciliar pelo estado estrutural.
5. Produzir nova migration forward para qualquer correção remota. Não editar novamente um arquivo histórico.

## Adendo ITER-004 (2026-12-02): atestação remota por workflow somente leitura

- **O manifesto não muda de natureza.** `supabase/migration-integrity.json` continua com `remoteAttestation: false`: ele prova o histórico do Git, não o estado de um banco.
- **A atestação remota passa a ter fonte automatizada:** o workflow `.github/workflows/schema-drift.yml` (dormente até o dono criar a credencial) executa `web/scripts/schema-drift-check.mjs`, que compara as versões em `supabase_migrations.schema_migrations` do alvo com `supabase/migrations/` e com o manifesto e falha com relatório sem PII (só versões e contagens) quando há versão desconhecida no alvo, divergência entre repositório e manifesto, ou migration pendente (esta última tolerável por `allow_pending`, para produção enquanto os runbooks de iteração não forem executados). Opcionalmente roda os pacotes somente leitura de `web/scripts/staging-audit/sql/` e falha em status `FALHA`.
- **Somente leitura por construção:** role dedicada `drift_reader` com `SELECT (version)` apenas, `default_transaction_read_only = on` na role e na sessão, transação `READ ONLY`, timeouts, TLS por padrão, conexão por variáveis `PG*` (nunca na linha de comando nem no log). Nada de `db push`, `migration repair` ou `db diff --linked` (Decisão 7 continua valendo).
- **Alvo:** staging sempre que existir; produção só com autorização explícita do dono (`DRIFT_PRODUCTION_ENABLED`). O resultado de cada execução em produção entra em `docs/STATUS.md` como evidência (contagens), no lugar da conferência manual pelo SQL Editor.
- **Tipos gerados:** o job `Database Types` do `ci.yml` regenera `web/src/types/database.generated.ts` a partir do replay local das migrations e falha com `git diff --exit-code` se o arquivo commitado divergir. Isso prova coerência entre migrations e tipos do app, não igualdade com produção.
- Runbook: [`docs/runbooks/iter-004-ativacao-ci-staging.md`](../runbooks/iter-004-ativacao-ci-staging.md), §7.
