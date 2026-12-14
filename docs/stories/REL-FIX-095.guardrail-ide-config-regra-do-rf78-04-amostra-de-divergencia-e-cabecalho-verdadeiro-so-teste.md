# REL-FIX-095 — Guardrail do `core-config.yaml`: o RF78-04 decidido (alvo ligado só no `ideSync` reprova no arquivo real), uma amostra só de divergência e o cabeçalho com frases verdadeiras (só teste)

**Status:** Draft
**Tipo:** só teste (SDC) · **Data:** 2026-12-14
**Origem:** item **D-09** de `docs/plano-conclusao-2026-12.md:219` (nesta árvore) e o texto **vigente** da mesma linha em `closure_proposals.linha_d_09` do gate `docs/qa/gates/REL-FIX-093-core-config-yaml-valido-para-o-leitor-do-ide-sync-so-teste.yml` (`:155`). **O texto do gate substitui o do plano quando a D-08 for integrada** (o gate diz: "a linha atual do `main` com o acréscimo da iteração 2 (item (4) e critério)"). Esta story segue o texto do gate: ele é a linha D-09 vigente. Achados de origem: `TEST-RF85-05`, `TEST-RF85-06` e `TEST-RF85-07` (todos `low`) do gate `docs/qa/gates/REL-FIX-085-guardrail-ide-config-reprova-chave-com-aspas-e-chave-repetida-so-teste.yml` (`:362`, `:377`, `:394`), mais o item (4) novo da D-08 (menções "pendência D-08" no cabeçalho).
**Executor:** `@dev` · **Gate:** `@qa` · **Decisão prévia:** `@po` (RF78-04) · **Estimativa:** **0,1 d** (a da linha; palpite, não medido). Baixa prioridade.
**Dependência:** `REL-FIX-085` (D-07, Done, mesclada) e `REL-FIX-093` (D-08): o cabeçalho passa a apontar `core-config-yaml-valido.test.ts`, que só existe depois da D-08 no `main`. **Esta story não pode ser mesclada antes da D-08.** Hoje a D-08 está aprovada pelo `@qa` e ainda não mesclada; esta story foi redigida sobre a branch dela.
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

## Desenho (proposta do `@sm`; "Decisões do `@po`", quando houver, prevalecem)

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

## Critérios de Aceitação

Cada AC rastreia a um subitem da linha D-09 vigente (gate da D-08) ou a um achado do gate da `REL-FIX-085`. Todos no guardrail e na story. Amostras sintéticas, sem PII; caractere especial só por escape. **Os textos exatos dos comentários e a regra de parada do gate são do `@po`** (seção abaixo).

1. **AC1 (decisão, antes do código).** O RF78-04 fica decidido e registrado nesta story (seção "Decisões do `@po`"): reaberto ou mantido aceito, **com motivo**. [D-09 (1), `TEST-RF85-06`]
2. **AC2 (se reaberto: regra no arquivo real).** Um teste do guardrail aplica a regra "alvo ligado em `ideSync.targets` exige a mesma chave `true` em `ide.configs`" ao `core-config.yaml` real, e as formas A e B (tabela de reprodução) deixam esse teste vermelho com mensagem que diz o alvo; o arquivo de hoje segue verde; C e D seguem verdes (decisão registrada: são estado). [D-09 (1), `TEST-RF85-06`]
3. **AC3 (se reaberto: amostras da regra).** O `AC4` (ou outro teste de amostras) ganha amostras sobre o **recorte embutido** para A e B, esperando a mensagem da regra. [D-09 (1); poder da regra, mutante "só `false`"]
4. **AC4 (Q23).** O `AC4` ganha uma amostra que reprova **só por divergência** (M1 sobre o recorte: `gemini` ligado só no `ideSync` com `gemini: false` em `ide.configs`), esperando `gemini: ideSync true x ide.configs false`; o mutante Q23 (`rejection` ignora a divergência) deixa o arquivo vermelho. [D-09 (2), `TEST-RF85-05`]
5. **AC5 (comentário da P7b).** O comentário que antecede a amostra P7b diz que o escape de seis caracteres é a barra invertida, `u` e `0053` (a letra S), e não o próprio caractere `S`; conferido por `od -c` e por `JSON.stringify` que o arquivo guarda os seis caracteres (e não a letra) no código e no comentário. [D-09 (3), `TEST-RF85-07` (1)]
6. **AC6 (frase de custo).** A frase de custo do cabeçalho deixa de prometer "o bloco e a linha" para tudo: diz o que a enumeração da tabela (3) mostra (36/36 formas × níveis com bloco e linha; nível em fluxo só o bloco; U+000D sozinho só a linha) **ou** retira a promessa de forma universal. Cada afirmação com a amostra medida citada na story; forma sem amostra fica declarada. [D-09 (3), `TEST-RF85-07` (2)]
7. **AC7 (menções "pendência D-08").** As duas menções (`:18` e `:22` hoje, conferir o número no momento) passam a "ver `core-config-yaml-valido.test.ts` (`REL-FIX-093`, D-08), que lê o arquivo com um leitor de YAML e declara os limites dele no cabeçalho"; `grep -n "pendência D-08"` no arquivo dá 0 linhas; o resto das frases "segue sem ver" **fica**, porque o guardrail de texto segue sem ver. [D-09 (4), critério do gate da D-08]
8. **AC8 (não dizer "reprova" para limite da D-08).** Nenhuma frase do cabeçalho do guardrail diz que a D-08 ou o guardrail reprova `!!binary` que não é base64, `!!merge` em escalar ou chaves `0b11` e `3` (as duas leituras aprovam, medido acima), nem que a D-08 reprova `%YAML`/`%TAG` repetida ou chaves de data (a D-08 as declara como passam). Conferido por leitura do cabeçalho contra a tabela "Forma da D-08" e contra o cabeçalho de `core-config-yaml-valido.test.ts` no momento. [critério do gate da D-08]
9. **AC9 (os 2 testes da `REL-FIX-078`).** `:138-159` iguais **byte a byte** à base (`git diff` do trecho vazio). [D-09, critério]
10. **AC10 (nada fora do guardrail).** `git diff --numstat` contra a base mostra só o arquivo do guardrail (e esta story); **nada** em `.aiox-core/`, `.claude/CLAUDE.md`, `web/src`, `.github/`, `supabase/`, `web/package.json` nem lockfile; `web/tests/unit/core-config-yaml-valido.test.ts` igual. O guardrail segue sem importar pacote (só `node:*`).
11. **AC11 (totais).** `grep -c '^test('` do guardrail: 7 → 8 se a regra entrar como teste novo (reaberto) ou 7 (aceito); `npm test` = base do `main` no momento + variação do guardrail (base medida em `63ff7ef`: 2555; esperado 2556 se reaberto e 2555 se aceito, **não medido na suíte** (o protótipo mediu só o arquivo, 8/8).
12. **AC12 (sem caractere invisível).** Nenhum dos dois arquivos tocados tem caractere `Cf`, `Zs` fora de U+0020, `Zl`, `Zp` nem CR (varredura); U+000D, NBSP e BOM só como escape, como já está.
13. **AC13 (gate de saída).** Da raiz: `npm run lint`, `npm run typecheck` e `npm test` verdes com "Piso de cobertura: OK."; `git status --porcelain` limpo ao fim; sem link de `web/node_modules` no commit.

## Mutantes que `@dev` e `@qa` devem matar

| # | Mutante (um por vez, em cópia) | Deve cair | Medido |
|---|---|---|---|
| Q23 | `rejection` ignora a divergência e devolve só as falhas dos leitores | `AC4` (amostra de divergência) | hoje 7/7 vivo; com a amostra candidata 6/7 |
| R1 | (reaberto) filtro da regra sem `=== true` (flaga alvo desligado sem chave) | `AC3` e o teste novo | 6/8 no protótipo |
| R2 | (reaberto) filtro da regra só quando a chave existe e é `false` | `AC4` (amostras A e B no recorte) | 7/8 no protótipo |
| R3 | (reaberto) regra tirada | o teste novo e as amostras A e B | **não medido** (é a base mais as amostras novas; não rodei) |
| R4 | comentário da P7b volta a dizer `S` | **nenhum teste**: conferência por `od -c` / varredura (AC5, AC12) | não é mutante de teste; registrado |

## Tarefas (ordem TDD)

- [ ] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story (sobretudo "Decisões do `@po`" e "Textos exatos e regra de parada do gate") e o cabeçalho do guardrail e de `core-config-yaml-valido.test.ts`.
- [ ] Base: `npm test` (total do momento), `lint`, `typecheck`, guardrail isolado (7/7), em cópia `git archive HEAD` fora da árvore, `web/node_modules` por link só nela.
- [ ] Conferir D1 registrada (AC1) antes de qualquer edição.
- [ ] Vermelho: amostra de divergência (AC4) sob o mutante Q23, e (se reaberto) o teste da regra no arquivo real com A e B.
- [ ] Verde: amostras e regra; comentários e cabeçalho (AC5 a AC8) com o texto exato do `@po`.
- [ ] AC9, AC10, AC12, AC13; marcar caixas, File List real, Dev Agent Record e Change Log.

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

## Textos exatos e regra de parada do gate (**requisito para o `@po` fixar**)

O `@sm` **não** fixa aqui o texto final. O `@po` deve, antes da implementação:

1. Registrar D1 (RF78-04) e, conforme a decisão, o texto exato de: a mensagem da regra; o comentário da P7b (AC5: conferir por `od -c`); a frase de custo (AC6); as duas menções que substituem "pendência D-08" (AC7), com o texto do critério da linha; e, se o RF78-04 ficar aceito, a frase "a iteração 1 o pegava só pelas contagens".
2. Fixar o conteúdo das 3 amostras do AC3/AC4 (ids, trechos, mensagens esperadas).
3. Fixar a **regra de parada do gate**: quando o `@qa` encerra (proposta: re-gate único; achado `low` de comentário não reabre a story; só abre iteração 2 achado que mostre mutante vivo com dano ou frase falsa por enumeração com amostra). Frases de comentário afirmam **só o que foi medido, por enumeração das formas com amostra**; nada de frase universal; forma sem amostra vira pendência de linha do plano.
4. Decidir se as medidas deste documento bastam ou se o `@qa` refaz a enumeração da frase de custo (36 formas × níveis) com script próprio.

Texto **proposto** do `@sm` para a frase de custo (não fixado): "Custo (reprova por desenho): chave com aspas, `? chave`, âncora, tag, ponto no nome e `<<` em qualquer dos seis níveis, com o bloco e a linha na mensagem (36 formas × níveis medidas); BOM no começo e diretiva `%YAML`, com o bloco e a linha; nível lido em fluxo (`{}`), só o bloco (`sem ide.configs`); U+000D sozinho, só a linha."

## Pendências registradas

- **Para linha nova do plano (proposta de texto; número do orquestrador, a próxima livre seria D-13):** só se o `@po` mantiver o RF78-04 aceito, ou se o `@qa` achar forma sem amostra no cabeçalho. Texto proposto: "| D-13 | Resíduos do gate da `REL-FIX-095` (D-09): `<formas sem amostra, uma por item, com o comando que as mede>`. Baixa prioridade | `@dev` `@qa` | D-09 | 0,1 d | `<cada item decidido, com amostra, ou declarado no cabeçalho>`; lint, typecheck e test verdes |" (preencher só depois do gate; hoje **não há** resíduo conhecido que justifique a linha).
- **D-12** (do gate da D-08): formas que o `js-yaml` recusa e os dois testes aprovam (`!!binary`, `!!merge` em escalar, `0b11` + `3`, medidas aqui nos dois). Segue como está.
- Formas **sem amostra** desta story, declaradas: alvo em fluxo na linha do nome (só o bloco e o alvo, sem linha), nível em fluxo em `ide` na posição do arquivo inteiro (só uma amostra de arquivo em fluxo), `%YAML` repetida fora do começo.

## Não conferido (registro do `@sm`)

- **Nenhum arquivo foi alterado na árvore de código**; tudo na cópia. O protótipo não é a implementação.
- **O `ide-sync` e a `loadConfig` não foram executados**; só li o `core-config.yaml` editado com o `js-yaml` 4.3.2 de `web/node_modules`. O dano "recria `.gemini`" vem da medida da D-08 (MIS), não de execução minha.
- **A versão do `js-yaml` que o `ide-sync` carrega** em instalação própria do `.aiox-core` (`^4.3.0`): não conferida.
- **`npm test` com as mudanças**: o total (2555 na base `63ff7ef`) foi medido; o do protótipo só no arquivo (8/8), não na suíte. `lint` e `typecheck` **não** rodados (nada foi implementado).
- **Falsos positivos da regra** além do arquivo real e das 4 formas A, B, C e D: não amostrados.
- A sonda de custo usa `rejection` sobre o recorte: não repeti cada forma sobre o arquivo real nem com CRLF.
- **CI, Node 22.18.0, CodeRabbit** (CLI só no WSL do dono), E2E: não executados.
- A estimativa de 0,1 d é a da linha, não medida.

## Invariantes respeitados

Conferidos contra `.claude/CLAUDE.md`: (1) **migrations append-only**: nenhuma tocada; (2) **tenancy**: sem dado clínico, rota nem banco; (3) **service role**: não usada; (4) **cron**: não tocado; (5) **calculadoras não homologadas**: não tocadas; (6) **produção**: sem runbook nem produção; nenhum push (branch local); (7) **sem PII**: o arquivo lido é configuração de ferramenta, as amostras são texto sintético e nenhum nome, e-mail, path de storage ou conteúdo clínico entra na story ou na mensagem dos testes.

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts` | amostra de divergência no `AC4`; (se reaberto) regra do RF78-04 no `rejection`, teste novo no arquivo real e amostras A e B; comentário da P7b; frase de custo; as duas menções "pendência D-08" |
| `docs/stories/REL-FIX-095.guardrail-ide-config-regra-do-rf78-04-amostra-de-divergencia-e-cabecalho-verdadeiro-so-teste.md` | esta story |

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

## Change Log

| Data | Mudança |
|---|---|
| 2026-12-14 | Draft redigido pelo `@sm` sobre `63ff7ef` (`local/d09`). |
