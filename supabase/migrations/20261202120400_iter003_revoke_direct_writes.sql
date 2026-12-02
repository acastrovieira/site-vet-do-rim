-- ITER-003 (Sprint 3) — M5: fecha a escrita direta pela Data API (AC7, AC8, D1).
--
-- Revoga INSERT e UPDATE de authenticated e anon nas cinco tabelas que
-- 20261118120000_security_audit_total_hardening.sql:606-650 ainda deixava
-- graváveis por coluna. O REVOKE no nivel da tabela remove tambem os GRANTs
-- por coluna do mesmo privilegio (comportamento do PostgreSQL), o que o pgTAP
-- confere com has_any_column_privilege.
--
-- Consequencias (registradas na story):
--   * tutores/pets: a escrita passa pelas RPCs service_role de
--     20261202120300, chamadas pelas rotas depois de autorizar (Onda 2). Em
--     producao ha janela curta entre db push e deploy em que o app antigo
--     falha ao salvar (sem corrupcao); o runbook marca janela de baixo uso.
--   * triagens/follow_ups/colaboradores: nenhum escritor no app (busca da
--     story); sem impacto funcional.
--   * recepcao perde o caminho direto como todos os papeis, por consequencia
--     do D1 (D6: sem tratamento especial).
--   * SELECT, DELETE e demais privilegios nao mudam (DELETE ja nao existia).
--   * As policies de INSERT/UPDATE FICAM (rollback = re-GRANT, ver
--     docs/runbooks/iter-003-rollback.sql).
--
-- Nenhum DROP, nenhum dado alterado.

BEGIN;

REVOKE INSERT, UPDATE ON TABLE
  public.tutores,
  public.pets,
  public.triagens,
  public.follow_ups,
  public.colaboradores
FROM authenticated, anon;

COMMIT;
