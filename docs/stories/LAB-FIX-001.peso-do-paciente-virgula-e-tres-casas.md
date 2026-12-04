# LAB-FIX-001 — Peso do paciente: vírgula ou ponto e 3 casas decimais

**Status:** Ready for Review
**Tipo:** correção de defeito (SDC, modo YOLO) · **Data:** 2026-12-04

## Relato do dono (literal, 2026-12-04)

> "Outra coisa não consegui inserir o peso de um paciente tentei todos os formatos já ,mas já que vai precisar mexer nisso já configura para aceitar ponto e vírgula 1,5 = 1.5"

> "Coloca 3 casa decimais também para o peso em Kilo e gramas"

Captura de tela enviada: `/lab/pacientes/novo` no celular, balão do navegador "Digite um valor válido" no campo "Peso (kg)" e o aviso "Revise os campos".

**Leitura do agente (interpretação, não é fala do dono):** "3 casas para quilos e gramas" = um único campo em kg com até 3 casas ("4,250" = 4 kg e 250 g), não dois campos separados.

## Causa

O campo era `input type="number"` com `min={0.01}` e `step={0.1}`. O navegador conta o passo a partir do mínimo: só eram válidos 0,01, 0,11, 0,21… Valores como 4,5 ou 14 eram recusados. É o item da `PacienteForm` já listado no follow-up CLIN-009 (`docs/STATUS.md`).

## Critérios de aceite

- [x] AC1. "1,5" e "1.5" gravam o mesmo valor (1,5 kg).
- [x] AC2. Aceita até 3 casas decimais; a quarta é recusada com mensagem no campo.
- [x] AC3. Faixa de 0,01 a 250 kg (a mesma da rota e das RPCs), limites inclusive; campo continua opcional.
- [x] AC4. Texto malformado ("4,5kg", "1.234,5", "-4,5") é recusado, nunca lido pela metade.
- [x] AC5. O banco guarda as 3 casas: `pets.peso_atual` passa de `numeric(5,2)` para `numeric(6,3)` em migration nova (append-only) com o manifesto atualizado.
- [x] AC6. O peso é exibido com vírgula nas telas do paciente e do tutor.
- [ ] AC7 [Dono]. Conferir no celular, depois de publicado.
- [ ] AC8 [Dono]. Aplicar a migration em produção pelo runbook (invariante 6). **Enquanto ela não for aplicada, o banco arredonda a terceira casa para duas** (4,125 é gravado como 4,13); valores com até 2 casas não são afetados.

## Fora de escopo

- Peso mínimo abaixo de 0,01 kg (10 g): a faixa das RPCs não mudou.
- Demais campos do follow-up CLIN-009.

## File List

- `web/src/lib/forms/paciente-form.ts` (novo)
- `web/src/app/lab/pacientes/novo/PacienteForm.tsx`
- `web/src/app/lab/pacientes/[petId]/page.tsx`
- `web/src/app/lab/tutores/[id]/page.tsx`
- `web/tests/unit/paciente-form-peso.test.ts` (novo)
- `supabase/migrations/20261204120000_pets_peso_tres_casas.sql` (novo)
- `supabase/migration-integrity.json`
- `supabase/tests/pets_peso_tres_casas_test.sql` (novo)
- `docs/STATUS.md`
- `docs/runbooks/lab-fix-001-aplicacao-producao.md` (novo; runbook do AC8)

## Verificação

- `npm run lint`, `npm run typecheck`: sem erro. `npm test`: 918/918 com piso. `npm run check:migrations`: PASS (45).
- **Não verificado localmente:** a tela no navegador (exige login) e o pgTAP (sem Supabase local); o pgTAP roda no CI ("Database Contract").
