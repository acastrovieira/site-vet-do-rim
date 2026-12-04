-- LAB-FIX-001: `pets.peso_atual` guarda 3 casas decimais.
BEGIN;
SELECT plan(1);

SELECT col_type_is(
  'public', 'pets', 'peso_atual', 'numeric(6,3)',
  'pets.peso_atual e numeric(6,3): a terceira casa (gramas) nao e arredondada'
);

SELECT * FROM finish();
ROLLBACK;
