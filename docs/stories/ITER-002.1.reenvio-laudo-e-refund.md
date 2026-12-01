# Story ITER-002.1: Reenvio de laudo pela tela e confirmação do refund (continuação da ITER-002)

## Status

Draft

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
- **Limite da informação visível na lista.** A lista lê `laudos_pdf` com `id, nome_arquivo, tipo_exame, status, erro_ia, created_at` (`page.tsx:81`). O estado da reserva de cota (`reserved` ou `refunded`) e a idade do claim vivem em `private.laudo_ia_claims`, que a tela não lê. Logo, para um laudo em `erro` por falha recuperável (`provider_timeout`, `provider_rate_limited`, `provider_unavailable`, `storage_missing`, `worker_crashed`), a tela **não sabe** se a reserva ainda existe ou se o reaper (15 min ocioso, D8) já a devolveu; no segundo caso o reenvio cobra de novo. Por isso o aviso de cota antes do reenvio tem de ser condicional para falha recuperável, e a afirmação firme só vem depois, da resposta do servidor (AC8, AC9).
- **Runbook.** `docs/runbooks/iter-002-aplicacao-producao.md:154` (parágrafo "Cron da Vercel") já descreve a limitação (a tela só oferece o reenvio na mesma sessão; achado Q-03). Quando a tela passar a oferecer o reenvio, esse parágrafo e o item 4 da verificação pós-deploy (`:161`) ficam desatualizados (AC13).

## Restrições explícitas

- **Nada é aplicado em produção.** Nenhum agente recebe credenciais de produção. A aplicação é do @devops, pelo runbook e com confirmação explícita do dono.
- **Sem migration (expectativa).** Migrations são append-only e do @data-engineer. Se o @dev concluir que algum AC exige migration (por exemplo, expor o estado da reserva para a tela), ele **para**, registra o motivo no Dev Agent Record e devolve a story ao @po; qualquer migration nova entra em `supabase/migration-integrity.json` e `npm run check:migrations` passa.
- **Autorização só no servidor.** A visibilidade do botão é conveniência de UX. Quem pode acionar a IA é decidido por `claim_laudo_ia` (e pela regra do D1 desta story para o pré-filtro da Edge). Nunca por `profiles.role`, valor do cliente ou estado do componente. Service role só depois de autorizar, nunca em `'use client'`.
- **Sem PII** em logs, eventos, respostas, fixtures e relatórios (nomes, e-mails, CPF, telefone, paths de storage, conteúdo clínico, texto cru de erro do banco). Os novos logs trazem só código da allowlist.
- **Nenhuma afirmação sobre cota sem confirmação do servidor** (Q-02), na Edge e na tela.
- **Teste que executa a lógica.** O achado Q-01 (handlers não executados em teste) está fora desta story, mas toda lógica nova deve ser coberta por teste que a **execute** (função extraída ou pura, ou handler com dependências injetadas). Regex ou `indexOf` sobre o fonte não valem como evidência de AC.
- **Autoridade:** `git push`/PR só com o @devops; gate final com o @qa (`*qa-gate`); a story só passa a `Ready` pelo @po.
- Não alterar valores de referência clínica, o modelo ou o provedor de IA, o limite de cota (`ai_quota_limit`) nem o mecanismo de reaproveitamento de claim (D1 da `ITER-002`).

## Dependências

- **`ITER-002` (`Done`, ainda não aplicada em produção).** Esta story pressupõe o contrato de RPCs, o estado `aguardando_revisao`, `review_rejected` e o reaper da `ITER-002`. **Recomendação do QA: sair na mesma janela de deploy da `ITER-002`** (D6), porque o aviso e o reenvio descritos aqui só fazem sentido com o banco novo, e porque a sequência "Edge Function, depois app" do runbook (§2.1) se mantém, agora com os commits desta story.
- **Banco:** nenhuma migration nova esperada. Suíte pgTAP local (`supabase db reset --local --no-seed` e `supabase test db --local`, CLI 2.107.0) para o AC11.
- **Edge Function:** gates do CI `edge-contract` (`deno check --frozen --lock=deno.lock index.ts` e `deno lint --rules-include=no-deprecated-deno-api .`) e `npm run check:edge`.
- **Decisões do @po (não bloqueiam o início do AC1 a AC4, bloqueiam o AC5 a AC10):** D1 (Q-05), D2 (conjunto de estados que oferece a ação) e D5 (laudo `pendente`). Ver "Decisões".

## Critérios de aceitação

Cada critério indica o achado (Q-02, Q-03), o objetivo da Sprint 2 ou o item do STATUS que rastreia.

### Edge Function: confirmação do refund (Q-02)

1. **O retorno do refund é conferido.** Existe uma função com dependências injetadas (cliente de RPC e logger), extraída para `supabase/functions/parse-laudo/contracts.ts` (ou arquivo novo coberto por `npm run check:edge`), que executa `refund_laudo_ia` e devolve um desfecho tipado com três valores possíveis: **mantida** (disposição `retryable_reserved` ou `already_retryable` com `p_retryable = true`), **devolvida** (`refunded` ou `already_refunded` com `p_retryable = false`) e **não confirmada**. São "não confirmada": retorno com `error` preenchido; exceção; `data` vazio ou sem linha; disposição fora das quatro conhecidas; disposição de mantida em refund terminal ou o inverso. O `index.ts` passa a usar essa função no lugar do `rpc` solto. *Rastreia: Q-02; objetivo da Sprint 2 ("não consome cota").*
2. **O evento de falha dispara para erro de RPC, sem PII.** Em qualquer desfecho "não confirmada", o log emite `event=refund_failed` com **apenas** um código de uma allowlist fechada (por exemplo SQLSTATE ou um dos códigos do contrato: `claim_not_found`, `service_role_required`, `invalid_request`, `stale_or_invalid_claim`, `unexpected_disposition`, `rpc_exception`; texto fora da lista vira `unknown`). Nunca registra `message` crua do banco, ids de laudo, de claim ou de usuário, nem payload. Em desfecho confirmado não há esse log. *Rastreia: Q-02; invariante 7 do projeto.*
3. **A resposta ao usuário não afirma o que não foi confirmado.** A resposta de falha da Edge Function traz, de forma estruturada, o desfecho da cota (mantida, devolvida ou não confirmada; o nome do campo é do @dev) e a mensagem pública é escolhida **por esse desfecho**, não só pela classificação do erro. Para "não confirmada" o texto é neutro e não menciona "mantida" nem "devolvida" (por exemplo: o status da sua cota será reconciliado automaticamente; você pode tentar novamente pela lista de laudos). As frases de `contracts.ts:700`, `:702`, `:704`, `:706` e `:713` só são usadas quando o desfecho correspondente foi confirmado. Os campos já existentes (`success`, `code`, `retryable`, `error`) continuam presentes. *Rastreia: Q-02.*
4. **Teste executa a lógica do refund.** Testes no Node (por exemplo em `web/tests/unit/parse-laudo-contracts.test.ts`) chamam a função do AC1 com um cliente de RPC simulado e provam, no mínimo: `retryable_reserved` e `already_retryable` → mantida; `refunded` e `already_refunded` → devolvida; `{ error }` → não confirmada **e** `event=refund_failed` registrado com código da allowlist; exceção → não confirmada e evento; `data` vazio → não confirmada; disposição desconhecida → não confirmada; nenhum log contém o texto da mensagem de erro nem identificadores; a mensagem pública de cada desfecho respeita o AC3. O teste existente que garante "um único `rpc("refund_laudo_ia")` guardado por `activeClaim`" (`web/tests/unit/parse-laudo-contracts.test.ts:196-202`) continua passando. *Rastreia: Q-02; restrição de teste.*

### Reenvio pela tela (Q-03)

5. **Ação de reenvio na lista de laudos.** Na lista de laudos do paciente (`laudos/page.tsx`), cada laudo cujo estado, segundo a D2, admite novo envio exibe a ação "Analisar com IA novamente" (rótulo final do @po/@dev), inclusive depois de recarregar a página, em outra sessão e para o laudo de PROD-1 depois que o reaper o devolver a `erro`. A ação invoca a mesma Edge Function `parse-laudo` já usada pelo `LaudoUploader` (sem criar caminho paralelo ao claim). A ação **não** aparece para `pendente` (conforme D5), `processando`, `aguardando_revisao` (esse já tem "Revisar"), `concluido` e `abandonado`. A decisão de exibir é uma função pura (entrada: `status` e `erro_ia` do laudo, mais o que a D1 exigir; saída: ação disponível ou não e o tipo de aviso), coberta por teste que percorre todos os valores de `LaudoStatus` e todos os `erro_ia` conhecidos (os 12 códigos de `LaudoIaErrorCode`, `review_rejected`, `stale_processing_recovered`, `null` e um valor desconhecido, que não oferece a ação). *Rastreia: Q-03; PROD-1 (STATUS §3.1); objetivo da Sprint 2.*
6. **Autorização continua no servidor.** O cliente não decide quem pode reenviar: a visibilidade da ação (AC5) não é verificação de segurança, e a recusa vem da Edge Function e do `claim_laudo_ia`. Quando o servidor responde que o laudo não foi encontrado (ator sem autoria nem papel de `clinic_admin`, outra clínica), a tela mostra mensagem genérica, sem revelar a existência de laudo de terceiros, e não oferece nova tentativa automática. Teste executa a função que traduz a resposta da Edge Function em estado da tela (função pura) para: sucesso com `reviewRequired`, `processing`, `awaiting_review`, `already_completed`, `attempts_exhausted`, `terminal`, `laudo não encontrado`, `limite de análises atingido`, falha com cota mantida, devolvida e não confirmada (AC3). *Rastreia: Q-03; invariante 2 do projeto.*
7. **Divergência Q-05 resolvida conforme a D1 (o @po mantém uma das duas opções e apaga a outra antes de marcar `Ready`).**
   - **Opção A (recomendada): entra.** O pré-filtro `laudo.vet_id !== user.id` (`index.ts:679`) deixa de recusar quem o claim autoriza: a autorização passa a ser só a de `claim_laudo_ia` (autor por `vet_id`/`created_by`, ou `clinic_admin`, com membership ativa), sem relaxar a checagem de `clinic_id` e do path canônico (`index.ts:688-701`). A ação do AC5 aparece para o mesmo conjunto de pessoas que o servidor aceita. Teste executa a função extraída de decisão de acesso, ou o handler com dependências injetadas, e prova: autor via `vet_id` passa; autor via `created_by` passa; `clinic_admin` passa; vet que não é autor e não é admin é recusado pelo claim; laudo de outra clínica é recusado. Qualquer mudança de comportamento do claim fica **fora** (é do banco, não deve ser necessária).
   - **Opção B: fica fora de escopo.** O pré-filtro permanece como está. A ação do AC5 só aparece quando o usuário logado é o `vet_id` do laudo (a lista passa a ler `vet_id`), e a limitação ("`clinic_admin` e autor por `created_by` não conseguem pedir leitura por IA, só revisar") fica registrada no runbook e em "Fora de escopo" como pendência explícita da Q-05. Teste executa a função pura de visibilidade provando que `clinic_admin` que não é o `vet_id` não vê a ação.
   *Rastreia: Q-05 (registrada pelo QA como baixa, tratada aqui só porque a ação de Q-03 a expõe).*
8. **A tela informa o consumo de cota sem prometer além do que o servidor sabe.** Antes do reenvio, o aviso é derivado do estado do laudo por função pura, com três saídas: (a) **consome uma nova análise** quando o laudo está em `erro` por erro terminal (`provider_rejected`, `invalid_provider_response`, `invalid_result_schema`, `result_too_large`, `attempts_exhausted`, `internal_processing_error`), por leitura rejeitada (`review_rejected`; a cota daquela leitura não volta, D3 da `ITER-002`) ou por `stale_processing_recovered` (não havia reserva); (b) **tenta reaproveitar a reserva, e só consome nova análise se o sistema já a tiver devolvido** quando o `erro_ia` é de falha recuperável (`provider_timeout`, `provider_rate_limited`, `provider_unavailable`, `storage_missing`, `worker_crashed`), porque a tela não enxerga o estado da reserva (ver Contexto); (c) **aviso neutro** quando o `erro_ia` é nulo ou desconhecido. O texto da saída (b) nunca afirma que a reserva existe. O aviso aparece antes de o usuário confirmar, em um passo explícito de confirmação (o clique em "Analisar com IA novamente" não dispara a chamada sozinho sem esse aviso visível). A tabela completa de `erro_ia` para saída é decisão D2/D3 do @po e do @dev e é coberta por teste que percorre todos os códigos. *Rastreia: Q-03; objetivo da Sprint 2 ("não consome cota").*
9. **Depois da resposta, a tela só afirma o que o servidor confirmou.** O texto exibido depois do reenvio usa o desfecho estruturado do AC3 e a disposição que a Edge devolver: não diz "cota devolvida" nem "cota mantida" sem confirmação; quando o servidor responde `processing`, diz que o laudo já está em processamento e não menciona cobrança; quando responde `awaiting_review`, oferece o link "Revisar" (sem nova chamada); quando responde sucesso com `reviewRequired`, abre a revisão da `ITER-002` (`AiResultReview`, AC11 da `ITER-002`). O contador de análises usadas na tela só incrementa quando o servidor confirma sucesso, e a tela recarrega (`router.refresh()`) depois de qualquer desfecho para que o rótulo da lista reflita o estado real. Os textos são cobertos pelo teste do AC6. *Rastreia: Q-02, Q-03.*
10. **Desfecho desconhecido (504, falha de rede, `status >= 500`) tem saída segura.** O bloqueio atual do botão (`LaudoUploader.tsx:374`, `:601`, `:609`, `:639-640`) deixa de ser um beco sem saída que só diz "Recarregue". Depois de um desfecho desconhecido, a tela **consulta o estado real do laudo no servidor** (leitura sujeita a RLS e filtrada por clínica; o meio, rota ou leitura direta do cliente autenticado, é decisão D4 do @dev, sem migration) antes de liberar o reenvio, por função pura que decide: `erro` → libera o reenvio (com o aviso do AC8); `aguardando_revisao` → mostra "Revisar", não oferece reenvio; `concluido` → informa que já foi processado, sem reenvio; `processando` → **mantém bloqueado**, com mensagem "ainda em processamento" e nova consulta manual permitida; leitura que falhou, laudo não encontrado ou estado desconhecido → mantém bloqueado. A mesma função serve ao `LaudoUploader` e à ação da lista. Teste executa a função para cada estado e para falha de leitura. Enquanto uma chamada está em voo, a ação não pode ser acionada de novo (duplo clique gera uma única invocação; teste da lógica de reentrância). *Rastreia: Q-03; objetivo da Sprint 2.*
11. **Sem cobrança dupla após desfecho desconhecido, provado por teste de banco.** Novo cenário pgTAP em `supabase/tests/` (arquivo novo ou cenário novo em `laudo_ia_flow_behavior_test.sql`, sem editar a lógica dos cenários existentes; sem migration) com usuários e clínica sintéticos prova a sequência de um 504 em que o worker continuou vivo: (1) claim `claimed` (1 unidade reservada); (2) nova requisição do mesmo ator, com chave nova, enquanto a lease é válida → disposição `processing`, `ai_quota_used` inalterado, nenhum claim novo; (3) lease vence → nova requisição com chave nova → `reclaimed`, mesma reserva, `ai_quota_used` inalterado; (4) finalize → `aguardando_revisao` e `ai_quota_used` aumentado exatamente 1 unidade no total do percurso. Cobre também: reenvio depois de `review_rejected` e depois de erro terminal cobra exatamente 1 nova unidade (total 2 no percurso), e reenvio de `stale_processing_recovered` cobra 1. Se o @data-engineer constatar que algum desses percursos já está provado por cenário existente (A, B, C, D, E, J do `laudo_ia_flow_behavior_test.sql`), ele cita o cenário e as linhas no Dev Agent Record em vez de duplicar, e só acrescenta o que faltar (em especial o passo 2 com lease válida seguido do passo 3). *Rastreia: Q-03; objetivo da Sprint 2 ("não consome cota"); P0-3.*

### Runbook e fechamento

12. **PROD-1 alcançável pela tela.** Depois da execução do cron/reaper (runbook §3, `prod1_preso_esperado_0_apos_cron`), o laudo de PROD-1, agora em `erro` com `stale_processing_recovered`, passa a ter a ação do AC5 e o aviso da saída (a) do AC8 (consome uma nova análise). A verificação pós-aplicação do runbook inclui um passo somente leitura e sem PII que confirma por contagem que existem laudos `erro` elegíveis ao reenvio e que o de PROD-1 saiu de `processando`; a story **não** reenvia nem altera o laudo real em produção (a decisão de reenviar é do veterinário dono do laudo). *Rastreia: PROD-1 (STATUS §3.1).*
13. **Runbook §2.1 corrigido.** `docs/runbooks/iter-002-aplicacao-producao.md` é atualizado: o parágrafo "Cron da Vercel" (linha 154) passa a dizer que o reenvio imediato é feito pela lista de laudos (fora da sessão do upload) e que o cron diário é só a rede de segurança para quem não reenvia (a limitação "só na mesma sessão" e o "até ~24 h" deixam de ser a regra geral, e qualquer ressalva que sobrar é a da D1/Q-05, se a Opção B for escolhida); o item 4 da verificação pós-deploy (linha 161) inclui o reenvio pela lista e o aviso de cota com conta e PDF sintéticos; a tabela de combinações (linhas 128-134) ganha a linha "app novo (esta story) + Edge Function antiga": a ação aparece, mas a resposta não traz o desfecho estruturado do AC3 e a tela cai no texto neutro. A frequência do cron (Q-04) **não** é alterada. Sem credenciais nem PII. *Rastreia: Q-03 (recomendação do QA de corrigir a frase do runbook).*
14. **Gates verdes, sem PII, sem produção e QA.** `npm run lint`, `npm run typecheck`, `npm test` (incluindo os testes novos no script `test` de `web/package.json`), `npm run check:edge`, `npm run check:migrations` (manifesto inalterado, sem migration nova), `deno check --frozen --lock=deno.lock index.ts` e `deno lint --rules-include=no-deprecated-deno-api .` (CI `edge-contract`), `supabase db reset --local --no-seed` e `supabase test db --local` passam. Nenhum log, resposta, fixture ou relatório da story contém PII (AC2). Cada AC novo tem pelo menos um teste que executa a lógica (restrição de teste). O @qa registra o veredito em QA Results. *Rastreia: gate da `ITER-002`; invariantes 6 e 7.*

## Definição de pronto

- AC1 a AC14 atendidos e evidenciados (saída dos gates, nomes dos testes, cenário pgTAP do AC11) no Dev Agent Record.
- Decisões D1 (Q-05), D2 e D5 (@po), D3 e D4 (@dev) registradas antes do `Ready` ou do início do AC5 a AC10, conforme a tabela.
- Nenhuma migration nova; se houver, vira exceção documentada pelo @po e pelo @data-engineer antes de implementar.
- Runbook corrigido (AC13), sem credenciais e sem PII.
- `@qa *qa-gate` com veredito PASS/CONCERNS/WAIVED; só então o @qa move o Status para `Done`.
- **A aplicação em produção NÃO faz parte do Done desta story.** O Done se alcança em ambiente local/CI, sem credencial nem acesso a produção. A story deve sair **na mesma janela de deploy da `ITER-002`**, pelo runbook e só com confirmação explícita do dono. Esta story não marca P0-3 nem PROD-1 como encerrados em `docs/STATUS.md`; isso só ocorre depois da aplicação e das evidências pós-aplicação.

## Fora de escopo

- **Q-01** (handlers não executados em teste): não se refatora o handler inteiro de `parse-laudo` nem se cobrem as rotas `review`, `review/reject`, `results-local`, `exames-manuais` e `cron`. Só a lógica nova desta story deve ser executável em teste.
- **Q-04** (agenda diária do cron e plano da Vercel): a frequência de `web/vercel.json` não muda; a confirmação do plano continua pendente do dono.
- **Q-06** (`finishReason` ausente aceito), **Q-07** (comentário de `ai-review.ts:12`), **Q-08** (escopo de rate limit compartilhado `laudo_local_extraction`) e **Q-09** (confirmação da D4 da `ITER-002` pelo dono).
- Qualquer mudança em `claim_laudo_ia`, `refund_laudo_ia`, `finalize_laudo_ia`, no reaper, na lease, no ciclo de cota ou em outra função de banco. Qualquer exposição nova do estado da reserva (view, RPC ou coluna) para a tela: se for desejada, vira story própria do @data-engineer.
- Reenvio de laudo `pendente` pela lista, a menos que o @po decida o contrário na D5.
- Ações em lote, reenvio automático, notificações ao usuário e reprocessamento de laudos `concluido`.
- Reclassificar os laudos `concluido` por IA de produção (D7 da `ITER-002`, pendente do dono).
- Aplicar qualquer migration, deploy ou configuração em produção; reenviar ou alterar o laudo real de PROD-1.
- Teste E2E com sessão e banco reais (limitação de ambiente já registrada pelo QA; o runbook §2.1(d) item 4 cobre com conta sintética).

## Decisões

| # | Decisão | Quem decide | Onde registrar | Bloqueia |
|---|---|---|---|---|
| D1 | **Q-05:** o pré-filtro `vet_id === user.id` da Edge (`index.ts:679`) (A) é removido e a autorização fica só no `claim_laudo_ia` (autor por `vet_id`/`created_by` ou `clinic_admin`), ou (B) permanece e a ação da lista só aparece para o `vet_id`, com a limitação documentada. Recomendação do @sm: A, pois evita um botão visível que falha para quem o banco autoriza, e a autorização efetiva continua no servidor | **@po** | Esta seção, apagando a opção descartada do AC7 | AC5 a AC7 |
| D2 | Conjunto de estados do laudo que oferece a ação: proposta do @sm = `erro` com qualquer `erro_ia` exceto `invalid_pdf` (reenviar o mesmo PDF inválido não adianta; o usuário deve usar a extração gratuita ou enviar outro PDF) e exceto `null`/desconhecido; inclui `review_rejected` e `stale_processing_recovered`. `storage_missing` entra (o servidor recusa de novo se o objeto continuar ausente) | @po (com @dev) | Esta seção | AC5, AC8 |
| D3 | Forma do aviso de cota (AC8): textos finais, e o desfecho estruturado da resposta da Edge (AC3), incluindo se a Edge passa a informar a disposição `claimed`/`reclaimed` para a tela dizer, depois da resposta, se consumiu nova unidade | @dev (textos revisados pelo @po) | Dev Agent Record | AC3, AC8, AC9 |
| D4 | Como a tela consulta o estado real do laudo depois de um desfecho desconhecido (AC10): rota de API autenticada que lê pela RLS do usuário, ou leitura pelo cliente autenticado já usado na página. Sem migration; se for preciso expor algo novo no banco, parar (ver Restrições) | @dev | Dev Agent Record | AC10 |
| D5 | Laudo `pendente` (PDF salvo, nunca analisado, fora da sessão do upload) também ganha a ação na lista? Não é o caso do Q-03 (que trata `erro`/`processando` recuperado) e o claim o aceita. Proposta do @sm: **fora desta story**, para não ampliar o escopo; registrar como candidato a story seguinte | @po | Esta seção | AC5 |
| D6 | Esta story sai na mesma janela de deploy da `ITER-002` (recomendação do QA) | Dono, com @devops | Runbook e `docs/STATUS.md` na aplicação | Aplicação, não o Done |

## Tasks / Subtasks

### @po
- [ ] Decidir D1 (Q-05, opção A ou B), D2 e D5; apagar a opção descartada do AC7; validar a story (`*validate-story-draft`) e mover para `Ready`

### @dev
- [ ] Registrar D3 e D4 no Dev Agent Record (AC3, AC8, AC10)
- [ ] `parse-laudo`: extrair e usar a função de confirmação do refund com cliente de RPC e logger injetados; evento `refund_failed` com código da allowlist; mensagem e campo estruturado conforme o desfecho (AC1, AC2, AC3)
- [ ] Testes do refund executando a lógica (AC4)
- [ ] `parse-laudo`: aplicar a D1 (remover o pré-filtro ou manter, conforme a opção) com teste que executa a decisão de acesso (AC7)
- [ ] Lista de laudos: ação "Analisar com IA novamente" com função pura de elegibilidade, passo de confirmação com aviso de cota, tradução da resposta e `router.refresh()` (AC5, AC6, AC8, AC9)
- [ ] `LaudoUploader` e ação da lista: função pura de saída segura depois de desfecho desconhecido, consulta ao estado real, guarda de reentrância (AC10)
- [ ] Testes de elegibilidade, aviso, tradução de resposta e saída segura, registrados no script `test` de `web/package.json` (AC5, AC6, AC8, AC9, AC10)
- [ ] Corrigir `docs/runbooks/iter-002-aplicacao-producao.md` (parágrafo da linha 154, item 4 da linha 161, tabela de combinações, passo pós-aplicação de PROD-1) (AC12, AC13)
- [ ] `npm run lint`, `typecheck`, `test`, `check:edge`, `check:migrations`, `deno check` e `deno lint` do CI (AC14)

### @data-engineer (somente teste, sem migration)
- [ ] Cenário pgTAP do 504 com worker vivo, reenvio após `review_rejected`, erro terminal e `stale_processing_recovered`, ou citação dos cenários existentes que já provam cada percurso (AC11)
- [ ] `supabase db reset --local --no-seed` e `supabase test db --local` verdes (AC11, AC14)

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
- **Botão visível que falha para quem o claim autoriza** (Q-05). Mitigação: decisão D1 explícita e teste da regra escolhida (AC7).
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

_(vazio — preenchido pelos agentes executores)_

## File List

_(vazia — preenchida pelo @dev e pelo @data-engineer)_

## QA Results

_(vazio — preenchido pelo @qa)_

## Change Log

| Data | Versão | Descrição | Autor |
|------|--------|-----------|-------|
| 2026-12-01 | 0.1 | Story criada em Draft a partir dos achados Q-02 e Q-03 do QA gate da `ITER-002` (Q-01, Q-04 e Q-06 a Q-09 fora de escopo; Q-05 como decisão D1 do @po) | @sm (River) |
