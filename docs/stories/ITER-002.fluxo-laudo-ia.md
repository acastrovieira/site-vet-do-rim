# Story ITER-002: Fluxo de laudo por IA (Sprint 2)

## Status

Ready

**Executor:** @data-engineer (com o squad db-sage) para migrations e pgTAP; @dev para a Edge Function `parse-laudo`, rotas e UI; @devops para push/PR. A aplicação em produção, também pelo @devops, ocorre só depois do Done, pelo runbook e com confirmação do dono (ver "Definição de pronto").
**Quality gate:** @qa (`*qa-gate`), diferente dos executores. Migrations e pgTAP passam antes pela revisão do squad db-sage. CodeRabbit: a CLI só roda em WSL; se estiver indisponível no ambiente, o @qa registra revisão manual em QA Results (mesmo padrão da `ITER-000`).
**Fonte:** `docs/plano-iteracao-2026-12.md` (Sprint 2), `docs/relatorios/auditoria-geral-2026-12-01.md` (seção 3: P0-3, P0-4, P0-5) e `docs/STATUS.md` (§2.1 P-04 e P-06; §3 P0-3, P0-4, P0-5; §3.1 PROD-1).

## Story

**Como** veterinário que envia laudos para leitura por IA na área `/lab`,
**quero** que uma falha do provedor de IA não trave o laudo nem consuma cota, e que o resultado da IA só entre na evolução do paciente depois de eu revisá-lo e confirmá-lo,
**para que** eu possa tentar de novo sem perder cota, e nenhum valor clínico lido pela máquina apareça em tabela, gráfico ou export sem conferência humana.

## Contexto

Fatos verificados no código em 2026-12-01 (arquivo:linha):

- **P0-3 — laudo trava após falha recuperável.** `supabase/functions/parse-laudo/index.ts:812` gera `crypto.randomUUID()` como chave de idempotência a cada requisição. Em `private.claim_laudo_ia` (versão vigente em `supabase/migrations/20261118120000_security_audit_total_hardening.sql`, função a partir da linha 971) o reaproveitamento de claim só ocorre pela mesma chave. Com chave nova e um claim aberto em `retryable_error`/`processing` com cota `reserved`, a função lança `already_processing` (linhas 1295, 1319 e 1322-1330). Resultado: após timeout, 429 ou 5xx o laudo não pode ser reenviado e 1 unidade de cota fica presa.
- **Atenção de desenho (a decidir pelo @data-engineer).** A constraint `UNIQUE (clinic_id, actor_user_id, idempotency_key)` (`supabase/migrations/20260718110000_laudo_claim_finalize_refund.sql:122`) faz uma chave fixa por laudo devolver o resultado `terminal` para sempre depois de um erro terminal. O plano oferece duas saídas: chave estável por laudo, ou reaproveitamento do claim `retryable_error`. A escolha é do @data-engineer e deve ser registrada; o AC1 exige os dois comportamentos independentemente da escolha.
- **P0-4 — recuperação nunca roda.** `private.recover_expired_laudo_claims()` (`supabase/migrations/20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql:682-747`) só trata `state = 'processing'` com lease vencida (linhas 706-709), ignora `retryable_error`, processa em laço sem isolar falha por claim (linhas 712-724: uma exceção aborta o lote) e nada a chama. Não há `pg_cron` em produção (STATUS P-06: "pg_cron ausente/ilegível"). `web/vercel.json:81-90` só agenda `/api/cron/keep-alive`. A rota `web/src/app/api/cron/purge-claim-events/route.ts` exige `CRON_SECRET` (linha 28) e é o padrão a seguir.
- **P0-5 — cota nunca renova.** O reset em `claim_laudo_ia` só dispara se `ai_quota_reset_date IS NOT NULL` (`20261118120000_security_audit_total_hardening.sql:1348`); a coluna nasce nula (`supabase/migrations/20260531000050_ai_usage_limits.sql:5`). Produção: 10 de 10 perfis com reset nulo (STATUS P-04). `private.refund_laudo_ia` (mesma migration, linha 753) lança `quota_state_inconsistent` (linha 927) quando o contador já é 0, por exemplo se o ciclo reiniciou entre a reserva e o refund.
- **Lease × provedor.** `v_lease_interval` é de 90 s (`20261118120000_security_audit_total_hardening.sql:1001`). Em `callGemini` (`supabase/functions/parse-laudo/index.ts:438-546`) o pior caso é 3 tentativas de 30 s (`:475`, `:495`) mais backoff de 2 s e 4 s (`:480`) ≈ 96 s, fora o download do PDF. Ou seja, a chamada pode terminar depois de a lease vencer. Além disso, `maxOutputTokens: 4096` (`:468`) e só `parts[0].text` é lido (`:539`).
- **IA grava direto como concluído.** `private.finalize_laudo_ia` (`supabase/migrations/20260718110000_laudo_claim_finalize_refund.sql:671-853`) grava `status = 'concluido'`. A UI trata `concluido` com `resultado_ia` como dado da evolução (`web/src/components/lab/LabEvolutionTable.tsx:69`, `web/src/lib/lab/transform-laudo-data.ts:250`, `web/src/app/api/lab/export/route.ts:103`, `web/src/app/lab/pacientes/[petId]/page.tsx:342`). O fluxo local (`web/src/app/api/laudos/[id]/results-local/route.ts`) já exige revisão humana. O tipo está em `web/src/types/database.ts:30` e a constraint de status em `supabase/migrations/20260718120000_laudo_upload_reservation.sql:121`.
- **Gravação sem transação.** `results-local/route.ts` (grava `concluido` na linha 159 e chama `populate_exam_result_items` na 184) e `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts` (linhas 126 e 141) gravam em várias etapas, sem transação nem idempotência: duplo clique cria dois exames.
- **`exam_result_items`.** É escrita por `populate_exam_result_items` (Edge Function `index.ts:983-986` e as duas rotas acima) e nunca lida pelo app (`web/src/app/api/lab/export/route.ts:28` evita depender dela; auditoria §3: "escrita e nunca lida", 25 linhas por laudo, 5 índices). O ADR-003 (`docs/architecture/ADR-003-exam-ingestion-evidence-preservation.md:49-51`) já registra problemas de tenancy e de processamento clínico nessa tabela.
- **Testes.** Os pgTAP de laudo (`supabase/tests/laudo_transaction_test.sql`, cabeçalho nas linhas 1-14) são só estruturais e declaram os comportamentais como pendentes.
- **PROD-1.** 1 laudo em produção está preso em `processando` sem claim; a recuperação atual não o alcança (STATUS §3.1, evidências P-05.2 e P-06.1).
- **Linha de base da suíte pgTAP (medida em 2026-12-01 com Supabase CLI 2.107.0 local, `supabase db reset --local --no-seed` + `supabase test db --local`).** 6 de 7 arquivos passam. `supabase/tests/pet_death_workflow_test.sql:74` falha com `role "PUBLIC" does not exist`: defeito pré-existente do teste, não do produto. Como o gate desta story exige a suíte verde, a correção do teste entra no escopo (AC15).

## Restrições explícitas

- **Nada é aplicado em produção.** Nenhum agente recebe credenciais de produção. A entrega para produção é um runbook em `docs/runbooks/` para o @devops (AC16).
- **Migrations append-only.** Nenhuma migration existente é editada. Cada migration nova entra em `supabase/migration-integrity.json` e `npm run check:migrations` passa.
- **Sem PII** em logs, eventos, relatórios ou testes (nomes, e-mails, CPF, telefone, paths de storage, conteúdo clínico). Fixtures de teste usam dados sintéticos.
- **Service role só depois de autorizar no servidor.** Rotas de cron exigem `CRON_SECRET`.
- **Sem `DROP` de tabela** nesta sprint sem confirmação explícita do dono (AC13).
- **Resultado de IA não aparece** na evolução, no export nem em gráficos antes da confirmação humana (AC10).
- **Autoridade:** migrations e pgTAP comportamentais ficam com o @data-engineer (squad db-sage); Edge Function, rotas e UI com o @dev; gate final com o @qa (`*qa-gate`); `git push`/PR só com o @devops.
- Não alterar nenhum valor de referência clínico (escopo da Sprint 1).

## Dependências

- **Sprint 0 (`ITER-000`):** fornece a verdade de produção. P-04 (10/10 perfis com reset nulo) e P-06 (0 claims presos, `pg_cron` ausente) já estão registrados em `docs/STATUS.md`; PROD-1 (laudo preso sem claim) é entrada desta story.
- **Sprint 1 (story ainda não redigida) — dependência condicional, NÃO bloqueia:** a Sprint 2 não depende dela para nenhum AC. Se, quando o @dev implementar o AC11, a Sprint 1 já tiver definido a unidade canônica de hemácias (`×10⁶/µL`, plano Sprint 1 item 3), a revisão a reaproveita. Se ainda não tiver, a unidade é capturada como texto livre obrigatório (não vazio, sem normalização clínica) e a pendência é registrada no Dev Agent Record para alinhamento quando a Sprint 1 fechar. Em nenhum caso esta story define unidade canônica ou valor de referência.
- **Squad db-sage** (design das migrations e dos pgTAP) e Supabase CLI local 2.107.0 (replay e `supabase test db --local`).
- **Padrão de rota cron** `web/src/app/api/cron/purge-claim-events/route.ts` e `web/vercel.json`.
- **Pacote de verificação de produção** `web/scripts/staging-audit/sql/06` a `08` e o runbook `docs/runbooks/iter-000-conferencia-producao.md`, reaproveitados nas pré-checagens e na verificação pós-aplicação do runbook (AC16).
- **Decisões do dono (nenhuma bloqueia o início):** confirmação de qualquer remoção física de `exam_result_items` (D4, AC13) e o tratamento dos laudos de IA já `concluido` em produção (D7). Ambas estão na tabela "Decisões".
- A Sprint 3 depende desta story para exigir clínica ativa nas rotas clínicas (escopo da Sprint 3, fora daqui).

## Critérios de aceitação

Cada critério indica o item do plano (Sprint 2), o critério de pronto do plano ou o achado do STATUS que rastreia.

### Idempotência e retentativa (plano item 1; P0-3)

1. **Nova tentativa após falha recuperável reaproveita a reserva.** Dado um laudo cujo claim terminou em `retryable_error` (timeout, 429, 5xx do provedor) com cota `reserved`, quando o usuário reenvia o laudo, então a chamada não lança `already_processing`, reaproveita o claim e a reserva de cota existente, e `ai_quota_used` não aumenta uma segunda vez. Nova tentativa após **erro terminal** continua possível (com nova reserva de cota, já que a anterior foi devolvida) e não devolve `terminal` para sempre. O mecanismo (chave estável por laudo ou reaproveitamento do claim `retryable_error`) é escolhido pelo @data-engineer e registrado como decisão D1 (ver "Decisões").
2. **Critério de pronto do plano: timeout seguido de nova tentativa termina em laudo concluído e cota correta.** Existe teste que simula timeout do provedor (primeira tentativa em `retryable_error`) seguido de nova tentativa bem-sucedida e verifica: após a nova tentativa, o laudo está no estado de revisão (D3, AC10); após a confirmação da revisão (AC11), o laudo está em `concluido`; em todo o percurso, exatamente 1 unidade de cota consumida e 0 claims abertos ao final. Cobertura em duas camadas: pgTAP comportamental (AC14) para o banco e teste de unidade/contrato da Edge Function (rodado por `npm run check:edge` ou `npm test`) para o comportamento de `parse-laudo`.

### Recuperação de claims (plano item 2; P0-4; PROD-1)

3. **Rota cron para recuperar claims.** Existe uma rota nova em `web/src/app/api/cron/` (padrão de `purge-claim-events`) que chama `recover_expired_laudo_claims` com service role **somente depois** de validar `CRON_SECRET`; sem o segredo, ou sem a variável configurada, responde erro sem executar. Está agendada em `web/vercel.json`. Teste de unidade cobre: sem segredo, segredo errado, segredo correto. A resposta e os logs trazem apenas contagens e códigos, sem PII.
4. **Recuperação cobre `retryable_error` e isola falha por claim.** `recover_expired_laudo_claims` passa a tratar, além de `processing` com lease vencida, claims em `retryable_error` com cota `reserved` (devolvendo a cota e liberando o laudo), e uma exceção em um claim não aborta o lote: o claim com falha é registrado (código, sem PII) e o laço segue para o próximo. A função devolve a contagem de claims recuperados e a de falhas. pgTAP prova os dois pontos (lote com um claim que falha e outro válido recupera o válido).
5. **Laudo preso sem claim (PROD-1).** Laudo em `processando` sem claim associado e sem atividade além de um limite definido pelo @data-engineer (D8) é devolvido a um estado do qual o usuário pode reenviar, sem alterar a cota (não há reserva a devolver). O caminho é coberto por pgTAP e descrito no runbook como verificação pós-aplicação (consulta somente leitura que confirma que o laudo de PROD-1 não aparece mais preso). A story **não** corrige dado em produção por conta própria: a recuperação ocorre pela função/cron já aplicados pelo @devops.

### Cota (plano item 3; P0-5)

6. **`ai_quota_reset_date` inicializado.** Migration nova define o valor inicial de `ai_quota_reset_date` para perfis novos e faz backfill dos perfis existentes (hoje 10/10 nulos em produção, P-04) para um próximo fim de ciclo coerente com a regra mensal de `claim_laudo_ia`. O backfill é idempotente (reaplicar não altera perfis já preenchidos) e não zera `ai_quota_used` de um ciclo em curso sem a regra do reset. pgTAP cobre perfil novo, perfil nulo e perfil com data futura.
7. **Contabilização por claim e ciclo.** Cada claim registra o ciclo de cota em que a reserva foi feita; o refund devolve a unidade ao ciclo correto. Se o ciclo reiniciou entre a reserva e o refund, o refund **não** lança `quota_state_inconsistent` nem deixa o contador negativo ou duplicado: a unidade do ciclo antigo não é devolvida ao ciclo novo. pgTAP cobre: refund no mesmo ciclo; refund após virada de ciclo; refund repetido (idempotente).

### Edge Function (plano item 4)

8. **Lease × orçamento de tempo.** O orçamento total de tempo das tentativas de `callGemini` (incluindo backoff) mais o download do PDF cabe dentro da lease, com folga documentada; ou a lease é estendida/renovada de forma coerente (decisão do @data-engineer em conjunto com o @dev). Teste da Edge Function prova que, no pior caso simulado, a chamada termina (com sucesso ou falha recuperável) antes de a lease expirar, e que uma execução que ultrapassa o orçamento falha como `retryable_error` em vez de concluir sobre uma lease vencida. O cálculo (3 × 30 s + 2 s + 4 s ≈ 96 s > 90 s) é registrado na decisão.
9. **`maxOutputTokens` e leitura de todas as partes.** `callGemini` lê e concatena todas as partes de texto da resposta (hoje só `parts[0].text`, `index.ts:539`), e `maxOutputTokens` é ajustado a um valor justificado pelo tamanho do schema de saída. Resposta que o provedor sinaliza como encerrada por limite de tokens não é aceita como resultado completo: não leva o laudo ao estado de revisão e segue o fluxo de falha já existente (classificação recuperável ou terminal registrada em D6). Testes de unidade da Edge Function, com respostas simuladas do provedor, cobrem: resposta com várias partes, resposta com uma parte, resposta encerrada por limite de tokens.

### Revisão humana do resultado de IA (plano item 5)

10. **Estado "aguardando revisão".** Migration nova e tipos (`LaudoStatus` em `web/src/types/database.ts:30`, constraint de `laudos.status`) introduzem o estado de espera de revisão; `finalize_laudo_ia` passa a gravar esse estado em vez de `concluido` para resultado de IA. Resultado de IA no estado de revisão **não aparece** na evolução (`LabEvolutionTable.tsx`, `transform-laudo-data.ts`), nos gráficos nem no export (`api/lab/export/route.ts`), que continuam lendo só `concluido`. Testes de unidade provam a exclusão nos três pontos. O nome exato do estado (valor no banco) é decidido pelo @data-engineer e registrado.
11. **Revisão captura a unidade de cada analito.** Existe tela/rota de revisão em que o veterinário confere os valores lidos pela IA, informa ou confirma a **unidade de cada analito**, e confirma. A confirmação só é aceita para o autor autorizado da clínica do laudo (autorização por clínica no servidor) e leva o laudo a `concluido`; sem unidade para algum analito a confirmação é recusada com mensagem. A confirmação é idempotente (duas confirmações seguidas não duplicam efeito). A unidade segue a dependência condicional da Sprint 1 (seção "Dependências"): canônica se já definida, senão texto livre obrigatório. A migration não altera laudos que já estejam em `concluido` (não reclassifica; ver D7). Testes cobrem confirmação válida, analito sem unidade, usuário de outra clínica e confirmação repetida.

### RPC transacional (plano item 6)

12. **Gravação transacional e idempotente em `results-local` e no lançamento manual.** `results-local/route.ts` e `lab/pacientes/[petId]/exames-manuais/route.ts` passam a gravar por RPC transacional (laudo, resultado e `populate_exam_result_items`, se mantido, na mesma transação) com chave de idempotência enviada pelo cliente. Duplo clique ou reenvio com a mesma chave devolve o mesmo exame sem criar outro; falha no meio não deixa laudo parcial. A RPC não é executável por `anon`/`authenticated` diretamente se a rota já autoriza no servidor, ou valida membership dentro da função (decisão do @data-engineer, registrada). pgTAP cobre sucesso, reenvio com a mesma chave e falha no meio; teste de rota cobre duplo envio.

### Decisão sobre `exam_result_items` (plano item 7)

13. **Destino de `exam_result_items` decidido e registrado.** A decisão (fonte de verdade ou remoção) é registrada em ADR ou em seção de decisão desta story, com justificativa baseada em evidência (tabela escrita e nunca lida pelo app; custo de 25 linhas por laudo e 5 índices; achados do ADR-003 §49-51). Nesta sprint **é proibido** `DROP` de `exam_result_items` (e de qualquer tabela) sem confirmação explícita do dono registrada: nenhuma migration nova desta story contém `DROP TABLE` (verificável por busca textual nas migrations novas), e o merge não ocorre sem D4 registrada. Se a decisão for remoção, o passo destrutivo vira **passo opcional do runbook** (AC16), com backup/verificação prévia e rollback descritos; a story entrega apenas o que é não destrutivo (por exemplo, parar de escrever). Se a decisão for fonte de verdade, a story registra o que falta (RLS por `clinic_id`, leitura pelo app) como story seguinte, sem implementá-lo aqui.

### Testes comportamentais (plano item 8; critério de pronto)

14. **pgTAP comportamental de claim, retry, expiração e refund.** Novos arquivos em `supabase/tests/` com usuários e clínica sintéticos criados na transação do teste cobrem, no mínimo: claim novo; claim concorrente rejeitado; retentativa após `retryable_error` reaproveitando a reserva (AC1); nova tentativa após erro terminal (AC1); expiração de lease e recuperação (AC4, AC5); `retryable_error` expirado recuperado (AC4); isolamento de falha por claim (AC4); refund no mesmo ciclo e após virada de ciclo (AC7); `finalize` levando ao estado de revisão (AC10); reset de cota inicializado (AC6). O cabeçalho de `supabase/tests/laudo_transaction_test.sql` deixa de declarar os comportamentais como pendentes (sem editar a lógica estrutural existente além do cabeçalho). Nenhum dado real.

### Linha de base, migrations e runbook (critério de pronto do plano)

15. **Suíte pgTAP volta a ficar verde.** O teste `supabase/tests/pet_death_workflow_test.sql` é corrigido (defeito `role "PUBLIC" does not exist`, linha 74, achado de linha de base) sem enfraquecer a verificação que ele faz; depois da correção, `supabase db reset --local --no-seed` seguido de `supabase test db --local` passa em **todos** os arquivos, incluindo os novos do AC14.
16. **Migrations novas e runbook de aplicação em produção.** Todas as migrations novas estão em `supabase/migration-integrity.json`, nenhuma migration existente foi editada, `npm run check:migrations` passa e o replay das migrations do zero passa. Existe runbook em `docs/runbooks/` (por exemplo `iter-002-aplicacao-fluxo-laudo-ia.md`) escrito para o @devops com: pré-checagens somente leitura (reaproveitando o pacote `06`-`08`), ordem de aplicação (migrations, depois deploy da Edge Function `parse-laudo`, depois deploy do app/cron), verificação pós-aplicação somente leitura (inclui PROD-1, `ai_quota_reset_date` sem nulos, ausência de claims presos), rollback (incluindo o que **não** é reversível), e o passo opcional destrutivo do AC13, se houver. O runbook não contém credenciais nem PII e deixa explícito que a aplicação exige confirmação do dono.
17. **Segurança e privacidade transversais.** Nenhum log, evento de claim, resposta de cron, fixture ou relatório da story contém PII; toda função nova `SECURITY DEFINER` tem `search_path` fixo e `EXECUTE` revogado de `PUBLIC`/`anon`/`authenticated` quando destinada a `service_role`; o uso de service role nas rotas novas ocorre só depois da autorização no servidor. Os testes de contrato existentes (`web/tests/unit/sprint0-security-contracts.test.ts`) continuam passando e são ampliados para as funções novas.
18. **Gates verdes e QA.** `npm run lint`, `npm run typecheck`, `npm test`, `npm run check:migrations`, `npm run check:edge`, replay das migrations do zero e `supabase test db --local` passam; `@qa *qa-gate` registra veredito em QA Results.

## Definição de pronto

- AC1 a AC18 atendidos e evidenciados (saída dos gates, nomes dos testes) no Dev Agent Record.
- Teste de timeout seguido de nova tentativa termina em laudo em estado final correto e cota correta (AC2).
- Migrations novas no manifesto de integridade e `npm run check:migrations` verde (AC16).
- Runbook de aplicação em produção entregue em `docs/runbooks/` (AC16).
- Decisões técnicas registradas: D1 (AC1), D2 (AC8), D3 (AC10), D5 (AC12), D6 (AC9), D8 (AC5); D4 (AC13) registrada com a proposta e, se for remoção, com a confirmação do dono ou o passo marcado como opcional e pendente. D7 fica registrada como pendente do dono e não impede o Done.
- `@qa *qa-gate` com veredito PASS/CONCERNS/WAIVED; só então o @qa move o Status para `Done`.
- **A aplicação em produção NÃO faz parte do Done desta story.** O Done se alcança inteiramente em ambiente local/CI, sem credencial nem acesso a produção. A story pode ficar `Done` com produção inalterada. A aplicação é um trabalho posterior do @devops, pelo runbook do AC16 e só com confirmação explícita do dono. Depois dela, as evidências pós-aplicação entram em `docs/STATUS.md`, e só lá P0-3, P0-4, P0-5 e PROD-1 são marcados como encerrados. Esta story não marca esses itens como encerrados.

## Fora de escopo

- Aplicar qualquer migration, deploy de Edge Function ou configuração em produção.
- `DROP` de tabelas (inclui `exam_result_items`) sem confirmação explícita do dono.
- Isolamento Vet A × Vet B, policies de `storage.objects`, exigência de clínica ativa nas rotas, MFA e demais itens da Sprint 3.
- Qualquer alteração de valores de referência clínica ou de parser (Sprint 1).
- Trocar de provedor de IA ou mudar o modelo.
- Reclassificar, ocultar ou mandar para revisão os laudos `concluido` por IA já existentes em produção (hoje 1 laudo `concluido`, STATUS P-05). Eles continuam visíveis na evolução. O que fazer com eles é decisão pendente do dono (D7), não bloqueante; qualquer ação vira story própria.
- `pg_cron` em produção (a agenda é por cron do Vercel, conforme plano).
- Cobrança, planos pagos ou mudança do limite de cota (`ai_quota_limit`).

## Decisões

| # | Decisão | Quem decide | Onde registrar | Bloqueia |
|---|---|---|---|---|
| D1 | Mecanismo de idempotência: chave estável por laudo **ou** reaproveitamento do claim `retryable_error` (dois comportamentos obrigatórios no AC1) | @data-engineer (db-sage) | Seção de decisão ou ADR | Início da implementação do AC1 |
| D2 | Lease × orçamento: reduzir tentativas/timeouts, estender ou renovar a lease | @data-engineer + @dev | Seção de decisão | AC8 |
| D3 | Nome do estado de revisão e transições | @data-engineer | Seção de decisão | AC10, AC11 |
| D4 | Destino de `exam_result_items` (fonte de verdade ou remoção) | @architect propõe, dono confirma qualquer remoção | ADR ou seção de decisão | AC13; remoção física só com confirmação do dono |
| D5 | Autorização da RPC transacional (servidor ou dentro da função) | @data-engineer | Seção de decisão | AC12 |
| D6 | Resposta encerrada por limite de tokens: falha recuperável ou terminal, e o valor de `maxOutputTokens` | @dev | Seção de decisão | AC9 |
| D7 | Laudos de IA já `concluido` em produção antes desta story: manter como estão, ou reclassificar/revisar em story futura | **Dono** | `docs/STATUS.md` §4 (pendentes do dono) | **Não bloqueia** (fora de escopo; ver "Fora de escopo") |
| D8 | Limite de inatividade para devolver laudo `processando` sem claim | @data-engineer | Seção de decisão | AC5 |

## Tasks / Subtasks

### @data-engineer (squad db-sage)
- [ ] Registrar as decisões D1, D2, D3, D5 e D8 (AC1, AC8, AC10, AC12, AC5)
- [ ] Migration: idempotência/reaproveitamento de claim após falha recuperável e nova tentativa após erro terminal (AC1)
- [ ] Migration: `recover_expired_laudo_claims` cobrindo `retryable_error`, isolamento por claim, contagem de falhas e laudo preso sem claim (AC4, AC5)
- [ ] Migration: inicialização e backfill de `ai_quota_reset_date`; ciclo registrado no claim e refund por ciclo (AC6, AC7)
- [ ] Migration: estado de revisão em `laudos.status` e `finalize_laudo_ia` gravando esse estado; confirmação da revisão (AC10, AC11)
- [ ] Migration: RPC transacional idempotente para `results-local` e lançamento manual (AC12)
- [ ] Registrar cada migration em `supabase/migration-integrity.json`; `npm run check:migrations` verde (AC16)
- [ ] pgTAP comportamental de claim, retry, expiração e refund (AC14)
- [ ] Corrigir `supabase/tests/pet_death_workflow_test.sql:74` (achado de linha de base) e confirmar a suíte inteira verde (AC15)
- [ ] Replay das migrations do zero e `supabase test db --local` (AC15, AC18)
- [ ] Redigir o runbook de aplicação em produção para o @devops (AC16)

### @architect
- [ ] Propor e registrar D4 (destino de `exam_result_items`) com justificativa; se for remoção, apenas descrever o passo opcional do runbook (AC13)

### @dev
- [ ] Registrar a decisão D6 (AC9)
- [ ] `parse-laudo`: chave de idempotência/retentativa conforme D1; orçamento de tempo × lease (D2); leitura de todas as partes, `maxOutputTokens` e rejeição de resposta encerrada por limite de tokens (AC1, AC2, AC8, AC9)
- [ ] Teste da Edge Function: timeout seguido de nova tentativa (AC2); multi-parte, uma parte e truncada (AC9); orçamento de tempo (AC8)
- [ ] Rota cron `web/src/app/api/cron/...` com `CRON_SECRET`, agendamento em `web/vercel.json` e testes de segredo (AC3)
- [ ] Tipos e UI: novo estado em `LaudoStatus`, exclusão em `LabEvolutionTable.tsx`, `transform-laudo-data.ts`, gráficos e `api/lab/export/route.ts`, com testes (AC10)
- [ ] Tela/rota de revisão com unidade por analito e confirmação idempotente com autorização por clínica (AC11)
- [ ] `results-local` e `exames-manuais` usando a RPC transacional com chave de idempotência; teste de duplo envio (AC12)
- [ ] Parar de escrever em `exam_result_items`, **somente se** D4 e o dono assim decidirem (AC13)
- [ ] Ampliar `web/tests/unit/sprint0-security-contracts.test.ts` para as funções novas (AC17)
- [ ] `npm run lint`, `typecheck`, `test`, `check:edge` (AC18)

### @qa
- [ ] Executar todos os gates do AC18 e conferir AC1 a AC17 com evidência
- [ ] Revisar o runbook (ordem, somente leitura nas checagens, rollback, passo opcional destrutivo) e a ausência de PII
- [ ] `*qa-gate` e registrar veredito em QA Results

### @devops
- [ ] Após o gate: commit/push/PR conforme autoridade exclusiva
- [ ] Aplicar em produção **somente** pelo runbook, com confirmação explícita do dono (fora do Done desta story)

### Dono (humano)
- [ ] Confirmar a decisão D4 e autorizar, se for o caso, qualquer remoção destrutiva
- [ ] Decidir D7 (laudos de IA já `concluido` em produção), sem prazo nesta story
- [ ] Autorizar a janela de aplicação em produção e colar as evidências pós-aplicação em `docs/STATUS.md`

## Riscos

- **Chave fixa por laudo vs erro terminal:** a `UNIQUE (clinic_id, actor_user_id, idempotency_key)` devolve `terminal` para sempre com chave fixa; a alternativa de reaproveitar o claim `retryable_error` pode reabrir claims antigos indevidamente. Mitigação: AC1 exige os dois comportamentos e pgTAP prova ambos.
- **Migration em tabela/função crítica de cota:** backfill ou novo refund por ciclo errado pode dar cota a mais ou a menos. Mitigação: backfill idempotente, pgTAP de ciclo, pré e pós-checagens somente leitura no runbook.
- **Mudança de estado de laudo quebra telas:** novo valor em `laudos.status` pode ser tratado como erro por código que só conhece os cinco estados atuais. Mitigação: AC10 exige testes de exclusão e atualização de tipos e dos mapas de rótulo (`page.tsx:79`, `laudos/page.tsx:26`).
- **Laudos de IA já concluídos em produção** continuam visíveis na evolução sem revisão (não reclassificados). Risco aceito e registrado em Fora de escopo; o dono decide depois (D7).
- **Lease estendida ou renovada** pode manter reservas presas por mais tempo; **lease curta** pode duplicar chamadas ao provedor. Mitigação: D2 e teste de pior caso (AC8).
- **Cron do Vercel** tem granularidade e limite de plano; falha de agenda reintroduz P0-4. Mitigação: rota com contagem observável e verificação pós-aplicação no runbook.
- **Aplicação em produção mal ordenada** (função nova antes da migration, ou migration sem deploy da Edge Function). Mitigação: ordem explícita e rollback no runbook.
- **`exam_result_items` com RLS por papel global** (ADR-003): decidir "fonte de verdade" sem corrigir a tenancy herda o problema. Mitigação: AC13 exige registrar o que falta.
- **Defeito de linha de base** no pgTAP de óbito pode mascarar regressões se não for corrigido (AC15).

## Complexidade

L (5-7 dias de agente), por envolver migrations em funções críticas de cota, Edge Function, UI de revisão, RPC transacional e runbook de produção. Valor de negócio: elimina o travamento de laudo e a perda de cota (P0-3, P0-4, P0-5, PROD-1) e impede dado clínico lido por máquina de entrar na evolução sem conferência. Meta do plano: Backend 60 → 75.

## Dev Agent Record

_(vazio: preenchido pelo @data-engineer e @dev durante a implementação)_

## File List

_(vazia: mantida pelo @data-engineer e @dev)_

## QA Results

_(vazio: preenchido pelo @qa)_

## Change Log

| Data | Versão | Descrição | Autor |
|------|--------|-----------|-------|
| 2026-12-01 | 0.1 | Story criada em Draft a partir da Sprint 2 do plano de iteração | @sm (River) |
| 2026-12-01 | 0.2.0 | Validação @po: AC2 alinhado ao critério de pronto do plano (revisão → `concluido`); AC9 mantido e delimitado (D6); AC5 com D8; AC11 com a dependência condicional da Sprint 1; AC13 verificável (sem `DROP TABLE` nas migrations novas); D7 (laudos já concluídos) como decisão pendente do dono, não bloqueante; Definição de pronto sem aplicação em produção; quality gate explícito | @po (Pax) |
| 2026-12-01 | 0.2.1 | Validated GO (9/10) — Status: Draft → Ready | @po (Pax) |
