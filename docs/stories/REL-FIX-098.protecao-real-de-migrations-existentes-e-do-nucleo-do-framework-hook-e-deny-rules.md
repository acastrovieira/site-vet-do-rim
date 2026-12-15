# REL-FIX-098 — Proteção real de migrations existentes e do núcleo do framework: hook de `PreToolUse` e deny rules em `.claude/settings.json` (camadas 1 e 2 da D-14)

**Status:** Draft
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
| Manifesto | `supabase/migration-integrity.json` | 45 linhas de migration (conferido por `node -e`, `m.migrations.length`), `approvedHistoricalTransitions` presente e **vazio** (`:189`; 0 eventos). Mesmo número que `git ls-tree HEAD supabase/migrations` (45 arquivos) |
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
- **Consequência para o hook:** o hook e o `check:migrations` não podem discordar sobre o que é "existente". ADR-002 permite alterar uma migration existente **por transição registrada**; um hook que recuse **toda** edição de migration existente bloqueia esse caminho legítimo (hoje há 0 transições, mas a regra existe). Ver decisão D2.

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
| Editar **migration existente** | **passa a ser recusado** (o objetivo). Inclui a edição legítima por **transição histórica** de ADR-002; hoje 0 transições; ver D2 |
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

Cada um é testável por comando ou por tentativa registrada. Nenhum depende de memória sobre o formato: tudo que toca formato depende da D1 fechada.

- **AC1.** `.claude/settings.json` é JSON válido, preserva `"language": "portuguese"`, e tem `hooks.PreToolUse` com **um** hook `command` que aponta `.claude/hooks/block-existing-migration-edit.cjs` e um `matcher` que cobre `Write` e `Edit` (forma final confirmada pela D1).
- **AC2.** `.claude/settings.json` tem `permissions.deny` com **exatamente** as quatro regras: `Edit(.aiox-core/core/**)`, `Write(.aiox-core/core/**)`, `Edit(.aiox-core/constitution.md)`, `Write(.aiox-core/constitution.md)` (forma final confirmada pela D1). Nenhuma regra de `deny` sobre `Read`; nenhum `allow` novo.
- **AC3.** O script, com entrada JSON sintética de `Edit` ou `Write` sobre migration **existente**, emite no stdout o JSON `{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"<texto fixo da D5>"}}` e sai com código 0 (formato por `enforce-git-push-authority.cjs:83-92`, a menos que a D1 diga outro).
- **AC4.** O script, com entrada sobre migration **nova** (não está no commit de referência), caminho fora de `supabase/migrations/`, ou ferramenta `Read`, emite **stdout vazio** e sai com 0.
- **AC5.** As burlas da tabela de testes (`..`, caminho absoluto, `\`, caixa conforme D4, link simbólico, JSON inválido, caminho ausente, git indisponível) têm um caso cada no teste e **nenhuma** deixa migration existente passar.
- **AC6.** O teste do guardrail lê `.claude/settings.json` e reprova se: o hook não está ligado ao script que existe; qualquer das quatro deny rules falta; surgir qualquer outro hook ligado (`synapse-engine.cjs` e `enforce-git-push-authority.cjs` seguem desligados) ou regra de `deny` além das quatro.
- **AC7.** Nenhum teste existente é removido, pulado ou afrouxado. `npm run lint`, `npm run typecheck` e `npm test` verdes, com a contagem de testes da base (2680) **mais** os novos, e "Piso de cobertura: OK." `npm run check:migrations` sem mudança (nenhuma migration nem manifesto tocados).
- **AC8.** Os arquivos tocados pela story: `.claude/settings.json`, `.claude/hooks/block-existing-migration-edit.cjs`, `web/tests/unit/guardrails/migration-edit-hook.test.ts` (nomes finais do `@dev`) e a própria story. **Nenhum** de `.claude/CLAUDE.md`, `.aiox-core/`, `docs/plano-conclusao-2026-12.md`, `docs/STATUS.md`, `supabase/`.
- **AC9.** `.claude/hooks/README.md`: **nenhuma** edição obrigatória; a documentação do novo hook entra na File List e na seção do hook (somente o `@dev` decide se acrescenta uma linha de tabela; se acrescentar, só acrescenta, sem reescrever o texto herdado).
- **AC10 (tentativa real, `@qa`).** O gate registra a tentativa de edição de `.aiox-core/constitution.md`, de um arquivo de `.aiox-core/core/` e de migration existente (recusadas) e a criação de migration nova com nome descartável (aceita), numa sessão posterior à mescla, **ou** declara "Não conferido" conforme a regra de parada.

## Mutantes que `@dev` e `@qa` devem matar

(Cada um aplicado em **cópia** `git archive` fora da árvore, nunca na árvore.)

| # | Mutante | Deve reprovar por |
|---|---|---|
| M1 | O script sempre sai com stdout vazio (nunca nega) | AC3, caso "existente" |
| M2 | O script sempre nega em `supabase/migrations/` (inclusive nova) | AC4, caso "nova" |
| M3 | "Existente" = existe **em disco** em vez de no commit | caso "migration criada em disco e não commitada" (passaria a negar) |
| M4 | Sem normalização de `..` | caso `supabase/tests/../migrations/<existente>` |
| M5 | Sem tratar caminho absoluto | caso absoluto |
| M6 | Sem tratar `\` | caso com barra invertida |
| M7 | Sem `realpath`: link simbólico não resolvido | caso do link simbólico |
| M8 | JSON inválido passa (fail-open) | caso JSON inválido |
| M9 | `git` indisponível passa | caso `git` indisponível |
| M10 | A prefixação compara só `startsWith('supabase/migrations')` sem a barra final: pega `supabase/migrations_staged/x` | caso `supabase/migrations_staged/x.sql` (deve **passar**) |
| M11 | `matcher` do `settings.json` cobre só `Edit` | guardrail do `settings.json` (AC6) |
| M12 | Uma das quatro deny rules removida | guardrail (AC6) |
| M13 | `permissions.deny` ganha `Read(.aiox-core/**)` | guardrail (AC6) |
| M14 | `hooks` ganha o `enforce-git-push-authority.cjs` ligado | guardrail (AC6) |
| M15 | `settings.json` perde `language` | guardrail (AC6) |
| M16 | Apontar um script que não existe | guardrail (AC6) |

## Tarefas (ordem TDD)

- [ ] T0. **Pré-condição:** o orquestrador fecha a D1 (formato conferido na documentação oficial). Sem isso, parar.
- [ ] T1. Escrever o teste do script (casos de AC3 a AC5) e vê-lo falhar (o script não existe). Repositório temporário com `git init`, migration commitada, sem depender do estado do repo real.
- [ ] T2. Escrever o script `.claude/hooks/block-existing-migration-edit.cjs`; passar T1.
- [ ] T3. Escrever o guardrail do `settings.json` (AC6) e vê-lo falhar (`settings.json` ainda sem as chaves).
- [ ] T4. Editar `.claude/settings.json` (AC1, AC2); passar T3. Manter `language`.
- [ ] T5. Rodar os 16 mutantes em cópia fora da árvore; registrar quais morreram.
- [ ] T6. `grep` do que o `ide-sync` escreve (linha "ide-sync" do efeito colateral); registrar no Dev Agent Record.
- [ ] T7. Gate local: `lint`, `typecheck`, `test` (total e piso), `check:migrations`. Varredura de caracteres invisíveis.
- [ ] T8. File List, Dev Agent Record, Status Ready → InReview.
- [ ] T9. `@qa`: sessão posterior à mescla para a tentativa de AC10, ou "Não conferido".

## Riscos

1. **Formato errado = proteção falsa em silêncio.** Se o `matcher` ou a chave estiver errada, o hook simplesmente **não roda** e nada avisa. Mitiga: D1 e AC10; o teste do arquivo não prova a honra do Claude Code.
2. **Recusa falsa de edição legítima.** Um hook fail-closed pode barrar a criação de migration nova se `git` falhar (alvo dentro de `supabase/migrations/`). Mitiga: a razão diz como proceder; a decisão fica com o dono.
3. **Transição histórica de ADR-002** fica bloqueada pelo hook (D2). Quando a transição for necessária, o dono precisa autorizar o desvio (ex.: sessão sem o hook).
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

## Perguntas para o dono

1. **Frase do item L4 do `CLAUDE.md` depois da entrega.** Hoje (`.claude/CLAUDE.md:99`): "Não há deny rules versionadas em `.claude/settings.json`; a proteção desses caminhos depende destas instruções (bloqueio real: linha D-14 do plano de conclusão)." Texto exato proposto, **só depois** de o AC10 ser conferido (edição pelo dono, a story não a faz):

   > **L4 projeto** (`web/`, `supabase/`, `docs/`): trabalho normal. Em `.claude/settings.json`: um hook de `PreToolUse` recusa a edição (`Write` e `Edit`) de migration já existente em `supabase/migrations/` e aceita a criação de migration nova; deny rules recusam a edição de `.aiox-core/core/` e de `.aiox-core/constitution.md` (leitura permitida). Não impedem alteração por `Bash` nem por fora do Claude Code: a rede de trás é o `check:migrations` do CI. Os demais caminhos de L1 a L3 e o `CODEOWNERS` dependem destas instruções e da proteção da `main` (A-09).

   Se o AC10 ficar "Não conferido", a frase muda para "configuradas, ainda não conferidas por tentativa". O orquestrador pede a autorização.
2. A escolha de D2 (o que é "existente") e a de D4 (caixa) afetam o seu dia a dia: ver as propostas abaixo.

## Decisões abertas para o `@po` (e o orquestrador)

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

Prevista (o `@dev` confere a final):

| Arquivo | Ação |
|---|---|
| `docs/stories/REL-FIX-098.protecao-real-de-migrations-existentes-e-do-nucleo-do-framework-hook-e-deny-rules.md` | nova (esta story) |
| `.claude/settings.json` | alterado (`hooks.PreToolUse`, `permissions.deny`; `language` preservado) |
| `.claude/hooks/block-existing-migration-edit.cjs` | novo (nome proposto) |
| `web/tests/unit/guardrails/migration-edit-hook.test.ts` | novo (nome proposto) |
| `.claude/hooks/README.md` | opcional (AC9): só acrescentar |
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

(vazio)

## QA Results

(vazio)

## Change Log

| Data | Mudança |
|---|---|
| 2026-12-15 | Draft redigido pelo `@sm` sobre `d7eba56` (`local/d14`). Sem execução de comportamento do Claude Code; formato oficial em aberto (D1). |
