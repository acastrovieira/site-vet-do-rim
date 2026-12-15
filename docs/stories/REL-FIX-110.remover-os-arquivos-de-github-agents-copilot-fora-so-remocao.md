# REL-FIX-110 — Remover os 12 arquivos de `.github/agents` (o dono não usa o Copilot) e registrar a frase do `core-config.yaml` como pendência (só remoção de arquivos)

**Status:** Done (2026-12-15; PR #181, `26a34c4`)
**Tipo:** só remoção de arquivos versionados (SDC) · **Data:** 2026-12-15
**Origem:** item **D-20** de `docs/plano-conclusao-2026-12.md` (linha ainda não presente nesta árvore; entra no `main` no próximo PR; o texto da linha está na seção "Linhas do plano" abaixo). Decisão do dono, escrita por ele em 2026-12-15, literal: "Copilot: não uso, pode remover os arquivos de .github/agents." (resposta à pergunta 9 de `docs/relatorios/handoff-2026-12-15-orquestrador.md:46`, aberta desde `docs/relatorios/handoff-2026-12-10-orquestrador.md:63`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,1 d (palpite, não medido: um `git rm` e a conferência).
**Dependência:** nenhuma de código. D-05 (`REL-FIX-078`, no `main`) já deixou `ideSync.targets.github-copilot.enabled: false` (`.aiox-core/core-config.yaml:327-328`).
**Árvore do levantamento:** worktree `wt-d20`, branch `local/d20`, base `ae9b8ed` do `main`.
**Numeração:** `REL-FIX-110` indicada pelo orquestrador; linhas novas do plano: D-21 (a D-20 é a do próprio item).
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `web/tests`, sem `supabase/` e sem `.aiox-core/`.** A autorização do dono cobre remover os arquivos de `.github/agents`; **não** cobre editar `.aiox-core/`.
**Como foi conferido:** leitura e busca (`git ls-files`, `git grep`, `grep -rn`) mais **execução** em cópia `git archive HEAD` fora da árvore (`npm test` com e sem os arquivos; cópia apagada depois). Árvore do levantamento limpa (`git status --short` vazio) antes de escrever esta story.

## Problema

### Em linguagem simples

O projeto guarda uma pasta (`.github/agents`) com 12 arquivos de instruções para o GitHub Copilot, um assistente de programação que o dono disse que não usa. Esses arquivos não fazem parte do site, não rodam em produção e nenhum teste, rotina automática (workflow) ou script depende deles; só ocupam espaço (21.585 bytes) e passam a impressão de que o Copilot é suportado. O dono autorizou removê-los. Remover é seguro: se um dia quiser de volta, basta desfazer o commit.

Há um efeito colateral pequeno: um comentário no arquivo de configuração do framework (`.aiox-core/core-config.yaml`) diz que a pasta "segue versionada, sem sync, até o dono decidir o Copilot". Depois da remoção essa frase fica desatualizada. Como o dono não autorizou mexer em `.aiox-core/`, esta story **não** troca a frase; ela só registra a pendência (linha D-21 do plano) e pergunta ao dono se pode trocar.

### No código (lido na cabeça `ae9b8ed`)

- **Os arquivos** (12, não 10; `git ls-files .github/agents | wc -l` = 12; `wc -c` = **21.585 B**, o mesmo número de `docs/architecture/cortes-iter-006.md:61`): `aiox-master`, `analyst`, `architect`, `data-engineer`, `dev`, `devops`, `pm`, `po`, `qa`, `sm`, `squad-creator`, `ux-design-expert`, todos `<nome>.agent.md`. Todos versionados.
- **Quem lê ou cita** (`git grep -n "github/agents\|\.agent\.md"` fora de `docs/_archive`, mais `grep -rn` em `.github/workflows`, `web/tests`, `scripts`, `package.json`, `AGENTS.md`, `web/AGENTS.md`, `.gitignore`, `.gitattributes`, `.github/rulesets`, `.github/dependabot.yml`):
  - **Workflows, scripts, `package.json`, `AGENTS.md`, `web/AGENTS.md`, rulesets, dependabot, `.gitignore`, `.gitattributes`:** nenhuma ocorrência. Nenhum workflow filtra `paths` por essa pasta.
  - **`web/tests`:** só `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts:236` e `:239` (texto da pasta dentro do recorte embutido `CORE_CONFIG_RECORTE`). O teste **não** lê a pasta nem verifica sua existência (`readFileSync` só de `.aiox-core/core-config.yaml` e `AGENTS.md`, `:73-74`). O recorte é cópia congelada de 2026-12-12 ("editar o arquivo real não mexe nas amostras", `:198-199`); as amostras trocam trechos do recorte, não do arquivo real. Logo o teste **não quebra** e **não passa a afirmar algo falso sobre o repositório**: continua descrevendo o recorte, que é amostra. O teste só lê do arquivo real que `claude-code` está em `ide.configs` e em `ideSync.targets` (`:436-437`).
  - **`.aiox-core/core-config.yaml:326`** (comentário "segue versionado, sem sync, ate o dono decidir o Copilot") e `:329` (`path: .github/agents` do alvo desligado): ficam **desatualizados** com a remoção (o comentário passa a ser falso; o `path` aponta para pasta inexistente, o que é inofensivo com o alvo desligado).
  - **`.aiox-core/infrastructure/scripts/ide-sync/`** (só leitura): `index.js:79` (padrão embutido com `path: '.github/agents'`), `transformers/github-copilot.js:7,171-177` e `README.md:16,119`. São o gerador, não leitores dos arquivos.
  - **Docs ativos que citam a pasta, sem depender dela:** `docs/STATUS.md:19` (texto do histórico do PR da D-05: "`.github/agents` intocado"), `docs/architecture/cortes-iter-006.md:61` (tabela de medidas de 2026-12 "fica; D3"), `docs/stories/ITER-006.*:128,238,310`, `docs/stories/REL-FIX-078.*`, `REL-FIX-085.*:181`, gates `ITER-006` e `REL-FIX-078`, os dois handoffs. São registro histórico: não se editam.
  - Falsos positivos de `\.agent\.md` na busca: `create-agent.md`/`modify-agent.md` e afins em `.claude/` e `.aiox-core/` (outro nome de arquivo).
- **O `ide-sync` recriaria os arquivos?** Não com o alvo desligado. `index.js:180-183` retorna `skipped` quando `!ideConfig.enabled`, antes do `ensureDirSync` (`:189`); no loop de sincronização, `:319-324` também pula ("skipped (disabled)"). `ideSync.targets.github-copilot.enabled: false` (`core-config.yaml:327-328`; `ide.configs.github-copilot: false` também). O padrão embutido de `index.js:58-93` tem tudo ligado, mas só vale se o `core-config.yaml` não carregar (caso tratado pela D-08/D-12, fora desta story). **Não conferido por execução:** `ide-sync` não foi rodado (o `.aiox-core` não tem `node_modules`; ver "Não conferido").
- **A pasta vazia.** O git não rastreia pasta vazia. `git rm` dos 12 arquivos apaga também o diretório `.github/agents` do disco (o `.github` continua com `copilot-instructions.md`, `dependabot.yml`, `rulesets/`, `workflows/`). Confirmado em cópia: após apagar a pasta, `ls .github` lista `copilot-instructions.md`, `dependabot.yml`, `rulesets`, `workflows`.
- **`.github/copilot-instructions.md` (1 arquivo) fica.** A autorização do dono é sobre "os arquivos de `.github/agents`". O arquivo irmão também é do Copilot, mas não está na frase do dono: decisão **D2** para o `@po`.

## Estado de hoje, medido

| Medida | Valor | Comando / origem |
|---|---|---|
| Arquivos em `.github/agents` | **12**, 21.585 B | `git ls-files .github/agents \| wc -l`; `git ls-files .github/agents \| xargs wc -c \| tail -1` |
| Arquivos rastreados em `.github/` | 22 | `git ls-files \| grep -c '^\.github/'` |
| Ocorrências de `github/agents` ou `.agent.md` em workflows, `web/tests` (exceto o recorte), scripts, `package.json`, `AGENTS.md` | **0** | `git grep` e `grep -rn` acima |
| `npm test` em cópia `git archive HEAD` **com** os 12 arquivos | `ℹ tests 2718`, `pass 2718`, `fail 0`, "Piso de cobertura: OK." | execução desta sessão |
| `npm test` na mesma cópia **sem** `.github/agents` | `ℹ tests 2718`, `pass 2718`, `fail 0`, "Piso de cobertura: OK." | execução desta sessão |

Conclusão medida: a remoção não muda o total de testes (base **2718** na cabeça `ae9b8ed`; a "base de hoje" de 2680 do arquivo de regras comuns é de `d7eba56`, defasada) e não derruba nenhum.

## Corte

**Entra:** `git rm` dos 12 `.github/agents/*.agent.md` e esta story. Nada mais.
**Não entra:** editar `.aiox-core/` (comentário `:326`, `path` `:329`, `ide-sync`), editar `ide-config-e-agents-md.test.ts` (o recorte é congelado; não precisa mudar), remover `.github/copilot-instructions.md`, editar docs históricos.

## Valor

Deixa de existir um conjunto de arquivos que o dono não usa e que sugere um suporte que não existe. Zero risco em produção: nada disso é lido pelo site, pelo CI ou pelos testes.

## Comportamento esperado

Depois da story, `.github/agents` não existe (nem arquivo, nem pasta); `.github/copilot-instructions.md`, `dependabot.yml`, `rulesets/` e `workflows/` seguem como estavam; `.aiox-core/` não tem diff; `lint`, `typecheck` e `test` verdes com 2718 testes (base + 0).

## Critérios de Aceitação

- [x] **AC1. Pasta sem arquivo.** `git ls-files .github/agents | wc -l` = 0 e `test ! -e .github/agents` (a pasta some do disco). `git diff --name-status $(git merge-base origin/main HEAD) HEAD -- .github` (antes do rebase, a base é `ae9b8ed`) lista exatamente 12 linhas `D`, todas `.github/agents/<nome>.agent.md` dos 12 nomes acima, e nenhuma outra mudança em `.github/`.
- [x] **AC2. Ninguém lê os removidos.** `git grep -n "github/agents\|[a-z-]\.agent\.md" -- . ':!docs' ':!.aiox-core' ':!web/tests/unit/guardrails/ide-config-e-agents-md.test.ts'` sem saída (workflows, scripts, `web/src`, `AGENTS.md`, `package.json`, rulesets). Fora dessa exclusão, as ocorrências restantes são só as listadas no "No código" (`.aiox-core/`, o recorte do teste, docs históricos), que a story não toca.
- [x] **AC3. Nada em `.aiox-core/`.** `git diff --stat $(git merge-base origin/main HEAD) HEAD -- .aiox-core web/tests web/src supabase` vazio (antes do rebase, a base é `ae9b8ed`).
- [x] **AC4. Gate.** `npm run lint`, `npm run typecheck` e `npm test` verdes na raiz; `npm test` com o total da base + 0 (**2718** medido em `ae9b8ed`; se o `main` avançou, o total medido na base do PR), "Piso de cobertura: OK." e `npm run check:migrations` verde.
- [ ] **AC5. Pendência registrada.** A linha D-21 (texto abaixo) é colada no plano pelo orquestrador no mesmo PR; a story não edita o plano.

## Tarefas

- [x] T1. Levantamento de partida: repetir `git ls-files .github/agents | wc -l` (12) e os `git grep` do "No código" na cabeça do PR (se o `main` avançou, conferir que `git diff --stat ae9b8ed <cabeça> -- .github .aiox-core web/tests/unit/guardrails/ide-config-e-agents-md.test.ts` está vazio).
- [x] T2. `git rm .github/agents/*.agent.md` (12 arquivos); conferir AC1.
- [x] T3. Rodar a busca do AC2 e o `git diff --stat` do AC3.
- [x] T4. Rodar `npm run lint`, `npm run typecheck`, `npm test`, `npm run check:migrations` (AC4); anotar total e piso.
- [x] T5. Varredura de caracteres invisíveis nos arquivos tocados (a story) antes do commit.
- [x] T6. File List e Change Log; entregar ao `@qa`.

## Riscos

| # | Risco | Mitigação |
|---|---|---|
| R1 | Alguém religa `ideSync.targets.github-copilot.enabled` e roda o `ide-sync`: ele recria os 12 arquivos (e a pasta). | Alvo desligado hoje; religar é decisão consciente do dono. D-21 trata a frase e o alvo. Registrado, não bloqueia. |
| R2 | Comentário `core-config.yaml:326` fica falso ("segue versionado"). | Não se edita `.aiox-core/` sem autorização própria; D-21 pergunta ao dono. Efeito: só leitura enganosa em comentário. |
| R3 | O `@po` ou o `@dev` "aproveita" para tirar `copilot-instructions.md` ou editar `.aiox-core/`. | Fora de escopo, AC3 e AC1 (12 linhas `D`) travam. |
| R4 | O GitHub deixa de oferecer os "agentes" do Copilot no repositório. | É o efeito desejado; o dono não usa. |
| R5 | A base de testes muda se o `main` avançar antes do PR. | AC4 compara com a base medida na cabeça do PR, não com 2718 fixo; "base + 0". |

**Rollback:** `git revert <commit da remoção>` restaura os 12 arquivos e a pasta, byte a byte. Sem migration, sem estado externo.

## Decisões abertas para o `@po` (D1…)

- **D1. Frase do `core-config.yaml` e teste que a fixa.** Proposta do `@sm`: **deixar como está** e registrar a pendência na linha nova **D-21** ("[Dono] autorizar a troca do comentário em `.aiox-core/core-config.yaml` e do teste que o fixa"). Razão: a autorização do dono cobre `.github/agents`, não `.aiox-core/` (L3, `.claude/CLAUDE.md`). Medida: o teste **não precisa** mudar para o gate passar (o recorte é congelado; a divergência é só entre o recorte e o arquivo real, e nenhum teste compara os dois), então a pendência é de coerência de texto, não de gate. Alternativa descartada: editar o comentário nesta story (viola a autorização).
- **D2. `.github/copilot-instructions.md`.** Proposta: **fica** (fora da frase do dono) e entra na pergunta ao dono junto com a D-21. Alternativa: remover também, se o `@po` ler a frase como "tudo do Copilot". Não proposto: ampliar a autorização por interpretação.
- **D3. Divergência de contagem.** A linha D-20 enviada ao `@sm` falava em 10 arquivos; a medida é **12**. Proposta: a linha do plano usa 12 (texto abaixo). O `@po` confirma.
- **D4. Divergência da linha do teste.** A linha enviada falava em `ide-config-e-agents-md.test.ts:247`; na cabeça `ae9b8ed` o texto está em `:236` (comentário do recorte) e `:239` (`path`). Proposta: a D-21 cita `:236`.
- **D5. Docs históricos** (`STATUS.md:19`, `cortes-iter-006.md:61`, ITER-006, REL-FIX-078) seguem sem edição: são registro do que valia na data. O STATUS ganha o estado novo no pós-merge, pelo fluxo normal.

## Pergunta ao dono (linguagem simples)

> Vou remover os 12 arquivos da pasta do Copilot, como o senhor autorizou. Sobram duas coisas que o senhor não autorizou ainda, então não mexi:
> 1. No arquivo de configuração do framework (`.aiox-core/core-config.yaml`) há um comentário que diz que a pasta do Copilot "continua guardada até o dono decidir". Depois da remoção, o comentário fica desatualizado, e há um teste que guarda uma cópia desse texto. Posso trocar o comentário e o teste para dizer que o Copilot foi retirado? (Não muda nada do site nem do funcionamento; é só texto.)
> 2. Existe também um arquivo `.github/copilot-instructions.md`, de instruções gerais para o Copilot. O senhor quer que ele também saia, ou fica?

## Fora de escopo

Editar `.aiox-core/` (core-config, `ide-sync`, README); mexer em `ide-config-e-agents-md.test.ts`; remover `.github/copilot-instructions.md` (D2); editar STATUS, plano ou docs históricos; desativar ou apagar o transformer `github-copilot` do `ide-sync`; qualquer mudança em produção.

## Não conferido (registro do `@sm`)

- `ide-sync` (sync/validate) **não foi executado**: `.aiox-core` não tem `node_modules` (`fs-extra` ausente), e nada foi instalado. A afirmação de que não recria os arquivos vem da leitura de `index.js:180-189` e `:319-324`.
- `npm run lint`, `npm run typecheck` e `npm run check:migrations` **não foram rodados** nesta sessão; só `npm test` (com e sem a pasta, em cópia). Lint e typecheck não leem `.github/agents` (o `web/` não a referencia, busca acima), mas isso é inferência de leitura.
- Se o GitHub exibe algo no repositório ou no Copilot por causa da pasta: não conferido (fora do repositório).
- A busca cobriu o repositório versionado; configuração fora do repositório (IDE do dono, configurações do GitHub) não foi vista.

## Invariantes respeitados

Migrations intocadas; sem `clinic_id`, rota, service role ou cron envolvidos; calculadoras intocadas; nada em produção (nenhum runbook necessário: só arquivos de repositório, sem deploy); sem PII (nomes de agentes do framework são papéis, não pessoas); L3 (`.aiox-core/`) intocado.

## File List prevista

| Arquivo | Mudança |
|---|---|
| `.github/agents/aiox-master.agent.md`, `analyst`, `architect`, `data-engineer`, `dev`, `devops`, `pm`, `po`, `qa`, `sm`, `squad-creator`, `ux-design-expert` (`.agent.md`) | removidos (12) |
| `docs/stories/REL-FIX-110.remover-os-arquivos-de-github-agents-copilot-fora-so-remocao.md` | nova (esta story) |
| `docs/qa/gates/REL-FIX-110-*.yml` | criado pelo `@qa` |

## Divergências da linha D-20 enviada (para o orquestrador; o `@sm` não edita o plano)

1. **12 arquivos, não 10** (`git ls-files .github/agents | wc -l` = 12).
2. **O teste está em `:236` (e `:239`), não `:247`**, e pina o recorte congelado, não o arquivo real: não quebra com a remoção nem fica falso sobre o repositório.
3. A pasta some do disco com o `git rm` (git não guarda pasta vazia); `.github/copilot-instructions.md` fica (D2).
4. Base de testes: **2718** na cabeça `ae9b8ed`, não 2680.

## Linhas do plano (propostas do `@sm`; SUBSTITUÍDAS pela seção "Texto proposto para o plano" do `@po`, abaixo)

Tabela D (ID, Tarefa, Responsável, Depende, Est., Pronto quando):

```
| D-20 | Remover os 12 arquivos de `.github/agents` (`*.agent.md`, 21.585 B; o dono não usa o Copilot, decisão dele de 2026-12-15: "Copilot: não uso, pode remover os arquivos de .github/agents"); só os arquivos, `.aiox-core/` fica sem diff (a autorização não o cobre); story `REL-FIX-110` | `@sm` → `@po`, `@dev`, `@qa` | D-05 (alvo `github-copilot` já `enabled: false`) | 0,1 d (palpite, não medido) | `.github/agents` inexistente; busca sem leitor dos removidos; `lint`, `typecheck` e `test` verdes com 2718 (base + 0); `git diff --stat -- .aiox-core` vazio (PR {PR}, merge {merge}, CI {CI}) |
| D-21 | [Dono] autorizar a troca do comentário em `.aiox-core/core-config.yaml:326` ("segue versionado, sem sync, ate o dono decidir o Copilot") e do teste que o fixa (`web/tests/unit/guardrails/ide-config-e-agents-md.test.ts:236`, no recorte congelado; não bloqueia o gate), e dizer se `.github/copilot-instructions.md` também sai; sem autorização, ficam como estão | Dono (autoriza), `@dev` | D-20 | 0,05 d (palpite, não medido) | Resposta do dono registrada; se autorizado, comentário e teste trocados com `lint`, `typecheck` e `test` verdes e `.aiox-core/` editado só nessa linha |
```

Observação: a D-20 acima traz `(PR {PR}, merge {merge}, CI {CI}` dentro da última coluna, na forma de placeholder, para o orquestrador preencher no fechamento, como nas linhas vizinhas.

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Meta e contexto | PASS | origem (D-20), decisão literal do dono, dependência (D-05) e valor claros |
| 2. Guia técnico | PASS | arquivos, linhas citadas, `ide-sync` lido, comportamento da pasta vazia |
| 3. Referências | PASS | linhas conferidas na cabeça `ae9b8ed` |
| 4. Auto-contenção | PARTIAL | D1 a D5 dependem do `@po`; a linha D-20 não existe ainda nesta árvore (texto vindo do pedido) |
| 5. Testabilidade | PASS | cada AC com comando; total 2718 medido com e sem a pasta |

Resultado: **READY para o `@po`**, condicionado às decisões D1 a D5. Números só de saída de comando desta sessão.

## Validação do `@po`

**Veredito: GO, 9/10.** Confiança alta. Conferido por busca na cabeça `8954347` (base `ae9b8ed`) e por execução em duas cópias `git archive HEAD` fora da árvore (uma intacta, outra sem `.github/agents`; `web/node_modules` por link só nas cópias; cópias apagadas depois).

| # | Ponto | Resultado |
|---|---|---|
| 1 | Template e campos (Status, Origem, Executor, Gate, File List, Change Log) | PASS |
| 2 | Caminhos e linhas citados | PASS (12 arquivos, 21.585 B, `index.js:180-183` e `:319-324`, `core-config.yaml:326-329`, teste `:73-74`, `:198-199`, `:436-437`, handoffs `:46` e `:63`, `cortes-iter-006.md:61` conferidos por leitura em `ae9b8ed`) |
| 3 | UI/tela | N/A (só remoção de arquivos fora do `web/`) |
| 4 | ACs mensuráveis | PASS após correção: AC1 e AC3 comparam com a base do PR (`merge-base`), não com `ae9b8ed` fixo; AC4 em "base + 0" |
| 5 | Instruções de teste | PASS (comando por AC; sem teste novo, nenhum é necessário: nada lê a pasta) |
| 6 | Segurança e LGPD | PASS (sem `web/src`, sem PII, nada em produção, sem runbook necessário) |
| 7 | Tarefas em ordem | PASS |
| 8 | CodeRabbit | N/A (não usado neste fluxo) |
| 9 | Anti-alucinação | PASS com ressalva: números do `@sm` reproduzem; referências por número de linha ao teste mudam com a `REL-FIX-105` (D4) |
| 10 | Prontidão do `@dev` | PASS (um `git rm` e as conferências) |

### Releitura do `@po` (por execução)

| Fato afirmado | Medido |
|---|---|
| Arquivos versionados em `.github/agents` | 12 (`git ls-files`), 21.585 B (`wc -c`) |
| Arquivos rastreados em `.github/` | 22 |
| Busca do AC2 (fora de `docs`, `.aiox-core` e do teste do recorte) | sem saída (código de saída 1) |
| Busca ampla por `github/agents`, `.agent.md` e `copilot` fora de `docs` | só `.aiox-core/` (config, `ide-sync`, manifestos, registros) e o recorte `CORE_CONFIG_RECORTE` do teste; nenhum manifesto lista os arquivos de `.github/agents` |
| Testes que leem `.github/` | `ci-workflows.test.ts` e `backup-workflows.test.ts` leem só `.github/workflows` e `.github/rulesets`; nenhum lê `.github/agents` |
| Teste do recorte | lê do disco só `.aiox-core/core-config.yaml` e `AGENTS.md`; do arquivo real só confere `claude-code` nos dois mapas |
| `ide-sync` com alvo desligado | `index.js:180-183` retorna antes do `ensureDirSync`; `:319-324` pula no laço (leitura, não execução) |
| `npm test`, cópia intacta | 2718 testes, 2718 pass, 0 fail, "Piso de cobertura: OK." |
| `npm test`, cópia sem `.github/agents` | 2718 testes, 2718 pass, 0 fail, "Piso de cobertura: OK." |
| `lint`, `typecheck`, `check:migrations`, cópia sem a pasta | os três com código 0; "Migration integrity PASS: 45 active file(s)" |
| `.github` depois da remoção | `copilot-instructions.md`, `dependabot.yml`, `rulesets`, `workflows` |

## Decisões do `@po`

- **D1: aceita a proposta do `@sm`.** O comentário de `.aiox-core/core-config.yaml` ("segue versionado, sem sync, ate o dono decidir o Copilot") e o recorte `CORE_CONFIG_RECORTE` do teste ficam como estão. Motivo: a frase do dono cobre "os arquivos de .github/agents", não `.aiox-core/` (L3); o teste não muda de resultado (2718 com e sem a pasta) nem passa a afirmar algo do repositório (o recorte é amostra datada de 2026-12-12). A troca vai como pergunta ao dono na D-21; o `@po` não responde por ele.
- **D2: `.github/copilot-instructions.md` fica.** Motivo: não está na frase do dono e ampliar autorização por interpretação é invenção (Artigo IV). Entra na pergunta da D-21.
- **D3: 12 arquivos.** Medido (`git ls-files`); a linha do plano diz 12.
- **D4: referências ao teste sem número de linha.** A `REL-FIX-105` (D-13) muda comentários do mesmo arquivo e entra antes; `:236` (medido em `ae9b8ed`) vai deslocar (o orquestrador estima perto de `:247`). A linha D-21 cita o arquivo, a constante `CORE_CONFIG_RECORTE` e o texto literal, que sobrevivem ao rebase. Os números de linha que ficam no corpo desta story são da cabeça `ae9b8ed` e valem como registro; o orquestrador reconfere no rebase (T1 já pede a conferência).
- **D5: docs históricos sem edição.** `STATUS.md`, `cortes-iter-006.md`, stories e gates da ITER-006 e da `REL-FIX-078` registram o que valia na data. O estado novo entra no STATUS no pós-merge, pelo fluxo normal do orquestrador.

## Regra de parada para o gate do `@qa`

- **Confere:** (1) AC1: `git ls-files .github/agents` vazio, `test ! -e .github/agents`, exatamente 12 linhas `D` dos 12 nomes em `.github/` contra a base do PR e nenhuma outra mudança em `.github/`; (2) `git diff --name-only` contra a base do PR: só os 12 removidos, esta story e o gate; (3) AC2 (busca sem saída) e AC3 (diff vazio em `.aiox-core`, `web/tests`, `web/src`, `supabase`); (4) `lint`, `typecheck`, `npm test` (base + 0, "Piso de cobertura: OK."), `check:migrations`; (5) varredura de invisíveis nos arquivos tocados (a story e o gate).
- **Volta ao `@dev`** só se: faltar ou sobrar arquivo removido; aparecer qualquer outra mudança fora da story e do gate (em especial `.aiox-core/`, o teste do recorte ou `.github/copilot-instructions.md`); total diferente de base + 0; `lint`, `typecheck`, `test` ou `check:migrations` vermelho; invisível não proposital.
- **Vira linha nova, sem iteração (achado low, não bloqueia):** comentário e `path` desatualizados em `.aiox-core/` (já são a D-21); `ide-sync` não executado; qualquer pedido de mexer em `copilot-instructions.md`, no transformer `github-copilot` ou nos manifestos do framework.
- **Máximo:** 1 iteração do `@dev`. Se a segunda rodada falhar, o `@qa` registra FAIL e devolve ao `@po`, sem terceira rodada.

## Texto proposto para o plano

Tabela D, uma linha física cada, 7 barras; marcadores `{PR}`, `{merge}`, `{CI}` a preencher pelo orquestrador no fechamento:

```
| D-20 | Remover os 12 arquivos de `.github/agents` (`*.agent.md`, 21.585 B), decisão do dono de 2026-12-15: "Copilot: não uso, pode remover os arquivos de .github/agents"; só esses 12 arquivos: `.aiox-core/` e `.github/copilot-instructions.md` ficam (fora da autorização; ver D-21); story `REL-FIX-110`, GO 9/10 do `@po` | `@dev`, `@qa` | D-05 (alvo `github-copilot` já `enabled: false`) | 0,1 d (palpite, não medido) | `.github/agents` inexistente (12 linhas `D`, nada mais em `.github/`); nenhum leitor dos removidos fora de `docs/` e `.aiox-core/`; `.aiox-core/` sem diff; `lint`, `typecheck` e `test` verdes com base + 0 (2718 em `ae9b8ed`) (PR {PR}, merge {merge}, CI {CI}) |
| D-21 | **[Dono]** Duas perguntas abertas pela D-20: (1) trocar o comentário do alvo `github-copilot` em `.aiox-core/core-config.yaml` ("segue versionado, sem sync, ate o dono decidir o Copilot") e a cópia dele no recorte `CORE_CONFIG_RECORTE` de `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts`, que ficam desatualizados com a remoção (só texto; não muda o resultado dos testes); (2) `.github/copilot-instructions.md` sai ou fica. Sem resposta, ficam como estão | Dono responde; `@sm` `@po` `@dev` `@qa` se autorizado | D-20 | 0,05 d (palpite, não medido) | Respostas do dono registradas no STATUS; se autorizado, comentário e recorte trocados (guardrail editado, não apagado) e/ou arquivo removido, com `lint`, `typecheck` e `test` verdes |
```

## Não conferido pelo `@po`

- `ide-sync` (sync e validate) não executado: a afirmação de que não recria a pasta vem da leitura de `index.js:180-183` e `:319-324`.
- `npm test` e demais comandos sobre o `main` depois da `REL-FIX-105` (D-13): não conferidos; o total e os números de linha do teste mudam e o orquestrador reconfere no rebase.
- `lint`, `typecheck` e `check:migrations` na cópia intacta: não rodados (só na cópia sem a pasta).
- Efeito no GitHub (lista de agentes do Copilot no repositório) e configurações fora do repositório: não conferidos.
- Node do CI: não conferido (rodado com o Node local).

## Registro do `@dev` (Dex)

Executado no worktree `wt-d20`, branch `local/d20`, a partir da cabeça `8523388` (base do PR ainda `ae9b8ed`; `git diff --stat ae9b8ed 8523388 -- .github .aiox-core web/tests/unit/guardrails/ide-config-e-agents-md.test.ts` vazio).

| Verificação | Resultado medido |
|---|---|
| T1: `git ls-files .github/agents \| wc -l` antes | 12 (21.585 B pelo `wc -c`); 22 arquivos rastreados em `.github/` |
| T2/AC1: `git rm .github/agents/*.agent.md` | 12 linhas `D` (os 12 nomes da story) em `git diff --cached --name-status 8523388 -- .github`, nenhuma outra; `git ls-files .github/agents \| wc -l` = 0; `test ! -e .github/agents` verdadeiro; `ls .github`: `copilot-instructions.md`, `dependabot.yml`, `rulesets`, `workflows` |
| AC2: busca `git grep -n "github/agents\|[a-z-]\.agent\.md" -- . ':!docs' ':!.aiox-core' ':!web/tests/unit/guardrails/ide-config-e-agents-md.test.ts'` | sem saída (código 1), antes e depois da remoção |
| AC3: `git diff --cached --stat 8523388 -- .aiox-core web/tests web/src supabase` | vazio |
| Base medida: `npm test` em cópia `git archive 8523388` fora da árvore | `ℹ tests 2718`, `pass 2718`, `fail 0`, "Piso de cobertura: OK." |
| AC4: cópia `git archive` da árvore com a remoção (sem `.github/agents`) | `lint` 0, `typecheck` 0, `npm test` 0 com `ℹ tests 2718`, `pass 2718`, `fail 0`, "Piso de cobertura: OK." (base + 0); `check:migrations` 0, "Migration integrity PASS: 45 active file(s)" |
| T5: varredura de invisíveis (Cf, Zs fora de U+0020, CR) nesta story | ver Change Log 0.3.0 |

Cópias em `dev-d20/` do scratchpad, com link de `web/node_modules` só nelas; o worktree não recebeu `node_modules`.

**Não conferido pelo `@dev`:** `ide-sync` não executado (mesma ressalva do `@sm` e do `@po`); efeito no GitHub (lista de agentes do Copilot); Node do CI; comandos sobre o `main` depois da `REL-FIX-105` (reconferir no rebase). AC5 é do orquestrador (colar D-20 e D-21 no plano) e fica aberto.

## QA Results

**Gate: PASS** (Quinn, `@qa`, 2026-12-15, iteração 0). Arquivo: `docs/qa/gates/REL-FIX-110-remover-os-arquivos-de-github-agents-copilot-fora-so-remocao.yml`.

Conferido por execução própria na cabeça `56769b1` (base `ae9b8ed`), em cópias `git archive` fora da árvore (`qa-d20/` do scratchpad, `web/node_modules` por link só nas cópias, Node v22.23.5):

| Verificação | Medido |
|---|---|
| AC1 | `git ls-files .github/agents` = 0; `test ! -e .github/agents` verdadeiro; `git diff --name-status ae9b8ed HEAD -- .github`: 12 linhas `D`, os 12 nomes, nada mais; 10 arquivos rastreados em `.github/` (22 - 12); 21585 B removidos (`wc -c` na cópia base) |
| Diff total contra a base | 12 `D` em `.github/agents` e 1 `A` (esta story); com o gate, 14 arquivos |
| AC2 | busca da story sem saída (código 1). Busca ampla do `@qa` (`github/agents`, `.agent.md`, `path.join` com `'.github'`, literal `'agents'`): só docs históricos, `.aiox-core/` e o recorte `CORE_CONFIG_RECORTE` do teste |
| CI e ruleset | nenhum dos 7 workflows tem filtro `paths` nem cita `agents`/`copilot`; `rulesets/main.json` só condiciona por ref e exige 9 checks de job do CI; nada depende da pasta |
| AC3 | `git diff --stat ae9b8ed HEAD -- .aiox-core web supabase` vazio |
| AC4 | `lint` 0, `typecheck` 0, `check:migrations` 0 ("Migration integrity PASS: 45 active file(s)"); `npm test` cabeça 2718/2718/0 fail e base 2718/2718/0 fail, "Piso de cobertura: OK." nos dois (base + 0) |
| Invisíveis e PII | 0 (Cf, Zs fora de U+0020, CR) na story e no gate; sem PII |

Achados low, sem iteração: OBS-RF110-01 (comentário e `path` desatualizados em `.aiox-core/core-config.yaml`, já na D-21); OBS-RF110-02 (`ide-sync` não executado por ninguém). Condição do PR: COND-RF110-01 (linhas D-20 e D-21 no plano no mesmo PR, AC5). Textos das linhas em `closure_proposals` do gate.

**Não conferido pelo `@qa`:** `ide-sync`; suíte sobre o `main` depois da `REL-FIX-105`; CI e Node do CI; efeito no GitHub e configurações fora do repositório; `lint`, `typecheck` e `check:migrations` na base.

## File List

| Arquivo | Mudança |
|---|---|
| `.github/agents/aiox-master.agent.md` | removido |
| `.github/agents/analyst.agent.md` | removido |
| `.github/agents/architect.agent.md` | removido |
| `.github/agents/data-engineer.agent.md` | removido |
| `.github/agents/dev.agent.md` | removido |
| `.github/agents/devops.agent.md` | removido |
| `.github/agents/pm.agent.md` | removido |
| `.github/agents/po.agent.md` | removido |
| `.github/agents/qa.agent.md` | removido |
| `.github/agents/sm.agent.md` | removido |
| `.github/agents/squad-creator.agent.md` | removido |
| `.github/agents/ux-design-expert.agent.md` | removido |
| `docs/stories/REL-FIX-110.remover-os-arquivos-de-github-agents-copilot-fora-so-remocao.md` | registro do `@dev`, checkboxes, File List, Change Log, Status InReview; QA Results e Change Log do `@qa` |
| `docs/qa/gates/REL-FIX-110-remover-os-arquivos-de-github-agents-copilot-fora-so-remocao.yml` | novo (gate do `@qa`) |

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Draft inicial (D-20): corte só remoção dos 12 arquivos; frase do `core-config.yaml` e teste para a D-21 (pergunta ao dono); medidas: 12 arquivos, 0 leitores, 2718 testes com e sem a pasta | `@sm` (River) |
| 2026-12-15 | 0.2.0 | Validated GO (9/10) — Status: Draft → Ready. D1 a D5 decididas (D4: D-21 cita a constante `CORE_CONFIG_RECORTE` e o texto, sem número de linha); AC1, AC3 e AC4 contra a base do PR (base + 0); regra de parada e texto do plano (D-20, D-21) | `@po` (Pax) |
| 2026-12-15 | 0.3.0 | Implementada: 12 arquivos de `.github/agents` removidos com `git rm`, nada mais em `.github/`; AC1 a AC4 conferidos (2718 testes, base + 0; `lint`, `typecheck`, `check:migrations` verdes); varredura de invisíveis na story sem achado; AC5 com o orquestrador — Status: Ready → InReview | `@dev` (Dex) |
| 2026-12-15 | 0.4.0 | Gate PASS, iteração 0: AC1 a AC4 conferidos por execução (2718 → 2718, base + 0; `lint`, `typecheck`, `check:migrations` verdes); nenhum workflow nem ruleset depende da pasta; achados low OBS-RF110-01 (D-21) e OBS-RF110-02; COND-RF110-01 (D-20 e D-21 no plano no mesmo PR); QA Results e gate `docs/qa/gates/REL-FIX-110-remover-os-arquivos-de-github-agents-copilot-fora-so-remocao.yml` | `@qa` (Quinn) |
| 2026-12-15 | 0.5 | Status: InReview → Done. PR #181 mesclado (`26a34c4`); CI do PR run `49573578438` (cabeça `eb5ff4a`), tentativa 1: 11 jobs success e 1 skipped, 2718 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; CI do `main`, run `49575572586` (`26a34c4`), tentativa 1, 11 jobs success e 1 skipped, 2718 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; deployment de Production `8571925801` success. Total do CI do PR = base do `main` (2718) + 0. Perguntas ao dono na linha D-21 do plano | Orquestrador |
