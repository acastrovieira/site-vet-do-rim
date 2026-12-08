# REL-FIX-040 — Guardrail do `dependabot.yml`: o padrão do grupo passa a ser comparado sem diferença de maiúscula e minúscula, como o Dependabot faz (só teste)

**Status:** Done (2026-12-08; mesclada pelo PR #105, merge `f1d4375`; gate do `@qa` PASS; CI do PR: run `47970249881` (`pull_request`, cabeça `10c59ff`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1962 testes, `src/lib/**` 94.92%, 94.35% e 95.02% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC) · **Data:** 2026-12-08
**Origem:** item **B-74** de `docs/plano-conclusao-2026-12.md:132`; achado **A13** do gate da `REL-FIX-017` (`docs/qa/gates/REL-FIX-017-groups-of-recusa-forma-de-grupo-nao-reconhecida-no-dependabot.yml:162`), **RISK-B53-07** da `REL-FIX-029` (`docs/stories/REL-FIX-029.guardrail-do-dependabot-recusa-forma-nao-reconhecida-no-corpo-do-grupo.md:367`) e **QA-P10** do gate da `REL-FIX-029` (`docs/qa/gates/REL-FIX-029-guardrail-do-dependabot-recusa-forma-nao-reconhecida-no-corpo-do-grupo.yml:169`, nota `b_74_nota` em `:549`).
**Executor:** `@dev` (teste) e `@qa` (mutações e gate) · **Estimativa:** **0,15 d** (decidida pelo `@po`, D4; a linha dizia 0,1 d). Palpite, não medido.
**Dependência:** `REL-FIX-010`, `REL-FIX-017` e `REL-FIX-029`, as três Done e no `main`. Árvore do levantamento: `main` em `3eb34fb`.
**Numeração:** `REL-FIX-040` indicada pelo orquestrador.
**Sem banco, sem migration, sem E2E, sem tela, sem código do app (`web/src`).** Muda um arquivo de teste (`web/tests/unit/guardrails/dependabot.test.ts`). O `.github/dependabot.yml` **não** muda: está certo.

## Problema

### Em linguagem simples (para o dono)

O **Dependabot** é o robô do GitHub que, toda segunda-feira, olha as bibliotecas de que o site depende e abre um pedido de atualização (um *pull request*, PR). O arquivo `.github/dependabot.yml` pode juntar várias atualizações num **grupo**. Um grupo pode dizer, por **padrão** (`patterns`), quais bibliotecas entram nele (`*` vale por "qualquer coisa").

A biblioteca de testes de navegador, `@playwright/test`, **não pode entrar em grupo**: o CI roda os testes numa imagem Docker cuja versão tem de ser igual à do pacote, e a troca da imagem é manual (`docs/runbooks/atualizacao-playwright-ci.md`). Se o pacote cair num grupo, o PR do grupo fica vermelho e segura as outras atualizações. Por isso existe um teste que lê o `dependabot.yml` e reprova se algum grupo pegar o `@playwright/test`.

**O buraco:** o teste compara o padrão com o nome do pacote **diferenciando maiúscula de minúscula**. Se alguém escrever `patterns: ["@Playwright/*"]`, o teste diz "esse padrão não pega `@playwright/test`" e passa. Mas o Dependabot **não diferencia**: confirmei no código dele (seção "Fonte") que ele passa tudo para minúscula antes de comparar. Resultado: o grupo pegaria o pacote, o PR ficaria vermelho, e o teste que existe para impedir isso estaria verde. Hoje o arquivo não tem nenhum `patterns`, então **nada está errado agora**; o risco é de edição futura, e o teste é a rede de proteção.

### No código (conferido em `3eb34fb`)

- `web/tests/unit/guardrails/dependabot.test.ts:53-54`, `globMatches(pattern, name)`: monta uma expressão regular do padrão (`*` vira `.*`, o resto é escapado) e testa contra `name` **sem a opção de ignorar caixa**. É a única comparação do arquivo.
- `:249-254`, dentro de `analyze(text)`: `capturing` usa `globMatches(pattern, PACKAGE)` em dois filtros: `patterns` (`:251`, o grupo captura se algum item casa) e `exclude-patterns` (`:252`, o grupo deixa de capturar se algum item casa). `PACKAGE` é a constante minúscula `'@playwright/test'` (`:43`).
- `:254-256`, `unquoted`: confere o item de exclusão com `unquote(item) === PACKAGE`, ou seja, **nome exato, com caixa**, entre aspas.
- Comentários que dizem que a caixa não foi tratada: `:26` ("o que NÃO lê: ... a caixa do nome do pacote (B-74)") e `:35` ("o `?` não foi conferido; a caixa, na B-74"). `:8-11` descreve a regra de captura "lida em 2026-12-06" sem falar de caixa.
- O G1 (`:280-297`) lê o arquivo real; o G2 (`:299-337`) autotesta o detector com a tabela `cases` (`:308-327`) e a mensagem; nenhuma amostra tem padrão com maiúscula.
- Só `dependabot.test.ts` lê o `dependabot.yml` como fonte (o `ci-workflows.test.ts:706` só cita o arquivo num comentário).

## Reprodução por execução (2026-12-08, Node 22.23.5, `3eb34fb`)

**Método.** Cópia `git archive HEAD` fora da árvore (`web/node_modules` por link simbólico). O `dependabot.yml` da cópia teve o bloco `exclude-patterns` do grupo `development-minor-patch` trocado por `patterns` com maiúscula; `node --test tests/unit/guardrails/dependabot.test.ts` dentro de `web/`. Scripts e saída em `/tmp/claude-0/s/933048846366/scratchpad/sm-b74/` (`battery.py`, `battery.out`).

**Resultado principal.** Com `patterns: ["@Playwright/*"]` no grupo `development-minor-patch` e **sem** exclusão:

| Verificação | Resultado |
|---|---|
| `node --test .../dependabot.test.ts` (13 testes, G1 e G2 inclusos) | **13/13 passam, saída 0** |
| `npm run lint` (em `web/`) | **saída 0** |
| `npm run typecheck` (em `web/`) | **saída 0** |

Ou seja, o teste inteiro, o lint e o typecheck passam com o arquivo que o Dependabot trataria como grupo que captura o pacote. (O lint e o typecheck não leem o `.yml`; ficam verdes por construção. A única rede é o G1.)

**Variações medidas (G1 do arquivo de teste, cada linha em cópia nova):**

| Id | Corpo do grupo `development-minor-patch` (no lugar da exclusão) | G1 hoje | O que o Dependabot faz (fonte) |
|---|---|---|---|
| S0 | exclusão `"@playwright/test"` (o arquivo atual) | passa | exclui: verde certo |
| C0 | nada | reprova | captura: reprova certo (controle) |
| C1 | `patterns: ["@playwright/*"]` minúsculo | reprova | captura: reprova certo (controle) |
| **C2** | `patterns: "@Playwright/*"` | **passa** | **captura** (lacuna) |
| **C3** | `patterns: "@PLAYWRIGHT/TEST"` | **passa** | **captura** (lacuna) |
| **C4** | `patterns: "@Playwright/Test"` | **passa** | **captura** (lacuna) |
| **C5** | `patterns: "*Playwright*"` | **passa** | **captura** (lacuna) |
| **C6** | `patterns: "@playwright/TEST*"` | **passa** | **captura** (lacuna) |
| **C7** | `patterns: ["@Playwright/*"]` em fluxo | **passa** | **captura** (lacuna) |
| C8 | `patterns: "@Playwright/*"` mais exclusão exata `"@playwright/test"` | passa | exclui: verde certo |
| E1 | exclusão `"@Playwright/Test"` (sem `patterns`) | **reprova** | exclui; o teste dá **alarme falso** |
| E2 | exclusão `"@PLAYWRIGHT/*"` | **reprova** | exclui; o teste dá **alarme falso** |
| E3 | exclusão `"@playwright/*"` (curinga, minúsculo) | passa | exclui: verde certo |

(Na tabela, `patterns: "..."` abrevia a lista em bloco `patterns:` com um item entre aspas, como no arquivo; C7 é a forma `[...]` na mesma linha.)

Resumo: **seis formas de padrão com maiúscula (C2 a C7) passam e deveriam reprovar** (lacuna de captura); **duas formas de exclusão com maiúscula (E1 e E2) reprovam** e o Dependabot as aceitaria (alarme falso, sentido seguro). O arquivo atual (S0) e os controles C0, C1, C8 e E3 estão certos.

**Outras diferenças de caixa notadas (não entram, sentido seguro):** `dependency-type: Production` (ou `Development`) é lido pelo teste como "não é `production`", portanto grupo que captura; no Dependabot a comparação é exata (`== "production"`/`"development"`, fonte abaixo, `dependency_group.rb:128-132`), e valor com maiúscula não casa com nada. Alarme falso, nunca buraco. O teste também trata `patterns: []` como "vale para tudo" (`:250`, leitura conservadora); no Dependabot `patterns: []` não casa nada (`dependency_group.rb:111-113`). Também sentido seguro.

## Fonte: como o Dependabot casa `patterns` e `exclude-patterns`

**Código do `dependabot-core`, `main` em `d516f7f80ab321e19fdcdb5c4f630b5bcad0f461`** (obtido por `git ls-remote https://github.com/dependabot/dependabot-core.git refs/heads/main` e por `raw.githubusercontent.com` nesse commit, em 2026-12-08; a rede liberou o GitHub bruto e bloqueou só a API `api.github.com` e o `.atom`):

- `common/lib/wildcard_matcher.rb:13-17` (sha256 `5ced8a52c3d9d09712ceb5625fb0be334127c14bdc00055a788f84ca39fa9acf`):

  ```ruby
  regex_string = "a#{wildcard_string.downcase}a".split("*")
                                                .map { |p| Regexp.quote(p) }
                                                .join(".*").gsub(/^a|a$/, "")
  regex = /^#{regex_string}$/
  regex.match?(candidate_string.downcase)
  ```

  O padrão **e** o nome do pacote passam por `downcase` antes da comparação; `*` vira `.*`; o resto é escapado por `Regexp.quote` (portanto `?` é literal, não curinga).
- `common/lib/dependabot/dependency_group.rb:64-70` e `:108-122` (sha256 `13ed559b159dfa67bf9c47b681716dc2001318c95df34532b489dd28ce703b7f`): `contains?` devolve falso se algum item de `exclude-patterns` casa (`matches_excluded_pattern?`, `:117-121`), senão exige `patterns` ausente (`nil`, vale para tudo) ou algum item casando (`matches_pattern?`, `:109-114`), e `dependency-type` igual a `"production"` ou `"development"` **por igualdade exata** (`:125-133`). Os dois `any?` usam `WildcardMatcher.match?`.

**Conferência por execução.** Rodei em Ruby 3.3.6 uma cópia literal do método `WildcardMatcher.match?` (sem as assinaturas do Sorbet) contra `@playwright/test`: `@Playwright/*`, `@PLAYWRIGHT/TEST`, `@Playwright/Test`, `*Playwright*`, `@playwright/TEST*` dão **true**; `@playwright/tests` e `@playwright/tes?` dão **false** (`/tmp/claude-0/s/933048846366/scratchpad/sm-b74/wm_run.rb`, saída em `wm_run.out`). **Diferencial** entre o `globMatches` do teste com os dois lados em minúsculas e esse método Ruby: 11.111 padrões (todas as cadeias de até 4 caracteres de `@ a A b * ? . / [ $` mais o vazio) contra 13 nomes = 144.443 pares, **0 divergências** (`diff.js`, `diff.rb`).

**Documentação do GitHub** (`https://docs.github.com/en/code-security/dependabot/working-with-dependabot/dependabot-options-reference`, lida em 2026-12-08): diz só que `patterns` e `exclude-patterns` aceitam `*` como curinga e que o item excluído vence o incluído. **Não fala de caixa**; a documentação, portanto, não prova nada nem num sentido nem no outro. A prova é o código acima.

**O que a fonte não prova:** que o serviço do Dependabot em produção hoje roda exatamente esse commit (é a `main` de hoje; o serviço publicado pode estar atrás ou adiante). Registrado em "Não conferido".

## Valor

Fecha a última brecha conhecida de captura do guardrail do `@playwright/test` (a `REL-FIX-017` fechou as formas de grupo; a `REL-FIX-029`, a forma do arquivo; esta fecha a caixa do padrão). Custo: uma função, uma tabela de amostras e uma frase de mensagem, só em teste. Prioridade **baixa** (hoje não há `patterns` no arquivo).

## Desenho (proposta do `@sm`; a decisão é do `@po`, D1)

**Recomendado, A: captura sem caixa, exclusão com caixa exata.** Um padrão de `patterns` captura se casar com o nome do pacote **depois de passar o padrão e o nome para minúsculas** (`toLowerCase`, o espelho do `downcase` do Ruby). Os itens de `exclude-patterns` seguem sendo comparados **com caixa** (como hoje, `:252`, curinga `*` incluído), e `unquoted` (`:254-256`) fica como está. Assim:

- o buraco C2 a C7 fecha (reprova no G1);
- E1 e E2 continuam reprovando, mesmo que o Dependabot as aceitasse: o alarme falso é a direção segura, empurra quem edita a escrever o nome em minúsculas (o conserto de `FIX`, `:44-47`, já manda `- "@playwright/test"`) e não amarra o teste a um detalhe do código de terceiros que pode mudar;
- é o que a linha B-74 pede ("o padrão que casa sem caixa passa a ser captura; a exclusão continua exigindo o nome exato").

Forma mínima: uma função nova `globMatchesAnyCase = (pattern, name) => globMatches(pattern.toLowerCase(), name.toLowerCase())`, usada **só** em `:251`; `globMatches` e a linha `:252` não mudam. Usar `toLowerCase`, **não** `toLocaleLowerCase` nem a opção `i` da expressão regular (locale turco mudaria o `I` de `@PLAYWRIGHT`; a opção `i` seria mais fácil de aplicar por engano também à exclusão).

**Alternativas e por que não:**

| Alt | O que é | Por que não (ou quando valeria) |
|---|---|---|
| B | sem caixa **nos dois lados** (exclusão também), espelho exato do Dependabot | Elimina E1 e E2, mas aceita `"@PLAYWRIGHT/TEST"` na exclusão com base num código de terceiros lido em um dia; se o Dependabot mudar, o buraco é silencioso. Também deixa `unquoted` (exato) incoerente. Valeria se o `@po` quiser zero alarme falso. |
| C | recusar por forma qualquer maiúscula em `patterns`/`exclude-patterns` do bloco `/web` (entra no `unrecognized`) | Reprova mais do que a captura (grupo que não pega o pacote também), muda a gramática da `REL-FIX-029` (90 fontes, mensagem) e o custo passa de 0,1 d. Valeria só se o `@po` preferir proibir a discussão. |
| D | só atualizar os comentários `:26` e `:35` e registrar a fonte | Não fecha a lacuna (C2 a C7 seguem passando). |

**Limites de A** (declarados): (1) vale para o commit `d516f7f` do `dependabot-core` (seção Fonte); (2) a exclusão com caixa diferente dá alarme falso (E1, E2), de propósito; (3) só considera `patterns`, `exclude-patterns` e `dependency-type` como hoje; `update-types` e `applies-to` continuam fora da regra de captura; (4) `PACKAGE` é ASCII em minúsculas, então dobrar caixa de Unicode (Kelvin, `İ`) não importa para o pacote; (5) o G1 continua lendo só o bloco npm de `/web`.

**O teste só pode importar o que já importa hoje** (`dependabot.test.ts:36-39`): `node:assert/strict`, `node:fs` (`readFileSync`), `node:path` (`resolve`) e `node:test`. `toLowerCase` é do `String`, não precisa de import. Nada de `typescript`, de `src/`, de `scripts/`, nem de outro teste; `guardrails-sem-import.test.ts` (`ALLOWED_RUNTIME_MODULE`, `:14`) tem de continuar verde sem edição.

## O que já existe e fica como está

- `globMatches` (`:53-54`), a linha de `exclude-patterns` (`:252`), `unquoted` (`:254-256`), a regra do nome de grupo, a forma do arquivo (REL-FIX-029) e as mensagens atuais **por prefixo**: qualquer texto novo entra só por acréscimo.
- O `.github/dependabot.yml`, o G1 sobre o arquivo real (verde hoje) e os 13 testes atuais (nenhum afrouxado, removido ou pulado).
- O resíduo da B-13 (PR individual do `@playwright/test` na próxima execução real do Dependabot) segue na B-13.

## Critérios de Aceitação

1. **AC1 (padrão com caixa diferente é captura):** `analyze` passa a tratar como captura um grupo que não é `production` cujo item de `patterns` casa `@playwright/test` **ignorando caixa**. Amostras no G2 (tabela nova, por acréscimo, mesma forma `sample(...)` do `:300`): P1 `["@Playwright/*"]`, P2 `"@PLAYWRIGHT/TEST"`, P3 `"@Playwright/Test"`, P4 `"*Playwright*"`, P5 `"@playwright/TEST*"` (bloco e fluxo) devolvem `capturing = ['dev']`. Hoje devolvem `[]` (medido: C2 a C7).
2. **AC2 (a exclusão continua com caixa exata):** com a mesma regra, P6 (`patterns: ["@Playwright/*"]` mais exclusão `"@playwright/test"`) devolve `[]`; P7 (exclusão `"@Playwright/Test"`, grupo que captura tudo) devolve `['dev-all']`; P8 (exclusão `"@PLAYWRIGHT/*"`) devolve `['dev-all']`; P9 (exclusão `"@playwright/*"`) devolve `[]`. O comentário do teste diz que isso é de propósito (alarme falso, sentido seguro; limite 2 do desenho).
3. **AC3 (sem captura em excesso):** P10 `"@Playwright/Tests"`, P11 `"@Types/*"` e P12 `"@playwright/tes?"` (o `?` é literal) devolvem `[]`; P13 (padrão com maiúscula em grupo `dependency-type: production`) devolve `[]`; P14 (`patterns: ["x", "@Playwright/*"]`, o casamento no segundo item) devolve `['dev']`; P15, o controle minúsculo `["@playwright/*"]`, segue devolvendo `['dev']`. **Acréscimo do `@po` (burlas e Unicode, medidas contra o `WildcardMatcher` em Ruby):** P16 `"@playwr\u0131ght/test"` (i sem ponto), P17 `"@playwright/te\u017Ft"` (s longo) e P18 `"@playwr\u0130ght/*"` (I com ponto) devolvem `[]` (o Ruby dá falso nos três; P16 e P17 matam a comparação por `toUpperCase`, P17 a opção `iu` da regex, M16 e M17); P19 `'@PlayWright/*'` (aspas simples) e P20 (lista em bloco `"x"`, `"*/Test"`) devolvem `['dev']`. No fonte do teste, os três caracteres fora do ASCII entram **só por escape** `\u` (AC10).
4. **AC4 (falha com a causa e o conserto):** a asserção `capturing` do G1 (`:290-295`) continua usando a mensagem de hoje **como prefixo** e passa a acrescentar, quando algum padrão do grupo só casa ignorando caixa, o **texto do padrão** (a linha, por exemplo `- "@Playwright/*"`) e a frase de que o Dependabot compara sem caixa (`WildcardMatcher`, `dependabot-core` `d516f7f`) com o conserto: escrever o padrão para que não case o pacote, ou excluir `- "@playwright/test"` (minúsculas, entre aspas). A mensagem sai de uma função pura (como `unrecognizedShapeMessage`, `:262`) conferida no G2 por peças (`'sem caixa'`, o texto do padrão, `'Conserto'`, `'@playwright/test'`) e com no máximo 600 caracteres **por grupo, contando só o acréscimo**. **Acréscimo do `@po` (divergência 2):** quando o grupo captura porque um item de `exclude-patterns` só casa ignorando caixa (E1, E2), a mesma função acrescenta o texto do item e a frase de que o teste compara a exclusão com **caixa exata** de propósito (peça `'caixa exata'`), com o conserto: escrever `- "@playwright/test"` em minúsculas. Sem padrão nem exclusão que só casam ignorando caixa (C0, C1), o acréscimo é a cadeia vazia e a mensagem fica igual à de hoje (conferido no G2). **Número de linha na mensagem não entra** (é da B-81; D2).
5. **AC5 (reprodução fecha, por execução):** em cópia `git archive HEAD` fora da árvore, com o `dependabot.yml` trocado por C2, C3, C4, C5, C6 e C7 (um por vez), `node --test tests/unit/guardrails/dependabot.test.ts` termina **vermelho no G1** com a mensagem do AC4; com C8 e E3, **verde**; com E1 e E2, **vermelho** (alarme falso aceito, AC2). O arquivo real de `3eb34fb` continua **verde** (13/13 hoje; passam a ser os 13 de hoje mais os novos), sem edição do `.yml` (`git diff origin/main -- .github` vazio). **Acréscimo do `@po` (P21, mata o M14):** um teste lê o `dependabot.yml` real, troca o bloco `exclude-patterns` do `development-minor-patch` por C2 (`patterns:` com `- "@Playwright/*"`), **confere que a troca aconteceu** (o texto muda) e espera `capturing` igual a `['development-minor-patch']`, `unrecognized` vazio e a mensagem do AC4 com `"@Playwright/*"`; o G1 e esse teste usam o mesmo `analyze` (sem cópia da regra).
6. **AC6 (nada afrouxado):** `git diff -U0` do arquivo de teste mostra `-` apenas na linha `:251` (a chamada nova), na asserção `capturing` do G1 (`:290-295`, só para acrescentar o texto do AC4 depois de `${FIX}`; correção do `@po`: sem isso o AC4 não cabe no AC6), nos comentários `:26` e `:35` (que deixam de dizer "caixa na B-74" e passam a citar a fonte e esta story) e, se preciso, em `:8-11` (a regra de captura citada); **todo o resto só `+`**. Nenhum `skip`/`todo`/`only`; `grep -c '^test('` sobe de 13 para **pelo menos 14**; `grep -c 'assert\.'` só cresce; nenhuma amostra existente (G2, tabelas da `REL-FIX-029`) editada.
7. **AC7 (casa):** `dependabot.test.ts` continua importando só os quatro módulos de `:36-39`; `guardrails-sem-import.test.ts` verde sem edição; o cabeçalho de guardrail (`:1-4`) intacto.
8. **AC8 (mutantes):** cada mutante da tabela abaixo, aplicado **um por vez** a uma cópia `git archive HEAD` fora da árvore, deixa vermelho ao menos um teste de `dependabot.test.ts`, exceto os marcados equivalentes; o `@dev` registra o `pass/tests` e o teste que falhou.
9. **AC9 (gate de saída):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK."; total de testes sobe em **pelo menos 1** em relação à base (a de `3eb34fb`; medir antes). `npm run check:predeploy` recomendado. `git status --porcelain` limpo ao fim, e `git diff --stat` mostra só o arquivo de teste, esta story e, no fim, o gate do `@qa` e o plano (do orquestrador).
10. **AC10 (sem invisível, sem PII):** nenhum arquivo tocado tem caractere invisível literal (conferir com o `rg -nP` da `REL-FIX-031` AC10); as amostras são YAML sintético; nenhum `console.*` novo; nenhum arquivo escrito fora de `web/tests/unit/`.

## Mutantes que `@dev` e `@qa` devem matar

Sobre o fonte do teste depois da implementação (`A` = `globMatchesAnyCase` e seu uso em `:251`). Cada um em cópia, um por vez.

| Id | Mudança | Esperado | Quem mata |
|---|---|---|---|
| M1 | desfazer A: `:251` volta a `globMatches(pattern, PACKAGE)` | vermelho | AC1 (P1 a P5) |
| M2 | A só em minúsculas no **padrão**, não no nome | **equivalente** (`PACKAGE` já é minúsculo); registrar como equivalente, a menos que o `@po` peça `assert.equal(PACKAGE, PACKAGE.toLowerCase())` (D5) | — |
| M3 | A também em `:252` (exclusão sem caixa) | vermelho | AC2 (P7, P8) |
| M4 | trocar `toLowerCase` por `toLocaleLowerCase('tr')` | vermelho | P2 (`@PLAYWRIGHT` tem `I`) |
| M5 | A usa a opção `i` da regex em vez de dobrar o padrão, **e** a aplica também à exclusão | vermelho | AC2 (P7, P8) |
| M6 | A casa por `name.includes(pattern.toLowerCase())` (sem curinga) | vermelho | P4, P5 (curinga) e P11 |
| M7 | A só dobra caixa se o padrão começa por `@` | vermelho | P4 (`*Playwright*`) |
| M8 | A vale também no grupo `production` (o filtro `:249` some) | vermelho | P13 |
| M9 | `patterns.some` vira só o primeiro item | vermelho | P14 |
| M10 | `?` vira curinga em A | vermelho | P12 |
| M11 | A casa `@types/*` por prefixo `@` | vermelho | P11 |
| M12 | a mensagem perde o texto do padrão, ou `'sem caixa'`, ou `'Conserto'` | vermelho | AC4 (teste da mensagem) |
| M13 | o prefixo da mensagem antiga muda | vermelho | os testes atuais do G1/G2 que conferem `DEPENDABOT`, `captura ${PACKAGE}` |
| M14 | A deixa de valer no caminho do arquivo real (por exemplo, `analyze` duplicado para o G2) | vermelho | P21 (AC5, teste sobre o texto real com C2) |
| M15 | `unquoted` passa a ignorar caixa (`unquote(item).toLowerCase() === PACKAGE`) | **a medir**; se ficar verde, registrar como equivalente com o motivo (item de padrão sem aspas já é recusado pelo passo 2 da forma, antes do `unquoted`; o `@po` mediu B13, `- @Playwright/*` sem aspas: reprova em `unrecognized`) | — |
| M16 (`@po`) | A compara por `toUpperCase` nos dois lados | vermelho | P16, P17 |
| M17 (`@po`) | A usa a opção `iu` da regex só em `patterns` | vermelho | P17 (`\u017F` dobra para `s` com `u`) |
| M18 (`@po`) | a função da mensagem perde a parte da exclusão com caixa exata (E1, E2) | vermelho | AC4 (peça `'caixa exata'`) |
| M19 (`@po`) | o acréscimo da mensagem aparece também sem caso de caixa (C0, C1) | vermelho | AC4 (acréscimo vazio) |

O `@qa` ainda aplica, no `.yml` da cópia, C2 a C7, E1 e E2 (AC5) e confere o G1 pelo número do grupo e pelo padrão na mensagem.

## Tarefas (TDD)

- [x] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story inteira, `dependabot.test.ts:1-60`, `:240-337` e o gate da `REL-FIX-029` (QA-P10, `:169`, `:549`).
- [x] Cópia `git archive HEAD` fora da árvore, `web/node_modules` por link; medir a base: `dependabot.test.ts` 13/13 e suíte inteira (anotar o total).
- [x] **Vermelho:** escrever o teste novo (tabela P1 a P20 e o P21 sobre o arquivo real) com `analyze` ainda sem A; ver P1 a P5, P14, P19, P20 e P21 vermelhos, os outros verdes.
- [x] **Verde:** implementar A e trocar só `:251`; ver tudo verde; conferir que o `@playwright/test` do arquivo real segue verde.
- [x] **Mensagem (vermelho e verde):** teste da mensagem (peças do AC4) e a função pura; ligar ao G1 por acréscimo.
- [x] Atualizar os comentários `:26`, `:35` (e `:8-11` se couber): fonte `d516f7f`, "captura sem caixa, exclusão com caixa", B-74 → esta story.
- [x] Aplicar M1 a M19 em cópia, um por vez, e a bateria C2 a C7, C8, E1 a E3 no `.yml` da cópia; registrar.
- [x] Conferir AC6, AC7, AC10 (`git diff -U0`, contagens, `rg` dos invisíveis).
- [x] Da raiz: `npm run lint`, `npm run typecheck`, `npm test` (procurar "Piso de cobertura: OK.").
- [x] Marcar as caixas, preencher a File List e o Dev Agent Record.

## Riscos

1. **Alarme falso aceito de propósito** (E1, E2): quem escrever a exclusão com maiúscula verá o G1 vermelho mesmo com o Dependabot a aceitando. Custo baixo (a mensagem manda escrever em minúsculas); documentado no comentário e no AC2.
2. **Fonte de terceiros muda.** O `WildcardMatcher` é lido em `d516f7f`; se o Dependabot um dia voltar a comparar com caixa, A passa a dar alarme falso (sentido seguro). Se passar a ignorar caixa também na exclusão, nada muda no teste (alarme falso só).
3. **Teste passa pela razão errada.** P2 existe para o `I` de `@PLAYWRIGHT` (M4); P11 e P12 para impedir A de virar "casa tudo" (M6, M10, M11). O AC8 pede o teste que falhou, não só "ficou vermelho".
4. **Conflito com a B-81** (mensagem do G1): as duas stories mexem em mensagens do mesmo arquivo. Esta só acrescenta ao fim da mensagem de `capturing`; a B-81 mexe na lista de linhas recusadas e na asserção (i). Sem sobreposição de linhas hoje; quem entrar depois reconcilia o `git diff`.
5. **Contagem de testes** muda sozinha se outra story entrar antes: o AC9 usa "pelo menos" e diferença.
6. **Escrita à mão de maiúsculas na story/teste:** acentos e `\u` viram literais em algumas ferramentas; o AC10 pede conferência por comando.
7. **(`@po`) Unicode de versão diferente.** O `toLowerCase` do Node 22.23.5 e o `downcase` do Ruby 3.3.6 divergem em 55 pontos de código (versões do Unicode); nenhum deles vira ASCII. Só U+0130 e U+212A têm minúscula com ASCII, e dão o mesmo nos dois (medido em todo o Unicode, seção "Validação do `@po`"). Sem efeito para `@playwright/test`.

## Fora de escopo

- Qualquer mudança em `.github/dependabot.yml`, em `web/src`, `supabase/`, workflows ou `.aiox-core/`.
- Editar o plano, os gates ou as stories anteriores (do orquestrador e do `@qa`).
- `dependency-type` com maiúscula e `patterns: []` (alarmes falsos de sentido seguro, notados na reprodução); `update-types` e `applies-to` na regra de captura (REL-FIX-029).
- Número da linha e motivo por linha na mensagem de recusa e a mensagem de (i): **B-81**.
- O resíduo da B-13 (PR individual real) e qualquer prova com o Dependabot de verdade.
- `patterns` ou `exclude-patterns` como escalar na mesma linha (`patterns: "@Types/*"`): o teste lê lista vazia e trata o grupo como "vale para tudo" (alarme falso, sentido seguro; medido pelo `@po`, L7); o Dependabot lê como lista de um item (`string_array_rule`, `dependency_group.rb:166-175`). Fora, como os dois da reprodução (D6).
- **Linha nova no plano:** nenhuma (D6 do `@po`: sem B-96).

## Não conferido

- Que o serviço do Dependabot em produção usa o mesmo `WildcardMatcher` do commit `d516f7f` (a fonte é a `main` de 2026-12-08). Nenhuma execução real do Dependabot.
- A documentação do GitHub não menciona caixa; não achei outra página oficial que a mencione (busquei só na página de opções, `dependabot-options-reference`).
- Se o GitHub Enterprise Server ou outro hospedeiro usa outra versão (o projeto usa github.com; não conferi).
- `?` literal: provado pelo código (`Regexp.quote`) e pela execução em Ruby; **não** provado contra o serviço real.
- `lint` e `typecheck` com o teste alterado: só depois da implementação; mediu-se aqui apenas o estado de hoje (saída 0 com o `.yml` trocado).
- Plataformas além de Linux e Node 22.23.5; CI (jobs "Quality Gates", E2E): não rodado.
- Se o `dependabot.test.ts` precisa de teste que rode `analyze` sobre o texto de C2 além do G2 (M14); o `@dev` decide ao implementar, com o `@qa` conferindo.

## Invariantes respeitados

Conferidos contra `.claude/CLAUDE.md`: (1) **migrations append-only**: nenhuma tocada; (2) **tenancy**: sem dado clínico, rota nem banco; (3) **service role**: não usada; (4) **cron**: não tocado; (5) **calculadoras não homologadas**: não tocadas; (6) **nada em produção sem runbook**: só teste unitário, sem credencial e sem rede em tempo de teste (a fonte foi lida na redação da story, fora do teste); (7) **sem PII**: amostras sintéticas e nomes de pacote públicos. Constituição: III (story-driven), IV (sem invenção: toda afirmação acima tem fonte, medida ou está em "Não conferido"), V (qualidade: gate de saída `lint`, `typecheck`, `test`).

## File List (prevista)

- `web/tests/unit/guardrails/dependabot.test.ts` (função `globMatchesAnyCase`, linha `:251`, asserção `capturing` do G1 por acréscimo, tabela de amostras P1 a P20, teste P21 sobre o arquivo real, teste da mensagem, comentários `:26`, `:35`, `:8-11`)
- `docs/stories/REL-FIX-040.dependabot-padrao-sem-caixa.md` (esta story: caixas, File List, Dev Agent Record, Change Log, Status)
- no fim, pelo orquestrador e pelo `@qa`: `docs/qa/gates/REL-FIX-040-...yml` e `docs/plano-conclusao-2026-12.md` (B-74 Concluída)

Nenhum arquivo de `web/src`, `supabase/`, `.github/` nem `.aiox-core/` muda.

## Decisões abertas para o `@po` (propostas do `@sm`; decididas em "Decisões do `@po`", que prevalece)

| # | Decisão | Proposta do `@sm` | Motivo |
|---|---|---|---|
| D1 | Desenho: A (captura sem caixa, exclusão exata), B (os dois lados sem caixa), C (recusar maiúscula por forma) ou D (só comentário) | **A** | Fecha o buraco medido e é a leitura da linha B-74; alarme falso é o sentido seguro; não amarra o teste ao código de terceiros. |
| D2 | A mensagem do G1 leva o **texto** do padrão (a linha) e não o **número** da linha | **Texto sim, número não** | O número é da B-81 (mexe no tipo que `fileShapeProblems` devolve); o texto do padrão basta para achar a linha num arquivo de 60 linhas. A linha B-74 pede "com a linha e o conserto": entendi "linha" como o texto. |
| D3 | A fonte (código do `dependabot-core` em `d516f7f`) basta, ou o `@po` quer esperar a execução real do Dependabot (B-13)? | **Basta** | Dá o sentido (sem caixa) e foi reproduzida em Ruby; a execução real fica na B-13. |
| D4 | Estimativa | **0,15 d** (a linha diz 0,1 d) | Tabela de 15 amostras, mensagem pura com teste e 15 mutantes; se D2 = "só o prefixo, sem frase nova", 0,1 d basta. |
| D5 | Fixar `PACKAGE === PACKAGE.toLowerCase()` por teste (mata o M2, hoje equivalente) | **Não** | `PACKAGE` é constante do arquivo; um `assert` a mais só trava edição futura legítima. |
| D6 | Abrir **B-96** para os dois alarmes falsos de sentido seguro (`dependency-type` com maiúscula, `patterns: []`) | **Não** | Nenhum buraco; só ruído em edição improvável. Reabrir se alguém os tropeçar. |

## Validação do `@po`

**Veredito: GO, 8/10** (2026-12-08, Pax). Story só de teste, bem levantada: a reprodução, a fonte e o diferencial do `@sm` conferem por execução. O `@po` achou um conflito entre o AC4 e o AC6 (a mensagem nova exige mexer na asserção do G1, que o AC6 proibia), deu ao M14 um teste que o mate (P21), acrescentou amostras de Unicode que matam comparações erradas (M16, M17) e fez a mensagem explicar o alarme falso da exclusão (divergência 2).

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Título claro e objetivo | PASS | Diz o que muda (padrão comparado sem caixa) e que é só teste |
| 2 | Descrição completa | PASS | Problema em linguagem simples e no código; linhas conferidas nesta árvore (`globMatches` `:53-54`, filtros `:251-252`, `unquoted` `:254-256`, mensagem `:262`, G1 `:280`, G2 `:299`; 13 testes) |
| 3 | ACs testáveis | PARCIAL (corrigido pelo `@po`) | O AC4 manda acrescentar texto à asserção `capturing` do G1, e o AC6 só permitia `-` em `:251` e nos comentários: as duas não cabiam juntas. O M14 não tinha teste que o matasse dentro da suíte. Corrigidos: AC3 (P16 a P20), AC4 (limite por grupo, parte da exclusão, acréscimo vazio), AC5 (P21), AC6 (linhas do G1) |
| 4 | Escopo (dentro e fora) | PASS | Um arquivo de teste; `.yml`, `web/src`, B-81 e B-13 fora. O `@po` acrescentou ao "Fora de escopo" o escalar na mesma linha (L7) |
| 5 | Dependências | PASS | `REL-FIX-010`, `REL-FIX-017` e `REL-FIX-029` Done; citações do gate da `REL-FIX-017` (`:162`), da story `REL-FIX-029` (`:367`) e do gate da `REL-FIX-029` (`:169`, `:549`) conferidas |
| 6 | Estimativa | PASS (ajustada) | 0,15 d (D4) |
| 7 | Valor | PASS | Fecha a última brecha conhecida de captura do `@playwright/test` no guardrail |
| 8 | Riscos | PASS | Riscos 1 a 6 certos; o `@po` acrescentou o 7 (Unicode de versão diferente entre Node e Ruby) |
| 9 | Critério de pronto | PASS | `lint`, `typecheck`, `test` com "Piso de cobertura: OK.", testes do arquivo 13 → pelo menos 14, mutantes com `falhou/total` |
| 10 | Alinhamento com o plano | PARCIAL (corrigido) | Divergências (a) a (d) do `@sm` confirmadas; a linha B-74 fala em "nome exato" e "se não houver fonte", e a fonte existe: texto novo em "Texto proposto para o plano" |

Executor `@dev`, gate `@qa`. Sem UI, sem segurança nova, sem banco, sem PII. CodeRabbit: não se aplica.

### Conferido por execução

Cópias `git archive HEAD` de `3324d5c` fora da árvore, `web/node_modules` por link, Node 22.23.5, Ruby 3.3.6; scripts e saídas no rascunho `po-b74/` da sessão (não versionado): `battery.mjs`, `cases-all.json`, `battery.out`, `wm.rb`, `wm2.rb`, `lowerdiff.mjs`, `diff2.mjs`, `diff2.rb`. O `.yml` da cópia foi restaurado e conferido por `diff` depois de cada bateria; a árvore ficou limpa.

1. **Reprodução:** base 13/13; com `patterns:` `- "@Playwright/*"` no lugar da exclusão do `development-minor-patch`, `node --test tests/unit/guardrails/dependabot.test.ts` dá **13/13**, saída 0. Confere com o `@sm`. S0, C0 a C8 e E1 a E3 no G1: mesmo resultado da tabela do `@sm`. `lint` e `typecheck` com o `.yml` trocado **não** refeitos (não leem o `.yml`).
2. **Fonte, conferida:** `git ls-remote` dá `main` do `dependabot-core` ainda em `d516f7f80ab321e19fdcdb5c4f630b5bcad0f461`; `common/lib/wildcard_matcher.rb` e `common/lib/dependabot/dependency_group.rb` baixados de `raw.githubusercontent.com` nesse commit têm os sha256 da story (`5ced8a52…`, `13ed559b…`); `wildcard_matcher.rb:13-17` e `contains?` `:65`, `matches_pattern?` `:109`, `matches_excluded_pattern?` `:117`, `matches_dependency_type?` `:125`, `string_array_rule` `:166-175` conferidos.
3. **Diferencial próprio** (`globMatches` com padrão e nome em minúsculas × cópia literal do `WildcardMatcher.match?` em Ruby): 88.741 padrões (todas as cadeias de até 4 caracteres de `@ p P t T * ? . / \ ^ $ ( |`, `İ`, `K` e `a`, que é a sentinela do código Ruby) contra 14 nomes = 1.242.374 pares, **0 divergências**. Minúsculas em todo o Unicode: `toLowerCase` do Node e `downcase` do Ruby divergem em 55 pontos (versão do Unicode), nenhum com resultado ASCII; os únicos não ASCII cuja minúscula contém ASCII são U+0130 (vira `i` mais U+0307) e U+212A (vira `k`), iguais nos dois.
4. **Burlas e casos legítimos no G1**, com o protótipo de A (`globMatchesAnyCase` só em `:251`, descartável, na cópia) e contra o Ruby (oráculo):

| Id | Corpo do grupo (no lugar da exclusão) | Ruby | Hoje | Com A |
|---|---|---|---|---|
| B1 | `"@pLaYwRiGhT/tEsT"` (caixa mista) | captura | verde (buraco) | vermelho |
| B2 | `'@PlayWright/*'` (aspas simples) | captura | verde (buraco) | vermelho |
| B3 | `patterns: ['x', "*TEST"]` (fluxo, segundo item) | captura | verde (buraco) | vermelho |
| B4 | `"@playwrİght/*"` (I com ponto) | não | verde | verde (certo) |
| B5 | `"@PLAYWR*"` | captura | verde (buraco) | vermelho |
| B6 | `"@playẞright/*"` (U+1E9E, ß maiúsculo) | não | verde | verde (certo) |
| B7 | bloco `"x"`, `"*/Test"` | captura | verde (buraco) | vermelho |
| B8 | `"@Playwright/Tes?"` (`?` literal) | não | verde | verde (certo) |
| B9 | `patterns: [ "@Playwright/*" , 'y' ]` (fluxo com espaços) | captura | verde (buraco) | vermelho |
| B10 | `"Kplaywright"` (Kelvin) | não | verde | verde (certo) |
| B11 | `patterns: "@Playwright/*"` (escalar) | captura | vermelho | vermelho |
| B12 | `patterns: '@PLAYWRIGHT/test'` (escalar) | captura | vermelho | vermelho |
| B13 | `- @Playwright/*` sem aspas | captura | vermelho (forma) | vermelho (forma) |
| B14 | `- "@Playwright/*" # x` | captura | vermelho (forma) | vermelho (forma) |
| L1 a L6 | `"@Types/*"`, `"ESLint*"`, `"Playwright*"`, `"@Playwright/Tests"`, `"@next/*"` mais `"React*"`, `"@Playwright/*"` mais exclusão `"@playwright/*"` | não | verde | verde (sem falso positivo) |
| L7 | `patterns: "@Types/*"` (escalar) | não | vermelho | vermelho (alarme falso já existente, fora de escopo) |

Também medidos em Node e Ruby: `"@playwrıght/test"` e `"@playwright/teſt"` dão falso no Ruby e em A, mas verdadeiro com `toUpperCase` nos dois lados, e o segundo também com a opção `iu` da regex (P16, P17; M16, M17). Com `toLocaleLowerCase('tr')`, `I` vira `ı` (M4 morre por P2).

### Divergência 2 do `@sm` (exclusão com caixa exata)

**Fica assim** (desenho A). A exclusão com maiúscula (E1, E2) reprova no teste e o Dependabot a aceitaria: é alarme falso, nunca buraco. Motivos: (1) é o que a linha B-74 pede; (2) relaxar a exclusão faria o teste confiar num detalhe de código de terceiros lido em um dia, e se o Dependabot passar a comparar a exclusão com caixa o buraco seria silencioso; (3) o conserto é trivial e já está no `FIX`. O custo real é confusão de quem edita ("eu excluí e reprova"); por isso o AC4 passa a explicar esse caso na mensagem (peça `'caixa exata'`), para ninguém afrouxar o teste por engano. "Exato" na linha quer dizer **caixa exata**: o curinga continua valendo na exclusão (E3, L6 verdes).

### Não conferido pelo `@po`

- A implementação: só o protótipo descartável de A (sem a mensagem); texto da mensagem e forma das tabelas são do `@dev`.
- Os mutantes M1 a M19 sobre o teste implementado; `npm test` da raiz, `lint` e `typecheck` (nada mudou em código).
- Que o serviço do Dependabot em produção roda `d516f7f` (como o `@sm`); nenhuma execução real.
- CI, outras plataformas além de Linux, Node 22.23.5 e Ruby 3.3.6.

## Decisões do `@po`

Prevalecem sobre as propostas do `@sm` e sobre o texto antigo da story onde houver conflito.

| # | Decisão | Motivo |
|---|---|---|
| D1 | **A**: captura sem caixa (`toLowerCase` nos dois lados, só em `:251`), exclusão com caixa exata (curinga vale) | Fecha os buracos medidos (C2 a C7, B1 a B3, B5, B7, B9) sem falso positivo nos legítimos (L1 a L6) e acerta os quatro casos Unicode contra o Ruby; B deixaria a exclusão depender de código de terceiros; C reprova grupo que não captura e muda a gramática da `REL-FIX-029`; D não fecha nada |
| D2 | **Texto do padrão sim, número da linha não** | O número é da B-81 (tipo de retorno de `fileShapeProblems`); o texto do padrão acha a linha num arquivo de 60 linhas. "Com a linha" da B-74 vale como o texto da linha; a linha corrigida diz isso |
| D3 | **A fonte basta** | Conferida pelo `@po` (mesmo commit, mesmos sha256, `main` ainda em `d516f7f`) e reproduzida em Ruby com 0 divergências em 1,24 milhão de pares; a execução real fica na B-13 |
| D4 | **0,15 d** | 20 amostras na tabela, o P21 sobre o arquivo real, a mensagem com duas partes e 19 mutantes; continua pequeno |
| D5 | **Não** fixar `PACKAGE === PACKAGE.toLowerCase()`; M2 fica **equivalente** | `PACKAGE` é constante e o nome no npm é minúsculo; A já passa o nome para minúsculas, então o assert só travaria edição sem pegar defeito |
| D6 | **Sem B-96** | Os três alarmes falsos de sentido seguro (`dependency-type` com maiúscula, `patterns: []`, escalar na mesma linha, L7) não abrem buraco e só aparecem em edição improvável; ficam no "Fora de escopo". Reabrir se alguém tropeçar |

**Arquivo que o `@dev` toca:** `web/tests/unit/guardrails/dependabot.test.ts` (13 → pelo menos 14 testes; `-` só nas linhas do AC6), mais esta story (caixas, File List, Dev Agent Record).

## Texto proposto para o plano

**Decisão do `@po`:** a linha B-74 precisa de correção (há fonte; "nome exato" é "caixa exata"; a mensagem leva o texto do padrão e explica a exclusão; estimativa 0,15 d). **Nenhuma linha nova** (D6: sem B-96).

**Linha B-74 corrigida** (substitui a de `docs/plano-conclusao-2026-12.md:132`; 6 colunas e 7 barras, nenhuma barra dentro de célula):

```
| B-74 | Guardrail do `dependabot.yml`, caixa do padrão (A13 do gate da `REL-FIX-017`, RISK-B53-07 da `REL-FIX-029`, QA-P10 do gate da `REL-FIX-029`), story `REL-FIX-040`, GO 8/10 do `@po`: `patterns: ["@Playwright/*"]` num grupo de desenvolvimento passa no `dependabot.test.ts` (13/13, medido), porque o teste compara o padrão com o nome do pacote com caixa (`globMatches`); o Dependabot compara sem caixa (`dependabot-core` `d516f7f`, `common/lib/wildcard_matcher.rb`: padrão e nome passam por `downcase`, `*` é o único curinga, `?` é literal), em `patterns` e em `exclude-patterns`. Hoje o arquivo não tem `patterns`. Conserto: o teste passa a considerar captura o item de `patterns` que casa o pacote depois de passar padrão e nome para minúsculas (`toLowerCase`); a exclusão continua comparada com caixa exata (o curinga vale), alarme falso aceito de propósito; a mensagem do G1 passa a mostrar o texto do padrão ou da exclusão e o conserto; amostras no G2 e um caso sobre o arquivo real. Só o arquivo de teste muda. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-53 | 0,15 d | o padrão com maiúscula que casa `@playwright/test` sem caixa reprova no G1 com o texto do padrão e o conserto; as amostras P1 a P21 da story dão o `capturing` esperado; a exclusão com caixa diferente segue reprovando, com a explicação na mensagem; o `dependabot.yml` atual continua verde; nenhum teste existente afrouxado; lint, typecheck e test verdes |
```

**Quando implementada:** o `@qa` preenche o veredito e o `N/N` do `npm test` no início da célula de descrição, como nas demais linhas; as outras colunas ficam como acima.

## Registro do `@sm`

Lista de conferência `story-draft-checklist` (seções 1 a 5; a 6, CodeRabbit, é condicional e as stories deste projeto não a usam): (1) objetivo, origem e dependências: sim; (2) arquivos, interfaces e exceções ao padrão (`toLowerCase`, não `toLocaleLowerCase`): sim; (3) referências com arquivo:linha e resumo do que importa das stories 017 e 029: sim; (4) autossuficiente, com termos explicados e bordas (E1, E2, `?`, `production`): sim; (5) testes: amostras P1 a P15, mutantes M1 a M15, critérios: sim. Veredito do `@sm`: **pronta para o `@po`**, com D1 a D6 abertas.

**Divergências entre a linha B-74 e o código:** (a) a linha prevê "se não houver fonte"; **há fonte**, e ela prova o contrário da hipótese de salvaguarda ("o Dependabot compara com caixa" é falso: compara sem); (b) a linha diz "a exclusão continua exigindo o nome exato", mas o teste já usa `globMatches` na exclusão (curinga vale: E3 verde) e o Dependabot também ignora caixa na exclusão; "exato" aqui é **caixa exata**; (c) a linha pede "reprova no G1 com a linha e o conserto", mas a mensagem de hoje traz só o nome do grupo e o `FIX`, sem o padrão nem a linha (D2); (d) "Hoje o arquivo não tem padrão com maiúscula": confirmado, e mais: não tem **nenhum** `patterns`.

## Dev Agent Record

**Agente:** Dex (`@dev`), Claude Opus 5.5, modo YOLO, 2026-12-08. Worktree `local/b74` rebaseado sobre `origin/main` `417ed2b` antes de começar. Commits: `599a0d3` (teste e regra), `44903ca` (reforço do limite de 600 caracteres). Evidências no rascunho da sessão (`dev-b74/`, não versionado): `red.out`, `green-A-only.out`, `green.out`, `mutants.out`, `mutants2.out`, `mutants-which2.out`, `yml-battery2.out`, `gate-*.out` e os scripts em `scripts/`.

### Implementação (só `web/tests/unit/guardrails/dependabot.test.ts`)

- `globMatchesAnyCase(pattern, name)` = `globMatches(pattern.toLowerCase(), name.toLowerCase())`, usada só no filtro de `patterns` de `analyze` (antiga `:251`). `globMatches`, o filtro de `exclude-patterns` e `unquoted` não mudam (D1, desenho A).
- `caseNote(group)` (pura): para um grupo que captura, lista os itens de `patterns` que só casam o pacote sem caixa (com a frase do `WildcardMatcher`, `dependabot-core` `d516f7f`, e o conserto) e os de `exclude-patterns` que só o excluiriam sem caixa (com "caixa exata, de propósito", "não afrouxe o teste" e o conserto em minúsculas). Sem nenhum dos dois, cadeia vazia.
- `capturingMessage(capturing, groups)` (pura): o texto de hoje da asserção `capturing` do G1, sem mudança, mais o `caseNote` de cada grupo que captura. O G1 passa a chamá-la.
- Três testes novos (13 para 16): `REL-FIX-040 AC1 a AC3 (G2)` (tabela P1 a P20, P1 a P5 em bloco e em fluxo, 25 linhas, `capturing` e `unrecognized` vazio), `REL-FIX-040 AC4` (prefixo igual ao de hoje, peças, acréscimo de até 600 caracteres, acréscimo vazio em C0, C1, grupo `"*"` e exclusão de outro pacote) e `REL-FIX-040 AC5 (P21)` (o `dependabot.yml` real com `patterns: - "@Playwright/*"` no lugar da exclusão, troca conferida, `capturing = ['development-minor-patch']`, `unrecognized` vazio, mensagem com o padrão). P16 a P18 só por escape `\u`.
- Comentários: `:9-11` (captura sem caixa, exclusão com caixa exata), bloco novo sobre caixa antes de "O que NÃO lê" (fonte, `toLowerCase`, alarme falso de propósito), `:26` sem "caixa (B-74)", `:35` (`?` literal como no `WildcardMatcher`).

### Vermelho e verde (`node --test tests/unit/guardrails/dependabot.test.ts`)

| Passo | Resultado |
|---|---|
| Base (`417ed2b`) | 13/13; `npm test` 1900/1900, "Piso de cobertura: OK." |
| Vermelho (testes novos, `analyze` sem A, `caseNote` vazio) | 13/16. Na tabela, vermelhos exatamente P1 a P5 (bloco e fluxo), P14, P19 e P20 (`capturing` `[]`, esperado `['dev']`); P6 a P13, P15 a P18 verdes; nenhuma linha recusada pela forma. AC4 e P21 vermelhos (`capturing` vazio) |
| Só A em `:251` | 14/16: tabela verde; AC4 vermelho por falta das peças ("o acréscimo do padrão ... tem de trazer cada peça"), P21 vermelho pela mensagem sem o padrão |
| `caseNote` | 16/16 (primeira versão deu 618 caracteres com as duas partes; texto encurtado) |
| Reforço `44903ca` | com o nome `development-minor-patch` as duas partes davam 625; a amostra passou a usar o nome real (o texto antigo reprova: "até 600 caracteres (625)") e o texto ficou em 299 (padrão), 274 (exclusão), 573 (os dois) |

### Mutantes (AC8), sobre `44903ca`, em cópia `git archive HEAD` fora da árvore, um por vez, restaurado e conferido por `cmp`

| Id | Resultado (pass/tests) | O que matou |
|---|---|---|
| M1 | morto 13/16 | AC1 a AC3 (P1 a P5, P14, P19, P20), AC4, P21 |
| M2 | vivo 16/16, **equivalente** (D5) | `PACKAGE` já é minúsculo |
| M3 | morto 14/16 | AC1 a AC3 (P7, P8), AC4 |
| M4 (`toLocaleLowerCase('tr')`) | morto 14/16 | AC1 a AC3 (P2 bloco e fluxo, P18), AC4 |
| M5 (`i` na regex, também na exclusão) | morto 14/16 | AC1 a AC3 (P7, P8), AC4 |
| M6 (`includes`) | morto 12/16 | G2 de hoje, AC1 a AC3 (P1, P4, P5, P7, P8, P14, P15, P19, P20), AC4, P21. **P11 não mata o M6** (`"@types/*"` não está contido no nome); os outros matam |
| M7 (só com `@`) | morto 14/16 | AC1 a AC3 (P4, P20), AC4 |
| M8 (filtro `production` some) | morto 11/16 | G1, G2 de hoje, grupo K da REL-FIX-029, AC1 a AC3 (P13), P21 |
| M9 (só o primeiro item) | morto 15/16 | AC1 a AC3 (P14, P20) |
| M10 (`?` curinga) | morto 15/16 | AC1 a AC3 (P12) |
| M11 (`@` casa tudo) | morto 14/16 | AC1 a AC3 (P10, P11, P12, P16, P17, P18), AC4 |
| M12 (sem o texto do padrão / sem "sem caixa" / sem "Conserto") | mortos 14/16, 14/16, 15/16 | AC4 (os dois primeiros também P21) |
| M13 (prefixo muda: "captura" vira "pega") | morto 15/16 | AC4 (prefixo igual ao de hoje) |
| M14 (A não vale com o texto do arquivo real: `text.includes('schedule:') ? globMatches : globMatchesAnyCase`) | morto 15/16 | P21 |
| M15 (`unquoted` ignora caixa) | vivo 16/16, **equivalente** | `unquoted` só é lido pela última asserção do G1, depois de `unrecognized` vazio; item de exclusão sem aspas no bloco do /web (lista ou fluxo) é recusado pelo passo 2 da forma. Medido no `.yml` da cópia: B13 (`- @playwright/test`) e B13b (`- @Playwright/Test`) reprovam em "forma de grupo não reconhecida" com e sem o M15 |
| M16 (`toUpperCase`) | morto 15/16 | AC1 a AC3 (P16, P17) |
| M17 (`iu` só em `patterns`) | morto 15/16 | AC1 a AC3 (P17) |
| M18 (sem a parte da exclusão) | morto 15/16 | AC4 (peça "caixa exata") |
| M19 (acréscimo sem caso de caixa: `patterns.length >= 0` / sem o `!globMatches`) | mortos 15/16 e 15/16 | AC4 (acréscimo vazio em C0 e C1) |

Resumo: 22 variantes de 19 mutantes; 20 mortas; 2 vivas, ambas equivalentes (M2 por D5; M15 provado acima). Nenhum reforço extra preciso por mutante.

### AC5: o `.yml` da cópia trocado (bloco `exclude-patterns` do `development-minor-patch`), G1

S0 (arquivo real) verde; C0 e C1 vermelhos com `[development-minor-patch]`; C2 a C7 vermelhos com "sem caixa" e o texto do padrão; C8 e E3 verdes; E1 e E2 vermelhos com "caixa exata" e o texto do item; B13 e B13b vermelhos pela forma. 15 de 15 como esperado; `.yml` e teste restaurados e conferidos por `cmp`.

### Gate local (raiz do worktree, `44903ca`)

| Comando | Resultado |
|---|---|
| `npm run lint` | saída 0 |
| `npm run typecheck` | saída 0 |
| `npm test` | 1903/1903 (base 1900, +3), 0 falha, 0 pulado; `src/lib/**` 94.89% linhas, 94.34% branches, 94.88% funções; `src/app/api/**` 93.92%, 91.65%, 95.12%; "Piso de cobertura: OK." |
| `npm run check:migrations` | PASS (45 arquivos) |
| `git diff origin/main -- web/src .github` | vazio |

AC6: `git diff -U0` do teste tem `-` só em `:11`, `:26`, `:35`, `:251` e nas duas linhas de texto da asserção `capturing` do G1 (`:293-294`); `^test(` 13 para 16; `assert.` 18 para 37; nenhum `skip`/`todo`/`only`, nenhum `console.*`; amostras existentes intactas. AC7: só os quatro `node:*`; `guardrails-sem-import.test.ts` verde sem edição; cabeçalho `:1-4` intacto. AC10: o `rg -nP` da `REL-FIX-031` AC10 sem achado no teste e nesta story; fora do ASCII no teste, só letras acentuadas e a reticência que já existia (`:35`, `:37`).

### Decisões e desvios

- [AUTO-DECISION] Tabela P1 a P20 no G2 ou num teste novo? → teste novo `REL-FIX-040 AC1 a AC3 (G2)`, com um `sample` da mesma forma (motivo: o corpo do G2 de hoje fica sem nenhuma linha mexida, a falha aponta a story, e a contagem de testes sobe).
- [AUTO-DECISION] Mensagem do G1 → o texto de hoje passou, igual, para a função pura `capturingMessage`, e o G1 a chama (motivo: o AC4 pede a mensagem numa função pura conferida no G2; com o texto em linha na asserção, nenhum teste veria o prefixo e o M13 sobreviveria). No `git diff`, os `-` dessa troca são as linhas `:293-294`, dentro de `:290-295` que o AC6 libera.
- [AUTO-DECISION] Texto do padrão na mensagem → o item cru com as aspas, como `- "@Playwright/*"` (motivo: é o texto da linha no arquivo; número de linha fica na B-81, D2).
- P1 a P5 entram em bloco e em fluxo (dez linhas), mais que a tabela da story pede.
- O limite de 600 caracteres por grupo vale para os casos medidos (um padrão, um item de exclusão, os dois com o nome real); um grupo com vários padrões de caixa diferente passa disso, porque cada um é mostrado.
- Story: o "Quem mata" do M6 cita P11, que não o mata; ele morre por P1, P4, P5 e outros (tabela acima).

### File List

- `web/tests/unit/guardrails/dependabot.test.ts` (modificado)
- `docs/stories/REL-FIX-040.dependabot-padrao-sem-caixa.md` (esta story: Status, caixas, Dev Agent Record, Change Log)

## QA Results

**Gate do `@qa` (Quinn, 2026-12-08): PASS.** Arquivo: `docs/qa/gates/REL-FIX-040-dependabot-padrao-sem-caixa.yml`. Base `5eb8840`, cabeça `fcf72f9`. Evidências fora da árvore em `/tmp/claude-0/s/933048846366/scratchpad/qa-b74/` (cópias `git archive` da cabeça e da base, `web/node_modules` por link; a árvore nunca foi mutada).

**A story está cumprida (AC1 a AC10).**

- **Escopo:** `git diff 5eb8840..HEAD` só com o teste e esta story; `web/src`, `.github/`, `supabase/` e `.aiox-core/` sem diff. No teste, 6 linhas removidas, todas liberadas pelo AC6 (`:11`, `:26`, `:35`, `:251` e as duas de texto da asserção `capturing` do G1); `test(` 13 para 16, `assert.` 18 para 37; nenhum `skip`, `todo`, `only` ou `console`; só os quatro `node:*`; sem invisível e sem caractere fora do ASCII além das letras do português (P16 a P18 só por escape).
- **Ataque:** 64 casos no `.yml` da cópia (34 da story e 29 próprios, Q1 a Q29, mais a Q23 refeita), cada um com o arquivo de teste inteiro na cabeça e na base, contra um oráculo Ruby com a cópia literal do `WildcardMatcher` e do `contains?` do `dependabot-core` `d516f7f`. O Ruby captura em 31: **todos reprovam no G1 da cabeça, nenhuma burla**; 21 deles passavam na base. Casos próprios: curinga no meio e intercalado, fluxo com aspas mistas, comentário entre itens, segundo grupo de desenvolvimento, grupo sem `dependency-type`, grupo de produção e outro diretório (legítimos, verdes), padrão e exclusão com maiúscula, Unicode (`I` com ponto, i sem ponto, sigma, arroba de largura total, Kelvin: o Ruby não captura e o G1 fica verde), escape entre aspas duplas e chaves com maiúscula (recusados pela forma da `REL-FIX-029`).
- **Falsos positivos:** o arquivo real passa (16/16); nenhum caso legítimo deixa o G1 vermelho além dos alarmes falsos documentados (exclusão com caixa diferente, D1/AC2; escalar e `dependency-type` com maiúscula, D6).
- **Mutantes:** M1 a M19 (22 variantes) refeitos: 20 mortos, M2 e M15 equivalentes, como no Dev Agent Record. Próprios: 11, com 8 mortos e 3 vivos só na mensagem (INFO-RF40-01); a ligação do G1 ao acréscimo, que nenhum teste vê com o arquivo real verde, foi conferida por execução.
- **Gate local (raiz):** `lint` 0, `typecheck` 0, `npm test` **1903/1903** com "Piso de cobertura: OK." (`src/lib/**` 94.89%, `src/app/api/**` 93.92% em linhas), `check:migrations` PASS.

**Desvios do `@dev`:** os seis aceitos. A mensagem em função (`capturingMessage`) é o que o AC4 pede e mantém o prefixo de hoje por igualdade; o limite de 600 caracteres só vale com um item por parte (DOC-RF40-01).

**Achados (nenhum bloqueante):**

- **TEST-RF40-01 (low):** o P21 depende do bloco exato de exclusão do `development-minor-patch` no arquivo real; 18 edições legítimas desse bloco (por exemplo exclusão por curinga, E3) deixam o arquivo 15/16 só no P21, com mensagem que não diz o conserto. Sem linha nova (critério da D6).
- **DOC-RF40-01 (low):** com 3 padrões e 1 exclusão de caixa diferente, o acréscimo tem 611 caracteres.
- INFO-RF40-01 a 03: mutantes vivos só na mensagem; o `FIX` de hoje cita sempre o `development-minor-patch`; chaves com maiúscula já recusadas pela forma.

**Condição:** COND-RF40-01 (CI do PR verde na cabeça mesclada). **Não executado:** CI, Dependabot real, nova leitura da fonte, diferencial em massa, `npm test` da base, `check:predeploy`, CodeRabbit (ver `not_executed` no gate). Status não alterado (Ready for Review).

Gate: PASS → docs/qa/gates/REL-FIX-040-dependabot-padrao-sem-caixa.yml

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-08 | 0.1 | Rascunho (Draft) a partir do item B-74: reprodução por execução (C2 a C7 passam, E1 e E2 dão alarme falso), fonte do `dependabot-core` `d516f7f` (compara sem caixa, `patterns` e `exclude-patterns`), desenho A recomendado, 10 ACs, 15 mutantes, 6 decisões para o `@po` | River (`@sm`) |
| 2026-12-08 | 0.2.0 | Validated GO (8/10) — Status: Draft → Ready. Reprodução, fonte (`d516f7f`, sha256 conferido) e diferencial refeitos; burlas (B1 a B14) e casos legítimos (L1 a L7) medidos no G1 contra o protótipo de A e no Ruby; AC3, AC4, AC5 e AC6 ajustados; M14 e M15 reescritos, M16 a M19 novos; D1 a D6 decididas; linha B-74 corrigida, sem B-96 | Pax (`@po`) |
| 2026-12-08 | 0.3.0 | Implementada (Ready → Ready for Review): `globMatchesAnyCase` só na captura, `caseNote` e `capturingMessage` puras, P1 a P21 em três testes novos (13 → 16); M1 a M19 (22 variantes) com 20 mortos e 2 equivalentes (M2, M15); bateria do `.yml` 15/15; gate local 1903/1903, piso OK | Dex (`@dev`) |
| 2026-12-08 | 1.0 | PR #105 mesclado (`f1d4375`); CI do PR: run `47970249881` (`pull_request`, cabeça `10c59ff`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1962 testes, `src/lib/**` 94.92%, 94.35% e 95.02% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47971212284` (`push`, `f1d4375`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 1962 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment rate limited — retry in 24 hours* (02:29 UTC), sem publicação; produção segue em `3eb34fb`, e o PR só muda teste e documentação. Plano atualizado (B-74 Concluída); anotação de fechamento no gate da REL-FIX-029. Status: Done | orquestrador (@devops) |
