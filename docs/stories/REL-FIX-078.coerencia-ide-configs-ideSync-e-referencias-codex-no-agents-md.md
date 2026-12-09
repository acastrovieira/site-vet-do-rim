# REL-FIX-078 — `core-config.yaml`: `ide.configs` e `ideSync.targets` dizem a mesma coisa; `AGENTS.md` deixa de apontar para `.codex/`

**Status:** Draft
**Tipo:** configuração e documentação de framework (SDC); sem código de produto · **Data:** 2026-12-09
**Origem:** item **D-05** de `docs/plano-conclusao-2026-12.md:194`; "Pendências abertas pelo @dev" da `ITER-006` (`docs/stories/ITER-006.limpeza-e-design-system.md:661-665`, 1ª e 2ª pendências) e item 4 e 5 das divergências do mesmo arquivo (`:574-575`).
**Base da medição:** `origin/main` em `9c5814d`, worktree `/home/user/wt/d05`, branch local `local/d05`.
**Executor:** `@devops` (como diz o plano) com `@dev` se o @po preferir; gate `@qa` · **Estimativa:** **0,25 d** (a do plano; não medida).
**Dependência:** nenhuma.
**Numeração:** `REL-FIX-078` indicada pelo orquestrador (074 a 077 usadas, 076 reservada).
**Sem banco, migration, rota, tela ou E2E.** Toca no máximo `.aiox-core/core-config.yaml` (L3), `AGENTS.md` (raiz) e, se o @po aprovar o guardrail, um teste novo em `web/tests/unit/guardrails/`.
**CodeRabbit:** o CLI roda só no WSL do dono; não exigido aqui.

## Problema

A `ITER-006` (Onda 5, D3) removeu `.agent/`, `.antigravity/`, `.codex/`, `.cursor/` e `.kimi/` do repositório e desligou os alvos correspondentes. O `@dev` dela deixou duas pendências abertas por escrito (`ITER-006...md:663-664`); este item as fecha.

### Medido em `9c5814d` (comandos rodados nesta sessão)

**1. `ide.configs` × `ideSync.targets` (`.aiox-core/core-config.yaml`).** `ide:` em `:45`, `selected` em `:48-49` (só `claude-code`), `configs` em `:50-59`; `ideSync:` em `:309`, `targets` de `:312` a `:341`. Cruzei cada alvo de `ideSync.targets` com a chave de mesmo nome em `ide.configs` (script com o pacote `yaml` de `web/node_modules`):

| Alvo (`ideSync.targets`) | `enabled` | `ide.configs` | Resultado |
|---|---|---|---|
| `claude-code` | `true` | `true` | ok |
| `codex` | `false` | `false` | ok |
| `gemini` | `true` (`:322-325`) | `false` (`:53`) | **diverge** |
| `github-copilot` | `true` (`:326-329`) | `false` (`:58`) | **diverge** |
| `cursor` | `false` | `false` | ok |
| `antigravity` | `false` | `false` | ok |
| `kimi` | `false` | sem chave | ok (nenhuma chave a comparar) |

São **2 divergências**: `gemini` e `github-copilot`. As chaves `vscode`, `zed` e `claude-desktop` de `ide.configs` não têm alvo em `ideSync` (não divergem).

O que cada divergência faz de fato:

- **`gemini`**: o alvo grava em `.gemini/rules/AIOX/agents` (`:323`). `.gemini/` está no `.gitignore:44` e **não existe** na árvore (`ls .gemini`: ausente). Com `enabled: true` e `failOnDrift: true`, o `ide-sync` recriaria a pasta (ignorada pelo git) a cada `sync`.
- **`github-copilot`**: o alvo grava em `.github/agents`, que **existe e é versionado** (12 arquivos, `git ls-files .github/agents`; a D3 da `ITER-006` manda manter). Aqui o `enabled: true` do `ideSync` bate com a realidade do repositório e o `false` de `ide.configs` é que está em desacordo (`ITER-006...md:574`).

**2. Referências a `.codex/` no `AGENTS.md` da raiz.** `grep -n 'codex' AGENTS.md` dá 2 linhas, ambas em desuso porque `.codex/` não existe mais (`ls -d .codex`: ausente; `.gitignore:49` o ignora):

- `AGENTS.md:52`: "Use `/skills` e selecione `aiox-<agent-id>` vindo de `.codex/skills` ...".
- `AGENTS.md:55`: "... (fallback: `.codex/agents/`) ...".

Fora essas, o arquivo diz "Codex CLI" em `:1`, `:3` e `:51` (3 ocorrências de `Codex`, sem barra de pasta). `web/AGENTS.md`: **0** ocorrências de `codex`. O bloco `shortcuts` (`:48-69`) é "AIOX-MANAGED"; nada em `.aiox-core` reescreve `AGENTS.md` sozinho fora de `validate-codex-integration.js`, `validate-paths.js` e dos modelos `ide-rules/*-rules.md` (nenhum é chamado por `package.json`, CI ou testes; ver Riscos).

**3. Outras referências a `.codex` no repositório** (`grep -rIln '\.codex'`, sem `node_modules`/`.git`/`package-lock`): `.gitignore:49` (**intencional**, impede a volta da pasta), o comentário de `web/tests/unit/guardrails/scripts-workflows-e2e.test.ts:567` (histórico correto), docs históricas (`docs/stories/ITER-006...`, `AUDIT-001...`, `docs/qa/gates/ITER-006-...yml`, `docs/architecture/cortes-iter-006.md`, `docs/_archive/*`, `docs/STATUS.md`, `docs/plano-conclusao-2026-12.md`) e scripts/dados de framework L2/L3 (`.aiox-core/infrastructure/scripts/{validate-codex-integration,validate-paths,repair-agent-references}.js`, `codex-skills-sync/*`, `ide-sync/{index.js,README.md}`, `.aiox-core/development/tasks/devops-pro-access-grant.md`, `.aiox-core/data/entity-registry.yaml` (25 linhas), `.aiox-core/product/templates/ide-rules/codex-rules.md`). **Nenhum desses é "referência obsoleta" no sentido do critério** (histórico, ignore intencional ou ferramenta que regenera a pasta se o alvo for religado); ver "Fora de escopo".

**4. Quem consome as chaves** (`grep -rIn` em `.aiox-core`, `web`, `.github`, `package.json`):

- `ideSync`: `.aiox-core/infrastructure/scripts/ide-sync/index.js:117-118` (`{ ...defaultConfig, ...config.ideSync }`: o `targets` do arquivo **substitui** o padrão do script) e `.aiox-core/cli/commands/config/index.js:334` (só exibe).
- `ide` (`configs`/`selected`): `.aiox-core/cli/commands/config/index.js:413` (só exibe, `l4.ide = config.ide`) e a task `.aiox-core/development/tasks/plan-create-context.md:90,661` (texto, cita `ide.selected`). **Nenhum código lê `ide.configs`.**
- `web/tests`, `web/scripts`, `.github/workflows`, `package.json` (raiz e `web`): **0** referências a `core-config`. O `check:predeploy` e o CI não leem esse arquivo.
- `.aiox-core/install-manifest.yaml:183-186` guarda `sha256:5dd27ca7...` e `size: 11495` para `core-config.yaml`; o arquivo de hoje tem 10595 bytes e outro hash (`a512af18...`): o manifesto **já está defasado** desde a `ITER-006`, e nenhum gate o lê (`grep` em `web/tests`, `web/scripts`, workflows e `package.json`: 0). Não é parte deste item.

**5. Fronteiras e deny rules.** `.aiox-core/core-config.yaml` é **L3** (mutável com cuidado); `AGENTS.md` da raiz é L4; nada toca `.aiox-core/core/` nem `constitution.md` (L1). **`.claude/settings.json` no `origin/main` tem só `{"language": "portuguese"}`** (3 linhas): o `CLAUDE.md` fala em "deny rules em `.claude/settings.json`", mas **não há nenhuma neste arquivo**; não há `settings.local.json` no worktree. Logo, no repositório, nenhum dos dois arquivos está bloqueado. Se existir bloqueio nas configurações do usuário (`~/.claude`), não o medi: fica como ponto de decisão do dono (P5).

**Não executado:** `node .aiox-core/infrastructure/scripts/ide-sync/index.js validate` (falha aqui com `Cannot find module 'fs-extra'`: `.aiox-core` não tem `node_modules` e esta story não instala nada). Por isso **não sei** se `.github/agents` está em dia com `.aiox-core/development/agents` hoje; vira verificação do @devops no ambiente do dono (AC5), sem editar o `.github/agents`.

## Critérios de Aceitação

Dependem dos pontos de decisão P1 a P3 (valor-padrão proposto entre parênteses).

- [ ] **AC1. Nenhum alvo de `ideSync` diverge de `ide.configs`.** Dado o script do bloco "Comando de conferência", quando rodado da raiz do worktree depois da edição, então imprime **0** linhas `DIVERGE` (hoje: 2). (Padrão P1: `ide.configs.github-copilot: true` e `ideSync.targets.gemini.enabled: false`.)
- [ ] **AC2. `AGENTS.md` não cita mais a pasta removida.** `grep -c '\.codex' AGENTS.md` imprime **0** (hoje: 2). O texto que sobra continua dando o caminho certo dos agentes (`.aiox-core/development/agents/`) e **não** manda ninguém a uma pasta que não existe.
- [ ] **AC3. Só `ide.configs`, `ideSync` (e, se P1 pedir, `ide.selected`) mudam no `core-config.yaml`.** `git diff origin/main -- .aiox-core/core-config.yaml` mostra só linhas dentro de `ide:` (`:45-59`) e `ideSync:` (`:309-346`); o resto do arquivo (`mcp`, `autoClaude` etc.) com diff vazio.
- [ ] **AC4. Blocos gerenciados de `AGENTS.md` fora do `shortcuts` intactos.** `git diff origin/main -- AGENTS.md` toca só as linhas de `:51-55` (e, se P2 aprovar, `:1` e `:3`); os blocos `core`, `quality`, `codebase` e `commands` e a nota "ADAPTACAO LOCAL" ficam iguais.
- [ ] **AC5. `.github/agents` não muda nesta story.** `git diff --stat origin/main -- .github supabase web/src` vazio. Se `ide-sync validate` (rodado onde há `fs-extra`) acusar drift em `.github/agents`, isso vira nota para o plano, não edição aqui.
- [ ] **AC6. Gates verdes.** `npm run lint`, `npm run typecheck`, `npm test` verdes ("Piso de cobertura: OK."); contagem do `npm test` medida na base antes de começar (não medida por mim: o @sm não rodou a suíte) e +N testes se o guardrail (AC7) entrar.
- [ ] **AC7 (condicional a P4). Guardrail barato prende o critério.** Teste novo `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts` (nome proposto) com 2 testes: (a) para cada alvo de `ideSync.targets` que tenha chave em `ide.configs`, `enabled === ide.configs[alvo]`, e todo alvo `enabled: true` tem a pasta `path` existente em `git ls-files` (ou só a de `claude-code`/`github-copilot`, ver Riscos); (b) `AGENTS.md` não contém `.codex/` enquanto `ideSync.targets.codex.enabled` for `false`. Usa o pacote `yaml` (já em `web/package.json:63`) e `readFileSync` pelo padrão `resolve(testsUnitDir, '../../..')` de `scripts-workflows-e2e.test.ts:551`. Mutantes: (M1) `gemini.enabled: true` de volta com `configs.gemini: false`; (M2) `ide.configs.github-copilot: false` de volta; (M3) uma linha com `.codex/skills` recolocada em `AGENTS.md`; todos vermelhos. Apenas valida os dois arquivos da story; não verifica `.aiox-core` L2 nem os scripts.

### Comando de conferência (AC1)

```bash
cd web && node -e "
const y=require('yaml'),fs=require('fs');
const c=y.parse(fs.readFileSync('../.aiox-core/core-config.yaml','utf8'));
let bad=0;
for (const [n,t] of Object.entries(c.ideSync.targets)) {
  const v=c.ide.configs[n];
  if (v!==undefined && t.enabled!==v) { bad++; console.log('DIVERGE', n, t.enabled, v) }
}
console.log('divergencias:', bad)"
```

Hoje imprime `divergencias: 2`; depois da story, `divergencias: 0` (rodei o equivalente: 2 divergências, `gemini` e `github-copilot`).

## Pontos de decisão (para o @po, com proposta)

- **P1. Direção da coerência.** (a) **Proposta:** `ideSync.targets.gemini.enabled: false` (a pasta `.gemini/` é ignorada e não existe; a D3 da `ITER-006` só mantém `claude-code` e `.github/agents`) e `ide.configs.github-copilot: true`, porque `.github/agents` é versionado e a D3 manda mantê-lo (reflete a realidade); acrescentar `github-copilot` a `ide.selected` ou deixá-lo só em `configs` fica a escolha do @po (mínimo: não mexer em `selected`). (b) Alternativa: desligar também `ideSync.targets.github-copilot` e `ide.configs` fica como está; custo: `.github/agents` passa a derivar da fonte sem `sync`, e o AC15 da `ITER-006` ("só `claude-code`") fica literalmente cumprido. **Isso muda o texto do AC15 da `ITER-006`**; por isso é decisão do dono/@po, não do executor.
- **P2. Título "Codex CLI" do `AGENTS.md` (`:1`, `:3`, `:51`).** **Proposta:** trocar só a pasta (AC2) e deixar o título, porque o Codex CLI lê `AGENTS.md` por convenção e o arquivo continua sendo o ponto de entrada dele; renomear para um título neutro é opcional (custo: 3 linhas; risco: nenhum teste lê o título, `grep` em `web/tests`: 0 ocorrências de `Synkra AIOX (Codex CLI)`). Se o @po quiser o critério "sem referência obsoleta" em sentido mais amplo, que escolha o título neutro.
- **P3. Texto novo de `AGENTS.md:51-55`.** **Proposta:** `:51-52` viram "Ative o agente pelos atalhos abaixo." (sem passo de `/skills`); `:55` perde o trecho "(fallback: `.codex/agents/`)" e fica "... carregando o arquivo correspondente em `.aiox-core/development/agents/`, renderize o greeting via `generate-greeting.js` e assuma a persona ate `*exit`:". Texto do "quem faz `git push`" não entra (fora de escopo).
- **P4. Guardrail de teste (AC7).** **Proposta: aprovar**, porque é barato (um arquivo, 2 testes, só leitura de 2 arquivos, sem dependência nova) e o único jeito de o critério "sem referência obsoleta" não voltar a apodrecer quando alguém religar um alvo ou rodar o instalador. **Contra:** acopla um teste de `web/` a um arquivo de framework (L3) que o instalador do AIOX pode reescrever; se isso incomodar, a alternativa é só o comando de conferência no gate do @qa (sem teste permanente). Sem o guardrail, o critério fica provado só pelo `grep`/script desta story e não impede regressão.
- **P5. Deny rules.** O `CLAUDE.md` cita deny rules em `.claude/settings.json`, mas o arquivo versionado não tem nenhuma (medido). **Pergunta ao dono:** existe bloqueio de escrita em `core-config.yaml` ou `AGENTS.md` nas configurações do usuário (`~/.claude`) que o repositório não mostra? Se existir, a edição **não** deve ser contornada: o executor para e devolve o patch ao dono.
- **P6. Executor.** O plano diz `@devops`; as regras do repositório reservam a `@devops` push/PR/CI-CD, não edição de config. **Proposta:** `@dev` edita os dois arquivos e o teste (TDD), `@devops` só faz o push depois do gate. O @po confirma.

## Fora de escopo

- Qualquer edição em `.aiox-core/core/`, `constitution.md` (L1) e nos scripts/tasks/modelos L2 que citam `.codex` (`ide-sync`, `codex-skills-sync`, `validate-codex-integration.js`, `validate-paths.js`, `repair-agent-references.js`, `devops-pro-access-grant.md`, `ide-rules/codex-rules.md`): L2 "só estender"; regeneram a pasta se o alvo for religado.
- `.aiox-core/data/entity-registry.yaml` (25 linhas com `codex`): gerado.
- `.gitignore:49` (`.codex/`): **intencional**, fica.
- Docs históricas (`docs/stories/ITER-006...`, `docs/_archive/*`, gates, `docs/architecture/cortes-iter-006.md`): registro do que aconteceu.
- Regenerar ou editar `.github/agents/*` e `.github/copilot-instructions.md`; atualizar `.aiox-core/install-manifest.yaml` (defasado desde a `ITER-006`, nenhum gate o lê; nota para o plano, não código).
- Os blocos `core`, `quality`, `codebase` e `commands` do `AGENTS.md`; a regra de que só `@devops` faz push não aparece em `AGENTS.md` (o `README.md:19` diz "ver `AGENTS.md`"): item à parte se o dono quiser.
- Ligar o `ide-sync` a `package.json`/CI.

## Riscos

- **Instalador/sync reescreve o arquivo.** `ide-sync/index.js:117-118` faz merge raso: um `targets` ausente no arquivo cairia no padrão do script (com `gemini` e `github-copilot` habilitados e `.gemini` no padrão). Por isso a edição é **no arquivo**, não removendo chaves. Mitigação: deixar `targets.gemini` presente com `enabled: false`.
- **Quem lê `ide.configs`:** nenhum código (só exibição em `cli/commands/config/index.js:413`); mudar `github-copilot` para `true` não aciona nada hoje. Quem roda `aiox config show` verá a mudança.
- **Desligar `gemini`** faz `ide-sync sync` deixar de recriar `.gemini/` e de gerar `.gemini/commands/*.toml` (`index.js:332-334`); o diretório é ignorado e ausente, sem perda versionada.
- **Guardrail (AC7)** acopla `web/tests` a `core-config.yaml` (P4). Se o instalador renomear alvos ou chaves, o teste vermelho é o sinal, mas pode ser ruído; limitar o teste aos dois alvos nomeados (`gemini`, `github-copilot`) e a `codex` reduz esse ruído.
- **`ide-sync validate` não foi rodado** (faltam dependências): o estado de `.github/agents` frente à fonte é desconhecido (AC5).
- **Hash do `install-manifest.yaml`** já não bate e vai bater menos; nada o lê. Não é regressão desta story.
- **Sem PII** em story, comandos ou teste: só caminhos de framework.

## Tarefas

- [ ] **T0.** Medir a base: `npm test` no worktree (anotar a contagem) e o comando de conferência (esperado: 2 divergências).
- [ ] **T1 (vermelho, se P4 aprovado).** Escrever `ide-config-e-agents-md.test.ts`; contra o código de hoje os testes (a) e (b) falham.
- [ ] **T2.** Editar `.aiox-core/core-config.yaml` conforme P1 (diff só em `ide:` e `ideSync:`).
- [ ] **T3.** Editar `AGENTS.md:51-55` conforme P3 (e `:1`, `:3` se P2 pedir).
- [ ] **T4.** Rodar o comando de conferência (0), `grep -c '\.codex' AGENTS.md` (0), `lint`, `typecheck`, `test`.
- [ ] **T5.** Mutantes M1 a M3 do AC7 em cópia fora da árvore (sem `node_modules`; link para o do repositório), apagada ao fim.
- [ ] **T6.** Se houver ambiente com `fs-extra`, `ide-sync validate` e anotar o resultado (AC5); senão registrar "não executado".

## Dev Notes

- Padrão de leitura de arquivo da raiz nos testes: `resolve(testsUnitDir, '../../..')` (`web/tests/unit/guardrails/scripts-workflows-e2e.test.ts:551`).
- `yaml` (`web/package.json:63`) já está instalado; `js-yaml` (`:84`) também.
- Os comentários de `core-config.yaml:46-47` ("só a IDE em uso (Claude Code) ... alvos de sincronização estão desligados abaixo") ficam corretos para `claude-code`; se P1 mantiver `github-copilot` ligado, ajustar o comentário para citar `.github/agents`.

## File List prevista

| Arquivo | Mudança |
|---|---|
| `.aiox-core/core-config.yaml` | `ide.configs` e `ideSync.targets` coerentes (P1); comentário de `:46-47` se preciso |
| `AGENTS.md` | `:51-55` sem `.codex/` (P3); título só se P2 pedir |
| `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts` | novo, só se P4 aprovado |
| `docs/stories/REL-FIX-078.coerencia-ide-configs-ideSync-e-referencias-codex-no-agents-md.md` | checkboxes, File List real, Change Log |

## Texto proposto para o plano

Linha D-05 inteira, para o orquestrador (6 colunas, 7 barras):

| D-05 | Pendências do `@dev` da ITER-006: coerência `ide.configs` × `ideSync` no `core-config.yaml` (medido em `9c5814d`: 2 alvos divergem, `gemini` e `github-copilot`); referências a `.codex/` no `AGENTS.md` (`:52` e `:55`, pasta removida). Story `REL-FIX-078` (Draft; 6 pontos de decisão para o `@po`, direção da coerência e guardrail à frente) | `@devops` | — | 0,25 d | `grep -c '\.codex' AGENTS.md` = 0 e 0 divergências no comando de conferência da story |

Nota para linha nova (fora de escopo, se o dono quiser): `.aiox-core/install-manifest.yaml:183-186` defasado em relação ao `core-config.yaml` desde a `ITER-006`.

## Checklist do @sm (story-draft-checklist)

| Item | Resultado |
|---|---|
| Objetivo e contexto claros | PASS: origem em `ITER-006...md:661-665`, medido em `9c5814d` |
| ACs verificáveis por comando | PASS: AC1 (script), AC2 (`grep -c`), AC3 e AC5 (`git diff`); AC4 e AC6 por inspeção/gate |
| Escopo e "Fora de escopo" | PASS: L1/L2/L3 e histórico explícitos |
| Riscos e consumidores | PASS: consumidores medidos (`ide-sync/index.js:117-118`, `config/index.js:334,413`); `ide.configs` sem leitor |
| Dependências de decisão | PASS com ressalva: P1 e P5 pendem do @po/dono |
| Não executado declarado | PASS: `ide-sync validate`, suíte, deny rules em `~/.claude` |

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-09 | `@sm` (River) | Rascunho (Draft) do item D-05 a partir da pendência da `ITER-006` e da medição em `9c5814d`. |
