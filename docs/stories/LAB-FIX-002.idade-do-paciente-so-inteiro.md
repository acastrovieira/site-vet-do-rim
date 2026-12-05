# LAB-FIX-002 — Idade do paciente: só número inteiro, sem a vírgula virar dezena

**Status:** Draft
**Tipo:** correção de defeito (SDC) · **Data:** 2026-12-05
**Origem:** achado CLIN-009 (high) de `docs/qa/gates/ITER-005-acessibilidade-e-ux.yml`, `partially_closed` pelo @qa em 2026-12-05 (`c9f1446`). Fechado para controle de peso e IRA; **aberto para `idade_anos` e `idade_meses` do `PacienteForm`** (bloco `remaining` do CLIN-009). Story irmã: `LAB-FIX-001` (mesma tela, mesmo tipo de defeito, peso).

## Problema

Em `/lab/pacientes/novo`, os campos "Idade (anos)" e "Idade (meses)" são `input type="number"` (`web/src/app/lab/pacientes/novo/PacienteForm.tsx:274` e `:290`), lidos com `Number(...)` (`:100-101`). Medição do @qa (markup isolado no Chrome, 2026-12-05): ao digitar "1,5" o campo fica "15"; "2,5" fica "25"; "0,5" fica "05". A vírgula é a convenção decimal no Brasil.

- **Anos:** 15 e 25 cabem na faixa inteira 0–40 que a API aceita (`web/src/app/api/pets/route.ts:70`), então o valor errado é **gravado sem aviso** no prontuário.
- **Meses:** a API recusa acima de 11 (`route.ts:71`), então o erro aparece, mas só depois do envio e sem indicar o campo.

## Comportamento esperado (o mínimo seguro)

- Idade é número **inteiro**: anos de 0 a 40, meses de 0 a 11 (os limites que a API já aplica: `web/src/app/api/pets/route.ts:70-71`, `optionalNumber(..., { integer: true })` em `web/src/lib/api-validation.ts:206-224`; a mesma regra vale no PATCH, `web/src/app/api/pets/[id]/route.ts:104-105`).
- Entrada que não seja inteiro puro ("1,5", "1.5", "2 anos", "-1", "1e1") **não é convertida nem adivinhada**: vira erro visível no campo e o cadastro não é enviado. "1,5 ano" **não** vira "1 ano e 6 meses" (seria invenção).
- Campo em branco continua permitido (hoje vira `null`: `PacienteForm.tsx:100-101`; a API aceita `null`: `api-validation.ts:213`).
- Sem mudança de banco, de API ou de migration.

## Critérios de aceite

- [ ] AC1. Existe um parser puro `readIdadeAnos` e `readIdadeMeses` (ou equivalente) em `web/src/lib/forms/paciente-form.ts`, que reaproveita o padrão da LAB-FIX-001 (retorno `empty` / `invalid` com mensagem / `value`), sem criar novo módulo de formulário.
- [ ] AC2. Anos: "0" e "40" são aceitos; "41" é recusado; em branco devolve `empty`.
- [ ] AC3. Meses: "0" e "11" são aceitos; "12" é recusado; em branco devolve `empty`.
- [ ] AC4. Nos dois campos, "1,5", "1.5", "2 anos", "-1" e "1e1" são recusados com mensagem no campo, nunca lidos pela metade nem arredondados.
- [ ] AC5. Teste unitário do parser que **falha antes e passa depois**, por campo (anos e meses), cobrindo os casos dos AC2 a AC4. A evidência "antes" é o teste rodado contra o código anterior (ou contra o `Number(...)` atual).
- [ ] AC6. Os campos `idade_anos` e `idade_meses` passam a `type="text"` com `inputMode="numeric"`, sem `min`, `max` e `step`, com `aria-invalid` e `aria-describedby` apontando para o erro (`role="alert"`), como o peso (`PacienteForm.tsx:303-323`); o envio com idade inválida é bloqueado e o foco vai ao campo inválido.
- [ ] AC7. Guardrail: teste em `web/tests/unit/` (no estilo de `paciente-form-peso.test.ts` e de `web/tests/unit/guardrails/field-e-graficos.test.ts:146-148`) que falha se `idade_anos` ou `idade_meses` voltarem a `type="number"` ou a `Number(` no `PacienteForm.tsx`.
- [ ] AC8. Prova em navegador real, digitando tecla a tecla (`pressSequentially("1,5")`) nos dois campos: o campo mantém "1,5", aparece o erro e nada é enviado; "7" em anos é gravado. O spec fica em `web/tests/e2e/`. Como `/lab` exige sessão, o spec roda no job **"E2E Authenticated (local)"** do CI (`.github/workflows/ci.yml:429`), que **está dormente** até o dono definir `E2E_AUTH_LOCAL_ENABLED=true`. Se o job não rodar, o AC8 **não fica marcado**: o @dev registra "não verificado em navegador" e a prova alternativa (markup isolado no Chrome, como fez o @qa em 2026-12-05), sem declarar cobertura que não existe.
- [ ] AC9. Gate de saída: `npm run lint`, `npm run typecheck` e `npm test` verdes (na raiz).

## Fora de escopo

- Calculadoras contidas (Dieta Renal, Fluidoterapia, Reposição legado): corrigir junto da homologação clínica.
- E2E da IRA com sessão.
- Qualquer mudança em produção, banco, API ou migration.
- Idade fracionada ("1,5 ano"): não é aceita nem convertida.
- Peso (já fechado na LAB-FIX-001).

## Dev Notes (conferido no código, 2026-12-05)

- Não há formulário de **edição** de paciente: `PacienteForm` só cria (`POST /api/pets`, `:109`), e o único outro `PATCH` de pet na UI (`web/src/app/lab/tutores/[id]/TutorPetActions.tsx:173`) envia só `status_paciente`. As páginas `pacientes/[petId]/page.tsx` e `tutores/[id]/page.tsx` apenas exibem a idade. Portanto o escopo é um único formulário. **A confirmar pelo @dev** com `grep` por `idade_` em `web/src` antes de começar.
- Padrão a reaproveitar: `web/src/lib/forms/paciente-form.ts` (`readPesoPaciente`), `web/src/lib/forms/decimal-input.ts`, teste `web/tests/unit/paciente-form-peso.test.ts`. O leitor de inteiro deve ser estrito (por exemplo `^\d+$`), sem passar por `readDecimalInput`, que aceita vírgula e ponto.
- Atenção: `PacienteForm.tsx:72` chama `form.reportValidity()` e o `<form>` tem `noValidate`; ao tirar `min/max/step` o bloqueio passa a vir só do parser. Incluir a idade na mesma lógica de foco e toast do peso (`:81-88`).
- Mutações a tentar (lição do TEST-LF-01 da LAB-FIX-001): o teste de código-fonte deve cobrir a ligação do envio (parser chamado no `handleSubmit`, payload montado pelo leitor, `aria-invalid`), não só a existência do parser.

## File List

- `web/src/lib/forms/paciente-form.ts`
- `web/src/app/lab/pacientes/novo/PacienteForm.tsx`
- `web/tests/unit/paciente-form-idade.test.ts` (novo)
- `web/tests/e2e/lab-crud.spec.ts` (ou spec novo no grupo `authenticated-local`; a confirmar pelo @dev)
- `docs/STATUS.md` (CLIN-009: remover a pendência da idade)

## Observações para o @po

1. O job "E2E Authenticated (local)" está dormente (`ci.yml:429` e a ativação em `docs/runbooks/iter-004-ativacao-ci-staging.md`). Sem a ativação pelo dono, o AC8 não tem prova automatizada em navegador. O @po decide se o AC8 bloqueia o Done ou fica como pendência do dono, como o AC7 da LAB-FIX-001.
2. A API recusa "1,5" porque exige número inteiro, mas devolve a mensagem genérica "Idade em anos invalido" (`api-validation.ts:221`). Não mudar aqui; se quiserem mensagem melhor na API, é outra story.
3. Há `tutores/[id]/page.tsx:200` mostrando idade com `pet.idade_anos ?` (idade 0 some). Fora de escopo; só registro.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-05 | 0.1 | Rascunho criado a partir do CLIN-009 (restante: idade do `PacienteForm`). Status: Draft | @sm (River) |
