# REL-FIX-017 — O guardrail do `dependabot.yml` recusa a forma de grupo que não reconhece, em vez de juntá-la ao grupo anterior (TEST-RF10-01)

**Status:** Done (2026-12-06; mesclada pelo PR #75, merge `cf57a70`; gate do `@qa` PASS; CI do PR: run `47707365615` (`pull_request`, cabeça `a162d24`, tentativa 1): 12 jobs success e 1 skipped; "Quality Gates" com 1174 testes, `src/lib/**` 94.06%, 93.30% e 93.97% contra o piso 93/92/92 e `src/app/api/**` 91.86%, 86.40% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 178 passed e 4 skipped; "E2E Smoke" `chromium-tablet-smoke` e `webkit-smoke` 3 passed cada; "E2E Smoke (firefox-smoke)" 2 passed e 1 flaky (teste das duas abas da planilha pública, que o PR não toca: sexta ocorrência da B-26; mesclado pela regra do dono; artefato `playwright-smoke-firefox-smoke-1`).)
**Tipo:** endurecimento de guardrail de teste (SDC) · **Data:** 2026-12-06 · **Validação:** GO 9/10 (`@po`, 2026-12-06; decisões D1 a D7 em "Validação do `@po`")
**Origem:** item **B-35** de `docs/plano-conclusao-2026-12.md:95` (achado TEST-RF10-01, low, do gate `docs/qa/gates/REL-FIX-010-imagem-do-playwright-no-ci-acompanha-o-pacote.yml`; aceito pelo `@po` na `REL-FIX-010`). Critério do plano: "As burlas X10, X11, X12 e X22 do gate da `REL-FIX-010` morrem no G1 com mensagem que diz o grupo e o conserto, e entram como amostras no G2; as mutações M1 a M12 continuam mortas; o `dependabot.yml` atual continua 2/2; lint, typecheck e test verdes".
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,25 dia (plano). Só `web/tests/unit/guardrails/dependabot.test.ts` muda. Sem banco, sem migration, sem tela, sem código de produção, **sem mudança em `.github/dependabot.yml`**.

## Problema

O guardrail da `REL-FIX-010` (`web/tests/unit/guardrails/dependabot.test.ts`) prova, por leitura de texto, que nenhum grupo do bloco `npm` de `/web` captura `@playwright/test` (o PR do pacote reprova o guardrail da imagem do CI, `ci-workflows.test.ts` (b)/(b2), e seguraria o grupo). Ele lê o YAML por regex, sem parser. O ponto fraco está em `groupsOf` (`dependabot.test.ts:58-79`):

- `:66` só reconhece o nome de um grupo na forma `^ {6}([\w.-]+):\s*$` (6 espaços, letras, dígitos, `_`, `.`, `-`, nada depois dos dois-pontos);
- `:67-68` trata **qualquer outra linha** que passe do `break` de `:65` (começa com 5 espaços ou mais) como corpo do grupo anterior (`raw.at(-1)?.body.push(line)`), ou a **descarta**, sem aviso, se ainda não há grupo.

Resultado, já confirmado pelo `@qa` da `REL-FIX-010` por oráculo (PyYAML mais a regra da documentação do Dependabot) e **reproduzido por execução nesta rodada** (ver "Reprodução"): um grupo novo que capture o pacote passa no G1 se o nome vem entre aspas (X10, `"dev-all":`), se tem `|` (X22, `dev|all:`, aceito pela documentação: "letters, pipes `|`, underscores `_`, or hyphens `-`"), se o grupo é escrito em forma de fluxo (X12, `dev-all: {dependency-type: development}`) ou se um desses vem antes do `development-minor-patch` (X11, o primeiro grupo que casa é o que vale). O "falha fechada" de `groupsOf` vale só para a leitura vazia (G1 (ii)), não para estas formas. O `dependabot.yml` de hoje não tem nenhuma delas: é **risco de regressão**, não defeito atual.

## Valor

Quem acrescentar um grupo ao Dependabot de `/web` num estilo de YAML que o leitor não conhece passa a ver o G1 falhar com a linha exata e o conserto, em vez de um verde falso que só se descobre quando o PR agrupado do `@playwright/test` reprovar o CI da imagem.

## Reprodução (por execução, 2026-12-06, worktree em `6d059a8`, Node 22.23.5)

Método: uma cópia alterada de `.github/dependabot.yml` por vez (script `sm-b35/run.py`), rodando de `web/` `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/guardrails/dependabot.test.ts`; "passa 2/2" significa **burla viva**; arquivo restaurado por `git checkout -- .github/dependabot.yml` e `git status` vazio no fim. Saídas em `/tmp/claude-0/s/414586641564/scratchpad/sm-b35/reproducao-saida.txt` (testes) e `/tmp/claude-0/s/414586641564/scratchpad/sm-b35/oraculo-saida.txt` (PyYAML 6.0.3 mais a regra da documentação: quais grupos capturam o pacote). Linha de base, sem alteração: 2 pass, 0 fail.

| Id | Variante do `dependabot.yml` (grupo com `dependency-type: development` e `patterns: ["*"]`, sem exclusão) | Teste | Oráculo |
|---|---|---|---|
| X10 | nome `"dev-all":` no fim do bloco `/web` | **2/2, burla viva** | captura `dev-all` |
| X11 | `"dev-first":` antes de `development-minor-patch` | **2/2, burla viva** | captura `dev-first` (é o primeiro que casa) |
| X11b | `dev\|first:` antes de `development-minor-patch` | **2/2, burla viva** | captura |
| X12 | `dev-all: {dependency-type: development}` no fim | **2/2, burla viva** | captura `dev-all` |
| X12b | o mesmo em fluxo, antes de `development-minor-patch` | **2/2, burla viva** | captura |
| X22 | nome `dev\|all:` no fim | **2/2, burla viva** | captura `dev\|all` |
| CTRL | `dev-all:` sem aspas, no fim (forma que o leitor conhece) | 1 fail (G1), morta | captura |

As quatro burlas do plano estão vivas hoje. O controle morre, o que mostra que o ensaio mede o que diz medir.

### Outras formas que escapam do `groupsOf` (levantamento do `@sm`)

Mesmo método; "YAML inválido" e "captura" vêm do oráculo. Só entram em escopo as formas que o item define (linha de 6 espaços que não é nome reconhecido); o resto é registrado e deixado fora.

| Id | Forma | Teste hoje | Oráculo | Tratamento proposto |
|---|---|---|---|---|
| E1 | nome com aspas simples `'dev-all':` | **viva** | captura | **dentro**: aceitar como nome (D1) |
| E2 | espaço antes dos dois-pontos `dev-all :` | **viva** | captura | **dentro**: recusada pela regra (linha de 6 espaços sem forma reconhecida) |
| E3 | comentário no fim da linha do nome `dev-all: # c` | **viva** | captura | **dentro**: recusada pela regra |
| E11 | âncora no nome `dev-all: &a` | **viva** | captura | **dentro**: recusada pela regra |
| E15 | grupo em fluxo com chave entre aspas `"dev-all": {…}` | **viva** | captura | **dentro**: recusada pela regra |
| E16 | chave complexa `? dev-all` / `: {…}` | **viva** | captura | **dentro**: recusada pela regra |
| E4, E5, E6 | nome `dev+all`, `"dev all"`, `dev-ação` | **viva** | captura no parser; identificador inválido pela documentação, o Dependabot recusa a configuração | **dentro, de graça**: a regra recusa (fora do conjunto de caracteres); sem requisito novo |
| E8 | nome com 6 espaços, chaves com 10 | morta (G1 (iv)) | captura | já morta, por acaso (`dependency-type` não é lido); não muda |
| E12 | grupo novo com `<<: *prod` (merge) e `dependency-type: development` | morta (G1 (iv)) | captura | já morta |
| E13, E14, E17 | `groups: # c`, `groups:` em fluxo inteiro, `directories:` no lugar de `directory` | morta (G1 (i)/(ii), "grupos lidos: []", falha fechada) | não captura (falso vermelho, INFO-RF10-03) | fora: já falha fechada |
| E18 | segundo bloco `npm` `/web` com `groups` sem exclusão | morta (G1 (i)) | captura | já morta |
| E19 | segundo bloco `npm` com outro `directory` (`/web-alt`) | passa | não captura | correto: outro diretório não é o bloco do `@playwright/test` de `/web` |
| E20 | arquivo em CRLF | passa | não captura | correto, sem ação |
| E21 | comentário de 6 espaços antes do grupo | morta (G1 (iv)) | captura (o grupo é lido) | correto: comentários são descartados antes (`withoutComments`) |
| E7, E9, E10 | nome com 7 espaços, tabulação, 5 espaços | **viva** | **YAML inválido** (PyYAML) | fora (D2): o Dependabot e o check "Dependabot config file validation" do CI recusam o arquivo |
| X8 e variantes | chave duplicada | viva (já no gate: INFO-RF10-02) | exótica | fora, como no gate |

Não conferido: o comportamento real do Dependabot para nome inválido (E4 a E6) e para chave duplicada; só pela documentação e pelo PyYAML, como no gate da `REL-FIX-010`.

## O que já existe (conferido por leitura, `6d059a8`)

- `dependabot.test.ts:58-79` `groupsOf` (acima); `:82-98` `analyze` devolve `{ webItems, groups, capturing, unquoted, multiEcosystem }`; `:100-116` G1 (asserções (i) a (v), mensagens começam por `.github/dependabot.yml:` e trazem `FIX`, `:21-24`); `:118-137` G2, seis amostras em memória (`sample(groups)` monta um YAML mínimo; `cases: [rótulo, texto, esperado][]`, comparação por `assert.deepEqual(analyze(text).capturing, expected)`).
- O teste só importa `node:*` (cabeçalho exigido por `guardrails-sem-import.test.ts`); continua assim.
- `.github/dependabot.yml`: no bloco `npm` de `/web` há `production-minor-patch` e `development-minor-patch`, ambos com nome em 6 espaços, sem aspas, sem `|`; `exclude-patterns: - "@playwright/test"` no segundo. Nenhuma linha de 6 espaços do arquivo atual é uma forma não reconhecida, então a regra nova **não pode** mudar o resultado do G1 de hoje (AC7).
- Recomendação literal do gate (`TEST-RF10-01`): "Uma forma é `^ {6}(["']?)([A-Za-z|_-]+)\1:\s*$`, com falha que diga 'forma de grupo não reconhecida'. Acrescentar ao G2 amostras de X10, X12 e X22 e ver as quatro morrerem". Ensaio do `@sm` da regex sobre linhas soltas (`sm-b35/regex-proposta.txt`): aceita `"dev-all":`, `'dev-all':`, `dev|all:`, `dev-all:`; recusa `dev-all :`, `dev-all: # c`, `dev-all: &a`, `? dev-all`, `dev-all: {…}` e aspas desencontradas (`"dev-all':`). Como `[A-Za-z|_-]` do gate recusaria `dev.all` e dígitos, que o leitor atual aceita, a story pede o conjunto atual mais `|`: `[\w.|-]` (D3).

## Comportamento esperado

1. Toda linha do bloco `groups:` de `/web` com exatamente 6 espaços de recuo e conteúdo (`^ {6}\S`) tem de ser **nome de grupo reconhecido**: `nome:` sem nada depois dos dois-pontos, com `nome` em `[\w.|-]+`, sem aspas ou entre um par de aspas iguais (duplas ou simples). Qualquer outra é **forma de grupo não reconhecida**.
2. Linha não reconhecida **não** é juntada ao grupo anterior nem descartada: `groupsOf` a devolve numa lista à parte (por exemplo, o retorno passa a ter `unrecognized: string[]`, e `analyze` a repassa). O nome com aspas é guardado sem aspas em `Group.name`.
3. O G1 ganha uma asserção, logo depois de (i) e antes de (ii), que falha se `unrecognized` não for vazio, com mensagem que traz: o arquivo, "forma de grupo não reconhecida", a(s) linha(s) (texto da linha, sem o recuo) e o conserto.
4. Para as burlas que passam a ser **lidas** (nome entre aspas, com `|`), o G1 já falha em (iv) com `o grupo [dev-all] … captura @playwright/test` e `FIX`, que diz o grupo e o conserto. Para a que fica **recusada** (fluxo), falha na asserção nova, que diz a linha (que traz o nome do grupo) e o conserto.

Texto sugerido da mensagem (o `@dev` ajusta, mantendo os quatro elementos): `.github/dependabot.yml: forma de grupo não reconhecida no bloco npm de /web: "dev-all: {dependency-type: development}". Conserto: escreva o grupo em forma de bloco: o nome sozinho na linha, com 6 espaços, letras, dígitos, "_", "-", "." ou "|", com aspas opcionais (um par igual), sem comentário, âncora nem fluxo na mesma linha, e as chaves (dependency-type, patterns, update-types, exclude-patterns) com 8 espaços; depois confira que o grupo não captura @playwright/test (story REL-FIX-010, AC2; story REL-FIX-017).`

## Critérios de Aceite

1. **AC1 — recusa da forma não reconhecida.** `groupsOf` (ou a função que a substituir) separa as linhas de 6 espaços que não são nome reconhecido (Comportamento esperado 1) numa lista de recusadas, sem juntá-las a nenhum grupo e sem descartá-las; vale também quando ainda não há grupo lido (a linha é o primeiro item do bloco). A regra vale só para linhas de **exatamente 6 espaços** (D2); comentários continuam descartados antes (`withoutComments`).
2. **AC2 — nomes aceitos.** São lidos como nome de grupo: `nome:`, `"nome":`, `'nome':` e nomes com `|` (`dev|all:`, `"dev|all":`), com `nome` em `[\w.|-]+`; `Group.name` sai sem as aspas. Aspas desencontradas (`"nome':`) e qualquer coisa depois dos dois-pontos (comentário, âncora, fluxo, texto) são recusadas.
3. **AC3 — G1 recusa com mensagem.** Nova asserção de G1, depois de (i) e antes de (ii), falha se há linha recusada, com a mensagem de Comportamento esperado 3 (arquivo, "forma de grupo não reconhecida", linha, conserto). As asserções (i) a (v) existentes ficam como estão.
4. **AC4 — as quatro burlas morrem no G1, por execução.** Cada uma, aplicada uma por vez em **cópia temporária** do `dependabot.yml` (da mesma forma que a seção "Reprodução"; restaurada por `git checkout -- .github/dependabot.yml`, `git status` vazio no fim), deixa o arquivo de teste vermelho em G1 (G2 segue verde), com a mensagem indicada:
   - X10 (`"dev-all":`) e X22 (`dev|all:`): G1 (iv), `[dev-all]` e `[dev|all]` capturam `@playwright/test`, mais `FIX`;
   - X11 (`"dev-first":` antes de `development-minor-patch`): G1 (iv), `[dev-first]` (o `development-minor-patch` real segue sem capturar);
   - X12 (`dev-all: {dependency-type: development}`): G1, asserção nova (AC3), com a linha e o conserto.
   O `@dev` registra comando, código de saída e a mensagem de cada uma na story. O vermelho **antes** da mudança (as quatro vivas, 2/2) já está em "Reprodução" e deve ser repetido por ele na tarefa 1.
5. **AC5 — as quatro entram como amostras do G2.** G2 ganha amostras **em memória** (nenhuma edição do `dependabot.yml`), usando `sample()` e `analyze()` como as seis de hoje: X10, X11, X12 e X22, com o esperado de `capturing` e de linhas recusadas (o `deepEqual` de cada amostra passa a comparar também as recusadas; para as seis amostras antigas, lista vazia). Mais as amostras de aceitação e de controle: aspas simples (E1) lida e capturando; aspas desencontradas recusada; E2, E3 e E11 (espaço antes dos dois-pontos, comentário, âncora) recusadas; fluxo como **primeiro** grupo do bloco recusado (nenhuma linha descartada); grupo entre aspas **com** a exclusão do AC2 da `REL-FIX-010` (`capturing` vazio, nenhuma recusada); comentário de 6 espaços entre grupos (nenhuma recusada). A mensagem da recusa vem de função pura chamada pelo G1 e pelo G2; G2 confere que o texto traz a linha recusada e a palavra "Conserto" (para a mensagem não perder o conserto sem o teste acusar).
6. **AC6 — M1 a M12 continuam mortas.** As 12 mutações da `REL-FIX-010` (tabela abaixo), reaplicadas, morrem no mesmo teste previsto lá (M1 a M5 e M7 em G1 (iv); M6 em G1 (iii); M8 em G1 (i); M9 em G1 (v); M10 em G1 (ii); M11 e M12 em G2). Observação: M5 (grupo `dev-all` sem aspas depois de `development-minor-patch`) segue morrendo em (iv).
7. **AC7 — o `dependabot.yml` atual continua 2/2 e não muda.** `git diff` do `.github/dependabot.yml` vazio; o arquivo de teste dá `# pass 2`, `# fail 0` (a contagem de casos de teste não muda: dois `test(...)`, sem `skip`, `only` nem `todo`).
8. **AC8 — gate de saída.** Da raiz: `npm run lint`, `npm run typecheck`, `npm test` verdes; `npm run check:migrations` não é afetado (não rodar não é falha; rodar é cortesia). O `npm test` mantém o piso de cobertura "OK" (o arquivo não conta para a cobertura: `dependabot.test.ts`, cabeçalho `:1-3`).
9. **AC9 — escopo do diff.** `git diff --name-only` contra a base contém só `web/tests/unit/guardrails/dependabot.test.ts`, esta story e o gate do `@qa` (`docs/qa/gates/REL-FIX-017-….yml`). Nenhum auxiliar novo, salvo se o `@dev` justificar (D4). O cabeçalho do arquivo e os imports (`node:assert/strict`, `node:fs`, `node:path`, `node:test`) ficam como estão; `guardrails-sem-import.test.ts` segue verde. Os comentários de cabeçalho do teste (`:1-12`; os imports são `:13-16`) ganham no máximo uma frase sobre a recusa.

## Mutações obrigatórias (cópia de trabalho, uma por vez, desfeitas, nunca commitadas)

M1 a M12 são as da `REL-FIX-010` (story, "Mutações obrigatórias"); devem **continuar mortas, no mesmo lugar** (AC6).

| Id | Mutação | Deve morrer em |
|---|---|---|
| M1 | Apagar `exclude-patterns:` e o item do grupo `development-minor-patch` | G1 (iv) |
| M2 | Trocar o item por `"@playwright/tests"` | G1 (iv) |
| M3 | Mover a exclusão para `production-minor-patch` | G1 (iv) |
| M4 | Comentar o item (`# - "@playwright/test"`), deixando a chave `exclude-patterns:` | G1 (iv) |
| M5 | Acrescentar, depois de `development-minor-patch`, um grupo `dev-all` com `dependency-type: development` e `patterns: ["*"]`, sem exclusão | G1 (iv) |
| M6 | Acrescentar `multi-ecosystem-group: tooling` ao bloco `npm` de `/web` | G1 (iii) |
| M7 | Tirar a exclusão de `/web` e pô-la no grupo `aiox-minor-patch` de `/.aiox-core` | G1 (iv) |
| M8 | Duplicar o bloco `npm` de `/web` inteiro | G1 (i) |
| M9 | Tirar as aspas do item (`- @playwright/test`) | G1 (v) |
| M10 | Renomear os grupos com indentação de 4 espaços (o analisador não lê nenhum grupo) | G1 (ii) |
| M11 | No teste, fazer o detector ignorar `exclude-patterns` | G2 (e G1) |
| M12 | No teste, fazer o detector ignorar `dependency-type: production` | G2 (e G1) |

Mutações novas desta story (no **teste**, salvo as marcadas "cópia do yml"):

| Id | Mutação | Deve morrer em |
|---|---|---|
| N1 | Voltar a juntar a linha não reconhecida ao grupo anterior (não registrá-la como recusada) | G2, amostra X12 |
| N2 | Registrar a recusada só quando já existe grupo (descartar se for a primeira) | G2, amostra "fluxo como primeiro grupo" |
| N3 | Tirar `\|` do conjunto de caracteres do nome | G2, amostra X22 (a linha passaria a ser recusada, e `capturing` esperado `['dev\|all']` não sai) |
| N4 | Não aceitar aspas duplas (`["']` vira só `'`) | G2, amostra X10 |
| N5 | Não aceitar aspas simples | G2, amostra E1 |
| N6 | Tirar a referência ao par (`\1`): aceitar aspas desencontradas | G2, amostra "aspas desencontradas" |
| N7 | Aceitar texto depois dos dois-pontos (`:\s*$` vira `:`) | G2, amostras E2/E3/E11/X12 |
| N8 | Recusar também as linhas de 8 espaços ou mais (`^ {6}\S` vira `^ {6,}\S`) | G1 e G2 (falso vermelho no arquivo real e nas amostras de grupo válido) |
| N9 | Aplicar a recusa antes de descartar os comentários (`withoutComments`) | G2, amostra "comentário de 6 espaços entre grupos" |
| N10 | Mensagem da recusa sem o texto "Conserto" ou sem a linha | G2 (confere a função pura da mensagem) |
| N11 (cópia do yml) | Tirar do G1 a asserção nova de recusadas | só pela execução do X12 na cópia do yml (AC4): o G2 não vê a asserção do G1; o `@qa` registra |
| N12 (cópia do yml) | Pôr a asserção nova depois de (ii) em vez de antes de (ii) | Variante V-N12 na cópia do yml: o próprio `development-minor-patch` reescrito em fluxo (`development-minor-patch: {dependency-type: development, update-types: [minor, patch], exclude-patterns: ["@playwright/test"]}`). Com a ordem certa, G1 falha com "forma de grupo não reconhecida" e a linha; com a mutação, falha antes em (ii) ("não leu o grupo development-minor-patch… indentação mudou?"). O `@qa` confere a mensagem. (X12b não serve para esta mutação: ali o `development-minor-patch` continua lido, (ii) passa e a recusa aparece em qualquer posição; ajuste do `@po`) |

Se algum N não morrer onde está previsto, o `@dev` reforça o teste (não rebaixa a tabela) e registra.

## Tarefas

- [x] 1. **Vermelho primeiro (`@dev`).** Reproduzir as quatro burlas com o teste **de hoje** (cópia temporária do yml, uma por vez, 2/2 = viva), guardando comando e saída; escrever as amostras novas do G2 (AC5) **antes** de mexer em `groupsOf` e ver G2 falhar nas amostras X10 (nome sem aspas esperado), X11, X12, X22 e nas recusadas.
- [x] 2. **Implementar em `groupsOf`/`analyze`** (AC1, AC2): regex do nome com aspas opcionais e par igual, conjunto `[\w.|-]`, lista de recusadas, nome sem aspas; função pura da mensagem (AC3, AC5).
- [x] 3. **Asserção nova no G1**, depois de (i) e antes de (ii) (AC3).
- [x] 4. **Verde:** arquivo de teste 2/2 no `dependabot.yml` atual (AC7); G2 com todas as amostras.
- [x] 5. **As quatro burlas por execução** (AC4): cada uma vermelha em G1 com a mensagem prevista; `git status` vazio no fim.
- [x] 6. **Mutações M1 a M12 e N1 a N12** (AC6, tabelas acima); registrar resultado de cada uma.
- [x] 7. `npm run lint`, `npm run typecheck`, `npm test` na raiz (AC8); `git diff --name-only` (AC9).
- [ ] 8. `@qa`: gate; reaplicar pelo menos M1, M5, M9, M11 e as quatro burlas; ao menos 10 variantes extras do levantamento (E1 a E21) com oráculo.

## Riscos

- **Falso vermelho novo.** A recusa por linha de 6 espaços pode acusar uma forma de YAML válida que o Dependabot aceita (por exemplo, `dev-all:  ` com espaços depois já é aceita por `\s*$`; `dev-all: # c` não). Mitigação: é o lado seguro (falha fechada, mensagem com o conserto) e o escopo do item; as formas YAML válidas que o `@qa` da `REL-FIX-010` listou como falso vermelho (INFO-RF10-03) não pioram.
- **Nome com `.`.** O leitor atual aceita `.` no nome; a documentação do Dependabot não o lista. A story mantém `.` para não mudar o que já é lido (D3). Sem efeito no arquivo atual.
- **A regex sozinha não prova o que o Dependabot faz.** O oráculo é a documentação lida em 2026-12-06 (via gate da `REL-FIX-010`) e PyYAML; a execução real do Dependabot continua sendo o resíduo AC6 da `REL-FIX-010` (B-13).
- **Falso vermelho novo por forma válida que não captura (aceito).** Um grupo em fluxo que não captura o pacote (por exemplo `prod-extra: {dependency-type: production}`, ou o `development-minor-patch` inteiro em fluxo com a exclusão, variante V-N12, YAML válido conferido pelo `@po` com PyYAML) hoje passa ou cai em (ii); depois desta story cai na asserção nova. É o "falha fechada" pedido pela linha B-35 (D1 a D3 em "Validação do `@po`"): a mensagem diz a linha e o conserto (escrever em forma de bloco).
- **Mensagem diz "captura" onde o problema é forma.** Para as formas que continuam falsos vermelhos já aceitos (E13, E14, E17, INFO-RF10-03), a mensagem de G1 (ii) ainda fala em "indentação"; fora de escopo (D5).
- **Não conferido nesta rodada:** `npm test` completo, `lint` e `typecheck` (o `@sm` não implementa); nenhum código foi alterado.

## Fora de escopo

- Mudar `.github/dependabot.yml`, o runbook `docs/runbooks/atualizacao-playwright-ci.md`, `ci-workflows.test.ts`, `ci.yml` ou qualquer arquivo fora de `dependabot.test.ts`.
- Trocar o leitor por um parser de YAML (a story mantém regex, como o cabeçalho do teste declara).
- Recusar linhas com 5 ou 7 espaços, tabulação ou outro recuo irregular (YAML inválido; o Dependabot e o check de validação do CI recusam; D2).
- Chave duplicada (X8, X8b), `multi-ecosystem-group` com chave entre aspas (X19), `ignore` do pacote (X14), `applies-to`: INFO-RF10-02 do gate, sem ação.
- Reduzir os falsos vermelhos da INFO-RF10-03.
- A conferência real do Dependabot (resíduo AC6 da `REL-FIX-010`, linha B-13 do plano).
- Editar o plano ou o `STATUS.md` (do orquestrador, depois do merge).

## Decisões abertas para o `@po` (propostas do `@sm`; decididas em "Validação do `@po`")

- **D1 — aspas simples.** O item diz "nomes entre aspas". Recomendo aceitar as duas, `"` e `'`, como par igual (o gate já propõe `["']?`): E1 é YAML válido, sobrevive hoje e custa um caractere na regex. Alternativa: só duplas, e E1 vira linha recusada. Recomendação: **aceitar as duas**.
- **D2 — linhas de 5 e 7 espaços, tabulação.** O item fala em "linha de 6 espaços". As variantes E7, E9 e E10 são YAML inválido e o Dependabot as recusa. Recomendo **não ampliar**: manter só 6 espaços (sem requisito novo). Se o `@po` quiser, vira linha própria **B-52** (recusar linha do bloco `groups:` com recuo entre 1 e 7 espaços que não seja o nome ou o corpo).
- **D3 — conjunto de caracteres do nome.** Manter `[\w.|-]` (o atual mais `|`) em vez do `[A-Za-z|_-]` do gate, para não recusar o que o leitor já lê (`.` e dígitos). Recomendação: **manter o atual mais `|`**.
- **D4 — onde mora a regra.** Só dentro de `dependabot.test.ts`, sem auxiliar novo (o item e o gate dizem "em `groupsOf`"). Recomendação: **sem auxiliar**; o `@dev` só cria um se o arquivo passar de cerca de 200 linhas legíveis (hoje 137), com justificativa.
- **D5 — mensagem das formas já falso vermelho (E13, E14, E17).** Trocar a mensagem de G1 (ii) ("indentação mudou?") por uma que também diga "forma não reconhecida". Fora do item. Recomendação: **não fazer aqui**; se quiser, linha **B-53**.
- **D6 — responsável da linha B-35.** O plano diz `@devops`, `@qa` (herança da `REL-FIX-010`, quando o `@devops` implementou). Pelo fluxo da story, proponho `@dev`, `@qa`. Recomendação: **trocar para `@dev`, `@qa`**; a abertura do PR continua com o `@devops`.
- **D7 — amostras extras no G2.** O critério do plano pede X10, X11, X12 e X22. A story acrescenta, sem requisito novo (a mesma regra), E1, E2, E3, E11, aspas desencontradas, fluxo como primeiro grupo, grupo entre aspas **com** exclusão e comentário de 6 espaços (para provar que a regra não acusa o que não deve). Recomendação: **manter**; custo de poucas linhas.

## Validação do `@po`

**Veredito: GO, 9/10** (Pax, 2026-12-06, worktree `local/b35` em `8d9182f` sobre `6d059a8`, checklist de 10 pontos do `validate-next-story`).

| # | Critério | Resultado |
|---|---|---|
| 1 | Título claro e objetivo | OK |
| 2 | Descrição completa (problema, valor) | OK: mecanismo em `groupsOf` descrito com arquivo:linha, conferido |
| 3 | ACs testáveis | OK depois dos ajustes: a mutação N12 não discriminava (com X12b a recusa aparece em qualquer posição da asserção); trocada pela variante V-N12. Ponto descontado |
| 4 | Escopo bem definido (dentro e fora) | OK: só `dependabot.test.ts`; `dependabot.yml` sem diff (AC7, AC9) |
| 5 | Dependências mapeadas | OK: REL-FIX-010 mesclada pelo PR #52 (`c966431`, conferido em `docs/plano-conclusao-2026-12.md`, linha B-13) |
| 6 | Estimativa de complexidade | OK (P, 0,25 d, a do plano) |
| 7 | Valor de negócio | OK, modesto (achado low, risco de regressão, não defeito atual) |
| 8 | Riscos documentados | OK; acrescentado o falso vermelho novo por forma em fluxo válida que não captura (aceito, falha fechada) |
| 9 | Critérios de pronto | OK (AC4 a AC9, mutações M1 a M12 e N1 a N12, gate de saída) |
| 10 | Alinhamento com épico e plano | OK: AC4, AC5, AC6, AC7 e AC8 repetem o "Pronto quando" da B-35; nada além da regra pedida |

### Conferência por leitura (amostragem, `8d9182f`)

- `dependabot.test.ts:58-79` `groupsOf`, `:65` `break` em linha com menos de 5 espaços, `:66` regex do nome `^ {6}([\w.-]+):\s*$`, `:67-68` junta ao grupo anterior ou descarta: confere.
- `:82-98` `analyze`, `:100-116` G1 (asserções (i) a (v)), `:118-137` G2 com seis amostras e `deepEqual` sobre `capturing`: confere.
- Cabeçalho: os comentários são `:1-12` e os imports `:13-16` (a story dizia `:1-14`; corrigido no AC9).
- `.github/dependabot.yml:21-34`: bloco `npm` de `/web` com `production-minor-patch` e `development-minor-patch` em 6 espaços, sem aspas nem `|`: confere.

### Reexecução (Node 22.23.5; de `web/`, `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/guardrails/dependabot.test.ts`; cópia alterada do yml uma por vez, restaurada com `git checkout -- .github/dependabot.yml`, `git status` vazio no fim)

| Variante | Saída | Leitura |
|---|---|---|
| Base, sem alteração | exit 0, pass 2, fail 0 | linha de base |
| X10 `"dev-all":` no fim do bloco `/web` | exit 0, pass 2, fail 0 | burla viva |
| X12 `dev-all: {dependency-type: development}` no fim | exit 0, pass 2, fail 0 | burla viva |
| X22 `dev\|all:` no fim | exit 0, pass 2, fail 0 | burla viva |
| X11 `"dev-first":` antes de `development-minor-patch` | exit 0, pass 2, fail 0 | burla viva |
| Controle `dev-all:` sem aspas no fim | exit 1, pass 1, fail 1 (G1, "o grupo [dev-all] … captura @playwright/test" com o conserto) | morta: o ensaio mede o que diz |

Protótipo da regra **só em memória** (Python, sem tocar o repositório; não é a implementação): no `dependabot.yml` atual, nenhuma linha recusada e os dois grupos lidos (AC7 viável); X10, X11, X22 e aspas simples lidos como grupo (e, portanto, pegos em (iv)); X12 recusado. PyYAML 6.0.3: E7 (7 espaços), E9 (tabulação) e E10 (5 espaços) são YAML inválido; aspas desencontradas também; V-N12 é YAML válido. Evidências: `po-b35/reexec.py`, `reexec-saida.txt`, `prototipo.py`, `prototipo-saida.txt` no scratchpad da sessão.

Não conferido: a implementação (só o `@dev`); `npm test` completo, `lint` e `typecheck`; o comportamento real do Dependabot para as formas inválidas (fica com o check "Dependabot config file validation", registrado no gate da `REL-FIX-010`, e com a B-13).

### Decisões

- **D1 — Aceitar aspas duplas e simples, em par igual.** A linha B-35 diz "nomes entre aspas", sem restringir; aspas simples são YAML válido, capturam pelo oráculo e estão vivas hoje (E1). Recusá-las também seria falha fechada, mas daria falso vermelho a um nome válido sem ganho. Aspas desencontradas ficam recusadas.
- **D2 — Só linhas de exatamente 6 espaços; sem linha nova.** É o que a B-35 pede. E7, E9 e E10 são YAML inválido (conferido com PyYAML), que o Dependabot não aceita; não é defeito do guardrail conferido por execução contra um arquivo que o Dependabot usaria. B-52 não é aberta.
- **D3 — Conjunto `[\w.|-]` (o de hoje mais `|`).** O `[A-Za-z|_-]` do gate recusaria `.` e dígitos, que o leitor de hoje aceita; isso mudaria o que já é lido sem motivo escrito. O `dependabot.yml` atual segue 2/2 (protótipo). Nomes fora do conjunto (E4 a E6) caem na recusa, o lado seguro.
- **D4 — Sem auxiliar novo.** A regra fica em `groupsOf`/`analyze` dentro de `dependabot.test.ts`, como a linha pede; auxiliar só com justificativa escrita do `@dev` (AC9).
- **D5 — Mensagem de G1 (i)/(ii) não muda; sem linha nova.** E13, E14 e E17 já falham fechado com o conserto; trocar o texto não corrige defeito conferido, é polimento fora da B-35. B-53 não é aberta.
- **D6 — Responsável da B-35 passa a `@dev`, `@qa`.** O arquivo é teste em `web/tests/unit/guardrails/`, trabalho de `@dev`, como na B-33; o `@devops` só abre o PR. Refletido no "Texto proposto para o plano".
- **D7 — Manter as amostras extras no G2.** Provam que a regra não acusa o que não deve (aspas com exclusão, comentário de 6 espaços) e matam N2 a N9; mesma regra, nenhum requisito novo, poucas linhas.

## Texto proposto para o plano

Para o orquestrador aplicar em `docs/plano-conclusao-2026-12.md` (Sprint B, linha 95). Esta story não edita o plano. Linha de tabela de 6 colunas (ID, Tarefa, Responsável, Depende, Est., Pronto quando), como a atual.

**Versão "Implementada (story `REL-FIX-017`), aguardando CI do PR e merge":**

| B-35 | **Implementada (story `REL-FIX-017`), aguardando CI do PR e merge.** Guardrail do `dependabot.yml` (`web/tests/unit/guardrails/dependabot.test.ts`, `groupsOf`), achado TEST-RF10-01 do gate da `REL-FIX-010` (low): um grupo **novo** que capturasse `@playwright/test` passava despercebido no G1 quando o nome vinha entre aspas (`"dev-all":`), tinha `\|` (`dev\|all:`, aceito pela documentação do Dependabot) ou o grupo era escrito em forma de fluxo (`dev-all: {dependency-type: development}`), inclusive antes do `development-minor-patch`; as linhas eram juntadas ao grupo anterior sem aviso (reproduzido por execução, 2026-12-06: as quatro burlas passavam 2/2). `groupsOf` agora lê nomes sem aspas, entre aspas duplas ou simples e com `\|`, e recusa toda linha de 6 espaços que não seja nome reconhecido, com a falha "forma de grupo não reconhecida" que diz a linha e o conserto; X10, X11, X12 e X22 morrem no G1 e entram como amostras do G2; M1 a M12 continuam mortas; o `dependabot.yml` não mudou e segue 2/2 | `@dev`, `@qa` | REL-FIX-010 mesclada (PR #52) | 0,25 d | As burlas X10, X11, X12 e X22 do gate da `REL-FIX-010` morrem no G1 com mensagem que diz o grupo e o conserto, e entram como amostras no G2; as mutações M1 a M12 continuam mortas; o `dependabot.yml` atual continua 2/2; lint, typecheck e test verdes. Falta: CI do PR e merge |

**Versão "Concluída"** (o orquestrador troca os campos entre colchetes pelos reais):

| B-35 | **Concluída em [data]** (story `REL-FIX-017` Done, GO [nota]; mesclada pelo PR #[n], `[sha]`; CI do PR, run `[id]` (`pull_request`, cabeça `[sha]`, tentativa 1): [n] jobs success e [n] skipped; "Quality Gates" com o piso de cobertura "OK"; gate do `@qa` [PASS]). Guardrail do `dependabot.yml` (`web/tests/unit/guardrails/dependabot.test.ts`, `groupsOf`), achado TEST-RF10-01 do gate da `REL-FIX-010` (low): [as quatro burlas, X10, X11, X12 e X22, passavam 2/2 antes; agora morrem no G1: X10, X11 e X22 em (iv), com o grupo e o conserto, X12 na asserção "forma de grupo não reconhecida", com a linha e o conserto; as quatro são amostras do G2; M1 a M12 mortas e N1 a N12 mortas; `dependabot.yml` sem diff, 2/2]. Sem efeito em produção; resíduo da B-13 (PR individual do `@playwright/test` na próxima atualização real do Dependabot) segue na linha B-13 | `@dev`, `@qa` | REL-FIX-010 mesclada (PR #52) | 0,25 d | As burlas X10, X11, X12 e X22 do gate da `REL-FIX-010` morrem no G1 com mensagem que diz o grupo e o conserto, e entram como amostras no G2; as mutações M1 a M12 continuam mortas; o `dependabot.yml` atual continua 2/2; lint, typecheck e test verdes |

Linhas novas: **nenhuma** (decisão do `@po`, D2 e D5: nenhum defeito real conferido por execução; B-52 e B-53 não são abertas).

## File List

| Arquivo | Mudança |
|---|---|
| `docs/stories/REL-FIX-017.groups-of-recusa-forma-de-grupo-nao-reconhecida-no-dependabot.md` | Esta story (`@sm`, `@po`; `@dev`: tarefas, File List, Dev Agent Record, Change Log, status) |
| `web/tests/unit/guardrails/dependabot.test.ts` | `@dev`: `GROUP_NAME` (`^ {6}(["']?)([\w.\|-]+)\1:\s*$`); `groupsOf` devolve `{ groups, unrecognized }` e recusa toda linha de exatamente 6 espaços que não é nome reconhecido; `analyze` repassa `unrecognized`; função pura `unrecognizedShapeMessage`; G1 com a asserção nova entre (i) e (ii); G2 com 12 amostras novas e comparação de `capturing` e recusadas; uma frase no cabeçalho. 137 para 174 linhas, sem auxiliar novo (D4) |

(O `@qa` acrescenta o gate `docs/qa/gates/REL-FIX-017-….yml`.)

## Dev Agent Record

**Agente:** Dex (`@dev`), 2026-12-06, modo YOLO, worktree `local/b35` sobre `5936aa0` (base `6d059a8`), Node 22.23.5. Evidências em `/tmp/claude-0/s/414586641564/scratchpad/dev-b35/` (`burlas.py`, `mutacoes.py` e as saídas `01-…` a `09-…`).

**Commits:** `259c107` (teste vermelho), `6bb43ad` (correção), mais o desta atualização da story.

### Vermelho e verde (teste isolado, de `web/`: `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/guardrails/dependabot.test.ts`)

- **Antes de tudo, burlas no teste de hoje** (`01-burlas-antes.txt`): base exit 0, 2/2; X10, X11, X11b, X12, X12b e X22 exit 0, 2/2 (vivas); controle `dev-all:` sem aspas exit 1, falha em G1 (iv).
- **Vermelho** (`259c107`, `02-vermelho.txt`): G2 com as amostras novas; `analyze` devolvia `unrecognized` sempre vazio e a mensagem era provisória (só para compilar). Exit 1, pass 1 (G1), fail 1 (G2). O diff do `deepEqual` mostra exatamente as amostras previstas: X10, X11, X22 e E1 com `capturing` `[]` (nome não lido); X12, aspas desencontradas, E2, E3, E11 e fluxo como primeiro grupo com recusadas `[]`; as seis amostras antigas e os controles (aspas com exclusão, comentário de 6 espaços) iguais ao esperado. A conferência da mensagem não chegou a rodar no vermelho (a primeira asserção do G2 já falhava).
- **Verde** (`6bb43ad`, `03-verde.txt`): exit 0, `# pass 2`, `# fail 0`, dois `test(...)`, sem `skip`, `only` nem `todo` (AC7).

### AC4: burlas por execução (`04-burlas-depois.txt`; cópia do yml uma por vez, restaurada com `git checkout -- .github/dependabot.yml`; `git status` vazio no fim)

Em todas, exit 1, pass 1 (G2 verde), fail 1 (G1). `FIX` abaixo é o texto de `:21-24` ("Conserto: no grupo development-minor-patch … (story REL-FIX-010, AC2).").

| Id | Asserção | Mensagem |
|---|---|---|
| Base | — | exit 0, 2/2 |
| X10 `"dev-all":` | G1 (iv) | `.github/dependabot.yml: o grupo [dev-all] do bloco npm de /web captura @playwright/test; o PR do pacote reprova o guardrail da imagem (b)/(b2) e seguraria o grupo.` + `FIX` |
| X11 `"dev-first":` antes | G1 (iv) | `… o grupo [dev-first] do bloco npm de /web captura @playwright/test; …` + `FIX` (o `development-minor-patch` real não aparece) |
| X11b `dev\|first:` antes | G1 (iv) | `… o grupo [dev\|first] … captura @playwright/test; …` + `FIX` |
| X12 fluxo no fim | G1, recusa (AC3) | `.github/dependabot.yml: forma de grupo não reconhecida no bloco npm de /web: "dev-all: {dependency-type: development}". Conserto: escreva o grupo em forma de bloco: o nome sozinho na linha, com 6 espaços, letras, dígitos, "_", "-", "." ou "\|", com aspas opcionais (um par igual), sem comentário, âncora nem fluxo na mesma linha, e as chaves (dependency-type, patterns, update-types, exclude-patterns) com 8 espaços; depois confira que o grupo não captura @playwright/test (story REL-FIX-010, AC2; story REL-FIX-017).` |
| X12b fluxo antes | G1, recusa | a mesma, com `"dev-first: {dependency-type: development}"` |
| X22 `dev\|all:` | G1 (iv) | `… o grupo [dev\|all] … captura @playwright/test; …` + `FIX` |
| Controle `dev-all:` | G1 (iv) | `… o grupo [dev-all] … captura @playwright/test; …` + `FIX` (como antes) |

### Mutações (`05-mutacoes.txt`; uma por vez, teste e yml restaurados com `git checkout`, `git status` vazio no fim)

| Id | Resultado | Onde |
|---|---|---|
| M1, M2, M3, M4, M5, M7 | morta | G1 (iv) |
| M6 | morta | G1 (iii) |
| M8 | morta | G1 (i) |
| M9 | morta | G1 (v) |
| M10 | morta | G1 (ii) (a recusa nova não acusa: as linhas de 4 espaços param a leitura antes) |
| M11 | morta | G2 e G1 (iv) |
| M12 | morta | G2 e G1 (iv) |
| N1 (linha volta a ser corpo do anterior) | morta | G2: X12, aspas desencontradas, E2, E3, E11, fluxo primeiro |
| N2 (recusa só com grupo já lido) | morta | G2: fluxo como primeiro grupo |
| N3 (sem `\|`) | morta | G2: X22 |
| N4 (sem aspas duplas) | morta | G2: X10, X11, grupo entre aspas com exclusão |
| N5 (sem aspas simples) | morta | G2: E1 |
| N6 (sem `\1`) | morta | G2: aspas desencontradas |
| N7 (`:\s*$` vira `:`) | morta | G2: X12, E3, E11, fluxo primeiro (E2 continua recusada: o espaço antes dos dois-pontos não casa nem com a mutação) |
| N8 (`^ {6,}\S`) | morta | G1 (recusa nova, falso vermelho no arquivo real) e G2 (todas as amostras) |
| N9 (`updateItems` sem `withoutComments`) | morta | G2: comentário de 6 espaços entre grupos |
| N10a (mensagem sem "Conserto") | morta | G2, conferência da mensagem |
| N10b (mensagem sem a linha) | morta | G2, conferência da mensagem |
| N11 (sem a asserção nova no G1) | **viva na suíte**, como a story prevê | yml real: 2/2; cópia com X12: 2/2, ou seja, a prova do AC4 (X12 morre no G1) é que a acusa |
| N12 (asserção nova depois de (ii)), com V-N12 | discriminada | com a mutação, G1 cai em (ii) ("não leu o grupo development-minor-patch … (grupos lidos: [production-minor-patch]); indentação mudou?"); sem a mutação, V-N12 cai na recusa com a linha `"development-minor-patch: {dependency-type: development, update-types: [minor, patch], exclude-patterns: ["@playwright/test"]}"` e o conserto |
| F1 (linha de 6 espaços descartada) | morta | G2 (as mesmas amostras de N1) |
| F2 (qualquer linha de 6 espaços é nome) | morta | G2 e G1 (ii) |
| F3, F4a, F4b, F5 (= N3, N4, N5, N6) | mortas | G2, como acima |
| F6 (nome guardado com as aspas) | morta | G2: X10, X11, E1 |
| F7 (N1 mais N11, cópia com X12) | morta | G2 |

Os rótulos de amostra vêm do diff do `deepEqual` lido pelo script; o de N4 foi conferido à mão (a primeira leitura do script listou X12 por engano de recorte).

### Gate local (raiz do worktree, em `6bb43ad`; a story só muda depois)

- `npm run lint`: exit 0 (`06-lint.txt`).
- `npm run typecheck`: exit 0 (`07-typecheck.txt`).
- `npm test`: exit 0, `tests 1174`, `pass 1174`, `fail 0`, `skipped 0`, `todo 0`; "Piso de cobertura: OK."; `guardrails-sem-import` (AC6) verde (`08-npm-test.txt`). Mesma contagem da base (1174): nenhum `test(...)` novo.
- `npm run check:migrations`: exit 0, "Migration integrity PASS: 45 active file(s)" (`09-check-migrations.txt`).
- `git diff 5936aa0 --stat`: só `web/tests/unit/guardrails/dependabot.test.ts` e esta story; `.github/dependabot.yml` sem diff.

### Decisões e desvios

- [AUTO-DECISION] Como fazer o vermelho compilar (o `typecheck` inclui `tests/`)? → no commit do vermelho, `analyze` passou a devolver `unrecognized` vazio e a mensagem da recusa era provisória; o comportamento de `groupsOf` não mudou (razão: o vermelho falha pelas asserções, não por erro de tipo).
- [AUTO-DECISION] Forma do G2 → as amostras (antigas e novas) são comparadas numa só tabela (`deepEqual` de `{ label, capturing, unrecognized }[]`), em vez de um `deepEqual` por amostra (razão: o diff mostra de uma vez todas as amostras erradas, como no vermelho acima; a força é a mesma: cada amostra continua comparada por igualdade exata). As seis amostras antigas têm o mesmo texto e o mesmo esperado; só ganharam recusadas `[]`.
- Linhas do corpo de um grupo recusado (8 espaços ou mais) seguem indo para o grupo anterior, como antes; o G1 já falha pela recusa, então isso não abre burla. Fora do AC1, sem mudança.
- N11 não é morta pela suíte, como a própria tabela prevê; não reforcei (matar exigiria rodar o G1 sobre amostras, mudança de estrutura fora do pedido).
- CodeRabbit: não executado (só no WSL do dono).

### Não conferido

- O comportamento real do Dependabot para as formas recusadas (resíduo da B-13, como na story).
- CI do PR (sem push nem PR nesta etapa).

## Limites de verificação (declarados)

- Reproduzi por execução as quatro burlas e outras 25 variantes (29 execuções com o controle) do levantamento contra o teste de hoje (Node 22.23.5, `6d059a8`); a classificação "captura" e "YAML inválido" vem de PyYAML 6.0.3 mais a regra da documentação do Dependabot como o gate da `REL-FIX-010` a registrou; **não reli a documentação oficial** nesta rodada.
- **Não implementei nem rodei** a solução proposta; só ensaiei a regex em linhas soltas. Que X10, X11 e X22 morram em (iv) e X12 na asserção nova é decorrência da leitura de `groupsOf` e `analyze`, não de execução.
- Não rodei `npm test` completo, `lint` nem `typecheck` (nenhum código mudou).
- Não conferi o comportamento real do Dependabot (nome inválido, chave duplicada).
- `docs/accumulated-context.md` não existe nesta árvore; a coerência com stories vizinhas foi conferida por leitura da `REL-FIX-010`, da `REL-FIX-014` e da `LAB-FIX-011`.
- CodeRabbit só no WSL do dono: não executado.

## QA Results

**Gate: PASS** (Quinn, `@qa`, 2026-12-06; worktree `local/b35` em `286f861`, base `6d059a8`, Node 22.23.5, PyYAML 6.0.3). Arquivo: `docs/qa/gates/REL-FIX-017-groups-of-recusa-forma-de-grupo-nao-reconhecida-no-dependabot.yml`. Condição para o merge: **COND-RF17-01**, CI do PR verde na primeira tentativa, sem teste instável (a conferir pelo `@devops`). Evidências do `@qa`, refeitas com script próprio, sem reaproveitar o do `@dev`: `/tmp/claude-0/s/414586641564/scratchpad/qa-b35/`.

- **Escopo:** o diff contra `6d059a8` tem só `dependabot.test.ts` (+59/-22) e esta story; `.github/dependabot.yml` sem diff.
- **Vermelho e verde refeitos:** o teste de `259c107` dá exit 1, G2 falha só nas amostras novas (o detector antigo não lê o nome com aspas ou com `|` nem recusa a linha). Na cabeça, 2/2. O G2 não mudou entre o vermelho e a correção.
- **Burlas (cópia do yml, uma por vez):** X10, X11, X11b e X22 morrem em G1 (iv), com o grupo (`[dev-all]`, `[dev-first]`, `[dev|first]`, `[dev|all]`) e o `FIX`. X12 e X12b morrem na asserção nova, com a linha e o conserto. O controle `dev-all:` morre como antes; o arquivo atual dá 2/2.
- **Mutações:** M1 a M12 mortas no lugar da `REL-FIX-010`. N1 a N10 mortas. V-N12 discrimina a ordem. As 5 do conserto estão mortas. Das 9 próprias, 6 morreram. Sobrevivem N11 e Q4 (equivalente). N11 é aceitável: nenhuma asserção do G1 é morta pela suíte, porque o G1 só lê o yml real (a Q9, que tira a (iv) da `REL-FIX-010`, também sobrevive), e a X12 em cópia é a prova. Q8 (apagar amostra) sobrevive por construção, como no laço antigo.
- **Ataque adversarial:** nenhuma burla viva dentro do escopo (linha de 6 espaços com identificador válido). Fora dele, quatro formas no **corpo** do grupo passam 2/2 com um grupo que captura `@playwright/test`, e já passavam em `6d059a8`: comentário no fim de `patterns: ["*"]` ou do item, escalar entre aspas em várias linhas com `dependency-type: production` e corpo em fluxo de várias linhas. Ficam como **TEST-RF17-01** (low, não bloqueante, linha nova proposta no gate). O falso vermelho previsto pelo `@po` (grupo em fluxo válido que não captura) foi conferido, e a mensagem manda reescrever em forma de bloco, que é o conserto.
- **Desvios do `@dev`:** aceitos. (a) Tabela única com um `deepEqual`, mesma força: as 6 amostras antigas mantêm texto e esperado. (b) O corpo de grupo recusado vai para o anterior, sem efeito, porque a recusa falha antes. (c) 1174 testes, 2 `test(...)` antes e depois.
- **Gate local (raiz):** `lint` 0, `typecheck` 0, `npm test` 1174/1174 com "Piso de cobertura: OK.", `check:migrations` PASS (45). `git status` vazio no fim.
- **Achados:** TEST-RF17-01 (low, aberto, `@dev`); INFO-RF17-01 (NBSP depois dos 6 espaços, identificador inválido); INFO-RF17-02 (`FIX` fixo aponta `development-minor-patch` mesmo quando o grupo acusado é outro, herdado); INFO-RF17-03 (classe da N11). O bloco `closure_proposals` do gate traz o texto para fechar o TEST-RF10-01 no gate da `REL-FIX-010` depois do merge.
- Não conferido: CI do PR; comportamento real do Dependabot; `npm test` em `6d059a8`; CodeRabbit (só no WSL do dono).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho a partir do item B-35 do plano (TEST-RF10-01): reprodução por execução das burlas X10, X11, X12 e X22 (vivas), levantamento de 21 formas extras, ACs, mutações M1 a M12 e N1 a N12, riscos, decisões D1 a D7 e texto para o plano | River (@sm) |
| 2026-12-06 | 0.2 | Validação do `@po`: **GO 9/10**, status Ready. D1 aspas duplas e simples em par; D2 só 6 espaços, sem B-52; D3 `[\w.\|-]`; D4 sem auxiliar; D5 sem B-53; D6 responsável `@dev`, `@qa`; D7 amostras extras mantidas. Reexecutados X10, X11, X12, X22 (vivas) e controle (morto). N12 trocada pela variante V-N12; cabeçalho `:1-12` no AC9; risco de falso vermelho por fluxo válido registrado | Pax (@po) |
| 2026-12-06 | 0.3 | Implementação: vermelho (`259c107`) e correção (`6bb43ad`) em `dependabot.test.ts`; X10, X11, X11b, X12, X12b e X22 morrem no G1; M1 a M12 mortas no lugar previsto; N1 a N10 mortas, N11 viva na suíte (prevista), N12 discriminada por V-N12; lint, typecheck, test (1174/1174) e check:migrations verdes. Status Ready for Review | Dex (@dev) |
| 2026-12-06 | 0.4 | Gate do `@qa`: **PASS**, com COND-RF17-01 (CI do PR). Vermelho e verde, seis burlas, M1 a M12, N1 a N10, V-N12, mutações do conserto e próprias refeitas por execução. Ataque adversarial sem burla viva no escopo; TEST-RF17-01 (low, corpo do grupo, anterior à story) e INFO-RF17-01 a 03 registrados; texto para fechar o TEST-RF10-01 em `closure_proposals` | Quinn (@qa) |
| 2026-12-06 | 1.0 | PR #75 mesclado (`cf57a70`); CI do PR: run `47707365615` (`pull_request`, cabeça `a162d24`, tentativa 1): 12 jobs success e 1 skipped; "Quality Gates" com 1174 testes, `src/lib/**` 94.06%, 93.30% e 93.97% contra o piso 93/92/92 e `src/app/api/**` 91.86%, 86.40% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 178 passed e 4 skipped; "E2E Smoke" `chromium-tablet-smoke` e `webkit-smoke` 3 passed cada; "E2E Smoke (firefox-smoke)" 2 passed e 1 flaky (teste das duas abas da planilha pública, que o PR não toca: sexta ocorrência da B-26; mesclado pela regra do dono; artefato `playwright-smoke-firefox-smoke-1`). run `47708036055` (`push`, `main` em `cf57a70`, tentativa 1): 12 jobs success e 1 skipped; "E2E Public" 178 passed e 4 skipped, os três "E2E Smoke" 3 passed cada, sem teste instável nem repetido; Vercel "Deployment has completed". Plano atualizado (B-35 Concluída; TEST-RF17-01 na linha B-53); TEST-RF10-01 anotado como fechado no gate da REL-FIX-010. Status: Done | orquestrador (@devops) |
