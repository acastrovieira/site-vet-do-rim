# Plano de iteração — Vet do Rim (dezembro/2026)

- **Origem:** `docs/relatorios/auditoria-geral-2026-12-01.md` (nota total 61/100).
- **Decisão do dono (2026-12-01):** a evolução acontece só neste repositório. `vet-do-rim-analise-laboratorial` é legado.
- **Fluxo de cada sprint (AIOX):** `@sm *draft` → `@po *validate-story-draft` → `@dev *develop` → `@qa *qa-gate` → `@devops *push`.
- **Gate de saída comum:** `npm run lint`, `npm run typecheck`, `npm test` verdes; story com checklist e File List atualizados; mapa regenerado (`graphify update .`).
- **Metas de nota são estimativas**, reavaliadas ao fim de cada sprint.

## Como usar

Cada sprint tem um **comando**: cole o texto numa sessão nova do Claude Code neste repositório, com o modelo indicado. Uma sprint por sessão mantém o contexto pequeno e o custo baixo. Comece cada sessão pelo mapa (`graphify explain "<nó>"`, `graphify affected "<nó>"`) em vez de ler arquivos inteiros.

Escolha de modelo: **Fable/Opus** para banco, segurança e lógica clínica (erro custa caro); **Sonnet** para implementação guiada por story; **Haiku** para tarefas mecânicas de documentação.

## Visão geral

| Sprint | Objetivo | Modelo | Agentes e squads | Depende de | Esforço |
|---|---|---|---|---|---|
| 0 | Verdade de produção e base documental | Opus | `@devops`, `@data-engineer`, `@architect`, squad `cyber-chief` | — | 1–2 dias |
| 1 | Integridade do dado clínico | Fable/Opus | `@dev`, `@qa`, `@analyst` | decisões clínicas 1–2 | 2–3 dias |
| 2 | Fluxo de laudo por IA | Fable/Opus | `@data-engineer`, `@dev`, `@qa`, squad `db-sage` | Sprint 0 | 4–5 dias |
| 3 | Blindagem e isolamento | Fable/Opus | squad `cyber-chief`, `@data-engineer`, `@dev`, `@qa` | Sprint 0 | 4–5 dias |
| 4 | Testes e CI de verdade | Sonnet | `@qa`, `@dev`, `@devops`, `@architect` | Sprints 1–2 | 4–5 dias |
| 5 | Acessibilidade e UX | Sonnet | `@ux-design-expert`, `@dev`, `@qa`, squad `design-chief` | — | 3–4 dias |
| 6 | Limpeza e design system | Sonnet | squad `design-system` (Brad Frost), `@dev`, `@architect` | Sprints 4–5 | 5–7 dias |
| 7 | LGPD e operação | Opus | squad `legal-chief`, `@data-engineer`, `@devops`, `@dev` | Sprints 0, 3 | 5–7 dias |
| 8 | Produto | Fable/Opus | `@pm`, `@po`, `@sm`, `@analyst`, `@dev`, `@qa` | homologação clínica | a planejar |

Sprints 1 e 5 podem rodar em paralelo com a 0. A 2 e a 3 só depois da 0, porque alteram o banco.

---

## Sprint 0 — Verdade de produção e base documental

**Objetivo:** saber exatamente o que está no ar e ter uma única fonte de estado.

**Escopo**
1. Conferência de produção, somente leitura (você roda no SQL Editor do Supabase e no painel da Vercel; o agente prepara as consultas e interpreta o resultado):
   - migrations aplicadas × as 31 do repositório, em especial `20261118120000` e `20261119120000`;
   - policies, grants, funções SECURITY DEFINER e policies de `storage.objects` (reaproveitar `web/scripts/staging-audit/sql/01` a `05`);
   - `ai_quota_reset_date` nulo em `profiles`; laudos presos em `processando`; claims em `retryable_error`;
   - quem é `clinic_admin` e quantas clínicas existem.
2. Conferência do legado `vet-do-rim-analise-laboratorial`:
   - a Vercel ainda publica esse projeto? Algum domínio (`vetdorim.com.br/lab_evolution`) aponta para ele?
   - ele usa o mesmo projeto Supabase deste site (o `.env.example` de lá cita o ref `ycclyzoslirpnnwgzrqx`)?
   - a Edge Function `drive-manager` está publicada? Se estiver, remover.
   - decisão: arquivar o repositório no GitHub.
3. `docs/STATUS.md` único (estado de produção, migrations aplicadas, pendências) e `docs/README.md` reescrito como índice.
4. Arquivar em `docs/_archive/` os documentos obsoletos listados na auditoria; corrigir ADR-001 e ADR-004.
5. `CLAUDE.md` de produto enxuto (mapa, comandos, invariantes, como usar o graphify).
6. Arquivar `supabase/migrations_staged/*.staged` e `tests_staged` com aviso "SUPERSEDED".

**Critério de pronto:** `STATUS.md` com evidência colada de cada consulta; destino do legado decidido; nenhum documento ativo contradiz outro.

**Meta:** Documentação 44 → 70; Segurança sem itens "não verificado" de produção.

**Comando**
```text
@aiox-master Execute a Sprint 0 de docs/plano-iteracao-2026-12.md (verdade de produção e base documental). Abra a story com @sm, valide com @po. Use @data-engineer e o squad cyber-chief para montar um pacote de consultas SQL somente leitura a partir de web/scripts/staging-audit/sql; eu rodo no SQL Editor e colo o resultado. Não aplique nenhuma migration nem altere produção. Depois @architect escreve docs/STATUS.md, arquiva os docs obsoletos e enxuga o CLAUDE.md. Termine com @qa *qa-gate e entregue para @devops.
```

## Sprint 1 — Integridade do dado clínico

**Objetivo:** nenhum valor clínico errado entra ou é exibido em silêncio.

**Escopo**
1. Parser local: aceitar "até" na faixa de referência (`web/src/lib/lab/local-extraction/text-parser.ts:127`), com teste de regressão.
2. Número pt-BR único: `ManualExamForm` e `lab-free/reference-status.ts` passam a usar `parseLocalNumber`; casos ambíguos são rejeitados com mensagem; enviar o texto digitado como `valueText`.
3. Lançamento manual: bloquear data de coleta futura; unidade de hemácias canônica (`×10⁶/µL`); aceitar 3 casas decimais.
4. Δ creatinina na IRA: alinhar código, texto e teste à decisão clínica (`>` ou `≥` 0,3).
5. Fonte única de faixas de referência (hoje divergem entre SQL e `reference-values.ts`), com a faixa aprovada pelo veterinário.
6. PDF da planilha gratuita: unidade por exame, não a primeira encontrada.
7. Export: ordenar do mais recente e avisar quando truncar.

**Decisões suas antes de começar:** faixas de ureia/creatinina por espécie; critério do Δ creatinina.

**Critério de pronto:** cada bug tem um teste que falha antes e passa depois; golden cases assinados para os itens 4 e 5.

**Meta:** Funcionalidade 58 → 70.

**Comando**
```text
@sm *draft Sprint 1 de docs/plano-iteracao-2026-12.md (integridade do dado clínico). Depois @po *validate-story-draft e @dev *develop em modo interativo, com TDD: primeiro o teste que reproduz cada bug, depois a correção. Não altere nenhum valor de referência clínico sem a decisão registrada na story. @analyst documenta a fonte de cada faixa. Feche com @qa *qa-gate.
```

## Sprint 2 — Fluxo de laudo por IA

**Objetivo:** falha do provedor não trava o laudo nem consome cota; resultado da IA só entra na evolução após revisão.

**Escopo**
1. Chave de idempotência estável por laudo (hoje aleatória em `supabase/functions/parse-laudo/index.ts:812`) ou reaproveitamento do claim `retryable_error`.
2. Agendar `recover_expired_laudo_claims` (rota cron com `CRON_SECRET`), incluindo `retryable_error` e isolando a falha por claim.
3. Cota: inicializar `ai_quota_reset_date`, backfill dos perfis, e contabilizar por claim e ciclo.
4. Lease × orçamento de tempo das tentativas da IA; `maxOutputTokens` e leitura de todas as partes da resposta.
5. Estado "aguardando revisão" para resultado de IA, com captura de unidade.
6. RPC transacional com idempotência para `results-local` e lançamento manual (evita exame duplicado por duplo clique).
7. Decidir o destino de `exam_result_items` (fonte de verdade ou remoção).
8. Teste comportamental pgTAP de claim, retry, expiração e refund.
9. Destravar o laudo preso em `processando` sem claim (PROD-1, `docs/STATUS.md` §3.1) com runbook, e cobrir esse caso na recuperação.
10. Backfill de `ai_quota_reset_date` nos 10 perfis de produção (P0-5 confirmado em P-04).

**Critério de pronto:** teste que simula timeout seguido de nova tentativa termina em laudo concluído e cota correta; migrations novas no manifesto de integridade; runbook de aplicação em produção.

**Meta:** Backend 60 → 75.

**Comando**
```text
@sm *draft Sprint 2 de docs/plano-iteracao-2026-12.md (fluxo de laudo por IA). Depois @po *validate-story-draft. @data-engineer com o squad db-sage desenha as migrations (append-only, com manifesto em supabase/migration-integrity.json) e os testes pgTAP comportamentais; @dev ajusta a Edge Function parse-laudo e as rotas. Nada é aplicado em produção: entregue o runbook para @devops. Feche com @qa *qa-gate.
```

## Sprint 3 — Blindagem e isolamento

**Objetivo:** isolamento entre clínicas provado por teste e superfícies de ataque fechadas.

**Escopo**
1. Teste negativo Vet A × Vet B em `supabase/tests/`, com usuários reais na transação do pgTAP.
2. Migration que aborta se houver policy fora da lista aprovada em `storage.objects`; trigger "clínica ativa exige admin".
3. Fechar escrita direta via Data API em `tutores`, `pets`, `triagens`, `follow_ups`, `colaboradores` (RPC) ou adicionar `CHECK` de tamanho e rate limit em trigger.
4. Exigir clínica ativa em todas as rotas clínicas (403 `CLINIC_REQUIRED`).
5. Autenticação, **sem MFA** (decisão do dono, 2026-12-01): manter a confirmação de e-mail e melhorar sua configuração (redirect URLs, expiração do link, templates, SMTP próprio, limites de envio), requisitos de senha, proteção contra senha vazada e captcha no cadastro e login.
6. Link de e-mail: página intermediária com POST no lugar do consumo por GET.
7. Rate limit distribuído e alerta real (log drain); Edge Function falha fechada sem rate limit.
8. CSP com nonce e host exato do Supabase; uma única fonte de headers.
9. Tirar a service-role key do workflow de keep-alive.
10. Achados da conferência de produção (`docs/STATUS.md` §3.1): promover o dono a `clinic_admin` (PROD-2); remover `public.subscriptions` e `public.current_user_is_admin()` do app legado após checar dependências (PROD-3); remover o bucket público vazio `assets` (PROD-4); excluir o projeto `vet-do-rim-analise-laboratorial` na Vercel (V-02). Tudo com runbook, executado pelo dono.

**Critério de pronto:** teste negativo roda no CI; advisors de segurança sem warning; itens verificados também no painel de produção.

**Meta:** Segurança 78 → 90.

**Comando**
```text
@sm *draft Sprint 3 de docs/plano-iteracao-2026-12.md (blindagem e isolamento). Depois @po *validate-story-draft. Use o squad cyber-chief para o desenho e a revisão adversarial, @data-engineer para migrations e pgTAP, @dev para rotas, proxy e CSP. Autorizado: testes defensivos no ambiente local e de CI deste projeto. Nada em produção sem runbook entregue ao @devops. Feche com @qa *qa-gate incluindo security scan.
```

## Sprint 4 — Testes e CI de verdade

**Objetivo:** testes que medem comportamento e um caminho de deploy com rede de proteção.

**Escopo**
1. Script `test` por glob, com cobertura e piso mínimo; lint também em `scripts/` e `tests/`.
2. Testes que executam os handlers das rotas de API; separar os testes textuais num arquivo de "guardrails".
3. Extrair os motores de dieta, fluidoterapia e eletrólitos para funções puras com testes (continuam contidos).
4. `supabase gen types` no CI com `git diff --exit-code`; eliminar os casts `as unknown`.
5. Workflow único com build reaproveitado; lista única de E2E; E2E autenticado no CI com projeto de teste.
6. Staging (projeto ou branching do Supabase), `main` protegida com checks obrigatórios e PR.
7. Deploy automatizado da Edge Function; checagem de drift de schema produção × repositório.

**Critério de pronto:** cobertura medida e publicada no CI; PR com checks obrigatórios funcionando; drift de tipos quebra o build.

**Meta:** Testes 50 → 75; DevOps 50 → 75; Arquitetura 66 → 72.

**Comando**
```text
@sm *draft Sprint 4 de docs/plano-iteracao-2026-12.md (testes e CI). Depois @po *validate-story-draft. @qa define a estratégia de testes e o piso de cobertura; @dev converte os testes de rota para execução real e extrai os motores clínicos sem mudar comportamento; @devops unifica os workflows, configura staging, proteção da main e geração de tipos. Feche com @qa *qa-gate.
```

## Sprint 5 — Acessibilidade e UX

**Objetivo:** WCAG 2.1 AA nos fluxos principais e funil coerente.

**Escopo**
1. Tokens de contraste (`--text-muted`, dourado como texto no tema claro, `.text-gradient-brand` no escuro, badges).
2. Componente `Field` único (label, hint, erro, `aria-invalid`, `aria-describedby`, foco no primeiro erro) aplicado às calculadoras e formulários do lab.
3. Estadiamento IRIS: nomes acessíveis, `aria-pressed`, `aria-live` sempre montado.
4. Tabela evolutiva do lab com `scope` e rolagem por teclado; alternativa textual para os gráficos.
5. Toasts de erro persistentes; `app/lab/error.tsx`; remover atrasos artificiais e `window.confirm`.
6. Funil do LeadGate alinhado à política de papéis; remover a flag morta; unificar as duas telas de IRIS.
7. axe no E2E.

**Decisão sua antes de começar:** o resultado dos estágios 2–4 fica aberto com aviso ou exige conta profissional? **Decidida em 2026-12-02: aberto com aviso.**

**Meta:** Frontend 61 → 78.

**Comando**
```text
@sm *draft Sprint 5 de docs/plano-iteracao-2026-12.md (acessibilidade e UX). Depois @po *validate-story-draft. @ux-design-expert com o squad design-chief especifica tokens de contraste e o componente Field; @dev implementa; @qa adiciona axe ao Playwright e valida teclado e leitor de tela. Feche com @qa *qa-gate.
```

## Sprint 6 — Limpeza e design system

**Objetivo:** menos código e consistência visual sustentável.

**Escopo**
1. Remover componentes mortos (4 de UI) e mover as 3 calculadoras contidas para trás de feature flag ou branch.
2. `jspdf` com import dinâmico; `MotionConfig` local; logo otimizado.
3. Quebrar `app/page.tsx` (963 linhas), `parse-laudo/index.ts` (1.056) e `api/lab/export/route.ts` (444).
4. Variáveis semânticas e tema escuro nativo, eliminando hex literais, `style` inline e `!important`; alinhar a paleta ao manual de marca.
5. Tabela evolutiva base compartilhada entre `lab` e `lab-free`.
6. Tirar os ~45 MB de logos originais do repositório; mover scripts de design.
7. Reduzir a pegada do framework de agentes a uma IDE-alvo.

**Meta:** Frontend 78 → 85; Arquitetura 72 → 80.

**Comando**
```text
@sm *draft Sprint 6 de docs/plano-iteracao-2026-12.md (limpeza e design system). Depois @po *validate-story-draft. Use o squad design-system (Brad Frost) para auditoria de padrões, consolidação e extração de tokens; @architect define os cortes dos arquivos grandes; @dev refatora sem mudar comportamento, com graphify affected antes de cada remoção. Feche com @qa *qa-gate.
```

## Sprint 7 — LGPD e operação

**Objetivo:** operar com dados reais de forma defensável.

**Escopo**
1. Política de retenção aprovada (ADR-003) e purge auditado; limpeza de reservas pendentes e objetos órfãos.
2. Fluxo de eliminação/anonimização do titular; revisão das FKs `RESTRICT`.
3. Avaliar cifrar ou hashear CPF; minimizar o que vai ao provedor de IA.
4. Correção e exclusão de exame concluído com trilha de auditoria.
5. Backup e restore testados, com RPO/RTO. No plano Free do Supabase o painel não oferece backup ao dono (S-05): backup lógico agendado (`pg_dump` via GitHub Actions para armazenamento cifrado) até eventual mudança de plano; runbook único de deploy e rollback.
6. Alertas reais e error tracking; cron consolidado em um orquestrador.

**Decisão sua antes de começar:** prazos de retenção; revisão jurídica da política de privacidade e dos contratos com operadores.

**Meta:** Segurança 90 → 93; Backend 75 → 82; DevOps 75 → 85.

**Comando**
```text
@sm *draft Sprint 7 de docs/plano-iteracao-2026-12.md (LGPD e operação). Depois @po *validate-story-draft. O squad legal-chief levanta os requisitos de LGPD e revisa a política de privacidade; @data-engineer desenha retenção, anonimização e auditoria; @devops monta backup, restore e alertas; @dev implementa as rotas. Feche com @qa *qa-gate.
```

## Sprint 8 — Produto

**Objetivo:** fechar o que o PRD promete. Planejar em detalhe só depois da Sprint 4.

**Candidatos**
- Homologação clínica de fluidoterapia, reposição eletrolítica e dieta renal (decisões P1–P5 e termo assinado).
- SDMA, UPC e gráficos longitudinais no `/lab`; estadiamento IRIS a partir do histórico.
- Gestão de clínica e membros; auto-cadastro de veterinário auditável.
- Portal do tutor.
- Vindos do legado, se você quiser: foto do laudo pela câmera, exames de imagem, app para celular, integração com Google Drive.

**Comando**
```text
@pm *create-epic a partir da Sprint 8 de docs/plano-iteracao-2026-12.md e do PRD em docs/prd/VETDORIM_PRD_ECOSYSTEM.md. Atualize o PRD ao estado real, priorize os candidatos comigo e gere as stories com @sm.
```

---

## Decisões pendentes do dono

| # | Decisão | Bloqueia |
|---|---|---|
| 1 | Faixas de referência de ureia e creatinina por espécie | Sprint 1 |
| 2 | Δ creatinina na IRA: `>` 0,3 ou `≥` 0,3 | Sprint 1 |
| 3 | ~~Resultado dos estágios IRIS 2–4: aberto com aviso ou só com conta profissional~~ — **decidida em 2026-12-02: aberto com aviso** (ver `STATUS.md` §4) | ~~Sprint 5~~ |
| 4 | Prazos de retenção de laudos e cadastros | Sprint 7 |
| 5 | Quais funções do legado valem trazer | Sprint 8 |
| 6 | Arquivar o repositório `vet-do-rim-analise-laboratorial` | Sprint 0 |
