-- ITER-003 (Sprint 3) — M3: limites de tamanho nas colunas de texto livre das
-- cinco tabelas com escrita historica pela Data API (AC8(a), D1.6).
--
-- Segunda barreira do D1: vale para QUALQUER caminho de escrita que sobrar
-- (inclusive service_role e as RPCs de 20261202120300). Limites iguais aos das
-- rotas (web/src/app/api/tutores/route.ts:99-106, pets/route.ts:65-68), de modo
-- que a rota sempre falha primeiro com mensagem amigavel; colunas sem escritor
-- no app usam o valor de projeto do threat model (secao 6.4).
--
-- Seguranca sobre dados existentes: cada CHECK entra NOT VALID e depois e
-- validado explicitamente (AC8). Como tudo roda numa transacao so, o ADD
-- CONSTRAINT segura ACCESS EXCLUSIVE nas cinco tabelas ate o COMMIT; as
-- tabelas sao pequenas (clinica unica) e o runbook marca janela de baixo uso.
-- Se alguma linha atual violar, o VALIDATE aborta a migration inteira (nada
-- fica pela metade). O runbook conta violadores por coluna ANTES do db push (somente
-- leitura; diferente de zero -> pare). Ver
-- web/scripts/staging-audit/sql/09-iter003-blindagem.sql.
--
-- Nota: a cifra de CPF (Sprint 7) precisara trocar chk_tutores_cpf_len por
-- migration nova.

BEGIN;

-- tutores
ALTER TABLE public.tutores
  ADD CONSTRAINT chk_tutores_nome_len CHECK (char_length(nome) <= 120) NOT VALID,
  ADD CONSTRAINT chk_tutores_telefone_len CHECK (char_length(telefone) <= 32) NOT VALID,
  ADD CONSTRAINT chk_tutores_email_len CHECK (char_length(email) <= 254) NOT VALID,
  ADD CONSTRAINT chk_tutores_cpf_len CHECK (char_length(cpf) <= 32) NOT VALID,
  ADD CONSTRAINT chk_tutores_cep_len CHECK (char_length(cep) <= 16) NOT VALID,
  ADD CONSTRAINT chk_tutores_endereco_len CHECK (char_length(endereco) <= 255) NOT VALID,
  ADD CONSTRAINT chk_tutores_cidade_len CHECK (char_length(cidade) <= 120) NOT VALID,
  ADD CONSTRAINT chk_tutores_estado_len CHECK (char_length(estado) <= 2) NOT VALID,
  ADD CONSTRAINT chk_tutores_lgpd_ip_len CHECK (char_length(lgpd_ip) <= 64) NOT VALID;

-- pets
ALTER TABLE public.pets
  ADD CONSTRAINT chk_pets_nome_len CHECK (char_length(nome) <= 120) NOT VALID,
  ADD CONSTRAINT chk_pets_especie_len CHECK (char_length(especie) <= 32) NOT VALID,
  ADD CONSTRAINT chk_pets_raca_len CHECK (char_length(raca) <= 120) NOT VALID;

-- triagens
ALTER TABLE public.triagens
  ADD CONSTRAINT chk_triagens_observacoes_len CHECK (char_length(observacoes) <= 4000) NOT VALID,
  ADD CONSTRAINT chk_triagens_status_len CHECK (char_length(status) <= 32) NOT VALID;

-- follow_ups
ALTER TABLE public.follow_ups
  ADD CONSTRAINT chk_follow_ups_canal_len CHECK (char_length(canal) <= 32) NOT VALID;

-- colaboradores
ALTER TABLE public.colaboradores
  ADD CONSTRAINT chk_colaboradores_nome_len CHECK (char_length(nome) <= 120) NOT VALID,
  ADD CONSTRAINT chk_colaboradores_email_len CHECK (char_length(email) <= 254) NOT VALID,
  ADD CONSTRAINT chk_colaboradores_cargo_len CHECK (char_length(cargo) <= 120) NOT VALID,
  ADD CONSTRAINT chk_colaboradores_crmv_len CHECK (char_length(crmv) <= 32) NOT VALID,
  ADD CONSTRAINT chk_colaboradores_telefone_len CHECK (char_length(telefone) <= 32) NOT VALID;

ALTER TABLE public.tutores VALIDATE CONSTRAINT chk_tutores_nome_len;
ALTER TABLE public.tutores VALIDATE CONSTRAINT chk_tutores_telefone_len;
ALTER TABLE public.tutores VALIDATE CONSTRAINT chk_tutores_email_len;
ALTER TABLE public.tutores VALIDATE CONSTRAINT chk_tutores_cpf_len;
ALTER TABLE public.tutores VALIDATE CONSTRAINT chk_tutores_cep_len;
ALTER TABLE public.tutores VALIDATE CONSTRAINT chk_tutores_endereco_len;
ALTER TABLE public.tutores VALIDATE CONSTRAINT chk_tutores_cidade_len;
ALTER TABLE public.tutores VALIDATE CONSTRAINT chk_tutores_estado_len;
ALTER TABLE public.tutores VALIDATE CONSTRAINT chk_tutores_lgpd_ip_len;

ALTER TABLE public.pets VALIDATE CONSTRAINT chk_pets_nome_len;
ALTER TABLE public.pets VALIDATE CONSTRAINT chk_pets_especie_len;
ALTER TABLE public.pets VALIDATE CONSTRAINT chk_pets_raca_len;

ALTER TABLE public.triagens VALIDATE CONSTRAINT chk_triagens_observacoes_len;
ALTER TABLE public.triagens VALIDATE CONSTRAINT chk_triagens_status_len;

ALTER TABLE public.follow_ups VALIDATE CONSTRAINT chk_follow_ups_canal_len;

ALTER TABLE public.colaboradores VALIDATE CONSTRAINT chk_colaboradores_nome_len;
ALTER TABLE public.colaboradores VALIDATE CONSTRAINT chk_colaboradores_email_len;
ALTER TABLE public.colaboradores VALIDATE CONSTRAINT chk_colaboradores_cargo_len;
ALTER TABLE public.colaboradores VALIDATE CONSTRAINT chk_colaboradores_crmv_len;
ALTER TABLE public.colaboradores VALIDATE CONSTRAINT chk_colaboradores_telefone_len;

COMMIT;
