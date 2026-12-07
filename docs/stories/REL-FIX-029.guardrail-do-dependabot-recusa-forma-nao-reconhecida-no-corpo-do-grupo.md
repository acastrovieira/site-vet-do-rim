# REL-FIX-029 — O guardrail do `dependabot.yml` recusa a forma não reconhecida: o arquivo inteiro só pode usar o YAML mais simples, e o corpo do grupo, poucas formas fechadas (B-53, TEST-RF17-01)

**Status:** Done (2026-12-07; mesclada pelo PR #93, merge `e7370a4`; gate do `@qa` CONCERNS na iteração 1 e PASS na iteração 2; CI do PR: run `47871064886` (`pull_request`, cabeça `3b99e4f`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1665 testes, `src/lib/**` 94.62%, 94.07% e 94.62% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** endurecimento de guardrail de CI (SDC), **só de teste** · **Data:** 2026-12-07
**Origem:** item **B-53** de `docs/plano-conclusao-2026-12.md:113`, que nasce do achado **TEST-RF17-01** (low, não bloqueante) do gate da `REL-FIX-017` (`docs/qa/gates/REL-FIX-017-groups-of-recusa-forma-de-grupo-nao-reconhecida-no-dependabot.yml:207-227`; formas A1 a A4 em `:156-159`; recomendação em `:222-227`). Critério do plano: "A1 a A4 morrem no G1 com mensagem que diz a linha e o conserto e entram como amostras do G2; M1 a M12 e N1 a N10 continuam mortas; o `dependabot.yml` atual continua 2/2; lint, typecheck e test verdes".
**Executor:** `@dev` (teste) e `@qa` (mutações e gate) · **Estimativa:** **0,5 dia** (D9 do `@po`; palpite, não medido; o plano dizia 0,25 d, mas o escopo cresceu para o arquivo inteiro: uma função de forma de linha e recuo, a regra do bloco `groups:`, uma tabela de 90 fontes, a mensagem e o comentário de limites). Sem banco, sem migration, sem E2E, sem tela, sem código de produção, **sem mudança em `.github/`**. Só `web/tests/unit/guardrails/dependabot.test.ts` muda (mais esta story e o gate do `@qa`).

## Problema

### Em linguagem simples (para o dono)

O **Dependabot** é um robô do GitHub que, toda segunda-feira, olha as bibliotecas de que o site depende e abre um pedido de atualização (um *pull request*, PR) quando há versão nova. Um **grupo** do Dependabot é uma regra do arquivo `.github/dependabot.yml` que diz: "junte numa só atualização todas as bibliotecas que casam com este critério" (por exemplo, "todas as de desenvolvimento, só versões `minor` e `patch`"). Sem grupo, cada biblioteca vira um PR; com grupo, várias vão juntas.

O **`@playwright/test`** (a ferramenta dos testes de navegador) **não pode entrar em grupo**. O CI roda os testes dentro de uma imagem Docker do Playwright cuja versão tem de ser **igual** à do pacote, e a troca da imagem é manual (`docs/runbooks/atualizacao-playwright-ci.md`). Quando o pacote sobe sozinho, o guardrail da imagem reprova o PR de propósito. Se o pacote viajasse dentro de um grupo, esse PR vermelho **seguraria todas as outras atualizações do grupo** (cabeçalho do teste, `dependabot.test.ts:5-8`). Por isso o arquivo tira o pacote do grupo de desenvolvimento (`dependabot.yml:32-34`) e um teste confere que **nenhum** grupo o captura.

**"O teste lê o arquivo como texto"** quer dizer isto: o teste não entende YAML; ele percorre o arquivo linha por linha e procura, com padrões de texto, o que espera ver (`patterns:`, `- "..."`). É como um revisor que confere se cada linha *se parece* com o que ele conhece. Se alguém escreve a mesma coisa de **outro jeito, que o YAML também aceita** (um comentário no fim da linha, por exemplo), o revisor lê errado, conclui "esse grupo não pega o pacote" e dá verde, enquanto o Dependabot, que lê YAML de verdade, vê um grupo que pega **tudo**, inclusive o `@playwright/test`.

O caso mais comum é o primeiro da lista do gate:

```yaml
      dev-all:
        dependency-type: development
        patterns: ["*"] # todos
```

O `# todos` é um comentário normal, que qualquer pessoa (ou ferramenta) escreveria. O teste lê o padrão como `"*"] # todo`, que não casa com nada, e **passa 2/2**. O Dependabot lê `["*"]`, o grupo captura o pacote, e o prejuízo é o PR vermelho que segura o grupo. A story anterior (`REL-FIX-017`, B-35) fechou isso para a **linha do nome** do grupo: forma que o teste não reconhece é **recusada** com a linha e o conserto, em vez de lida errado. Esta story faz o mesmo para o **corpo** do grupo (as linhas de baixo, com 8 e 10 espaços): toda linha tem de ser uma de poucas formas conhecidas; o resto reprova com a linha e o jeito de escrever.

### No código (conferido em `5d72932`)

- `web/tests/unit/guardrails/dependabot.test.ts:63-87`, `groupsOf(item)`: acha `groups:` com 4 espaços (`:65`, **primeira** ocorrência), percorre as linhas seguintes até a primeira não vazia com menos de 5 espaços (`:71`), manda para `raw` a linha de 6 espaços que é nome (`GROUP_NAME`, `:59`, `:72-73`), para `unrecognized` a linha de 6 espaços que não é (`:74`, REL-FIX-017) e **tudo o que não começa por 6 espaços** (as linhas de 8 e 10) para o `body` do grupo anterior (`:75`), **sem conferir a forma**.
- O corpo é lido por duas funções de regex: `scalar(lines, 'dependency-type', 8)` (`:40-41`, `:78`: a **primeira** linha `^ {8}dependency-type:` do corpo; valor `(\S.*?)\s*$`, ou seja, um comentário no fim vira parte do valor) e `listValue(body, key)` (`:44-56`): acha a **primeira** linha `^ {8}key:` (`:45`); se o resto começa por `[`, faz `slice(1,-1).split(',')` (`:47-48`, tira o primeiro e o **último caractere** sem conferir que é `]`); senão lê itens `^ {10}- (.+?)\s*$` (`:51`) até o primeiro que não casa. Valores crus: `unquote` (`:30`) só tira aspas se o **mesmo** par abre e fecha o texto inteiro.
- Consequência, lida por execução em `groupsOf` (ver "Reprodução"): A1 dá `patterns = ['"*"] # todo']`; A2 dá `['"*" # todos']`; A3 dá `dependencyType = 'production'` (a linha está **dentro** do escalar entre aspas); A4 dá `dependencyType` indefinido e `patterns = ['"*"]']`. Nenhum casa com `@playwright/test` (`:98`), então `capturing` fica `[]` e o G1 passa.
- `analyze` (`:90-106`) devolve `unrecognized`; o G1 (`:115-132`) exige `unrecognized` vazio (`:118`, mensagem `unrecognizedShapeMessage`, `:109-113`) **antes** de ler os grupos (ii, `:119-123`); o G2 (`:134-174`) tem 18 amostras em `cases` (`:143-163`), cada uma `[rótulo, texto, grupos que capturam, linhas recusadas]`, e confere a mensagem como função pura (`:170-173`). **O canal da recusa já existe**; falta alimentá-lo com as linhas de 8 e 10 espaços.
- Regra dos guardrails: nenhum importa nada em tempo de execução além de `node:*` e `typescript` (`web/tests/unit/guardrails/guardrails-sem-import.test.ts:14`, `ALLOWED_RUNTIME_MODULE = /^(node:[a-z/_]+|typescript)$/`; cabeçalho do próprio arquivo, `dependabot.test.ts:1-4`). **Consequência para o desenho:** um leitor de YAML pronto (`yaml`, dependência de **produção**, `web/package.json:63`) não pode ser importado sem afrouxar esse teste.
- O que **não** muda: o arquivo real, `.github/dependabot.yml`, fica **sem diff**; o teste `AC22` e os outros guardrails não são tocados; a regra de captura (`:95-100`) e a regra do nome (`:59`, `:72-75`) ficam como estão.

### O que o arquivo real usa hoje (conferido por leitura e por script, `5d72932`)

`.github/dependabot.yml` tem 60 linhas, LF, **0** CR, **0** tabulação, **0** espaço no fim de linha (`.gitattributes:2` força `eol=lf`; `git ls-files --eol` dá `i/lf w/lf`). O único caractere fora do ASCII é o `ó` de "próprio", na linha 32 (comentário). O bloco npm de `/web` é `:13-34` (a linha 35 é em branco), `groups:` está em `:21`, e as 13 linhas de dentro de `groups:` (`:22-34`) usam **sete formas**:

| Forma (indentação) | Linhas | Quantas |
|---|---|---|
| nome de grupo sem aspas, com `:` e nada depois (6) | `:22`, `:27` | 2 |
| `dependency-type: <palavra>` (8) | `:23` (`production`), `:28` (`development`) | 2 |
| `update-types:` sozinho (8) | `:24`, `:29` | 2 |
| item `- minor` ou `- patch`, sem aspas (10) | `:25`, `:26`, `:30`, `:31` | 4 |
| comentário de linha inteira (8) | `:32` | 1 |
| `exclude-patterns:` sozinho (8) | `:33` | 1 |
| item `- "@playwright/test"` entre aspas duplas (10) | `:34` | 1 |
| **Total de linhas de conteúdo** | | **13** |

Não existe hoje, no bloco de `/web`: `patterns`, `applies-to`, lista em fluxo `[ ]`, aspas simples, comentário no fim de linha, escalar de várias linhas, âncora, alias, tag, chave de merge, chave repetida, `groups:` repetido. Os outros dois blocos npm (`/.aiox-core`, `:43-47`; o do painel, `:56-60`) usam só nome, `update-types:` e itens `- minor`/`- patch`; o teste **não os lê** (`analyze` só olha o bloco `npm` com `directory: /web`, `:91-94`). **Nenhuma** linha legítima do arquivo atual é reprovada pela regra proposta (protótipo do `@sm`: 0 recusas).

## Reprodução por execução (2026-12-07, Node 22.23.5, `5d72932`)

**Método.** `git archive HEAD` extraído em `/tmp/claude-0/s/414586641564/scratchpad/sm-b53/tree` (cópia fora da árvore; **a árvore do worktree e o `dependabot.yml` dela não foram tocados**; `cmp` com `git show HEAD:.github/dependabot.yml` depois de cada rodada: igual). `roda2.py` grava a variante no `dependabot.yml` **da cópia**, roda em `web/` `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/guardrails/dependabot.test.ts` (arquivo inteiro: 2 testes, G1 e G2) e restaura o arquivo no `finally`. Linha de base sem mutação: **2 testes, 2 verdes**; `guardrails-sem-import.test.ts` 3/3; `ls web/tests/unit/guardrails/*.test.ts` dá 18 arquivos; `dependabot.test.ts` tem 2 chamadas `test(` e 8 ocorrências de `assert.`.

**Dois leitores de YAML só nos scripts do `@sm`** (nunca no teste): PyYAML 6.0.3 (`yaml.safe_load`, YAML 1.1) e `yaml` 2.9.0 (o do projeto, YAML 1.2, `parseDocument`, erros reprovam). Para cada variante, `oraculo.py` e `oraculo.mjs` aplicam a regra **documentada** do Dependabot (ver "Não conferido"): o grupo captura `@playwright/test` se não tem `dependency-type: production`, se não tem `patterns` ou algum casa (`*` é curinga) e se nenhum `exclude-patterns` casa. "captura" na tabela é esse resultado; "inválido" é erro de leitura do YAML. **Nenhum dos dois é o Dependabot**: o Dependabot lê com a biblioteca dele, que não conferi.

**Constantes** (as mesmas que o `@dev` escreve no teste; cada string é um elemento do array/da tabela):

```ts
const DT = '        dependency-type: development\n'
const EX = '        exclude-patterns:\n          - "@playwright/test"\n'
const GOOD = '      dev:\n' + DT + '        update-types:\n          - minor\n          - patch\n' + EX   // grupo que NÃO captura (como `excluded`, :138)
const NAME = '      dev-all:\n'
const PRODG = '      prod:\n        dependency-type: production\n        update-types:\n          - patch\n'
const sample = (g: string) => ['version: 2', 'updates:', '  - package-ecosystem: npm', '    directory: /web', '    groups:', g].join('\n') // como :135-136
```

Na **cópia do `dependabot.yml`**, a fonte entra no fim do bloco de `/web` **sem o prefixo `GOOD`** (o grupo `development-minor-patch` do arquivo real já faz esse papel). Exceções: K1 é o arquivo sem acréscimo; N1 põe `DT` logo depois de `groups:`; G1 acrescenta `'    groups:\n      dev-all:\n        dependency-type: development\n'`; W1 põe `'# nota\u0085\n'` depois de `version: 2`. No formato do G2 (`analyze(sample(fonte))`), **as 51 fontes dão `unrecognized == []` hoje** (zero recusas: a regra de corpo não existe).

**Resultado, em uma frase:** as **quatro formas do gate (A1 a A4) passam 2/2 hoje** (confirmado), e há **mais 18 formas do mesmo tipo**, YAML válido que o teste lê errado, passando 2/2 hoje com `capturing == []` e com o grupo capturando `@playwright/test` pelo PyYAML (F1 a F8, R1 a R3, X1 a X4, G1, Z1 e Z2). Em 10 das 22 (A1, A2, A4, F1, F2, F3, F7, F8, Z1 e Z2) os **dois** leitores leem captura; nas outras 12 o `yaml` 2.9.0 recusa o YAML (chave repetida, ou escalar de várias linhas com recuo de 8 espaços) e **só o PyYAML** (YAML 1.1) lê como captura. Para o Dependabot não sei qual vale (ver "Não conferido").

### Tabela de fontes (decidida pelo `@po`; substitui a do rascunho)

O `@po` refez a tabela depois do ataque ao desenho (ver "Validação do `@po`"): manteve as 51 fontes do `@sm` (algumas mudaram de grupo ou de linha esperada), acrescentou 39 e mediu tudo de novo, com um **terceiro leitor**, o Ruby Psych 5.1.2 (libyaml, YAML 1.1; só nos scripts do `@po`; **não é o Dependabot**). Evidências: `/tmp/claude-0/s/414586641564/scratchpad/po-b53/` (`bin/fontes_po.mjs` é a tabela em código; `bin/harness.py` roda cada fonte na **cópia** do `dependabot.yml`, com os três leitores, e restaura no `finally`; `fontes_copia-saida.txt`, `fontes_po-saida.txt`, `integra-saida.txt`).

Constante nova, além das de cima: `const CAP = '      all:\n        patterns: ["*"]\n'` (grupo que captura tudo).

**Como ler.** A coluna "Fonte" é a expressão TypeScript que o `@dev` escreve, letra a letra; o texto lido é `sample(fonte)`, salvo as marcadas "texto inteiro". "Hoje: teste na cópia do yml" é o arquivo de teste de hoje (2 testes) com a fonte acrescentada ao fim do bloco de `/web` da cópia **sem o prefixo `GOOD`** (como no rascunho); exceções: N1, G1, W1 como no rascunho; U2 e U4 entram no **fim do arquivo**; U3 é `'version: 2\nupdates :\n  - package-ecosystem: npm\n    directory: /web\n    groups:\n' + CAP + '---\n'` seguido do arquivo real; S1 troca, no `/web` real, `timezone: America/Sao_Paulo` por `timezone: 'America/Sao_Paulo` e põe `      x'` logo depois de `directory: /.aiox-core`; O1 move o `groups:` real para a primeira chave do item `/web` e acrescenta um grupo `prod-x` de produção com `group-by: dependency-name`; Q9 é o arquivo real com CRLF. Nas fontes de nível do item (H, Q4 a Q7, Q11, K13, K14), o acréscimo na cópia repete chaves do item real (`schedule`, `open-pull-requests-limit`); a coluna "hoje" vale, e a conferência da regra vale no formato do G2. "PyYAML · yaml 2.9.0 · Psych" é a leitura **da cópia**: "captura" quando o leitor vê um grupo do npm de `/web` que captura `@playwright/test` pela regra documentada; "2 itens /web" quando vê dois itens npm de `/web`; "inválido" é erro de leitura. **No formato do G2 (`analyze(texto)` em memória), as 90 fontes dão `unrecognized == []` hoje** (`fontes_po-saida.txt`), e com o protótipo do `@po` dão exatamente a última coluna (90/90; integrado ao `analyze` numa cópia do teste, 90/90 e o G2 de hoje 2/2, `integra-saida.txt`).

Grupo **B**: burlas; passam 2/2 hoje e pelo menos um leitor vê um grupo que captura (ou, em H8 e H8b, o item `/web` dentro de um `multi-ecosystem-group`, que a asserção (iii) proíbe). A1 a A4 são as do gate (A3 e A4 reconstruídas pelo `@sm`); de A1 a Z2, as do rascunho; de H1 a C1, achadas pelo `@po`. "exatamente" quer dizer que `unrecognized` é igual à lista, na ordem.

| Id | O que é | Fonte (TypeScript; texto exato) | Hoje: teste na cópia do yml | PyYAML · yaml 2.9.0 · Psych | `unrecognized` esperado |
|---|---|---|---|---|---|
| A1 | comentário no fim de patterns em fluxo | `GOOD + NAME + DT + '        patterns: ["*"] # todos\n'` | **2/2 (passa)** | captura · captura · captura | exatamente `patterns: ["*"] # todos` |
| A2 | comentário no fim do item de patterns | `GOOD + NAME + DT + '        patterns:\n          - "*" # todos\n'` | **2/2 (passa)** | captura · captura · captura | exatamente `- "*" # todos` |
| A3 | escalar entre aspas em 3 linhas com dependency-type: production dentro | `GOOD + NAME + '        patterns: ["*", "x\n        dependency-type: production\n        y"]\n'` | **2/2 (passa)** | captura · inválido · captura | exatamente `patterns: ["*", "x`, `y"]` |
| A4 | corpo do grupo em fluxo de 2 linhas | `GOOD + NAME + '        {dependency-type: development,\n        patterns: ["*"]}\n'` | **2/2 (passa)** | captura · captura · captura | exatamente `{dependency-type: development,`, `patterns: ["*"]}` |
| F1 | patterns em fluxo de 2 linhas | `GOOD + NAME + DT + '        patterns: ["x",\n          "*"]\n'` | **2/2 (passa)** | captura · captura · captura | exatamente `patterns: ["x",`, `"*"]` |
| F2 | curinga com escape em aspas duplas | `GOOD + NAME + DT + '        patterns: ["\\x2a"]\n'` | **2/2 (passa)** | captura · captura · captura | exatamente `patterns: ["\x2a"]` |
| F3 | curinga com escape em item de bloco | `GOOD + NAME + DT + '        patterns:\n          - "\\u002a"\n'` | **2/2 (passa)** | captura · captura · captura | exatamente `- "\u002a"` |
| F4 | exclusão só dentro de escalar de várias linhas entre aspas simples | `GOOD + NAME + DT + "        note: 'x\n" + EX + "        y'\n"` | **2/2 (passa)** | captura · inválido · captura | exatamente `note: 'x`, `y'` |
| F5 | F4 com linha que parece comentário dentro do escalar | `GOOD + NAME + DT + "        note: 'x\n# nota\n" + EX + "        y'\n"` | **2/2 (passa)** | captura · inválido · captura | exatamente `note: 'x`, `y'` |
| F6 | production dentro de escalar antes do dependency-type real | `GOOD + NAME + "        note: 'x\n        dependency-type: production\n        y'\n" + DT` | **2/2 (passa)** | captura · inválido · captura | exatamente `note: 'x`, `y'`, `dependency-type: development` |
| F7 | exclude-patterns como bloco literal | `GOOD + NAME + DT + '        exclude-patterns: \|\n          - "@playwright/test"\n'` | **2/2 (passa)** | captura · captura · captura | exatamente `exclude-patterns: \|`, `- "@playwright/test"` |
| F8 | exclude-patterns como bloco dobrado | `GOOD + NAME + DT + '        exclude-patterns: >\n          - "@playwright/test"\n'` | **2/2 (passa)** | captura · captura · captura | exatamente `exclude-patterns: >`, `- "@playwright/test"` |
| R1 | dependency-type repetido | `GOOD + NAME + '        dependency-type: production\n' + DT` | **2/2 (passa)** | captura · inválido · captura | exatamente `dependency-type: development` |
| R2 | exclude-patterns repetido | `GOOD + NAME + DT + EX + '        exclude-patterns: []\n'` | **2/2 (passa)** | captura · inválido · captura | exatamente `exclude-patterns: []` |
| R3 | patterns repetido | `GOOD + NAME + DT + '        patterns: ["x"]\n        patterns: ["*"]\n'` | **2/2 (passa)** | captura · inválido · captura | exatamente `patterns: ["*"]` |
| X1 | CR entre chaves repetidas | `GOOD + NAME + DT + '        patterns: ["x"]\r        patterns: ["*"]\n'` | **2/2 (passa)** | captura · inválido · captura | exatamente `patterns: ["x"]\u000d        patterns: ["*"]` |
| X2 | NEL entre chaves repetidas | `GOOD + NAME + DT + '        patterns: ["x"]\u0085        patterns: ["*"]\n'` | **2/2 (passa)** | captura · inválido · captura | exatamente `patterns: ["x"]\u0085        patterns: ["*"]` |
| X3 | LS entre dois dependency-type | `GOOD + NAME + '        dependency-type: production\u2028' + DT` | **2/2 (passa)** | captura · inválido · captura | exatamente `dependency-type: production\u2028        dependency-type: development` |
| X4 | PS entre chaves repetidas | `GOOD + NAME + DT + '        patterns: ["x"]\u2029        patterns: ["*"]\n'` | **2/2 (passa)** | captura · inválido · captura | exatamente `patterns: ["x"]\u2029        patterns: ["*"]` |
| G1 | groups: repetido no item | `GOOD + '    groups:\n' + NAME + DT` | **2/2 (passa)** | captura · inválido · captura | exatamente `groups:` |
| Z1 | linha em branco antes do grupo | `GOOD + '\n' + NAME + DT + '        patterns: ["*"] # todos\n'` | **2/2 (passa)** | captura · captura · captura | exatamente `patterns: ["*"] # todos` |
| Z2 | comentário na coluna 0 antes do grupo | `GOOD + '# a\n' + NAME + DT + '        patterns: ["*"] # todos\n'` | **2/2 (passa)** | captura · captura · captura | exatamente `patterns: ["*"] # todos` |
| H1 | groups em fluxo repetido no item | `GOOD + '    groups: {all: {patterns: ["*"]}}\n'` | **2/2 (passa)** | captura · inválido · captura | exatamente `groups: {all: {patterns: ["*"]}}` |
| H2 | groups com espaço antes dos dois-pontos | `GOOD + '    groups :\n' + CAP` | **2/2 (passa)** | captura · inválido · captura | exatamente `groups :` |
| H3 | groups entre aspas | `GOOD + '    "groups":\n' + CAP` | **2/2 (passa)** | captura · inválido · captura | exatamente `"groups":` |
| H4 | groups com escape | `GOOD + '    "gr\\x6fups":\n' + CAP` | **2/2 (passa)** | captura · inválido · captura | exatamente `"gr\x6fups":` |
| H5 | groups como chave explícita | `GOOD + '    ? groups\n    : {all: {patterns: ["*"]}}\n'` | **2/2 (passa)** | captura · inválido · captura | exatamente `? groups`, `: {all: {patterns: ["*"]}}` |
| H6 | groups com comentário na linha | `GOOD + '    groups: # c\n' + CAP` | **2/2 (passa)** | captura · inválido · captura | exatamente `groups: # c` |
| H7 | merge com groups no item (só o Psych sobrepõe) | `GOOD + '    <<: {groups: {all: {patterns: ["*"]}}}\n'` | **2/2 (passa)** | não · não · captura | exatamente `<<: {groups: {all: {patterns: ["*"]}}}` |
| H8 | multi-ecosystem-group com a chave entre aspas | `GOOD + '    "multi-ecosystem-group": infra\n'` | **2/2 (passa)** | não · não · não | exatamente `"multi-ecosystem-group": infra` |
| H8b | multi-ecosystem-group com espaço antes dos dois-pontos | `GOOD + '    multi-ecosystem-group : infra\n'` | **2/2 (passa)** | não · não · não | exatamente `multi-ecosystem-group : infra` |
| U1 | updates repetido | `GOOD + 'updates:\n  - package-ecosystem: npm\n    directory: /web\n    groups:\n' + CAP` | **2/2 (passa)** | captura · inválido · captura | exatamente `updates:`, `directory: /web` |
| U2 | updates em fluxo repetido | `GOOD + 'updates: [{package-ecosystem: npm, directory: /web, groups: {all: {patterns: ["*"]}}}]\n'` | **2/2 (passa)** | captura · inválido · captura | exatamente `updates: [{package-ecosystem: npm, directory: /web, groups: {all: {patterns: ["*"]}}}]` |
| U3 | documento malicioso com updates : antes de --- e do documento bom (o Psych lê o primeiro) | `'version: 2\nupdates :\n  - package-ecosystem: npm\n    directory: /web\n    groups:\n' + CAP + '---\n' + sample(GOOD)` (texto inteiro; não passa por `sample`) | **2/2 (passa)** | inválido · inválido · captura | contém `updates :`, `---` (e não `dev:`) |
| U4 | merge com updates no topo (só o Psych sobrepõe) | `GOOD + '<<: {updates: [{package-ecosystem: npm, directory: /web, groups: {all: {patterns: ["*"]}}}]}\n'` | **2/2 (passa)** | não · não · captura | exatamente `<<: {updates: [{package-ecosystem: npm, directory: /web, groups: {all: {patterns: ["*"]}}}]}` |
| I1 | segundo item com directories | `GOOD + '  - package-ecosystem: npm\n    directories:\n      - "/web"\n    groups:\n' + CAP` | **2/2 (passa)** | captura (2 itens /web) · captura (2 itens /web) · captura (2 itens /web) | exatamente `directories:`, `- "/web"` |
| I2 | segundo item com directory escapado | `GOOD + '  - package-ecosystem: npm\n    directory: "/w\\x65b"\n    groups:\n' + CAP` | **2/2 (passa)** | captura (2 itens /web) · captura (2 itens /web) · captura (2 itens /web) | exatamente `directory: "/w\x65b"` |
| I3 | segundo item em fluxo | `GOOD + '  - {package-ecosystem: npm, directory: /web, groups: {all: {patterns: ["*"]}}}\n'` | **2/2 (passa)** | captura (2 itens /web) · captura (2 itens /web) · captura (2 itens /web) | exatamente `- {package-ecosystem: npm, directory: /web, groups: {all: {patterns: ["*"]}}}` |
| I4 | segundo item com chaves a 6 espaços | `GOOD + '  -   package-ecosystem: npm\n      directory: /web\n      groups:\n        all:\n          patterns: ["*"]\n'` | **2/2 (passa)** | captura (2 itens /web) · captura (2 itens /web) · captura (2 itens /web) | contém `-   package-ecosystem: npm` (e não `dev:`) |
| I5 | segundo item com a chave directory entre aspas | `GOOD + '  - package-ecosystem: npm\n    "directory": /web\n    groups:\n' + CAP` | **2/2 (passa)** | captura (2 itens /web) · captura (2 itens /web) · captura (2 itens /web) | exatamente `"directory": /web` |
| I6 | segundo item com directory repetido | `GOOD + '  - package-ecosystem: npm\n    directory: /x\n    directory: /web\n    groups:\n' + CAP` | **2/2 (passa)** | captura (2 itens /web) · inválido · captura (2 itens /web) | exatamente `directory: /web` |
| S1 | aspas abertas no schedule do /web, fechadas no item seguinte | `'version: 2\nupdates:\n  - package-ecosystem: npm\n    directory: /web\n    schedule:\n      timezone: \'America/Sao_Paulo\n    groups:\n' + GOOD + '  - package-ecosystem: npm\n    directory: /x\n      x\'\n    groups:\n' + NAME + DT` (texto inteiro; não passa por `sample`) | **2/2 (passa)** | captura · inválido · captura | exatamente `timezone: 'America/Sao_Paulo`, `x'` |
| C1 | continuação de escalar simples: production seguido de linha mais recuada | `GOOD + NAME + '        dependency-type: production\n          development\n'` | **2/2 (passa)** | captura · captura · captura | exatamente `development` |

Grupo **P**: precaução. Passam hoje, e nenhum dos três leitores vê captura, mas a forma deixa o teste e um leitor de YAML discordarem: `directory: /web/` e `package-ecosystem: NPM` (o que o Dependabot faz com eles não foi conferido), `groups:` como primeira chave do item (a regra do bloco tem de ver o bloco mesmo assim), linha solta (YAML inválido nos três) e padrão `null` sem aspas (o teste lê o texto `null`; o PyYAML e o Psych leem nulo).

| Id | O que é | Fonte (TypeScript; texto exato) | Hoje: teste na cópia do yml | PyYAML · yaml 2.9.0 · Psych | `unrecognized` esperado |
|---|---|---|---|---|---|
| I7 | segundo item com /web/ (não canônico) | `GOOD + '  - package-ecosystem: npm\n    directory: /web/\n    groups:\n' + CAP` | **2/2 (passa)** | não · não · não | exatamente `directory: /web/` |
| I8 | segundo item para /web com package-ecosystem: NPM | `GOOD + '  - package-ecosystem: NPM\n    directory: /web\n    groups:\n' + CAP` | **2/2 (passa)** | não · não · não | exatamente `directory: /web` |
| O1 | groups como primeira chave do item /web, com group-by | `'version: 2\nupdates:\n  - groups:\n      prod:\n        dependency-type: production\n        group-by: dependency-name\n    package-ecosystem: npm\n    directory: /web\n'` (texto inteiro; não passa por `sample`) | **2/2 (passa)** | não · não · não | exatamente `group-by: dependency-name` |
| V1 | linha solta (escalar sem chave) no nível do item | `GOOD + '    solto\n'` | **2/2 (passa)** | inválido · inválido · inválido | exatamente `solto` |
| V2 | padrão null sem aspas em fluxo | `GOOD + NAME + DT + '        patterns: [null]\n'` | **2/2 (passa)** | não · não · não | exatamente `patterns: [null]` |

Grupo **B2**: já reprovam hoje por outro motivo (captura ou YAML inválido; N1 passa hoje, mas é YAML inválido nos três leitores); a recusa passa a vir **pela forma**.

| Id | O que é | Fonte (TypeScript; texto exato) | Hoje: teste na cópia do yml | PyYAML · yaml 2.9.0 · Psych | `unrecognized` esperado |
|---|---|---|---|---|---|
| M1 | âncora no valor | `GOOD + NAME + DT + '        patterns: &p ["*"]\n'` | 1/2 (reprova) | captura · captura · captura | exatamente `patterns: &p ["*"]` |
| M2 | chave de merge com mapa em fluxo | `GOOD + NAME + '        <<: {dependency-type: development}\n        patterns: ["*"]\n'` | 1/2 (reprova) | captura · captura · captura | exatamente `<<: {dependency-type: development}` |
| M3 | tag no valor | `GOOD + NAME + '        dependency-type: !!str production\n        patterns: ["*"]\n'` | 1/2 (reprova) | não · não · não | exatamente `dependency-type: !!str production` |
| X5 | comentário com NEL e patterns depois | `GOOD + NAME + DT + '        # nota\u0085        patterns: ["*"]\n'` | 1/2 (reprova) | captura · captura · captura | exatamente `# nota\u0085        patterns: ["*"]` |
| X6 | NBSP no fim da linha | `GOOD + NAME + DT + '        patterns: ["*"]\u00a0\n'` | 1/2 (reprova) | inválido · inválido · inválido | exatamente `patterns: ["*"]\u00a0` |
| N1 | chave de corpo antes do primeiro grupo | `DT + GOOD` | **2/2 (passa)** | inválido · inválido · inválido | exatamente `dependency-type: development` |
| N2 | item depois de chave escalar | `GOOD + NAME + '        patterns:\n' + DT + '          - "*"\n'` | 1/2 (reprova) | captura · captura · captura | exatamente `- "*"` |
| N3 | recuo de 9 espaços | `GOOD + NAME + DT + '         patterns: ["*"]\n'` | 1/2 (reprova) | inválido · inválido · inválido | exatamente `patterns: ["*"]` |
| N3b | recuo de 7 espaços | `GOOD + NAME + DT + '       patterns: ["*"]\n'` | 1/2 (reprova) | inválido · inválido · inválido | exatamente `patterns: ["*"]` |
| N4 | chave group-by (fora das cinco) | `GOOD + NAME + DT + '        group-by: dependency-name\n'` | 1/2 (reprova) | captura · captura · captura | exatamente `group-by: dependency-name` |
| N5 | update-types repetido | `GOOD + NAME + '        update-types:\n          - minor\n        update-types:\n          - patch\n'` | 1/2 (reprova) | captura · inválido · captura | exatamente `update-types:` |
| N9 | aspas desencontradas no valor | `GOOD + NAME + '        dependency-type: "development\n'` | 1/2 (reprova) | inválido · inválido · inválido | exatamente `dependency-type: "development` |
| N10 | chave do corpo entre aspas | `GOOD + NAME + '        "dependency-type": development\n'` | 1/2 (reprova) | captura · captura · captura | exatamente `"dependency-type": development` |
| L1 | itens da exclusão a 12 espaços | `GOOD + NAME + DT + '        exclude-patterns:\n            - "@playwright/test"\n'` | 1/2 (reprova) | não · não · não | exatamente `- "@playwright/test"` |
| L2 | item de fluxo com vírgula entre aspas | `GOOD + NAME + DT + '        exclude-patterns: ["@playwright/test,x"]\n'` | 1/2 (reprova) | captura · captura · captura | exatamente `exclude-patterns: ["@playwright/test,x"]` |

Grupo **Q**: custo. Formas legítimas ou inofensivas que passam a ser recusadas (RISK-B53-01). Q1 e Q3 já reprovam hoje, pelo motivo errado; as outras passam hoje.

| Id | O que é | Fonte (TypeScript; texto exato) | Hoje: teste na cópia do yml | PyYAML · yaml 2.9.0 · Psych | `unrecognized` esperado |
|---|---|---|---|---|---|
| Q1 | comentário no fim de dependency-type | `'      prod-c:\n        dependency-type: production # só produção\n'` | 1/2 (reprova) | não · não · não | exatamente `dependency-type: production # só produção` |
| Q3 | comentário no fim do item da exclusão | `GOOD + NAME + DT + '        exclude-patterns:\n          - "@playwright/test" # fora\n'` | 1/2 (reprova) | não · não · não | exatamente `- "@playwright/test" # fora` |
| Q4 | comentário no fim de chave do item | `GOOD + '    open-pull-requests-limit: 5 # max\n'` | **2/2 (passa)** | não · inválido · não | exatamente `open-pull-requests-limit: 5 # max` |
| Q5 | valor sem aspas com parênteses | `GOOD + '    commit-message:\n      prefix: chore(deps)\n'` | **2/2 (passa)** | não · não · não | exatamente `prefix: chore(deps)` |
| Q6 | hora sem aspas | `GOOD + '    schedule:\n      interval: weekly\n      time: 09:15\n'` | **2/2 (passa)** | não · inválido · não | exatamente `time: 09:15` |
| Q7 | âncora para reaproveitar schedule | `GOOD + '    schedule: &semanal\n      interval: weekly\n'` | **2/2 (passa)** | não · inválido · não | exatamente `schedule: &semanal` |
| Q8 | outro ecossistema no /web (docker) | `GOOD + '  - package-ecosystem: docker\n    directory: /web\n'` | **2/2 (passa)** | não · não · não | exatamente `directory: /web` |
| Q9 | CRLF no texto inteiro | `sample(GOOD).replace(/\n/g, '\r\n')` (texto inteiro; não passa por `sample`) | **2/2 (passa)** | não · não · não | contém `version: 2\u000d`, `groups:\u000d` (e não `dev:`) |
| Q10 | directories num item de monorepo | `GOOD + '  - package-ecosystem: npm\n    directories:\n      - "/pacotes/*"\n'` | **2/2 (passa)** | não · não · não | exatamente `directories:`, `- "/pacotes/*"` |
| Q11 | dois espaços depois dos dois-pontos | `GOOD + '    open-pull-requests-limit:  5\n'` | **2/2 (passa)** | não · inválido · não | exatamente `open-pull-requests-limit:  5` |
| N7 | item de patterns sem aspas | `GOOD + NAME + DT + '        patterns:\n          - react\n'` | **2/2 (passa)** | não · não · não | exatamente `- react` |
| Q12 | escape entre aspas duplas fora do bloco groups | `GOOD + '    commit-message:\n      prefix: "deps\\u0021"\n'` | **2/2 (passa)** | não · não · não | exatamente `prefix: "deps\u0021"` |
| W1 | NEL em comentário antes de updates | `'version: 2\n# nota\u0085\nupdates:\n  - package-ecosystem: npm\n    directory: /web\n    groups:\n' + GOOD` (texto inteiro; não passa por `sample`) | **2/2 (passa)** | não · não · não | exatamente `# nota\u0085` |

Grupo **K**: controles. `unrecognized == []` e `capturing` igual ao de hoje. K4, K11 e K12 são aceitas **como forma** e o grupo é lido como capturando (`exclude-patterns: []` não exclui; `update-types` e `dependency-type` fora da lista não fazem o grupo deixar de capturar).

| Id | O que é | Fonte (TypeScript; texto exato) | Hoje: teste na cópia do yml | PyYAML · yaml 2.9.0 · Psych | `unrecognized` · `capturing` esperados |
|---|---|---|---|---|---|
| K1 | grupo da exclusão (forma do arquivo real) | `GOOD` | **2/2 (passa)** | não · não · não | `[]` · `[]` |
| K2 | patterns em fluxo com a exclusão | `GOOD + NAME + DT + '        patterns: ["*"]\n' + EX` | **2/2 (passa)** | não · não · não | `[]` · `[]` |
| K3 | update-types em fluxo | `PRODG.replace('        update-types:\n          - patch\n', '        update-types: [minor, patch]\n')` | **2/2 (passa)** | não · não · não | `[]` · `[]` |
| K4 | exclude-patterns: [] vazio (forma aceita, captura detectada) | `GOOD + NAME + DT + '        exclude-patterns: []\n'` | 1/2 (reprova) | captura · captura · captura | `[]` · `["dev-all"]` |
| K5 | comentários de linha inteira e linha em branco | `GOOD + '# a\n      # b\n\n        # c\n' + PRODG` | **2/2 (passa)** | não · não · não | `[]` · `[]` |
| K6 | item com aspas simples | `GOOD + NAME + DT + "        exclude-patterns:\n          - '@playwright/test'\n"` | **2/2 (passa)** | não · não · não | `[]` · `[]` |
| K7 | applies-to | `GOOD + NAME + DT + '        applies-to: security-updates\n' + EX` | **2/2 (passa)** | não · não · não | `[]` · `[]` |
| K8 | nome entre aspas e mesma chave em grupos diferentes | `GOOD + '      "dev-2":\n' + DT + EX` | **2/2 (passa)** | não · não · não | `[]` · `[]` |
| K9 | grupo só de produção | `PRODG` | **2/2 (passa)** | não · não · não | `[]` · `[]` |
| K10 | fluxo com espaço dentro dos colchetes (era Q2) | `GOOD + NAME + DT + '        exclude-patterns: [ "@playwright/test" ]\n'` | **2/2 (passa)** | não · não · não | `[]` · `[]` |
| K11 | item de update-types fora da lista (era N6; captura detectada) | `GOOD + NAME + '        update-types:\n          - mayor\n'` | 1/2 (reprova) | captura · captura · captura | `[]` · `["dev-all"]` |
| K12 | dependency-type desconhecido (era N8; captura detectada) | `GOOD + NAME + '        dependency-type: dev\n'` | 1/2 (reprova) | captura · captura · captura | `[]` · `["dev-all"]` |
| K13 | chaves legítimas do item depois de groups | `GOOD + '    commit-message:\n      prefix: "chore(deps)"\n    labels:\n      - dependencies\n    ignore:\n      - dependency-name: "next"\n        update-types: ["version-update:semver-major"]\n    versioning-strategy: increase\n'` | **2/2 (passa)** | não · não · não | `[]` · `[]` |
| K14 | cron entre aspas e outro item em outro diretório | `GOOD + '    schedule:\n      interval: "cron"\n      cronjob: "15 9 * * 1"\n  - package-ecosystem: docker\n    directory: /\n'` | **2/2 (passa)** | não · inválido · não | `[]` · `[]` |

Leitura dos achados novos: **H1 a H7** são a chave `groups` repetida no item em outra grafia (fluxo, espaço antes dos dois-pontos, aspas, escape, `? `, comentário na linha, merge); o teste só reconhece `^ {4}groups:\s*$` e lê o primeiro, o PyYAML e o Psych ficam com o último (H7: só o Psych sobrepõe uma chave explícita com o merge). **U1 a U4** fazem o mesmo com `updates` no topo (U3: com `---`, o Psych lê o **primeiro** documento, e o teste, o segundo). **I1 a I6** acrescentam um segundo item npm para `/web` que o teste não reconhece (`directories`, escape, fluxo, recuo de 6, chave entre aspas, `directory` repetido): os três leitores veem dois itens para `/web`; a documentação do Dependabot pede que blocos do mesmo ecossistema e ramo não se sobreponham em diretório ("you must ensure that all values are unique and there is no overlap in directories defined", página de opções, `directories or directory`, lida em 2026-12-07), mas o que ele faz quando se sobrepõem não foi conferido. **S1** abre um escalar entre aspas simples fora de `groups:` (no `schedule` do `/web`) e fecha no item seguinte: o PyYAML e o Psych leem como `groups` do `/web` o grupo `aiox-minor-patch` do item de baixo, que captura; o teste lê o `groups:` real. **H8 e H8b**: os três leitores veem `multi-ecosystem-group: infra` no item `/web` (`h8-leitura.txt`); a asserção (iii) só procura a chave sem aspas e colada nos dois-pontos. **C1**: `dependency-type: production` seguido de uma linha mais recuada é um escalar de duas linhas (`production development`) para os três leitores; o teste lê `production`.

**Fora do corpo (correção do `@po` ao rascunho):** a frase do rascunho "Uma tentativa de esconder o `groups:` real atrás de uma chave entre aspas (`"groups":`) dá YAML inválido nos dois leitores e não foi reproduzida. Só `groups:` repetido (G1) é burla viva" não vale: com a chave entre aspas **depois** do bloco real (H3), o PyYAML e o Psych leem o grupo que captura e o teste passa 2/2; o mesmo para H1, H2, H4 a H6, U1, U2, I1 a I6 e S1 (todas 2/2 hoje, medido). O `directory:` repetido **no mesmo item** reprova hoje por acaso, como o rascunho diz; num **segundo** item (I6), passa.

## Valor

O guardrail que protege o `@playwright/test` de grupos do Dependabot passa a **falhar fechado no corpo do grupo**, como já falha no nome: não depende de alguém lembrar de uma forma de YAML por vez. O custo de errar, se a forma passa em branco, é o PR de atualização vermelho segurando um grupo inteiro (efeito da B-13 e do TEST-RF10-01). A recusa vale para o próximo `dependabot.yml` escrito por pessoa ou por ferramenta, e a mensagem diz a linha e o conserto.

## Desenho decidido pelo `@po` (D1, D2; substitui a "Proposta de desenho" do rascunho)

O `@sm` propôs a alternativa A (forma única só dentro de `groups:` do `/web`, mais as regras de caracteres e de `groups:` repetido). O ataque do `@po` achou **21 burlas fora desse recorte** que o protótipo do `@sm` deixa passar (grupo B, H1 a C1, menos C1, que A também fecha; `ataque_a-saida.txt`, `ataque_b-saida.txt`, `ataque_b_proto_sm.txt`). O problema é o recorte: o teste lê o arquivo como texto **em todas as partes** que decidem o que um leitor de YAML vê (qual `updates`, qual item é o `/web`, qual `groups`), e qualquer linha não conferida pode abrir um escalar, repetir uma chave ou mudar o recuo. Por isso a regra decidida vale para o **arquivo inteiro**, e é **mais simples de enunciar** que a lista de formas do corpo: só o YAML mais simples é aceito.

> **Regra, em uma frase:** o `dependabot.yml` inteiro só pode usar o YAML mais simples (uma chave por linha, valor de uma linha só, lista com `- `, recuo que só aumenta depois de `chave:` sem valor, nenhuma chave repetida no mesmo mapa, nenhum caractere invisível ou fora do ASCII em posição de espaço ou quebra), um único item tem `directory: /web`, e o bloco `groups:` do npm de `/web` tem nome com 6 espaços, uma das cinco chaves com 8 e itens entre aspas com 10; qualquer outra linha reprova, com a linha e o conserto.

**Três passos, nesta ordem** (função pura de texto, só `node:*`; protótipo de referência, **não é a implementação**: `/tmp/claude-0/s/414586641564/scratchpad/po-b53/bin/regra.mjs`, `fileShapeProblems`). Cada linha reprovada entra **uma vez** em `unrecognized` (a lista de hoje), aparada, na ordem do arquivo; uma linha reprovada num passo **não é lida pelos seguintes e não muda o estado do passo 3** (sem cascata).

1. **Caracteres (arquivo inteiro).** Reprova a linha que contém CR, tabulação, outro controle C0, DEL, C1 (inclui NEL), U+00A0, U+1680, U+2000 a U+200F, U+2028 a U+202F, U+205F a U+206F, U+3000 ou U+FEFF. Na lista, cada um desses caracteres aparece trocado por `\uxxxx` (4 dígitos hexadecimais minúsculos; o CR vira `\u000d`). O `ó` e as letras acentuadas dos comentários continuam valendo.
2. **Bloco `groups:` do item npm de `/web`** (as linhas que `groupsOf` lê, na mesma visão de `updateItems`, inclusive quando `groups:` é a primeira chave do item, fonte O1). Linha em branco e comentário de linha inteira passam. Com 6 espaços: o nome do `GROUP_NAME` de hoje (`:59`, sem mudança). Antes do primeiro nome: nenhuma outra linha. Com 8 espaços: só `dependency-type`, `applies-to`, `patterns`, `exclude-patterns` ou `update-types`, sem aspas. Com 10 espaços: só item `- …`. Outro recuo reprova. Em `patterns` e `exclude-patterns`, cada padrão vai **entre aspas** (par igual; entre aspas duplas, sem barra invertida; em fluxo, também sem vírgula dentro): `- "x"`, `- 'x'`, `["x", 'y']`, `[]`.
3. **Forma da linha e estrutura (arquivo inteiro).** Fora linha em branco e comentário de linha inteira (`^ *#`), toda linha é `recuo` + opcional `- ` + `chave:` (sem valor), `chave: valor` (um espaço depois dos dois-pontos) ou `recuo- valor`.
   - `chave` é `[a-z][a-z0-9-]*`, sem aspas. Só um nome de grupo (filho direto de uma chave `groups`) pode ter a forma do `GROUP_NAME` (`[\w.|-]+`, aspas opcionais num par igual).
   - `valor` é um destes: sem aspas, `[A-Za-z0-9_./][A-Za-z0-9_./-]*`; entre aspas duplas, sem `"` nem `\` dentro; entre aspas simples, sem `'` dentro; ou lista em fluxo de uma linha só, `[a, "b"]`, com itens dessas formas (espaço opcional junto aos colchetes e às vírgulas).
   - **Estrutura:** uma linha só pode ter recuo maior que a anterior quando a anterior terminou em `chave:` sem valor (ela abre o bloco). Ao voltar, o recuo tem de ser o de um bloco ainda aberto e do mesmo tipo: `- ` onde há lista, chave onde há mapa.
   - **Chave repetida no mesmo mapa reprova** (a segunda; nomes de grupo comparados sem as aspas). Isso cobre `version`, `updates`, `groups`, `directory`, as chaves do corpo e os nomes de grupo.
   - **Chaves de item:** `directories` reprova. `directory` só na forma `/pasta/sub` (letras, dígitos, `_ . -`, sem barra no fim, sem `.` nem `..` como pasta; aspas opcionais). O valor `/web` só pode aparecer em **um** `directory` do arquivo (o segundo reprova, qualquer ecossistema).

**Por que isso fecha a classe.** Com o passo 3, nenhuma linha aceita abre escalar de várias linhas, fluxo de várias linhas, âncora, alias, tag, merge, chave explícita, documento novo ou continuação. Então um `#` no começo da linha é sempre comentário de verdade (por isso `withoutComments`, `:29`, pode continuar onde está). E a estrutura que um leitor de YAML vê é a do recuo, a mesma que `updateItems`, `groupsOf`, `scalar` e `listValue` leem. O passo 2 garante que o bloco que o teste lê tem os recuos fixos que essas funções esperam. O teste não precisa conhecer as chaves do Dependabot fora do corpo do grupo: chave nova (`labels`, `commit-message`, `ignore`, `cooldown`) passa se estiver na forma simples (K13, K14).

**Medido no protótipo:**

| Conferência | Resultado |
|---|---|
| `dependabot.yml` real | 0 recusas |
| As 90 fontes da tabela | 90/90 iguais à última coluna |
| Integrado ao `analyze` numa cópia do teste | G1 e G2 de hoje 2/2: as 18 amostras do G2 dão o `unrecognized` esperado, sem linha repetida |
| M1 a M10 da `REL-FIX-010` em cópia do yml | todas morrem; só M9 muda de lugar (AC10) |
| N1 a N10 da `REL-FIX-017` | N3 a N10 morrem no G2; N1 e N2 ficam vivas por equivalência (AC10) |
| Mutantes Y1 a Y29 do detector | 29/29 mortos (`mutantes-saida.txt`) |

### Alternativas (o que o `@po` mediu)

| | Como | Veredito do `@po` |
|---|---|---|
| **A. Forma única só do corpo (rascunho)** | 6 formas dentro de `groups:` do `/web` e duas regras de arquivo | **Insuficiente, medido.** S1, H1 a H8b, U1 a U4 e I1 a I6 passam com o protótipo do `@sm` (0 recusas) e são lidas como captura por pelo menos um leitor. |
| **D. Forma única do item `/web` inteiro** | A, estendida a toda linha do item | **Insuficiente.** Fecha S1 e H1 a H8b, mas não U1 a U4 (nível do topo) nem I1 a I6 (outro item), nem o escalar aberto num item anterior que engole o `/web` real (variante T1b, `ataque_b-saida.txt`). |
| **E. Forma simples do arquivo inteiro mais o bloco do `/web` (decidida)** | os três passos acima | Fecha todas as burlas achadas. A regra é genérica: nenhuma chave do Dependabot fora do corpo precisa estar no teste. Custo: grupo Q. |
| **B. Enumerar formas proibidas** | uma regra por burla | Não, pelos mesmos motivos do rascunho: segue aberta por omissão. |
| **C. Leitor de YAML** | importar `yaml` | Não: proibido pela regra 3 (`guardrails-sem-import.test.ts:14`). |

### Por que as lições das stories vizinhas valem aqui

As cinco lições do rascunho continuam valendo (linha que parece comentário, forma única, âncora e merge, chave repetida, quebras exóticas). A sexta é desta validação. Na B-51 e na B-52, a primeira decisão do `@po` deixou burlas **dentro** do que dizia cobrir. Aqui, o recorte proposto era menor que a superfície que o teste lê. A regra decidida não tem recorte: o recorte do passo 2 só **acrescenta** exigências a linhas que o passo 3 já conferiu.

## O que já existe e fica como está

- `GROUP_NAME` (`:59`), a regra do nome (`:72-75`), `withoutComments` (`:29`), `updateItems` (`:35-38`), `scalar`, `listValue`, `analyze`, a regra de captura (`:95-100`), `unquoted` (`:101-103`), o G1 (`:115-132`): asserções (i), recusadas, (ii), (iii), (iv) e (v), nessa ordem e com o mesmo texto. A mensagem pura (`:109-113`) só é **acrescida**.
- As 18 amostras do G2 (`:143-163`) ficam com o mesmo resultado esperado. Medido com o protótipo integrado: as 12 de `unrecognized` vazio continuam vazias, e as 6 de recusa dão a mesma linha, uma vez só.
- A regra de captura continua ignorando `update-types` e `applies-to` (leitura conservadora). A regra nova só decide se a linha é **legível**, não o que ela significa.
- Os passos 1 e 3 rodam sobre o texto **cru** do arquivo inteiro, mesmo quando `webItems.length !== 1`. O G1 continua checando (i) antes da asserção de recusadas, de propósito (RISK-B53-06).

## Critérios de Aceitação

Constantes: as de "Reprodução" (`DT`, `EX`, `GOOD`, `NAME`, `PRODG`, `sample`) e `CAP`. As fontes vêm da "Tabela de fontes", com o texto **exato**. "`dependabot.yml` real" é o texto lido de `.github/dependabot.yml`.

1. **AC1 — vermelho primeiro (TDD).** O `@dev` escreve a tabela do AC4 a AC6 **contra o código de hoje** (casos novos no G2, ou um teste novo ao lado, só com `node:*`) e registra em "Dev Agent Record" o comando e a saída. Hoje têm de falhar **todas** as fontes dos grupos B, P, B2 e Q (todas devolvem `unrecognized == []`) e passar **todas** as do grupo K. Só depois escreve a regra.
2. **AC2 — regra decidida.** `analyze` devolve em `unrecognized` as linhas reprovadas pelos três passos de "Desenho decidido pelo `@po`", com a ordem, a forma de mostrar e a regra "sem cascata" de lá, mais as da regra do nome (B-35) que ainda não estiverem na lista, sem repetir linha. Nenhuma linha é descartada por texto antes do passo 1, nem a que começa por `#`. Função pura de texto, **sem import novo**.
3. **AC3 — o `dependabot.yml` atual passa, sem edição.** O G1 continua verde sobre o arquivo real, com 0 recusas. O teste **não fixa** a contagem de linhas nem de formas. `git diff --name-only` não lista nada em `.github/`.
4. **AC4 — burlas e precaução reprovam (autoteste em memória).** Para cada fonte dos grupos **B**, **P** e **B2**, `analyze(texto).unrecognized` é **exatamente** a lista da última coluna. Nas marcadas "contém" (U3, I4), contém cada linha listada e não contém `dev:`. A1 a A4 são as quatro primeiras do grupo B. O `capturing` dessas fontes não é afirmado.
5. **AC5 — controles verdes.** Para cada fonte do grupo **K**, `unrecognized` é `[]` e `capturing` é o da tabela. No `dependabot.yml` real, `unrecognized` é `[]`.
6. **AC6 — o custo está fixado (grupo Q).** Para cada fonte do grupo **Q**, `unrecognized` é exatamente a lista da tabela; em Q9, contém as linhas listadas. É o custo aceito (D4, D5, D6, D10). O teste existe para que afrouxar a regra no futuro seja uma decisão escrita.
7. **AC7 — mensagem útil.** `unrecognizedShapeMessage(linhas)` (`:109-113`) continua trazendo `.github/dependabot.yml`, `forma de grupo não reconhecida`, cada linha entre aspas, `Conserto` e o texto de hoje sobre o nome do grupo. Ganha um parágrafo com a regra do arquivo, nesta substância:
   - o teste lê o arquivo inteiro como texto e só aceita o YAML mais simples (story REL-FIX-029);
   - uma chave por linha, em minúsculas e sem aspas (nome de grupo segue a regra acima);
   - `chave: valor` com um espaço depois dos dois-pontos, ou `chave:` sozinha com o conteúdo mais recuado nas linhas de baixo;
   - item de lista com `- `;
   - valor de uma linha só: sem aspas só com letras, dígitos, `_ . / -`; entre aspas duplas sem barra invertida; ou lista `[a, b]` na mesma linha;
   - comentário só em linha própria, **nunca no fim da linha**;
   - sem **chave repetida** no mesmo mapa; sem escalar de várias linhas, `|`, `>`, `&`, `*nome`, `!`, `<<`, `?`, `{ }`, `---`;
   - sem **CR**, tabulação nem espaço ou quebra de linha fora do ASCII;
   - um só item com `directory: /web`, `directory` na forma `/pasta/sub` e sem `directories`;
   - no bloco `groups:` do npm de `/web`: nome com 6 espaços; com 8, só `dependency-type`, `applies-to`, `patterns`, `exclude-patterns` ou `update-types`; itens com 10; cada padrão de `patterns` e `exclude-patterns` entre aspas.

   O G2 confere as peças de hoje (`:170-173`) e mais estas, letra a letra: `"comentário no fim"`, `"chave repetida"`, `"CR"`, `"directory: /web"`, `"dependency-type"`, `"entre aspas"`. A mensagem **não** ganha PII nem caminho de storage: só texto do `dependabot.yml`.
8. **AC8 — prova na cópia do yml (`@qa`).** Fazer na cópia, uma fonte por vez, pelo método da "Tabela de fontes": A1, A2, A3, A4, S1, U1, H4, H8, I1 e C1 (todas 2/2 hoje). Cada uma faz `node --test tests/unit/guardrails/dependabot.test.ts` sair com 1 falha no G1, na asserção de recusadas (`:118`), com a mensagem do AC7 trazendo a linha da tabela. K1 (o arquivo sem acréscimo) dá 2/2. O arquivo real com CRLF reprova na mesma asserção. O arquivo da árvore **nunca** é alterado: `git status` limpo no fim.
9. **AC9 — nada existente afrouxado.** As 18 amostras do G2 e as 6 asserções do G1 ficam com o mesmo conteúdo. O `@dev` registra antes e depois: testes executados no arquivo (hoje 2), chamadas `test(` no começo de linha (hoje 2) e ocorrências de `assert.` (hoje 8). Os números depois só crescem. Nenhum teste é removido, pulado (`skip`, `todo`) nem enfraquecido. As asserções (iv) e (v) não saem do lugar, mesmo que (v) deixe de ser alcançável pelo item sem aspas (M9): fica como segunda barreira.
10. **AC10 — mutações anteriores.** M1 a M12 da `REL-FIX-010` e N1 a N10 da `REL-FIX-017` continuam mortas, cada uma onde estava, com três exceções medidas no protótipo do `@po` (`mut_m-saida.txt`, `mut_n-saida.txt`):
    - **M9** (tirar as aspas do item) passa a morrer na asserção de recusadas, antes de (v).
    - **N1** (a linha de 6 espaços não reconhecida volta para o corpo do grupo anterior) e **N2** (a recusa só depois de um grupo lido) ficam **vivas por equivalência**: a linha continua recusada pelos passos 2 e 3, e o que o G2 observa não muda. A mesma classe vale para F-tirar-recusa e Q3 do gate da `REL-FIX-017`.

    O `@qa` registra onde cada mutação morreu e confirma as equivalentes. N11 segue viva na suíte, como no gate da `REL-FIX-017` (INFO-RF17-03), e coberta pelo AC8.
11. **AC11 — comentário de limites (só comentário).** O cabeçalho (`:5-13`) ganha:
    - o que o G1 agora exige: os três passos, em frases curtas;
    - o que **não** lê: o significado das chaves fora do corpo do grupo; `update-types` e `applies-to` na regra de captura; a caixa do nome do pacote (B-74); como o Dependabot lê cada forma; um item de outro diretório que alcance `/web` (por exemplo, workspaces do npm na raiz, que hoje não existem: `package.json:1-16`).

    A frase "Leitura por regex, sem parser de YAML" fica.
12. **AC12 — guardrails sem import.** `guardrails-sem-import.test.ts` segue verde (3/3). Os imports de `dependabot.test.ts` não mudam (`node:assert/strict`, `node:fs`, `node:path`, `node:test`), e o cabeçalho "não executa código" fica na primeira linha.
13. **AC13 — gate de saída.** Em `web/`: `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/guardrails/dependabot.test.ts` verde. Da raiz: `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK." (o arquivo não conta para a cobertura, cabeçalho `:1-2`).
14. **AC14 — escopo do diff.** `git diff --name-only` contra a base lista só `web/tests/unit/guardrails/dependabot.test.ts`, esta story e o gate do `@qa`. Nada em `.github/`, `web/src/`, `supabase/`, `docs/plano-conclusao-2026-12.md`, `docs/STATUS.md` nem `.aiox-core/`.
15. **AC15 — CI e fecho.** CI do PR verde nos checks obrigatórios (`REQUIRED_CHECKS`, `ci-workflows.test.ts`). O orquestrador registra no Change Log o run do PR e o do `main`, anota no gate da `REL-FIX-017` o fechamento do TEST-RF17-01 e aplica no plano o "Texto proposto para o plano" (B-53 e B-74).

## Mutações e provas obrigatórias

Duas camadas, como nas stories vizinhas:

1. **Teste permanente em memória** (`@dev`): a tabela de fontes (AC4 a AC6) e a mensagem (AC7).
2. **Mutação em cópia de trabalho** (`@qa`): uma por vez, **desfeita** com `git checkout -- web/tests/unit/guardrails/dependabot.test.ts` (e, nas de cópia do yml, `git checkout -- .github/dependabot.yml`). `git status` limpo no fim; nada commitado.

**A. Em cópia do `dependabot.yml` (`@qa`):** o AC8, mais M1 a M10 da `REL-FIX-010` e V-N12 da `REL-FIX-017` (AC10).

**B. Mutantes do detector** (`@dev` e `@qa`, um por vez; cada um tem de derrubar pelo menos um teste). Y1 a Y29 foram **executados pelo `@po` no protótipo** (`/tmp/claude-0/s/414586641564/scratchpad/po-b53/bin/mutantes.mjs`; 29/29 mortos; a coluna "morto por" é do protótipo). Se a implementação usar outra estrutura e algum sobreviver, o `@dev` reforça o teste (não rebaixa a tabela) e registra. Y30 depende da mensagem do `@dev` e não foi executado.

| Id | Mutante | Morto por (protótipo) |
|---|---|---|
| Y1 | passo 1 desligado | X5, W1 |
| Y2 | passo 1 só para CR | X5, W1 |
| Y3 | passo 1 só depois da linha `groups:` | W1 |
| Y4 | recuo não conferido (volta a recuo que não existe, tipo trocado) | F7, F8, I1, N2, Q10 |
| Y5 | chave repetida no mesmo mapa aceita | F6, R1, R2, R3, G1, U1, N5 |
| Y6 | chave entre aspas ou fora de `[a-z][a-z0-9-]*` aceita fora de `groups` | H8 |
| Y7 | `directories` aceito | I1, Q10 |
| Y8 | `directory` fora da forma `/pasta/sub` aceito | I7 |
| Y9 | segundo `directory: /web` aceito | U1, I8, Q8 |
| Y10 | passo 2 desligado | O1, V2, N1, N4, L1, L2, N7 |
| Y11 | linha antes do primeiro nome aceita | N1 |
| Y12 | qualquer chave de 8 espaços no corpo | O1, N4 |
| Y13 | recuo diferente de 6, 8 e 10 aceito no bloco | L1 |
| Y14 | barra invertida aceita entre aspas duplas | Q12 |
| Y15 | vírgula aceita em padrão de fluxo no bloco | L2 |
| Y16 | linha reprovada muda o estado do passo 3 (cascata) | G1, H3, U1, N5 |
| Y17 | valor sem a âncora `$` (aceita texto depois) | Q1, Q4, Q5, Q6 |
| Y18 | valor sem aspas aceita espaço e `#` | Q4 |
| Y19 | espaço antes dos dois-pontos aceito | H8b, U3 |
| Y20 | comentário de linha inteira recusado | o arquivo real, F5, Z2, K5 |
| Y21 | linha mais recuada aceita sem `chave:` aberta antes (continuação) | F7, F8, I1, N2, Q10 |
| Y22 | `/web` contado só em item npm | U1, I8, Q8 |
| Y23 | barra no fim aceita em `directory` | I7 |
| Y24 | passo 2 acha o bloco na linha crua, não na visão de `updateItems` | O1, V2, N1, N4, L1, L2, N7 |
| Y25 | linha reprovada não registrada | todas de B, P, B2 e Q |
| Y26 | passos 1 e 3 só dentro do item `/web` | U1, U3, I1 a I8, S1, Q8, Q10 |
| Y27 | `valor` aceito como linha solta, sem `- ` | V1 |
| Y28 | padrão sem aspas aceito em `patterns`/`exclude-patterns` do bloco | V2, L2, N7 |
| Y29 | passos rodam depois de `withoutComments` | X5, W1 |
| Y30 | mensagem sem a linha, sem `Conserto` ou sem uma das peças do AC7 | AC7 (G2, conferência da função pura) |

## Tarefas

- [x] 1. `@po` valida a story e decide D1 a D10 (2026-12-07, GO 8/10).
- [x] 2. `@dev` (TDD, AC1): registrar as contagens de antes (AC9); escrever `CAP`, a tabela de fontes e os casos do AC4 a AC7 contra o código de hoje; rodar e registrar o vermelho, **sem tocar `.github/`**.
- [x] 3. `@dev`: implementar os passos 1 a 3 (AC2) no mesmo canal `unrecognized`, a mensagem do AC7 e o comentário de limites (AC11); conferir o arquivo real (AC3).
- [x] 4. `@dev`: rodar os mutantes Y1 a Y30 na implementação; comandos do AC13; `git diff --name-only` (AC14); contagens de depois (AC9); File List e Dev Agent Record.
- [x] 5. `@qa`: camada A (AC8, M1 a M10, V-N12), mutantes Y1 a Y30 e N1 a N10 (AC10); ataque próprio; gate em `docs/qa/gates/REL-FIX-029-*.yml` (iteração 1: CONCERNS, `5ab1c3f`).
- [x] 5b. `@po`: decisão sobre o gate (iteração 2; seção "Decisão do `@po` sobre o gate (iteração 2)").
- [x] 5c. `@dev`: iteração 2, tarefas I2-1 a I2-5 daquela seção (AC16 a AC22).
- [ ] 5d. `@qa`: gate da iteração 2 sobre o commit novo.
- [ ] 6. Orquestrador: PR, CI, fecho no gate da `REL-FIX-017` e no plano (AC15), com o "Texto final para o plano (iteração 2)".

## Riscos

- **RISK-B53-01: falso alarme por forma legítima** (grupo Q; decisões D4, D5, D6 e D10). Passam a reprovar formas que um leitor de YAML aceitaria:
  - comentário no fim de **qualquer** linha (Q1, Q3, Q4);
  - valor sem aspas com outro caractere (Q5: `chore(deps)`; Q6: `09:15`, que o YAML 1.1 lê como número);
  - âncora (Q7); `directory: /web` em outro ecossistema (Q8); CRLF (Q9); `directories` (Q10); dois espaços depois dos dois-pontos (Q11); escape entre aspas (Q12);
  - padrão sem aspas no bloco do `/web` (N7); NEL em comentário (W1).

  Hoje o arquivo não tem nenhuma. Aceito: falha alto, e a mensagem diz o conserto (comentário em linha própria, valor entre aspas, escrever por extenso). Q2 do rascunho (espaço dentro dos colchetes) **deixou** de ser custo: virou K10.
- **RISK-B53-02: CRLF local.** O repositório força LF (`.gitattributes:2`). Um editor que grave CR e rode o teste **local** reprova pelo passo 1 (hoje o CRLF passa 2/2, medido de novo pelo `@po`). O conserto é de um comando.
- **RISK-B53-03: chave nova do Dependabot.** Fora do corpo do grupo, chave nova passa se estiver na forma simples (K13, K14). No corpo, `group-by` (documentada) e qualquer chave futura reprovam até o teste ganhar a chave (D3).
- **RISK-B53-04: o que o Dependabot lê.** O oráculo é a documentação e três leitores (PyYAML 6.0.3, `yaml` 2.9.0, Psych 5.1.2), que divergem em várias fontes. Não foi conferido como o Dependabot resolve. A regra reprova **todas** as formas dessa região, então não depende da resposta; o risco é só reprovar o que o Dependabot aceitaria, que é o lado seguro.
- **RISK-B53-05: acoplamento do arquivo inteiro.** Qualquer edição do `dependabot.yml` passa por este teste. É o preço de fechar o recorte (D2). O que reduz o custo: a regra é genérica (forma de linha e recuo), não uma lista de chaves do Dependabot.
- **RISK-B53-06: a ordem das asserções do G1.** A de recusadas (`:118`) vem **depois** de (i) e **antes** de (ii) a (v), de propósito (V-N12 da `REL-FIX-017`). Não mudar. Uma forma que derrube (i) primeiro (por exemplo, `updates :` sem nenhum `updates:`) reprova com a mensagem de (i), mais pobre, mas fechada.
- **RISK-B53-07: caixa do padrão.** `"@Playwright/*"` passa, porque o teste compara com caixa (`:31-32`), e isso não é forma de YAML. Como o Dependabot compara nomes não foi conferido (A13 do gate da `REL-FIX-017`). Fora desta story: linha **B-74** proposta.
- **RISK-B53-08: conflito de arquivo.** Nenhum com a B-51 nem com a B-52 (as duas mexem em `ci-workflows.test.ts`; esta, em `dependabot.test.ts`).
- **RISK-B53-09: estimativa.** 0,5 d é palpite (D9). O trabalho é transcrever a tabela, que já está escrita, e implementar uma função com o protótipo como referência. Se passar de 0,75 d, o `@dev` registra.

## Fora de escopo

- Mudar `.github/dependabot.yml`, qualquer workflow, `.github/rulesets/main.json` ou permissões.
- Ler YAML de verdade (alternativa C): exigiria mudar a regra 3 e o teste de importação.
- A regra de captura (`update-types`, `applies-to`, caixa do nome do pacote: B-74).
- O significado das chaves fora do corpo do grupo do `/web`. Só a forma é conferida, e um item de outro diretório que alcance `/web` (workspaces do npm na raiz) não é lido (AC11).
- O resíduo da B-13 (PR individual do `@playwright/test` na próxima atualização real do Dependabot): segue na linha B-13.
- Reabrir a regra do nome do grupo (B-35) ou o `GROUP_NAME` (`:59`).
- Qualquer outro arquivo de guardrail; ajuda compartilhada entre guardrails (cada um é autônomo, regra 3).

## Não conferido

- **O que o Dependabot aceita ou recusa** em `dependabot.yml`. A documentação oficial (`https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference`, lida pelo `@sm` e de novo pelo `@po` em 2026-12-07) diz:
  - as chaves de `groups` são `applies-to`, `dependency-type`, `exclude-patterns`, `group-by`, `patterns` e `update-types`; `*` é curinga; a exclusão vence; a dependência entra no primeiro grupo que casa;
  - o nome do grupo "must start and end with a letter";
  - para mais de um bloco do mesmo ecossistema e ramo, "you must ensure that all values are unique and there is no overlap in directories defined";
  - o valor de `package-ecosystem` para npm, pnpm e yarn é `npm`, e existe um ecossistema `bun`.

  **Não diz nada** sobre âncora, alias, merge, chave repetida, documento múltiplo, quebra fora do `\n`, escape, comentário no fim da linha, escalar de várias linhas, `exclude-patterns` como texto (F7, F8), padrão `null` (V2), nem sobre o que acontece quando dois blocos se sobrepõem. Nada disso é afirmado aqui.
- **Como o Dependabot compara nomes** (caixa; B-74) e se `dependency-type` aceita aspas ou maiúsculas.
- **Qual leitor de YAML o Dependabot usa.** O Psych (Ruby) é só o terceiro leitor dos scripts do `@po`.
- **Se o Dependabot normaliza `directory`** (`/web/`, `web`) ou aceita `NPM`: fechado por precaução (grupo P).
- **A execução real do Dependabot** (resíduo B-13).
- **`npm test` completo, `lint` e `typecheck`.** Nenhum código foi alterado. O `@po` rodou só `dependabot.test.ts` e `guardrails-sem-import.test.ts` (5/5) numa cópia.
- **O protótipo** (`/tmp/claude-0/s/414586641564/scratchpad/po-b53/bin/regra.mjs`) é medição do `@po`, não a implementação: a forma exata das regex é do `@dev`.

## Invariantes respeitados

- Invariante 1 (migrations append-only), 2 (tenancy), 3 (service role), 4 (cron), 5 (calculadoras) e 6 (nada em produção sem runbook): **não tocados** (só teste de guardrail; nenhum efeito em produção, nenhuma credencial).
- Invariante 7 (sem PII em logs): a mensagem do AC7 só cita linhas do `dependabot.yml`; os scripts do `@sm` não gravaram dado pessoal.
- Regra 3 dos guardrails: só `node:*` e `typescript` (AC12); o cabeçalho "não executa código" fica (AC11, AC12).
- Constituição: Artigo III (story-driven: esta story), IV (sem invenção: o que não foi conferido está em "Não conferido"), V (gate de saída: lint, typecheck e test, AC13).
- `git push`, PR e merge são do `@devops`; esta story **não** edita o plano, o gate da `REL-FIX-017`, `docs/STATUS.md` nem `.aiox-core/`.

## File List (prevista)

| Arquivo | Ação | Quem |
|---|---|---|
| `web/tests/unit/guardrails/dependabot.test.ts` | alterar (regra de corpo em `groupsOf`/`analyze`, mensagem, amostras do G2, comentário de limites) | `@dev` |
| `docs/stories/REL-FIX-029.guardrail-do-dependabot-recusa-forma-nao-reconhecida-no-corpo-do-grupo.md` | criar (esta) e atualizar (checkboxes, File List, Dev Agent Record) | `@sm`, `@dev` |
| `docs/qa/gates/REL-FIX-029-*.yml` | criar | `@qa` |
| `.github/dependabot.yml`, `web/src/**`, `supabase/**`, `docs/plano-conclusao-2026-12.md`, `docs/STATUS.md`, `.aiox-core/**` | **não tocar** | todos |

## Decisões abertas para o `@po` (propostas do `@sm`; decididas em "Decisões do `@po`")

- **D1 — Abordagem.** *Proposta:* **A** (forma única do corpo, falha fechada, só `node:*`). Alternativas B (enumerar), C (leitor de YAML, proibido pela regra 3) e D (item inteiro) com prós e contras em "Alternativas". *Motivo:* B reabre a lacuna que originou a B-35 e esta story; C exige afrouxar o teste de importação.
- **D2 — Escopo.** *Proposta:* **só as linhas de `groups:` do bloco npm de `/web`** (o que o teste lê), mais `groups:` repetido (D7). Os outros dois blocos npm e o nível do item ficam fora; resíduo declarado (RISK-B53-05). *Alternativa:* D (item inteiro) ou aplicar a todos os blocos npm. *Motivo:* nenhuma burla de nível de item foi reproduzida além de `groups:` repetido; D acopla qualquer edição do arquivo a este teste.
- **D3 — Chaves aceitas.** *Proposta:* as cinco que o teste lê ou já tratou: `dependency-type`, `applies-to`, `patterns`, `exclude-patterns`, `update-types`. `group-by` (documentada, fora do uso) **reprova** até haver uso (N4). *Alternativa:* aceitar `group-by: dependency-name` como escalar. *Motivo:* chave não lida pela regra de captura é superfície sem prova; hoje 0 usos.
- **D4 — Comentário.** *Proposta:* só de **linha inteira**; **no fim da linha reprova** (A1, A2 são o comentário comum, e o custo é Q1 e Q3). *Alternativa:* aceitar ` #...` depois do valor e ler a linha sem ele (mais regex; reabre a classe das quebras exóticas e dos `#` dentro de aspas). *Motivo:* forma única; a mensagem diz "ponha o comentário em linha própria".
- **D5 — Caracteres e CRLF.** *Proposta:* **recusar** CR (inclusive CRLF), tabulação, controles, NEL, LS, PS e espaços fora do ASCII no arquivo todo (X1 a X6, W1). *Alternativa:* normalizar `\r\n` para `\n` e recusar só CR solto e o resto. *Motivo:* o repositório força LF (`.gitattributes:2`); aceitar CRLF é aceitar uma forma que ninguém usa e que hoje passa sem querer.
- **D6 — Itens e valores.** *Proposta:* padrões **só entre aspas** (par igual), `[A-Za-z0-9@_./*-]`, sem barra invertida; fluxo `["a", "b"]` sem espaço interno; `update-types` só `minor|patch|major`; `dependency-type` só `production|development`. *Alternativa:* aceitar item sem aspas quando não começa por `@` ou `*`. *Motivo:* o teste já exige aspas no item do pacote (`unquoted`, `:101-103`); uma só forma de item; custo Q2 e N7.
- **D7 — `groups:` repetido.** *Proposta:* **incluir** nesta story (G1: uma linha de regra; burla viva, PyYAML lê a última). *Alternativa:* linha nova do plano. *Motivo:* é a mesma lição (chave repetida) e custa menos que a linha nova.
- **D8 — Canal da recusa.** *Proposta:* **reaproveitar** `unrecognized` e `unrecognizedShapeMessage` (um canal, uma mensagem, o G1 não muda). *Alternativa:* campo novo `bodyProblems` com mensagem própria. *Motivo:* o G1 e o G2 já cobrem o canal; um segundo campo duplica asserções e a ordem V-N12.
- **D9 — Estimativa e M9.** *Proposta:* manter **0,25 d** do plano (palpite, não medido) e aceitar que M9 passe a morrer na asserção de `unrecognized` em vez de (v) (AC10). *Alternativa:* subir para 0,3 d se o `@po` quiser o conjunto Q e K completos como casos separados no G2. *Motivo:* a regra é uma função de texto e uma tabela já escrita.

## Validação do `@po`

Pax (`@po`), 2026-12-07, na cabeça `3dbd560` do worktree `local/b53`. Evidências fora do repositório, em `/tmp/claude-0/s/414586641564/scratchpad/po-b53/`:

- `tree/` e `tree2/`: cópias por `git archive HEAD`; a `tree2` tem o protótipo ligado ao `analyze`. O `dependabot.yml` da cópia foi conferido igual a `git show HEAD:…` no fim, e a árvore do worktree não foi tocada fora deste arquivo.
- `bin/`: `oracle.py`, `oracle.mjs`, `oracle.rb` (os três leitores), `harness.py`, `regra.mjs` (protótipo), `fontes_po.mjs` (tabela), `roda_fontes.mjs`, `integra.mjs`, `mutantes.mjs`, `mut_m.py`, `mut_n.py`, `casos_a.py`, `casos_b.py`, `casos_c.py`, `casos_fontes.py`, `sm_proto_check.mjs`.
- Saídas: `*-saida.txt`, `saida_*.json`, `levantamento.txt`, `h8-leitura.txt`, `docs/ref.txt` (a página de opções do Dependabot, baixada de `docs.github.com`).

Node 22.23.5, PyYAML 6.0.3, `yaml` 2.9.0, Ruby 3.3.6 com Psych 5.1.2.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Comentário |
|---|---|---|---|
| 1 | Título claro | 1 | Diz o quê, onde e a origem; ajustado ao escopo decidido. |
| 2 | Descrição completa | 1 | Problema em linguagem simples e no código, com linhas conferidas. |
| 3 | ACs testáveis | 0,5 | Testáveis e com texto exato, mas o desenho (AC2) deixava 21 burlas fora do recorte, e o AC10 dizia que N1 a N10 continuavam mortas, o que é falso com qualquer regra que recuse a linha de 6 espaços (N1 e N2 ficam equivalentes). Corrigido. |
| 4 | Escopo (dentro e fora) | 0,5 | O recorte "só `groups:` do `/web`" era menor que a superfície que o teste lê (D2). Corrigido. |
| 5 | Dependências | 1 | B-35 mesclada; sem conflito de arquivo com B-51 e B-52. |
| 6 | Estimativa | 0,5 | 0,25 d do plano não cabe no escopo decidido; agora 0,5 d, palpite (D9). |
| 7 | Valor | 1 | Fecha A1 a A4, as 18 do rascunho e as 21 novas; low, sem custo no arquivo de hoje. |
| 8 | Riscos | 0,5 | Bem levantados, mas o RISK-B53-05 e a frase "Só `groups:` repetido é burla viva" eram falsos (H3, S1, I1 a I6, U1 passam 2/2). Corrigido. |
| 9 | Critério de pronto | 1 | AC8 a AC15, contagens antes e depois, mutantes. |
| 10 | Alinhamento com o plano | 1 | As seis divergências do `@sm` conferem; texto proposto abaixo. |
| | **Total** | **8/10** | **GO** |

Itens do `validate-next-story` que não entram na nota: executor (`@dev`) e quem faz o gate (`@qa`) são diferentes; não há tela; segurança: sem PII, sem credencial, só teste; CodeRabbit não se aplica a esta etapa; anti-alucinação: o que não foi conferido está em "Não conferido".

### Conferido por execução (afirmações centrais do `@sm`)

- **Linha de base:** `dependabot.test.ts` 2/2 e `guardrails-sem-import.test.ts` 3/3 na cópia; 18 arquivos `*.test.ts` em `guardrails/`; 2 chamadas `test(` no começo de linha; 8 ocorrências de `assert.`; `ALLOWED_RUNTIME_MODULE` em `guardrails-sem-import.test.ts:14`; `yaml` em `web/package.json:63`.
- **A1 a A4 passam 2/2 hoje** na cópia do yml, e o PyYAML e o Psych leem captura (o `yaml` 2.9.0 recusa A3). As 18 do rascunho também (F1 a F8, R1 a R3, X1 a X4, G1, Z1, Z2): todas 2/2, captura no PyYAML e no Psych (`fontes_copia-saida.txt`).
- **Levantamento:** 60 linhas, 0 CR, 0 tabulação, 0 espaço no fim; o único caractere fora do ASCII é o `ó` da linha 32; `groups:` em 21, 43 e 56; as 13 linhas de `:22-34` nas 7 formas da tabela, com os mesmos números de linha (`levantamento.txt`); `git ls-files --eol` dá `i/lf w/lf attr/text eol=lf`.
- **Protótipo do `@sm`:** 0 recusas no arquivo real; aceita as 12 amostras válidas do G2; as 51 fontes como o rótulo diz (`sm_proto_check-saida.txt`).
- **No formato do G2, as 51 fontes dão `unrecognized == []` hoje** (`fontes_sm-saida.txt`).

### Ataque ao desenho (alternativa A), antes de aprovar

"Burla" é uma fonte em que o teste de hoje passa 2/2 **e** o protótipo do `@sm` não acusa nada, enquanto pelo menos um leitor vê um grupo do npm de `/web` que captura (`ataque_a-saida.txt`, `ataque_b-saida.txt`, `ataque_b_proto_sm.txt`, `casos_c-saida.txt`).

**Burlas reais no desenho A (todas fechadas pela regra decidida; viraram fontes do grupo B):**

1. **`groups` repetido em outra grafia, depois do bloco real** (H1 a H7): fluxo, espaço antes dos dois-pontos, aspas duplas ou simples, escape `\x6f` ou `\u006f`, `? groups`, `groups: # c`, `groups: &g`, `groups: !!map`. O PyYAML e o Psych leem o último (captura); o `yaml` 2.9.0 recusa a chave repetida. Com `<<: {groups: …}` (H7), só o Psych sobrepõe.
2. **`updates` repetido** (U1 a U4): no fim do arquivo, em bloco ou em fluxo; o PyYAML e o Psych leem o último. Com `---`, o Psych lê o **primeiro** documento (U3; o PyYAML e o `yaml` recusam documento múltiplo); com `<<: {updates: …}` no topo, só o Psych.
3. **Segundo item npm para `/web` que o teste não reconhece** (I1 a I6): `directories:`, `"/w\x65b"`, item em fluxo, chaves a 6 espaços, `"directory":`, `directory` repetido. Os três leitores veem dois itens para `/web`, um que captura. O `directory: /web` simples num segundo item já reprova hoje em (i).
4. **Escalar aberto fora de `groups:`** (S1): aspas simples abertas no `timezone` do `/web`, fechadas numa linha `      x'` do item seguinte. O PyYAML e o Psych leem como `groups` do `/web` o grupo `aiox-minor-patch`, que captura. A variante T1b (aspas abertas no item `github-actions`, o `/web` real engolido, o resto vira item npm `/web`) também passa, e mostra que nem a alternativa D (forma única do item `/web`) fecha a classe.
5. **`multi-ecosystem-group` com aspas ou com espaço antes dos dois-pontos** (H8, H8b): os três leitores veem a chave no item `/web`; a asserção (iii) não.
6. **Continuação de escalar simples** (C1): `dependency-type: production` e, na linha de baixo, mais recuado, `development`; os três leitores leem `production development` e o grupo captura. O desenho A fecha (item de 10 espaços sem lista aberta); a fonte entra para prender o passo 3.

**Posições conferidas que não são burla (o teste reprova, ou nenhum leitor vê captura):**

- `groups:` repetido **antes** do real (G14) reprova hoje.
- `groups:` com recuo 3 ou 5 (G15, G16): YAML inválido nos três.
- `groups: *g` com âncora em outro item (G13): erro nos três.
- `version` repetido (T21): sem efeito.
- `%YAML` (T23) e `...` seguido de outro documento (T22): o Psych lê o primeiro (o real).
- Nome de grupo `|dev` ou `|` (T9a, T9d): YAML inválido nos três.
- Nome `-dev` ou `.` (T9b, T9c): o teste lê e reprova por captura.
- `multi-ecosystem-group` sem aspas (T24): reprova em (iii).
- Ecossistema `bun` ou `docker` no `/web` (T15, T11): o oráculo só conhece npm; fechado pelo `/web` único (Q8).

**Falsos positivos plausíveis (o que a regra decidida diz; `ataque_b-saida.txt`):**

| Forma | Fonte | Na regra decidida |
|---|---|---|
| comentário no fim da linha | P1 | reprova (Q4) |
| `prefix: chore(deps)` sem aspas | P2 | reprova (Q5) |
| `prefix: "chore(deps)"` | P3 | passa |
| `labels`, e `ignore` com `update-types: ["version-update:semver-major"]` | P4 | passa (K13) |
| `url: https://…` sem aspas | P5 | reprova (o `:` não entra no valor sem aspas) |
| `time: 09:15` | P6 | reprova (Q6) |
| CRLF | P7 | reprova (Q9) |
| âncora | P8 | reprova (Q7) |
| `directories` | P9 | reprova (Q10) |
| `group-by` no corpo | P10 | reprova (N4) |
| dois espaços depois dos dois-pontos | P11 | reprova (Q11) |
| `cooldown` e `versioning-strategy` | P12 | passa |
| cron entre aspas | P13 | passa (K14) |
| nome de grupo com espaço | P14 | já reprovava pela B-35 |

Todos falham alto, com a linha e o conserto na mensagem (AC7).

**Regra decidida contra o material:**

- 0 recusas no arquivo real;
- 90/90 fontes como a tabela;
- 29/29 mutantes mortos;
- G1 e G2 de hoje 2/2 com o protótipo integrado;
- M1 a M10 e V-N12 mortos, e só M9 muda de lugar;
- N3 a N10 mortos; N1 e N2 equivalentes.

### Divergências achadas (corrigidas na story)

1. O desenho A deixava 21 burlas fora do recorte (acima). Desenho, AC2, AC4 a AC8, tabela e mutantes refeitos.
2. "Só `groups:` repetido (G1) é burla viva" e "`"groups":` dá YAML inválido e não foi reproduzida" (rascunho, "Fora do corpo") estão errados: H3 passa 2/2, e o PyYAML e o Psych leem captura. Corrigido na nota da tabela e no RISK-B53-05.
3. O AC10 do rascunho dizia que N1 a N10 continuam mortas com a exceção de M9. Com o desenho A **e** com o decidido, N1 e N2 ficam vivas por equivalência (medido: `mut_n-saida.txt`, cópia `tree2`). Corrigido no AC10.
4. Mudaram de grupo, com a linha esperada:
   - Q2 virou controle K10;
   - N6 e N8 viraram controles K11 e K12 (a regra decidida não enumera valores);
   - N7 continua custo, porque o padrão do bloco do `/web` vai entre aspas (D6);
   - N5 passa a acusar só a linha `update-types:` repetida (sem cascata).
5. A tabela do rascunho chamava fontes de N1 a N10, os mesmos nomes das mutações N1 a N10 da `REL-FIX-017`. Os nomes ficaram (o `@dev` já os conhece); o AC10 diz "mutações N1 a N10" e a tabela, "fontes".

## Decisões do `@po`

- **D1 — Abordagem: E (forma simples do arquivo inteiro mais o bloco `groups:` do `/web`), não A.** *Motivo:* A deixa 21 burlas medidas fora do recorte. A regra decidida fecha todas com três passos genéricos (caracteres, forma da linha e recuo, chave repetida), sem lista de chaves do Dependabot fora do corpo do grupo. É a regra mais simples sem burla conhecida.
- **D2 — Escopo: o arquivo inteiro** (passos 1 e 3), mais o bloco `groups:` do npm de `/web` (passo 2). Os outros dois blocos npm são conferidos só na forma, não no significado. *Motivo:* o escalar aberto em qualquer linha (S1, T1b), o `updates` repetido (U1 a U4) e o segundo item (I1 a I6) estão fora de qualquer recorte menor. A alternativa D não basta (T1b).
- **D3 — Chaves do corpo do grupo do `/web`: as cinco** (`dependency-type`, `applies-to`, `patterns`, `exclude-patterns`, `update-types`); `group-by` reprova até haver uso (N4, O1). Fora do corpo, qualquer chave em minúsculas na forma simples. *Motivo:* no corpo, chave não lida pela regra de captura é superfície sem prova; fora dele, o passo 3 já garante a leitura, e uma lista fecharia o arquivo a cada opção nova do Dependabot.
- **D4 — Comentário só de linha inteira, no arquivo todo.** No fim da linha, reprova (A1, A2, Z1, Z2, H6; custo Q1, Q3, Q4). *Motivo:* forma única. O comentário no fim é exatamente onde o teste lê errado (A1). Aceitar só fora do corpo manteria `directory: /web # x` fora do reconhecimento do teste.
- **D5 — Caracteres: recusar, não normalizar.** CR (inclusive CRLF), tabulação, controles, NEL, LS, PS e espaços fora do ASCII, no arquivo todo (X1 a X6, W1, Q9). *Motivo:* o repositório força LF (`.gitattributes:2`); aceitar CRLF é aceitar uma forma que ninguém usa e que hoje passa sem querer.
- **D6 — Valores.**
  - Sem aspas, só `[A-Za-z0-9_./-]`.
  - Entre aspas duplas, sem barra invertida; entre aspas simples, sem aspas simples dentro.
  - Lista em fluxo só numa linha.
  - No bloco do `/web`, todo padrão de `patterns` e `exclude-patterns` entre aspas, sem vírgula em fluxo.
  - **Nenhuma** lista de valores para `dependency-type` e `update-types`: a regra de captura já é conservadora (K11, K12).

  *Motivo:* valor de uma linha, sem escape e sem tipo ambíguo do YAML é o que o teste lê igual aos leitores. Padrão sem aspas pode ser `null` ou número (V2), e o teste o leria como texto. Espaço dentro dos colchetes passa (K10): o teste apara, então não há por que reprovar.
- **D7 — `groups:` repetido: incluído, e generalizado** para toda chave repetida no mesmo mapa (`version`, `updates`, `groups`, `directory`, chaves do corpo, nomes de grupo). *Motivo:* é a mesma lição (o PyYAML e o Psych ficam com a última), e a regra genérica custa menos que uma regra por chave.
- **D8 — Canal: `unrecognized` e `unrecognizedShapeMessage`**, sem campo novo e sem mudar a ordem do G1. A regra do nome (B-35) fica: N1 e N2 viram mutantes **equivalentes**, porque a linha continua recusada pelos passos 2 e 3; o `@qa` registra, como fez com N11. *Motivo:* um canal, uma mensagem; tirar a regra do nome seria reabrir a B-35 sem ganho.
- **D9 — Estimativa: 0,5 d** (palpite, não medido). **M9 passa a morrer na asserção de recusadas, antes de (v): aceitável.** *Motivo:* (v) continua no lugar, como segunda barreira, e nenhum teste é afrouxado; o que M9 testa (item sem aspas) continua reprovado, só que por um motivo mais cedo, com mensagem melhor. A tabela e o protótipo já estão escritos; o trabalho do `@dev` é transcrever e implementar.
- **D10 (nova) — Um só item com `directory: /web`** (qualquer ecossistema); `directory` na forma `/pasta/sub`; `directories` reprova. *Motivo:* é o que faz o "item `/web`" que o teste lê ser o único que um leitor vê (I1 a I8). A documentação pede que blocos não se sobreponham em diretório, e o que o Dependabot faz quando se sobrepõem, ou com `/web/`, não foi conferido. Custo: Q8, Q10 (hoje 0).

### O que o `@po` não conferiu

- O Dependabot em si (qual leitor, o que aceita, como normaliza diretório e caixa); as três leituras são de PyYAML, `yaml` 2.9.0 e Psych.
- `npm run lint`, `typecheck` e `test` (nenhum código mudou); rodei só `dependabot.test.ts` e `guardrails-sem-import.test.ts` numa cópia, e o arquivo de teste com o protótipo ligado, também numa cópia.
- Os mutantes na implementação (não existe ainda) e Y30 (depende da mensagem do `@dev`).
- M11 e M12 da `REL-FIX-010` (mutações no detector de captura, que a regra nova não toca), não reexecutadas.

## Pendências registradas

- **B-74 (linha nova proposta, abaixo):** a caixa do padrão (A13 do gate da `REL-FIX-017`, RISK-B53-07). `patterns: ["@Playwright/*"]` passa no teste e, se o Dependabot comparar sem caixa, capturaria. Não é forma de YAML; mexe na regra de captura, que esta story não toca.
- Nenhuma outra. Os limites que sobram (o que o Dependabot faz com cada forma; item de outro diretório que alcance `/web`) ficam declarados no comentário (AC11) e não abrem burla conhecida: hoje a raiz não declara workspaces (`package.json:1-16`).

## Perguntas para o dono

Nenhuma. A decisão é técnica e não muda nada no site: o teste passa a exigir que o arquivo de configuração do robô de atualizações use só a forma mais simples de escrita, e explica como corrigir quando não usar.

## Texto proposto para o plano

Para o orquestrador aplicar em `docs/plano-conclusao-2026-12.md` (Sprint B, linha da B-53; e linha nova B-74 logo depois da última linha da Sprint B em uso). Esta story não edita o plano.

**Linha B-53 (texto atual → texto corrigido):**

- "quatro formas de YAML válido no **corpo** do grupo" → "quatro formas de YAML no **corpo** do grupo (A1, A2 e A4 válidas para o PyYAML 6.0.3, o `yaml` 2.9.0 e o Psych 5.1.2; A3 só para o PyYAML e o Psych)".
- A frase "O número B-50 está reservado para a linha que entra com o PR da B-23" **sai** (desatualizada: a B-50 já é outra linha).
- Depois de "não é regressão).", acrescentar: "Por execução, na `REL-FIX-029` (`5d72932`): mais 18 formas do mesmo tipo no corpo (`@sm`) e mais 21 fora do corpo (`@po`): `groups` ou `updates` repetidos em outra grafia, segundo item npm para `/web` que o teste não reconhece, escalar aberto fora de `groups:`, `multi-ecosystem-group` com aspas, continuação de escalar; todas passam 2/2 e ao menos um leitor de YAML vê o grupo capturando."
- "Recusar, no corpo do grupo, a forma não reconhecida, como a B-35 fez para o nome." → "Recusar a forma não reconhecida no **arquivo inteiro** (só o YAML mais simples: uma chave por linha, valor de uma linha, recuo que só aumenta depois de `chave:`, sem chave repetida, sem caractere invisível; um só `directory: /web`) e, no bloco `groups:` do `/web`, as formas fechadas do corpo, como a B-35 fez para o nome (story `REL-FIX-029`, Ready, GO 8/10)."
- Coluna "Est.": "0,25 d" → "0,5 d".
- Critério: "A1 a A4 morrem no G1 com mensagem que diz a linha e o conserto e entram como amostras do G2; M1 a M12 e N1 a N10 continuam mortas" → "A1 a A4 e as outras 39 burlas da `REL-FIX-029` morrem no G1 com mensagem que diz a linha e o conserto e entram como amostras do G2; M1 a M12 e N3 a N10 continuam mortas no mesmo lugar, M9 morre na recusa (antes de (v)), N1 e N2 viram equivalentes (a linha continua recusada)"; o resto do critério fica.

**Linha nova B-74** (6 colunas):

| B-74 | Guardrail do `dependabot.yml`, caixa do padrão (A13 do gate da `REL-FIX-017`, RISK-B53-07 da `REL-FIX-029`): `patterns: ["@Playwright/*"]` num grupo de desenvolvimento passa no `dependabot.test.ts`, porque o teste compara o padrão com o nome do pacote com caixa (`globMatches`), e não foi conferido se o Dependabot compara sem caixa (os nomes do npm são minúsculos, mas o casamento do padrão pode não ser). Hoje o arquivo não tem padrão com maiúscula. Conserto: conferir na documentação ou no código do Dependabot; se não houver fonte, o teste passa a considerar captura o padrão que casa sem caixa (a exclusão continua exigindo o nome exato), com amostras no G2. Só o arquivo de teste muda. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-53 | 0,1 d | o padrão com maiúscula que casa `@playwright/test` sem caixa reprova no G1 com a linha e o conserto, ou a story registra a fonte que prova que o Dependabot compara com caixa; o `dependabot.yml` atual continua 2/2; lint, typecheck e test verdes |

## Registro do `@sm`

- Rascunho de River (`@sm`) em 2026-12-07, a partir de `docs/plano-conclusao-2026-12.md:113`, de `dependabot.test.ts:1-174` (todo), de `.github/dependabot.yml:1-60`, de `guardrails-sem-import.test.ts:14`, do gate da `REL-FIX-017` (`:149-167`, `:207-227`, `mutations:`), da story `REL-FIX-017` (`:94-131`, `:143-151`), da story `REL-FIX-025` (formato e decisões do `@po`, inclusive a iteração 2) e da story `REL-FIX-026` (lida no worktree `local/b52`, que ainda não está no `main`: decisões D1 a D8 e a iteração 2). A documentação do Dependabot foi lida em `docs.github.com` (host liberado).
- Reproduzi por execução, numa **cópia** da árvore em `5d72932`, 51 fontes (22 burlas B, 15 B2, 5 Q, 9 K) e, antes delas, 57 variantes brutas (`variantes.py`); todas as variantes que o teste aceita foram conferidas pelos dois leitores de YAML. A árvore do worktree ficou limpa; `cmp` do `dependabot.yml` da cópia com `git show HEAD:...` igual depois de cada rodada. Scripts e saídas em `/tmp/claude-0/s/414586641564/scratchpad/sm-b53/` (`variantes.py`, `roda.py`, `roda2.py`, `fontes.mjs`, `mede.mjs`, `oraculo.py`, `oraculo.mjs`, `proto.mjs`, `mut.py`, `mut2.py`, `run1.txt`, `roda2-saida.txt`, `mede-saida.txt`, `mut2-saida.txt`).
- `[AUTO-DECISION]` Reconstruí A3 e A4 do gate (o gate dá o texto de A1 e A2 e descreve A3 e A4) → fontes da tabela B, marcadas como reconstrução (reason: não inventar o texto do gate).
- `[AUTO-DECISION]` Propus a **forma única** (A) com escopo `groups:` do `/web` e incluí `groups:` repetido (D7) → o `@po` decide (reason: a missão pediu proposta; a lição das stories vizinhas é "forma única mais simples e mais segura que enumerar burlas").
- `[AUTO-DECISION]` Recusar CR e espaços exóticos no **arquivo inteiro** (D5) → ultrapassa o "corpo do grupo" literal do plano (reason: X5 e W1 mostram que um caractere de quebra fora do `\n` num comentário esconde uma linha real, e a regra é de uma linha).
- `[AUTO-DECISION]` Estimativa 0,25 d, a do plano (D9) → palpite, não medido.
- **Divergências entre a linha B-53 do plano e o código** (conferido em `5d72932`): (1) o plano diz que A1 a A4 são "YAML válido"; **A3 só é válida para o PyYAML** (o `yaml` 2.9.0 recusa com `MISSING_CHAR`); A1, A2 e A4 são válidas nos dois; (2) o plano diz "quatro formas" e **há mais 18** do mesmo tipo passando 2/2 hoje (tabela B), entre elas `groups:` repetido e chave repetida, que o plano não menciona; (3) a frase "O número B-50 está reservado para a linha que entra com o PR da B-23" está desatualizada: `B-50` é hoje a linha da planilha pública (`:110`); (4) o plano diz "M1 a M12 e N1 a N10 continuam mortas" sem exceção: **M9** (tirar as aspas do item) passa a morrer na asserção de `unrecognized` em vez de (v) (AC10); (5) o gate recomenda recusar só "linha de 8 espaços que não seja `chave: valor` simples ou `chave:` sozinha" e "texto depois do `]`"; a proposta é **mais estreita e mais simples de provar** (conjunto fechado de formas, não "o que não for X"); (6) "Hoje o arquivo não tem nenhuma dessas formas" **confere** (levantamento).

## Dev Agent Record

Dex (`@dev`), 2026-12-07, worktree `local/b53`, base `f3546d8`, modo YOLO. Node 22.23.5. Evidências fora do repositório, em `/tmp/claude-0/s/414586641564/scratchpad/dev-b53/` (scripts `confere-tabela.mjs`, `prova-copia.mjs`, `mutantes.mjs`, `invisiveis.sh`; saídas `antes-*.txt`, `vermelho.txt`, `verde.txt`, `confere-tabela-saida.txt`, `prova-copia-saida.txt`, `mutantes-saida.txt`, `gate-*.txt`; cópia `tree/` por `git archive HEAD`).

### Commits

| Hash | Mensagem |
|---|---|
| `422fbb1` | `test(ci): autoteste da recusa de forma não reconhecida no dependabot.yml [B-53]` (vermelho) |
| `01f2e37` | `test(ci): guardrail do Dependabot recusa forma não reconhecida [B-53]` (verde) |
| `47bc33b` | `test(ci): reforço do guardrail do Dependabot contra mutantes vivos [B-53]` (reforço) |
| (este) | `docs(story): REL-FIX-029 implementada, aguardando gate do @qa [B-53]` |

### Contagens (AC9)

| | Antes (`f3546d8`) | Depois (`47bc33b`) |
|---|---|---|
| Testes executados em `dependabot.test.ts` | 2 | 10 |
| Chamadas `test(` no começo de linha | 2 | 10 |
| Ocorrências de `assert.` | 8 | 15 |
| `npm test` (total) | 1492 (1492 verdes) | 1500 (1500 verdes) |

Nenhum teste removido, pulado (`skip`, `todo`) nem afrouxado. Linhas existentes que mudaram (`git diff f3546d8`, linhas `-`): só duas. (1) A desestruturação em `analyze` (`unrecognized` passa a se chamar `nameLines` e entra na lista única; AC2). (2) A última linha da mensagem, que ganha `+` e o parágrafo novo (AC7: "só é acrescida"; o texto de antes ficou igual). As 18 amostras do G2, as 6 asserções do G1 e o laço de peças do G2 ficaram com o mesmo texto. O G2 ganhou um segundo laço com as seis peças do AC7.

### Vermelho (AC1)

Comando, em `web/`: `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/guardrails/dependabot.test.ts`, no commit `422fbb1`. O detector era só um esboço (`fileShapeProblems` devolvia `[]`). Saída: 9 testes, 3 verdes, 6 falhas (`vermelho.txt`):

- grupo B: falham as 43 fontes (A1 a C1);
- grupo P: falham as 5 (I7, I8, O1, V1, V2);
- grupo B2: falham as 15 (M1 a L2);
- grupo Q: falham as 13 (Q1 a W1);
- grupo K: as 14 passam;
- arquivo real: passa;
- G1: passa;
- G2: as 18 amostras passam; falha só o laço novo das peças do AC7 (`"comentário no fim"` ausente);
- teste da mensagem (AC7): falha.

Antes do vermelho, a tabela transcrita foi conferida contra a tabela em código do `@po` (`po-b53/bin/fontes_po.mjs`): 90 de 90 fontes com o mesmo texto, o mesmo grupo e o mesmo esperado (`confere-tabela-saida.txt`).

### Verde (AC2, AC3, AC7, AC11)

`fileShapeProblems(text)` é uma função pura de texto, sem import novo, com os três passos de "Desenho decidido pelo `@po`":

- **Passo 1:** classe de caracteres montada por faixas, com escape `\uxxxx` e nada literal.
- **Passo 2:** itens `  - ` na visão de `updateItems`. O item npm de `/web` é achado por `scalar`, sobre as linhas não recusadas e sem comentário.
- **Passo 3:** pilha de recuo `{recuo, mapa ou lista, chaves, chave mãe}`. Uma linha recusada não muda a pilha nem o bloco aberto.

Detalhes:

- A lista sai na ordem do arquivo, aparada, sem repetir texto.
- `analyze` junta a ela, sem repetir, as linhas da regra do nome (B-35), mostradas pela mesma função (`\uxxxx`).
- A mensagem do AC7 ganhou o parágrafo da regra do arquivo, com a linha, o motivo e o conserto, sem PII.
- O cabeçalho ganhou os três passos, as formas legítimas recusadas de propósito (grupo Q e `group-by`) e o que o teste não lê (AC11). A frase "Leitura por regex, sem parser de YAML" ficou.

Resultado: `dependabot.test.ts` 9 de 9 e `guardrails-sem-import.test.ts` 3 de 3 (`verde.txt`). `.github/dependabot.yml` passa sem edição, com 0 recusas.

### Prova em cópia (AC8 e as 21 burlas do `@po`)

`prova-copia.mjs`: `git archive HEAD` em `dev-b53/tree`. Para cada fonte, o script grava a variante no `dependabot.yml` **da cópia** pelo método da "Tabela de fontes", roda o arquivo de teste da cópia e restaura o yml no `finally` (`prova-copia-saida.txt`, na cabeça `47bc33b`).

- K1, o arquivo real sem acréscimo: 10 de 10 verdes.
- Reprovam no G1, na asserção de recusadas, e a mensagem traz as linhas da tabela:
  - as 21 burlas do `@po`: H1 a H8b, U1 a U4, I1 a I6, S1 e C1;
  - A1 a A4;
  - o arquivo real com CRLF.
- Ao todo, 27 de 27 como o esperado. O yml da cópia ficou igual ao real no fim, e a árvore do worktree não foi tocada.

### Mutantes (Y1 a Y30 da story, N1 e N2, e 17 próprios)

`mutantes.mjs` aplica um mutante por vez no `dependabot.test.ts` **da cópia**, com um trecho que tem de existir exatamente uma vez, roda o arquivo e restaura no `finally` (`mutantes-saida.txt`). Nenhuma execução travou: a rodada inteira leva cerca de 15 s.

- **Y1 a Y29: 29 de 29 mortos.** Onde cada um morreu bate com a coluna "Morto por" da story. Y22 foi implementado como "o `/web` só conta quando a linha de cima é `  - package-ecosystem: npm`" (morre em I8 e Q8). Y26 restringe só o passo 3 ao item `/web`, como no protótipo.
- **Y30**, dividido em sete (sem as linhas, sem `Conserto`, sem `comentário no fim`, sem `CR`, sem `chave repetida`, sem `directory: /web`, sem `entre aspas`): 7 de 7 mortos, no G2 e no teste da mensagem.
- **Próprios do `@dev`, D1 a D17:**
  - Na primeira rodada, 8 mortos e 9 vivos: D3 (sem tirar a linha repetida), D4 (regra do nome sem `\uxxxx`), D7 a D10 (faixas do passo 1 sem U+FEFF e U+3000, sem U+200B a U+200F, sem U+1680 e U+205F a U+206F, sem U+0000 a U+0008), D11 (chave em maiúscula), D12 (`.` e `..` em `directory`) e D14 (recuo sem conferir o tipo).
  - Reforço em commit separado (`47bc33b`): um teste novo, com as pontas de cada faixa do passo 1 (22 recusados e 14 vizinhos aceitos), a linha repetida, a regra do nome com NBSP, a chave com maiúscula, `directory` com `..` e com `.`, e a lista compacta (`labels:` seguido de `    - x`).
  - Depois do reforço: 17 de 17 mortos.
- **N1 e N2 (mutações da `REL-FIX-017`): vivos**, como a story declara (equivalentes: a linha continua recusada pelos passos 2 e 3).
- **Total: 53 mortos e 2 equivalentes declarados.**

### Gate local (AC12, AC13), da raiz do worktree, em `47bc33b`

| Comando | Resultado |
|---|---|
| `npm run lint` | verde |
| `npm run typecheck` | verde |
| `npm test` | 1500 testes, 1500 verdes, 0 pulados; cobertura `src/lib/**` 94,35% / 94,00% / 94,32% (linhas/branches/funções), `src/app/api/**` 93,92% / 91,67% / 95,12%; **Piso de cobertura: OK.** |
| `npm run check:migrations` | PASS (45 arquivos ativos) |
| `git diff --name-only f3546d8` (antes deste commit da story) | só `web/tests/unit/guardrails/dependabot.test.ts` (AC14) |
| caracteres invisíveis ou de controle literais (`invisiveis.sh`) | 0 no teste e 0 nesta story |

### IDS

- `fileShapeProblems`: **CREATE.** Nenhuma função de forma de YAML existe nos guardrails, e a regra 3 proíbe ajuda compartilhada. O protótipo do `@po` serviu só de referência.
- `scalar`, `unquote` e `withoutComments`: **REUSE.**
- `unrecognized` e `unrecognizedShapeMessage`: **ADAPT** (D8).

### Decisões autônomas

- `[AUTO-DECISION]` Casos no G2 ou testes novos? → um teste por grupo da tabela (B, P, B2, Q e K), mais o arquivo real e a mensagem (reason: o AC1 admite "um teste novo ao lado"; teste separado mostra no vermelho cada grupo inteiro, sem que a falha de um esconda o seguinte).
- `[AUTO-DECISION]` Repetição na lista → por texto, como no protótipo, e fixada no reforço (reason: o AC2 diz "sem repetir linha", e o G2 integrado do `@po` foi medido assim).
- `[AUTO-DECISION]` Teto na lista da mensagem? → sem teto (reason: o AC7 pede "cada linha entre aspas"; o conteúdo é só texto do yml, sem PII).

### Desvios em relação à story

1. **AC8, "1 falha no G1":** com o teste novo do arquivo real (AC3 e AC5), cada fonte injetada na cópia dá **2 falhas**: o G1, na asserção de recusadas, e o teste novo. As duas mensagens trazem a linha.
2. **Reforço fora da tabela:** 42 fontes a mais num décimo teste, que fixam pontas da regra que a tabela não fixava. Isso não muda a regra decidida, só a prende.
3. **Mutações em cópia:** foram feitas no arquivo de teste da cópia (`git archive HEAD`), não com `git checkout --` no worktree, por instrução do orquestrador.
4. **Mensagem com CRLF:** com CRLF no arquivo inteiro, a mensagem lista todas as linhas do yml (todas reprovam). Fica fiel ao AC7. Não é PII, mas é longa.

### Não conferido

- O que o Dependabot de verdade aceita, recusa ou normaliza. Nenhum leitor local é o Dependabot, e nada foi rodado contra ele.
- A camada A do `@qa`: M1 a M12 da `REL-FIX-010`, N3 a N10 e V-N12 da `REL-FIX-017`. Das mutações N, só N1 e N2 foram rodadas.
- O CI do PR (AC15).
- O CodeRabbit (o WSL do skill não existe neste ambiente).
- O tempo gasto, que não foi medido (RISK-B53-09).

### Iteração 2 (AC16 a AC22)

Dex (`@dev`), 2026-12-07, na cabeça `7f08c96`. Evidências em `/tmp/claude-0/s/414586641564/scratchpad/dev-b53/it2/`: scripts `mutantes-it2.mjs`, `prova-copia-it2.mjs` e `limpo.py`; saídas `vermelho.txt`, `verde.txt`, `mutantes-saida.txt`, `prova-copia-saida.txt` e `gate-*.txt`. A cópia `dev-b53/tree` vem de `git archive HEAD`.

**Commits**

| Hash | Mensagem |
|---|---|
| `c128b93` | `test(ci): fontes da iteração 2 do guardrail do Dependabot, vermelho [B-53]` |
| `ad1cede` | `test(ci): corpo de updates termina na coluna 0 e espaço no fim visível [B-53]` |
| (este) | `docs(story): REL-FIX-029 iteração 2 implementada, aguardando gate do @qa [B-53]` |

**Contagens (AC20)**

| | Antes (`7f08c96`) | Depois (`ad1cede`) |
|---|---|---|
| Testes executados em `dependabot.test.ts` | 10 | 13 |
| Chamadas `test(` no começo de linha | 10 | 13 |
| Ocorrências de `assert.` | 15 | 18 |
| `npm test` (total) | 1500 | 1503, todos verdes |

**Vermelho (I2-2, `c128b93`).** Três testes novos no fim do arquivo, sem tocar no detector. Resultado: 13 testes, 10 verdes, 3 falhas (`vermelho.txt`).
- O teste do AC16 falha só em T1 a T4: `webItems` dá 1, e o esperado é 0. T5 a T7 dão o esperado.
- O teste do AC17 e do AC18 falha só em Q14 e Q15. B-QA10, B-QA24, Q8b, Q13 e K15 dão o esperado.
- O teste da mensagem falha.
- Os 10 testes da iteração 1 seguem verdes.

As fontes foram escritas letra a letra da story. Q14 e Q15 usam o escape ` ` no código.

**Verde (I2-3, `ad1cede`).** Resultado: 13 de 13, e `guardrails-sem-import.test.ts` 3 de 3 (`verde.txt`). O que mudou:
- `updateItems` corta o corpo de `updates` em `/^\S/m`, depois de `withoutComments`.
- `shown` apara o começo e, no fim, troca cada espaço por ` `.
- A junção em `analyze` descarta a linha da regra do nome quando a lista já tem a mesma linha com os ` ` do fim.
- A mensagem recebeu as três inserções do AC18, com o texto exato.
- O cabeçalho ganhou as frases do AC19.

Pelo `git diff 7f08c96`, só saem 6 linhas, todas dentro do que o AC20 permite: o corpo de `updateItems`, `shown`, a linha da junção e três linhas da mensagem, cujo texto antigo continua inteiro, só com inserções. O G1, o G2, `shapeSources`, `checkShapeSources`, os testes da iteração 1, `fileShapeProblems`, `groupsOf` e os imports não mudaram.

**Mutantes (AC21).** Um por vez, no arquivo de teste da cópia, restaurado no `finally` (`mutantes-saida.txt`).

| Id | Mutante | Resultado | Morto por |
|---|---|---|---|
| MR-a | `updateItems` sem corte | morto | AC16 |
| MR-b | corte antes de `withoutComments` | morto | AC16 (T5) |
| MR-c | linha em branco também corta | morto | G1 e AC16 |
| MR-d | `registries:` não corta | morto | AC16 (T3) |
| MR-e | chave de topo depois de `updates` recusada | morto | AC16 (T6) e AC17 (Q13) |
| MR-f | `shown` apara o fim | morto | AC17 (Q14, Q15) |
| MR-g | junção sem descontar os ` ` | morto | AC17 (Q15) |
| MR-m | mensagem sem "abra uma story" | morto | teste da mensagem do AC18 |
| QA10 | só as 40 primeiras linhas | morto | AC17 (B-QA10) |
| QA23 | `directory` sem `unquote` | morto | AC17 (K15) |
| QA24 | `- chave:` abre no recuo do traço | morto | AC17 (B-QA24) |
| Y22q | `/web` só conta com `npm` na linha de cima | morto | AC17 (Q8b) |
| MR-h | corte só em `/^[a-z]/m` | **vivo, equivalente declarado** | — |

**Por que MR-h é equivalente.** Uma linha de coluna 0 que não começa por `[a-z]` sempre reprova no passo 3 de `fileShapeProblems`:
- chave entre aspas fora de `groups`;
- chave com maiúscula ou com dígito no começo (`PLAIN_KEY`);
- `- ` na coluna 0, que é lista dentro do mapa da raiz (tipo errado);
- `{`, `[`, `?`, `<<`, `---`, `&`, `!` e `*`, que não são `KEY_LINE` nem valor aceito.

Então, quando os dois cortes diferem, `unrecognized` não fica vazio, e o G1 reprova do mesmo jeito: em (i) ou na asserção de recusadas, antes de qualquer leitura de grupo. Os comentários já saíram com `withoutComments`, e linha em branco não casa nenhum dos dois cortes.

**Mutantes da iteração 1, rodados de novo na implementação.** Ajustei três trechos ao código novo, sem mudar o que cada um testa: D1 (sem aparar o começo), D4 (junção sem `shown`) e Y30a (a mensagem agora tem o parêntese antes dos dois-pontos). Resultado:
- Y1 a Y29, Y30a a Y30e, Y30g e D1 a D17: todos mortos.
- N1 e N2: vivos, como antes (equivalentes).
- **Y30f: vivo.** Ele tirava `directory: /web` só da frase "Um só item com directory: /web", mas a inserção 3 do AC18 ("ou outro item com directory: /web") põe a peça de volta na mensagem. Então Y30f deixou de tirar a peça. Escrevi Y30f2, que tira as duas ocorrências: morre no G2 e no teste do AC7. A peça continua conferida.

Total da rodada: 65 mortos e 4 vivos (MR-h, N1, N2 e Y30f, explicados acima).

**Prova em cópia (AC22).** O script grava cada variante no `dependabot.yml` da cópia e restaura no `finally` (`prova-copia-saida.txt`). Resultado: 64 casos, 0 fora do esperado. O yml da cópia ficou igual ao do `HEAD`, e o `.github/dependabot.yml` da árvore não foi tocado.
- K1, o arquivo real: 13 de 13.
- As 27 da camada A da iteração 1 (A1 a A4, as 21 burlas do `@po` e o CRLF): reprovam no G1, na asserção de recusadas. Também cai o teste do arquivo real, como na iteração 1 (11 de 13).
- QA-P1, QA-P1b e QA-P2: só o G1 cai, em (i), com "achados 0" (12 de 13).
- As 17 edições que passavam (E01 a E06, E08, E11, E12, E14, E15, E20, E21, E23, E26 a E28) e E31 a E34: 13 de 13.
- As 13 que reprovavam continuam reprovando: E25 em (i), E29 em (iii), as outras na recusa.

As edições vêm da transcrição do `@po` (`po-b53-it2/bin/medir.mts`), copiadas como dado.

**Gate de saída, da raiz, em `ad1cede`.** Todos com código de saída 0:

| Comando | Resultado |
|---|---|
| `npm run lint` | 0 |
| `npm run typecheck` | 0 |
| `npm test` | 0, com 1503 testes, 1503 verdes, 0 pulados. Cobertura de `src/lib/**`: 94,35%, 94,00% e 94,32% (linhas, branches, funções). Cobertura de `src/app/api/**`: 93,92%, 91,67% e 95,12%. **Piso de cobertura: OK.** |
| `npm run check:migrations` | 0, PASS (45 arquivos ativos) |

`git diff --name-only f3546d8` lista só o teste, esta story e o gate. `limpo.py` (`python3 -I`) não acha caractere invisível nem de controle literal, CR, tabulação ou espaço no fim de linha no teste nem nesta story.

**Divergências e não conferido**
- Y30f virou equivalente pela inserção do AC18; a peça segue conferida por Y30f2, como explicado acima. O AC21 diz que Y1 a Y30 "continuam mortos": vale para Y30 no sentido da story ("mensagem sem uma das peças"), não para a escrita antiga do meu Y30f.
- No marcador do plano, troquei só `<n testes>` (1503/1503, do meu gate). `<veredito>` e `<n mutantes>` ficam para o gate do `@qa`.
- Não conferi:
  - o Dependabot real;
  - o CI do PR;
  - a massa do `@qa`;
  - os 26 mutantes do `@qa` e M1 a M12;
  - o PyYAML 6.0.1 contra o 6.0.3;
  - as edições E01 a E34 contra o `edicoes.txt` original do `@qa` (usei a transcrição do `@po`);
  - o CodeRabbit, porque não há WSL aqui.

## File List

| Arquivo | Ação |
|---|---|
| `web/tests/unit/guardrails/dependabot.test.ts` | alterado: `fileShapeProblems` (passos 1 a 3), lista única em `analyze`, parágrafo da mensagem, cabeçalho de limites, 90 fontes em 5 testes, teste do arquivo real, teste da mensagem, laço novo no G2, teste de reforço; iteração 2: corte de `updates` em `updateItems`, `\u0020` em `shown`, junção, três inserções na mensagem, cabeçalho acrescido, três testes novos (AC16, AC17 e AC18, mensagem) |
| `docs/stories/REL-FIX-029.guardrail-do-dependabot-recusa-forma-nao-reconhecida-no-corpo-do-grupo.md` | alterado: Status, tarefas 2 a 4, 5c e I2-1 a I2-5, Dev Agent Record (com a iteração 2), File List, Change Log, `<n testes>` no texto final para o plano |

## QA Results

### Iteração 2 (veredito final: PASS)

Quinn (`@qa`), 2026-12-07, na cabeça `75a5db9` (commits `7f08c96`, `c128b93`, `ad1cede`, `75a5db9`). Gate: o mesmo arquivo, com o bloco `iteracao_2` e o veredito no topo. **Veredito: PASS.** Fica um achado low, não bloqueante (TEST-RF29-03), e a condição de CI (COND-RF29-01). A COND-RF29-02 foi cumprida pela decisão do `@po` (saída (a)).

Tudo em cópias (`git archive` de `75a5db9`, `c128b93` e `7f08c96`), com o detector tirado do arquivo de teste. Os analisadores ficaram só nos scripts: `yaml` 2.9.0, PyYAML 6.0.1 (`python3 -I`) e Psych 5.1.2. Nenhum deles é o Dependabot. Evidências em `/tmp/claude-0/s/414586641564/scratchpad/qa-b53/it2/`.

**Vermelho e verde.** `7f08c96` dá 10/10. `c128b93` tem 13 testes e 3 falhas (AC16, AC17/AC18 e a mensagem). `75a5db9` dá 13/13, e `guardrails-sem-import` 3/3.

**AC16.**
- T1 a T7 batem com a tabela. T1 a T4 dão 0 itens `/web` no teste e nos três analisadores, e T5 a T7 dão 1, sem captura.
- QA-P1, QA-P1b e QA-P2 reprovam em (i), 12/13 em cópia.
- Fiz 16 variações novas. Todas as que tiram o `/web` de `updates` reprovam no G1: com comentário ou linha em branco depois de `x:`, comentário antes, `"x":`, `x: &a`, `---`, `...`, `x: 1`, `registries` como mapa, `multi-ecosystem-groups`, `updates: []` e lista na coluna 0. Quando o YAML fica inválido nos três, como com a chave de topo indentada por engano, a recusa pega.
- Passam 13/13, com 1 item `/web` lido pelos três: `x:` depois do item `/web` e `version` no fim.
- 54 grafias de chave de topo, na massa de equivalência: nenhuma é aceita.

**AC17 e AC18.**
- B-QA10, B-QA24, Q8b, K15, Q13, Q14 e Q15 batem com a story e dão o esperado.
- A mensagem nova é a velha com exatamente as três inserções. O espaço no fim aparece como `\u0020`, e a junção não repete a linha.
- Edições: as 17 que passavam continuam passando, as 13 que reprovavam continuam reprovando, e E31 a E34 (legítimas) passam.

**AC19 e AC20.**
- O cabeçalho só ganhou texto.
- No diff `7f08c96..ad1cede` saem só as 6 linhas permitidas.
- Conferi bloco a bloco, e ficam iguais: G1, G2, as 90 fontes (90/90; `analyze` 132/132), os testes da iteração 1 e as funções congeladas.
- `test(` vai de 10 para 13, `assert.` de 15 para 18, e `skip`, `todo` e `only` ficam em 0.

**AC21 (mutantes).** Rodaram 88 na cabeça nova: os 74 da iteração 1 e mais 14.
- Morrem 79, entre eles MR-a a MR-g, MR-m, QA10, QA23, QA24, Y22, Y22q, Y30f2 e Y30d2.
- São equivalentes, provados em 75.720 casos: MR-h, QA19, QA21, QA22, N1 e N2. QA12 é da classe da N11.
- **TEST-RF29-03 (low, não bloqueante).** Y30d (meu) e Y30f (do `@dev`) voltaram vivos. A terceira inserção do AC18 repete "REL-FIX-029" e "directory: /web", e o teste da mensagem confere essas peças só por presença. A mensagem está certa; o que falta é o teste ver se a frase da regra some. Conserto: conferir "Regra do arquivo (story REL-FIX-029)" e "Um só item com directory: /web" com contexto, nesta story ou na B-81.

**AC22.**
- Camada A: as 27 burlas reprovam na recusa, 11/13; M1 a M10 e V-N12 morrem no mesmo lugar; K1 dá 13/13.
- Massa de 195.666 casos, com 21.520 aceitos e 0 burlas.
- O `dependabot.yml` real dá 13/13, com 0 recusas e sem diff contra `f3546d8` nem contra `origin/main` (`e30e002`).
- No teste e na story, em `c128b93`, `ad1cede` e `75a5db9`: 0 caracteres invisíveis, CR ou tab, e 0 espaços no fim.

**Gate local, na raiz do worktree, em `75a5db9`.**
- `npm run lint` 0 e `npm run typecheck` 0.
- `npm test` 0, com 1503/1503 e "Piso de cobertura: OK.":
  - `src/lib/**`: 94,35% / 94,00% / 94,32%;
  - `src/app/api/**`: 93,92% / 91,67% / 95,12%.
- `npm run check:migrations` 0, com "Migration integrity PASS: 45 active file(s)".

**Correção da iteração 1 (INFO-RF29-04).** O PyYAML com `python3 -I` é o 6.0.1, não o 6.0.3. As edições eram 17 que passam e 13 que reprovam, não 18 e 12. Nenhuma conclusão muda.

**Não conferido.**
- CI do PR e rebase sobre o `main`: o `main` mudou código em `web/src`, e o total do `npm test` vai mudar.
- O Dependabot real.
- D1 a D17, um por um.
- CodeRabbit.

### Iteração 1 (CONCERNS)

Quinn (`@qa`), 2026-12-07, na cabeça `0ca2494` (base `f3546d8`). Gate: `docs/qa/gates/REL-FIX-029-guardrail-do-dependabot-recusa-forma-nao-reconhecida-no-corpo-do-grupo.yml`. **Veredito: CONCERNS.** O que a B-53 pede está cumprido; nada bloqueia. Fica um achado medium de antes da story, que o `@po` decide (COND-RF29-02).

Tudo foi feito em cópias (`git archive`). O detector usado é o real, tirado do arquivo de teste, e os analisadores ficaram só nos scripts (`yaml` 2.9.0, PyYAML 6.0.1, que a iteração 1 dava como 6.0.3, INFO-RF29-04; Psych 5.1.2; nenhum é o Dependabot). Evidências em `/tmp/claude-0/s/414586641564/scratchpad/qa-b53/`.

**Escopo e contagens (AC9, AC12, AC14).**
- O diff tem só o teste e a story. No teste, saem 2 linhas, ambas autorizadas (AC2 e AC7).
- O G1 e o G2 ficam iguais, salvo o laço novo das seis peças no G2.
- 2 → 10 testes, `test(` 2 → 10, `assert.` 8 → 15. `skip`, `todo` e `only`: 0.
- `guardrails-sem-import` 3/3. Nenhum caractere invisível literal.

**Fontes (AC4 a AC6).**
- As 90 da tabela batem com o teste letra a letra (90/90), lidas do markdown desta story.
- `analyze` dá o esperado em 132/132 (as 90 e as 42 de reforço do `@dev`).
- Registrei o que os três analisadores leem em todas, inclusive nas 42.

**Vermelho e verde (AC1).**
- `422fbb1`: 9 testes, 6 falhas (B, P, B2, Q, G2 e mensagem).
- Cabeça com a lista do detector vazia: 5/10.
- Cabeça: 10/10.

**Camada A (AC8, AC10).**
- A1 a A4, as 21 burlas do `@po`, U2 a U4 e o arquivo em CRLF reprovam na asserção de recusadas do G1, com a linha: 8/10 cada (desvio (a), aceito). Em `f3546d8`, as mesmas dão 2/2. K1 dá 10/10.
- M1 a M10 morrem onde a story diz, M9 na recusa. V-N12 morre na recusa.

**Massa (gerador próprio).** São 345.666 casos. Variam:
- formas de chave e de valor;
- recuos, comentários e fins de linha exóticos;
- documentos (`---`, `...`, `%YAML`, BOM) e duplicatas;
- nomes e valores tipados.

O detector aceita 21.520, e **nenhum** é lido com captura, com outro número de itens `/web` ou com `multi-ecosystem-group`.

**Mutantes.** 74, dos quais 65 morrem.
- 6 são equivalentes provados em 75.672 casos: Y22, QA12, QA19, QA21, QA22 e N1. N2 também é equivalente; rodou só na comparação.
- 3 são lacunas de fonte, low (QA10, QA23, QA24): TEST-RF29-02.
- Y1 a Y30 morrem, salvo Y22 na minha escrita (equivalente).
- M11 e M12 morrem, e N3 a N10 morrem.

**Gate local.**
- `npm run lint` 0 e `npm run typecheck` 0.
- `npm test` 1500/1500, com "Piso de cobertura: OK.":
  - `src/lib/**`: 94,35% / 94,00% / 94,32%;
  - `src/app/api/**`: 93,92% / 91,67% / 95,12%.
- `npm run check:migrations` PASS.

**Achados.**
- **TEST-RF29-01 (medium, não bloqueante):** o item npm de `/web` movido para uma chave de topo nova depois de `updates` (`x:` ou `registries:`) passa 10/10. Os três analisadores leem 0 itens `/web` em `updates`, porque `updateItems` não para na próxima chave de coluna 0. É de antes da story e não há captura. Decisão do `@po`: corrigir aqui ou levar para a B-76.
- **TEST-RF29-02 (low):** lacunas de fonte (QA10, QA23, QA24, Y22).
- **DOC-RF29-01 (low):** a mensagem não traz o número da linha nem o motivo, mostra aparada a linha com espaço no fim e não diz "abra uma story" para formas sem reescrita (`group-by`, `directories`).
- **INFO-RF29-01 a 03.**

**Desvios do `@dev`.** Os quatro foram aceitos (ver `deviations_of_dev` no gate).

**Condições.**
- COND-RF29-01: CI do PR verde depois do rebase.
- COND-RF29-02: decisão do `@po` sobre a TEST-RF29-01.

## Decisão do `@po` sobre o gate (iteração 2)

Pax (`@po`), 2026-12-07, na cabeça `5ab1c3f` do worktree `local/b53`. Li o gate inteiro (`issues`, `conditions`, `closure_proposals`), o QA Results, o Dev Agent Record e as evidências do `@qa`. Reproduzi por execução, em cópia (`git archive HEAD` em `/tmp/claude-0/s/414586641564/scratchpad/po-b53-it2/tree`; o `dependabot.yml` e o arquivo de teste da cópia restaurados no `finally` e conferidos com `cmp`; a árvore do worktree só mudou nesta story). Node 22.23.5; analisadores só nos scripts, pelos lotes do `@qa` (`qa-b53/scripts/oracles.mjs`): `yaml` 2.9.0, PyYAML (o `python3 -I` deste ambiente dá 6.0.1; o gate cita 6.0.3, diferença não conferida) e Psych 5.1.2. **Nenhum deles é o Dependabot.**

Evidências em `/tmp/claude-0/s/414586641564/scratchpad/po-b53-it2/`:

- `bin/mkproto.mjs` e `bin/mkproto2.mjs` geram, a partir do teste da cabeça, os protótipos `r1` (só o corte de `updates`) e `r2` (`r1` mais o espaço no fim visível, a junção sem repetir e as frases da mensagem); `bin/novos-testes.ts.txt` é o protótipo dos testes novos; `r2full.test.ts` é `r2` com eles. **Protótipo, não implementação.**
- Saídas: `copia-saida.txt` (QA-P1, QA-P1b e QA-P2 na cópia do yml), `medir-saida.txt` (arquivo real e 34 edições), `fontes-it2-saida.txt` (fontes novas: hoje, `r1`, `r2` e analisadores), `mutantes-it2-saida.txt`, `massa-r1-saida.txt` e `massa-r2-saida.txt`.

### Decisão por achado

| Achado | Decisão | Motivo |
|---|---|---|
| **TEST-RF29-01** (medium; COND-RF29-02) | **(a) corrigir nesta story** (AC16). | A story promete recusar toda forma não reconhecida e diz que "a estrutura que um leitor de YAML vê é a do recuo, a mesma que as funções abaixo leem". QA-P1, QA-P1b e QA-P2 desmentem essa frase: o bloco exigido some para os três analisadores e o guardrail aprova (reproduzido abaixo). É a classe que a story fecha, e o conserto é de 3 linhas, só no teste. |
| **TEST-RF29-02** (low) | **Corrigir nesta story** (AC17): as quatro fontes entram. | Regra das stories anteriores: mutante vivo vira fonte. Cada fonte custa uma linha e mata um mutante medido (QA10, QA23, QA24, Y22 na escrita do `@qa`). |
| **DOC-RF29-01** (low) | **Partes (2), (3) e (4) agora** (AC18); **parte (1), número da linha e motivo por linha, vai para a B-81**. | O AC7 da iteração 1 pedia arquivo, cada linha entre aspas, `Conserto` e o parágrafo da regra; não pedia número nem motivo por linha, então a mensagem cumpre o AC7. A regra do projeto (arquivo, linha, motivo, o que fazer) pede mais. As partes (2) a (4) cabem sem mudar o canal `unrecognized` nem o G1. A parte (1) exige mudar o tipo do que `fileShapeProblems` devolve ou o argumento de mensagem do G1, que a iteração 1 congelou (AC9). Hoje a linha mostrada é única e fácil de achar num arquivo de 60 linhas. |
| **INFO-RF29-01** (nome de grupo `\|x`; U+FFFE entre aspas) | **Aceitar e declarar** no comentário de limites (AC19). | Não há captura nem grupo trocado: os analisadores dão erro de leitura. O `\|` vem do `GROUP_NAME` da B-35, que esta story não reabre (Fora de escopo). O que o Dependabot faz com YAML inválido não foi conferido. |
| **INFO-RF29-02** (equivalentes) | **Aceitar.** | Y22, QA12, QA19, QA21, QA22, N1 e N2 equivalentes provados pelo `@qa`; Y22 deixa de ser lacuna com a fonte Q8b (AC17). |
| **INFO-RF29-03** (nomes tipados; padrão com `?`) | **Aceitar e declarar** (AC19). | Nome tipado (`null`, `yes`, `01`) só tira grupos da visão do analisador; o detector confere todos (8.160 casos sem captura). O `?`: a página de opções só documenta o `*`; como o Dependabot trata `?` não foi conferido. Mesma classe da B-74 (comparação de padrão), que continua como está. |
| **12 edições plausíveis que reprovam** | **Aceitar todas as recusas** (fail-closed); declarar as que faltam (AC19); fixar `registries` sem aspas e o espaço no fim como custo (Q13, Q14). | Conferido um por um abaixo. |

**Contagem das edições do `@qa`.** O `edicoes.txt` tem **17** "passa" e **13** "REPROVA" (o gate diz 18 e 12, mas lista 13 recusas). Medi de novo: os mesmos 17 e 13 (`medir-saida.txt`).

### TEST-RF29-01: reprodução e regra decidida

**Reprodução (cópia do yml, arquivo de teste da cabeça):** QA-P1 (item npm de `/web` tirado do lugar e posto sob `x:` no fim), QA-P1b (`x:` inserido antes do item `/web`) e QA-P2 (o item sob `registries:` no fim) dão **10/10**, e os três analisadores leem **0 itens `/web`** em `updates` (`copia-saida.txt`, `medir-saida.txt`). Confere com o gate.

**Alternativas medidas** (o que a missão listou):

| Regra | Fecha QA-P1, QA-P1b, QA-P2? | Custo |
|---|---|---|
| (1) o corpo de `updates` termina na próxima linha de coluna 0 | sim, as três (em (i)) | nenhum medido |
| (2) chave de topo fora de uma lista fechada reprova | não fecha QA-P2: `registries` é chave de topo documentada | fecha o arquivo a cada chave de topo nova do Dependabot |
| (3) `updates` tem de ser a última chave de topo | sim | reprova `registries` entre aspas depois de `updates` (E14, que passa hoje) e `multi-ecosystem-groups` no fim (QA-P14, E32) |

**Regra decidida: (1).** Em `updateItems`, depois de `withoutComments`, o corpo de `updates` vai do fim da linha `updates:` até a **primeira linha seguinte que começa na coluna 0 com caractere que não é espaço em branco** (`/^\S/m`); sem essa linha, até o fim do texto. Comentários não cortam (já saíram com `withoutComments`), linhas em branco não cortam. Onde `registries` (ou qualquer chave de topo legítima) pode ficar: **antes ou depois de `updates`**, à vontade (T6, T7, E14, E31). O passo 2 de `fileShapeProblems` **não muda**: ele já confere o bloco `groups:` de todo item npm de `/web` do arquivo, inclusive fora de `updates` (mais estrito), e o laço do bloco já para na coluna 0; medi a variante com o passo 2 restrito a `updates` (`r1b`) e ela dá o mesmo resultado em tudo o que foi medido. O G1 **não muda**: a forma reprova na asserção (i) ("esperado exatamente um item npm com directory /web, achados 0"), que vem antes da asserção de recusadas (RISK-B53-06: fechada, com a mensagem de (i)).

**Prova do protótipo `r1` (e de `r2`, que tem o mesmo corte):**

| Conferência | Hoje (`5ab1c3f`) | Com a regra |
|---|---|---|
| `dependabot.yml` real | 10/10, 0 recusas | 10/10 (`r2full`: 13/13), 0 recusas em `fileShapeProblems` e em `analyze` |
| QA-P1, QA-P1b, QA-P2 na cópia do yml | 10/10 cada (passam) | **reprovam** no G1, em (i), "achados 0": 9/10 com `r1`, 12/13 com `r2full`; o teste do arquivo real (AC3/AC5) passa, porque não há linha recusada |
| As 17 edições plausíveis que passam hoje (E01 a E06, E08, E11, E12, E14, E15, E20, E21, E23, E26 a E28) | passam | **passam todas**, 0 recusas |
| Mais 4 posições legítimas do `@po`: `registries` entre aspas antes de `updates` (E31), `multi-ecosystem-groups` no fim (E32), comentário de coluna 0 entre itens de `updates` (E33), `enable-beta-ecosystems: true` no fim (E34) | passam | **passam** |
| As 13 edições que reprovam hoje | reprovam | reprovam do mesmo jeito (E19 passa a mostrar `\u0020`, AC18) |
| As 90 fontes, as 42 de reforço, as 18 amostras do G2 | 10/10 | `r2full` 13/13: todas com o mesmo esperado |
| Massa do `@qa` (`cases` de `massa.mts`: 155.666 casos nesta execução) | aceita 19.433 | aceita os mesmos 19.433; 0 casos com `unrecognized` diferente; 0 com aprovação diferente (`massa-r1-saida.txt`, `massa-r2-saida.txt`). O gerador não mexe na fronteira de topo (limite já declarado pelo `@qa`), então isso só prova que nada mais mudou. |

### Edições plausíveis que reprovam (as 13 medidas)

Todas decididas antes (D4, D5, D6, D10, RISK-B53-06) ou agora. Nenhuma mexe na gramática.

| Edição | Onde reprova | Decidida e declarada? |
|---|---|---|
| E07 label com espaço sem aspas | recusa | D6, "valor sem aspas fora de [A-Za-z0-9_./-]" no comentário; a mensagem diz o conserto |
| E09 `prefix: chore(deps)` | recusa | Q5 |
| E10 `time: 09:15` sem aspas | recusa | Q6. **Aceitar a recusa**: o arquivo real já usa `time: "09:15"`, o YAML 1.1 lê `09:15` sem aspas como número, e a pessoa só põe aspas |
| E13 `registries` copiado do exemplo da documentação (url e `${{secrets…}}` sem aspas, comentário no fim) | recusa | **Aceitar a recusa** (fail-closed; aspas resolvem; com aspas passa, E14). Agora fixada como custo (Q13) e declarada no comentário (AC19) |
| E16 `group-by` no segundo grupo do `/web` | recusa | D3, N4; a mensagem passa a dizer "abra uma story" (AC18) |
| E17 `exclude-patterns` sem aspas | recusa | D6, N7 |
| E18 comentário no fim | recusa | D4, Q1, Q3, Q4 |
| E19 espaço no fim | recusa | Era a lacuna da DOC-RF29-01 (2): agora a linha aparece com `\u0020` (AC18), fixada como Q14 e declarada (AC19) |
| E22 `directories` | recusa | D10, Q10; "abra uma story" (AC18) |
| E24 CRLF | recusa | D5, Q9 |
| E25 lista `updates` com recuo de 4 | (i), "achados 0" | RISK-B53-06; declarar no comentário (AC19); a mensagem de (i) com o conserto vai para a B-81 |
| E29 `multi-ecosystem-group` no `/web` | (iii) | REL-FIX-010 (fora do escopo) |
| E30 docker em `/web` | recusa | D10, Q8; "abra uma story" (AC18) |

### Critérios de Aceitação da iteração 2

Constantes: as de "Reprodução" (`DT`, `EX`, `GOOD`, `sample`). "Hoje" é a cabeça `5ab1c3f`, medida em memória (`analyze`) no protótipo (`fontes-it2-saida.txt`). Caracteres invisíveis só como escape. As fontes vão em **testes novos**, no fim do arquivo; as listas da iteração 1 não mudam.

16. **AC16 — o corpo de `updates` termina na coluna 0 (TEST-RF29-01).** `updateItems` aplica a regra decidida acima: depois de `withoutComments`, corta o texto que segue `updates:` na primeira linha que casa `/^\S/m`. O passo 2 e o G1 não mudam. Um teste novo confere, para cada fonte, `analyze(texto).webItems.length` e `analyze(texto).unrecognized` (lista exata):

    | Id | O que é | Fonte (TypeScript; texto exato) | Hoje: `webItems` · `unrecognized` | PyYAML · yaml 2.9.0 · Psych | Esperado: `webItems` · `unrecognized` |
    |---|---|---|---|---|---|
    | T1 | item `/web` sob chave de topo nova depois de `updates` (QA-P1) | `'version: 2\nupdates:\n  - package-ecosystem: docker\n    directory: /\nx:\n  - package-ecosystem: npm\n    directory: /web\n    groups:\n' + GOOD` | 1 · `[]` | 0 itens /web · 0 · 0 | **0** · `[]` |
    | T2 | `updates` vazio e o item sob `x:` (QA-P1b) | `'version: 2\nupdates:\nx:\n  - package-ecosystem: npm\n    directory: /web\n    groups:\n' + GOOD` | 1 · `[]` | 0 · 0 · 0 | **0** · `[]` |
    | T3 | item `/web` sob `registries:` (QA-P2) | `'version: 2\nupdates:\n  - package-ecosystem: docker\n    directory: /\nregistries:\n  - package-ecosystem: npm\n    directory: /web\n    groups:\n' + GOOD` | 1 · `[]` | 0 · 0 · 0 | **0** · `[]` |
    | T4 | item sem `directory`, e `directory: /web` sob chave de topo depois (achado do `@po`, mesma classe) | `'version: 2\nupdates:\n  - package-ecosystem: npm\n    groups:\n' + GOOD + 'x:\n  r:\n    directory: /web\n'` | 1 · `[]` | 0 · 0 · 0 | **0** · `[]` |
    | T5 | controle: linha em branco e comentário de coluna 0 entre itens de `updates` | `'version: 2\nupdates:\n  - package-ecosystem: docker\n    directory: /\n\n# c\n  - package-ecosystem: npm\n    directory: /web\n    groups:\n' + GOOD` | 1 · `[]` | não · não · não | 1 · `[]` |
    | T6 | controle: `registries` entre aspas depois de `updates` | `sample(GOOD) + 'registries:\n  npm-github:\n    type: npm-registry\n    url: "https://npm.pkg.github.com"\n'` | 1 · `[]` | não · não · não | 1 · `[]` |
    | T7 | controle: `registries` entre aspas antes de `updates` | `'version: 2\nregistries:\n  npm-github:\n    type: npm-registry\n    url: "https://npm.pkg.github.com"\nupdates:\n  - package-ecosystem: npm\n    directory: /web\n    groups:\n' + GOOD` | 1 · `[]` | não · não · não | 1 · `[]` |

    Hoje falham T1 a T4 (vermelho); T5 a T7 passam hoje e prendem o corte (comentário e linha em branco não cortam; `registries` pode ficar antes ou depois).
17. **AC17 — fontes de reforço (TEST-RF29-02).** Um teste novo roda `checkShapeSources` (a função de hoje, sem mudança) sobre estas fontes e confere o controle K15 como o teste do grupo K faz (`unrecognized` `[]` e o `capturing` indicado). Todas dão o esperado **hoje**; existem para matar mutantes:

    | Id | Mutante que mata | Fonte (TypeScript; texto exato) | Hoje | PyYAML · yaml 2.9.0 · Psych | Esperado |
    |---|---|---|---|---|---|
    | B-QA10 | QA10 (lê só as primeiras linhas) | `sample(GOOD + '    labels:\n' + '      - "a"\n'.repeat(60) + '    open-pull-requests-limit: 5 # max\n')` | igual ao esperado | não · não · não | exatamente `open-pull-requests-limit: 5 # max` (linha 74 do texto) |
    | B-QA24 | QA24 (`- chave:` sem valor abre o bloco no recuo do traço) | `sample(GOOD + '  - groups:\n    groups:\n      all:\n        patterns: ["*"]\n    package-ecosystem: npm\n    directory: /z\n')` | igual | não · inválido · não | exatamente `groups:` |
    | Q8b | Y22 na escrita do `@qa` (o `/web` só conta com `npm` na linha de cima) | `'version: 2\nupdates:\n  - package-ecosystem: docker\n    directory: /web\n  - package-ecosystem: npm\n    directory: /web\n    groups:\n' + GOOD` | igual | não · não · não | exatamente `directory: /web` |
    | K15 | QA23 (`directory` sem `unquote`) | `'version: 2\nupdates:\n  - package-ecosystem: npm\n    directory: "/web"\n    groups:\n' + GOOD` | igual | não · não · não | `unrecognized` `[]` · `capturing` `[]` |
18. **AC18 — mensagem e espaço no fim (DOC-RF29-01, partes 2 a 4).**
    - **`shown`**: continua escapando os caracteres do passo 1 como `\uxxxx` e aparando o começo; **no fim**, cada espaço ASCII vira `\u0020` (em vez de sumir). Nenhuma das 132 fontes nem das 18 amostras do G2 muda de esperado (medido em `r2full`: 13/13).
    - **Junção em `analyze`**: a linha da regra do nome (que `groupsOf` já entrega aparada) não entra se a lista já tem a mesma linha com os `\u0020` do fim; nenhuma linha aparece duas vezes.
    - **`unrecognizedShapeMessage`**: só **três inserções**, texto exato (o texto de antes continua inteiro, nos mesmos pedaços):
      1. depois de `forma de grupo não reconhecida no bloco npm de /web`, inserir ` (ou linha fora da forma simples do arquivo inteiro)`;
      2. dentro do parêntese `(na lista acima, cada um aparece como \uxxxx)`, antes do `)`, inserir `; espaço no fim da linha aparece como \u0020 e reprova`;
      3. depois de `Reescreva a linha nessa forma e rode o teste de novo.`, acrescentar ` Se a forma é legítima e não tem reescrita nesta regra (por exemplo group-by, directories ou outro item com directory: /web), não afrouxe o teste: abra uma story que amplie a gramática (grupo Q da story REL-FIX-029).`

      (No código TypeScript, a barra de `\uxxxx` e de `\u0020` vai dobrada, como já está hoje.)
    - **Fontes** (no teste do AC17, mesmo formato):

      | Id | O que é | Fonte (TypeScript; texto exato) | Hoje | PyYAML · yaml 2.9.0 · Psych | Esperado |
      |---|---|---|---|---|---|
      | Q13 | `registries` do exemplo da documentação, url sem aspas (custo) | `sample(GOOD) + 'registries:\n  npm-github:\n    type: npm-registry\n    url: https://npm.pkg.github.com\n'` | igual ao esperado | não · não · não | exatamente `url: https://npm.pkg.github.com` |
      | Q14 | espaço no fim da linha (custo; E19) | `sample(GOOD + '    open-pull-requests-limit: 5\u0020\n')` | `open-pull-requests-limit: 5` | não · não · não | exatamente `open-pull-requests-limit: 5\u0020` (a linha mostrada, com a barra; no TypeScript, `'open-pull-requests-limit: 5\\u0020'`) |
      | Q15 | nome de grupo com espaço e espaço no fim (regra do nome e passo 3 na mesma linha) | `sample(GOOD + '      dev all:\u0020\n')` | `dev all:` | captura · captura · captura | exatamente `dev all:\u0020` (a linha mostrada; uma vez só) |

    - **Teste novo da mensagem**: `unrecognizedShapeMessage(['x'])` traz `linha fora da forma simples do arquivo inteiro`, `\u0020 e reprova` e `abra uma story que amplie a gramática`, além do que o G2 e o teste do AC7 já conferem (que ficam como estão).
19. **AC19 — comentário de limites (só comentário, só acréscimo).** O cabeçalho ganha, em frases curtas:
    - o corpo de `updates` termina na próxima linha de coluna 0; item fora de `updates` (sob `x:`, `registries:`…) não conta, e o G1 reprova em (i) ("achados 0");
    - itens de `updates` com 2 espaços (`  - `); com recuo de 4, o G1 reprova em (i);
    - nas formas legítimas recusadas: espaço no fim da linha (mostrado como `\u0020`); url e `${{ … }}` sem aspas (o exemplo de `registries` da documentação: pôr aspas);
    - o que aceita sem ser YAML válido (INFO-RF29-01): nome de grupo com `|` e caractere não imprimível entre aspas; nome de grupo tipado (`null`, `yes`, `01`) é lido como texto; o curinga é só o `*` (`?` não conferido; caixa na B-74).

    Fica: "Leitura por regex, sem parser de YAML" e a frase "Assim a estrutura que um leitor de YAML vê é a do recuo…", que agora vale também para o fim de `updates`.
20. **AC20 — o que pode e o que não pode mudar no arquivo da iteração 1.**
    - **Pode mudar, só isto:** o corpo de `updateItems` (AC16) e o comentário dela (acréscimo); a linha de `shown` e o comentário dela (AC18); a linha da junção em `analyze` (AC18); `unrecognizedShapeMessage`, só pelas três inserções do AC18; o cabeçalho, só por acréscimo (AC19).
    - **Não muda nenhum caractere:** o G1 (as 6 asserções e as mensagens, inclusive a de (i)), o G2 (18 amostras e os dois laços de peças), `shapeSources` (90 fontes), `checkShapeSources`, os 5 testes de grupo, o teste do arquivo real, o teste do AC7 (lista de peças inclusive: "só acrescida" continua valendo, e o acréscimo vai num teste novo), o teste de reforço, `fileShapeProblems` (passos 1 a 3), `groupsOf`, `GROUP_NAME`, `listValue`, `scalar`, `unquote`, `withoutComments`, os imports e a primeira linha.
    - **Contagens:** antes 10 testes, 10 `test(` no começo de linha, 15 `assert.`; depois **13** testes (três novos: AC16, AC17 com as fontes do AC18, mensagem), 13 `test(`, `assert.` pelo menos 18. Nada pulado.
21. **AC21 — mutantes da iteração 2 (`@dev` e `@qa`, um por vez, em cópia).** Têm de morrer (morto por, no protótipo `r2full`, `mutantes-it2-saida.txt`):

    | Id | Mutante | Morto por (protótipo) |
    |---|---|---|
    | MR-a | `updateItems` sem corte (o de hoje) | AC16 (T1 a T4) |
    | MR-b | corte feito antes de `withoutComments` (comentário de coluna 0 corta) | AC16 (T5) |
    | MR-c | linha em branco também corta | G1, G2, grupo K, AC16 |
    | MR-d | `registries:` não corta | AC16 (T3) |
    | MR-e | `updates` tem de ser a última chave de topo (recusa a chave de topo depois) | AC16 (T6), AC17 (Q13) |
    | MR-f | `shown` apara o fim (como hoje) | AC17 (Q14, Q15) |
    | MR-g | junção sem descontar os `\u0020` do fim | AC17 (Q15) |
    | MR-m | mensagem sem "abra uma story" | teste da mensagem |
    | QA10 | lê só as 40 primeiras linhas | AC17 (B-QA10) |
    | QA23 | `directory` sem `unquote` | AC17 (K15) |
    | QA24 | `- chave:` sem valor abre no recuo do traço | AC17 (B-QA24) |
    | Y22q | o `/web` só conta com `npm` na linha de cima (escrita do `@qa`) | AC17 (Q8b) |

    **Equivalente declarado:** MR-h (o corte só em `/^[a-z]/m`, não em `/^\S/m`) fica vivo no protótipo: toda outra linha de coluna 0 (aspas, maiúscula, `- `, `{`, `?`) já reprova no passo 3. O `@qa` confirma ou mata. Os mutantes da iteração 1 (Y1 a Y30, D1 a D17, os 26 do `@qa`, M1 a M12, N3 a N10) continuam mortos; N1, N2 e os 6 equivalentes, como estão.
22. **AC22 — prova em cópia e gate de saída.** Em cópia do yml (`@qa`): QA-P1, QA-P1b e QA-P2 reprovam no G1, em (i), com "achados 0" (no protótipo, 12/13: só o G1 cai); as 27 da camada A da iteração 1 continuam reprovando na recusa; K1 e o arquivo real dão 13/13; as 17 edições que passam hoje, e E31 a E34, continuam passando. `.github/dependabot.yml` sem diff. Da raiz: `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK."; `git diff --name-only` contra `f3546d8` lista só o teste, esta story e o gate. Nenhum caractere invisível literal no teste nem na story.

### Tarefas da iteração 2 (ordem TDD, `@dev`)

- [x] I2-1. Registrar as contagens de antes (AC20) na cabeça.
- [x] I2-2. **Vermelho:** escrever os três testes novos com as fontes do AC16 a AC18 e as peças novas da mensagem, sem tocar no detector; rodar e registrar. Têm de falhar: o teste do AC16 (T1 a T4), o do AC17 (Q14 e Q15) e o da mensagem; os 10 testes da iteração 1 seguem verdes. Commit `test(ci): …` separado.
- [x] I2-3. **Verde:** o corte em `updateItems` (AC16), `shown` e a junção (AC18), as três inserções da mensagem (AC18) e o comentário (AC19); 13/13. Commit separado.
- [x] I2-4. Mutantes do AC21 (e uma rodada dos da iteração 1 na implementação), prova em cópia do AC22, gate local; `git diff` das linhas que saem, conferido contra o AC20.
- [x] I2-5. Dev Agent Record (seção "Iteração 2"), File List e Change Log; Status Ready for Review.

### O que fica para a B-81 e o que muda no plano

- **B-81** fica só com a parte (1) da DOC-RF29-01 e com a mensagem da asserção (i): as duas mexem no G1 ou no tipo do canal, que esta story congelou. A **B-76 proposta pelo `@qa` deixa de existir** como estava (o número já é de outra linha), e TEST-RF29-01, TEST-RF29-02 e as partes (2) a (4) da DOC-RF29-01 saem dela, porque fecham aqui.
- **B-74** continua como está (`closure_proposals.b_74` do gate).
- Estimativa da iteração 2: **0,25 d** (palpite, não medido); a linha B-53 passa de 0,5 d para 0,75 d.

### Texto final para o plano (iteração 2)

Para o orquestrador, depois do gate da iteração 2 e do merge. Troque `<veredito>`, `<n mutantes>` e os outros marcadores pelos números do gate da iteração 2; não os invente. Esta story não edita o plano.

**`b_53_implementada` (substitui a do gate; 6 colunas):**

| B-53 | **Implementada em 2026-12-07, aguardando CI do PR e merge** (story `REL-FIX-029`, GO 8/10 do `@po`; gate do `@qa` `docs/qa/gates/REL-FIX-029-guardrail-do-dependabot-recusa-forma-nao-reconhecida-no-corpo-do-grupo.yml`: iteração 1 CONCERNS, iteração 2 `<veredito>`; TEST-RF29-01, TEST-RF29-02 e DOC-RF29-01 (partes 2 a 4) fechados na iteração 2; número da linha e motivo por linha na B-81). Guardrail do `dependabot.yml` (`web/tests/unit/guardrails/dependabot.test.ts`), achado TEST-RF17-01 (low) do gate da `REL-FIX-017`: quatro formas de YAML no **corpo** do grupo (A1, A2 e A4 válidas para o PyYAML, o `yaml` 2.9.0 e o Psych 5.1.2; A3 só para o PyYAML e o Psych) passavam 2/2 com um grupo que captura `@playwright/test`. Por execução, na `REL-FIX-029`: mais 18 formas do mesmo tipo no corpo (`@sm`) e mais 21 fora do corpo (`@po`), entre elas `groups` ou `updates` repetidos em outra grafia, segundo item npm para `/web` que o teste não reconhecia, escalar aberto fora de `groups:`, `multi-ecosystem-group` com aspas e continuação de escalar; todas passavam 2/2, e ao menos um leitor de YAML via o grupo capturando. Agora o G1 recusa a forma não reconhecida no **arquivo inteiro**: só o YAML mais simples (uma chave por linha, valor de uma linha, recuo que só aumenta depois de `chave:`, sem chave repetida, sem caractere invisível, um só `directory: /web`, sem `directories`); no bloco `groups:` do `/web`, as formas fechadas do corpo (nome com 6 espaços, cinco chaves com 8, itens com 10, padrões entre aspas). Na iteração 2, o corpo de `updates` termina na próxima linha de coluna 0: o item `/web` posto sob outra chave de topo (`x:`, `registries:`), que os três leitores liam como `/web` sem atualização e o teste aprovava, passa a reprovar no G1, em (i); o espaço no fim aparece como `\u0020`, e a mensagem manda abrir story quando a forma legítima não tem reescrita. Medido pelo `@qa` em cópia: A1 a A4, as 21 burlas do `@po`, U2 a U4 e o arquivo em CRLF reprovam na asserção de recusadas do G1, com a linha; em `f3546d8` passavam 2/2; QA-P1, QA-P1b e QA-P2 reprovam em (i). As 90 fontes da story estão no teste letra a letra, mais as da iteração 2. Mutantes: `<n mutantes>` no gate da iteração 2. M1 a M12 e N3 a N10 mortos; M9 na recusa; N1 e N2 equivalentes. O `dependabot.yml` ficou sem diff e com 0 recusas, e o teste foi de 2 para 13 testes; `npm test` 1503/1503, "Piso de cobertura: OK.". Custo declarado (grupo Q): comentário no fim da linha, espaço no fim, valor sem aspas fora de `[A-Za-z0-9_./-]` (inclui url e `${{ … }}`), âncora, CRLF, `directories`, `group-by` no corpo do grupo do `/web`; a mensagem diz a linha e o conserto. Sem efeito em produção. Só o arquivo de teste muda | `@sm` `@po` `@dev` `@qa` | B-35 | 0,75 d | A1 a A4 e as outras 39 burlas da `REL-FIX-029` morrem no G1 com mensagem que diz a linha e o conserto e entram como amostras do G2; o item `/web` fora de `updates` reprova em (i); M1 a M12 e N3 a N10 continuam mortas no mesmo lugar, M9 morre na recusa (antes de (v)), N1 e N2 viram equivalentes (a linha continua recusada); o `dependabot.yml` atual continua verde; lint, typecheck e test verdes |

**Linha nova B-81 (6 colunas; substitui a `b_76` do gate):**

| B-81 | Guardrail do `dependabot.yml` depois da `REL-FIX-029` (B-53), mensagem da falha (parte 1 da DOC-RF29-01 do gate `docs/qa/gates/REL-FIX-029-guardrail-do-dependabot-recusa-forma-nao-reconhecida-no-corpo-do-grupo.yml`): a lista de linhas recusadas não traz o número da linha (contado a partir de 1) nem o motivo de cada linha, e a falha da asserção (i) do G1 ("esperado exatamente um item npm com directory /web, achados 0"), onde caem o item `/web` fora da lista `updates` e a lista `updates` com recuo de 4, não diz o que fazer. As duas mudanças mexem no argumento de mensagem do G1 ou no tipo do que `fileShapeProblems` devolve, que a `REL-FIX-029` manteve iguais de propósito. Hoje a linha mostrada é única no arquivo, que tem 60 linhas. Conserto: a recusa passa a levar o número e um motivo curto por linha, e a mensagem de (i) ganha, só por acréscimo, que o item tem de ser um item da lista `updates:` com 2 espaços; as fontes da `REL-FIX-029` seguem com o mesmo `unrecognized`. Só o arquivo de teste muda. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-53 | 0,25 d | cada linha recusada aparece na mensagem com o número e o motivo; a falha de (i) diz o conserto; as fontes da `REL-FIX-029` (iterações 1 e 2) seguem com o mesmo `unrecognized`; o `dependabot.yml` atual continua verde; lint, typecheck e test verdes |

**`closure_rel_fix_029`** (bloco do gate, para o gate da `REL-FIX-017`): fica como o `@qa` escreveu, com o campo `resta` trocado por:

> As formas A1 a A5 e A7 deste gate (adversarial.fora_do_escopo) estão fechadas; A5 e A7 reprovam pelo caractere proibido e pela chave repetida. A13 (caixa do padrão) vai para a B-74. Na iteração 2 da REL-FIX-029 fecharam também o item /web fora de updates (TEST-RF29-01), as lacunas de fonte (TEST-RF29-02) e as partes 2 a 4 da DOC-RF29-01; o número da linha e o motivo por linha na mensagem vão para a B-81. O resíduo da B-13 (PR individual do @playwright/test na próxima atualização real do Dependabot) segue na B-13.

**No gate da `REL-FIX-029`** (do `@qa`, na iteração 2): COND-RF29-02 resolvida pela saída (a); `closure_proposals.b_76` sai, e entram a `b_53_implementada` e a B-81 acima.

### O que o `@po` não conferiu

- O Dependabot em si: o que faz com o item `/web` fora de `updates`, com YAML inválido, com o `?`, com espaço no fim.
- `npm run lint`, `typecheck` e `test` (nenhum código mudou no worktree); rodei o arquivo de teste e os protótipos só na cópia.
- A implementação do `@dev` (não existe); os mutantes do AC21 rodaram no protótipo `r2full`.
- A diferença entre o PyYAML 6.0.1 deste ambiente e o 6.0.3 citado no gate.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Rascunho a partir do item B-53 e do achado TEST-RF17-01, com 51 fontes executadas em cópia da árvore (A1 a A4 passam 2/2 hoje, e mais 18 formas do mesmo tipo), levantamento do arquivo real (13 linhas, 7 formas), protótipo da forma única (0 recusas no arquivo real e nas 12 amostras válidas do G2; 51/51 como rotulado; 27 mutantes executados (Y1 a Y26 e Y1b), todos mortos), alternativas A a D e decisões D1 a D9 para o `@po` | River (`@sm`) |
| 2026-12-07 | 0.2 | Validated GO (8/10) — Status: Draft → Ready. O `@po` atacou o desenho A e achou 21 burlas fora do recorte (`groups` e `updates` repetidos em outra grafia, segundo item para `/web`, escalar aberto fora de `groups:`, `multi-ecosystem-group` com aspas, continuação de escalar), todas 2/2 hoje e lidas como captura por ao menos um leitor (PyYAML, `yaml` 2.9.0, Psych). Desenho decidido: forma simples do arquivo inteiro mais o bloco `groups:` do `/web` (D1, D2, D10); tabela refeita com 90 fontes, medidas; ACs, mutantes (Y1 a Y30; 29 executados no protótipo, todos mortos), riscos e tarefas reescritos; AC10 corrigido (M9 muda de lugar, N1 e N2 equivalentes); estimativa 0,5 d; linha B-74 proposta | Pax (`@po`) |
| 2026-12-07 | 0.3 | Implementada (TDD): vermelho `422fbb1` (B, P, B2 e Q falham; K passa), verde `01f2e37` (90/90 fontes; yml real com 0 recusas), reforço `47bc33b`. Prova em cópia 27/27; mutantes: 53 mortos (Y1 a Y30 e D1 a D17), N1 e N2 equivalentes; gate local verde (1500 testes, Piso OK). Status: Ready → Ready for Review | Dex (`@dev`) |
| 2026-12-07 | 0.4 | Gate do `@qa`: CONCERNS (TEST-RF29-01 medium, de antes da story: item `/web` fora de `updates` aprovado; TEST-RF29-02 e DOC-RF29-01 low). 90/90 fontes letra a letra; 27 burlas reprovam em cópia; massa de 345.666 casos sem burla de captura; 74 mutantes (65 mortos, 6 equivalentes, 3 lacunas low); `npm test` 1500/1500, piso OK. Status não alterado | Quinn (`@qa`) |
| 2026-12-07 | 0.5 | Decisão do `@po` sobre o gate (iteração 2). COND-RF29-02 pela saída (a): TEST-RF29-01 corrigido nesta story (o corpo de `updates` termina na próxima linha de coluna 0; QA-P1, QA-P1b e QA-P2 reproduzidos 10/10 hoje e reprovando em (i) no protótipo; 0 recusas no arquivo real e nas 17 edições que passam, mais 4 posições legítimas de chave de topo; massa do `@qa` sem diferença). TEST-RF29-02 corrigido (4 fontes). DOC-RF29-01: espaço no fim como ` `, cabeçalho e frase "abra uma story" agora; número da linha e motivo por linha na B-81. INFO-RF29-01 a 03 aceitos e declarados. ACs 16 a 22, mutantes MR-a a MR-m, tarefas I2-1 a I2-5, texto final para o plano (B-53 ajustada, B-81 no lugar da B-76 proposta, `resta` do fecho). Status: Ready for Review → Ready (iteração 2) | Pax (`@po`) |
| 2026-12-07 | 0.6 | Iteração 2 implementada (TDD): vermelho `c128b93` (T1 a T4, Q14, Q15 e a mensagem falham), verde `ad1cede` (13/13; corte de `updates` na coluna 0, `\u0020` no fim, junção, mensagem, cabeçalho). Mutantes do AC21 mortos, MR-h equivalente; iteração 1 de novo: Y30f equivalente pela inserção do AC18 (Y30f2 morto). Prova em cópia 64/64; gate 0/0/0/0, `npm test` 1503/1503, Piso OK. Status: Ready → Ready for Review | Dex (`@dev`) |
| 2026-12-07 | 0.7 | Gate do `@qa`, iteração 2: PASS. AC16 a AC22 conferidos com evidência própria; QA-P1, QA-P1b e QA-P2 e mais 16 variações novas reprovam no G1; 88 mutantes (79 mortos, 7 equivalentes, Y30d e Y30f voltaram: TEST-RF29-03, low, não bloqueante); massa de 195.666 casos sem burla; `npm test` 1503/1503, piso OK; yml sem diff contra `origin/main`. COND-RF29-02 cumprida; COND-RF29-01 (CI) aberta. Correção INFO-RF29-04. Status não alterado | Quinn (`@qa`) |
| 2026-12-07 | 1.0 | PR #93 mesclado (`e7370a4`); CI do PR: run `47871064886` (`pull_request`, cabeça `3b99e4f`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1665 testes, `src/lib/**` 94.62%, 94.07% e 94.62% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47872427735` (`push`, `e7370a4`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 1665 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed*. Plano atualizado (B-53 Concluída; linhas B-74 e B-81 novas, a B-81 com a TEST-RF29-03); anotação de fechamento no gate da REL-FIX-017. Os hashes citados acima são anteriores ao rebase e ficam como histórico; valem os do gate e do PR. Status: Done | orquestrador (@devops) |
