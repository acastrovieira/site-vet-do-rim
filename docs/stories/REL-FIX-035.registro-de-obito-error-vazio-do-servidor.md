# REL-FIX-035 — Registro de óbito do paciente: `error` vazio ou em branco do servidor não vira aviso mudo nem caixa em branco (B-84)

**Status:** Done (2026-12-07; mesclada pelo PR #99, merge `78ca212`; gate do `@qa` PASS na iteração 1; CI do PR: run `47941085583` (`pull_request`, cabeça `2f5b73f`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1823 testes, `src/lib/**` 94.80%, 94.24% e 94.79% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** correção de borda em tela (SDC), uma linha de código de aplicação mais um teste novo · **Data:** 2026-12-07
**Origem:** item **B-84** de `docs/plano-conclusao-2026-12.md:137`, que nasceu da **D7** da `REL-FIX-033` (`docs/stories/REL-FIX-033.error-vazio-do-servidor-no-lancamento-manual-e-na-reserva-do-envio-de-laudo.md`, Done) e do `closure_proposals.b_84` do gate `docs/qa/gates/REL-FIX-033-error-vazio-do-servidor-no-lancamento-manual-e-na-reserva-do-envio-de-laudo.yml`.
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** **0,15 d** (D3 do `@po`: prova por AST; o plano dizia 0,1 d). Sem banco, sem migration, sem rota, sem E2E novo, **sem texto novo para quem atende**.
**Dependência:** B-73 (`REL-FIX-033`, Done, mesclada; o módulo `web/src/lib/lab/server-error-text.ts` já está em `main`). Árvore do levantamento: `main` em `256e53e`, worktree `local/b84`.
**Como foi conferido:** tudo abaixo por **leitura** nesta árvore, mais **execução** de scripts avulsos fora da árvore (`/tmp/claude-0/s/933048846366/scratchpad/sm-b84/`: `hoje.mts`, `ac.mts`, `mutantes.py`; saídas `hoje.out` e `mutantes.out`) que chamam as funções reais `requestJsonMutation`, `withUsableServerError` e `getMutationErrorCopy` sem editá-las, e um **rascunho** do desenho numa **cópia** da árvore (`.../sm-b84/arvore`, descartável, não é o do `@dev`). **Não foram rodados:** `npm test` inteiro, `npm run lint` inteiro, navegador, pgTAP, CI.

## Problema

### Em linguagem simples

Na ficha do tutor, cada paciente tem o botão "Registrar óbito". A pessoa preenche o modal e confirma; o sistema pergunta ao servidor e mostra o resultado num aviso (um "toast") no canto da tela, com um título e, embaixo, uma frase de explicação. Quando o servidor recusa, ele devolve um texto de explicação, e a tela o usa. Se o servidor recusar **sem texto** (o campo vem vazio) ou com um texto **só de espaços**, a tela se comporta mal de três jeitos:

- **Conflito** (o paciente foi alterado por outra operação; o servidor responde "conflito de estado"): o aviso aparece com o título "Situação do paciente alterada" e **sem frase nenhuma** (texto vazio) ou com uma **linha em branco** (só espaços). O certo é a frase "Outra operação modificou este paciente. Atualize a tela antes de agir novamente.", que o código já tem para o caso de o servidor não mandar texto.
- **Recusa comum** com só espaços: o aviso aparece com o título "Não foi possível registrar o óbito" e uma **linha em branco** embaixo. O certo é cair nos avisos gerais que a tela já usa quando não há texto do servidor.
- **Recusa comum** com texto vazio (`''`): já funciona (cai nos avisos gerais). Não é defeito.

**Nenhuma rota emite isso hoje** (conferido abaixo): o efeito prático hoje é nenhum. Esta story fecha uma borda, para que uma rota futura, um proxy ou uma regressão não deixem o aviso mudo ou em branco numa ação sobre registro clínico. Nenhum texto que a pessoa lê hoje muda.

### No código (conferido por leitura em `256e53e`)

`web/src/app/lab/tutores/[id]/TutorPetActions.tsx`, função `handleRegistrarObito` (`:95-154`):

```
:103  const result = await requestJsonMutation(`/api/pets/${pet.id}/obito`, {...}, { method: 'POST' })
:114  if (!result.ok || !result.id) {
:115    if (isMutationOutcomeAmbiguous(result) || result.code === 'STATE_CONFLICT') { ... setRequiresVerification(true); router.refresh() }
:120    const copy = result.code === 'STATE_CONFLICT'
:121      ? { title: 'Situação do paciente alterada',
:123          message: result.error ?? 'Outra operação modificou este paciente. Atualize a tela antes de agir novamente.' }
:125      : result.error
:126        ? { title: 'Não foi possível registrar o óbito',
:128            message: result.error }
:130        : getMutationErrorCopy(result, 'paciente')
:131    toast({ type: 'error', ...copy })
```

- `result.error` vem de `web/src/lib/client-mutation.ts:66`: `error: typeof data.error === 'string' ? data.error : undefined`. O `typeof` manda `null`, número, objeto e lista para `undefined`, mas **aceita `''` e só espaços**.
- **Conflito, `''`:** `'' ?? reserva` é `''` (o `??` só troca `null` e `undefined`), então `message: ''`. O `Toast` só desenha a linha de mensagem se `toast.message` for verdadeiro (`web/src/components/ui/Toast.tsx:134`: `{toast.message && (`); `''` é falso, logo o aviso sai **só com o título**. Com espaços, a linha é desenhada **em branco**.
- **Recusa comum, `''`:** `result.error ?` (`:125`) é falso, vai para `getMutationErrorCopy` (`client-mutation.ts:109-153`). **Já correto.**
- **Recusa comum, só espaços:** `result.error ?` é verdadeiro (texto não vazio), vira `message: '   '`. **Defeito.**
- O ramo de efeito colateral (`:115-119`, `setRequiresVerification(true)` e `router.refresh()`) lê só `code` e `status` (via `isMutationOutcomeAmbiguous`, `client-mutation.ts:100-107`); **não depende de `error` e não muda**.

**Nenhuma rota emite `error` vazio hoje** (por leitura; produção não consultada): `web/src/app/api/pets/[id]/obito/route.ts` usa literais com texto em `:26` (`badRequest`), `:52`, `:58`, `:91`, `:100`, `:107` (o conflito "O óbito deste paciente já foi registrado anteriormente."), `:167`; `:142` usa `mapRecordPetDeathError` (`web/src/lib/lab/pet-death.ts:76-140`, só literais com texto, conferi os ramos `actor_not_authorized`, `pet_not_found`, `pet_already_deceased` (409, `STATE_CONFLICT`), `invalid_death_date`, `invalid_death_reason`, `invalid_death_notes`, `invalid_request` e o ramo final `DATABASE`); `:157-163` usam `err.message` das classes `ApiCsrfError`, `ApiPayloadTooLargeError` e `ApiUnsupportedMediaTypeError`; a autorização vem de `authorizationFailureJson` (`web/src/lib/server-api-response.ts:23-38`, quatro textos fixos); `parsePetDeathPayload` (`pet-death.ts:45-55`) lança `ApiValidationError` com literais. **Consequência extra:** o conflito de hoje já vem **com texto** do servidor; a frase de reserva "Outra operação modificou este paciente…" (`:123`) só aparece se o servidor deixar de mandar `error`.

**Quem chama `requestJsonMutation`** (`grep` em `web/src`, seis chamadas em cinco arquivos): `ManualExamForm.tsx:189` (já tratado pela `REL-FIX-033`), `TutorPetActions.tsx:103` (óbito, esta story) e `:163` (inativar), `TutorForm.tsx:80`, `PacienteForm.tsx:126`, `ClinicSwitcher.tsx:66`. Só o óbito e o lançamento manual leem `error` do resultado.

### Reprodução por execução (o que o aviso do óbito mostra **hoje**)

Script `hoje.mts` (fora da árvore): chama a `requestJsonMutation` **real** com um `fetch` falso (corpo `{ ok: false, code, error }`), aplica a escolha de `TutorPetActions.tsx:120-130` (**cópia literal da lógica**; o componente não foi renderizado: o harness `web/tests/unit/support/render/render.ts` só faz o primeiro render do servidor com `renderToStaticMarkup`, não clica nem dispara o `toast`) e, para comparar, repete a escolha depois de `withUsableServerError(result)` (a função real da `REL-FIX-033`). Entradas sintéticas; saída completa em `hoje.out`.

| Situação | `error` do servidor | **Hoje**: título / mensagem | **Com `withUsableServerError`** |
|---|---|---|---|
| Conflito (HTTP 409, `STATE_CONFLICT`) | `''` | `Situação do paciente alterada` / `''` (**aviso só com título**, `Toast.tsx:134`) | mesmo título / `Outra operação modificou este paciente. Atualize a tela antes de agir novamente.` |
| Conflito | `'   '`, `'\n\t'`, `'\u00A0'` | mesmo título / o próprio espaço (**linha em branco**) | mesmo título / a frase de reserva acima |
| Conflito | ausente, `null`, `123` | mesmo título / a frase de reserva (já correto) | igual |
| Conflito | `'Outra operação já registrou o óbito.'` | mesmo título / o próprio texto | igual |
| Conflito | `'\u200B'` (invisível) | mesmo título / `'\u200B'` | **igual a hoje** (limite L-B73-1 da `REL-FIX-033`) |
| Conflito com HTTP 503 (código vence o status em `:120`) | `''`, `'   '` | como acima (título de conflito e mensagem vazia ou em branco) | frase de reserva |
| Recusa comum (HTTP 404, `NOT_FOUND`) | `''` | `Erro ao salvar paciente` / `Não foi possível concluir o cadastro com segurança. Tente novamente em instantes.` (**já correto**) | igual |
| Recusa comum (404) | `'   '`, `'\n\t'`, `'\u00A0'` | `Não foi possível registrar o óbito` / o próprio espaço (**linha em branco**) | `Erro ao salvar paciente` / `Não foi possível concluir o cadastro com segurança. Tente novamente em instantes.` |
| Recusa comum (404) | ausente, `null`, `123` | `Erro ao salvar paciente` / texto acima (já correto) | igual |
| Recusa comum (404) | `'Paciente não encontrada.'` | `Não foi possível registrar o óbito` / o próprio texto | igual |
| Recusa comum (404) | `'\u200B'` | `Não foi possível registrar o óbito` / `'\u200B'` | **igual a hoje** (L-B73-1) |
| 5xx (HTTP 500, `INTERNAL`) com texto | `'Erro interno inesperado'` | `Não foi possível registrar o óbito` / o próprio texto | igual (é o caminho da recusa comum, como a linha B-84 diz) |
| 5xx (500) | `''` | `Confirmação pendente` / `Não foi possível confirmar se o cadastro foi concluído. Confira a lista de pacientes antes de iniciar outra tentativa.` (já correto) | igual |
| 5xx (500) | `'   '` | `Não foi possível registrar o óbito` / o próprio espaço (**linha em branco**) | `Confirmação pendente` / texto acima |

Medido com `ac.mts` (depois de `withUsableServerError`, `error: '   '`): `VALIDATION` (400) dá `Revise os dados informados` / `Um ou mais dados do paciente não foram aceitos. Corrija os campos e tente novamente.`; `FORBIDDEN` (403) dá `Acesso não autorizado` / `Sua conta não tem permissão para cadastrar este paciente. Se o problema persistir, contate o suporte.`; `UNAUTHENTICATED` (401) dá `Sessão expirada` / `Entre novamente e repita o cadastro. Os dados preenchidos continuam no formulário.`; 404 e 500 como na tabela. O que é defeito hoje: só `''` e "só espaços, quebras de linha e espaços Unicode" (o que o `trim` do JS remove) no conflito, e só "só espaços" na recusa comum.

### Levantamento: todas as leituras de `error` do resultado de mutação em `TutorPetActions.tsx` (inclusive por desestruturação)

`grep` e leitura de `result` e `error` no arquivo inteiro (494 linhas):

| Onde | Leitura | Entra? |
|---|---|---|
| `:123` | `result.error ?? 'Outra operação…'` (conflito do óbito) | **sim** (B-84) |
| `:125` | `result.error ? {…} : …` (teste de existência da recusa comum do óbito) | **sim** (B-84) |
| `:128` | `message: result.error` (recusa comum do óbito) | **sim** (B-84) |
| `:163-185` | inativar (`handleExcluirPet`): lê `result.ok`, `result.id`, `result.code`, `isMutationOutcomeAmbiguous(result)` e `getMutationErrorCopy(result, 'paciente')`; **nenhuma** leitura de `error`; a mensagem do conflito é literal (`:178`) | **não** (sem o padrão; não muda) |
| Desestruturação `{ error }`/`{ error: x }` de `result`, `result['error']`, espalhamento de `result` | nenhuma no arquivo | n/a |

Três leituras no óbito, todas dentro de `handleRegistrarObito`; nenhuma desestruturação hoje. **Nenhum outro ponto do arquivo tem o mesmo padrão**, então **não proponho linha B-88 por causa deste levantamento**. Os demais chamadores (`TutorForm.tsx`, `PacienteForm.tsx`, `ClinicSwitcher.tsx`) não leem `error` (conferido por `grep`: nenhuma ocorrência).

### Divergência entre a linha B-84 e o código

1. **Sem divergência de fato** nos números de linha (`:114-130`, `result.error` em `:123`, `:125`, `:128`) nem nas descrições do conflito e da recusa comum: tudo confere, também por execução. As três afirmações da linha ("`''` ou espaços no conflito mostra o aviso com mensagem vazia ou em branco"; "na recusa comum só espaços mostra o título com mensagem em branco"; "`''` já cai em `getMutationErrorCopy`") foram reproduzidas.
2. **Precisão que a linha não dá:** com `error: ''` no conflito o aviso **não** mostra uma mensagem "vazia": a linha de mensagem **nem é desenhada** (`Toast.tsx:134`), então a pessoa vê só o título. Só com espaços há uma linha em branco. Compatível com "vazia ou em branco".
3. **Precisão:** "conflito" vale também para respostas 5xx com `code: 'STATE_CONFLICT'` (`:120` testa o código antes de qualquer status); "5xx com texto segue o recusa comum" vale para 5xx com outro código (medido com 500 e `INTERNAL`). Nenhuma das duas muda a story.
4. **Texto de reserva da recusa comum fala em "cadastro"** (`client-mutation.ts:117,131,138,151`: "cadastro", "repita o cadastro") numa ação que é **registro de óbito**. É o texto que o `''` já mostra hoje; a linha manda não mudar textos. Fica como risco 5 (não é decisão desta story).
5. **O número do plano** (`0,1 d`) vale para o desenho mínimo (uma linha); a prova de uso por fonte exigida pela linha ("toda leitura de `error` do resultado, também por desestruturação") custa um teste por AST, ver D3.

## Valor

Quem registra um óbito nunca vê um aviso sem explicação ou com uma linha em branco quando o servidor recusa sem texto. É uma ação sobre registro clínico, com consequências (encerra triagens e follow-ups, `record_pet_death`), e a pessoa precisa entender se a operação foi recusada e o que fazer. Sem mudar nenhum texto que se lê hoje.

## Comportamento esperado

Regra única da `REL-FIX-033` (`web/src/lib/lab/server-error-text.ts`, igual à D4 da `REL-FIX-023` e à D3 da `REL-FIX-027`): o `error` do servidor só é usado se for `typeof error === 'string' && error.trim() !== ''`, **com o texto original, sem aparar**; qualquer outro caso é tratado como "sem texto do servidor". Caracteres invisíveis e de controle (`\u200B`, `\u2060`, `\u00AD`, `\u3164`, `\u2800`, `\u0000`, `\u0085`, `\u202E`) **voltam como vieram** (L-B73-1).

| Situação | Aviso (título / mensagem), letra a letra, **nenhum texto muda** |
|---|---|
| Conflito (`STATE_CONFLICT`) sem texto utilizável | `Situação do paciente alterada` / `Outra operação modificou este paciente. Atualize a tela antes de agir novamente.` |
| Recusa comum sem texto utilizável | o de `getMutationErrorCopy(result, 'paciente')`, por código (tabela da reprodução) |
| Conflito ou recusa comum com texto utilizável | o texto do servidor, sem aparar; títulos `Situação do paciente alterada` e `Não foi possível registrar o óbito` |

## Desenho proposto (e alternativas)

**Recomendada (A): religar `result` com `withUsableServerError` em `TutorPetActions.tsx:103`, sem tocar `:120-130`.**

```ts
import { withUsableServerError } from '@/lib/lab/server-error-text'
...
const result = withUsableServerError(await requestJsonMutation(
  `/api/pets/${pet.id}/obito`, { ... }, { method: 'POST' },
))
```

- Uma linha de código mais o `import`. As leituras de `:123`, `:125` e `:128` **não mudam**; passam a ver `error: undefined` quando o servidor mandou vazio ou em branco. `code`, `status`, `ok` e `id` seguem iguais (`withUsableServerError` copia o resultado e só troca `error`; `server-error-text.ts:20-23`), então o ramo de `:115-119` não muda.
- `client-mutation.ts`, `server-error-text.ts`, rotas, textos e a inativação ficam com diff vazio.
- **Medido no rascunho** (cópia da árvore, descartável; uma linha mais o `import`): `eslint` do arquivo e `tsc --noEmit` sem saída de erro; os 8 arquivos de teste ligados ao assunto (`guardrails/erros-nos-componentes`, `guardrails/ui-e-textos`, `guardrails/status-paciente`, `frontend-safety`, `guardrails/guardrails-sem-import`, `server-error-text`, `api-handlers-pets-obito`, `pet-death-workflow`) dão **131/131 sem editar nenhum**, os mesmos 131/131 da base. O guardrail `erros-nos-componentes.test.ts` varre `src/app` (inclui este arquivo) e não reclama: a chamada não usa variável de `catch` nem `.catch(`.

**Alternativas:**

| | Onde mora a regra | Alcance | Por que não |
|---|---|---|---|
| B | dentro de `requestJsonMutation` (`client-mutation.ts:66`) | todos os chamadores | o plano veda mudar `client-mutation.ts`; já era a alternativa B da `REL-FIX-033` |
| C | trocar as três leituras (`:123`, `:125`, `:128`) por `usableServerErrorText(result.error)` | só o óbito | três pontos de edição no lugar de um, e a prova por fonte tem de cobrir as três; deixa o `result` cru ao alcance de uma quarta leitura futura. A (um ponto só) fecha a fonte |
| D | envolver também a inativação em `withUsableServerError` | óbito e inativar | a inativação não lê `error` (nenhum defeito) e a linha manda não mudá-la |

**A prova de uso por fonte (a linha exige "toda leitura de `error` do resultado, também por desestruturação", lição do TEST-RF33-01).** Com o desenho A, o resultado cru de `requestJsonMutation` **nunca ganha nome**: só existe como argumento de `withUsableServerError(await requestJsonMutation(...))`. Logo, qualquer leitura de `error` (por ponto, `?.`, `!`, colchete, desestruturação, apelido, espalhamento) acontece sobre o resultado **já limpo**. O que a prova precisa impedir é uma **segunda fonte crua** ou o `result` sair da lista de usos conhecidos (que é como uma leitura crua entraria). Duas formas:

| | Prova | Custo | Observação |
|---|---|---|---|
| **P1 (recomendada)** | **AST** com o `typescript` do projeto (precedente: `web/tests/unit/controle-peso-exclusao-componente.test.ts` e `guardrails/erros-nos-componentes.test.ts`, que já importam `typescript` e leem o fonte como texto): em `handleRegistrarObito`, exatamente uma chamada de `requestJsonMutation`, na forma `const result = withUsableServerError(await requestJsonMutation(...))`; **lista fechada** de usos do identificador `result` (só `.ok`, `.id`, `.code`, `.error` e primeiro argumento de `isMutationOutcomeAmbiguous` e `getMutationErrorCopy`); import único | cerca de 0,05 d a mais | desestruturação, colchete, apelido, espalhamento, `as`, segunda chamada e `.then` reprovam; relido de `result.error`, `result.code` ou `result.ok` passa; `result.status` reprova (falha fechada, declarado) |
| P2 | contagens por regex, como o AC6 e o AC13 da `REL-FIX-033` | 0,05 d a menos | a `REL-FIX-033` precisou de uma 2ª iteração (AC13) para fechar a desestruturação e o colchete por regex; com AST isso nasce pronto |

Medido no rascunho do teste por AST (`rascunho-obito.test.ts`, 3 testes, na cópia): **vermelho na base** (2 de 3 falham: wrapper e import; "inativar intacto" passa por ser caracterização) e **verde com o desenho A** (3/3). **13 mutações** na cópia (`mutantes.py`, cada uma sozinha): mortas as 10 burlas (Q01 desestruturação `const { error: erroCru } = result`, Q02 `result['error']`, Q03 apelido `const apelido = result`, Q04 espalhamento `{ ...result }.error`, Q05 sem o wrapper, Q06 segunda chamada crua de `requestJsonMutation`, Q07 `.then(withUsableServerError)` no lugar do wrapper, Q08 wrapper só na inativação, Q09 import de outro módulo, Q10 wrapper só em comentário) e a mudança fora da lista (L3 `void result.status`); **passam**, como têm de passar, L1 (reler `result.error`) e L2 (reler `result.code`). O `@dev` escreve o seu; este é só medida.

## Critérios de Aceitação

Todos os literais são escritos **à mão** nos testes, nunca importados do código de produção; invisíveis **só por escape** (`\u200B` etc.). Dados sintéticos. O teste novo fica em `web/tests/unit/obito-error-vazio.test.ts` (nome proposto); **nenhum teste existente é editado**.

1. **AC1 (conflito, fluxo real das funções puras):** com a `requestJsonMutation` real e `fetch` falso (HTTP 409 e, repetido, HTTP 503; `code: 'STATE_CONFLICT'`), a escolha de `TutorPetActions.tsx:120-130` copiada no teste, aplicada a `withUsableServerError(resultado)`, dá, letra a letra:

   | `error` do servidor | Título | Mensagem |
   |---|---|---|
   | `''`, `'   '`, `'\n\t'`, `'\u00A0'`, `'\u2003'`, `'\u2028'`, `'\u3000'`, `'\uFEFF'` | `Situação do paciente alterada` | `Outra operação modificou este paciente. Atualize a tela antes de agir novamente.` |
   | ausente, `null`, `123`, `0`, `false`, `{}`, `['x','y']` | `Situação do paciente alterada` | `Outra operação modificou este paciente. Atualize a tela antes de agir novamente.` (caracterização: já é assim hoje) |
   | `'409'` | `Situação do paciente alterada` | `409` |
   | `'  texto com espaços nas pontas  '` | `Situação do paciente alterada` | `  texto com espaços nas pontas  ` |
   | `'Outra operação já registrou o óbito.'` | `Situação do paciente alterada` | `Outra operação já registrou o óbito.` |
   | `'\u200B'`, `'\u0085'` | `Situação do paciente alterada` | o próprio valor (como veio; L-B73-1) |

2. **AC2 (recusa comum, fluxo real):** com `fetch` falso e `error` `'   '`, `'\n\t'`, `'\u00A0'`, `'\u3000'` **e** `''` (caracterização), o título e a mensagem são, por código e status, iguais aos literais (escritos à mão no teste):

   | HTTP / `code` | Título | Mensagem |
   |---|---|---|
   | 404 `NOT_FOUND` (e 400 `REQUEST_FAILED`, sem `code` no corpo) | `Erro ao salvar paciente` | `Não foi possível concluir o cadastro com segurança. Tente novamente em instantes.` |
   | 400 `VALIDATION` | `Revise os dados informados` | `Um ou mais dados do paciente não foram aceitos. Corrija os campos e tente novamente.` |
   | 403 `FORBIDDEN` | `Acesso não autorizado` | `Sua conta não tem permissão para cadastrar este paciente. Se o problema persistir, contate o suporte.` |
   | 401 `UNAUTHENTICATED` | `Sessão expirada` | `Entre novamente e repita o cadastro. Os dados preenchidos continuam no formulário.` |
   | 500 `DATABASE`, 503 `RATE_LIMIT_UNAVAILABLE` (5xx, ambíguo) | `Confirmação pendente` | `Não foi possível confirmar se o cadastro foi concluído. Confira a lista de pacientes antes de iniciar outra tentativa.` |

   Com texto utilizável (`'Paciente não encontrada.'`, `'409'`, `'  texto  '`, `'Erro interno inesperado'` com HTTP 500, e `'\u200B'` por L-B73-1), título `Não foi possível registrar o óbito` e mensagem igual ao texto, **sem aparar**. Esses literais de `getMutationErrorCopy` ficam escritos à mão no teste (se um deles mudar em `client-mutation.ts`, o teste desta story **deve** ser atualizado junto: é o que prende "sem mudar os textos").

3. **AC3 (efeito colateral intacto):** para todas as entradas dos AC1 e AC2, `isMutationOutcomeAmbiguous(withUsableServerError(r)) === isMutationOutcomeAmbiguous(r)`; `ok`, `code`, `status` e `id` do resultado limpo são **iguais** aos do cru (campo a campo; não prender se a chave `error` fica ausente ou `undefined`). Isso prova que o ramo de `:115-119` (`setRequiresVerification(true)` e `router.refresh()`) decide como hoje. O sucesso (`ok: true`, `id` UUID) passa pelo `withUsableServerError` com valor igual e o aviso de sucesso `Óbito registrado em auditoria` segue **exatamente uma vez** no fonte.
4. **AC4 (o óbito usa a função; prova por AST com lista fechada; ver D3):** em `TutorPetActions.tsx`, dentro de `handleRegistrarObito`: (a) **exatamente uma** chamada de `requestJsonMutation`; (b) **exatamente uma** declaração `const result` e o inicializador é `withUsableServerError(<um argumento>)` com o argumento sendo `await requestJsonMutation(...)`; (c) **todo** outro uso do identificador `result` na função é `result.ok`, `result.id`, `result.code`, `result.error`, ou o primeiro argumento de `isMutationOutcomeAmbiguous(` ou de `getMutationErrorCopy(`; qualquer outro (desestruturação `const { error } = result`, `result['error']`, apelido `const r = result`, espalhamento, `as`, `result.status`, argumento de outra função) **reprova** (falha fechada, declarado); (d) **exatamente um** `import { withUsableServerError } from '@/lib/lab/server-error-text'` no arquivo. **Acrescentados pelo `@po`** (no arquivo inteiro, não só na função; medidos contra as burlas Q16 a Q24): (e) o identificador `requestJsonMutation`, fora do especificador do `import`, aparece **exatamente duas vezes**, cada uma como a função chamada direto (`requestJsonMutation(`, sem `.call`, sem ir para variável), uma em `handleRegistrarObito` e outra em `handleExcluirPet`; e `withUsableServerError`, fora do `import`, **exatamente uma vez**; (f) `@/lib/client-mutation` e `@/lib/lab/server-error-text` importados **uma vez cada**, só por nome, **sem apelido** (`as`), sem `import * as` nem `import` padrão, nenhum outro `import` de módulo que termine em `client-mutation` ou `server-error-text`, e **nenhum** `import(` dinâmico nem `require(` no arquivo; (g) **nenhuma** declaração no arquivo (variável, desestruturação, parâmetro, função, classe) usa os nomes `withUsableServerError`, `requestJsonMutation`, `isMutationOutcomeAmbiguous` ou `getMutationErrorCopy` (sombra); (h) o inicializador de `const copy` em `handleRegistrarObito`, sem espaços em branco e sem vírgula final antes de `}`, é igual à escolha copiada no teste para os AC1 e AC2 (escrita à mão, a mesma usada nesses ACs): prende o espelho ao fonte (risco 3). **Têm de cair** (cada um sozinho, numa cópia): Q01 a Q10, Q12, Q13 e Q16 a Q24 da tabela de mutantes, e Eq1 (por (h)). **Têm de passar** (medido no rascunho e na sonda do `@po`): reler `result.error`, reler `result.code` e `result?.error`. O teste falha se não achar a função (`handleRegistrarObito` exatamente uma) e se a lista de usos ficar vazia. Limite declarado **L-B84-1**, em comentário no teste: a prova é por fonte, não renderiza o componente nem dispara o `toast` (mesma família do L1 de `guardrails/erros-nos-componentes.test.ts` e do L-B73-2); a regra em si é provada rodando as funções (AC1 a AC3); trecho só em comentário é barrado pela AST (não conta); caminho que não passa por `result` nem por `requestJsonMutation(` (por exemplo `fetch` direto no handler) fica fora.
5. **AC5 (a inativação não muda):** em `handleExcluirPet`, **exatamente uma** chamada de `requestJsonMutation`, **nenhuma** de `withUsableServerError`, **nenhuma** leitura de `result.error` nem de `error` do resultado, e o literal `Outra operação modificou este paciente. Atualize a tela e confirme o estado antes de agir novamente.` **exatamente uma vez** no arquivo.
6. **AC6 (textos intactos, letra a letra):** no fonte de `TutorPetActions.tsx`, `Situação do paciente alterada` **exatamente duas vezes** (óbito e inativar), `Outra operação modificou este paciente. Atualize a tela antes de agir novamente.` **exatamente uma**, `Não foi possível registrar o óbito` **exatamente uma**, `Óbito registrado em auditoria` **exatamente uma**, `Paciente inativado` **exatamente uma** (literais escritos à mão no teste).
7. **AC7 (sem log novo, invariante 7):** o diff não acrescenta linha com `console.`; `TutorPetActions.tsx` segue com **zero** `console.` (hoje 0); nenhum texto de `error` do servidor vai para log, evento ou relatório.
8. **AC8 (nada fora do escopo muda):** `git diff --stat` vazio em `web/src/lib/client-mutation.ts`, `web/src/lib/lab/server-error-text.ts`, `web/src/lib/lab/pet-death.ts`, `web/src/app/api`, `web/src/components`, `web/tests/unit/guardrails`, `web/tests/unit/server-error-text.test.ts`, `web/tests/coverage-floor.json`, `supabase`, `.github`; nenhum arquivo de teste existente com diff; nenhum teste existente removido, pulado ou afrouxado; nenhuma exceção nova nos guardrails.
9. **AC9 (sem caractere invisível literal):** com `LC_ALL=C.UTF-8` (sem ele o `grep -P` deste ambiente recusa `\x{}` acima de 255), `grep -nP '[\x{0001}-\x{0008}\x{000B}\x{000C}\x{000E}-\x{001F}\x{007F}-\x{00A0}\x{00AD}\x{034F}\x{115F}\x{1160}\x{1680}\x{180E}\x{2000}-\x{200F}\x{2028}-\x{202F}\x{205F}-\x{206F}\x{2800}\x{3000}\x{3164}\x{FE00}-\x{FE0F}\x{FEFF}\x{FFA0}\x{E0000}-\x{E007F}]'` sobre o teste novo, `TutorPetActions.tsx`, esta story e o gate do `@qa` não acha nada (os invisíveis do teste estão escritos por escape `\uXXXX`).
10. **AC10 (gate):** `npm run lint`, `npm run typecheck` e `npm test` verdes, com a linha "Piso de cobertura: OK." (nenhum arquivo novo em `src/lib/**` nem `src/app/api/**`: o piso de `web/tests/coverage-floor.json` não se mexe; a contagem total de testes sobe só pelos do arquivo novo). `npm run check:migrations` sem mudança.

## Mutantes que `@dev` e `@qa` devem matar

| # | Mutação (cada uma sozinha) | Morta por |
|---|---|---|
| Q01 | `const { error: erroCru } = result` e a mensagem do conflito lê `erroCru` | AC4 (c) |
| Q02 | `result['error']` no lugar de `result.error` | AC4 (c) |
| Q03 | `const apelido = result` e usos do `apelido` | AC4 (c) |
| Q04 | `{ ...result }.error` | AC4 (c) |
| Q05 | tirar o `withUsableServerError(` de `:103` (volta ao código de hoje) | AC1, AC2, AC4 (b) |
| Q06 | segunda chamada crua de `requestJsonMutation` no handler, lida no ramo de erro | AC4 (a) |
| Q07 | `await requestJsonMutation(...).then(withUsableServerError)` no lugar do wrapper | AC4 (b) |
| Q08 | wrapper só na inativação, óbito cru | AC4 (b), AC5 |
| Q09 | `import` de `withUsableServerError` de outro módulo | AC4 (d) |
| Q10 | trecho do wrapper só em comentário, código de hoje de volta | AC4 (b), AC1 (AST não conta comentário) |
| Q11 | `withUsableServerError` troca `error` por `''` em vez de `undefined`, ou perde `code`/`status` | AC1, AC3 (e os AC2 e AC4 da `REL-FIX-033`, que ficam verdes; esta mutação é no módulo e vale só como sonda) |
| Q12 | texto de `:123` ou `:122` alterado em uma letra | AC1, AC6 |
| Q13 | título de `:127` alterado ou invertido | AC2, AC6 |
| Q14 | `console.error(result.error)` acrescentado | AC7 |
| Q15 | inativação embrulhada em `withUsableServerError` | AC5 |
| Q16 | segunda chamada crua por apelido no `import` (`requestJsonMutation as enviarCru`), lida no conflito | AC4 (e), (f) |
| Q17 | auxiliar no componente, fora do handler, que chama `requestJsonMutation`; o handler lê o `error` dele | AC4 (e) |
| Q18 | sombra do wrapper no componente: `const withUsableServerError = (r) => r` antes do handler | AC4 (e), (g) |
| Q19 | sombra do wrapper dentro do handler (`const withUsableServerError = <T,>(r: T): T => r`) | AC4 (e), (g) |
| Q20 | `import * as mutacao from '@/lib/client-mutation'` e segunda chamada crua por `mutacao.requestJsonMutation(` | AC4 (f) |
| Q21 | segunda chamada crua por `requestJsonMutation.call(undefined, ...)` | AC4 (e) |
| Q22 | `const enviar = requestJsonMutation` no handler e segunda chamada crua por `enviar(` | AC4 (e) |
| Q23 | segunda chamada crua por `(await import('@/lib/client-mutation')).requestJsonMutation(` | AC4 (f) |
| Q24 | sombra do wrapper por desestruturação de objeto no componente | AC4 (e), (g) |
| Eq1 | `??` de `:123` trocado por `\|\|` | equivalente em comportamento depois do wrapper (a mensagem nunca é `''`), mas **morre por forma** no AC4 (h) (falha fechada, aceita) |

(Q01 a Q10 foram **medidas** na cópia contra o rascunho do teste: todas mortas; as mudanças legítimas L1 (reler `result.error`) e L2 (reler `result.code`) passam; L3 (`result.status`) reprova por falha fechada. Q11 a Q15 são previsão por leitura, **não medidas** pelo `@sm`; o `@dev` roda. **Medido pelo `@po`** com a sonda `/tmp/claude-0/s/933048846366/scratchpad/po-b84/`: Q16 a Q24 passam no rascunho do `@sm` (AC4 (a) a (d)) e morrem com (e), (f) e (g); Q12, Q13 e Eq1 morrem com (h); Q05 e Q06 seguem mortos; `result?.error` e reler `result.error` passam. Q18, Q19 e Q24 passam `tsc --noEmit` e `eslint` com só um aviso, sem erro, de import não usado (o `lint` da raiz não usa `--max-warnings`); Q16 e Q22 passam os dois sem aviso.)

## Tarefas

- [x] 1. Confirmar de novo os números de linha de `TutorPetActions.tsx` (`:103`, `:114-130`, `:163-185`) e que `main` não mudou o arquivo, `client-mutation.ts` nem `server-error-text.ts` desde `256e53e`.
- [x] 2. **Vermelho primeiro:** `web/tests/unit/obito-error-vazio.test.ts` (ACs 1 a 6 e 9), com o comentário do L-B84-1 e do L-B73-1 no topo. Rodar contra a base e registrar o que falha (esperado: AC1 com `''` e espaços no conflito, AC2 com espaços na recusa comum, AC4 (b) e (d); passam antes: os casos de não string, o texto com conteúdo, AC3, AC5, AC6).
- [x] 3. `TutorPetActions.tsx:103`: `import` e `withUsableServerError(await requestJsonMutation(...))`. **Nenhuma outra edição.**
- [x] 4. Verde; rodar os mutantes Q01 a Q24 e Eq1 um por vez numa cópia, restaurando (Q11 é sonda no módulo, fora do diff); registrar no Dev Agent Record qual AC matou cada um.
- [x] 5. Gate local da raiz: `npm run lint`, `npm run typecheck`, `npm test` (conferir "Piso de cobertura: OK."), `npm run check:migrations`; `git diff --stat` sem nada de AC8; busca do AC9 com 0 linhas.
- [x] 6. File List e Change Log.

## Riscos

1. **Mudar texto visto por quem atende.** Só muda quando o servidor manda `error` vazio ou em branco (hoje: nunca). Os textos de reserva já existem e **não** são editados (AC1, AC2, AC6, Q12, Q13). Com texto de verdade, nada muda.
2. **Alcançar outros chamadores sem querer.** A recomendação (A) não toca `client-mutation.ts`; `TutorForm`, `PacienteForm`, `ClinicSwitcher` e a inativação ficam como estão (AC5, AC8).
3. **Teste que espelha o componente.** AC1 e AC2 montam a escolha de `:120-130` fora do componente; só o AC4 (fonte) liga uma coisa à outra. Se alguém reescrever o trecho mantendo a forma do AC4 mas mudando o resto, os AC1 e AC2 não veem (L-B84-1). Aceito: o projeto não clica em componente (`render.ts` só faz o primeiro render). **Mitigado pelo `@po`:** o AC4 (h) prende o texto da escolha ao fonte; o que sobra do L-B84-1 é o que acontece entre a escolha e a tela (`toast`, `Toast.tsx`).
4. **Falso positivo do AC4 (c).** Uma leitura legítima futura de `result.status` ou uma extração do `result` para um auxiliar reprova o teste e exige atualizar a lista. Falha fechada, escolhida de propósito (a lição da `REL-FIX-033`: a lista aberta deixou passar a desestruturação). O mesmo vale para o AC4 (e) a (h): uma terceira chamada legítima de `requestJsonMutation` no arquivo, um apelido de import ou qualquer mudança de forma na escolha do óbito reprovam e exigem atualizar o teste junto, sem afrouxar.
5. **Texto de reserva da recusa comum fala em "cadastro"** numa ação que é registro de óbito (`Erro ao salvar paciente`, `repita o cadastro`, `Confira a lista de pacientes`): é o texto que `''` já mostra hoje, e o plano proíbe mudá-lo. Não é decisão desta story; só passa a aparecer também para "só espaços". Se o dono quiser texto próprio do óbito, é linha nova.
6. **Regra com três cópias já existentes** (`local-review.ts`, `ai-review-failure.ts`, `server-error-text.ts`): esta story **reusa** a da `REL-FIX-033`, não cria uma quarta; a equivalência entre elas é do AC10 da `REL-FIX-033` (já verde).

## Fora de escopo

- `client-mutation.ts` (`requestJsonMutation`, `getMutationErrorCopy`), `server-error-text.ts`, rotas, `pet-death.ts`, `Toast.tsx` (por exemplo, não desenhar linha em branco quando a mensagem só tem espaços: mudaria todos os avisos do site).
- Textos de reserva (`Erro ao salvar paciente`, "cadastro", `Situação do paciente alterada`), a inativação (`:156-204`), o modal, o fluxo de verificação (`requiresVerification`), `statusPaciente`.
- Caracteres invisíveis como vazio (L-B73-1, decidido na `REL-FIX-023`, `REL-FIX-027` e `REL-FIX-033`).
- **B-87** (pendências low de prova por fonte da reserva do laudo, TEST-RF33-04): é da `LaudoUploader`, não do óbito. **B-88** não é necessária por este levantamento.
- Autorização, tenancy, RLS, migrations, cron, CI, E2E, `web/tests/coverage-floor.json`; auditar produção (invariante 6).

## Não conferido

- **Navegador:** nada foi visto na tela (toast sem mensagem, linha em branco, aviso depois do conserto). Tudo por leitura e por chamada das funções puras; a escolha de `:120-130` é **cópia** da lógica, o componente não foi renderizado.
- `npm test` inteiro, `npm run lint` inteiro, `check:migrations`, CI e CodeRabbit: **não rodados**. Só rodei os 8 arquivos de teste ligados ao assunto (131/131, base e rascunho), `eslint` do arquivo e `tsc --noEmit` no rascunho.
- Se alguma resposta real traz `error` vazio, em branco ou invisível: pelas rotas lidas, não; **produção não consultada**. Li os ramos de `mapRecordPetDeathError` e as mensagens de `parsePetDeathPayload` (`pet-death.ts:45-55`); **não** li uma por uma as mensagens das classes de `web/src/lib/api-validation.ts` (a `REL-FIX-033` as conferiu por busca) nem refiz essa busca.
- Os E2E que citam o óbito (`web/tests/e2e/lab-crud.spec.ts`, `web/tests/e2e/api-security.spec.ts`): não li nem rodei; a story não os muda.
- Se outra branch aberta toca `TutorPetActions.tsx` (não comparei branches).
- Os números de linha valem para `256e53e`; o `@dev` confere de novo antes de editar.
- O texto do guardrail `ui-e-textos.test.ts:348-354` lê `TutorPetActions.tsx` por regex (`requestJsonMutation\(`, `isMutationOutcomeAmbiguous\(result\)` etc.): o rascunho passou, mas o `@dev` confirma depois de editar.
- Quais respostas não JSON ou com `error` de tipo estranho um proxy real devolveria (a story fecha a borda pela regra, não por caso observado).

## Invariantes respeitados

1. Sem PII em log, evento ou relatório: nenhuma linha com `console.` (AC7); o texto do servidor só vai ao aviso na tela, como hoje. 2. Nenhuma mudança de autorização, tenancy, RLS nem cliente de serviço; nenhuma rota, `status` ou `code` tocados (AC8). 3. Migrations intocadas. 4. Invariante 5: nenhuma calculadora tocada. 5. Nada em produção (invariante 6). 6. Nenhum teste existente removido, pulado, afrouxado ou editado (AC8); nenhum caractere invisível literal (AC9).

## Decisões abertas para o @po (propostas do @sm)

- **D1 — Onde mora a regra.** Proposta: **(A)** religar `result` com `withUsableServerError` em `:103`, sem tocar `:120-130`. Motivo: um ponto só, o resultado cru nunca ganha nome (a prova por fonte fica curta e fecha a fonte), módulo e textos da `REL-FIX-033` intactos. Alternativas B, C e D na seção "Desenho".
- **D2 — Inativação.** Proposta: **não** embrulhar (AC5). Motivo: não lê `error`; a linha manda não mudá-la.
- **D3 — Prova de uso por fonte: AST (P1) ou regex (P2).** Proposta: **P1, AST com lista fechada** (AC4), estimativa **0,15 d** (mais 0,05 d que o plano). Motivo: a linha pede "toda leitura de `error`, também por desestruturação"; a `REL-FIX-033` fechou isso por regex só na 2ª iteração e deixou três caminhos como TEST-RF33-04 (B-87); o AST é precedente do projeto (`controle-peso-exclusao-componente.test.ts`) e foi medido no rascunho (10 burlas mortas, 2 mudanças legítimas passam). Se o `@po` preferir manter 0,1 d, P2 é aceitável, com a pendência declarada.
- **D4 — Lista fechada com `result.status`.** Proposta: `result.status` **fora** da lista (falha fechada; o óbito não o lê hoje). Motivo: lista mínima; quem precisar de `status` atualiza o teste de propósito.
- **D5 — Escolha de `:120-130` copiada no teste (AC1 e AC2) em vez de extrair função.** Proposta: **copiar**, como o `@po` fez na `REL-FIX-033`. Motivo: extrair uma função nova seria código novo e mexeria na forma de `:120-130`; fora do 0,1 d.
- **D6 — Invisíveis.** Proposta: voltam como vieram (L-B73-1), preso por AC1 e AC2. Motivo: mesma regra das três cópias; uma regra só no site.
- **D7 — Texto "cadastro" na recusa comum do óbito** (risco 5). Proposta: **não decidir aqui**; registrar para o dono, sem linha nova agora. Motivo: o plano proíbe mudar textos e o texto é o de hoje; se o dono quiser, vira linha própria (próximo número livre: **B-88**).
- **D8 — Pergunta ao dono.** Nenhuma: nenhum texto visto por quem atende muda; a frase de reserva e os avisos gerais já existem.

## Validação do @po (Pax, 2026-12-07, `local/b84` em `49af1ed`, base `256e53e`)

**Veredito: GO, 9/10.** Status Draft → Ready. D1 a D8 fechadas em "Decisões do @po" (prevalecem sobre as propostas do `@sm`). AC4 ganhou os itens (e) a (h); mutantes Q16 a Q24, tarefa 4, riscos 3 e 4, estimativa e texto da B-84 ajustados. Nenhuma decisão em aberto para o `@dev`. Uma pergunta ao dono, **não bloqueante** (texto "cadastro", D7).

**O que o `@po` executou (fora da árvore, em `/tmp/claude-0/s/933048846366/scratchpad/po-b84/`):** cópia da árvore por `tar` (`arvore/`, sem `.git`, com `web/node_modules` por link) com o desenho (A) aplicado (`desenhoA.tsx`: `import` e `withUsableServerError(` em `:103`, idêntico ao rascunho do `@sm`); `npm test` inteiro da cópia (`node scripts/run-unit-tests.mjs`): **1709/1709**, "**Piso de cobertura: OK.**" (`npm-test-desenhoA.out`); `tsc --noEmit` sem erro (`tsc-desenhoA.out` vazio); `eslint` do arquivo sem saída; os 8 arquivos de teste ligados ao assunto: 131/131; `repro.mts` (65 casos: HTTP 409 e 503 com `STATE_CONFLICT`, 404 `NOT_FOUND`, 500 `DATABASE`, 400 sem `code`, cada um com 13 valores de `error`; `requestJsonMutation` e `withUsableServerError` reais, escolha de `:120-130` copiada; `repro.out`); `burlas.py` (nove burlas próprias e quatro sondas contra o rascunho do `@sm` e contra um teste endurecido, `burlas.out`); `espelho.test.ts` (AC4 (h)). **Não rodados:** `npm run lint` inteiro, `check:migrations`, navegador, CI.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título e objetivo claros | 1 | Aviso do óbito sem mensagem ou com linha em branco quando o servidor manda `error` vazio ou só de espaços |
| 2 | Descrição completa | 1 | Código, chamadores, rotas e reprodução conferidos (abaixo); levantamento das leituras de `error` no arquivo fechado |
| 3 | Critérios de aceite testáveis | 0,5 | Literais à mão, vermelho antes, invisíveis por escape; mas o AC4 do `@sm` deixava passar nove burlas (Q16 a Q24, todas medidas) e o espelho dos AC1 e AC2 não estava preso ao fonte (risco 3). Ajustado com AC4 (e) a (h) |
| 4 | Escopo dentro e fora | 1 | Só o óbito; inativação, `client-mutation.ts`, `server-error-text.ts`, rotas e textos fora, com motivo |
| 5 | Dependências | 1 | B-73 mesclada (`REL-FIX-033`, `7ada6ef` é o último commit nos três arquivos de código citados). Outras branches abertas não comparadas |
| 6 | Estimativa | 1 | 0,15 d (D3) |
| 7 | Valor | 1 | Ação sobre registro clínico nunca sai com aviso mudo ou em branco; nenhum texto novo |
| 8 | Riscos | 1 | Seis riscos com mitigação; 3 e 4 ajustados ao AC4 (e) a (h) |
| 9 | Critério de pronto | 1 | AC10 (gate) e tabela de mutantes |
| 10 | Alinhamento com plano e código | 0,5 | Linhas e comportamento da B-84 conferem; a linha do plano fica com estimativa (0,1 d) e "pronto quando" sem a prova por fonte que ela mesma exige. Texto corrigido abaixo |

### Conferência das afirmações centrais do `@sm` (em `256e53e`)

- **Arquivo:linha: confere por leitura.** `TutorPetActions.tsx`: `handleRegistrarObito` em `:95`, `const result = await requestJsonMutation(` em `:103`, `if (!result.ok || !result.id)` em `:114`, ramo de verificação em `:115-119`, `const copy` em `:120`, as três leituras de `error` em `:123`, `:125` e `:128`; inativação com chamada em `:163` e mensagem de conflito literal em `:178`, sem leitura de `error`. `client-mutation.ts:66` com o `typeof data.error === 'string'`; `Toast.tsx:134` com `{toast.message && (`; `server-error-text.ts:20-23` com a cópia rasa que só troca `error`. Seis chamadas de `requestJsonMutation(` em cinco arquivos (`grep`): confere. Rota do óbito: todos os `error:` de `route.ts` são literais, `mapped.error` ou `err.message` das classes citadas (por `grep`).
- **Reprodução de hoje: confere por execução** (`repro.out`, 65 casos). Hoje, 27 casos dão mensagem vazia ou em branco: no conflito (409 e 503), `''`, `'   '`, `'\n\t'`, `'\u00A0'`, `'\u2028'` e `'\uFEFF'`; na recusa comum (404 `NOT_FOUND`, 500 `DATABASE`, 400 sem `code`), os mesmos menos `''`. Depois de `withUsableServerError`, **zero** (fora o `'\u200B'`, que volta como veio, L-B73-1). Em todos os 65, `ok`, `code`, `status` e `isMutationOutcomeAmbiguous` iguais antes e depois. Textos de reserva conferidos letra a letra contra `getMutationErrorCopy`.
- **Desenho (A): confere.** Com o desenho aplicado na cópia: 1709/1709 e piso OK no `npm test` inteiro, `tsc` sem erro, `eslint` do arquivo limpo; o guardrail `ui-e-textos.test.ts:348-354` (regex sobre `TutorPetActions.tsx`, inclusive `requestJsonMutation\(` e `isMutationOutcomeAmbiguous\(result\)`) segue verde sem edição.
- **Prova por AST (D3): confere o que o `@sm` mediu, mas não basta.** O rascunho do `@sm` (`rascunho-obito.test.ts`) é vermelho na base (2 de 3) e verde com (A) (3/3), e mata Q01 a Q10 (refeito para Q05 e Q06). Observação de precisão: depois do wrapper, Q01 a Q04 (desestruturação, colchete, apelido, espalhamento de `result`) leem o resultado **já limpo** e não são defeito; morrem por forma (falha fechada), o que é aceitável e barato. A brecha real é outra: uma **segunda fonte crua** ou um **wrapper falso**, que o rascunho só procura por nome dentro do handler.

### Burlas do `@po` contra a prova por fonte proposta (medidas, `burlas.out`)

Cada uma sozinha sobre o desenho (A); "rascunho" é o teste do `@sm`; "endurecido" é o AC4 (e) a (g) do `@po` (`h/tests/unit/endurecido.test.ts`, fora da árvore).

| # | Burla | Rascunho do `@sm` | Endurecido | `tsc` e `eslint` |
|---|---|---|---|---|
| Q16 | `requestJsonMutation as enviarCru` no import, segunda chamada crua lida no conflito | passa | morre | passam, sem aviso |
| Q17 | auxiliar no componente, fora do handler, com a chamada crua | passa | morre | não medido |
| Q18 | `const withUsableServerError = (r) => r` no componente (sombra; o `result` volta cru) | passa | morre | passam; `eslint` só avisa import não usado |
| Q19 | a mesma sombra dentro do handler | passa | morre | idem |
| Q20 | `import * as mutacao` e `mutacao.requestJsonMutation(` | passa | morre | não medido |
| Q21 | `requestJsonMutation.call(undefined, ...)` | passa | morre | não medido |
| Q22 | `const enviar = requestJsonMutation` e `enviar(` | passa | morre | passam, sem aviso |
| Q23 | `import()` dinâmico de `@/lib/client-mutation` | passa | morre | não medido |
| Q24 | sombra por desestruturação de objeto no componente | passa | morre | passam; `eslint` só avisa |

Q18, Q19 e Q24 são as mais perigosas: uma linha, nenhuma requisição a mais, e a tela volta exatamente ao defeito de hoje com lint (sem `--max-warnings`), typecheck e o AC4 do `@sm` verdes. Sondas que têm de passar e passam no endurecido: desenho (A), reler `result.error`, `result?.error`. Q05 e Q06 seguem mortos. O AC4 (h) (`espelho.test.ts`) passa na base e em (A) e mata Q12, Q13 e Eq1.

## Decisões do @po

- **D1 — Onde mora a regra: (A)**, `const result = withUsableServerError(await requestJsonMutation(...))` em `:103`, sem tocar `:120-130`. Um ponto só, o resultado cru nunca ganha nome; medido 1709/1709 sem editar teste. B (vetada pelo plano), C (três pontos de edição) e D (inativação não lê `error`) recusadas pelos motivos da story.
- **D2 — Inativação: não embrulhar** (AC5, Q15). Não lê `error`; a linha manda não mudá-la.
- **D3 — Prova por fonte: AST (P1), com os acréscimos (e) a (h) do AC4; estimativa 0,15 d.** O plano pede contar toda leitura de `error` "também por desestruturação"; com (A) isso é consequência de o cru nunca ter nome, e o que precisa ser preso é que o wrapper seja o de verdade e que não haja segunda fonte crua no arquivo. Os acréscimos matam as nove burlas medidas, custam poucas linhas no mesmo teste e cabem nos 0,05 d a mais. P2 (regex) recusada: repetiria a 2ª iteração da `REL-FIX-033`.
- **D4 — `result.status` fora da lista fechada.** Falha fechada; o óbito não o lê. Vale também para (e) a (h): mudança legítima de forma atualiza o teste junto, sem afrouxar (risco 4).
- **D5 — Escolha de `:120-130` copiada no teste, sem extrair função**, com o espelho **preso ao fonte** pelo AC4 (h). Extrair seria código novo fora do 0,1 d da linha e mudaria a forma que o guardrail `ui-e-textos` e o AC6 leem; o (h) fecha o risco 3 sem isso. Eq1 deixa de ser "equivalente declarado" e passa a morrer por forma.
- **D6 — Invisíveis e controles voltam como vieram (L-B73-1)**, presos por AC1 e AC2. Mesma regra das três cópias; mudar seria decisão para as três juntas.
- **D7 — Texto "cadastro" nos avisos gerais do óbito: fora desta story; pergunta ao dono, sem linha nova agora.** O texto é o que `''` já mostra hoje e a linha proíbe mudar textos; a story só estende o mesmo texto a "só espaços". B-88 só se o dono pedir texto próprio do óbito (ver "Perguntas para o dono").
- **D8 — Nada bloqueia o `@dev`.** Nenhum texto novo para quem atende. A única pergunta ao dono (D7) não muda esta story.

## Perguntas para o dono

1. **(não bloqueante)** No registro de óbito, quando o servidor recusa sem explicação, a tela usa os avisos gerais de cadastro: "Erro ao salvar paciente / Não foi possível concluir o cadastro com segurança...", "Confirmação pendente / Não foi possível confirmar se o cadastro foi concluído. Confira a lista de pacientes...", "Sessão expirada / Entre novamente e repita o cadastro..." e "Acesso não autorizado / ...permissão para cadastrar este paciente...". Isso já acontece hoje com `error` vazio; depois desta story, também com `error` só de espaços (hoje nenhuma rota manda nenhum dos dois). Quer textos próprios do óbito ("registrar o óbito" no lugar de "cadastro")? Se sim, vira a linha **B-88** (texto próprio no óbito, sem mexer em `getMutationErrorCopy` dos cadastros); se não, fica como está.
   - **Resposta do dono (2026-12-08):** sem textos próprios no óbito; os avisos gerais ficam como estão. Nenhuma linha nova no plano.

## Pendências registradas

- **L-B84-1** (prova por fonte, sem renderizar nem disparar o `toast`): limite declarado no teste, reduzido pelo AC4 (e) a (h); `fetch` direto no handler continua fora.
- **L-B73-1** (invisíveis e controles voltam como vieram): herdado, sem linha no plano.
- **Prova em navegador:** não feita; com o dono, junto da A-09.
- **Não conferido pelo `@po`:** outras branches abertas que toquem `TutorPetActions.tsx`; produção; `npm run lint` inteiro e `check:migrations` (o `@dev` roda no gate); `tsc` e `eslint` das burlas Q17, Q20, Q21 e Q23 (só o teste foi rodado nelas); os E2E que citam o óbito (`lab-crud.spec.ts`, `api-security.spec.ts`), não lidos nem rodados; as mensagens de `web/src/lib/api-validation.ts` uma por uma (a `REL-FIX-033` as conferiu por busca).

## Texto proposto para o plano

Versão do `@po` (substitui a frase do `@sm`). Seis colunas, sete barras. O orquestrador aplica; o `@po` não edita o plano.

**Linha B-84 corrigida** (estimativa, a prova por fonte no "pronto quando" e a precisão do `''` no conflito):

| B-84 | `error` vazio do servidor no registro de óbito do paciente (story `REL-FIX-035`, GO 9/10 do `@po`; `web/src/app/lab/tutores/[id]/TutorPetActions.tsx:114-130`, `result.error` vindo de `requestJsonMutation` em `:103`): no conflito de estado (`STATE_CONFLICT`, também com HTTP 5xx), `error` `''` mostra o aviso "Situação do paciente alterada" só com o título e só de espaços com a mensagem em branco, no lugar de "Outra operação modificou este paciente. Atualize a tela antes de agir novamente."; na recusa comum (inclusive 5xx com outro código), só espaços mostra "Não foi possível registrar o óbito" com a mensagem em branco (`''` já cai em `getMutationErrorCopy`). Medido pelo `@sm` e pelo `@po` com a `requestJsonMutation` real e cópia da escolha, sem renderizar. Nenhuma rota emite isso hoje (efeito prático nenhum; fechar a borda). Passar o resultado do óbito por `withUsableServerError` de `web/src/lib/lab/server-error-text.ts` (`REL-FIX-033`) em `:103`, sem mudar `client-mutation.ts`, os textos nem a inativação; prova de uso por fonte por AST (lista fechada de usos de `result`; nenhum apelido, sombra, namespace, `.call` nem import dinâmico das funções; escolha copiada no teste presa ao fonte). Texto "cadastro" dos avisos gerais no óbito: pergunta ao dono, fora desta linha (origem: D7 da `REL-FIX-033`). Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-73 | 0,15 d | Teste que falha antes e passa depois: no conflito, `error` `''` e só espaços (inclusive os espaços Unicode que o `trim` remove) mostram "Outra operação modificou este paciente. Atualize a tela antes de agir novamente."; na recusa comum, só espaços usa `getMutationErrorCopy`; texto com conteúdo volta letra a letra; `code`, `status` e o ramo de verificação iguais; os mutantes Q01 a Q24 da story morrem; inativação sem diff; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |

**Linha B-88:** não proposta agora; só se o dono responder "sim" à pergunta acima.


## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/src/app/lab/tutores/[id]/TutorPetActions.tsx` | `import` e `withUsableServerError(` em `:103` (e o parêntese de fechamento); nada mais |
| `web/tests/unit/obito-error-vazio.test.ts` | **novo** (ACs 1 a 6 e 9) |
| `docs/stories/REL-FIX-035.registro-de-obito-error-vazio-do-servidor.md` | esta story (checkboxes, File List, Dev Agent Record) |
| `docs/qa/gates/REL-FIX-035-*.yml` | gate do `@qa` |

**Não tocar:** `web/src/lib/client-mutation.ts`, `web/src/lib/lab/server-error-text.ts`, `web/src/lib/lab/pet-death.ts`, `web/src/app/api/**`, `web/src/components/**`, `web/tests/unit/guardrails/**` e qualquer teste existente (inclusive `server-error-text.test.ts`), `web/tests/coverage-floor.json`, `supabase/`, `docs/plano-conclusao-2026-12.md` (o orquestrador aplica o fechamento), `.aiox-core/`.

## Dev Agent Record

**Agente:** `@dev` (Dex), 2026-12-07, modo YOLO com TDD. Worktree `local/b84`, base `3ec824a`. Evidências fora da árvore: `/tmp/claude-0/s/933048846366/scratchpad/dev-b84/` (`vermelho.out`, `verde.out`, `mutantes.py`, `mutantes.out`, `lint.out`, `typecheck.out`, `npm-test.out`, `migrations.out`).

**Tarefa 1 (linhas):** `git diff --stat 256e53e 3ec824a -- web/src` vazio; o último commit em `TutorPetActions.tsx`, `client-mutation.ts` e `server-error-text.ts` segue `7ada6ef` (B-73). Linhas conferidas antes de editar: `:103` (`const result = await requestJsonMutation(`), `:114`, `:120`, `:123`, `:125`, `:128`, `:163`, `:175`.

**Commits:**

| Commit | O quê |
|---|---|
| `9e3086e` | `test(lab)`: `web/tests/unit/obito-error-vazio.test.ts`, 16 testes (vermelho) |
| `f4b1545` | `fix(lab)`: desenho (A) em `TutorPetActions.tsx` (`import` e `withUsableServerError(` em `:104`, mais o parêntese de fechamento; 3 linhas mudadas, 1 acrescentada) |

**Prova vermelho/verde** (`node --experimental-strip-types --test tests/unit/obito-error-vazio.test.ts`):

- **Vermelho na base** (`vermelho.out`): 16 testes, **7 falham**, 9 passam. Falham: AC1 com HTTP 409 e com 503 (primeira diferença: `error: ''` dá `message: ''` no lugar da frase de reserva), AC2 sem texto (primeira diferença: 404 `NOT_FOUND` com `'   '` dá `message: '   '`), AC4 (a) e (b) (inicializador não é `withUsableServerError`), AC4 (d) (sem o `import`), AC4 (e) (`withUsableServerError` zero vezes fora do `import`) e AC4 (f) (`@/lib/lab/server-error-text` não importado). Passam antes, como previsto: AC2 com texto utilizável, AC3, AC4 (c), (g) e (h), AC5, AC6, AC7 e AC9.
- **Verde com (A)** (`verde.out`): 16/16.

**Mutantes** (`mutantes.py`, cada um sozinho sobre o verde, no próprio arquivo do worktree e restaurado em seguida; Q11 no módulo `server-error-text.ts`, também restaurado; árvore limpa no fim). **33 mutantes mortos, 0 vivos**; as 3 mudanças legítimas passam:

| # | Resultado | Morto por |
|---|---|---|
| Q01 desestruturação | morto | AC4 (c), (h) |
| Q02 colchete | morto | AC4 (c), (h) |
| Q03 apelido | morto | AC4 (c) |
| Q04 espalhamento | morto | AC4 (c), (h) |
| Q05 sem o wrapper | morto | AC1 (409 e 503), AC2, AC4 (a)/(b), (e) |
| Q06 segunda chamada crua | morto | AC4 (a)/(b), (e), (h) |
| Q07 `.then(withUsableServerError)` | morto | AC1 (409 e 503), AC2, AC4 (a)/(b), (e) |
| Q08 wrapper só na inativação | morto | AC1, AC2, AC4 (a)/(b), (e), AC5 |
| Q09 `import` de outro módulo | morto | AC4 (d), (f) |
| Q10 wrapper só em comentário | morto | AC1, AC2, AC4 (a)/(b), (e) |
| Q11a módulo troca `error` por `''` (sonda) | morto | AC1 (409 e 503) |
| Q11b módulo perde `code` e `status` (sonda) | morto | AC1, AC2, AC3 |
| Q12a reserva do conflito com uma letra trocada | morto | AC4 (h), AC6 |
| Q12b título do conflito do óbito com uma letra trocada | morto | AC4 (h), AC6 |
| Q13a título da recusa com uma letra trocada | morto | AC4 (h), AC6 |
| Q13b títulos do conflito e da recusa invertidos | morto | AC4 (h) |
| Q14 `console.error(result.error)` | morto | AC7 |
| Q15 inativação embrulhada | morto | AC4 (e), AC5 |
| Q16 apelido no `import` | morto | AC4 (f), (h) |
| Q17 auxiliar fora do handler | morto | AC4 (e), (h) |
| Q18 sombra no componente | morto | AC4 (e), (g) |
| Q19 sombra no handler | morto | AC4 (e), (g) |
| Q20 `import * as` | morto | AC4 (e), (f), (h) |
| Q21 `.call` | morto | AC4 (e), (h) |
| Q22 variável com a função | morto | AC4 (e), (h) |
| Q23 `import()` dinâmico | morto | AC4 (e), (f), (h) |
| Q24 sombra por desestruturação | morto | AC4 (e), (g) |
| Eq1 `??` por `\|\|` | morto (por forma) | AC4 (h) |
| L3 `result.status` (falha fechada, D4) | morto | AC4 (c) |
| L4b `result?.error` **dentro** da escolha | morto (por forma) | AC4 (h) |
| L1 reler `result.error` (fora da escolha) | passa | (legítima) |
| L2 reler `result.code` (fora da escolha) | passa | (legítima) |
| L4 `result?.error` (fora da escolha) | passa | (legítima) |

**Gate local (raiz do worktree, depois do verde):** `npm run lint` saída 0, sem aviso; `npm run typecheck` saída 0; `npm test`: 114 arquivos, **1725/1725** (base do `@po`: 1709; +16 do arquivo novo), 0 falhas, 0 pulados, "**Piso de cobertura: OK.**"; `npm run check:migrations`: PASS, 45 arquivos ativos, sem mudança. AC8: `git diff --stat 256e53e HEAD` nos caminhos do AC8 (e em `.aiox-core`) vazio; nenhum teste existente com diff. AC7: nenhuma chamada `console.` acrescentada (as três linhas do diff com o texto `console.` são o nome e a asserção do teste do AC7); `TutorPetActions.tsx` com zero. AC9: o `grep -nP` da story, com `LC_ALL=C.UTF-8`, sobre o teste novo, `TutorPetActions.tsx` e esta story: 0 linhas (gate do `@qa` ainda não existe; o teste do AC9 o inclui quando existir).

**Desvios e precisões em relação à story** (nenhum AC, escopo ou título alterado):

1. **AC1 e AC2 presos ao fonte para ficarem vermelhos na base.** Aplicar `withUsableServerError` incondicionalmente na escolha copiada deixaria os AC1 e AC2 verdes na base (o teste faria o conserto sozinho). O teste aplica o wrapper só se o inicializador de `const result` em `handleRegistrarObito` for `withUsableServerError(...)` (lido por AST); com (A), é exatamente o que a story descreve. Por isso Q05, Q07, Q08 e Q10 morrem também pelos AC1 e AC2, como a tabela de mutantes previa.
2. **AC4 (h) com uma fonte só para a cópia.** A escolha está escrita à mão uma vez, como função (`escolha`), e o (h) compara o corpo dela (`toString()`, sem espaços e sem vírgula antes de `}`) com o inicializador de `copy`; não há uma segunda cópia em texto que pudesse divergir da usada nos AC1 e AC2. Depende de o runner usar `--experimental-strip-types` (troca anotações por espaços sem mexer no corpo), que é o do projeto.
3. **`result?.error` dentro da escolha morre** pelo AC4 (h) (L4b), embora a story liste `result?.error` entre o que tem de passar; fora da escolha passa (L4). É a falha fechada do (h) aceita na D5 e no risco 4 (mesma razão do Eq1).
4. **Q12 e Q13 morrem pelo AC6 e pelo AC4 (h)**, não pelos AC1 e AC2 (a escolha dos AC1 e AC2 é a cópia do teste, que não muda com o mutante; é o (h) que prende a cópia ao fonte). Q13b (títulos invertidos) só pelo (h), porque as contagens do AC6 não mudam. Q11a morre só pelo AC1 (o AC3 compara `ok`, `id`, `code` e `status`, que não mudam).
5. **O teste cobre também o AC7** (zero `console.` no componente), além dos ACs 1 a 6 e 9 previstos, para matar Q14 no próprio teste.
6. **Fechamentos a mais no AC4, todos falha fechada:** (c) também reprova escrita em `result.ok`, `result.id`, `result.code` ou `result.error` (atribuição); (g) também olha expressões de função e de classe, `enum`, `namespace` e `import x =`; (e) também exige que o único `withUsableServerError` seja chamada direta dentro de `handleRegistrarObito`; (f) também recusa `import type` nos dois módulos. O AC9 do teste inclui `docs/qa/gates/REL-FIX-035-*` quando existir.
7. **Incidente de ferramenta, corrigido antes do commit:** a ferramenta de escrita de arquivo converteu os escapes `\uXXXX` do teste em caracteres literais; foram trocados de volta por escape com um script e o AC9 (teste e `grep -nP`) dá 0 linhas.
8. **Mutantes no próprio worktree, não numa cópia** (tarefa 4): cada mutante foi escrito sobre o arquivo do worktree e restaurado pelo script logo depois (com `finally`), conforme o briefing do orquestrador; `git status` limpo ao fim.

**Não conferido pelo `@dev`:** navegador (L-B84-1), CI, CodeRabbit, E2E do óbito, produção.

## File List

| Arquivo | Mudança |
|---|---|
| `web/src/app/lab/tutores/[id]/TutorPetActions.tsx` | `import { withUsableServerError } from '@/lib/lab/server-error-text'` e `withUsableServerError(await requestJsonMutation(...))` no óbito; nada mais |
| `web/tests/unit/obito-error-vazio.test.ts` | **novo**, 16 testes (ACs 1 a 7 e 9) |
| `docs/stories/REL-FIX-035.registro-de-obito-error-vazio-do-servidor.md` | status, tarefas, Dev Agent Record, File List e Change Log |

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-12-07 | `@sm` (River) | Story criada em **Draft** a partir da B-84: levantamento de `TutorPetActions.tsx`, reprodução por execução (`requestJsonMutation` real, escolha de `:120-130` copiada), desenho A com alternativas, rascunho do teste por AST medido numa cópia (13 mutações), ACs 1 a 10, mutantes, riscos e decisões D1 a D8 para o `@po`. Sem código de produção alterado. |
| 2026-12-07 | `@po` (Pax) | Validada: **GO 9/10**, Draft → Ready. D1 a D8 fechadas em "Decisões do @po"; AC4 ganhou (e) a (h) depois de nove burlas próprias que passavam no rascunho do `@sm` (Q16 a Q24); mutantes, tarefa 4, riscos 3 e 4, estimativa (0,15 d) e texto da B-84 ajustados; pergunta não bloqueante ao dono sobre o texto "cadastro" (D7). Sem código de produção alterado. |
| 2026-12-07 | `@dev` (Dex) | Implementada em TDD: teste novo vermelho (`9e3086e`, 7 de 16 falham na base) e desenho (A) em `TutorPetActions.tsx` (`f4b1545`, 16/16). 33 mutantes mortos, 3 mudanças legítimas passam. Gate local: lint e typecheck limpos, `npm test` 1725/1725 com piso OK, `check:migrations` PASS. Status Ready → Ready for Review. |
| 2026-12-07 | 1.0 | PR #99 mesclado (`78ca212`); CI do PR: run `47941085583` (`pull_request`, cabeça `2f5b73f`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1823 testes, `src/lib/**` 94.80%, 94.24% e 94.79% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47942211810` (`push`, `78ca212`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 1823 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed*. Plano atualizado (B-84 Concluída; linha nova B-89); anotação de fechamento no gate da REL-FIX-033. Status: Done | orquestrador (@devops) |

## QA Results

**Revisor:** Quinn (`@qa`), 2026-12-07, `local/b84` em `11906f7`, base `3ec824a`. Gate: `docs/qa/gates/REL-FIX-035-registro-de-obito-error-vazio-do-servidor.yml`. Evidências fora da árvore, em `/tmp/claude-0/s/933048846366/scratchpad/qa-b84/` (cópia `git archive` da cabeça com `web/node_modules` por link, conferida igual à cabeça no fim; scripts `comportamento.mts` e `mutantes.py`).

**Veredito: PASS**, com três achados low de teste, um low de documentação e três informativos, nenhum bloqueante.

**O que o `@qa` fez, de forma independente:**

- **Escopo:** 3 arquivos, igual à File List; no componente, só o `import` e a abertura e o fechamento de `withUsableServerError(` (+3 -2); diff vazio em todos os caminhos do AC8 (e em `.aiox-core`, `web/tsconfig.json`, `web/eslint.config.mjs`, `web/package.json`); nenhum teste existente com diff, nenhum `skip`, `only` ou `todo`; nenhum `console.` novo; busca do AC9 com 0 linhas no teste, no componente, nesta story e no gate.
- **Comportamento no fonte real:** os inicializadores de `const result` e `const copy` de `handleRegistrarObito`, extraídos por AST da base e da cabeça, rodados com a `requestJsonMutation` real e `fetch` falso: 592 combinações (37 valores de `error`, entre eles 19 brancos do `trim`, 10 não texto, 4 textos e 3 invisíveis, x 16 pares HTTP/`code`, conflito também com 400, 500 e 503). Base: 4 mensagens vazias e 304 em branco; cabeça: nenhuma. Textos conferidos letra a letra; texto com conteúdo volta sem aparar; invisíveis voltam como vieram (L-B73-1); decisão do ramo de verificação igual nas 592.
- **Vermelho e verde:** teste de `9e3086e` (idêntico ao da cabeça) contra o fonte de `3ec824a`: 7 de 16 falham, os mesmos relatados; cabeça 16/16.
- **Mutantes:** 28 da tabela da story, todos mortos; 14 próprios: 9 mortos (um deles, o módulo que apara o texto, só pela suíte, nos testes da `REL-FIX-033`), 2 equivalentes provados (`!result.id` nunca falso com `ok` verdadeiro; espaço no fim do título não aparece), 3 vivos com achado (M02, M03, M14).
- **Burlas contra o AC4:** 13 próprias; 8 acusadas (sombra por parâmetro com valor padrão, identificador por escape unicode, `var` em `catch`, `Object.defineProperty(result, ...)`, `result!`, parênteses extras, segundo argumento, `declare const`); 5 passam: `fetcher` próprio que guarda o corpo cru (TEST-RF35-02), mensagem do `toast` trocada por espaços e `Object.assign(copy, ...)` (TEST-RF35-01), `String.prototype.trim` trocado e alias em `tsconfig.json` (INFO-RF35-02, fora do alcance de uma prova por arquivo).
- **AC4 (h) por `toString()`:** passa com `--experimental-strip-types` (o runner do `npm test` e do CI, Node 22.18.0) e com `--experimental-transform-types`; falha com `jiti` e com transpilação para ES2017 (INFO-RF35-01, sem efeito hoje). Refatorações: escolha numa linha, `toast` com `title` e `message` explícitos e anotação de tipo passam; renomear `copy` ou `result`, aspas duplas e um `import type` a mais reprovam (falha fechada declarada, INFO-RF35-03).
- **Gate local na raiz:** `npm run lint` 0 sem aviso, `npm run typecheck` 0, `npm test` 1725/1725 com "Piso de cobertura: OK." (`src/lib/**` 94,80/94,24/94,79, 87/93; `src/app/api/**` 93,92/91,65/95,12, 21/21), `npm run check:migrations` PASS (45 arquivos).

**Desvios do `@dev`, julgados:** os 8 aceitos (detalhe no gate, `desvios_do_dev`); o 2 com INFO-RF35-01, o 4 com a nota de DOC-RF35-01, o 6 com a medição do `import type` (R07).

**Achados:**

| Id | Severidade | Resumo |
|---|---|---|
| TEST-RF35-01 | low | A chamada do `toast` do ramo de erro não é presa: tirar a mensagem (M03), trocar o tipo para sucesso (M14), trocar a mensagem por espaços (B04) ou alterar `copy` antes (B12) passa em tudo (resíduo do risco 3 e do L-B84-1, prendível pelo mesmo AST) |
| TEST-RF35-02 | low | Os argumentos de `requestJsonMutation` no óbito não são presos: um `fetcher` próprio que guarda o corpo cru e o lê no aviso passa (B01) |
| TEST-RF35-03 | low | A condição do ramo de verificação não é presa no fonte (M02, anterior à story; o diff não a toca) |
| DOC-RF35-01 | low | Dev Agent Record: "33 mutantes mortos" são 33 rodados (30 mortos e 3 legítimas que passam); "3 linhas mudadas" são 2 mudadas e 1 acrescentada; tabela de mutantes atribui Q12 e Q13 aos AC1 e AC2 |
| INFO-RF35-01 | info | AC4 (h) depende do transformador (o do CI é o mesmo) |
| INFO-RF35-02 | info | Burlas globais ou fora do arquivo (`String.prototype.trim`, alias em `tsconfig.json`) |
| INFO-RF35-03 | info | Falhas fechadas medidas, já declaradas no risco 4 |

**Condições:** COND-RF35-01 (CI do PR verde na cabeça mesclada), COND-RF35-02 (rebase sobre o `main` da hora e gate local refeito; nesta revisão o `main` remoto seguia em `256e53e`), COND-RF35-03 (navegador com o dono, não bloqueante).

**Não executado:** navegador e renderização do componente, CI, E2E do óbito, CodeRabbit (WSL), produção, `npm test` inteiro da base e dos mutantes mortos, `eslint` e `tsc` nos mutantes da story.

**Textos para o plano:** no gate, em `closure_proposals` (`b_84_implementada`, `b_89` para TEST-RF35-01 a 03, `closure_rel_fix_033`). Status da story não alterado pelo `@qa`.
