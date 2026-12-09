# B-34: histórico dos jobs "Database Types" e "Database Contract" e a porta 54322

Data: 2026-12-09. Agente: `@devops`. Investigação somente leitura: nenhum job repetido ou disparado, `.github/workflows/` não editado, sem push.

## Pergunta

No push do merge do PR #49 no `main` (run `47645998402`, 2026-12-06, `74a3632`), o job "Database Types" falhou no passo "Start isolated PostgreSQL" (`supabase db start`) com `failed to bind host port 0.0.0.0:54322/tcp: address already in use`. Critério de aceite do plano: causa provada, ou ocorrência única registrada por escrito depois de reler o histórico.

## Método

Só API REST do GitHub (`gh api`), workflow "CI - Vet do Rim" (id `277064518`, `.github/workflows/ci.yml`):

1. `actions/workflows/277064518/runs?per_page=100&page=1..4`, paginado à mão: 392 runs (bate com `total_count` = 392), de 2026-05-15T01:42Z a 2026-12-09T21:15Z (165 `pull_request`, 209 `push`, 18 `workflow_dispatch`). Três runs com `run_attempt > 1`: `46905488168`, `47388644139`, `47645998402`.
2. `actions/runs/{id}/jobs?per_page=100&filter=all` para os 392 runs (`filter=all` traz os jobs de todas as tentativas). Nas segundas tentativas, os jobs que tinham passado aparecem copiados com id novo e o mesmo `started_at` da tentativa 1; essas cópias foram descontadas da contagem de execuções reais.
3. `actions/jobs/{job_id}/logs` para todo job dos dois nomes com conclusão `failure` ou `cancelled` (43 jobs), mais uma amostra de 3 logs verdes. Logs procurados por `54322`, `address already in use` e `failed to bind host port`.
4. Para os logs expirados, `check-runs/{job_id}/annotations` (amostra de 2) e os metadados de passos do job (nome do passo que falhou e duração).

## Contagem

| Job | Execuções reais | Runs | Período (início do job) | success | failure | cancelled |
|---|---|---|---|---|---|---|
| Database Types | 244 | 243 | 2026-12-02T14:29Z a 2026-12-09T21:15Z | 242 | 1 | 1 |
| Database Contract | 313 | 313 | 2026-07-18T13:37Z a 2026-12-09T21:15Z | 272 | 39 | 2 |

Os 79 runs anteriores a 2026-07-16T15:58Z não têm nenhum dos dois jobs. "Database Types" só existe no workflow a partir de 2026-12-02. (A linha do plano falava em "26 execuções contadas no período": era uma janela menor; aqui está o histórico inteiro do workflow.)

## Logs lidos e não lidos

- **Database Types:** os 2 jobs não verdes têm log legível. `146070955779` (run `47645998402`, tentativa 1, `failure`) contém a mensagem. `146077688266` (mesmo run, tentativa 2, `cancelled` aos 33 s do passo "Start isolated PostgreSQL", com `The operation was canceled.`) não contém. Histórico de falhas deste job: **completo**.
- **Database Contract:** 15 legíveis (13 `failure` de 2026-09-14 a 2026-12-01, 2 `cancelled` de 2026-12-01), **nenhum com a mensagem**. Os 13 legíveis falharam por outras causas: 6 no passo "Start isolated PostgreSQL" com `ERROR: CREATE INDEX CONCURRENTLY cannot be executed within a pipeline (SQLSTATE 25001)` (2026-09-14 a 2026-11-04, 67 a 88 s de passo) e 7 em "Run database contract tests" (3 a 20 s). Os 2 `cancelled` pararam em "Start isolated PostgreSQL" com `The operation was canceled.` (concorrência do workflow).
- **Não lidos:** 26 logs do "Database Contract" de 2026-07-20 a 2026-09-09 responderam **HTTP 410** (expirados). As anotações de check-run (amostra de 2 expirados e do próprio `146070955779`) só trazem `Process completed with exit code 1.` e um aviso de Node.js 20; não servem para identificar a mensagem. Pelos metadados de passos:
  - 7 (2026-07-20 a 2026-08-10) não têm nenhum passo registrado (falharam antes dos passos; não é `supabase db start`);
  - 1 (2026-08-23) falhou em "Run database contract tests";
  - 18 (2026-08-23 a 2026-09-09) falharam em "Start isolated PostgreSQL", com 76 a 97 s de passo.
- **Inferência, não prova:** a falha de porta em `146070955779` derrubou o passo com 25 s (a imagem baixa e o contêiner não chega a subir, então nada de migration roda). Os 18 expirados duraram 76 a 97 s, a mesma faixa das falhas legíveis por `CREATE INDEX CONCURRENTLY` (67 a 88 s), que acontecem depois de o banco subir. O perfil de duração é compatível com erro de migration, não com a falha de porta; sem o log, isso não é prova.
- **Amostra verde (3 logs):** "Database Types" `146078019438` (run `47648162991`, `9940b65`), "Database Contract" `146070955667` (mesmo run da falha) e "Database Types" `143546399845` (run `46905488168`): todos sobem o banco sem erro de porta.

## Ocorrências da mensagem

| Run | Job id | Job | Data | Evento | sha |
|---|---|---|---|---|---|
| `47645998402` (tentativa 1) | `146070955779` | Database Types | 2026-12-06T11:51Z | `push` (`main`) | `74a3632` |

Uma ocorrência em 244 execuções de "Database Types" e 0 em 15 logs legíveis de falhas/cancelamentos do "Database Contract" (26 logs expirados não lidos).

## O que o log da falha mostra

- Imagem do runner `ubuntu-26.04` versão `20261129.15.1`, a mesma do "Database Types" verde no run seguinte (`146078019438`). A imagem do runner não explica a diferença.
- Sequência: `Starting database...`, download de `ghcr.io/supabase/postgres:17.6.1.136` (11:51:21 a 11:51:35), e às 11:51:44 `failed to start docker container "supabase_db_site-vet-do-rim": ... driver failed programming external connectivity ... failed to bind host port 0.0.0.0:54322/tcp: address already in use`. O CLI então para os contêineres e sai com código 1.
- O log não tem nenhuma saída que diga quem ocupava a 54322 (sem `ss`, `netstat` ou `sysctl` no job). Por isso a causa não pode ser provada pelo histórico.

## Leitura do `ci.yml` (sem editar)

- Os dois jobs sobem o banco do mesmo jeito: `supabase/setup-cli` fixado no mesmo commit (`v2.1.1`, CLI `2.107.0`), conferência da versão e `supabase db start`, seguido de `supabase db reset --local --no-seed` e `supabase stop --project-id site-vet-do-rim --no-backup --yes` com `if: always()`. A porta vem de `supabase/config.toml` (`[db] port = 54322`). A única diferença antes do banco é que "Database Types" roda `actions/setup-node` (Node 22.18.0) antes do Supabase CLI.
- Os dois rodam em `ubuntu-latest`, sem `container:` e sem `services:`; cada job pegou uma máquina diferente (`runner_name` distinto no run da falha), então um job não disputa porta com o outro.
- Antes do `supabase db start` o job "Database Types" só faz checkout, setup do Node, setup do CLI (que roda `bun install` e `bun src/main.ts` para instalar o binário) e `supabase --version`. Nenhum desses passos abre servidor nem escuta em 54322. A única atividade de rede antes da falha são conexões de saída (downloads), o que mantém viva a hipótese do plano (54322 está dentro da faixa padrão de portas efêmeras do Linux, 32768 a 60999), mas não a prova: o log não registra a faixa efêmera do runner nem o dono da porta.

## Conclusão

**Causa não provada; ocorrência única registrada.** No histórico inteiro do "Database Types" (244 execuções, 2026-12-02 a 2026-12-09, todos os logs de falha legíveis) a mensagem apareceu uma vez, no run `47645998402`. No "Database Contract", que sobe o banco do mesmo jeito, nenhum dos 15 logs legíveis de falha ou cancelamento tem a mensagem; 26 logs de 2026-07-20 a 2026-09-09 expiraram (HTTP 410) e ficam sem leitura, com perfil de duração compatível com erro de migration. Nada no próprio job ocupa a 54322 antes do `supabase db start`. Não há correção a fazer agora: reservar a porta no runner ou repetir só o `supabase db start` só se justifica se a mensagem voltar, e com prova por execução real.

## Texto proposto para o plano

| B-34 | **Concluída em 2026-12-09 como ocorrência única, causa não provada** (relatório `docs/relatorios/b-34-database-types-porta-54322-2026-12-09.md`). Releitura pela API REST de 392 runs do "CI - Vet do Rim" (2026-05-15 a 2026-12-09): "Database Types" teve 244 execuções (2026-12-02 a 2026-12-09), 1 `failure` e 1 `cancelled`, e a mensagem `failed to bind host port 0.0.0.0:54322/tcp: address already in use` aparece só no run `47645998402` (2026-12-06, `push` no `main`, `74a3632`); "Database Contract" teve 313 execuções (2026-07-18 a 2026-12-09), 39 `failure` e 2 `cancelled`, nenhum dos 15 logs legíveis com a mensagem e 26 logs de 2026-07-20 a 2026-09-09 expirados (HTTP 410), com duração compatível com erro de migration (inferência, não prova). Os dois jobs sobem o banco igual (`supabase db start`, CLI 2.107.0, porta 54322 do `config.toml`, máquinas separadas) e nenhum passo anterior escuta na 54322; o log não diz quem ocupava a porta. Hipótese da faixa de portas efêmeras segue não provada. Se a mensagem voltar: abrir item novo para reservar a porta no runner (`net.ipv4.ip_local_reserved_ports`) antes de subir o banco ou repetir só o `supabase db start`, com prova por execução real | `@devops`, `@qa` | — | 0,25 d | Causa provada ou ocorrência única registrada por escrito depois de reler o histórico; se houver correção, guardrail e run real verdes; nenhum teste pulado |
