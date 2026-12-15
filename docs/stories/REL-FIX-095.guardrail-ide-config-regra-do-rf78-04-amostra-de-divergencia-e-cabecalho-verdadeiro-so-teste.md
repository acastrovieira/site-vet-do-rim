# REL-FIX-095 — Guardrail do `core-config.yaml`: o RF78-04 decidido (alvo ligado só no `ideSync` reprova no arquivo real), uma amostra só de divergência e o cabeçalho com frases verdadeiras (só teste)

**Status:** Done
**Tipo:** só teste (SDC) · **Data:** 2026-12-14
**Origem:** item **D-09** de `docs/plano-conclusao-2026-12.md:219` (nesta árvore) e o texto **vigente** da mesma linha em `closure_proposals.linha_d_09` do gate `docs/qa/gates/REL-FIX-093-core-config-yaml-valido-para-o-leitor-do-ide-sync-so-teste.yml` (`:155`). **O texto do gate substitui o do plano quando a D-08 for integrada** (o gate diz: "a linha atual do `main` com o acréscimo da iteração 2 (item (4) e critério)"). Esta story segue o texto do gate: ele é a linha D-09 vigente. Achados de origem: `TEST-RF85-05`, `TEST-RF85-06` e `TEST-RF85-07` (todos `low`) do gate `docs/qa/gates/REL-FIX-085-guardrail-ide-config-reprova-chave-com-aspas-e-chave-repetida-so-teste.yml` (`:362`, `:377`, `:394`), mais o item (4) novo da D-08 (menções "pendência D-08" no cabeçalho).
**Executor:** `@dev` · **Gate:** `@qa` · **Decisão prévia:** `@po` (RF78-04) · **Estimativa:** **0,1 d** (a da linha; palpite, não medido). Baixa prioridade.
**Dependência:** `REL-FIX-085` (D-07, Done, mesclada) e `REL-FIX-093` (D-08): o cabeçalho passa a apontar `core-config-yaml-valido.test.ts`, que só existe depois da D-08 no `main`. **Esta story não pode ser mesclada antes da D-08** (regra de ordem fixada pelo `@po`: rebase sobre o `main` só depois do merge da `REL-FIX-093`; se a D-08 não estiver no `main`, o guardrail aponta arquivo inexistente e o total esperado não fecha). Hoje a D-08 está aprovada pelo `@qa` e ainda não mesclada; esta story foi redigida sobre a branch dela.
**Árvore do levantamento:** worktree `wt-d09`, branch `local/d09` sobre `local/d08` (cabeça `63ff7ef`, comando `git rev-parse --short HEAD`). Sem rebase, sem push.
**Numeração:** `REL-FIX-095` indicada pelo orquestrador.
**Sem banco, sem migration, sem E2E, sem tela, sem código do app (`web/src`), sem `.github/`, sem `supabase/`, sem `.aiox-core/` (o `core-config.yaml` é só leitura), sem `.claude/CLAUDE.md`, sem dependência nova.** Muda **um** arquivo de teste: `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts`.
**Como foi conferido:** leitura mais **execução**, tudo em cópia `git archive HEAD` do repositório inteiro, fora da árvore (`/tmp/claude-0/s/033409223554/scratchpad/sm-d09/`), com `web/node_modules` por link só na cópia, Node v22.23.5 (`node -v`), `js-yaml` 4.3.2 (`require` do `package.json` de `web/node_modules/js-yaml`). O worktree não recebeu link nem arquivo além desta story. Scripts: `forms1.sh`, `forms1p.sh`, `forms2.sh`, `forms3.sh` na mesma pasta. Dois níveis de número, sempre ditos ao lado: **arquivo** (`node --experimental-strip-types --test` do arquivo isolado) e **suíte** (`npm test` da raiz da cópia).

## Problema

### Em linguagem simples (para o dono)

O arquivo `.aiox-core/core-config.yaml` diz quais IDEs o comando `ide-sync` pode recriar; hoje só a do Claude Code está ligada (as outras foram removidas de propósito, ITER-006). Um teste de proteção (o "guardrail") confere que as duas listas do arquivo concordam. Duas coisas ficaram para trás depois da `REL-FIX-085`:

1. **Uma brecha que chegou a ser coberta por acaso e deixou de ser.** Se alguém **tirar** uma IDE da primeira lista e **ligá-la** só na segunda, o teste fica verde e o `ide-sync` recria a pasta da IDE (medido abaixo). Antes da `REL-FIX-085` as contagens do teste pegavam isso sem querer; depois, não. Quem decide se a regra volta é o `@po`.
2. **Comentários que dizem mais do que o teste faz**, e um teste de amostra que ficou sem testemunha.

Nada disso muda o arquivo de configuração nem o app.

### No código (conferido em `63ff7ef`)

| Peça | Onde | O que faz |
|---|---|---|
| Guardrail | `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts` (422 linhas, 7 testes por `grep -c '^test('`; sha256 `7ce68c346a1abdd7de313a8814c63b49f105a44b676398928227085dc2ece1ed`) | os 2 testes da `REL-FIX-078` (`:138-159`, `grep -n '^test('` e leitura) e os 5 da `REL-FIX-085` (`AC1` a `AC5`) |
| Teste (a) da `REL-FIX-078` | `:138-148` | compara `ideSync.targets[alvo].enabled` com `ide.configs[alvo]` **só nos alvos que têm chave nos dois** (`shared`, `:141`): alvo sem chave em `ide.configs` sai da comparação |
| `rejection(text)` | `:242-253` | veredito das amostras: erro dos dois leitores ou a divergência do teste (a); `''` se passa |
| Cabeçalho, "pendência D-08" | `:18` e `:22` (conferido por `grep -n "D-08"`: só essas duas linhas) | aponta uma pendência que a `REL-FIX-093` (D-08) cobre |
| Comentário da amostra P7b | `:369` | `// \`S\` aqui são os seis caracteres do escape de YAML entre aspas duplas (vira \`S\`).` (bytes conferidos por `od -c`: o caractere `S` literal, não o escape) |
| Frase de custo | `:23-26` | "reprova por desenho, com o bloco e a linha na mensagem" |
| Teste novo da D-08 | `web/tests/unit/core-config-yaml-valido.test.ts` | lê o arquivo com o pacote `yaml`; declara os limites dele no cabeçalho (`:15-22`) |

## Estado de hoje, medido (base `63ff7ef`, cópia fora da árvore)

| Medida | Valor |
|---|---|
| Arquivo do guardrail + teste da D-08, isolados | 10/10 (`# tests 10`, `# pass 10`) |
| Guardrail isolado | 7/7 |
| `npm test` da raiz (cópia, saída em `sm-d09/npm-test-base.txt`) | **2555/2555**, `fail 0`, "Piso de cobertura: OK." |
| `.aiox-core/core-config.yaml` real | 396 linhas (`wc -l`) |

## Reprodução (cada resíduo no código atual)

Receitas em `sm-d09/forms1.sh`: cada forma troca um trecho do **`core-config.yaml` real** (contagem 1 por `assert`), roda o guardrail isolado e o teste da D-08 isolado. Resultado "7/7" = os 7 testes do guardrail verdes.

### (1) `TEST-RF85-06` — RF78-04 e irmãs no arquivo real: **reproduz**

| Forma aplicada ao arquivo real | Guardrail | Teste da D-08 | Leitura do `js-yaml` 4.3.2 |
|---|---|---|---|
| A: alvo novo `zed2` ligado só em `ideSync.targets`, sem chave em `ide.configs` | **7/7 (passa)** | 3/3 | não medida |
| B: `gemini` tirado de `ide.configs` e ligado em `ideSync.targets` | **7/7 (passa)** | 3/3 | `ideSync.targets.gemini.enabled` = `true`, `ide.configs.gemini` ausente, ligados no `ideSync`: `claude-code,gemini` (script em `sm-d09/`, `c2`) |
| C: `claude-code` desligado nos dois lados | 7/7 (passa) | 3/3 | não medida |
| D: chave nova `zed2: true` em `ide.configs`, sem alvo | 7/7 (passa) | 3/3 | não medida |
| M1 (controle): `gemini` ligado só em `ideSync`, com `gemini: false` em `ide.configs` | **6/7 (reprova)** | 3/3 | não medida |

As quatro formas passam, como o gate diz (`TEST-RF85-06`, quatro formas). M1 reprova (divergência real, teste (a)). O dano de B (o `ide-sync` recriar `.gemini`) é o que a `loadConfig` do `ide-sync` faria com `gemini` ligado, medido na D-08 (`REL-FIX-093`, linha MIS: `claude-code` e `gemini`); **não executei o `ide-sync` nem a `loadConfig`**, só li o arquivo com o `js-yaml`.

### (2) `TEST-RF85-05` — mutante Q23 vivo: **reproduz**

Mutante em cópia: `rejection` devolve `''` quando os leitores não lançam (tira o `filter/map/join` da divergência, `:246-250`). Guardrail isolado: **7/7 (vivo)**. Nenhuma amostra do `AC1` ao `AC4` reprova só por divergência (as amostras com divergência real não existem nesses testes).

Amostra candidata medida: `{ id: 'DIV gemini ligado so no ideSync', text: variant(GEMINI_TARGET, '    gemini:\n      enabled: true\n'), expect: ['gemini: ideSync true x ide.configs false'] }` no `AC4`. Sem o mutante: 7/7 (a amostra reprova com a mensagem esperada). Com o mutante Q23: **6/7**, `AC4` vermelho com `'DIV gemini ligado so no ideSync: passou'`. Q23 morre.

### (3) `TEST-RF85-07` — frases do cabeçalho: **reproduz**

- **P7b (`:369`)**: o comentário diz que "`S`" são os seis caracteres do escape e que o escape "vira `S`". Bytes por `od -c` confirmam: o `S` é a letra. O código da amostra (`:370`) está certo: texto `"ideSync": {}` (`JSON.stringify` mostra `\\u0053`), e o `js-yaml` 4.3.2 lê as chaves `squadsLocation` e `ideSync` (medido).
- **Frase de custo (`:23-26`)**, medida por enumeração (sonda `PROBE`, `PROBE2`, `PROBE3`, em cópia do arquivo com testes acrescentados; função `rejection` do próprio arquivo):

| Forma | Níveis | Mensagem |
|---|---|---|
| chave com aspas, `? chave`, âncora antes da chave, tag antes da chave, ponto no nome, `<<` | raiz, `ide`, `ide.configs`, `ideSync`, `ideSync.targets`, corpo do alvo (6 níveis × 6 formas) | **36/36 com o bloco e a linha** (`bloco …: fora de "chave: valor" sem aspas: <linha>`) |
| BOM no começo; diretiva `%YAML`; arquivo inteiro lido em fluxo (uma amostra) | raiz | bloco e linha |
| nível lido em fluxo: `ide: {}`, `ide.configs: {claude-code: true}`, `ideSync: {}`, `ideSync.targets: {}` | 4 níveis | **só o nível**, sem a linha: `core-config.yaml sem o bloco ide:`, `sem ide.configs`, `sem o bloco ideSync:`, `sem ideSync.targets` |
| alvo em fluxo na linha do nome (`codex: {enabled: false, …}`) | alvos | só o bloco e o alvo: `bloco ideSync.targets: alvo codex com valor na linha do nome` |
| corpo do alvo em fluxo (`{enabled: false}` na linha de baixo) | corpo | bloco e linha |
| U+000D sozinho (no fim de `format:` antes de `codex:`; no lugar de cada U+000A) | qualquer ponto | **só a linha**: `U+000D sozinho na linha 27 (…)` e `na linha 1`, **sem o bloco** |

Logo a frase "com o bloco e a linha" é falsa para nível em fluxo (só o bloco) e para U+000D sozinho (só a linha), exatamente como o plano diz. O comentário de `yamlLines` (`:93`, "Partição como o YAML: `\r\n`, `\r` sozinho ou `\n`") **não** é pendência da D-09: o gate (`TEST-RF85-07`) diz que é verdade da função, que hoje nunca recebe U+000D sozinho.

### (4) Item novo da D-08: menções "pendência D-08": **reproduz**

`grep -n "D-08"` no guardrail: `:18` (`…cai no padrão com tudo ligado; pendência D-08); alvo só em \`ideSync.targets\`…`) e `:22` (`…depois do valor (pendência D-08); YAML 1.1 além do que o \`js-yaml\` aceita.`). Números conferidos hoje: batem com o plano (`:18` e `:22`).

### Forma da D-08 sobre as frases "reprova" do cabeçalho (medido)

O critério da D-09 vigente exige que o cabeçalho "não diga 'reprovado' para forma que aquele teste [o da D-08] declara como limite". Medi as formas que o cabeçalho da D-08 declara como limite (`:15-19` de `core-config-yaml-valido.test.ts`) aplicadas ao arquivo real, nos dois testes (`sm-d09/forms2.sh`, `forms3.sh`; receitas minhas, não as do AC2 da D-08):

| Forma no arquivo real | `js-yaml` | Guardrail | Teste da D-08 |
|---|---|---|---|
| `%YAML 1.2` repetida no começo | lança | 4/7 (reprova) | 3/3 (passa) |
| `%TAG` repetida no começo | lança | 4/7 (reprova) | 3/3 (passa) |
| `!!binary "@@@"` em `path` de alvo | lança | **7/7 (passa)** | 3/3 (passa) |
| `!!merge x` em `path` de alvo | lança | **7/7 (passa)** | 3/3 (passa) |
| chaves `0b11: 1` e `3: 2` na raiz | lança | **7/7 (passa)** | 3/3 (passa) |
| chaves `2001-01-01: 1` e `2001-01-01 00:00:00: 2` na raiz | lança | 4/7 (reprova) | 3/3 (passa) |

Leitura: o guardrail reprova `%YAML` e `%TAG` repetidas (a frase de custo do cabeçalho já cita a diretiva `%YAML`) e as chaves de data; **nenhum dos dois** pega `!!binary`, `!!merge` em escalar nem `0b11` + `3`, o que é a D-12 (declarada). Consequência para o texto novo: o cabeçalho do guardrail **não pode** dizer que a D-08 reprova essas formas, nem que as duas juntas fecham a classe. Não conferi `%YAML` repetida em outras posições, nem a forma exata das amostras da D-08 para datas (usei a minha).

## Divergências entre a linha D-09 do plano e o que medi

1. **O plano (`:219`) e o gate da D-08 divergem**: o gate traz o item (4) (menções "pendência D-08", `:18` e `:22`) e um critério a mais ("o cabeçalho do guardrail não diz mais 'pendência D-08', aponta `core-config-yaml-valido.test.ts` e não diz 'reprovado' para forma que aquele teste declara como limite"). A linha do plano não tem os dois. **Usei o texto do gate**, que a D-08 manda aplicar ao plano ao integrar.
2. Os números de linha `:18` e `:22` **conferem** no estado atual.
3. A linha diz "`TEST-RF85-06` … medido em cópia: tirar `gemini` de `ide.configs` e ligá-lo no `ideSync` fica 7/7": **confirmado** (B).
4. A linha diz "uma amostra só de divergência no AC4 (M1 sobre o recorte)": **confirmado** como conserto de Q23 (6/7 sob o mutante, 7/7 sem ele).
5. A linha diz "`@po` decide o RF78-04": a story **não decide**; propõe e mede (Desenho), e o `@po` decide antes do código (AC1).
6. A linha cita "nível em fluxo dá só o bloco, U+000D sozinho dá só a linha": **confirmado** (tabela acima); acrescento que alvo em fluxo na linha do nome dá bloco e nome do alvo, sem a linha do arquivo.
7. Dependência: a linha diz "D-07"; com o item (4), o cabeçalho aponta um arquivo da D-08. **Esta story depende também da D-08 no `main`** (ver Dependência).

## Valor

Fecha as três pendências `low` da `REL-FIX-085` e a defasagem de cabeçalho que a D-08 criou: a brecha B (dano real, `gemini` recriado) ou fica reprovada no arquivo real, ou fica declarada como aceita com o motivo; Q23 deixa de viver; e as frases do cabeçalho passam a dizer só o que foi medido. Custo: poucas linhas de teste e de comentário, sem dependência nova.

## Desenho (proposta do `@sm`; **substituída** pelas "Decisões do `@po`" e pelo T1; fica como registro)

**Decisão D1 (do `@po`, antes do código): o RF78-04 reabre ou fica aceito?** Recomendação do `@po` no pós-gate da `REL-FIX-085` (`closure_proposals`): reabrir, com a regra "alvo ligado em `ideSync.targets` exige a mesma chave `true` em `ide.configs`", verificada no arquivo real, sem mudar os 2 testes da `REL-FIX-078`.

**Protótipo medido do `@sm`** (só em cópia, não é a implementação; forma final e nomes são do `@dev`): acrescentar à `rejection` o filtro `targets.get(name) === true && !configs.has(name)` com a mensagem `<alvo>: ligado em ideSync.targets sem chave em ide.configs`; um teste novo que exige `rejection(coreConfig) === ''` (o arquivo real); três amostras no `AC4` sobre o recorte (divergência pura, alvo ligado sem chave, `gemini` tirado e ligado).

| Medida do protótipo (`sm-d09/proto`, `forms1p.sh`) | Resultado |
|---|---|
| Arquivo do guardrail com o teste novo | 8/8 (7 + 1) |
| Arquivo real | verde |
| A (`zed2` ligado só no `ideSync`) no arquivo real | 7/8, cai só o teste novo |
| B (`gemini` tirado e ligado) no arquivo real | 7/8, cai só o teste novo |
| C (`claude-code` desligado nos dois) e D (chave nova sem alvo) no arquivo real | 8/8 (seguem aceitos: estado, não divergência) |
| M1 no arquivo real | 6/8 (teste (a) e o teste novo) |
| Mutante: filtro sem a condição `=== true` (flaga alvo desligado sem chave, como `kimi` do recorte) | 6/8, cai o `AC3` e o teste novo |
| Mutante: filtro vira "chave existe e é `false`" (só a divergência que já havia) | 8/8 (vivo) sem as amostras A e B no `AC4`; 7/8 com elas (morre pelo `AC4`) |
| Os 2 testes da `REL-FIX-078` | não tocados |

O mutante do filtro "só `false`" só morre se as amostras A e B estiverem **no recorte** (`AC4`), não só no arquivo real: por isso o AC3 as exige.

**Se o `@po` mantiver o RF78-04 aceito:** o cabeçalho passa a dizer que a iteração 1 da `REL-FIX-085` o pegava só pelas contagens (texto do critério da D-09), com o motivo registrado; A e B seguem 7/7 (medido), e o AC2 e o AC3 abaixo deixam de valer (viram "não aplicável, decidido em D1").

## Critérios de Aceitação (fixados pelo `@po`; saída de D1: **reaberto**)

Cada AC rastreia a um subitem da linha D-09 vigente (gate da D-08) ou a um achado do gate da `REL-FIX-085`. Todos no guardrail e na story. Amostras sintéticas, sem PII; caractere especial só por escape. O texto do guardrail é o **T1** da seção "Textos exatos e regra de parada do gate" (diff exato e SHA-256).

1. **AC1 (decisão, antes do código).** D1 registrada nesta story ("Decisões do `@po`"): RF78-04 **reaberto**, com motivo. Já cumprido pelo `@po`; o `@dev` só confere. [D-09 (1), `TEST-RF85-06`]
2. **AC2 (regra no arquivo real).** Dado o `core-config.yaml` real de hoje, quando o teste `REL-FIX-095` roda, então `unpairedEnabled(ideConfigs(), ideSyncTargets())` é `[]` (verde). Dadas as formas A (alvo novo `zed2` ligado só no `ideSync`), B (`gemini` tirado de `ide.configs` e ligado) e A2 (`kimi` ligado) aplicadas ao arquivo real em cópia, então o teste `REL-FIX-095` fica vermelho (7/8 no arquivo isolado) e os outros 7 seguem verdes; C (`claude-code` desligado nos dois), D (`zed2: true` em `ide.configs` sem alvo) e as edições plausíveis E1 a E8 e E11 a E13 seguem 8/8 (tabela "Ataque do `@po`"). [D-09 (1), `TEST-RF85-06`]
3. **AC3 (amostras da regra).** O teste `REL-FIX-095` tem as amostras A, B e A2 sobre o **recorte embutido**, cada uma esperando `<alvo>: ligado em ideSync.targets sem chave em ide.configs`, e as amostras de estado (recorte, C, D) com `rejection(...) === ''`; os mutantes R1, R2, R3, R5, R8 e R11 deixam o arquivo vermelho (tabela de mutantes). [D-09 (1)]
4. **AC4 (Q23).** O `REL-FIX-085 AC4` ganha a amostra `DIV gemini ligado só no ideSync` (M1 sobre o recorte), esperando `gemini: ideSync true x ide.configs false`; `rejection` dela devolve exatamente esse texto (só divergência, medido); o mutante Q23 deixa o `AC4` vermelho (7/8). [D-09 (2), `TEST-RF85-05`]
5. **AC5 (comentário da P7b).** O comentário antes da amostra P7b é o do T1 e guarda os seis caracteres barra invertida, `u`, `0053` (conferido por `od -c`: `\   u   0   0   5   3`), não a letra `S`. [D-09 (3), `TEST-RF85-07` (1)]
6. **AC6 (frase de custo).** A frase de custo do cabeçalho é a do T1: cada forma citada tem amostra medida na tabela "Sustentação de cada frase"; nenhuma promessa universal de "o bloco e a linha". [D-09 (3), `TEST-RF85-07` (2)]
7. **AC7 (menções "pendência D-08").** As duas menções viram o texto do critério ("ver `core-config-yaml-valido.test.ts` (`REL-FIX-093`, D-08), que lê o arquivo com um leitor de YAML e declara os limites dele no cabeçalho"); `grep -c "pendência D-08"` no guardrail dá 0; as frases "segue sem ver" ficam. [D-09 (4)]
8. **AC8 (não dizer "reprova" por conta da D-08).** O cabeçalho do guardrail não atribui reprovação ao teste da D-08 em nenhuma forma; as frases "reprova" que sobram são do próprio guardrail e medidas aqui (o guardrail reprova `%YAML 1.2` no começo; a D-08 declara `%YAML` **repetida** como passando lá, e o T1 não diz nada sobre a D-08 nisso). [critério do gate da D-08]
9. **AC9 (os 2 testes da `REL-FIX-078`).** O texto dos dois testes (de `test('REL-FIX-078 AC7 (a)` até antes de `// --- REL-FIX-085 (D-07)`) é igual byte a byte ao da base (1121 caracteres, conferido por script). Os **números de linha mudam** (de `:138` e `:150` para `:151` e `:163`) porque o cabeçalho cresce; isso não conta como mudança. [D-09, critério]
10. **AC10 (nada fora do guardrail).** `git diff --numstat 2f3dfee..HEAD` mostra só o guardrail (`71 17`) e esta story; **nada** em `.aiox-core/`, `.claude/`, `web/src`, `.github/`, `supabase/`, `web/package.json` nem lockfile; `web/tests/unit/core-config-yaml-valido.test.ts` igual. O guardrail segue importando só `node:*`. Nenhuma linha de amostra ou asserção da base sai (conferido por script: 0 ausentes).
11. **AC11 (totais).** `grep -c '^test('` do guardrail: 7 → 8; arquivo isolado 8/8; guardrail + teste da D-08 isolados 11/11; `npm test` = **base do `main` no momento + 1**, com a D-08 já no `main` (medido: `main` `a347f49` 2552; `63ff7ef` = `main` + D-08 = 2555; T1 sobre `63ff7ef` = **2556**, "Piso de cobertura: OK.").
12. **AC12 (sem caractere invisível).** O guardrail e a story sem `Cf`, `Zs` fora de U+0020, `Zl`, `Zp` nem CR (varredura).
13. **AC13 (gate de saída).** Da raiz: `npm run lint`, `npm run typecheck` e `npm test` verdes com "Piso de cobertura: OK."; o guardrail igual ao T1 (SHA-256 abaixo); `git status --porcelain` limpo; sem link de `web/node_modules` no commit.

## Mutantes que `@dev` e `@qa` devem matar (medidos pelo `@po` sobre o T1, arquivo isolado; `sm-d09` do `@sm` substituído)

Script: `po-d09/scripts/mutants.py` (um por vez, pasta mínima com o T1, o `core-config.yaml` real e o `AGENTS.md`). Saída em `po-d09/mutants-out.txt`.

| # | Mutante | Resultado | Teste que mata |
|---|---|---|---|
| Q23 | `rejection` devolve só `unpairedEnabled` (ignora a divergência) | 7/8 | `REL-FIX-085 AC4` (amostra DIV) |
| Q23b | filtro da divergência sem `configs.has(name) &&` | 6/8 | `AC3` e `REL-FIX-095` |
| R1 | filtro da regra sem `targets.get(name) === true &&` (pega `kimi` desligado) | 6/8 | `AC3` e `REL-FIX-095` |
| R2 | filtro da regra vira `configs.get(name) === false` (só a divergência que já havia) | 7/8 | `REL-FIX-095` (A, B, A2) |
| R3 | filtro da regra vira `() => false` (regra tirada) | 7/8 | `REL-FIX-095` |
| R5 | `rejection` sem `unpairedEnabled` | 7/8 | `REL-FIX-095` |
| R8 | regra também pega chave `true` em `ide.configs` sem alvo | 7/8 | `REL-FIX-095` (D) |
| R11 | mensagem da regra trocada | 7/8 | `REL-FIX-095` |

Fora da tabela (declarados, não são mutantes a matar por teste):

- **R9** (`!configs.has(name)` → `configs.get(name) !== true`): 8/8, **equivalente no veredito** (o que ele acrescenta já é divergência do teste (a) e da `rejection`).
- **R6** (o teste novo lê o recorte em vez do arquivo real) e **R7** (a linha do arquivo real tirada): 8/8; R12 e R13 (amostra D ou asserção de estado tiradas) e S-DIV (amostra DIV tirada): 8/8. São **afrouxamento de teste**, pegos pelo SHA-256 do T1 e pelas formas A/B/A2 no arquivo real (AC2), não por teste.
- **R4** do `@sm` (comentário da P7b volta a dizer `S`): pego por `od -c` e SHA-256 (AC5, AC13).

## Tarefas (ordem TDD)

- [x] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story (sobretudo "Decisões do `@po`" e "Textos exatos e regra de parada do gate") e o cabeçalho do guardrail e de `core-config-yaml-valido.test.ts`.
- [x] Base: `npm test` (total do momento), `lint`, `typecheck`, guardrail isolado (7/7), em cópia `git archive HEAD` fora da árvore, `web/node_modules` por link só nela.
- [x] Conferir D1 registrada (AC1: reaberto) antes de qualquer edição.
- [x] Vermelho: amostra DIV (AC4) sob o mutante Q23; teste `REL-FIX-095` com A, B e A2 no arquivo real em cópia.
- [x] Verde: aplicar o diff do T1 e conferir o SHA-256 (`5f631f95...`) e `od -c` da P7b (AC2 a AC8); mutantes da tabela mortos.
- [x] AC9, AC10, AC12, AC13; marcar caixas, File List real, Dev Agent Record e Change Log.

## Riscos

- **Falso positivo da regra** em edição legítima: ligar uma IDE de verdade passa a exigir a chave em `ide.configs` (é o objetivo). Medido: o arquivo real segue verde (0 falso positivo no estado de hoje); outras edições plausíveis não foram amostradas.
- **Custo declarado:** C (`claude-code` desligado nos dois) e D (chave nova sem alvo) seguem aceitos; devem ser ditos no cabeçalho se a regra entrar (são estado, não divergência).
- **Edição de comentário converte escapes** (já aconteceu na P7b: o `S` virou `S`). Conferir o resultado por `od -c` depois de editar (AC5).
- **Ordem com a D-08:** o cabeçalho aponta um arquivo que só existe depois dela no `main` (ver Dependência).

## Fora de escopo

- Qualquer edição de `.aiox-core/` (inclusive o `core-config.yaml`) e de `.claude/CLAUDE.md` (restrição do dono).
- Mudar `web/tests/unit/core-config-yaml-valido.test.ts` ou o cabeçalho dele.
- Os 2 testes da `REL-FIX-078` (`:138-159`): iguais byte a byte.
- Fechar as formas que nenhum dos dois testes vê (`!!binary`, `!!merge` em escalar, `0b11` + `3`): é a **D-12** (`ide-sync` falhar fechado, decisão do dono).
- O comentário de `yamlLines` (`:93`): verdadeiro para a função (gate `TEST-RF85-07`).
- Editar o plano e o `docs/STATUS.md`: do orquestrador.

## Textos exatos e regra de parada do gate (fixados pelo `@po`)

### T1. Diff exato do guardrail

Medido em cópia `git archive` de `2f3dfee` (`po-d09/impl`), gerado por `po-d09/scripts/make_t1.py` a partir do arquivo da base (SHA-256 da base `7ce68c346a1abdd7de313a8814c63b49f105a44b676398928227085dc2ece1ed`). O arquivo resultante tem **476 linhas**, **8** `^test(` e **SHA-256 `5f631f95024f1a7873737d3ad05b4812733881b61845625cd06d9ae69fa66cf2`**. `git diff --numstat`: **`71	17`** no guardrail. O `@dev` aplica este diff (por exemplo `git apply`) e confere o SHA-256; texto diferente devolve.

Atenção ao comentário da P7b: o arquivo guarda a barra invertida seguida de `u0053` (seis caracteres). Ferramenta de edição que converta o escape quebra o SHA-256; conferir com `od -c`.

```diff
--- a/web/tests/unit/guardrails/ide-config-e-agents-md.test.ts
+++ b/web/tests/unit/guardrails/ide-config-e-agents-md.test.ts
@@ -15,18 +15,31 @@
 // parte a linha nele, o pacote `yaml` não); recuo só de espaço; linha ignorável só `[ \t]*(#.*)?`.
 // Segue sem ver (limite declarado): YAML inválido em linha mais funda que os níveis lidos e fora de
 // `ide.configs` e `ideSync.targets` (chave repetida em `mcp`, linha funda sob um escalar; o `ide-sync`
-// cai no padrão com tudo ligado; pendência D-08); alvo só em `ideSync.targets`, sem chave em
-// `ide.configs` (RF78-04, aceito); âncora ou alias em valor: em `enabled` do corpo do alvo e nos
-// valores de `ide.configs` reprovam por `readBoolean`; nos demais valores lidos (`path`, `format`,
-// `source` e valores da raiz, de `ide` e de `ideSync`) passam, como passam aspas abertas, `? x` como
-// valor e U+0085 ou U+3000 depois do valor (pendência D-08); YAML 1.1 além do que o `js-yaml` aceita.
-// Custo (reprova por desenho, com o bloco e a linha na mensagem): chave com aspas legítima em
-// qualquer dos seis níveis, `? chave`, âncora ou tag antes da chave, ponto no nome, arquivo ou nível
-// lido em fluxo (`{}`), diretiva `%YAML`, BOM no começo, `<<` legítimo nos níveis lidos e U+000D
-// sozinho em qualquer ponto (também o arquivo com U+000D no lugar de cada U+000A).
-// As amostras dos testes REL-FIX-085 partem de um recorte do core-config.yaml embutido aqui
-// (CORE_CONFIG_RECORTE), não do arquivo real; o arquivo real segue lido pelos dois testes da
-// REL-FIX-078 e pelo AC5 (os dois leitores o aprovam e `claude-code` está nos dois mapas).
+// cai no padrão com tudo ligado; ver `core-config-yaml-valido.test.ts` (`REL-FIX-093`, D-08), que lê
+// o arquivo com um leitor de YAML e declara os limites dele no cabeçalho); âncora ou alias em valor:
+// em `enabled` do corpo do alvo e nos valores de `ide.configs` reprovam por `readBoolean`; nos demais
+// valores lidos (`path`, `format`, `source` e valores da raiz, de `ide` e de `ideSync`) passam, como
+// passam aspas abertas, `? x` como valor e U+0085 ou U+3000 depois do valor (ver
+// `core-config-yaml-valido.test.ts` (`REL-FIX-093`, D-08), que lê o arquivo com um leitor de YAML e
+// declara os limites dele no cabeçalho); YAML 1.1 além do que o `js-yaml` aceita.
+// REL-FIX-095 (D-09), RF78-04 reaberto: alvo ligado em `ideSync.targets` sem chave em `ide.configs`
+// reprova, no arquivo real e nas amostras do teste REL-FIX-095 (alvo novo ligado, `gemini` tirado de
+// `ide.configs` e ligado, `kimi` ligado); o teste (a) só compara alvo com chave nos dois. Passam, por
+// serem estado e não divergência (amostras no mesmo teste): alvo desligado sem chave em `ide.configs`
+// (no recorte, `kimi`), chave em `ide.configs` sem alvo (no recorte, `vscode`, `zed` e
+// `claude-desktop`; também uma chave nova `true`) e `claude-code` desligado nos dois.
+// Custo (reprova por desenho), medido forma a forma com `rejection` sobre o recorte (story
+// REL-FIX-095): chave com aspas simples ou duplas, `? chave`, âncora `&a` ou tag `!!str` ou `!t` antes
+// da chave, ponto no nome e `<<`, em cada um dos seis níveis, com o bloco e a linha na mensagem; BOM
+// ou diretiva `%YAML 1.2` no começo e o arquivo inteiro em fluxo, com o bloco `(raiz)` e a linha; corpo do
+// alvo em fluxo na linha de baixo, com o bloco e a linha; alvo em fluxo na linha do nome, com o bloco
+// e o nome do alvo, sem a linha; `ide`, `ide.configs`, `ideSync` ou `ideSync.targets` lido em fluxo,
+// só o bloco que falta (por exemplo `core-config.yaml sem ide.configs`); U+000D sozinho (amostras do
+// AC4), só o número da linha.
+// As amostras dos testes REL-FIX-085 e REL-FIX-095 partem de um recorte do core-config.yaml embutido
+// aqui (CORE_CONFIG_RECORTE), não do arquivo real; o arquivo real segue lido pelos dois testes da
+// REL-FIX-078, pelo AC5 e pelo teste REL-FIX-095 (os dois leitores o aprovam e `claude-code` está nos
+// dois mapas).
 import assert from 'node:assert/strict'
 import { readFileSync } from 'node:fs'
 import { resolve } from 'node:path'
@@ -237,16 +250,24 @@ function section(start: string, end: string): string {
   return begin < 0 ? '' : CORE_CONFIG_RECORTE.slice(begin, CORE_CONFIG_RECORTE.indexOf(end, begin + start.length))
 }
 
-// Veredito sobre um texto: a primeira reprovação dos dois leitores ou a divergência que o teste (a)
-// acusaria; '' quando o texto passa.
+// REL-FIX-095 (D-09, RF78-04): alvos ligados em `ideSync.targets` sem chave em `ide.configs`; alvo
+// com a chave fica com o teste (a).
+function unpairedEnabled(configs: Map<string, boolean>, targets: Map<string, boolean>): string[] {
+  return [...targets.keys()]
+    .filter((name) => targets.get(name) === true && !configs.has(name))
+    .map((name) => `${name}: ligado em ideSync.targets sem chave em ide.configs`)
+}
+
+// Veredito sobre um texto: a primeira reprovação dos dois leitores, ou a divergência que o teste (a)
+// acusaria e o alvo ligado sem chave que o teste REL-FIX-095 acusaria; '' quando o texto passa.
 function rejection(text: string): string {
   try {
     const configs = ideConfigs(text)
     const targets = ideSyncTargets(text)
-    return [...targets.keys()]
+    const divergent = [...targets.keys()]
       .filter((name) => configs.has(name) && targets.get(name) !== configs.get(name))
       .map((name) => `${name}: ideSync ${targets.get(name)} x ide.configs ${configs.get(name)}`)
-      .join('; ')
+    return [...divergent, ...unpairedEnabled(configs, targets)].join('; ')
   } catch (error) {
     return error instanceof Error ? error.message : String(error)
   }
@@ -366,8 +387,11 @@ test('REL-FIX-085 AC4: raiz, ide e ideSync seguem a mesma regra; linhas partidas
     { id: 'P6', text: variant('    vscode: false\n', '    vscode: false\n    \u{00A0}# x\n'), expect: ['bloco ide.configs:', '\\u{a0}# x'] },
     { id: 'P6b', text: variant(GEMINI_TARGET, `${GEMINI_TARGET}\u{00A0}\n`), expect: ['bloco (raiz):', '\\u{a0}'] },
     { id: 'P7', text: variant(SQUADS, `${SQUADS}\n? ideSync\n: {}`), expect: ['bloco (raiz):', '? ideSync'] },
-    // `S` aqui são os seis caracteres do escape de YAML entre aspas duplas (vira `S`).
+    // `\u0053` aqui são seis caracteres (barra invertida, `u`, `0053`): o escape de YAML entre aspas
+    // duplas da letra S.
     { id: 'P7b', text: variant(SQUADS, `${SQUADS}\n"ide\\u0053ync": {}`), expect: ['bloco (raiz):', '"ide\\u0053ync": {}'] },
+    // TEST-RF85-05 (mutante Q23): reprova só por divergência, `gemini` ligado no `ideSync` e `false` em `ide.configs`.
+    { id: 'DIV gemini ligado só no ideSync', text: variant(GEMINI_TARGET, '    gemini:\n      enabled: true\n'), expect: ['gemini: ideSync true x ide.configs false'] },
   ]
   assert.deepEqual(unrejected(samples), [])
 })
@@ -420,3 +444,33 @@ test('REL-FIX-085 AC5: o core-config.yaml real e as formas legítimas passam com
   })
   assert.deepEqual(problems, [])
 })
+
+// --- REL-FIX-095 (D-09): RF78-04 reaberto. ---------------------------------------------------------
+
+test('REL-FIX-095: alvo ligado em ideSync.targets sem chave em ide.configs reprova; o core-config.yaml real passa', () => {
+  assert.deepEqual(unpairedEnabled(ideConfigs(), ideSyncTargets()), [])
+  const samples: Sample[] = [
+    { id: 'A alvo novo zed2 ligado', text: variant(REDIRECTS, `    zed2:\n      enabled: true\n${REDIRECTS}`), expect: ['zed2: ligado em ideSync.targets sem chave em ide.configs'] },
+    {
+      id: 'B gemini tirado de ide.configs e ligado',
+      text: variant(GEMINI_TARGET, '    gemini:\n      enabled: true\n', variant(GEMINI_CONFIG, '')),
+      expect: ['gemini: ligado em ideSync.targets sem chave em ide.configs'],
+    },
+    { id: 'A2 kimi ligado', text: variant('    kimi:\n      enabled: false\n', '    kimi:\n      enabled: true\n'), expect: ['kimi: ligado em ideSync.targets sem chave em ide.configs'] },
+  ]
+  assert.deepEqual(unrejected(samples), [])
+  // Estado, não divergência: passam.
+  const state: Array<[string, string]> = [
+    ['recorte (kimi desligado sem chave; vscode, zed e claude-desktop sem alvo)', CORE_CONFIG_RECORTE],
+    [
+      'C claude-code desligado nos dois',
+      variant('    claude-code: true\n', '    claude-code: false\n', variant('    claude-code:\n      enabled: true\n', '    claude-code:\n      enabled: false\n')),
+    ],
+    ['D chave zed2: true em ide.configs sem alvo', variant(GEMINI_CONFIG, `${GEMINI_CONFIG}    zed2: true\n`)],
+  ]
+  const flagged = state.flatMap(([id, text]) => {
+    const message = rejection(text)
+    return message === '' ? [] : [`${id}: ${message}`]
+  })
+  assert.deepEqual(flagged, [])
+})
```

### T2. Sustentação de cada frase (amostra por forma; sem frase universal)

| Frase do T1 | Amostra / medida |
|---|---|
| "ver `core-config-yaml-valido.test.ts` (`REL-FIX-093`, D-08), que lê o arquivo com um leitor de YAML e declara os limites dele no cabeçalho" (2 vezes) | texto da linha D-09 vigente; o arquivo da D-08 importa o pacote `yaml` e lista limites em `:15-27` (lido). Não atribui reprovação à D-08 |
| RF78-04 reaberto: "reprova, no arquivo real e nas amostras do teste REL-FIX-095 (alvo novo ligado, `gemini` tirado de `ide.configs` e ligado, `kimi` ligado)" | A, B, A2 no arquivo real 7/8 (Ataque) e no recorte (amostras do teste novo) |
| "o teste (a) só compara alvo com chave nos dois" | código do teste (a) (`shared`), inalterado |
| "Passam … alvo desligado sem chave (no recorte, `kimi`), chave em `ide.configs` sem alvo (no recorte, `vscode`, `zed` e `claude-desktop`; também uma chave nova `true`) e `claude-code` desligado nos dois" | amostras de estado do teste novo (recorte, D, C), `rejection` = `''`; no arquivo real C e D 8/8 |
| Custo: aspas simples ou duplas, `? chave`, `&a`, `!!str` ou `!t` antes da chave, ponto no nome e `<<`, nos seis níveis, com bloco e linha | 48/48 (`probe_cost.py`, níveis raiz, `ide`, `ide.configs`, `ideSync`, `ideSync.targets`, corpo de `codex`) |
| BOM ou `%YAML 1.2` no começo e arquivo inteiro em fluxo: bloco `(raiz)` e linha | `bloco (raiz): fora de "chave: valor" sem aspas: \u{feff}markdownExploder: true`; `…: %YAML 1.2`; `…: {markdownExploder: true, …}` |
| corpo do alvo em fluxo na linha de baixo: bloco e linha | `bloco ideSync.targets.codex: fora de "chave: valor" sem aspas:       {enabled: false, …}` |
| alvo em fluxo na linha do nome: bloco e nome do alvo, sem a linha | `bloco ideSync.targets: alvo codex com valor na linha do nome` |
| `ide`, `ide.configs`, `ideSync`, `ideSync.targets` em fluxo: só o bloco que falta | `sem o bloco ide:` (`ide: {…}` e `ide: {}`), `sem ide.configs`, `sem o bloco ideSync:` (`{…}` e `{}`), `sem ideSync.targets` (`{…}` e `{}`) |
| U+000D sozinho (amostras do AC4): só o número da linha | `U+000D sozinho na linha 28`, `27`, `1`, `36` (recuo de `codex`, fim de `format:`, no lugar de cada U+000A, comentário P5) |
| comentário de `unpairedEnabled` e de `rejection` | código; amostra DIV dá exatamente `gemini: ideSync true x ide.configs false` (só divergência) |
| comentário da P7b: escape da letra S | `js-yaml` 4.3.2 lê `"ideSync": 1` com a chave `ideSync`; `od -c` do T1 mostra `\ u 0 0 5 3` |
| "o arquivo real segue lido pelos dois testes da REL-FIX-078, pelo AC5 e pelo teste REL-FIX-095" | código do T1 |

Forma sem amostra citada no T1: **nenhuma** achada. Formas sem amostra **não citadas** (fora das frases): `%YAML` fora do começo; alvo em fluxo em outros alvos além de `codex`.

### Totais (medidos)

| Medida | Valor |
|---|---|
| guardrail isolado (T1) | 8/8 (era 7/7) |
| guardrail + teste da D-08, isolados | 11/11 |
| `npm test`, `main` `a347f49` | 2552/2552, "Piso de cobertura: OK." |
| `npm test`, `63ff7ef`/`2f3dfee` (main + D-08) | 2555/2555, OK |
| `npm test`, `2f3dfee` + T1 | **2556/2556**, fail 0, "Piso de cobertura: OK." = base do `main` no momento + 1 com a D-08 já mesclada (hoje 2552 + 3 + 1) |
| `npm run lint` / `npm run typecheck` (`2f3dfee` + T1) | exit 0 / exit 0 |
| `git diff --numstat` do guardrail | `71	17` |

### Regra de parada do gate

1. O `@qa` **só devolve** por: (a) frase do T1 falsa como escrita (contraexemplo executado); (b) regressão (teste que passava e falha, ou total abaixo de "base do `main` no momento + 1"); (c) teste afrouxado (amostra ou asserção da base ou do T1 tirada ou enfraquecida); (d) texto diferente do T1 (SHA-256); (e) mutante da tabela (Q23, Q23b, R1, R2, R3, R5, R8, R11) vivo.
2. Cobertura que falta sem frase falsa (forma nova não citada, mutante fora da tabela, custo novo) **não devolve**: vira linha nova do plano (D-13, número a confirmar pelo orquestrador), com o texto-modelo de "Pendências registradas".
3. Máximo de **2 iterações** do `@dev` depois do 1º gate; persistindo item do ponto 1, escala ao orquestrador.
4. O `@qa` pode reamostrar com script próprio; não precisa refazer as 48 + 16 formas do T2.

### Texto proposto da linha D-09 para o plano (uma linha física, 7 barras; o `@qa` completa o trecho entre `<…>`; o plano é do orquestrador)

| D-09 | **Implementada em 2026-12-14, aguardando CI do PR e merge** (story `REL-FIX-095`, GO 9/10 do `@po`, RF78-04 reaberto; gate do `@qa` `<veredito e resumo, a completar pelo @qa>`; só mescla depois da D-08, `REL-FIX-093`). Resíduos do gate da iteração 2 da `REL-FIX-085` (D-07), todos low, só teste: (1) TEST-RF85-06: com as contagens do AC5 movidas para o recorte embutido, o `core-config.yaml` real deixou de reprovar por acaso o RF78-04 (alvo ligado em `ideSync.targets` sem chave em `ide.configs`; medido em cópia: tirar `gemini` de `ide.configs` e ligá-lo no `ideSync` fica 7/7, e o `js-yaml` lê `gemini` ligado, então o `ide-sync` recriaria `.gemini`), forma aceita no gate da `REL-FIX-078` que a iteração 1 pegava pelas contagens; (2) TEST-RF85-05: nenhuma amostra dos testes `REL-FIX-085 AC1` a `AC4` reprova só por divergência e o mutante Q23 (`rejection` ignora divergência) voltou a viver; (3) TEST-RF85-07: o comentário da amostra P7b diz que o escape de seis caracteres é o caractere `S`, e a frase de custo do cabeçalho promete o bloco e a linha também para nível em fluxo e U+000D sozinho, que dão só o bloco ou só a linha; (4) depois da `REL-FIX-093` (D-08) no `main`, o cabeçalho de `ide-config-e-agents-md.test.ts` diz duas vezes "pendência D-08" (`:18` e `:22`); as duas viram "ver `core-config-yaml-valido.test.ts` (`REL-FIX-093`, D-08), que lê o arquivo com um leitor de YAML e declara os limites dele no cabeçalho", e o resto das frases "segue sem ver" fica, porque o guardrail de texto segue sem ver. Contra o `main` não é regressão: o teste (a) da `REL-FIX-078` no `main` já aprova as quatro formas do TEST-RF85-06 (medido pelo `@po` em cópia, 2/2 verdes em cada); o que se perdeu foi um ganho acidental da iteração 1. Conserto proposto: o RF78-04 decidido e registrado na story antes do código (recomendação do `@po` no pós-gate da iteração 2 da `REL-FIX-085`: reabrir, com a regra "alvo ligado em `ideSync.targets` exige a mesma chave `true` em `ide.configs`", verificada no arquivo real, sem mudar os 2 testes da `REL-FIX-078`); uma amostra só de divergência no AC4 (M1 sobre o recorte); o comentário da P7b e a frase de custo do cabeçalho corrigidos. Baixa prioridade | `@po` decidiu o RF78-04 (reaberto); `@dev` `@qa` | D-07, D-08 | 0,1 d | O RF78-04 decidido e registrado na story (reaberto ou mantido aceito, com motivo; se mantido, o cabeçalho diz que a iteração 1 o pegava só pelas contagens); Q23 morre por uma amostra que reprova só por divergência; o comentário da P7b e a frase de custo do cabeçalho corrigidos e conferidos com a execução (nível em fluxo dá só o bloco, U+000D sozinho dá só a linha); se o RF78-04 for reaberto, alvo ligado só no `ideSync` (e `gemini` tirado de `ide.configs` e ligado no `ideSync`) reprova e o `core-config.yaml` de hoje segue verde; os 2 testes da `REL-FIX-078` iguais byte a byte; o cabeçalho do guardrail não diz mais "pendência D-08", aponta `core-config-yaml-valido.test.ts` e não diz "reprovado" para forma que aquele teste declara como limite; decidido: reaberto, o guardrail igual ao T1 da story (sha256 `5f631f95...`); `npm test` base do `main` no momento + 1 com a D-08 já no `main` (medido: 2552 + 3 + 1 = 2556); lint, typecheck e test verdes |

Linha nova: **nenhuma** proposta pelo `@po` (ver Pendências).

### Iteração 2 do texto (T1-it2; retorno do 1º gate do `@qa`, TEST-RF95-01; prevalece sobre T1, T2, Totais e a linha D-09 acima)

Iteração 1 de no máximo 2 do `@dev`. Medido pelo `@po` em cópias `git archive` fora da árvore (`po-d09/impl2` = `21a3f4e` + T1-it2; `web/node_modules` por link só nelas; Node v22.23.5). Scripts: `po-d09/scripts/make_t1it2.py`, `probe_flow.py`, `probe_matrix.py`, `mutants_it2.py`, `probe_cost_it2.py`, `realforms_it2.py`; saídas `po-d09/probe-flow-it2.txt`, `probe-matrix-it2.txt`, `mutants-it2-out.txt`, `probe-cost-it2.txt`, `realforms-it2.txt`, `npm-test-it2.txt`.

**Reprodução do achado (por execução minha, T1 = `7504213`):** as receitas F2 a F5, G1 e G2 do `@qa`, reescritas no meu script (`probe-flow-t1.txt`), dão o mesmo que o gate diz:

| Forma | Mensagem medida (LF e CRLF iguais) |
|---|---|
| F2 `ide: {` … `}` na coluna 0 | `bloco (raiz): fora de "chave: valor" sem aspas: }` |
| F3 `  configs: {` … `  }` | `bloco ide: fora de "chave: valor" sem aspas:   }` |
| F4 `  targets: {` … `  }` | `bloco ideSync: fora de "chave: valor" sem aspas:   }` |
| F5 `ideSync: {` … `}` na coluna 0 | `bloco (raiz): fora de "chave: valor" sem aspas: }` |
| G1 `    codex: {` … `    }` | `bloco ideSync.targets: fora de "chave: valor" sem aspas:     }` |
| G2 `    codex: {` … `      }` | `bloco ideSync.targets: alvo codex com valor na linha do nome` |

As duas frases do T1 eram falsas como escritas para F2 a F5 e G1. **Confirmado.**

**Ataque de novo (antes de fixar):** matriz de 71 formas (`probe_matrix.py`): 5 posições (`ide`, `ide.configs`, `ideSync`, `ideSync.targets`, alvo `codex`) × 4 aberturas (`{`, `[`, `{ # c`, `{` com `{` dentro) × fecho (numa linha; em várias com o fecho mais fundo, no recuo da chave, e cada coluna mais rasa possível), cada uma em LF e em CRLF. **71 de 71** dão a mensagem prevista pela frase nova, nas duas quebras de linha. Formas avulsas (`probe_flow.py`, 35): também `]` de lista em `ide.selected` (com o `]` no recuo da chave: `bloco ide` e `  ]`; com o `]` mais fundo: **passa**, `''`, porque `selected` não é nível lido e nenhuma frase do cabeçalho diz o contrário), `[` numa linha em `ide.configs` (só o bloco que falta), aninhado em várias linhas com `}` interno mais fundo (A3: bloco de cima e a linha do `}` final), corpo do alvo em fluxo em várias linhas (bloco do alvo e a primeira linha), arquivo inteiro em fluxo em várias linhas (bloco `(raiz)` e a linha `{`). A frase de custo do resto (48/48 da grade, BOM, `%YAML 1.2`, U+000D) foi medida de novo sobre o T1-it2: igual. Formas no arquivo real (22, `realforms_it2.py`): mesmos resultados do T1.

**Decisão sobre amostras:** acrescentei 3 amostras (nenhuma asserção ou amostra antiga sai; nomes dos testes iguais): F3 e G1 no `REL-FIX-085 AC4` (sustentam a frase "no recuo da chave" por teste) e "DIV e A2 juntos" no `REL-FIX-095` (fecha QA-RF95-R1: o mutante QA6 morre).

#### Frases antes e depois

- **Antes (T1, falsa para F2 a F5 e G1):** "alvo em fluxo na linha do nome, com o bloco e o nome do alvo, sem a linha; `ide`, `ide.configs`, `ideSync` ou `ideSync.targets` lido em fluxo, só o bloco que falta (por exemplo `core-config.yaml sem ide.configs`)".
- **Depois (T1-it2):** "Coleção em fluxo (`{`, `[`, `{` seguido de comentário ou `{` com outro `{` dentro) depois de `ide:`, `configs:`, `ideSync:`, `targets:` ou do nome do alvo `codex` (71 formas, em LF e em CRLF): numa linha, ou em várias com o fecho (`}` ou `]`) mais fundo que a chave, o nível dá só o bloco que falta (por exemplo `core-config.yaml sem ide.configs`) e o alvo dá o bloco e o nome do alvo, sem a linha; em várias linhas com o fecho no recuo da chave, o bloco de cima e a linha do fecho (amostras F3 e G1 no AC4); com o fecho mais raso que a chave, o bloco do recuo do fecho e a linha."

#### Diff exato contra `7504213` (o `@dev` aplica com `git apply` e confere o SHA-256)

Arquivo resultante: **497 linhas**, **8** `^test(`, **SHA-256 `6ab6038b00d087934441810d6f43dedd7d255eec1a97feb5f12a721f2145219b`**. `git diff --numstat` contra `7504213`: `25	4`; contra `63ff7ef`: **`92	17`**. Conferido: o diff aplicado ao arquivo de `7504213` em cópia dá esse SHA-256.

```diff
--- a/web/tests/unit/guardrails/ide-config-e-agents-md.test.ts
+++ b/web/tests/unit/guardrails/ide-config-e-agents-md.test.ts
@@ -32,10 +32,14 @@
 // REL-FIX-095): chave com aspas simples ou duplas, `? chave`, âncora `&a` ou tag `!!str` ou `!t` antes
 // da chave, ponto no nome e `<<`, em cada um dos seis níveis, com o bloco e a linha na mensagem; BOM
 // ou diretiva `%YAML 1.2` no começo e o arquivo inteiro em fluxo, com o bloco `(raiz)` e a linha; corpo do
-// alvo em fluxo na linha de baixo, com o bloco e a linha; alvo em fluxo na linha do nome, com o bloco
-// e o nome do alvo, sem a linha; `ide`, `ide.configs`, `ideSync` ou `ideSync.targets` lido em fluxo,
-// só o bloco que falta (por exemplo `core-config.yaml sem ide.configs`); U+000D sozinho (amostras do
-// AC4), só o número da linha.
+// alvo em fluxo na linha de baixo, com o bloco e a linha. Coleção em fluxo (`{`, `[`, `{` seguido de
+// comentário ou `{` com outro `{` dentro) depois de `ide:`, `configs:`, `ideSync:`, `targets:` ou do
+// nome do alvo `codex` (71 formas, em LF e em CRLF): numa linha, ou em várias com o fecho (`}` ou `]`)
+// mais fundo que a chave, o nível dá só o bloco que falta (por exemplo `core-config.yaml sem
+// ide.configs`) e o alvo dá o bloco e o nome do alvo, sem a linha; em várias linhas com o fecho no
+// recuo da chave, o bloco de cima e a linha do fecho (amostras F3 e G1 no AC4); com o fecho mais raso
+// que a chave, o bloco do recuo do fecho e a linha. U+000D sozinho (amostras do AC4), só o número da
+// linha.
 // As amostras dos testes REL-FIX-085 e REL-FIX-095 partem de um recorte do core-config.yaml embutido
 // aqui (CORE_CONFIG_RECORTE), não do arquivo real; o arquivo real segue lido pelos dois testes da
 // REL-FIX-078, pelo AC5 e pelo teste REL-FIX-095 (os dois leitores o aprovam e `claude-code` está nos
@@ -392,6 +396,17 @@ test('REL-FIX-085 AC4: raiz, ide e ideSync seguem a mesma regra; linhas partidas
     { id: 'P7b', text: variant(SQUADS, `${SQUADS}\n"ide\\u0053ync": {}`), expect: ['bloco (raiz):', '"ide\\u0053ync": {}'] },
     // TEST-RF85-05 (mutante Q23): reprova só por divergência, `gemini` ligado no `ideSync` e `false` em `ide.configs`.
     { id: 'DIV gemini ligado só no ideSync', text: variant(GEMINI_TARGET, '    gemini:\n      enabled: true\n'), expect: ['gemini: ideSync true x ide.configs false'] },
+    // TEST-RF95-01: nível e alvo em fluxo de várias linhas com o `}` no recuo da chave dão o bloco de cima e a linha do `}`.
+    {
+      id: 'F3 ide.configs em fluxo, } no recuo da chave',
+      text: variant(section('  configs:\n', 'mcp:\n'), '  configs: {\n    vscode: false,\n    claude-code: true\n  }\n'),
+      expect: ['bloco ide: fora de "chave: valor" sem aspas:   }'],
+    },
+    {
+      id: 'G1 alvo codex em fluxo, } no recuo do nome',
+      text: variant('    codex:\n      enabled: false\n      path: .codex/agents\n      format: full-markdown-yaml\n', '    codex: {\n      enabled: false, path: .codex/agents, format: full-markdown-yaml\n    }\n'),
+      expect: ['bloco ideSync.targets: fora de "chave: valor" sem aspas:     }'],
+    },
   ]
   assert.deepEqual(unrejected(samples), [])
 })
@@ -457,6 +472,12 @@ test('REL-FIX-095: alvo ligado em ideSync.targets sem chave em ide.configs repro
       expect: ['gemini: ligado em ideSync.targets sem chave em ide.configs'],
     },
     { id: 'A2 kimi ligado', text: variant('    kimi:\n      enabled: false\n', '    kimi:\n      enabled: true\n'), expect: ['kimi: ligado em ideSync.targets sem chave em ide.configs'] },
+    // QA-RF95-R1: divergência e alvo ligado sem chave juntos; a mensagem traz as duas.
+    {
+      id: 'DIV e A2 juntos',
+      text: variant('    kimi:\n      enabled: false\n', '    kimi:\n      enabled: true\n', variant(GEMINI_TARGET, '    gemini:\n      enabled: true\n')),
+      expect: ['gemini: ideSync true x ide.configs false', 'kimi: ligado em ideSync.targets sem chave em ide.configs'],
+    },
   ]
   assert.deepEqual(unrejected(samples), [])
   // Estado, não divergência: passam.
```

#### Frase → medida que a sustenta (T1-it2; as frases não listadas seguem a tabela T2)

| Frase | Medida |
|---|---|
| coleção em fluxo numa linha: nível só o bloco que falta; alvo o bloco e o nome | matriz: `{`, `[`, `{` aninhado numa linha nas 5 posições (15 formas); `Q18 configs: {}` do AC4 |
| em várias linhas com o fecho mais fundo que a chave: o mesmo | matriz: 4 aberturas × 5 posições (20 formas); G2 |
| em várias linhas com o fecho no recuo da chave: o bloco de cima e a linha do fecho | matriz (20 formas; F2 a F5, G1); amostras F3 e G1 no AC4 |
| com o fecho mais raso que a chave: o bloco do recuo do fecho e a linha | matriz: `ide.configs` e `ideSync.targets` com fecho na coluna 0 (`(raiz)`), `codex` na coluna 2 (`ideSync`) e na 0 (`(raiz)`), 4 aberturas (16 formas) |
| "71 formas, em LF e em CRLF" | `probe-matrix-it2.txt`: "casos 71 iguais ao previsto em LF e CRLF: 71" |
| comentário da amostra "DIV e A2 juntos" | `rejection` dela traz as duas mensagens (amostra verde; QA6 7/8) |

Sem medida e por isso **fora** das frases (vão para a D-13): coleção em fluxo depois do nome de alvo que não seja `codex`; fecho recuado com TAB; `[` seguido de comentário; aninhado em várias linhas além da forma A3.

#### Totais e mutantes (medidos sobre `21a3f4e` + T1-it2)

| Medida | Valor |
|---|---|
| guardrail isolado | 8/8 |
| guardrail + teste da D-08, isolados | 11/11 |
| `npm test` da raiz | **2556/2556**, fail 0, skipped 0, todo 0, "Piso de cobertura: OK." = `63ff7ef` (2555) + 1; base do `main` no momento + 1 com a D-08 já no `main` |
| `npm run lint` / `npm run typecheck` | exit 0 / exit 0 |
| texto dos 2 testes da `REL-FIX-078` | igual ao de `63ff7ef` |
| amostras e asserções de `63ff7ef` e do T1 ausentes | 0 e 0 |
| `pendência D-08` / imports | 0 / só `node:*` |
| caracteres invisíveis (Cf, Zs fora de U+0020, Zl, Zp, CR) | 0 |

Mutantes da tabela, todos mortos: Q23 6/8 (`AC4` e `REL-FIX-095`), Q23b 6/8, R1 6/8, R2 7/8, R3 7/8, R5 7/8, R8 7/8, R11 7/8. **QA6** (`rejection` devolve só a primeira categoria) 7/8 (`REL-FIX-095`, amostra "DIV e A2 juntos"): entra na tabela. R6, R7, R12, R13, S-DIV e a retirada da expectativa de F3 seguem vivos por desenho (afrouxamento, pego pelo SHA-256); R9 equivalente.

**Regra de parada (iteração 2):** a mesma da seção acima, com a tabela de mutantes agora de 9 (os 8 + QA6) e o SHA-256 `6ab6038b...`. Esta é a iteração 1 de 2 do `@dev`; se o re-gate achar item do ponto 1, há mais uma; depois, escala ao orquestrador.

#### Texto proposto da linha D-09 (substitui o de cima e o do gate do `@qa`; uma linha física, 7 barras; o `@qa` completa o trecho entre `<…>`)

| D-09 | **Implementada em 2026-12-14, aguardando CI do PR e merge** (story `REL-FIX-095`, GO 9/10 do `@po`, RF78-04 reaberto; 1º gate do `@qa` FAIL, `docs/qa/gates/REL-FIX-095-guardrail-ide-config-regra-do-rf78-04-amostra-de-divergencia-e-cabecalho-verdadeiro-so-teste.yml`: devolvida por duas frases da frase de custo falsas como escritas (TEST-RF95-01: nível ou alvo em fluxo de várias linhas com o `}` no recuo da chave dá o bloco de cima e a linha do `}`, e o `js-yaml` 4.3.2 e o `yaml` 2.9.0 leem a forma); o resto confere: só o guardrail (+71 -17 contra `63ff7ef`, igual ao T1, sha256 `5f631f95...`) e a story mudam, nada em `.aiox-core/`, `web/src`, `.github/`, `supabase/`; 8 de 8 mutantes da tabela mortos (Q23 vivo na base, 7/7); nenhuma amostra nem asserção antiga tirada; os 2 testes da `REL-FIX-078` iguais; 0 falso positivo não declarado no arquivo real e em 9 edições plausíveis; arquivo isolado 8/8, `npm test` 2556/2556 sobre `63ff7ef` (2555 + 1), "Piso de cobertura: OK.", `lint` 0, `typecheck` 0, `check:migrations` PASS; iteração 2: T1-it2 do `@po` (sha256 `6ab6038b...`, +92 -17 contra `63ff7ef`) qualifica as duas frases pela posição do fecho da coleção em fluxo (71 formas medidas pelo `@po`, em LF e em CRLF) e acrescenta as amostras F3 e G1 no `AC4` e "DIV e A2 juntos" no teste `REL-FIX-095` (QA-RF95-R1 fechado, mutante QA6 morto); re-gate do `@qa` `<veredito e resumo, a completar pelo @qa>`; só mescla depois da D-08, `REL-FIX-093`). Resíduos do gate da iteração 2 da `REL-FIX-085` (D-07), todos low, só teste: (1) TEST-RF85-06: o `core-config.yaml` real deixou de reprovar o RF78-04 (alvo ligado em `ideSync.targets` sem chave em `ide.configs`; tirar `gemini` de `ide.configs` e ligá-lo no `ideSync` ficava verde, e o `js-yaml` lê `gemini` ligado); (2) TEST-RF85-05: o mutante Q23 (`rejection` ignora divergência) vivia; (3) TEST-RF85-07: o comentário da P7b e a frase de custo do cabeçalho prometiam mais que o medido; (4) o cabeçalho dizia "pendência D-08" duas vezes. Conserto: `unpairedEnabled` e teste `REL-FIX-095` (arquivo real e amostras A, B, A2, C, D), amostra DIV no `AC4`, comentário da P7b e frase de custo trocados, as duas menções apontam `core-config-yaml-valido.test.ts`. Custos declarados na story: `ideSync.enabled: false` não impede a reprovação; renomear ou tirar a chave de `claude-code`; `Gemini` com maiúscula. Baixa prioridade | `@po` decidiu o RF78-04 (reaberto); `@dev` `@qa` | D-07, D-08 | 0,1 d | O RF78-04 reaberto e registrado na story; Q23 morre pela amostra DIV; alvo ligado só no `ideSync` (e `gemini` tirado de `ide.configs` e ligado) reprova e o `core-config.yaml` de hoje segue verde; os 2 testes da `REL-FIX-078` iguais byte a byte; o cabeçalho não diz "pendência D-08", aponta `core-config-yaml-valido.test.ts` e não diz "reprovado" para forma que aquele teste declara como limite; cada frase do cabeçalho verdadeira por execução, também para nível e alvo em fluxo de várias linhas; o guardrail igual ao texto fixado pelo `@po` (sha256); `npm test` base do `main` no momento + 1 com a D-08 já no `main`; lint, typecheck e test verdes |

#### Texto da linha D-13 (número confirmado pelo orquestrador; uma linha física, 7 barras)

| D-13 | Resíduos do gate da `REL-FIX-095` (D-09), low, só teste, sem frase falsa: QA-RF95-R1 (mutante QA6, `rejection` que devolve só uma das duas categorias, divergência ou alvo ligado sem chave) fechado na iteração 2 pela amostra "DIV e A2 juntos" (QA6 7/8, medido pelo `@po`; `<conferir no re-gate>`); ficam sem medida e, por isso, fora das frases do cabeçalho: coleção em fluxo depois do nome de alvo que não seja `codex`, fecho de coleção em fluxo recuado com TAB, `[` seguido de comentário e coleção aninhada em várias linhas além da forma A3 da story; o mutante R6 (teste `REL-FIX-095` lendo o recorte em vez do arquivo real) segue vivo por desenho, pego só pelo sha256 do texto fixado. Baixa prioridade | `@dev` `@qa` | D-09 | 0,1 d | Cada forma acima medida e com amostra, ou declarada no cabeçalho com frase verdadeira; R6 morto por teste ou aceito com motivo; lint, typecheck e test verdes |

### Iteração 3 do texto (T1-it3; decisão do orquestrador sobre o TEST-RF95-02, leitura estrita; prevalece sobre T1-it2)

Iteração 2 de 2 do `@dev`; não haverá terceira. **Só comentário muda**: as linhas de código (sem as de comentário) são iguais às de `80a507f` (conferido por script). Medido pelo `@po` em cópias `git archive` fora da árvore (`po-d09/impl3` = `7a8b0e3` + T1-it3; `web/node_modules` por link só nelas; Node v22.23.5). Scripts: `po-d09/scripts/make_t1it3.py`, `domain_check.py`, `probe_header.py`, `probe_matrix.py`, `probe_flow.py`, `probe_cost_it3.py`, `mutants_it3.py`; a sonda do `@qa` (`qa-d09/scripts/probe-it2.ts`) rodada sobre a minha cópia. Saídas: `po-d09/qaprobe-80a507f.jsonl`, `qaprobe-it3.jsonl`, `domain-it3.txt`, `probe-header-it3.txt`, `mutants-it3-out.txt`, `npm-test-it3.txt`.

**Reprodução do achado:** a sonda do `@qa` sobre o arquivo de `80a507f` dá 766 formas, **idênticas** às de `qa-d09/out/probe-it2.jsonl` (comparadas por script), com 220 `ok=false`. Confirmado.

#### Frase de custo da coleção em fluxo, antes e depois

- **Antes (T1-it2):** "Coleção em fluxo (…) depois de `ide:`, `configs:`, `ideSync:`, `targets:` ou do nome do alvo `codex` (71 formas, em LF e em CRLF): numa linha, ou em várias com o fecho (`}` ou `]`) mais fundo que a chave, o nível dá só o bloco que falta (…) e o alvo dá o bloco e o nome do alvo, sem a linha; em várias linhas com o fecho no recuo da chave, o bloco de cima e a linha do fecho (amostras F3 e G1 no AC4); com o fecho mais raso que a chave, o bloco do recuo do fecho e a linha."
- **Depois (T1-it3):** "Coleção em fluxo (`{`, `[`, `{` seguido de comentário ou `{` com outro `{` dentro) depois de `ide:`, `configs:`, `ideSync:`, `targets:` ou do nome do alvo `codex` (334 formas medidas neste domínio, LF e CRLF contados à parte): numa linha, o nível dá só o bloco que falta (por exemplo `core-config.yaml sem ide.configs`) e o alvo dá o bloco e o nome do alvo, sem a linha; em várias linhas com o miolo mais fundo que a chave, dá o mesmo quando o fecho (`}` ou `]`) fica mais fundo que a chave, o bloco de cima e a linha do fecho quando o fecho fica no recuo da chave (amostras F3 e G1 no AC4), e o bloco lido que começa na coluna do fecho e a linha do fecho quando o fecho fica mais raso que a chave numa dessas colunas (coluna 0: `(raiz)`; coluna 2, abaixo do alvo: `ideSync`). Outras posições do miolo ou do fecho (por exemplo o fecho numa coluna sem bloco, como 1 ou 3, ou o miolo no recuo da chave ou mais raso) dão outras mensagens, não descritas aqui (pendência da D-13)."

**Conferência por script** (`domain_check.py`; para cada forma da sonda do `@qa`: está no domínio que a frase declara? a mensagem é a que a frase diz?): **766 formas; 334 no domínio; 334 com a mensagem da frase; 432 fora do domínio** (368 com o miolo no recuo da chave ou mais raso, 64 com o miolo mais fundo e o fecho numa coluna sem bloco). As 220 `ok=false` do `@qa` estão **todas** fora do domínio (0 dentro). A minha matriz de 71 formas (todas no domínio) dá 71 de 71.

#### Releitura do cabeçalho com o mesmo critério (variável livre não dita: qualificada ou sai)

| Frase (T1-it2) | Variável livre | T1-it3 | Medida |
|---|---|---|---|
| "Segue sem ver: YAML inválido em linha mais funda … (chave repetida em `mcp`, linha funda sob um escalar …)" | qual chave, qual escalar | "Segue sem ver (… formas medidas na story REL-FIX-095)" com a lista medida: chave repetida em `mcp` e em `ideSync.validation`; linha funda sob `squadsLocation`, sob o item de `ide.selected` e sob `ideSync.source` | `probe_header.py`: as 5 formas dão `''` (passam), LF e CRLF |
| "âncora ou alias em valor … nos demais valores lidos (`path`, `format`, `source` e valores da raiz, de `ide` e de `ideSync`) passam, como passam aspas abertas, `? x` como valor e U+0085 ou U+3000 depois do valor" | forma da âncora (vizinha `path: &p` com linha funda **reprova**: `bloco ideSync.targets.codex: recuo fora do nível`); quais valores (`ide` não tem valor escalar no recorte) | "Âncora ou alias antes de um valor escalar na mesma linha (`&a x`, `*a`)"; os valores medidos nomeados: `path` e `format` de `codex`, `source` e `enabled` de `ideSync`, `markdownExploder` e `squadsLocation` da raiz; "como passam ali" | 6 valores × 6 formas = 36, todas `''`; `enabled` de `gemini` e `ide.configs.gemini` com `&a false` e `*a`: `… não é true/false: …` (4) |
| "Passam, por serem estado …: alvo desligado sem chave …" | outras regras podem reprovar o mesmo texto | "A regra não acusa, por serem estado … (amostras no mesmo teste, que passam)" | código de `unpairedEnabled` (`=== true`); amostras recorte, C, D |
| custo: "… em cada um dos seis níveis" | posição da linha; qual alvo; valor do `<<` | "numa linha nova no recuo de cada um dos seis níveis (o corpo medido é o do alvo `codex`)", "`<<: {}`" | 48/48 (`probe_cost_it3.py`) |
| custo: "BOM ou diretiva `%YAML 1.2` no começo e o arquivo inteiro em fluxo" | coluna do `{` | "na primeira linha"; "com o `{` na coluna 0 (numa linha ou em várias)" | BOM, `%YAML 1.2`; R1 e R2 (`probe_flow.py`) |
| custo: "corpo do alvo em fluxo na linha de baixo, com o bloco e a linha" | qual alvo, recuo, linhas | "corpo do alvo `codex` … com o `{` no recuo do corpo (numa linha, ou em duas com a segunda no mesmo recuo), com o bloco do alvo e a primeira linha do fluxo" | B1 e B2 |
| "U+000D sozinho (amostras do AC4), só o número da linha" | posição | "U+000D sozinho nas posições das amostras do AC4 (num comentário, no recuo de um alvo, no fim de `format:` e no lugar de cada U+000A)" | amostras P5, P5b, recuo de `codex` e de `gemini`, fim de `format:`, lugar de cada U+000A |
| linhas 10 a 15 (regra da REL-FIX-085: forma da linha, `#`, CRLF/LF, "U+000D sozinho reprova antes, em qualquer ponto") e (a)/(b) da REL-FIX-078 | — | **ficam** | descrevem o código (`directChildren`, `rejectLoneCr` aplicado ao texto inteiro antes da partição, nos dois leitores), não medida; gates da REL-FIX-078 e da REL-FIX-085 |
| as frases da REL-FIX-095 (RF78-04), "pendência D-08" trocada, P7b, recorte | já qualificadas | **ficam** | ver T2 e T1-it2 |

#### Diff exato contra `80a507f` (o `@dev` aplica com `git apply` e confere o SHA-256)

Arquivo resultante: **507 linhas**, **8** `^test(`, **SHA-256 `f5e46c6fd0f14e657aadca7764a0ed2b20296370d7beb0832764f4de512ebadf`**. `git diff --numstat` contra `80a507f`: `31	21`; contra `63ff7ef`: **`104	19`**.

```diff
--- a/web/tests/unit/guardrails/ide-config-e-agents-md.test.ts
+++ b/web/tests/unit/guardrails/ide-config-e-agents-md.test.ts
@@ -13,33 +13,43 @@
 // no nível; o valor termina no `#` precedido de espaço ou TAB. Como o YAML: linhas partidas em
 // U+000D U+000A (CRLF) ou em U+000A (LF); U+000D sozinho reprova antes, em qualquer ponto (o `js-yaml`
 // parte a linha nele, o pacote `yaml` não); recuo só de espaço; linha ignorável só `[ \t]*(#.*)?`.
-// Segue sem ver (limite declarado): YAML inválido em linha mais funda que os níveis lidos e fora de
-// `ide.configs` e `ideSync.targets` (chave repetida em `mcp`, linha funda sob um escalar; o `ide-sync`
-// cai no padrão com tudo ligado; ver `core-config-yaml-valido.test.ts` (`REL-FIX-093`, D-08), que lê
-// o arquivo com um leitor de YAML e declara os limites dele no cabeçalho); âncora ou alias em valor:
-// em `enabled` do corpo do alvo e nos valores de `ide.configs` reprovam por `readBoolean`; nos demais
-// valores lidos (`path`, `format`, `source` e valores da raiz, de `ide` e de `ideSync`) passam, como
-// passam aspas abertas, `? x` como valor e U+0085 ou U+3000 depois do valor (ver
+// Segue sem ver (limite declarado; formas medidas na story REL-FIX-095): YAML inválido em linha mais
+// funda que os níveis lidos e fora de `ide.configs` e `ideSync.targets` (chave repetida em `mcp` e em
+// `ideSync.validation`; linha funda sob `squadsLocation`, sob o item de `ide.selected` e sob
+// `ideSync.source`; o `ide-sync` cai no padrão com tudo ligado; ver `core-config-yaml-valido.test.ts`
+// (`REL-FIX-093`, D-08), que lê o arquivo com um leitor de YAML e declara os limites dele no
+// cabeçalho). Âncora ou alias antes de um valor escalar na mesma linha (`&a x`, `*a`): em `enabled` do
+// corpo do alvo e nos valores de `ide.configs` reprovam por `readBoolean`; em `path` e `format` do
+// alvo `codex`, em `source` e `enabled` de `ideSync` e em `markdownExploder` e `squadsLocation` da
+// raiz passam, como passam ali aspas abertas, `? x` como valor e U+0085 ou U+3000 depois do valor (ver
 // `core-config-yaml-valido.test.ts` (`REL-FIX-093`, D-08), que lê o arquivo com um leitor de YAML e
 // declara os limites dele no cabeçalho); YAML 1.1 além do que o `js-yaml` aceita.
 // REL-FIX-095 (D-09), RF78-04 reaberto: alvo ligado em `ideSync.targets` sem chave em `ide.configs`
 // reprova, no arquivo real e nas amostras do teste REL-FIX-095 (alvo novo ligado, `gemini` tirado de
-// `ide.configs` e ligado, `kimi` ligado); o teste (a) só compara alvo com chave nos dois. Passam, por
-// serem estado e não divergência (amostras no mesmo teste): alvo desligado sem chave em `ide.configs`
+// `ide.configs` e ligado, `kimi` ligado); o teste (a) só compara alvo com chave nos dois. A regra não
+// acusa, por serem estado e não divergência (amostras no mesmo teste, que passam): alvo desligado sem
+// chave em `ide.configs`
 // (no recorte, `kimi`), chave em `ide.configs` sem alvo (no recorte, `vscode`, `zed` e
 // `claude-desktop`; também uma chave nova `true`) e `claude-code` desligado nos dois.
-// Custo (reprova por desenho), medido forma a forma com `rejection` sobre o recorte (story
-// REL-FIX-095): chave com aspas simples ou duplas, `? chave`, âncora `&a` ou tag `!!str` ou `!t` antes
-// da chave, ponto no nome e `<<`, em cada um dos seis níveis, com o bloco e a linha na mensagem; BOM
-// ou diretiva `%YAML 1.2` no começo e o arquivo inteiro em fluxo, com o bloco `(raiz)` e a linha; corpo do
-// alvo em fluxo na linha de baixo, com o bloco e a linha. Coleção em fluxo (`{`, `[`, `{` seguido de
-// comentário ou `{` com outro `{` dentro) depois de `ide:`, `configs:`, `ideSync:`, `targets:` ou do
-// nome do alvo `codex` (71 formas, em LF e em CRLF): numa linha, ou em várias com o fecho (`}` ou `]`)
-// mais fundo que a chave, o nível dá só o bloco que falta (por exemplo `core-config.yaml sem
-// ide.configs`) e o alvo dá o bloco e o nome do alvo, sem a linha; em várias linhas com o fecho no
-// recuo da chave, o bloco de cima e a linha do fecho (amostras F3 e G1 no AC4); com o fecho mais raso
-// que a chave, o bloco do recuo do fecho e a linha. U+000D sozinho (amostras do AC4), só o número da
-// linha.
+// Custo (reprova por desenho), medido com `rejection` sobre o recorte (story REL-FIX-095), uma
+// amostra por forma e nível: chave com aspas simples ou duplas, `? chave`, âncora `&a` ou tag `!!str`
+// ou `!t` antes da chave, ponto no nome e `<<: {}`, numa linha nova no recuo de cada um dos seis níveis
+// (o corpo medido é o do alvo `codex`), com o bloco e a linha na mensagem; BOM ou diretiva `%YAML 1.2`
+// na primeira linha e o arquivo inteiro em fluxo com o `{` na coluna 0 (numa linha ou em várias), com
+// o bloco `(raiz)` e a linha; corpo do alvo `codex` em fluxo na linha de baixo, com o `{` no recuo do
+// corpo (numa linha, ou em duas com a segunda no mesmo recuo), com o bloco do alvo e a primeira linha
+// do fluxo. Coleção em fluxo (`{`, `[`, `{` seguido de comentário ou `{` com outro `{` dentro) depois
+// de `ide:`, `configs:`, `ideSync:`, `targets:` ou do nome do alvo `codex` (334 formas medidas neste
+// domínio, LF e CRLF contados à parte): numa linha, o nível dá só o bloco que falta (por exemplo
+// `core-config.yaml sem ide.configs`) e o alvo dá o bloco e o nome do alvo, sem a linha; em várias
+// linhas com o miolo mais fundo que a chave, dá o mesmo quando o fecho (`}` ou `]`) fica mais fundo
+// que a chave, o bloco de cima e a linha do fecho quando o fecho fica no recuo da chave (amostras F3 e
+// G1 no AC4), e o bloco lido que começa na coluna do fecho e a linha do fecho quando o fecho fica mais
+// raso que a chave numa dessas colunas (coluna 0: `(raiz)`; coluna 2, abaixo do alvo: `ideSync`).
+// Outras posições do miolo ou do fecho (por exemplo o fecho numa coluna sem bloco, como 1 ou 3, ou o
+// miolo no recuo da chave ou mais raso) dão outras mensagens, não descritas aqui (pendência da D-13).
+// U+000D sozinho nas posições das amostras do AC4 (num comentário, no recuo de um alvo, no fim de
+// `format:` e no lugar de cada U+000A), só o número da linha.
 // As amostras dos testes REL-FIX-085 e REL-FIX-095 partem de um recorte do core-config.yaml embutido
 // aqui (CORE_CONFIG_RECORTE), não do arquivo real; o arquivo real segue lido pelos dois testes da
 // REL-FIX-078, pelo AC5 e pelo teste REL-FIX-095 (os dois leitores o aprovam e `claude-code` está nos
```

#### Totais e mutantes (medidos sobre `7a8b0e3` + T1-it3)

| Medida | Valor |
|---|---|
| guardrail isolado | 8/8 |
| guardrail + teste da D-08, isolados | 11/11 |
| `npm test` da raiz | **2556/2556**, fail 0, skipped 0, todo 0, "Piso de cobertura: OK." = `63ff7ef` (2555) + 1; base do `main` no momento + 1 com a D-08 já no `main` |
| `npm run lint` / `npm run typecheck` | exit 0 / exit 0 |
| código sem comentários igual ao de `80a507f` | sim |
| caracteres invisíveis | 0 |

Os 9 mutantes da tabela seguem mortos (rodados de novo, mesmo sendo só comentário): Q23 6/8, Q23b 6/8, R1 6/8, R2 7/8, R3 7/8, R5 7/8, R8 7/8, R11 7/8, QA6 7/8. As sondas de custo (48/48), de fluxo (35), de matriz (71/71) e do cabeçalho (47) dão o mesmo que sobre o T1-it2.

**Regra de parada do próximo re-gate:** a mesma (ponto 1: frase falsa como escrita, regressão, teste afrouxado, texto diferente do T1-it3 pelo SHA-256 `f5e46c6f...`, mutante dos 9 vivo; ponto 2: cobertura que falta sem frase falsa vai para a D-13). Esta é a última iteração do `@dev`: **se o re-gate devolver de novo, escala ao orquestrador, que leva ao dono.**

#### Texto proposto da linha D-09 (substitui os anteriores; uma linha física, 7 barras; o `@qa` completa o trecho entre `<…>`)

| D-09 | **Implementada em 2026-12-14, aguardando CI do PR e merge** (story `REL-FIX-095`, GO 9/10 do `@po`, RF78-04 reaberto; 1º gate do `@qa` FAIL, `docs/qa/gates/REL-FIX-095-guardrail-ide-config-regra-do-rf78-04-amostra-de-divergencia-e-cabecalho-verdadeiro-so-teste.yml`: devolvida por duas frases da frase de custo falsas como escritas (TEST-RF95-01: nível ou alvo em fluxo de várias linhas com o `}` no recuo da chave dá o bloco de cima e a linha do `}`, e o `js-yaml` 4.3.2 e o `yaml` 2.9.0 leem a forma); o resto confere: só o guardrail (+71 -17 contra `63ff7ef`, igual ao T1, sha256 `5f631f95...`) e a story mudam, nada em `.aiox-core/`, `web/src`, `.github/`, `supabase/`; 8 de 8 mutantes da tabela mortos (Q23 vivo na base, 7/7); nenhuma amostra nem asserção antiga tirada; os 2 testes da `REL-FIX-078` iguais; 0 falso positivo não declarado no arquivo real e em 9 edições plausíveis; arquivo isolado 8/8, `npm test` 2556/2556 sobre `63ff7ef` (2555 + 1), "Piso de cobertura: OK.", `lint` 0, `typecheck` 0, `check:migrations` PASS; iteração 2: T1-it2 do `@po` (sha256 `6ab6038b...`, +92 -17 contra `63ff7ef`) qualifica as duas frases pela posição do fecho da coleção em fluxo (71 formas medidas pelo `@po`, em LF e em CRLF) e acrescenta as amostras F3 e G1 no `AC4` e "DIV e A2 juntos" no teste `REL-FIX-095` (QA-RF95-R1 fechado, mutante QA6 morto); re-gate do `@qa` CONCERNS, sem devolução: guardrail igual ao T1-it2 (sha256 `6ab6038b...` conferido; o diff da story aplicado a `7504213` dá o mesmo), só o guardrail e a story mudam; TEST-RF95-01 fechado (F2 a F5, G1 e G2 dão a mensagem da frase nova; 334 de 334 formas do `@qa` no alcance da frase, em LF e em CRLF); 9 de 9 mutantes da tabela mortos (QA6 7/8); nenhuma amostra nem asserção antiga tirada, nomes dos testes e os 2 da `REL-FIX-078` iguais; 0 falso positivo novo no arquivo real; arquivo isolado 8/8, `npm test` 2556/2556 sobre `63ff7ef` (2555 + 1), "Piso de cobertura: OK.", `lint` 0, `typecheck` 0, `check:migrations` PASS; TEST-RF95-02 (low) devolvido por decisão do orquestrador, leitura estrita; iteração 3: T1-it3 do `@po`, só comentário (sha256 `f5e46c6f...`, +104 -19 contra `63ff7ef`), delimita o domínio da frase da coleção em fluxo (miolo mais fundo que a chave; fecho numa linha, mais fundo que a chave, no recuo da chave ou mais raso numa coluna de bloco lido: 334 das 766 formas da sonda do `@qa` estão no domínio e as 334 dão a mensagem da frase; as 220 do achado ficam fora e são declaradas como pendência da D-13) e qualifica as frases de valores e de "segue sem ver" pelas formas medidas; re-gate do `@qa` `<veredito e resumo, a completar pelo @qa>`; só mescla depois da D-08, `REL-FIX-093`). Resíduos do gate da iteração 2 da `REL-FIX-085` (D-07), todos low, só teste: (1) TEST-RF85-06: o `core-config.yaml` real deixou de reprovar o RF78-04 (alvo ligado em `ideSync.targets` sem chave em `ide.configs`; tirar `gemini` de `ide.configs` e ligá-lo no `ideSync` ficava verde, e o `js-yaml` lê `gemini` ligado); (2) TEST-RF85-05: o mutante Q23 (`rejection` ignora divergência) vivia; (3) TEST-RF85-07: o comentário da P7b e a frase de custo do cabeçalho prometiam mais que o medido; (4) o cabeçalho dizia "pendência D-08" duas vezes. Conserto: `unpairedEnabled` e teste `REL-FIX-095` (arquivo real e amostras A, B, A2, C, D), amostra DIV no `AC4`, comentário da P7b e frase de custo trocados, as duas menções apontam `core-config-yaml-valido.test.ts`. Custos declarados na story: `ideSync.enabled: false` não impede a reprovação; renomear ou tirar a chave de `claude-code`; `Gemini` com maiúscula. Baixa prioridade | `@po` decidiu o RF78-04 (reaberto); `@dev` `@qa` | D-07, D-08 | 0,1 d | O RF78-04 reaberto e registrado na story; Q23 morre pela amostra DIV; alvo ligado só no `ideSync` (e `gemini` tirado de `ide.configs` e ligado) reprova e o `core-config.yaml` de hoje segue verde; os 2 testes da `REL-FIX-078` iguais byte a byte; o cabeçalho não diz "pendência D-08", aponta `core-config-yaml-valido.test.ts` e não diz "reprovado" para forma que aquele teste declara como limite; cada frase do cabeçalho verdadeira por execução, também para nível e alvo em fluxo de várias linhas; o guardrail igual ao texto fixado pelo `@po` (sha256); `npm test` base do `main` no momento + 1 com a D-08 já no `main`; lint, typecheck e test verdes |

#### Texto da linha D-13 (número confirmado pelo orquestrador; uma linha física, 7 barras)

| D-13 | Resíduos do gate da `REL-FIX-095` (D-09), low, só teste, sem frase falsa: QA-RF95-R1 (mutante QA6, `rejection` que devolve só uma das duas categorias, divergência ou alvo ligado sem chave) fechado na iteração 2 pela amostra "DIV e A2 juntos" (QA6 7/8, medido pelo `@po` e conferido pelo `@qa` no re-gate); ficam sem medida e, por isso, fora das frases do cabeçalho: coleção em fluxo depois do nome de alvo que não seja `codex`, fecho de coleção em fluxo recuado com TAB, `[` seguido de comentário e coleção aninhada em várias linhas além da forma A3 da story; o mutante R6 (teste `REL-FIX-095` lendo o recorte em vez do arquivo real) segue vivo por desenho, pego só pelo sha256 do texto fixado; TEST-RF95-02 (re-gate do `@qa`, 220 de 766 formas da sonda, todas lidas pelo `js-yaml` 4.3.2 e recusadas pelo `yaml` 2.9.0): coleção em fluxo de várias linhas com o fecho mais raso que a chave numa coluna sem bloco (1 ou 3) dá "recuo fora do nível" do bloco de onde o fecho saiu, e com o miolo no recuo da chave ou mais raso a mensagem segue o miolo ou o bloco que falta, não o fecho; o T1-it3 declara essas posições fora do domínio da frase, sem descrevê-las (432 das 766 formas da sonda fora do domínio: 368 com o miolo no recuo da chave ou mais raso, 64 com o miolo mais fundo e o fecho numa coluna sem bloco; as 220 do achado estão entre elas); também sem medida e fora das frases: âncora, alias, aspas abertas, `? x` como valor e U+0085 ou U+3000 em valores além de `path` e `format` de `codex`, `source` e `enabled` de `ideSync`, `markdownExploder` e `squadsLocation`, e outras formas de "segue sem ver" além das 5 medidas na story. Baixa prioridade | `@dev` `@qa` | D-09 | 0,1 d | Cada forma acima medida e com amostra, ou declarada no cabeçalho com frase verdadeira (para TEST-RF95-02: as mensagens das posições fora do domínio medidas e descritas, ou mantidas declaradas); R6 morto por teste ou aceito com motivo; lint, typecheck e test verdes |

### Iteração 4 do texto (T1-it4; rodada extra autorizada pelo dono no chat em 2026-12-14, fora do limite de 2 iterações, só para o TEST-RF95-03; prevalece sobre T1-it3)

**Só comentário muda**: as linhas de código (sem as de comentário) são iguais às de `80a507f` (conferido por script). Medido pelo `@po` em cópias `git archive` fora da árvore (`po-d09/impl4` = `f77068a` + T1-it4; `web/node_modules` por link só nelas; Node v22.23.5). Scripts: `po-d09/scripts/make_t1it4.py`, `probe_it4.py`, `domain_check.py`, `mutants_it4.py`; as sondas do `@qa` (`qa-d09/scripts/probe-it2.ts` e `probe-it3b.ts`) rodadas sobre a minha cópia. Saídas: `po-d09/probe-it4.txt`, `qaprobe-it4.jsonl`, `qaprobe-it3b-it4.jsonl`, `domain-it4.txt`, `mutants-it4-out.txt`, `npm-test-it4.txt`.

**Reprodução do achado:** a sonda `probe-it3b.ts` do `@qa` sobre a minha cópia dá as 16 linhas **idênticas** às de `qa-d09/out/probe-it3b.jsonl`. Y1 a Y4 (fluxo numa linha na linha de baixo de `configs:`, `ide:`, `targets:` e `ideSync:`) dão o bloco do próprio nível e a linha do fluxo (por exemplo `bloco ide.configs: fora de "chave: valor" sem aspas:     {vscode: false, claude-code: true}`), não "só o bloco que falta". Confirmado.

#### Ataque antes de fixar (`probe_it4.py`, cada forma em LF e em CRLF)

| Dimensão | Formas | Resultado |
|---|---|---|
| (A) o que vem entre a chave e a abertura, na mesma linha: um espaço, dois espaços, TAB, espaço e TAB, âncora `&a`, tag `!t` × as 71 formas do domínio do T1-it3 (5 posições, 4 aberturas, numa linha e em várias com o miolo mais fundo e o fecho mais fundo, no recuo ou numa coluna de bloco) | 426 | 426 com a mensagem da frase |
| (B) fluxo numa linha só na linha de baixo, nada depois dos dois-pontos, `{` ou `[`, em cada recuo de 0 até a chave mais 2 | 46 | com o fluxo mais fundo que a chave (mais 1 ou mais 2): 20 de 20 com o bloco do nível e a linha do fluxo; no recuo da chave ou mais raso (26): outras mensagens (bloco de cima e a linha, `recuo fora do nível` ou `(raiz)`), fora do domínio |
| (C) depois dos dois-pontos: comentário, dois espaços, TAB, âncora `&a`, tag `!t`; fluxo numa linha abaixo, mais 1 e mais 2 | 100 | 100 com a mensagem prevista: comentário, espaços e TAB dão o bloco do nível e a linha; âncora e tag dão o mesmo que com a abertura na linha da chave numa linha (só o bloco que falta; no alvo, o bloco e o nome) |
| sonda de 766 formas do `@qa` (`probe-it2.ts`) | 766 | 334 no domínio, 334 com a mensagem da frase, 432 fora (as mesmas do T1-it3) |
| sonda X1 a X12 e Y1 a Y4 do `@qa` (`probe-it3b.ts`) | 16 | todas dentro do domínio do T1-it4 dão a mensagem da frase (X1 a X12 como antes; Y1 a Y4 na parte nova) |

O domínio do T1-it4 soma **546** formas do `@po` (426 + 20 + 100), cada uma em LF e em CRLF, mais as 334 da sonda do `@qa`.

#### Frase antes e depois

- **Antes (T1-it3):** "Coleção em fluxo (…) depois de `ide:`, `configs:`, `ideSync:`, `targets:` ou do nome do alvo `codex` (334 formas medidas neste domínio, LF e CRLF contados à parte): numa linha, o nível dá só o bloco que falta (…) e o alvo dá o bloco e o nome do alvo, sem a linha; em várias linhas com o miolo mais fundo que a chave, […]. Outras posições do miolo ou do fecho (…) dão outras mensagens, não descritas aqui (pendência da D-13)."
- **Depois (T1-it4):** "Coleção em fluxo (`{`, `[`, `{` seguido de comentário ou `{` com outro `{` dentro) depois de `ide:`, `configs:`, `ideSync:`, `targets:` ou do nome do alvo `codex`, medida na story REL-FIX-095 (546 formas do `@po`, cada uma em LF e em CRLF, e 334 da sonda do `@qa`, LF e CRLF contados à parte). Com a abertura na mesma linha da chave (depois de um espaço, dois espaços, TAB, espaço e TAB, âncora `&a` ou tag `!t`): numa linha, o nível dá só o bloco que falta (por exemplo `core-config.yaml sem ide.configs`) e o alvo dá o bloco e o nome do alvo, sem a linha; em várias linhas com o miolo mais fundo que a chave, dá o mesmo quando o fecho (`}` ou `]`) fica mais fundo que a chave, o bloco de cima e a linha do fecho quando o fecho fica no recuo da chave (amostras F3 e G1 no AC4), e o bloco lido que começa na coluna do fecho e a linha do fecho quando o fecho fica mais raso que a chave numa dessas colunas (coluna 0: `(raiz)`; coluna 2, abaixo do alvo: `ideSync`). Com `{` ou `[` e o fluxo inteiro numa linha só, logo abaixo da chave e mais fundo que ela (recuo da chave mais 1 ou mais 2): se depois dos dois-pontos da chave não há nada, ou há dois espaços, um TAB ou um comentário, o nível dá o próprio bloco e a linha do fluxo (por exemplo `bloco ide.configs:` e a linha) e o alvo dá o bloco do alvo e a linha do fluxo; se há âncora `&a` ou tag `!t`, dá o mesmo que com a abertura na linha da chave, numa linha. Outras posições do miolo, do fecho ou do fluxo na linha de baixo (por exemplo o fecho numa coluna sem bloco, como 1 ou 3, o miolo no recuo da chave ou mais raso, o fluxo da linha de baixo no recuo da chave, mais raso ou em várias linhas) dão outras mensagens, não descritas aqui (pendência da D-13)."

| Parte da frase | Medida |
|---|---|
| separadores na linha da chave | (A) 426/426, 71 por separador |
| numa linha; várias linhas por posição do fecho | (A) e sonda de 766 (334/334 no domínio) |
| fluxo na linha de baixo, mais fundo, nada / dois espaços / TAB / comentário depois dos dois-pontos | (B) 20/20 e (C) 60/60; Y1 a Y4 |
| fluxo na linha de baixo com âncora ou tag na linha da chave | (C) 40/40 |
| "outras posições … pendência da D-13" | (B) 26 fora do domínio; 432 da sonda de 766 fora do domínio; várias linhas na linha de baixo não medidas |

#### Diff exato contra `2206cad` (o `@dev` aplica com `git apply` e confere o SHA-256)

Arquivo resultante: **515 linhas**, **8** `^test(`, **SHA-256 `fed15dd6328f148db509a79b6194fcfc0aab6adcfbffc331ecd761c098ebc81b`**. `git diff --numstat` contra `2206cad`: `13	5`; contra `63ff7ef`: **`112	19`**.

```diff
--- a/web/tests/unit/guardrails/ide-config-e-agents-md.test.ts
+++ b/web/tests/unit/guardrails/ide-config-e-agents-md.test.ts
@@ -39,15 +39,23 @@
 // o bloco `(raiz)` e a linha; corpo do alvo `codex` em fluxo na linha de baixo, com o `{` no recuo do
 // corpo (numa linha, ou em duas com a segunda no mesmo recuo), com o bloco do alvo e a primeira linha
 // do fluxo. Coleção em fluxo (`{`, `[`, `{` seguido de comentário ou `{` com outro `{` dentro) depois
-// de `ide:`, `configs:`, `ideSync:`, `targets:` ou do nome do alvo `codex` (334 formas medidas neste
-// domínio, LF e CRLF contados à parte): numa linha, o nível dá só o bloco que falta (por exemplo
+// de `ide:`, `configs:`, `ideSync:`, `targets:` ou do nome do alvo `codex`, medida na story
+// REL-FIX-095 (546 formas do `@po`, cada uma em LF e em CRLF, e 334 da sonda do `@qa`, LF e CRLF
+// contados à parte). Com a abertura na mesma linha da chave (depois de um espaço, dois espaços, TAB,
+// espaço e TAB, âncora `&a` ou tag `!t`): numa linha, o nível dá só o bloco que falta (por exemplo
 // `core-config.yaml sem ide.configs`) e o alvo dá o bloco e o nome do alvo, sem a linha; em várias
 // linhas com o miolo mais fundo que a chave, dá o mesmo quando o fecho (`}` ou `]`) fica mais fundo
 // que a chave, o bloco de cima e a linha do fecho quando o fecho fica no recuo da chave (amostras F3 e
 // G1 no AC4), e o bloco lido que começa na coluna do fecho e a linha do fecho quando o fecho fica mais
-// raso que a chave numa dessas colunas (coluna 0: `(raiz)`; coluna 2, abaixo do alvo: `ideSync`).
-// Outras posições do miolo ou do fecho (por exemplo o fecho numa coluna sem bloco, como 1 ou 3, ou o
-// miolo no recuo da chave ou mais raso) dão outras mensagens, não descritas aqui (pendência da D-13).
+// raso que a chave numa dessas colunas (coluna 0: `(raiz)`; coluna 2, abaixo do alvo: `ideSync`). Com
+// `{` ou `[` e o fluxo inteiro numa linha só, logo abaixo da chave e mais fundo que ela (recuo da chave
+// mais 1 ou mais 2): se depois dos dois-pontos da chave não há nada, ou há dois espaços, um TAB ou um
+// comentário, o nível dá o próprio bloco e a linha do fluxo (por exemplo `bloco ide.configs:` e a
+// linha) e o alvo dá o bloco do alvo e a linha do fluxo; se há âncora `&a` ou tag `!t`, dá o mesmo que
+// com a abertura na linha da chave, numa linha. Outras posições do miolo, do fecho ou do fluxo na linha
+// de baixo (por exemplo o fecho numa coluna sem bloco, como 1 ou 3, o miolo no recuo da chave ou mais
+// raso, o fluxo da linha de baixo no recuo da chave, mais raso ou em várias linhas) dão outras
+// mensagens, não descritas aqui (pendência da D-13).
 // U+000D sozinho nas posições das amostras do AC4 (num comentário, no recuo de um alvo, no fim de
 // `format:` e no lugar de cada U+000A), só o número da linha.
 // As amostras dos testes REL-FIX-085 e REL-FIX-095 partem de um recorte do core-config.yaml embutido
```

#### Totais (medidos sobre `f77068a` + T1-it4)

| Medida | Valor |
|---|---|
| guardrail isolado | 8/8 |
| guardrail + teste da D-08, isolados | 11/11 |
| `npm test` da raiz | **2556/2556**, fail 0, skipped 0, todo 0, "Piso de cobertura: OK." = `63ff7ef` (2555) + 1 |
| `npm run lint` / `npm run typecheck` | exit 0 / exit 0 |
| código sem comentário igual ao de `80a507f` | sim (script) |
| caracteres invisíveis | 0 |

Os 9 mutantes da tabela seguem mortos (rodados de novo): Q23 6/8, Q23b 6/8, R1 6/8, R2 7/8, R3 7/8, R5 7/8, R8 7/8, R11 7/8, QA6 7/8.

**Regra de parada:** a mesma, com o SHA-256 `fed15dd6...`. Rodada extra única; se o re-gate devolver, volta ao orquestrador e ao dono.

#### Texto proposto da linha D-09 (substitui os anteriores; uma linha física, 7 barras; o `@qa` completa o trecho entre `<…>`)

| D-09 | **Implementada em 2026-12-14, aguardando CI do PR e merge** (story `REL-FIX-095`, GO 9/10 do `@po`, RF78-04 reaberto; 1º gate do `@qa` FAIL, `docs/qa/gates/REL-FIX-095-guardrail-ide-config-regra-do-rf78-04-amostra-de-divergencia-e-cabecalho-verdadeiro-so-teste.yml`: devolvida por duas frases da frase de custo falsas como escritas (TEST-RF95-01: nível ou alvo em fluxo de várias linhas com o `}` no recuo da chave dá o bloco de cima e a linha do `}`, e o `js-yaml` 4.3.2 e o `yaml` 2.9.0 leem a forma); o resto confere: só o guardrail (+71 -17 contra `63ff7ef`, igual ao T1, sha256 `5f631f95...`) e a story mudam, nada em `.aiox-core/`, `web/src`, `.github/`, `supabase/`; 8 de 8 mutantes da tabela mortos (Q23 vivo na base, 7/7); nenhuma amostra nem asserção antiga tirada; os 2 testes da `REL-FIX-078` iguais; 0 falso positivo não declarado no arquivo real e em 9 edições plausíveis; arquivo isolado 8/8, `npm test` 2556/2556 sobre `63ff7ef` (2555 + 1), "Piso de cobertura: OK.", `lint` 0, `typecheck` 0, `check:migrations` PASS; iteração 2: T1-it2 do `@po` (sha256 `6ab6038b...`, +92 -17 contra `63ff7ef`) qualifica as duas frases pela posição do fecho da coleção em fluxo (71 formas medidas pelo `@po`, em LF e em CRLF) e acrescenta as amostras F3 e G1 no `AC4` e "DIV e A2 juntos" no teste `REL-FIX-095` (QA-RF95-R1 fechado, mutante QA6 morto); re-gate do `@qa` CONCERNS, sem devolução: guardrail igual ao T1-it2 (sha256 `6ab6038b...` conferido; o diff da story aplicado a `7504213` dá o mesmo), só o guardrail e a story mudam; TEST-RF95-01 fechado (F2 a F5, G1 e G2 dão a mensagem da frase nova; 334 de 334 formas do `@qa` no alcance da frase, em LF e em CRLF); 9 de 9 mutantes da tabela mortos (QA6 7/8); nenhuma amostra nem asserção antiga tirada, nomes dos testes e os 2 da `REL-FIX-078` iguais; 0 falso positivo novo no arquivo real; arquivo isolado 8/8, `npm test` 2556/2556 sobre `63ff7ef` (2555 + 1), "Piso de cobertura: OK.", `lint` 0, `typecheck` 0, `check:migrations` PASS; TEST-RF95-02 (low) devolvido por decisão do orquestrador, leitura estrita; iteração 3: T1-it3 do `@po`, só comentário (sha256 `f5e46c6f...`, +104 -19 contra `63ff7ef`), delimita o domínio da frase da coleção em fluxo (miolo mais fundo que a chave; fecho numa linha, mais fundo que a chave, no recuo da chave ou mais raso numa coluna de bloco lido: 334 das 766 formas da sonda do `@qa` estão no domínio e as 334 dão a mensagem da frase; as 220 do achado ficam fora e são declaradas como pendência da D-13) e qualifica as frases de valores e de "segue sem ver" pelas formas medidas; re-gate do `@qa` FAIL na leitura estrita, sem iteração do `@dev`, levado ao dono: guardrail igual ao T1-it3 (sha256 `f5e46c6f...` conferido; o diff da story aplicado a `80a507f` dá o mesmo; código sem comentários igual ao de `80a507f`), só o guardrail e a story mudam; a frase da coleção em fluxo é verdadeira no domínio das 766 formas da sonda do `@qa` (334 dentro, 334 com a mensagem dita; 432 fora) e em 12 formas de fronteira; as frases requalificadas conferem (336 formas da sonda do cabeçalho do `@qa`); TEST-RF95-03: coleção em fluxo numa linha na linha de baixo de `ide:`, `configs:`, `ideSync:` ou `targets:` (por exemplo `configs:` e, abaixo, `{vscode: false, claude-code: true}`), que o `js-yaml` 4.3.2 e o `yaml` 2.9.0 leem, dá o bloco do nível e a linha do fluxo, não só o bloco que falta, e a frase não diz que o `{` fica na linha da chave; 9 de 9 mutantes da tabela mortos; arquivo isolado 8/8, `npm test` 2556/2556 sobre `63ff7ef` (2555 + 1), "Piso de cobertura: OK.", `lint` 0, `typecheck` 0, `check:migrations` PASS; rodada extra autorizada pelo dono no chat (2026-12-14), só para o TEST-RF95-03: T1-it4 do `@po`, só comentário (sha256 `fed15dd6...`, +112 -19 contra `63ff7ef`; código sem comentário igual ao de `80a507f`), põe a abertura do fluxo na linha da chave (6 separadores medidos) e descreve o fluxo numa linha na linha de baixo, mais fundo que a chave (Y1 a Y4 dão o que a frase diz; 546 formas do `@po` em LF e em CRLF e 334 da sonda do `@qa` conferem no domínio), declarando o resto na D-13; re-gate do `@qa` `<veredito e resumo, a completar pelo @qa>`; só mescla depois da D-08, `REL-FIX-093`). Resíduos do gate da iteração 2 da `REL-FIX-085` (D-07), todos low, só teste: (1) TEST-RF85-06: o `core-config.yaml` real deixou de reprovar o RF78-04 (alvo ligado em `ideSync.targets` sem chave em `ide.configs`; tirar `gemini` de `ide.configs` e ligá-lo no `ideSync` ficava verde, e o `js-yaml` lê `gemini` ligado); (2) TEST-RF85-05: o mutante Q23 (`rejection` ignora divergência) vivia; (3) TEST-RF85-07: o comentário da P7b e a frase de custo do cabeçalho prometiam mais que o medido; (4) o cabeçalho dizia "pendência D-08" duas vezes. Conserto: `unpairedEnabled` e teste `REL-FIX-095` (arquivo real e amostras A, B, A2, C, D), amostra DIV no `AC4`, comentário da P7b e frase de custo trocados, as duas menções apontam `core-config-yaml-valido.test.ts`. Custos declarados na story: `ideSync.enabled: false` não impede a reprovação; renomear ou tirar a chave de `claude-code`; `Gemini` com maiúscula. Baixa prioridade | `@po` decidiu o RF78-04 (reaberto); `@dev` `@qa` | D-07, D-08 | 0,1 d | O RF78-04 reaberto e registrado na story; Q23 morre pela amostra DIV; alvo ligado só no `ideSync` (e `gemini` tirado de `ide.configs` e ligado) reprova e o `core-config.yaml` de hoje segue verde; os 2 testes da `REL-FIX-078` iguais byte a byte; o cabeçalho não diz "pendência D-08", aponta `core-config-yaml-valido.test.ts` e não diz "reprovado" para forma que aquele teste declara como limite; cada frase do cabeçalho verdadeira por execução, também para nível e alvo em fluxo de várias linhas; o guardrail igual ao texto fixado pelo `@po` (sha256); `npm test` base do `main` no momento + 1 com a D-08 já no `main`; lint, typecheck e test verdes |

#### Texto da linha D-13 (número confirmado pelo orquestrador; uma linha física, 7 barras)

| D-13 | Resíduos do gate da `REL-FIX-095` (D-09), low, só teste, sem frase falsa (TEST-RF95-03 corrigido na rodada extra autorizada pelo dono, T1-it4): QA-RF95-R1 (mutante QA6, `rejection` que devolve só uma das duas categorias, divergência ou alvo ligado sem chave) fechado na iteração 2 pela amostra "DIV e A2 juntos" (QA6 7/8, medido pelo `@po` e conferido pelo `@qa` no re-gate); ficam sem medida e, por isso, fora das frases do cabeçalho: coleção em fluxo depois do nome de alvo que não seja `codex`, fecho de coleção em fluxo recuado com TAB, `[` seguido de comentário e coleção aninhada em várias linhas além da forma A3 da story; o mutante R6 (teste `REL-FIX-095` lendo o recorte em vez do arquivo real) segue vivo por desenho, pego só pelo sha256 do texto fixado; TEST-RF95-02 (re-gate do `@qa`, 220 de 766 formas da sonda, todas lidas pelo `js-yaml` 4.3.2 e recusadas pelo `yaml` 2.9.0): coleção em fluxo de várias linhas com o fecho mais raso que a chave numa coluna sem bloco (1 ou 3) dá "recuo fora do nível" do bloco de onde o fecho saiu, e com o miolo no recuo da chave ou mais raso a mensagem segue o miolo ou o bloco que falta, não o fecho; o T1-it3 declara essas posições fora do domínio da frase, sem descrevê-las (432 das 766 formas da sonda fora do domínio: 368 com o miolo no recuo da chave ou mais raso, 64 com o miolo mais fundo e o fecho numa coluna sem bloco; as 220 do achado estão entre elas); também sem medida e fora das frases: âncora, alias, aspas abertas, `? x` como valor e U+0085 ou U+3000 em valores além de `path` e `format` de `codex`, `source` e `enabled` de `ideSync`, `markdownExploder` e `squadsLocation`, e outras formas de "segue sem ver" além das 5 medidas na story.; TEST-RF95-03 (re-gate final do `@qa`): corrigido no T1-it4 (fluxo numa linha na linha de baixo, mais fundo que a chave, descrito com medida); ficam declarados fora do domínio da frase, sem descrição: fluxo na linha de baixo no recuo da chave ou mais raso (26 formas medidas pelo `@po`, mensagens variadas), fluxo em várias linhas começando na linha de baixo (não medido) e o que vem entre a chave e a abertura além dos 6 separadores medidos (por exemplo a tag `!!map`, só na sonda X4 do `@qa`). Baixa prioridade | `@dev` `@qa` | D-09 | 0,1 d | Cada forma acima medida e com amostra, ou declarada no cabeçalho com frase verdadeira (para TEST-RF95-02: as mensagens das posições fora do domínio medidas e descritas, ou mantidas declaradas); R6 morto por teste ou aceito com motivo; lint, typecheck e test verdes |

## Decisões do `@po` (prevalecem sobre o Desenho)

**D1. RF78-04: reaberto.** Motivo: (i) a linha D-09 vigente traz a recomendação de reabrir e o critério "alvo ligado só no `ideSync` (e `gemini` tirado de `ide.configs` e ligado no `ideSync`) reprova e o `core-config.yaml` de hoje segue verde"; (ii) a forma B tem dano (o `js-yaml` 4.3.2 lê `gemini` ligado, medido por mim no arquivo real editado: "ligados no ideSync: claude-code,gemini"); (iii) custo medido baixo: 0 falso positivo no arquivo real e nas edições plausíveis E1 a E8 e E11 a E13; reprova só o que liga um alvo sem a chave (A, B, A2, E15) ou E9/E10/E14 (custos declarados abaixo); (iv) os 2 testes da `REL-FIX-078` ficam iguais (regra num teste novo, AC9). Os ACs da saída "mantido aceito" foram retirados.

**D2. Forma da regra.** `unpairedEnabled(configs, targets)` com `targets.get(name) === true && !configs.has(name)`; chave presente com `false` segue sendo divergência do teste (a) (partição: divergência ou sem chave, nunca as duas). Teste novo no fim do arquivo, com o arquivo real, as amostras A, B, A2 e as de estado (recorte, C, D). A amostra DIV fica no `AC4`, como a linha pede.

**D3. Frase de custo:** enumeração com amostra (48 formas × níveis e 16 formas avulsas, medidas por `po-d09/scripts/probe_cost.py`); o `@qa` **não precisa** refazer a enumeração inteira; basta reamostrar (a regra de parada diz quando devolve).

**D4. Custos aceitos e declarados aqui (sem frase no cabeçalho; nenhuma frase do T1 os nega):** E9 (`ideSync.enabled: false` com B ainda reprova: a regra não lê `ideSync.enabled`, como o teste (a)); E10 e E14 (renomear ou tirar a chave de `claude-code`) reprovam também pelo teste (a) e pelo `AC5`; E15 (`Gemini: true` e alvo `gemini`) reprova: a chave é comparada com maiúsculas e minúsculas, como o `js-yaml` lê.

`[AUTO-DECISION]` RF78-04 reaberto em vez de aceito → motivo: dano medido (B), custo medido baixo, e a linha vigente recomenda reabrir.
`[AUTO-DECISION]` Regra em teste novo, não no teste (a) → motivo: o critério exige os 2 testes da `REL-FIX-078` iguais byte a byte.
`[AUTO-DECISION]` Sem linha D-13 → motivo: o ataque não achou frase falsa nem forma citada sem amostra no T1; os custos D4 estão declarados aqui.

## Validação do `@po` (10 pontos)

| # | Ponto | Resultado |
|---|---|---|
| 1 | Título claro e objetivo | OK (longo, mas diz a saída) |
| 2 | Descrição completa | OK (linguagem simples e código, cada resíduo reproduzido) |
| 3 | ACs testáveis | **Corrigido pelo `@po`**: ACs condicionais trocados pelos da saída "reaberto"; AC9 dizia `:138-159` iguais, o que o cabeçalho maior torna falso por número de linha; trocado por igualdade de texto |
| 4 | Escopo (dentro e fora) | OK |
| 5 | Dependências | OK; ordem de merge reforçada (D-08 antes) |
| 6 | Estimativa | Parcial: 0,1 d da linha, palpite, não medido |
| 7 | Valor | OK |
| 8 | Riscos | OK; falsos positivos agora amostrados (Ataque) |
| 9 | Pronto quando | OK (AC13, T1 com SHA-256, regra de parada) |
| 10 | Alinhamento com a linha D-09 vigente | OK; divergência plano × gate registrada; mutante R3 do `@sm` "não medido" agora medido |

**Nota: 9/10. GO.** Status Draft → Ready.

## Ataque do `@po` (cópias `git archive` fora da árvore em `po-d09/`: `base` = `2f3dfee`, `main` = `a347f49`, `impl` = `2f3dfee` + T1; `web/node_modules` por link só nas cópias; Node v22.23.5, `js-yaml` 4.3.2, `yaml` 2.9.0)

**Formas no `core-config.yaml` real** (`po-d09/scripts/realforms.py`, saída `po-d09/realforms-out.txt`; T1 isolado, teste da D-08 isolado, leitura do `js-yaml`):

| Forma | T1 | D-08 | `js-yaml`: ligados no `ideSync` |
|---|---|---|---|
| arquivo real | 8/8 | 3/3 | claude-code |
| A `zed2` ligado só no `ideSync` | 7/8 (`REL-FIX-095`) | 3/3 | claude-code,zed2 |
| B `gemini` tirado de `ide.configs` e ligado | 7/8 (`REL-FIX-095`) | 3/3 | claude-code,gemini |
| A2 `kimi` ligado, sem chave | 7/8 (`REL-FIX-095`) | 3/3 | claude-code,kimi |
| C `claude-code` desligado nos dois | 8/8 | 3/3 | (nenhum) |
| D `zed2: true` em `ide.configs` sem alvo | 8/8 | 3/3 | claude-code |
| M1 `gemini` ligado só no `ideSync`, `false` em `ide.configs` | 7/8 (`REL-FIX-078 AC7 (a)`) | 3/3 | claude-code,gemini |
| E1 `codex` ligado nos dois | 8/8 | 3/3 | claude-code,codex |
| E2 `gemini` ligado nos dois | 8/8 | 3/3 | claude-code,gemini |
| E3 alvo novo `zed` desligado | 8/8 | 3/3 | claude-code |
| E4 alvo `kimi` removido | 8/8 | 3/3 | claude-code |
| E5 `codex` tirado de `ide.configs` (alvo desligado) | 8/8 | 3/3 | claude-code |
| E6 `kimi: false` em `ide.configs` | 8/8 | 3/3 | claude-code |
| E7 `kimi: true` em `ide.configs` e `kimi` ligado | 8/8 | 3/3 | claude-code,kimi |
| E8 comentário e linha em branco entre alvos | 8/8 | 3/3 | claude-code |
| E9 `ideSync.enabled: false` com B | 7/8 (`REL-FIX-095`) | 3/3 | claude-code,gemini |
| E10 alvo `claude-code` renomeado `claude` | 5/8 (`(a)`, `AC5`, `REL-FIX-095`) | 3/3 | claude |
| E11 arquivo inteiro em CRLF | 8/8 | 3/3 | claude-code |
| E12 `gemini` em `ide.selected` | 8/8 | 3/3 | claude-code |
| E13 `path` de `claude-code` trocado | 8/8 | 3/3 | claude-code |
| E14 chave `claude-code` tirada de `ide.configs` | 5/8 (`(a)`, `AC5`, `REL-FIX-095`) | 3/3 | claude-code |
| E15 `Gemini: true` em `ide.configs`, alvo `gemini` ligado | 7/8 (`REL-FIX-095`) | 3/3 | claude-code,gemini |

Achados: nenhum falso positivo nas edições que ligam um alvo **com** a chave (E1, E2, E7); E9, E10, E14 e E15 são custos declarados em D4. Nenhuma frase do T1 fica falsa com eles.

**Frases do cabeçalho atacadas:** a frase de custo do `@sm` citava "chave com aspas" e "tag" sem dizer quais; medi também aspas simples e tag local `!t` (48/48 com bloco e linha, além das 36 do `@sm`) e fixei o texto com elas. A frase "diretiva `%YAML`" virou "`%YAML 1.2` no começo" (só essa posição tem amostra). O comentário do `@sm` "o `js-yaml` 4.3.2 lê as chaves `squadsLocation` e `ideSync`" da P7b **não** foi para o T1: medi só `"ideSync": 1` isolado (chave `ideSync`); o texto inteiro da P7b repete `ideSync` e não foi lido pelo `js-yaml`. A frase do `@sm` "a iteração 1 o pegava só pelas contagens" não entra (saída aceita descartada).

## Pendências registradas

- **D-13:** proposta na iteração 2 (texto em "Iteração 2 do texto (T1-it2)"); o texto abaixo era o modelo da iteração 1. Se o `@qa` achar forma citada no T1 sem amostra, ou cobertura que falta sem frase falsa, o texto-modelo é: "| D-13 | Resíduos do gate da `REL-FIX-095` (D-09): `<formas, uma por item, com o comando que as mede>`. Baixa prioridade | `@dev` `@qa` | D-09 | 0,1 d | `<cada item com amostra ou declarado no cabeçalho>`; lint, typecheck e test verdes |" (número D-13 a confirmar pelo orquestrador; D-12 é da sobra da D-08).
- **D-12** (do gate da D-08): formas que o `js-yaml` recusa e os dois testes aprovam (`!!binary`, `!!merge` em escalar, `0b11` + `3`). Segue como está.
- Custos D4 (E9, E10, E14, E15): aceitos, declarados nesta story.

## Não conferido (registro do `@sm`)

- **Nenhum arquivo foi alterado na árvore de código**; tudo na cópia. O protótipo não é a implementação.
- **O `ide-sync` e a `loadConfig` não foram executados**; só li o `core-config.yaml` editado com o `js-yaml` 4.3.2 de `web/node_modules`. O dano "recria `.gemini`" vem da medida da D-08 (MIS), não de execução minha.
- **A versão do `js-yaml` que o `ide-sync` carrega** em instalação própria do `.aiox-core` (`^4.3.0`): não conferida.
- **`npm test` com as mudanças**: o total (2555 na base `63ff7ef`) foi medido; o do protótipo só no arquivo (8/8), não na suíte. `lint` e `typecheck` **não** rodados (nada foi implementado).
- **Falsos positivos da regra** além do arquivo real e das 4 formas A, B, C e D: não amostrados.
- A sonda de custo usa `rejection` sobre o recorte: não repeti cada forma sobre o arquivo real nem com CRLF.
- **CI, Node 22.18.0, CodeRabbit** (CLI só no WSL do dono), E2E: não executados.
- A estimativa de 0,1 d é a da linha, não medida.

## Não conferido (registro do `@po`)

- O `ide-sync` e a `loadConfig` não foram executados; o dano de B é inferido da leitura do `js-yaml` (como no gate da `REL-FIX-085`).
- Q23 sobre a base (7/7 vivo): número do `@sm`, não refeito; refeito só sobre o T1 (morre).
- CI, Node 22.18.0 e CodeRabbit (CLI só no WSL do dono): não executados.
- `npm test` sobre o `main` mais o T1 sem a D-08: não rodado (a ordem de merge impede esse estado).
- Diagnóstico SYNAPSE e `checklist-runner` anexados à missão: não executados (fora da validação).

## Invariantes respeitados

Conferidos contra `.claude/CLAUDE.md`: (1) **migrations append-only**: nenhuma tocada; (2) **tenancy**: sem dado clínico, rota nem banco; (3) **service role**: não usada; (4) **cron**: não tocado; (5) **calculadoras não homologadas**: não tocadas; (6) **produção**: sem runbook nem produção; nenhum push (branch local); (7) **sem PII**: o arquivo lido é configuração de ferramenta, as amostras são texto sintético e nenhum nome, e-mail, path de storage ou conteúdo clínico entra na story ou na mensagem dos testes.

## File List

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts` | igual ao T1-it4 (sha256 `fed15dd6...`; só comentário sobre o T1-it3); T1-it3 (sha256 `f5e46c6f...`; só comentário sobre o T1-it2); T1-it2 (sha256 `6ab6038b...`; amostras F3 e G1 no `AC4` e "DIV e A2 juntos" no `REL-FIX-095`, frases de fluxo qualificadas pelo fecho; antes, T1: `unpairedEnabled`, `rejection`, amostra DIV no `AC4`, teste `REL-FIX-095`, comentário da P7b, cabeçalho) |
| `docs/stories/REL-FIX-095.guardrail-ide-config-regra-do-rf78-04-amostra-de-divergencia-e-cabecalho-verdadeiro-so-teste.md` | esta story (Status, caixas, File List, Dev Agent Record, Change Log) |

File List real (`@dev`, `git diff --numstat 97b611e..7504213`): só o guardrail, `71	17`. A story entra no commit seguinte.

Iteração 2 (`@dev`, `git diff --numstat`): contra `7504213`, só o guardrail com `25	4` (commit `80a507f`); contra `63ff7ef`, o guardrail com `92	17`. A story entra no commit seguinte.

Iteração 3 (`@dev`, `git diff --numstat`): contra `80a507f`, só o guardrail com `31	21` (commit `2206cad`); contra `63ff7ef`, o guardrail com `104	19`. A story entra no commit seguinte.

Iteração 4 (`@dev`, rodada extra autorizada pelo dono, `git diff --numstat`): contra `2206cad`, só o guardrail com `13	5` (commit `6884287`); contra `63ff7ef`, o guardrail com `112	19`. A story entra no commit seguinte.

Nada em `.aiox-core/`, `.claude/CLAUDE.md`, `web/src`, `.github/`, `supabase/`, `web/package.json` nem lockfile.

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Objetivo e valor claros (problema em linguagem simples e no código, `arquivo:linha` conferido em `63ff7ef`) | OK |
| Relação com o plano e dependências (D-07, D-08; texto vigente do gate, divergência com o plano registrada) | OK |
| Arquivos a mudar identificados (um teste e a story); sem variável de ambiente, API, workflow nem dependência | OK |
| Cada AC rastreia a subitem da linha D-09 vigente ou a achado `TEST-RF85-05/06/07` | OK |
| Autocontida: reprodução dos quatro resíduos com comando, receitas e números | OK |
| Casos de borda: C e D (estado), mutante `=== true`, mutante "só `false`", nível em fluxo, U+000D sozinho | OK |
| Teste: vermelho antes (Q23 vivo, A e B 7/7), verde depois (prototipado), mutantes com medida ou "não medido" | OK |
| Sem invenção (Art. IV): números só de comandos que rodei ou de arquivo citado; textos finais e regra de parada deixados ao `@po` | OK |
| Restrições do dono: nada em `.aiox-core/`, `.claude/CLAUDE.md`, `web/src`, `.github/`, `supabase/` (AC10) | OK |
| CodeRabbit | N/A (CLI só no WSL do dono) |
| Pendências | D1 do `@po`; textos exatos e regra de parada do `@po`; estimativa não medida; `lint` e `typecheck` não rodados |

`[AUTO-DECISION]` Seguir o texto da linha D-09 do gate da D-08 (e não o do plano) → motivo: o gate diz que o texto dele substitui o do plano na integração; a story depende da D-08 de qualquer modo (o cabeçalho aponta o arquivo dela).
`[AUTO-DECISION]` Não decidir o RF78-04 → motivo: a linha manda o `@po` decidir; a story mede as duas saídas e escreve ACs condicionais.
`[AUTO-DECISION]` Não fixar o texto final dos comentários → motivo: a lição do projeto (frases só do que foi medido) pede o `@po` fixando texto e regra de parada; deixei só uma proposta marcada como tal.
`[AUTO-DECISION]` Não abrir linha D-13 → motivo: nenhum resíduo conhecido além do já declarado (D-12); deixei o texto-modelo e o número ao orquestrador.

## Dev Agent Record

**Agente:** `@dev` (Dex). **Árvore:** worktree `wt-d09`, branch `local/d09`, cabeça de partida `97b611e` (base `local/d08` em `63ff7ef`). Sem rebase, sem push. Node v22.23.5 (`node -v`).

**Como o T1 foi aplicado:** o bloco ```diff da seção T1 foi extraído da story por `awk` (sem redigitar) e comparado com `po-d09/t1.diff`: `cmp` igual (122 linhas, sha256 do diff `f70d617c…` nos dois). `git apply --check` e `git apply` no worktree. Arquivo resultante: sha256 `5f631f95024f1a7873737d3ad05b4812733881b61845625cd06d9ae69fa66cf2` (igual ao T1), 476 linhas, 8 `^test(`, `git diff --numstat` `71	17`, `grep -c "pendência D-08"` = 0, `od -c` do comentário da P7b mostra `\   u   0   0   5   3`. Story e material do `@po` não divergem.

**Medidas (só de saída de comando; scripts e saídas em `/tmp/claude-0/s/033409223554/scratchpad/dev-d09/`):**

| Medida | Base | Resultado |
|---|---|---|
| Guardrail isolado | cópia `git archive` de `97b611e` (guardrail = base `7ce68c…`) | 7/7 |
| Vermelho Q23 (`rejection` devolve `''` quando os leitores não lançam) | idem | 7/7 (vivo) |
| Vermelho A, B, A2 no `core-config.yaml` real | idem | 7/7 cada (passam); controle M1 6/7 (`REL-FIX-078 AC7 (a)`) |
| Guardrail isolado | cópia de `97b611e` + T1 | 8/8 |
| Guardrail + teste da D-08 isolados | idem | 11/11 |
| A, B, A2 no arquivo real | idem | 7/8 cada, cai só `REL-FIX-095` |
| C, D no arquivo real | idem | 8/8; M1 7/8 (`REL-FIX-078 AC7 (a)`) |
| Mutantes Q23 / Q23b / R1 / R2 / R3 / R5 / R8 / R11 | idem | 7/8 (`AC4`) / 6/8 (`AC3`, `REL-FIX-095`) / 6/8 (`AC3`, `REL-FIX-095`) / 7/8 / 7/8 / 7/8 / 7/8 / 7/8 (`REL-FIX-095`): todos mortos, iguais à tabela |
| AC9: texto dos 2 testes da `REL-FIX-078` | base × T1 | igual, 1121 caracteres; agora em `:151` e `:163` |
| AC10: linhas de amostra ou asserção da base ausentes no T1 | base × T1 | 0 |
| AC12: `Cf`, `Zs` fora de U+0020, `Zl`, `Zp`, CR | guardrail e story | 0 e 0 |
| `npm test` da raiz | worktree `97b611e` + T1 (link temporário `web/node_modules`) | `tests 2556`, `pass 2556`, `fail 0`, "Piso de cobertura: OK.", exit 0 |
| `npm run lint` / `npm run typecheck` / `npm run check:migrations` | idem | exit 0 / exit 0 / exit 0 ("Migration integrity PASS: 45 active file(s)") |

O link `web/node_modules` foi removido antes do commit (`git status --short` mostrou só o guardrail).

**Commits:** `7504213` (guardrail igual ao T1) e o commit desta story, ambos com `[D-09]`.

**Não conferido pelo `@dev`:** CI, Node 22.18.0, CodeRabbit (CLI só no WSL do dono) e E2E não executados; `ide-sync` e `loadConfig` não executados; mutantes fora da tabela (R6, R7, R9, R12, R13, S-DIV) não refeitos; `npm test` sobre o `main` com a D-08 mesclada não rodado (a D-08 ainda não está no `main`); diagnóstico SYNAPSE e `checklist-runner` anexados à missão não executados (fora do escopo da story).

`[AUTO-DECISION]` Q23 na base: forma do mutante → `rejection` passa a devolver `''` depois de chamar os dois leitores (mantém os erros deles) (motivo: é a descrição da story, "devolve `''` quando os leitores não lançam").

### Iteração 2 (`@dev`, iteração 1 de 2, T1-it2)

**Partida:** cabeça `665bbb2`, guardrail igual ao de `7504213` (sha256 `5f631f95...`). O bloco ```diff da subseção "Diff exato contra `7504213`" foi extraído da story por `awk` e comparado com `po-d09/t1it2.diff`: `cmp` igual (52 linhas). Story e material do `@po` não divergem. `git apply --check` e `git apply` no worktree; commit `80a507f`.

| Medida | Base | Resultado |
|---|---|---|
| SHA-256 do guardrail | worktree depois do `git apply` | `6ab6038b00d087934441810d6f43dedd7d255eec1a97feb5f12a721f2145219b` (igual ao T1-it2); 497 linhas; 8 `^test(`; `pendência D-08` 0 |
| `git diff --numstat` | contra `7504213` / contra `63ff7ef` | `25	4` / `92	17` |
| Guardrail isolado / + teste da D-08 | cópia `git archive` de `665bbb2` + T1-it2 | 8/8 / 11/11 |
| A, B, A2 no arquivo real | idem | 7/8 cada (`REL-FIX-095`); C e D 8/8; M1 7/8 (`REL-FIX-078 AC7 (a)`) |
| Mutantes Q23 / Q23b / R1 / R2 / R3 / R5 / R8 / R11 / QA6 | idem | 6/8 (`AC4`, `REL-FIX-095`) / 6/8 / 6/8 / 7/8 / 7/8 / 7/8 / 7/8 / 7/8 / 7/8 (`REL-FIX-095`): os 9 mortos, iguais à tabela do T1-it2 |
| Texto dos 2 testes da `REL-FIX-078` | `63ff7ef` × T1-it2 | igual, 1121 caracteres (agora `:155` e `:167`) |
| Linhas de amostra ou asserção ausentes | base × T1-it2 e T1 × T1-it2 | 0 e 0 |
| Invisíveis (guardrail) | T1-it2 | 0 |
| `npm test` da raiz | worktree `665bbb2` + T1-it2, link temporário `web/node_modules` | `tests 2556`, `pass 2556`, `fail 0`, `skipped 0`, `todo 0`, "Piso de cobertura: OK.", exit 0 |
| `npm run lint` / `typecheck` / `check:migrations` | idem | exit 0 / exit 0 / exit 0 (PASS, 45 arquivos) |

Link removido antes do commit. QA6 medido com a forma de `po-d09/scripts/mutants_it2.py` (`rejection` devolve `divergent` se houver, senão `unpairedEnabled`). Scripts e saídas: `/tmp/claude-0/s/033409223554/scratchpad/dev-d09/` (`scripts/green_it2.py`, `green-it2-out.txt`, `npm-test-it2.txt`). Não conferido: a matriz de 71 formas e as 35 avulsas do `@po` (não refeitas), CI, Node 22.18.0, CodeRabbit, E2E.

### Iteração 3 (`@dev`, iteração 2 de 2, T1-it3)

**Partida:** cabeça `59ea2dc`, guardrail igual ao de `80a507f` (sha256 `6ab6038b...`). O bloco ```diff da subseção "Diff exato contra `80a507f`" foi extraído da story por `awk` e comparado com `po-d09/t1it3.diff`: `cmp` igual (67 linhas). Story e material do `@po` não divergem. `git apply --check` e `git apply` no worktree; commit `2206cad`.

| Medida | Base | Resultado |
|---|---|---|
| SHA-256 do guardrail | worktree depois do `git apply` | `f5e46c6fd0f14e657aadca7764a0ed2b20296370d7beb0832764f4de512ebadf` (igual ao T1-it3); 507 linhas; 8 `^test(` |
| `git diff --numstat` | contra `80a507f` / contra `63ff7ef` | `31	21` / `104	19` |
| Código sem as linhas de comentário (linhas que não começam por `//` depois do recuo) | `80a507f` × T1-it3, por script | iguais (414 e 414 linhas) |
| Guardrail isolado | worktree `59ea2dc` + T1-it3 | 8/8 |
| `npm test` da raiz | idem, link temporário `web/node_modules` | `tests 2556`, `pass 2556`, `fail 0`, `skipped 0`, `todo 0`, "Piso de cobertura: OK.", exit 0 |
| `npm run lint` / `npm run typecheck` | idem | exit 0 / exit 0 |

Link removido antes do commit. Como só o comentário muda (código igual, conferido acima), os mutantes não foram refeitos nesta iteração; também não refiz a sonda de 766 formas nem as do `@po`. `check:migrations`, CI, Node 22.18.0, CodeRabbit e E2E não executados nesta iteração.

### Iteração 4 (`@dev`, rodada extra autorizada pelo dono, T1-it4)

**Partida:** cabeça `78727ae`, guardrail igual ao de `2206cad` (sha256 `f5e46c6f...`). O bloco ```diff da subseção "Diff exato contra `2206cad`" foi extraído da story por `awk` e comparado com `po-d09/t1it4.diff`: `cmp` igual (31 linhas). Story e material do `@po` não divergem. `git apply --check` e `git apply` no worktree; commit `6884287`.

| Medida | Base | Resultado |
|---|---|---|
| SHA-256 do guardrail | worktree depois do `git apply` | `fed15dd6328f148db509a79b6194fcfc0aab6adcfbffc331ecd761c098ebc81b` (igual ao T1-it4); 515 linhas; 8 `^test(` |
| `git diff --numstat` | contra `2206cad` / contra `63ff7ef` | `13	5` / `112	19` |
| Código sem as linhas de comentário (linhas que não começam por `//` depois do recuo) | `80a507f` × T1-it4, por script | iguais (414 e 414 linhas) |
| Guardrail isolado | worktree `78727ae` + T1-it4 | 8/8 |
| `npm test` da raiz | idem, link temporário `web/node_modules` | `tests 2556`, `pass 2556`, `fail 0`, `skipped 0`, `todo 0`, "Piso de cobertura: OK.", exit 0 |
| `npm run lint` / `npm run typecheck` | idem | exit 0 / exit 0 |

Link removido antes do commit. Só o comentário muda (código igual ao de `80a507f`), por isso não refiz os mutantes; também não refiz as sondas do `@po` e do `@qa` (Y1 a Y4, 546 e 334 formas). `check:migrations`, CI, Node 22.18.0, CodeRabbit e E2E não executados nesta iteração.

## QA Results

### Review Date: 2026-12-14

### Reviewed By: Quinn (`@qa`)

**Decisão: FAIL (devolvido pela regra de parada, item 1 (a), frase falsa como escrita).** Base `63ff7ef`, cabeça `3e1a5f5`. Cópias `git archive` fora da árvore em `/tmp/claude-0/s/033409223554/scratchpad/qa-d09/` (`web/node_modules` por link só nelas), Node v22.23.5, `js-yaml` 4.3.2, `yaml` 2.9.0.

**Achado que devolve (TEST-RF95-01, medium, texto do T1):** duas frases da frase de custo são falsas como escritas.

- "`ide`, `ide.configs`, `ideSync` ou `ideSync.targets` lido em fluxo, só o bloco que falta": em várias linhas com o `}` final no recuo da chave, a mensagem traz o bloco de cima e a linha do `}`. Exemplos: `ide.configs` dá `bloco ide: fora de "chave: valor" sem aspas:   }` e `ide` dá `bloco (raiz): …: }`. Com o `}` mais fundo, sai só o bloco que falta.
- "alvo em fluxo na linha do nome, com o bloco e o nome do alvo, sem a linha": `codex: {` … `}` no recuo do nome dá `bloco ideSync.targets: …:     }`, sem o nome do alvo e com a linha.
- O `js-yaml` 4.3.2 e o `yaml` 2.9.0 leem as duas formas. No arquivo real, `ide.configs` assim passa no teste da D-08 (3/3).
- Comando: o `reproduce` do gate (sonda `scripts/probe-tail.ts` e `probe-tail2.ts`, formas F2 a F5 e G1).
- Conserto: T1-it2 do `@po` com as duas frases qualificadas pela posição do `}`, medido contra F2 a F5, G1 e G2. O `@dev` aplica.

**O que confere (execução do `@qa`):**

- Diff: só o guardrail (`71 17`) e a story (`547 0`). O T1 extraído da story e aplicado à base dá o sha256 `5f631f95…cf2`, igual ao da cabeça.
- Nada mudou em `.aiox-core/`, `web/src`, `.github/`, `supabase/`. Sem `skip`, `todo` nem `only`.
- Os 2 testes da `REL-FIX-078` têm texto igual (1121 caracteres). Nenhuma amostra nem asserção da base sumiu.
- Isolado: 8/8 (base 7/7). Com o teste da D-08: 11/11 (base 10/10).
- `npm test`: 2556/2556 na cabeça e 2555/2555 na base, "Piso de cobertura: OK." nas duas.
- `lint` 0, `typecheck` 0, `check:migrations` PASS (45).
- Mutantes da tabela: Q23, Q23b, R1, R2, R3, R5, R8 e R11, 8 de 8 mortos com receitas minhas. R2 dá 6/8 com a minha receita (a tabela diz 7/8). Q23 está vivo na base (7/7).
- Frases do RF78-04, de estado, P7b, `unpairedEnabled`, `rejection`, "pendência D-08" trocada e AC8: verdadeiras.
- Custos D4 conferem no arquivo real: E9 7/8, E10 5/8, E14 5/8, E15 7/8.
- Falso positivo não declarado: nenhum no arquivo real nem em 9 edições plausíveis minhas.

**Sobra sem frase falsa (não devolve):** QA-RF95-R1 (low). O mutante QA6 fica vivo porque nenhuma amostra tem divergência e alvo sem chave juntos. Proposta: `linha_d_13` no gate.

`[AUTO-DECISION]` Status mantido em InReview → motivo: a missão autoriza só QA Results e Change Log (precedente do gate da `REL-FIX-093`). O `@dev` põe InProgress ao retomar.

**Não conferido:** CI, Node 22.18.0, `npm test` sobre o `main`, `ide-sync`/`loadConfig`, CodeRabbit, diagnóstico SYNAPSE e `checklist-runner`.

### Gate Status (1º gate)

Gate: FAIL → docs/qa/gates/REL-FIX-095-guardrail-ide-config-regra-do-rf78-04-amostra-de-divergencia-e-cabecalho-verdadeiro-so-teste.yml (substituído pelo re-gate abaixo)

### Re-gate da iteração 2 — Review Date: 2026-12-14 — Reviewed By: Quinn (`@qa`)

**Decisão: CONCERNS, sem devolução.** Cabeça `5aa2a0c`, base `63ff7ef`. Rodei tudo em cópias `git archive` em `/tmp/claude-0/s/033409223554/scratchpad/qa-d09/`, com o link `web/node_modules` só nas cópias.

- **Texto igual ao T1-it2:** o diff da story aplicado sobre `7504213` dá o sha256 `6ab6038b…219b`, igual ao da cabeça. Numstat do guardrail: `92 17` contra `63ff7ef` e `25 4` contra `7504213`. Fora isso, só a story mudou.
- **Nada afrouxado:** sem `skip`, `todo` ou `only`. Nomes dos testes iguais; os 2 testes da `REL-FIX-078` com o mesmo texto (agora em `:155` e `:167`). Nenhuma amostra nem asserção antiga sumiu.
- **TEST-RF95-01 fechado:** F2 a F5, G1 e G2 dão a mensagem da frase nova. Minha sonda tem 766 formas (5 chaves, 4 aberturas, miolo em 4 recuos, fecho em cada coluna, LF e CRLF). No alcance da frase, 334 de 334 conferem, e LF e CRLF dão a mesma mensagem.
- **QA-RF95-R1 fechado:** QA6 dá 7/8.
- **Mutantes:** os 9 da tabela morrem (Q23 6/8, Q23b 6/8, R1 6/8, R2 6/8, R3 7/8, R5 7/8, R8 7/8, R11 7/8, QA6 7/8).
- **Arquivo real:** os resultados são iguais aos do 1º gate. Não há falso positivo novo.
- **Números:** arquivo isolado 8/8; com o teste da D-08, 11/11. `npm test` 2556/2556 (`63ff7ef` 2555 + 1), "Piso de cobertura: OK.". `lint` 0, `typecheck` 0, `check:migrations` PASS (45).

**Sobra TEST-RF95-02 (low, D-13).** 220 das 766 formas não seguem a frase do fecho. Todas são lidas pelo `js-yaml` 4.3.2 e recusadas pelo `yaml` 2.9.0. São duas classes:

1. Fecho mais raso que a chave numa coluna sem bloco (1 ou 3). Exemplo: `configs` com `}` na coluna 1 dá `bloco ide: recuo fora do nível:  }`.
2. Miolo no recuo da chave ou mais raso.

`[AUTO-DECISION]` Não tratei TEST-RF95-02 como frase falsa → motivo: a frase fala do fecho e não do miolo, e "o bloco do recuo do fecho" supõe um bloco naquela coluna. As formas são recusadas pelo `yaml`, e o orquestrador mandou forma fora da enumeração para a D-13. Numa leitura estrita, "mais raso que a chave" inclui a coluna 1. Se o orquestrador ler assim, é o item (a) e a iteração 2 de 2 do `@dev`.

`[AUTO-DECISION]` Status não alterado pelo `@qa` (segue InReview), como no 1º gate.

**Não conferido:** CI, Node 22.18.0, `npm test` sobre o `main`, a matriz de 71 formas do `@po` (substituída pela minha), `ide-sync`, CodeRabbit.

### Gate Status (re-gate da iteração 2)

Gate: CONCERNS → docs/qa/gates/REL-FIX-095-guardrail-ide-config-regra-do-rf78-04-amostra-de-divergencia-e-cabecalho-verdadeiro-so-teste.yml (substituído pelo re-gate final abaixo; TEST-RF95-02 devolvido pelo orquestrador, leitura estrita)

### Re-gate final da iteração 3 — Review Date: 2026-12-14 — Reviewed By: Quinn (`@qa`)

**Decisão: FAIL na leitura estrita (regra de parada 1 (a)).** Não há iteração do `@dev`; o caso vai ao dono. Cabeça `5af3754`, base `63ff7ef`. Rodei em cópias `git archive` em `/tmp/claude-0/s/033409223554/scratchpad/qa-d09/`, com o link `web/node_modules` só nas cópias. As sondas são minhas; não usei os scripts do `@po`.

**Frase falsa (TEST-RF95-03, low, blocking pela regra):**

- **Frase:** "Coleção em fluxo (…) depois de `ide:`, `configs:`, `ideSync:`, `targets:` ou do nome do alvo `codex` (…): numa linha, o nível dá só o bloco que falta". Ela não diz que o `{` fica na linha da chave.
- **Forma Y1:** `  configs:` e, na linha de baixo, `    {vscode: false, claude-code: true}`.
- **Mensagem:** `bloco ide.configs: fora de "chave: valor" sem aspas:     {…}`, não `core-config.yaml sem ide.configs`.
- **Outras formas:** Y2 (`ide:`), Y3 (`targets:`) e Y4 (`ideSync:`) se comportam igual.
- **Leitores:** o `js-yaml` 4.3.2 e o `yaml` 2.9.0 leem as quatro. No arquivo real, Y1 dá 5/8 no guardrail e 3/3 no teste da D-08.
- **Comando:** o `reproduce` do gate (`scripts/probe-it3b.ts`).
- **Contra-argumento:** o cabeçalho trata à parte o "corpo do alvo `codex` em fluxo na linha de baixo", o que sugere que "depois de" quer dizer na mesma linha. O dono decide entre duas saídas: qualificar só o comentário ("na mesma linha da chave") ou aceitar e registrar na D-13.

**O que confere:**

- **Texto e escopo:** o sha256 `f5e46c6f…badf` confere, e o diff da story aplicado a `80a507f` dá o mesmo. O código sem comentários é igual ao de `80a507f`. Numstat do guardrail: `31 21` contra `80a507f` e `104 19` contra `63ff7ef`. Só o guardrail e a story mudaram.
- **Frase da coleção em fluxo:** no domínio declarado, 334 de 334 dão a mensagem dita, e 432 ficam fora. As 12 formas de fronteira também conferem.
- **Frases requalificadas:** as 336 formas da sonda do cabeçalho conferem: "segue sem ver" 10, valores 96 + 12, custo das chaves 192, BOM/`%YAML`/fluxo 16, corpo de `codex` 6, U+000D 4.
- **Mutantes:** os 9 morrem.
- **Números:** arquivo isolado 8/8; com o teste da D-08, 11/11. `npm test` 2556/2556, "Piso de cobertura: OK.". `lint` 0, `typecheck` 0, `check:migrations` PASS.
- **Achados anteriores:** TEST-RF95-02 fechado (as formas ficam fora do domínio que a frase declara). TEST-RF95-01 e QA-RF95-R1 seguem fechados.

`[AUTO-DECISION]` Status não alterado pelo `@qa` (segue InReview), como nos gates anteriores.

**Não conferido:** CI, Node 22.18.0, `npm test` sobre o `main`, os scripts do `@po`, `ide-sync`, CodeRabbit.

### Gate Status (re-gate da iteração 3)

Gate: FAIL → docs/qa/gates/REL-FIX-095-guardrail-ide-config-regra-do-rf78-04-amostra-de-divergencia-e-cabecalho-verdadeiro-so-teste.yml (substituído pelo re-gate da rodada extra abaixo)

### Re-gate da rodada extra (T1-it4) — Review Date: 2026-12-14 — Reviewed By: Quinn (`@qa`)

**Decisão: PASS.** Cabeça `08ab231`, base `63ff7ef`. Rodei em cópia `git archive` em `/tmp/claude-0/s/033409223554/scratchpad/qa-d09/head4`, com o link `web/node_modules` só na cópia. As sondas são minhas; não usei os scripts do `@po`.

- **Texto e escopo:** o sha256 `fed15dd6…c81b` confere, e o diff da story aplicado a `2206cad` dá o mesmo. O código sem comentários é igual ao de `80a507f`. Numstat do guardrail: `39 21` contra `80a507f` e `112 19` contra `63ff7ef`. Só o guardrail e a story mudaram.
- **TEST-RF95-03 fechado:** Y1 a Y4 dão o bloco do nível e a linha do fluxo, como a frase nova diz.
- **Frase da coleção em fluxo, dentro do domínio que declara (LF e CRLF contados à parte):**
  - abertura na linha da chave, com os 6 separadores: 1092 de 1092;
  - fluxo numa linha na linha de baixo, recuo + 1 e + 2, com 6 variações depois dos dois-pontos e 5 fluxos: 600 de 600;
  - formas vizinhas (linhas antigas abaixo do fluxo; comentário entre a chave e o fluxo): 400 de 400;
  - sonda de 766: 334 de 334 no domínio.
- **Demais frases:** 336 de 336.
- **Mutantes:** os 9 morrem.
- **Números:** arquivo isolado 8/8; com o teste da D-08, 11/11. `npm test` 2556/2556 (`63ff7ef` 2555 + 1), "Piso de cobertura: OK.". `lint` 0, `typecheck` 0, `check:migrations` PASS.
- **Execução do `npm test` descartada:** a primeira rodou ao mesmo tempo que outra minha na mesma cópia, e a saída se misturou ("FALHOU" no piso). A execução válida é a segunda, rodada sozinha.

**Observações fora do domínio (não contam, pela regra do orquestrador):**

1. `configs:# c` não é comentário de YAML; o `js-yaml` lança.
2. "dão outras mensagens", lido literalmente, não vale para algumas formas declaradas fora, que dão uma mensagem já descrita. A redação já estava no T1-it3.

`[AUTO-DECISION]` Status não alterado pelo `@qa` (segue InReview), como nos gates anteriores.

**Não conferido:** as 546 formas do `@po`, CI, Node 22.18.0, `npm test` sobre o `main`, `ide-sync`, CodeRabbit.

### Gate Status

Gate: PASS → docs/qa/gates/REL-FIX-095-guardrail-ide-config-regra-do-rf78-04-amostra-de-divergencia-e-cabecalho-verdadeiro-so-teste.yml

## Change Log

| Data | Mudança |
|---|---|
| 2026-12-14 | Draft redigido pelo `@sm` sobre `63ff7ef` (`local/d09`). |
| 2026-12-14 | Validada pelo `@po`: GO 9/10, Status Draft → Ready. D1: RF78-04 reaberto. ACs da saída "reaberto"; AC9 por texto (números de linha mudam); T1 (diff, SHA-256 `5f631f95...`), T2, mutantes medidos, ataque no arquivo real (22 formas), regra de parada, texto da linha D-09, ordem de merge depois da D-08. |
| 2026-12-14 | Implementada pelo `@dev`: T1 aplicado por `git apply` (sha256 `5f631f95...` conferido), commit `7504213`; medidas no Dev Agent Record; Status Ready → InReview. |
| 2026-12-14 | QA Gate FAIL (`@qa`, iteração 1): devolvida por TEST-RF95-01 (duas frases da frase de custo falsas para fluxo de várias linhas com `}` no recuo da chave); o resto confere (sha256 do T1, 8/8 mutantes, 2556/2556, lint, typecheck, check:migrations). Status não alterado pelo `@qa` (ver QA Results). |
| 2026-12-14 | `@po`, retorno do 1º gate (TEST-RF95-01): T1-it2 fixado (subseção "Iteração 2 do texto (T1-it2)": as duas frases de custo qualificadas pela posição do fecho, 71 formas medidas em LF e CRLF; amostras F3, G1 e "DIV e A2 juntos"; sha256 `6ab6038b...`, +92 -17 contra `63ff7ef`; 2556/2556; 9 mutantes mortos com QA6); textos das linhas D-09 e D-13. Status InReview → InProgress (iteração 1 de 2 do `@dev`). |
| 2026-12-14 | `@dev`, iteração 1 de 2: T1-it2 aplicado por `git apply` (sha256 `6ab6038b...` conferido), commit `80a507f`; numstat `25 4` contra `7504213` e `92 17` contra `63ff7ef`; 8/8; 9 mutantes mortos; 2556/2556 "Piso de cobertura: OK."; lint e typecheck 0. Status InProgress → InReview. |
| 2026-12-14 | Re-gate do `@qa` (iteração 2): CONCERNS, sem devolução; TEST-RF95-01 e QA-RF95-R1 fechados (sha256 `6ab6038b...`, 9/9 mutantes, 334/334 formas no alcance, 2556/2556, lint, typecheck, check:migrations); TEST-RF95-02 low para a D-13. Status não alterado pelo `@qa`. |
| 2026-12-14 | `@po`, por **decisão do orquestrador** sobre o TEST-RF95-02 do re-gate (leitura estrita da frase): T1-it3 fixado (subseção "Iteração 3 do texto (T1-it3)"), só comentário; domínio da frase da coleção em fluxo delimitado e conferido por script sobre as 766 formas do `@qa` (334 no domínio, 334 com a mensagem da frase, 432 fora e declaradas); frases de valores, "segue sem ver" e custo qualificadas pelas formas medidas; sha256 `f5e46c6f...`, +104 -19 contra `63ff7ef`; 8/8, 2556/2556 com piso; 9 mutantes mortos; textos das linhas D-09 e D-13. Status InReview → InProgress (iteração 2 de 2 do `@dev`, a última; nova devolução escala ao orquestrador e ao dono). |
| 2026-12-14 | `@dev`, iteração 2 de 2: T1-it3 aplicado por `git apply` (sha256 `f5e46c6f...` conferido), commit `2206cad`; numstat `31 21` contra `80a507f` e `104 19` contra `63ff7ef`; código sem comentário igual ao de `80a507f`; 8/8; 2556/2556 "Piso de cobertura: OK."; lint e typecheck 0. Status InProgress → InReview. |
| 2026-12-14 | Re-gate final do `@qa` (iteração 3): FAIL na leitura estrita por TEST-RF95-03 (coleção em fluxo na linha de baixo de `ide:`, `configs:`, `ideSync:` ou `targets:` dá o bloco do nível e a linha, e a frase não fixa o `{` na linha da chave); o resto confere (sha256 `f5e46c6f...`, 334/334 no domínio, 336 formas do cabeçalho, 9/9 mutantes, 2556/2556, lint, typecheck, check:migrations); TEST-RF95-02 fechado. Sem iteração do `@dev`: escala ao orquestrador e ao dono. Status não alterado pelo `@qa`. |
| 2026-12-14 | `@po`, rodada extra **autorizada pelo dono no chat** (fora do limite de 2 iterações), só para o TEST-RF95-03: T1-it4 fixado (subseção "Iteração 4 do texto (T1-it4)"), só comentário; abertura do fluxo na linha da chave (6 separadores) e fluxo numa linha na linha de baixo, mais fundo que a chave, descrito; 546 formas do `@po` e as sondas do `@qa` (766 e X/Y) conferidas no domínio; sha256 `fed15dd6...`, +112 -19 contra `63ff7ef`; 8/8, 2556/2556 com piso, lint e typecheck 0; 9 mutantes mortos; textos das linhas D-09 e D-13. Status InReview → InProgress. |
| 2026-12-14 | `@dev`, rodada extra autorizada pelo dono: T1-it4 aplicado por `git apply` (sha256 `fed15dd6...` conferido), commit `6884287`; numstat `13 5` contra `2206cad` e `112 19` contra `63ff7ef`; código sem comentário igual ao de `80a507f`; 8/8; 2556/2556 "Piso de cobertura: OK."; lint e typecheck 0. Status InProgress → InReview. |
| 2026-12-14 | Re-gate do `@qa` da rodada extra (T1-it4): PASS; TEST-RF95-03 fechado (Y1 a Y4 dão o que a frase nova diz; 2092 formas do `@qa` no domínio novo, mais 334 de antes, todas certas); sha256 `fed15dd6...`, só comentário; 9/9 mutantes; 2556/2556 com piso; lint, typecheck, check:migrations. Status não alterado pelo `@qa`. |
| 2026-12-15 | Orquestrador: Status InReview → Done. PR #168 mesclado (`e7fb80d`, squash); CI do PR run `49429097170` (cabeça `12e5f4b`), tentativa 1: 11 jobs success e 1 skipped, 2677 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; CI do `main`, run `49430361204` (`e7fb80d`), tentativa 1, 11 jobs success e 1 skipped, 2677 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, sem repetição; deployment de Production `8553260058` success. Sobras do gate na linha D-13 do plano. |
