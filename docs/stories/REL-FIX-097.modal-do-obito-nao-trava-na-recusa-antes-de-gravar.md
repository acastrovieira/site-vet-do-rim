# REL-FIX-097: Registro de óbito: quando o servidor recusa antes de gravar por cota ou por autorização indisponível, o modal continua aberto, com os dados e o texto do servidor

**Status:** Draft (2026-12-15)
**Tipo:** correção de comportamento de tela (SDC) mais edição, por decisão do dono, de três guardrails existentes · **Data:** 2026-12-15
**Origem:** item **B-116** de `docs/plano-conclusao-2026-12.md` (origem: D3 do `@po` da `REL-FIX-063`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** a da linha é 0,2 d (palpite); com o que a recomendação do `@sm` põe junto (AC6 a AC8, ver "Junto, se couber"), **0,3 d** (palpite, não medido).
**Dependência:** B-101 (`REL-FIX-063`, mesclada) e B-89 (`REL-FIX-066`, mesclada pelo PR #134, merge `ec99ebd`, ancestral do `main` desta árvore; conferido com `git merge-base --is-ancestor`). Árvore do levantamento: `main` em `d7eba56`, worktree `wt-b116`, branch `local/b116`.
**Sem banco, sem migration, sem E2E.** Muda **uma linha** de código de produção (`TutorPetActions.tsx`) e quatro arquivos de teste existentes.

## Decisão do dono (registrada)

Em **2026-12-15**, na conversa do plano de conclusão (registrada em `docs/plano-conclusao-2026-12.md`, linha B-116, e em `docs/STATUS.md` §4): **aprovado** que o modal do registro de óbito **deixa de travar** quando o servidor responde 503 de cota (`RATE_LIMIT_UNAVAILABLE`) e 503 de autorização (`AUTHORIZATION_UNAVAILABLE`), **mantendo o texto do servidor**. Os demais resultados ambíguos e o `STATE_CONFLICT` **continuam travando**. **Não há textos próprios do óbito** (decisão do dono de 2026-12-08 na D7 da `REL-FIX-035`: "sem textos próprios no óbito; os avisos gerais ficam como estão"). O `@dev` não reformula nem acrescenta texto de tela.

## Problema

### Em linguagem simples

No registro de óbito, o modal pede data, motivo, observações e a digitação do nome do paciente. Se, ao confirmar, o servidor responde "não consegui conferir o limite de operações agora" (503 de cota) ou "não consegui conferir a sua autorização agora" (503 de autorização), o aviso aparece, mas o modal **trava**: os campos e os botões (inclusive "Cancelar" e "Fechar") ficam desligados até a pessoa recarregar a página, e a recarga **perde** data, motivo e observações já digitados (por leitura do código; não visto em navegador).

Essa trava existe para o caso em que não se sabe se o óbito foi gravado (tempo esgotado, erro 500): repetir às cegas poderia registrar duas vezes. Mas nesses dois códigos específicos o servidor **recusa antes de tocar no banco** (provado abaixo, por leitura e por execução). Não há dúvida sobre o que aconteceu: nada foi gravado. A trava só atrapalha, e o óbito é um fluxo clínico sem volta, em que digitar tudo de novo por causa de uma indisponibilidade passageira é o pior momento para perder o que foi escrito. A decisão do dono é destravar **só** nesses dois casos e **manter o texto que o servidor já manda**.

### No código (árvore `d7eba56`)

- `web/src/app/lab/tutores/[id]/TutorPetActions.tsx:116-121` (`handleRegistrarObito`, `:97`): `if (!result.ok || !result.id) {` e, dentro, a linha que trava:
  `:117` `if (isMutationOutcomeAmbiguous(result) || result.code === 'STATE_CONFLICT') {`, seguida de `:118` `releaseMutation = false`, `:119` `setRequiresVerification(true)`, `:120` `router.refresh()`. Sem `isMutationRefusedBeforeWrite`. `releaseMutation = false` impede o `finally` (`:149-154`) de liberar `mutationLocked`; `mutationLocked` desliga os campos (`:290`, `:303`, `:320`, `:337`, `:353`), o botão de confirmar (`:390`), "Cancelar" (`:381`), o "Fechar" (`:257`) e o `closeDisabled` do diálogo (`:63`). Por isso a trava dura até recarregar.
- `:122-136`: a escolha do aviso. `STATE_CONFLICT` usa o título "Situação do paciente alterada"; senão, `result.error` (já passado por `withUsableServerError`, `:105`) usa o título "Não foi possível registrar o óbito" e a mensagem **do servidor**; sem `error` utilizável, cai em `getMutationErrorCopy(result, 'paciente')`. Esta escolha **não muda** nesta story (é ela que "mantém o texto do servidor").
- A inativação do mesmo arquivo **já destrava** nesses dois códigos: `:172` `if ((isMutationOutcomeAmbiguous(result) && !isMutationRefusedBeforeWrite(result)) || result.code === 'STATE_CONFLICT') {` (`REL-FIX-046`, `REL-FIX-063`).
- O predicado: `web/src/lib/client-mutation.ts:119-121`, `isMutationRefusedBeforeWrite(result)` devolve `!result.ok && (result.code === 'AUTHORIZATION_UNAVAILABLE' || result.code === 'RATE_LIMIT_UNAVAILABLE')`. Decide **só pelo código exato**, sem olhar `status` nem `error` (documentação em `:110-118`). Usado hoje em `client-mutation.ts:127` (`getMutationErrorCopy`), `TutorForm.tsx:84`, `PacienteForm.tsx:119` e `TutorPetActions.tsx:172`. **Já está importado** em `TutorPetActions.tsx:11`; nenhum import novo.
- A rota: `web/src/app/api/pets/[id]/obito/route.ts`, na ordem: `:43-45` cliente do usuário e `authorizeClinicalRoute(supabase, { mutation: true })` (recusa por `authorizationFailureJson`, sem corpo de gravação); `:47` CSRF; `:50-62` cota (`consumeClinicalRateLimit`; `unavailable` devolve `{ ok: false, error: 'Não foi possível validar o limite da operação.', code: 'RATE_LIMIT_UNAVAILABLE' }` com 503 em `:57-62`); `:64-65` leitura e validação do corpo; `:67-72` consulta do paciente; `:106-111` paciente já em óbito devolve `STATE_CONFLICT` 409; `:117` **`createServiceClient()`**; `:118` `serviceClient.rpc('record_pet_death', ...)` (a única gravação). Os dois 503 em questão saem antes de `:117`.
- O texto que o servidor manda no 503 de autorização vem de `web/src/lib/server-api-response.ts:28-35` (`authorizationFailureJson`): `'Não foi possível validar a autorização'` (código e 503 vêm de `server-authorization.ts:80-82`, `:136-138` e `:215-217`).

## Prova de que a rota recusa antes de gravar

**Por leitura** (acima): autorização `:44`, cota `:50-62`, `createServiceClient()` `:117`. Os dois códigos só são emitidos em retornos que antecedem `:117`; `grep` por `RATE_LIMIT_UNAVAILABLE` e `AUTHORIZATION_UNAVAILABLE` em `web/src` mostra que a rota do óbito só os produz em `:59` (cota) e, via `authorizationFailureJson`, no retorno de `:45`. O mapeamento de erro da RPC (`mapRecordPetDeathError`, `web/src/lib/lab/pet-death.ts:76-`) só devolve `FORBIDDEN`, `NOT_FOUND`, `STATE_CONFLICT`, `VALIDATION` e o restante (não devolve nenhum dos dois códigos).

**Por execução, 503 de cota (já existe teste permanente):** `web/tests/unit/api-handlers-pets-obito.test.ts:253-267` (`cota negada → 429 ...; contador indisponível → 503; nada lido nem escrito`): status 503, `code` `RATE_LIMIT_UNAVAILABLE`, `assertNothingWritten` (zero cliente service role, zero RPC de serviço, zero storage). Esse teste **não** confere o texto de `error` (só `assertNoInternalDetail`).

**Por execução, 503 de autorização (feito pelo `@sm` nesta story; a linha do plano dizia "não executado"):** em cópia fora da árvore (`git archive HEAD`, `node_modules` por link), acrescentei ao `api-handlers-pets-obito.test.ts` um teste com o mesmo `setup`/`post` do arquivo e `tableErrors: { <tabela>: { code: '08006', message: 'connection failure' } }` para cada uma das **três** tabelas que a autorização consulta (`profiles`, `clinic_memberships`, `clinics`; mesma técnica de `clinic-required-routes.test.ts:210-220`). Para cada tabela: status **503**, `code` **`AUTHORIZATION_UNAVAILABLE`**, `error` exatamente `'Não foi possível validar a autorização'`, **zero** chamadas de cota, `assertNothingWritten` (zero cliente service role, zero RPC de serviço, zero storage). Resultado: `node --test --experimental-strip-types tests/unit/api-handlers-pets-obito.test.ts` com **14 testes, 14 aprovados, 0 falhas** (13 do arquivo mais a sonda). A sonda é descartável; o AC8 a transforma em teste permanente.

**Segunda linha de defesa (por leitura):** se, ao contrário do provado, um óbito já tivesse sido gravado e a pessoa repetisse, o servidor recusa o segundo registro: `route.ts:106-111` (`STATE_CONFLICT` 409) e a RPC com `FOR UPDATE` no paciente e `RAISE EXCEPTION ... 'pet_already_deceased'` (`supabase/migrations/20261119120000_pet_death_audit_workflow.sql:172` e `:179`), caso coberto em `api-handlers-pets-obito.test.ts:202` e na tabela `:228-236`. Ao contrário do cadastro (sem idempotência, `REL-FIX-046`), o óbito **não duplica**; o pior que uma repetição indevida causaria é um `STATE_CONFLICT`, que **trava** o modal e manda conferir.

## Os três guardrails que mudam por decisão (editados, não apagados)

Medido: com **só** a mudança de uma linha em `TutorPetActions.tsx:117` (protótipo em cópia), a suíte inteira roda **2681 testes (2680 da base mais a sonda), 2678 aprovados, 3 falham, e são exatamente estes três**. Todo o resto passa sem edição (`frontend-safety`, `guardrails/ui-e-textos`, `guardrails/status-paciente`, `lancamento-manual-mensagem-erro`, `server-error-text` e os demais).

| Guardrail | Onde (arquivo:linha) | O que pina hoje | O que passa a exigir |
|---|---|---|---|
| `REL-FIX-046 AC6` | `web/tests/unit/cadastro-autorizacao-indisponivel.test.ts:251-258` (o `doesNotMatch` está em `:257`) (`REL-FIX-046 AC6: óbito intocado (condição de hoje, sem o predicado novo)`) | no corpo de `handleRegistrarObito`, regex `/if \(isMutationOutcomeAmbiguous\(result\) \|\| result\.code === 'STATE_CONFLICT'\) \{\s*releaseMutation = false\s*setRequiresVerification\(true\)\s*router\.refresh\(\)/` (`:253-256`) e `assert.doesNotMatch(corpo, /isMutationRefusedBeforeWrite/)` (`:257`) | a regex da forma nova, com parênteses, igual à do inativar (`:245`): `if \(\(isMutationOutcomeAmbiguous\(result\) && !isMutationRefusedBeforeWrite\(result\)\) \|\| result\.code === 'STATE_CONFLICT'\) \{\s*releaseMutation = false\s*setRequiresVerification\(true\)\s*router\.refresh\(\)`; no lugar do `doesNotMatch`, `isMutationRefusedBeforeWrite` aparece **exatamente uma vez** no corpo (a do `if`); título do teste ajustado (ver D6) |
| `REL-FIX-035 AC4 (c)` | `web/tests/unit/obito-error-vazio.test.ts:337-356`, com a lista `FUNCOES_DO_RESULTADO = ['isMutationOutcomeAmbiguous', 'getMutationErrorCopy']` em `:310` | todo uso do identificador `result` em `handleRegistrarObito` é `result.ok`/`.id`/`.code`/`.error` ou **primeiro argumento** de uma função da lista (`:349-353`); qualquer outro reprova. Como `result` passa a ser argumento de `isMutationRefusedBeforeWrite(`, que não está na lista, o teste cai | acrescentar `'isMutationRefusedBeforeWrite'` a `FUNCOES_DO_RESULTADO`; o resto da lista fechada **fica igual** (desestruturação, `result['error']`, apelido, espalhamento, `as`, `result.status` e argumento de outra função continuam reprovando). Por coerência, acrescentar o mesmo nome ao conjunto de nomes proibidos de sombra do `AC4 (g)` (`:402`), que hoje lista as quatro funções de mutação |
| `REL-FIX-066 AC4 (k)` | `web/tests/unit/obito-error-vazio.test.ts:540-565` (`o if de verificação do óbito tem a condição e o corpo de hoje (edição prevista pela B-116)`) | exatamente um `if` cuja condição, por `plano`, é `isMutationOutcomeAmbiguous(result)\|\|result.code==='STATE_CONFLICT'` (`:545`); nenhum outro `if` usa `isMutationOutcomeAmbiguous` (`:553-554`); o bloco tem `releaseMutation=false`, `setRequiresVerification(true)` e `router.refresh()`, cada um uma vez (`:559-564`, aceita instruções extras: TEST-RF66-02) | a condição por `plano` passa a ser `(isMutationOutcomeAmbiguous(result)&&!isMutationRefusedBeforeWrite(result))||result.code==='STATE_CONFLICT'`; nenhum outro `if` do óbito usa `isMutationOutcomeAmbiguous` **nem** `isMutationRefusedBeforeWrite`; o bloco tem **exatamente** essas três instruções, nessa ordem, **sem nenhuma outra** (fecha o TEST-RF66-02, AC5 abaixo); a frase `b116` das mensagens de falha (`:542`) perde "Se a B-116 for aprovada..." e passa a citar a `REL-FIX-097` |

Há ainda **um espelho** que não é guardrail de fonte mas fica desatualizado: `obito-error-vazio.test.ts:236-241` (dentro do `REL-FIX-035 AC3`) compara `isMutationOutcomeAmbiguous(limpo) || limpo.code === 'STATE_CONFLICT'` com o mesmo cálculo no resultado cru, para provar que o `withUsableServerError` não muda a decisão. Continua verdadeiro para qualquer condição, mas descreve a decisão antiga; o `@dev` o atualiza para a decisão nova (AC1/AC5) e o `@po` confere (D6).

## Desenho proposto

### Opções

- **Opção A (recomendada, a menor possível): reutilizar o predicado que a inativação já usa.** Uma linha em `TutorPetActions.tsx:117`:
  `if ((isMutationOutcomeAmbiguous(result) && !isMutationRefusedBeforeWrite(result)) || result.code === 'STATE_CONFLICT') {`
  A forma é a mesma de `:172` (com parênteses), o import já existe (`:11`), a escolha do aviso (`:122-136`) não muda, `client-mutation.ts` não muda. A trava dos demais ambíguos e do `STATE_CONFLICT` fica como hoje, porque a nova condição só difere da antiga quando `isMutationRefusedBeforeWrite(result)` é verdadeiro e `code` é um dos dois (e então `code !== 'STATE_CONFLICT'`).
- **Opção B: ramo próprio antes do `if`.** `if (isMutationRefusedBeforeWrite(result)) { toast(...); return }` e o `if` antigo intacto. Mais código, duplica o `toast`, quebra o `AC4 (i)` da `REL-FIX-066` (exige **um** `toast` de erro, filho direto do bloco) e a prova de que `copy` só aparece em um lugar. Não recomendada.
- **Opção C: função pura compartilhada** (por exemplo `shouldLockAfterFailure(result)` em `client-mutation.ts`, usada pelo óbito e pelo inativar), o que permitiria testar a decisão por comportamento. Mexe em dois handlers e na biblioteca, e troca guardrails de forma exata por outros; maior que o item. Não recomendada agora.

### O que a pessoa vê em cada caso (Opção A; por leitura, não visto em navegador)

| Resposta do servidor | Modal | Texto do aviso (toast de erro) | Campos |
|---|---|---|---|
| 503 `RATE_LIMIT_UNAVAILABLE` (com `error` de hoje) | **aberto e liberado** (nada fica desabilitado; botão "Confirmar óbito"; sem o aviso "Não foi possível confirmar o resultado"; sem `router.refresh()`) | título "Não foi possível registrar o óbito", mensagem **do servidor**: "Não foi possível validar o limite da operação." | preservados (data, motivo, observações, nome digitado) |
| 503 `AUTHORIZATION_UNAVAILABLE` (com `error` de hoje) | **aberto e liberado**, igual | título "Não foi possível registrar o óbito", mensagem **do servidor**: "Não foi possível validar a autorização" | preservados |
| um dos dois códigos com `error` vazio ou em branco (caso sintético; a rota real não manda) | aberto e liberado | `getMutationErrorCopy`: cota, "Verificação do limite indisponível" / "O sistema não conseguiu verificar o limite de operações agora. Tente novamente em instantes."; autorização, "Autorização temporariamente indisponível" / "Nada foi salvo nesta tentativa: sua permissão não pôde ser confirmada agora. Os dados preenchidos continuam na tela. Aguarde um pouco e tente de novo." (`client-mutation.ts:127-137`) | preservados |
| outro ambíguo (`TIMEOUT`, `NETWORK`, `INVALID_RESPONSE`, qualquer `status >= 500` com outro código) | **travado** até recarregar (como hoje), com o aviso "Não foi possível confirmar o resultado..." e `router.refresh()` | texto do servidor ou "Confirmação pendente", como hoje | desabilitados |
| `STATE_CONFLICT` (409 ou 503 com esse código) | **travado** (como hoje), `router.refresh()` | "Situação do paciente alterada" e o texto do servidor ou a reserva | desabilitados |
| outra recusa não ambígua (400 `VALIDATION`, 401, 403, 404...) | aberto e liberado (como hoje) | texto do servidor ou `getMutationErrorCopy` (como hoje) | preservados |
| sucesso | fecha o modal e `router.refresh()` | "Óbito registrado em auditoria" | n/a |

Observação: o texto do 503 de autorização no óbito **não** diz "nada foi salvo" nem "os dados continuam na tela" (só o texto de reserva diz). É consequência direta da decisão do dono (manter o texto do servidor, sem textos próprios no óbito); ver D3.

## Critérios de Aceitação

Texto de produção só em `TutorPetActions.tsx:117`. Literais de teste escritos à mão, nunca importados do código de produção. Nenhum teste existente é apagado ou afrouxado; os três guardrails da tabela são **editados por decisão do dono de 2026-12-15** (esta decisão), cada um dizendo no próprio teste que foi editado pela `REL-FIX-097`.

1. **AC1 (a decisão de trava, por cadeia real; teste novo em `obito-error-vazio.test.ts`):** tabela com `requestJsonMutation` real e `fetch` falso (como o AC3 da `REL-FIX-063`), calculando `(isMutationOutcomeAmbiguous(r) && !isMutationRefusedBeforeWrite(r)) || r.code === 'STATE_CONFLICT'` e comparando com o esperado, escrito à mão: **não trava** em 503 `RATE_LIMIT_UNAVAILABLE` e 503 `AUTHORIZATION_UNAVAILABLE` (com texto, com `error` vazio e sem `error`); **trava** em 409 `STATE_CONFLICT`, 503 `STATE_CONFLICT`, 500 `DATABASE`, 500 `INTERNAL`, 503 com código desconhecido, 503 sem `code`, resposta não JSON (`INVALID_RESPONSE`), `TIMEOUT` e `NETWORK`; **não trava** (como hoje) em 400 `VALIDATION`, 401, 403 e 404. Prova o contrato das funções reais; a forma no fonte é do AC2.
2. **AC2 (a forma no fonte; edição do `REL-FIX-046 AC6`):** a linha da tabela acima: regex da forma nova, com parênteses, e `isMutationRefusedBeforeWrite` exatamente uma vez no corpo de `handleRegistrarObito`. O guardrail do inativar (`REL-FIX-046 AC5`, `:245`) passa **sem edição**.
3. **AC3 (edição do `REL-FIX-035 AC4 (c)`):** `'isMutationRefusedBeforeWrite'` na lista fechada `FUNCOES_DO_RESULTADO` (e no conjunto de sombras do `AC4 (g)`); o resto igual; os mutantes M12 a M14 (burlas de `result`) continuam reprovando.
4. **AC4 (edição do `REL-FIX-066 AC4 (k)`):** a linha da tabela acima, **inclusive** o endurecimento do bloco (só as três instruções, nessa ordem, sem outra: TEST-RF66-02), e a nova frase nas mensagens de falha.
5. **AC5 (o texto do servidor é mantido, edições em `obito-error-vazio.test.ts`):** o `AC2` da `REL-FIX-035` (tabela `RECUSA_POR_CODIGO`, `:178-186`) ganha a linha `[503, 'AUTHORIZATION_UNAVAILABLE', <aviso de autorização de reserva>]` (a de cota já existe na linha `[503, 'RATE_LIMIT_UNAVAILABLE', COTA_INDISPONIVEL]`) e `RECUSA_COM_TEXTO` (`:197-204`) ganha `[503, 'RATE_LIMIT_UNAVAILABLE', 'Não foi possível validar o limite da operação.', <o mesmo>]` e `[503, 'AUTHORIZATION_UNAVAILABLE', 'Não foi possível validar a autorização', <o mesmo>]`, com título `Não foi possível registrar o óbito` (literal à mão). A contagem do `REL-FIX-035 AC3` (`:227`, `2 * 20 + 7 * 5 + 5`) é recalculada pelo `@dev`, e o espelho de `:236-241` passa a usar a decisão nova (ver acima). A `escolha` copiada (`:83`) e o `AC4 (h)` **não mudam**: a escolha do aviso continua a mesma; o `AC6` da `REL-FIX-035` (textos intactos, contagens) passa sem edição (nenhum texto de tela novo).
6. **AC6 (o modal e os campos ficam como estão na recusa; guardrail de fonte novo):** em `handleRegistrarObito`, por AST: (a) `setDeathModal(` aparece **exatamente uma vez**, com argumento `false`, e depois de `releaseMutation = false` e do `toast` de sucesso (o modal só fecha no sucesso); (b) nenhuma chamada de `setDeathDate`, `setDeathPreset`, `setDeathReason`, `setDeathNotes` nem `setDeathConfirm` no handler (os campos não são limpos nem trocados em nenhuma resposta); (c) `setRequiresVerification(` aparece **exatamente uma vez** (dentro do `if` de verificação) e `router.refresh()` **exatamente duas** (esse `if` e o sucesso). O análogo para o inativar (TEST-RF63-02 e TEST-RF46-02): em `handleExcluirPet`, `setDeleteModal(` exatamente uma vez, com `false`, depois do `toast` de sucesso. (a) e (c) fecham a Q12 do gate da `REL-FIX-063`.
7. **AC7 (exatamente dois `toast` no óbito; TEST-RF66-04):** teste novo: `handleRegistrarObito` tem **exatamente dois** `toast(` (um `type: 'error'`, um `type: 'success'`), sem editar o `AC4 (i)`.
8. **AC8 (o contrato da rota do óbito em teste permanente; `api-handlers-pets-obito.test.ts`):** (a) teste novo de autorização indisponível, a sonda do `@sm` tornada permanente: para `profiles`, `clinic_memberships` e `clinics` com erro `08006`, status 503, `code` `AUTHORIZATION_UNAVAILABLE`, `error` `'Não foi possível validar a autorização'`, `ctx.rateLimitCalls()` vazio, `assertNothingWritten`; (b) o teste existente de `:253-267` ganha, no ramo `unavailable`, a conferência do `error` exato `'Não foi possível validar o limite da operação.'` (hoje só confere o `code`). Sem tocar nas rotas.
9. **AC9 (nada fora do escopo):** `git diff` toca só `web/src/app/lab/tutores/[id]/TutorPetActions.tsx` (**uma linha**), `web/tests/unit/obito-error-vazio.test.ts`, `web/tests/unit/cadastro-autorizacao-indisponivel.test.ts`, `web/tests/unit/api-handlers-pets-obito.test.ts` e esta story. **Não** toca `client-mutation.ts`, `server-error-text.ts`, as rotas (`web/src/app/api/**`), `server-authorization.ts`, `server-api-response.ts`, `TutorForm.tsx`, `PacienteForm.tsx`, `supabase/`, `web/tests/e2e/` nem `coverage-floor.json`. Nenhum texto de tela muda (`REL-FIX-035 AC6` e `REL-FIX-046`/`063` passam sem edição).
10. **AC10 (vermelho antes, verde depois):** o `@dev` escreve primeiro os testes (AC1, AC2, AC3, AC4, AC5, AC6, AC7) e registra que **falham** contra o código de hoje (a condição antiga), e passam depois da linha nova. O AC8 e os controles do AC1 (travas que ficam) passam antes e depois.
11. **AC11 (mutantes):** cada mutante da seção seguinte, **um por vez em cópia fora da árvore**, reprova o teste indicado; as refatorações devem passar.
12. **AC12 (gate de saída):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK." e `npm run check:migrations` PASS. A base medida em `d7eba56` é **2680** testes (a cópia do `@sm` mostrou 2681 com a sonda); o `@dev` registra a base medida no worktree e a contagem final. Os três guardrails editados aparecem **verdes**, não removidos nem pulados.
13. **AC13 (invisíveis e PII):** teste, componente e story sem caractere invisível literal (o `AC9` da `REL-FIX-035` já varre o teste, o componente, a story dela e o gate dela; o `@dev` varre também esta story); só literais sintéticos já usados; nenhum log novo.

## Mutantes e refatorações que `@dev` e `@qa` devem conferir

Um por vez, em cópia fora da árvore (`git archive HEAD`), nunca na árvore. "Hoje" é o código de `d7eba56`; todos devem reprovar **depois** da implementação, no teste indicado. **Nada abaixo foi executado pelo `@sm`** (só o protótipo da linha nova, que derrubou exatamente os três guardrails; ver "Não conferido").

| Id | Mutação | Deve reprovar |
|---|---|---|
| M1 | destravar também o `STATE_CONFLICT`: `if (isMutationOutcomeAmbiguous(result) && !isMutationRefusedBeforeWrite(result)) {` | AC1 (409 e 503 `STATE_CONFLICT`), AC2, AC4 |
| M2 | destravar **todo** ambíguo: `if (result.code === 'STATE_CONFLICT') {` | AC1 (500, 503 outro, `TIMEOUT`, `NETWORK`, `INVALID_RESPONSE`), AC2, AC4 |
| M3 | `\|\|` no lugar do `&&` (`isMutationOutcomeAmbiguous(result) \|\| !isMutationRefusedBeforeWrite(result)`: trava `VALIDATION`, `FORBIDDEN`) | AC1, AC2, AC4 |
| M4 | destravar só a cota: `... && result.code !== 'RATE_LIMIT_UNAVAILABLE'` | AC1 (503 de autorização), AC2, AC4 |
| M5 | destravar só a autorização: `... && result.code !== 'AUTHORIZATION_UNAVAILABLE'` | AC1 (503 de cota), AC2, AC4 |
| M6 | trocar o texto do servidor por texto próprio: `const copy = isMutationRefusedBeforeWrite(result) ? getMutationErrorCopy(result, 'paciente') : ...` | `REL-FIX-035 AC4 (h)` (cópia presa ao fonte), AC5 (503 com texto do servidor) |
| M7 | fechar o modal na recusa: `if (isMutationRefusedBeforeWrite(result)) setDeathModal(false)` antes da trava | AC6 (a), `AC4 (k)` (outro `if` com o predicado) |
| M8 | limpar o formulário na recusa: `setDeathReason('')` (ou `setDeathNotes`, `setDeathConfirm`, `setDeathDate`, `setDeathPreset`) no ramo de erro | AC6 (b) |
| M9 | `router.refresh()` extra fora do `if` de verificação (recarrega e perde o digitado, a depender do estado do servidor) | AC6 (c) |
| M10 | `releaseMutation = true` (ou `setRequiresVerification(false)`, ou `return`) acrescentado ao bloco do `if` de verificação | AC4 (bloco só com as três instruções; fecha Q03, Q04 e Q05 do gate da `REL-FIX-066`) |
| M11 | `isMutationRefusedBeforeWrite` alargado em `client-mutation.ts` (por exemplo, também `status >= 500`) | AC1 e `cadastro-autorizacao-indisponivel.test.ts` (AC3 da `REL-FIX-046`/`063`), fora dos arquivos desta story |
| M12 | `const { error } = result`, `result['error']` ou `const r = result` no óbito (burlas de `result`) | `REL-FIX-035 AC4 (c)` (continua reprovando) |
| M13 | `isMutationRefusedBeforeWrite({ ...result })` ou `isMutationRefusedBeforeWrite(copy)` | `REL-FIX-035 AC4 (c)` (primeiro argumento tem de ser o identificador `result`) e AC2 (forma exata) |
| M14 | sombra local `const isMutationRefusedBeforeWrite = () => true` | `AC4 (g)` ampliado |
| M15 | segundo `if` no óbito com `isMutationRefusedBeforeWrite` (decisão duplicada) | AC2 (exatamente uma ocorrência), `AC4 (k)` |
| M16 | a rota cria o cliente service role antes da cota ou da autorização (`createServiceClient()` movido para antes de `:44`) | AC8 e o teste existente de `:253-267` (`assertNothingWritten`) |
| M17 | a rota troca o `code` ou o `status` do 503 de autorização | AC8 (a) |
| M18 | a rota passa a gravar antes de devolver o 503 de cota | teste existente de `:253-267` e AC8 (b) |
| R1 | o `if` reescrito em linha única ou com quebras de linha diferentes (mesma condição) | **passa** (a comparação usa `plano`) |
| R2 | acrescentar um comentário dentro do bloco do `if` de verificação | **passa** (a AST ignora comentários) |
| R3 | trocar o texto de uma mensagem de falha dos testes | **passa** |

## Tarefas (ordem TDD)

- [ ] **1. Medir a base** no worktree (`npm test`: total, piso) e registrar.
- [ ] **2. Testes primeiro (vermelhos).** AC1, AC2 (edição do `REL-FIX-046 AC6`), AC3 (`REL-FIX-035 AC4 (c)` e `(g)`), AC4 (`REL-FIX-066 AC4 (k)`), AC5, AC6 e AC7; registrar que falham contra o código de hoje e quais. AC8 passa antes e depois (controle).
- [ ] **3. A linha de produção.** `TutorPetActions.tsx:117` com a forma do desenho A, **nada mais** (sem texto novo, sem outro arquivo de `src/`). Rodar os testes verdes.
- [ ] **4. Mutantes e refatorações.** M1 a M18 e R1 a R3, um por vez em cópia fora da árvore, registrando o teste que caiu.
- [ ] **5. Vizinhos sem edição.** `frontend-safety`, `guardrails/ui-e-textos`, `guardrails/status-paciente`, `lancamento-manual-mensagem-erro`, `server-error-text`, `mensagens-de-erro-compartilhadas` e `cadastro-autorizacao-indisponivel` (fora do `AC6` editado) passam sem edição.
- [ ] **6. Gate local** (AC12) e varredura de invisíveis (AC13).
- [ ] **7. Story:** marcar tarefas, File List real e Dev Agent Record (sem mexer em AC, escopo nem título).

## Riscos

1. **Duplo registro de óbito (fluxo clínico sem volta).** Se a pessoa repetir depois de um 503 que **na verdade gravou**, o óbito seria registrado duas vezes? **Não acontece nesses dois códigos:** (a) a rota só emite `RATE_LIMIT_UNAVAILABLE` (`:59`) e `AUTHORIZATION_UNAVAILABLE` (`:45`) **antes** de `createServiceClient()` (`:117`) e da RPC (`:118`): provado por leitura e por execução (cota: `:253-267`; autorização: sonda do `@sm` nas três tabelas, e o AC8 a torna permanente), com zero cliente service role, zero RPC de serviço e zero storage; (b) o predicado decide pelo **código exato**, e uma resposta sem esse código (tempo esgotado, rede, corpo não JSON, 500, 503 de plataforma) segue **travando** (AC1); (c) mesmo que um dia a ordem da rota mudasse, o AC8 e o teste de `:253-267` quebram (M16 a M18), e o servidor ainda recusa o segundo óbito (`route.ts:106-111`, RPC `FOR UPDATE` e `pet_already_deceased`), devolvendo `STATE_CONFLICT`, que **trava**. **Risco residual declarado:** se uma camada fora da rota (proxy, rede, extensão) fabricasse um corpo com um desses dois códigos num óbito já gravado, o modal destravaria; a repetição cairia no `STATE_CONFLICT` e travaria. Não conferido que isso nunca ocorra (ver "Não conferido"); não há nada no código que emita esses códigos fora das rotas.
2. **Texto do 503 de autorização no óbito.** Mostra "Não foi possível registrar o óbito" com "Não foi possível validar a autorização", sem dizer que nada foi salvo e que pode tentar de novo. É o que a decisão do dono pede ("manter o texto do servidor"). Pessoa pode hesitar; não causa dano. D3.
3. **Repetições seguidas esgotam a cota.** Destravar convida a clicar de novo enquanto a cota está indisponível; cada clique é uma chamada. A cota é por usuário e escopo (`CLINICAL_RATE_LIMIT_SCOPES.petsMutation`); em 429 o modal já continua aberto hoje (`RATE_LIMITED` não é ambíguo). Não conferido o efeito de muitas repetições.
4. **Guardrails de forma exata falham fechados.** Reescrever a condição de outro jeito (mesmo equivalente) reprova o teste; é o desenho da família (`REL-FIX-046`, `066`). R1 a R3 mostram o que passa.
5. **`isMutationRefusedBeforeWrite` é compartilhado.** Alargar o predicado muda os quatro pontos de uso, incluindo o óbito; M11 prende isso por fora desta story, e o AC1 prende o óbito.

## Junto, se couber (recomendação do `@sm`; a decisão é do `@po`, D2)

| Item | Onde | Recomendação | Motivo |
|---|---|---|---|
| **TEST-RF63-02** (modal do inativar aberto na recusa) | guardrail no corpo de `handleExcluirPet` | **dentro** desta story (AC6, segunda parte) | mesma AST e mesmo arquivo de teste do AC6; a questão do óbito e a do inativar são o mesmo contrato ("recusa antes de gravar deixa o modal aberto"); custo marginal pequeno |
| **TEST-RF66-02** (instruções extras no bloco do `if` de verificação) | `obito-error-vazio.test.ts`, `AC4 (k)` | **dentro** (AC4) | o `AC4 (k)` é reescrito de qualquer forma; deixá-lo aceitando `releaseMutation = true` no bloco desfaria a decisão nova |
| **TEST-RF66-04** (terceiro `toast` de outro `type`) | `obito-error-vazio.test.ts` | **dentro** (AC7) | o gate sugeriu "se a B-116 editar o arquivo, exigir exatamente dois `toast`"; é um teste pequeno |
| **TEST-RF63-01** (contrato 503 de cota das rotas de cadastro e de inativar) | `web/tests/unit/iter003-tutores-pets-routes.test.ts` (hoje `:225-237` só confere o 503 de `POST /api/pets`, sem `code` nem `error`; nada para `POST /api/tutores` nem `PATCH /api/pets/[id]`) | **fora**: linha nova **B-146** | outro arquivo de teste, três rotas, nenhuma relação com o componente; inflaria a story |
| **TEST-RF66-01** (`return` sob `if` antes do `toast` de erro) e **TEST-RF66-03** (sombra local de `toast`) | `obito-error-vazio.test.ts` | **fora**: linha nova **B-147** | endurecimento do `AC4 (i)` e do `(g)` que não tem relação com a decisão do dono; mesma classe "sabotagem deliberada" do gate; junto de B-147 cabe `router` no conjunto de sombras |
| (reserva) | | **B-148 não usada** | sem necessidade; fica livre |

Textos propostos para o plano (linhas físicas únicas, 6 colunas, 7 barras; para o `@po` decidir e o orquestrador aplicar):

`| B-146 | Contrato 503 de cota das rotas de cadastro e de inativar em teste permanente (TEST-RF63-01, low, gate da REL-FIX-063): em web/tests/unit/iter003-tutores-pets-routes.test.ts, para POST /api/tutores, POST /api/pets e PATCH /api/pets/[id], cota indisponível dá 503 com code RATE_LIMIT_UNAVAILABLE, error não vazio, zero cliente service role e zero RPC de gravação (hoje só o POST /api/pets confere o 503, sem code nem error; Q8 e Q9 do gate passam a suíte inteira). Só teste; nenhuma rota muda. Baixa prioridade. Origem: REL-FIX-097 (junto, se couber) | `@sm` `@po` `@dev` `@qa` | B-116 | 0,1 d (palpite) | Os três contratos prendem status, code, error e a ausência de gravação; os mutantes Q8 e Q9 do gate morrem; nenhum teste existente afrouxado; lint, typecheck e test verdes |`

`| B-147 | Endurecer a prova por fonte do aviso de erro do óbito (TEST-RF66-01 e TEST-RF66-03, low, gate da REL-FIX-066): em web/tests/unit/obito-error-vazio.test.ts, proibir saída de fluxo (return, throw) entre const copy e o toast de erro em handleRegistrarObito (Q02) e sombra local de toast e de router no arquivo (Q07). Só teste. Baixa prioridade. Origem: REL-FIX-097 (junto, se couber) | `@sm` `@po` `@dev` `@qa` | B-116 | 0,1 d (palpite) | Q02 e Q07 do gate da REL-FIX-066 morrem; refatorações legítimas passam; nenhum teste existente afrouxado; lint, typecheck e test verdes |`

Texto proposto para a linha **B-116** depois da implementação (substitui a de hoje; no mesmo padrão): "Implementada em <data>, story `REL-FIX-097`: no registro de óbito, o 503 `RATE_LIMIT_UNAVAILABLE` e o 503 `AUTHORIZATION_UNAVAILABLE` deixam o modal aberto e liberado, com o texto do servidor e os campos preservados; os demais ambíguos e o `STATE_CONFLICT` continuam travando; a rota recusa antes de gravar nos dois casos (executado, cota e autorização, teste permanente); `REL-FIX-046 AC6`, `REL-FIX-035 AC4 (c)` e `REL-FIX-066 AC4 (k)` editados por decisão do dono de 2026-12-15; TEST-RF63-02, TEST-RF66-02 e TEST-RF66-04 junto; TEST-RF63-01 em B-146; TEST-RF66-01 e TEST-RF66-03 em B-147." (completar com o resultado do gate e do CI.)

## Fora de escopo

- O texto próprio do óbito (D7 da `REL-FIX-035`): nenhum texto de tela muda, nenhum aviso novo, nenhuma mudança em `getMutationErrorCopy`.
- Idempotência de `create_tutor`, `create_pet` e das demais mutações; o épico do vínculo tutor→veterinário.
- Qualquer mudança nas rotas, em `client-mutation.ts`, em `server-error-text.ts`, em `TutorForm.tsx`, `PacienteForm.tsx`, no banco ou nos E2E.
- Renderizar o componente (o harness só faz o primeiro render do servidor; `L-B84-1` da `REL-FIX-035` continua valendo: a prova do componente é por fonte e por funções reais).
- Outros ambíguos do óbito (`TIMEOUT`, `NETWORK`, `INVALID_RESPONSE`, 5xx): continuam travando por decisão do dono.
- Nenhuma ação em produção, nenhum runbook, nenhuma credencial.

## Não conferido

- **Nada foi visto em navegador.** Como o modal fica (aberto, campos preenchidos, botão habilitado) e o texto na tela são **leitura do código**. Não há forma segura de provocar um 503 de cota ou de autorização em produção; verificação em navegador só em ambiente de teste, com a rota interceptada ou a cota forçada (D5).
- Os mutantes M1 a M18 e R1 a R3 **não foram executados** pelo `@sm` (a tabela diz o que `@dev` e `@qa` devem conferir). Executado pelo `@sm`: a sonda do 503 de autorização (14/14 no arquivo da rota, em cópia) e o protótipo da linha nova (suíte inteira em cópia: 2681 testes, 2678 aprovados, 3 falhas, exatamente `REL-FIX-046 AC6`, `REL-FIX-035 AC4 (c)` e `REL-FIX-066 AC4 (k)`).
- `lint`, `typecheck` e `npm run check:migrations` **não foram rodados** (o worktree não tem `node_modules`; a cópia usou um link); só `node --test`.
- Que **nenhuma camada fora da rota** (proxy da Vercel, rede, extensão do navegador) produza um corpo com esses dois códigos num óbito já gravado; no código não há emissor fora das rotas (`grep` em `web/src`), mas o ambiente de produção não foi visto.
- O comportamento sob muitas repetições seguidas (Risco 3) e o efeito do novo clique sobre a cota.
- Se a RPC `record_pet_death` em produção tem o mesmo corpo da migration `20261119120000` (a `STATUS.md` é a fonte das migrations aplicadas; não relido aqui).
- Cobertura de piso: nenhum arquivo de `src/` com lógica nova (uma condição), efeito esperado nulo; não medido.

## Invariantes respeitados

Migrations append-only (nenhuma migration tocada). Tenancy por `clinic_id` e membership: nenhuma regra de autorização, de cota ou de tenancy muda; a recusa continua sendo do servidor (a tela só passa a **não travar** quando o servidor diz que nada foi gravado). Service role só depois de autorizar: provado de novo (AC8). Sem PII em logs, eventos ou relatórios: dados sintéticos (`Pet Sintetico`), nenhum log novo. Calculadoras e produção: intocadas; nada em produção sem runbook e sem confirmação do dono. Nenhum valor clínico novo. Nenhum teste existente apagado ou afrouxado: os três guardrails são editados por decisão do dono, e a decisão está nesta story.

## Divergências entre a linha B-116 e o código

1. **`AUTHORIZATION_UNAVAILABLE`:** a linha diz "tem a mesma ordem por leitura (autorização em `:44`), não executado". **Executado nesta story** (sonda do `@sm`, três tabelas, 503 sem cota, sem cliente service role e sem RPC).
2. A linha cita o texto do servidor só da cota ("Não foi possível validar o limite da operação."). O texto do 503 de autorização é **"Não foi possível validar a autorização"** (`server-api-response.ts:34`), mais curto e sem a informação "nada foi salvo" (D3).
3. A linha diz que o `AC4 (c)` da `REL-FIX-035` "exige mudar". Confirmado e **precisado**: o que cai é a lista fechada `FUNCOES_DO_RESULTADO` (`obito-error-vazio.test.ts:310`), porque `result` passa a ser argumento de `isMutationRefusedBeforeWrite`. Além dos três nomeados, **ficam desatualizados sem falhar**: o conjunto de sombras do `AC4 (g)` (`:402`), a contagem e o espelho do `REL-FIX-035 AC3` (`:227`, `:236-241`) e as mensagens de falha do `AC4 (k)` (`:542`, que citam a B-116).
4. As referências de linha da B-116 conferem nesta árvore: `TutorPetActions.tsx:117`, `obito/route.ts:50-61` (a ramificação de `unavailable` vai até `:62`), `createServiceClient()` em `:117`, `api-handlers-pets-obito.test.ts:253-267`. A B-89 (`REL-FIX-066`) **está mesclada** (PR #134, `ec99ebd`).
5. A linha diz "Junto, se couber: ... TEST-RF63-02, mesmo arquivo". O guardrail do inativar fica em **teste** (`obito-error-vazio.test.ts` ou `cadastro-autorizacao-indisponivel.test.ts`), e o componente é o mesmo; já o TEST-RF63-01 vive em **outro arquivo** (`iter003-tutores-pets-routes.test.ts`), por isso a recomendação de linha própria (B-146).

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1 — Desenho: Opção A** (uma linha, predicado reaproveitado). Motivo: menor possível, mesma forma da inativação (`:172`), sem texto novo, sem tocar a biblioteca, mantém o `AC4 (i)` (um só `toast` de erro). Alternativas B e C descritas acima, não recomendadas.
- **D2 — O que vai junto:** TEST-RF63-02, TEST-RF66-02 e TEST-RF66-04 **dentro** (AC4, AC6, AC7); TEST-RF63-01 em **B-146**; TEST-RF66-01 e TEST-RF66-03 em **B-147**; B-148 livre. Motivo: os de dentro compartilham arquivo e AST com os guardrails que a decisão já obriga a editar; os de fora mudam de arquivo ou não têm relação com a decisão. Se o `@po` preferir tudo dentro, a estimativa sobe de 0,3 d para cerca de 0,4 d (palpite); se preferir só o mínimo, 0,2 d e RF63-02, RF66-02 e RF66-04 viram linhas novas.
- **D3 — Texto do 503 de autorização no óbito.** Proposta: **manter** "Não foi possível validar a autorização" (decisão do dono: texto do servidor, sem textos próprios no óbito). Motivo: a mudança exigiria texto novo do dono. Pergunta **não bloqueante** ao dono: aceita que, só no óbito, esse 503 não diga "nada foi salvo; os dados continuam na tela" como no cadastro? Se quiser, vira linha própria; não bloqueia a story.
- **D4 — AC8 dentro da story** (teste permanente do 503 de autorização na rota do óbito e conferência do `error` da cota). Motivo: a segurança da decisão (nada gravado) apoia-se nesse contrato; hoje a autorização só foi lida e agora executada, e sem teste permanente o contrato poderia mudar sem aviso (M16 a M18).
- **D5 — Verificação em navegador.** Proposta: **não incluir** E2E nem teste de navegador nesta story; registrar como "não visto em navegador". Alternativa: verificação manual do dono em ambiente de teste com a cota forçada. Motivo: o harness só renderiza no servidor, os E2E existentes não cobrem o modal do óbito (`tests/e2e` só tem a recusa por API), e não há como forçar 503 em produção sem runbook.
- **D6 — Nomes dos testes editados.** Proposta: manter o prefixo do id (`REL-FIX-046 AC6`, `REL-FIX-035 AC4 (c)`, `REL-FIX-066 AC4 (k)`) e acrescentar ao título "(editado pela REL-FIX-097, decisão do dono de 2026-12-15)"; o espelho de `:236-241` atualizado junto. Motivo: gates e plano citam esses ids pelo nome.
- **D7 — Estimativa:** 0,3 d (palpite) com a recomendação de D2; ajustar a linha B-116 do plano de 0,2 d para 0,3 d ao validar.

## Estimativa

0,3 d (palpite): uma linha de código, quatro arquivos de teste existentes editados ou ampliados (três guardrails, tabelas do `AC2`/`AC3` da `REL-FIX-035`, AC6, AC7 e AC8), mutantes M1 a M18 em cópia. Não medido.

## File List (prevista pelo `@sm`)

| Arquivo | Mudança |
|---|---|
| `web/src/app/lab/tutores/[id]/TutorPetActions.tsx` | uma linha (`:117`, a condição do `if` de verificação) |
| `web/tests/unit/obito-error-vazio.test.ts` | AC1, AC3, AC4, AC5, AC6, AC7; edição de `AC4 (c)`, `(g)`, `(k)`, tabelas do `AC2`, contagem e espelho do `AC3` |
| `web/tests/unit/cadastro-autorizacao-indisponivel.test.ts` | edição do `REL-FIX-046 AC6` (`:251-258`) |
| `web/tests/unit/api-handlers-pets-obito.test.ts` | AC8 (teste novo de autorização indisponível; conferência do `error` da cota) |
| `docs/stories/REL-FIX-097.modal-do-obito-nao-trava-na-recusa-antes-de-gravar.md` | esta story |
| (orquestrador, depois) `docs/plano-conclusao-2026-12.md`, `docs/STATUS.md`, `docs/qa/gates/REL-FIX-097-*.yml` | linha B-116 e, se aprovadas, B-146 e B-147; gate do `@qa` |

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Objetivo e contexto | OK | Problema em linguagem simples e no código com arquivo:linha; decisão do dono citada; origem e dependências |
| 2. Orientação técnica | OK | Uma linha de produção; opções A, B e C; forma exata; tabela do que a pessoa vê |
| 3. Referências | OK | Arquivos e linhas conferidos nesta árvore (`d7eba56`); B-89 mesclada conferida; testes e linhas dos três guardrails |
| 4. Autocontida | OK | Prova por execução (autorização e cota), protótipo da linha nova na suíte inteira; "Não conferido" explícito |
| 5. Testes | OK | AC1 a AC13 testáveis; mutantes e refatorações com o teste que cai; ordem TDD; vermelho antes e verde depois |
| 6. CodeRabbit | N/A | Sem seção de CodeRabbit nas stories deste projeto |

Resultado: **GO para o `@po`**, com D1 a D7 abertas. Olhar primeiro a D2 (o que vai junto) e a D3 (texto do 503 de autorização no óbito).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Rascunho (Draft) da story, com a sonda do 503 de autorização e o protótipo da linha nova medidos em cópia | `@sm` (River) |
