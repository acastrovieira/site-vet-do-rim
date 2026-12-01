# Story ITER-002.1: Reenvio de laudo pela tela e confirmação do refund (continuação da ITER-002)

## Status

Done

**Executor:** @dev para a Edge Function `parse-laudo`, a lista de laudos, o `LaudoUploader` e os testes; @data-engineer **somente** para o pgTAP do AC11 (arquivo de teste, sem migration); @devops para push/PR e para a aplicação em produção, na mesma janela da `ITER-002`, pelo runbook e com confirmação do dono.
**Quality gate:** @qa (`*qa-gate`), diferente dos executores. CodeRabbit: a CLI só roda em WSL; se estiver indisponível, o @qa registra revisão manual em QA Results (mesmo padrão da `ITER-000` e da `ITER-002`).
**Fonte:** seção **QA Results** de `docs/stories/ITER-002.fluxo-laudo-ia.md` (achados **Q-02** e **Q-03**, e o que o QA anotou sobre Q-05, AC5 e PROD-1); `docs/plano-iteracao-2026-12.md` (Sprint 2, objetivo: "falha do provedor não trava o laudo nem consome cota"); `docs/STATUS.md` (§3 P0-3, linha 62; §3.1 PROD-1, linha 71); `docs/runbooks/iter-002-aplicacao-producao.md` (§2.1, cron).

## Story

**Como** veterinário que enviou um laudo para leitura por IA e teve a análise interrompida (timeout, falha do provedor, resposta incerta ou leitura rejeitada),
**quero** reenviar a análise pela lista de laudos, a qualquer momento e em qualquer sessão, sabendo com clareza quando isso reaproveita a reserva e quando consome uma nova análise, e receber do servidor só afirmações confirmadas sobre a minha cota,
**para que** a falha do provedor não deixe o laudo parado nem a minha cota presa até o cron do dia seguinte, e para que a tela nunca me prometa uma devolução de cota que o servidor não confirmou.

## Contexto

Esta story trata **somente** dos achados Q-02 e Q-03 do QA gate da `ITER-002` (veredito CONCERNS, status `Done`, ainda **não aplicada em produção**). Fatos verificados no código em 2026-12-01 (arquivo:linha, `HEAD` `99847c9`):

- **Q-02 — retorno do refund ignorado.** Em `supabase/functions/parse-laudo/index.ts:932-948`, o bloco do `catch` faz `await supabase.rpc("refund_laudo_ia", {...})` (`:934-943`) sem ler o retorno. O cliente do Supabase não lança em erro de RPC: devolve `{ data, error }`. O `try/catch` interno (`:933`, `:944-948`) só captura exceção de rede ou de runtime, de modo que `console.error("[parse-laudo] event=refund_failed")` (`:947`) **nunca dispara para erro de RPC** (por exemplo `claim_not_found`, lease vencida depois do corte de 135 s, `service_role_required`). Em seguida, `publicFailureMessage(classified.code, classified.retryable)` (`:953`) escolhe o texto só pela classificação do erro: `contracts.ts:700` e `:702` afirmam "A cota reservada foi mantida", e `:704`, `:706` e `:713` afirmam "A cota foi devolvida". Nenhuma dessas frases foi confirmada pelo refund. Não há perda permanente de cota: a lease de 180 s vence, a nova tentativa do mesmo ator vira `reclaimed` ou o reaper devolve a reserva. O defeito é a afirmação possivelmente falsa e o evento que não dispara.
- **Q-03 — não existe reenvio fora da sessão do upload.** Só o `LaudoUploader` (`web/src/components/lab/LaudoUploader.tsx`) invoca `parse-laudo` (`:367`). O botão de análise só aparece quando o componente tem `laudoId` em estado local (`:586`), isto é, na sessão que fez o upload. A lista de laudos (`web/src/app/lab/pacientes/[petId]/laudos/page.tsx:159-184`) só mostra o rótulo de status e, para `aguardando_revisao`, o link "Revisar" (`:175-182`); para `erro` não há ação. Não existe página de detalhe do laudo além de `/laudos/[laudoId]/revisao`. Depois de um desfecho desconhecido (504, falha de rede, `status >= 500`; `web/src/lib/lab/function-error.ts:80`, `:85`, `:91`), `setAiRetryBlocked(true)` (`LaudoUploader.tsx:374`) desabilita o botão (`:601`, rótulo "Recarregue para confirmar o status", `:609`) e a mensagem manda "Recarregue a página" (`:23`, `:639-640`), mas a página recarregada não tem como reenviar. Resultado: fora da sessão do upload, uma reserva em `retryable_error` só volta pelo cron diário (`web/vercel.json`, `30 6 * * *`), em até ~24 h, e o laudo de PROD-1, que o reaper devolve a `erro` com `erro_ia = 'stale_processing_recovered'` (`supabase/migrations/20261201120200_iter002_laudo_ia_claim_lifecycle.sql:1190-1191`), não tem como ser reenviado pela tela.
- **O banco já suporta o reenvio (nada a mudar nele).** Em `claim_laudo_ia` (versão vigente em `20261201120500_iter002_review_fixes.sql`): laudo em `pendente`, `erro` ou `processando` é aceito (`:480`); claim aberto do **mesmo ator** em `retryable_error` ou `processing` com lease vencida é reaproveitado, com a mesma reserva e sem nova cobrança (`:484-524`, D1); lease válida ou reserva aberta de **outro ator** devolve `processing`, sem cobrança (`:497-518`); laudo `processando` sem claim com menos de 15 min de atividade lança `already_processing` (`:525-527`, D8); depois de erro terminal ou de `review_rejected` não há claim aberto e a chamada abre claim novo e cobra de novo (D1, D3 da `ITER-002`). `refund_laudo_ia` com `p_retryable = true` grava o laudo em `erro` e mantém a reserva (`20261201120200_…sql:320`, `:344`). Autorização: autor do laudo (`vet_id`/`created_by`) ou `clinic_admin` (`20261201120500_…sql:348-356`).
- **Divergência Q-05 (dependência do AC7).** A Edge pré-filtra `laudo.vet_id !== user.id` (`index.ts:679`), antes do claim, usando o cliente de service role. O claim aceita também `created_by` e `clinic_admin`. Se a lista passar a oferecer o reenvio para quem o claim autoriza, mas a Edge recusar quem não é `vet_id`, a ação aparece e falha com "Laudo não encontrado" (`index.ts:565-567`, `:680`).
- **O que o pré-filtro protege hoje (base da D1).** Entre a leitura com service role (`index.ts:673-677`) e o claim, a Edge tem dois ramos com resposta **diferente** de "Laudo não encontrado": `clinic_id` nulo → "Servico temporariamente indisponivel" (`:688-691`) e path fora do canônico → "O arquivo salvo não está pronto para análise" (`:697-701`). Hoje só o `vet_id` chega a eles. Sem o pré-filtro, qualquer usuário com papel profissional que conheça o UUID de um laudo de terceiros conseguiria distinguir "existe com path inválido" ou "existe sem clínica" de "não existe". O próprio claim já recusa com `laudo_not_found` quem não tem membership (`20261201120500_…sql:326-329`) e quem não é autor nem `clinic_admin` (`:348-356`), sempre **antes** da checagem de path (`path_mismatch`, `:358-366`) e antes de qualquer reserva de cota (`quota_exhausted`, `:682`, `:693`); e o download usa o `storage_path` devolvido pelo claim (`index.ts:748`, `:768-769`), não o lido antes. Logo a checagem de path da Edge antes do claim é redundante com a do banco.
- **Refund com `p_retryable = true` também pode devolver a cota.** Em `refund_laudo_ia` (`20261201120200_…sql:309-353`), `p_retryable = true` só mantém a reserva (`retryable_reserved`) se `attempt_count < 3`; na terceira tentativa a função libera a reserva e devolve `refunded`. Portanto a disposição, e não o `p_retryable` enviado, é o que diz se a cota foi mantida ou devolvida.
- **Limite da informação visível na lista.** A lista lê `laudos_pdf` com `id, nome_arquivo, tipo_exame, status, erro_ia, created_at` (`page.tsx:81`). O estado da reserva de cota (`reserved` ou `refunded`) e a idade do claim vivem em `private.laudo_ia_claims`, que a tela não lê. Logo, para um laudo em `erro` por falha recuperável (`provider_timeout`, `provider_rate_limited`, `provider_unavailable`, `storage_missing`, `worker_crashed`), a tela **não sabe** se a reserva ainda existe ou se o reaper (15 min ocioso, D8) já a devolveu; no segundo caso o reenvio cobra de novo. Por isso o aviso de cota antes do reenvio tem de ser condicional para falha recuperável, e a afirmação firme só vem depois, da resposta do servidor (AC8, AC9).
- **Runbook.** `docs/runbooks/iter-002-aplicacao-producao.md:154` (parágrafo "Cron da Vercel") já descreve a limitação (a tela só oferece o reenvio na mesma sessão; achado Q-03). Quando a tela passar a oferecer o reenvio, esse parágrafo e o item 4 da verificação pós-deploy (`:161`) ficam desatualizados (AC13).

## Restrições explícitas

- **Nada é aplicado em produção.** Nenhum agente recebe credenciais de produção. A aplicação é do @devops, pelo runbook e com confirmação explícita do dono.
- **Sem migration (expectativa).** Migrations são append-only e do @data-engineer. Se o @dev concluir que algum AC exige migration (por exemplo, expor o estado da reserva para a tela), ele **para**, registra o motivo no Dev Agent Record e devolve a story ao @po; qualquer migration nova entra em `supabase/migration-integrity.json` e `npm run check:migrations` passa.
- **Autorização só no servidor.** A visibilidade do botão é conveniência de UX. Quem pode acionar a IA é decidido só por `claim_laudo_ia` (D1: o pré-filtro `vet_id` da Edge sai, AC7). Antes do claim, a Edge não devolve resposta que dependa do laudo lido com service role além da de laudo inexistente, nem registra dado desse laudo (AC7(b)). Nunca por `profiles.role`, valor do cliente ou estado do componente. Service role só depois de autorizar, nunca em `'use client'`.
- **Sem PII** em logs, eventos, respostas, fixtures e relatórios (nomes, e-mails, CPF, telefone, paths de storage, conteúdo clínico, texto cru de erro do banco). Os novos logs trazem só código da allowlist.
- **Nenhuma afirmação sobre cota sem confirmação do servidor** (Q-02), na Edge e na tela.
- **Teste que executa a lógica.** O achado Q-01 (handlers não executados em teste) está fora desta story, mas toda lógica nova deve ser coberta por teste que a **execute** (função extraída ou pura, ou handler com dependências injetadas). Regex ou `indexOf` sobre o fonte não valem como evidência de AC.
- **Autoridade:** `git push`/PR só com o @devops; gate final com o @qa (`*qa-gate`); a story só passa a `Ready` pelo @po.
- Não alterar valores de referência clínica, o modelo ou o provedor de IA, o limite de cota (`ai_quota_limit`) nem o mecanismo de reaproveitamento de claim (D1 da `ITER-002`).

## Dependências

- **`ITER-002` (`Done`, ainda não aplicada em produção).** Esta story pressupõe o contrato de RPCs, o estado `aguardando_revisao`, `review_rejected` e o reaper da `ITER-002`. **Recomendação do QA: sair na mesma janela de deploy da `ITER-002`** (D6), porque o aviso e o reenvio descritos aqui só fazem sentido com o banco novo, e porque a sequência "Edge Function, depois app" do runbook (§2.1) se mantém, agora com os commits desta story.
- **Banco:** nenhuma migration nova esperada. Suíte pgTAP local (`supabase db reset --local --no-seed` e `supabase test db --local`, CLI 2.107.0) para o AC11.
- **Edge Function:** gates do CI `edge-contract` (`deno check --frozen --lock=deno.lock index.ts` e `deno lint --rules-include=no-deprecated-deno-api .`) e `npm run check:edge`.
- **Decisões do @po:** D1 (Q-05), D2 (conjunto de estados que oferece a ação) e D5 (laudo `pendente`) **decididas na validação** (ver "Decisões"); não há decisão do @po pendente para o AC1 a AC14.

## Critérios de aceitação

Cada critério indica o achado (Q-02, Q-03), o objetivo da Sprint 2 ou o item do STATUS que rastreia.

### Edge Function: confirmação do refund (Q-02)

1. **O retorno do refund é conferido.** Existe uma função com dependências injetadas (cliente de RPC e logger), extraída para `supabase/functions/parse-laudo/contracts.ts` (ou arquivo novo coberto por `npm run check:edge`), que executa `refund_laudo_ia` e devolve um desfecho tipado com três valores possíveis, decidido pela **disposição devolvida pelo banco**: **mantida** (`retryable_reserved` ou `already_retryable`, só aceitas quando o pedido foi `p_retryable = true`), **devolvida** (`refunded` ou `already_refunded`, com `p_retryable` `true` ou `false`: com `true`, `refunded` é a terceira tentativa, `attempt_count >= 3`, ver Contexto) e **não confirmada**. São "não confirmada": retorno com `error` preenchido; exceção; `data` vazio ou sem linha; disposição fora das quatro conhecidas; disposição de mantida em pedido com `p_retryable = false`. O `index.ts` passa a usar essa função no lugar do `rpc` solto. *Rastreia: Q-02; objetivo da Sprint 2 ("não consome cota").*
2. **O evento de falha dispara para erro de RPC, sem PII.** Em qualquer desfecho "não confirmada", o log emite `event=refund_failed` com **apenas** um código de uma allowlist fechada (por exemplo SQLSTATE ou um dos códigos do contrato: `claim_not_found`, `service_role_required`, `invalid_request`, `stale_or_invalid_claim`, `unexpected_disposition`, `rpc_exception`; texto fora da lista vira `unknown`). Nunca registra `message` crua do banco, ids de laudo, de claim ou de usuário, nem payload. Em desfecho confirmado não há esse log. *Rastreia: Q-02; invariante 7 do projeto.*
3. **A resposta ao usuário não afirma o que não foi confirmado.** A resposta de falha da Edge Function traz, de forma estruturada, o desfecho da cota (mantida, devolvida ou não confirmada; o nome do campo é do @dev) e a mensagem pública é escolhida **por esse desfecho**, não só pela classificação do erro. Para "não confirmada" o texto é neutro e não menciona "mantida" nem "devolvida" (por exemplo: o status da sua cota será reconciliado automaticamente; você pode tentar novamente pela lista de laudos). As frases de `contracts.ts:700`, `:702`, `:704`, `:706` e `:713` só são usadas quando o desfecho correspondente foi confirmado. Os campos já existentes (`success`, `code`, `retryable`, `error`) continuam presentes. *Rastreia: Q-02.*
4. **Teste executa a lógica do refund.** Testes no Node (por exemplo em `web/tests/unit/parse-laudo-contracts.test.ts`) chamam a função do AC1 com um cliente de RPC simulado e provam, no mínimo: `retryable_reserved` e `already_retryable` com `p_retryable = true` → mantida; `refunded` e `already_refunded` com `p_retryable = false` → devolvida; `refunded` com `p_retryable = true` (terceira tentativa) → devolvida, e a mensagem pública é a de cota devolvida mesmo para código recuperável (`provider_timeout`); `retryable_reserved` com `p_retryable = false` → não confirmada; `{ error }` → não confirmada **e** `event=refund_failed` registrado com código da allowlist; exceção → não confirmada e evento; `data` vazio → não confirmada; disposição desconhecida → não confirmada; nenhum log contém o texto da mensagem de erro nem identificadores; a mensagem pública de cada desfecho respeita o AC3. **Invariante preservada:** o refund só é chamado depois que `activeClaim` existe e uma única vez no `index.ts`. O teste por regex de `web/tests/unit/parse-laudo-contracts.test.ts:196-202` procura literalmente `.rpc("refund_laudo_ia",` no `index.ts` e quebraria com a extração; o @dev o ajusta **só** para apontar para a chamada da nova função (uma única ocorrência no `index.ts`, depois de `if (supabase && activeClaim)`), sem afrouxar a intenção, e registra o ajuste no Dev Agent Record. Esse teste por regex é regressão estrutural, não evidência do AC1 a AC3 (a evidência é a execução da função). *Rastreia: Q-02; restrição de teste.*

### Reenvio pela tela (Q-03)

5. **Ação de reenvio na lista de laudos.** Na lista de laudos do paciente (`laudos/page.tsx`), cada laudo cujo estado, segundo a D2, admite novo envio exibe a ação "Analisar com IA novamente" (rótulo final do @po/@dev), inclusive depois de recarregar a página, em outra sessão e para o laudo de PROD-1 depois que o reaper o devolver a `erro`. A ação invoca a mesma Edge Function `parse-laudo` já usada pelo `LaudoUploader` (sem criar caminho paralelo ao claim). A ação **não** aparece para `pendente` (conforme D5), `processando`, `aguardando_revisao` (esse já tem "Revisar"), `concluido` e `abandonado`. A decisão de exibir é uma função pura (entrada: `status` e `erro_ia` do laudo e se o usuário logado é autor ou `clinic_admin`, conforme o AC7; saída: ação disponível ou não e o tipo de aviso), coberta por teste que percorre todos os valores de `LaudoStatus` e todos os `erro_ia` conhecidos (os 12 códigos de `LaudoIaErrorCode`, `review_rejected`, `stale_processing_recovered`, `null` e um valor desconhecido, que não oferece a ação). Pela D2: em `erro`, oferecem a ação todos os `erro_ia` conhecidos **exceto** `invalid_pdf`; `null` e valor desconhecido não oferecem. *Rastreia: Q-03; PROD-1 (STATUS §3.1); objetivo da Sprint 2.*
6. **Autorização continua no servidor.** O cliente não decide quem pode reenviar: a visibilidade da ação (AC5) não é verificação de segurança, e a recusa vem da Edge Function e do `claim_laudo_ia`. Quando o servidor responde que o laudo não foi encontrado (ator sem autoria nem papel de `clinic_admin`, outra clínica), a tela mostra mensagem genérica, sem revelar a existência de laudo de terceiros, e não oferece nova tentativa automática. Teste executa a função que traduz a resposta da Edge Function em estado da tela (função pura) para: sucesso com `reviewRequired`, `processing`, `awaiting_review`, `already_completed`, `attempts_exhausted`, `terminal`, `laudo não encontrado`, `limite de análises atingido`, falha com cota mantida, devolvida e não confirmada (AC3). *Rastreia: Q-03; invariante 2 do projeto.*
7. **Q-05: o pré-filtro `vet_id` sai e a autorização efetiva fica só no `claim_laudo_ia`, sem vazar nada do laudo para quem o claim recusa (D1).**
   - **(a) Regra de acesso.** O pré-filtro `laudo.vet_id !== user.id` (`index.ts:679`) é removido. Quem pode acionar a IA passa a ser exatamente quem `claim_laudo_ia` aceita: autor por `vet_id` ou `created_by`, ou `clinic_admin`, com membership ativa na clínica do laudo. Nenhuma mudança no claim (é do banco e não é necessária). A checagem preliminar de papel profissional (`index.ts:628-640`) e os rate limits continuam como estão.
   - **(b) Nenhum vazamento antes da autorização.** Para um ator que o claim recusa (sem membership na clínica do laudo, ou membro que não é autor nem `clinic_admin`), a resposta da Edge Function é **idêntica** (mesmo status HTTP e mesmo corpo JSON, sem `code` nem campo extra) à de um laudo inexistente, inclusive quando o laudo existe com `clinic_id` nulo ou com `storage_path` fora do canônico. Consequências obrigatórias: o ramo de `clinic_id` nulo (`index.ts:688-691`) passa a devolver a resposta de laudo inexistente (o log `event=missing_clinic_context`, sem ids, pode ficar); a checagem de path canônico antes do claim (`index.ts:697-701`) é removida ou passa a devolver a resposta de laudo inexistente, e a mensagem "O arquivo salvo não está pronto para análise" só é devolvida quando o próprio claim levanta `path_mismatch` (que o banco só faz depois de autorizar e antes de reservar cota; ver Contexto), mapeado em `handleClaimRpcError`. Nenhum dado lido com service role antes do claim (existência, `status`, `vet_id`, `clinic_id`, `storage_path`) aparece em resposta ou em log; logs anteriores ao claim só com `event=` da allowlist. Nenhum download de storage, chamada ao provedor ou refund acontece sem claim `claimed`/`reclaimed` (comportamento atual, mantido).
   - **(c) Teste que executa a decisão.** O @dev extrai a etapa "laudo lido → resposta antes do claim / seguir para o claim" e o mapeamento do erro do claim para uma função com dependências injetadas (ou o handler com cliente simulado) e o teste no Node prova, executando-a: autor via `vet_id` segue para o claim; autor via `created_by` segue; `clinic_admin` não autor segue; claim recusando com `laudo_not_found` (membro não autor e não admin; ator de outra clínica) produz resposta **byte a byte igual** à do laudo inexistente; laudo com `clinic_id` nulo e laudo com path não canônico, para ator recusado, produzem a mesma resposta igual; `path_mismatch` vindo do claim (ator autorizado) produz a mensagem de arquivo não pronto; nenhum log emitido nesses casos contém id de laudo, de usuário, de clínica ou path. A recusa no banco (sem cobrança) já é provada pelo cenário D do `laudo_ia_flow_behavior_test.sql` (`:510`); o @data-engineer cita esse cenário no AC11 em vez de duplicá-lo.
   - **(d) A tela espelha a regra (só UX).** A lista passa a ler `vet_id` e `created_by` de `laudos_pdf` (colunas já existentes; sem migration) e usa `user.id` e `activeClinic.membershipRole` que `requireLabClinicContext` já fornece. A ação do AC5 só aparece quando o usuário é autor (`vet_id` ou `created_by`) ou `clinic_admin` da clínica ativa; isso não é verificação de segurança (AC6). O teste da função pura do AC5 inclui: autor via `vet_id` vê; autor via `created_by` vê; `clinic_admin` não autor vê; vet não autor não vê.
   *Rastreia: Q-05 (registrada pelo QA como baixa, tratada aqui porque a ação de Q-03 a expõe); invariantes 2, 3 e 7 do projeto.*
8. **A tela informa o consumo de cota sem prometer além do que o servidor sabe.** Antes do reenvio, o aviso é derivado do estado do laudo por função pura, com três saídas: (a) **consome uma nova análise** quando o laudo está em `erro` por erro terminal (`provider_rejected`, `invalid_provider_response`, `invalid_result_schema`, `result_too_large`, `attempts_exhausted`, `internal_processing_error`), por leitura rejeitada (`review_rejected`; a cota daquela leitura não volta, D3 da `ITER-002`) ou por `stale_processing_recovered` (não havia reserva); (b) **tenta reaproveitar a reserva, e só consome nova análise se o sistema já a tiver devolvido** quando o `erro_ia` é de falha recuperável (`provider_timeout`, `provider_rate_limited`, `provider_unavailable`, `storage_missing`, `worker_crashed`), porque a tela não enxerga o estado da reserva (ver Contexto); (c) **aviso neutro** quando o `erro_ia` é nulo ou desconhecido. O texto da saída (b) nunca afirma que a reserva existe. O aviso aparece antes de o usuário confirmar, em um passo explícito de confirmação (o clique em "Analisar com IA novamente" não dispara a chamada sozinho sem esse aviso visível). O conjunto de `erro_ia` elegíveis é o da D2 (`invalid_pdf` não oferece a ação, logo não tem aviso); os textos finais são da D3 (@dev, revisados pelo @po). A tabela `erro_ia` → saída é coberta por teste que percorre todos os códigos. *Rastreia: Q-03; objetivo da Sprint 2 ("não consome cota").*
9. **Depois da resposta, a tela só afirma o que o servidor confirmou.** O texto exibido depois do reenvio usa o desfecho estruturado do AC3 e a disposição que a Edge devolver: não diz "cota devolvida" nem "cota mantida" sem confirmação; quando o servidor responde `processing`, diz que o laudo já está em processamento e não menciona cobrança; quando responde `awaiting_review`, oferece o link "Revisar" (sem nova chamada); quando responde sucesso com `reviewRequired`, abre a revisão da `ITER-002` (`AiResultReview`, AC11 da `ITER-002`). O contador de análises usadas na tela só incrementa quando o servidor confirma sucesso, e a tela recarrega (`router.refresh()`) depois de qualquer desfecho para que o rótulo da lista reflita o estado real. Os textos são cobertos pelo teste do AC6. *Rastreia: Q-02, Q-03.*
10. **Desfecho desconhecido (504, falha de rede, `status >= 500`) tem saída segura.** O bloqueio atual do botão (`LaudoUploader.tsx:374`, `:601`, `:609`, `:639-640`) deixa de ser um beco sem saída que só diz "Recarregue". Depois de um desfecho desconhecido, a tela **consulta o estado real do laudo no servidor** (leitura sujeita a RLS e filtrada por clínica; o meio, rota ou leitura direta do cliente autenticado, é decisão D4 do @dev, sem migration) antes de liberar o reenvio, por função pura que decide: `erro` → libera o reenvio (com o aviso do AC8); `aguardando_revisao` → mostra "Revisar", não oferece reenvio; `concluido` → informa que já foi processado, sem reenvio; `processando` → **mantém bloqueado**, com mensagem "ainda em processamento" e nova consulta manual permitida; leitura que falhou, laudo não encontrado ou estado desconhecido → mantém bloqueado. A mesma função serve ao `LaudoUploader` e à ação da lista. Teste executa a função para cada estado e para falha de leitura. Enquanto uma chamada está em voo, a ação não pode ser acionada de novo (duplo clique gera uma única invocação; teste da lógica de reentrância). *Rastreia: Q-03; objetivo da Sprint 2.*
11. **Sem cobrança dupla após desfecho desconhecido, provado por teste de banco.** Novo cenário pgTAP em `supabase/tests/` (arquivo novo ou cenário novo em `laudo_ia_flow_behavior_test.sql`, sem editar a lógica dos cenários existentes; sem migration) com usuários e clínica sintéticos prova a sequência de um 504 em que o worker continuou vivo: (1) claim `claimed` (1 unidade reservada); (2) nova requisição do mesmo ator, com chave nova, enquanto a lease é válida → disposição `processing`, `ai_quota_used` inalterado, nenhum claim novo; (3) lease vence → nova requisição com chave nova → `reclaimed`, mesma reserva, `ai_quota_used` inalterado; (4) finalize → `aguardando_revisao` e `ai_quota_used` aumentado exatamente 1 unidade no total do percurso. Cobre também: reenvio depois de `review_rejected` e depois de erro terminal cobra exatamente 1 nova unidade (total 2 no percurso), e reenvio de `stale_processing_recovered` cobra 1. Se o @data-engineer constatar que algum desses percursos já está provado por cenário existente (A, B, C, D, E, J do `laudo_ia_flow_behavior_test.sql`), ele cita o cenário e as linhas no Dev Agent Record em vez de duplicar, e só acrescenta o que faltar (em especial o passo 2 com lease válida seguido do passo 3). A recusa sem cobrança para quem não é autor nem `clinic_admin` (base do AC7) é citada do cenário D (`:510`), sem duplicar. Nenhuma migration; nenhum cenário existente tem a lógica alterada. *Rastreia: Q-03; objetivo da Sprint 2 ("não consome cota"); P0-3.*

### Runbook e fechamento

12. **PROD-1 alcançável pela tela.** Depois da execução do cron/reaper (runbook §3, `prod1_preso_esperado_0_apos_cron`), o laudo de PROD-1, agora em `erro` com `stale_processing_recovered`, passa a ter a ação do AC5 e o aviso da saída (a) do AC8 (consome uma nova análise). A verificação pós-aplicação do runbook inclui um passo somente leitura e sem PII que confirma por contagem que existem laudos `erro` elegíveis ao reenvio e que o de PROD-1 saiu de `processando`; a story **não** reenvia nem altera o laudo real em produção (a decisão de reenviar é do veterinário dono do laudo). *Rastreia: PROD-1 (STATUS §3.1).*
13. **Runbook §2.1 corrigido.** `docs/runbooks/iter-002-aplicacao-producao.md` é atualizado: o parágrafo "Cron da Vercel" (linha 154) passa a dizer que o reenvio imediato é feito pela lista de laudos (fora da sessão do upload) e que o cron diário é só a rede de segurança para quem não reenvia (a limitação "só na mesma sessão" e o "até ~24 h" deixam de ser a regra geral; com a D1, autor por `vet_id`/`created_by` e `clinic_admin` podem reenviar); o item 4 da verificação pós-deploy (linha 161) inclui o reenvio pela lista e o aviso de cota com conta e PDF sintéticos; a tabela de combinações (linhas 128-134) ganha a linha "app desta story + Edge Function da `ITER-002` sem esta story": a ação aparece, a resposta não traz o desfecho estruturado do AC3 e a tela cai no texto neutro, e autor por `created_by` ou `clinic_admin` recebe "Laudo não encontrado" até a Edge desta story ser implantada (por isso a ordem Edge Function → app se mantém). A frequência do cron (Q-04) **não** é alterada. Sem credenciais nem PII. *Rastreia: Q-03 (recomendação do QA de corrigir a frase do runbook).*
14. **Gates verdes, sem PII, sem produção e QA.** `npm run lint`, `npm run typecheck`, `npm test` (incluindo os testes novos no script `test` de `web/package.json`), `npm run check:edge`, `npm run check:migrations` (manifesto inalterado, sem migration nova), `deno check --frozen --lock=deno.lock index.ts` e `deno lint --rules-include=no-deprecated-deno-api .` (CI `edge-contract`), `supabase db reset --local --no-seed` e `supabase test db --local` passam. Nenhum log, resposta, fixture ou relatório da story contém PII (AC2). Cada AC novo tem pelo menos um teste que executa a lógica (restrição de teste). O @qa registra o veredito em QA Results. *Rastreia: gate da `ITER-002`; invariantes 6 e 7.*

## Definição de pronto

- AC1 a AC14 atendidos e evidenciados (saída dos gates, nomes dos testes, cenário pgTAP do AC11) no Dev Agent Record.
- Decisões D1 (Q-05), D2 e D5 registradas pelo @po na validação (ver "Decisões"); D3 e D4 registradas pelo @dev no Dev Agent Record antes de implementar o AC3, AC8 e AC10. D6 é do dono e do @devops e **não bloqueia o Done**.
- Nenhuma migration nova; se houver, vira exceção documentada pelo @po e pelo @data-engineer antes de implementar.
- Runbook corrigido (AC13), sem credenciais e sem PII.
- `@qa *qa-gate` com veredito PASS/CONCERNS/WAIVED; só então o @qa move o Status para `Done`.
- **A aplicação em produção NÃO faz parte do Done desta story.** O Done se alcança em ambiente local/CI, sem credencial nem acesso a produção, e a story pode ficar `Done` com produção inalterada. A aplicação é trabalho posterior do @devops: deve sair **na mesma janela de deploy da `ITER-002`** (D6), pelo runbook e só com confirmação explícita do dono. Esta story não marca P0-3 nem PROD-1 como encerrados em `docs/STATUS.md`; isso só ocorre depois da aplicação e das evidências pós-aplicação.

## Fora de escopo

- **Q-01** (handlers não executados em teste): não se refatora o handler inteiro de `parse-laudo` nem se cobrem as rotas `review`, `review/reject`, `results-local`, `exames-manuais` e `cron`. Só a lógica nova desta story deve ser executável em teste.
- **Q-04** (agenda diária do cron e plano da Vercel): a frequência de `web/vercel.json` não muda; a confirmação do plano continua pendente do dono.
- **Q-06** (`finishReason` ausente aceito), **Q-07** (comentário de `ai-review.ts:12`), **Q-08** (escopo de rate limit compartilhado `laudo_local_extraction`) e **Q-09** (confirmação da D4 da `ITER-002` pelo dono).
- Qualquer mudança em `claim_laudo_ia`, `refund_laudo_ia`, `finalize_laudo_ia`, no reaper, na lease, no ciclo de cota ou em outra função de banco. Qualquer exposição nova do estado da reserva (view, RPC ou coluna) para a tela: se for desejada, vira story própria do @data-engineer.
- Reenvio (primeira análise) de laudo `pendente` pela lista (D5): candidato a story seguinte.
- Mitigação de enumeração por tempo de resposta (o caminho de laudo existente chama o claim, o de laudo inexistente não): risco residual aceito na D1, ver "Riscos".
- Ações em lote, reenvio automático, notificações ao usuário e reprocessamento de laudos `concluido`.
- Reclassificar os laudos `concluido` por IA de produção (D7 da `ITER-002`, pendente do dono).
- Aplicar qualquer migration, deploy ou configuração em produção; reenviar ou alterar o laudo real de PROD-1.
- Teste E2E com sessão e banco reais (limitação de ambiente já registrada pelo QA; o runbook §2.1(d) item 4 cobre com conta sintética).

## Decisões

| # | Decisão | Quem decide | Onde registrar | Bloqueia |
|---|---|---|---|---|
| D1 | **Decidido (@po, 2026-12-01): o pré-filtro `vet_id === user.id` da Edge (`index.ts:679`) é removido** e a autorização efetiva fica só no `claim_laudo_ia` (autor por `vet_id`/`created_by` ou `clinic_admin`, com membership ativa). A alternativa de manter o pré-filtro foi descartada. **Avaliação de segurança:** o claim recusa com `laudo_not_found` antes de qualquer checagem de path ou reserva de cota, mas a Edge, que lê o laudo com service role antes do claim, tem dois ramos que hoje só o `vet_id` alcança e que, sem o pré-filtro, revelariam existência e estado do laudo a um terceiro (`clinic_id` nulo e path não canônico; ver Contexto). Por isso a remoção só é aceita com o AC7(b): resposta idêntica à de laudo inexistente para todo ator recusado, path conferido só pelo claim, nada lido antes do claim em resposta ou log, provado por teste que executa a lógica (AC7(c)). **Risco residual aceito:** diferença de tempo de resposta entre laudo inexistente (sem claim) e laudo existente recusado (com claim); exige conhecer um UUID v4 de laudo de outra clínica e não revela conteúdo, status nem path. Sem migration | **@po** | Esta seção e AC7 | — (decidida) |
| D2 | **Decidido (@po, 2026-12-01), proposta do @sm aceita:** a ação é oferecida só para laudo em `erro` com `erro_ia` em: `provider_timeout`, `provider_rate_limited`, `provider_unavailable`, `storage_missing`, `worker_crashed` (aviso (b) do AC8); `provider_rejected`, `invalid_provider_response`, `invalid_result_schema`, `result_too_large`, `attempts_exhausted`, `internal_processing_error`, `review_rejected`, `stale_processing_recovered` (aviso (a) do AC8). Ficam **sem** a ação: `invalid_pdf` (reenviar o mesmo PDF inválido não adianta; o caminho é a extração gratuita ou outro PDF), `erro_ia` nulo e valor desconhecido. `storage_missing` entra porque o servidor recusa de novo se o objeto continuar ausente, sem cobrança nova enquanto a reserva existir | @po | Esta seção | — (decidida) |
| D3 | Forma do aviso de cota (AC8): textos finais, e o desfecho estruturado da resposta da Edge (AC3), incluindo se a Edge passa a informar a disposição `claimed`/`reclaimed` para a tela dizer, depois da resposta, se consumiu nova unidade | @dev (textos revisados pelo @po) | Dev Agent Record | AC3, AC8, AC9 |
| D4 | Como a tela consulta o estado real do laudo depois de um desfecho desconhecido (AC10): rota de API autenticada que lê pela RLS do usuário, ou leitura pelo cliente autenticado já usado na página. Sem migration; se for preciso expor algo novo no banco, parar (ver Restrições) | @dev | Dev Agent Record | AC10 |
| D5 | Laudo `pendente` (PDF salvo, nunca analisado, fora da sessão do upload) também ganha a ação na lista? Não é o caso do Q-03 (que trata `erro`/`processando` recuperado) e o claim o aceita. **Decidido (@po, 2026-12-01): fora desta story**, para não ampliar o escopo; candidato a story seguinte. A função do AC5 não oferece a ação para `pendente` | @po | Esta seção e "Fora de escopo" | — (decidida) |
| D6 | Esta story sai na mesma janela de deploy da `ITER-002` (recomendação do QA) | Dono, com @devops | Runbook e `docs/STATUS.md` na aplicação | Só a aplicação em produção; **não bloqueia o Done** |

## Tasks / Subtasks

### @po
- [x] Decidir D1 (Q-05: remover o pré-filtro, com AC7(b) de não vazamento), D2 e D5; apagar a alternativa descartada do AC7; validar a story (`*validate-story-draft`) e mover para `Ready`
- [ ] Revisar os textos da D3 registrados pelo @dev (AC3, AC8, AC9)

### @dev
- [x] Registrar D3 e D4 no Dev Agent Record (AC3, AC8, AC10)
- [x] `parse-laudo`: extrair e usar a função de confirmação do refund com cliente de RPC e logger injetados; evento `refund_failed` com código da allowlist; mensagem e campo estruturado conforme o desfecho (AC1, AC2, AC3)
- [x] Testes do refund executando a lógica (AC4)
- [x] `parse-laudo`: aplicar a D1 (remover o pré-filtro `vet_id`; `clinic_id` nulo e path não canônico sem resposta distinguível antes do claim; `path_mismatch` do claim mapeado) com teste que executa a decisão de acesso e prova a resposta idêntica à de laudo inexistente (AC7(a) a (c))
- [x] Lista de laudos: ler `vet_id` e `created_by`; ação "Analisar com IA novamente" com função pura de elegibilidade (D2, D5, AC7(d)), passo de confirmação com aviso de cota, tradução da resposta e `router.refresh()` (AC5, AC6, AC8, AC9)
- [x] `LaudoUploader` e ação da lista: função pura de saída segura depois de desfecho desconhecido, consulta ao estado real, guarda de reentrância (AC10)
- [x] Testes de elegibilidade, aviso, tradução de resposta e saída segura, registrados no script `test` de `web/package.json` (AC5, AC6, AC8, AC9, AC10)
- [x] Corrigir `docs/runbooks/iter-002-aplicacao-producao.md` (parágrafo da linha 154, item 4 da linha 161, tabela de combinações, passo pós-aplicação de PROD-1) (AC12, AC13)
- [x] `npm run lint`, `typecheck`, `test`, `check:edge`, `check:migrations`, `deno check` e `deno lint` do CI (AC14)

### @data-engineer (somente teste, sem migration)
- [x] Cenário pgTAP do 504 com worker vivo, reenvio após `review_rejected`, erro terminal e `stale_processing_recovered`, ou citação dos cenários existentes que já provam cada percurso (AC11)
- [x] `supabase db reset --local --no-seed` e `supabase test db --local` verdes (AC11, AC14)

### @qa
- [ ] Executar os gates do AC14 e conferir AC1 a AC14 com evidência (testes que executam a lógica, não regex)
- [ ] Revisar a ausência de PII nos novos logs e a correção do runbook
- [ ] `*qa-gate` e registrar veredito em QA Results

### @devops
- [ ] Após o gate: commit/push/PR conforme autoridade exclusiva
- [ ] Aplicar em produção **somente** pelo runbook, na mesma janela da `ITER-002` e com confirmação explícita do dono (fora do Done desta story)

### Dono (humano)
- [ ] Autorizar a janela de aplicação conjunta (D6)

## Riscos

- **Aviso de cota impreciso.** A tela não vê o estado da reserva; um texto firme ("sua reserva será reaproveitada") pode estar errado se o reaper já a devolveu. Mitigação: saída (b) do AC8 condicional e afirmação firme só depois da resposta do servidor (AC9).
- **Botão visível que falha para quem o claim autoriza** (Q-05). Mitigação: D1 remove o pré-filtro e a tela espelha a regra do claim (AC7(a), AC7(d)).
- **Vazamento de existência ou estado de laudo de terceiros ao remover o pré-filtro** (a Edge lê com service role antes do claim). Mitigação: AC7(b) e AC7(c), resposta idêntica à de laudo inexistente para todo ator recusado, path conferido só pelo claim, sem dado do laudo em resposta ou log. Residual aceito na D1: diferença de tempo de resposta, que exige conhecer um UUID v4 de laudo de outra clínica e não revela conteúdo.
- **Quebra do teste estrutural do refund** (`parse-laudo-contracts.test.ts:196-202` procura o `rpc` literal no `index.ts`). Mitigação: ajuste só do alvo, mantendo a intenção, registrado no Dev Agent Record (AC4).
- **Cobrança dupla após 504.** Quem reenvia enquanto o worker original ainda corre. O banco devolve `processing` com lease válida; a tela precisa respeitar isso e não reenviar sozinha. Mitigação: AC10 (consulta do estado real, `processando` continua bloqueado) e AC11 (pgTAP da sequência).
- **Duplo clique ou duas abas.** Duas invocações simultâneas do mesmo laudo. Mitigação: guarda de reentrância (AC10) e a disposição `processing` do banco.
- **Expor existência de laudo de terceiros** em mensagem de erro. Mitigação: mensagem genérica no AC6.
- **Regressão da lista** (`page.tsx` tem paginação e rótulos de `aguardando_revisao` e `review_rejected`). Mitigação: teste da função de elegibilidade com todos os estados e `npm run build` no gate.
- **Falha da própria consulta de estado** deixa o usuário sem saída. Mitigação: mantém bloqueado com mensagem e nova consulta manual; suporte continua disponível (`SUPPORT_HREF`).
- **Edge antiga + app novo** na janela de deploy. Mitigação: ordem Edge Function antes do app (runbook §2.1) e linha nova na tabela de combinações (AC13).
- **Necessidade imprevista de migration** (estado da reserva). Mitigação: restrição "parar e devolver ao @po".

## Complexidade

M (2 a 3 dias de agente): Edge Function (função de refund e mensagens), lista e `LaudoUploader` (ação, aviso, saída segura), testes de lógica pura, um cenário pgTAP e ajuste do runbook. Valor de negócio: fecha a parte da P0-3 que a `ITER-002` deixou aberta na camada de uso (a recuperação existia no banco, mas não na tela), dá uma saída a PROD-1 e impede que a tela afirme algo falso sobre a cota. Sem migration prevista.

## Dev Agent Record

### @data-engineer (Dara) — AC11, 2026-12-01 (somente teste; nenhuma migration, nenhuma função alterada)

**Arquivo novo:** `supabase/tests/laudo_ia_resend_test.sql` (20 testes, fixtures sintéticas próprias dentro de `BEGIN … ROLLBACK`).

| Percurso do AC11 | Onde está provado |
|---|---|
| 504 com worker vivo: (1) `claimed`, 1 unidade → (2) chave nova com lease válida → `processing`, sem cobrança, sem claim novo, claim do worker intacto → (3) lease vence → chave nova → `reclaimed`, mesmo claim, tentativa 2, cota inalterada; o `finalize` do worker antigo (chave e token antigos) é recusado com `claim_not_found` → (4) `finalize` → `aguardando_revisao`, **exatamente 1 unidade** no percurso, 1 claim consumido, 0 abertos | **novo**: cenário N de `laudo_ia_resend_test.sql` |
| Reenvio de `stale_processing_recovered` cobra 1 | **novo**: cenário S de `laudo_ia_resend_test.sql`. O reaper libera o laudo sem mexer na cota; o reenvio devolve `claimed` e a cota vai de 1 para 2 |
| Reenvio após `review_rejected` cobra 1 nova unidade (total 2) | citado: cenário J de `supabase/tests/laudo_ia_flow_behavior_test.sql:1010-1071` (J5: `claimed`, `quota_used` = valor após o finalize + 1, claim novo) |
| Reenvio após erro terminal cobra 1 nova reserva | citado: cenário C de `laudo_ia_flow_behavior_test.sql:467-507`. B6: refund terminal devolve, 2 → 1. C2: chave nova → `claimed`, 1 → 2. C3: refund repetido idempotente |
| Recusa sem cobrança para quem não é autor nem `clinic_admin` (base do AC7) | citado: cenário D de `laudo_ia_flow_behavior_test.sql:510-568` |

**Divergência de redação (não de comportamento):** o AC11 diz que o reenvio após `review_rejected` **e** após erro terminal "cobra exatamente 1 nova unidade (total 2 no percurso)".
- **Após `review_rejected`:** o total é 2, porque a leitura rejeitada foi consumida no `finalize` e não volta (D3 da `ITER-002`).
- **Após erro terminal:** o banco **devolve** a unidade no refund. O reenvio cobra 1 nova, mas o total líquido do percurso é **1** (2 reservas, 1 devolvida); é o que o cenário C prova.

Nada no banco foi alterado por isso.

**Evidências (local, CLI 2.107.0, `DO_NOT_TRACK=1`):**
- `db reset --local --no-seed`: exit 0, `Finished supabase db reset`.
- `test db --local`: `Files=10, Tests=253, Result: PASS`.
- `npm run check:migrations`: `Migration integrity PASS: 37 active file(s)`.

### @dev (Dex) — Edge Function, lista, `LaudoUploader`, testes e runbook, 2026-12-01

Nenhuma migration, nenhuma alteração em `supabase/tests/`. Nada em produção; sem commit/push do @dev (`71f4a22` é checkpoint do orquestrador).

#### D3 — desfecho estruturado e textos de cota (para revisão do @po)

- **Resposta da Edge (AC3).** Toda falha com claim ativo traz `quotaOutcome`: `kept` (o banco devolveu `retryable_reserved`/`already_retryable` para um pedido recuperável), `returned` (`refunded`/`already_refunded`, inclusive `refunded` na 3ª tentativa de pedido recuperável) ou `unconfirmed` (erro de RPC, exceção, resposta vazia, disposição desconhecida, "mantida" em pedido terminal, ou falha sem claim). `success`, `code`, `retryable` e `error` continuam. O sucesso passa a trazer também `claimDisposition` (`claimed` = reserva nova; `reclaimed` = reserva anterior reaproveitada), só informativo; a tela não depende dele.
- **Mensagem da Edge (escolhida pelo desfecho, `publicFailureMessage(code, quotaOutcome)`):** causa do erro + uma de três frases: `kept` → "A cota reservada foi mantida; tente novamente."; `returned` → "A cota foi devolvida. Você pode tentar novamente pela lista de laudos ou usar a extração gratuita." (para `invalid_pdf`: "… Verifique o arquivo ou use a extração gratuita."); `unconfirmed` → "O status da sua cota será reconciliado automaticamente; você pode tentar novamente pela lista de laudos."
- **Aviso ANTES do reenvio (AC8), `REANALYSIS_NOTICE_TEXT`:**
  - (a) `new_analysis`: "Esta nova análise consome 1 análise da sua cota mensal. A tentativa anterior não pode ser reaproveitada."
  - (b) `may_reuse_reservation`: "A análise anterior foi interrompida. Se a reserva daquela tentativa ainda estiver aberta, ela será reaproveitada sem nova cobrança; se o sistema já a tiver devolvido, esta análise consome 1 análise da sua cota. O resultado da cobrança é informado depois da resposta." (não afirma que a reserva existe)
  - (c) `neutral`: "Esta análise pode consumir 1 análise da sua cota mensal. O resultado da cobrança é informado depois da resposta."
- **Depois da resposta (AC9), `OUTCOME_TEXT`:** falha `kept` → "A análise não foi concluída. O servidor confirmou que a cota reservada foi mantida; tente novamente."; `returned` → "… O servidor confirmou que a cota foi devolvida."; `unconfirmed`/Edge antiga → "… O status da sua cota será reconciliado automaticamente; você pode tentar novamente pela lista de laudos."; `processing` → "Este laudo já está em processamento. Aguarde alguns minutos e confira a lista de laudos." (sem falar de cobrança); `awaiting_review` → texto + link "Revisar", sem nova chamada; laudo não encontrado → "Não foi possível acessar este laudo. Confira se a clínica ativa é a do paciente." (sem nova tentativa); desfecho desconhecido → "Não foi possível confirmar o resultado da análise. Verifique o status do laudo antes de tentar de novo." O contador só sobe em sucesso; `router.refresh()` depois de todo desfecho.
- **Justificativa:** a tela não lê `private.laudo_ia_claims`, então antes da chamada só há certeza nos casos (a); o resto é condicional. Depois da chamada, a única fonte de verdade é a disposição do refund, por isso o campo vem dela e não de `retryable`.

#### D4 — consulta do estado real (AC10)

Rota **`GET /api/laudos/:id/status`** (nova, somente leitura): `authorizeClinicAccess` → clínica ativa obrigatória → `laudos_pdf` lido pelo cliente do **usuário** (RLS), filtrado por `clinic_id` da clínica ativa → devolve só `{ status, erroIa }` (sem resultado, path ou ids). Sem service role, sem migration. Escolhida em vez da leitura direta no navegador para aplicar o filtro de clínica ativa no servidor, igual às demais rotas `/api/laudos/*`. Decisão por `decideAfterStatusCheck`: `erro` → libera, com o aviso do AC8; `aguardando_revisao` → "Revisar"; `concluido` → "já processado"; `processando` → continua bloqueado, com "Verificar status do laudo"; leitura que falhou, 404 ou estado desconhecido → bloqueado. `pendente` (nenhum claim chegou a existir) → libera com aviso neutro (único acréscimo à lista do AC10; registrado aqui). A consulta é automática logo após o desfecho desconhecido e pode ser repetida manualmente.

#### D1 aplicada (AC7)

- `index.ts` lê **só `clinic_id`** do laudo antes do claim; o pré-filtro `vet_id === user.id` e a checagem de path saíram. `decidePreClaim`: erro de leitura, laudo inexistente e `clinic_id` nulo → **a mesma** `laudoNotFoundResponse()` (`{ success: false, error: "Laudo não encontrado. Tente fazer o upload novamente." }`, 200, sem `code`); `clinic_id` nulo loga só `event=missing_clinic_context`.
- `mapClaimRpcError` (antes `handleClaimRpcError` inline): `laudo_not_found` → a mesma `laudoNotFoundResponse()`; `path_mismatch` (só chega para ator já autorizado) → "O arquivo salvo não está pronto para análise…" (`code: file_not_ready`); `quota_exhausted` ganhou `code: quota_exhausted`. O download continua usando bucket/path devolvidos pelo claim.
- Na lista, a ação só aparece para autor (`vet_id`/`created_by`) ou `clinic_admin` da clínica ativa (só UX).

#### Q-02 aplicada (AC1, AC2)

`confirmRefund(deps, args)` em `contracts.ts`, com `callRefund` e `logRefundFailure` injetados; no `index.ts` é chamada uma única vez, dentro de `if (supabase && activeClaim)`, com `callRefund: (args) => client.rpc("refund_laudo_ia", args)`. Desfecho não confirmado → `console.error("[parse-laudo] event=refund_failed", { code })`, com `code` da allowlist `REFUND_FAILURE_LOG_CODES` (`claim_not_found`, `service_role_required`, `invalid_request`, `stale_or_invalid_claim`, `invalid_claim_state`, `laudo_not_found`, `idempotency_conflict`, `unexpected_disposition`, `empty_response`, `rpc_exception`, `unknown`); texto cru do banco vira `unknown`.

#### Ajustes de testes existentes (alvo, mesma intenção)

- `parse-laudo-contracts.test.ts` (teste "calls claim/finalize/refund RPCs…", antigo trecho `:196-202`): passou a exigir **uma** chamada `confirmRefund(` depois de `if (supabase && activeClaim)`; continua exigindo o literal `.rpc("refund_laudo_ia",` único e depois da guarda (agora dentro da lambda injetada).
- `parse-laudo-contracts.test.ts` ("accepts only the current clinic-scoped storage contract"): em vez de exigir a checagem de path na Edge, exige que ela **não** exista antes do claim e que o download use `claimResult.storage_bucket`/`storage_path`; a recusa de prefixo de usuário continua proibida. A execução está nos testes AC7.
- `parse-laudo-contracts.test.ts` (AC1/AC10 da ITER-002): `publicFailureMessage` com o novo segundo argumento (`'kept'`/`'returned'`).
- `production-safety.test.ts`: em vez de exigir `laudo.vet_id !== user.id`, exige que ele **não** exista e que `decidePreClaim(` seja usado.
- `iter002-laudo-ia-flow.test.ts`: o teste B3 passou de regex a execução de `mapClaimRpcError`; o teste A1 aceita as colunas novas no `select` da lista.

Estes testes por regex são regressão estrutural; a evidência dos ACs são os testes que executam a lógica, listados abaixo.

#### Evidências (local, 2026-12-01)

- `npm run lint`: `eslint src/`, sem saída, exit 0. `npm run typecheck`: `tsc --noEmit`, exit 0. `npm test`: `tests 251, pass 251, fail 0`. `npm run check:edge`: `Edge Function configuration PASS`. `npm run check:migrations`: `Migration integrity PASS: 37 active file(s)` (manifesto inalterado). `npm run build`: exit 0, `✓ Compiled successfully`, rotas `/api/laudos/[id]/status` e `/lab/pacientes/[petId]/laudos` geradas.
- CI `edge-contract` com o mesmo digest `denoland/deno@sha256:3bf758…`: `deno check --frozen --lock=deno.lock index.ts` exit 0; `deno lint --rules-include=no-deprecated-deno-api .` → `Checked 3 files`, exit 0. **Não rodou:** o `bundle` com `public.ecr.aws/supabase/edge-runtime` (download bloqueado pelo proxy, como na `ITER-002`).
- **Testes que executam a lógica:** `web/tests/unit/parse-laudo-contracts.test.ts` (+7: AC1/AC4 mantida; AC1/AC4 devolvida e 3ª tentativa; AC1/AC2/AC4 não confirmada × 8 casos × `p_retryable` com logs só da allowlist e sem ids/path; AC3 matriz 12 códigos × 3 desfechos; AC7(c) autores e `clinic_admin` seguem; AC7(b)/(c) 7 cenários de recusa com resposta igual byte a byte à de laudo inexistente e logs sem dados; AC7 `path_mismatch` e demais erros do claim) e `web/tests/unit/laudo-reanalysis.test.ts` (9, novo, no script `test`: AC5/D2/D5 percorrendo 6 status × 16 valores de `erro_ia`; AC7(d); AC8; AC6/AC9 com os corpos reais montados por `planClaimDisposition`/`mapClaimRpcError`/`laudoNotFoundResponse`; AC6/AC9 cota mantida/devolvida/não confirmada; AC10 decisão por estado; AC10/D4 `fetchLaudoStatus` com `fetch` simulado e snapshot; AC10 reentrância).
- **Navegador** (Chrome via Playwright, `next dev` com página temporária, já removida; `web/AGENTS.md` restaurado; `parse-laudo` e `/status` simulados, sessão falsa em cookie, sem banco): o clique em "Analisar com IA novamente" **não** chama a função e mostra o aviso (a); duplo clique em "Confirmar e analisar" → **1** invocação; resposta `quotaOutcome: kept` → texto "O servidor confirmou que a cota reservada foi mantida"; aviso (b) exibido para laudo com falha recuperável; 504 → consulta automática ao `/status` (1 chamada) → `processando` mantém bloqueado com "Verificar status do laudo" e sem botão de reenvio. Achado e corrigido no próprio teste: o 2º clique de um duplo clique caía no botão da linha seguinte por salto de layout; o passo de confirmação agora fica montado e desabilitado durante a chamada.
- **Não exercitados em navegador:** a página real da lista com sessão e banco (filtro por autoria e `router.refresh()` reais), o `LaudoUploader` (fluxo novo de desfecho desconhecido), a resposta real da Edge implantada.

#### Riscos e pendências

- Risco residual da D1 (tempo de resposta de laudo existente recusado × inexistente), aceito pelo @po.
- Edge da `ITER-002` com app desta story: texto neutro e "não encontrado" para `created_by`/`clinic_admin` até a Edge nova (linha na tabela do runbook §2.1). Ordem Edge Function → app mantida.
- `pendente` após desfecho desconhecido libera nova tentativa com aviso neutro (acréscimo da D4; a lista continua sem ação para `pendente`, D5).

## File List

| Arquivo | Ação | Autor |
|---|---|---|
| `supabase/tests/laudo_ia_resend_test.sql` | criado (AC11) | @data-engineer |
| `docs/stories/ITER-002.1.reenvio-laudo-e-refund.md` | alterado (checkboxes do @data-engineer, Dev Agent Record, File List, Change Log) | @data-engineer |
| `supabase/functions/parse-laudo/contracts.ts` | alterado (`confirmRefund`, `publicFailureMessage` por desfecho, `decidePreClaim`, `mapClaimRpcError`, `laudoNotFoundResponse`) | @dev |
| `supabase/functions/parse-laudo/index.ts` | alterado (D1 sem pré-filtro `vet_id` nem path antes do claim; refund conferido; `quotaOutcome`; `claimDisposition`) | @dev |
| `web/src/lib/lab/laudo-reanalysis.ts` | criado (elegibilidade, avisos, tradução da resposta, decisão após status, `fetchLaudoStatus`, single-flight) | @dev |
| `web/src/lib/lab/parse-laudo-client.ts` | criado (invocação única de `parse-laudo` para lista e uploader) | @dev |
| `web/src/app/api/laudos/[id]/status/route.ts` | criado (D4) | @dev |
| `web/src/components/lab/ReanalyzeLaudoAction.tsx` | criado (AC5, AC8, AC9, AC10) | @dev |
| `web/src/app/lab/pacientes/[petId]/laudos/page.tsx` | alterado (lê `vet_id`/`created_by`; ação de reenvio) | @dev |
| `web/src/components/lab/LaudoUploader.tsx` | alterado (tradução pela função pura, aviso de cota, consulta de status após desfecho desconhecido) | @dev |
| `web/tests/unit/laudo-reanalysis.test.ts` | criado | @dev |
| `web/tests/unit/parse-laudo-contracts.test.ts` | alterado (testes de execução novos; alvo de 3 testes estruturais ajustado) | @dev |
| `web/tests/unit/production-safety.test.ts` | alterado (alvo do teste do pré-filtro) | @dev |
| `web/tests/unit/iter002-laudo-ia-flow.test.ts` | alterado (B3 por execução; colunas da lista) | @dev |
| `web/package.json` | alterado (teste novo no script `test`) | @dev |
| `docs/runbooks/iter-002-aplicacao-producao.md` | alterado (§2.1: tabela de combinações, (b), (c), cron, item 4 e item 6 PROD-1) | @dev |
| `docs/stories/ITER-002.1.reenvio-laudo-e-refund.md` | alterado (Status, checkboxes do @dev, Dev Agent Record, File List, Change Log) | @dev |

## QA Results

### Review Date: 2026-12-01

### Reviewed By: Quinn (Guardian) — `*qa-gate`, gate independente

**Escopo revisado:** `git diff 99847c9..HEAD` (`f06e96b`), 16 arquivos. Código lido do início do handler da Edge até o claim, `contracts.ts`, `laudo-reanalysis.ts`, `parse-laudo-client.ts`, rota `GET /api/laudos/:id/status`, `ReanalyzeLaudoAction.tsx`, `LaudoUploader.tsx`, `laudos/page.tsx`, os 4 arquivos de teste, `laudo_ia_resend_test.sql`, runbook §2.1, e as funções vigentes `private.claim_laudo_ia` (`20261201120500_iter002_review_fixes.sql:270-549`) e `private.refund_laudo_ia` (`20261201120200_…sql:181-355`). O Dev Agent Record não foi usado como evidência: todos os gates abaixo foram reexecutados.

[AUTO-DECISION] Criar arquivo de gate em `docs/qa/gates/`? → não (motivo: o pedido restringe a saída a QA Results, Status e Change Log; `docs/qa/` não existe; mesmo padrão da `ITER-000` e da `ITER-002`).
[AUTO-DECISION] CodeRabbit → indisponível (sem WSL e sem `~/.local/bin/coderabbit` neste ambiente); substituído por revisão manual linha a linha do diff, registrada nos achados.

#### Gates (saída real, 2026-12-01, árvore limpa em `f06e96b`)

| Gate | Comando | Resultado |
|---|---|---|
| Migrations intocadas | `git diff 99847c9..HEAD --stat -- supabase/migrations supabase/migration-integrity.json` | vazio |
| Lint | `npm run lint` | `eslint src/` sem saída, exit 0 |
| Typecheck | `npm run typecheck` | `tsc --noEmit`, exit 0 |
| Testes unitários | `npm test` | `tests 251, pass 251, fail 0`, exit 0 (inclui `laudo-reanalysis.test.ts` no script `test`) |
| Edge config | `npm run check:edge` | `parse-laudo: 3 recursive source file(s), 2 exact dependency pin(s), Deno lock v4, JWT required` / `Edge Function configuration PASS.` |
| Manifesto | `npm run check:migrations` | `Migration integrity PASS: 37 active file(s), SHA-256 raw bytes, 7 disclosed transition(s).` |
| Build | `npm run build` | exit 0, `✓ Compiled successfully`; rotas `ƒ /api/laudos/[id]/status` e `ƒ /lab/pacientes/[petId]/laudos` geradas |
| Banco local | `DO_NOT_TRACK=1 npx --yes supabase@2.107.0 db reset --local --no-seed` | `Finished supabase db reset`, exit 0 |
| pgTAP | `… test db --local` | 10 arquivos `ok` (inclui `laudo_ia_resend_test.sql`), `Files=10, Tests=253`, `Result: PASS` |
| CI `edge-contract` (check) | `denoland/deno@sha256:3bf7587…16e34` → `deno check --frozen --lock=deno.lock index.ts` | `Check file:///app/index.ts`, exit 0 (rodado com `--network host` e `DENO_CERT` do proxy; sem isso falha por certificado do proxy, não pelo código) |
| CI `edge-contract` (lint) | mesmo digest → `deno lint --rules-include=no-deprecated-deno-api .` | `Checked 3 files`, exit 0 |
| CI `edge-contract` (bundle) | `public.ecr.aws/supabase/edge-runtime@sha256:a826762…` | **não rodou**: pull recusado pelo proxy (`Forbidden`, host do CloudFront da ECR). Fica para o CI |

#### Prova no banco local (AC7, via psql, `BEGIN … ROLLBACK`, `request.jwt.claim.role = service_role`, fixtures sintéticas)

`public.claim_laudo_ia` chamado com o `p_clinic_id` do laudo, exatamente como a Edge faz:

| Caso | Resultado |
|---|---|
| vet da mesma clínica, não autor nem `clinic_admin` | `P0002 laudo_not_found` |
| `clinic_admin` de OUTRA clínica (com o `clinic_id` do laudo) | `P0002 laudo_not_found` |
| idem, com o `clinic_id` da própria clínica | `P0002 laudo_not_found` |
| laudo inexistente | `P0002 laudo_not_found` |
| `storage_path` não canônico (linha legada simulada derrubando o CHECK `NOT VALID` dentro da transação), não autor | `P0002 laudo_not_found` |
| idem, ator de outra clínica | `P0002 laudo_not_found` |
| idem, **autor** | `P0001 path_mismatch` |

Depois dos 7 casos: `ai_quota_used = 0` para os três atores e **0** claims criados. O CHECK `chk_laudos_pdf_canonical_storage_path` existe de novo após o `ROLLBACK` (conferido).

#### Resposta ao foco da revisão

**1. AC7 / D1 (segurança) — sem vazamento.**
- (a) Antes do claim a Edge lê **só** `clinic_id` (`index.ts:677-681`, `.maybeSingle()`). `decidePreClaim` (`contracts.ts`) devolve `laudoNotFoundResponse()` para erro de leitura, laudo inexistente e `clinic_id` nulo; o único log é `event=missing_clinic_context`, sem id. O `clinic_id` só alimenta o `p_clinic_id` do claim e não aparece em resposta, header, status nem log. No banco, o primeiro passo depois de `service_role`/`invalid_request` é `clinical_actor_role(p_clinic_id, actor)` e a autoria (`:326-356`), **antes** de path, lock, idempotência e cota; provado acima.
- (b) Inexistente, outra clínica e mesma clínica de outro vet produzem o mesmo `{ status: 200, body: { success: false, error: "Laudo não encontrado. Tente fazer o upload novamente." } }`, serializado pela mesma `respond()` (`index.ts:549-554`) com os mesmos headers (CORS pela origem da requisição, `Content-Type`, `Cache-Control: no-store`); antes do claim pelo `decidePreClaim`, depois pelo `mapClaimRpcError('laudo_not_found')`. **UUID inválido** responde "ID do laudo invalido." (`index.ts:665-667`): é diferente, mas depende só do formato da entrada, sem leitura nenhuma; não é vazamento. Diferença de tempo: risco residual aceito na D1.
- (c) Papel profissional (`index.ts:625-637`), rate limit por instância (`:639-643`) e distribuído (`:645-660`) continuam antes da validação do body e de qualquer leitura de `laudos_pdf`.
- (d) O teste "byte a byte" executa as funções **reais** da decisão (`decidePreClaim`, `mapClaimRpcError`, `laudoNotFoundResponse`), mas o claim é uma **réplica em JS** da regra do banco e a `respond()` do `index.ts` (status/headers) não é executada (achado Q-05). A lacuna fica coberta pela prova em psql acima e pelo cenário D do `laudo_ia_flow_behavior_test.sql`.

**2. Rota `GET /api/laudos/:id/status`.** `authorizeClinicAccess(['vet','admin'])` → clínica ativa obrigatória → cliente do **usuário** (`@/lib/supabase/server`, RLS) com `.eq('clinic_id', clinicaAtiva)` → só `{ status, erroIa }`. Sem service role. Outra clínica e inexistente → o mesmo 404 `NOT_FOUND`. Log só com `error.code` ou `safeErrorSummary`. `privateApiJson` (no-store) e `authorizationFailureJson`, como as rotas irmãs. **Sem rate limit** (achado Q-04).

**3. AC1–AC4 (Q-02).** `confirmRefund` cobre `{error}` (código da allowlist ou `unknown`), exceção (`rpc_exception`), `data` vazio, nulo ou sem disposição (`empty_response`), disposição desconhecida e "mantida" em pedido terminal (`unexpected_disposition`); `refunded` com `p_retryable = true` → `returned`. `publicFailureMessage(code, quotaOutcome)` só diz "mantida" com `kept` e "devolvida" com `returned`; a matriz de 12 códigos × 3 desfechos é executada em teste. O log é `console.error("[parse-laudo] event=refund_failed", { code })`, só com o código. Ressalva: dois erros reais do banco caem em `unknown` (achado Q-08).

**4. AC5, AC8–AC10 (Q-03).** Elegibilidade segue D2/D5/AC7(d): o teste percorre 6 status × 16 valores. Avisos coerentes com o banco no caso do **mesmo ator**: terminal devolve e o reenvio cobra 1 (cenário C); `review_rejected` não devolve (J); falha recuperável reaproveita (N) ou cobra se o reaper devolveu. Duas incoerências: o aviso fica velho na lista depois de uma falha confirmada (Q-01), e o reenvio de outro ator encontra `processing` (Q-02, provado em psql). Guarda de duplo clique: `createSingleFlight` com teste de execução e botão desabilitado. **`pendente` após 504 libera nova tentativa** (acréscimo do @dev): é **seguro**. O claim põe o laudo em `processando` na mesma transação, então `pendente` significa que nenhum claim foi gravado. Uma requisição original atrasada e o reenvio se serializam pelo `FOR UPDATE` do laudo, e o segundo recebe `processing` sem cobrança (cenário N(2), que parte de `pendente`). Mas está fora da lista literal do AC10, por isso o achado Q-03 (low, para o @po ratificar).

**5. AC11.** `laudo_ia_resend_test.sql` (20 testes, passa) prova N(1)→(4) com exatamente 1 unidade, o `finalize` do worker antigo recusado e S (stale → `claimed`, 1→2). J, C e D foram citados e conferidos. **Divergência de redação confirmada:** depois de erro terminal o refund devolve a unidade (B6: 2→1) e o reenvio cobra 1 (C2: 1→2). O total líquido do percurso é **1**, não 2 (achado Q-07, para o @po).

**6. Testes alterados.** `parse-laudo-contracts.test.ts`: o alvo do teste estrutural passou a `confirmRefund(` única, depois da guarda, e o literal `.rpc("refund_laudo_ia",` continua único e depois dela. A intenção foi preservada. O teste de path troca "existe na Edge" por "não existe na Edge" e "download usa o path do claim": é coerente com a D1. `production-safety.test.ts`: troca o pré-filtro por sua ausência mais `decidePreClaim(`, também coerente com a D1. `iter002-laudo-ia-flow.test.ts`: o B3 agora executa `mapClaimRpcError`, mas a parte "sem refund" ficou só em `mapClaimRpcError.length === 2`, uma prova fraca (achado Q-06). Os testes novos executam lógica: `confirmRefund` com RPC simulado, matrizes de mensagem, elegibilidade, interpretação com corpos montados pelas funções reais da Edge, `fetchLaudoStatus` com `fetch` simulado e single-flight.

**7. Regressão.** pgTAP completo verde (253), inclusive revisão, confirmação, rejeição, reaper (cron), results-local e exames-manuais. Os 251 testes unitários continuam verdes. `LaudoUploader`: a remoção do ramo de compatibilidade "grava direto como concluído" é segura, porque todo sucesso vira revisão e o banco novo grava `aguardando_revisao`. Runbook §2.1 coerente: ordem Edge → app mantida, linha nova "app 002.1 + Edge 002" correta ("Não foi possível acessar este laudo" para `created_by`/`clinic_admin`, texto neutro sem `quotaOutcome`), parágrafo do cron reescrito, item 4 com reenvio e aviso, item 6 PROD-1 só com contagens. Não sobrou "mesma sessão" no runbook. Lacuna: o runbook não menciona o caso de Q-02.

#### AC × veredito

| AC | Veredito | Evidência |
|---|---|---|
| 1 | ATENDIDO | `confirmRefund` em `contracts.ts`, injetado no `index.ts:929-946`; testes AC1/AC4 (mantida, devolvida, 3ª tentativa) |
| 2 | ATENDIDO (ressalva Q-08) | `refund_failed` só com código da allowlist; teste com 8 casos × `p_retryable` sem ids nem path |
| 3 | ATENDIDO | `quotaOutcome` na resposta (`index.ts:953-959`); `publicFailureMessage` por desfecho; matriz 12×3 executada |
| 4 | ATENDIDO | testes de execução; regex estrutural ajustado sem afrouxar |
| 5 | ATENDIDO | `reanalysisEligibility` + `page.tsx`; teste 6 status × 16 `erro_ia` |
| 6 | ATENDIDO | `interpretParseLaudoOutcome` executado para todas as disposições (corpos montados por `planClaimDisposition`/`mapClaimRpcError`), not found, cota, mantida/devolvida/não confirmada |
| 7 | ATENDIDO | (a)(b) código + psql; (c) funções reais executadas, claim simulado (Q-05); (d) teste da função pura |
| 8 | **PARCIAL** | tabela `erro_ia` → aviso correta e testada; aviso desatualizado depois de falha na lista (Q-01) e falso para ator que não é dono da reserva (Q-02) |
| 9 | ATENDIDO (ressalva Q-02) | só afirma o confirmado; contador só em sucesso; `router.refresh()` em todo desfecho |
| 10 | ATENDIDO (ressalva Q-03) | `decideAfterStatusCheck` + rota de status + single-flight, todos executados |
| 11 | ATENDIDO (doc Q-07) | pgTAP N e S passam; J/C/D citados e conferidos |
| 12 | ATENDIDO | elegibilidade de `stale_processing_recovered` com aviso (a) testada; runbook item 6 só leitura e contagens |
| 13 | ATENDIDO | runbook §2.1 (tabela, (b), (c), cron, item 4) |
| 14 | ATENDIDO | todos os gates listados no AC verdes (tabela acima); sem PII nos logs novos |

#### Achados

| # | Severidade | Categoria | Achado | Recomendação |
|---|---|---|---|---|
| Q-01 | medium | requirements (AC8) | `ReanalyzeLaudoAction.tsx:46` guarda o aviso em `useState(notice)` e só o atualiza após a consulta de status (`:55`). Depois de uma falha **confirmada** (`:85-91`, `canRetry: true`), o botão volta com o aviso antigo. Exemplo: laudo `review_rejected` → reenvio cobra 1 → `provider_timeout` com `quotaOutcome: kept`. A tela mostra "O servidor confirmou que a cota reservada foi mantida" e, no clique seguinte, "Esta nova análise consome 1 análise… A tentativa anterior não pode ser reaproveitada", o que é falso (o banco devolve `reclaimed`). O `router.refresh()` não corrige, porque o estado local ignora a prop nova. O `LaudoUploader` faz certo (`kept` → (b), `returned` → (a), resto → neutro). O erro é conservador (exagera a cobrança, nunca promete devolução). | Derivar o aviso do desfecho, como no uploader: `kept` → `may_reuse_reservation`, `returned` → `new_analysis`, demais → `neutral`. Teste da derivação |
| Q-02 | medium | requirements (AC8/AC9, D1) | Quem não é o dono da reserva aberta (`clinic_admin`, ou autor por `created_by` diferente do ator que reservou) vê a ação num laudo `erro` recuperável. O banco devolve `processing` sem cobrança (**provado em psql**: autor `claimed` → refund `retryable_reserved` → laudo `erro`/`provider_timeout` → `clinic_admin` recebe `processing`, cota 0). A tela diz "Este laudo já está em processamento. Aguarde alguns minutos" e esconde o botão, mas a lista continua mostrando "erro" e a reserva só sai pelo reaper, que roda **diariamente** (até ~24 h). O aviso (b), "será reaproveitada sem nova cobrança", não vale para esse ator. Sem impacto de cota nem de segurança. | @po decide: texto específico para esse caso (por exemplo "outra pessoa tem uma tentativa aberta; ela será liberada automaticamente") ou restringir a ação nos erros recuperáveis. Registrar o caso no runbook §2.1 |
| Q-03 | low | requirements (AC10, escopo) | `decideAfterStatusCheck` libera `pendente` (`laudo-reanalysis.ts:258-259`). O AC10 não lista `pendente`. É **seguro**: o claim grava `processando` na mesma transação, e requisições concorrentes se serializam pelo `FOR UPDATE` e recebem `processing` (cenário N(2)). No uploader `pendente` é o estado normal da primeira análise. Foi registrado pelo @dev, mas não foi validado pelo @po. | @po ratifica (ou pede bloqueio) no `*review-concerns` |
| Q-04 | low | security | `GET /api/laudos/:id/status` não tem rate limit (as mutações e `lab/export` usam `consumeClinicalRateLimit`). É somente leitura, por RLS, devolve só códigos e respeita a mesma visibilidade da lista. | Adicionar escopo de rate limit de leitura numa story futura (com @data-engineer se precisar de escopo novo) |
| Q-05 | low | tests (AC7(c)) | O teste "byte a byte" executa as funções reais da decisão, mas simula o claim em JS e não executa `respond()`/headers do `index.ts`; compara `JSON.stringify({status, body})`, não a `Response`. Coberto por esta revisão (mesma `respond()` nos dois caminhos) e pela prova em psql. | Junto com o Q-01 da `ITER-002` (handler executável), testar a `Response` real |
| Q-06 | low | tests | O B3 de `iter002-laudo-ia-flow.test.ts` passou a provar "sem refund" com `mapClaimRpcError.length === 2`, que não prova nada. A garantia real continua no teste estrutural (uma única chamada de refund, dentro de `if (supabase && activeClaim)`). | Remover a asserção ou trocar por uma que verifique que `handleClaimRpcError` não referencia refund |
| Q-07 | low | docs (AC11) | Confirmada a divergência de **redação** apontada pelo @data-engineer: depois de erro terminal, o total líquido do percurso é 1 (B6 2→1, C2 1→2), não 2. O comportamento está certo, o texto do AC não. | @po corrige a redação do AC11 |
| Q-08 | low | code (AC2) | `refund_laudo_ia` levanta `completed_claim_cannot_be_refunded` e `claim_token_required` (`20261201120200_…sql:279`, `:284`), que não estão em `REFUND_FAILURE_LOG_CODES` e viram `unknown`. É seguro (sem PII), mas perde diagnóstico. | Incluir os dois códigos na allowlist |
| Q-09 | low | process | A tarefa do @po "Revisar os textos da D3" continua aberta. | @po revisa os textos D3 junto com Q-01/Q-02 |

Nenhum achado high. **Nenhum vazamento em AC7.** Nenhuma PII nos logs novos (`refund_failed {code}`, `missing_clinic_context`, `claim_*`, `lookup failed {code}`).

#### Não verificado (limitações classificadas)

- **Bundle no edge-runtime** (último passo do job `edge-contract`): imagem bloqueada pelo proxy. Risco baixo, porque `deno check --frozen` passou com o mesmo lock. Fica para o CI.
- **E2E com sessão e banco reais** (fora de escopo pela story): a página real da lista, o filtro por autoria com membership real, o `router.refresh()` real e a Edge implantada não foram exercitados. Mitigação: runbook §2.1(d) itens 4 e 6, com conta e PDF sintéticos.
- **Navegador**: o @dev usou rotas simuladas e sessão falsa. Esta revisão não repetiu, e a conclusão vem da leitura do código e dos testes de lógica. O `LaudoUploader` com desfecho desconhecido não foi exercitado em navegador por ninguém.
- **CodeRabbit**: indisponível; substituído por revisão manual.
- **Tempo de resposta** (inexistente × recusado pelo claim): risco residual aceito na D1, não medido.

### Gate Status

Gate: CONCERNS → registrado nesta seção (sem arquivo em `docs/qa/gates/`, ver AUTO-DECISION). Motivo: AC1–AC7 e AC9–AC14 atendidos, com a segurança do AC7 provada no código e no banco. AC8 fica parcial por dois problemas de texto de aviso de cota (Q-01, Q-02, medium), sem impacto de cota nem de segurança. Próximo passo: @devops `*push`; @po `*review-concerns ITER-002.1` (Q-01, Q-02, Q-03, Q-07, Q-09). Produção continua fora do Done: aplicação pelo runbook, na janela da `ITER-002` e com confirmação do dono.

## Change Log

| Data | Versão | Descrição | Autor |
|------|--------|-----------|-------|
| 2026-12-01 | 0.1 | Story criada em Draft a partir dos achados Q-02 e Q-03 do QA gate da `ITER-002` (Q-01, Q-04 e Q-06 a Q-09 fora de escopo; Q-05 como decisão D1 do @po) | @sm (River) |
| 2026-12-01 | 0.2.0 | Validação @po: D1 decidida (pré-filtro `vet_id` removido; alternativa de manter apagada do AC7) com AC7(b)/(c) de não vazamento antes do claim (`clinic_id` nulo e path não canônico com resposta idêntica à de laudo inexistente; `path_mismatch` só pelo claim) e AC7(d) para a tela; D2 decidida (todos os `erro_ia` conhecidos menos `invalid_pdf`; nulo e desconhecido fora); D5 decidida (`pendente` fora, candidato a story seguinte); AC1 e AC4 corrigidos (desfecho pela disposição: `refunded` com `p_retryable = true` na terceira tentativa é "devolvida", não "não confirmada"; ajuste do teste por regex de `parse-laudo-contracts.test.ts:196-202`, que quebraria com a extração); AC11 cita o cenário D; AC13 sem referência à opção descartada; Definição de pronto explicita que D6 não bloqueia o Done; riscos de vazamento e de teste estrutural | @po (Pax) |
| 2026-12-01 | 0.2.1 | Validated GO (9/10) — Status: Draft → Ready | @po (Pax) |
| 2026-12-01 | 0.2.2 | AC11: pgTAP `laudo_ia_resend_test.sql` (cenários N e S, 20 testes); J, C e D citados do `laudo_ia_flow_behavior_test.sql`; divergência de redação sobre o total após erro terminal registrada | @data-engineer (Dara) |
| 2026-12-01 | 0.3.0 | Status: Ready → InProgress (início do @dev) | @dev (Dex) |
| 2026-12-01 | 0.3.1 | Refund conferido pela disposição com `quotaOutcome` e mensagem por desfecho (AC1-AC4); D1 aplicada sem vazamento antes do claim (AC7); reenvio pela lista com aviso de cota, tradução honesta da resposta e consulta do estado real após desfecho desconhecido (AC5, AC6, AC8-AC10); runbook §2.1 corrigido (AC12, AC13); D3 e D4 registradas. Status: InProgress → InReview | @dev (Dex) |
| 2026-12-01 | 0.3.2 | QA Gate CONCERNS — Status: InReview → Done. Gates reexecutados verdes (lint, typecheck, 251 testes, check:edge, check:migrations, build, db reset, pgTAP 253, deno check/lint do CI); AC7 sem vazamento (provado no banco). AC8 parcial: Q-01 e Q-02 (medium), mais Q-03 a Q-09 (low). Produção fora do Done | @qa (Quinn) |
| 2026-12-01 | 0.3.3 | Correção pós-gate do achado Q-01 (AC8): depois de uma falha, a lista passa a derivar o aviso de cota da situação informada pelo servidor (`reanalysisNoticeAfterFailure` em `web/src/lib/lab/laudo-reanalysis.ts`, usada por `ReanalyzeLaudoAction.tsx` e `LaudoUploader.tsx`) em vez de manter o aviso do `erro_ia` antigo. Teste novo que executa a função em `web/tests/unit/laudo-reanalysis.test.ts`; lint, typecheck e 252 testes verdes. Não reavaliado pelo @qa; a ligação no componente React não tem teste automatizado. Q-02 a Q-09 seguem abertos | orquestrador (a pedido do dono) |
