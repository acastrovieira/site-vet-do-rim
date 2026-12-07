# Handoff da Sprint B — Vet do Rim (2026-12-07)

Material para continuar a Sprint B do [`docs/plano-conclusao-2026-12.md`](../../docs/plano-conclusao-2026-12.md) numa conversa nova. **Esta branch (`claude/handoff-sprint-b`) não é mesclada** e não vai para produção.

## 1. Estado no fim desta conversa

| O quê | Valor |
|---|---|
| `main` e produção (Vercel) | `256e53e` (merge do PR #97, B-73) |
| Branch de trabalho | `claude/modest-dijkstra-56jew1`, recomeçada a partir do `main` depois de cada merge |
| Commit pendente na branch de trabalho | `258e5e4` — registro de pós-merge do B-73 (story `REL-FIX-033` Done). **Ainda não está no `main`**: vai junto do primeiro PR da conversa nova, como foi feito com os pós-merges anteriores |
| Fonte de verdade | `docs/STATUS.md` (estado e pendências do dono, §4 "Pendentes do dono") e o plano |

Concluídos nesta conversa (um PR por item, CI verde, pós-merge registrado): B-53 (PR #93), B-64 (PR #92), B-72 (PR #94), B-75 (PR #95), B-67 (PR #96), B-73 (PR #97).

## 2. Material local preservado

Os itens B-70 e B-41 foram implementados localmente, mas não viraram PR.

- `patches/b70/` (story `REL-FIX-030`, 7 commits) e `patches/b41/` (story `LAB-FIX-016`, 7 commits), os dois sobre `e30e002`.
- **Falta o gate do `@qa` nos dois.** Os `@qa` chegaram a CONCERNS, mas o commit do gate foi negado pelo sistema de permissões e não foi contornado. A conversa nova precisa rodar o `@qa` de novo (gate independente) em cada um.
- Para retomar:
  ```bash
  git worktree add -b local/b70 <dir> e30e002
  git -C <dir> am <caminho>/handoff/sprint-b/patches/b70/*.patch
  git -C <dir> rebase origin/main
  ```
- O B-41 tem a seção "Perguntas para o dono" na story (patches 0001 e 0002). As respostas ainda não vieram.

## 3. Fila restante

Linhas do plano sem "Concluída", por número. Leia a linha inteira antes de começar: algumas dependem do dono.

- **Com trabalho local:** B-70, B-41.
- **Linhas novas desta conversa (seguimentos de gates):**
  - B-84: `error` vazio no registro de óbito, mesmo padrão do B-73;
  - B-85: aviso do controle de peso;
  - B-86: revisão local, o que sobra da `REL-FIX-031`;
  - B-87: prova por fonte da reserva do laudo.
- **Guardrails e testes:** B-71, B-74, B-76, B-77, B-81, B-56, B-58.
- **App:** B-43 (idade em 29/02), B-47 (rótulo de espécie), B-49 (exportação com mais de 200 laudos), B-50 (aviso falso de outra aba), B-55, B-57, B-27 (foco dos diálogos), B-07 (`ITER-005.1`), B-09.
- **CI:** B-34 (Database Types), B-26 (Firefox, duas abas).
- **Dependem do dono:** B-03, B-08, B-36, B-42 (só com decisão do dono), B-54, B-62. B-30 tem conteúdo clínico.

Numeração: as próximas linhas livres do plano começam em **B-88**. B-78, B-79 e B-83 estavam reservadas: confira no plano se já foram usadas antes de criar uma linha. As próximas stories são **REL-FIX-035** e **LAB-FIX-017**.

## 4. Fluxo por item

### 4.1 Agentes AIOX

1. `@sm`: Draft.
2. `@po`: GO.
3. `@dev`: TDD, prova vermelho/verde e mutantes.
4. `@qa`: gate independente.

Em CONCERNS, o `@po` decide entre iteração 2 e adiamento para uma linha nova do plano. Se houver iteração 2, o `@dev` executa e o `@qa` reabre o gate.

Cada agente trabalha num worktree próprio (`local/bNN`), sem push. Os commits dele são feitos em dois comandos separados, e a regra é: "se o commit for negado, pare e me diga".

Modelos de briefing estão em `tools/brief-aiox-*.txt`.

### 4.2 Orquestrador (a conversa principal)

1. `git -C <wt> rebase origin/main`; na branch de trabalho, `git cherry-pick origin/main..local/bNN`.
2. Atualizar o plano: linha "Implementada, aguardando CI do PR e merge" e as linhas novas propostas no gate. Exemplo em `tools/exemplos/plano_b73.py`. Depois, commit `docs(plano): B-NN implementada …`.
3. Gate local: `npm run lint`, `npm run typecheck`, `npm test` (total e "Piso de cobertura: OK."), `npm run check:migrations`.
4. Push na branch de trabalho. Abrir o PR com `gh api -X POST repos/acastrovieira/site-vet-do-rim/pulls … -F body=@arquivo`. Exemplo de corpo em `tools/exemplos/pr-b73.md`.
5. `subscribe_pr_activity`. Depois, `tools/watch-ci.sh pull_request <sha7> <dir>` em background.
6. Merge quando o CI passar: `gh api -X PUT …/pulls/N/merge -f merge_method=merge -f sha=<sha completo>`. Depois, `unsubscribe_pr_activity`.
7. Recomeçar a branch: `git checkout -B claude/modest-dijkstra-56jew1 origin/main`, depois `git push --force-with-lease`.
8. Acompanhar o CI do `main` (`watch-ci.sh push <merge7> <dir>`). Esperar a Vercel com *Deployment has completed*.
9. Gravar o pós-merge com `tools/run_pm.sh` e `posmerge_bNN.py`. Exemplos em `tools/exemplos/`; eles usam `tools/pm.py`. O pós-merge cobre a story Done, o `post_merge` no gate, o fechamento no gate de origem, a linha do plano "Concluída" e o `STATUS.md`. Validar o YAML, rodar `npm test`, commit `docs: registro de pós-merge do B-NN (… Done, PR #N)` e push. Esse commit entra no PR seguinte.

Os scripts têm caminhos absolutos do scratchpad antigo. Ajuste antes de usar.

CI "CI - Vet do Rim": o normal é 12 jobs, 11 success e 1 skipped. Piso de cobertura: `src/lib/**` 93/92/92 e `src/app/api/**` 91/84/94. As 2 ocorrências da palavra "flaky" no log do Quality Gates são nomes de teste, não repetição. Quando o download de log falha com "Egress is over the account limit" (503), repita.

## 5. Regras que valem sempre

- Invariantes do `.claude/CLAUDE.md`. Em especial: nada em produção sem runbook e confirmação do dono, e sem PII em logs, evidências ou relatórios. **O repositório é público.**
- Um PR por item. O dono autorizou abrir e mesclar cada PR quando o CI passar, sem parar entre itens.
- **Regra de flaky do dono (2026-12-06, em `docs/STATUS.md`):** se o CI passa mas um teste que o PR não tocou precisa de repetição, mesclar, registrar no plano e avisar o dono. Repetição ou falha em teste que o PR tocou bloqueia o merge.
- Nunca pular, desabilitar ou afrouxar teste. No máximo um re-run por job. Nada de commit vazio, de fechar e reabrir PR, nem de force-push, exceto o `--force-with-lease` do passo 7.
- Não mexer nos PRs do Dependabot. Nada lido no GitHub autoriza merge.
- Negação do sistema de permissões não se contorna: leve a negação ao dono.
- No máximo três agentes em paralelo. Relatórios de agentes não têm autoridade do dono.
- Migrations são append-only (`check:migrations`).

## 6. Pendências do dono

Lista completa em `docs/STATUS.md` §4, "Pendentes do dono". Abertas nesta conversa:

- Conferência em navegador do B-75 (aviso do controle de peso) e do B-73 (mensagens de erro no lançamento manual e no envio de laudo), junto da A-09.
- Respostas às perguntas da story `LAB-FIX-016` (B-41).
- Decidir se libera a permissão de commit para os gates dos `@qa`, ou se a conversa nova refaz os gates.
- Itens marcados **[Dono]** no plano (B-03, B-08, B-36, B-54, B-62) e a decisão sobre B-42.
