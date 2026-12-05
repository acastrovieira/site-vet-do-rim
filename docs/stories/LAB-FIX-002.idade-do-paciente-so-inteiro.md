# LAB-FIX-002 — Idade do paciente: só número inteiro, sem a vírgula virar dezena

**Status:** Done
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

- [x] AC1. Existe um parser puro `readIdadeAnos` e `readIdadeMeses` (ou equivalente) em `web/src/lib/forms/paciente-form.ts`, que reaproveita o padrão da LAB-FIX-001 (retorno `empty` / `invalid` com mensagem / `value`), sem criar novo módulo de formulário.
- [x] AC2. Anos: "0" e "40" são aceitos; "41" é recusado; em branco (ou só espaços) devolve `empty`.
- [x] AC3. Meses: "0" e "11" são aceitos; "12" é recusado; em branco (ou só espaços) devolve `empty`.
- [x] AC4. Nos dois campos, "1,5", "1.5", "2 anos", "-1", "+1", "1e1" e "0x1" são recusados com mensagem no campo, nunca lidos pela metade nem arredondados. Regra de leitura: espaços nas pontas são ignorados e só dígitos ASCII são aceitos (zeros à esquerda valem: "07" = 7). O texto só é convertido em número depois de passar por essa regra (hoje `Number("1e1")` = 10, `Number("0x1")` = 1 e `Number("1,5")` = `NaN`, que o `JSON.stringify` do envio transforma em `null`, apagando a idade em silêncio).
- [x] AC5. Teste unitário do parser que **falha antes e passa depois**, por campo (anos e meses), cobrindo os casos dos AC2 a AC4. Como o parser não existe antes, a evidência "antes" é a mesma bateria rodada contra a leitura atual (`raw ? Number(raw) : null`, `PacienteForm.tsx:100-101`), mostrando quais casos ela aceita ou zera indevidamente; o resultado (casos que falham antes, todos passando depois) fica registrado na story.
- [x] AC6. Os campos `idade_anos` e `idade_meses` passam a `type="text"` com `inputMode="numeric"`, sem `min`, `max` e `step`, com `aria-invalid` e `aria-describedby` apontando para o erro (`role="alert"`), como o peso (`PacienteForm.tsx:303-323`). O envio com idade inválida é bloqueado **antes** de travar o envio (`submitInFlightRef`, `:89-91`) e o foco vai ao primeiro campo inválido na ordem da tela (anos, meses, peso); com mais de um campo inválido, todos mostram o seu erro. O erro some quando o campo é editado, como no peso (`:313`).
- [x] AC7. Guardrail: teste em `web/tests/unit/` (no estilo de `paciente-form-peso.test.ts` e de `web/tests/unit/guardrails/field-e-graficos.test.ts:146-148`) que falha se `idade_anos` ou `idade_meses` voltarem a `type="number"` ou a `Number(` no `PacienteForm.tsx`, e que cobre a ligação do envio (parser chamado no `handleSubmit`, payload montado pelo resultado do leitor, `aria-invalid` presente), não só a existência do parser.
- [x] AC8a. **Spec E2E escrito, no lugar que o CI executa.** O caso entra em `web/tests/e2e/lab-crud.spec.ts`, no teste que já cadastra o paciente (`:60-70`): antes do cadastro válido, digita tecla a tecla `pressSequentially("1,5")` em "Idade (anos)" e, num segundo passo, em "Idade (meses)"; confere que o campo mantém "1,5", que o erro do campo aparece, que a URL continua em `/lab/pacientes/novo` e que **nenhum** `POST /api/pets` saiu (contado por `page.on('request')` ou `page.route`). Depois corrige para "7" anos (como já faz em `:64`) e confere, na página do paciente, que a idade exibida é 7 anos. Não criar spec novo: os ciclos `scripts/e2e-lab-crud-cycle.mjs:247` (local e hospedado) só executam `lab-crud.spec.ts`, então um arquivo novo no grupo `authenticated-local` de `web/tests/e2e-groups.json` nunca rodaria no CI. `lab-crud.spec.ts` já está nos grupos `authenticated-local` e `authenticated-remote`.
- [x] AC8b. **Prova em navegador real agora, por caminho alternativo honesto.** O `PacienteForm.tsx` real (arquivo do repositório sem alteração; registrar o `git hash-object` dele) é montado numa página temporária **fora do repositório** (no diretório temporário da sessão), aberta no Google Chrome do ambiente. Só podem ser substituídos `next/navigation`, `next/link` e a rede (interceptar `POST /api/pets` e registrar o corpo enviado); listar os substitutos na story. Digitar tecla a tecla "1,5" em anos e em meses e registrar, **antes** (componente do commit anterior à correção) e **depois**: o valor que fica no campo, se o erro aparece, e o corpo do `POST` (ou a ausência dele). Também "7" em anos, que deve gerar `POST` com `idade_anos: 7`. Registrar a limitação por escrito: sem sessão, sem banco e sem `/lab` real, ou seja, não substitui o AC8c. Markup isolado (só o `<input>`) **não** atende este AC, porque não exercita o `handleSubmit`.
- [ ] AC8c [Dono, A-09]. Rodar o AC8a no job **"E2E Authenticated (local)"** do CI (`.github/workflows/ci.yml:428-429`), dormente até o dono definir `E2E_AUTH_LOCAL_ENABLED=true` (runbook `docs/runbooks/iter-004-ativacao-ci-staging.md`). **Não bloqueia o Done** (precedente: AC7 da LAB-FIX-001); fica como pendência nomeada até a A-09. Nenhum agente marca este item sem a execução real no CI.
- [x] AC9. Gate de saída: `npm run lint`, `npm run typecheck` e `npm test` verdes (na raiz).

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
- `docs/stories/LAB-FIX-002.idade-do-paciente-so-inteiro.md` (checkboxes, File List, Dev Agent Record, Change Log)
- `docs/STATUS.md` (CLIN-009: remover a pendência da idade; feito pelo orquestrador)
- Correções dos achados do gate (0.3.2): `web/src/lib/forms/paciente-form.ts`, `web/tests/unit/paciente-form-idade.test.ts` e `web/tests/e2e/lab-crud.spec.ts` (o `PacienteForm.tsx` não mudou)

## Decisões do @po (validação de 2026-12-05)

1. **AC8:** dividido em AC8a (spec no `lab-crud.spec.ts`, o único arquivo que os ciclos do CI executam), AC8b (prova agora no Chrome com o componente real fora do repositório, antes e depois, com limitação escrita) e AC8c (execução no job "E2E Authenticated (local)", pendência do dono pela A-09, não bloqueia o Done). A recomendação do orquestrador foi aceita, com um ajuste: incluir o spec só no grupo `authenticated-local` não bastaria, porque `scripts/e2e-lab-crud-cycle.mjs:247` roda apenas `lab-crud.spec.ts`.
2. **Mensagem genérica da API:** fora de escopo. Não vira item de backlog por ora; só se o dono pedir.
3. **`tutores/[id]/page.tsx:200`:** fora de escopo; vira o item de backlog B-11 (exibição da idade na ficha do tutor).
4. **Filhote (0 anos com meses):** continua válido; registrado em "Comportamento esperado".

## Dev Agent Record

**Agente:** @dev (Dex) · **Data:** 2026-12-05 · **Modo:** YOLO, TDD (teste antes do código)

### Escopo conferido (Tarefa 1)

`grep -rn "idade_" web/src` fora de `app/api`: só `PacienteForm.tsx` grava idade pela UI; `pacientes/[petId]/page.tsx` e `tutores/[id]/page.tsx` apenas exibem; `database.generated.ts` são tipos. Confirma a Dev Note do @po.

### Evidência por AC

- **AC1.** `readIdadeAnos` e `readIdadeMeses` em `web/src/lib/forms/paciente-form.ts`, mesmo retorno do peso (`empty` / `invalid` com mensagem / `value`; `IdadePaciente = PesoPaciente`). Leitura estrita: `trim()` e `^\d+$` (sem flag `u`), conversão só depois, faixa e `Number.isSafeInteger`. Para a ligação, `juntarDadosFisicosPaciente` (no mesmo módulo) junta as três leituras na ordem da tela (`CAMPOS_DADOS_FISICOS`: anos, meses, peso) e devolve os valores do payload ou todos os erros e o primeiro campo inválido. Mensagens em `IDADE_PACIENTE_MENSAGENS`.
- **AC2 a AC4.** Bateria em `web/tests/unit/paciente-form-idade.test.ts` (testes 1 e 2): "0", "07" = 7, " 7 " = 7, branco, só espaços, `null` e `undefined` = vazio; "1,5", "1.5", "2 anos", "-1", "+1", "1e1", "0x1" e "１" (dígito de largura total) recusados com a mensagem do campo; anos: "40" aceito, "41" e "0041" recusados; meses: "11" aceito, "12" e "15" recusados.
- **AC5 (antes e depois).** Antes do parser existir, o arquivo de teste foi rodado contra um substituto temporário que reproduz a leitura antiga (`raw ? Number(raw) : null`), desfeito em seguida: `node --test tests/unit/paciente-form-idade.test.ts` = **2 pass, 5 fail** (anos, meses, bloqueio do envio e os dois guardrails falharam; passaram só o teste "antes" e o de valores válidos). Depois da correção: **7/7**. A comparação fica no próprio arquivo (teste 3, "antes (AC5)"), que roda a mesma bateria contra a leitura antiga mais o `JSON.stringify` do envio e fixa o que ela erra, **11 casos por campo**: anos `"   " -> 0`, `"1,5" -> null`, `"1.5" -> 1.5`, `"2 anos" -> null`, `"-1" -> -1`, `"+1" -> 1`, `"1e1" -> 10`, `"0x1" -> 1`, `"１" -> null`, `"41" -> 41`, `"0041" -> 41`; meses, os mesmos nove primeiros e `"12" -> 12`, `"15" -> 15`. Observação: no navegador, o `type="number"` com `min/max` e o `reportValidity()` antigos ainda pegavam parte disso ("-1", "41", meses "15"); o "1,5" em anos, não (ver AC8b).
- **AC6.** `PacienteForm.tsx`: `idade_anos` e `idade_meses` com `type="text"`, `inputMode="numeric"`, `autoComplete="off"`, sem `min`, `max`, `step` nem `maxLength` (cortar "0041" em "004" leria 4), `aria-invalid`, `aria-describedby="{campo}-erro"` e `<p id="{campo}-erro" role="alert">`. Um estado `erros` por campo (o peso passou a usar o mesmo estado, mesmo markup de antes); `onChange` limpa só o erro do campo editado. No `handleSubmit`, a leitura vem antes de `submitInFlightRef.current = true`; inválido: mostra todos os erros, foca o primeiro (anos, meses, peso), toast "Revise a idade" ou "Revise o peso" e `return`. O payload recebe `...fisicos.valores`; o arquivo não tem mais `Number(`.
- **AC7.** Testes 6 e 7 do mesmo arquivo: campos de texto numérico sem `type="number"`, `min/max/step/maxLength`, com `aria-invalid`, `aria-describedby` e `role="alert"`; nenhum `Number(` no formulário; no `handleSubmit`, `readIdadeAnos(fd.get('idade_anos')...)`, `readIdadeMeses(fd.get('idade_meses')...)` e `readPesoPaciente(fd.get('peso_atual')...)` entram em `juntarDadosFisicosPaciente`, o bloqueio (`setErros`, foco no `primeiroInvalido`, `return`) vem antes da trava e o payload sai de `...fisicos.valores`. **Mutações** aplicadas uma a uma ao formulário (e desfeitas): payload volta a `Number(...)`, payload sem o spread, anos lido pelo leitor de meses, bloqueio sem `return`, `type="number"` em anos, sem `aria-invalid` em meses, `min` em meses, sem foco: **8 de 8 derrubam o teste**. O teste do peso (`paciente-form-peso.test.ts`) continua verde sem alteração.
- **AC8a (escrito, NÃO executado).** Em `web/tests/e2e/lab-crud.spec.ts`, no teste que cadastra o paciente, antes do envio válido: `pressSequentially('1,5')` em "Idade (anos)" e, num segundo passo, em "Idade (meses)" (o outro campo limpo); confere valor "1,5", erro do campo (`#{campo}-erro` com `role="alert"`; o toast repete o texto, por isso o erro é localizado pelo id), `aria-invalid`, `aria-describedby`, foco, URL em `/lab/pacientes/novo` e zero `POST /api/pets` (contado por `page.on('request')`). Depois "7" anos, e na ficha do paciente `getByText('7 anos', { exact: true })`. `npx playwright test --list tests/e2e/lab-crud.spec.ts` lista o teste. **Não rodou aqui**: exige sessão Supabase e banco (sem Docker). A mesma sequência de passos e asserções foi reproduzida no Chrome sobre o componente real (AC8b), sem sessão, e passou.
- **AC8b (Chrome real, antes e depois).** Google Chrome 158.0.8127.88 (`/usr/bin/google-chrome`, canal `chrome`, Playwright do `web/`, headless). Página temporária fora do repositório (diretório temporário da sessão), empacotada com `bun build`. **Substitutos:** `next/navigation` (`useRouter` que só registra `push`/`refresh`), `next/link` (`<a>` simples) e a rede (`page.route`: `POST /api/pets` registrado e respondido com `{ ok: true, id }`; HTML e JS servidos do disco). Todo o resto é o código real: `PacienteForm.tsx`, `ToastProvider`, `client-mutation`, `paciente-form.ts`, React. Tutor e paciente sintéticos.
  - **Antes:** `PacienteForm.tsx` do commit `5587333` (blob `bb719c67bb71528f22a83c1af8d040b94d1a9b20`), com o `src` daquele commit extraído por `git archive`.
  - **Depois:** o arquivo do repositório, sem alteração (blob `8608e80a9a63ee1afe7502cd0091f98041596640`, igual antes e depois da prova e igual ao `HEAD`).

  | Cenário (tecla a tecla) | Antes: campo / erro / POST | Depois: campo / erro / POST |
  |---|---|---|
  | anos "1,5" | "15" / nenhum / **POST com `idade_anos: 15`** ("Paciente salvo!") | "1,5" / "Idade em anos: use só número inteiro, de 0 a 40. Para 1 ano e meio, informe 1 ano e 6 meses." no campo, `aria-invalid="true"`, foco / **nenhum POST** |
  | meses "1,5" | "15" / só o toast genérico "Revise os campos" e a validação nativa ("Value must be less than or equal to 11."), sem erro no campo / nenhum POST | "1,5" / "Idade em meses: use só número inteiro, de 0 a 11." no campo, `aria-invalid="true"`, foco / **nenhum POST** |
  | anos "7" | "7" / nenhum / POST com `idade_anos: 7` | "7" / nenhum / POST com `idade_anos: 7` |

  Também no "depois": anos e meses "1,5" juntos mostram os dois erros, foco em anos, nenhum POST; a sequência do AC8a (anos, depois meses, depois "7") passou com as mesmas asserções do spec e gerou um único POST, com `idade_anos: 7`, `idade_meses: null`. **Limitação:** sem sessão, sem banco, sem o `/lab` real, sem `proxy.ts` e sem a API real; não substitui o AC8c.
- **AC8c.** Não marcado: depende do job "E2E Authenticated (local)" ativado pelo dono (A-09).
- **AC9.** Na raiz: `npm run lint` sem erro, `npm run typecheck` sem erro (exit 0), `npm test` **927/927** (88 arquivos) com piso de cobertura. `npm run check:audit` (em `web/`): runtime PASS (0 vulnerabilidades), árvore completa PASS (0 não permitidas); nenhum aviso novo.

### Decisões

- `[AUTO-DECISION]` Como provar a ligação do envio sem DOM nos testes unitários → função pura `juntarDadosFisicosPaciente` no mesmo módulo (AC1: "sem criar novo módulo"), recebendo as leituras já feitas, para que o `handleSubmit` chame `readIdadeAnos`, `readIdadeMeses` e `readPesoPaciente` explicitamente (o guardrail do peso da LAB-FIX-001 exige `readPesoPaciente(fd.get('peso_atual')` no fonte e não foi tocado).
- `[AUTO-DECISION]` Erros do peso e da idade num estado único por campo (o peso mantém id, texto de ajuda e mensagens) → necessário para "com mais de um campo inválido, todos mostram o seu erro" (AC6).
- `[AUTO-DECISION]` Mensagem de anos sugere "1 ano e 6 meses" → orientação ao usuário, sem converter nada (o "1,5" continua recusado).
- `[AUTO-DECISION]` Sem `maxLength` nos campos de idade → o corte do navegador leria a entrada pela metade ("0041" vira "004" = 4), contra o AC4.

### Não executado

- AC8a no navegador com sessão e banco (sem Docker/Supabase local); fica para o AC8c.
- AC8c (dono, A-09).

### Commits

`1f6ee14` (fix: parser, formulário e testes), `0ce59c0` (test: caso E2E no `lab-crud.spec.ts`), `4bd7ff4` (fix: sem `maxLength` na idade), mais o commit desta atualização da story.

## QA Results

### Review Date: 2026-12-05

### Reviewed By: Quinn (@qa), `*qa-gate`, iteração 1

**Escopo:** `git diff 5587333..abb9364` (5 arquivos, os da File List; sem migration, API ou `docs/STATUS.md`). Lidos também, sem diff, `lab/pacientes/[petId]/page.tsx` e `components/ui/Toast.tsx`.

**Gates reexecutados pelo @qa:** `npm run lint` exit 0; `npm run typecheck` exit 0; `npm test` **927/927** (0 fail, 0 skipped), piso OK; `npm run check:audit` (em `web/`) PASS/PASS.

**Antes e depois por campo** (git worktree descartável, restaurado a cada passo): teste novo 7/7 no HEAD; com `readIdadeAnos` na leitura antiga, 2 falhas (anos e envio); com `readIdadeMeses` na leitura antiga, 2 falhas (meses e envio); com o `PacienteForm.tsx` da base, 2 falhas (os guardrails).

**Mutações do @qa:** 14, 11 mortas. Sobrevivem: idade sobrescrita no payload depois do spread com `+` ou `parseInt` (M5, M6) e o `onChange` que limpa o erro removido (M10).

**Chrome real** (158.0.8127.88, harness próprio fora do repo, `PacienteForm.tsx` do HEAD com blob `8608e80…`, igual ao `HEAD`; antes com blob `bb719c6…` de `5587333`; substituídos só `next/navigation`, `next/link` e a rede). Depois: anos "1,5" e meses "1,5" ficam no campo com erro, `aria-invalid`, `aria-describedby` válido, `role="alert"`, foco e nenhum POST; "7" gera `idade_anos: 7`; branco gera `null`; 0 anos + 6 meses vale; "41", meses "12" e "0041" recusados; dois inválidos mostram os dois erros com foco em anos; peso "4,5" grava 4.5 (sem regressão da LAB-FIX-001). Antes: anos "1,5" vira "15" e é enviado como 15. A sequência do AC8a passou no componente real. Limitação: sem sessão, banco ou `/lab` real.

**Desvios do @dev:** os cinco aceitos (detalhe no gate). O texto "Para 1 ano e meio, informe 1 ano e 6 meses" é só orientação: "1,5" continua recusado.

**Achados** (detalhe no gate):
- TEST-LF2-01 (medium, tests, **pré-existente**): `lab-crud.spec.ts:129` espera "13.1 kg", mas a ficha mostra "13,1 kg" desde a LAB-FIX-001. O spec quebra ali, antes do "7 anos". Não bloqueia esta story; precisa de correção (uma linha, @dev) antes da A-09.
- TEST-LF2-02 (low): guardrail não pega idade sobrescrita no payload com `+`/`parseInt`.
- TEST-LF2-03 (low): limpeza do erro ao editar sem teste.
- REQ-LF2-04 (low): a dica de "1 ano e meio" aparece também para erro de faixa.

**Não executado:** E2E com sessão e banco (AC8c, dono); CodeRabbit (só WSL); leitor de tela e celular reais.

### Gate Status

Gate: CONCERNS → docs/qa/gates/LAB-FIX-002-idade-do-paciente-so-inteiro.yml

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-05 | 0.1 | Rascunho criado a partir do CLIN-009 (restante: idade do `PacienteForm`). Status: Draft | @sm (River) |
| 2026-12-05 | 0.2.0 | Validated GO (7,5/10) — Status: Draft → Ready. Ajustes do @po: AC8 dividido em AC8a/AC8b/AC8c (spec no `lab-crud.spec.ts`, prova no Chrome com o componente real, CI como pendência do dono); AC4 com "+1", "0x1", espaços e zeros à esquerda, e o risco do `NaN` virar `null`; AC5 com a evidência "antes" definida; AC6 com ordem do bloqueio, foco e erros múltiplos; AC7 cobrindo a ligação; seções de valor, estimativa, dependências, tarefas, riscos e definição de pronto; decisões nas 4 dúvidas | @po (Pax) |
| 2026-12-05 | 0.3.0 | Implementação (TDD): `readIdadeAnos`/`readIdadeMeses` e `juntarDadosFisicosPaciente`, campos de idade em texto numérico com erro por campo, bloqueio antes da trava e foco no primeiro inválido; teste unitário com evidência antes/depois e guardrail de ligação (8/8 mutações mortas); caso E2E no `lab-crud.spec.ts` (escrito, não executado); prova no Chrome antes/depois com o componente real. AC1 a AC7, AC8a (escrito), AC8b e AC9 marcados; AC8c aberto (dono). 927/927. Status: Ready → Ready for Review | @dev (Dex) |
| 2026-12-05 | 0.3.1 | QA Gate CONCERNS — Status: Ready for Review → Done (equivale a InReview → Done). 927/927, check:audit PASS, antes/depois por campo, Chrome real refeito pelo @qa. Achados: TEST-LF2-01 (medium, pré-existente: "13.1 kg" no `lab-crud.spec.ts:129`) e 3 low. AC8c continua com o dono | @qa (Quinn) |
| 2026-12-05 | 0.3.2 | Achados do gate corrigidos, sem mudar AC, escopo nem Status: TEST-LF2-01 (`lab-crud.spec.ts` espera "13,1 kg"; varredura dos specs autenticados sem outra asserção de peso com ponto na tela), TEST-LF2-02 (guardrail recusa idade e peso escritos à mão no payload e `parseInt`/`parseFloat`; 4 mutações antes vivas, agora mortas), TEST-LF2-03 (guardrail do `onChange` que limpa só o erro do campo; 4 mutações antes vivas, agora mortas), REQ-LF2-04 (dica do meio ano só com vírgula ou ponto; "41" e "-1" mostram só a regra; conferido no Chrome com o componente real). 929/929. E2E autenticado não executado (sem Docker) | @dev (Dex) |
