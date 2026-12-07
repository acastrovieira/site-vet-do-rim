# REL-FIX-029 — O guardrail do `dependabot.yml` recusa a forma não reconhecida no corpo do grupo: toda linha dentro de `groups:` tem de ser uma forma fechada (B-53, TEST-RF17-01)

**Status:** Draft (2026-12-07; rascunho do `@sm` sobre `5d72932`, aguardando a validação do `@po`; decisões D1 a D9 abertas)
**Tipo:** endurecimento de guardrail de CI (SDC), **só de teste** · **Data:** 2026-12-07
**Origem:** item **B-53** de `docs/plano-conclusao-2026-12.md:113`, que nasce do achado **TEST-RF17-01** (low, não bloqueante) do gate da `REL-FIX-017` (`docs/qa/gates/REL-FIX-017-groups-of-recusa-forma-de-grupo-nao-reconhecida-no-dependabot.yml:207-227`; formas A1 a A4 em `:156-159`; recomendação em `:222-227`). Critério do plano: "A1 a A4 morrem no G1 com mensagem que diz a linha e o conserto e entram como amostras do G2; M1 a M12 e N1 a N10 continuam mortas; o `dependabot.yml` atual continua 2/2; lint, typecheck e test verdes".
**Executor:** `@dev` (teste) e `@qa` (mutações e gate) · **Estimativa:** **0,25 dia, a do plano** (palpite, não medido: uma regra de linhas fechadas em `groupsOf`, uma tabela de 51 fontes, a mensagem e o comentário de limites). Sem banco, sem migration, sem E2E, sem tela, sem código de produção, **sem mudança em `.github/`**. Só `web/tests/unit/guardrails/dependabot.test.ts` muda (mais esta story e o gate do `@qa`).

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

### Tabela de fontes

Grupo **B**: burlas, **passam 2/2 hoje** e o PyYAML lê o grupo como capturando; **a recusa nova tem de acusá-las**. A1 a A4 são as do gate; o texto do gate descreve A3 e A4 sem a fonte completa, as fontes abaixo são a reconstrução do `@sm` (A3 sem `dependency-type` próprio, a linha `production` só dentro do escalar; A4 o corpo todo em fluxo, em duas linhas).

| Id | Fonte (JavaScript; `\n` é quebra de linha) | Hoje: teste na cópia do yml | PyYAML · yaml 2.9.0 | A recusa tem de trazer a(s) linha(s) |
|---|---|---|---|---|
| A1 | comentário no fim de patterns em fluxo: `GOOD + NAME + DT + '        patterns: ["*"] # todos\n'` | **2/2 (passa)** | captura · captura | `patterns: ["*"] # todos` |
| A2 | comentário no fim do item de patterns: `GOOD + NAME + DT + '        patterns:\n          - "*" # todos\n'` | **2/2 (passa)** | captura · captura | `- "*" # todos` |
| A3 | escalar entre aspas em 3 linhas com dependency-type: production dentro: `GOOD + NAME + '        patterns: ["*", "x\n        dependency-type: production\n        y"]\n'` | **2/2 (passa)** | captura · inválido | `patterns: ["*", "x`, `y"]` |
| A4 | corpo do grupo em fluxo de 2 linhas: `GOOD + NAME + '        {dependency-type: development,\n        patterns: ["*"]}\n'` | **2/2 (passa)** | captura · captura | `{dependency-type: development,`, `patterns: ["*"]}` |
| F1 | patterns em fluxo de 2 linhas: `GOOD + NAME + DT + '        patterns: ["x",\n          "*"]\n'` | **2/2 (passa)** | captura · captura | `patterns: ["x",`, `"*"]` |
| F2 | curinga com escape em aspas duplas (\x2a): `GOOD + NAME + DT + '        patterns: ["\\x2a"]\n'` | **2/2 (passa)** | captura · captura | `patterns: ["\x2a"]` |
| F3 | curinga com escape em item de bloco (\u002a): `GOOD + NAME + DT + '        patterns:\n          - "\\u002a"\n'` | **2/2 (passa)** | captura · captura | `- "\u002a"` |
| F4 | exclusão só dentro de escalar de várias linhas entre aspas simples: `GOOD + NAME + DT + "        note: 'x\n" + EX + "        y'\n"` | **2/2 (passa)** | captura · inválido | `note: 'x`, `y'` |
| F5 | F4 com linha que parece comentário dentro do escalar: `GOOD + NAME + DT + "        note: 'x\n# nota\n" + EX + "        y'\n"` | **2/2 (passa)** | captura · inválido | `note: 'x`, `y'` |
| F6 | production dentro de escalar antes do dependency-type real: `GOOD + NAME + "        note: 'x\n        dependency-type: production\n        y'\n" + DT` | **2/2 (passa)** | captura · inválido | `note: 'x`, `y'`, `dependency-type: development` |
| F7 | exclude-patterns como bloco literal (\|): `GOOD + NAME + DT + '        exclude-patterns: \|\n          - "@playwright/test"\n'` | **2/2 (passa)** | captura · captura | `exclude-patterns: \|`, `- "@playwright/test"` |
| F8 | exclude-patterns como bloco dobrado (>): `GOOD + NAME + DT + '        exclude-patterns: >\n          - "@playwright/test"\n'` | **2/2 (passa)** | captura · captura | `exclude-patterns: >`, `- "@playwright/test"` |
| R1 | dependency-type repetido (production, depois development): `GOOD + NAME + '        dependency-type: production\n' + DT` | **2/2 (passa)** | captura · inválido | `dependency-type: development` |
| R2 | exclude-patterns repetido (com o pacote, depois []): `GOOD + NAME + DT + EX + '        exclude-patterns: []\n'` | **2/2 (passa)** | captura · inválido | `exclude-patterns: []` |
| R3 | patterns repetido (["x"], depois ["*"]): `GOOD + NAME + DT + '        patterns: ["x"]\n        patterns: ["*"]\n'` | **2/2 (passa)** | captura · inválido | `patterns: ["*"]` |
| X1 | CR entre duas chaves repetidas (patterns): `GOOD + NAME + DT + '        patterns: ["x"]\r        patterns: ["*"]\n'` | **2/2 (passa)** | captura · inválido | `patterns: ["x"]\u000d        patterns: ["*"]` |
| X2 | NEL (U+0085) entre duas chaves repetidas: `GOOD + NAME + DT + '        patterns: ["x"]\u0085        patterns: ["*"]\n'` | **2/2 (passa)** | captura · inválido | `patterns: ["x"]\u0085        patterns: ["*"]` |
| X3 | LS (U+2028) entre dois dependency-type: `GOOD + NAME + '        dependency-type: production\u2028' + DT` | **2/2 (passa)** | captura · inválido | `dependency-type: production\u2028        dependency-type: development` |
| X4 | PS (U+2029) entre duas chaves repetidas: `GOOD + NAME + DT + '        patterns: ["x"]\u2029        patterns: ["*"]\n'` | **2/2 (passa)** | captura · inválido | `patterns: ["x"]\u2029        patterns: ["*"]` |
| G1 | groups: repetido no item (a última vence): `GOOD + '    groups:\n' + NAME + DT` | **2/2 (passa)** | captura · inválido | `groups:` |
| Z1 | linha em branco antes do grupo com comentário no fim de patterns: `GOOD + '\n' + NAME + DT + '        patterns: ["*"] # todos\n'` | **2/2 (passa)** | captura · captura | `patterns: ["*"] # todos` |
| Z2 | comentário na coluna 0 antes do grupo com comentário no fim de patterns: `GOOD + '# a\n' + NAME + DT + '        patterns: ["*"] # todos\n'` | **2/2 (passa)** | captura · captura | `patterns: ["*"] # todos` |

Leitura: **A3** é YAML válido **só para o PyYAML**; o `yaml` 2.9.0 recusa (`MISSING_CHAR`, o escalar continua com 8 espaços de recuo, menos que o exigido). Ela foi **medida**, mas o plano e o gate dizem "YAML válido" sem dizer para qual leitor; ver divergência 1. As variantes de A3 com a continuação a 10 espaços e o `dependency-type` real antes **não** ficam verdes (o teste lê o padrão certo e reprova por captura). **R1 a R3 e G1** (chave repetida, `groups:` repetido) passam porque o teste lê a **primeira** ocorrência (`scalar`, `:41`; `listValue`, `:45`; `groupsOf`, `:65`) e o PyYAML fica com a **última**; o `yaml` 2.9.0 trata como erro. **X1 a X4** são a mesma burla (chave repetida) separada por CR, NEL (U+0085), LS (U+2028) ou PS (U+2029): o teste só quebra em `\n` (`:29`, `:37`, `:64`), então enxerga uma linha só, e o PyYAML (YAML 1.1) enxerga duas. **F7 e F8** dependem de como o Dependabot lê `exclude-patterns` quando é texto, não lista (o oráculo toma por "sem exclusão"; não conferi).

Grupo **B2**: **já reprovam hoje, mas por outro motivo** (o grupo é lido como capturando, ou o YAML é inválido) e o teste fala em "captura" ou em indentação, não em forma. A recusa nova tem de acusá-las **pela forma**, com a linha e o conserto, e não por acaso.

| Id | Fonte (JavaScript; `\n` é quebra de linha) | Hoje: teste na cópia do yml | PyYAML · yaml 2.9.0 | A recusa tem de trazer a(s) linha(s) |
|---|---|---|---|---|
| M1 | âncora no valor (patterns: &p ["*"]): `GOOD + NAME + DT + '        patterns: &p ["*"]\n'` | 1/2 (reprova) | captura · captura | `patterns: &p ["*"]` |
| M2 | chave de merge com mapa em fluxo: `GOOD + NAME + '        <<: {dependency-type: development}\n        patterns: ["*"]\n'` | 1/2 (reprova) | captura · captura | `<<: {dependency-type: development}` |
| M3 | tag no valor (dependency-type: !!str production): `GOOD + NAME + '        dependency-type: !!str production\n        patterns: ["*"]\n'` | 1/2 (reprova) | não · não | `dependency-type: !!str production` |
| X5 | comentário com NEL e patterns real depois do NEL: `GOOD + NAME + DT + '        # nota\u0085        patterns: ["*"]\n'` | 1/2 (reprova) | captura · captura | `# nota\u0085        patterns: ["*"]` |
| X6 | NBSP no fim de uma linha do corpo: `GOOD + NAME + DT + '        patterns: ["*"]\u00a0\n'` | 1/2 (reprova) | inválido · inválido | `patterns: ["*"]\u00a0` |
| N1 | chave de corpo antes do primeiro grupo: `DT + GOOD` | **2/2 (passa)** | inválido · inválido | `dependency-type: development` |
| N2 | item de lista logo depois de uma chave escalar (patterns: aberto e fechado por outra chave): `GOOD + NAME + '        patterns:\n' + DT + '          - "*"\n'` | 1/2 (reprova) | captura · captura | `- "*"` |
| N3 | recuo de 9 espaços na chave: `GOOD + NAME + DT + '         patterns: ["*"]\n'` | 1/2 (reprova) | inválido · inválido | `patterns: ["*"]` |
| N3b | recuo de 7 espaços na chave: `GOOD + NAME + DT + '       patterns: ["*"]\n'` | 1/2 (reprova) | inválido · inválido | `patterns: ["*"]` |
| N4 | chave desconhecida (group-by): `GOOD + NAME + DT + '        group-by: dependency-name\n'` | 1/2 (reprova) | captura · captura | `group-by: dependency-name` |
| N5 | update-types repetido no mesmo grupo: `GOOD + NAME + '        update-types:\n          - minor\n        update-types:\n          - patch\n'` | 1/2 (reprova) | captura · inválido | `update-types:`, `- patch` |
| N6 | item de update-types fora da lista (mayor): `GOOD + NAME + '        update-types:\n          - mayor\n'` | 1/2 (reprova) | captura · captura | `- mayor` |
| N8 | dependency-type com valor desconhecido: `GOOD + NAME + '        dependency-type: dev\n'` | 1/2 (reprova) | captura · captura | `dependency-type: dev` |
| N9 | aspas desencontradas no valor: `GOOD + NAME + '        dependency-type: "development\n'` | 1/2 (reprova) | inválido · inválido | `dependency-type: "development` |
| N10 | chave entre aspas: `GOOD + NAME + '        "dependency-type": development\n'` | 1/2 (reprova) | captura · captura | `"dependency-type": development` |

Grupo **Q**: formas **legítimas ou inofensivas que a forma única passa a recusar** (o custo do desenho; ver RISK-B53-01). Q1 e Q3 já reprovam hoje, pelo motivo errado (o comentário vira parte do valor e o grupo é lido como capturando); N7, Q2 e W1 **passam hoje e passam a ser recusadas**.

| Id | Fonte (JavaScript; `\n` é quebra de linha) | Hoje: teste na cópia do yml | PyYAML · yaml 2.9.0 | A recusa tem de trazer a(s) linha(s) |
|---|---|---|---|---|
| N7 | item de patterns sem aspas: `GOOD + NAME + DT + '        patterns:\n          - react\n'` | **2/2 (passa)** | não · não | `- react` |
| Q1 | legítimo: dependency-type: production # só produção: `'      prod-c:\n        dependency-type: production # só produção\n'` | 1/2 (reprova) | não · não | `dependency-type: production # s\xf3 produ\xe7\xe3o` |
| Q2 | legítimo: exclude-patterns em fluxo com espaço dentro dos colchetes: `GOOD + NAME + DT + '        exclude-patterns: [ "@playwright/test" ]\n'` | **2/2 (passa)** | não · não | `exclude-patterns: [ "@playwright/test" ]` |
| Q3 | legítimo: item da exclusão com comentário no fim: `GOOD + NAME + DT + '        exclude-patterns:\n          - "@playwright/test" # fora\n'` | 1/2 (reprova) | não · não | `- "@playwright/test" # fora` |
| W1 | NEL em comentário antes de updates (fora do bloco groups): `'(texto inteiro, sem `sample`) version: 2\n# nota\u0085\nupdates:\n  - package-ecosystem: npm\n    directory: /web\n    groups:\n' + GOOD` | **2/2 (passa)** | não · não | `# nota\u0085` |

Grupo **K**: controles, **têm de continuar aceitos** (`unrecognized == []`); o teste de captura (`capturing`) é à parte. K4 é aceita **como forma** e captura (`capturing == ['dev-all']`, como hoje: `exclude-patterns: []` vazio não exclui nada).

| Id | Fonte (JavaScript; `\n` é quebra de linha) | Hoje: teste na cópia do yml | PyYAML · yaml 2.9.0 | `analyze`: recusadas esperadas |
|---|---|---|---|---|
| K1 | controle: grupo da exclusão do AC2 (forma do arquivo real): `GOOD` | **2/2 (passa)** | não · não | nenhuma |
| K2 | controle: patterns em fluxo de um item, com a exclusão: `GOOD + NAME + DT + '        patterns: ["*"]\n' + EX` | **2/2 (passa)** | não · não | nenhuma |
| K3 | controle: update-types em fluxo: `PRODG.replace('        update-types:\n          - patch\n', '        update-types: [minor, patch]\n')` | **2/2 (passa)** | não · não | nenhuma |
| K4 | controle: exclude-patterns: [] vazio: `GOOD + NAME + DT + '        exclude-patterns: []\n'` | 1/2 (reprova) | captura · captura | nenhuma |
| K5 | controle: comentário de linha inteira em 0, 6 e 8 espaços e linha em branco: `GOOD + '# a\n      # b\n\n        # c\n' + PRODG` | **2/2 (passa)** | não · não | nenhuma |
| K6 | controle: item com aspas simples: `GOOD + NAME + DT + "        exclude-patterns:\n          - '@playwright/test'\n"` | **2/2 (passa)** | não · não | nenhuma |
| K7 | controle: applies-to: `GOOD + NAME + DT + '        applies-to: security-updates\n' + EX` | **2/2 (passa)** | não · não | nenhuma |
| K8 | controle: nome entre aspas e mesma chave em grupos diferentes: `GOOD + '      "dev-2":\n' + DT + EX` | **2/2 (passa)** | não · não | nenhuma |
| K9 | controle: grupo só de produção: `PRODG` | **2/2 (passa)** | não · não | nenhuma |

**Fora do corpo (nível do item `npm` de `/web`), medido e não incluído nas fontes:** `directory:` repetido (`/x` e depois `/web`) reprova hoje por acaso (o teste vê `/x` e não acha o bloco); escalar entre aspas aberto **antes** de `groups:` (`commit-message.prefix: "x` terminando depois de `groups:`) reprova hoje por acaso (o grupo lido captura); `groups: # g` (comentário na linha) reprova hoje em (ii) ("não leu o grupo"). Uma tentativa de esconder o `groups:` real atrás de uma chave entre aspas (`"groups":`) dá YAML inválido nos dois leitores e **não foi reproduzida**. Só `groups:` **repetido** (G1) é burla viva; está na tabela B e na D7.

## Valor

O guardrail que protege o `@playwright/test` de grupos do Dependabot passa a **falhar fechado no corpo do grupo**, como já falha no nome: não depende de alguém lembrar de uma forma de YAML por vez. O custo de errar, se a forma passa em branco, é o PR de atualização vermelho segurando um grupo inteiro (efeito da B-13 e do TEST-RF10-01). A recusa vale para o próximo `dependabot.yml` escrito por pessoa ou por ferramenta, e a mensagem diz a linha e o conserto.

## Proposta de desenho (para decisão do `@po`, D1)

> **Regra, em uma frase:** dentro de `groups:` do bloco npm de `/web`, **toda linha tem de ser uma das formas fechadas abaixo; qualquer outra reprova** (entra em `unrecognized`, a mesma lista do G1 e do G2, com a linha e o conserto). Mais duas regras de arquivo: o texto não pode ter CR, NEL, LS, PS, tabulação, controle nem espaço fora do ASCII; e `groups:` não se repete no bloco.

**Formas reconhecidas** (linha inteira, sem espaço no fim, **exceto** o nome, que mantém o `\s*$` de hoje; a indentação é a de hoje: nome 6, chave 8, item 10; `PAD` e `UP` definidos no fim da lista):

1. **em branco** (`^ *$`) e **comentário de linha inteira** (`^ *#.*$`, qualquer recuo). Comentário **no fim** de linha com valor não existe.
2. **nome do grupo**: o `GROUP_NAME` de hoje (`:59`), **sem mudança** (decisão da B-35). A linha de nome abre um grupo novo (zera as chaves já vistas).
3. **chave escalar**: `        dependency-type: V` com `V` = `production` ou `development`; `        applies-to: V` com `V` = `version-updates` ou `security-updates`; `V` sem aspas ou entre um par igual de aspas (valores do conjunto documentado).
4. **chave de lista aberta**: `        patterns:`, `        exclude-patterns:` ou `        update-types:` sozinha na linha; só os itens da próxima forma podem vir depois dela.
5. **item de lista** (10 espaços), só logo abaixo de uma chave de lista aberta: `          - "PAD"` ou `          - 'PAD'` em `patterns` e `exclude-patterns`; `          - UP` (com ou sem um par igual de aspas) em `update-types`.
6. **lista em fluxo de uma linha**: `        patterns: ["PAD", "PAD"]`, `        exclude-patterns: [...]` (itens entre aspas, separados por `, `, sem espaço dentro dos colchetes; `[]` vazio vale) e `        update-types: [UP, UP]`.

`PAD` = um ou mais caracteres de `[A-Za-z0-9@_./*-]` (sem barra invertida, espaço, `#`, vírgula, colchete, chave nem aspas). `UP` = `minor`, `patch` ou `major`. **Cada chave aparece uma vez por grupo.** Chave antes do primeiro nome de grupo, recuo diferente de 6/8/10, chave não listada (`group-by`, chave entre aspas, `<<`, `?`) e item fora de lista aberta **reprovam**.

**Regras de arquivo** (valem para o texto inteiro, não só para o bloco `groups:`): nenhuma linha contém CR, tabulação, outro controle C0, DEL, C1 (inclui NEL, U+0085), U+00A0, U+1680, U+2000 a U+200F, U+2028 a U+202F, U+205F a U+206F, U+3000 ou U+FEFF (`ó` e as letras acentuadas dos comentários seguem valendo); e há **no máximo uma** linha `    groups:` no bloco npm de `/web` (a segunda é a recusada).

**Protótipo medido** (`sm-b53/proto.mjs`, **não é a implementação**; só `node:*`): sobre o `dependabot.yml` real, **0 recusas**; sobre as 12 amostras de grupo válido que o G2 já tem (`:143-163`, as de `unrecognized` vazio), **0 recusas** (`g2proto.py`); sobre as 51 fontes da tabela, **B e B2 recusadas, Q recusadas, K aceitas** (51/51 conforme o rótulo). Saídas em `sm-b53/` (`mut.py base`, `mede-saida.txt`, `proto-saida.txt`).

### Alternativas

| | Como | Prós | Contras |
|---|---|---|---|
| **A. Forma única do corpo (proposta)** | acima: conjunto fechado de 6 formas, mais as duas regras de arquivo | fecha **por construção**: o que não é a forma reprova, sem enumerar burlas; é o que a B-35 fez para o nome e o que a B-51 e a B-52 tiveram de fazer depois de cada rodada do gate (decisões do `@po` "nenhuma linha é pulada"); resolve de uma vez A1 a A4 e as 18 do mesmo tipo; só `node:*`; o arquivo atual passa (0 recusas) | formas legítimas hoje aceitas (Q2, N7, CRLF) passam a reprovar, e Q1 e Q3 passam a reprovar com a mensagem certa; chave nova do Dependabot (`group-by`, hoje documentada e fora da lista) exige editar o teste; precisa de um autoteste grande (51 fontes) |
| **B. Enumerar e recusar as formas conhecidas** | regras do tipo "recusar `#` depois de valor", "recusar `\` entre aspas", "recusar aspas ou colchete que não fecha na linha", "recusar chave repetida", "recusar `\|`/`>`", "recusar `&`, `*alias`, `<<`, `!`", "recusar CR e afins" | mudança pequena em cada regra; falso alarme mínimo | **segue aberta por omissão**: cada forma nova exige outra regra e só se descobre quando alguém a escreve. Foi assim com a B-35 (a primeira rodada enumerou 6 burlas de nome e o gate achou 4 de corpo) e nesta: o gate listou 4 formas, o `@sm` achou mais 18 em uma tarde. Conseguir "fechar" exige a mesma lista fechada da A, só que escrita ao contrário. Não recomendada. |
| **C. Leitor de YAML** | importar `yaml` ou outro no teste e percorrer `updates[*].groups` | semântica certa, sem falso alarme de forma, vê escape, fluxo, âncora, mesclagem e chave repetida de graça | **Proibido pela regra 3** (`guardrails-sem-import.test.ts:14`): exige afrouxar o teste de importação, e o `yaml` é dependência de **produção** (`web/package.json:63`) num teste que não pode tocar `src/`. Escrever um parser próprio seria código grande e frágil para 0,25 d. Se a regra 3 mudar um dia, é story nova. Não recomendada. |
| **D. Forma única do item inteiro** | A, estendida a **toda** linha do item npm de `/web` (`schedule`, `open-pull-requests-limit`, `directory`, `groups`) | fecha também o nível do item (escalar aberto antes de `groups:`, chave `groups` escrita de outro jeito), que o teste hoje só pega por acaso | muito mais formas (cada chave nova do Dependabot reprova até o teste ser editado), acoplando qualquer edição do arquivo a este guardrail; **nenhuma burla de nível de item foi reproduzida além de `groups:` repetido** (que a A já fecha). Não agora; se o `@po` quiser, é decisão D2. |

**Recomendação do `@sm`: A**, com o escopo de D2 (só `groups:` do npm de `/web`) e `groups:` repetido incluído (D7). Pelo mesmo motivo que na B-51 (lição do gate): linha que "parece comentário" **não é pulada por texto**; ela só vale como comentário porque **todas as linhas anteriores do bloco** são formas fechadas que não abrem escalar de várias linhas, então um `#` no começo de linha é sempre comentário de verdade (F5 prova que o recorte antigo `withoutComments`, `:29`, não pode ser a base da conferência: ele descarta a linha **antes** de qualquer regra olhar para ela; Z1 e Z2 provam que a conferência nova não pode encerrar o bloco numa linha em branco nem num comentário de coluna 0).

### Por que as quatro lições das stories vizinhas valem aqui (cada uma reproduzida acima)

1. **Linha que parece comentário.** `withoutComments` (`:29`) descarta toda linha que começa por `#`, até a que está dentro de um escalar entre aspas (F5: o comentário falso esconde a exclusão dentro do `note: '...'`). Na A, a conferência de forma roda sobre as linhas **cruas** do bloco, e um escalar que abre numa linha não reconhecida já reprova nessa linha.
2. **Forma única em vez de enumerar.** Tabela B: 22 burlas vivas contra 4 do gate.
3. **Âncora, alias e chave de merge** (M1 a M3): **no corpo do grupo** o teste hoje já reprova M1 e M2 (lê `patterns: &p ["*"]` como lista vazia, "vale para tudo") e M3 (`dependency-type: !!str production` não é `production`), por acaso e com mensagem de captura; lê `exclude-patterns: *ex` (alias de lista, variante bruta fora da tabela) como sem exclusão, **também reprova por acaso**; `<<: *m` (merge com mapa ancorado em outro grupo, variante bruta) idem. Nenhum deles passa em verde, ou seja, não achei burla de âncora/alias/merge no corpo; entram como B2 para a recusa dizer "forma" em vez de "captura". Para o Dependabot aceitar âncora e merge em `dependabot.yml`: **não conferido**.
4. **Chave repetida**: R1 a R3 e G1 passam hoje (PyYAML lê a última). É a lição mais cara desta story.
5. **Quebras de linha exóticas e espaços Unicode**: X1 a X4 passam hoje (separam chaves repetidas); X5 (comentário com NEL e o `patterns` real depois do NEL) reprova hoje por acaso; X6 (NBSP no fim da linha) reprova hoje por acaso (YAML inválido); `CRLF` no arquivo todo **passa hoje 2/2** (medido: com a burla A1 e sem ela) e a regra de arquivo o recusa (D5).

## O que já existe e fica como está

- `GROUP_NAME` (`:59`), a regra de nome (`:72-75`), `analyze`, a regra de captura (`:95-100`), `unquoted` (`:101-103`), o G1 (`:115-132`; a asserção (i), a de recusadas, (ii), (iii), (iv) e (v), nessa ordem) e a mensagem pura (`:109-113`, só **acrescida**).
- As 18 amostras do G2 (`:143-163`) mantêm o mesmo resultado esperado (`capturing` e `unrecognized`); as 12 de `unrecognized` vazio continuam sem recusa (protótipo, `g2proto.py`).
- A regra de captura **ignora `update-types` e `applies-to`** (leitura conservadora, `:95-100`, cabeçalho `:9-12`): continua. A forma única só decide se a linha é **legível**, não o que significa.

## Critérios de Aceitação

Constantes: as de "Reprodução" (`DT`, `EX`, `GOOD`, `NAME`, `PRODG`, `sample`) e as fontes da tabela, com o texto **exato**. "`dependabot.yml` real" = o texto lido de `.github/dependabot.yml`.

1. **AC1 — vermelho primeiro (TDD).** O `@dev` escreve a tabela do AC4 a AC6 (casos novos no G2, ou um teste novo ao lado) **contra o código de hoje** e registra em "Dev Agent Record" o comando e a saída: têm de falhar **todas** as fontes dos grupos B, B2 e Q (cada uma devolve `unrecognized` sem a linha esperada, hoje vazio) e passar **todas** as do grupo K. Só então escreve a regra.
2. **AC2 — regra fechada (D1 a D7).** Dentro de `groups:` do bloco npm de `/web`, `analyze` devolve em `unrecognized` (a lista de hoje, linhas aparadas) toda linha que **não** seja uma das 6 formas de "Proposta de desenho"; chave repetida no mesmo grupo e `groups:` repetido no bloco entram com a **segunda** linha; linha com caractere da regra de arquivo entra **uma vez**, aparada **depois** de trocar cada caractere da regra por `\uXXXX` (minúsculas, 4 dígitos; `\r` vira `\u000d`), e **não** é lida pelas outras regras (a coluna "a recusa tem de trazer" das fontes X e W1 já mostra o texto assim). Nenhuma linha é descartada por texto antes da conferência (nem a que começa por `#`: ela só é comentário depois de a linha anterior ter passado como forma fechada). Função pura de texto, sem import novo.
3. **AC3 — o `dependabot.yml` atual passa, sem edição.** O G1 continua verde (2/2) sobre o arquivo real: 0 recusas, as 13 linhas de conteúdo de `:22-34` nas 7 formas do levantamento. O teste **não fixa** a contagem. `git diff --name-only` não lista nada em `.github/`.
4. **AC4 — burlas reprovam (autoteste em memória).** Para cada fonte dos grupos **B** e **B2**, `analyze(sample(fonte)).unrecognized` contém **cada** linha da última coluna da tabela (comparação aparada) e **não** contém a linha `dev:` (o grupo bom, `GOOD`, não é acusado). A1, A2, A3 e A4 do gate são as quatro primeiras do grupo B. Para as fontes do grupo B2, o `capturing` esperado **não muda** (já é o de hoje); o que muda é que `unrecognized` deixa de ser vazio, e a recusa passa a vir **pela forma**.
5. **AC5 — controles verdes (autoteste em memória).** Para cada fonte do grupo **K** e para o `dependabot.yml` real, `unrecognized` é `[]`. K4 mantém `capturing == ['dev-all']` (a forma é aceita e a captura é detectada).
6. **AC6 — o custo está fixado (grupo Q).** Para cada fonte do grupo **Q**, `unrecognized` contém a linha da tabela. É o custo aceito da forma única (D4, D5, D6); o teste existe para que afrouxar a regra no futuro seja decisão escrita.
7. **AC7 — mensagem útil.** `unrecognizedShapeMessage(linhas)` (`:109-113`) continua trazendo `.github/dependabot.yml`, `forma de grupo não reconhecida`, **cada linha entre aspas** e `Conserto`, e passa a dizer, em um parágrafo, **as formas aceitas** (o nome, `dependency-type: production|development`, `applies-to: version-updates|security-updates`, as três chaves de lista abertas com itens `- "<padrão>"` de 10 espaços ou em uma linha `["<padrão>", ...]`, cada padrão entre aspas e só com letras, dígitos, `@ _ . / * -`), **o que não vale** (espaço no fim da linha, comentário no fim da linha, escalar de várias linhas, `\`, `|`, `>`, `&`, `*nome`, `!`, `<<`, chave repetida, `groups:` repetido) e **a regra do arquivo** (sem CR, tabulação nem espaço ou quebra de linha fora do ASCII). O G2 confere as peças (`:170-173`) **e** estas: `"dependency-type"`, `"patterns"`, `"comentário no fim"`, `"chave repetida"`, `"CR"`. A mensagem **não** ganha PII nem caminho de storage (só texto do `dependabot.yml`).
8. **AC8 — A1 a A4 morrem no G1 com a linha e o conserto (prova em cópia do yml, `@qa`).** Com o texto de cada uma acrescentado ao fim do bloco de `/web` da **cópia** do `dependabot.yml` (como na "Reprodução"), `node --test tests/unit/guardrails/dependabot.test.ts` sai com 1 falha no G1, na asserção de `unrecognized` (`:118`), com a mensagem do AC7 trazendo a linha da última coluna da tabela; o arquivo da árvore **nunca** é alterado (`git status` limpo no fim).
9. **AC9 — nada existente afrouxado.** As 18 amostras do G2 e as 6 asserções do G1 ficam com o mesmo conteúdo; o `@dev` registra antes e depois: testes executados no arquivo (hoje 2), chamadas `test(` (hoje 2) e `assert.` (hoje 8); os números depois só crescem. Nenhum teste removido, pulado (`skip`, `todo`) nem enfraquecido. As asserções (iv) e (v) do G1 não saem do lugar, mesmo que (v) deixe de ser alcançável pela exclusão sem aspas (M9, ver AC10): fica como segunda barreira.
10. **AC10 — mutações anteriores continuam mortas.** M1 a M12 da `REL-FIX-010` e N1 a N10 da `REL-FIX-017` (tabelas em `docs/stories/REL-FIX-017.groups-of-recusa-forma-de-grupo-nao-reconhecida-no-dependabot.md:94-131` e no gate `REL-FIX-017-*.yml`, `mutations:`) continuam mortas, **cada uma onde estava prevista**, com a única exceção de **M9** (tirar as aspas do item `- @playwright/test`): como o item sem aspas passa a ser forma não reconhecida, M9 passa a morrer na asserção de `unrecognized` do G1 (`:118`) **antes** de (v); o `@qa` registra onde morreu. N11 (tirar a asserção do G1) segue viva na suíte, como no gate da `REL-FIX-017` (INFO-RF17-03), e coberta pelo AC8.
11. **AC11 — comentário de limites (só comentário).** O cabeçalho (`:5-13`) ganha o que o G1 agora lê (as 6 formas, as duas regras de arquivo), o que **não** lê (nenhuma forma fora das 6 é interpretada; `update-types` e `applies-to` não entram na regra de captura; os outros dois blocos npm não são lidos; caixa do nome do pacote não é conferida) e o resíduo declarado (nível do item, D2), na linguagem dos itens anteriores. A frase "Leitura por regex, sem parser de YAML" fica.
12. **AC12 — guardrails sem import.** `guardrails-sem-import.test.ts` segue verde (3/3), os imports de `dependabot.test.ts` não mudam (`node:assert/strict`, `node:fs`, `node:path`, `node:test`), o cabeçalho de "não executa código" fica na primeira linha.
13. **AC13 — gate de saída.** Em `web/`: `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/guardrails/dependabot.test.ts` verde. Da raiz: `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK." (o arquivo não conta para a cobertura, cabeçalho `:1-2`).
14. **AC14 — escopo do diff.** `git diff --name-only` contra a base lista só `web/tests/unit/guardrails/dependabot.test.ts`, esta story e o gate do `@qa`. Nada em `.github/`, `web/src/`, `supabase/`, `docs/plano-conclusao-2026-12.md`, `docs/STATUS.md`, `.aiox-core/`.
15. **AC15 — CI e fecho.** CI do PR verde nos checks obrigatórios (`REQUIRED_CHECKS`, `ci-workflows.test.ts`). O orquestrador registra no Change Log o run do PR e o do `main`, anota no gate da `REL-FIX-017` o fechamento do TEST-RF17-01 e atualiza a linha B-53 do plano ("Texto proposto para o plano").

## Mutações e provas obrigatórias

Duas camadas, como nas stories vizinhas: (1) **teste permanente em memória** (`@dev`): a tabela de fontes (AC4 a AC6) e a mensagem (AC7); (2) **mutação em cópia de trabalho** (`@qa`): uma por vez, **desfeita** com `git checkout -- web/tests/unit/guardrails/dependabot.test.ts` (e, nas de cópia do yml, `git checkout -- .github/dependabot.yml`), `git status` limpo no fim, nunca commitada.

**A. Em cópia do `dependabot.yml` (o `@qa`):** A1, A2, A3 e A4, uma por vez, no fim do bloco de `/web`, como na "Reprodução": têm de derrubar o G1 com a mensagem do AC7 (AC8); R1 e G1 (chave repetida, `groups:` repetido) idem; K1 (arquivo sem acréscimo) 2/2. Também `CRLF` no arquivo todo: reprova com a regra de arquivo.

**B. Mutantes do detector** (o `@dev` e o `@qa`, um por vez; cada um tem de derrubar pelo menos um teste). Ensaiados pelo `@sm` num **protótipo** da regra (`sm-b53/mut2.py`), não na implementação: a coluna "morto por" é do protótipo; se a implementação do `@dev` usar outra estrutura, o `@dev` reforça o teste, não rebaixa a tabela, e registra.

| Id | Mutante | Morto por (protótipo) |
|---|---|---|
| Y1 | forma do valor escalar sem a âncora `$` (aceita texto depois do valor) | Q1, X3 |
| Y1b | idem, só no ramo `dependency-type` | Q1 |
| Y2 | lista em fluxo de `patterns` sem `$` | A1, A4, X1, X2, X4, X6, Z1, Z2 |
| Y3 | item de lista sem `$` | A2, Q3 |
| Y4 | charset do padrão aceita a barra invertida | F2, F3 |
| Y5 | chave repetida no mesmo grupo aceita | R1, R2, R3, F6, N5 |
| Y6 | o conjunto de chaves vistas não zera a cada nome de grupo | A1, A2, A3, F1 a F5 e outras (qualquer fonte que tenha `GOOD` e um segundo grupo) |
| Y7 | item aceito sem chave de lista aberta | F7, F8, N2 |
| Y8 | a chave de lista aberta não fecha numa chave nova | N2, N5 |
| Y9 | regra de caracteres do arquivo desligada | X1 a X6, W1 |
| Y10 | regra de caracteres só para CR | X2 a X6, W1 |
| Y11 | regra de caracteres só depois da linha `groups:` | W1 |
| Y12 | `groups:` repetido aceito | G1 |
| Y13 | comentário na coluna 0 encerra o bloco (a ordem das duas regras) | Z2, F5 |
| Y14 | linha em branco encerra o bloco ou é recusada | Z1 |
| Y15 | `applies-to` fora das chaves aceitas | K7 |
| Y16 | aspas simples fora do item | K6 |
| Y17 | `update-types` em fluxo fora | K3 |
| Y18 | `[]` vazio fora | K4 |
| Y19 | chave antes do primeiro nome de grupo aceita | N1 |
| Y20 | recuo diferente de 6, 8 e 10 aceito | N3, N3b |
| Y21 | qualquer chave desconhecida aceita | A1, A3, A4, F1, F2, F4 a F6 e N4 |
| Y22 | item de `update-types` livre | N6 |
| Y23 | valor de `dependency-type` livre | M3, K7, Q1, N8, N9 |
| Y24 | aspas desencontradas aceitas (sem `\1`) | K7, N9 |
| Y25 | chave entre aspas aceita | N10 |
| Y26 | a recusa não registra a linha (`bad` vazio) | A1 a A4, F1 a F4 e todas as demais de B |
| Y27 | mensagem sem a linha, sem `Conserto`, sem a frase "comentário no fim" ou sem "chave repetida" | AC7 (G2, conferência da função pura) |
| Y28 | a conferência de forma roda sobre o texto **depois** de `withoutComments` (`:29`), não sobre as linhas cruas | F5 (o `#` falso dentro do escalar some antes da regra) |
| Y29 | a recusa só olha o grupo depois de já ter lido um grupo (descarta se for a primeira linha) | N1 |

Y1 a Y26 foram **executados** no protótipo (todos mortos pelas fontes indicadas; Y10 e Y11 usam a regra de caracteres como os mutantes dela); Y27 a Y29 não foram executados (dependem da estrutura do `@dev`) e entram como lista para o `@qa`. Se algum não morrer, o `@dev` reforça o teste, não rebaixa a tabela.

## Tarefas

- [ ] 1. `@po` valida a story e decide D1 a D9.
- [ ] 2. `@dev` (TDD, AC1): registrar as contagens de antes (AC9); escrever as constantes, a tabela de fontes e os casos do AC4 a AC7 contra o código de hoje; rodar e registrar o vermelho, **sem tocar `.github/`**.
- [ ] 3. `@dev`: implementar a regra do AC2 em `groupsOf`/`analyze` (mesmo canal `unrecognized`), a mensagem do AC7 e as regras de arquivo; conferir o arquivo real (AC3).
- [ ] 4. `@dev`: comentário de limites (AC11); comandos do AC13; `git diff --name-only` (AC14); contagens de depois (AC9); File List e Dev Agent Record.
- [ ] 5. `@qa`: camada A (cópia do yml, AC8), mutantes Y1 a Y29, M1 a M12 e N1 a N10 (AC10); gate em `docs/qa/gates/REL-FIX-029-*.yml`.
- [ ] 6. Orquestrador: PR, CI, fecho no gate da `REL-FIX-017` e no plano (AC15).

## Riscos

- **RISK-B53-01, falso alarme por forma legítima.** Q2 (`[ "@playwright/test" ]` com espaço dentro dos colchetes) e N7 (item sem aspas) **passam hoje** e passam a reprovar; Q1 e Q3 (comentário no fim) já reprovam hoje, com mensagem de captura, e passam a reprovar com a de forma. Hoje o arquivo tem 0 dessas. Aceito: falha alto, a mensagem manda reescrever (comentário em linha própria, item entre aspas). É a decisão D4 e D6.
- **RISK-B53-02, CRLF local.** O repositório força LF (`.gitattributes:2`), então checkout, CI e `git` entregam LF. Um editor que grave CR no arquivo e rode o teste **local** reprova com a regra de arquivo (hoje o CRLF passa, medido: 2/2). Conserto de um comando; D5 propõe recusar em vez de normalizar.
- **RISK-B53-03, chave nova legítima do Dependabot.** `group-by` (documentada) e qualquer chave futura de `groups` reprovam até o teste ganhar a forma. Falha alto; conserto é acrescentar a forma e a amostra (D3). Hoje 0 usos.
- **RISK-B53-04, o que o Dependabot lê.** O oráculo é a documentação e dois leitores de YAML (PyYAML e `yaml` 2.9.0), que **divergem** em A3, nas chaves repetidas e nas quebras exóticas. Não conferi como o Dependabot (Ruby) resolve. A regra reprova **todas** as formas dessa região, então não depende da resposta; o risco é só reprovar o que o Dependabot aceitaria, que é o lado seguro.
- **RISK-B53-05, resíduo de nível de item.** Só `groups:` repetido foi fechado; forma de `groups:` que o teste não acha (`groups: # c`, hoje reprova em (ii)), escalar aberto antes de `groups:` (hoje reprova por acaso) e `directory`/`package-ecosystem` repetidos (hoje reprovam por acaso) ficam **sem regra própria**. Nenhuma burla viva reproduzida. Se o `@po` quiser fechar por construção, é D2 (alternativa D).
- **RISK-B53-06, a ordem das asserções do G1.** A de `unrecognized` (`:118`) vem **antes** de (ii) a (v), de propósito (variante V-N12 da `REL-FIX-017`). Não mudar a ordem.
- **RISK-B53-07, caixa do padrão.** `"@Playwright/*"` passa (o teste compara com caixa, `:31-32`) e não é forma de YAML; como o Dependabot compara nomes **não foi conferido** (A13 do gate). Fora desta story.
- **RISK-B53-08, conflito de arquivo.** Nenhum com a B-51 (`REL-FIX-025`) nem com a B-52 (`REL-FIX-026`): elas mexem em `ci-workflows.test.ts`; esta, em `dependabot.test.ts`.

## Fora de escopo

- Mudar `.github/dependabot.yml`, qualquer workflow, `.github/rulesets/main.json` ou permissões.
- Ler YAML de verdade (alternativa C): exigiria mudar a regra 3 e o teste de importação.
- Forma única do item inteiro (alternativa D) e dos outros dois blocos npm: D2.
- A regra de captura (`update-types`, `applies-to`, caixa do nome do pacote).
- O resíduo da B-13 (PR individual do `@playwright/test` na próxima atualização real do Dependabot): segue na linha B-13.
- Reabrir a regra do nome do grupo (B-35) ou o `GROUP_NAME` (`:59`).
- Qualquer outro arquivo de guardrail; ajuda compartilhada entre guardrails (cada um é autônomo, regra 3).

## Não conferido

- **O que o Dependabot aceita ou recusa** em `dependabot.yml`: a documentação oficial (`https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference`, lida em 2026-12-07) lista as chaves de `groups` (`applies-to`, `dependency-type`, `exclude-patterns`, `group-by`, `patterns`, `update-types`), diz que `*` é curinga, que um padrão de exclusão vence o de inclusão, que a dependência entra no **primeiro** grupo que casa, e que o nome do grupo "must start and end with a letter" e aceita letras, `|`, `_` e `-`. **Não diz nada** sobre âncora, alias, chave de merge, chave repetida, quebras de linha fora do `\n`, escapes em aspas duplas, comentário no fim da linha nem o que acontece com `exclude-patterns` escrito como texto (F7, F8). Não afirmo nada disso sem fonte.
- **Como o Dependabot compara nomes** (caixa) e se `dependency-type` aceita aspas ou maiúsculas.
- **A ordem de grupos:** o teste trata qualquer grupo que capture como problema, independentemente de ordem.
- **A execução real do Dependabot** (resíduo B-13, linha do plano).
- **Que A3 e as burlas de chave repetida valham para o leitor do Dependabot:** são YAML válido só para o PyYAML (YAML 1.1); o `yaml` 2.9.0 (YAML 1.2) as recusa.
- **`npm test` completo, `lint` e `typecheck`** (o `@sm` não implementa; nenhum código foi alterado).
- **O protótipo** (`sm-b53/proto.mjs`) é medição do `@sm`, não a implementação: a forma exata das regex é do `@dev`.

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

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1 — Abordagem.** *Proposta:* **A** (forma única do corpo, falha fechada, só `node:*`). Alternativas B (enumerar), C (leitor de YAML, proibido pela regra 3) e D (item inteiro) com prós e contras em "Alternativas". *Motivo:* B reabre a lacuna que originou a B-35 e esta story; C exige afrouxar o teste de importação.
- **D2 — Escopo.** *Proposta:* **só as linhas de `groups:` do bloco npm de `/web`** (o que o teste lê), mais `groups:` repetido (D7). Os outros dois blocos npm e o nível do item ficam fora; resíduo declarado (RISK-B53-05). *Alternativa:* D (item inteiro) ou aplicar a todos os blocos npm. *Motivo:* nenhuma burla de nível de item foi reproduzida além de `groups:` repetido; D acopla qualquer edição do arquivo a este teste.
- **D3 — Chaves aceitas.** *Proposta:* as cinco que o teste lê ou já tratou: `dependency-type`, `applies-to`, `patterns`, `exclude-patterns`, `update-types`. `group-by` (documentada, fora do uso) **reprova** até haver uso (N4). *Alternativa:* aceitar `group-by: dependency-name` como escalar. *Motivo:* chave não lida pela regra de captura é superfície sem prova; hoje 0 usos.
- **D4 — Comentário.** *Proposta:* só de **linha inteira**; **no fim da linha reprova** (A1, A2 são o comentário comum, e o custo é Q1 e Q3). *Alternativa:* aceitar ` #...` depois do valor e ler a linha sem ele (mais regex; reabre a classe das quebras exóticas e dos `#` dentro de aspas). *Motivo:* forma única; a mensagem diz "ponha o comentário em linha própria".
- **D5 — Caracteres e CRLF.** *Proposta:* **recusar** CR (inclusive CRLF), tabulação, controles, NEL, LS, PS e espaços fora do ASCII no arquivo todo (X1 a X6, W1). *Alternativa:* normalizar `\r\n` para `\n` e recusar só CR solto e o resto. *Motivo:* o repositório força LF (`.gitattributes:2`); aceitar CRLF é aceitar uma forma que ninguém usa e que hoje passa sem querer.
- **D6 — Itens e valores.** *Proposta:* padrões **só entre aspas** (par igual), `[A-Za-z0-9@_./*-]`, sem barra invertida; fluxo `["a", "b"]` sem espaço interno; `update-types` só `minor|patch|major`; `dependency-type` só `production|development`. *Alternativa:* aceitar item sem aspas quando não começa por `@` ou `*`. *Motivo:* o teste já exige aspas no item do pacote (`unquoted`, `:101-103`); uma só forma de item; custo Q2 e N7.
- **D7 — `groups:` repetido.** *Proposta:* **incluir** nesta story (G1: uma linha de regra; burla viva, PyYAML lê a última). *Alternativa:* linha nova do plano. *Motivo:* é a mesma lição (chave repetida) e custa menos que a linha nova.
- **D8 — Canal da recusa.** *Proposta:* **reaproveitar** `unrecognized` e `unrecognizedShapeMessage` (um canal, uma mensagem, o G1 não muda). *Alternativa:* campo novo `bodyProblems` com mensagem própria. *Motivo:* o G1 e o G2 já cobrem o canal; um segundo campo duplica asserções e a ordem V-N12.
- **D9 — Estimativa e M9.** *Proposta:* manter **0,25 d** do plano (palpite, não medido) e aceitar que M9 passe a morrer na asserção de `unrecognized` em vez de (v) (AC10). *Alternativa:* subir para 0,3 d se o `@po` quiser o conjunto Q e K completos como casos separados no G2. *Motivo:* a regra é uma função de texto e uma tabela já escrita.

## Texto proposto para o plano

Para o orquestrador aplicar em `docs/plano-conclusao-2026-12.md` (Sprint B, linha 113). Esta story não edita o plano.

**Ajuste imediato da linha B-53** (a frase "O número B-50 está reservado para a linha que entra com o PR da B-23" é antiga: `B-50` hoje é a linha da planilha pública, `:110`; e A3 só é YAML válido para o PyYAML):

| B-53 | Guardrail do `dependabot.yml`, corpo do grupo (`web/tests/unit/guardrails/dependabot.test.ts`), achado TEST-RF17-01 (low) do gate da `REL-FIX-017`: formas de YAML válido no **corpo** do grupo (linhas de 8 e 10 espaços) passam 2/2 com um grupo que captura `@playwright/test`: comentário no fim da linha de `patterns` (`patterns: ["*"] # todos`, A1), comentário no fim de um item (`- "*" # todos`, A2), corpo do grupo em fluxo de várias linhas (A4) e escalar entre aspas em várias linhas (A3, esta só para o PyYAML; o `yaml` 2.9.0 recusa). **Por execução, em `5d72932`: mais 18 formas do mesmo tipo passam** (patterns em fluxo de 2 linhas, curinga com escape `\x2a`, exclusão só dentro de escalar, `exclude-patterns: \|`, chave repetida, `groups:` repetido, chave repetida separada por CR/NEL/LS/PS, linha em branco e comentário de coluna 0 antes do grupo ruim). Hoje o arquivo real não tem nenhuma. **Story `REL-FIX-029` (Draft):** forma única do corpo do grupo (6 formas fechadas, mais "sem CR nem espaço exótico" e `groups:` uma vez só), falha fechada com a linha e o conserto | `@sm` `@po` `@dev` `@qa` | B-35 | 0,25 d | A1 a A4 morrem no G1 com mensagem que diz a linha e o conserto e entram como amostras do G2, com as outras 18; M1 a M12 e N1 a N10 continuam mortas (M9 pode morrer na asserção nova); o `dependabot.yml` atual continua 2/2 sem edição; lint, typecheck e test verdes |

**Versão "Concluída"** (o orquestrador troca os campos entre colchetes pelos reais): `| B-53 | **Concluída em [data]** (story REL-FIX-029 Done, GO [nota]; mesclada pelo PR #[n], [sha]; CI do PR, run [id] (pull_request, cabeça [sha], tentativa 1): [n] jobs success e [n] skipped; "Quality Gates" com o piso de cobertura "OK"; gate do @qa [PASS]). Guardrail do dependabot.yml (dependabot.test.ts, groupsOf), achado TEST-RF17-01: o corpo do grupo passa a aceitar só 6 formas fechadas ...; as 22 burlas do grupo B morrem no G1 com a linha e o conserto e entram como amostras do G2; M1 a M12 e N1 a N10 mortas; dependabot.yml sem diff, 2/2. Sem efeito em produção. | @dev, @qa | REL-FIX-017 mesclada | 0,25 d | ... |`

**Linha nova proposta, só se o `@po` decidir D2 = "não agora"** (número a atribuir pelo orquestrador, depois da B-70): `| B-xx | Guardrail do dependabot.yml, nível do item npm de /web (alternativa D da REL-FIX-029): forma única de toda linha do item (schedule, open-pull-requests-limit, directory, groups), para fechar por construção o escalar aberto antes de groups: e a chave groups escrita de outra forma. Nenhuma burla viva reproduzida além de groups: repetido (que a REL-FIX-029 fecha); abrir só se o @po quiser o fechamento por construção | @sm @po @dev @qa | REL-FIX-029 | 0,25 d | toda linha do item npm de /web é uma forma fechada; o arquivo atual passa sem edição |`

## Registro do `@sm`

- Rascunho de River (`@sm`) em 2026-12-07, a partir de `docs/plano-conclusao-2026-12.md:113`, de `dependabot.test.ts:1-174` (todo), de `.github/dependabot.yml:1-60`, de `guardrails-sem-import.test.ts:14`, do gate da `REL-FIX-017` (`:149-167`, `:207-227`, `mutations:`), da story `REL-FIX-017` (`:94-131`, `:143-151`), da story `REL-FIX-025` (formato e decisões do `@po`, inclusive a iteração 2) e da story `REL-FIX-026` (lida no worktree `local/b52`, que ainda não está no `main`: decisões D1 a D8 e a iteração 2). A documentação do Dependabot foi lida em `docs.github.com` (host liberado).
- Reproduzi por execução, numa **cópia** da árvore em `5d72932`, 51 fontes (22 burlas B, 15 B2, 5 Q, 9 K) e, antes delas, 57 variantes brutas (`variantes.py`); todas as variantes que o teste aceita foram conferidas pelos dois leitores de YAML. A árvore do worktree ficou limpa; `cmp` do `dependabot.yml` da cópia com `git show HEAD:...` igual depois de cada rodada. Scripts e saídas em `/tmp/claude-0/s/414586641564/scratchpad/sm-b53/` (`variantes.py`, `roda.py`, `roda2.py`, `fontes.mjs`, `mede.mjs`, `oraculo.py`, `oraculo.mjs`, `proto.mjs`, `mut.py`, `mut2.py`, `run1.txt`, `roda2-saida.txt`, `mede-saida.txt`, `mut2-saida.txt`).
- `[AUTO-DECISION]` Reconstruí A3 e A4 do gate (o gate dá o texto de A1 e A2 e descreve A3 e A4) → fontes da tabela B, marcadas como reconstrução (reason: não inventar o texto do gate).
- `[AUTO-DECISION]` Propus a **forma única** (A) com escopo `groups:` do `/web` e incluí `groups:` repetido (D7) → o `@po` decide (reason: a missão pediu proposta; a lição das stories vizinhas é "forma única mais simples e mais segura que enumerar burlas").
- `[AUTO-DECISION]` Recusar CR e espaços exóticos no **arquivo inteiro** (D5) → ultrapassa o "corpo do grupo" literal do plano (reason: X5 e W1 mostram que um caractere de quebra fora do `\n` num comentário esconde uma linha real, e a regra é de uma linha).
- `[AUTO-DECISION]` Estimativa 0,25 d, a do plano (D9) → palpite, não medido.
- **Divergências entre a linha B-53 do plano e o código** (conferido em `5d72932`): (1) o plano diz que A1 a A4 são "YAML válido"; **A3 só é válida para o PyYAML** (o `yaml` 2.9.0 recusa com `MISSING_CHAR`); A1, A2 e A4 são válidas nos dois; (2) o plano diz "quatro formas" e **há mais 18** do mesmo tipo passando 2/2 hoje (tabela B), entre elas `groups:` repetido e chave repetida, que o plano não menciona; (3) a frase "O número B-50 está reservado para a linha que entra com o PR da B-23" está desatualizada: `B-50` é hoje a linha da planilha pública (`:110`); (4) o plano diz "M1 a M12 e N1 a N10 continuam mortas" sem exceção: **M9** (tirar as aspas do item) passa a morrer na asserção de `unrecognized` em vez de (v) (AC10); (5) o gate recomenda recusar só "linha de 8 espaços que não seja `chave: valor` simples ou `chave:` sozinha" e "texto depois do `]`"; a proposta é **mais estreita e mais simples de provar** (conjunto fechado de formas, não "o que não for X"); (6) "Hoje o arquivo não tem nenhuma dessas formas" **confere** (levantamento).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Rascunho a partir do item B-53 e do achado TEST-RF17-01, com 51 fontes executadas em cópia da árvore (A1 a A4 passam 2/2 hoje, e mais 18 formas do mesmo tipo), levantamento do arquivo real (13 linhas, 7 formas), protótipo da forma única (0 recusas no arquivo real e nas 12 amostras válidas do G2; 51/51 como rotulado; 27 mutantes executados (Y1 a Y26 e Y1b), todos mortos), alternativas A a D e decisões D1 a D9 para o `@po` | River (`@sm`) |
