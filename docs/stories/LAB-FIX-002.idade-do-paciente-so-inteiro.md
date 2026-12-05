# LAB-FIX-002 — Idade do paciente: só número inteiro, sem a vírgula virar dezena

**Status:** Ready
**Tipo:** correção de defeito (SDC) · **Data:** 2026-12-05
**Origem:** achado CLIN-009 (high) de `docs/qa/gates/ITER-005-acessibilidade-e-ux.yml`, `partially_closed` pelo @qa em 2026-12-05 (`c9f1446`). Fechado para controle de peso e IRA; **aberto para `idade_anos` e `idade_meses` do `PacienteForm`** (bloco `remaining` do CLIN-009). Story irmã: `LAB-FIX-001` (mesma tela, mesmo tipo de defeito, peso). No plano: resto da B-01 de `docs/plano-conclusao-2026-12.md` ("idade em anos e meses do `PacienteForm` (story própria)").
**Executor:** @dev · **Gate:** @qa · **Estimativa:** P (até 1 dia, a mesma da B-01), sem banco nem API.

## Problema

Em `/lab/pacientes/novo`, os campos "Idade (anos)" e "Idade (meses)" são `input type="number"` (`web/src/app/lab/pacientes/novo/PacienteForm.tsx:274` e `:290`), lidos com `Number(...)` (`:100-101`). Medição do @qa (markup isolado no Chrome, 2026-12-05): ao digitar "1,5" o campo fica "15"; "2,5" fica "25"; "0,5" fica "05". A vírgula é a convenção decimal no Brasil.

- **Anos:** 15 e 25 cabem na faixa inteira 0–40 que a API aceita (`web/src/app/api/pets/route.ts:70`), então o valor errado é **gravado sem aviso** no prontuário.
- **Meses:** a API recusa acima de 11 (`route.ts:71`), então o erro aparece, mas só depois do envio e sem indicar o campo.

## Valor

A idade entra no prontuário e no laudo (`formatAge(pet.idade_anos, pet.idade_meses)` em `web/src/app/api/laudos/[id]/results-local/route.ts:146` e `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts:102`). Uma idade 10 vezes maior gravada em silêncio é dado clínico errado; fechar este item fecha o CLIN-009 (high) nas telas montadas.

## Comportamento esperado (o mínimo seguro)

- Idade é número **inteiro**: anos de 0 a 40, meses de 0 a 11 (os limites que a API já aplica: `web/src/app/api/pets/route.ts:70-71`, `optionalNumber(..., { integer: true })` em `web/src/lib/api-validation.ts:206-224`; a mesma regra vale no PATCH, `web/src/app/api/pets/[id]/route.ts:104-105`).
- Entrada que não seja inteiro puro ("1,5", "1.5", "2 anos", "-1", "1e1") **não é convertida nem adivinhada**: vira erro visível no campo e o cadastro não é enviado. "1,5 ano" **não** vira "1 ano e 6 meses" (seria invenção).
- Campo em branco continua permitido (hoje vira `null`: `PacienteForm.tsx:100-101`; a API aceita `null`: `api-validation.ts:213`).
- Idade 0 anos com meses preenchidos (filhote, por exemplo 0 anos e 4 meses) continua válida.
- Sem mudança de banco, de API ou de migration.

## Critérios de aceite

- [ ] AC1. Existe um parser puro `readIdadeAnos` e `readIdadeMeses` (ou equivalente) em `web/src/lib/forms/paciente-form.ts`, que reaproveita o padrão da LAB-FIX-001 (retorno `empty` / `invalid` com mensagem / `value`), sem criar novo módulo de formulário.
- [ ] AC2. Anos: "0" e "40" são aceitos; "41" é recusado; em branco (ou só espaços) devolve `empty`.
- [ ] AC3. Meses: "0" e "11" são aceitos; "12" é recusado; em branco (ou só espaços) devolve `empty`.
- [ ] AC4. Nos dois campos, "1,5", "1.5", "2 anos", "-1", "+1", "1e1" e "0x1" são recusados com mensagem no campo, nunca lidos pela metade nem arredondados. Regra de leitura: espaços nas pontas são ignorados e só dígitos ASCII são aceitos (zeros à esquerda valem: "07" = 7). O texto só é convertido em número depois de passar por essa regra (hoje `Number("1e1")` = 10, `Number("0x1")` = 1 e `Number("1,5")` = `NaN`, que o `JSON.stringify` do envio transforma em `null`, apagando a idade em silêncio).
- [ ] AC5. Teste unitário do parser que **falha antes e passa depois**, por campo (anos e meses), cobrindo os casos dos AC2 a AC4. Como o parser não existe antes, a evidência "antes" é a mesma bateria rodada contra a leitura atual (`raw ? Number(raw) : null`, `PacienteForm.tsx:100-101`), mostrando quais casos ela aceita ou zera indevidamente; o resultado (casos que falham antes, todos passando depois) fica registrado na story.
- [ ] AC6. Os campos `idade_anos` e `idade_meses` passam a `type="text"` com `inputMode="numeric"`, sem `min`, `max` e `step`, com `aria-invalid` e `aria-describedby` apontando para o erro (`role="alert"`), como o peso (`PacienteForm.tsx:303-323`). O envio com idade inválida é bloqueado **antes** de travar o envio (`submitInFlightRef`, `:89-91`) e o foco vai ao primeiro campo inválido na ordem da tela (anos, meses, peso); com mais de um campo inválido, todos mostram o seu erro. O erro some quando o campo é editado, como no peso (`:313`).
- [ ] AC7. Guardrail: teste em `web/tests/unit/` (no estilo de `paciente-form-peso.test.ts` e de `web/tests/unit/guardrails/field-e-graficos.test.ts:146-148`) que falha se `idade_anos` ou `idade_meses` voltarem a `type="number"` ou a `Number(` no `PacienteForm.tsx`, e que cobre a ligação do envio (parser chamado no `handleSubmit`, payload montado pelo resultado do leitor, `aria-invalid` presente), não só a existência do parser.
- [ ] AC8a. **Spec E2E escrito, no lugar que o CI executa.** O caso entra em `web/tests/e2e/lab-crud.spec.ts`, no teste que já cadastra o paciente (`:60-70`): antes do cadastro válido, digita tecla a tecla `pressSequentially("1,5")` em "Idade (anos)" e, num segundo passo, em "Idade (meses)"; confere que o campo mantém "1,5", que o erro do campo aparece, que a URL continua em `/lab/pacientes/novo` e que **nenhum** `POST /api/pets` saiu (contado por `page.on('request')` ou `page.route`). Depois corrige para "7" anos (como já faz em `:64`) e confere, na página do paciente, que a idade exibida é 7 anos. Não criar spec novo: os ciclos `scripts/e2e-lab-crud-cycle.mjs:247` (local e hospedado) só executam `lab-crud.spec.ts`, então um arquivo novo no grupo `authenticated-local` de `web/tests/e2e-groups.json` nunca rodaria no CI. `lab-crud.spec.ts` já está nos grupos `authenticated-local` e `authenticated-remote`.
- [ ] AC8b. **Prova em navegador real agora, por caminho alternativo honesto.** O `PacienteForm.tsx` real (arquivo do repositório sem alteração; registrar o `git hash-object` dele) é montado numa página temporária **fora do repositório** (no diretório temporário da sessão), aberta no Google Chrome do ambiente. Só podem ser substituídos `next/navigation`, `next/link` e a rede (interceptar `POST /api/pets` e registrar o corpo enviado); listar os substitutos na story. Digitar tecla a tecla "1,5" em anos e em meses e registrar, **antes** (componente do commit anterior à correção) e **depois**: o valor que fica no campo, se o erro aparece, e o corpo do `POST` (ou a ausência dele). Também "7" em anos, que deve gerar `POST` com `idade_anos: 7`. Registrar a limitação por escrito: sem sessão, sem banco e sem `/lab` real, ou seja, não substitui o AC8c. Markup isolado (só o `<input>`) **não** atende este AC, porque não exercita o `handleSubmit`.
- [ ] AC8c [Dono, A-09]. Rodar o AC8a no job **"E2E Authenticated (local)"** do CI (`.github/workflows/ci.yml:428-429`), dormente até o dono definir `E2E_AUTH_LOCAL_ENABLED=true` (runbook `docs/runbooks/iter-004-ativacao-ci-staging.md`). **Não bloqueia o Done** (precedente: AC7 da LAB-FIX-001); fica como pendência nomeada até a A-09. Nenhum agente marca este item sem a execução real no CI.
- [ ] AC9. Gate de saída: `npm run lint`, `npm run typecheck` e `npm test` verdes (na raiz).

## Definição de pronto

AC1 a AC7, AC8a, AC8b e AC9 marcados com evidência na story; AC8c pode ficar aberto como pendência do dono. "Coberto" sem execução real não conta.

## Dependências

- Nenhuma story bloqueante. Reaproveita o padrão entregue na LAB-FIX-001 (Done).
- AC8c depende da A-09 (`docs/plano-conclusao-2026-12.md`, dono): ativação do E2E autenticado no CI.
- Ambiente: Google Chrome disponível (`/usr/bin/google-chrome`); sem Docker, portanto sem Supabase local.

## Tarefas

1. Confirmar o escopo com `grep -rn "idade_" web/src` (Dev Notes) — AC6.
2. Escrever a bateria do parser e rodá-la contra a leitura atual (evidência "antes") — AC5.
3. Implementar `readIdadeAnos` / `readIdadeMeses` em `paciente-form.ts` — AC1 a AC4.
4. Ligar no `PacienteForm.tsx` (campos, erro por campo, bloqueio e foco) — AC6.
5. Guardrail de fonte e de ligação — AC7.
6. Caso E2E em `lab-crud.spec.ts` — AC8a.
7. Prova no Chrome fora do repositório, antes e depois — AC8b.
8. Gates e registro na story — AC9.

## Riscos

- **Bloqueio só pelo parser:** com `noValidate` no `<form>` e sem `min/max/step`, o `form.reportValidity()` (`:72`) deixa de pegar a idade; se o parser não for chamado, "1,5" vira `NaN` e é enviado como `null` (perda silenciosa). Mitigação: AC4, AC6 e AC7.
- **Ordem no `handleSubmit`:** validar a idade depois de `submitInFlightRef.current = true` trava o botão sem envio. Mitigação: AC6.
- **Prova em navegador incompleta** até a A-09 (sem sessão e sem banco aqui). Mitigação: AC8b com limitação escrita e AC8c nomeado.

## Fora de escopo

- Calculadoras contidas (Dieta Renal, Fluidoterapia, Reposição legado): corrigir junto da homologação clínica.
- E2E da IRA com sessão.
- Qualquer mudança em produção, banco, API ou migration.
- Idade fracionada ("1,5 ano"): não é aceita nem convertida.
- Peso (já fechado na LAB-FIX-001).
- Mensagem genérica da API para idade inválida ("Idade em anos invalido", `api-validation.ts:221`): com o bloqueio no formulário, ela só aparece para cliente que chame a API direto. Melhorar o texto é outra story, se o dono quiser.
- Exibição da idade em `web/src/app/lab/tutores/[id]/page.tsx:200` (`pet.idade_anos ?` esconde 0 ano, ignora os meses e escreve "1 anos"): defeito de exibição, sem gravação errada. Encaminhado ao backlog como B-11 de `docs/plano-conclusao-2026-12.md`.

## Dev Notes (conferido no código, 2026-12-05)

- Não há formulário de **edição** de paciente: `PacienteForm` só cria (`POST /api/pets`, `:109`), e o único outro `PATCH` de pet na UI (`web/src/app/lab/tutores/[id]/TutorPetActions.tsx:173`) envia só `status_paciente`. As páginas `pacientes/[petId]/page.tsx` e `tutores/[id]/page.tsx` apenas exibem a idade. Portanto o escopo é um único formulário. **A confirmar pelo @dev** com `grep` por `idade_` em `web/src` antes de começar (conferido pelo @po em 2026-12-05: só `PacienteForm.tsx` grava idade pela UI).
- Padrão a reaproveitar: `web/src/lib/forms/paciente-form.ts` (`readPesoPaciente`), `web/src/lib/forms/decimal-input.ts`, teste `web/tests/unit/paciente-form-peso.test.ts`. O leitor de inteiro deve ser estrito (por exemplo `^\d+$` sobre o texto aparado, sem flag `u`), sem passar por `readDecimalInput`, que aceita vírgula e ponto.
- Mensagens: seguir o estilo das do peso (`PESO_PACIENTE_MENSAGENS`), uma por campo, dizendo que é número inteiro e a faixa. O texto exato fica com o @dev.
- Atenção: `PacienteForm.tsx:72` chama `form.reportValidity()` e o `<form>` tem `noValidate`; ao tirar `min/max/step` o bloqueio passa a vir só do parser. Incluir a idade na mesma lógica de foco e toast do peso (`:81-88`), antes da trava de envio (`:89-91`).
- Mutações a tentar (lição do TEST-LF-01 da LAB-FIX-001): o teste de código-fonte deve cobrir a ligação do envio (parser chamado no `handleSubmit`, payload montado pelo leitor, `aria-invalid`), não só a existência do parser.
- `lab-crud.spec.ts:64` já usa `fill('7')` em "Idade (anos)"; continua válido com `type="text"`.

## File List

- `web/src/lib/forms/paciente-form.ts`
- `web/src/app/lab/pacientes/novo/PacienteForm.tsx`
- `web/tests/unit/paciente-form-idade.test.ts` (novo)
- `web/tests/e2e/lab-crud.spec.ts`
- `docs/STATUS.md` (CLIN-009: remover a pendência da idade; feito pelo orquestrador)

## Decisões do @po (validação de 2026-12-05)

1. **AC8:** dividido em AC8a (spec no `lab-crud.spec.ts`, o único arquivo que os ciclos do CI executam), AC8b (prova agora no Chrome com o componente real fora do repositório, antes e depois, com limitação escrita) e AC8c (execução no job "E2E Authenticated (local)", pendência do dono pela A-09, não bloqueia o Done). A recomendação do orquestrador foi aceita, com um ajuste: incluir o spec só no grupo `authenticated-local` não bastaria, porque `scripts/e2e-lab-crud-cycle.mjs:247` roda apenas `lab-crud.spec.ts`.
2. **Mensagem genérica da API:** fora de escopo. Não vira item de backlog por ora; só se o dono pedir.
3. **`tutores/[id]/page.tsx:200`:** fora de escopo; vira o item de backlog B-11 (exibição da idade na ficha do tutor).
4. **Filhote (0 anos com meses):** continua válido; registrado em "Comportamento esperado".

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-05 | 0.1 | Rascunho criado a partir do CLIN-009 (restante: idade do `PacienteForm`). Status: Draft | @sm (River) |
| 2026-12-05 | 0.2.0 | Validated GO (7,5/10) — Status: Draft → Ready. Ajustes do @po: AC8 dividido em AC8a/AC8b/AC8c (spec no `lab-crud.spec.ts`, prova no Chrome com o componente real, CI como pendência do dono); AC4 com "+1", "0x1", espaços e zeros à esquerda, e o risco do `NaN` virar `null`; AC5 com a evidência "antes" definida; AC6 com ordem do bloqueio, foco e erros múltiplos; AC7 cobrindo a ligação; seções de valor, estimativa, dependências, tarefas, riscos e definição de pronto; decisões nas 4 dúvidas | @po (Pax) |
