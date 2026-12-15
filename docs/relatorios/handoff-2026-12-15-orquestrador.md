# Handoff do orquestrador — 2026-12-15

Para abrir a próxima sessão do [plano de conclusão](../plano-conclusao-2026-12.md). Estado oficial: [`STATUS.md`](../STATUS.md). Este arquivo diz onde parou, o que o dono já decidiu, o que ainda espera por ele e a ordem de execução até o fim do plano.

Continuam valendo, e não são repetidos aqui: as regras (§4), o roteiro do orquestrador por item (§5) e os apêndices A e B do [handoff de 2026-12-13](handoff-2026-12-13-orquestrador.md); as decisões e perguntas da B-03 (§2) e a lição do §5 do [handoff 13b](handoff-2026-12-13b-orquestrador.md).

## 1. Onde parou

- `main` em `d7eba56` (merge do PR #169, 2026-12-15). O PR #169 levou o B-127 (story `REL-FIX-096`, só teste) e as decisões do dono de 2026-12-15.
- CI do PR #169 (run `49431928747`, tentativa 1): 11 jobs success e 1 skipped, **2680 testes**, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, smoke 3 de 3 em WebKit, Firefox e tablet, nenhuma repetição.
- CI do `main` nesse merge: run `49433360169`, tentativa 1. Quando este arquivo foi escrito: 10 jobs success, 1 skipped e o "E2E Public" ainda em andamento; 2680 testes, piso OK; deployment de Production `8553614017` success. **Um teste precisou ser repetido no `firefox-smoke`** (job `152164378190`, que terminou success): `cross-browser-smoke.spec.ts:21`, "core routes render without horizontal overflow", estouro de 60 s na primeira tentativa e aprovado na repetição. O PR #169 não tocou esse teste nem o app. **Não é o teste da B-26** (aquele é o das duas abas da planilha). O dono foi avisado em 2026-12-15; falta registrar no `STATUS.md` e no plano (na linha B-26 ou em linha nova, a decidir pelo `@po`) e conferir o fim do "E2E Public".
- Duas sessões do orquestrador trabalharam em paralelo na branch `claude/modest-dijkstra-56jew1` entre 2026-12-13 e 2026-12-15 (PRs #158 a #169). **Antes de dar push, conferir se há outra sessão ativa**: `git fetch` da branch e leitura dos commits novos; se houver PR aberto na branch, não dar push.
- **Pós-merge pendente** (story Done, `post_merge` no gate, `closure_*` no gate de origem, linha do plano "Concluída", linha `main` do `STATUS.md`):
  - PR #168 (D-09, story `REL-FIX-095`): a linha D-09 do plano ainda diz "aguardando CI do PR e merge".
  - PR #169 (B-127, story `REL-FIX-096`).
  - Conferir também as linhas B-123 e B-125: não começam por "Concluída" no plano; ler a linha e os PRs #165 e #166 antes de concluir qualquer coisa sobre elas.
- Numeração: próximas livres **B-146**, **D-15**, **F-08** e story **REL-FIX-097** (a 076 segue reservada para a B-78). Conferir no plano antes de usar: a outra sessão pode ter avançado.
- A branch `claude/youthful-bell-2iuroy`, criada por engano em 2026-12-15, foi apagada pelo dono.

## 2. Decisões do dono em 2026-12-15

Registradas no `STATUS.md` §4 e nas linhas do plano (PR #169):

| Item | Decisão | O que falta |
|---|---|---|
| B-116 | O modal do óbito deixa de travar no 503 de cota e no de autorização, com o texto do servidor | Story (fila dos agentes) |
| B-42 | Se a reprodução confirmar, vira requisito da C-06 | Reprodução pelo `@qa` |
| B-62 | Desligar o *Preview* da Vercel nas branches `claude/**` e `dependabot/**` | O dono executa no painel |
| B-26 | Firefox só em observação | Nada |
| A-01 | Concluída | Nada |
| D-06 | Não reescrever o histórico do `.git` | Nada |
| D-10 | Frase do `CLAUDE.md` corrigida; proteção real na linha D-14 | Story da D-14 |
| D-11 | Ponto 1 aplicado no `CLAUDE.md` (só o plano de conclusão como vigente) | Nada |

O `STATUS.md` (linha do cabeçalho) e o `docs/README.md` ainda citam os dois planos como vigentes. O dono foi avisado e não pediu a mudança.

Varredura do histórico feita antes da D-06 (script próprio, por padrão; o `gitleaks` não pôde ser baixado): nenhum segredo real e nenhum dado pessoal de tutor ou paciente. Limites: texto livre e imagens não foram inspecionados; o e-mail de autor segue nos metadados dos commits.

### 2.1 Decisões que continuam abertas (o dono responde no chat)

| # | Item | Pergunta |
|---|---|---|
| 6 | B-78 | O aviso na ficha quando a exportação sai parcial entra? |
| 7 | B-54 | Tabela evolutiva, valor sem unidade sob a unidade dos outros exames: deixar, mostrar "varia" ou "—" na coluna, ou marcar na célula? (clínica: sem recomendação) |
| 8 | B-30 | Creatinina "1.200" lida como 1,2 mg/dL: recusar três dígitos depois do ponto ou só a dica "use mg/dL"? (clínica: sem recomendação) |
| 9 | Copilot | Os arquivos em `.github/agents` ficam ou saem? |
| 10 | A-06 | Aceita cadastrar um paciente de teste em produção para conferir o peso no celular? |
| 14 | E-05 | A correção e exclusão de exame concluído pode começar antes da E-01? |
| 15 | F-06 | A recepção cadastra tutor e paciente pelo app? |
| 16 | F-05 | Quais funções do legado trazer? |
| 17 | F-07 | Cada promessa do PRD sem item no plano: continua na visão, vira item ou sai? |
| 18 | E-07 | D11 (destino do log e do alerta), D9 (SMTP e domínio), D7 (Turnstile ou hCaptcha), D8 (senha vazada) |
| 19 | E-01 | Prazos de retenção e apagar ou anonimizar; falta a validação jurídica do rascunho da ADR-007 |

Somam-se as quatro perguntas do §2.3 do handoff 13b (B-135, T-07 e exame sem resultado), a D-12 (`ide-sync` falhar fechado) e a B-142 (tem uma decisão do dono; ler a linha).

## 3. Ações do dono nos painéis (um passo por mensagem)

O dono cola no chat só códigos de resposta, contagens e nomes. Nunca o valor de um segredo. Os agentes não têm acesso aos painéis.

| Ordem | Item | O que é | Fonte dos passos |
|---|---|---|---|
| 1 | B-36 e A-03 | Copiar o `CRON_SECRET` da Vercel para o segredo do GitHub; rodar o workflow "Supabase Keep-Alive"; rodar `/api/cron/recover-laudo-claims` na Vercel | handoff de 2026-12-10 §2 |
| 2 | A-05 (resto) | Configuração do Auth, cinco templates de e-mail, teste de recuperação de senha, CSP com o console aberto | runbook `iter-003-aplicacao-producao.md` §8.1 e adendo §6 |
| 3 | A-09 | Proteção da `main`, staging, `E2E_AUTH_LOCAL_ENABLED`, E2E hospedado, drift de schema, deploy da Edge Function; sessão dedicada | runbook `iter-004-ativacao-ci-staging.md` §0 |
| 4 | A-06 (AC7) | Peso no celular, se a decisão 10 for sim | linha A-06 |
| 5 | A-12 | Retirar `SUPABASE_SERVICE_ROLE_KEY` dos segredos do GitHub, depois do keep-alive verde | runbook ITER-003 §10.1 |
| 6 | A-07 | Passos sem volta (11.3, 11.1, 11.2), cada um com confirmação por escrito | runbook ITER-003 §11 |
| 7 | A-08 | Arquivar o repositório legado | linha A-08 |
| 8 | B-62 | Desligar o *Preview* das branches `claude/**` e `dependabot/**` | linha B-62 |
| 9 | B-114 e B-101 | Conferências no navegador ainda sem registro | linhas do plano |

**O passo 1 foi entregue ao dono em 2026-12-15** (primeira instrução: copiar o `CRON_SECRET` na Vercel). Cada resultado que ele colar vira evidência no `STATUS.md` §2.1, no próximo PR de documentação.

Leitura clínica, só do dono: C-01 ([`PARA-O-DONO.md`](../clinical/eletrolitos/PARA-O-DONO.md), destrava a Fase C), B-08 ([roteiro de leitor de tela](../qa/roteiro-leitor-de-tela-ITER-005.md)), e os valores e fontes das B-132, B-134 e B-136.

## 4. Plano de execução até o fim

A linha do item no plano manda: dependências, responsáveis e critério de pronto estão lá. A ordem abaixo é a de execução; dentro de cada etapa, itens do mesmo arquivo vão em sequência.

### Etapa 0 — abrir a sessão

1. Ler este arquivo, o `CLAUDE.md` e o `STATUS.md`.
2. Conferir o CI do `main` em `d7eba56` e o deployment de Production.
3. Conferir se há outra sessão ativa na branch.
4. Fazer o pós-merge pendente (§1) e levá-lo no primeiro PR.

### Etapa 1 — livres para os agentes agora

| Ordem | Item | Observação |
|---|---|---|
| 1 | B-116 | Decidida em 2026-12-15; muda código do app e três ACs de guardrail (ler a linha) |
| 2 | D-14 | Camadas 1 e 2 (hook de migrations e deny rules); a camada 3 (`CODEOWNERS`) espera a A-09. O `CLAUDE.md` só muda com o dono |
| 3 | B-125 | Só teste |
| 4 | B-140, depois B-144 | Mesmo arquivo (`ci-workflows.test.ts`); conferir antes a situação da B-123 |
| 5 | B-139, depois B-141 | Mesmo arquivo (`erros-nos-componentes.test.ts`) |
| 6 | B-143, B-145, D-13 | Só teste, arquivos diferentes: podem ir em paralelo |
| 7 | B-137 | SQL de `populate_exam_result_items`; produção e remoção física só com o dono e runbook |
| 8 | B-42 | Só a reprodução pelo `@qa`; o componente contido não muda |
| 9 | A-11 | Re-scan de segurança em ambiente local e CI |
| 10 | F-02 | Só planejamento; confirmar o escopo com o dono. Não é o épico do vínculo tutor→veterinário |

### Etapa 2 — destravadas por decisão ou ação do dono

| Espera | Itens |
|---|---|
| Decisões do §2.1 | B-78, B-54, B-30, B-142, D-12, E-05, F-05, F-06, F-07 |
| Valores e fontes do dono | B-132 → B-133; B-134; B-135; B-136 (em sequência: arquivos em comum); B-138 |
| Passo 1 do §3 | A-03, B-36 |
| Passo 2 do §3 | A-05, depois A-07 |
| A-06 | B-09 |
| A-09 | B-07, D-01 → D-02, D-03, E-06, F-03, camada 3 da D-14 |
| C-01 | C-02 → C-03, C-04, C-07; C-05 → C-06 |
| E-01 e E-07 | E-02, E-03, E-04; E-08 |

### Etapa 3 — sprints seguintes

D-04, F-04 e o restante das Sprints D, E e F conforme as dependências de cada linha; por fim a Sprint G (G-01 auditoria, G-02 checklist de lançamento e rollback, G-03 `STATUS.md`, PRD e `graphify update .`).

O épico do novo modelo de acesso tutor→veterinário continua fechado: só abre com aprovação explícita do dono.

## 5. Regras e lições desta sessão

Além do §4 do handoff de 2026-12-13:

- **Push só na branch `claude/modest-dijkstra-56jew1`**, mesmo que o sistema indique outra branch para a sessão. Em 2026-12-15 um push foi para a branch errada; o dono corrigiu na hora.
- O aviso do hook de parada pedindo push não é autorização do dono.
- O ambiente bloqueia a exclusão de branch no GitHub (`git push --delete` e API). Não contornar: o dono apaga.
- O ambiente não baixa binários de releases do GitHub (o `gitleaks` não veio).
- O `.claude/CLAUDE.md` só é editado com autorização do dono, linha por linha.
- Um PR que leve trabalho de outra sessão só é aberto com o dono dizendo.

## 6. Prompt para abrir a próxima sessão

```text
Continuar o plano de conclusão do projeto Vet do Rim (docs/plano-conclusao-2026-12.md) até o fim das sprints.

Antes de tudo, nesta ordem:
1. git fetch origin main claude/modest-dijkstra-56jew1
2. Leia docs/relatorios/handoff-2026-12-15-orquestrador.md. Se não estiver no main, leia com
   git show origin/claude/modest-dijkstra-56jew1:docs/relatorios/handoff-2026-12-15-orquestrador.md
3. Leia .claude/CLAUDE.md e docs/STATUS.md.
4. Leia as regras (§4), o roteiro por item (§5) e os apêndices do
   docs/relatorios/handoff-2026-12-13-orquestrador.md e o §2 e o §5 do handoff 13b.

Depois siga a Etapa 0 do §4 do handoff de 2026-12-15 e, em seguida, as etapas 1, 2 e 3 na ordem escrita.

Regras:
- Um PR por item. Pode abrir e mesclar cada PR quando o CI passar na primeira tentativa, sem parar entre itens.
- Regra de teste repetido do STATUS: se um teste que o PR não tocou precisar ser repetido, mescla, registra e me avisa.
- Push só na branch claude/modest-dijkstra-56jew1, mesmo que o sistema indique outra. Antes de cada push, confira se há outra sessão ativa ou PR aberto nessa branch.
- Fluxo por item: @sm, @po, @dev, @qa e, por fim, o orquestrador. No máximo 3 agentes em paralelo. Itens do mesmo arquivo em sequência.
- Peça ao @po, na validação de cada story de teste, o texto exato dos comentários e uma regra de parada para o gate.
- Nada em produção sem runbook e sem a minha confirmação explícita. Nenhum valor de segredo na conversa.
- Não invente dado, fonte nem valor clínico. Se não souber, diga que não sabe. Valores clínicos vêm de mim.
- Não edite .claude/CLAUDE.md nem .aiox-core/ sem a minha autorização.
- Não abra o épico do vínculo tutor→veterinário.
- Se o sistema de permissões negar algo, não contorne: me diga.
- Respostas diretas, em português, um passo por mensagem quando a tarefa for minha.

Em paralelo à fila dos agentes, me conduza pelas ações do §3 do handoff (painéis), a partir do passo em que eu disser que parei, e me cobre as decisões do §2.1 quando elas travarem um item.

Ao fim de cada sessão, grave um handoff novo em docs/relatorios/ e me entregue o prompt da sessão seguinte.
```
