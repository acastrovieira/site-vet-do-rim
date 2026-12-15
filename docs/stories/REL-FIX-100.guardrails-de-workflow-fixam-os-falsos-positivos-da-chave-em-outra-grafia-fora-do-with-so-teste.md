# REL-FIX-100 — Guardrails de workflow: os dois falsos positivos da chave em outra grafia (fora do `with:` e em continuação de `name:`) ganham fonte e frase, só teste

**Status:** Cancelled (2026-12-15, `@po`, D1 (b): sem PR; o resíduo do "Junto:" da B-140 vai para o ponto (8) da B-144, com o texto de "Texto proposto para o plano (`@po`)", que prevalece sobre o do `@sm`; antes: Draft)
**Tipo:** só teste e comentário de teste (SDC) · **Data:** 2026-12-15
**Base da medição:** worktree `wt-b140`, branch `local/b140`, base `d7eba56` (`origin/main`; já contém a `REL-FIX-092`, PR #166). Último commit do arquivo de teste: `076348b`.
**Origem:** item **B-140** de `docs/plano-conclusao-2026-12.md:190` (linha que começa com `| B-140 |`), parte "Junto:" (a regra acusa a chave em outra grafia também fora do `with:` e na linha de continuação de escalar simples, "sem nome próprio"). Achado `INFO-RF86-02` do gate da `REL-FIX-086` (`docs/qa/gates/REL-FIX-086-...yml:181`), com destino B-140. A `REL-FIX-092` decidiu D7 (manter a mensagem); esta story não reabre D7.
**Executor:** `@dev` (teste) e `@qa` (mutantes e gate) · **Estimativa:** **0,05 d** (palpite, não medido; dois testes e seis linhas de comentário). Baixa prioridade (teórico).
**Dependência:** `REL-FIX-092` (B-123 e B-140, no `main`). Mesmo arquivo da B-144: esta story vai antes e a B-144 só depois do merge desta (rebase evitado).
**Numeração:** `REL-FIX-100` indicada pelo orquestrador; linhas novas **B-153** (proposta abaixo) e **B-154** (reservada, sem texto: só se o gate achar algo).
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `.github/`, sem `supabase/` e sem `.aiox-core/`.** Muda um arquivo de teste.
**Como foi conferido:** leitura mais **execução**, em cópia `git archive HEAD` do repositório inteiro fora da árvore (`.../scratchpad/x140`), `web/node_modules` por link só na cópia (a árvore não recebeu link), Node v22.23.5, `yaml` 2.9.0, PyYAML 6.0.1 (não é o 6.0.3 citado nas stories anteriores). Nenhum arquivo de experimento ficou na árvore.

## Achado principal para o `@po` (leia primeiro)

**Quase tudo o que a linha B-140 pede já está no `main`.** A linha diz "Concluída em 2026-12-14" e foi entregue pela `REL-FIX-092`: as sete formas (CR, U+0085, U+2028, U+2029 e as três de grafia) reprovam, o conserto candidato (`caseKeyProblems` divide a linha física) está no código, e os mutantes QB1 e QB3 do `@qa` morrem. Conferi cada ponto por execução (tabela abaixo). **Sobra um resíduo pequeno e real**: o "Junto:" da linha (a regra acusa a chave fora do `with:` e a continuação de `name:`) está **declarado em comentário genérico, mas sem fonte que o fixe**. Hoje um mutante que passe a ignorar essas duas formas **vive** (745/745). A story cobre só isso. **Decisão D1 para o `@po`:** abrir esta story pequena (recomendado) ou arquivar o resíduo na B-144 (custo: a B-144 já tem sete pontos e três rodadas de gate de custo; um oitavo piora).

## Problema

### Em linguagem simples

O projeto tem um teste que confere os arquivos de automação do GitHub (os "workflows"). Duas chaves delas são críticas para segurança e estabilidade: uma que não deixa o `git` guardar uma credencial (`persist-credentials`) e outra que fixa a versão do Node (`node-version`). Um golpe antigo era escrever a chave com outra caixa (`NODE-VERSION`) ao lado da certa. A regra "chave em outra grafia" barra isso, e a `REL-FIX-092` fechou o último buraco (separador de linha no meio da linha).

Essa regra, porém, **acusa também casos inocentes**: `NODE-VERSION: 22` dentro de `env:` (outra coisa, para o YAML) e uma frase de `name:` partida em duas linhas cuja segunda linha comece com `Persist-Credentials`. Acusar demais é aceitável (o teste "falha alto" e o conserto é reescrever), mas **ninguém decidiu isso com teste**: se alguém "consertar" a regra e passar a ignorar esses dois casos, nada avisa que a proteção ficou mais fraca ou diferente. A story dá nome a essas duas formas (uma fonte de teste cada) e diz a verdade no comentário.

### No código (lido na cabeça `d7eba56`, `web/tests/unit/guardrails/ci-workflows.test.ts`)

| O quê | Onde | Fato |
|---|---|---|
| Regra | `caseKeyProblems`, `:2709-2715`; `CASE_KEY`, `:2706`; `DUP_KEY_BREAK`, `:1818` | lê cada pedaço da linha física (dividida em CR, U+0085, U+2028, U+2029) e acusa a chave que, em maiúsculas, dá `PERSIST-CREDENTIALS` ou `NODE-VERSION` e não é a minúscula exata. **Não olha o bloco em volta** (nem `with:`, nem `env:`, nem `name:`) |
| Mensagem | `CASE_KEY_FIX`, `:2723-2725` | diz "chave de input"; só os trechos `Conserto: escreva` e "uma vez" são asseridos (`:2861-2862`); a frase "chave de input" **não** é asserida |
| Fontes de caixa (086) | `SOURCES_086`, `:2755-2796` | FP existentes: `corpo-de-run-Node-Version` (`:2795`) e `nome-colado-no-comentario` (`:2796`); controle `NODE_VERSION-env` (`:2791`) |
| Fontes de caixa (092) | `SOURCES_092`, `:2931-2994`; laço `:3001-3017` | `case` vai a AC5; o laço confere arquivo, faixa de linha e `key`; última fonte `CRLF-no-fim-da-linha` (`:2993`) |
| Comentário do item (x) | `:~790-856` (termina em `:856`, "forma de qualquer modo.") | lista os falsos positivos aceitos de `run: |` e `? NODE-VERSION#c`; **não nomeia** `env:` nem `name:` em duas linhas |

## Estado de hoje, medido (cabeça `d7eba56`)

Arquivo isolado **745/745**; suíte **2680/2680**, "Piso de cobertura: OK."; `check:migrations` PASS (45 arquivos); `lint` do arquivo e `typecheck` medidos só na cópia já com as duas fontes e o comentário (0 e 0); na base não rodei.

### Pontos da linha B-140: situação medida

| # | Ponto da linha | Hoje | Medido |
|---|---|---|---|
| 1 | as sete formas (separador no meio da linha + grafia) reprovam | **entregue** (092) | mutante M1 (`caseKeyProblems` sem a divisão `split(DUP_KEY_BREAK)`): **9 vermelhos** de 745 (as 8 fontes `nv-*-no-meio-da-linha`, `nv-CR-s-longo`, `pc-CR-MAIUSCULA-no-meio`, `pc-U+2028-Capitalizada-no-meio`, `nv-dois-separadores`, mais o teste AC4 da mensagem). Mutante M2 (sem U+0085 em `DUP_KEY_BREAK`): 13 vermelhos |
| 2 | TAB depois do `?` (QB1) e `trimStart` (QB3) | **entregue** (092) | QB1 (`\?[ \t]+` vira `\?[ ]+`): 2 vermelhos (`nv-chave-explicita-com-TAB-depois-do-?` e AC6). `trimStart` no lugar de `trim`: 1 vermelho (AC6). `trimEnd`: 4 vermelhos |
| 3 | 0 desses separadores nos 7 workflows | **verdadeiro hoje** | Python sobre `.github/workflows/*.yml`: 0 CR, U+0085, U+2028, U+2029 em cada um dos 7 |
| 4 | a regra acusa a chave fora do `with:` e a continuação de `name:` | **resíduo** | `caseKeyProblems` devolve `[[3,'NODE-VERSION']]` para `env:` + `NODE-VERSION: 22` e `[[2,'Persist-Credentials']]` para `name:` em duas linhas; `yaml` 2.9.0 e PyYAML 6.0.1 leem os dois sem erro (`env` com a chave `NODE-VERSION` e `name` juntado); **nenhuma fonte** existente cobre as formas; os mutantes MC e MD (abaixo) **vivem** em 745/745 |
| 5 | mensagem "chave de input" | **decidida (D7 da 092: manter)** | não reaberta; vai para a linha nova B-153 só se o `@po` quiser |
| 6 | regra larga (reprovar CR, U+0085, U+2028, U+2029 em toda linha) | **na B-144 (3)** | não trazida |
| 7 | "como o runner do GitHub Actions lê essas formas" | **não conferível aqui** | ver "Não conferido" |

### Mutantes do resíduo (troca de texto em `caseKeyProblems`, cópia de `d7eba56`)

| Id | Mutante | Base (745) | Com os dois testes novos (747) |
|---|---|---|---|
| MC | pular a linha cuja linha anterior é `env:` (`/^\s*env:\s*$/.test(all[index - 1] ?? '')`) | **viva**, 0 vermelhos | morta: 1 vermelho (`nv-MAIUSCULA-em-env`) |
| MD | pular a linha cuja linha anterior abre com `- name:` (`/^\s*-\s+name:/.test(all[index - 1] ?? '')`) | **viva**, 0 vermelhos | morta: 1 vermelho (`pc-Capitalizada-em-name-de-duas-linhas`) |
| MB | só reprovar dentro de `with:` (sobe até a linha de recuo menor) | morta (4 vermelhos, entre eles o FP `corpo-de-run-Node-Version`; 4 = 6 medidos com as fontes novas menos as 2 novas) | morta (6; entre eles as duas fontes novas) |
| MA | exigir `:` depois do nome | morta (8 vermelhos; 8 = 9 medidos com as fontes novas menos a do `name:`) | morta (9; a fonte do `name:` entre eles) |

MB e MA mostram que as duas fontes novas também reagem a mudanças maiores; **MC e MD são os mutantes que só elas matam** e são o motivo da story.

## Valor

Fecha a última lacuna declarada da B-140 e deixa a regra de caixa com fonte para tudo o que o comentário afirma. Sem isso, a B-144 herdaria um comentário sem prova. Zero mudança de comportamento.

## Comportamento esperado

Nenhum. O código de `caseKeyProblems` e a mensagem **não mudam**. Entram duas fontes de falso positivo fixado em `SOURCES_092` e um parágrafo de comentário.

## Desenho

**Corte (decisão do `@po`, D1):** entra agora só o resíduo do ponto 4. Fica fora: pontos 5 (B-153, opcional) e 6 (B-144).

**Alternativa por ponto 4 ("reprovar ou declarar"):**

- **A (recomendada): declarar.** Manter a regra (reprova), fixar as duas formas como falso positivo aceito, com fonte e frase. Custo: nenhum teste muda; uma edição legítima futura que use `NODE-VERSION` em `env:` precisa trocar o nome (`NODE_VERSION`, controle existente) em vez de passar. Hoje 0 ocorrência nos 7 workflows.
- B: estreitar a regra ao `with:` (reprovar menos; MB). Custo: exige leitor de blocos no teste, risco de abrir burla que a `REL-FIX-086` fechou (chave fora da janela esperada) e a regra deixaria de valer "em todo workflow" (frase da 086). Não recomendada.

**Código (diff exato dos dois testes; 2 linhas `+`):** em `SOURCES_092`, depois de `CRLF-no-fim-da-linha` (`:2993`):

```text
  { id: 'nv-MAIUSCULA-em-env', group: 'FP', detector: 'case', key: 'NODE-VERSION', lines: ['      - name: Env extra', '        env:', '          NODE-VERSION: 22', '        run: echo ok'] },
  { id: 'pc-Capitalizada-em-name-de-duas-linhas', group: 'FP', detector: 'case', key: 'Persist-Credentials', lines: ['      - name: Passo que', '          Persist-Credentials ficam', '        run: echo ok'] },
```

Nomes de teste gerados: `REL-FIX-092 (AC5): case nv-MAIUSCULA-em-env (falso positivo fixado, ci.yml) reprova` e `REL-FIX-092 (AC5): case pc-Capitalizada-em-name-de-duas-linhas (falso positivo fixado, ci.yml) reprova`.

**Frases de comentário (rascunho do `@sm`; o `@po` fixa o texto exato).** Seis linhas `+`, acrescentadas logo depois de `:856` ("forma de qualquer modo."), sem alterar linha existente:

1. `REL-FIX-100 (B-140): \`caseKeyProblems\` também reprova, nas duas formas medidas, a chave em outra grafia fora do \`with:\``
2. `(\`NODE-VERSION: 22\` em \`env:\`, fonte \`nv-MAIUSCULA-em-env\`) e a linha de continuação de um escalar simples`
3. `que abra com ela (\`name:\` em duas linhas, fonte \`pc-Capitalizada-em-name-de-duas-linhas\`). O \`yaml\` 2.9.0 lê a`
4. `primeira como a chave \`NODE-VERSION\` do mapa \`env\` e a segunda como parte do \`name\`, sem erro. São falsos positivos`
5. `aceitos (falha alto; conserto: trocar o nome, por exemplo \`NODE_VERSION\`, ou reescrever o texto) e a mensagem fala em`
6. `"chave de input" também neles (D7 da REL-FIX-092). Outra forma fora do \`with:\` sem fonte não foi medida.`

Cada frase é verdadeira por execução: (a) reprova as duas formas (`[[3,'NODE-VERSION']]`, `[[2,'Persist-Credentials']]`); (b) `yaml` 2.9.0: 0 erros, `env: {"NODE-VERSION": 22}` e `name: "Passo que Persist-Credentials ficam"`; (c) o controle `NODE_VERSION-env` passa (fonte existente `:2791`); (d) `CASE_KEY_FIX` começa por "chave de input" (`:2723`). Sem "todo", "sempre", "nenhum" nem "uma só" (lição da `REL-FIX-096`). Medido na cópia: com as seis linhas e as duas fontes, `eslint` do arquivo 0, `tsc` 0, arquivo 747/747, suíte 2682/2682, 0 linha `-`, 8 linhas `+`.

## Critérios de Aceitação

- **AC1 (B-140, "Junto:"; INFO-RF86-02).** As duas fontes do bloco acima entram em `SOURCES_092`, letra a letra; cada uma reprova com `key` igual à escrita (`NODE-VERSION`, `Persist-Credentials`), `file` `ci.yml` e linha dentro da faixa da fonte. **Hoje:** o código já as reprova (0 vermelho com elas); o vermelho que o teste prova é o dos mutantes MC e MD (AC2).
- **AC2 (mutantes).** MC e MD (tabela acima) **vivem** na base (745/745) e **morrem** com as duas fontes (1 vermelho cada, o teste da fonte correspondente). MA e MB seguem mortos. O `@dev` e o `@qa` repetem as quatro trocas de texto, cada uma casando exatamente uma vez.
- **AC3 (frase).** O parágrafo de seis linhas entra após `:856`, com o texto fixado pelo `@po`; cada afirmação verdadeira por execução (lista acima).
- **AC4 (nada afrouxado).** `git diff` do arquivo tem **0 linha `-`** e **8 linhas `+`** (2 fontes e 6 de comentário); contagens só crescem: arquivo 745 para **747**, suíte 2680 para **2682**; nenhuma asserção, `test(` ou fonte existente alterada; `REL-FIX-086 (AC7)` e `REL-FIX-079 (AC4)` reais continuam verdes sem editar workflow.
- **AC5 (gates).** `lint`, `typecheck`, `test` da raiz verdes, "Piso de cobertura: OK."; `guardrails-sem-import` verde (passou na suíte de 2682 da cópia); `check:migrations` PASS.
- **AC6 (limpeza).** `web/src`, `.github/`, `supabase/`, `.aiox-core/` e o código de `caseKeyProblems` sem diff; varredura Python do arquivo tocado: 0 caractere Cf, 0 Zs fora de U+0020, 0 CR (medido na cópia: 0).
- **AC7 (limite declarado).** Não pede conferência do runner do GitHub Actions nem muda a mensagem `CASE_KEY_FIX`.

## Requisito para o `@po` (textos exatos e regra de parada do gate)

1. Fixar, caractere a caractere, o texto das seis linhas do comentário (rascunho acima) e, se quiser, trocar "nas duas formas medidas" por outra enumeração.
2. Fixar a **regra de parada do gate** (proposta do `@sm`): o `@qa` confere AC1 a AC6 e os quatro mutantes; **nenhum mutante novo além dos quatro é caça obrigatória**; variante de forma achada pelo `@qa` (outro `env:`, outra chave, `name:` em três linhas) vira linha nova (B-154) e **não pede iteração**, porque o comentário já diz "outra forma sem fonte não foi medida". Iteração só por frase falsa por execução ou por linha `-`.
3. Decidir D1 a D4 abaixo.

## Tarefas (ordem TDD)

- [ ] `@po` fixa o texto do comentário e a regra de parada.
- [ ] `@dev` repete MC e MD na base e registra 745/745 (vivos).
- [ ] `@dev` acrescenta as duas fontes (AC1) e confere 747/747 e MC e MD mortos.
- [ ] `@dev` acrescenta o parágrafo de seis linhas (AC3) e roda `eslint` do arquivo.
- [ ] `@dev` roda `lint`, `typecheck`, `test` da raiz, `check:migrations`, varredura de caracteres invisíveis; confere 0 linha `-`.
- [ ] `@qa` repete os quatro mutantes e confere AC4 e AC6.
- [ ] Orquestrador aplica os textos do plano abaixo no PR de registro.

## Riscos

- Falso positivo de edição legítima futura: quem precisar de `NODE-VERSION` em `env:` verá a mensagem "chave de input" (imprecisa). Conserto: o nome `NODE_VERSION`. A B-153 pode melhorar a frase.
- A fonte do `name:` depende do `yaml` 2.9.0 (e do PyYAML) lerem `name` juntado; se uma versão futura do `yaml` mudar, a frase do comentário cita só a versão medida.
- B-144 mexe no mesmo arquivo: rebase do orquestrador se as duas andarem juntas (a ordem do plano é sequencial).

## Fora de escopo

- Mudar `CASE_KEY_FIX` ou `caseKeyProblems` (B-153 e desenho B).
- Regra larga de separador em toda linha, chave em fluxo, TAB no recuo, `options:`/`image:`/`uses:` (B-144).
- Conferir o comportamento do runner do GitHub Actions.

## Não conferido (registro do `@sm`)

- Como o runner do GitHub Actions lê `NODE-VERSION` em `env:` e `name:` em duas linhas (nenhum acesso a execução hospedada).
- PyYAML 6.0.3 (a cópia tem 6.0.1; os dois leem as formas sem erro, medido só no 6.0.1); por isso a frase cita só o `yaml` 2.9.0.
- Que a base de 2680 testes seja a do CI (medida na cópia local, Node v22.23.5; o CI usa 22.18.0).
- Execução em CI; hash final do arquivo (o `@po` fixa o diff e o SHA-256).
- A estimativa de 0,05 d é palpite.

## Divergências da linha B-140 do plano (para o orquestrador; o `@sm` não edita o plano)

1. **A linha está marcada "Concluída em 2026-12-14" e o sumário da fila (handoff de 15/12, Etapa 1 item 4) trata a B-140 como item livre.** Medido: o grosso foi entregue; resta só o resíduo do ponto 4. Se o `@po` preferir não abrir a story, a B-140 fica de fato concluída e a B-144 recebe o ponto.
2. A linha diz "sem nome próprio" para o custo fora do `with:`; confirmado por execução (nenhuma fonte; MC e MD vivos).
3. PyYAML 6.0.1 aqui, 6.0.3 na linha.

## Texto proposto para o plano (o `@sm` não edita; quem aplica é o orquestrador depois do gate)

**Linha nova B-153** (opcional, só se o `@po` aceitar D3; uma linha física, 7 barras, tabela B):

```text
| B-153 | Guardrail da chave em outra grafia, mensagem `CASE_KEY_FIX` ("chave de input") imprecisa para `NODE-VERSION` em `env:` e para `Persist-Credentials` na continuação de `name:` (falsos positivos fixados pela `REL-FIX-100`, B-140; `INFO-RF86-02`; D7 da `REL-FIX-092` manteve), só teste, em `web/tests/unit/guardrails/ci-workflows.test.ts`: trocar a frase por uma que sirva também a essas formas, mantendo `Conserto: escreva` e "uma vez" (únicos trechos asseridos, `:2861-2862`). Edita texto fixado pela `REL-FIX-086`. Baixa prioridade (cosmético) | `@sm` `@po` `@dev` `@qa` | B-140 (`REL-FIX-100`) | 0,05 d (palpite, não medido) | a mensagem fala certo nas duas formas; nenhum teste existente afrouxado; lint, typecheck e test verdes |
```

**Troca na linha B-140** (acrescentar antes de " Baixa prioridade (teórico) |"): " Resíduo na story `REL-FIX-100` (D1 do `@po`): duas fontes de falso positivo fixado (`NODE-VERSION: 22` em `env:` e `Persist-Credentials` na continuação de `name:`) e um parágrafo de comentário; MC e MD vivos em 745/745 e mortos em 747/747 (medido pelo `@sm`); a mensagem ficou para a B-153."

**B-154:** reservada; sem texto (sem achado).

## Invariantes respeitados

Só teste e comentário de teste. Nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/` nem `.claude/CLAUDE.md`; migrations intactas. Sem PII (amostras sintéticas). Sem service role, sem cron, sem produção. Artigo IV (No Invention): cada AC rastreia a uma frase da linha B-140 ou ao `INFO-RF86-02`; números só de execução na cópia.

## File List (prevista)

- `web/tests/unit/guardrails/ci-workflows.test.ts` (2 fontes em `SOURCES_092`; 6 linhas de comentário após `:856`; 0 linha `-`)
- `docs/stories/REL-FIX-100.guardrails-de-workflow-fixam-os-falsos-positivos-da-chave-em-outra-grafia-fora-do-with-so-teste.md` (esta story)

## Decisões abertas para o `@po`

- **D1 (abrir ou arquivar).** **Proposta: abrir** a story pequena. Motivo: o resíduo é real (MC e MD vivos), custa 8 linhas `+`, e a B-144 já tem sete pontos. Alternativa: declarar a B-140 concluída e mover o ponto para a B-144 (custo: oitavo ponto, comentário sem prova).
- **D2 (reprovar ou declarar).** **Proposta: A, declarar** (fixar como falso positivo, regra intacta). Motivo: B (estreitar ao `with:`) abre risco de burla já fechada e muda a promessa "em todo workflow".
- **D3 (mensagem).** **Proposta: não mudar** nesta story; abrir a B-153 só se o `@po` quiser. Motivo: editar `CASE_KEY_FIX` mexe em texto fixado pela 086 e pede asserção nova; fora do "só fixar" desta story.
- **D4 (onde as fontes entram).** **Proposta: `SOURCES_092`** (o laço confere `key`, `file` e a faixa de linhas). Alternativa: `SOURCES_086` (grupo FP existente, sem conferência de `key`). Motivo: a conferência de `key` é mais forte.
- **D5 (estimativa).** **Proposta: 0,05 d** (palpite).

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Meta e contexto | PASS | origem (B-140, `INFO-RF86-02`), dependência (092 no `main`), valor em linguagem simples |
| 2. Guia técnico | PASS | arquivo:linha conferidos em `d7eba56`; diff exato das duas fontes; protótipo medido |
| 3. Referências | PASS | plano `:190`, gate `:181`, story 092 (D7), 096 (lição das frases) |
| 4. Auto-contenção | PARTIAL | texto do comentário e regra de parada a fixar pelo `@po` (pedido explícito); D1 a D5 abertas |
| 5. Testabilidade | PASS | cada AC com número medido (745, 747, 2680, 2682) e mutantes com De/Para |

Resultado: **READY para o `@po`**, com a ressalva do achado principal (D1). Números só de saída de comando desta sessão.

## Validação do `@po`

Conferido por **execução** em cópia `git archive` de `d04f042` fora da árvore (`.../scratchpad/po140`, `web/node_modules` por link só na cópia), Node do ambiente, `yaml` 2.9.0, PyYAML 6.0.3 (`python3` desta máquina; o `@sm` mediu 6.0.1):

| Medida | Resultado |
|---|---|
| Arquivo isolado na base | 745/745 |
| MC na base (pular a linha depois de `env:`) | vivo, 745/745 |
| MD na base (pular a linha depois de `- name:`) | vivo, 745/745 |
| Com as duas fontes do Desenho em `SOURCES_092` | 747/747 |
| MC com as fontes | morto, 1 vermelho: `REL-FIX-092 (AC5): case nv-MAIUSCULA-em-env (falso positivo fixado, ci.yml) reprova` |
| MD com as fontes | morto, 1 vermelho: `REL-FIX-092 (AC5): case pc-Capitalizada-em-name-de-duas-linhas (falso positivo fixado, ci.yml) reprova` |
| `yaml` 2.9.0 nas duas formas | 0 erros; `env: {"NODE-VERSION": 22}`; `name: "Passo que Persist-Credentials ficam"` |
| PyYAML 6.0.3 nas duas formas | mesma leitura, sem erro |

Os números do `@sm` se confirmam. O achado principal também: a linha B-140 já está concluída pela `REL-FIX-092` (PR #166) e só sobra o resíduo do "Junto:". O checklist de 10 pontos não foi aplicado porque a story não vai para desenvolvimento (D1 (b)).

## Decisões do `@po`

- **D1 → (b), não abrir a story.** Motivo: o resíduo é de baixo risco e sem mudança de comportamento: duas fontes de falso positivo e um parágrafo de comentário, com as duas leituras e os dois mutantes já medidos (tabela acima). Num PR próprio, ele pagaria um ciclo inteiro (`@dev`, `@qa`, CI com o job "E2E Public", que precisou ser repetido nos PRs #161 e #166) por 8 linhas `+`. Juntar à B-144, no mesmo arquivo, no mesmo `SOURCES_092` e no mesmo comentário do item (x), que a B-144 (5) já vai reescrever, quase não aumenta o risco de iteração dela: o resultado das fontes é conhecido, o código de `caseKeyProblems` não muda e a frase já foi conferida por execução. O resíduo não se perde, porque vira o ponto (8) da B-144, com o texto de referência desta story.
- **D2 → A, declarar** (regra intacta, as duas formas fixadas como falso positivo aceito). Vale como orientação para a B-144. Estreitar a regra ao `with:` (B) não entra.
- **D3 → não mudar a mensagem e não abrir a B-153.** A D7 da `REL-FIX-092` continua valendo, e a mensagem imprecisa nesses falsos positivos é registrada no ponto (8). A B-153 e a B-154 **não são usadas** por esta story e ficam livres para o orquestrador.
- **D4 → `SOURCES_092`** (o laço confere `key`, `file` e a faixa de linhas), como referência para a B-144.
- **D5 → sem estimativa própria.** Proposta de somar 0,05 d (palpite, não medido) à B-144.

**Texto de referência para a B-144** (não vinculante; o `@sm` e o `@po` da B-144 refazem a medição sobre a cabeça dela): as duas fontes do Desenho, letra a letra, e o rascunho de seis linhas do comentário. Conferi por execução as afirmações (a), (b) e (d) da lista do Desenho. A (c), o controle `NODE_VERSION-env` verde, sai da suíte: 745/745.

## Texto proposto para o plano (`@po`; prevalece sobre o do `@sm`; quem aplica é o orquestrador)

**Fecho da linha B-140** (acrescentar logo antes de ` Baixa prioridade (teórico) |` da linha B-140; uma linha física, a linha segue com 7 barras):

```text
 Resíduo do "Junto:" (as duas formas de falso positivo fora do `with:` e na continuação de `name:`, sem fonte; mutantes MC e MD vivos em 745/745, medido pelo `@sm` e refeito pelo `@po` em 2026-12-15) movido para o ponto (8) da B-144 (story `REL-FIX-100` cancelada pelo `@po`, D1, sem PR); nada desta linha fica aberto.
```

**Acréscimo à linha B-144** (inserir depois do ponto (7), que termina em "os três leitores leem `bash -e {0}`).", e antes de ` Como o runner do GitHub Actions lê essas formas não foi conferido.`; uma linha física, a linha segue com 7 barras):

```text
 (8) Resíduo da B-140 (`INFO-RF86-02`; story `REL-FIX-100`, cancelada pelo `@po` em 2026-12-15, D1, com o texto de referência): `caseKeyProblems` reprova `NODE-VERSION: 22` em `env:` e `Persist-Credentials` na linha de continuação de um `name:` em duas linhas, e nenhuma fonte fixa as duas formas (o `yaml` 2.9.0 e o PyYAML 6.0.3 leem, sem erro, a chave `NODE-VERSION` do mapa `env` e o `name` juntado); os mutantes MC (pular a linha depois de `env:`) e MD (pular a linha depois de `- name:`) vivem em 745/745 e morrem, 1 vermelho cada, com as fontes `nv-MAIUSCULA-em-env` e `pc-Capitalizada-em-name-de-duas-linhas` no grupo FP de `SOURCES_092` (747/747; medido pelo `@sm` e refeito pelo `@po` em cópia de `d04f042`); decisão do `@po` (D2): falso positivo aceito, regra intacta, com frase no comentário do item (x); a mensagem "chave de input" fica (D7 da `REL-FIX-092`).
```

**Troca na estimativa da B-144** (coluna de estimativa): `0,15 d (palpite, não medido)` → `0,2 d (palpite, não medido; +0,05 d do ponto (8))`.

**B-153 e B-154:** não usadas.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Draft inicial (B-140): pontos da linha reproduzidos por execução (sete formas e QB1/QB3 já mortos; MC e MD vivos em 745/745 e mortos em 747/747); corte para o resíduo; B-153 proposta, B-154 reservada | River (`@sm`) |
| 2026-12-15 | 0.2 | Validação do `@po`: números do `@sm` refeitos por execução (745/745, MC e MD vivos; 747/747, MC e MD mortos). D1 (b): story cancelada sem PR, resíduo para o ponto (8) da B-144; D2 A; D3 sem B-153; textos do plano do `@po` | Pax (`@po`) |
