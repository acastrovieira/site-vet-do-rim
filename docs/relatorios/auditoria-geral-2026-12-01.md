# Auditoria geral — Vet do Rim (2026-12-01)

- **Base auditada:** `main` em `6af9705`.
- **Método:** mapa de código com graphify (AST local) + cinco auditorias especializadas somente leitura (segurança, backend/dados, frontend/UX, funcional/QA, arquitetura/docs/DevOps) + gates executados.
- **Limite:** nada foi verificado em produção (Supabase, Vercel, painel de Auth). O que depende disso está marcado como "não verificado".
- **Status dos achados:** "reproduzido" = executei e vi o resultado; "confirmado" = lido no código; "plausível" = depende de ambiente.

## 1. Notas

| Dimensão | Nota | Peso | Resumo |
|---|---:|---:|---|
| Segurança | 78 | 20% | Código bem defendido, nenhum crítico confirmado. Risco maior: blindagem de 18/11 sem evidência de aplicação em produção. |
| Arquitetura | 66 | 8% | Sem ciclos nem violação de camada; regra de negócio espalhada e arquivos de 500–1.000 linhas. |
| Frontend / UX / acessibilidade | 61 | 15% | Boa base server/client e de foco; contraste reprovado, erros de formulário não associados, design system fragmentado. |
| Backend / dados | 60 | 15% | Modelagem e CI sólidos; fluxo de laudo por IA trava após falha e a cota não renova. |
| Funcionalidade | 58 | 20% | Núcleo do `/lab` funciona; dois bugs silenciosos de dados clínicos; portal e multi-clínica pela metade. |
| DevOps / governança | 50 | 6% | CI forte, mas sem staging, sem rollback exercitado e quase sem PRs. |
| Testes / QA | 50 | 10% | 198 testes passam, porém ~36% só leem código como texto; cobertura não é medida. |
| Documentação | 44 | 6% | 55 arquivos, cerca de 15 ainda válidos; documentos se contradizem sobre o estado do projeto. |
| **Total ponderado** | **61** | 100% | |

Os pesos são uma escolha minha (produto clínico com dados pessoais: funcionalidade e segurança pesam mais). Com pesos iguais a média é 58.

Gates executados nesta auditoria: `npm run lint` OK, `npm run typecheck` OK, `npm test` 198/198 OK. Build e E2E não foram executados.

## 2. Mapa do código (graphify)

- 293 arquivos de código → **2.001 nós, 4.962 arestas, 113 comunidades**. Nenhuma dependência circular.
- Hubs do app: `recordSecurityEvent()` (43 arestas), `privateApiJson()` (40), `public.pets` (39), `ApiValidationError` (38), `isUuid()` (38), `authorizeClinicAccess()` (28), `public.profiles` (28). Mudança nesses pontos tem o maior raio de impacto.
- Benchmark do próprio graphify: consulta média de ~1.600 tokens contra ~133.400 lendo o corpus inteiro.
- Não incluído: documentação (a extração semântica exige chave de LLM) e nomes das comunidades (idem).

Como regenerar e consultar (a pasta `graphify-out/` é ignorada pelo git, por decisão anterior do projeto):

```bash
uv tool install "graphifyy[sql]"
graphify extract . --code-only
graphify cluster-only . --no-label
graphify explain "authorizeClinicAccess()"
graphify affected "public.pets"
graphify path "LaudoUploader()" "public.laudos_pdf"
```

Visualizações geradas: `graphify-out/graph.html` (grafo interativo), `GRAPH_TREE.html` (árvore), `site-vet-do-rim-callflow.html` (fluxos), `GRAPH_REPORT.md`.

## 3. Achados prioritários

### P0 — corrigir antes de qualquer outra coisa

| # | Achado | Evidência | Status |
|---|---|---|---|
| P0-1 | Faixa de referência escrita com "até" vira valor do paciente. `Ureia 21 até 60 mg/dL 85` → valor 21, referência 60–85, item pré-selecionado. Com "a" no lugar de "até" sai correto (85, 21–60). | `web/src/lib/lab/local-extraction/text-parser.ts:127` (regex aceita `ate`, não `até`) | Reproduzido |
| P0-2 | Lançamento manual lê milhar pt-BR como decimal: `12.500` leucócitos é salvo como 12,5. Mesmo defeito na planilha gratuita. | `web/src/components/lab/ManualExamForm.tsx:112-118,217`; `web/src/lib/lab-free/reference-status.ts:12-16` | Confirmado |
| P0-3 | Laudo por IA trava para sempre após falha recuperável (timeout, 429, 5xx) e prende 1 unidade de cota: a chave de idempotência é aleatória por requisição e o reaproveitamento só ocorre pela mesma chave. | `supabase/functions/parse-laudo/index.ts:812`; `supabase/migrations/20261118120000_security_audit_total_hardening.sql:1322-1330` | Confirmado |
| P0-4 | A função que recupera laudos presos (`recover_expired_laudo_claims`) não é chamada por nada (rota, cron, workflow, pg_cron). | `supabase/migrations/20260830000000_…sql:682-747` | Confirmado |
| P0-5 | Cota "mensal" de IA nunca renova: `ai_quota_reset_date` nasce nulo e o reset só dispara se não for nulo. | `20260531000050_ai_usage_limits.sql:5`; `20261118120000…sql:1348` | Confirmado no código; dado de produção não verificado |
| P0-6 | Não há evidência de que as migrations `20261118120000` (blindagem) e `20261119120000` (óbito) foram aplicadas em produção; a reconciliação atesta até `20261104000000`. O código em `main` já chama `record_pet_death`. | `docs/relatorios/auditoria-cybersecurity-blindagem-2026-11-18.md:83-97`; `web/src/app/api/pets/[id]/obito/route.ts:127` | Plausível — exige checagem em produção |

### P1 — alto

- **Referências clínicas divergentes entre banco e UI.** O SQL grava `status_ref` com cão ureia 15–40 / creatinina 0,5–1,5 e gato 20–50 / 0,8–2,4 (`20260830000000…sql:943-944`); a UI usa 21–60 / 0,5–1,8 e 42–64 / 0,8–1,8 (`web/src/lib/lab/reference-values.ts:68-69,108-109`). Qual é a correta é decisão clínica.
- **Resultado da IA entra na evolução como "concluído" sem revisão humana e sem unidade** (o fluxo local exige revisão). Plausível.
- **`exam_result_items` é escrita e nunca lida** pelo app (25 linhas por laudo, 5 índices).
- **Isolamento entre clínicas sem teste comportamental no CI.** O único teste Vet A × Vet B está em `supabase/tests_staged/`, preso a uma migration `.staged` já superada e perigosa de promover.
- **Validação e rate limit só existem nas rotas Next.** `authenticated` tem INSERT/UPDATE direto via Data API em `tutores`, `pets`, `triagens`, `follow_ups`, `colaboradores`, sem limite de tamanho.
- **Reset de cota × refund inconsistentes** (`quota_state_inconsistent` possível).
- **Gravações em várias etapas sem transação**; duplo clique no lançamento manual cria dois exames.
- **Histórico de migrations reescrito (7 transições) e produção não atestada.**
- **Contraste reprovado (calculado):** `--text-muted` #7A9BC8 = 2,69:1; dourado #C8A97A como texto no tema claro = 2,10:1. Título "Laboratorial" quase invisível no tema escuro da planilha.
- **Estadiamento IRIS com inputs sem nome acessível;** erros de formulário não associados aos campos nas calculadoras e formulários do lab.
- **Funil do LeadGate contraditório:** esconde conduta dos estágios 2–4 e manda para um cadastro que só aceita tutor; `/ferramentas/estadiamento-iris` mostra o mesmo conteúdo sem gate; a flag `vetdorim_leads_unlocked` nunca é gravada.
- **Sem staging, sem rollback/backup exercitado, quase sem PRs** (1 merge em 51 commits); pendente desde a auditoria de 2026-07-16.
- **Sem fonte única do estado do projeto:** `docs/README.md` diz NO-GO de julho; `AUDIT-001` diz Completed; o change log registra deploy em novembro.

### P2 — médio (resumo)

- Segurança: rate limit por IP e telemetria só em memória por instância; MFA desligado, senha mínima de 8 sem requisitos, confirmação de e-mail desligada no `config.toml`; login-CSRF por `token_hash` via GET; CSP com `'unsafe-inline'` e `*.supabase.co`; LGPD sem retenção/exclusão, CPF em claro, PDF integral enviado ao provedor de IA; service-role key no GitHub só para keep-alive.
- Backend: lease de 90 s menor que o pior caso de tentativas da IA; tipos do banco escritos à mão em dois arquivos e divergentes; export trunca nos 200 laudos mais antigos; reservas pendentes e objetos órfãos sem limpeza; FKs `RESTRICT` bloqueiam exclusão de conta; dois modelos de autorização (`profiles.role` × membership).
- Funcional: critério Δ creatinina — código exige > 0,3, UI promete ≥ 0,3 (`aki-grading.ts:46`, `IRACalculator.tsx:33`); data de coleta futura aceita; unidade padrão de hemácias não canônica; valores com 3 decimais rejeitados; sem como corrigir/excluir exame concluído; PDF da planilha mistura unidades.
- Frontend: ~1.570 linhas de calculadoras mortas (Dieta, Fluido, Reposição) e 4 componentes sem uso; `Field` redefinido 6 vezes; jspdf com import estático; toasts de erro somem em 6 s; sem `error.tsx` no `/lab`; tema escuro inconsistente; 247 cores hex literais.
- Testes: lista manual de arquivos no script `test`; nenhuma rota de API executada em teste; dieta, fluido e eletrólitos sem teste; E2E autenticados pulados sem credenciais.
- Governança: 77% dos arquivos versionados são framework de agentes (cópias divergentes em 6 pastas); `CLAUDE.md` genérico sem mencionar `web/` ou Supabase; ~45 MB de logos originais em `web/public/logo/`; dois workflows sobrepostos.

### Requer decisão do veterinário

Não afirmo que estes valores estejam errados; precisam de conferência e fonte.

1. Faixas de ureia/creatinina: banco × UI (qual vale).
2. Δ creatinina na IRA: `>` 0,3 ou `≥` 0,3.
3. Cortes IRIS de creatinina, SDMA, UPC e PAS (`web/src/lib/tfg-calculator.ts:39-115`; fonte citada: "IRIS 2026").
4. Graus de IRA (`web/src/lib/aki-grading.ts:57-61`).
5. Fluidoterapia: % de desidratação por faixa e bolus de choque — sem fonte no código.
6. Eletrólitos: tabela de KCl, teto de 0,5 mEq/kg/h, bloqueio de hipercalemia (hoje K⁺ 6,0 sugere suplementar), Mg 0,875 (cão) × 0,225 (gato).
7. Dieta: tabelas de 8 linhas comerciais e regra de peso ideal para ECC < 5.
8. Decisões P1–P5 e termo de assinatura do checklist de homologação (`docs/clinical/homologacao-clinica-checklist-2026-11-19.md`).

## 4. Pontos fortes

- RLS por membership com FORCE RLS, `clinic_id NOT NULL`, FKs compostas e imutabilidade de tenant; 16 funções SECURITY DEFINER com `search_path` fixo.
- Toda rota de API tem autorização fail-closed, CSRF por mesma origem e validação estrita.
- CI com actions pinadas por SHA, replay de migrations do zero, pgTAP, advisors com falha em warning, SBOM.
- Contenção clínica: calculadoras não homologadas bloqueadas e `noindex`.
- Consentimento de analytics opt-in real; logs sem dados pessoais.
- Grafo sem ciclos; bibliotecas pesadas (recharts, pdfjs, tesseract) com carregamento sob demanda.

## 5. Plano de iteração proposto

Meta de nota é estimativa, não medição; será reavaliada ao fim de cada iteração.

| Iteração | Objetivo | Conteúdo | Dimensões afetadas |
|---|---|---|---|
| **0. Verdade de produção** | Saber o que está de fato no ar | Pack SQL somente leitura em produção (policies, grants, funções, migrations aplicadas, `ai_quota_reset_date`); `docs/STATUS.md` único; arquivar ~35 docs; `CLAUDE.md` de produto enxuto | Segurança, Docs |
| **1. Integridade do dado clínico** | Nenhum valor errado silencioso | P0-1, P0-2 com testes; data futura; unidade de hemácias; 3 decimais; Δ creatinina e faixas após decisão clínica; fonte única de referências | Funcionalidade, Testes |
| **2. Fluxo de laudo por IA** | Falha não trava nem consome cota | Chave de idempotência estável; reaper agendado (incluindo `retryable_error`); cota inicializada e em ledger; lease × timeout; revisão humana obrigatória com unidade; teste comportamental de claim/retry/refund | Backend, Funcionalidade |
| **3. Blindagem e isolamento** | Isolamento provado, não só declarado | Teste negativo Vet A × Vet B no CI; arquivar `.staged`; fechar escrita direta via Data API ou CHECKs; preflight de policies de Storage; MFA/senha/confirmação; rate limit distribuído; CSP com nonce | Segurança |
| **4. Testes e CI de verdade** | Testes que medem comportamento | Glob + cobertura com piso; rotas executadas em teste; motores de dieta/fluido/eletrólitos extraídos e testados; tipos gerados com checagem de drift; workflow único; staging e PR obrigatório | Testes, DevOps, Arquitetura |
| **5. Acessibilidade e UX** | WCAG AA nos fluxos principais | Tokens de contraste; componente `Field` único; IRIS acessível; `aria-live`; toasts; `error.tsx` do lab; funil do LeadGate; axe no E2E | Frontend |
| **6. Limpeza e design system** | Menos código, mais consistência | Remover código morto; jspdf dinâmico; quebrar `page.tsx` e `parse-laudo/index.ts`; variáveis semânticas e tema escuro nativo; logos fora do repo; reduzir cópias do framework | Frontend, Arquitetura |
| **7. LGPD e operação** | Operar com dados reais | Retenção e purge auditado; anonimização de tutor; export corrigido; correção/exclusão de exame com trilha; backup e restore testados; alertas reais | Segurança, Backend, DevOps |
| **8. Produto** | Fechar o que o PRD promete | Homologação clínica das 3 calculadoras; SDMA/UPC e gráficos no lab; gestão de clínica e membros; portal do tutor | Funcionalidade |

Estimativa de nota total após as iterações 0–4: faixa de 75–80. Após 0–7: faixa de 85–90. A iteração 8 depende de decisões clínicas e de produto.

As sprints de execução (modelo, agentes/squads e comando por sprint) serão criadas após a aprovação deste plano.
