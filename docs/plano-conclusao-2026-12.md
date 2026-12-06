# Plano de conclusão — Vet do Rim (a partir de 2026-12-04)

- **Origem:** [`relatorios/auditoria-geral-2026-12-04.md`](relatorios/auditoria-geral-2026-12-04.md) (nota **73/100**) e [`STATUS.md`](STATUS.md). Continua o [`plano-iteracao-2026-12.md`](plano-iteracao-2026-12.md): as Sprints 0 a 6 daquele plano estão entregues em repositório; este plano cobre o que falta para **colocar em uso diário** e fechar as Sprints 7 e 8.
- **Meta:** uso real do `/lab` por veterinários, sem pendência de produção, e nota **≈ 86** (soma das metas por dimensão abaixo, com os mesmos pesos da auditoria). Chegar a 90 exigiria mais produto do que a Sprint F prevê.
- **Fluxo de cada story (AIOX):** `@sm *draft` → `@po *validate` → `@dev *develop` → `@qa *qa-gate` → `@devops *push`. `git push` e PR só pelo `@devops`, com confirmação do dono. Nada em produção sem runbook e confirmação do dono (invariante 6).
- **Esforços são estimativas minhas**, não medidas. Itens marcados **[Dono]** dependem de decisão ou execução do dono e não andam sem ele.

## 1. Prioridades (ordem de ataque)

| # | Prioridade | Por quê | Trilha |
|---|---|---|---|
| **P0** | Descobrir o que está publicado e **aplicar as 14 migrations pendentes** em ordem | O código no `main` pode chamar funções que o banco de produção não tem (N-01); P0-3/4/5 seguem abertos em produção | A |
| **P1** | Fechar os dois defeitos **high** abertos: **CLIN-009** (vírgula decimal em controle de peso e IRA) e **REL-005** (perda de rascunho entre abas) | Dado clínico errado em silêncio; é a regra nº 1 do produto | B |
| **P2** | **Ativar** CI/staging, proteção da `main` e backup lógico | Hoje não há rede de proteção nem restore testado (S-05) | A, E |
| **P3** | Concluir a **homologação clínica** (reposição eletrolítica, depois fluidoterapia e dieta) | Libera 3 calculadoras contidas; depende do dono | C |
| **P4** | LGPD e operação (retenção, eliminação, alertas, SMTP, captcha) | Dados reais de pacientes e tutores | E |
| **P5** | Design system, corte do `parse-laudo`, a11y do `/lab` | Qualidade e manutenção; não bloqueia uso | D |
| **P6** | Produto: portal do tutor, gestão de clínica, SDMA/UPC, gráficos | Só depois de P0–P2 estáveis | F |

## 2. Linha do tempo (sprints)

| Sprint | Tema | Depende de | Duração (est.) | Meta de nota |
|---|---|---|---|---|
| **A** | Ligar o que está pronto (produção + CI) | dono disponível | 3–5 dias | Backend 72→82, Segurança 80→88, DevOps 62→75, Documentação 70→80 |
| **B** | Dado clínico sem armadilha (dívida high/medium) | — (paralela à A, exceto B-09) | 4–5 dias | Funcionalidade 64→72, Testes 82→85 |
| **C** | Homologação clínica | respostas do dono | 2–3 semanas, ritmo do dono | Funcionalidade 72→78 |
| **D** | Design system e arquitetura | Sprint B | 5–7 dias | Frontend 76→84, Arquitetura 76→82 |
| **E** (Sprint 7) | LGPD e operação | A + decisão de retenção | 5–7 dias | Segurança 88→93, DevOps 75→85 |
| **F** (Sprint 8) | Produto | A, B, E | a planejar com `@pm` | Funcionalidade 78→88 |
| **G** | Re-auditoria e GA | todas | 2 dias | nota ≈ 86 |

**Trajetória estimada da nota** (calculada com os pesos da auditoria e as metas por dimensão da tabela; é projeção minha, não medição): 61 (12-01) → **73 (hoje)** → 78 (após A) → 80 (B) → 81 (C) → 82 (D) → 84 (E) → **86 (F)**. Cada passo só vale se o gate do `@qa` confirmar a meta daquela dimensão.

A e B rodam em paralelo (equipes diferentes: o dono executa A; os agentes fazem B). C anda no ritmo do dono e pode atravessar D e E.

## 3. Backlog completo

Legenda de agentes: `@sm` `@po` `@dev` `@qa` `@devops` `@architect` `@data-engineer` `@ux-design-expert` `@analyst` `@pm`. Squads: `cyber-chief`, `db-sage`, `design-chief`, `design-system`, `legal-chief`.

### Sprint A — Ligar o que está pronto

| ID | Tarefa | Responsável | Depende | Est. | Pronto quando |
|---|---|---|---|---|---|
| A-01 | **[Dono]** Conferir qual commit está na Vercel (runbook ITER-003 §1.2) e rodar o bloco P1 (§1.1, somente leitura). Leitura do resultado: (a) commit publicado que contém `34a5e17` (PR #29) no histórico, com `iter002 = 0`, é a combinação "app novo + banco antigo" do runbook ITER-002 §2.1 (lançamento manual e revisão respondem 503); (b) commit que contém `525aaa3` (PR #30), com `iter003 = 0`, é o app da ITER-003 sobre banco sem as funções dela: cadastro e edição de tutor e paciente falham e as rotas de link de e-mail respondem 503 (runbook ITER-003 §6). Registrar no `STATUS.md` | Dono, `@devops` guia | — | 0,5 d | `STATUS.md` com commit publicado, `iter002`, `iter003` e `ultima_migration` |
| A-02 | **[Dono]** Aplicar as 6 migrations da ITER-002 pelo [runbook](runbooks/iter-002-aplicacao-producao.md), a partir de um commit do `main` anterior ao merge da ITER-003 (runbook ITER-003 §1.3), incluindo destravar o laudo preso (PROD-1) e o backfill de `ai_quota_reset_date` (10 perfis). A Edge Function sobe nesta janela pela contingência manual (§2.1(b)): o workflow de deploy só é ativado na A-09 | Dono; `@devops` conduz; `@data-engineer` + `db-sage` revisam o runbook; `@qa` confere as evidências | A-01 | 1 d | P-04 e P-05 de volta com contagens corretas; P0-3/4/5 fechados no `STATUS.md` |
| A-03 | Registrar a conferência do cron `recover-laudo-claims` feita na janela da A-02 (runbook ITER-002 §2.1(d)): o dono usa *Run* em *Cron Jobs* na Vercel e o `@devops` confere a resposta. Não é uma segunda execução | `@devops` confere; dono executa | A-02 | 0,25 d | Resposta `200` com as contagens registrada sem PII |
| A-04 | **[Dono]** D14: rodar a consulta §3.0 do runbook ITER-003, escolher a membership que vira `clinic_admin` | Dono; `@po` registra a decisão | — | 0,5 d | Decisão em `STATUS.md` §4 |
| A-05 | **[Dono]** Validar o segredo `RATE_LIMIT_IP_PEPPER` e o cache de borda (runbook §4.5/§4.6; o runbook supõe o PR da ITER-003 ainda aberto, mas ele já está no `main` desde o PR #30: o `@devops` define antes da janela qual deploy de Preview serve para a conferência e qual commit é promovido), depois, na mesma janela e sem pausa, aplicar as 7 migrations da ITER-003 (§5), publicar o app (§6) e a Edge Function (§7). Em seguida: painel do Auth obrigatório (§8.1) e CSP de transição para imposta (§8.4) | Dono; `@devops`; `cyber-chief` revisão; `@data-engineer` | A-02, A-04 | 1–2 d | Pós-checagens do runbook §12 e advisors só com os avisos esperados do §12.2 (os de `current_user_is_admin` e `subscriptions` saem na A-07; pgTAP roda só no CI, não em produção); 503 de falha fechada testado; `CSP_REPORT_ONLY` removida |
| A-06 | **[Dono]** Aplicar a 14ª migration (`20261204120000`, peso 3 casas) **por último** + verificar AC7/AC8 no navegador | Dono; `@qa` valida | A-05 | 0,5 d | Runbook [`lab-fix-001`](runbooks/lab-fix-001-aplicacao-producao.md) fechado; REL-LF-05 resolvido |
| A-07 | **[Dono]** D15: `DROP` de `public.subscriptions` e `public.current_user_is_admin()`, remover bucket `assets`, excluir projeto legado na Vercel (passo 11) | Dono; `@data-engineer` confere dependências antes | A-05 | 0,5 d | PROD-3, PROD-4, V-02 fechados |
| A-08 | **[Dono]** Arquivar `acastrovieira/vet-do-rim-analise-laboratorial` (decisão #6; estado atual não verificado) | Dono | — | 5 min | Repositório arquivado |
| A-09 | **[Dono]** Ativar CI: proteção da `main`, staging, segredos, E2E autenticado hospedado, deploy da função, drift ([runbook ITER-004](runbooks/iter-004-ativacao-ci-staging.md)) | Dono; `@devops` | A-05 | 1–2 d | Evidências do runbook §11 em `STATUS.md` |
| A-10 | Corrigir `STATUS.md`: `main` real, gates de `HOMOL-001.2` e `SITE-001`, §1 reescrita em tabela curta com links (N-02, N-03) | `@po` + `@architect` | — | 0,5 d | Nenhuma linha contradiz o git |
| A-11 | Re-scan de segurança pós-aplicação, em ambiente local e CI (varrer produção exigiria runbook próprio) | squad `cyber-chief` + `@qa` | A-05 | 1 d | Relatório em `docs/security/` sem high |
| A-12 | **[Dono]** Retirar `SUPABASE_SERVICE_ROLE_KEY` dos segredos do GitHub (runbook ITER-003 §10.1 e §10.2; não depende da D13) e, se o dono decidir a D13, rotacionar a chave (§10.3, irreversível) | Dono; `@devops` | A-05 | 0,25–0,5 d | Keep-alive verde só com `CRON_SECRET`; se D13 = sim, chave antiga revogada |

### Sprint B — Dado clínico sem armadilha

| ID | Tarefa | Responsável | Depende | Est. | Pronto quando |
|---|---|---|---|---|---|
| B-01 | **Concluída em 2026-12-05** (correção já estava no `main`, `a0b6b1f`; `@qa` conferiu antes/depois por campo, gate da `ITER-005`). Resta do achado, fora desta tarefa: idade em anos e meses do `PacienteForm` (story própria) e as calculadoras contidas (Sprint C). Texto original: **CLIN-009 (high):** vírgula decimal no controle de peso ("4,5" kg não pode virar 45) e na IRA ("1,5" de creatinina não pode virar 15), reaproveitando `lib/forms/decimal-input.ts` | `@sm` → `@po` → `@dev` (TDD) → `@qa` | — | 1 d | Teste que falha antes e passa depois, por campo |
| B-02 | **Concluída em 2026-12-05** (story `REL-FIX-001`, gate CONCERNS sem bloqueio; mesclada pelo PR #41, `e5db55a`; no CI do PR o teste das duas abas passou na primeira tentativa em Chromium, Firefox e WebKit, uma execução só; tornar o smoke obrigatório segue como decisão do dono). **Nota de 2026-12-06:** depois do merge, o teste das duas abas teve 1 execução com `flaky` no PR #44 (`chromium-tablet-smoke`); a causa é uma corrida no próprio teste (escolhe a aba "perdedora" antes de a vencedora fechar o diálogo), reproduzida com atraso injetado e tratada na `REL-FIX-005` (B-22). O "passou de primeira" acima vale só para a execução do PR #41. Texto original: **REL-005 (high):** perda silenciosa de rascunho entre abas na planilha | `@dev`, `@qa` | — | 1 d | Teste estável 10/10; smoke pode virar obrigatório |
| B-03 | **[Dono]** Assinar os golden cases da ITER-001 (faixas, Δ creatinina) e fechar a Sprint 1 | Dono; `@analyst` prepara o pacote; `@qa` gate | — | 0,5 d | ITER-001 em Done |
| B-04 | **Mesclada em 2026-12-05, fechamento pendente de observação** (story `REL-FIX-002` Done, PR #42, `5a0e4ea`; gate CONCERNS na 3ª rodada, sem achado que bloqueie; execução do PR conferida pelo `@qa`). **O item só fecha pelo critério da última coluna.** **Solução diferente do texto original, aceita por escrito pelo `@po`:** os 4 checks públicos de navegador (E2E Public e os três E2E Smoke) passam a rodar na imagem oficial do Playwright fixada por digest, sem `apt`; os 2 jobs autenticados só ganham `timeout-minutes: 20` no passo de instalação; **sem retry e sem cache**, porque a medição do histórico (152 instalações executadas; 7 lentas, 2 delas canceladas aos 20 min; tempo todo no download do `apt`) mostrou que não resolveriam. Duas execuções manuais do CI na branch (`workflow_dispatch`) e a execução do PR passaram na primeira tentativa, com as mesmas contagens do `main`. Texto original: REL-004: timeout, retry e cache na instalação de navegador do CI | `@devops` | — | 0,5 d | **Critério (decisão D do `@po`):** 30 primeiras execuções de "E2E Smoke (webkit-smoke)", tentativa 1, depois do merge, com zero falha de provisionamento de navegador |
| B-05 | **Concluída em 2026-12-06** (story `LAB-FIX-003`, gate CONCERNS sem bloqueio; mesclada pelo PR #43, `48db8b5`; CI do PR verde na primeira tentativa, sem teste instável nem repetido; REQ-001 e REQ-002 fechados no gate da `ITER-004` e TEST-005 no da `ITER-005`). O REQ-001 fecha com o aviso **no arquivo exportado** (texto de aviso, nome `_parcial` e cabeçalho `X-Export-Skipped`), por decisão D1 do `@po`; o aviso na tela virou a B-15. O REQ-002 passou a cobrir também a rota que grava o resultado revisado de um laudo (`results-local`), onde o `@po` achou o mesmo defeito. Sem prova com sessão e banco reais (AC18, do dono, depende da A-09). Texto original: REQ-001, REQ-002, TEST-005 (medium da ITER-004/005) | `@dev` | — | 1 d | Itens fechados no gate |
| B-06 | **Concluída em 2026-12-06** (story `REL-FIX-003`, gate CONCERNS sem bloqueio; mesclada pelo PR #44, `ef1ee54`; `TEST-ELE-01` fechado no gate da `HOMOL-001`. CI do PR no commit `f69ebe3`: 12 checks success, 1 skipped, tentativa 1; no job "E2E Public", onde roda o CLIN-007, 174 passed, 4 skipped, nenhum teste instável nem repetido. No job "E2E Smoke (chromium-tablet-smoke)" **outro** teste, o das duas abas da planilha, que o PR não toca, falhou na primeira tentativa e passou na repetição: virou a B-22; o dono autorizou o merge ciente disso). Causa provada: o teste lia a região de anúncio antes de ela ser preenchida (o componente a preenche no quadro de animação seguinte ao envio) e comparava duas leituras entre si; com o quadro atrasado falhava, ou passava comparando vazio com vazio. Correção só no teste: espera o texto literal nos dois envios e exige a região vazia antes do segundo. Prova: passa nos quatro cenários de atraso forçado, falha nas mutações (pelo `@dev` e, de novo, pelo `@qa`) e 10/10 em repetição local. **A diferença de frequência entre o registro antigo (7/95 e 5/95) e as medições de agora (0/148 local, 0/39 jobs de CI) não foi explicada.** Texto original: CLIN-007 flaky e TEST-ELE-01 (E2E da IRIS) | `@qa`, `@dev` | — | 0,5 d | 0 falhas em 10 execuções |
| B-07 | `ITER-005.1`: a11y do `/lab` (Field, foco, tabela evolutiva, axe autenticado) | `@sm` `@po` `@ux-design-expert` + `design-chief`, `@dev`, `@qa` | A-09 (E2E autenticado) | 3 d | axe 0 violações no `/lab` |
| B-08 | **[Dono]** AC24a: roteiro de leitor de tela ([roteiro](qa/roteiro-leitor-de-tela-ITER-005.md)); UPC = 0, pares P1–P6, revisão visual | Dono | — | 0,5 d | Resultado colado na story |
| B-09 | Verificação da tela de pacientes no navegador após A-06 (TEST-LF-01: teste de ligação do formulário) | `@qa` | A-06 | 0,5 d | Teste de ligação real, não por regex |
| B-10 | Itens low abertos (CLIN-010, DOC-007, SEC-004, A11Y-005/006, DOC-LF, REQ-LF-04; do gate da `LAB-FIX-003`: REQ-LF3-01, mensagem de "nada exportado" que cita só o laudo ilegível quando o período pedido também não tem laudo legível, e TEST-LF3-02, `X-Export-Skipped` junto do modo degradado sem teste; o TEST-RF3-01 do gate da `REL-FIX-003` saiu deste lote e virou a B-22) em lote | `@dev` | — | 1 d | Fechados ou aceitos por escrito |
| B-11 | **Concluída em 2026-12-06** (story `LAB-FIX-004`, gate CONCERNS sem bloqueio depois de 2 iterações do QA loop; mesclada pelo PR #45, `0e24ce7`; CI do PR no commit `8853d37`: 12 checks success, 1 skipped, tentativa 1, sem teste instável nem repetido). Exibição da idade na ficha do tutor (`web/src/app/lab/tutores/[id]/page.tsx`): `pet.idade_anos ?` escondia 0 ano, os meses não eram lidos e o texto saía "1 anos". Agora a ficha do tutor e a página do paciente usam `formatIdadePaciente` (`web/src/lib/forms/paciente-form.ts`) e a linha do cartão sai de `formatResumoPet`. A página do paciente também muda texto: escrevia "mêses" e passa a "meses" (D10 da story). Só exibição, sem gravação. **Não verificado:** nenhuma das duas telas tem prova em navegador com sessão real (AC11 da story, com o dono na A-09); uma burla deliberada (esconder o `<p>` inteiro do cartão quando a idade em anos é 0) passaria nos testes unitários (TEST-LF4-04, aceito; só o AC11 fecha) | `@sm` `@po` `@dev` `@qa` | — | 0,5 d (D8 da story; estimativa original 0,25 d) | Filhote com 0 ano e meses aparece na ficha; teste do texto exibido |
| B-12 | Planilha pública, resíduo REL-RF1-06 do gate da `REL-FIX-001` (low, pré-existente, reproduzido só em simulação): depois de os dados serem apagados por fora, se outra aba criar uma planilha nova e uma terceira aba, ainda com a cópia de antes da limpeza, gravar nos mesmos milissegundos, a gravação nova pode ser sobrescrita. Sugestão de regra no gate | `@sm` `@po` `@dev` `@qa` | — | 0,5 d | Caso determinístico que falha antes e passa depois, sem voltar o `BUSY` permanente |
| B-13 | Atualização da imagem do Playwright no CI junto com o pacote: avaliar o ecossistema do Dependabot (ou Renovate) que atualize tag e digest de `container.image` em `.github/workflows/ci.yml` no mesmo PR do `@playwright/test`; no mínimo, tirar `@playwright/test` do grupo `development-minor-patch` para que o PR dele venha sozinho e não segure o grupo (origem: `REL-FIX-002`, decisão C do `@po`). Até lá a troca é manual em três pontos: tag, digest e tabela do guardrail | `@devops` | REL-FIX-002 | 0,5 d | Uma atualização do Playwright chega num PR que troca pacote, tag e digest juntos com os guardrails verdes, ou o procedimento manual está no runbook e o PR do Playwright vem isolado |
| B-14 | Guardrails do CI, resíduos low do gate da `REL-FIX-002`: TEST-RF2-05 (nada impede `continue-on-error`, `persist-credentials: true`, remover `node-version` ou tirar um navegador da matriz), TEST-RF2-11 (tabela versão → digest deveria ser só de acréscimo), TEST-RF2-12 (`shell: sh` num passo dos jobs em contêiner passa). Acompanhar também PERF-RF2-06 (duração dos jobs em contêiner) | `@devops`, `@qa` | REL-FIX-002 | 0,5 d | Sabotagens correspondentes pegas pelos guardrails, ou aceitas por escrito |
| B-15 | Aviso **na tela** do paciente quando há laudo concluído que não pôde ser lido (resto do REQ-001, decisão D1 da `LAB-FIX-003`). Opção sugerida pelo `@po`: a página do paciente (componente de servidor) conta com `isStoredResultadoIA` os laudos já carregados e mostra um aviso fixo junto de "Baixar CSV/Excel"; alternativa: botão cliente que lê `X-Export-Skipped` e `X-Export-Truncated` | `@sm` `@po` `@dev` `@qa` | LAB-FIX-003 | 0,5 d | Paciente com laudo ilegível mostra o aviso na tela; sem laudo ilegível, nada aparece; teste que falha antes e passa depois |
| B-16 | Mensagem do lançamento manual quando o servidor afirma que nada foi gravado (`LOOKUP_FAILED`, 503): hoje aparece "Não foi possível confirmar o salvamento", que sugere dúvida; trocar por texto que diga que nada foi salvo e peça novo envio, sem afetar os outros casos ambíguos (rede, tempo esgotado) (decisão D4 da `LAB-FIX-003`) | `@dev` `@qa` | LAB-FIX-003 | 0,25 d | Teste do texto por código de erro; casos ambíguos mantêm a mensagem atual |
| B-17 | REL-002 (low, `ITER-004`): falha do banco ao ler o pet vira 404 em `lab/export` e em `results-local` (`PET_NOT_FOUND`); mapear para 503 `LOOKUP_FAILED` com log só do código e atualizar os testes `[ACHADO-1]`/`[ACHADO-3]`. Pode entrar no lote da B-10 | `@dev` `@qa` | — | 0,5 d | Achado fechado no gate |
| B-18 | IRIS pública, região de anúncio para leitor de tela (`IRISStagingModel.tsx`): no envio o texto é esvaziado e reposto no quadro de animação seguinte; pela leitura do código (observação do `@po` na validação da `REL-FIX-003`, **não conferida por execução**), se um campo for editado antes desse quadro rodar, o resultado é invalidado mas o anúncio antigo ainda pode ser reposto. Janela de milissegundos. Primeiro passo: reproduzir com o quadro atrasado; só corrigir se reproduzir | `@qa` reproduz; `@sm` `@po` `@dev` `@qa` se confirmar | REL-FIX-003 | 0,25–0,5 d | Reprodução registrada (ou descartada por escrito); se confirmada, teste que falha antes e passa depois, sem perder o anúncio repetido do mesmo texto |
| B-19 | Texto de idade gravado no laudo: `formatAge` duplicado em `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts:29-34` e `web/src/app/api/laudos/[id]/results-local/route.ts:32-37` (vai para `paciente.idade` do resultado) usa regra diferente da tela: mostra "0 anos e 4 meses" e "0 anos e 0 meses", e idade nula vira texto vazio. Decidir se passa a usar `formatIdadePaciente` (LAB-FIX-004) e o que gravar quando não há idade; só laudos novos, sem reescrever os gravados. Primeiro passo: levantar onde `paciente.idade` é lido depois (PDF, tela, exportação), não conferido (registrado pelo `@po` na validação da `LAB-FIX-004`, D4) | `@sm` `@po` `@dev` `@qa` | LAB-FIX-004 | 0,25–0,5 d | Uma só regra nas duas rotas; teste do texto gravado para filhote, "1 ano" e idade ausente; laudos já gravados intactos |
| B-20 | Lab Free (ferramenta pública), idade por data de nascimento em `web/src/components/ferramentas/lab-free/FreeDashboard.tsx:74-79` (usada em `:130` e `:224`): abaixo de 1 ano o texto sai "N mês(es)" literal, inclusive "0 mês(es)" no primeiro mês. Corrigir só o plural ("1 mês", "N meses"), sem regra clínica nova; decidir por escrito o texto do primeiro mês (registrado pelo `@po` na validação da `LAB-FIX-004`, D5) | `@sm` `@po` `@dev` `@qa` | — | 0,25 d | Teste do texto com data fixa (relógio controlado) para 0, 1 e 5 meses e 1 e 3 anos |
| B-21 | Linha de resumo do pet com `capitalize` (`web/src/app/lab/tutores/[id]/page.tsx:199` e `web/src/app/lab/pacientes/[petId]/page.tsx:234`): o navegador desenha a idade como "3 Anos E 5 Meses" (e a raça com todas as iniciais maiúsculas). Aplicar o `capitalize` só à espécie. Mudança de marcação; precisa de conferência visual (registrado pelo `@po` na validação da `LAB-FIX-004`) | `@ux-design-expert` `@dev` `@qa` | LAB-FIX-004 | 0,25 d | Guardrail de fonte que prende `capitalize` só à espécie; captura de tela das duas páginas no claro e no escuro |
| B-22 | Teste das duas abas da planilha pública (`cross-browser-smoke.spec.ts`, `free lab prevents silent loss...`): a escolha da aba "perdedora" usa `isVisible()` sem espera e elege a vencedora quando o diálogo dela ainda não fechou; **manifestou-se no CI** (PR #44, run `47591690797`, `chromium-tablet-smoke`, 1 flaky) e reproduz localmente (com atraso injetado no fechamento do diálogo, 4 de 5 falham; sem atraso, 1 de 5; variante corrigida com atraso, 5 de 5 passam). Origem: `TEST-RF3-01` do gate da `REL-FIX-003` (sai do texto da B-10). **Segundo sintoma, não explicado (2026-12-06):** nos runs `47594647590` e `47595504201` (dois `workflow_dispatch` seguidos na branch da B-11, commits `11d359d` e `8f59f1a`), o job "E2E Smoke (firefox-smoke)" teve 1 flaky no mesmo teste com "Test timeout of 60000ms exceeded", sem linha de asserção nem ação pendente no log; pelo número de capturas de tela anexadas, no primeiro havia 1 aba aberta no estouro e no segundo havia 3, ou seja, o teste parou em pontos diferentes. Nas 12 execuções anteriores do dia o Firefox levou de 48 a 80 s, sem repetição; depois, o CI do PR #45 (mesmo código, `8853d37`) e um controle no `main` em `ef1ee54` (run `47596141296`) passaram em tempo normal. A B-11 só muda páginas do `/lab` e um módulo que a planilha pública não importa (conferido por `grep`); mesma imagem do runner nas execuções boas e ruins. Causa desconhecida; o job de smoke não guarda rastro (B-24) e não há Firefox local. Adendo do `@po` na story (por leitura): a corrida de escolha da aba termina em asserção de 10 s, não em 60 s parados, então a correção desta linha provavelmente **não** resolve o timeout; no CI do PR desta linha, falha de asserção no teste bloqueia e timeout de 60 s não bloqueia, mas é registrado e remetido à B-24. Story `REL-FIX-005` | `@sm` `@po` `@dev` `@qa` | REL-FIX-001, REL-FIX-003 | 0,5 d | Teste corrigido passa com atraso nos dois sentidos e mata as mutações; `--repeat-each` com `--retries=0` sem falha; CI do PR com os três jobs de smoke sem flaky |
| B-23 | Planilha pública, diálogo "Novo Paciente" preso depois de salvar (`FreeLabApp.tsx` `handleSavePatient`/`refreshPatients`, `FreePatientForm.tsx`): pela leitura do código (observação do `@sm`, conferida pelo `@po` na validação da `REL-FIX-005`, **não conferida por execução**), se a releitura disparada pelo salvamento for ultrapassada por outra (evento `storage` de outra aba, `focus` ou `visibilitychange` durante a leitura), `refreshPatients` devolve `false`, o diálogo não fecha e o formulário fica em "salvando" com fechar, cancelar e `Esc` desabilitados; o dado já está gravado, a pessoa só sai recarregando a página. Primeiro passo: **reproduzir** (sonda com atraso em `crypto.subtle.digest` na aba que salva e um `focus` ou evento `storage` disparado nela durante o atraso); só corrigir se reproduzir | `@qa` reproduz; `@sm` `@po` `@dev` `@qa` se confirmar | REL-FIX-001; depois da B-22 (mesmo teste de duas abas) | 0,25–0,5 d | Reprodução registrada (ou descartada por escrito); se confirmada, o diálogo fecha (ou volta a permitir fechar) pelo resultado da gravação, não pelo resultado de uma leitura, com teste que falha antes e passa depois e sem reabrir a perda silenciosa da REL-FIX-001 |
| B-24 | Rastro do Playwright nos jobs "E2E Smoke" do CI (`.github/workflows/ci.yml`, job `e2e-cross-browser`): hoje o job não tem nenhum upload de relatório, nem em falha, e um teste que falha e passa na repetição (`flaky`) não deixa rastro. Casos que motivaram: runs `47594647590` e `47595504201`, "E2E Smoke (firefox-smoke)", teste das duas abas com `Test timeout of 60000ms exceeded` na primeira tentativa, sem linha de asserção, causa desconhecida (registrado pelo `@po` no adendo da `REL-FIX-005`; o log completo dos dois jobs já foi relido e não traz a ação pendente). Guardar, quando houver teste `flaky` ou falho, o relatório HTML e o rastro da tentativa que falhou como artefato de retenção curta (como os outros uploads do `ci.yml`, 7 dias), e mostrar no resumo do job o arquivo:linha e a primeira linha do erro de cada tentativa falha. Só dados sintéticos de rotas públicas no smoke; conferir que o artefato não leva segredo nem dado pessoal. `web/playwright.config.ts` só muda se a prova mostrar que `trace: 'retain-on-failure'` não guarda o rastro da tentativa falha quando a repetição passa (não conferido) | `@devops`, `@qa` | — (manter verdes os guardrails da B-14 se ela já estiver na `main`; de preferência mesclada antes do PR da B-22, sem ser dependência dela) | 0,25 d | Prova por execução real (`workflow_dispatch` com uma sabotagem que só falha na primeira tentativa de um teste do smoke, nunca mesclada): o run mostra o teste como `flaky`, o artefato existe e abre com o rastro da tentativa falha, e o resumo do job mostra arquivo:linha e a primeira linha do erro; num run sem `flaky` nem falha, nenhum artefato novo é criado; `npm test` (guardrails do CI) verde; sem `continue-on-error` |

### Sprint C — Homologação clínica

| ID | Tarefa | Responsável | Depende | Est. | Pronto quando |
|---|---|---|---|---|---|
| C-01 | **[Dono]** Responder as perguntas pendentes da reposição eletrolítica (pergunta 1; B6 cálcio 5 e 6; fontes; e-mails; BM03; dados formais da assinatura). A confirmação da versão 1.2.2 **já foi dada** em 2026-12-04 (`d2f4989`); atualizar o [`PARA-O-DONO.md`](clinical/eletrolitos/PARA-O-DONO.md), que ainda a pede | Dono; `@po` atualiza o documento | — | ritmo do dono | AC22 da `HOMOL-001.2` sem pendência |
| C-02 | Onda D: 16 perguntas, conferência das fontes, golden e textos assinados, termo, D-acesso, D-indexação | `@po`, `@analyst`, `@dev`, `@qa` | C-01 | 3–5 d | Termo assinado arquivado |
| C-03 | Spec autenticado com axe para a tela de eletrólitos; achados CLIN-ELE-01, A11Y-ELE-01, UX-ELE-01 | `@dev`, `@ux-design-expert`, `@qa` | C-02 | 2 d | Tela montada com `noindex` removido só após o termo |
| C-04 | `HOMOL-001.1`: bomba separada de potássio ([requisitos](clinical/eletrolitos/HOMOL-001.1-requisitos-do-dono-bomba-separada.md)) | `@sm` `@po` `@dev` `@qa` | C-02 | 3 d | Story em Done |
| C-05 | `HOMOL-002` Fluidoterapia (decisões P1–P5, golden, termo) | `@pm`/`@sm` → ciclo completo; `@analyst` fontes | C-02 como modelo | 1–2 sem | Termo assinado; `ClinicalReviewNotice` removido só após o termo |
| C-06 | `HOMOL-003` Dieta renal | idem | C-05 | 1–2 sem | idem |
| C-07 | Magnésio (hoje contido) | idem | C-02 | a definir | Decisão do dono: entra ou sai do escopo |

### Sprint D — Design system e arquitetura

| ID | Tarefa | Responsável | Depende | Est. | Pronto quando |
|---|---|---|---|---|---|
| D-01 | `ITER-006.1`: tokens, tema escuro nativo, paleta × manual, sem hex literal nem `!important` | squad `design-system` (Brad Frost), `@ux-design-expert`, `@dev` | B-07 | 3 d | AC16–AC19 da ITER-006 |
| D-02 | Tabela evolutiva compartilhada `lab` × `lab-free` | `@architect` define, `@dev` | D-01 | 2 d | Um componente, dois consumidores |
| D-03 | `ITER-006.2`: corte do `parse-laudo` (1.056 linhas) com **prova de Deno antes do gate** | `@architect`, `@dev`, `@qa` | A-09 (deploy da função) | 2 d | `check:edge` e deno verdes |
| D-04 | Quebrar `LaudoUploader.tsx` (992 linhas) com `graphify affected` antes | `@architect`, `@dev` | B-09 | 2 d | Nenhum arquivo > 600 linhas fora de gerados |
| D-05 | Pendências do `@dev` da ITER-006: coerência `ide.configs` × `ideSync` no `core-config.yaml`; referências a `.codex/` no `AGENTS.md` | `@devops` | — | 0,25 d | Sem referência obsoleta |
| D-06 | Decidir sobre o `.git` de ≈ 45 MB (reescrita de histórico) | **[Dono]** decide; `@devops` executa se aprovado | — | 0,5 d | Decisão registrada (recomendo não reescrever agora) |

### Sprint E (Sprint 7) — LGPD e operação

| ID | Tarefa | Responsável | Depende | Est. | Pronto quando |
|---|---|---|---|---|---|
| E-01 | **[Dono]** Decisão #4: prazos de retenção; revisão jurídica da política de privacidade e dos contratos com operadores | Dono; `legal-chief` levanta requisitos | — | ritmo do dono | ADR-003 aprovado |
| E-02 | Retenção e purge auditado; limpeza de reservas e órfãos | `@data-engineer` + `db-sage`, `@dev` | E-01 | 2 d | pgTAP do purge |
| E-03 | Eliminação/anonimização do titular; revisão das FKs `RESTRICT` | `@data-engineer`, `legal-chief` | E-01 | 2 d | Fluxo testado |
| E-04 | CPF: cifrar ou hashear; minimizar o que vai ao provedor de IA | `@architect`, `@data-engineer`, `cyber-chief` | E-01 | 2 d | ADR + migration |
| E-05 | Correção e exclusão de exame concluído, com trilha de auditoria | `@dev`, `@data-engineer` | — | 2 d | Teste de auditoria |
| E-06 | Backup lógico agendado (`pg_dump` via GitHub Actions, armazenamento cifrado), restore testado, RPO/RTO, runbook de deploy/rollback | `@devops` | A-09 | 2 d | Restore executado e documentado |
| E-07 | **[Dono]** D11 log drain/alerta, D9 SMTP próprio (SPF/DKIM/DMARC), D7 captcha, D8 senha vazada | Dono decide; `@devops` ativa; `cyber-chief` valida | — | 1–2 d | Alerta real de `distributed_rate_limit_unavailable` |
| E-08 | Error tracking e cron consolidado em um orquestrador | `@devops`, `@dev` | E-07 | 1 d | Um ponto de entrada de cron |

### Sprint F (Sprint 8) — Produto

Planejar com `@pm *create-epic` partindo de [`prd/VETDORIM_PRD_ECOSYSTEM.md`](prd/VETDORIM_PRD_ECOSYSTEM.md) (de 2026-07-06, precisa ser atualizado ao estado real). Candidatos, em ordem sugerida:

| ID | Entrega | Responsável | Observação |
|---|---|---|---|
| F-01 | Atualizar o PRD ao estado real | `@pm`, `@analyst` | Pré-requisito |
| F-02 | Gestão de clínica e membros; auto-cadastro auditável de veterinário | `@pm` `@sm` `@dev` `@data-engineer` | Resolve a dependência de SQL manual para `clinic_admin` |
| F-03 | SDMA, UPC e gráficos longitudinais no `/lab`; IRIS a partir do histórico | `@dev`, `@ux-design-expert`, `@qa` | Reaproveita a tabela evolutiva (D-02) |
| F-04 | Portal do tutor (hoje só uma casca) | `@pm`, `@ux-design-expert`, `design-chief`, `@dev`, `cyber-chief` | Dado de tutor: LGPD (E-01–E-03) antes |
| F-05 | **[Dono]** Decisão #5: funções do legado (foto pela câmera, imagem, app, Drive) | Dono; `@analyst` | A foto pelo dispositivo já existe (LAB-ING-002) |
| F-06 | **[Dono]** D6: recepção cadastra tutor/paciente pelo app? | Dono; `@pm` | Hoje não pode |

### Sprint G — Re-auditoria e GA

| ID | Tarefa | Responsável |
|---|---|---|
| G-01 | Nova auditoria com graphify, gates e especialistas (segurança, backend, frontend, funcional, arquitetura) | `@aiox-master` com `cyber-chief`, `db-sage`, `design-chief` |
| G-02 | Checklist de lançamento e plano de rollback | `agent-protocols:release-engineer`, `@devops` |
| G-03 | Atualizar `STATUS.md`, PRD e rodar `graphify update .` | `@po`, `@architect` |

## 4. "Em uso no dia a dia": o que precisa estar verdadeiro

Veterinário usando o `/lab` com laudos reais, sem risco evitável:

- [ ] A-01 a A-06 concluídos (produção = repositório, 45 migrations)
- [ ] P0-3, P0-4 e P0-5 fechados em produção, com evidência no `STATUS.md`
- [ ] Clínica com `clinic_admin` (A-04)
- [ ] B-01 e B-02 fechados (nenhum defeito high aberto)
- [ ] Backup lógico rodando e restore testado (E-06)
- [ ] Alerta real chegando à equipe (E-07)
- [ ] `STATUS.md` sem linha contraditória (A-10)

Calculadoras clínicas liberadas ao público: só depois do **termo assinado** (C-02, C-05, C-06). Até lá seguem contidas, e isso não bloqueia o uso do `/lab`.

## 5. Rotina de cada sprint (pronta para colar)

```text
@aiox-master Execute a Sprint <A|B|C|D|E|F> de docs/plano-conclusao-2026-12.md. Abra a story com @sm, valide com @po, implemente com @dev em TDD, @qa *qa-gate no fim. Use graphify affected antes de remover ou mexer em nó com muitas arestas. Nada em produção sem runbook; push só pelo @devops com minha confirmação. Ao fim, atualize docs/STATUS.md com a evidência e rode graphify update .
```

## 6. Riscos

| Risco | Efeito | Mitigação |
|---|---|---|
| Código publicado chama RPC inexistente (N-01) | Falha de escrita no `/lab` em produção | A-01 primeiro; rollback no runbook |
| Dono é o gargalo (17 das 52 tarefas têm **[Dono]**) | A, C e E param | Agrupar pedidos por sessão; `@po` prepara cada decisão em uma pergunta objetiva |
| Aplicar migrations fora da ordem | Quebra de dependência entre ITER-002, 003 e peso | Ordem fixa A-02 → A-05 → A-06 |
| Publicação automática do `main` na Vercel (não verificada) entre as janelas | App da ITER-003 no ar sobre banco só com a ITER-002: cadastro de tutor e paciente falha | A-01 mostra o commit publicado; o `@devops` define, com confirmação do dono, qual commit fica em *Production* entre a A-02 e a A-05 (ponto 16 da story `OPS-001`) |
| Homologação sem fonte lida por agente | Dose clínica errada | Nenhum agente confirma fonte; só o médico-veterinário assina |
| Plano Free sem backup | Perda de dado em incidente | E-06 antes de qualquer purge (E-02) |
