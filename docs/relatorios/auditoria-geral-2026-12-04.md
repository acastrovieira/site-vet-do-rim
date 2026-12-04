# Auditoria geral — Vet do Rim (2026-12-04)

- **Base auditada:** HEAD `dd392a3` da branch `claude/modest-dijkstra-56jew1` (inclui o PR #38). **Correção de 2026-12-04, noite:** `git fetch origin main` confirmou `main` = `dd392a3`, o mesmo commit auditado.
- **Método:** gates executados nesta sessão + mapa de código com graphify (AST local) + leitura de `docs/STATUS.md`, do plano vigente, dos 8 gates do @qa e das stories. Não houve auditoria especializada paralela como na de 2026-12-01.
- **Limite:** nada foi verificado em produção (Supabase, Vercel, painel). O que depende disso está marcado como "não verificado". Não rodei E2E, pgTAP (sem Postgres aqui), `check:predeploy` literal nem CodeRabbit.
- **Auditoria anterior:** [`auditoria-geral-2026-12-01.md`](auditoria-geral-2026-12-01.md), nota **61/100**.

## 1. Nota

**73 / 100** (+12 desde 2026-12-01). Mesmos pesos da auditoria anterior, para comparar. Com pesos iguais, a média é 72,75.

| Dimensão | 12-01 | 12-04 | Peso | O que sustenta a nota |
|---|---:|---:|---:|---|
| Segurança | 78 | **80** | 20% | Código bem acima do que estava (teste negativo Vet A × Vet B, escrita direta fechada, CSP híbrida, rate limit distribuído, `npm audit` 0 vulnerabilidades). A nota não sobe mais porque **nada disso está em produção**: faltam as 14 migrations, o D14, captcha/senha vazada/SMTP/log drain e a rotação da service role. |
| Arquitetura | 66 | **76** | 8% | Grafo sem ciclos de importação; `app/page.tsx` 965 → 54 linhas; export 467 → 220; tipos do banco gerados. Ainda há arquivos grandes (`LaudoUploader.tsx` 992, `eletrolitos-form.ts` 817) e o corte do `parse-laudo` (ITER-006.2) não foi feito. |
| Frontend / UX / a11y | 61 | **76** | 15% | axe de 381 para 0 violações no grupo `public`; `Field` único; IRIS unificada; contraste corrigido. Faltam: leitor de tela real (AC24a, dono), tokens/tema escuro (ITER-006.1), a11y do `/lab` (ITER-005.1) e CLIN-009 (vírgula decimal). |
| Backend / dados | 60 | **72** | 15% | Idempotência, recuperação de claims, cota, reenvio/refund e RPCs transacionais prontos e com pgTAP. Mas **em produção os P0-3, P0-4 e P0-5 seguem abertos**, porque as migrations da ITER-002 não foram aplicadas. |
| Funcionalidade | 58 | **64** | 20% | P0-1 e P0-2 corrigidos; peso com vírgula; entrada por foto; IRIS. Contidas: fluidoterapia, dieta, reposição eletrolítica. Portal do tutor é uma página de 99 linhas. Gestão de clínica, SDMA/UPC e gráficos longitudinais não existem. CLIN-009 (high) segue aberto. |
| DevOps / governança | 50 | **62** | 6% | Cinco workflows, staging, drift e deploy da função **prontos mas dormentes**; proteção da `main` e staging não ativados; sem backup lógico (S-05). `docs/STATUS.md` tem linhas desatualizadas. |
| Testes / QA | 50 | **82** | 10% | 918/918 testes, cobertura `src/lib` 93,6/93,1/95,1 e `src/app/api` 91,7/85,1/95,4 com piso versionado; 17 arquivos pgTAP; mutações nos gates; axe e teclado no E2E. Descontos: E2E flaky (CLIN-007, REL-005 high), E2E autenticado hospedado não ativado. |
| Documentação | 44 | **70** | 6% | Fonte única (`STATUS.md`), índice, runbooks, ADRs, gates. Descontos: `STATUS.md` com ~36 KB e linhas velhas (ver §4), PRD de julho. |
| **Total ponderado** | **61** | **73** | 100% | |

As notas são julgamento meu sobre evidência listada, não medição. A dimensão que mais pesa e menos andou em produção é a **Funcionalidade entregue ao usuário**: o que o veterinário usa hoje é a base de 2026-11-20 (V-01, não reverificado).

### Nota de produção (separada)

A pergunta "está em uso real?" tem outra resposta que a nota de engenharia. Hoje:

- Produção **atestada** = 31 migrations (2026-12-01). O repositório tem **45**. Faltam **14**: 6 da ITER-002, 7 da ITER-003 e 1 do peso (`20261204120000`).
- **Não verificado:** qual commit está na Vercel. Se a Vercel publica a `main`, o código das ITER-002/003 pode estar no ar chamando funções que o banco ainda não tem. É o primeiro item do plano (A-01).
- Estimativa honesta de "o que o usuário recebeu desde 2026-12-01": parte do front (se houve deploy) e **nenhuma** correção de banco.

## 2. Gates executados nesta sessão

| Gate | Resultado |
|---|---|
| `npm run lint` | exit 0 |
| `npm run typecheck` | exit 0 |
| `npm test` | **918 pass / 0 fail / 0 skip**; piso de cobertura OK (`src/lib/**` 93,62 / 93,11 / 95,12; `src/app/api/**` 91,72 / 85,12 / 95,35) |
| `npm run build` | exit 0 |
| `npm run check:migrations` | PASS, 45 arquivos, 7 transições divulgadas |
| `npm run check:edge` | PASS |
| `npm audit --omit=dev` | 0 vulnerabilidades |
| Não executados | E2E Playwright, `check:predeploy` literal, pgTAP, deno, CodeRabbit |

Veredictos dos gates do @qa no repositório (8): PASS — HOMOL-001, HOMOL-001.2, ITER-006, SITE-001; CONCERNS — ITER-003, ITER-004, ITER-005, LAB-FIX-001. Não há gate arquivado para ITER-000, 001 e 002 em `docs/qa/gates/` (a ITER-001 está `InReview`).

## 3. Mapa do projeto (graphify)

Gerado nesta sessão: `graphify extract . --code-only` + `graphify cluster-only . --no-label`. A pasta `graphify-out/` é ignorada pelo git (`graph.json`, `GRAPH_REPORT.md`, `graph.html`).

| Medida | 2026-12-01 | 2026-12-04 |
|---|---:|---:|
| Arquivos de código extraídos | 293 | 521 |
| Nós | 2.001 | **5.048** |
| Arestas | 4.962 | **11.096** |
| Comunidades | 113 | 292 |
| Ciclos de importação | 0 | **0** |

O salto vem de testes (935 nós em `web/tests/unit`), SQL das migrations (276) e artefatos de homologação em `docs/qa` (914), que antes não entravam. Não é inchaço do app: `web/src/lib` tem 1.139 nós, `web/src/components` 399, `web/src/app` 311.

**Hubs (maior raio de impacto):** `recordSecurityEvent()` 55 arestas, `createClient()` 52, `privateApiJson()` 49, `isUuid()` 48, `public.pets` 48, `ApiValidationError` 46, `public.profiles` 38. No miolo clínico, `eletrolitos-form.ts` (124) e `reposicao-eletrolitica-calculator.ts` (100) são os nós mais conectados do repositório: mexer neles exige os testes de homologação.

**Mapa por área**

| Área | Conteúdo | Estado |
|---|---|---|
| Site público (`/`, `/blog`, `/legal`) | Home em 12 Server Components, blog MDX, assinatura Anderflow Labs | Pronto |
| `/ferramentas` | IRIS (tela única), IRA, controle de peso, planilha laboratorial: abertas. Fluidoterapia, dieta renal, reposição eletrolítica: contidas (`ClinicalReviewNotice` + `noindex`) | 4 no ar, 3 contidas |
| `/lab` | Pacientes, tutores, upload de laudo (PDF/foto, extração local e IA), revisão, evolução, exportação | Núcleo pronto |
| `/portal` | Uma página de 99 linhas (casca com logout) | **Casca** |
| `/auth` | Login, cadastro, confirmação por POST, 503 de indisponibilidade | Pronto |
| `/api` | `lab`, `laudos`, `pets`, `tutores`, `cron` (4 rotas), `health` — 21 rotas com handler testado | Pronto |
| Banco | 45 migrations, FORCE RLS, RPCs de escrita, claims de IA, óbito | Pronto no repo, **14 pendentes em produção** |
| Edge Function | `parse-laudo` (v11 em produção, 2026-11-05) | Corte em módulos pendente (ITER-006.2) |
| Testes | 75 arquivos unitários, 25 E2E, 17 pgTAP | Forte |
| CI | 5 workflows | Ativação pendente |

## 4. Achados novos desta auditoria

| ID | Sev. | Achado | Evidência |
|---|---|---|---|
| N-01 | **alto** | Risco de descompasso código × banco em produção: o `main` recebeu vários PRs (do #28 ao #38) depois da última implantação conhecida (`6af9705`, PR #26), e as migrations correspondentes não foram aplicadas. Não verificado se a Vercel já publicou. | `STATUS.md` §2 (V-01, "Não verificado") |
| N-02 | médio | `STATUS.md` desatualizado em pontos que contradizem o git: diz `main` = `4b4dc69` (há `dd392a3`); diz que `HOMOL-001.2` aguarda `@qa *qa-gate` e o gate `HOMOL-001.2-…yml` já tem veredito PASS (iteração 3, `90d4831`); idem `SITE-001` ("Próximo passo: gate") com gate PASS. **Acréscimo de 2026-12-04, noite:** também pedia ao dono "confirmo a 1.2.2", que ele já tinha respondido (commit `d2f4989`), e dava o gate parcial da `HOMOL-001` como CONCERNS quando o arquivo do gate registra PASS na iteração 2. Corrigido pela tarefa A-10. | `STATUS.md` §1 × `git log` × `docs/qa/gates/` |
| N-03 | médio | O documento de estado virou um arquivo de ~36 KB com linhas de tabela de milhares de caracteres, difícil de ler e fácil de ficar velho. | `docs/STATUS.md` §1 |
| N-04 | médio | Três calculadoras contidas ainda carregam ~2.500 linhas ativas no repositório (`ReposicaoEletroliticaCalculator` 704, `DietaRenalCalculator` 503, legado 499, mais `eletrolitos-form` 817): custo de manutenção sem uso até a homologação. | `wc -l` |
| N-05 | baixo | Sem gate arquivado para ITER-000/001/002; trilha de auditoria incompleta para as sprints que mexem em dado clínico e banco. | `docs/qa/gates/` |

## 5. O que já está pronto (resumo)

- Sprints **0, 2, 3, 4, 5, 6**: Done em repositório/CI; **1**: código no `main`, falta assinatura dos golden cases (dono).
- Extras entregues: `LAB-FIX-001` (peso), `SITE-001` (assinatura), `LAB-ING-002` (foto), `HOMOL-001` e `HOMOL-001.2` (motor `eletrolitos-1.2.2`, técnico PASS, contido).
- Segurança: isolamento por clínica testado (pgTAP), escrita direta fechada, CSP híbrida, falha fechada com rate limit distribuído (em repo).
- Qualidade: 918 testes, piso de cobertura versionado, tipos do banco gerados, axe e teclado no E2E.

## 6. O que falta (resumo; detalhe no plano)

1. **Produção:** aplicar 14 migrations em ordem (ITER-002 → ITER-003 → peso), D14, limpezas do legado (D15), ativar CI/staging.
2. **Clínico (dono):** assinar golden cases da ITER-001; concluir a homologação da reposição eletrolítica (Onda D); homologar fluidoterapia e dieta; leitor de tela (AC24a).
3. **Dívida de código:** CLIN-009 (high), REL-005 (high), REL-004, ITER-005.1 (a11y do `/lab`), ITER-006.1, ITER-006.2, HOMOL-001.1.
4. **Operação/LGPD (Sprint 7):** retenção, eliminação do titular, backup lógico, alertas, SMTP, captcha, rotação da service role.
5. **Produto (Sprint 8):** portal do tutor, gestão de clínica e membros, SDMA/UPC, gráficos longitudinais.

Plano completo, com alocação de agentes e squads: [`../plano-conclusao-2026-12.md`](../plano-conclusao-2026-12.md).
