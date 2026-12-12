# REL-FIX-078 — `core-config.yaml`: `ide.configs` e `ideSync.targets` dizem a mesma coisa; `AGENTS.md` deixa de apontar para `.codex/`

**Status:** Done (2026-12-09; mesclada pelo PR #147, merge `dbbffd5`; gate do `@qa` PASS; CI do PR: run `48421809136` (`pull_request`, cabeça `c63ea29`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2364 testes, "Piso de cobertura: OK."; "E2E Public" 226 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** configuração e documentação de framework (SDC); sem código de produto · **Data:** 2026-12-09
**Origem:** item **D-05** de `docs/plano-conclusao-2026-12.md:194`; "Pendências abertas pelo @dev" da `ITER-006` (`docs/stories/ITER-006.limpeza-e-design-system.md:661-665`, 1ª e 2ª pendências) e item 4 e 5 das divergências do mesmo arquivo (`:574-575`).
**Base da medição:** `origin/main` em `9c5814d`, worktree `/home/user/wt/d05`, branch local `local/d05`.
**Executor:** `@dev` edita e escreve o teste; gate `@qa`; `@devops` (responsável da linha no plano) faz push e PR depois do gate (P6 decidido pelo `@po`) · **Estimativa:** **0,25 d** (a do plano; não medida).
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

- [x] **AC1. Nenhum alvo de `ideSync` diverge de `ide.configs`.** Dado o script do bloco "Comando de conferência", quando rodado da raiz do worktree depois da edição, então imprime **0** linhas `DIVERGE` (hoje: 2). (P1 decidido pelo `@po`: `ideSync.targets.gemini.enabled: false` e `ideSync.targets.github-copilot.enabled: false`; `ide.configs` e `ide.selected` **sem mudança de valor**.)
- [x] **AC2. `AGENTS.md` não cita mais a pasta removida.** `grep -c '\.codex' AGENTS.md` imprime **0** (hoje: 2). O texto que sobra continua dando o caminho certo dos agentes (`.aiox-core/development/agents/`) e **não** manda ninguém a uma pasta que não existe.
- [x] **AC3. Só `ide:` (comentário) e `ideSync.targets` mudam no `core-config.yaml`.** `git diff origin/main -- .aiox-core/core-config.yaml` mostra só linhas dentro de `ide:` (`:45-59`) e `ideSync:` (`:309-346`); o resto do arquivo (`mcp`, `autoClaude` etc.) com diff vazio.
- [x] **AC4. Blocos gerenciados de `AGENTS.md` fora do `shortcuts` intactos.** `git diff origin/main -- AGENTS.md` toca só as linhas de `:51-55` (e, se P2 aprovar, `:1` e `:3`); os blocos `core`, `quality`, `codebase` e `commands` e a nota "ADAPTACAO LOCAL" ficam iguais.
- [x] **AC5. `.github/agents` não muda nesta story.** `git diff --stat origin/main -- .github supabase web/src` vazio. Se `ide-sync validate` (rodado onde há `fs-extra`) acusar drift em `.github/agents`, isso vira nota para o plano, não edição aqui.
- [x] **AC6. Gates verdes.** `npm run lint`, `npm run typecheck`, `npm test` verdes ("Piso de cobertura: OK."); contagem do `npm test` medida na base antes de começar (não medida por mim: o @sm não rodou a suíte) e +N testes se o guardrail (AC7) entrar.
- [x] **AC7 (P4 aprovado pelo `@po`, forma reduzida). Guardrail barato prende o critério.** Teste novo `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts` com 2 testes: (a) `ide.configs` e `ideSync.targets` existem, o conjunto de alvos com chave nos dois contém `claude-code` (o teste não passa no vazio) e, para cada alvo nesse conjunto, `ideSync.targets[alvo].enabled === ide.configs[alvo]`; (b) se `ideSync.targets.codex` estiver ausente ou com `enabled !== true`, `AGENTS.md` (raiz) não contém `.codex`. **Sem** a checagem de pasta em `git ls-files` proposta no rascunho (sai: depende de `git`, e com P1 só `claude-code` fica ligado). Usa o pacote `yaml` (já em `web/package.json:63`) e `readFileSync` pelo padrão `resolve(testsUnitDir, '../../..')` de `scripts-workflows-e2e.test.ts:551`. Mutantes, todos vermelhos: (M1) `ideSync.targets.gemini.enabled: true` de volta; (M2) `ideSync.targets.github-copilot.enabled: true` de volta; (M3) uma linha com `.codex/skills` recolocada em `AGENTS.md`; (M4, controle de vacuidade) o bloco `ide.configs` apagado do `core-config.yaml`. Apenas valida os dois arquivos da story; não verifica `.aiox-core` L2 nem os scripts.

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

- [x] **T0.** Medir a base: `npm test` no worktree (anotar a contagem) e o comando de conferência (esperado: 2 divergências).
- [x] **T1 (vermelho, se P4 aprovado).** Escrever `ide-config-e-agents-md.test.ts`; contra o código de hoje os testes (a) e (b) falham.
- [x] **T2.** Editar `.aiox-core/core-config.yaml` conforme P1 do `@po` (`gemini` e `github-copilot` com `enabled: false` em `ideSync.targets`, chaves mantidas; comentário da decisão P1 (c)); diff só em `ide:` e `ideSync:`.
- [x] **T3.** Editar `AGENTS.md:51-55` com o texto exato da decisão P3 do `@po` (título `:1`/`:3` fica, P2).
- [x] **T4.** Rodar o comando de conferência (0), `grep -c '\.codex' AGENTS.md` (0), `lint`, `typecheck`, `test`.
- [x] **T5.** Mutantes M1 a M4 do AC7 em cópia fora da árvore (sem `node_modules`; link para o do repositório), apagada ao fim.
- [x] **T6.** Se houver ambiente com `fs-extra`, `ide-sync validate` e anotar o resultado (AC5); senão registrar "não executado". (Registrado: **não executado**, `.aiox-core/node_modules` ausente; ver Dev Agent Record.)

## Dev Notes

- Padrão de leitura de arquivo da raiz nos testes: `resolve(testsUnitDir, '../../..')` (`web/tests/unit/guardrails/scripts-workflows-e2e.test.ts:551`).
- `yaml` (`web/package.json:63`) já está instalado; `js-yaml` (`:84`) também.
- Os comentários de `core-config.yaml:46-47` ("só a IDE em uso (Claude Code) ... alvos de sincronização estão desligados abaixo") ficam corretos com a P1 do `@po`; acrescentar o comentário da decisão P1 (c) sobre `.github/agents`.

## File List prevista

| Arquivo | Mudança |
|---|---|
| `.aiox-core/core-config.yaml` | `ideSync.targets.{gemini,github-copilot}.enabled: false` (P1); comentário sobre `.github/agents` |
| `AGENTS.md` | `:51-55` sem `.codex/` (P3); título só se P2 pedir |
| `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts` | novo (P4 aprovado) |
| `docs/stories/REL-FIX-078.coerencia-ide-configs-ideSync-e-referencias-codex-no-agents-md.md` | checkboxes, File List real, Change Log |

## Texto proposto para o plano

Linha D-05 inteira, para o orquestrador (6 colunas, 7 barras):

| D-05 | Pendências do `@dev` da ITER-006: coerência `ide.configs` × `ideSync` no `core-config.yaml` (medido em `9c5814d`: 2 alvos divergem, `gemini` e `github-copilot`); referências a `.codex/` no `AGENTS.md` (`:52` e `:55`, pasta removida). Story `REL-FIX-078` (Ready, GO 9/10 do `@po`: alvos `gemini` e `github-copilot` do `ideSync` desligados, `ide.configs` igual ao AC15 da ITER-006, `.github/agents` versionado e sem sync até o dono decidir o Copilot; guardrail novo) | `@devops` | — | 0,25 d | `grep -c '\.codex' AGENTS.md` = 0 e 0 divergências no comando de conferência da story |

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

## Validação do `@po` (2026-12-09)

Base conferida: `local/d05` em `8869dfa` (base `origin/main` `9c5814d`), worktree `/home/user/wt/d05`. Task `validate-next-story.md`, 10 pontos, modo YOLO.

### Afirmações do `@sm` refeitas por execução

| Afirmação | Medido pelo `@po` | Confere? |
|---|---|---|
| Comando de conferência do AC1 | `DIVERGE gemini true false`, `DIVERGE github-copilot true false`, `divergencias: 2` | sim |
| `ide.selected` só `claude-code`; `ide.configs` em `:50-59`; `ideSync.targets` com `gemini`/`github-copilot` `enabled: true` | `sed -n 40,60p` e `305,346p` do `core-config.yaml` | sim |
| `AGENTS.md`: 2 linhas com `.codex` (`:52`, `:55`); "Codex CLI" em `:1`, `:3`, `:51` | `grep -n -i codex AGENTS.md`; `grep -c '\.codex' AGENTS.md` = 2 | sim |
| `.codex/` e `.gemini/` ausentes; `.github/agents` com 12 arquivos versionados | `ls -d` (ausentes); `git ls-files .github/agents \| wc -l` = 12 | sim |
| Consumidores: `ide-sync/index.js:117-118` (merge raso, `targets` do arquivo substitui o padrão), `:180` pula alvo `enabled: false`; `cli/commands/config/index.js:334,413` só exibem | lidos; `grep` em `.aiox-core/**/*.js` por `ide.configs`, `ide.selected`, `config.ide`: só `config/index.js:413` | sim |
| L1 não lê as chaves | `core/doctor/checks/ide-sync.js` compara pastas de agentes, não lê `ideSync`/`ide.configs`; `core/health-check/checks/local/ide-detection.js` detecta pastas por lista própria | sim (acréscimo do `@po`) |
| `web/tests`, `web/scripts`, `.github/workflows`, `package.json` sem `core-config` | `grep -rIln core-config`: 0 | sim |
| `.claude/settings.json` sem deny rules; sem `settings.local.json` | lido: só `language` | sim |
| Runner descobre teste novo em `web/tests/unit/guardrails/` por glob | `web/scripts/run-unit-tests.mjs:3-4` | sim |
| `generate-greeting.js` (citado no texto que fica em `AGENTS.md:55`) existe | `git ls-files \| grep -c generate-greeting.js` = 1 | sim |

### Checklist de 10 pontos

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Título | diz os dois arquivos e as duas correções | 1 |
| 2 | Descrição | medições centrais refeitas e certas (tabela acima) | 1 |
| 3 | ACs testáveis | AC1 a AC6 por comando ou diff; AC7 tinha cláusula ambígua ("ou só a de `claude-code`/`github-copilot`") e dependência de `git ls-files`; AC1 e AC3 citavam a direção (a) do P1. Corrigidos no texto (P1, P4) | 0,5 |
| 4 | Escopo | só `core-config.yaml` (L3), `AGENTS.md` (L4) e um teste; L1/L2, `.github/agents`, manifesto e histórico fora | 1 |
| 5 | Dependências | nenhuma story; restrição do dono (D3/AC15 da `ITER-006`) tratada na P1 | 1 |
| 6 | Estimativa | 0,25 d da linha; palpite, não medido | 1 |
| 7 | Valor | fecha as duas pendências escritas do `@dev` da `ITER-006` (`:663-664`) e a OBS-001 do gate dela | 1 |
| 8 | Riscos | reais e com ação (merge raso do `ide-sync`, instalador reescrevendo, acoplamento do teste, `validate` não rodado) | 1 |
| 9 | Critério de pronto | AC1 a AC7, mutantes M1 a M4, gate de saída | 1 |
| 10 | Alinhamento com o plano e decisões do dono | cobre "sem referência obsoleta" da linha D-05; a proposta (a) do P1 (`ide.configs.github-copilot: true`) **contradizia** o texto aprovado do AC15 da `ITER-006` ("`ide.configs` só com `claude-code: true`") e anteciparia a decisão do Copilot que a D3 reservou ao dono; trocada pela P1 abaixo | 0,5 |

**Nota: 9/10. Decisão: GO**, com as correções já aplicadas no texto (AC1, AC3, AC7, T2, T3, T5, File List, Dev Notes, texto do plano).

Template e executor: formato da casa (REL-FIX-062/064/075), sem os campos `executor`/`quality_gate` do template do AIOX; executor `@dev`, gate `@qa`, diferentes. CodeRabbit: `coderabbit_integration.enabled: true` no `core-config.yaml`, CLI só no WSL do dono; revisão manual do `@qa`, como nas stories anteriores. Sem UI, sem segurança de dados (nenhuma PII, nenhuma rota).

### Não executado pelo `@po`

`npm test`, `lint` e `typecheck` (a contagem base fica para a T0 do `@dev`); `ide-sync validate` (falta `fs-extra`, como medido pelo `@sm`); o teste do AC7 e os mutantes (não escritos ainda); configurações de permissão da máquina do dono (só as deste ambiente foram lidas, P5).

## Decisões do `@po` (prevalecem sobre "Pontos de decisão" e sobre o texto do `@sm`)

- **P1 — Direção da coerência: desligar os dois alvos no `ideSync`; `ide.configs` e `ide.selected` sem mudança de valor.** (a) `ideSync.targets.gemini.enabled: false` (proposta do `@sm`, aceita: `.gemini/` é ignorada e ausente, e `ide.configs.gemini: false` já é o que o AC15 fixou). (b) `ideSync.targets.github-copilot.enabled: false` (a alternativa (b) do `@sm`), **não** `ide.configs.github-copilot: true`. Motivo: o AC15 da `ITER-006`, executado sob o aval do dono à D3 (`ITER-006...md:189`, `:210`, `:220`), fixa "`ide.configs` só com `claude-code: true`"; ligar `github-copilot` ali contradiz esse texto e anteciparia o destino do Copilot, que a própria D3 deixou "para o dono decidir depois". Desligar o sync **não** contradiz a D3: `.github/agents` continua versionado e intocado (AC5); só deixa de ser regenerado. As chaves `gemini` e `github-copilot` **ficam** em `ideSync.targets` (o merge raso de `ide-sync/index.js:117-118` faria um alvo ausente cair no padrão do script). (c) Uma linha de comentário acima de `github-copilot:` em `ideSync.targets` (ou no bloco `ide:` de `:46-47`) diz que `.github/agents` segue versionado sem sync até o dono decidir o Copilot (D3 da `ITER-006`). Consequência declarada: `.github/agents` pode divergir de `.aiox-core/development/agents` com o tempo (o estado de hoje já é desconhecido, AC5). **Reversível em duas linhas** (`ide.configs.github-copilot: true` e `ideSync.targets.github-copilot.enabled: true`) se o dono decidir manter o Copilot sincronizado; isso, sim, é decisão dele (ver "Ponto do dono").
- **P2 — Título "Codex CLI" fica** (`:1`, `:3`, `:51`). Motivo: o Codex CLI lê `AGENTS.md` por convenção e a D3 manteve o arquivo "para o dono decidir depois"; renomear seria decidir o destino do arquivo. O critério da linha é "referência obsoleta" (pasta que não existe), e o título não aponta pasta.
- **P3 — Texto novo de `AGENTS.md:51-55`, exato** (as três linhas `:51`, `:52`, `:53` viram uma; `:54` em branco fica; `:55` perde só o parêntese):
  ```text
  Ativacao no Codex CLI: use os atalhos abaixo (`@architect`, `/architect`, etc.).

  Interprete os atalhos abaixo carregando o arquivo correspondente em `.aiox-core/development/agents/`, renderize o greeting via `generate-greeting.js` e assuma a persona ate `*exit`:
  ```
  Sem acento, como o resto do arquivo. Marcadores `AIOX-MANAGED` e a lista de atalhos (`:57-68`) intactos. Motivo: some o passo `/skills` (`.codex/skills` não existe) e o fallback `.codex/agents/`; o caminho certo (`.aiox-core/development/agents/`) segue explícito (AC2).
- **P4 — Guardrail aprovado, na forma reduzida do AC7.** Motivo: dois testes, só leitura, sem dependência nova; é o único jeito de o critério não apodrecer quando o instalador do AIOX ou alguém religar um alvo ou reescrever o bloco `shortcuts` (nesse caso o vermelho é o sinal certo: o `ide-sync` recriaria `.gemini/`, ou o `AGENTS.md` voltaria a apontar pasta inexistente). Custo pesado: acopla `web/tests` a um arquivo L3; já há precedente (`scripts-workflows-e2e.test.ts:550-575` lê wrappers em `.claude/skills`), e a forma reduzida não depende de nome de alvo além de `claude-code` e `codex`, nem de `git`. Se o dono quiser religar o Copilot (P1), o teste continua válido desde que os dois valores mudem juntos.
- **P5 — Deny rules: sem bloqueio medido; se aparecer, parar.** Lidos neste ambiente: `.claude/settings.json` do worktree e do clone principal (sem `permissions`), e a seção `permissions.deny` das configurações do usuário (`~/.claude`): nenhuma regra cobre `.aiox-core/core-config.yaml`, `AGENTS.md` ou `web/tests/`. Regra para o executor: se qualquer edição for negada pelo sistema de permissões, **não contornar** (sem `sed`/script para driblar o Edit); parar e devolver ao dono o patch e o motivo. As configurações da máquina do dono não foram lidas (não estão aqui).
- **P6 — Executor: `@dev` edita os dois arquivos e escreve o teste (TDD); `@qa` faz o gate; `@devops` faz push e PR depois do gate.** Motivo: as regras da casa reservam ao `@devops` push/PR/CI, não edição; a coluna "responsável" do plano (`@devops`) fica para o fechamento da linha.

`[AUTO-DECISION]` P1 direção → desligar `gemini` e `github-copilot` no `ideSync`, `ide.configs` sem mudança (motivo: a proposta (a) contradiz o AC15 aprovado sob a D3 do dono; (b) não contradiz e é reversível).
`[AUTO-DECISION]` P2 título → fica (motivo: renomear decidiria o destino do arquivo, reservado ao dono pela D3).
`[AUTO-DECISION]` P3 texto → o bloco exato acima (motivo: tira só o que aponta pasta inexistente).
`[AUTO-DECISION]` P4 guardrail → sim, forma reduzida com controle de vacuidade M4 (motivo: barato, com precedente; sem `git ls-files`).
`[AUTO-DECISION]` P5 → nenhuma deny rule medida neste ambiente; negação = parar e devolver (motivo: instrução do orquestrador; sem contorno).
`[AUTO-DECISION]` P6 → `@dev` edita, `@devops` empurra (motivo: autoridade dos agentes).

### Ponto do dono (não bloqueia esta story)

Destino do Copilot (`.github/agents` e `.github/copilot-instructions.md`), reservado pela D3 da `ITER-006`: manter versionado **e** sincronizado (religar as duas chaves do P1 e emendar o texto do AC15), manter congelado (estado que esta story deixa) ou remover (story própria). Até a resposta, vale o estado congelado.

## Dev Agent Record (`@dev`, Dex, 2026-12-09)

Worktree `/home/user/wt/d05`, branch `local/d05`, base `origin/main` `9c5814d` (story em `4beae72`).

### Base (T0)

- `npm test` na base: **2362** testes, 2362 pass, 0 fail, "Piso de cobertura: OK.".
- Comando de conferência: `DIVERGE gemini true false`, `DIVERGE github-copilot true false`, `divergencias: 2`. `grep -c '\.codex' AGENTS.md` = 2.

### Desvio do AC7 (registrado; o AC não foi editado)

`[AUTO-DECISION]` AC7 pede o pacote `yaml` → o teste lê o YAML **como texto, por indentação**, sem o pacote (motivo: `web/tests/unit/guardrails/guardrails-sem-import.test.ts` só permite imports de tempo de execução `node:*` e `typescript` nesse diretório (`ALLOWED_RUNTIME_MODULE`); importar `yaml` reprovaria o teste AC6 da ITER-004. Precedente: `dependabot.test.ts` lê YAML por regex). O leitor só reconhece os blocos `ide.configs` e `ideSync.targets.<alvo>.enabled`, exige chave única no recuo, valores `true`/`false` literais, e falha com mensagem se um bloco sumir (M4). O caminho do teste e os 2 testes são os do AC7.

### TDD (T1 vermelho, depois verde)

- Vermelho, contra `9c5814d` + teste novo (`node --test tests/unit/guardrails/ide-config-e-agents-md.test.ts`, em `web/`): `not ok 1` (a) com `['gemini: ideSync true x ide.configs false', 'github-copilot: ideSync true x ide.configs false']`; `not ok 2` (b) com `AGENTS.md:52` (`.codex/skills`) e `AGENTS.md:55` (`.codex/agents/`). `guardrails-sem-import.test.ts` verde com o arquivo novo (3/3).
- Verde depois de T2 e T3: `ok 1`, `ok 2`.

### Saída dos comandos dos ACs (depois da edição)

- AC1: comando de conferência → `divergencias: 0`.
- AC2: `grep -c '\.codex' AGENTS.md` → `0`; a linha `:53` segue apontando `.aiox-core/development/agents/`.
- AC3: `git diff origin/main -- .aiox-core/core-config.yaml` → um hunk em `@@ -320,11 +320,12 @@ ideSync:` (`gemini.enabled` e `github-copilot.enabled` `true` → `false`, mais 1 linha de comentário acima de `github-copilot:`); `ide:` sem mudança de valor; nada fora de `ideSync`.
- AC4: `git diff origin/main -- AGENTS.md` → um hunk em `:51-55` (3 linhas viram 1, texto exato da P3; `:55` perde só o parêntese); título `:1`/`:3` (P2), blocos `core`, `quality`, `codebase`, `commands`, nota "ADAPTACAO LOCAL" e lista de atalhos intactos.
- AC5: `git diff --stat origin/main -- .github supabase web/src` → vazio.
- AC6: `npm run lint` exit 0; `npm run typecheck` exit 0; `npm test` exit 0, **2364** testes (2362 + 2), 2364 pass, 0 fail, "**Piso de cobertura: OK.**".

### Mutantes (T5)

Cópia por `git archive` de `a277754` em `/tmp/claude-0/s/745113839148/scratchpad/d05-dev/` (link para `web/node_modules` do repositório principal), apagada ao fim. Controle M0 (sem mutação): 2/2 verdes.

| Mutante | Mudança | Resultado |
|---|---|---|
| M1 | `ideSync.targets.gemini.enabled: true` | **vermelho**: (a) `gemini: ideSync true x ide.configs false` |
| M2 | `ideSync.targets.github-copilot.enabled: true` | **vermelho**: (a) `github-copilot: ideSync true x ide.configs false` |
| M3 | linha com `.codex/skills` recolocada em `AGENTS.md:52` | **vermelho**: (b) `AGENTS.md:52: ...` |
| M4 | bloco `ide.configs` apagado | **vermelho**: (a) `core-config.yaml sem ide.configs` |

### Não executado

- `ide-sync validate` (T6, AC5): `.aiox-core/node_modules` ausente (sem `fs-extra`); nada instalado. O estado de `.github/agents` frente à fonte segue desconhecido.
- CodeRabbit (CLI só no WSL do dono); E2E (sem tela/rota nesta story).

### File List (real)

| Arquivo | Mudança |
|---|---|
| `.aiox-core/core-config.yaml` | `ideSync.targets.gemini.enabled` e `ideSync.targets.github-copilot.enabled`: `false`; 1 linha de comentário (P1 (c)) acima de `github-copilot:` |
| `AGENTS.md` | `:51-55` com o texto da P3 (sem `.codex`) |
| `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts` | novo (AC7, 2 testes) |
| `docs/stories/REL-FIX-078.coerencia-ide-configs-ideSync-e-referencias-codex-no-agents-md.md` | Status, checkboxes, Dev Agent Record, Change Log |

## QA Results

**Revisor:** Quinn (`@qa`) · **Data:** 2026-12-09 · **Cabeça revisada:** `bed41cf` (base `origin/main` `9c5814d`) · **Gate:** `docs/qa/gates/REL-FIX-078-coerencia-ide-configs-ideSync-e-referencias-codex-no-agents-md.yml`

**Veredito: PASS** (iteração 1). AC1 a AC7 cumpridos, conferidos por execução própria.

- **AC1:** comando de conferência (pacote `yaml` 2.9.0) → `divergencias: 0`. **AC2:** `grep -c '\.codex' AGENTS.md` → `0`; `Codex` só em `:1`, `:3` e `:51` (título, P2).
- **AC3 a AC5 (escopo):** `git diff --name-only origin/main` = `core-config.yaml`, `AGENTS.md`, o teste novo e esta story; um hunk em `ideSync.targets` (`ide:` sem diff) e um em `AGENTS.md:51-55` (texto da P3); `.aiox-core/core`, `constitution.md`, `.aiox-core/infrastructure`, `.github`, `.claude`, `web/src` e `supabase` sem diff.
- **YAML e consumidores:** `yaml` 2.9.0 com `uniqueKeys` sem erro nem aviso; `js-yaml` 4.3.2 (o leitor do `ide-sync/index.js:115`) carrega e liga só `claude-code`; `gemini` e `github-copilot` seguem presentes com `enabled: false` (o merge raso de `:117-118` não cai no padrão) e são pulados em `:180`, `:319` e `:424`.
- **AGENTS.md:** `.aiox-core/development/agents/`, os 12 arquivos da lista e `.aiox-core/development/scripts/generate-greeting.js` existem.
- **AC6:** `npm run lint` 0, `npm run typecheck` 0, `npm test` **2364/2364**, "Piso de cobertura: OK.".
- **AC7 e mutantes:** M1 a M4 refeitos em cópia (`git archive`) e vermelhos. 22 formas próprias contra o leitor por texto, cada uma conferida com o `yaml` e o `js-yaml`: `True`, `"true"`, `yes`, `~`, comentário na linha, alvo duplicado, bloco em fluxo, alias, merge key, valor na linha seguinte e tab reprovam; recuo de 4, CRLF, comentários, linha em branco e ordem trocada passam sem falso positivo.

**Achados (nenhum bloqueante):**

- **RF78-01 (low):** chave de alvo com aspas (`"gemini":` ou `'github-copilot':`) com `enabled: true` sai da comparação: os dois testes ficam verdes, mas o alvo é ligado de fato. Vai para a D-07.
- **RF78-02 (low):** `enabled` duplicado no mesmo alvo (true e depois false) passa; o YAML fica inválido e o `ide-sync` (catch de `:121-123`) cai no padrão do script, com todos os alvos ligados. Vai para a D-07.
- **RF78-03 (info):** falsos positivos só do lado seguro (`False` nos dois blocos, `ide.configs` em fluxo), com mensagem clara.
- **RF78-04 (info):** apagar a chave do alvo em `ide.configs` tira o alvo da comparação; é a definição do AC1/AC7 (o oráculo da story também dá 0).
- **RF78-05 (low, aceito):** desvio do AC7 (texto em vez do pacote `yaml`) conferido: `guardrails-sem-import.test.ts:14` só permite `node:*` e `typescript`.
- **RF78-06 (info):** `ide-sync validate` não rodou (sem `fs-extra`); estado de `.github/agents` desconhecido.

**Condição (para o PR):** COND-RF78-01, CI verde com o total da base do main mais 2 e "Piso de cobertura: OK.".

**Não executado:** CI do PR; `npm test` da base (2362 do `@dev`); `ide-sync validate`/`sync`; vermelho do TDD contra `9c5814d`; suíte inteira por mutante; E2E, build e `check:predeploy`; CodeRabbit (CLI só no WSL do dono).

`[AUTO-DECISION]` Status mantido em Ready for Review (motivo: o `@qa` só edita QA Results; o orquestrador põe Done depois do merge).
`[AUTO-DECISION]` `linha_nova` D-07 proposta para RF78-01 e RF78-02 (motivo: burla silenciosa do guardrail, conserto barato só no teste, sem mudar a regra de imports).

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-09 | `@sm` (River) | Rascunho (Draft) do item D-05 a partir da pendência da `ITER-006` e da medição em `9c5814d`. |
| 2026-12-09 | `@po` (Pax) | Validada: GO 9/10; Status Draft → Ready; P1 a P6 decididos ("Decisões do `@po`"); AC1, AC3, AC7, T2, T3, T5, File List, Dev Notes e texto do plano ajustados à P1 (`ideSync.targets.{gemini,github-copilot}.enabled: false`, `ide.configs` sem mudança). |
| 2026-12-09 | `@dev` (Dex) | Implementada em TDD (vermelho registrado): `ideSync.targets.{gemini,github-copilot}.enabled: false` com comentário, `AGENTS.md:51-55` com o texto da P3, guardrail `ide-config-e-agents-md.test.ts` (leitura textual do YAML, desvio do AC7 registrado); M1 a M4 vermelhos; `npm test` 2364; Status Ready → Ready for Review. |
| 2026-12-09 | orquestrador (`@devops`) | PR #147 mesclado (`dbbffd5`); CI do PR: run `48421809136` (`pull_request`, cabeça `c63ea29`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2364 testes, "Piso de cobertura: OK."; "E2E Public" 226 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48423465670` (`push`, `dbbffd5`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2364 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped; Vercel: deployment de Production `8425160071` success (22:45 UTC) no commit. Plano atualizado (D-05 concluída); Status: Ready for Review → Done |
