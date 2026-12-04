# LAB-FIX-001 — Peso do paciente: vírgula ou ponto e 3 casas decimais

**Status:** Done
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

## QA Results

### Review Date: 2026-12-04

### Reviewed By: Quinn (@qa), `*qa-gate`, iteração 1

**Escopo:** `f7403e3..131085d -- web supabase` (PR #36, `e82ab4c`), mais o runbook `docs/runbooks/lab-fix-001-aplicacao-producao.md` (`da03888`, PR #37 aberto) e as rotas `/api/pets` e `/api/pets/[id]` (sem diff).

**Gates reexecutados pelo @qa** (Node 22.23.5; `npm ci` em `web/`, 589 pacotes):
- `npm run lint`: exit 0. `npm run typecheck`: exit 0.
- `npm test`: exit 0, **918/918** (0 fail, 0 skipped). Piso OK: `src/lib/**` 93,62 / 93,11 / 95,12; `src/app/api/**` 91,72 / 85,12 / 95,35. `paciente-form.ts` 100% linhas.
- `npm run check:migrations`: PASS, 45 arquivos.
- CI (`gh api .../check-runs`): `e82ab4c` com 13 checks, 12 success e 1 skipped (hosted, com o gate dele em success). No log do "Database Contract", `pets_peso_tres_casas_test.sql ... ok` e `Files=17, Tests=530, Result: PASS`. `131085d` (main): 12 checks, 11 success e 1 skipped. `da03888` (PR #37): 13 checks, 12 success e 1 skipped.

**Banco (Postgres 16.15 local descartável, nada de produção):** apliquei a migration real sobre uma `pets` mínima com 1.000 linhas, índice e GRANT por coluna. A tabela é reescrita (o relfilenode mudou). Contagens, soma e `attacl` ficaram iguais. Depois, 4.125 é gravado como 4.125 e 0.085 como 0.085. Com uma view sobre a coluna, o ALTER falha e o tipo não muda. Reverter arredonda 4.125 para 4.13. Isso confirma o que o runbook diz ter medido.

**Mutação:** 20 mutações, 11 mortas. No parser e na formatação, 10 de 11 morreram. Sobreviveram à suíte inteira: a contagem de casas só com vírgula (M09), a guarda de inválido desligada (M13), o payload sem o leitor (M12), aria-invalid e aria-describedby (M14 e M15), o erro sumindo do campo (M17), o maxLength (M16) e o `formatPesoKg` removido das duas páginas (M18 e M19). Depois de cada mutação, o arquivo foi restaurado com `git checkout`, e o `git status` ficou limpo.

**ACs:** AC1, AC3, AC4 e AC5 PASS. AC2 PASS com TEST-LF-02. AC6 PASS com TEST-LF-03, conferido só por leitura. **AC7 e AC8 são do dono**; nenhum agente os verificou.

**Achados** (detalhe e recomendação no gate):
- TEST-LF-01 (medium, tests): a ligação do `PacienteForm` (bloquear o inválido, montar o payload pelo leitor, mostrar o erro no campo) só tem regex sobre o fonte; as mutações M12, M13, M16 e M17 passam.
- REL-LF-05 (medium, requirements): até o AC8, a tela promete 3 casas e o banco arredonda para 2 (0,085 vira 0,09, medido). Está declarado no AC8; o dono decide como tratar.
- TEST-LF-02 (low): a quarta casa só é testada com vírgula.
- TEST-LF-03 (low): o uso de `formatPesoKg` nas páginas e os atributos ARIA não têm teste.
- REQ-LF-04 (low): a faixa de 0,01 a 250, inclusive, é a mesma no formulário, nas rotas e nas RPCs. Mas a API e as RPCs não limitam as casas: 4.1255 enviado direto à API é gravado como 4.126 (medido).
- A11Y-LF-06 (low): o campo atende a label, aria-invalid, aria-describedby e foco, mas não usa `Field` (escopo da ITER-005.1). O erro tem `role="alert"` além do toast, e a borda do campo não muda no erro.
- DOC-LF-07, 08 e 09 (low, runbook): falta a instrução "Run selected" do SQL Editor (§0.2 da ITER-003); a `soma_pesos` muda de texto (102856.28 → 102856.280) sem mudar de valor; e o esperado do LF-02 deveria incluir "nenhuma linha", porque não há índice em `peso_atual` no repositório.
- Sem PII nova em log (invariante 7). Migrations antigas intactas (invariante 1).

**Não verificado:** a tela no navegador (sem sessão); o pgTAP local (sem a extensão nem Docker, mas ele passou no CI); build, E2E, `check:predeploy` e CodeRabbit (CLI só em WSL); qual commit está na Vercel.

### Gate Status

Gate: CONCERNS → docs/qa/gates/LAB-FIX-001-peso-do-paciente.yml

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-04 | 1.0.1 | QA Gate CONCERNS — Status: Ready for Review → Done (equivale a InReview → Done). 918/918, check:migrations 45, pgTAP verde no CI. Achados TEST-LF-01 e REL-LF-05 (medium) e 7 low, sem high. AC7 e AC8 continuam com o dono. Seção Change Log criada pelo @qa, porque não existia | @qa (Quinn) |
| 2026-12-04 | 1.0.2 | Runbook do AC8 corrigido pelos achados DOC-LF-07 (instrução de *Run selected* do SQL Editor), DOC-LF-08 (soma dos pesos em gramas, como inteiro, idêntica antes e depois) e DOC-LF-09 ("nenhuma linha" como esperado do LF-02). Blocos reexecutados num Postgres 16.15 local descartável. Re-review do @qa pendente; nada em produção | @dev |
