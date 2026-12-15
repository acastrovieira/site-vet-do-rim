# REL-FIX-097: Registro de óbito: quando o servidor recusa antes de gravar por cota ou por autorização indisponível, o modal continua aberto, com os dados e o texto do servidor

**Status:** Done (2026-12-15; PR #171, `93c9e9f`)
**Tipo:** correção de comportamento de tela (SDC) mais edição, por decisão do dono, de três guardrails existentes · **Data:** 2026-12-15
**Origem:** item **B-116** de `docs/plano-conclusao-2026-12.md` (origem: D3 do `@po` da `REL-FIX-063`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** a da linha é 0,2 d (palpite); com o que a recomendação do `@sm` põe junto (AC6 a AC8, ver "Junto, se couber"), **0,3 d** (palpite, não medido).
**Dependência:** B-101 (`REL-FIX-063`, mesclada) e B-89 (`REL-FIX-066`, mesclada pelo PR #134, merge `ec99ebd`, ancestral do `main` desta árvore; conferido com `git merge-base --is-ancestor`). Árvore do levantamento: `main` em `d7eba56`, worktree `wt-b116`, branch `local/b116`.
**Sem banco, sem migration, sem E2E.** Muda **uma linha** de código de produção (`TutorPetActions.tsx`) e três arquivos de teste existentes (`obito-error-vazio.test.ts`, `cadastro-autorizacao-indisponivel.test.ts`, `api-handlers-pets-obito.test.ts`). O texto exato de cada mudança está em "Textos exatos e regra de parada do gate" (fixado pelo `@po`, medido em cópia).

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

1. **AC1 (a decisão de trava, por cadeia real; teste novo `REL-FIX-097 AC1` em `obito-error-vazio.test.ts`; ajustado pelo `@po`):** a cópia escrita à mão `trava` da condição do `if` de verificação, aplicada ao resultado de `requestJsonMutation` real com `fetch` falso (embrulhado em `withUsableServerError` quando o fonte embrulha), dá o esperado escrito à mão nos **20 casos** de `TRAVA_CASOS`: **não trava** em 503 `RATE_LIMIT_UNAVAILABLE` e 503 `AUTHORIZATION_UNAVAILABLE` (com texto, com `error` vazio e sem `error`); **trava** em 409 `STATE_CONFLICT`, 503 `STATE_CONFLICT`, 500 `DATABASE`, 500 `INTERNAL`, 503 com código desconhecido, 503 com o código em minúsculas, 503 sem `code`, 503 com corpo não JSON, `TIMEOUT` e `NETWORK`; **não trava** (como hoje) em 400 `VALIDATION`, 401, 403 e 404. O mesmo teste prende a cópia ao fonte: exatamente um `if` de `handleRegistrarObito` tem, por `plano`, a condição da cópia (sem isso o AC1 só provaria a cópia, e nenhum mutante do componente o derrubaria). Texto exato na seção do `@po`.
2. **AC2 (a forma no fonte; edição do `REL-FIX-046 AC6`):** a linha da tabela acima: regex da forma nova, com parênteses, e `isMutationRefusedBeforeWrite` exatamente uma vez no corpo de `handleRegistrarObito`. O guardrail do inativar (`REL-FIX-046 AC5`, `:245`) passa **sem edição**.
3. **AC3 (edição do `REL-FIX-035 AC4 (c)`):** `'isMutationRefusedBeforeWrite'` na lista fechada `FUNCOES_DO_RESULTADO` (e no conjunto de sombras do `AC4 (g)`); o resto igual; os mutantes M12 a M14 (burlas de `result`) continuam reprovando.
4. **AC4 (edição do `REL-FIX-066 AC4 (k)`):** a linha da tabela acima, **inclusive** o endurecimento do bloco (só as três instruções, nessa ordem, sem outra: TEST-RF66-02), e a nova frase nas mensagens de falha.
5. **AC5 (o texto do servidor é mantido, edições em `obito-error-vazio.test.ts`):** o `AC2` da `REL-FIX-035` (tabela `RECUSA_POR_CODIGO`, `:178-186`) ganha a linha `[503, 'AUTHORIZATION_UNAVAILABLE', AUTORIZACAO_INDISPONIVEL]` (constante nova, escrita à mão) (a de cota já existe na linha `[503, 'RATE_LIMIT_UNAVAILABLE', COTA_INDISPONIVEL]`) e `RECUSA_COM_TEXTO` (`:197-204`) ganha `[503, 'RATE_LIMIT_UNAVAILABLE', 'Não foi possível validar o limite da operação.', <o mesmo>]` e `[503, 'AUTHORIZATION_UNAVAILABLE', 'Não foi possível validar a autorização', <o mesmo>]`, com título `Não foi possível registrar o óbito` (literal à mão). A contagem do `REL-FIX-035 AC3` (`:227`) passa de `2 * 20 + 7 * 5 + 5` a `2 * 20 + 8 * 5 + 7`, e o espelho de `:236-241` passa a usar a condição nova e a conferir também que `isMutationRefusedBeforeWrite` não muda com o wrapper. A `escolha` copiada (`:83`) e o `AC4 (h)` **não mudam**: a escolha do aviso continua a mesma; o `AC6` da `REL-FIX-035` (textos intactos, contagens) passa sem edição (nenhum texto de tela novo).
6. **AC6 (o modal e os campos ficam como estão na recusa; dois testes novos de fonte; ajustado pelo `@po`):** em `handleRegistrarObito`, por AST: (a) `setDeathModal(` aparece **exatamente uma vez**, com o argumento `false`, como instrução do **mesmo bloco** do `if (!result.ok || !result.id)`, **depois** dele e **depois** do `toast` de sucesso (o modal só fecha no sucesso); (b) nenhum identificador `setDeathDate`, `setDeathPreset`, `setDeathReason`, `setDeathNotes` nem `setDeathConfirm` no handler; (c) `setRequiresVerification(` **exatamente uma vez** (o `AC4 (k)` prende que é a do `if` de verificação) e `router.refresh()` **exatamente duas**. Segundo teste, o análogo do inativar (TEST-RF63-02): em `handleExcluirPet`, a mesma regra (a) com `setDeleteModal`. (a) e (c) fecham a Q12 do gate da `REL-FIX-063`.
7. **AC7 (exatamente dois `toast` no óbito; TEST-RF66-04):** teste novo: `handleRegistrarObito` tem **exatamente dois** `toast(` (um `type: 'error'`, um `type: 'success'`), sem editar o `AC4 (i)`.
8. **AC8 (o contrato da rota do óbito em teste permanente; `api-handlers-pets-obito.test.ts`):** (a) teste novo de autorização indisponível, a sonda do `@sm` tornada permanente: para `profiles`, `clinic_memberships` e `clinics` com erro `08006`, status 503, `code` `AUTHORIZATION_UNAVAILABLE`, `error` `'Não foi possível validar a autorização'`, `ctx.rateLimitCalls()` vazio, `assertNothingWritten`; (b) o teste existente de `:253-267` ganha, no ramo `unavailable`, a conferência do `error` exato `'Não foi possível validar o limite da operação.'` (hoje só confere o `code`). Sem tocar nas rotas.
9. **AC9 (nada fora do escopo):** `git diff` toca só `web/src/app/lab/tutores/[id]/TutorPetActions.tsx` (**uma linha**), `web/tests/unit/obito-error-vazio.test.ts`, `web/tests/unit/cadastro-autorizacao-indisponivel.test.ts`, `web/tests/unit/api-handlers-pets-obito.test.ts` e esta story. **Não** toca `client-mutation.ts`, `server-error-text.ts`, as rotas (`web/src/app/api/**`), `server-authorization.ts`, `server-api-response.ts`, `TutorForm.tsx`, `PacienteForm.tsx`, `supabase/`, `web/tests/e2e/` nem `coverage-floor.json`. Nenhum texto de tela muda (`REL-FIX-035 AC6` e `REL-FIX-046`/`063` passam sem edição).
10. **AC10 (vermelho antes, verde depois; corrigido pelo `@po` por execução):** o `@dev` escreve primeiro os textos exatos dos testes e registra que, com o componente de hoje, falham **exatamente três**: `REL-FIX-046 AC6` (editado), `REL-FIX-066 AC4 (k)` (editado) e `REL-FIX-097 AC1` (pela parte que prende a cópia ao fonte); medido pelo `@po`: 2685 testes, 2682 aprovados, 3 falhas. Depois da linha nova, todos passam. O `REL-FIX-035 AC4 (c)` e `(g)` editados, o `AC5`, o espelho do `AC3`, o `AC6`, o `AC7` e o `AC8` **passam antes e depois** (são ampliação de lista, controles e endurecimentos; o rascunho dizia que AC3, AC5, AC6 e AC7 falhariam antes, o que não confere).
11. **AC11 (mutantes):** cada mutante da seção seguinte, **um por vez em cópia fora da árvore**, reprova os testes indicados (medidos pelo `@po` no protótipo); R1 e R2 reprovam só o `REL-FIX-046 AC6`, por desenho (forma textual exata).
12. **AC12 (gate de saída):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK." e `npm run check:migrations` PASS. A base medida em `d7eba56` é **2680** testes (a cópia do `@sm` mostrou 2681 com a sonda); o `@dev` registra a base medida no worktree e a contagem final, que tem de ser **2685** (2680 + N, N = 5 testes novos: `REL-FIX-097 AC1`, os dois `REL-FIX-097 AC6`, `REL-FIX-097 AC7` e o teste de autorização indisponível do AC8; medido pelo `@po` no protótipo). Os três guardrails editados aparecem **verdes**, não removidos nem pulados.
13. **AC13 (invisíveis e PII):** teste, componente e story sem caractere invisível literal (o `AC9` da `REL-FIX-035` já varre o teste, o componente, a story dela e o gate dela; o `@dev` varre também esta story); só literais sintéticos já usados; nenhum log novo.

## Mutantes e refatorações que `@dev` e `@qa` devem conferir

Um por vez, em cópia fora da árvore (`git archive HEAD`), nunca na árvore. **Executados pelo `@po`** sobre o protótipo (linha nova mais os textos exatos), rodando os três arquivos de teste da story (51 testes); a coluna diz quais testes caíram. O `@dev` e o `@qa` refazem e devem ver o mesmo. O rascunho do `@sm` dizia que o AC1 derrubaria os mutantes do componente por comportamento: não derruba (o AC1 roda funções reais e uma cópia); quem derruba é a parte do AC1 que prende a cópia ao fonte, o `REL-FIX-046 AC6` e o `REL-FIX-066 AC4 (k)`.

| Id | Mutação (no handler do óbito, salvo indicação) | Testes que caem (medido) |
|---|---|---|
| M1 | destravar também o `STATE_CONFLICT`: `if (isMutationOutcomeAmbiguous(result) && !isMutationRefusedBeforeWrite(result)) {` | 3: `REL-FIX-046 AC6`, `REL-FIX-066 AC4 (k)`, `REL-FIX-097 AC1` |
| M2 | destravar **todo** ambíguo: `if (result.code === 'STATE_CONFLICT') {` | 3: os mesmos |
| M3 | `\|\|` no lugar do `&&` | 3: os mesmos |
| M4 | destravar só a cota: `(isMutationOutcomeAmbiguous(result) && result.code !== 'RATE_LIMIT_UNAVAILABLE') \|\| ...` | 3: os mesmos |
| M5 | destravar só a autorização: `(isMutationOutcomeAmbiguous(result) && result.code !== 'AUTHORIZATION_UNAVAILABLE') \|\| ...` | 3: os mesmos |
| M6 | texto próprio no lugar do texto do servidor: `const copy = isMutationRefusedBeforeWrite(result) ? getMutationErrorCopy(result, 'paciente') : ...` | 2: `REL-FIX-046 AC6` (o predicado duas vezes), `REL-FIX-035 AC4 (h)` |
| M7 | fechar o modal na recusa: `if (isMutationRefusedBeforeWrite(result)) setDeathModal(false)` antes do `if` de verificação | 3: `REL-FIX-046 AC6`, `REL-FIX-066 AC4 (k)`, `REL-FIX-097 AC6` (óbito) |
| M7b | fechar o modal em toda recusa: `setDeathModal(false)` antes de `const copy` | 1: `REL-FIX-097 AC6` (óbito) |
| M8 | limpar o formulário na recusa: `setDeathReason('')` antes de `const copy` (M8b: `setDeathConfirm('')`) | 1: `REL-FIX-097 AC6` (óbito), nos dois |
| M9 | `router.refresh()` extra antes de `const copy` | 1: `REL-FIX-097 AC6` (óbito) |
| M10 | `releaseMutation = true` no fim do bloco do `if` de verificação (M10c: `return`) | 1: `REL-FIX-066 AC4 (k)`, nos dois |
| M10b | `setRequiresVerification(false)` no fim do mesmo bloco | 2: `REL-FIX-066 AC4 (k)`, `REL-FIX-097 AC6` (óbito) |
| M11 | `isMutationRefusedBeforeWrite` alargado em `client-mutation.ts` (também `status >= 500`) | 8: `REL-FIX-046 AC2` (dois), `REL-FIX-046 AC3`, `REL-FIX-063 AC2`, `AC3` e `AC4`, `REL-FIX-035 AC2` (com `error` vazio), `REL-FIX-097 AC1` |
| M12 | `const apelido = result` no ramo de erro | 1: `REL-FIX-035 AC4 (c)` |
| M13 | `!isMutationRefusedBeforeWrite({ ...result })` na condição | 4: `REL-FIX-046 AC6`, `REL-FIX-035 AC4 (c)`, `REL-FIX-066 AC4 (k)`, `REL-FIX-097 AC1` |
| M14 | sombra local `const isMutationRefusedBeforeWrite = () => true` antes do `if` | 2: `REL-FIX-046 AC6`, `REL-FIX-035 AC4 (g)` |
| M15 | segundo `if (isMutationRefusedBeforeWrite(result)) { releaseMutation = true }` antes de `const copy` | 2: `REL-FIX-046 AC6`, `REL-FIX-066 AC4 (k)` |
| M16 | rota: `createServiceClient()` logo depois de `createClient()` (antes da autorização) | 10 testes da rota, entre eles o da cota e o novo de autorização |
| M17 | rota: a recusa de autorização vira `{ code: 'AUTHORIZATION_UNAVAILABLE' }` com status 500 para toda recusa | 4: três testes de 401/403 da rota e o novo de autorização |
| M18 | rota: `createServiceClient().rpc('record_pet_death', {})` antes do 503 de cota | 1: o teste da cota (`assertNothingWritten`) |
| M19 | inativar: `setDeleteModal(false)` no ramo de erro de `handleExcluirPet` | 1: `REL-FIX-097 AC6` (inativar) |
| M20 | terceiro `toast({ type: 'info', ... })` no ramo de erro do óbito | 1: `REL-FIX-097 AC7` |
| R1 | a mesma condição em várias linhas | **reprova** só o `REL-FIX-046 AC6` (regex textual exata, mesmo desenho do `AC5` do inativar); os de AST passam |
| R2 | comentário dentro do bloco do `if` de verificação | **reprova** só o `REL-FIX-046 AC6` (a regex exige `{` seguido de `releaseMutation`); o `AC4 (k)` passa |

Sobrevivente conhecido, sem linha nova: `setDeleteModal(false)` dentro do handler do **óbito** passa em todos (mexe no estado do outro modal, que está fechado; inócuo).

## Tarefas (ordem TDD)

- [x] **1. Medir a base** no worktree (`npm test`: total, piso) e registrar.
- [x] **2. Testes primeiro.** Aplicar **letra a letra** os textos exatos dos três arquivos de teste (seção do `@po`); registrar que, com o componente de hoje, falham exatamente os três do AC10 e o total é 2685.
- [x] **3. A linha de produção.** `TutorPetActions.tsx:117` com a linha exata (seção do `@po`), **nada mais** (sem comentário, sem texto novo, sem outro arquivo de `src/`). Rodar os testes verdes.
- [x] **4. Mutantes e refatorações.** M1 a M20 e R1 a R2, um por vez em cópia fora da árvore, registrando os testes que caíram e comparando com a tabela.
- [x] **5. Vizinhos sem edição.** `frontend-safety`, `guardrails/ui-e-textos`, `guardrails/status-paciente`, `lancamento-manual-mensagem-erro`, `server-error-text`, `mensagens-de-erro-compartilhadas` e `cadastro-autorizacao-indisponivel` (fora do `AC6` editado) passam sem edição.
- [x] **6. Gate local** (AC12) e varredura de invisíveis (AC13).
- [x] **7. Story:** marcar tarefas, File List real e Dev Agent Record (sem mexer em AC, escopo nem título).

## Riscos

1. **Duplo registro de óbito (fluxo clínico sem volta).** Se a pessoa repetir depois de um 503 que **na verdade gravou**, o óbito seria registrado duas vezes? **Não acontece nesses dois códigos:** (a) a rota só emite `RATE_LIMIT_UNAVAILABLE` (`:59`) e `AUTHORIZATION_UNAVAILABLE` (`:45`) **antes** de `createServiceClient()` (`:117`) e da RPC (`:118`): provado por leitura e por execução (cota: `:253-267`; autorização: sonda do `@sm` nas três tabelas, e o AC8 a torna permanente), com zero cliente service role, zero RPC de serviço e zero storage; (b) o predicado decide pelo **código exato**, e uma resposta sem esse código (tempo esgotado, rede, corpo não JSON, 500, 503 de plataforma) segue **travando** (AC1); (c) mesmo que um dia a ordem da rota mudasse, o AC8 e o teste de `:253-267` quebram (M16 a M18), e o servidor ainda recusa o segundo óbito (`route.ts:106-111`, RPC `FOR UPDATE` e `pet_already_deceased`), devolvendo `STATE_CONFLICT`, que **trava**. **Risco residual declarado:** se uma camada fora da rota (proxy, rede, extensão) fabricasse um corpo com um desses dois códigos num óbito já gravado, o modal destravaria; a repetição cairia no `STATE_CONFLICT` e travaria. Não conferido que isso nunca ocorra (ver "Não conferido"); não há nada no código que emita esses códigos fora das rotas.
2. **Texto do 503 de autorização no óbito.** Mostra "Não foi possível registrar o óbito" com "Não foi possível validar a autorização", sem dizer que nada foi salvo e que pode tentar de novo. É o que a decisão do dono pede ("manter o texto do servidor"). Pessoa pode hesitar; não causa dano. D3.
3. **Repetições seguidas esgotam a cota.** Destravar convida a clicar de novo enquanto a cota está indisponível; cada clique é uma chamada. A cota é por usuário e escopo (`CLINICAL_RATE_LIMIT_SCOPES.petsMutation`); em 429 o modal já continua aberto hoje (`RATE_LIMITED` não é ambíguo). Não conferido o efeito de muitas repetições.
4. **Guardrails de forma exata falham fechados.** Reescrever a condição de outro jeito (mesmo equivalente) ou pôr comentário dentro do bloco reprova o `REL-FIX-046 AC6`; é o desenho da família (`REL-FIX-046`, `066`), medido em R1 e R2.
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

Textos propostos pelo `@sm` para o plano (substituídos pelos de "Texto proposto para o plano", do `@po`):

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
- Os mutantes **não foram executados** pelo `@sm`; o `@po` os executou no protótipo (tabela de mutantes). Executado pelo `@sm`: a sonda do 503 de autorização (14/14 no arquivo da rota, em cópia) e o protótipo da linha nova (suíte inteira em cópia: 2681 testes, 2678 aprovados, 3 falhas, exatamente `REL-FIX-046 AC6`, `REL-FIX-035 AC4 (c)` e `REL-FIX-066 AC4 (k)`).
- `lint`, `typecheck` e `npm run check:migrations` **não foram rodados** pelo `@sm`. O `@po` rodou, no protótipo, `tsc --noEmit` (sem erro) e `eslint` nos arquivos tocados (sem erro); `npm run lint` inteiro e `check:migrations` ficam para o `@dev`.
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

Decididas em "Decisões do `@po`", que prevalecem sobre as propostas abaixo.

- **D1 — Desenho: Opção A** (uma linha, predicado reaproveitado). Motivo: menor possível, mesma forma da inativação (`:172`), sem texto novo, sem tocar a biblioteca, mantém o `AC4 (i)` (um só `toast` de erro). Alternativas B e C descritas acima, não recomendadas.
- **D2 — O que vai junto:** TEST-RF63-02, TEST-RF66-02 e TEST-RF66-04 **dentro** (AC4, AC6, AC7); TEST-RF63-01 em **B-146**; TEST-RF66-01 e TEST-RF66-03 em **B-147**; B-148 livre. Motivo: os de dentro compartilham arquivo e AST com os guardrails que a decisão já obriga a editar; os de fora mudam de arquivo ou não têm relação com a decisão. Se o `@po` preferir tudo dentro, a estimativa sobe de 0,3 d para cerca de 0,4 d (palpite); se preferir só o mínimo, 0,2 d e RF63-02, RF66-02 e RF66-04 viram linhas novas.
- **D3 — Texto do 503 de autorização no óbito.** Proposta: **manter** "Não foi possível validar a autorização" (decisão do dono: texto do servidor, sem textos próprios no óbito). Motivo: a mudança exigiria texto novo do dono. Pergunta **não bloqueante** ao dono: aceita que, só no óbito, esse 503 não diga "nada foi salvo; os dados continuam na tela" como no cadastro? Se quiser, vira linha própria; não bloqueia a story.
- **D4 — AC8 dentro da story** (teste permanente do 503 de autorização na rota do óbito e conferência do `error` da cota). Motivo: a segurança da decisão (nada gravado) apoia-se nesse contrato; hoje a autorização só foi lida e agora executada, e sem teste permanente o contrato poderia mudar sem aviso (M16 a M18).
- **D5 — Verificação em navegador.** Proposta: **não incluir** E2E nem teste de navegador nesta story; registrar como "não visto em navegador". Alternativa: verificação manual do dono em ambiente de teste com a cota forçada. Motivo: o harness só renderiza no servidor, os E2E existentes não cobrem o modal do óbito (`tests/e2e` só tem a recusa por API), e não há como forçar 503 em produção sem runbook.
- **D6 — Nomes dos testes editados.** Proposta: manter o prefixo do id (`REL-FIX-046 AC6`, `REL-FIX-035 AC4 (c)`, `REL-FIX-066 AC4 (k)`) e acrescentar ao título "(editado pela REL-FIX-097, decisão do dono de 2026-12-15)"; o espelho de `:236-241` atualizado junto. Motivo: gates e plano citam esses ids pelo nome.
- **D7 — Estimativa:** 0,3 d (palpite) com a recomendação de D2; ajustar a linha B-116 do plano de 0,2 d para 0,3 d ao validar.

## Estimativa

0,3 d (palpite): uma linha de código, três arquivos de teste existentes editados ou ampliados (três guardrails, tabelas do `AC2`/`AC3` da `REL-FIX-035`, AC1, AC6, AC7 e AC8), mutantes M1 a M20 em cópia. Não medido. (D7 do `@po`: mantida.)

## File List (real, `@dev`; `git diff --numstat 930c732 8bfcb4c`)

| Arquivo | Linhas (+/-) |
|---|---|
| `web/src/app/lab/tutores/[id]/TutorPetActions.tsx` | 1/1 (`:117`) |
| `web/tests/unit/obito-error-vazio.test.ts` | 172/23 |
| `web/tests/unit/cadastro-autorizacao-indisponivel.test.ts` | 6/3 |
| `web/tests/unit/api-handlers-pets-obito.test.ts` | 20/0 |
| `docs/stories/REL-FIX-097.modal-do-obito-nao-trava-na-recusa-antes-de-gravar.md` | esta story (commit seguinte) |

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

## Validação do `@po` (2026-12-15)

Executado em cópias `git archive HEAD` de `06b05e8` (sobre `d7eba56`), fora da árvore, com link para o `node_modules`. Nada foi executado na árvore.

### Refeito por execução

| O que | Resultado medido |
|---|---|
| Base (`npm test` em cópia sem mudança) | 2680 testes, 2680 aprovados, "Piso de cobertura: OK." |
| Só a linha nova em `TutorPetActions.tsx:117` (sem a sonda) | 2680 testes, 2677 aprovados, **3 falhas, exatamente** `REL-FIX-046 AC6`, `REL-FIX-035 AC4 (c)` e `REL-FIX-066 AC4 (k)`; nenhuma outra. Confere com o `@sm` (ele mediu 2681 porque a cópia dele tinha a sonda) |
| Sonda do 503 de autorização na rota do óbito (`profiles`, `clinic_memberships`, `clinics` com erro `08006`) | nas três: status 503, `code` `AUTHORIZATION_UNAVAILABLE`, `error` exatamente `Não foi possível validar a autorização`, `ctx.rateLimitCalls()` vazio, zero leitura de `pets`, `assertNothingWritten` (zero cliente service role, zero RPC de serviço, zero storage, zero RPC de gravação do usuário). Sonda da cota no mesmo arquivo: `error` exatamente `Não foi possível validar o limite da operação.`. Arquivo: 15 testes, 15 aprovados (13 mais as duas sondas) |
| Protótipo completo (linha nova mais os textos exatos desta seção) | `npm test`: **2685** testes, 2685 aprovados, "Piso de cobertura: OK."; `tsc --noEmit` sem erro; `eslint` nos quatro arquivos sem erro |
| Textos exatos com o componente de hoje (vermelho antes) | 2685 testes, 2682 aprovados, 3 falhas: `REL-FIX-046 AC6` editado, `REL-FIX-066 AC4 (k)` editado, `REL-FIX-097 AC1` |
| Mutantes M1 a M20, R1 e R2 | tabela de mutantes acima, cada um sozinho, nos três arquivos de teste (51 testes) |

### Ataque ao desenho

1. **O que `isMutationRefusedBeforeWrite` cobre (medido com 20 respostas reais por `requestJsonMutation`, antes e depois da linha nova):** exatamente os dois códigos aprovados, por comparação exata de texto (`client-mutation.ts:119-121`). Não cobre `rate_limit_unavailable` em minúsculas, código com espaço no fim, código numérico (vira `REQUEST_FAILED`), 503 sem `code` (`REQUEST_FAILED`), 503 sem corpo ou com HTML (`INVALID_RESPONSE`), `CLINIC_REQUIRED` nem `RATE_LIMITED` com 5xx: todos continuam travando. Não olha `status`: 429 ou 200 com um dos dois códigos já não travavam hoje (não são ambíguos) e continuam iguais. A decisão só muda onde o resultado é ambíguo (`status >= 500`) **e** o código é um dos dois: nas 20 respostas, mudou só nos quatro casos 503 com esses códigos. Única ampliação teórica: um 5xx que não seja 503 com um desses códigos também destrava; nenhum emissor em `web/src` faz isso (todas as emissões são 503: `server-authorization.ts:82`, `:138`, `:217`; `server-rate-limit.ts:36`; rotas pelo `grep`). Decisão em D1: **não restringir**.
2. **Esses códigos depois de gravar?** Não, por leitura e por execução. Na rota (`obito/route.ts`), a autorização (`:44-45`) e a cota (`:50-62`) vêm antes de `createServiceClient()` (`:117`) e da RPC (`:118`); depois da RPC só saem o mapeamento de `mapRecordPetDeathError` (códigos `VALIDATION`, `FORBIDDEN`, `NOT_FOUND`, `STATE_CONFLICT` e `DATABASE`, `pet-death.ts:71`), o sucesso e o `catch` (`CSRF_REJECTED`, `PAYLOAD_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE`, `VALIDATION`, `INTERNAL`, `:156-168`). O `proxy.ts` não fabrica JSON com `code`: devolve redirecionamento ou o texto `Invalid path` com 400 (vira `INVALID_RESPONSE`, que trava). `requestJsonMutation` chama o `fetch` uma vez, sem nova tentativa automática (`client-mutation.ts:28-93`). Os mutantes M16 a M18 (rota gravando ou criando o cliente service role antes) caem nos testes da rota. Fica o risco residual já declarado pelo `@sm` (camada fora do código fabricando um desses corpos), não conferido em produção.
3. **Cliques repetidos com o modal liberado (por leitura; não visto em navegador):** `mutationInFlightRef` barra a reentrada de forma síncrona antes de qualquer `await` (`TutorPetActions.tsx:99-100`); durante o envio, `mutationLocked` e `isPending` desligam os campos, "Cancelar", o "Fechar" e o botão de confirmar (`:257`, `:290`, `:303`, `:320`, `:337`, `:353`, `:381`, `:390`). A liberação só acontece no `finally` (`:149-154`), depois da resposta. Dois envios simultâneos não são possíveis pelo handler; cada nova tentativa é um clique depois de a anterior terminar.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Resultado |
|---|---|---|
| 1 | Template completo | OK: problema, decisão do dono, ACs, tarefas, riscos, fora de escopo, File List, Change Log |
| 2 | Estrutura de arquivos e caminhos | OK: caminhos e linhas conferidos em `d7eba56` |
| 3 | UI | OK: tabela do que a pessoa vê; "não visto em navegador" declarado (D5) |
| 4 | Critérios de aceitação | Ajustado: AC1 passou a prender a cópia ao fonte; AC6 com a regra exata; AC10 corrigido por execução |
| 5 | Testes e validação | Ajustado: mutantes medidos (M1 a M20), R1 e R2 corrigidos (reprovam o `REL-FIX-046 AC6`), N = 5 e total 2685 |
| 6 | Segurança | OK: nenhuma regra de autorização, cota ou tenancy muda; service role depois de autorizar, provado de novo (AC8) |
| 7 | Sequência de tarefas | OK: TDD, com os textos exatos aplicados antes da linha |
| 8 | CodeRabbit | N/A no projeto |
| 9 | Anti-alucinação | Uma divergência corrigida: o rascunho dizia que o AC1 derruba mutantes do componente e que AC3, AC5, AC6 e AC7 falham antes; medido, não. O resto conferiu |
| 10 | Pronta para o `@dev` | OK: textos exatos letra a letra, nada a decidir |

**Veredito: GO, 9/10.** Status Draft → Ready. Desconto de um ponto pelas duas afirmações do rascunho que não conferiram por execução (corrigidas nesta validação).

## Decisões do `@po`

- **D1 — Opção A, sem restringir o predicado.** Uma linha, a mesma forma do inativar (`:172`), sem texto novo. O predicado cobre exatamente os dois códigos aprovados (medido, ataque 1); a ampliação teórica (5xx que não seja 503 com um desses códigos) não tem emissor no código e seguiria a mesma regra do cadastro e do inativar. Restringir só no óbito (por exemplo `status === 503`) criaria uma terceira forma de decidir e mais um guardrail.
- **D2 — Junto: TEST-RF63-02, TEST-RF66-02 e TEST-RF66-04 (dentro).** Os três ficam em `obito-error-vazio.test.ts`, com a mesma AST (`funcao`, `chamadas`, `tipoDoToast`, `plano`) dos guardrails que a decisão obriga a editar; o TEST-RF66-02 está dentro do próprio `AC4 (k)`. **Fora:** TEST-RF63-01 vai para a **B-146** (outro arquivo, três rotas de cadastro e inativar); TEST-RF66-01 e TEST-RF66-03 vão para a **B-147** (sabotagem deliberada sem relação com a decisão). **B-148 fica livre.** O AC8 não é "junto": é a prova da premissa da decisão (D4).
- **D3 — Manter o texto do servidor, sem pergunta ao dono.** A decisão do dono já diz "mantendo o texto do servidor", e a D7 da `REL-FIX-035` já disse "sem textos próprios no óbito". Que o texto da autorização ("Não foi possível validar a autorização") não diga "nada foi salvo" é consequência do que ele decidiu, não questão nova.
- **D4 — AC8 dentro.** A segurança da decisão depende de a rota recusar antes de gravar nos dois códigos; o teste permanente prende isso (M16 a M18 caem).
- **D5 — Sem E2E nem navegador nesta story.** Registrado em "Pendências"; o harness só renderiza no servidor e não há como provocar o 503 em produção sem runbook.
- **D6 — Títulos dos três guardrails editados:** prefixo do id mantido, mais "(editado pela REL-FIX-097, decisão do dono de 2026-12-15)"; o resto do título descreve a regra nova. Textos exatos abaixo. O `AC4 (g)` ganha o nome no conjunto sem mudar o título.
- **D7 — Estimativa 0,3 d (palpite).** A linha do plano passa de 0,2 d para 0,3 d no texto proposto.

Nenhuma decisão fica aberta para o `@dev`. Nenhuma pergunta ao dono.

## Textos exatos e regra de parada do gate

### (a) a (c): componente e testes, letra a letra

O `@dev` aplica **exatamente** este diff (gerado do protótipo medido acima; base `06b05e8`). Ele contém: (a) a linha nova do componente, sem nenhum comentário no componente; (b) a condição e o corpo que cada um dos três guardrails editados passa a exigir, com o título novo de cada teste (`REL-FIX-046 AC6`, `REL-FIX-035 AC4 (c)` e `REL-FIX-066 AC4 (k)`); (c) cada comentário novo ou alterado nos arquivos de teste. Cada frase de comentário foi conferida: as que falam da rota pelo AC8 e pela sonda, as que falam do componente pela leitura das linhas citadas e pelos mutantes. O `AC4 (k)` compara o texto das condições, e não os nós da AST: no protótipo, a comparação de nós (forma do `AC4 (k)` de hoje) fez o arquivo inteiro morrer por falta de memória (SIGKILL) quando o mutante M7 a reprovava.

```diff
--- a/web/src/app/lab/tutores/[id]/TutorPetActions.tsx
+++ b/web/src/app/lab/tutores/[id]/TutorPetActions.tsx
@@ -114,7 +114,7 @@
         ))
 
         if (!result.ok || !result.id) {
-          if (isMutationOutcomeAmbiguous(result) || result.code === 'STATE_CONFLICT') {
+          if ((isMutationOutcomeAmbiguous(result) && !isMutationRefusedBeforeWrite(result)) || result.code === 'STATE_CONFLICT') {
             releaseMutation = false
             setRequiresVerification(true)
             router.refresh()
--- a/web/tests/unit/cadastro-autorizacao-indisponivel.test.ts
+++ b/web/tests/unit/cadastro-autorizacao-indisponivel.test.ts
@@ -248,13 +248,16 @@
   assert.match(corpo, /getMutationErrorCopy\(result, 'paciente'\)/)
 })
 
-test('REL-FIX-046 AC6: óbito intocado (condição de hoje, sem o predicado novo)', () => {
+// REL-FIX-097 (B-116): editado por decisão do dono de 2026-12-15. Antes este
+// teste exigia a condição sem o predicado e proibia isMutationRefusedBeforeWrite
+// no óbito; agora exige a mesma forma do inativar, com o predicado uma só vez.
+test('REL-FIX-046 AC6 (editado pela REL-FIX-097, decisão do dono de 2026-12-15): óbito libera a trava só para a recusa antes de gravar (forma exata, com parênteses)', () => {
   const corpo = corpoDe(read(PET_ACTIONS), 'async function handleRegistrarObito', 'async function handleExcluirPet')
   assert.match(
     corpo,
-    /if \(isMutationOutcomeAmbiguous\(result\) \|\| result\.code === 'STATE_CONFLICT'\) \{\s*releaseMutation = false\s*setRequiresVerification\(true\)\s*router\.refresh\(\)/,
+    /if \(\(isMutationOutcomeAmbiguous\(result\) && !isMutationRefusedBeforeWrite\(result\)\) \|\| result\.code === 'STATE_CONFLICT'\) \{\s*releaseMutation = false\s*setRequiresVerification\(true\)\s*router\.refresh\(\)/,
   )
-  assert.doesNotMatch(corpo, /isMutationRefusedBeforeWrite/)
+  assert.strictEqual((corpo.match(/isMutationRefusedBeforeWrite/g) ?? []).length, 1)
 })
 
 // ---------------------------------------------------------------------------
--- a/web/tests/unit/api-handlers-pets-obito.test.ts
+++ b/web/tests/unit/api-handlers-pets-obito.test.ts
@@ -263,10 +263,30 @@
   assert.equal(unavailableResponse.status, 503)
   const text = await unavailableResponse.text()
   assert.equal(JSON.parse(text).code, 'RATE_LIMIT_UNAVAILABLE')
+  // REL-FIX-097 (AC8): o texto que o modal do óbito mostra nesse caso.
+  assert.equal(JSON.parse(text).error, 'Não foi possível validar o limite da operação.')
   assertNoInternalDetail(text)
   assertNothingWritten(unavailable)
 })
 
+// REL-FIX-097 (AC8): a autorização indisponível também recusa antes de gravar,
+// sem consumir cota; o modal do óbito não trava nesse código.
+test('POST /api/pets/[id]/obito: autorização indisponível (profiles, clinic_memberships ou clinics) → 503 AUTHORIZATION_UNAVAILABLE com o texto da rota, sem cota nem escrita', async () => {
+  for (const table of ['profiles', 'clinic_memberships', 'clinics']) {
+    resetRouteTestState()
+    const ctx = setup({ tableErrors: { [table]: { code: '08006', message: 'connection failure' } } })
+    const response = await post()
+    assert.equal(response.status, 503, table)
+    const text = await response.text()
+    assert.equal(JSON.parse(text).code, 'AUTHORIZATION_UNAVAILABLE', table)
+    assert.equal(JSON.parse(text).error, 'Não foi possível validar a autorização', table)
+    assertNoInternalDetail(text, table)
+    assert.deepEqual(ctx.rateLimitCalls(), [], table)
+    assert.equal(ctx.user.fromCalls('pets').length, 0, table)
+    assertNothingWritten(ctx, table)
+  }
+})
+
 // ---------------------------------------------------------------------------
 // REL-FIX-053 (B-100): o `code` do erro do banco só vai ao log com forma de
 // código (`safeLogCode`). Um teste por ponto (P12 e P13), com os 11 casos de
--- a/web/tests/unit/obito-error-vazio.test.ts
+++ b/web/tests/unit/obito-error-vazio.test.ts
@@ -9,7 +9,8 @@
 // REL-FIX-066 (B-89): AC4 (i), (j) e (k) prendem por AST, só em
 // `handleRegistrarObito`, o `toast` do ramo de erro (TEST-RF35-01), o terceiro
 // argumento de `requestJsonMutation` (TEST-RF35-02) e a condição e o corpo do
-// `if` de verificação (TEST-RF35-03; edição prevista se a B-116 for aprovada).
+// `if` de verificação (TEST-RF35-03; editado pela REL-FIX-097, B-116, por
+// decisão do dono de 2026-12-15).
 //
 // Literais escritos à mão, nunca importados do código de produção. Caracteres
 // invisíveis e de controle só por escape \uXXXX. Dados sintéticos.
@@ -41,6 +42,7 @@
 import {
   getMutationErrorCopy,
   isMutationOutcomeAmbiguous,
+  isMutationRefusedBeforeWrite,
   requestJsonMutation,
   type ClientMutationResult,
 } from '../../src/lib/client-mutation.ts'
@@ -70,8 +72,13 @@
 const PENDENTE = { title: 'Confirmação pendente', message: 'Não foi possível confirmar se o cadastro foi concluído. Confira a lista de pacientes antes de iniciar outra tentativa.' }
 // REL-FIX-063 (B-101): `RATE_LIMIT_UNAVAILABLE` passou a ser recusa antes de
 // gravar e tem texto próprio em `getMutationErrorCopy` (D3 do `@po`). Só o texto
-// muda aqui; a condição de trava do óbito continua a mesma (AC4 (c)).
+// mudou ali; a condição de trava do óbito mudou depois, na REL-FIX-097 (B-116):
+// o óbito não trava nesse código nem em `AUTHORIZATION_UNAVAILABLE` (AC4 (k)).
 const COTA_INDISPONIVEL = { title: 'Verificação do limite indisponível', message: 'O sistema não conseguiu verificar o limite de operações agora. Tente novamente em instantes.' }
+// REL-FIX-097 (B-116): reserva de `AUTHORIZATION_UNAVAILABLE` em
+// `getMutationErrorCopy`, escrita à mão; no óbito só aparece se o `error` vier
+// vazio (a rota do óbito manda texto, AC8).
+const AUTORIZACAO_INDISPONIVEL = { title: 'Autorização temporariamente indisponível', message: 'Nada foi salvo nesta tentativa: sua permissão não pôde ser confirmada agora. Os dados preenchidos continuam na tela. Aguarde um pouco e tente de novo.' }
 
 const PONTAS = '  texto com espaços nas pontas  '
 
@@ -183,6 +190,7 @@
   [401, 'UNAUTHENTICATED', SESSAO],
   [500, 'DATABASE', PENDENTE],
   [503, 'RATE_LIMIT_UNAVAILABLE', COTA_INDISPONIVEL],
+  [503, 'AUTHORIZATION_UNAVAILABLE', AUTORIZACAO_INDISPONIVEL],
 ]
 
 test('REL-FIX-035 AC2: recusa comum do óbito com error vazio ou em branco usa os avisos gerais por código', async () => {
@@ -201,6 +209,10 @@
   [500, 'INTERNAL', 'Erro interno inesperado', 'Erro interno inesperado'],
   // L-B73-1.
   [404, 'NOT_FOUND', '\u200B', '\u200B'],
+  // REL-FIX-097 (B-116): os 503 de cota e de autorização com o texto que a rota
+  // do óbito manda (AC8); o modal mostra esse texto e não trava.
+  [503, 'RATE_LIMIT_UNAVAILABLE', 'Não foi possível validar o limite da operação.', 'Não foi possível validar o limite da operação.'],
+  [503, 'AUTHORIZATION_UNAVAILABLE', 'Não foi possível validar a autorização', 'Não foi possível validar a autorização'],
 ]
 
 test('REL-FIX-035 AC2: recusa comum do óbito com texto utilizável mostra o texto como veio', async () => {
@@ -224,7 +236,7 @@
     for (const error of SEM_TEXTO) entradas.push(await cru(status, code, error))
   }
   for (const [status, code, error] of RECUSA_COM_TEXTO) entradas.push(await cru(status, code, error))
-  assert.strictEqual(entradas.length, 2 * 20 + 7 * 5 + 5)
+  assert.strictEqual(entradas.length, 2 * 20 + 8 * 5 + 7)
   for (const r of entradas) {
     const limpo = withUsableServerError(r)
     const label = `${r.status} ${r.code} ${show(r.error)}`
@@ -233,10 +245,12 @@
     assert.strictEqual(limpo.id, r.id, label)
     assert.strictEqual(limpo.code, r.code, label)
     assert.strictEqual(limpo.status, r.status, label)
-    // Decisão de `setRequiresVerification(true)` e `router.refresh()` no fonte.
+    // Decisão de `setRequiresVerification(true)` e `router.refresh()` no fonte
+    // (forma da REL-FIX-097, decisão do dono de 2026-12-15).
+    assert.strictEqual(isMutationRefusedBeforeWrite(limpo), isMutationRefusedBeforeWrite(r), label)
     assert.strictEqual(
-      isMutationOutcomeAmbiguous(limpo) || limpo.code === 'STATE_CONFLICT',
-      isMutationOutcomeAmbiguous(r) || r.code === 'STATE_CONFLICT',
+      (isMutationOutcomeAmbiguous(limpo) && !isMutationRefusedBeforeWrite(limpo)) || limpo.code === 'STATE_CONFLICT',
+      (isMutationOutcomeAmbiguous(r) && !isMutationRefusedBeforeWrite(r)) || r.code === 'STATE_CONFLICT',
       label,
     )
   }
@@ -307,7 +321,9 @@
 /** Texto sem espaços em branco e sem vírgula final antes de `}`. */
 const plano = (s: string) => s.replace(/\s+/g, '').replace(/,}/g, '}')
 
-const FUNCOES_DO_RESULTADO = ['isMutationOutcomeAmbiguous', 'getMutationErrorCopy']
+// REL-FIX-097 (B-116): isMutationRefusedBeforeWrite entrou na lista por decisão
+// do dono de 2026-12-15 (o óbito deixa de travar nos 503 de cota e de autorização).
+const FUNCOES_DO_RESULTADO = ['isMutationOutcomeAmbiguous', 'isMutationRefusedBeforeWrite', 'getMutationErrorCopy']
 const CAMPOS_DO_RESULTADO = new Set(['ok', 'id', 'code', 'error'])
 
 test('REL-FIX-035 AC4 (a) e (b): uma chamada de requestJsonMutation no óbito, dentro de withUsableServerError(await ...)', () => {
@@ -334,7 +350,7 @@
   )
 })
 
-test('REL-FIX-035 AC4 (c): todo uso de result no óbito está na lista fechada', () => {
+test('REL-FIX-035 AC4 (c) (editado pela REL-FIX-097, decisão do dono de 2026-12-15): todo uso de result no óbito está na lista fechada', () => {
   const obito = funcao('handleRegistrarObito')
   const decl = descendants(obito).find(
     (n): n is ts.VariableDeclaration => ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === 'result',
@@ -399,7 +415,8 @@
 })
 
 test('REL-FIX-035 AC4 (g): nenhuma declaração no arquivo usa os nomes das funções de mutação (sombra)', () => {
-  const nomes = new Set(['withUsableServerError', 'requestJsonMutation', 'isMutationOutcomeAmbiguous', 'getMutationErrorCopy'])
+  // REL-FIX-097 (B-116): isMutationRefusedBeforeWrite entrou junto com o AC4 (c).
+  const nomes = new Set(['withUsableServerError', 'requestJsonMutation', 'isMutationOutcomeAmbiguous', 'isMutationRefusedBeforeWrite', 'getMutationErrorCopy'])
   const sombras = todos.filter((n) => (
     ts.isVariableDeclaration(n) || ts.isBindingElement(n) || ts.isParameter(n)
       || ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n)
@@ -537,32 +554,164 @@
   )
 })
 
-test('REL-FIX-066 AC4 (k): o if de verificação do óbito tem a condição e o corpo de hoje (edição prevista pela B-116)', () => {
+// REL-FIX-097 (B-116): editado por decisão do dono de 2026-12-15. Antes este
+// teste exigia a condição sem isMutationRefusedBeforeWrite e aceitava instruções
+// extras no bloco; agora exige a condição nova e só as três instruções, nesta
+// ordem (TEST-RF66-02).
+test('REL-FIX-066 AC4 (k) (editado pela REL-FIX-097, decisão do dono de 2026-12-15): o if de verificação do óbito trava fora da recusa antes de gravar e o bloco tem só as três instruções', () => {
   const obito = funcao('handleRegistrarObito')
-  const b116 = ' Se a B-116 for aprovada pelo dono, este teste entra na lista de edição junto com o REL-FIX-046 AC6 e o REL-FIX-035 AC4 (c).'
+  const rf097 = ' Editado pela REL-FIX-097 (B-116), decisão do dono de 2026-12-15: o óbito não trava nos 503 de cota e de autorização.'
   const ifs = descendants(obito).filter((n): n is ts.IfStatement => ts.isIfStatement(n))
   const verificacao = ifs.filter(
-    (n) => plano(n.expression.getText()) === "isMutationOutcomeAmbiguous(result)||result.code==='STATE_CONFLICT'",
+    (n) => plano(n.expression.getText()) === "(isMutationOutcomeAmbiguous(result)&&!isMutationRefusedBeforeWrite(result))||result.code==='STATE_CONFLICT'",
   )
   assert.strictEqual(
     verificacao.length,
     1,
-    `exatamente um if (isMutationOutcomeAmbiguous(result) || result.code === 'STATE_CONFLICT') no óbito.${b116}`,
+    `exatamente um if ((isMutationOutcomeAmbiguous(result) && !isMutationRefusedBeforeWrite(result)) || result.code === 'STATE_CONFLICT') no óbito.${rf097}`,
+  )
+  const usaPredicado = (n: ts.IfStatement) => [n.expression, ...descendants(n.expression)].some((x) => ts.isIdentifier(x)
+    && (x.text === 'isMutationOutcomeAmbiguous' || x.text === 'isMutationRefusedBeforeWrite'))
+  // Compara o texto das condições, não os nós (o diff de nós da AST estoura a memória).
+  assert.deepStrictEqual(
+    ifs.filter(usaPredicado).map((n) => n.expression.getText()),
+    verificacao.map((n) => n.expression.getText()),
+    `nenhum outro if do óbito usa isMutationOutcomeAmbiguous nem isMutationRefusedBeforeWrite.${rf097}`,
   )
-  const usaAmbiguo = (n: ts.IfStatement) => [n.expression, ...descendants(n.expression)].some((x) => ts.isIdentifier(x)
-    && x.text === 'isMutationOutcomeAmbiguous')
-  assert.deepStrictEqual(ifs.filter(usaAmbiguo), verificacao, `nenhum outro if do óbito usa isMutationOutcomeAmbiguous.${b116}`)
 
   const bloco = verificacao[0].thenStatement
-  assert.ok(ts.isBlock(bloco), `o if de verificação tem bloco.${b116}`)
+  assert.ok(ts.isBlock(bloco), `o if de verificação tem bloco.${rf097}`)
   const instrucoes = bloco.statements.map((s) => plano(s.getText()).replace(/;$/, ''))
-  for (const esperada of ['releaseMutation=false', 'setRequiresVerification(true)', 'router.refresh()']) {
-    assert.strictEqual(
-      instrucoes.filter((i) => i === esperada).length,
-      1,
-      `${esperada} exatamente uma vez no bloco do if de verificação.${b116}`,
-    )
+  assert.deepStrictEqual(
+    instrucoes,
+    ['releaseMutation=false', 'setRequiresVerification(true)', 'router.refresh()'],
+    `o bloco do if de verificação tem só releaseMutation = false, setRequiresVerification(true) e router.refresh(), nesta ordem.${rf097}`,
+  )
+})
+
+// ---------------------------------------------------------------------------
+// REL-FIX-097 (B-116): o óbito não trava nos 503 de cota e de autorização
+// (decisão do dono de 2026-12-15); os demais ambíguos e o STATE_CONFLICT travam.
+// ---------------------------------------------------------------------------
+
+/**
+ * Cópia, escrita à mão, da condição do `if` de verificação de
+ * `handleRegistrarObito`. O AC1 da REL-FIX-097 compara o corpo desta função
+ * (via `toString`, sem espaços) com a condição no fonte.
+ */
+const trava = (result: ClientMutationResult) => (isMutationOutcomeAmbiguous(result) && !isMutationRefusedBeforeWrite(result)) || result.code === 'STATE_CONFLICT'
+
+const TRAVA_CASOS: ReadonlyArray<readonly [string, () => Promise<ClientMutationResult>, boolean]> = [
+  // Não trava: recusa antes de gravar (AC8 da REL-FIX-097 e teste da cota).
+  ['503 RATE_LIMIT_UNAVAILABLE com texto', () => cru(503, 'RATE_LIMIT_UNAVAILABLE', 'Não foi possível validar o limite da operação.'), false],
+  ['503 RATE_LIMIT_UNAVAILABLE com error vazio', () => cru(503, 'RATE_LIMIT_UNAVAILABLE', ''), false],
+  ['503 RATE_LIMIT_UNAVAILABLE sem error', () => cru(503, 'RATE_LIMIT_UNAVAILABLE', AUSENTE), false],
+  ['503 AUTHORIZATION_UNAVAILABLE com texto', () => cru(503, 'AUTHORIZATION_UNAVAILABLE', 'Não foi possível validar a autorização'), false],
+  ['503 AUTHORIZATION_UNAVAILABLE com error vazio', () => cru(503, 'AUTHORIZATION_UNAVAILABLE', ''), false],
+  ['503 AUTHORIZATION_UNAVAILABLE sem error', () => cru(503, 'AUTHORIZATION_UNAVAILABLE', AUSENTE), false],
+  // Trava: conflito e os demais ambíguos.
+  ['409 STATE_CONFLICT', () => cru(409, 'STATE_CONFLICT', AUSENTE), true],
+  ['503 STATE_CONFLICT', () => cru(503, 'STATE_CONFLICT', AUSENTE), true],
+  ['500 DATABASE', () => cru(500, 'DATABASE', AUSENTE), true],
+  ['500 INTERNAL', () => cru(500, 'INTERNAL', 'Erro interno inesperado'), true],
+  ['503 código desconhecido', () => cru(503, 'OUTRO_CODIGO', AUSENTE), true],
+  ['503 código em minúsculas', () => cru(503, 'rate_limit_unavailable', AUSENTE), true],
+  ['503 sem code', () => cru(503, SEM_CODE, AUSENTE), true],
+  ['503 corpo não JSON', () => requestJsonMutation('/api/pets/sintetico/obito', {}, {
+    method: 'POST',
+    fetcher: (async () => new Response('<html>indisponível</html>', { status: 503 })) as typeof fetch,
+  }), true],
+  ['TIMEOUT', () => requestJsonMutation('/api/pets/sintetico/obito', {}, {
+    method: 'POST',
+    fetcher: (async () => {
+      const error = new Error('abortado')
+      error.name = 'AbortError'
+      throw error
+    }) as typeof fetch,
+  }), true],
+  ['NETWORK', () => requestJsonMutation('/api/pets/sintetico/obito', {}, {
+    method: 'POST',
+    fetcher: (async () => { throw new TypeError('falha de rede') }) as typeof fetch,
+  }), true],
+  // Não trava, como antes: recusa comum.
+  ['400 VALIDATION', () => cru(400, 'VALIDATION', AUSENTE), false],
+  ['401 UNAUTHENTICATED', () => cru(401, 'UNAUTHENTICATED', AUSENTE), false],
+  ['403 FORBIDDEN', () => cru(403, 'FORBIDDEN', AUSENTE), false],
+  ['404 NOT_FOUND', () => cru(404, 'NOT_FOUND', AUSENTE), false],
+]
+
+test('REL-FIX-097 AC1: o óbito não trava nos 503 de cota e de autorização e trava nos demais ambíguos e no STATE_CONFLICT', async () => {
+  for (const [rotulo, resultado, esperado] of TRAVA_CASOS) {
+    const r = await resultado()
+    assert.strictEqual(r.ok, false, rotulo)
+    assert.strictEqual(trava(obitoEmbrulhaOResultado() ? withUsableServerError(r) : r), esperado, rotulo)
   }
+
+  // A cópia é a condição do fonte (a forma exata é do REL-FIX-066 AC4 (k)).
+  const texto = trava.toString()
+  const seta = texto.indexOf('=>')
+  assert.ok(seta > 0, 'a cópia é uma função de seta')
+  const copiada = plano(texto.slice(seta + 2))
+  assert.ok(copiada.startsWith('(isMutationOutcomeAmbiguous(result)&&'), 'cópia lida por inteiro')
+  const iguais = descendants(funcao('handleRegistrarObito')).filter(
+    (n): n is ts.IfStatement => ts.isIfStatement(n) && plano(n.expression.getText()) === copiada,
+  )
+  assert.strictEqual(iguais.length, 1, 'exatamente um if do óbito com a condição da cópia')
+})
+
+/**
+ * Em `handler`, `setter(false)` aparece uma vez, como instrução do mesmo bloco
+ * do `if (!result.ok || !result.id)`, depois dele e do toast de sucesso: o
+ * modal só fecha no sucesso.
+ */
+function fechaSoNoSucesso(handler: string, setter: string) {
+  const corpo = funcao(handler)
+  const fechar = chamadas(corpo, setter)
+  assert.strictEqual(fechar.length, 1, `${setter} exatamente uma vez em ${handler}`)
+  assert.deepStrictEqual(fechar[0].arguments.map((a) => a.getText()), ['false'], `${setter}(false) em ${handler}`)
+  const ramos = descendants(corpo).filter(
+    (n): n is ts.IfStatement => ts.isIfStatement(n) && plano(n.expression.getText()) === '!result.ok||!result.id',
+  )
+  assert.strictEqual(ramos.length, 1, `um if (!result.ok || !result.id) em ${handler}`)
+  const sucesso = chamadas(corpo, 'toast').filter((c) => tipoDoToast(c) === 'success')
+  assert.strictEqual(sucesso.length, 1, `um toast de sucesso em ${handler}`)
+  const bloco = ramos[0].parent
+  const instrucao = fechar[0].parent
+  const instrucaoSucesso = sucesso[0].parent
+  assert.ok(ts.isBlock(bloco), `o if de erro está num bloco em ${handler}`)
+  assert.ok(
+    ts.isExpressionStatement(instrucao) && instrucao.parent === bloco
+      && ts.isExpressionStatement(instrucaoSucesso) && instrucaoSucesso.parent === bloco,
+    `${setter}(false) e o toast de sucesso são instruções do mesmo bloco do if de erro, fora dele, em ${handler}`,
+  )
+  const pos = (s: ts.Statement) => bloco.statements.indexOf(s)
+  assert.ok(pos(ramos[0]) < pos(instrucaoSucesso) && pos(instrucaoSucesso) < pos(instrucao), `${setter}(false) vem depois do if de erro e do toast de sucesso em ${handler}`)
+}
+
+test('REL-FIX-097 AC6: no óbito o modal só fecha no sucesso, os campos não são trocados, uma verificação e dois router.refresh()', () => {
+  // (a) o modal só fecha no sucesso.
+  fechaSoNoSucesso('handleRegistrarObito', 'setDeathModal')
+  const obito = funcao('handleRegistrarObito')
+  // (b) nenhum setter de campo do modal no handler.
+  for (const campo of ['setDeathDate', 'setDeathPreset', 'setDeathReason', 'setDeathNotes', 'setDeathConfirm']) {
+    const usos = descendants(obito).filter((n) => ts.isIdentifier(n) && n.text === campo)
+    assert.deepStrictEqual(usos.map((n) => n.parent.getText()), [], `(b) ${campo} no handler do óbito`)
+  }
+  // (c) setRequiresVerification uma vez (o AC4 (k) prende que é a do if de
+  // verificação); router.refresh() duas vezes (esse if e o sucesso).
+  const verificacao = chamadas(obito, 'setRequiresVerification')
+  assert.strictEqual(verificacao.length, 1, '(c) setRequiresVerification exatamente uma vez no óbito')
+  const refresh = descendants(obito).filter((n) => ts.isCallExpression(n) && plano(n.expression.getText()) === 'router.refresh')
+  assert.strictEqual(refresh.length, 2, '(c) router.refresh() exatamente duas vezes no óbito')
+})
+
+test('REL-FIX-097 AC6: no inativar o modal só fecha no sucesso (TEST-RF63-02)', () => {
+  fechaSoNoSucesso('handleExcluirPet', 'setDeleteModal')
+})
+
+test('REL-FIX-097 AC7: o óbito tem exatamente dois toast, um de erro e um de sucesso (TEST-RF66-04)', () => {
+  const toasts = chamadas(funcao('handleRegistrarObito'), 'toast')
+  assert.deepStrictEqual(toasts.map(tipoDoToast).sort(), ['error', 'success'])
 })
 
 // ---------------------------------------------------------------------------
```

### (d) Linhas do plano

Ver "Texto proposto para o plano".

### Regra de parada do gate (`@qa`)

**Devolve ao `@dev` (FAIL ou CONCERNS que bloqueia):**

1. **Frase falsa por execução** em comentário, título de teste, mensagem de falha, story ou gate (inclusive número, contagem ou arquivo:linha que não confira).
2. **Regressão contra o `main`:** algum teste que passa em `d7eba56` falha; total diferente de **2685**; "Piso de cobertura" diferente de OK; `lint`, `typecheck` ou `check:migrations` vermelhos.
3. **Destravar fora dos dois códigos:** algum caso do `REL-FIX-097 AC1` com resultado diferente do texto exato; algum dos mutantes M1 a M5, M13 ou M15 sobrevive; `web/src` com diff além da linha `:117` do componente.
4. **Guardrail apagado ou afrouxado em vez de editado:** algum dos três sem o título novo; menos `test(` do que na base em qualquer arquivo; asserção removida sem a troca correspondente do texto exato; texto de tela novo ou alterado.
5. **Texto diferente do texto exato** sem medição que justifique (o `@dev` pode corrigir só número de linha de comentário que mude; qualquer outra diferença volta).

**Não devolve (registra e vira linha nova, ou observação):** cobertura que falta sem frase falsa (sobrevivente de sabotagem deliberada, como o `setDeleteModal(false)` no óbito já registrado, a sombra de `toast` e o `return` sob `if` da B-147), redação de mensagem de falha que continue verdadeira, e achados fora dos arquivos da story.

**No máximo 2 iterações.** Depois da segunda devolução, o `@qa` para e entrega ao orquestrador a lista do que falta, sem terceira rodada.

## Pendências registradas

1. **Não visto em navegador** (D5): modal liberado, campos preservados e texto na tela são leitura do código. Verificação manual opcional em ambiente de teste com a rota interceptada; não bloqueia.
2. **Sobrevivente inócuo:** `setDeleteModal(false)` no handler do óbito passa em todos os testes (mexe no estado do modal do inativar, fechado). Sem linha.
3. **Ampliação teórica do predicado** (D1): um 5xx que não seja 503 com um dos dois códigos destrava o óbito; nenhum emissor no código.
4. **Comentário de `client-mutation.ts:110-118`** cita só as rotas de cadastro e de inativar e diz que "a tela mostra o texto próprio de cada código"; depois desta story o óbito também usa o predicado e mostra o texto do servidor. A frase continua verdadeira para as rotas que cita, mas fica incompleta; a correção (só comentário) vai como item (3) da B-147, para não tocar `src/lib` nesta story.
5. **A forma antiga do `AC4 (k)`** comparava nós da AST num `deepStrictEqual`; a forma nova compara texto (ver textos exatos). Outros testes do arquivo já comparavam texto; não conferido se há a mesma forma em outros arquivos do projeto.

## Texto proposto para o plano

Linha **B-116** depois da implementação (substitui a de hoje; o orquestrador completa PR, merge, CI e deploy):

```text
| B-116 | **Implementada em <data>** (story `REL-FIX-097` Done; mesclada pelo PR <n>, <merge>; CI do PR e do `main` <runs>). Decisão do dono de 2026-12-15: no registro de óbito, o 503 `RATE_LIMIT_UNAVAILABLE` e o 503 `AUTHORIZATION_UNAVAILABLE` deixam o modal aberto e liberado, com o texto do servidor e os campos preservados (por leitura; não visto em navegador); os demais ambíguos e o `STATE_CONFLICT` continuam travando. Uma linha em `TutorPetActions.tsx:117`, a mesma forma do inativar. A rota recusa antes de gravar nos dois casos (cota e autorização, testes permanentes em `api-handlers-pets-obito.test.ts`, três tabelas da autorização). `REL-FIX-046 AC6`, `REL-FIX-035 AC4 (c)` e `REL-FIX-066 AC4 (k)` editados por decisão do dono, não apagados; TEST-RF63-02, TEST-RF66-02 e TEST-RF66-04 junto; TEST-RF63-01 na B-146; TEST-RF66-01, TEST-RF66-03 e o comentário de `client-mutation.ts` na B-147. GO 9/10 do `@po`; gate do `@qa` <resultado>; `npm test` 2685. Origem: `REL-FIX-063` (D3 do `@po`) | `@sm` `@po` `@dev` `@qa` | B-101 | 0,3 d (palpite) | Decisão do dono registrada; 503 de cota e de autorização no óbito sem trava, com o texto do servidor; os demais ambíguos do óbito e o `STATE_CONFLICT` continuam travando; guardrails do óbito editados por decisão, não apagados; `lint`, `typecheck` e `test` verdes |
```

Linhas novas:

```text
| B-146 | Contrato 503 de cota das rotas de cadastro e de inativar em teste permanente (TEST-RF63-01, low, gate da `REL-FIX-063`), só teste: em `web/tests/unit/iter003-tutores-pets-routes.test.ts`, para `POST /api/tutores`, `POST /api/pets` e `PATCH /api/pets/[id]`, cota indisponível dá 503 com `code` `RATE_LIMIT_UNAVAILABLE`, `error` exato da rota, zero cliente service role e zero RPC de gravação (hoje `:225-237` só confere o 503 de `POST /api/pets` e o cliente service role, sem `code` nem `error`). Nenhuma rota muda. Baixa prioridade. Origem: `REL-FIX-097` (D2 do `@po`) | `@sm` `@po` `@dev` `@qa` | — | 0,1 d (palpite) | Os três contratos prendem status, `code`, `error` e a ausência de gravação; os mutantes Q8 e Q9 do gate da `REL-FIX-063` morrem; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

```text
| B-147 | Endurecer a prova por fonte do óbito e corrigir um comentário, depois da `REL-FIX-097` (B-116): (1) em `web/tests/unit/obito-error-vazio.test.ts`, proibir saída de fluxo (`return`, `throw`) entre `const copy` e o `toast` de erro em `handleRegistrarObito` (TEST-RF66-01, Q02 do gate da `REL-FIX-066`); (2) no mesmo arquivo, sombra local de `toast` e de `router` no conjunto do `AC4 (g)` (TEST-RF66-03, Q07); (3) só comentário em `web/src/lib/client-mutation.ts:110-118`: incluir a rota do óbito e dizer que no óbito a tela mostra o texto do servidor. Baixa prioridade. Origem: `REL-FIX-097` (D2 e pendência 4 do `@po`) | `@sm` `@po` `@dev` `@qa` | B-116 | 0,1 d (palpite) | Q02 e Q07 do gate da `REL-FIX-066` morrem; refatorações legítimas passam; o comentário confere com o código; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

## Dev Agent Record

**Agente:** `@dev` (Dex) · **Data:** 2026-12-15 · **Worktree:** `wt-b116`, branch `local/b116`, base `930c732` (sobre `d7eba56`).

### Execução

- **Diff aplicado por `git apply`**, extraído do bloco `diff` da seção "Textos exatos" (linhas 294 a 647 da story em `930c732`; SHA-256 do bloco extraído `52f3d1988c77c9bb8a689ffff778c7c8ac9b6db0a2611f871c2babd63f2a82d4`; a story não fixa SHA-256, então não há com o que comparar). Primeiro só a parte dos três arquivos de teste, depois a do componente. Conferência cruzada: os três arquivos de teste ficaram byte a byte iguais (`cmp`) ao resultado do script de referência do `@po` (`aplica_testes.py`) aplicado a uma cópia `git archive 930c732`.
- **Base** (cópia `git archive 930c732`, `npm test`): 2680 testes, 2680 aprovados, "Piso de cobertura: OK.".
- **Vermelho** (worktree, só os testes): 2685 testes, 2682 aprovados, 3 falhas, exatamente `REL-FIX-046 AC6` (editado), `REL-FIX-066 AC4 (k)` (editado) e `REL-FIX-097 AC1`. Confere com o AC10.
- **Verde** (worktree, testes e a linha `:117`): 2685 testes, 2685 aprovados, 0 falhas, 0 pulados, "Piso de cobertura: OK.".
- **Gate local** (raiz do worktree): `npm run lint` exit 0; `npm run typecheck` exit 0; `npm run check:migrations` "Migration integrity PASS: 45 active file(s)".
- **Contagem de `test(` no início de linha** (base → depois): `obito-error-vazio` 17 → 21; `cadastro-autorizacao-indisponivel` 14 → 14; `api-handlers-pets-obito` 11 → 12. Nenhum teste removido nem pulado.
- **Vizinhos (tarefa 5):** nenhum arquivo além dos quatro da File List foi tocado; a suíte inteira passou (2685/2685), o que inclui `frontend-safety`, `guardrails/ui-e-textos`, `guardrails/status-paciente`, `lancamento-manual-mensagem-erro`, `server-error-text`, `mensagens-de-erro-compartilhadas` e `cadastro-autorizacao-indisponivel`.
- **Invisíveis (AC13):** varredura Python (categorias Cf e Zs fora de U+0020, e CR) nos quatro arquivos e nesta story: zero ocorrências.

### Mutantes (AC11), refeitos

Cópia `git archive` de `8bfcb4c` fora da árvore, link próprio para o `node_modules`, um mutante por vez, os três arquivos da story (`node --test --experimental-strip-types`, 51 testes; controle sem mutação: 51/51). Mutações iguais às do script do `@po` (`mutantes.py`), reexecutadas.

| Id | Falhas | Testes que caíram |
|---|---|---|
| M1, M2, M3, M4, M5 | 3 cada | `REL-FIX-046 AC6`, `REL-FIX-066 AC4 (k)`, `REL-FIX-097 AC1` |
| M6 | 2 | `REL-FIX-046 AC6`, `REL-FIX-035 AC4 (h)` |
| M7 | 3 | `REL-FIX-046 AC6`, `REL-FIX-066 AC4 (k)`, `REL-FIX-097 AC6` (óbito) |
| M7b, M8, M8b, M9 | 1 cada | `REL-FIX-097 AC6` (óbito) |
| M10, M10c | 1 cada | `REL-FIX-066 AC4 (k)` |
| M10b | 2 | `REL-FIX-066 AC4 (k)`, `REL-FIX-097 AC6` (óbito) |
| M11 | 8 | `REL-FIX-046 AC2` (dois), `REL-FIX-046 AC3`, `REL-FIX-063 AC2`, `AC3`, `AC4`, `REL-FIX-035 AC2`, `REL-FIX-097 AC1` |
| M12 | 1 | `REL-FIX-035 AC4 (c)` |
| M13 | 4 | `REL-FIX-046 AC6`, `REL-FIX-035 AC4 (c)`, `REL-FIX-066 AC4 (k)`, `REL-FIX-097 AC1` |
| M14 | 2 | `REL-FIX-046 AC6`, `REL-FIX-035 AC4 (g)` |
| M15 | 2 | `REL-FIX-046 AC6`, `REL-FIX-066 AC4 (k)` |
| M16 | 10 | testes da rota do óbito, entre eles o da cota e o novo de autorização indisponível |
| M17 | 4 | três testes de 401/403 da rota e o novo de autorização indisponível |
| M18 | 1 | o teste da cota da rota (`contador indisponível → 503; nada lido nem escrito`) |
| M19 | 1 | `REL-FIX-097 AC6` (inativar) |
| M20 | 1 | `REL-FIX-097 AC7` |
| R1, R2 | 1 cada | só `REL-FIX-046 AC6` (por desenho) |
| `setDeleteModal(false)` no óbito (sobrevivente conhecido) | 0 | nenhum; confere com a pendência 2 |

Os 24 mutantes (M1 a M20 com as variantes b e c) morreram; o resultado é igual à tabela do `@po`, mutante a mutante.

### Divergências

Nenhuma: o diff aplicou sem ajuste, o total é 2685, o vermelho e os mutantes conferem com a story.

### Não conferido

- Comportamento em navegador (D5): modal liberado, campos preservados e texto na tela seguem sendo leitura do código.
- CI do GitHub (não há push nesta etapa).

## QA Results

**Revisor:** `@qa` (Quinn) · **Data:** 2026-12-15 · **Cabeça revisada:** `e53ac3e` (base `930c732`, sobre `d7eba56`) · **Gate:** `docs/qa/gates/REL-FIX-097-modal-do-obito-nao-trava-na-recusa-antes-de-gravar.yml`

**Veredito: PASS.** Nenhum item da regra de parada acionado; sem iteração.

- **Texto exato:** o bloco `diff` desta story, aplicado a uma cópia de `930c732`, dá os quatro arquivos idênticos byte a byte (`cmp`) aos do worktree. Em `web/src`, só `TutorPetActions.tsx:117` (1/1, sem comentário).
- **Gate local (worktree):** `lint` 0; `typecheck` 0; `npm test` 2685/2685, "Piso de cobertura: OK."; `check:migrations` PASS (45). Base `d7eba56` em cópia: 2680/2680, piso OK. Nomes de teste: os da base todos presentes, salvo os três títulos editados; 5 novos.
- **Nada afrouxou:** os três guardrails foram editados com título novo; cada troca é consequência da decisão (o `AC4 (k)` ficou mais forte no bloco). Contagem de `test(`: 17 → 21, 14 → 14, 11 → 12.
- **Comportamento (condição e escolha do aviso extraídas do fonte real, base e cabeça, sobre `requestJsonMutation` e `withUsableServerError` reais, 50 respostas):** 12 casos mudaram contra o `main`, todos de "trava" para "livre" e todos com um dos dois códigos e status 5xx. Os outros 38 ficaram iguais, entre eles minúsculas, espaço, código numérico, 503 sem `code`, sem corpo ou com HTML, `STATE_CONFLICT`, rede, timeout e resposta malformada. O aviso ficou igual nos 50. Entre os 12 há 500, 502 e 504 com esses códigos: é a ampliação teórica já registrada (pendência 3), sem emissor no código. Rota e `proxy.ts` conferidos: nenhum emissor dos dois códigos depois de `createServiceClient()`.
- **Mutantes:** 14 da tabela refeitos, iguais (M1 a M8, M10, M13 a M15, M20, R1). 17 próprios, todos mortos (Q1 a Q17: tirar o `!`, mover o `STATE_CONFLICT` para dentro do parêntese, destravar por status 503, trocar o texto, limpar campo, fechar o modal, predicado só de um código, rota reordenada, entre outros). Nos testes novos, o AC1 sem a parte que o prende ao fonte deixa passar a linha do `main`, como a story declara; a parte de comportamento derruba a regra do `main` quando cópia e fonte mudam juntas.
- **Frases:** nenhuma falsa. A de memória do `AC4 (k)` foi conferida: com a forma de nós e M7, o processo termina com código -9 (SIGKILL). Observação OBS-RF97-01 (low, sem linha): "só aparece se o error vier vazio" também vale para `error` em branco ou ausente.
- **Não executado:** navegador (D5); CI; M7b, M8b, M9, M10b, M10c, M11, M12, M16 a M19 e R2 não refeitos.
- **Plano:** `closure_proposals` do gate traz a linha B-116 final e as linhas B-146 e B-147; B-148 não usada.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Rascunho (Draft) da story, com a sonda do 503 de autorização e o protótipo da linha nova medidos em cópia | `@sm` (River) |
| 2026-12-15 | 0.2 | Validada pelo `@po`: GO 9/10, Draft → Ready. D1 a D7 decididas; AC1, AC5, AC6, AC10, AC11 e AC12 ajustados; tabela de mutantes trocada pela medida (M1 a M20, R1 e R2); textos exatos, regra de parada do gate, pendências e texto para o plano (B-116, B-146, B-147). N = 5, total esperado 2685 | `@po` (Pax) |
| 2026-12-15 | 0.3 | Implementada pelo `@dev`: diff da seção "Textos exatos" aplicado por `git apply` (testes primeiro, vermelho 3/2685 medido, depois a linha `:117`); 2685/2685, piso OK; lint, typecheck e check:migrations verdes; M1 a M20, R1 e R2 refeitos, iguais à tabela. Ready → InProgress → InReview | `@dev` (Dex) |
| 2026-12-15 | 0.4 | Gate do `@qa`: PASS, sem iteração; QA Results e gate `docs/qa/gates/REL-FIX-097-modal-do-obito-nao-trava-na-recusa-antes-de-gravar.yml` | `@qa` (Quinn) |
| 2026-12-15 | 0.5 | Status: InReview → Done. PR #171 mesclado (`93c9e9f`); CI do PR run `49441748099` (cabeça `9467de5`), tentativa 1: 11 jobs success e 1 skipped, 2710 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; CI do `main`, run `49443022040` (`93c9e9f`), tentativa 1, 11 jobs success e 1 skipped, 2710 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; deployment de Production `8554755243` success. Sobras do gate nas linhas B-146 e B-147 do plano | Orquestrador |
