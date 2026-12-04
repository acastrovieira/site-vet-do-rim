-- LAB-FIX-001: peso do paciente com 3 casas decimais (quilos e gramas).
--
-- `pets.peso_atual` era numeric(5,2): o banco arredondava a terceira casa em
-- silencio (4.125 virava 4.13). Passa a numeric(6,3). A faixa aceita continua
-- sendo a das RPCs `create_pet` / `update_pet` (0.01 a 250), sem mudanca.
-- Alargar a escala nao altera nenhum valor ja gravado.

ALTER TABLE public.pets
  ALTER COLUMN peso_atual TYPE numeric(6,3);
