-- ITER-002 (Sprint 2, AC6/AC7) — backfill de ai_quota_reset_date.
--
-- Escrita de dados em public.profiles. Criterio (documentado no runbook
-- docs/runbooks/iter-002-aplicacao-producao.md e no Dev Agent Record):
--
--   * So perfis com ai_quota_reset_date IS NULL sao tocados. Reaplicar a
--     migration nao altera nenhum perfil ja preenchido (idempotente).
--   * O ciclo em curso passa a terminar em now() + 30 dias, a mesma regra que
--     claim_laudo_ia aplica quando um ciclo vence. Nao ha como saber quando o
--     "ciclo" de um perfil nulo comecou (o reset nunca rodou), entao o ciclo
--     abre agora.
--   * ai_quota_used NAO e alterado: nem zerado (daria cota a mais sem a regra
--     do reset) nem incrementado. Perfil com contador nulo tambem fica como
--     esta (claim_laudo_ia ja responde quota_not_configured nesse caso).
--
-- Claims abertos (reservados) sem ciclo registrado recebem o ciclo vigente do
-- perfil, para que o refund deles devolva a unidade ao ciclo atual (que e o
-- ciclo em que a reserva foi contada). Tambem idempotente.

BEGIN;

UPDATE public.profiles AS p
SET ai_quota_reset_date = pg_catalog.now() + interval '30 days'
WHERE p.ai_quota_reset_date IS NULL;

UPDATE private.laudo_ia_claims AS c
SET quota_cycle_ends_at = p.ai_quota_reset_date
FROM public.profiles AS p
WHERE p.id = c.actor_user_id
  AND c.quota_cycle_ends_at IS NULL
  AND c.quota_state = 'reserved'
  AND c.state IN ('processing', 'retryable_error');

COMMIT;
