# REL-FIX-085 — Guardrail do `core-config.yaml`: o leitor por texto passa a reprovar chave com aspas, chave repetida e as formas irmãs (só teste)

**Status:** Done (2026-12-12; mesclada pelo PR #153, merge `47fd84b`; gate do `@qa` da iteração 2 CONCERNS, não bloqueante; CI do PR: run `49029547699` (`pull_request`, cabeça `bf32e85`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2449 testes, "Piso de cobertura: OK."; "E2E Public" 226 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC) · **Data:** 2026-12-12
**Origem:** item **D-07** de `docs/plano-conclusao-2026-12.md:200` (o que sobra do gate da `REL-FIX-078`, D-05): achados `RF78-01` e `RF78-02` (ambos low) de `docs/qa/gates/REL-FIX-078-coerencia-ide-configs-ideSync-e-referencias-codex-no-agents-md.yml` (`issues:` em `:128-153`; mutantes do `@qa` Q5b, Q8 e Q9 em `:87`, `:90` e `:91`; linha proposta em `closure_proposals.linha_nova`, `:227-228`). Story de origem: `docs/stories/REL-FIX-078.coerencia-ide-configs-ideSync-e-referencias-codex-no-agents-md.md` (Done, no `main`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** **0,2 d** (decisão 6 do `@po`; a linha do plano diz 0,1 d; palpite, não medido). Baixa prioridade.
**Dependência:** `REL-FIX-078` (D-05, Done, no `main`; a linha D-05 está concluída no plano). Árvore do levantamento: `main` em `1d4348e`, worktree `wt-d07`, branch `local/d07`.
**Numeração:** `REL-FIX-085` indicada pelo orquestrador; `REL-FIX-082` a `REL-FIX-084` não existem nesta árvore (`docs/stories/` termina em `REL-FIX-081`).
**Sem banco, sem migration, sem E2E, sem tela, sem código do app (`web/src`), sem `.github/`, sem `.aiox-core/`.** O `.aiox-core/core-config.yaml` (L3) está certo e NÃO muda. Só cresce um arquivo de teste: `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts`.
**Como foi conferido:** leitura mais **execução**. Cópia `git archive HEAD` do **repositório inteiro** fora da árvore, com `web/node_modules` por link, Node v22.23.5. Nela: (a) o teste de hoje rodado sobre cerca de 40 variantes do `core-config.yaml` (duas rodadas; a tabela abaixo traz as 22 que importam) (cada uma aplicada sozinha, com contagem 1 do trecho trocado conferida por script); (b) para cada variante, os dois leitores reais de YAML do projeto: o pacote `yaml` 2.9.0 (`parseDocument` com `uniqueKeys`) e o `js-yaml` 4.3.2 (o `yaml.load` do `ide-sync`, `.aiox-core/infrastructure/scripts/ide-sync/index.js:115`); (c) um **protótipo descartável** da regra proposta (um bloco de ~25 linhas acrescentado ao teste, só na cópia, não é a implementação) rodado sobre 29 delas. Nada foi aplicado na árvore; a cópia, os scripts e os protótipos ficam fora dela.

## Problema

### Em linguagem simples (para o dono)

O arquivo `.aiox-core/core-config.yaml` tem duas listas que precisam dizer a mesma coisa: `ide.configs` ("quais IDEs eu uso") e `ideSync.targets` ("para quais IDEs o `ide-sync` recria pastas de agentes"). Se uma diz "ligado" e a outra "desligado", o `ide-sync` recria pastas que a limpeza da `ITER-006` tirou do repositório. A `REL-FIX-078` consertou o arquivo e deixou um teste de proteção que compara as duas listas.

Esse teste lê o arquivo **como texto**, linha por linha, e só entende o jeito mais simples de escrever (`nome: valor`, sem aspas). O que ele **não entende, ele ignora em silêncio**, e o teste fica verde. O `@qa` achou duas formas em que isso vira buraco, ambas baixas:

1. **Nome entre aspas.** `"gemini":` em vez de `gemini:`. Para o YAML é a mesma coisa; para o teste o alvo some da comparação. Resultado medido: teste verde, e o `ide-sync` liga o `gemini`.
2. **Chave repetida.** `enabled: true` e logo abaixo `enabled: false` no mesmo alvo. O teste fica com a última e passa; o arquivo vira YAML inválido, o `ide-sync` desiste de ler (cai num `catch`) e usa o padrão do script, que liga **todas** as IDEs.

Medi também as formas irmãs. Mais quatro passam hoje: espaço antes dos dois-pontos (`gemini :`), chave complexa (`? gemini`), uma linha `<<: *x` (chave de mesclagem do YAML, que o `ide-sync` obedece) e um comentário colado no valor (`enabled: false#x`, que para o YAML é o **texto** `false#x`, e texto não vazio conta como "ligado"). E o mesmo vale **do lado de `ide.configs`**, que a linha do plano não cita. Hoje nenhuma dessas formas existe no arquivo: é proteção contra estrago futuro.

### No código (conferido em `1d4348e`)

`web/tests/unit/guardrails/ide-config-e-agents-md.test.ts` (108 linhas, **2** testes: `:87` e `:99`):

- `isIgnorable` (`:21`): linha em branco ou que começa com `#`.
- `childBlock` (`:25-38`): acha o bloco filho de uma chave pelo cabeçalho `^ {indent}chave:\s*(#.*)?$` e **só reprova repetição desse cabeçalho** (`:30`); se o cabeçalho tem aspas ou espaço antes do `:`, simplesmente não casa e o bloco "não existe".
- `directChildren` (`:41-50`): para cada linha **no recuo dos filhos** que case `^\s*([A-Za-z0-9_-]+):\s*([^#]*?)\s*(#.*)?$` (`:46`) faz `entries.set(chave, valor)`. **Linha que não casa é pulada sem aviso** (RF78-01) e **chave repetida sobrescreve** a anterior (RF78-02).
- Duas folgas da própria regex de `:46`: `:\s*` aceita **zero** espaço depois dos dois-pontos (`enabled:false` casa, mas para o YAML não é chave: o `js-yaml` lança "bad indentation of a mapping entry"), e `[^#]*?` corta o valor no primeiro `#` **mesmo sem espaço antes** (`false#x` vira `false`).
- `ideConfigs()` (`:59-69`) e `ideSyncTargets()` (`:71-85`) leem o texto de `.aiox-core/core-config.yaml` já carregado no módulo (`configLines`, `:57`); só o bloco `ide.configs` e o bloco `ideSync.targets` interessam.
- O cabeçalho do arquivo (`:5-9`) declara que a leitura é "por indentação, sem parser de YAML (o pacote `yaml` não é permitido aqui)": `web/tests/unit/guardrails/guardrails-sem-import.test.ts:14` (`ALLOWED_RUNTIME_MODULE = /^(node:[a-z/_]+|typescript)$/`) só aceita `node:*` e `typescript`. **Isso não muda.**

Consumidor real: `ide-sync/index.js:115-123` faz `yaml.load` e, se lança, cai no `catch` e devolve `defaultConfig`; `:180`, `:281` e `:319` testam `!ideConfig.enabled` (verdade de JavaScript: o texto `"false"` ou `false#x` conta como ligado).

## Estado de hoje, medido (base `1d4348e`)

- **Contagens (medidas por mim neste worktree):** `npm test` da raiz **2438/2438** (`ℹ tests 2438`, `ℹ fail 0`) e "**Piso de cobertura: OK.**" na saída; `ide-config-e-agents-md.test.ts` isolado **2/2**; pasta `web/tests/unit/guardrails/*.test.ts` **913/913**. `lint` e `typecheck` da raiz **não** rodados por mim (ver "Não conferido"). Os números da linha D-05 do plano (2364) são os da época da `REL-FIX-078`; a base de hoje é outra, por isso os ACs abaixo são **relativos** à base medida antes de começar.
- `core-config.yaml` de hoje: `ide.configs` em `:50-59` (9 chaves, só `claude-code: true`), `ideSync:` em `:309`, `targets` com 7 alvos, nenhuma chave com aspas, nenhum `&`, `*` ou `<<` nesses blocos (`rg`), 0 TAB, 0 CR, e YAML válido nos dois leitores (`yaml` 2.9.0: 0 erros; `js-yaml` 4.3.2: só `claude-code` ligado).

### Reprodução por execução (cópia fora da árvore)

Cada linha troca **um** trecho do `core-config.yaml` de hoje. "Hoje" é o resultado do teste atual (verde = passou os 2; N/2 = quantos passaram). "YAML" é o que os leitores reais dizem. "Protótipo" é a regra proposta (desenho A abaixo).

| # | Forma (trecho trocado; `\n` = quebra de linha) | Hoje | YAML (`yaml` 2.9.0 / `js-yaml` 4.3.2) | Protótipo |
|---|---|---|---|---|
| M0 | controle: arquivo de hoje | 2/2 | válido; só `claude-code` | 2/2 |
| RF78-01a | alvo `gemini:` vira `"gemini":` com `enabled: true` | **2/2 (burla)** | `gemini` ligado (os dois) | 0/2 |
| RF78-01b | idem com aspas simples `'gemini':` | **2/2 (burla)** | `gemini` ligado | 0/2 |
| RF78-01c | `github-copilot:` vira `'github-copilot':` com `enabled: true` | **2/2 (burla)** | `github-copilot` ligado | 0/2 |
| RF78-02a | `enabled: true` e depois `enabled: false` no `gemini` | **2/2 (burla)** | inválido ("Map keys must be unique"); `js-yaml` lança: o `ide-sync` usa o padrão (tudo ligado) | 0/2 |
| RF78-02b | `enabled: false` e depois `enabled: true` | 1/2 (morto por acaso da ordem, Q5a) | inválido | 0/2 |
| F1 | alvo `gemini :` (espaço antes do `:`) com `enabled: true` | **2/2 (burla)** | `gemini` ligado | 0/2 |
| F10 | `? gemini` e `: enabled: true` (chave complexa) | **2/2 (burla)** | `gemini` ligado | 0/2 |
| F12 | `gemini:` normal (false) e depois `"gemini":` com `enabled: true` | **2/2 (burla)** | inválido (chave duplicada) | 0/2 |
| F13a | em `ide.configs`: `gemini: false` vira `"gemini": true` | **2/2 (burla)** | divergência real (`ide.configs.gemini` true x `ideSync` false) | 1/2 (o teste (a) reprova) |
| F13b | idem com aspas simples | **2/2 (burla)** | idem | 1/2 |
| F24 | em `ide.configs`: `gemini : true` | **2/2 (burla)** | idem | 1/2 |
| F14a | `ide.configs` com `gemini: false` e depois `gemini: true` | 1/2 (morto por ordem) | inválido | 1/2 |
| F14b | `ide.configs` com `gemini: true` e depois `gemini: false` | **2/2 (burla)** | inválido | 1/2 |
| F16 | `enabled: true`, comentário, `enabled: false` | **2/2 (burla)** | inválido | 0/2 |
| F17 | `codex` com `path: a` e `path: b` (chave que não é `enabled`) | **2/2 (burla)** | inválido | 0/2 |
| F19 | `enabled:false` (sem espaço depois do `:`) | **2/2 (burla)** | `yaml`: inválido; `js-yaml`: lança | 0/2 |
| F20 | `enabled: false#x` (comentário colado) | **2/2 (burla)** | `gemini` ligado (texto `false#x`) | 0/2 |
| F20b | `enabled: true#x` | 1/2 (divergência vista) | `gemini` ligado | 0/2 |
| F23 | linha `<<: *ext` em `targets`, com `x-ext: &ext` (`vscode` com `enabled: true`) definido acima de `ideSync:` | **2/2 (burla)** | `js-yaml`: `vscode` ligado e `ide.configs.vscode` é false (o `yaml` 2.9.0 não aplica `<<` por padrão: não serve de oráculo aqui) | 0/2 |
| F25 | `"ideSync":` repetido no fim do arquivo (raiz duplicada) | **2/2 (burla)** | inválido | **2/2 (a regra do desenho A não vê a raiz; ver AC4 e decisão 3)** |

Controles que **já** reprovam hoje (não são burla, ficam como estão): F2 `"enabled": true` e F3 `enabled : true` (valor `undefined`), F4 alvo em fluxo `gemini: {enabled: true}`, F5 âncora no cabeçalho `gemini: &g`, F6 alias `gemini: *cc`, F7 `<<: {enabled: true}` no corpo, F32 `enabled: &a false`, F27 `enabled: "false"` (reprova por "não é true/false"), F26 TAB no recuo, F9 TAB depois do `:` com `true` (reprova por divergência real), F11 comentário depois do cabeçalho com `true` (idem). **Controles que passam e têm de continuar passando** (e passam no protótipo): F28 `path: ".gemini/rules/AIOX/agents"` (valor com aspas), F29 comentário indentado por TAB, F30 arquivo inteiro em CRLF, F33 linha em branco, comentário e `enabled: false # ok` no corpo.

Conclusão: o buraco **não é só** "aspas" e "`enabled` repetida" como diz a linha do plano. Há três famílias: (i) chave que não casa a forma simples e some em silêncio (aspas, espaço antes do `:`, `?`, `<<`), (ii) chave repetida em **qualquer** bloco lido (não só `enabled`; F17) e **dos dois lados** (`ide.configs`, F14b), (iii) valor que a regex lê diferente do YAML (`enabled:false`, `false#x`).

## Valor

Se as duas listas divergirem em silêncio, o `ide-sync` recria pastas de IDE já removidas (`.gemini`, `.codex`, `.cursor`...), ou, com o arquivo inválido, liga todas. Não há dado clínico em jogo, mas o guardrail da `REL-FIX-078` existe justamente para isso, e hoje ele tem 17 formas medidas de ficar verde com divergência real ou com arquivo inválido. Fechar é barato (uma regra por linha, uma verificação de repetição, só no teste) e **sem importar `yaml`**.

## Desenho (proposta do `@sm`; "Decisões do `@po`", quando houver, prevalecem)

Princípios: **falhar fechado** (o que o leitor não entende, reprova com arquivo, bloco e linha, em vez de ignorar); a regra mais simples que feche as burlas medidas; **0 falso positivo no arquivo real de hoje** (medido); **por acréscimo**: os 2 testes de hoje (nomes, ordem, asserções) não mudam, e o arquivo continua importando só `node:assert/strict`, `node:fs`, `node:path` e `node:test`.

### D1: regra de forma e de repetição nos três níveis lidos

Três recortes já existentes no leitor: o bloco `ide.configs`, o bloco `ideSync.targets` (nível dos nomes de alvo) e o corpo de cada alvo. Em cada um, **toda linha não ignorável** (`isIgnorable`, `:21`) tem de:

1. casar `^( +)([A-Za-z0-9_-]+):(?:[ \t]+(.*))?$` (depois de tirar espaço no fim da linha): recuo só de **espaço**, chave **sem aspas**, e **espaço ou TAB** (ou fim de linha) depois do `:`. Isso reprova aspas, `gemini :`, `? gemini`, `<<`, `enabled:false` e TAB no recuo;
2. estar **no recuo esperado** do nível (o recuo da primeira linha do bloco; recuo diferente reprova);
3. não repetir a chave **no mesmo bloco** (um `Set` por bloco), mensagem com o bloco e a chave.

E o **valor** passa a ser lido com a regra do YAML: o comentário só começa em `#` **precedido de espaço ou TAB** (ou no começo do valor), então `false#x` fica `false#x` e `readBoolean` (`:52`) reprova com a mensagem de hoje. No nível dos nomes de alvo, a linha tem de ser `nome:` sem valor (e sem comentário colado).

Mensagens: `bloco ide.configs, linha N: fora de "chave: valor" sem aspas: <linha>` e `bloco ideSync.targets.gemini: chave enabled repetida (linha N)`. Dizem o **bloco** e a **chave** (critério da linha do plano). Sem PII: o conteúdo é configuração de ferramenta.

### Alternativas

| Alternativa | Prós | Contras | Medido |
|---|---|---|---|
| **A. Regra por linha nos três níveis lidos + repetição por bloco + comentário só depois de espaço (recomendada)** | fecha 16 das 17 formas que passam hoje na tabela (RF78-01, RF78-02 e as irmãs), dos dois lados; a 17ª, F25, fica para o AC4; ~25 linhas; reaproveita `childBlock`, `isIgnorable` e `readBoolean`; mensagem com bloco e chave | só vale nos blocos lidos (raiz duplicada e demais blocos do arquivo ficam fora; ver B e AC4); custo: reprova chave com aspas legítima (YAML válido), ponto no nome etc. | protótipo: arquivo real 2/2; as 20 variantes da tabela mortas pelo teste (a raiz duplicada F25 passa: ver B'); os controles F28, F29, F30 e F33 passam; F31 (corpo reindentado só numa linha) reprova com a mensagem de recuo |
| B. A mais **varredura do arquivo inteiro** atrás de chave repetida em qualquer bloco | pega F25 e duplicata fora dos dois blocos | o arquivo tem 4 escalares em bloco (`|` em `:125`, `:130`, `:229`, `:231`) com linhas de texto que têm `:` (`:126-133`, `:230`, `:232`); exige reconhecer o fim de cada bloco por recuo; risco real de falso positivo e de burla, maior que o achado | não prototipada |
| B'. A mais **só a raiz** (`ide:` e `ideSync:` exatamente uma vez no recuo 0, com aspas e espaço normalizados) | fecha F25 com ~5 linhas, sem tocar em escalar em bloco | uma regra a mais para algo que a linha do plano não pede; só as duas raízes lidas | só a regex medida: acha 1 `ide` e 1 `ideSync` no arquivo real; **não** rodei a regra dentro do protótipo |
| C. Mini parser de YAML de subconjunto (tokens, pilha de recuo, aspas, fluxo) | cobre mais | é o que o cabeçalho do arquivo diz que não se faz; bem maior que o achado; superfície nova de bug | não prototipada |
| D. Importar `yaml` e abrir exceção em `guardrails-sem-import.test.ts` | exato | **proibido**: muda a regra da pasta (`:14`) e edita teste existente; a linha do plano diz "sem importar `yaml`" | não aplicada |

**Recomendação: A, mais B' como AC4 opcional (decisão 3).** B fica declarada como limite.

## Critérios de Aceitação

Todos em `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts` (e na story). Para testar texto sintético, os dois leitores (`ideConfigs()`, `ideSyncTargets()`) passam a aceitar o texto do arquivo como parâmetro, **com o texto real como valor padrão**, de modo que os 2 testes de hoje chamam as funções sem argumento e **não mudam**. As amostras de falha são o `core-config.yaml` real com **um** trecho trocado (`replace` com contagem 1 conferida por asserção); letras exatas na tabela "Reprodução por execução".

1. **AC1 (RF78-01 e formas irmãs: linha que não é `chave: valor` sem aspas).** Cada uma destas, no bloco `ideSync.targets` (nível do alvo) e no bloco `ide.configs`, **reprova** com mensagem que contém o nome do bloco e a linha ofensora (portanto a chave): aspas duplas, aspas simples, espaço antes do `:`, `? chave`, linha `<<: *ext`, `enabled:false` (sem espaço depois do `:`), recuo com TAB. Casos exatos: RF78-01a, RF78-01b, RF78-01c, F1, F10, F13a, F13b, F19, F23, F24, F26 da tabela.
2. **AC2 (RF78-02 e irmãs: chave repetida no mesmo bloco).** Reprova, com mensagem `bloco <nome do bloco>: chave <chave> repetida`: `enabled` repetida no corpo de um alvo **nas duas ordens** (RF78-02a, RF78-02b), com comentário no meio (F16); **outra** chave repetida no corpo (`path`, F17); chave repetida em `ide.configs` **nas duas ordens** (F14a, F14b); alvo repetido em `ideSync.targets`, com ou sem aspas (F12). O teste confere que a mensagem cita o bloco e a chave.
3. **AC3 (valor lido como o YAML lê).** `enabled: false#x` e `enabled: true#x` reprovam com a mensagem de hoje de `readBoolean` ("não é true/false"), citando o valor lido (`false#x`); `enabled: false # ok` (comentário depois de espaço) segue lido como `false` (F20, F20b, F33).
4. **AC4 (obrigatório; reescrito pelo `@po`: o caminho inteiro até os blocos lidos, lido como o YAML lê).** (a) A mesma regra do D1 (forma `chave:` sem aspas com espaço ou TAB depois do `:`, recuo do nível, chave sem repetir) vale também em **três níveis do caminho**: a **raiz** (toda linha não ignorável no recuo 0 do arquivo), o bloco **`ide`** e o bloco **`ideSync`** (nesses três, linha mais funda que o nível é filha de outra chave e não é avaliada ali; linha menos funda que o nível reprova). Substitui a B' do `@sm` (só `ide`/`ideSync` por regex na raiz), que deixa passar `? ideSync`, `"ide\u0053ync"`, `---`, `mcp` repetida e `ideSync:#x` (medido, tabela "Ataque do `@po`"). (b) O texto é partido em linhas **como o YAML parte**: `\r\n`, `\r` sozinho ou `\n` (hoje `/\r?\n/`, `:57`); linha ignorável é só `^[ \t]*(#.*)?$` (hoje `\s`, que aceita NBSP, `\u2028` e BOM como espaço); recuo conta **só espaço** (hoje `trimStart`). Casos exatos (todos 2/2 hoje, medidos pelo `@po`): F25, P1, P1b, P1c, P1d, P2, P3, P4, P4b, P5, P5b, P6, P6b, P7, P7b. Mensagem com o bloco (`(raiz)`, `ide` ou `ideSync`) e a linha ou a chave. O cabeçalho de `childBlock` (`:27`) **pode** ficar como está: P4 e P4b reprovam pela regra do nível.
5. **AC5 (legítimo não reprova; sem falso positivo).** `core-config.yaml` real de hoje: os 2 testes de hoje verdes **e** os dois leitores devolvem o mesmo mapa de hoje (9 chaves em `ide.configs`, 7 alvos em `ideSync.targets`, só `claude-code` ligado). Também passam (devolvem o mesmo mapa): arquivo inteiro em CRLF (F30); recuo de 4 espaços em `ide.configs` e em `ideSync.targets` (nomes e corpos); linha em branco, comentário e comentário indentado por TAB (F29) entre chaves; `enabled: false # ok` (F33); `enabled: false\t# c` (P11); cabeçalho `gemini: # c` (P10) e `targets:\t# c` (P20); comentário na raiz antes de `ideSync: # c` (P17); `path` com valor entre aspas (F28); ordem dos alvos trocada (bloco `gemini` inteiro movido para antes de `claude-code`). Todos medidos verdes pelo protótipo do `@po`.
6. **AC6 (limite declarado).** Um comentário no cabeçalho do arquivo (que hoje declara o método, `:5-9`) lista o que a leitura por texto **segue sem ver**: YAML inválido em linha **mais funda** que os níveis lidos e fora de `ide.configs` e `ideSync.targets` (chave repetida em `mcp`, linha funda sob escalar: P3b, P18, P19; o `ide-sync` cai no padrão com tudo ligado; pendência **D-08**), alvo que só existe no `ideSync` sem chave em `ide.configs` (RF78-04, aceito no gate), âncora ou alias em valor (reprovam por `readBoolean`, não por forma) e YAML 1.1 além do que o `js-yaml` aceita. Também declara o custo: chave com aspas legítima (em qualquer dos seis níveis), ponto no nome, arquivo em fluxo (`{}`), diretiva `%YAML` (P8), BOM no começo (P9) e `<<` legítimo nos níveis lidos (P16) **reprovam** por desenho, com mensagem que diz o bloco e a linha.
7. **AC7 (nada removido, pulado nem afrouxado; totais exatos).** `git diff -U0 origin/main` do arquivo de teste mostra só linhas `+`, **exceto** as linhas de leitura que o desenho precisa trocar (`isIgnorable` `:21` e `indentOf` `:22` ficam estritos, AC4b; `directChildren` `:41-50` ganha a regra de forma e de repetição; `configLines` `:57` parte como o YAML; `ideConfigs` e `ideSyncTargets` ganham o parâmetro de texto e a regra nos níveis do AC4a): o `@dev` registra os números das linhas trocadas, e **nenhuma troca afrouxa** (só reprova mais). Os 2 testes de hoje seguem com os mesmos nomes, na mesma ordem, com as mesmas asserções; nenhum `skip`, `todo` ou `only`. **Exatamente 5 testes novos** de topo, `REL-FIX-085 AC1` a `REL-FIX-085 AC5` (cada um percorre as suas amostras por dentro). Contagem: `grep -c '^test('` do arquivo de **2 para 7**; pasta `web/tests/unit/guardrails/*.test.ts` de **913 para 918**; `npm test` da raiz de **2438 para 2443** (base medida pelo `@po` em `1d4348e`, em cópia: 2, 913 e 2438; se outra story entrar antes, base medida antes de começar **mais 5**).
8. **AC8 (mutantes mortos, medido).** Cada mutante da tabela "Mutantes" abaixo, aplicado **um por vez** em cópia `git archive HEAD` do repositório inteiro fora da árvore, deixa vermelho o teste `REL-FIX-085` do seu AC (ou o de hoje, quando a tabela diz), com a mensagem do bloco e da chave. O `@dev` registra, por mutante, `falhou/total` do arquivo e a primeira mensagem de falha. Antes do verde: com o leitor de hoje (sem a regra), caem os testes `REL-FIX-085 AC1`, `AC2`, `AC3` e `AC4` (vermelho antes do verde); AC5 já nasce verde.
9. **AC9 (regra da casa).** O arquivo continua importando só `node:assert/strict`, `node:fs`, `node:path` e `node:test`; **não** importa `yaml` nem `js-yaml`; mantém o cabeçalho de guardrail (`:1-4`); `guardrails-sem-import.test.ts` verde sem edição. Os dois testes de hoje não mudam.
10. **AC10 (nada fora do teste).** `git diff --stat origin/main` mostra só o arquivo de teste e esta story (e, no fim, o gate do `@qa` e o plano, do orquestrador). Nada em `.aiox-core/` (nem `core-config.yaml`), `web/src`, `.github/`, `supabase/` nem em outro teste.
11. **AC11 (sem caractere invisível literal).** Nenhum dos dois arquivos tocados tem caractere invisível literal: `rg -nP '[\x{00A0}\x{00AD}\x{034F}\x{061C}\x{115F}\x{1160}\x{17B4}\x{17B5}\x{180E}\x{2000}-\x{200F}\x{2028}-\x{202F}\x{205F}-\x{206F}\x{2800}\x{3000}\x{3164}\x{FEFF}\x{FFA0}]'` sem achado. TAB e CR de amostra entram **por escape** (`\t`, `\r`) no código do teste, nunca literais.
12. **AC12 (gate de saída).** Da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK." na saída; `git status --porcelain` limpo ao fim.

## Mutantes que `@dev` e `@qa` devem matar

**A) Do arquivo de configuração** (as amostras do AC1 a AC3; cada uma sozinha; "Hoje" medido): RF78-01a, RF78-01b, RF78-01c, RF78-02a, F1, F10, F12, F13a, F13b, F14b, F16, F17, F19, F20, F23, F24 (todas **2/2 hoje**, ou seja, passam hoje) e RF78-02b, F14a, F20b (1/2 hoje, morrem por acaso). Devem ficar **vermelhas** pelo teste `REL-FIX-085` do AC correspondente, com bloco e chave na mensagem. **Mais (AC4, `@po`):** F25, P1, P1b, P1c, P1d, P2, P3, P4, P4b, P5, P5b, P6, P6b, P7, P7b (todas 2/2 hoje), letras exatas na tabela "Ataque do `@po`".

**B) Do próprio guardrail novo** (o leitor endurecido sofre uma troca, o `@qa` confere que algum teste novo fica vermelho; trechos a trocar escritos pelo `@dev` na story):

| # | Mutação no leitor novo | Morre em |
|---|---|---|
| G1 | tirar a regra de forma no bloco `ide.configs` (linha fora de forma volta a ser pulada) | AC1 (F13a, F13b, F24) |
| G2 | tirar a regra de forma no nível dos nomes de alvo | AC1 (RF78-01a a c, F1, F10, F23) |
| G3 | tirar a regra de forma no corpo do alvo | AC1 (F19, F26) |
| G4 | tirar a verificação de repetição no corpo do alvo | AC2 (RF78-02a, F16, F17) |
| G5 | tirar a verificação de repetição em `ide.configs` | AC2 (F14b) |
| G6 | tirar a verificação de alvo repetido (quando só ela pega a forma com aspas) | AC2 (F12) |
| G7 | voltar `:\s*` (zero espaço depois do `:`) | AC1 (F19) |
| G8 | voltar o corte do valor em qualquer `#` (`[^#]*?`) | AC3 (F20) |
| G9 | aceitar aspas na chave (`["']?` na regex) | AC1 (RF78-01a, RF78-01b) |
| G10 | a mensagem de repetição deixa de citar a chave ou o bloco | AC2 (o teste confere o texto) |
| G11 | o texto padrão deixa de ser o arquivo real (os dois testes de hoje passam a ler `''`) | os 2 testes de hoje (vacuidade: controle `claude-code`, `:92`) |
| G12 | tirar a regra no nível da raiz (`@po`) | AC4 (F25, P2, P3, P7, P7b) |
| G13 | tirar a regra nos níveis `ide` e `ideSync` (`@po`) | AC4 (P1, P1b, P1c, P1d, P4) |
| G14 | voltar a partir o texto com `/\r?\n/` (`@po`) | AC4 (P5, P5b) |
| G15 | voltar `isIgnorable` com `\s` (`@po`) | AC4 (P6) |

**C) Legítimos (não podem reprovar):** F28, F29, F30, F33, P10, P11, P17, P20, recuo de 4, ordem trocada, arquivo real de hoje.

**D) Controles de hoje (REL-FIX-078, `M1` a `M4`, têm de seguir vermelhos):** M1 `ideSync.targets.gemini.enabled: true`; M2 `ideSync.targets.github-copilot.enabled: true`; M3 linha `.codex/skills` recolocada em `AGENTS.md:52`; M4 bloco `ide.configs` apagado (definições em `docs/stories/REL-FIX-078.*.md`, tabela de mutantes, `:260-263`).

## Tarefas (ordem TDD)

- [x] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, a `REL-FIX-078` (AC7 e a tabela de mutantes) e o gate dela (`issues:` `RF78-01` e `RF78-02`), `ide-config-e-agents-md.test.ts` inteiro (108 linhas) e `guardrails-sem-import.test.ts:14`.
- [x] Base: arquivo 2/2, pasta `guardrails` e `npm test` na cabeça do worktree (hoje 2, 913 e 2438); cópia `git archive HEAD` do repositório inteiro fora da árvore, `web/node_modules` por link.
- [x] Refatorar sem mudar comportamento: `ideConfigs` e `ideSyncTargets` com parâmetro de texto (padrão: o arquivo real); os 2 testes de hoje verdes e **sem edição**.
- [x] **Vermelho (AC1, AC2, AC3):** testes `REL-FIX-085` com as amostras da tabela contra o leitor de hoje; ver vermelho (as amostras passam hoje, o teste afirma que reprovam).
- [x] **Verde:** regra de forma, repetição por bloco e comentário só depois de espaço (D1); AC5: arquivo real e controles verdes.
- [x] AC4 (obrigatório, decisão 3 do `@po`): regra nos níveis raiz, `ide` e `ideSync`; partição de linhas, linha ignorável e recuo como o YAML; AC6: comentário de limites no cabeçalho.
- [x] AC7 a AC11: `git diff -U0`, contagens, `rg` dos invisíveis, arquivos tocados.
- [x] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` ("Piso de cobertura: OK.").
- [x] Mutantes do AC8 (A e B) e M1 a M4: cada um sozinho em cópia; registrar `falhou/total` e a primeira mensagem; apagar a cópia.
- [x] Marcar as caixas, preencher a File List e o Dev Agent Record.

## Riscos

1. **Falso positivo em edição legítima do `core-config.yaml`.** Reprovam por desenho: chave com aspas (YAML válido), nome de alvo com ponto, bloco em fluxo (`{}`), TAB no recuo, `enabled:true` sem espaço (também é YAML inválido). Todas dão bloco, linha e o que fazer. Hoje 0 achado no arquivo real (protótipo e AC5). Recuo de 4 espaços, CRLF, comentários e linhas em branco passam.
2. **Refatorar os leitores para aceitar texto pode mudar o que os 2 testes de hoje leem.** AC9 e AC7 exigem os dois testes intactos; G11 mata a troca do texto padrão.
3. **Regra de forma só vale nos blocos lidos.** Chave repetida fora deles (ou `"ideSync":` duplicado, F25) segue passando sem o AC4; fica declarado (AC6).
4. **A mensagem não pode ecoar mais do que a linha de configuração.** O arquivo não tem PII hoje; se um dia tiver caminho de usuário, a mensagem mostraria a linha. Mitigação: a regra de forma só mostra a linha que **não** casou (nunca o valor de chave válida).
5. **Oráculo.** O `yaml` 2.9.0 não aplica `<<` por padrão e o `ide-sync` usa `js-yaml`: ao conferir burla de mesclagem, usar o `js-yaml` (F23).
6. **Caractere invisível** em edição futura (AC11).

## Fora de escopo

- Qualquer edição em `.aiox-core/` (`core-config.yaml` é L3 do framework, e está certo), em `web/src`, `.github/` e `supabase/`.
- Importar `yaml` ou `js-yaml` no teste, ou mexer na regra de `guardrails-sem-import.test.ts`.
- Editar os 2 testes de hoje (nomes, ordem, asserções) ou afrouxar qualquer verificação.
- RF78-03 (falso positivo do lado seguro, aceito no gate: `True`/`False`, `ide.configs` em fluxo), RF78-04 (alvo sem chave nos dois blocos não é comparado, aceito) e RF78-06 (`ide-sync validate` não rodou, ambiente do dono).
- Varredura de chave repetida no arquivo inteiro (alternativa B) e mini parser de YAML (alternativa C).
- O teste (b) do `AGENTS.md` (`.codex`) e a decisão do dono sobre o Copilot (`.github/agents`).
- Editar o plano, os gates, os workflows (o plano é do orquestrador; o gate é do `@qa`).

## Não conferido (registro do `@sm`)

- **`npm run lint` e `npm run typecheck` da raiz:** não rodei. Rodei `npm test` da raiz (2438/2438, piso OK), o arquivo isolado e a pasta `guardrails`. O protótipo foi rodado só com `node --test` do arquivo, na cópia; não foi passado em `eslint` nem em `tsc`.
- **O protótipo não é a implementação.** Foi escrito só na cópia (substituição de texto sobre o arquivo de hoje); não escrevi os 4 testes novos nem medi o comprimento das mensagens finais. A forma do código final, dos nomes e dos textos é do `@dev`.
- **`ide-sync` de verdade:** não executei `ide-sync/index.js` (sem `fs-extra`, como no gate RF78-06); li o `catch` e o `!ideConfig.enabled` (`:115-123`, `:180`, `:281`, `:319`) e usei o `js-yaml` 4.3.2 (`yaml.load`) como oráculo em seis formas (aspas, repetição, `false#x`, `gemini :`, `enabled:false`, `<<`). As demais variantes foram conferidas só com o `yaml` 2.9.0.
- **Controles do AC5 que o protótipo não mediu:** recuo de 4 espaços em todo o bloco e ordem dos alvos trocada (o gate da `REL-FIX-078` os mediu só no leitor de hoje: Q16 e Q17 de CRLF, `:98-99`); o `@dev` mede.
- **A raiz duplicada (B', AC4):** só medi a regex sobre o arquivo real (1 `ide`, 1 `ideSync`); a regra dentro do teste não foi prototipada.
- **YAML 1.1 além do medido:** `yes`/`no`, `~`, tags (`!!str`), documentos com `---`, BOM, chave com letra fora de ASCII: não medidos nesta story (o gate já mediu `True`, `"true"`, `yes`, `~` como mortos por `readBoolean`).
- **CI**, outros sistemas e Node além de v22.23.5, e CodeRabbit (CLI só no WSL do dono): não executados.
- **Máquina carregada** (outros agentes): tempos não valem como medida; só os resultados.

## Invariantes respeitados

Conferidos contra `.claude/CLAUDE.md`: (1) **migrations append-only**: nenhuma tocada; (2) **tenancy por `clinic_id`**: sem dado clínico, rota ou banco; (3) **service role**: não usada; (4) **cron**: não tocado; (5) **calculadoras não homologadas**: não tocadas; (6) **produção**: sem runbook nem produção; nenhum push (a branch é local); (7) **sem PII**: as amostras são o texto de configuração de ferramenta de desenvolvimento, sem nome, e-mail ou dado clínico. Framework: `.aiox-core/` (L1 e L3) intocado. Constituição: Art. III (story antes do código), Art. IV (cada número vem de leitura ou de execução; o que não executei está em "Não conferido"), Art. V (lint, typecheck e test no AC12).

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts` | `directChildren` ganha regra de forma, de repetição e de comentário; `ideConfigs` e `ideSyncTargets` aceitam o texto como parâmetro (padrão: o arquivo real); exatamente 5 testes novos `REL-FIX-085 AC1` a `AC5` (decisão 3 do `@po`); `isIgnorable`, `indentOf` e a partição de linhas como o YAML (AC4b); regra nos níveis raiz, `ide` e `ideSync` (AC4a); comentário de limites no cabeçalho; os 2 testes de hoje **sem edição** |
| `docs/stories/REL-FIX-085.guardrail-ide-config-reprova-chave-com-aspas-e-chave-repetida-so-teste.md` | esta story (caixas, File List real, Dev Agent Record, Change Log) |

Nenhum arquivo de `.aiox-core/`, `web/src`, `.github/` nem `supabase/`.

## Decisões abertas para o `@po` (propostas do `@sm`)

| # | Pergunta | Proposta do `@sm` e motivo |
|---|---|---|
| 1 | Escopo: a linha D-07 cita só `ideSync.targets`. Estender a regra ao bloco `ide.configs` (F13a, F13b, F14b, F24 passam hoje) e às formas irmãs (F1, F10, F19, F20, F23)? | **Sim, tudo na mesma story.** É a mesma classe e a mesma função (`directChildren`); sem isso o conserto fecha um lado e deixa o outro com a mesma burla (medido) |
| 2 | Chave repetida: só `enabled` (o que o gate disse) ou qualquer chave do bloco? | **Qualquer chave.** F17 (`path` repetida) deixa o arquivo inválido e o `ide-sync` cai no padrão do mesmo jeito; a regra por `Set` por bloco é a mesma |
| 3 | Incluir o AC4 (raiz `ide:`/`ideSync:` repetida, F25, B')? | **Sim, se couber nos 0,1 d; senão fica declarado.** ~5 linhas; sem ele `"ideSync":` duplicado no fim do arquivo passa (medido). A varredura do arquivo inteiro (B) **não**: escalares em bloco |
| 4 | Reprovar chave com aspas **legítima** (YAML válido) é aceitável? | **Sim.** O leitor não entende aspas e hoje nenhuma chave do arquivo usa; reprovar com mensagem é o lado seguro (RF78-03 já aceitou falso positivo do lado seguro). Valor com aspas em `path`/`format` segue aceito (F28) |
| 5 | Parametrizar `ideConfigs` e `ideSyncTargets` com o texto (padrão: arquivo real) para poder testar amostras, em vez de escrever arquivos temporários? | **Sim, parâmetro.** Escrever arquivo temporário ou tocar o `core-config.yaml` está fora do escopo; os 2 testes de hoje não mudam |
| 6 | Estimativa de **0,1 d**: manter? | **Manter como palpite, com ressalva:** o escopo da recomendação (dois lados, formas irmãs, AC4 e 11 mutantes do guardrail) é maior que o texto da linha; se o `@po` quiser 0,1 d firme, cortar o AC4 e as formas F10 e F23 (que o leitor de hoje já reprova por outro caminho em parte) |
| 7 | Texto da linha D-07: ajustar no fechamento para dizer "dos dois blocos" e "chave repetida em qualquer chave"? | **Sim, no fechamento (orquestrador).** Ver "Divergências" |

## Divergências entre a linha D-07 do plano e o código desta árvore

1. A linha fala só do alvo de `ideSync.targets`; as mesmas burlas existem em **`ide.configs`** (F13a, F13b, F24 passam hoje com divergência real; F14b passa com YAML inválido).
2. A linha diz "chave `enabled` duplicada no mesmo alvo (true e depois false)"; qualquer chave repetida no corpo do alvo (`path`, F17) ou em `ide.configs` (F14b) invalida o arquivo do mesmo jeito. A ordem `false` depois `true` já reprovava por acaso (Q5a, RF78-02b).
3. A regra da linha ("reprovar linha não ignorável que não case `chave: valor` sem aspas") **sozinha não fecha** duas formas: `enabled:false` e `enabled: false#x` **casam** a regex de hoje (`:46`, por causa de `:\s*` e de `[^#]*?`); precisam da forma estrita do `:` e da regra do comentário (F19, F20). Medido: ambas passam hoje, e o `js-yaml` lança na primeira e liga o alvo na segunda.
4. A linha diz "o `ide-sync` cai no padrão do script com todos os alvos ligados" para a chave repetida: **confirmado** (`js-yaml` lança "duplicated mapping key"; `index.js:121-123` devolve o padrão; `grep enabled` em `:58-93` mostra `enabled: true` em 8 linhas, a do script e as dos 7 alvos do padrão; não li o objeto inteiro). Para `"gemini":` com `enabled: true` o `js-yaml` liga o alvo, sem lançar.
5. A linha cita "M1 a M4 da REL-FIX-078": a tabela de mutantes está na story `REL-FIX-078`, `:260-263` (M1 `gemini`, M2 `github-copilot`, M3 `.codex` no `AGENTS.md`, M4 sem `ide.configs`), não no gate.
6. A linha D-05 do plano fala em 2364 testes; a base de hoje é **2438** (`npm test` medido em `1d4348e`). Os ACs usam números relativos.
7. A dependência D-05 está concluída (Done, PR #147); não há bloqueio.

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Objetivo e valor claros (problema em linguagem simples e no código, arquivo:linha conferido em `1d4348e`) | OK |
| Relação com o plano e dependência (D-05 concluída; linha `:200`) | OK |
| Arquivos a mudar identificados (um teste e a story); sem variável de ambiente, API nem workflow | OK |
| Referências com seção (gate `RF78-01` e `RF78-02` com linhas; story `REL-FIX-078`; `ide-sync/index.js`) | OK |
| Autocontida: 22 variantes na tabela (cerca de 40 medidas) com resultado de hoje e do protótipo, formas do `yaml` e do `js-yaml` | OK |
| Casos de borda: aspas simples e duplas, espaço antes do `:`, `?`, `<<`, TAB, CRLF, comentário colado, repetição nas duas ordens, raiz repetida; âncora e fluxo já reprovam hoje | OK |
| Teste: vermelho antes do verde (AC8), verde no arquivo real, legítimos verdes, mutantes do guardrail (G1 a G11) | OK |
| Sem invenção (Art. IV): afirmações vêm de leitura ou de execução na cópia; o que não executei está em "Não conferido" | OK |
| CodeRabbit | N/A, mesma prática das stories anteriores (CLI só no WSL do dono) |
| Pendências | sete decisões do `@po`; estimativa não medida; `lint` e `typecheck` da raiz não rodados pelo `@sm`; a contagem de 2438 muda se outra story entrar antes |

`[AUTO-DECISION]` Estender a regra a `ide.configs` e às formas irmãs → motivo: mesma função e mesma classe; medido que passam hoje.
`[AUTO-DECISION]` Chave repetida em qualquer chave do bloco → motivo: F17 invalida o arquivo como a `enabled`.
`[AUTO-DECISION]` Parâmetro de texto nos leitores em vez de arquivo temporário → motivo: não escrever nem tocar `core-config.yaml`; os 2 testes de hoje não mudam.
`[AUTO-DECISION]` Recusar varredura do arquivo inteiro (B) → motivo: 4 escalares em bloco com `:` no texto (`:125-133`, `:229-232`); maior que o achado.
`[AUTO-DECISION]` Aceitar valor com aspas em `path`/`format` → motivo: harmless para a comparação e legítimo (F28); só a chave e o `enabled` são estritos.

## Validação do `@po` (2026-12-12)

**Como conferi:** cópia `git archive HEAD` (`1d4348e`) fora da árvore, `web/node_modules` por link, Node v22.23.5. Nada plantado no worktree: o `core-config.yaml` da cópia foi trocado e restaurado por script (conferido com `cmp` contra o do worktree). Medido na cópia: arquivo **2/2**, pasta `guardrails` **913/913**, `npm test` da raiz **2438/2438** com "Piso de cobertura: OK." (confirma a base do `@sm`). Oráculos: `js-yaml` 4.3.2 (`load`, o leitor do `ide-sync`; "lança" = o `ide-sync` usa o padrão com **todos** os alvos ligados, `index.js:115-123`) e `yaml` 2.9.0 (`parseAllDocuments`). Dois protótipos descartáveis, fora da árvore: **smA** (desenho A mais B' como a story descreve) e **po** (smA mais as decisões abaixo). Refeitas por execução, com o mesmo resultado da tabela do `@sm`: RF78-01a/b/c, RF78-02a/b, F1, F10, F12, F13a/b, F14a/b, F16, F17, F19, F20, F20b, F23, F24, F25, F26, F28, F33 e os controles F29, F30 (CRLF), recuo de 4 e ordem trocada (os dois últimos estavam em "Não conferido" do `@sm`: verdes nos dois protótipos).

### Ataque do `@po` ao desenho A + B'

Cada linha troca **um** trecho do `core-config.yaml` de hoje (contagem 1 conferida por script). `\n`, `\r`, `\t`, `\u00A0` e `\uFEFF` são **escapes** (no arquivo, o caractere; no teste, o escape). Em P7b, `\u0053` são os **seis caracteres** do escape de YAML dentro de aspas duplas (no TypeScript, `'\\u0053'`). "Hoje" = teste real na cópia.

| # | Trecho de hoje → trecho novo | Hoje | `js-yaml` (o `ide-sync`) | smA | po |
|---|---|---|---|---|---|
| P1 | `  redirects: {}\n` → `  "targets":\n    gemini:\n      enabled: true\n  redirects: {}\n` | 2/2 | lança | **passa (burla)** | reprova (`ideSync`) |
| P1b | idem com `  targets :` | 2/2 | lança | **passa (burla)** | reprova |
| P1c | `  configs:\n    vscode: false\n` → `  "configs": {}\n  configs:\n    vscode: false\n` | 2/2 | lança | **passa (burla)** | reprova (`ide`) |
| P1d | `  enabled: true\n  source: .aiox-core/development/agents\n` → mesma coisa com `  enabled: true\n` duas vezes | 2/2 | lança | **passa (burla)** | reprova (`ideSync`, chave `enabled` repetida) |
| P2 | `squadsLocation: squads` → `squadsLocation: squads\n---\nx: 1` | 2/2 | lança (2 documentos) | **passa (burla)** | reprova (`(raiz)`) |
| P3 | `squadsLocation: squads` → `squadsLocation: squads\nmcp: {}` | 2/2 | lança | **passa (burla)** | reprova (`(raiz)`, `mcp` repetida) |
| P4 | `  targets:\n` → `  targets:#x\n` | 2/2 | lança | **passa (burla)** | reprova (`ideSync`) |
| P4b | `ideSync:\n` → `ideSync:#x\n` | 2/2 | lança | **passa (burla)** | reprova (`(raiz)`) |
| P5 | `    # REL-FIX-078` → `    # x\r    vscode:\r      enabled: true\r      path: .vscode\r    # REL-FIX-078` | 2/2 | `vscode` ligado (`ide.configs.vscode` é false) | **passa (burla)** | reprova (divergência real) |
| P5b | `    gemini:\n      enabled: false\n` → `    gemini:\n      enabled: false\n      # x\r      enabled: true\n` | 2/2 | lança | **passa (burla)** | reprova (`enabled` repetida) |
| P6 | `    vscode: false\n` → `    vscode: false\n    \u00A0# x\n` | 2/2 | lança | **passa (burla)** | reprova (`ide.configs`) |
| P6b | `    gemini:\n      enabled: false\n` → o mesmo mais `\u00A0\n` | 2/2 | lança | **passa (burla)** | reprova (`(raiz)`) |
| P7 | `squadsLocation: squads` → `squadsLocation: squads\n? ideSync\n: {}` | 2/2 | lança | **passa (burla)** | reprova (`(raiz)`) |
| P7b | `squadsLocation: squads` → `squadsLocation: squads\n"ide\u0053ync": {}` | 2/2 | lança | **passa (burla)** | reprova (`(raiz)`) |
| P3b | `mcp:\n  enabled: true\n` → `mcp:\n  enabled: true\n  enabled: false\n` | 2/2 | lança | **passa** | **passa (limite; D-08)** |
| P18 | `  source: .aiox-core/development/agents\n` → o mesmo mais `    x: 1\n` | 2/2 | lança | **passa** | **passa (limite; D-08)** |
| P19 | `slashPrefix: AIOX\n` → o mesmo mais `  x: 1\n` | 2/2 | lança | **passa** | **passa (limite; D-08)** |
| P10 | `    gemini:\n` (com `enabled: false`) → `    gemini: # c\n` | 2/2 | igual a hoje | passa | passa (legítimo) |
| P11 | `      enabled: false\n` do `gemini` → `      enabled: false\t# c\n` | 2/2 | igual a hoje | passa | passa (legítimo) |
| P17 | `ideSync:\n` → `# c\nideSync: # c\n` | 2/2 | igual a hoje | passa | passa (legítimo) |
| P20 | `  targets:\n` → `  targets:\t# c\n` | não medido | igual a hoje | passa | passa (legítimo) |
| P8 | `markdownExploder: true` → `%YAML 1.2\n---\nmarkdownExploder: true` | 2/2 | igual a hoje | passa | reprova (custo aceito) |
| P9 | `markdownExploder: true` → `\uFEFFmarkdownExploder: true` | 2/2 | igual a hoje | passa | reprova (custo aceito) |
| P16 | `ide:\n` → `x-a: &a\n  configs:\n    gemini: true\nide:\n  <<: *a\n` | 2/2 | igual a hoje (o `configs` explícito prevalece) | passa | reprova (custo aceito) |

Resultado: o desenho A + B' deixa **15 burlas medidas** (P1 a P7b; todas deixam o `ide-sync` no padrão com tudo ligado, ou ligam um alvo novo), em duas famílias que a story não cobria: (i) os **níveis do caminho** (raiz, `ide`, `ideSync`) não são avaliados; (ii) o leitor **parte e pula linhas diferente do YAML** (`\r` sozinho é quebra de linha para o `js-yaml`; NBSP e BOM são "espaço" para o `\s` do JavaScript e não para o YAML). O protótipo po fecha as 15 reaproveitando a mesma função de nível em três lugares e trocando duas regex e a partição de linhas, e 0 falso positivo no arquivo real e nos legítimos. Sobra uma classe que texto não fecha sem virar parser: YAML inválido em linha **mais funda** fora dos blocos lidos (P3b, P18, P19) → **D-08**. Observação de oráculo: em P5 e P5b o `yaml` 2.9.0 diz "válido" (lê `\r` sozinho como texto do comentário), o `js-yaml` não; o oráculo certo é o `js-yaml`, que é o do `ide-sync`.

### Checklist de 10 pontos

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Título | diz o arquivo, as duas burlas e "só teste" | 1 |
| 2 | Descrição | problema em linguagem simples e no código, linhas conferidas; tabela refeita por execução com o mesmo resultado | 1 |
| 3 | ACs testáveis | AC4 era condicional e AC7 dizia "pelo menos"; corrigidos (AC4 obrigatório e com casos exatos, AC7 com totais exatos 7, 918, 2443) | 0,5 |
| 4 | Escopo | um teste e a story; `.aiox-core/`, `web/src`, `.github/`, `supabase/` e os 2 testes de hoje fora | 1 |
| 5 | Dependências | D-05 concluída; sem bloqueio | 1 |
| 6 | Estimativa | 0,1 d da linha era pouco para dois lados, formas irmãs, 5 testes e 15 mutantes do guardrail; revista para 0,2 d (palpite) | 0,5 |
| 7 | Valor | fecha RF78-01, RF78-02, as formas irmãs do `@sm` e as 15 do `@po` que hoje deixam o `ide-sync` ligar alvo ou cair no padrão | 1 |
| 8 | Riscos | reais e com ação, mas o desenho não previa os níveis do caminho nem a partição de linhas (15 burlas); corrigido no AC4 | 0,5 |
| 9 | Critério de pronto | AC1 a AC12, mutantes A a D, gate de saída | 1 |
| 10 | Alinhamento com o plano | cobre o "Pronto quando" da D-07 e vai além por decisão registrada (abaixo); divergências com a linha listadas pelo `@sm` e conferidas | 0,5 |

**Nota: 8/10. Decisão: GO**, com as correções já aplicadas no texto (AC4, AC5, AC6, AC7, AC8, mutantes, tarefas, File List, estimativa).

Template e executor: formato da casa (como `REL-FIX-078`); executor `@dev`, gate `@qa`, diferentes. CodeRabbit: CLI só no WSL do dono; revisão manual do `@qa`, como nas stories anteriores. Sem UI, sem rota, sem PII (configuração de ferramenta de desenvolvimento). Sem caractere invisível literal nesta story (varredura com o padrão do AC11: 0 achados).

## Decisões do `@po` (prevalecem sobre as propostas do `@sm`)

| # | Decisão | Motivo |
|---|---|---|
| 1 | **Sim**: a regra vale em `ide.configs` e nas formas irmãs (aspas simples, `gemini :`, `? gemini`, `<<: *ext`, `enabled:false`, `false#x`) **e também** nos níveis raiz, `ide` e `ideSync` (AC4a), com linhas partidas, puladas e medidas como o YAML (AC4b) | mesma função e mesma classe; sem os níveis do caminho e a partição do YAML, 15 burlas medidas seguem verdes (tabela acima) |
| 2 | **Qualquer chave**, em cada um dos seis níveis | F17, F14b, P1d e P3 invalidam o arquivo do mesmo jeito que `enabled`; o `Set` por nível é a mesma regra |
| 3 | **AC4 obrigatório e reescrito**: em vez da B' (regex de `ide`/`ideSync` na raiz), a mesma regra de nível na raiz inteira e nos blocos `ide` e `ideSync` | a B' deixa `? ideSync`, escape `"ide\u0053ync"`, `---`, `mcp` repetida e `ideSync:#x` passarem (medido); a regra de nível é a mesma função, não toca escalar em bloco (eles são mais fundos) e dá 0 falso positivo no arquivo real (todas as linhas do recuo 0 são `chave:` ou comentário, conferido) |
| 4 | **Sim**, reprovar chave com aspas legítima, e também `%YAML`, BOM e `<<` legítimo nos níveis lidos | falhar fechado; hoje nenhuma dessas formas existe no arquivo; a mensagem diz bloco e linha; o RF78-03 já aceitou falso positivo do lado seguro. Valor com aspas (`path`, F28) segue aceito |
| 5 | **Sim, parâmetro de texto** (padrão: o arquivo real), partido dentro do leitor pela regra do AC4b | testar amostra sem escrever arquivo nem tocar o `core-config.yaml`; os 2 testes de hoje chamam sem argumento e não mudam (G11 vigia) |
| 6 | **0,2 d** (palpite) | o escopo decidido (seis níveis, partição de linhas, 5 testes, 15 mutantes do guardrail) é maior que o da linha; cortar escopo para caber em 0,1 d deixaria burla conhecida |
| 7 | **Sim**, ajustar a linha D-07 no fechamento (orquestrador), texto em "Texto proposto para o plano" | a linha cita só `ideSync.targets`, só `enabled` e só aspas; o pronto real é mais largo |

`[AUTO-DECISION]` Criar a D-08 para o YAML inválido fora dos blocos lidos → motivo: classe medida (P3b, P18, P19) com dano real (o `ide-sync` liga tudo), que texto não fecha sem virar o parser que a alternativa C recusa; o conserto natural (ler com o pacote `yaml` fora de `guardrails/`) é decisão de onde o teste mora, fora do escopo desta story.
`[AUTO-DECISION]` Não exigir troca do cabeçalho de `childBlock` (`:27`) → motivo: P4 e P4b já reprovam pela regra de nível (medido); menos linha trocada no AC7.

## Pendências registradas

- **D-08 (nova, proposta):** YAML inválido em linha mais funda fora de `ide.configs` e `ideSync.targets` (P3b, P18, P19) passa verde no guardrail de texto e faz o `ide-sync` usar o padrão com tudo ligado. Texto da linha abaixo.

## Texto proposto para o plano (o `@po` não edita o plano)

**Ajuste da linha D-07 (no fechamento):** na coluna Tarefa, trocar "reprovar linha não ignorável que não case `chave: valor` sem aspas e chave repetida no mesmo bloco" por "reprovar, na raiz, em `ide`, `ide.configs`, `ideSync`, `ideSync.targets` e no corpo de cada alvo, linha não ignorável que não case `chave: valor` sem aspas, chave repetida (qualquer chave) e valor com `#` colado, com as linhas partidas e puladas como o YAML (`\r` sozinho, NBSP)"; Est. **0,2 d**; Pronto quando: "As duas formas e as irmãs (dos dois blocos e dos níveis do caminho) reprovam com mensagem que diz o bloco e a chave; M1 a M4 da REL-FIX-078 seguem vermelhos; o `core-config.yaml` de hoje segue verde; arquivo 2 → 7 testes; lint, typecheck e test verdes".

**Linha nova (6 colunas, 7 barras):**

| D-08 | `core-config.yaml` válido para o leitor do `ide-sync`, o que sobra da `REL-FIX-085` (D-07): o guardrail por texto só lê a raiz, `ide`, `ide.configs`, `ideSync`, `ideSync.targets` e os corpos dos alvos; YAML inválido em linha mais funda fora desses blocos (chave repetida em `mcp`, linha funda sob um escalar) passa verde, e o `ide-sync` cai no padrão do script com todos os alvos ligados (medido com `js-yaml` 4.3.2 em cópia: P3b, P18 e P19 da story). Conserto proposto: um teste fora de `guardrails/` que lê o arquivo com o pacote `yaml` (dependência direta do `web`, chave única) e reprova erro ou mais de um documento; a pasta `guardrails` e a regra de `guardrails-sem-import` não mudam. Ressalva medida: o `yaml` 2.9.0 lê `\r` sozinho como texto de comentário e o `js-yaml` como quebra de linha (P5b), por isso o guardrail de texto segue valendo. Baixa prioridade | `@architect` decide onde o teste mora; `@dev` `@qa` | D-07 | 0,1 d | Chave repetida em `mcp` e linha funda sob escalar reprovam; o `core-config.yaml` de hoje segue verde; nenhum teste da pasta `guardrails` muda; lint, typecheck e test verdes |

## Não conferido (registro do `@po`)

- `npm run lint` e `npm run typecheck` da raiz: não rodados (só teste e protótipos; a story não muda código).
- Os protótipos não são a implementação: não escrevi os 5 testes nem medi as mensagens finais; os mutantes G12 a G15 foram raciocinados sobre o protótipo po, não aplicados um a um.
- `ide-sync` de verdade não executado (sem `fs-extra`); o dano foi inferido do `js-yaml` 4.3.2 e de `index.js:115-123`.
- P20 não foi rodado contra o teste de hoje (só nos protótipos e no `js-yaml`). Formas fora da tabela (tags `!!`, `yes`/`no`, chaves fora de ASCII, `\u2028`) não medidas por mim.
- CI, outros Node e CodeRabbit: não executados.

## File List

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts` | Iteração 2: 322 → 422 linhas (`git diff --numstat dfbb4bd`: +119 −19); regra de U+000D sozinho (`rejectLoneCr`, chamada nos dois leitores); recorte embutido `CORE_CONFIG_RECORTE` como base de `variant` e `section`; AC5 com as contagens sobre o recorte e o arquivo real aprovado, com `claude-code` nos dois mapas; amostras novas para TEST-RF85-01 e TEST-RF85-03; cabeçalho corrigido (TEST-RF85-02). Iteração 1: 108 → 322 linhas (`git diff --numstat 1d4348e`: +231 −17). Comentário de método, limites e custo no cabeçalho (AC6); `isIgnorable`, `indentOf` e a partição de linhas como o YAML (AC4b); `show` (escape do que não é ASCII visível na mensagem); `directChildren` com nome do bloco, regra de forma, de recuo, de repetição e de comentário; `ideConfigs` e `ideSyncTargets` com parâmetro de texto (padrão: o arquivo real) e a regra na raiz, em `ide` e em `ideSync` (AC4a); auxiliares `variant`, `section`, `rejection`, `unrejected`; 5 testes novos `REL-FIX-085 AC1` a `AC5`. Os 2 testes de hoje sem edição |
| `docs/stories/REL-FIX-085.guardrail-ide-config-reprova-chave-com-aspas-e-chave-repetida-so-teste.md` | status, caixas, File List, Dev Agent Record, Change Log |

Nada em `.aiox-core/` (nem `core-config.yaml`), `web/src`, `.github/`, `supabase/` nem em outro teste.

## Dev Agent Record

**Agente:** `@dev` (Dex), Claude Opus 5.5, 2026-12-12, modo YOLO. Worktree `wt-d07`, branch `local/d07`, sobre `f0514cd` (base `1d4348e`). Node v22.23.5. Evidências fora da árvore: `/tmp/claude-0/s/720494000742/scratchpad/dev-d07/` (saídas de vermelho, verde, mutantes, gate e os scripts).

### Commits

| Hash | Mensagem |
|---|---|
| `e668637` | `test(ide): amostras do guardrail do core-config.yaml (aspas, chave repetida, níveis do caminho) em vermelho [D-07]` (refatoração dos leitores com parâmetro de texto, sem mudar comportamento, mais os 5 testes) |
| `a7bba30` | `test(ide): guardrail do core-config.yaml reprova chave com aspas, chave repetida e as formas irmãs [D-07]` (a regra) |
| `4338f38` | `test(ide): reforço das amostras do guardrail do core-config.yaml contra mutantes próprios [D-07]` (R1 a R4, ver "Mutantes próprios") |
| (este) | `docs(story): REL-FIX-085 implementada, aguardando gate do @qa [D-07]` |

### Contagens (antes → depois)

| Medida | Antes (`f0514cd`) | Depois |
|---|---|---|
| `grep -c '^test('` do arquivo | 2 | 7 |
| `grep -c 'assert\.'` do arquivo | 10 | 26 |
| arquivo isolado (`node --test`) | 2/2 | 7/7 |
| pasta `web/tests/unit/guardrails/*.test.ts` | 913/913 | 918/918 |
| `npm test` da raiz | 2438/2438, "Piso de cobertura: OK." | **2443/2443**, 0 skipped, 0 todo, "Piso de cobertura: OK." (`src/lib/**` 95,06% linhas; `src/app/api/**` 93,95% linhas) |

`skip`, `todo` e `only` no arquivo: 0. Imports: só `node:assert/strict`, `node:fs`, `node:path` e `node:test` (AC9); `guardrails-sem-import.test.ts` verde sem edição (dentro dos 918).

### Vermelho e verde

- **Vermelho** (`e668637`, leitor de hoje com o parâmetro de texto): 3/7. Passam os 2 de hoje e `AC5`; caem `AC1` (RF78-01a/b/c, F1, F10, F13a/b, F19, F23, F24 "passou"; F26 reprova sem o bloco na mensagem), `AC2` (RF78-02a, F16, F17, F14b, F12 com aspas "passou"; RF78-02b e F14a só por divergência; F12 sem aspas só pela mensagem antiga do `childBlock`, "chave gemini repetida no recuo 4"), `AC3` (F20 "passou"; F20b só por divergência) e `AC4` (as 15 "passou"). É o resultado da tabela da story.
- **Verde** (`a7bba30`): 7/7.

### Linhas trocadas (AC7)

`git diff -U0 1d4348e` do arquivo: 17 linhas `-`, todas na lista do AC7 (números da base): `:21` `isIgnorable` e `:22` `indentOf` (AC4b, estritos); `:41`, `:44` a `:47` `directChildren` (assinatura com nome do bloco e `deeper`; o `continue` de recuo diferente e o `if (match)` que pulava a linha viram reprovação); `:57` `configLines` vira `yamlLines` (`\r\n`, `\r` ou `\n`); `:59`, `:60`, `:62`, `:65` (`ideConfigs`) e `:71`, `:72`, `:74`, `:76`, `:81` (`ideSyncTargets`): parâmetro de texto e nome do bloco nas chamadas. **Corrigido na iteração 2:** na iteração 1, a frase "nenhuma troca afrouxa" era falsa. A troca de `:57` (partição em U+000D sozinho) fez o novo leitor aprovar 51 textos que o antigo reprovava por acaso (a comparação em massa do `@qa`, TEST-RF85-03; todos com U+000D sozinho, 18 deles com o `js-yaml` lançando). Com a regra de U+000D sozinho da iteração 2 (U+000D não seguido de U+000A reprova antes da partição, nos dois leitores), os 51 textos reconstruídos a partir de `qa-d07/mass-looser-*.txt` reprovam todos, 51 de 51, com `U+000D sozinho na linha N` (0 aprovados; ver "Iteração 2"). Daí em diante, nenhuma troca afrouxa: toda linha que a leitura de hoje aceitava e que o novo leitor também aceita dá o mesmo valor (AC5); as demais reprovam. Os 2 testes de hoje (`:87-108` da base) não aparecem no diff.

### Mutantes (cada um sozinho, cópia `git archive HEAD` fora da árvore, `web/node_modules` por link; cópia conferida igual ao `HEAD` depois de cada rodada)

**A) Arquivo de configuração** (`falhou/total` do arquivo; mensagem = a do teste de hoje `(a)`, que lê o arquivo mutado; os testes novos também caem porque as amostras deixam de achar o trecho no arquivo mutado):

| Mutante | Falhou | Mensagem |
|---|---|---|
| RF78-01a | 7/7 | `bloco ideSync.targets: fora de "chave: valor" sem aspas:     "gemini":` |
| RF78-01b | 7/7 | `bloco ideSync.targets: fora de "chave: valor" sem aspas:     'gemini':` |
| RF78-01c | 7/7 | `bloco ideSync.targets: fora de "chave: valor" sem aspas:     'github-copilot':` |
| RF78-02a | 7/7 | `bloco ideSync.targets.gemini: chave enabled repetida` |
| RF78-02b | 5/7 | idem |
| F1 | 7/7 | `bloco ideSync.targets: ... gemini :` |
| F10 | 7/7 | `bloco ideSync.targets: ... ? gemini` |
| F12 | 7/7 | `bloco ideSync.targets: ... "gemini":` |
| F13a / F13b | 6/7 | `bloco ide.configs: ... "gemini": true` / `'gemini': true` |
| F14a / F14b | 6/7 | `bloco ide.configs: chave gemini repetida` |
| F16 | 7/7 | `bloco ideSync.targets.gemini: chave enabled repetida` |
| F17 | 7/7 | `bloco ideSync.targets.codex: chave path repetida` |
| F19 | 7/7 | `bloco ideSync.targets.gemini: ... enabled:false` |
| F20 / F20b | 7/7 | `ideSync.targets.gemini.enabled não é true/false: false#x` / `true#x` |
| F23 | 7/7 | `bloco ideSync.targets: ... <<: *ext` |
| F24 | 6/7 | `bloco ide.configs: ... gemini : true` |
| F26 | 7/7 | `bloco (raiz): ... \u{9}enabled: false` |
| F25 | 7/7 | `bloco (raiz): ... "ideSync":` |
| P1 / P1b | 7/7 | `bloco ideSync: ... "targets":` / `targets :` |
| P1c | 6/7 | `bloco ide: ... "configs": {}` |
| P1d | 7/7 | `bloco ideSync: chave enabled repetida` |
| P2 | 7/7 | `bloco (raiz): ... ---` |
| P3 | 7/7 | `bloco (raiz): chave mcp repetida` |
| P4 | 7/7 | `bloco ideSync: ... targets:#x` |
| P4b | 7/7 | `bloco (raiz): ... ideSync:#x` |
| P5 | 4/7 | `vscode: ideSync true x ide.configs false` (divergência real) |
| P5b | 5/7 | `bloco ideSync.targets.gemini: chave enabled repetida` |
| P6 | 6/7 | `bloco ide.configs: ... \u{a0}# x` |
| P6b | 7/7 | `bloco (raiz): ... \u{a0}` |
| P7 | 7/7 | `bloco (raiz): ... ? ideSync` |
| P7b | 7/7 | `bloco (raiz): ... "ide\u0053ync": {}` (os seis caracteres do escape) |

Todas as amostras também estão nos testes `REL-FIX-085 AC1` a `AC4` (sobre o arquivo real com um trecho trocado), com a mensagem conferida.

**B) Guardrail** (só o arquivo de teste mutado; `falhou/total`, testes que caem, primeira falha):

| Mutante | Falhou | Cai | Primeira falha |
|---|---|---|---|
| G1 sem forma em `ide.configs` | 2/7 | AC1, AC4 | `F13a: passou` |
| G2 sem forma em `ideSync.targets` | 2/7 | AC1, AC2 | `RF78-01a: passou` |
| G3 sem forma no corpo | 1/7 | AC1 | `F19: mensagem sem bloco ideSync.targets.gemini:` (cai em `readBoolean`) |
| G4 sem repetição no corpo | 2/7 | AC2, AC4 | `RF78-02a: passou` |
| G5 sem repetição em `ide.configs` | 1/7 | AC2 | `F14a: mensagem sem bloco ide.configs: chave gemini repetida` |
| G6 sem repetição de alvo | 1/7 | AC2 | `F12: mensagem sem bloco ideSync.targets: chave gemini repetida` (só a mensagem antiga do `childBlock`) |
| G7 `:\s*` de volta | 2/7 | AC1, AC4 | `F19: passou` |
| G8 corte em qualquer `#` | 1/7 | AC3 | `F20: passou` |
| G9 aspas aceitas na chave | 3/7 | AC1, AC2, AC4 | `RF78-01a: ... ideSync.targets.gemini sem corpo` |
| G10a mensagem sem a chave | 2/7 | AC2, AC4 | `RF78-02a: mensagem sem ...` |
| G10b mensagem sem o bloco | 2/7 | AC2, AC4 | idem |
| G11 texto padrão `''` | 2/7 | os 2 de hoje | `core-config.yaml sem o bloco ide:` |
| G12 sem a regra na raiz | 2/7 | AC1, AC4 | `F26: mensagem sem bloco (raiz):` |
| G13 sem a regra em `ide` e `ideSync` | 1/7 | AC4 | `P1: passou` (G13a só `ide`: `P1c: passou`; G13b só `ideSync`: `P1: passou`) |
| G14 `/\r?\n/` de volta | 1/7 | AC4 | `P5: mensagem sem vscode: ideSync true x ide.configs false` |
| G15 `isIgnorable` com `\s` | 1/7 | AC4 | `P6: passou` |

**Mutantes próprios:** X1 `indentOf` com `trimStart` 2/7 (AC1, AC4); X6 `show` sem escape 2/7 (AC1, AC4); X7 raiz sem filtrar linhas ignoráveis 7/7. **Vivos na primeira rodada:** X2 (linha mais funda aceita em todo nível), X3 (sem a checagem de recuo), X4 (sem checar valor na linha do nome do alvo), X5 (valor com `trim()`, que come NBSP). Não equivalentes: conferi com o `js-yaml` 4.3.2 que as formas que só eles deixam passar quebram o `ide-sync` (R1, R2 e R3 lançam "bad indentation"; R4 lê `enabled` como o texto `false` + NBSP, ligado). Reforço em `4338f38`: R1 (recuo menor no corpo), R2 (linha mais funda em `ide.configs`) e R3 (NBSP antes do `#` no nome do alvo) no AC1, R4 (`enabled: false` + NBSP) no AC3. Depois do reforço: X2 1/7 (`R2: passou`), X3 1/7 (R1), X4 1/7 (`R3: passou`), X5 1/7 (`R4: passou`). **0 vivos.**

**C) Legítimos:** F28, F29, F30, F33, P10, P11, P17, P20, recuo de 4 (`ide.configs` e `ideSync.targets`, nomes e corpos), ordem trocada (bloco `gemini` inteiro movido para antes de `claude-code`) e o arquivo real: verdes no `REL-FIX-085 AC5`, mesmo mapa de hoje (9 chaves, 7 alvos, só `claude-code` ligado).

**D) Controles da REL-FIX-078:** M1 6/7 (`gemini: ideSync true x ide.configs false`); M2 3/7 (`github-copilot: ideSync true x ide.configs false`); M3 1/7 (o `(b)`: `AGENTS.md:52: - Skills: \`.codex/skills\``); M4 6/7 (`core-config.yaml sem ide.configs`). Todos vermelhos.

**Limite e custo declarados (AC6), medidos na cópia:** P3b e P19 passam (0/7) e P18 deixa os 2 testes de hoje verdes (só o `AC1` cai, porque a amostra F23 deixa de achar o trecho): é o limite D-08. P8 (`%YAML`), P9 (BOM) e P16 (`<<` legítimo em `ide`) reprovam com `bloco (raiz)` / `bloco ide` e a linha: é o custo.

### Gate local (raiz do worktree, depois do último commit de código)

`npm run lint` exit 0; `npm run typecheck` exit 0; `npm test` 2443/2443, "Piso de cobertura: OK."; `npm run check:migrations` PASS (45 arquivos ativos, nenhuma migration tocada). AC11: `rg -nP` com o padrão do AC11 nos dois arquivos tocados: 0 achados; TAB e CR literais no arquivo de teste: 0 (só escapes `\t`, `\r`, `\u{00A0}`).

### Desvios em relação à story

1. **F26 reprova em `(raiz)`, não em `ideSync.targets`.** Com o recuo contado só por espaço (AC4b), `\tenabled: false` começa na coluna 0: fecha o bloco `ideSync` e a raiz reprova a linha. A mensagem tem o bloco e a linha (`\u{9}enabled: false`); o G3 morre por F19.
2. **F12 com aspas reprova pela forma** (`bloco ideSync.targets: fora de "chave: valor" sem aspas: "gemini":`), não por "chave repetida": a linha com aspas não chega a ser lida como chave. Para o AC2 conferir a mensagem de repetição de alvo (e matar o G6), acrescentei **F12 sem aspas** (alvo `gemini` repetido), dentro do "com ou sem aspas" do AC2.
3. **A mensagem cita o conteúdo da linha, não o número.** Os blocos são listas de linhas sem número (`childBlock` de hoje); a linha vem com o que não é ASCII visível como escape (`\u{9}`, `\u{a0}`, `\u{feff}`), para TAB, NBSP e BOM aparecerem. A mensagem de recuo é `bloco X: recuo fora do nível: <linha>`; a de alvo com valor, `bloco ideSync.targets: alvo <nome> com valor na linha do nome`.
4. **Quatro amostras a mais** (R1 a R4) dentro de `AC1` e `AC3`, por mutantes próprios vivos; nenhum teste de topo a mais (continuam 5).
5. **A refatoração dos leitores entrou no commit vermelho** (precisa dela para as amostras compilarem); o comportamento de hoje ficou igual nele (os 2 testes de hoje e o `AC5` verdes no vermelho).
6. **AC10:** `git diff --stat origin/main` mostra também arquivos de outras stories porque o `origin/main` local andou depois de `1d4348e`; contra a base `1d4348e` o diff tem só o arquivo de teste e esta story.

### Não conferido

- CodeRabbit (CLI só no WSL do dono), CI do GitHub e Node diferente de v22.23.5.
- `ide-sync` de verdade não executado; o dano das formas R1 a R4 foi conferido só com o `js-yaml` 4.3.2 (o leitor que o `ide-sync` usa), não com o `yaml` 2.9.0.
- Formas fora das tabelas (tags `!!`, `yes`/`no`, chave fora de ASCII, `\u2028` como quebra) não medidas por mim; `\u2028` dentro de uma linha lida reprova pela forma (o `.` da regex não o aceita), mas não fiz amostra.
- Tempos: máquina compartilhada, não valem como medida.
- O rebase sobre o `main` atual fica com o orquestrador; o total de 2443 vale para a base `1d4348e`.

### Iteração 2 (decisão do `@po` pós-gate)

**Agente:** `@dev` (Dex), Claude Opus 5.5, 2026-12-12, modo YOLO. Worktree `wt-d07`, branch `local/d07`, cabeça de partida `ad0c204` (código igual a `dfbb4bd`), sobre o `main` `7db5ecb`; sem rebase e sem push. Node v22.23.5. Evidências fora da árvore: `/tmp/claude-0/s/720494000742/scratchpad/dev-d07/it2/` (vermelho, verde, mutantes, controles, fidelidade do recorte, sondas, gate e os scripts em `scripts/`).

| Hash | Mensagem |
|---|---|
| `0a22d48` | `test(ide): amostras da iteração 2 do guardrail do core-config.yaml sobre recorte embutido, U+000D sozinho em vermelho [D-07]` |
| `89d02ce` | `test(ide): guardrail do core-config.yaml reprova U+000D sozinho; cabeçalho corrigido [D-07]` |
| (este) | `docs(story): REL-FIX-085 iteração 2 implementada, aguardando gate do @qa [D-07]` |

**O que mudou (itens 1 a 4 da instrução do `@po`):**

1. **U+000D sozinho reprova (TEST-RF85-03).** A função nova `rejectLoneCr` procura U+000D não seguido de U+000A e reprova com `U+000D sozinho na linha N (o js-yaml parte a linha nele, o pacote yaml não)`. N é 1-based e contado como o YAML conta: as linhas do trecho antes do U+000D, partidas por `yamlLines`. Ela é chamada na primeira linha de `ideConfigs` e de `ideSyncTargets`, antes de `yamlLines`, que fica como estava. No `REL-FIX-085 AC4`, P5 espera `U+000D sozinho na linha 36` e P5b, `U+000D sozinho na linha 34`. Há quatro amostras novas com o comentário TEST-RF85-03: U+000D sozinho no recuo de `    codex:` (linha 28); o mesmo no `gemini` com `enabled: true` (linha 32); U+000D sozinho no fim de `format:` do `claude-code`, no lugar do U+000A antes de `    codex:` (linha 27); e o recorte inteiro com U+000D no lugar de cada U+000A (linha 1).
2. **Amostras sobre texto embutido (TEST-RF85-04).** A constante `CORE_CONFIG_RECORTE` é um array de linhas unido por U+000A, com um elemento vazio no fim para reproduzir o U+000A final do arquivo. Traz as linhas 1, 45 a 61 (`ide:` inteiro, mais `mcp:` e `  enabled: true`), 309 a 347 (`ideSync:` inteiro até o fim de `validation`, com o comentário `# REL-FIX-078`) e 396 (`squadsLocation: squads`) do `core-config.yaml` de hoje. `variant` e `section` usam o recorte como base. A mensagem de `variant` cita o trecho da amostra e diz para atualizar "essa amostra ou o recorte". Todas as amostras do AC1 ao AC5 têm o mesmo trecho de origem e de destino de antes. No `REL-FIX-085 AC5`, as contagens (9 chaves, 7 alvos, só `claude-code` ligado) e o mapa de referência dos legítimos passam a ser medidos sobre o recorte; sobre o arquivo real, o AC5 afirma que os dois leitores o aprovam (sem lançar) e que `claude-code` está nos dois mapas. O nome dos 5 testes não mudou.
3. **Três amostras (TEST-RF85-01).** No `AC1`, `    ? gemini: false` em `ide.configs` (Q10), que espera `bloco ide.configs: fora de "chave: valor" sem aspas:` e `? gemini: false`. No `AC4`, `  targets: x` (Q18), que espera `core-config.yaml sem ideSync.targets`; `  configs: {}` (Q18), que espera `core-config.yaml sem ide.configs`; e a linha ` x: 1`, com um espaço de recuo, antes de `markdownExploder: true` (Q28), que espera `bloco (raiz): recuo fora do nível:` e `markdownExploder: true`. As três passavam no leitor de `dfbb4bd`: elas matam mutantes, não mudam a regra.
4. **Cabeçalho (TEST-RF85-02).** (a) A frase da partição diz agora que CRLF e LF partem a linha e que U+000D sozinho reprova antes, em qualquer ponto. (b) O item de âncora ou alias em "Segue sem ver" diz: em `enabled` do corpo e nos valores de `ide.configs`, reprovam por `readBoolean`; nos demais valores lidos, passam, como passam aspas abertas, `? x` como valor e U+0085 ou U+3000 depois do valor (D-08). (c) "Custo" acrescenta `? chave`, âncora ou tag antes da chave e U+000D sozinho em qualquer ponto. (d) Uma frase diz que as amostras partem do recorte embutido e que o arquivo real segue lido pelos testes da `REL-FIX-078` e pelo AC5. Medi por sonda as frases novas, num teste temporário só na cópia (`it2/header-probe.txt`). Âncora `&a` e tag `!!str` antes da chave em `ide.configs` reprovam pela forma, e `? gemini:` no nível do alvo também. Alias sem âncora reprova por `readBoolean` em `enabled` e em `ide.configs`. Passam: alias sem âncora em `format`, `zz: "a` antes de `ideSync:`, `? x` em `path`, U+0085 e U+3000 depois de `{}` em `redirects`, e o recorte em CRLF.

**Fidelidade do recorte (conferida por script, `it2/scripts/fidelity.mjs`, em 2026-12-12 contra o `core-config.yaml` do worktree, cujo último commit é `244d0d1`):** 58 linhas mais o elemento vazio final; 0 diferença linha a linha contra as linhas 1, 45 a 61, 309 a 347 e 396 do arquivo real, que tem 396 linhas e termina em U+000A. `js-yaml` 4.3.2 sobre o recorte: `ide` e `ideSync` iguais aos do arquivo real. Pacote `yaml` 2.9.0 sobre o recorte: 0 erro.

**Vermelho e verde:** em `0a22d48`, o arquivo fica em **6/7**: só o `AC4` cai, pelo motivo certo. P5 e P5b vêm com a mensagem antiga (`vscode: ideSync true x ide.configs false` e `bloco ideSync.targets.gemini: chave enabled repetida`), sem `U+000D sozinho`, e as quatro amostras novas de U+000D sozinho dão "passou". O recorte e as amostras de Q10, Q18 e Q28 já nascem verdes (`it2/red.txt`). Em `89d02ce`, o arquivo fica em **7/7** (`it2/green.txt`), com os números de linha 36, 34, 28, 32, 27 e 1 conferidos pelas mensagens.

**Linhas `-` da iteração 2** (`git diff -U0 dfbb4bd HEAD` do arquivo de teste: +119 −19; números de `dfbb4bd`):

| Linha(s) `-` | O que era | O que a substitui |
|---|---|---|
| `:14` | comentário da partição (`\r` sozinho parte a linha) | comentário: CRLF e LF partem; U+000D sozinho reprova antes (item 4a) |
| `:18-19` | comentário "âncora ou alias em valor (reprovam por `readBoolean`...)" | comentário corrigido (item 4b) |
| `:21-22` | comentário de custo | o mesmo custo mais `? chave`, âncora ou tag antes da chave, U+000D sozinho e a frase do recorte (itens 4c e 4d) |
| `:145` | comentário "amostras = o core-config.yaml real" | comentário "amostras = o recorte embutido" |
| `:148` | `variant(..., base = coreConfig)` | `base = CORE_CONFIG_RECORTE` |
| `:150` | `assert.equal(count, 1, ...)` com mensagem sobre o `core-config.yaml` | o mesmo `assert.equal(count, 1, ...)`, com mensagem que cita o recorte e manda atualizar a amostra |
| `:154`, `:156-157` | `section` sobre `coreConfig` (e o comentário) | `section` sobre `CORE_CONFIG_RECORTE` |
| `:266`, `:268` | trecho esperado de P5 e P5b | `U+000D sozinho na linha 36` / `34` (as duas amostras seguem na lista e seguem reprovando) |
| `:282-285` | leitura do arquivo real e `assert.equal` de 9 chaves e 7 alvos | os mesmos dois `assert.equal`, sobre o recorte; mais dois `assert.ok` no arquivo real (os dois leitores aprovam, `claude-code` nos dois mapas) |
| `:288` | `today = read(coreConfig)` | `today = read(CORE_CONFIG_RECORTE)` |
| `:295` | F30 sobre o arquivo real em CRLF | F30 sobre o recorte em CRLF |

Nenhuma asserção saiu sem equivalente: `grep -c 'assert\.'` foi de 26 para 29, e cada `assert` trocado continua com a mesma verificação, sobre o recorte. Os dois `assert.deepEqual` de "só `claude-code`" (`:286-287`) não mudaram de texto; mudou o que medem, agora o recorte, por decisão do `@po` (o estado do arquivo real não é objeto do guardrail). Nenhuma das trocas afrouxa. O leitor é o mesmo código, com uma reprovação a mais (`rejectLoneCr`). O arquivo real continua passando pelos dois leitores e por todas as regras de forma no teste `(a)`, no `(b)` e no AC5. Medi isso aplicando ao `core-config.yaml` **real** da cópia, uma por vez, as 35 formas da família A (RF78, F, P) e as quatro de U+000D sozinho: **todas** deixam vermelhos o teste `(a)` da `REL-FIX-078` e o AC5 (2/7 ou 3/7; `it2/real-file-family-a.txt`). Nas formas de U+000D sozinho, a mensagem traz a linha do arquivo real (`codex` na 318). Os 2 testes da `REL-FIX-078` estão iguais byte a byte (`:122-143` de `dfbb4bd` contra `:138-159`). Imports: só `node:assert/strict`, `node:fs`, `node:path` e `node:test`. Sem `.skip(`, `.todo(` nem `.only(`. Os 51 textos do `@qa` (`qa-d07/mass-looser-*.txt`, reconstruídos sobre o arquivo real, com 0 linha de origem que não casasse) reprovam todos no leitor da iteração 2 (0 aprovados; 18 com o `js-yaml` lançando e 33 com o `js-yaml` lendo o mesmo mapa: estes 33 entram no custo declarado de U+000D sozinho; `it2/qa-looser-recheck.txt`).

**Contagens:** `grep -c '^test('` dá **7**. Arquivo isolado: **7/7**. Pasta `web/tests/unit/guardrails/*.test.ts`: **920/920**. `npm test` da raiz: **2445/2445**, 0 skipped, 0 todo, "**Piso de cobertura: OK.**". `npm run lint` exit 0, `npm run typecheck` exit 0, `npm run check:migrations` PASS (45 arquivos ativos). Varredura de caractere de controle ou invisível literal no arquivo de teste depois de cada gravação (padrão do AC11, mais os controles de U+0000 a U+001F, U+007F, U+0085 e TAB): 0 achado.

**Mutantes** (cada um sozinho, em cópia `git archive HEAD` fora da árvore, com `web/node_modules` por link; cópia conferida com `cmp` igual ao worktree depois da rodada; `it2/mutants.txt`):

| Mutante | Falhou | Cai | Primeira falha |
|---|---|---|---|
| G1 sem forma em `ide.configs` | 2/7 | AC1, AC4 | `F13a: passou` |
| G2 sem forma em `ideSync.targets` | 2/7 | AC1, AC2 | `RF78-01a: passou` |
| G3 sem forma no corpo | 1/7 | AC1 | `F19: mensagem sem bloco ideSync.targets.gemini: ...` |
| G4 sem repetição no corpo | 1/7 | AC2 | `RF78-02a: passou` |
| G5 sem repetição em `ide.configs` | 1/7 | AC2 | `F14a: mensagem sem bloco ide.configs: chave gemini repetida` |
| G6 sem repetição de alvo | 1/7 | AC2 | `F12: mensagem sem bloco ideSync.targets: chave gemini repetida` |
| G7 `:\s*` de volta | 2/7 | AC1, AC4 | `F19: passou` |
| G8 corte em qualquer `#` | 1/7 | AC3 | `F20: passou` |
| G9 aspas aceitas na chave | 3/7 | AC1, AC2, AC4 | `RF78-01a: ... ideSync.targets.gemini sem corpo` |
| G10a mensagem sem a chave | 2/7 | AC2, AC4 | `RF78-02a: mensagem sem ...` |
| G10b mensagem sem o bloco | 2/7 | AC2, AC4 | idem |
| G11 texto padrão `''` | 2/7 | os 2 da `REL-FIX-078` | `core-config.yaml sem o bloco ide:` |
| G12 sem a regra na raiz | 2/7 | AC1, AC4 | `F26: mensagem sem bloco (raiz): ...` |
| G13 sem a regra em `ide` e `ideSync` | 1/7 | AC4 | `P1: passou` (G13a `P1c: passou`; G13b `P1: passou`) |
| G14 `/\r?\n/` de volta | **0/7** | - | **equivalente** (prova abaixo) |
| G15 `isIgnorable` com `\s` | 1/7 | AC4 | `P6: passou` |
| **G16** sem a regra de U+000D sozinho | 1/7 | AC4 | `P5: mensagem sem U+000D sozinho na linha 36` |
| X2 linha mais funda aceita em todo nível | 1/7 | AC1 | `R2 ...: passou` |
| X3 sem a checagem de recuo | 2/7 | AC1, AC4 | `R1 ...: mensagem sem ... recuo fora do nível` |
| X4 sem checar valor na linha do nome do alvo | 1/7 | AC1 | `R3 ...: passou` |
| X5 valor com `trim()` | 1/7 | AC3 | `R4 ...: passou` |
| **Q10** prefixo `? ` aceito | 1/7 | AC1 | `Q10 ? gemini: false em ide.configs: passou` |
| **Q18** cabeçalho do `childBlock` aceita qualquer coisa depois do `:` | 1/7 | AC4 | `Q18 targets: x: passou` |
| **Q28** raiz só no recuo 0 | 1/7 | AC4 | `Q28 x: 1 recuado antes da primeira linha: passou` |
| M1 `gemini` ligado só no `ideSync` | 1/7 | `REL-FIX-078 (a)` | `gemini: ideSync true x ide.configs false` |
| M2 `github-copilot` ligado só no `ideSync` | 1/7 | `REL-FIX-078 (a)` | `github-copilot: ideSync true x ide.configs false` |
| M3 `.codex/skills` em `AGENTS.md:52` | 1/7 | `REL-FIX-078 (b)` | `AGENTS.md:52: - Skills: \`.codex/skills\`` |
| M4 sem `ide.configs` | 2/7 | `REL-FIX-078 (a)`, AC5 | `core-config.yaml sem ide.configs` |

Mutantes próprios a mais, além dos que o `@po` pediu: G16d (a linha do U+000D fixa em 1) morre em 1/7 no AC4 (`P5: ... linha 36`). G16b (regra só em `ideConfigs`) e G16c (regra só em `ideSyncTargets`) ficam em 0/7, e são **equivalentes no veredito**. Todo texto passa pelos dois leitores, em sequência: no `rejection` das amostras e no teste `(a)` do arquivo real. Então basta a regra em um deles para o texto reprovar. G16c só pode trocar a mensagem, se `ideConfigs` reprovar antes por outro motivo.

**G14 equivalente (prova).** `yamlLines` é chamada em três lugares, e em todos o texto não tem U+000D sozinho. Em `ideConfigs` e `ideSyncTargets` ela vem logo depois de `rejectLoneCr(text)`, que reprova todo texto com U+000D não seguido de U+000A. Em `rejectLoneCr`, ela recebe o trecho antes do **primeiro** U+000D sozinho, que por construção não tem nenhum. Num texto sem U+000D sozinho, todo U+000D faz parte de um par U+000D U+000A. Aí `/\r\n|\r|\n/` e `/\r?\n/` partem nos mesmos pontos: os dois consomem o par inteiro como um separador, e o U+000A solto como outro. Logo as duas partições dão o mesmo array em todo texto que chega a elas. Medido: 0/7.

**Controles de aceite do item 2** (o `core-config.yaml` da cópia editado, um por vez, com o arquivo de teste da iteração 2 e, para comparar, com o de `ad0c204`; `it2/controls.txt`):

| Controle | Iteração 2 | Antes (`ad0c204`) |
|---|---|---|
| `gemini` ligado nos dois lados (`ide.configs` e `ideSync.targets`) | **7/7** | 2/7 (caem AC1 a AC5) |
| alvo novo `zed` desligado (o `ide.configs` já tem `zed: false`) | **7/7** | 6/7 (cai AC5) |
| comentário `# REL-FIX-078` removido | **7/7** | 5/7 (caem AC4, AC5) |
| `squadsLocation: squads` trocado por `squadsLocation: packs` | **7/7** | 6/7 (cai AC4) |

**Desvios da iteração 2:**

1. **A mensagem de `variant` diz qual amostra atualizar pelo trecho que ela troca, não pelo id.** `variant` não recebe o id da amostra, e passá-lo mudaria todas as linhas de amostra (muitas linhas `-` a mais). O trecho, escapado por `show`, identifica a amostra sem ambiguidade.
2. **Primeira medição do controle `squadsLocation` não valia como controle.** Com `squads-novo`, o trecho antigo `squadsLocation: squads` continuava contido uma vez no texto, e o teste de `ad0c204` também dava 7/7. Refiz o controle com `packs`: 7/7 na iteração 2 e 6/7 antes. Só a medição refeita ficou registrada.
3. **As mensagens dos leitores seguem dizendo `core-config.yaml`** (por exemplo, `core-config.yaml sem ideSync.targets` nas amostras Q18), mesmo quando o texto é o recorte. Os leitores não mudaram de mensagem: as mesmas strings valem para o arquivo real.
4. **Achado fora do escopo da instrução, não corrigido:** o comentário antes da amostra P7b (`:369` de `89d02ce`, `:273` de `dfbb4bd`) diz "`S` aqui são os seis caracteres do escape de YAML". Pela story (tabela "Ataque do `@po`", P7b), ali deveria estar o escape de seis caracteres, barra invertida, `u0053`, que a ferramenta de edição converteu no caractere `S` na iteração 1. O código da amostra está certo (usa `\\u0053`); só o comentário ficou errado. Não estava nos seis itens do `@po`, por isso não mexi. Fica para o `@qa`/`@po` decidir.

**Não conferido (iteração 2):** CodeRabbit (o CLI só existe no WSL do dono); CI do GitHub; Node 22.18.0; `ide-sync` de verdade. A comparação em massa completa do `@qa` (123279 textos) não foi refeita: conferi só os 51 textos em que o leitor antigo reprovava e o novo aprovava. Também não rodei `lint` nem `typecheck` por mutante, e as sondas do cabeçalho rodaram só no arquivo isolado, na cópia.

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-12 | `@sm` (River) | Story criada em Draft a partir da linha D-07 do plano e do gate da `REL-FIX-078` (RF78-01, RF78-02); cerca de 40 variantes medidas em cópia, protótipo descartável da regra, 7 decisões para o `@po`, 7 divergências com o plano |
| 2026-12-12 | `@po` (Pax) | Validada: **GO 8/10**, Draft → Ready. Ataque por execução em cópia (24 formas novas, P1 a P20): 15 burlas do desenho A + B' (níveis raiz, `ide`, `ideSync` não avaliados; `\r` sozinho, NBSP e BOM). AC4 obrigatório e reescrito (regra nos níveis do caminho e partição como o YAML); AC5 com legítimos medidos; AC6 com o limite e o custo; AC7 com totais exatos (arquivo 2 → 7, pasta 913 → 918, `npm test` 2438 → 2443); AC8 inclui AC4; mutantes G12 a G15; estimativa 0,2 d; 7 decisões; linha nova D-08 proposta |
| 2026-12-12 | `@dev` (Dex) | Implementada em TDD (`e668637` vermelho, `a7bba30` verde, `4338f38` reforço): regra de forma, recuo, repetição e comentário nos seis níveis, partição como o YAML, comentário de limites; arquivo 2 → 7 testes, pasta 913 → 918, `npm test` 2438 → 2443, piso OK, lint e typecheck verdes; mutantes A, B e D vermelhos, 4 próprios vivos reforçados; Ready → Ready for Review |
| 2026-12-12 | `@po` (Pax) | Decisão pós-gate (CONCERNS): **iteração 2** mínima do `@dev`. Medido em rascunho: o pacote `yaml` 2.9.0 dá 0 erro em U+000D sozinho no recuo de um alvo, então a D-08 não fecha o TEST-RF85-03; U+000D sozinho passa a reprovar. Amostras dos testes novos sobre texto embutido (TEST-RF85-04), três amostras para Q10, Q18 e Q28 (TEST-RF85-01) e cabeçalho corrigido (TEST-RF85-02, frase sobre alias; custo e limites). G14 passa a equivalente; G16 novo. Totais iguais (7, 920, 2445). Linhas D-07 e D-08 do plano reescritas; sem D-09. Ready for Review → Ready (iteração 2) |
| 2026-12-12 | `@dev` (Dex) | Iteração 2 em TDD: `0a22d48` (vermelho, 6/7, só o AC4 pelo motivo certo) e `89d02ce` (verde, 7/7). U+000D sozinho reprova nos dois leitores, com o número da linha; as amostras partem do recorte embutido `CORE_CONFIG_RECORTE`, conferido por script contra o arquivo real (0 diferença); o AC5 afirma 9, 7 e só `claude-code` sobre o recorte, e no arquivo real que os dois leitores aprovam e que `claude-code` está nos dois mapas; amostras para Q10, Q18 e Q28; cabeçalho corrigido. Diff +119 −19, sem asserção removida sem equivalente (26 → 29); os 2 testes da `REL-FIX-078` iguais byte a byte. Mutantes G1 a G13, G15, G16, X2 a X5, Q10, Q18 e Q28 mortos; G14 equivalente (provado); M1 a M4 vermelhos. Quatro controles de aceite em 7/7; os 51 textos do `@qa` reprovam. Arquivo 7, pasta 920/920, `npm test` 2445/2445 com piso OK; lint, typecheck e `check:migrations` verdes. Ready (iteração 2) → Ready for Review |
| 2026-12-12 | `@po` (Pax) | Decisão pós-gate da iteração 2 (CONCERNS): **mesclar como está**, sem iteração 3. Medido em cópia: as quatro formas do TEST-RF85-06 ficam verdes no teste do `main` (`7db5ecb`), então não há regressão; RF78-04 vai para decisão na D-09, com recomendação de reabrir. TEST-RF85-05 e 07 para a D-09 (precedente da `REL-FIX-083`); INFO-RF85-03 aceito. Linha nova numerada D-09 (D-NN trocado no gate); D-07 só troca o número; D-08 sem mudança. Tabela corrigida: U+000D sozinho no fim de `format:` dá o mesmo mapa no `js-yaml`. Status segue Ready for Review |
| 2026-12-12 | orquestrador (`@devops`) | PR #153 mesclado (`47fd84b`); CI do PR: run `49029547699` (`pull_request`, cabeça `bf32e85`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2449 testes, "Piso de cobertura: OK."; "E2E Public" 226 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `49030512538` (`push`, `47fd84b`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2449 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped; Vercel: deployment de Production `8502610103` success (21:48 UTC) no commit. Plano atualizado (D-07 concluída; linhas novas D-08 e D-09); anotação de fechamento no gate da REL-FIX-078; Status: Ready for Review → Done |

## QA Results

**Revisor:** Quinn (`@qa`), 2026-12-12, modo YOLO. **Veredito: CONCERNS** (não bloqueante). Gate: `docs/qa/gates/REL-FIX-085-guardrail-ide-config-reprova-chave-com-aspas-e-chave-repetida-so-teste.yml`. Cabeça `a10799b`, branch `local/d07` rebaseada sobre o `main` de hoje (`7db5ecb`); os hashes do Dev Agent Record são de antes do rebase, com o mesmo conteúdo. Evidências fora da árvore: `/tmp/claude-0/s/720494000742/scratchpad/qa-d07/`.

**O que foi refeito por execução (as evidências do `@dev` e do `@po` não foram usadas como prova):**

- **Escopo (AC9, AC10, AC11):** `git diff --stat origin/main..HEAD` só com o teste (+231, −17) e esta story; `.aiox-core/core-config.yaml` sem diff; imports só `node:*`; `guardrails-sem-import` 3/3; 0 caractere invisível ou de controle literal nos dois arquivos, em cada um dos quatro commits do `@dev`.
- **Nada afrouxou (AC7):** as 17 linhas `-` são `isIgnorable` e `indentOf` (mais estritos), `directChildren` (o `continue` e o `if (match)` que pulavam viram reprovação), `configLines` (partição do YAML) e as assinaturas de `ideConfigs`/`ideSyncTargets`; 0 `test(` ou asserção removida, 0 `skip`/`only`/`todo`; os 2 testes da `REL-FIX-078` iguais byte a byte (`:87-108` da base contra `:122-143`). `test(` 2 → 7; `assert.` 10 → 26.
- **Comparação em massa (gerador próprio, 123279 textos, leitor antigo × leitor novo × `js-yaml` 4.3.2):** quando o novo aprova, o mapa de alvos e de `ide.configs` é sempre o do `js-yaml` (0 divergência); quando o `js-yaml` lança ou lê outro mapa, o antigo aprovava 65137 textos e o novo aprova 16131, todos de `js-yaml` lançando, quase todos na classe declarada da D-08. Antigo reprova e novo aprova: 51 (33 com o mesmo mapa do `js-yaml`, falso positivo antigo corrigido; 18 em que o `js-yaml` lança, TEST-RF85-03).
- **Formas dirigidas (35 formas × 6 níveis):** 175 mortas, 14 legítimas verdes, 21 reprovadas que o YAML lê igual (custo; todas já reprovavam no antigo), 0 burla.
- **Vermelho e verde (AC8):** `ea97e3e` 3/7 (caem AC1 a AC4, quase tudo "passou"; leitor igual ao da base com o texto como parâmetro); `31b67b8`, `d6044b3` e a cabeça 7/7.
- **Mutantes:** G1 a G15 (com G10a/b e G13a/b) e X2 a X5, 24 de 24 mortos; M1 a M4 vermelhos; 21 próprios: 14 mortos, 4 equivalentes provados, 3 vivos não equivalentes (TEST-RF85-01).
- **Gate local (AC12):** `npm run lint` 0, `npm run typecheck` 0, `npm test` **2445/2445** (base de hoje 2440 + 5), "Piso de cobertura: OK.", `npm run check:migrations` 0; pasta `guardrails` 920/920.

**Achados (todos low, nenhum de segurança):**

| Id | Achado | Vai para |
|---|---|---|
| TEST-RF85-01 | 3 mutantes vivos por falta de amostra: `? chave: valor` numa linha, cabeçalho de bloco lido com valor (`  targets: x` com os filhos embaixo), raiz avaliada só no recuo 0 (arquivo que começa recuado); a cabeça reprova as três testemunhas | linha nova D-NN |
| TEST-RF85-02 | valor que o `js-yaml` não lê numa linha lida (aspas abertas como `zz: "a` antes de `ideSync:`, alias sem âncora em `format`, `? x` como valor, U+0085 depois de `{}`): passa no antigo e no novo, o `ide-sync` liga tudo; a frase do cabeçalho sobre alias em valor só vale para `enabled` e `ide.configs` | D-08 |
| TEST-RF85-03 | CR sozinho no recuo de um alvo (`    \rcodex:`): o antigo reprovava por acaso, o novo aprova e o `js-yaml` lança (classe da D-08, mas contradiz "nenhuma troca afrouxa") | D-08 |
| TEST-RF85-04 | amostras e contagens do AC1 a AC5 presas ao texto de hoje: ligar uma IDE dos dois lados (como a decisão do Copilot), um alvo novo ou tirar o comentário `# REL-FIX-078` deixa de 1 a 5 testes vermelhos sem dizer o que fazer | linha nova D-NN |

**Desvios do `@dev`:** os seis são coerentes com a story (F26 em `(raiz)` segue o AC4b; F12 com aspas falha fechado pela forma e a F12 sem aspas cobre a repetição; mensagem com o conteúdo da linha cumpre "bloco e chave"; R1 a R4 conferidos no `js-yaml`; refatoração no commit vermelho sem mudar comportamento; AC10 agora vale contra `origin/main`).

**Condições:** COND-RF85-01 (CI do PR verde com a base do `main` + 5 e piso OK, `.aiox-core/`, `.github/` e `web/src` sem diff) e COND-RF85-02 (se o `main` andar, rebase e gate local refeito).

**Não executado:** CI do PR; Node 22.18.0; `ide-sync` de verdade; lint e typecheck por mutante; base 2440 deduzida pelo diff, não rodada; CodeRabbit (CLI só no WSL do dono).

`[AUTO-DECISION]` Veredito CONCERNS e não PASS → motivo: quatro achados low abertos (três mutantes vivos não equivalentes e uma aceitação nova contra a frase do AC7), nenhum bloqueante; mesmo critério do gate da `REL-FIX-082`.
`[AUTO-DECISION]` Status mantido em Ready for Review → motivo: o `@qa` só edita QA Results; o orquestrador põe Done depois do merge.

## Decisão do `@po` pós-gate (2026-12-12)

**Decisão: iteração 2 mínima do `@dev`, antes do PR.** Status: Ready for Review → **Ready (iteração 2)**. Esta seção prevalece sobre as anteriores no que conflitar. Os achados do `@qa` ficam como estão em "QA Results"; onde lá se lê "linha nova D-NN", leia-se "iteração 2" (não há linha nova).

**Como conferi:** leitura do arquivo de teste na cabeça `dfbb4bd`, do gate e das evidências do `@qa` (só leitura). Execução em rascunho meu fora da árvore, com os módulos `old.mts` e `new.mts` que o `@qa` gerou (só importados), o `js-yaml` 4.3.2 e o `yaml` 2.9.0 de `web/node_modules`, sobre o `core-config.yaml` do worktree com um trecho trocado; e um protótipo descartável da regra de U+000D sozinho numa cópia do arquivo de teste (fora da árvore). Nada foi escrito no worktree além desta story e do gate.

### a) TEST-RF85-03 (U+000D sozinho no recuo de um alvo): conserto agora

Medido (rascunho do `@po`; "antigo" e "novo" são o veredito do teste (a)):

| Forma | Antigo | Novo | `js-yaml` 4.3.2 | `yaml` 2.9.0 |
|---|---|---|---|---|
| `    codex:` com U+000D sozinho entre o recuo e `codex:` | reprova (divergência `claude-code`, por acaso) | **aprova** | lança | **0 erro** |
| o mesmo no `gemini`, com `enabled: true` | reprova (divergência `codex`, por acaso) | **aprova** | lança | **0 erro** |
| U+000D sozinho no fim de `format:` logo antes de `codex:` | reprova | **aprova** | mesmo mapa (corrigido no pós-gate da iteração 2; aqui dizia "lança") | 1 erro |
| a mesma forma com quebra de linha normal (`codex:` na coluna 0, com ou sem linha só de espaços antes) | aprova | aprova | lança | 7 erros |

Os 51 textos da comparação do `@qa` em que o antigo reprova e o novo aprova (`qa-d07/mass-looser-{2026,7,85}.txt`) têm **todos** U+000D sozinho (51 de 51; os 18 em que o `js-yaml` lança, também).

Conclusão: (1) é afrouxamento real (texto que o guardrail reprovava e agora aprova, com YAML inválido para o `ide-sync`), e a frase "nenhuma troca afrouxa" do AC7 e do Dev Agent Record é falsa como está; (2) **a D-08 não o fecha**, ao contrário do que propôs o gate: o pacote `yaml` 2.9.0 não parte linha em U+000D sozinho e dá 0 erro nessa forma, então um teste com o pacote `yaml` fica verde. Só o guardrail de texto vê U+000D sozinho; logo o conserto é desta story. A forma irmã com quebra normal (alvo na coluna 0) já passava no antigo e é da D-08 (o pacote `yaml` a vê: 7 erros); fica na linha D-08.

Regra escolhida: **U+000D sozinho (não seguido de U+000A) em qualquer ponto do texto reprova**, antes da partição. Motivo: os dois leitores de YAML do projeto discordam sobre ele (o `js-yaml` parte a linha, o `yaml` não), o arquivo real tem 0 U+000D e CRLF segue aceito (F30); falhar fechado é a regra da casa. Protótipo (cópia fora da árvore): o arquivo real e o AC1, AC2, AC3 e AC5 seguem verdes; só P5 e P5b mudam de mensagem (seguem reprovando, agora pela regra nova). Custo novo e declarado: arquivo com U+000D no lugar de LF (o INFO-RF85-01, que o gate aceitou como melhora, passa a reprovar, e reprovar é o lado seguro). Consequência: com a regra, a partição em U+000D sozinho deixa de ser alcançável e o mutante **G14 vira equivalente** (aceito por esta decisão; a função de partição fica como está, sem linha `-` a mais).

Recusadas: regra só para U+000D "no recuo" (deixa o U+000D no fim de valor e depois de comentário, medido acima e em P5/P5b, que levam um alvo para a raiz do mesmo jeito); levar para a D-08 com o AC7 anotado (a D-08 não o fecha, medido).

### b) TEST-RF85-04 (amostras presas ao texto de hoje): conserto agora

É defeito desta story, e o `@po` aprovou o desenho que o causou ("amostras = o arquivo real com um trecho trocado"). A edição que o quebra não é hipotética: o próprio `core-config.yaml` traz o comentário `# REL-FIX-078 (D3 da ITER-006) ... ate o dono decidir o Copilot`; a decisão do dono vai ligar ou mexer em alvos e tirar esse comentário, e o `@qa` mediu que isso deixa de 1 a 5 testes vermelhos com "amostra: trecho aparece 0 vez(es)", que não orienta. Como os leitores já recebem o texto como parâmetro, desacoplar é mecânico: as amostras passam a partir de um texto embutido no teste (recorte do arquivo de hoje), com o mesmo texto de cada amostra. Não afrouxa: o poder de matar mutantes do leitor é o mesmo (o leitor é o mesmo código, o texto de base é o mesmo recorte); o que sai é a fixação do **estado** do arquivo real (9 chaves, 7 alvos, só `claude-code`), que não é objeto do guardrail (o objeto é a coerência, que o teste (a) segue verificando no arquivo real) e conflita com decisões legítimas do dono. As contagens 9, 7 e só `claude-code` continuam afirmadas, sobre o texto embutido.

### c) TEST-RF85-02 (frase do cabeçalho): corrigir agora

A frase está falsa como está. O cabeçalho (`:15-19`) lista em "Segue sem ver" o item "âncora ou alias em valor (reprovam por `readBoolean`, não pela forma)": o parêntese generaliza para todo valor, e só vale para `enabled` no corpo do alvo e para os valores de `ide.configs`. Medido (rascunho do `@po`): alias sem âncora em `format` aprova no antigo e no novo e o `js-yaml` lança. Mesmo precedente da `REL-FIX-083` (frase falsa no comentário de limites pediu iteração). O comportamento (valor que o `js-yaml` não lê em linha lida) vai para a D-08; só o texto entra na iteração 2.

### d) TEST-RF85-01 (Q10, Q18, Q28 vivos): entra na iteração 2

Três amostras, sem regra nova (a cabeça já reprova as três testemunhas; medido pelo `@po` com o `new.mts` do `@qa`): `    ? gemini: false` em `ide.configs` → `bloco ide.configs: fora de "chave: valor" sem aspas:` mais a linha; `  targets: x` no lugar de `  targets:` → `core-config.yaml sem ideSync.targets`; uma linha ` x: 1` (um espaço de recuo) antes da primeira linha do texto → `bloco (raiz): recuo fora do nível:`. Com a iteração 2 aberta, custa menos que uma linha nova no plano.

### Instrução ao `@dev` (iteração 2)

Só `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts` e esta story. Nada em `.aiox-core/`, `web/src`, `.github/`, `supabase/` nem em outro teste. Os 2 testes da `REL-FIX-078` (`:122-143`) não mudam (nem byte). Nenhum teste de topo novo; nenhum `skip`, `todo` ou `only`. Caracteres de controle e invisíveis só por escape no código, nunca literais.

1. **U+000D sozinho reprova (TEST-RF85-03).** Antes de partir as linhas (na função de partição ou logo antes dela, nos dois leitores), reprovar o texto que tenha U+000D não seguido de U+000A, com mensagem que contenha `U+000D sozinho` e o número da linha (1-based, contada como o YAML conta). A partição de hoje fica como está. No `REL-FIX-085 AC4`: (a) P5 e P5b passam a esperar `U+000D sozinho` (seguem na lista; só troca o trecho esperado da mensagem); (b) amostras novas, com o comentário "TEST-RF85-03": U+000D sozinho entre o recuo de `    codex:` e a chave; o mesmo no `gemini` com `enabled: true`; U+000D sozinho no fim da linha `format:` do `claude-code`, no lugar do U+000A que a separa de `    codex:`; o texto inteiro com U+000D no lugar de cada U+000A. Todas esperam `U+000D sozinho`.
2. **Amostras sobre texto embutido (TEST-RF85-04).** Criar uma constante com um recorte do `core-config.yaml` de hoje, como array de linhas unidas por U+000A, contendo pelo menos: a primeira linha do arquivo, as linhas de raiz que as amostras usam (`squadsLocation: squads`), o bloco `ide:` inteiro, o começo do bloco `mcp:` (o suficiente para `mcp:` existir na raiz e fechar `ide`) e o bloco `ideSync:` inteiro até o fim de `validation`, com o comentário `# REL-FIX-078`. `variant` e `section` passam a usar essa constante como base (a mensagem de `variant` passa a falar do texto embutido e dizer qual amostra atualizar, não do `core-config.yaml`). Todas as amostras dos AC1 a AC5 seguem com o mesmo trecho de origem e de destino de hoje; a contagem 1 de cada trecho segue conferida por `variant`. No `REL-FIX-085 AC5`: 9 chaves, 7 alvos e só `claude-code` ligado passam a ser afirmados **sobre o texto embutido**; sobre o arquivo real, o AC5 afirma que os dois leitores o aprovam (sem lançar) e que `claude-code` está nos dois mapas. Os nomes dos 5 testes não mudam. Controles de aceite (medir em cópia, um por vez, com o `core-config.yaml` da cópia editado): `gemini` ligado nos dois lados; alvo novo `zed` desligado nos dois lados; comentário `# REL-FIX-078` removido; `squadsLocation` trocado: **7/7 verdes** em cada um (hoje 5/7, 6/7 e 5/7 vermelhos, segundo o `@qa`).
3. **Três amostras (TEST-RF85-01).** No `REL-FIX-085 AC1` (Q10) e no `REL-FIX-085 AC4` (Q18 e Q28), com o comentário "TEST-RF85-01", as três da letra d) acima, com as mensagens medidas. Também `  configs: {}` no lugar de `  configs:` → `core-config.yaml sem ide.configs` (outra testemunha do Q18).
4. **Cabeçalho (TEST-RF85-02 e o que mudou).** Trocar só o que ficou falso ou faltando: (a) a frase da partição passa a dizer que CRLF e LF partem a linha e que U+000D sozinho reprova (o `js-yaml` parte a linha nele, o pacote `yaml` não); (b) em "Segue sem ver", o item de âncora ou alias passa a dizer: em `enabled` do corpo e nos valores de `ide.configs` reprovam por `readBoolean`; nos demais valores lidos (`path`, `format`, `source` e valores da raiz, de `ide` e de `ideSync`) passam, como passam aspas abertas, `? x` como valor e U+0085 ou U+3000 depois do valor (pendência D-08); (c) em "Custo", acrescentar `? chave`, âncora ou tag antes da chave (INFO-RF85-02) e U+000D sozinho em qualquer ponto; (d) uma frase dizendo que as amostras dos testes `REL-FIX-085` partem de um recorte embutido e não do arquivo real. Escrever os caracteres por nome (U+000D, U+000A, NBSP), como esta instrução.
5. **Mutantes (cada um sozinho, cópia fora da árvore).** Devem morrer: G1 a G13 (com G10a/b e G13a/b), G15, X2 a X5, Q10, Q18, Q28 e o novo **G16** (tirar a regra de U+000D sozinho: morre no `AC4`). G14 é equivalente por esta decisão (registrar). M1 a M4 da `REL-FIX-078` seguem vermelhos (agora pelo teste (a) e pelo AC5 sobre o arquivo real). Registrar `falhou/total` e a primeira falha de cada um.
6. **Story:** Dev Agent Record com uma subseção "Iteração 2" (o que mudou, linhas `-` novas do `git diff -U0` contra a cabeça `dfbb4bd` e por que nenhuma afrouxa, contagens, mutantes, controles do item 2); a frase "nenhuma troca afrouxa" do Dev Agent Record passa a citar a regra de U+000D sozinho e os 51 textos do `@qa`; File List; Change Log; status → Ready for Review.

**Totais esperados (iguais aos de hoje, sem teste de topo novo):** `grep -c '^test('` do arquivo **7**; pasta `web/tests/unit/guardrails/*.test.ts` **920/920**; `npm test` da raiz **2445/2445**, "Piso de cobertura: OK." (base do `main` `7db5ecb`; se o `main` andar, base medida mais 5). `grep -c 'assert\.'` não cai abaixo de 26. `npm run lint` e `npm run typecheck` verdes; `git status --porcelain` limpo. Estimativa da iteração 2: 0,1 d (palpite); a linha D-07 vai a 0,3 d.

**Depois:** `@qa` refaz o gate (iteração 2), incluindo a comparação em massa: o esperado é 0 texto em que o antigo reprova e o novo aprova.

### Linhas para o plano

Superada pela subseção "Linhas para o plano" da "Decisão do `@po` pós-gate, iteração 2" (texto vigente da D-07, da D-08 e da D-09). A frase "Sem D-09" desta decisão deixou de valer.

`[AUTO-DECISION]` Iteração 2 em vez de mesclar como está → motivo: TEST-RF85-03 é afrouxamento medido que a D-08 não fecha (o pacote `yaml` não vê U+000D sozinho); com a iteração aberta, 01, 04 e a frase do 02 custam menos aqui que numa linha nova.
`[AUTO-DECISION]` U+000D sozinho reprova em qualquer ponto, não só no recuo → motivo: no fim de valor e depois de comentário ele leva um alvo à raiz do mesmo jeito (medido; P5, P5b); os dois leitores de YAML discordam sobre ele.
`[AUTO-DECISION]` Contagens do AC5 sobre o texto embutido, e no arquivo real só "aprova e tem `claude-code`" → motivo: o estado do arquivo não é objeto do guardrail e a decisão pendente do dono o muda; o poder contra mutantes do leitor é o mesmo (a reconferir pelo `@qa`).
`[AUTO-DECISION]` G14 aceito como equivalente → motivo: consequência direta da regra de U+000D sozinho; G16 cobre a regra nova.

### Não conferido (registro do `@po`)

- O protótipo do item 1 foi rodado só no arquivo isolado (7 testes, 6 verdes, só P5 e P5b pela mensagem), sem `lint`, `typecheck`, `npm test` nem mutantes; os itens 2 a 4 não foram prototipados (o texto embutido, as mensagens finais e os controles do item 2 são do `@dev`).
- Não reconstruí os 51 textos do `@qa`: conferi, pelos trechos gravados, que todos têm U+000D sozinho.
- `ide-sync` de verdade não executado; o dano segue inferido do `js-yaml` 4.3.2. As formas do TEST-RF85-02 no `yaml` 2.9.0: aspas abertas, `? x` como valor, U+0085 e U+3000 depois de `{}` dão 1 erro cada; alias sem âncora dá 0 erro e lança em `toJS` e `parse`.
- CI, Node 22.18.0 e CodeRabbit: não executados.

## QA Results, iteração 2

**Revisor:** Quinn (`@qa`), 2026-12-12, modo YOLO. **Veredito: CONCERNS** (não bloqueante). Gate: `docs/qa/gates/REL-FIX-085-guardrail-ide-config-reprova-chave-com-aspas-e-chave-repetida-so-teste.yml`, bloco `iteracao_2`. Cabeça `d4b3c67` (commits `0a22d48`, `89d02ce` e `d4b3c67` sobre `ad0c204`), branch `local/d07` sobre o `main` `7db5ecb`. Evidências fora da árvore: `/tmp/claude-0/s/720494000742/scratchpad/qa-d07/it2/`. As evidências do `@dev` não foram usadas como prova.

**Refeito por execução:**

- **Gate local:** `npm run lint` 0, `npm run typecheck` 0, `npm test` **2445/2445** (fail 0, skipped 0, todo 0) com "Piso de cobertura: OK.", `npm run check:migrations` 0; pasta `guardrails` 920/920; arquivo 7/7; árvore limpa.
- **Nada afrouxou:** diff contra `origin/main` só no teste, nesta story e no gate; as 17 linhas `-` do total são as da iteração 1. As 19 linhas `-` da iteração 2 são comentário do cabeçalho (reescrito e conferido frase a frase), `variant` e `section` sobre o recorte, P5 e P5b com a mensagem de U+000D sozinho (seguem reprovando) e as contagens do AC5 sobre o recorte (mesmas asserções, mais duas no arquivo real). Os 2 testes da `REL-FIX-078` iguais byte a byte; `test(` 7; `assert.` 26 → 29; 0 `skip`/`only`/`todo`; 0 caractere invisível ou de controle literal nos três commits.
- **Vermelho e verde:** `0a22d48` 6/7 (só o AC4, pelo motivo certo); `89d02ce` e `d4b3c67` 7/7.
- **TEST-RF85-03 (fechado):** comparação em massa com o mesmo gerador e as mesmas sementes (123279 textos): antigo reprova e novo aprova **0** (eram 51); quando o novo aprova, o mapa é sempre o do `js-yaml`. A iteração 2 nunca aprova o que a 1 reprovava; reprova 925 textos que a 1 aprovava, todos com U+000D sozinho (312 com o `js-yaml` lançando, 613 custo declarado). Ataque a `rejectLoneCr` em 20 formas (começo e fim do arquivo, CRLF, CR+CR+LF, comentário, valor entre aspas, `mcp`, escalar em bloco, dois U+000D, recorte): CRLF aprova; as 18 com U+000D sozinho reprovam, com o número de linha certo em todas.
- **TEST-RF85-04 (fechado, com resíduo):** no `core-config.yaml` da cópia, os quatro controles pedidos e mais dois (Copilot ligado nos dois lados, `kimi` removido) ficam 7/7. As 48 amostras do AC1 ao AC4 aplicadas ao arquivo **real** deixam vermelho o teste (a) em todas (nenhuma forma da iteração 1 fica verde). Divergência real (M1, M2, `gemini` ligado só em `ide.configs`) segue vermelha. Mutantes que morriam pelas contagens do arquivo real continuam morrendo pelas contagens sobre o recorte. Recorte fiel (0 diferença, por script). Ficam verdes, e eram vermelhas na iteração 1 só pelas contagens: alvo ligado só no `ideSync` sem chave em `ide.configs` e `gemini` tirado de `ide.configs` e ligado no `ideSync` (RF78-04), `claude-code` desligado nos dois lados, chave nova ligada em `ide.configs` (TEST-RF85-06).
- **TEST-RF85-01 (fechado):** Q10, Q18 e Q28 morrem (1/7 cada); cada testemunha, sozinha, é aprovada pelo seu mutante e reprovada pela cabeça.
- **TEST-RF85-02 (texto fechado; comportamento na D-08):** cada frase do cabeçalho conferida por execução com o `js-yaml` 4.3.2.
- **Mutantes:** os 25 pedidos mortos (G1 a G13 com G10a/b e G13a/b, G15, G16, X2 a X5, Q10, Q18, Q28). G14 e Q4 equivalentes; G16b e G16c equivalentes no veredito (provas conferidas). Próprios: G16d e linha 0-based mortos; seis mutantes de perda de poder mortos; dois relaxamentos de U+000D sem testemunha de dano; **Q23 vivo** (TEST-RF85-05).

**Achados novos (todos low, nenhum de segurança):**

| Id | Achado | Vai para |
|---|---|---|
| TEST-RF85-05 | Q23 (`rejection` ignora divergência) voltou a viver: P5 deixou de esperar a divergência e nenhuma amostra do AC1 ao AC4 reprova só por ela | linha nova D-NN |
| TEST-RF85-06 | O arquivo real deixou de reprovar por acaso o RF78-04 (aceito no gate da `REL-FIX-078`), que as contagens da iteração 1 pegavam; com `gemini` tirado de `ide.configs` e ligado no `ideSync` o `ide-sync` recriaria `.gemini` | `@po` decide; D-NN |
| TEST-RF85-07 | O comentário da P7b diz que o escape de seis caracteres (barra invertida, `u0053`) é o caractere `S` (o código está certo); a frase de custo promete bloco e linha também para nível em fluxo e U+000D sozinho | D-NN |
| INFO-RF85-03 | Nada compara o recorte com o arquivo real; ele envelhece em silêncio, sem verde falso no arquivo real (aceito) | nenhuma ação |

**Plano:** `closure_proposals` do gate com a D-07 atualizada (iteração 2, 0,3 d), a D-08 sem mudança e a linha nova D-NN (o orquestrador numera). Cópias em `/tmp/claude-0/s/720494000742/scratchpad/po-d07/` (`impl.txt`, `d08.txt`, `dnn.txt`).

**Condições:** COND-RF85-01 e COND-RF85-02 seguem abertas.

**Não executado:** CI do PR; Node 22.18.0; `ide-sync` de verdade; lint, typecheck e `npm test` por mutante; CodeRabbit (CLI só no WSL do dono). A comparação em massa é amostragem.

`[AUTO-DECISION]` Veredito CONCERNS e não PASS → motivo: três achados low novos abertos; mesmo critério da iteração 1.
`[AUTO-DECISION]` Status mantido em Ready for Review → motivo: o `@qa` só edita QA Results.

## Decisão do `@po` pós-gate, iteração 2 (2026-12-12)

**Decisão: mesclar como está, sem iteração 3.** Status segue **Ready for Review** (o orquestrador põe Done depois do merge). TEST-RF85-05, 06 e 07 vão para a linha nova **D-09**; INFO-RF85-03 fica aceito, como o `@qa` propôs. Esta seção prevalece sobre as anteriores no que conflitar.

**Como conferi:** leitura da "Decisão do `@po` pós-gate", de "QA Results, iteração 2", do gate (`iteracao_2`, `issues`, `closure_proposals`) e do gate da `REL-FIX-078` (RF78-04). Execução em rascunho fora da árvore (`/tmp/claude-0/s/720494000742/scratchpad/po-d07-it2/`): o arquivo de teste, o `AGENTS.md` e o `core-config.yaml` de `7db5ecb` (o teste é igual em `1097db7`) e da cabeça, com uma forma aplicada por vez, rodados com `node --test` (Node v22.23.5); e o `js-yaml` 4.3.2 de `web/node_modules`.

### a) TEST-RF85-06 (RF78-04 e estado do arquivo): sem regressão contra o `main`, vai para a D-09

| Forma no `core-config.yaml` | `main` (`7db5ecb`) | cabeça |
|---|---|---|
| arquivo de hoje | 2/2 | 7/7 |
| M1 (`gemini` ligado só no `ideSync`, com chave `false` em `ide.configs`) | 1/2, cai o (a) | 6/7, cai o (a) |
| `kimi` (sem chave em `ide.configs`) ligado no `ideSync` | 2/2 | 7/7 |
| `gemini` tirado de `ide.configs` e ligado no `ideSync` | 2/2 | 7/7 |
| `claude-code` desligado nos dois lados | 2/2 | 7/7 |
| chave nova `windsurf: true` em `ide.configs` | 2/2 | 7/7 |

O `main` já aceita as quatro formas; nada afrouxou contra o `main`. O gate da `REL-FIX-078` aceitou o RF78-04 (info) porque o AC1 daquela story compara só alvo com chave nos dois blocos (o `kimi` já está assim): limite da definição, não do teste. A iteração 1 o pegava só pelas contagens fixas do arquivo real, que eu mesmo mandei tirar (TEST-RF85-04) porque o estado do arquivo não é objeto do guardrail. Mudar a regra agora seria mudar a definição herdada da `REL-FIX-078` dentro de uma story que só endurece o leitor. A segunda forma tem dano real (o `ide-sync` recriaria `.gemini`), por isso a D-09 exige que o RF78-04 seja decidido e registrado; minha recomendação é reabrir, com a regra que o `@qa` propôs (alvo ligado em `ideSync.targets` exige a mesma chave `true` em `ide.configs`; o arquivo de hoje segue verde, o único ligado é `claude-code`).

### b) TEST-RF85-07 (comentário da P7b e frase de custo): vale o precedente da `REL-FIX-083`

As duas frases são imprecisas sobre o que a mensagem traz, e as formas que elas descrevem reprovam (nível em fluxo dá o bloco, U+000D sozinho dá a linha). Não escondem burla nem prometem reprovação que não acontece; o código da P7b está certo. É o caso do precedente (frase larga que não esconde burla espera linha nova, desde que o critério mande corrigir): o critério da D-09 manda corrigir as duas. Diferente do TEST-RF85-02 da iteração 1, que dizia que algo reprovava e não reprovava.

### c) TEST-RF85-05 (Q23 vivo): low, vai para a D-09

O mutante só ataca o ajudante `rejection` das amostras. O teste (a) da `REL-FIX-078` segue vendo divergência no arquivo real (M1 vermelho, medido acima; M1, M2 e M5 pelo `@qa`). Perde-se a testemunha sintética, não a regra. O critério da D-09 manda uma amostra que reprove só por divergência.

### d) Limite de iterações

O teto de 5 não é meta. Nada aqui é afrouxamento contra o `main` nem burla escondida; uma iteração 3 custaria mais um ciclo de gate por três itens low que cabem juntos em 0,1 d.

### e) Registro corrigido: U+000D sozinho no fim de `format:`

Na tabela da letra a) da decisão anterior, a linha "U+000D sozinho no fim de `format:` logo antes de `codex:`" dizia que o `js-yaml` 4.3.2 lança. Medido de novo (rascunho, `cr.cjs`): ele carrega e dá o mesmo mapa de alvos e de `ide.configs` do arquivo sem a troca. A tabela foi corrigida. A regra segue certa: reprovar é o lado seguro, o pacote `yaml` 2.9.0 dá 1 erro nessa forma e os dois leitores discordam sobre U+000D sozinho. Vale a mesma ressalva para a frase "levam um alvo para a raiz do mesmo jeito" da decisão anterior: vale para o recuo de um alvo (P5, P5b e as formas medidas pelo `@qa`), não para o fim de `format:`.

### Linhas para o plano

Iguais às de `closure_proposals` do gate e às cópias avulsas em `/tmp/claude-0/s/720494000742/scratchpad/po-d07/` (`impl.txt`, `d08.txt`, `d09.txt`). A D-07 só troca D-NN por D-09; a D-08 não muda.

D-07:

```text
| D-07 | **Implementada em 2026-12-12, aguardando CI do PR e merge** (story `REL-FIX-085`, GO 8/10 do `@po`; gate do `@qa` CONCERNS nas duas iterações, não bloqueante, `docs/qa/gates/REL-FIX-085-guardrail-ide-config-reprova-chave-com-aspas-e-chave-repetida-so-teste.yml`: AC1 a AC12 cumpridos; `npm test` 2445/2445 no worktree (base 2440, +5), "Piso de cobertura: OK."; nenhuma asserção removida sem equivalente e os 2 testes da `REL-FIX-078` iguais byte a byte; iteração 2 por decisão do `@po` pós-gate: U+000D sozinho reprova (TEST-RF85-03), as amostras dos testes novos partem de um recorte embutido no teste e não do arquivo real (TEST-RF85-04: ligar uma IDE dos dois lados, acrescentar alvo desligado, tirar o comentário `# REL-FIX-078` ou trocar `squadsLocation` deixam 7/7), três amostras matam os mutantes Q10, Q18 e Q28 (TEST-RF85-01) e o cabeçalho deixa de dizer que alias em qualquer valor reprova (TEST-RF85-02); comparação em massa do `@qa` refeita na iteração 2 (123279 textos, leitor do `main`, leitor novo e `js-yaml` 4.3.2): 0 texto que o antigo reprovava e o novo aprova, e quando o novo aprova o mapa de alvos e de `ide.configs` é sempre o do `js-yaml`; as 48 amostras aplicadas ao `core-config.yaml` real deixam o teste (a) vermelho; só `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts` e a story mudam, `.aiox-core/core-config.yaml`, `web/src`, `.github` e `supabase` sem diff; pendências low na D-08 e na D-09). Guardrail `ide-config-e-agents-md.test.ts` (REL-FIX-078): o leitor por texto do `core-config.yaml` aceita duas formas que o gate do `@qa` mostrou como burla (RF78-01 e RF78-02): chave de alvo com aspas (`"gemini":` com `enabled: true`) sai da comparação e o teste fica verde com divergência real; chave `enabled` duplicada no mesmo alvo (true e depois false) passa, o arquivo vira YAML inválido e o `ide-sync` cai no padrão do script com todos os alvos ligados. Conserto só no teste, sem importar `yaml` (proibido na pasta): reprovar, na raiz, em `ide`, `ide.configs`, `ideSync`, `ideSync.targets` e no corpo de cada alvo, linha não ignorável que não case `chave: valor` sem aspas, chave repetida (qualquer chave) e valor com `#` colado, com as linhas puladas e medidas como o YAML (NBSP não é espaço) e U+000D sozinho reprovado. Baixa prioridade | `@dev` `@qa` | D-05 | 0,3 d | As duas formas e as irmãs (dos dois blocos e dos níveis do caminho) reprovam com mensagem que diz o bloco e a chave; U+000D sozinho reprova; M1 a M4 da REL-FIX-078 seguem vermelhos; o `core-config.yaml` de hoje segue verde, e ligar uma IDE dos dois lados, acrescentar alvo desligado ou tirar um comentário dele não deixa teste vermelho; arquivo 2 → 7 testes; lint, typecheck e test verdes |
```

D-08:

```text
| D-08 | `core-config.yaml` válido para o leitor do `ide-sync`, o que sobra da `REL-FIX-085` (D-07): o guardrail por texto só lê a raiz, `ide`, `ide.configs`, `ideSync`, `ideSync.targets` e os corpos dos alvos; YAML inválido em linha mais funda fora desses blocos (chave repetida em `mcp`, linha funda sob um escalar, alvo levado para a coluna 0 com os alvos seguintes fundos sob ele) passa verde, e o `ide-sync` cai no padrão do script com todos os alvos ligados (medido com `js-yaml` 4.3.2 em cópia: P3b, P18 e P19 da story). O gate do `@qa` da `REL-FIX-085` mediu mais uma forma da mesma classe (TEST-RF85-02): valor que o `js-yaml` não lê numa linha que o guardrail lê, sem nada mais fundo (aspas abertas que engolem o resto do arquivo, como `zz: "a` logo antes de `ideSync:`; alias sem âncora em `path` ou `format`; `? x` como valor; U+0085 ou U+3000 depois de `{}` em `redirects`). Conserto proposto: um teste fora de `guardrails/` que lê o arquivo com o pacote `yaml` (dependência direta do `web`, chave única) e reprova erro, mais de um documento ou falha ao converter em objeto (medido pelo `@po` com o `yaml` 2.9.0: alias sem âncora dá 0 erro em `parseAllDocuments` e só lança em `toJS` ou `parse`); a pasta `guardrails` e a regra de `guardrails-sem-import` não mudam. Ressalva medida: o `yaml` 2.9.0 não parte a linha em U+000D sozinho e o `js-yaml` parte (P5b; U+000D sozinho no recuo de um alvo dá 0 erro no `yaml`), por isso o guardrail de texto segue valendo e é ele que reprova U+000D sozinho (iteração 2 da `REL-FIX-085`). Baixa prioridade | `@architect` decide onde o teste mora; `@dev` `@qa` | D-07 | 0,1 d | Chave repetida em `mcp`, linha funda sob escalar, alvo na coluna 0, aspas abertas em linha lida, alias sem âncora em `format` e `? x` como valor reprovam; o `core-config.yaml` de hoje segue verde; nenhum teste da pasta `guardrails` muda; lint, typecheck e test verdes |
```

D-09:

```text
| D-09 | Resíduos do gate da iteração 2 da `REL-FIX-085` (D-07), todos low, só teste: (1) TEST-RF85-06: com as contagens do AC5 movidas para o recorte embutido, o `core-config.yaml` real deixou de reprovar por acaso o RF78-04 (alvo ligado em `ideSync.targets` sem chave em `ide.configs`; medido em cópia: tirar `gemini` de `ide.configs` e ligá-lo no `ideSync` fica 7/7, e o `js-yaml` lê `gemini` ligado, então o `ide-sync` recriaria `.gemini`), forma aceita no gate da `REL-FIX-078` que a iteração 1 pegava pelas contagens; (2) TEST-RF85-05: nenhuma amostra dos testes `REL-FIX-085 AC1` a `AC4` reprova só por divergência e o mutante Q23 (`rejection` ignora divergência) voltou a viver; (3) TEST-RF85-07: o comentário da amostra P7b diz que o escape de seis caracteres é o caractere `S`, e a frase de custo do cabeçalho promete o bloco e a linha também para nível em fluxo e U+000D sozinho, que dão só o bloco ou só a linha. Contra o `main` não é regressão: o teste (a) da `REL-FIX-078` no `main` já aprova as quatro formas do TEST-RF85-06 (medido pelo `@po` em cópia, 2/2 verdes em cada); o que se perdeu foi um ganho acidental da iteração 1. Conserto proposto: o RF78-04 decidido e registrado na story antes do código (recomendação do `@po` no pós-gate da iteração 2 da `REL-FIX-085`: reabrir, com a regra "alvo ligado em `ideSync.targets` exige a mesma chave `true` em `ide.configs`", verificada no arquivo real, sem mudar os 2 testes da `REL-FIX-078`); uma amostra só de divergência no AC4 (M1 sobre o recorte); o comentário da P7b e a frase de custo do cabeçalho corrigidos. Baixa prioridade | `@po` decide o RF78-04; `@dev` `@qa` | D-07 | 0,1 d | O RF78-04 decidido e registrado na story (reaberto ou mantido aceito, com motivo; se mantido, o cabeçalho diz que a iteração 1 o pegava só pelas contagens); Q23 morre por uma amostra que reprova só por divergência; o comentário da P7b e a frase de custo do cabeçalho corrigidos e conferidos com a execução (nível em fluxo dá só o bloco, U+000D sozinho dá só a linha); se o RF78-04 for reaberto, alvo ligado só no `ideSync` (e `gemini` tirado de `ide.configs` e ligado no `ideSync`) reprova e o `core-config.yaml` de hoje segue verde; os 2 testes da `REL-FIX-078` iguais byte a byte; lint, typecheck e test verdes |
```

`[AUTO-DECISION]` Mesclar como está, sem iteração 3 → motivo: o `main` já aceita as quatro formas do TEST-RF85-06 (medido), então não há regressão; 05 e 07 são low sem burla escondida; o critério da D-09 manda corrigir tudo.
`[AUTO-DECISION]` RF78-04 decidido na D-09, não nesta story → motivo: mexe na definição herdada do AC1 da `REL-FIX-078`; recomendação registrada (reabrir).
`[AUTO-DECISION]` Número D-09 para a linha nova → motivo: indicado pelo orquestrador; D-NN trocado em todo o gate.

### Não conferido (registro do `@po`, iteração 2)

- Não reconstruí a comparação em massa, os mutantes (Q23 inclusive) nem o gate local do `@qa`; usei os números do gate.
- As formas da letra a) foram rodadas só no arquivo de teste isolado, sem `npm test` da raiz; não rodei o arquivo de teste contra o `main` em `1097db7`, só conferi que o teste, o `AGENTS.md` e o `core-config.yaml` não mudaram entre `7db5ecb` e `1097db7`.
- `ide-sync` de verdade não executado; o dano da segunda forma segue inferido do `js-yaml` 4.3.2 pelo `@qa`.
- CI, Node 22.18.0 e CodeRabbit: não executados.
