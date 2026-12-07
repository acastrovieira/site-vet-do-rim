# Handoff da Sprint B (provisório)

Material de trabalho para continuar a Sprint B em outra conversa. **Esta branch não é mesclada** e não vai para produção.

- `patches/b70/`: trabalho local do B-70 (story `REL-FIX-030`), 7 commits sobre `e30e002`. O gate do `@qa` (CONCERNS) **não está aqui**: o commit dele foi negado pelo sistema de permissões e precisa ser refeito pelo `@qa`.
- `patches/b41/`: trabalho local do B-41 (story `LAB-FIX-016`), 7 commits sobre `e30e002`. O mesmo vale para o gate do `@qa`.
- `tools/`: scripts do orquestrador (`pm.py`, `run_pm.sh`, `watch-ci.sh`) e modelos de briefing dos agentes. Os caminhos dentro deles apontam para o scratchpad da sessão antiga; ajuste antes de usar.

Para aplicar um patch: `git worktree add -b local/b70 <dir> e30e002` e `git -C <dir> am <caminho>/patches/b70/*.patch`. Depois, `git -C <dir> rebase origin/main`.

O `HANDOFF.md` completo (estado, fila e prompt para a nova conversa) entra nesta mesma branch quando os itens em andamento fecharem.
