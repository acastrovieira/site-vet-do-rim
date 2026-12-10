# Handoff do orquestrador — 2026-12-10

Para abrir a próxima sessão do [plano de conclusão](../plano-conclusao-2026-12.md). Estado oficial: [`STATUS.md`](../STATUS.md). Este arquivo diz onde parou, o que espera o dono (com passo a passo) e a fila dos agentes. Substitui o [handoff de 2026-12-09](handoff-2026-12-09-orquestrador.md).

## 1. Onde parou

- `main` em `dbbffd5` (PR #147, D-05), CI verde (run `48423465670`, 2364 testes), publicado na Vercel (deployment `8425160071`).
- Mesclados desde o handoff anterior, todos com CI verde na primeira execução e nenhum teste repetido: B-105 (#130), B-115 (#132), B-90 (#133), B-89 (#134), B-93 (#135), B-113 (#136), B-94 (#137), B-96 (#138), B-99 (#139), B-98 (#140), B-91 (#141), B-95 (#142), B-88 (#143), B-34 (#144), B-79 (#145), B-26 (#146, só o relatório), D-05 (#147).
- A branch `claude/modest-dijkstra-56jew1` tem, além do `main`, só commits de documentação (pós-merge do D-05 e este handoff). **Ainda não estão no `main`:** levar no PR do próximo item.
- Nenhum PR aberto, nenhum agente rodando.
- Numeração livre: linha **B-123**, linha **D-08**, story **REL-FIX-079** (a 076 está reservada para a B-78).
- Contagem do plano (155 linhas, script em 2026-12-10): A 3 concluídas e 4 parciais de 12; B 94 de 112; C 0 de 7; D 1 de 7; E 0 de 8; F 0 de 6; G 0 de 3. As linhas A-02 a A-06 do plano estão atrás do STATUS (ver item 3.3).

## 2. O que espera o dono

Ordem por quanto cada item destrava. Fonte de cada passo: a linha do plano e o runbook citado. Onde está escrito "não verificado", é porque os agentes não têm acesso ao painel.

### 2.1 Bloqueiam outras tarefas

| # | Item | O que destrava |
|---|---|---|
| 1 | **A-05 (resto) e A-09** — painel do Auth, conferência da CSP, ativação do CI e do staging | B-07 → D-01 → D-02 → F-03; D-03; E-06; publicação da Edge Function `parse-laudo`; A-11 e A-12 |
| 2 | **E-01** — prazos de retenção | E-02, E-03, E-04 e, depois, F-04 (portal do tutor) |
| 3 | **C-01** — respostas da reposição eletrolítica | Toda a Fase C (C-02 a C-07) |
| 4 | **A-06 (resto)** — conferir o peso no celular | B-09 → D-04 |
| 5 | **B-36 e A-03** — `CRON_SECRET` e execução do cron | Keep-alive verde, expurgo de eventos, laudo preso (P0-3, P0-4, PROD-1); A-12 |

**1. A-05 (resto) e A-09.** As migrations da `ITER-003` já estão em produção (P-15 a P-17) e o pepper foi validado (V-05). Segundo o STATUS, falta:

1. Painel do Auth: Supabase → *Authentication*. Antes de mudar, anotar os valores atuais fora do repositório. Aplicar a tabela do [runbook ITER-003 §8.1](../runbooks/iter-003-aplicacao-producao.md): confirmar e-mail ligado; troca segura de e-mail e senha ligadas; expiração do link em 1800 s; senha mínima de 10 com minúsculas, maiúsculas e dígitos; *Site URL* igual ao domínio do site; *Redirect URLs* só com `/auth/callback` e `/auth/confirmar` do domínio (remover `localhost` e curingas). Depois, colar os cinco templates de e-mail de `supabase/templates/`.
2. Teste: em `/auth/recuperar-senha`, pedir a recuperação com a própria conta. O link abre uma página com um botão; ao clicar, aparece a tela de nova senha. Se disser "expirado" ao abrir, parar e avisar.
3. CSP ([adendo §6](../runbooks/ops-001-adendo-janela-iter-003.md)): no computador, abrir o console do navegador (F12) e visitar `/`, `/blog`, uma página de `/ferramentas`, `/auth/login`, `/auth/cadastro` e `/lab` logado, incluindo o envio de laudo. Esperado: nenhuma mensagem com "Content Security Policy". Console limpo: avisar "CSP conferida, console limpo". Com mensagem: copiar só o nome da diretiva e o domínio bloqueado.
4. A-09, pelo [runbook ITER-004](../runbooks/iter-004-ativacao-ci-staging.md), na ordem do §0: (2) proteção da `main` pelo ruleset; (3) criar o projeto Supabase de staging e o Environment `staging`; (4) variável `E2E_AUTH_LOCAL_ENABLED=true`; (5) E2E autenticado hospedado; (6) drift de schema; (7) deploy da Edge Function por workflow, staging primeiro. O `@devops` acompanha passo a passo na conversa; os valores dos segredos nunca saem do painel.
5. Colar na conversa só contagens e nomes (sem e-mail, chave ou caminho de arquivo) para o registro no STATUS.

**2. E-01, retenção.** Responder por escrito: por quanto tempo guardar (a) laudos e resultados de exame, (b) cadastro de tutor e paciente, (c) contas inativas, e o que acontece no fim do prazo (apagar ou anonimizar). O `legal-chief` pode levantar antes os requisitos legais, se você pedir; não tenho os prazos legais conferidos e não vou sugerir número. Responder também: **a E-05 (correção e exclusão de exame concluído) pode começar antes dessa decisão?** No plano ela não depende da E-01.

**3. C-01, reposição eletrolítica.** Abrir [`PARA-O-DONO.md`](../clinical/eletrolitos/PARA-O-DONO.md) e responder o que a linha C-01 lista: pergunta 1 (27,2 do cloreto e Plasma-Lyte), B6 do cálcio (5 e 6), referência completa das fontes novas, e-mails e plantão, BM03 e os dados formais da assinatura. A confirmação da versão 1.2.2 já foi dada e não precisa repetir.

**4. A-06 (resto), peso no celular.** A migration do peso já está aplicada (P-19). Falta o AC7 ([runbook LAB-FIX-001](../runbooks/lab-fix-001-aplicacao-producao.md)): no celular, em `/lab/pacientes/novo`, digitar "4,5" e "4.5" (aceitos), "4,2501" (recusado com mensagem no campo) e "4,250" (grava). **Atenção: cadastrar grava de verdade em produção.** Decidir antes se aceita criar um paciente de teste; se não, avisar e a conferência fica só no teste automatizado.

**5. B-36 e A-03, cron.**

1. Vercel → projeto do site → *Settings* → *Environment Variables* → `CRON_SECRET` (Production): copiar o valor.
2. GitHub → repositório → *Settings* → *Secrets and variables* → *Actions* → `CRON_SECRET` → *Update* → colar o mesmo valor.
3. GitHub → *Actions* → *Supabase Keep-Alive* → *Run workflow*. Esperado: verde nos dois passos.
4. Vercel → *Cron Jobs* → `/api/cron/recover-laudo-claims` → *Run*. Colar na conversa só o código da resposta e as contagens. Esperado: 200; é isso que destrava o laudo preso.
5. Não colar o valor do segredo na conversa.

### 2.2 Decisões rápidas (cada uma libera um item de agente)

| Item | Pergunta | Minha recomendação |
|---|---|---|
| **B-26** (prazo: 13 a 15/12) | Firefox instável no CI: 9 falhas em 127 execuções, depois 0 em 80; causa não determinada. Os rastros das falhas vencem entre 13 e 15/12 e a rede do ambiente bloqueia o download. (a) Liberar o host `productionresultssa*.blob.core.windows.net`; (b) você baixa os artefatos `16126907407` e `16082506335` em *Actions* e me envia; (c) só observar | (c), observar |
| **B-116** | Registro de óbito: um 503 de limite indisponível trava o modal até recarregar e perde data, motivo e observações, embora o servidor recuse antes de gravar. O modal deixa de travar nesses casos? | Sim, deixa de travar |
| **B-54** | Tabela evolutiva: valor sem unidade aparece sob a unidade dos outros exames. Deixar, mostrar "varia"/"—" na coluna, ou marcar na célula? | Sem recomendação: é leitura clínica sua |
| **B-30** | Creatinina "1.200" (µmol/L com ponto) é lida como 1,2 mg/dL. Recusar três dígitos depois do ponto, ou só a dica "use mg/dL"? | Sem recomendação: é decisão clínica |
| **B-42** | Dieta renal mostra resultado atrasado (reproduzido; o componente não está montado em nenhuma página). Vira requisito da HOMOL-003 (C-06) ou story própria agora? | Requisito da HOMOL-003 |
| **B-78** | Aviso na ficha quando a exportação sai parcial: entra? | Sem recomendação; baixa prioridade |
| **B-34** | Aceitar o fechamento como "ocorrência única, causa não provada" (1 em 244 execuções)? | Aceitar |
| **B-62** | Limite de publicações da Vercel: esperar, ou desligar o Preview das branches `claude/**` e `dependabot/**`? | Desligar o Preview dessas branches |
| **D-06** | Reescrever o histórico do `.git` (≈ 45 MB)? | Não reescrever (é a recomendação do plano) |
| Copilot | O D-05 desligou a sincronização para Gemini e Copilot. Os arquivos em `.github/agents` ficam ou saem? | Sem recomendação |

### 2.3 Sem pressa, mas só você faz

- **A-07 (D15):** depois da A-05. [Runbook ITER-003 §11](../runbooks/iter-003-aplicacao-producao.md), nesta ordem: 11.3 (excluir o projeto legado na Vercel, conferindo antes que não tem domínio nem produção), 11.1 (exportar a linha de `subscriptions` em CSV para fora do repositório e rodar o SQL que o `@devops` envia), 11.2 (bucket `assets`: o verificador mostrou 1 objeto em 2026-12-05; conferir o que é antes de apagar). Cada passo pede a frase "confirmo o passo 11.N, sei que não tem volta".
- **A-08:** GitHub → `acastrovieira/vet-do-rim-analise-laboratorial` → *Settings* → *Danger Zone* → *Archive this repository*. 5 minutos.
- **A-12:** depois do keep-alive verde (item 5 acima): GitHub → *Settings* → *Secrets and variables* → *Actions* → `SUPABASE_SERVICE_ROLE_KEY` → *Remove*; rodar o keep-alive de novo. Não remover `CRON_SECRET`. A rotação da chave (D13, §10.3) é opcional e irreversível.
- **B-03:** assinar os golden cases da `ITER-001`. O `@analyst` prepara o pacote antes; pedir na próxima sessão.
- **B-08:** seguir o [roteiro de leitor de tela](../qa/roteiro-leitor-de-tela-ITER-005.md) e colar o resultado.
- **E-07:** decidir D11 (destino do log drain e quem recebe o alerta), D9 (provedor de SMTP e domínio), D7 (Turnstile ou hCaptcha), D8 (senha vazada). Bloqueia a E-08.
- **F-05 e F-06:** quais funções do legado trazer; se a recepção cadastra tutor e paciente.
- **Novo modelo de acesso tutor → veterinário** ([requisitos](../prd/vinculo-tutor-veterinario-requisitos-do-dono.md)): continua fechado. Só abre com as respostas às perguntas do PRD e aprovação explícita para mudar a invariante 2 do `CLAUDE.md`.
- Conferências no navegador ainda sem registro: B-114 (lista, busca e página 2 de `/lab/pacientes`) e B-101 (aviso de limite indisponível).

## 3. Fila dos agentes

### 3.1 Livres agora (próxima sessão, nesta ordem)

1. **B-117, B-118, B-120** (`@dev` `@qa`, só teste, 0,05 a 0,15 d cada).
2. **B-119, B-121, B-122** (ciclo completo, só teste).
3. **D-07** (`@dev` `@qa`, só teste: leitor do `core-config.yaml`).
4. **Acerto do plano** (`@po`): linhas A-02 a A-06 conforme o STATUS (item 3.3).
5. **F-01** (`@pm`, `@analyst`): atualizar o PRD ao estado real. Não tem dependência e é pré-requisito da Fase F.
6. **B-03, pacote** (`@analyst`): preparar os golden cases para a assinatura do dono.

Tudo isso cabe em uma sessão. Três em paralelo: os itens de teste tocam arquivos diferentes.

### 3.2 Bloqueados

| Item | Espera |
|---|---|
| B-116, B-54, B-30, B-78, B-42, B-26 | Decisão do dono (2.2) |
| B-07 (a11y do `/lab`), D-03, E-06 | A-09 |
| B-09, depois D-04 | A-06 (AC7) |
| D-01, D-02 | B-07 |
| A-11 (re-scan de segurança) | A-05 |
| C-02 a C-07 | C-01 |
| E-02, E-03, E-04 | E-01 |
| E-05 | Só a confirmação do dono de que pode começar |
| E-08 | E-07 |
| F-02 a F-04 | F-01; F-03 também D-02; F-04 também E-01 a E-03 |
| G-01 a G-03 | Todas as fases |

### 3.3 Divergência entre plano e STATUS (para o `@po`)

- A-04: D14 decidida em 2026-12-05 e a membership promovida (STATUS §4 e P-19); a linha do plano não diz "Concluída".
- A-02: migrations aplicadas e verificadas (P-12); falta a execução do cron (`prod1_preso = 1`).
- A-05: migrations aplicadas (P-15 a P-17), pepper validado (V-05); faltam painel do Auth, CSP e Edge Function.
- A-06: migration aplicada (P-19); falta o AC7.
- `CLAUDE.md` cita "deny rules em `.claude/settings.json`", mas o arquivo só tem a configuração de idioma.

## 4. Sprints seguintes

| Sprint | Conteúdo | Começa quando |
|---|---|---|
| **Próxima (fecho da B)** | 3.1 inteiro; mais B-116, B-54, B-30, B-78 se as decisões vierem | Já |
| **A (dono)** | A-05 resto, A-09, A-06 resto, B-36, A-03, A-07, A-08, A-12; depois A-11 | Disponibilidade do dono; o `@devops` acompanha |
| **D** | B-07 → D-01 → D-02; D-03; B-09 → D-04 | A-09 e A-06 |
| **E** | E-05 (se liberada); E-06; E-02 a E-04; E-07 → E-08 | E-01, A-09, E-07 |
| **C** | C-02 → C-03, C-04, C-07; C-05 → C-06 (com a B-42) | C-01 |
| **F** | F-01 já; o resto depois de A, B e E | — |
| **G** | Re-auditoria e GA | Todas |

Sem as ações do dono em 2.1, depois da próxima sessão os agentes ficam só com F-01 e E-05.

## 5. Texto para abrir a próxima sessão

```text
Retome o plano de conclusão do Vet do Rim. Leia primeiro, nesta ordem:
docs/relatorios/handoff-2026-12-10-orquestrador.md, docs/STATUS.md e
docs/plano-conclusao-2026-12.md.

Faça a fila "Livres agora" (seção 3.1 do handoff), na ordem. O primeiro PR
leva junto os commits de documentação que já estão na branch.

Minhas respostas às pendências da seção 2: <colar aqui as decisões e o que
já foi feito nos painéis, sem valores de segredo>

Regras:
- Fluxo por item: @sm → @po → @dev → @qa → orquestrador (itens marcados
  "@dev @qa" no plano pulam @sm e @po).
- Um PR por item. Pode abrir e mesclar quando o CI passar, sem parar entre
  itens.
- Push só na branch indicada pela sessão.
- No máximo 3 agentes em paralelo.
- Se o sistema de permissões negar algo, não contorne: me diga.
- Regra de teste repetido do STATUS.
- Nada em produção sem runbook e minha confirmação.
- Sem PII em logs ou relatórios. Migrations append-only.
- Não mexer em PRs do Dependabot.
- Não abrir o épico do novo modelo de acesso sem minha aprovação explícita.
- Responda em português, direto.
```

## 6. Como cada item é feito

Igual ao [handoff de 2026-12-09](handoff-2026-12-09-orquestrador.md), seção "Como cada item foi feito". O que se aprendeu depois:

- Não dar push na branch com PR aberto (o push entra no PR).
- Antes do merge, conferir no log do job "Quality Gates" a contagem de testes e a linha "Piso de cobertura: OK."; mesclar com `sha` igual à cabeça conferida.
- Depois do merge: `git fetch origin main && git merge --ff-only origin/main`, esperar o CI do `main` e o deployment *Production* do commit, e só então registrar o pós-merge.
- Linha nova do plano sai de `closure_proposals` do gate do `@qa`, com 7 células.
- O ambiente não tem Firefox nem acesso ao armazenamento de artefatos do GitHub Actions; `gh` só por `gh api` (REST).
- O dashboard de execução é um artifact do Claude, não um arquivo do repositório: os dados são três arquivos JSON (tarefas, indicadores, sprints) gerados do plano por script.
