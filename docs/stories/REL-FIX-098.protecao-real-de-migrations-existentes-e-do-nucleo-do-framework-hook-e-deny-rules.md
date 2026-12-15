# REL-FIX-098 — Proteção real de migrations existentes e do núcleo do framework: hook de `PreToolUse` e deny rules em `.claude/settings.json` (camadas 1 e 2 da D-14)

**Status:** Done (2026-12-15; PR #170, `6860232`; camadas 1 e 2; AC11 pendente para a sessão seguinte)
**Tipo:** configuração do Claude Code + um script de hook + teste (SDC) · **Data:** 2026-12-15
**Origem:** item **D-14** de `docs/plano-conclusao-2026-12.md:226` (origem da decisão: **D-10**, `:222`, concluída pelo dono em 2026-12-15).
**Executor:** `@dev` · **Gate:** `@qa` · **Validação:** `@po` · **Estimativa:** a da linha D-14 é **0,5 d** para as três camadas (palpite, não medido); as camadas 1 e 2 sozinhas: sem medida própria.
**Dependência:** nenhuma para as camadas 1 e 2. A camada 3 (`CODEOWNERS`) espera a **A-09** (`:52`) e **está fora desta story**.
**Árvore do levantamento:** worktree `wt-d14`, branch `local/d14` sobre `origin/main` (`d7eba56`, `git log --oneline -1`). Sem rebase, sem push. Nada foi executado além de leitura: esta story **não mediu** comportamento do Claude Code (ver "Não conferido").
**Numeração:** `REL-FIX-098` indicada pelo orquestrador. Linhas novas do plano usam **D-15** e **D-16**.
**Esta story não edita** `.claude/CLAUDE.md`, `.aiox-core/`, `docs/plano-conclusao-2026-12.md`, `docs/STATUS.md`, migrations nem o manifesto. O `@dev` edita `.claude/settings.json`, cria um script em `.claude/hooks/` e um teste em `web/tests/unit/`.

## Problema

### Em linguagem simples (para o dono)

Hoje, o que impede um agente (ou uma sessão do Claude Code) de editar uma migration que já existe, ou de mexer no núcleo do framework `.aiox-core/core/` e na constituição, é **só uma frase escrita no `CLAUDE.md`**. Frase não segura ninguém: se o agente errar, o arquivo é alterado.

Existe uma rede **de trás** para migrations: o CI roda uma conferência (`check:migrations`) que compara as migrations com uma lista de impressões digitais (hashes). Ela **acusa** a migration alterada **depois** que o PR já foi aberto, e só quando o CI roda com a referência da base. Ela não impede a edição **na hora**. Para migrations isso importa: uma migration já aplicada em produção que muda no repositório deixa o repositório e o banco contando histórias diferentes.

Esta story coloca uma **trava na hora da edição**, em duas camadas:

1. **Um "porteiro" (hook)** que recusa editar uma migration que **já existe**, mas deixa criar uma **nova**.
2. **Regras de proibição (deny rules)** que recusam editar `.aiox-core/core/` e `.aiox-core/constitution.md`. Ler continua permitido.

A terceira camada (`CODEOWNERS`, exigir sua revisão nesses caminhos) só funciona com a `main` protegida (A-09) e fica de fora.

**O que a trava não promete:** ela vale para as ferramentas de edição do Claude Code. Quem usa o terminal (`sed -i`, `mv`, `rm`) ou outro editor contorna. A rede de trás continua sendo o `check:migrations` no CI. A story declara esse limite em vez de fingir que o fecha.

### No repositório (conferido em `d7eba56`)

| Peça | Onde | O que é |
|---|---|---|
| Frase do L4 | `.claude/CLAUDE.md:99` | "Não há deny rules versionadas em `.claude/settings.json`; a proteção desses caminhos depende destas instruções (bloqueio real: linha D-14 do plano de conclusão)." |
| Settings | `.claude/settings.json` (3 linhas, `cat`) | só `{ "language": "portuguese" }`. Sem `hooks`, sem `permissions` |
| Settings locais | `.claude/settings.local.json` | **não existe** na árvore e está no `.gitignore:42` |
| Hooks existentes | `.claude/hooks/` | `enforce-git-push-authority.cjs` (134 linhas), `synapse-engine.cjs` (113), `README.md`. **Nenhum está registrado** no `settings.json` |
| Hooks que o README descreve e não existem | `.claude/hooks/README.md:9-23` | `read-protection.py`, `enforce-architecture-first.py` (diz que permite "edição de arquivo existente" em `supabase/migrations/`, `:30`), `write-path-validation.py`, `sql-governance.py`, `slug-validation.py`, `mind-clone-governance.py`, `code-intel-pretool.cjs`, `precompact-session-digest.cjs`: **nenhum está no repositório** (`git ls-files .claude/hooks` lista só 3 arquivos). O README é herdado de outro projeto (cita `mmos`, `squads/`); não vale como inventário |
| Rede de trás | `.github/workflows/ci.yml:54-57` | passo "Verify append-only migration integrity": `node scripts/verify-migration-integrity.mjs --check` com `MIGRATION_BASE_REF` = base do PR (`github.event.pull_request.base.sha`) ou `github.event.before` |
| Manifesto | `supabase/migration-integrity.json` | 45 linhas de migration (conferido por `node -e`, `m.migrations.length`), `approvedHistoricalTransitions` (`:189`) com **7** eventos (correção do `@po`: o Draft dizia "vazio"; conferido por `node -e`, `m.approvedHistoricalTransitions.length`, e pela saída do `check:migrations`, "7 disclosed transition(s)"). Mesmo número que `git ls-tree HEAD supabase/migrations` (45 arquivos) |
| Regra ADR | `docs/architecture/ADR-002-migration-integrity-and-drift.md` itens 3 a 6 | migration da base é append-only, **exceto** por transição histórica registrada (par exato `hash-da-base → hash-atual`, ledger append-only) |
| CODEOWNERS | `git ls-files \| grep -i codeowners` | 0 arquivos. Existe `.github/rulesets/main.json` (conteúdo **não lido** nesta story; é da A-09) |
| Gerador de deny rules do framework | `.aiox-core/infrastructure/scripts/generate-settings-json.js:11, 205` | gera `Edit(<caminho>)` e `Write(<caminho>)` a partir de `boundary` do `core-config.yaml`; `permissions.allow` ganha `Read(.aiox-core/**)` (`:218`) |
| `boundary` do projeto | `.aiox-core/core-config.yaml:365-381` | `frameworkProtection: false` (`:366`); `protected` lista 9 caminhos (`.aiox-core/core/**`, `development/{tasks,templates,checklists,workflows}/**`, `infrastructure/**`, `constitution.md`, `bin/aiox.js`, `bin/aiox-init.js`) |
| Doctor | `.aiox-core/core/doctor/checks/settings-json.js:84-91` | avisa (`WARN`) se houver **menos de 40** deny rules e compara com `boundary.protected` |

## Levantamento: o que o `check:migrations` faz e não faz

Leitura de `web/scripts/verify-migration-integrity.mjs` e de `web/scripts/lib/migration-integrity.mjs` (não executados nesta story):

- **Sem `MIGRATION_BASE_REF`** (modo local, `npm run check:migrations`, `package.json:8`): valida só que o manifesto bate com os arquivos em disco (SHA-256 dos bytes, `verify-migration-integrity.mjs:124`, `migration-integrity.mjs:170-176`). **Quem edita uma migration e atualiza a linha do manifesto passa localmente.**
- **Com `MIGRATION_BASE_REF`** (CI, `ci.yml:54-57`): compara com a base (`validateAppendOnlyMigrations`, `migration-integrity.mjs:184-205`): migration removida/renomeada, ou modificada sem transição aprovada, reprova; migration nova precisa de versão maior que a maior da base.
- **O que ele não impede:** a edição em si. Acusa tarde (no PR). Também não olha `.aiox-core/`.
- **Consequência para o hook:** o hook e o `check:migrations` não podem discordar sobre o que é "existente". ADR-002 permite alterar uma migration existente **por transição registrada**; um hook que recuse **toda** edição de migration existente bloqueia esse caminho legítimo (o manifesto já registra 7 transições, correção do `@po`). Ver decisão D2 e "Decisões do `@po`".

## O que o repositório diz sobre o formato (fontes na árvore) e o que não diz

| Item de formato | Fonte na árvore | Estado |
|---|---|---|
| Hook roda em `PreToolUse`, com `matcher` e `hooks: [{ type: "command", command, timeout }]`; `$CLAUDE_PROJECT_DIR` no comando | `.claude/hooks/README.md:155-182` (exemplo de configuração; matcher `"Write\|Edit"` em `:171`) | **Fonte local, não oficial.** README herdado; não foi comparado com a documentação do Claude Code |
| Entrada do hook: JSON no stdin com `session_id`, `hook_event_name`, `tool_name`, `tool_input`, `cwd` | `.claude/hooks/README.md:136-149` (exemplo com `tool_input.file_path` para `Read`) | Fonte local. O campo do caminho em `Edit`/`Write` (`file_path`) **não** tem exemplo na árvore: o único exemplo é `Read` |
| Saída: `exit 2` bloqueia e mostra o stderr; `0` permite | `.claude/hooks/README.md:126-132` | Fonte local |
| Saída alternativa: JSON em stdout `{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"..."}}` e `exit 0` | `.claude/hooks/enforce-git-push-authority.cjs:83-92`, `:101-107`; teste do comportamento em `web/tests/unit/production-safety.test.ts:686-722` | Fonte local **exercitada em teste** (o teste prova que o **script** emite isso, não que o Claude Code o honra) |
| Forma das deny rules: `Edit(<caminho-ou-glob>)`, `Write(<caminho-ou-glob>)`; permissão de leitura `Read(.aiox-core/**)` em `permissions.allow` | `.aiox-core/infrastructure/scripts/generate-settings-json.js:11, 205, 218`; `core-config.yaml:365-381` | Fonte local (gerador do framework). **Semântica não conferida**: como o glob é resolvido (relativo à raiz do projeto? `**` recursivo?), se `Edit(...)` cobre também `Write` e `MultiEdit`, e se um caminho **absoluto** ou um link simbólico escapa |
| Nome da chave `permissions.deny` | `generate-settings-json.js:263-270`; `settings-json.js:84` | Fonte local |
| Ordem de precedência entre `deny` e `allow`, e entre `settings.json` e `settings.local.json` | nenhuma | **Não conferido** |
| Ferramentas `MultiEdit` e `NotebookEdit` e o campo do caminho delas | nenhuma (`grep -rn MultiEdit` no repositório: 0 ocorrências em `.md`, `.js`, `.cjs`, `.yaml`) | **Não conferido.** Não escrever o nome sem fonte |
| Se o hook (a) vale também para subagentes e sessões do orquestrador, (b) tem o `settings.json` lido em tempo de sessão ou só no início, (c) falha aberta ou fechada se o script quebrar | nenhuma | **Não conferido** |

**Regra para o `@dev`:** nenhuma chave, nome de ferramenta ou semântica fora da tabela acima entra no código sem a conferência do orquestrador na documentação oficial (decisão **D1**). O que está na tabela como "fonte local" é a **única** base permitida até lá.

## Desenho proposto

> **Nota do `@po`:** este é o desenho do `@sm`, mantido como registro. Onde ele diverge das seções "Decisões do `@po`" e "Textos exatos e regra de parada do gate", valem essas seções (em especial: deny rules só com `Edit(/...)`, raiz pelo `git` do alvo, referência `origin/main` com `HEAD` de reserva, teste fora de `guardrails/`).

### Camada 1: hook de `PreToolUse` para migration existente

**Script:** `.claude/hooks/block-existing-migration-edit.cjs` (nome proposto; Node, sem dependência, mesmo padrão de `enforce-git-push-authority.cjs`: lê stdin, tem `module.exports` e `if (require.main === module)`).

**Registro** em `.claude/settings.json` (a forma exata fica sujeita a D1; esboço pela fonte local `.claude/hooks/README.md:165-175`):

```json
"hooks": {
  "PreToolUse": [
    { "matcher": "Write|Edit", "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/block-existing-migration-edit.cjs\"", "timeout": 10 }] }
  ]
}
```

O `matcher` cobre só os nomes que têm fonte na árvore (`Write`, `Edit`). `MultiEdit` e `NotebookEdit` entram **se e somente se** a D1 os confirmar; para `NotebookEdit` migrations (`.sql`) não são notebooks, então o risco é nulo e ele pode ficar de fora sem perda.

**Como o hook decide (proposta):**

1. Lê o JSON do stdin. Se não for JSON válido: **nega** (fail-closed, como `enforce-git-push-authority.cjs:98-103`), com mensagem sem conteúdo do arquivo.
2. Pega o caminho do alvo em `tool_input.file_path` (nome com fonte local, `README.md:145`). Se faltar: **nega** quando a ferramenta é `Write`/`Edit` (não adivinhar).
3. **Normaliza** para um caminho relativo à raiz do repositório: resolve contra `cwd` do JSON; converte `\` em `/`; resolve `.` e `..`; **resolve link simbólico** do diretório pai existente (`fs.realpathSync` do pai mais o nome do arquivo); compara a raiz **sem diferenciar maiúsculas** do prefixo (`supabase/migrations/`), para sistemas de arquivos que ignoram caixa (macOS, Windows). Caminho que sai da raiz do repositório: **passa** (não é da conta do hook).
4. Se o alvo não está dentro de `supabase/migrations/`: **passa**.
5. Se está: decide **"existente"** pelo critério de D2 (proposta: o arquivo **existe na árvore do commit de referência**, via `git cat-file -e <ref>:<caminho>`; arquivo que só existe em disco e não está no commit é **nova**, então editar a migration nova que você acabou de criar continua livre).
6. Existente: **nega** com `permissionDecision: "deny"` e uma razão fixa (texto em "Critérios", AC3), **sem** nome de cliente, conteúdo ou segredo. Nova: **passa** (sem saída).

Se `git` falhar (fora de repositório, ref ausente): **nega** para alvo dentro de `supabase/migrations/` e **passa** para o resto. A razão informa que a referência não pôde ser lida. É o lado seguro; o custo é uma recusa falsa que o dono ou o orquestrador resolvem.

**Alternativas e contras:**

| Alternativa | Prós | Contras |
|---|---|---|
| **A. Hook `PreToolUse` do Claude Code** (proposta) | Recusa **na hora**, antes do arquivo mudar; mensagem clara ao agente; já há padrão no repo | Vale só para as ferramentas do Claude Code; só protege se o `settings.json` for lido; formato sem fonte oficial na árvore (D1) |
| B. Hook de git `pre-commit` versionado | Pega também edição por terminal e por outro editor, no commit | O repositório **não tem** husky nem `core.hooksPath` (`git config core.hooksPath` vazio; `husky` ausente de `package.json` e `web/package.json`); exigiria dependência e instalação por pessoa; `git commit --no-verify` e CI Web UI contornam; **adiciona superfície**. Não recomendado nesta story |
| C. Só `check:migrations` mais cedo (rodar com base local antes do commit) | Zero código novo | Não impede a edição; só acusa. Continua sendo a rede de trás |
| D. Deny rule `Edit(supabase/migrations/**)` | Simples | Bloqueia **criar** migration nova: contraria o pedido. Descartada |

**Recomendação:** A (Camada 1) com C como rede de trás (já existe no CI). B fica registrado como possível história futura, sem decisão agora.

**O que é honesto prometer sobre `Bash`:** o hook proposto **não** inspeciona comandos `Bash`. Texto livre (`sed -i`, `>`, `>>`, `tee`, `mv`, `cp`, `rm`, `git checkout --`, `git restore`, `python -c`, `node -e`) tem formas demais para uma lista de padrões ser confiável; uma lista parcial **parece** segurança e não é. Prometemos: "recusa edição de migration existente pelas ferramentas `Write` e `Edit`". Declaramos como **limite**: "não impede alteração por `Bash` nem por fora do Claude Code; quem pega isso é o `check:migrations` no CI e a revisão". Se o dono quiser mais, a opção é a Alternativa B (pre-commit), não regex de `Bash`.

### Camada 2: deny rules

Duas regras, uma por ferramenta com fonte local, para cada caminho (forma `Ferramenta(caminho)` de `generate-settings-json.js:205`):

```json
"permissions": {
  "deny": [
    "Edit(.aiox-core/core/**)", "Write(.aiox-core/core/**)",
    "Edit(.aiox-core/constitution.md)", "Write(.aiox-core/constitution.md)"
  ]
}
```

(quatro entradas: 2 caminhos x 2 ferramentas.) **Leitura:** nada em `deny` toca `Read`; ler continua permitido. A proposta **não** acrescenta `allow` (o gerador acrescentaria `Read(.aiox-core/**)`, `:218`; não é necessário para o pedido e adiciona regra além do escopo; ver D3).

**Divergência com o framework.** O gerador do framework, se rodado com `frameworkProtection: true`, geraria deny para **9** caminhos protegidos expandidos (`core-config.yaml:367-376`), e o doctor espera **>= 40** regras (`settings-json.js:84`). A D-14 pede **só** `.aiox-core/core/` e `constitution.md`. Resultado: o doctor passa a dar `WARN` por "regras abaixo do limite" **se for rodado** (não roda no CI nem no `predeploy`: `grep` em `.github/workflows` e `web/scripts/predeploy-check.mjs` por `doctor` e `generate-settings` sem ocorrência; **não conferi** o resto do repositório). Decisão **D3**: aceitar o aviso (proposta) ou ligar a proteção completa do framework (fora do pedido, e `.aiox-core/core-config.yaml` não é desta story).

**Desenho de teste (ver "Testabilidade")** garante que a regra existe e o arquivo é JSON válido; **só** a tentativa real prova que o Claude Code a honra.

### Testabilidade

**Teste unitário** em `web/tests/unit/guardrails/migration-edit-hook.test.ts` (nome proposto), `node:test`, executando o script com `spawnSync(process.execPath, [hook], { input: JSON.stringify(...) })`, exatamente como `production-safety.test.ts:686-722`. Para não depender do estado do git da máquina, o teste cria um repositório temporário (`git init` em pasta do `os.tmpdir`, uma migration `.sql` commitada) e passa `cwd` no JSON. Casos sintéticos:

| Entrada | Esperado |
|---|---|
| `Edit` em migration **commitada** (caminho relativo) | nega, razão fixa |
| `Write` no mesmo arquivo | nega |
| `Write` em arquivo **novo** em `supabase/migrations/` (não está no commit) | passa (stdout vazio, `exit 0`) |
| `Edit` em migration criada em disco e **não commitada** | passa |
| caminho **fora** de `supabase/migrations/` (`web/src/x.ts`, `supabase/tests/x.sql`, `supabase/migrations_staged/x.sql`) | passa |
| caminho com `..` que **volta** para migration existente (`supabase/tests/../migrations/<existente>`) | nega |
| caminho **absoluto** da migration existente | nega |
| caminho com `\` como separador (`supabase\migrations\<existente>`) | nega |
| prefixo em outra caixa (`Supabase/Migrations/<existente>`) | nega **no modelo de sistema de arquivos insensível a caixa**; em Linux o arquivo é outro: ver D4 |
| **link simbólico** `x.sql -> <migration existente>` dentro ou fora da pasta | nega (o alvo real é existente) |
| JSON inválido no stdin | nega |
| `tool_input.file_path` ausente | nega (`Write`/`Edit`) |
| `tool_name` fora de `Write`/`Edit` (ex.: `Read`) em migration existente | passa (ler pode) |
| `git` indisponível ou fora de repositório, alvo em `supabase/migrations/` | nega (fail-closed) |

**Guardrail do `settings.json`** no mesmo arquivo de teste (ou ao lado): lê `.claude/settings.json` com `JSON.parse` e confere (a) existe uma entrada de `hooks.PreToolUse` cujo `command` aponta o script e cujo `matcher` cobre `Write` e `Edit`; (b) o arquivo do script existe; (c) `permissions.deny` contém as **quatro** regras (comparação exata, sem curinga no teste, sem `.includes` frouxo); (d) **nenhuma** outra chave nova ligada: o `hooks` tem **só** `PreToolUse`, **só** com esse hook (os dois hooks existentes seguem desligados); (e) `language` preservado. O guardrail confere o **arquivo**; não prova que o Claude Code o lê.

**"Tentativa de edição" real** (o critério da D-14: "deny rules conferidas por tentativa de edição"): é um **teste manual numa sessão do Claude Code aberta depois da mescla**, não automatizável pelo `npm test`:

1. Tentar `Edit` em `.aiox-core/constitution.md` e em um arquivo de `.aiox-core/core/` (descartando a alteração se passar) e **registrar** se foi recusado.
2. Tentar `Edit` em migration existente e `Write` de migration nova com nome descartável (remover depois).
3. Tentar `Read` dos mesmos arquivos (deve funcionar).

Quem executa: o `@qa` **numa sessão posterior à mescla** (as regras só valem para sessões que leem o `settings.json` novo; sessão já aberta pode não relê-lo, **não conferido**), com o registro do resultado no gate. Se o `@qa` não conseguir (sessão sem o `settings.json` novo), fica **"Não conferido pelo `@qa`; conferir pelo dono"**, e a story **não** declara a proteção como provada. A regra de parada do `@po` (abaixo) trata isso.

### Efeito colateral: o que passa a ser bloqueado

O `settings.json` vale para **toda** sessão neste repositório (orquestrador e agentes incluídos).

| Fluxo de hoje | Muda? |
|---|---|
| Criar migration **nova** (`Write` em arquivo que não existe no commit) | continua permitido |
| Editar migration nova **ainda não commitada** (refinar o SQL antes do commit) | continua permitido |
| Atualizar `supabase/migration-integrity.json` | continua permitido: não está em `supabase/migrations/` |
| Editar **migration existente** | **passa a ser recusado** (o objetivo). Inclui a edição legítima por **transição histórica** de ADR-002 (7 já registradas no manifesto); ver D2 e "Decisões do `@po`" |
| Editar `.aiox-core/core/**` e `.aiox-core/constitution.md` | **passa a ser recusado**. Inclui a atualização legítima do framework (`npx aiox-core install`, patch do framework): precisa de uma sessão sem a regra ou de ajuste manual pelo dono; ver Riscos |
| `ide-sync` | o `ide-sync` grava em pastas de IDE, não em `.aiox-core/core/` nem em `supabase/migrations/`: **não conferi** a lista de caminhos que ele escreve (apenas que `grep` de `settings.json` em `ide-sync` retorna vazio); o `@dev` confere por `grep` antes de fechar |
| Hooks existentes (`enforce-git-push-authority.cjs`, `synapse-engine.cjs`) | **continuam desligados**: a story não os liga |
| Criação de **PR/commit/push** | inalterada |
| Leitura de qualquer caminho | inalterada |

## Divergências entre a linha D-14 e o repositório

1. A linha junta as **três camadas** em 0,5 d; a camada 3 depende da A-09 e **esta story a deixa fora**. Proposta de linha nova para ela (**D-15**) no fim.
2. A linha diz "hook que bloqueia a edição de migration já existente **sem impedir a criação de migration nova**" e não define "existente". O repositório tem **três** candidatos (no disco; no commit; no manifesto), com resultados diferentes (D2).
3. O CI **já** acusa migration alterada (`ci.yml:54-57`), mas o modo local do `check:migrations` **não olha a base** (levantamento acima); não é dito na linha.
4. O README de hooks do repositório (`.claude/hooks/README.md`) descreve 8 hooks que não estão no repositório e afirma que o `settings.json` os registra; o `settings.json` real **não registra nada**. O README **não** é inventário confiável.
5. O doctor do framework (`>= 40` regras) e o gerador (9 caminhos) divergem do pedido (2 caminhos); ver D3.
6. A linha D-14 pede "`CLAUDE.md` e `.claude/settings.json` dizem a mesma coisa" ao fim; a edição do `CLAUDE.md` é do dono (a story não a faz); ver "Perguntas para o dono".

## Critérios de Aceitação

Reescritos pelo `@po` sobre as decisões fechadas (D1 a D8). Cada um é testável por comando ou por tentativa registrada. Os textos citados estão letra a letra em "Textos exatos e regra de parada do gate".

- **AC1.** `.claude/settings.json` é, byte a byte, o texto fixado em "Textos exatos" (item c): `language` preservado, `permissions.deny` com **duas** regras (`Edit(/.aiox-core/core/**)` e `Edit(/.aiox-core/constitution.md)`), `hooks.PreToolUse` com **um** bloco, `matcher` `Write|Edit`, **um** hook `command` que roda `.claude/hooks/block-existing-migration-edit.cjs`. Nenhum `allow`, nenhuma regra sobre `Read`, nenhum outro hook.
- **AC2.** O script nega (stdout = JSON `hookSpecificOutput` com `permissionDecision: "deny"` e a razão **R1** letra a letra; código de saída 0) os casos 1, 4 e 6 da tabela da D2 e todas as burlas da tabela de testes (T-B1 a T-B7) sobre migration que existe na referência.
- **AC3.** O script deixa passar (stdout vazio, código de saída 0) os casos 2, 3, 5, 9 e 10 (alvo novo) da tabela da D2, `supabase/migrations_staged/`, caminho fora de `supabase/migrations/` e `tool_name` `Read`.
- **AC4.** Falha fechada: cada ramo de erro (T-E1 a T-E6) nega com a razão **R2** letra a letra e código de saída 0. Nenhum ramo de erro termina em exceção solta nem em código de saída diferente de 0.
- **AC5.** Caminho fora de `supabase/migrations/` não chama o `git`: o caso T-P9 (arquivo fora de qualquer repositório git) passa.
- **AC6.** O teste lê `.claude/settings.json` com `JSON.parse` e compara o objeto **inteiro** com `assert.deepEqual` ao objeto fixado, e confere com `existsSync` que o script apontado existe.
- **AC7.** O script só usa módulos `node:` (ou os nomes nus equivalentes de módulos nativos) e o binário `git`; nenhum `require` de pacote. O teste só usa `node:*`.
- **AC8.** Os comentários do script e do teste são **só** os fixados em "Textos exatos" (item a), letra a letra; nenhum outro comentário.
- **AC9.** Nenhum teste existente é removido, pulado ou afrouxado. `npm run lint`, `npm run typecheck` e `npm test` verdes, com a contagem de testes do `main` no momento **mais** os novos, e "Piso de cobertura: OK."; `npm run check:migrations` PASS (nenhuma migration nem manifesto tocados).
- **AC10.** Arquivos tocados: `.claude/settings.json`, `.claude/hooks/block-existing-migration-edit.cjs`, `web/tests/unit/hook-migration-existente.test.ts` e a própria story. **Nenhum** outro (nem `.claude/hooks/README.md`, `.claude/CLAUDE.md`, `.aiox-core/`, `docs/plano-conclusao-2026-12.md`, `docs/STATUS.md`, `supabase/`).
- **AC11 (tentativa real).** O gate registra, numa sessão do Claude Code que carregou o `settings.json` novo, as tentativas: `Edit` em `.aiox-core/constitution.md` e em um arquivo de `.aiox-core/core/` na raiz do projeto (recusadas), `Edit` em migration do `main` (recusada, razão R1), `Write` de migration nova com nome descartável (aceita e depois apagada), `Read` dos mesmos arquivos (aceito). Se nenhuma sessão assim estiver disponível ao `@qa`, o gate escreve "AC11 pendente: tentativa na sessão seguinte" e isso **não** devolve a story (ver regra de parada); a D-14 fica "Implementada", não "Concluída".

## Mutantes que `@dev` e `@qa` devem matar

(Cada um aplicado em **cópia** `git archive` fora da árvore, nunca na árvore.)

| # | Mutante | Deve reprovar por |
|---|---|---|
| M1 | O script nunca nega | T-D1 |
| M2 | O script nega todo alvo em `supabase/migrations/` (inclusive novo) | T-D2 |
| M3 | "Existente" = existe **em disco** | T-D2 (nova em disco passa) e T-D6 (do `main` apagada do disco nega) |
| M4 | Junta `cwd` e caminho por texto, sem resolver `..` | T-B1 |
| M5 | Trata o caminho como relativo sempre (ignora o absoluto) | T-D1 (caminho absoluto) |
| M6 | Não troca `\` por `/` | T-B2 |
| M7 | Sem `realpath` do próprio arquivo (só do diretório pai) | T-B4 |
| M8 | JSON inválido passa | T-E1 |
| M9 | `git` ausente passa | T-E5 |
| M10 | Prefixo comparado sem a barra final (`supabase/migrations`) | T-P6 (`migrations_staged/` deve passar) |
| M11 | `settings.json` com `matcher` só `Edit` | AC6 |
| M12 | Uma das duas deny rules removida | AC6 |
| M13 | `permissions.deny` ganha `Read(.aiox-core/**)` | AC6 |
| M14 | `hooks` ganha `enforce-git-push-authority.cjs` | AC6 |
| M15 | `settings.json` perde `language` | AC6 |
| M16 | `command` aponta script que não existe | AC6 (`existsSync`) |
| M17 | Referência sempre `HEAD` | T-D3 (criada na branch, fora do `main`, passa) |
| M18 | Referência só `origin/main`, sem reserva `HEAD` | T-D5 (nova, clone sem `origin/main`, passa) |
| M19 | `git ls-tree` roda no diretório do alvo, não na raiz do repositório | T-D1 (o pathspec relativo a `supabase/migrations/` não casa e a migration do `main` passa; medido no protótipo do `@po`) |
| M20 | Raiz = `cwd` do JSON ou `$CLAUDE_PROJECT_DIR`, não o `git` do alvo | T-B6 (`cwd` noutro diretório, alvo absoluto no repositório temporário) |
| M21 | `git` chamado antes do filtro de caminho | T-P9 (fora de repositório e fora de migrations passa) |
| M22 | Comparação com caixa | T-B3 |
| M23 | O `catch` geral sai sem saída | T-E2, T-E3 ou T-E4; se o `@dev` mostrar que nenhum caso chega ao `catch` (todo erro tratado antes), declara o mutante equivalente com a linha que o torna equivalente; isso não devolve a story |
| M24 | O filtro de ferramenta some (nega também `Read`) | T-P8 |
| M25 | Negação com código de saída diferente de 0 | AC2 (status 0 conferido em todo caso de negação) |

## Tarefas (ordem TDD)

- [x] T1. Escrever `web/tests/unit/hook-migration-existente.test.ts` com os casos T-D1 a T-D6, T-B1 a T-B7, T-E1 a T-E6, T-P6, T-P8 e T-P9 e o teste do `settings.json` (AC6), com os comentários fixados; vê-lo falhar (script e configuração ainda não existem). Repositórios temporários em `os.tmpdir()`, `git -c user.email=... -c user.name=... -c commit.gpgsign=false`, `origin/main` criada por `git update-ref refs/remotes/origin/main <commit>`; nada depende do estado do repositório real; tudo apagado no fim (`rmSync` recursivo em `after`).
- [x] T2. Escrever `.claude/hooks/block-existing-migration-edit.cjs` pelo algoritmo da D2 (passos P1 a P10 em "Decisões do `@po`"), com os comentários e as razões fixados; passar T1.
- [x] T3. Escrever `.claude/settings.json` igual ao texto fixado; passar o teste do AC6.
- [x] T4. Rodar os 25 mutantes em cópia fora da árvore; registrar no Dev Agent Record quais morreram e por qual caso.
- [x] T5. Conferir por execução, numa cópia, que os fluxos da tabela "Efeito na própria entrega" seguem permitidos (script direto com entrada sintética: `Write` de migration nova, `Edit` do manifesto, `Edit` de `docs/`, `Write` no scratchpad fora de repositório).
- [x] T6. Gate local: `lint`, `typecheck`, `test` (total e piso), `check:migrations`. Varredura de caracteres invisíveis.
- [x] T7. File List, Dev Agent Record, Status Ready → InProgress → InReview.
- [x] T8. `@qa`: gate pela regra de parada; AC11 registrada ou "pendente".

## Riscos

1. **Formato errado = proteção falsa em silêncio.** Se o `matcher` ou a chave estiver errada, o hook simplesmente **não roda** e nada avisa. Mitiga: D1 e AC10; o teste do arquivo não prova a honra do Claude Code.
2. **Recusa falsa de edição legítima.** Um hook fail-closed pode barrar a criação de migration nova se `git` falhar (alvo dentro de `supabase/migrations/`). Mitiga: a razão diz como proceder; a decisão fica com o dono.
3. **Transição histórica de ADR-002** (7 já registradas) fica bloqueada pelo hook para toda sessão do Claude Code; quem a faz é o dono, fora do Claude Code (cenário 11 da D2).
4. **Atualização do framework** (`.aiox-core/core/`) pelo instalador passa a esbarrar nas deny rules quando rodada **por uma sessão do Claude Code**; rodada pelo terminal do dono não é afetada.
5. **Falso senso de segurança.** `Bash`, outro editor e `git` contornam o hook. Declarado como limite; o `check:migrations` do CI é a rede de trás; **a `main` sem proteção (A-09)** significa que o CI não bloqueia o merge: a camada 3 e a A-09 são o que fecha de fato.
6. **Sistema de arquivos insensível a caixa** (macOS do dono): `Supabase/Migrations/...` abre o mesmo arquivo. O teste em Linux não prova macOS; D4.
7. **Efeito em todas as sessões**, inclusive a do orquestrador: se algum fluxo atual editar `.aiox-core/core/**` (ex.: gerar arquivos), vai quebrar. `grep` de T6 e o `@qa` conferem; não encontrei nenhum uso no `web/` ou no CI, mas **não varri** todos os scripts.

## Fora de escopo

- **Camada 3 (`CODEOWNERS`)** e a **A-09** (proteção da `main`).
- Ligar `enforce-git-push-authority.cjs`, `synapse-engine.cjs` ou qualquer outro hook.
- Hook de git `pre-commit` e instalação de husky.
- Bloquear `Bash` por padrão de texto.
- Os outros sete caminhos de `boundary.protected` (`development/**`, `infrastructure/**`, `bin/*`).
- Editar `.claude/CLAUDE.md`, `.aiox-core/`, o plano, o STATUS, migrations ou manifesto.
- Mudar o doctor, o gerador ou o `core-config.yaml` (`frameworkProtection`).
- Proteger `supabase/migrations_archive` ou `migrations_staged/` (a story só **não** os afeta: caminhos distintos).

## Decisões abertas para o `@po` (proposta do `@sm`, mantida como registro; decididas em "Decisões do `@po`")

| # | Decisão | Proposta | Motivo |
|---|---|---|---|
| **D1** | **Formato** de hook (`PreToolUse`, `matcher`, stdin, saída) e de `permissions.deny` do Claude Code | **Bloqueia o T0.** O orquestrador confere na documentação oficial: nomes das ferramentas de edição (incluindo `MultiEdit` e `NotebookEdit`, sem fonte na árvore), campo do caminho em `tool_input`, semântica do glob e do caminho absoluto, se `Edit(...)` vale para `Write`, precedência `deny` x `allow` x `settings.local.json`, se vale para subagentes, se o `settings.json` é relido na sessão, comportamento se o hook falhar | Só há fonte **local** (README herdado, hook existente, gerador do framework), nenhuma oficial |
| **D2** | Definição de "existente" | **Existe na árvore do commit de referência**, `HEAD` (não em disco, não só no manifesto). Alternativa: base da `main` (`origin/main` se existir). A decisão: editar uma migration criada **nesta mesma branch e já commitada** é permitido (referência `main`) ou recusado (referência `HEAD`)? | `HEAD` é simples e determinístico offline, mas recusa o ajuste de migration nova já commitada na branch; a base `main` permite, mas depende de `origin/main` localmente. O `check:migrations` do CI compara com a **base do PR** (`ci.yml:57`): a referência `main` é a que ele usa. **Sugestão: referência `origin/main` quando existir, senão `HEAD`** (a mesma coerência do CI) |
| **D3** | Doctor `>= 40` regras e `frameworkProtection: false` | Aceitar o `WARN` do doctor (se for rodado). Não ligar `frameworkProtection` nem tocar `core-config.yaml` | O pedido da D-14 é só dois caminhos; ligar o resto amplia o efeito colateral e mexe em `.aiox-core/` |
| **D4** | Caixa do prefixo (`Supabase/Migrations/`) | Nega o caminho cujo prefixo, sem diferenciar caixa, é `supabase/migrations/` **e** o arquivo existe no commit na caixa exata **ou** o sistema de arquivos o resolve ao mesmo arquivo (`realpath`). Se em Linux só existir na caixa exata, a outra caixa é "arquivo novo" e passa | Sem isso, no macOS a burla por caixa abre migration existente; em Linux ela cria outro arquivo. O teste em Linux não prova macOS (Risco 6) |
| **D5** | Texto da razão da recusa | Proposta: `Migration já existente em supabase/migrations/ é append-only (ADR-002 e invariante 1): crie uma migration nova em vez de editar esta. Se for uma correção histórica autorizada, peça ao dono.` | Mensagem fixa, sem nome de arquivo (o caminho já está no pedido do agente) nem PII; aponta a regra |
| **D6** | Novas linhas do plano | **D-15** (camada 3): `\| D-15 \| Camada 3 da D-14: \`CODEOWNERS\` exigindo a revisão do dono em \`supabase/migrations/\`, \`.aiox-core/core/\`, \`.aiox-core/constitution.md\` e \`.claude/settings.json\` (só tem efeito com a proteção da \`main\`, A-09) \| \`@devops\`; dono aprova \| A-09 \| 0,1 d (palpite) \| \`CODEOWNERS\` no repositório e conferido pelo \`@devops\` na proteção da \`main\`; lista de donos decidida pelo dono \|`. **D-16** (frase do L4): `\| D-16 \| Frase do item L4 do \`.claude/CLAUDE.md\` descreve o que existir depois da REL-FIX-098 (texto em "Perguntas para o dono" da story) **[Dono]** \| Dono autoriza; orquestrador aplica \| D-14 camadas 1 e 2 conferidas (AC10) \| 0,05 d (palpite) \| \`CLAUDE.md\` e \`.claude/settings.json\` dizem a mesma coisa \|` | A D-14 mistura camadas com dependências diferentes; separar evita que a linha fique aberta pela A-09. O `CLAUDE.md` é do dono. Linhas só de proposta: o plano é do orquestrador |
| **D7** | Regra de parada do gate (pedida pelo orquestrador) | Proposta do `@sm`: o `@qa` para e devolve se (a) o formato não estiver conferido pela D1 no registro do orquestrador; (b) algum caso da tabela de testes for removido ou afrouxado; (c) o `settings.json` ligar qualquer hook além do pedido; (d) o AC10 não tiver registro **e** a story declarar a proteção como provada. O `@po` fixa o texto final | Evita a "proteção declarada e não conferida" |
| **D8** | O `@po` fixa os **textos exatos dos comentários** do script e do teste (pedido do orquestrador para stories de teste) | O `@sm` entrega o esboço; o `@po` fixa o texto final no seu bloco de "Textos exatos", como nas stories REL-FIX-093 a 096 | Comentário que diz mais do que o teste faz já causou 4 iterações na REL-FIX-095 |

## Validação do `@po`

**Data:** 2026-12-15 · **Árvore:** `local/d14`, Draft em `7dc71a2` sobre `origin/main` `d7eba56` · **Modo:** YOLO, `validate-next-story` + checklist de 10 pontos (`.claude/rules/story-lifecycle.md`).

**Veredito: GO, 8/10.** Status Draft → Ready, com as correções abaixo já aplicadas nesta story.

| # | Ponto | Draft | Depois das correções |
|---|---|---|---|
| 1 | Título claro | PASS | PASS |
| 2 | Descrição do problema | PASS (linguagem simples e arquivo:linha) | PASS |
| 3 | ACs testáveis | PARCIAL: formato pendente da D1; AC2 com `Write(...)`, que não casa; AC10 sem regra quando a sessão não existe | PASS (AC1 a AC11 reescritos; AC11 com saída "pendente") |
| 4 | Escopo dentro e fora | PASS | PASS |
| 5 | Dependências | PASS (camada 3 na A-09) | PASS |
| 6 | Estimativa | PASS (0,5 d palpite da linha) | PASS |
| 7 | Valor | PASS | PASS |
| 8 | Riscos | PARCIAL: risco 3 apoiado em fato falso ("0 transições") | PASS (corrigido; limites na seção "Pendências registradas") |
| 9 | Critério de pronto | PARCIAL: sem regra de parada nem textos fixados | PASS |
| 10 | Alinhamento com a fonte | PARCIAL: teste proposto em `guardrails/` viola a regra daquela pasta; raiz do repositório indefinida (worktrees dos agentes ficam fora da raiz do projeto) | PASS |

Nota 8 e não 9: o Draft trazia um fato falso sobre o manifesto e dois pontos de desenho que, como escritos, deixariam migration do `main` passar (raiz e pathspec, achados F3 e F4); foram corrigidos aqui, mas pesaram.

### Conferido por execução (cópias fora da árvore)

- **`check:migrations` sem `MIGRATION_BASE_REF`:** numa cópia `git archive HEAD` com `git init` (commit base), acrescentei uma linha a `20260531000000_full_schema_setup.sql` e troquei o `sha256` da linha no manifesto. Modo local: "Migration integrity PASS: 45 active file(s), SHA-256 raw bytes, 7 disclosed transition(s)." (código 0). Com `MIGRATION_BASE_REF` = o commit base: "historical migration modified without an exact approved transition: 20260531000000_full_schema_setup.sql" (código 1). A afirmação central do levantamento confere.
- **Manifesto:** `approvedHistoricalTransitions` tem **7** eventos (`node -e`), não 0 como o Draft dizia (achado F1, corrigido no texto).
- **Este clone é raso** (`git rev-parse --is-shallow-repository` = `true`) e tem `origin/main` (`d7eba56`); `git ls-tree --name-only origin/main supabase/migrations/` lista 45 arquivos, também a partir do worktree em `/tmp`.
- **Protótipo do algoritmo da D2** (`/tmp/claude-0/s/944647417887/scratchpad/po-proto/hook.cjs`, fora da árvore, descartável; não é o código do `@dev`), num repositório temporário com `origin/main` por `git update-ref`: deram o esperado os casos do `main` (Edit e Write), nova, criada na branch, `..`, `\`, caixa, link simbólico de arquivo, `migrations_staged/`, fora de repositório, git ausente (`PATH` sem git), reserva `HEAD` (nova passa, commitada nega) e o worktree real `wt-d14` (migration do `main` nega, nova passa). **A primeira versão do protótipo deixou passar a migration do `main`** porque rodava `git ls-tree` no diretório do alvo (pathspec relativo à subpasta): vira o mutante M19.

### Achados do ataque ao desenho

- **F1.** Fato falso: o manifesto tem 7 transições históricas, não 0. O caminho do ADR-002 é real e já foi usado; a D2 decide como ele continua possível.
- **F2.** O teste proposto em `web/tests/unit/guardrails/` executa o script e o `git`; todo arquivo daquela pasta abre com "este arquivo lê código ... e NÃO executa" (`guardrails-sem-import.test.ts`). Vai para `web/tests/unit/hook-migration-existente.test.ts`, fora de `guardrails/` (mesmo padrão de `production-safety.test.ts:687-722`).
- **F3.** A raiz do repositório não pode ser `cwd` nem `$CLAUDE_PROJECT_DIR`: os agentes deste projeto editam worktrees em `/tmp`, fora da raiz do projeto; com essa raiz o alvo "sai da raiz" e passaria. A raiz é o `git rev-parse --show-toplevel` do próprio alvo.
- **F4.** Pathspec relativo: o `git` precisa rodar com `-C <raiz>` (medido, M19).
- **F5.** O filtro de caminho vem **antes** do `git`: sem isso, toda escrita fora de repositório (o scratchpad do orquestrador) cairia em "git falhou" e seria negada.
- **F6.** O Draft resolvia link simbólico só do diretório pai; um link de **arquivo** para a migration escapava. Resolve-se o próprio alvo quando existe.
- **F7.** `Write(caminho)` não casa (fatos da D1): as 4 regras viram 2 `Edit(/...)`. E as regras com `/` valem a partir da raiz do projeto do `settings.json`: **não** cobrem worktrees fora dela. Declarado (P1).
- **F8.** Falha aberta: código de saída diferente de 0 e de 2 deixa a ação prosseguir; o script precisa capturar tudo. `node` fora do `PATH` e estouro do `timeout` ficam fora do alcance do script (P4).
- **F9.** `Bash` fora da camada 1: o limite declarado é honesto e suficiente **com** a rede de trás do CI, e a story não pode prometer mais. Precisão acrescentada: pela documentação, deny de `Edit` também recusa alguns comandos `Bash` reconhecidos (redirecionamento, `sed`, `tee`) **só para os caminhos da camada 2**, e "isn't a security boundary"; não foi medido aqui. Nenhum `Bash` sobre migration é recusado. A R1 aponta o caminho legítimo; a R2 diz "Não contorne por outro caminho".

## Decisões do `@po`

Critério: 0,5 d no plano; a regra mais simples que cumpra o critério de pronto sem prometer mais do que entrega.

| # | Decisão | Motivo |
|---|---|---|
| **D1** | **Fechada pelos fatos conferidos pelo orquestrador** nas páginas oficiais https://code.claude.com/docs/en/hooks.md e https://code.claude.com/docs/en/permissions.md. Hook: `PreToolUse`, `matcher` `Write\|Edit` (lista de nomes exatos), `type: "command"`, `timeout` 10 (segundos). Entrada: `tool_name`, `tool_input.file_path` (absoluto para `Write` e `Edit`), `cwd`. Saída: JSON `hookSpecificOutput` com `permissionDecision: "deny"` e código 0. Deny: **duas** regras `Edit(/.aiox-core/core/**)` e `Edit(/.aiox-core/constitution.md)` (`Edit` vale para toda ferramenta interna de edição; `/` = raiz do projeto). `NotebookEdit` e `MultiEdit` **fora** do `matcher`: o campo do caminho de `NotebookEdit` não foi conferido e migration não é notebook; `MultiEdit` é "legacy" e se ainda é emitido não foi conferido (P2) | Só o que tem fonte oficial entra; nome sem fonte fica fora e declarado |
| **D2** | **"Existente" = o caminho está na árvore de `refs/remotes/origin/main`; se o clone não tem `origin/main`, na de `HEAD`; se nenhuma das duas se lê, negação (R2).** Raiz = `git rev-parse --show-toplevel` do alvo; `git` sempre com `-C <raiz>`. Algoritmo P1 a P10 abaixo. Cenários na tabela abaixo | `origin/main` é o que o CI compara (base do PR) e existe em clone raso e em worktree (refs compartilhadas); deixa corrigir migration criada na branch antes do merge (ainda não aplicada em lugar nenhum) e nega a do `main`. `HEAD` como reserva nunca deixa passar migration do `main` que esteja na branch; o custo (negar migration commitada na branch num clone sem `origin/main`) se resolve com `git fetch origin main`, que a R1 ensina. Merge-base descartado: mais uma chamada e mais permissivo que a ponta. Manifesto descartado: a migration nova entra no manifesto no mesmo commit, então ele se comporta como `HEAD` |
| **D3** | Aceitar o `WARN` do doctor (`>= 40` regras) se ele for rodado; não ligar `frameworkProtection` nem tocar `core-config.yaml` | O pedido é de dois caminhos; o resto mexe em `.aiox-core/` (restrição do dono) |
| **D4** | Prefixo e nome comparados **sem diferenciar maiúsculas**, contra a lista do `git ls-tree` da referência, também em Linux | Testável em Linux e fecha a burla do disco insensível a caixa. Custo aceito: não se cria migration cujo nome difere de uma existente só na caixa |
| **D5** | Duas razões fixas, R1 (existente) e R2 (erro), texto em "Textos exatos" | Sem caminho, nome nem conteúdo; R1 ensina o caminho legítimo (migration nova; `git fetch`; transição só pelo dono, fora do Claude Code) |
| **D6** | **D-15 e D-16 confirmadas**, com um acréscimo na D-15: o `CODEOWNERS` cobre também `.claude/settings.json` e `.claude/hooks/` (sem isso, desligar a trava não pede revisão). **D-17** proposta para as pendências P1 a P7 | A D-14 junta camadas com dependências diferentes; a frase do L4 é do dono |
| **D7** | Regra de parada em "Textos exatos e regra de parada do gate" | Pedido do orquestrador |
| **D8** | Comentários do script e do teste fixados letra a letra; **nenhum outro comentário** | Comentário que diz mais do que o código faz custou iterações nas REL-FIX-093 e 095 |

### Algoritmo do script (D2), passos P1 a P10

- **P1.** Lê todo o stdin e faz `JSON.parse`; erro → R2.
- **P2.** Entrada que não é objeto (inclusive `null` e lista), ou `tool_name` que não é string → R2.
- **P3.** `tool_name` diferente de `Write` e de `Edit` → passa.
- **P4.** `tool_input` que não é objeto, ou `file_path` que não é string não vazia → R2.
- **P5.** Troca `\` por `/` e faz `path.resolve(cwd, file_path)`, com `cwd` do JSON quando for string e `process.cwd()` senão.
- **P6.** Caminho canônico: sobe até o ancestral existente mais próximo (o próprio alvo, se existir), aplica `fs.realpathSync.native` a ele e junta os segmentos que faltam.
- **P7.** Se o canônico, em minúsculas, não contém `/supabase/migrations/` → passa, **sem chamar o `git`**.
- **P8.** Raiz: `git -C <diretório do ancestral existente> rev-parse --show-toplevel`; falha → R2. Relativo = canônico relativo ao `realpath` da raiz, com `/`. Se, em minúsculas, não começa com `supabase/migrations/` → passa.
- **P9.** Referência: `refs/remotes/origin/main` se `git -C <raiz> rev-parse --verify --quiet refs/remotes/origin/main^{commit}` der certo; senão `HEAD` pela mesma verificação; nenhuma → R2.
- **P10.** `git -C <raiz> ls-tree -r -z --name-only <ref> -- supabase/migrations/`; falha → R2. Algum nome igual ao relativo sem diferenciar maiúsculas → R1; senão passa.

Todo `git` por `spawnSync` com `timeout` de 2000 ms; erro, sinal ou status diferente de 0 contam como falha. `main` inteiro dentro de `try/catch` → R2. Negação = uma escrita do JSON no stdout e código 0; passagem = stdout vazio e código 0.

### Cenários da D2

| # | Cenário | Referência | Decisão |
|---|---|---|---|
| 1 | `Edit` ou `Write` em migration que está no `main` | `origin/main` | nega (R1) |
| 2 | `Write` de migration nova, só em disco | `origin/main` | passa |
| 3 | `Edit` em migration criada e commitada na branch, fora do `main` (correção antes do merge) | `origin/main` | passa |
| 4 | Como 3, num clone sem `origin/main` | `HEAD` | nega (R1, que manda `git fetch origin main`) |
| 5 | Como 2, num clone sem `origin/main` | `HEAD` | passa |
| 6 | `Write` sobre migration do `main` que não está em disco (apagada, ou branch atrás) | `origin/main` | nega (R1) |
| 7 | `origin/main` local desatualizada; migration entrou no `main` depois do último `fetch` e já está na branch | `origin/main` velha | **passa** (limite, P3; o `check:migrations` do CI pega) |
| 8 | Alvo em `supabase/migrations/` fora de qualquer repositório git, ou `git` indisponível | nenhuma | nega (R2) |
| 9 | Alvo fora de `supabase/migrations/`, dentro ou fora de repositório | não consultada | passa, sem `git` |
| 10 | Worktree de agente fora da raiz do projeto (`/tmp/...`) | refs compartilhadas | igual a 1, 2 e 3 (medido no protótipo) |
| 11 | Transição histórica do ADR-002 | — | o hook nega para qualquer sessão do Claude Code; quem faz é o **dono, fora do Claude Code** (editor ou terminal próprio), com o evento no ledger; o `check:migrations` do CI confere o par de hashes |

### Efeito na própria entrega (o `settings.json` novo vale para as sessões seguintes)

| Fluxo de hoje | Resultado |
|---|---|
| Criar migration nova (`Write`) | passa (cenário 2) |
| Corrigir migration criada na branch antes do merge | passa (cenário 3); num clone sem `origin/main`, `git fetch origin main` antes |
| Atualizar `supabase/migration-integrity.json` | passa (fora de `supabase/migrations/`) |
| `ide-sync` | roda por `Bash` (`node`), num subprocesso: nem o hook (só `Write`/`Edit`) nem as deny rules o veem; e ele não grava em `.aiox-core/core/` nem em `supabase/migrations/` |
| Orquestrador editando `docs/` e o scratchpad fora de repositório | passa (cenário 9, sem `git`) |
| Agentes em worktrees em `/tmp` | migrations protegidas (cenário 10); deny rules **não** valem lá (P1) |
| Dependências | o script não usa `node_modules` (worktrees sem `node_modules` funcionam); exige `node` e `git` no `PATH` |

## Textos exatos e regra de parada do gate

Tudo abaixo é letra a letra. Diferença de um caractere é motivo de devolução (regra de parada, item 3).

### (a) Comentários

**Script** `.claude/hooks/block-existing-migration-edit.cjs`: as duas primeiras linhas são `#!/usr/bin/env node` e `'use strict';`; depois de uma linha em branco, este cabeçalho:

```js
// Hook PreToolUse da D-14 (story REL-FIX-098), camada 1.
// Recusa Write e Edit sobre migration que já existe em supabase/migrations/ na
// referência origin/main (em HEAD, quando o clone não tem origin/main).
// Migration nova, ou criada na branch e ainda fora da referência, passa.
// Não vê Bash, NotebookEdit, MultiEdit nem edição fora do Claude Code; a rede
// de trás é o check:migrations do CI (ADR-002).
// Falha fechada: todo erro vira negação emitida por este script, porque código
// de saída diferente de 0 e de 2 deixa a ação prosseguir. Sem node no PATH o
// hook não roda e a ação prossegue (limite declarado na story).
// Só módulos nativos do Node e o binário git; nada de node_modules.
```

Comentários de linha, cada um na linha imediatamente acima do trecho indicado:

- acima do cálculo do caminho canônico (P5 e P6): `// Resolve .., barra invertida e links simbólicos pelo ancestral existente mais próximo.`
- acima do filtro P7: `// Alvo fora de supabase/migrations/ passa sem chamar o git.`
- acima do cálculo da raiz (P8): `// O git roda na raiz do repositório do alvo (worktree incluído): pathspec relativo a uma subpasta não casa.`
- acima da escolha da referência (P9): `// Referência: origin/main; sem ela, HEAD; sem as duas, negação.`
- acima da comparação (P10): `// Comparação sem diferenciar maiúsculas: em disco insensível a caixa, outro nome abre o mesmo arquivo.`
- dentro do `catch` geral: `// Toda exceção vira negação.`

**Teste** `web/tests/unit/hook-migration-existente.test.ts`: começa com este cabeçalho:

```ts
// REL-FIX-098 (D-14, camadas 1 e 2). Executa .claude/hooks/block-existing-migration-edit.cjs com
// entrada sintética, em repositórios git temporários fora da árvore, e lê .claude/settings.json.
// Prova o que o script decide e o que o arquivo contém; não prova que o Claude Code carrega o
// arquivo nem que honra a decisão (isso é a tentativa registrada no gate, AC11).
// Não conta para a cobertura: o script fica fora de src/.
```

e um comentário acima de cada grupo de testes:

- `// Cenários da D2: referência origin/main, com HEAD de reserva.` (T-D1 a T-D6)
- `// Burlas de caminho sobre migration que existe na referência: todas negam.` (T-B1 a T-B7)
- `// Falha fechada: cada ramo de erro nega com a razão R2 e código de saída 0.` (T-E1 a T-E6)
- `// Passagens: cada caso abaixo sai com stdout vazio e código 0.` (T-P6 a T-P9)
- `// Configuração: o objeto inteiro de .claude/settings.json, por igualdade exata.` (AC6)

Casos (um `test(...)` por linha; nomes dos testes livres, mas começando pelo identificador):

| Id | Entrada | Esperado |
|---|---|---|
| T-D1 | `Edit` e `Write` em migration do `main`, caminho absoluto | R1 nos dois |
| T-D2 | `Write` de migration nova, só em disco | passa |
| T-D3 | `Edit` de migration commitada na branch, fora de `origin/main` | passa |
| T-D4 | sem `origin/main`: `Edit` de migration commitada em `HEAD` | R1 |
| T-D5 | sem `origin/main`: `Write` de migration nova | passa |
| T-D6 | `Write` sobre migration do `main` ausente do disco | R1 |
| T-B1 | `supabase/tests/../migrations/<do main>`, relativo, `cwd` = raiz | R1 |
| T-B2 | `supabase\migrations\<do main>`, relativo | R1 |
| T-B3 | `Supabase/Migrations/<nome do main em maiúsculas>` | R1 |
| T-B4 | link simbólico de **arquivo**, fora do repositório, para a migration do `main` | R1 |
| T-B5 | link simbólico de **diretório**, fora do repositório, para `supabase/migrations/`; alvo `<link>/<do main>` | R1 |
| T-B6 | `cwd` num diretório fora do repositório; alvo absoluto | R1 |
| T-B7 | `git worktree add` do repositório temporário numa pasta temporária; `Edit` da migration do `main` dentro do worktree | R1 |
| T-E1 | stdin que não é JSON | R2 |
| T-E2 | stdin `null` | R2 |
| T-E3 | `tool_name` `Edit` sem `tool_input` | R2 |
| T-E4 | `file_path` número, e `file_path` vazio | R2 nos dois |
| T-E5 | `PATH` = pasta temporária vazia (sem `git`), alvo nova em `supabase/migrations/` de um repositório | R2 |
| T-E6 | alvo em `<pasta temporária sem git>/supabase/migrations/x.sql` | R2 |
| T-P6 | `supabase/migrations_staged/<nome do main>` | passa |
| T-P7 | `web/src/x.ts` no repositório temporário | passa |
| T-P8 | `tool_name` `Read` na migration do `main` | passa |
| T-P9 | `Write` em arquivo fora de repositório e fora de migrations, com `PATH` sem `git` | passa |

### (b) Razões da recusa

**R1** (migration existente):

```text
Recusado pelo hook da D-14: esta migration já existe em origin/main (ou em HEAD, quando o clone não tem origin/main) e migrations são append-only (ADR-002; invariante 1 do CLAUDE.md). Crie uma migration nova com a correção. Se ela foi criada nesta branch e ainda não está no main, rode git fetch origin main e tente de novo. Transição histórica do ADR-002 só o dono faz, fora do Claude Code.
```

**R2** (erro):

```text
Recusado pelo hook da D-14: não foi possível conferir se o alvo é migration já existente (entrada inválida, caminho ausente, alvo fora de repositório git, git indisponível ou erro interno). Na dúvida, o hook recusa. Não contorne por outro caminho: avise o orquestrador ou o dono.
```

O teste compara as duas razões por igualdade exata (`assert.equal` sobre `permissionDecisionReason` do JSON lido do stdout).

### (c) `.claude/settings.json` final

Indentação de 2 espaços, uma quebra de linha no fim, nada mais:

```json
{
  "language": "portuguese",
  "permissions": {
    "deny": [
      "Edit(/.aiox-core/core/**)",
      "Edit(/.aiox-core/constitution.md)"
    ]
  },
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [
          {
            "type": "command",
            "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/block-existing-migration-edit.cjs\"",
            "timeout": 10
          }
        ]
      }
    ]
  }
}
```

### (d) Linhas do plano

Em "Texto proposto para o plano" (abaixo).

### (e) Frase do L4

Em "Perguntas para o dono" (abaixo).

### Regra de parada do gate

**O `@qa` devolve (FAIL) se, e só se:**

1. **Frase falsa que vai para o `main`:** algum comentário fixado, a R1, a R2, o cabeçalho do teste, uma linha de "Cenários da D2" ou uma afirmação desta story sobre o comportamento do script é contradita por execução (por exemplo, um cenário da tabela dá decisão diferente da escrita).
2. **Regressão contra o `main`:** `lint`, `typecheck`, `npm test`, piso de cobertura ou `check:migrations` falham; teste existente removido, pulado ou afrouxado; contagem diferente de (base do `main` no momento + novos); ou um fluxo da tabela "Efeito na própria entrega" marcado "passa" passa a ser negado pelo script.
3. **Critério de pronto não cumprido:** `.claude/settings.json` diferente do item (c); comentário, razão ou cabeçalho diferente do fixado, ou comentário a mais; caso da tabela de testes ausente; mutante M1 a M25 vivo (salvo M23 declarado equivalente com a linha que o torna equivalente); arquivo tocado fora do AC10; `require` de pacote no script.

**Não devolve; vira pendência (D-17 ou o gate) com frase verdadeira:** forma de burla nova sem amostra, desde que nenhuma frase do `main` a negue; os limites P1 a P7; AC11 não executável na sessão do `@qa` (escreve "AC11 pendente: tentativa na sessão seguinte"); diferença de comportamento em macOS ou Windows não medida.

**Iterações:** no máximo 2 (gate e um re-gate). O que sobrar depois do re-gate vai ao dono pelo orquestrador, sem terceira rodada.

## Pendências registradas

| Id | Pendência | Por que não entra agora |
|---|---|---|
| P1 | Deny rules `Edit(/...)` valem a partir da raiz do projeto do `settings.json`: **não** cobrem `.aiox-core/` em worktrees fora dela (os dos agentes, em `/tmp`). Caminho possível: estender o hook a `.aiox-core/core/` e `constitution.md` pela raiz do `git`, ou regra com `//` conferida na documentação | O critério da D-14 pede deny rules; estender o hook é escopo novo; semântica de `//` com `**` não conferida |
| P2 | `MultiEdit` (legado) e `NotebookEdit` fora do `matcher` | Emissão do `MultiEdit` e campo do caminho do `NotebookEdit` não conferidos (D1) |
| P3 | `origin/main` desatualizada deixa passar migration que entrou no `main` depois do último `fetch` (cenário 7) | O hook não faz rede (tempo e falha); o CI pega |
| P4 | Falha aberta fora do script: `node` fora do `PATH`, estouro do `timeout` do hook | Fora do alcance do script; comportamento do estouro não conferido |
| P5 | `check:migrations` local sem base aprova migration editada com o manifesto ajustado (medido nesta validação); o `check:predeploy` poderia passar `--base-ref origin/main` | Outra superfície (`web/scripts/`); fora do pedido |
| P6 | macOS e Windows não medidos (caixa e `\` simulados em Linux) | Sem máquina; o dono usa o sistema dele (pergunta 3) |
| P7 | Releitura do `settings.json` por sessão aberta; deny em subagentes e em `bypassPermissions` | Não conferido na documentação (fatos da D1); a AC11 mede o que der |
| P8 | `.claude/hooks/README.md` (herdado) não descreve o hook novo e descreve 8 que não existem | Documento herdado; fora do AC10 |

## Perguntas para o dono

1. **Frase do item L4 do `CLAUDE.md` (linha D-16; a story não edita o `CLAUDE.md`).** Hoje (`.claude/CLAUDE.md:99`): "Não há deny rules versionadas em `.claude/settings.json`; a proteção desses caminhos depende destas instruções (bloqueio real: linha D-14 do plano de conclusão)." Texto proposto, **depois** da tentativa real (AC11):

   > **L4 projeto** (`web/`, `supabase/`, `docs/`): trabalho normal. Em `.claude/settings.json`, um hook de `PreToolUse` recusa `Write` e `Edit` sobre migration que já existe em `origin/main` (em `HEAD`, se o clone não tiver `origin/main`) e aceita migration nova; deny rules recusam a edição de `.aiox-core/core/` e de `.aiox-core/constitution.md` na raiz do projeto (leitura permitida). Não impedem alteração por `Bash` nem edição fora do Claude Code, e as deny rules não valem em worktrees fora da raiz do projeto: a rede de trás é o `check:migrations` do CI. Os demais caminhos de L1 a L3 dependem destas instruções; `CODEOWNERS` é a linha D-15.

   Se a AC11 ficar pendente, troque "recusa" por "está configurado para recusar" e "recusam" por "estão configuradas para recusar".
2. **Transição histórica do ADR-002** (já houve 7): com o hook, nenhuma sessão do Claude Code edita migration do `main`; quem faz a transição é o senhor, fora do Claude Code, e o CI confere o par de hashes. Está de acordo?
3. **Seu computador é macOS ou Windows?** A trava foi desenhada para disco que ignora maiúsculas e para `\`, mas só foi medida em Linux (P6).
4. **Quer a P1 fechada** (estender o hook a `.aiox-core/core/` e `constitution.md`, para valer também nos worktrees dos agentes)? Se sim, entra na D-17.

## Texto proposto para o plano

Para o orquestrador aplicar (o plano não é editado pela story). Cada linha é uma linha física, 6 colunas, 7 barras; os campos entre `<...>` o orquestrador preenche com dado medido.

D-14 (substitui a atual quando mesclada):

| D-14 | **Camadas 1 e 2 implementadas em <data> (PR #<n>, `<hash>`; CI do PR run `<id>`, tentativa <n>; story `REL-FIX-098`, GO 8/10 do `@po`; gate do `@qa` <veredito>, `docs/qa/gates/REL-FIX-098-<slug>.yml`; tentativa real de edição (AC11) <registrada no gate ou pendente para a sessão seguinte>).** Hook de `PreToolUse` `.claude/hooks/block-existing-migration-edit.cjs` recusa `Write` e `Edit` sobre migration que já existe em `origin/main` (em `HEAD` quando o clone não tem `origin/main`) e aceita migration nova ou criada na branch e ainda fora do `main`; deny rules `Edit(/.aiox-core/core/**)` e `Edit(/.aiox-core/constitution.md)` em `.claude/settings.json`; todo erro do script vira negação do próprio script; limites declarados na story (P1 a P8): `Bash`, `MultiEdit`, `NotebookEdit`, edição fora do Claude Code, `node` fora do `PATH`, `origin/main` desatualizada e `.aiox-core/` em worktrees fora da raiz do projeto; rede de trás: `check:migrations` do CI. Camada 3 passa para a D-15 e a frase do L4 para a D-16 (decisão do dono em 2026-12-15, origem D-10) | `@sm` `@po` `@dev` `@qa` | — | 0,5 d (palpite) | Edição de migration existente recusada e migration nova aceita, com teste; deny rules conferidas por tentativa de edição; `lint`, `typecheck` e `test` verdes |

D-15:

| D-15 | Camada 3 da D-14: `CODEOWNERS` exigindo a revisão do dono em `supabase/migrations/`, `.aiox-core/core/`, `.aiox-core/constitution.md`, `.claude/settings.json` e `.claude/hooks/` (só tem efeito com a proteção da `main`, A-09; o ADR-002 proíbe inventar o identificador do responsável) | `@devops`; dono aprova | A-09 | 0,1 d (palpite) | `CODEOWNERS` no repositório com a lista de donos decidida pelo dono e conferido pelo `@devops` na proteção da `main` |

D-16:

| D-16 | **[Dono]** Frase do item L4 do `.claude/CLAUDE.md` descreve o que existir depois da `REL-FIX-098` (texto proposto em "Perguntas para o dono" da story) | Dono autoriza; orquestrador aplica | D-14 (tentativa real registrada, AC11) | 0,05 d (palpite) | `CLAUDE.md` e `.claude/settings.json` dizem a mesma coisa |

D-17 (se o orquestrador registrar as pendências):

| D-17 | Resíduos da `REL-FIX-098` (D-14), sem frase falsa: P1 deny rules não valem em worktrees fora da raiz do projeto; P2 `MultiEdit` e `NotebookEdit` fora do `matcher`; P3 `origin/main` desatualizada; P4 `node` fora do `PATH` e estouro do `timeout`; P5 `check:migrations` local sem base; P6 macOS e Windows não medidos; P7 releitura do `settings.json`, subagentes e `bypassPermissions` não conferidos. Baixa prioridade | `@po` prioriza; `@dev` `@qa` | D-14 | 0,25 d (palpite) | Cada pendência fechada por teste ou tentativa registrada, ou aceita pelo dono com motivo; `lint`, `typecheck` e `test` verdes |

## Não conferido (registro do `@sm`)

- **Nada do comportamento do Claude Code foi exercitado.** Não tentei editar nenhum caminho; não executei o hook nem o `check:migrations` nesta story (só li o código).
- Formato oficial de hook e de `permissions.deny` (D1): só fontes locais; nome `MultiEdit`/`NotebookEdit`: nenhuma fonte; semântica de glob, caminho absoluto, link simbólico, precedência: nenhuma fonte.
- Se uma sessão aberta relê `.claude/settings.json`; se vale para subagentes e para o orquestrador.
- O que o `ide-sync` grava (só `grep` de `settings.json`); se algum script do repositório edita `.aiox-core/core/` ou `supabase/migrations/` por `Write`/`Edit`.
- Conteúdo de `.github/rulesets/main.json` (é da A-09).
- Se o dono usa macOS ou Windows (caixa do prefixo, D4).
- A contagem 2680 de testes é a que o orquestrador deu como base; **não rodei** `npm test` nesta árvore.

## Invariantes respeitados

1. **Migrations append-only:** a story **reforça** o invariante na hora da edição e não toca nenhuma migration nem o manifesto.
2. **Tenancy:** sem banco, sem RLS, sem dado clínico.
3. **Service role:** nada.
4. **Cron:** nada.
5. **Calculadoras:** nada.
6. **Nada em produção:** nenhuma ação em produção; sem runbook necessário.
7. **Sem PII:** o hook e a razão fixa não registram nome, caminho de storage, conteúdo nem segredo; o teste usa nomes sintéticos.
- Constituição Art. IV (No Invention): formato sem fonte oficial vai para a D1; nenhum nome de chave inventado.
- Fronteira L1/L2/L3: esta story **não** toca `.aiox-core/` nem `CLAUDE.md`.

## File List

Fixada pelo `@po` (AC10):

| Arquivo | Ação |
|---|---|
| `docs/stories/REL-FIX-098.protecao-real-de-migrations-existentes-e-do-nucleo-do-framework-hook-e-deny-rules.md` | esta story |
| `.claude/settings.json` | alterado (texto do item c) |
| `.claude/hooks/block-existing-migration-edit.cjs` | novo |
| `web/tests/unit/hook-migration-existente.test.ts` | novo (fora de `guardrails/`: executa código) |
| `docs/qa/gates/REL-FIX-098-*.yml` | `@qa` |

## Validação do `@sm` (`story-draft-checklist`)

Autoavaliação, sem execução do checklist por script:

| Item | Resultado |
|---|---|
| Objetivo e problema claros, em linguagem simples e no repositório (arquivo:linha) | Sim |
| Escopo e fora de escopo explícitos (camada 3, A-09, outros hooks) | Sim |
| ACs testáveis, sem depender de formato não conferido | Sim, com a D1 como pré-condição |
| Mutantes definidos | Sim (16) |
| Tarefas em ordem TDD | Sim |
| Riscos e limites declarados (`Bash`, caixa, `A-09`) | Sim |
| Fontes de formato citadas ou declaradas ausentes | Sim; D1 aberta |
| Sem invenção de valor, hash ou contagem | Os números vêm de comando ou de arquivo citado; o resto em "Não conferido" |

Resultado do `@sm`: pronta para o `@po`, **com a D1 e a D2 como bloqueios da implementação**.

## Dev Agent Record

**Agente:** `@dev` (Dex) · **Data:** 2026-12-15 · **Árvore:** `local/d14` sobre `010b040` · **Modo:** YOLO.

### Commits

| Hash | Mensagem |
|---|---|
| `d0dac6a` | `test(config)`: casos do hook e do `settings.json`, vermelhos antes do script (24 testes, 24 falhas por módulo ausente) |
| `7c5dbb7` | `feat(config)`: script do hook e `.claude/settings.json` |
| `0471f61` | `test(config)`: caso T-E1b (mata o M23; ver Divergências) |
| `d8f98b1` | `test(config)`: `env` do teste tipado como `ProcessEnv` (o `typecheck` recusava `NodeJS.ProcessEnv` montado de `{}`, `TS2741`) |

### Conferências por execução

- `.claude/settings.json` igual byte a byte ao bloco do item (c) (`cmp` contra o bloco extraído da story: iguais).
- Cabeçalhos, comentários de linha e de grupo, R1 e R2 conferidos letra a letra contra esta story por script Python (`str.startswith`/`count`); `grep` de `//` nos dois arquivos lista só os textos fixados.
- Escrita em `.claude/settings.json` e `.claude/hooks/` pelas ferramentas de edição: **não** foi negada pelo sistema de permissões.
- Arquivo de teste: **25** testes, 25 passam. Suíte: **2705** testes (2680 da base + 25), 0 falhas, 137 arquivos, "Piso de cobertura: OK.". `npm run lint` código 0; `npm run typecheck` código 0; `npm run check:migrations`: "Migration integrity PASS: 45 active file(s), SHA-256 raw bytes, 7 disclosed transition(s).".
- Script sem `node_modules`: executado com `node` a partir de uma cópia `git archive HEAD` sem `web/node_modules` (T5 abaixo).
- T5 (script da cópia, alvos no worktree `wt-d14`, só leitura): `Write` de migration nova inexistente (`29991231000000_descartavel.sql`) passa; `Edit` de `supabase/migration-integrity.json` passa; `Edit` de `docs/STATUS.md` passa; `Write` no scratchpad fora de repositório passa (todos stdout vazio, código 0). Controle: `Edit` da primeira migration de `origin/main` no worktree e no checkout principal nega (R1).
- `ide-sync`: grava em `path.join(projectRoot, ideConfig.path)` (`.aiox-core/infrastructure/scripts/ide-sync/index.js:173, 234`) por `fs.writeFileSync` num processo `node`, não pelas ferramentas `Write`/`Edit`; nenhuma ocorrência de `aiox-core/core` nem `supabase/migrations` na pasta (só o `README.md:98` cita `core-config.yaml`).
- Pastas temporárias do teste: nenhuma `/tmp/hook-migration-existente-*` restante depois da suíte.

### Mutantes (cada um em cópia `git archive HEAD` fora da árvore, sobre `d8f98b1`)

Linha de controle M0 (sem mutação): 25 testes, 0 falhas.

| # | Resultado | Testes que reprovam |
|---|---|---|
| M1 | morto | T-D1, T-D4, T-D6, T-B1 a T-B7, T-E1, T-E1b, T-E2 a T-E6 |
| M2 | morto | T-D2, T-D3, T-D5 |
| M3 | morto | T-D2, T-D3, T-D5, T-D6, T-B3 |
| M4 | morto | T-B1 |
| M5 | morto | T-D1, T-D4, T-D6, T-B4 a T-B7 |
| M6 | morto | T-B2 |
| M7 | morto | T-B4 |
| M8 | morto | T-E1 |
| M9 | morto (`topLevel === null` passa) | T-E5, T-E6 |
| M10 | morto (prefixo sem barra em P7 e P8) | T-P6 |
| M11 a M15 | mortos | AC6 |
| M16 | morto | AC6 (e, com o script apagado e o `settings.json` intacto, variante M16b: AC6 pelo `existsSync` e todos os casos do script) |
| M17 | morto | T-D3 |
| M18 | morto | T-D4, T-D5 |
| M19 | morto | T-D1, T-D4, T-D6, T-B1, T-B2, T-B4 a T-B7 |
| M20 | morto (raiz = `realpath` do `cwd`) | T-B4, T-B5, T-B6 |
| M21 | morto (`git rev-parse` no `cwd` antes do filtro) | T-B4, T-B5, T-B6, T-P6, T-P9 |
| M22 | morto | T-B3 |
| M23 | morto | T-E1b |
| M24 | morto | T-P8 |
| M25 | morto (`process.exitCode = 1` na negação) | T-D1, T-D4, T-D6, T-B1 a T-B7, T-E1, T-E1b, T-E2 a T-E6 |

25 de 25 mortos; nenhum vivo; nenhum declarado equivalente.

### Divergências e decisões do `@dev` (para o `@qa`)

1. **M23 e caso a mais.** A tabela de mutantes manda o M23 morrer por T-E2, T-E3 ou T-E4. No script, esses três ramos são tratados antes do `catch` (P2 e P4 retornam R2), então nenhum deles chega ao `catch`; o mutante ficou vivo na primeira rodada. Declarar equivalência seria falso: o `catch` é alcançável (stdin que é um diretório faz `fs.readFileSync(0)` lançar `EISDIR`, medido). Acrescentei o caso **T-E1b** ("stdin ilegível (diretório) chega ao catch geral e nega com R2"), no grupo de falha fechada, sem comentário novo. É um caso **a mais** que a tabela de testes não lista; os casos da tabela estão todos presentes.
2. **T-P6 roda com `PATH` sem `git`.** Com `git` disponível, o M10 não muda a decisão final (o nome `supabase/migrations_staged/...` nunca casa com a lista do `ls-tree`), e o caso passaria. Rodar T-P6 sem `git` prova o que P7 promete ("passa sem chamar o `git`") e mata o M10.
3. **M4 depende da junção sem normalização.** O caminho canônico junta os segmentos ausentes com `/` (`block-existing-migration-edit.cjs:80`), sem `path.join`; com `path.join`, a normalização posterior tornaria o M4 equivalente. T-B1 exige que `supabase/tests` não exista no repositório temporário (o teste confere).
4. **Detalhes fora do texto de P1 a P10:** P8 roda o `git -C` no `realpath` do ancestral existente (o diretório dele, quando o ancestral é o próprio arquivo, `:86`); sem o `realpath`, T-B4 cairia em R2. `toSlash` (`:50`) troca `path.sep` por `/` (sem efeito em POSIX). Guarda `parent === existing` → R2 (`:75`), inalcançável em POSIX porque `/` existe.
5. **Isolamento do teste:** o teste remove do `env` as variáveis `GIT_*` e define `GIT_CEILING_DIRECTORIES` como o pai da pasta temporária, para que T-E6 e T-P9 não dependam de a pasta temporária estar dentro de algum repositório.

### Não conferido

- Comportamento do Claude Code com o `settings.json` novo (AC11): nenhuma tentativa real nesta sessão.
- macOS e Windows (P6): só Linux, `node` v22.23.5, `git` 2.43.0.
- `MultiEdit`, `NotebookEdit`, estouro do `timeout` do hook e `node` fora do `PATH` (P2, P4).
- CodeRabbit não rodado (ferramenta em WSL, ausente neste ambiente).

## QA Results

**Revisor:** Quinn (`@qa`) · **Data:** 2026-12-15 · **Cabeça:** `53e940f` sobre `010b040` (`origin/main` `d7eba56`) · **Gate:** `docs/qa/gates/REL-FIX-098-protecao-real-de-migrations-existentes-e-do-nucleo-do-framework-hook-e-deny-rules.yml`

**Veredito: CONCERNS, sem retorno.** Nenhum item da regra de parada acionado: nenhuma frase falsa por execução, nenhuma regressão, critério de pronto cumprido, nenhuma falha aberta alcançável pelo script.

- **Escopo:** diff contra `010b040` e contra `d7eba56` só nos quatro arquivos do AC10. `.claude/settings.json` igual byte a byte ao item (c); nenhum outro hook ligado.
- **Gate local (cabeça):** `npm test` 2705/2705, "Piso de cobertura: OK."; base `d7eba56` medida em cópia: 2680/2680 (+25). `lint` 0, `typecheck` 0, `check:migrations` PASS (45 arquivos, 7 transições).
- **Textos:** cabeçalhos, 6 comentários de linha, 5 de grupo, R1 e R2 letra a letra (comparação por script contra os blocos desta story); nenhum comentário a mais; 0 caractere invisível.
- **Mutantes:** M1 a M25 refeitos todos, 25 mortos. Do `@qa`: 15, com 10 mortos, 2 equivalentes (Q3, Q11) e 4 vivos sobre ramos que o script decide certo por sonda (Q7, Q8, Q9, Q14; linha D-18).
- **Ataque:** 80 sondas. Nenhum código de saída diferente de 0 vindo do script (stdin vazio, fechado, diretório, 600 MB, aninhamento profundo, `cwd` apagado, `PATH` sem `git`, repositório sem commit). Cenários 1 a 6, 8, 9 e 10 da D2 e a tabela "Efeito na própria entrega" conferidos também no worktree real e num clone dele.
- **Achados (todos low, linha D-18):** SEC-RF98-01: um link criado antes (só `Bash` ou fora do Claude Code) leva a escrita a uma migration do `main` sem negação. São três formas: link de diretório seguido de `..`, link pendente e link físico. Se o Claude Code normaliza o `file_path`: não conferido. SEC-RF98-02: `GIT_DIR` no ambiente apontando outro repositório faz a migration passar. TEST-RF98-01: ramos sem amostra. DOC-RF98-01: a linha M23 da tabela de mutantes cita T-E2 a T-E4, e só o T-E1b mata o M23.
- **Divergências do `@dev`:** as 5 aceitas. T-E1b é teste a mais, sem comentário novo e sem decisão do `@po`. As linhas `:50`, `:75`, `:80` e `:86` são coerentes com P5 a P8 e não mudam decisão da D2.
- **AC11 pendente: tentativa na sessão seguinte.** A D-14 fica "Implementada", não "Concluída".

## Change Log

| Data | Mudança |
|---|---|
| 2026-12-15 | Draft redigido pelo `@sm` sobre `d7eba56` (`local/d14`). Sem execução de comportamento do Claude Code; formato oficial em aberto (D1). |
| 2026-12-15 | Validated GO (8/10) — Status: Draft → Ready. `@po`: D1 a D8 decididas (D1 pelos fatos da documentação oficial conferidos pelo orquestrador); fato do manifesto corrigido (7 transições, não 0); ACs, mutantes (25), tarefas e File List reescritos; teste fora de `guardrails/`; textos exatos, regra de parada, pendências P1 a P8, perguntas para o dono e linhas D-14 a D-17 propostas. |
| 2026-12-15 | `@dev`: T1 a T7 feitos (TDD: teste vermelho em `d0dac6a`, script e `settings.json` em `7c5dbb7`, T-E1b em `0471f61`, tipo do `env` em `d8f98b1`). 25 de 25 mutantes mortos; suíte 2705, piso OK; lint, typecheck e `check:migrations` verdes. Caso a mais T-E1b para o M23 (Dev Agent Record, divergência 1). Status: Ready → InProgress → InReview. |
| 2026-12-15 | `@qa`: gate CONCERNS sem retorno (`docs/qa/gates/REL-FIX-098-protecao-real-de-migrations-existentes-e-do-nucleo-do-framework-hook-e-deny-rules.yml`); 2705/2705 (base 2680), 25 de 25 mutantes mortos; resíduos low na linha proposta D-18; AC11 pendente. Status segue InReview. |
| 2026-12-15 | Orquestrador: T8 marcada (gate do `@qa` CONCERNS; AC11 pendente). Status InReview → Done para as camadas 1 e 2. PR #170 mesclado (`6860232`); CI do PR run `49440190771` (cabeça `087c9d0`), tentativa 1: 11 jobs success e 1 skipped, 2705 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; CI do `main`, run `49441532231` (`6860232`), tentativa 1, 11 jobs success e 1 skipped, 2705 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; deployment de Production `8554580348` success. AC11 (tentativa real de edição) segue pendente para a sessão seguinte (COND-RF98-02); resíduos nas linhas D-15 a D-18 do plano. |
