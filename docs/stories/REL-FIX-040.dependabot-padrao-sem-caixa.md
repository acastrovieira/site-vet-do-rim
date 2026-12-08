# REL-FIX-040 — Guardrail do `dependabot.yml`: o padrão do grupo passa a ser comparado sem diferença de maiúscula e minúscula, como o Dependabot faz (só teste)

**Status:** Draft
**Tipo:** só teste (SDC) · **Data:** 2026-12-08
**Origem:** item **B-74** de `docs/plano-conclusao-2026-12.md:132`; achado **A13** do gate da `REL-FIX-017` (`docs/qa/gates/REL-FIX-017-groups-of-recusa-forma-de-grupo-nao-reconhecida-no-dependabot.yml:162`), **RISK-B53-07** da `REL-FIX-029` (`docs/stories/REL-FIX-029.guardrail-do-dependabot-recusa-forma-nao-reconhecida-no-corpo-do-grupo.md:367`) e **QA-P10** do gate da `REL-FIX-029` (`docs/qa/gates/REL-FIX-029-guardrail-do-dependabot-recusa-forma-nao-reconhecida-no-corpo-do-grupo.yml:169`, nota `b_74_nota` em `:549`).
**Executor:** `@dev` (teste) e `@qa` (mutações e gate) · **Estimativa:** **0,1 d** é o que a linha diz; o `@sm` sugere **0,15 d** (D4 abaixo), porque a fonte achada fecha a dúvida e sobram só amostras e uma frase de mensagem. Palpite, não medido.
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
3. **AC3 (sem captura em excesso):** P10 `"@Playwright/Tests"`, P11 `"@Types/*"` e P12 `"@playwright/tes?"` (o `?` é literal) devolvem `[]`; P13 (padrão com maiúscula em grupo `dependency-type: production`) devolve `[]`; P14 (`patterns: ["x", "@Playwright/*"]`, o casamento no segundo item) devolve `['dev']`; P15, o controle minúsculo `["@playwright/*"]`, segue devolvendo `['dev']`.
4. **AC4 (falha com a causa e o conserto):** a asserção `capturing` do G1 (`:290-295`) continua usando a mensagem de hoje **como prefixo** e passa a acrescentar, quando algum padrão do grupo só casa ignorando caixa, o **texto do padrão** (a linha, por exemplo `- "@Playwright/*"`) e a frase de que o Dependabot compara sem caixa (`WildcardMatcher`, `dependabot-core` `d516f7f`) com o conserto: escrever o padrão para que não case o pacote, ou excluir `- "@playwright/test"` (minúsculas, entre aspas). A mensagem sai de uma função pura (como `unrecognizedShapeMessage`, `:262`) conferida no G2 por peças (`'sem caixa'`, o texto do padrão, `'Conserto'`, `'@playwright/test'`) e com no máximo 600 caracteres. **Número de linha na mensagem não entra** (é da B-81; D2).
5. **AC5 (reprodução fecha, por execução):** em cópia `git archive HEAD` fora da árvore, com o `dependabot.yml` trocado por C2, C3, C4, C5, C6 e C7 (um por vez), `node --test tests/unit/guardrails/dependabot.test.ts` termina **vermelho no G1** com a mensagem do AC4; com C8 e E3, **verde**; com E1 e E2, **vermelho** (alarme falso aceito, AC2). O arquivo real de `3eb34fb` continua **verde** (13/13 hoje; passam a ser os 13 de hoje mais os novos), sem edição do `.yml` (`git diff origin/main -- .github` vazio).
6. **AC6 (nada afrouxado):** `git diff -U0` do arquivo de teste mostra `-` apenas na linha `:251` (a chamada nova), nos comentários `:26` e `:35` (que deixam de dizer "caixa na B-74" e passam a citar a fonte e esta story) e, se preciso, em `:8-11` (a regra de captura citada); **todo o resto só `+`**. Nenhum `skip`/`todo`/`only`; `grep -c '^test('` sobe de 13 para **pelo menos 14**; `grep -c 'assert\.'` só cresce; nenhuma amostra existente (G2, tabelas da `REL-FIX-029`) editada.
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
| M14 | A deixa de ser usada pelo G1 (só pelo G2) | vermelho | AC5 (a execução com o `.yml` trocado) e, se houver, um teste que roda `analyze` sobre o texto de C2 |
| M15 | `unquoted` passa a ignorar caixa (`unquote(item).toLowerCase() === PACKAGE`) | **a medir**: pode ser equivalente (item sem aspas é recusado pela forma do arquivo, `:138-139`); registrar | — |

O `@qa` ainda aplica, no `.yml` da cópia, C2 a C7, E1 e E2 (AC5) e confere o G1 pelo número do grupo e pelo padrão na mensagem.

## Tarefas (TDD)

- [ ] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story inteira, `dependabot.test.ts:1-60`, `:240-337` e o gate da `REL-FIX-029` (QA-P10, `:169`, `:549`).
- [ ] Cópia `git archive HEAD` fora da árvore, `web/node_modules` por link; medir a base: `dependabot.test.ts` 13/13 e suíte inteira (anotar o total).
- [ ] **Vermelho:** escrever o teste novo (tabela P1 a P15) com `analyze` ainda sem A; ver P1 a P5 e P14 vermelhos, P6 a P13 e P15 verdes.
- [ ] **Verde:** implementar A e trocar só `:251`; ver tudo verde; conferir que o `@playwright/test` do arquivo real segue verde.
- [ ] **Mensagem (vermelho e verde):** teste da mensagem (peças do AC4) e a função pura; ligar ao G1 por acréscimo.
- [ ] Atualizar os comentários `:26`, `:35` (e `:8-11` se couber): fonte `d516f7f`, "captura sem caixa, exclusão com caixa", B-74 → esta story.
- [ ] Aplicar M1 a M15 em cópia, um por vez, e a bateria C2 a C7, C8, E1 a E3 no `.yml` da cópia; registrar.
- [ ] Conferir AC6, AC7, AC10 (`git diff -U0`, contagens, `rg` dos invisíveis).
- [ ] Da raiz: `npm run lint`, `npm run typecheck`, `npm test` (procurar "Piso de cobertura: OK.").
- [ ] Marcar as caixas, preencher a File List e o Dev Agent Record.

## Riscos

1. **Alarme falso aceito de propósito** (E1, E2): quem escrever a exclusão com maiúscula verá o G1 vermelho mesmo com o Dependabot a aceitando. Custo baixo (a mensagem manda escrever em minúsculas); documentado no comentário e no AC2.
2. **Fonte de terceiros muda.** O `WildcardMatcher` é lido em `d516f7f`; se o Dependabot um dia voltar a comparar com caixa, A passa a dar alarme falso (sentido seguro). Se passar a ignorar caixa também na exclusão, nada muda no teste (alarme falso só).
3. **Teste passa pela razão errada.** P2 existe para o `I` de `@PLAYWRIGHT` (M4); P11 e P12 para impedir A de virar "casa tudo" (M6, M10, M11). O AC8 pede o teste que falhou, não só "ficou vermelho".
4. **Conflito com a B-81** (mensagem do G1): as duas stories mexem em mensagens do mesmo arquivo. Esta só acrescenta ao fim da mensagem de `capturing`; a B-81 mexe na lista de linhas recusadas e na asserção (i). Sem sobreposição de linhas hoje; quem entrar depois reconcilia o `git diff`.
5. **Contagem de testes** muda sozinha se outra story entrar antes: o AC9 usa "pelo menos" e diferença.
6. **Escrita à mão de maiúsculas na story/teste:** acentos e `\u` viram literais em algumas ferramentas; o AC10 pede conferência por comando.

## Fora de escopo

- Qualquer mudança em `.github/dependabot.yml`, em `web/src`, `supabase/`, workflows ou `.aiox-core/`.
- Editar o plano, os gates ou as stories anteriores (do orquestrador e do `@qa`).
- `dependency-type` com maiúscula e `patterns: []` (alarmes falsos de sentido seguro, notados na reprodução); `update-types` e `applies-to` na regra de captura (REL-FIX-029).
- Número da linha e motivo por linha na mensagem de recusa e a mensagem de (i): **B-81**.
- O resíduo da B-13 (PR individual real) e qualquer prova com o Dependabot de verdade.
- **Linha nova no plano:** nenhuma é necessária. Se o `@po` quiser guardar os dois alarmes falsos acima, a próxima é **B-96** (D6).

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

- `web/tests/unit/guardrails/dependabot.test.ts` (função `globMatchesAnyCase`, linha `:251`, tabela de amostras, teste da mensagem, comentários `:26`, `:35`, `:8-11`)
- `docs/stories/REL-FIX-040.dependabot-padrao-sem-caixa.md` (esta story: caixas, File List, Dev Agent Record, Change Log, Status)
- no fim, pelo orquestrador e pelo `@qa`: `docs/qa/gates/REL-FIX-040-...yml` e `docs/plano-conclusao-2026-12.md` (B-74 Concluída)

Nenhum arquivo de `web/src`, `supabase/`, `.github/` nem `.aiox-core/` muda.

## Decisões abertas para o `@po`

| # | Decisão | Proposta do `@sm` | Motivo |
|---|---|---|---|
| D1 | Desenho: A (captura sem caixa, exclusão exata), B (os dois lados sem caixa), C (recusar maiúscula por forma) ou D (só comentário) | **A** | Fecha o buraco medido e é a leitura da linha B-74; alarme falso é o sentido seguro; não amarra o teste ao código de terceiros. |
| D2 | A mensagem do G1 leva o **texto** do padrão (a linha) e não o **número** da linha | **Texto sim, número não** | O número é da B-81 (mexe no tipo que `fileShapeProblems` devolve); o texto do padrão basta para achar a linha num arquivo de 60 linhas. A linha B-74 pede "com a linha e o conserto": entendi "linha" como o texto. |
| D3 | A fonte (código do `dependabot-core` em `d516f7f`) basta, ou o `@po` quer esperar a execução real do Dependabot (B-13)? | **Basta** | Dá o sentido (sem caixa) e foi reproduzida em Ruby; a execução real fica na B-13. |
| D4 | Estimativa | **0,15 d** (a linha diz 0,1 d) | Tabela de 15 amostras, mensagem pura com teste e 15 mutantes; se D2 = "só o prefixo, sem frase nova", 0,1 d basta. |
| D5 | Fixar `PACKAGE === PACKAGE.toLowerCase()` por teste (mata o M2, hoje equivalente) | **Não** | `PACKAGE` é constante do arquivo; um `assert` a mais só trava edição futura legítima. |
| D6 | Abrir **B-96** para os dois alarmes falsos de sentido seguro (`dependency-type` com maiúscula, `patterns: []`) | **Não** | Nenhum buraco; só ruído em edição improvável. Reabrir se alguém os tropeçar. |

## Texto proposto para o plano

(Nenhuma linha nova. Ao fechar, a B-74 passa a: **Concluída em {data}** (story `REL-FIX-040`; fonte `dependabot-core` `d516f7f`: o Dependabot compara `patterns` e `exclude-patterns` sem caixa; o teste passou a considerar captura o padrão que casa sem caixa, a exclusão segue com caixa exata).)

## Registro do `@sm`

Lista de conferência `story-draft-checklist` (seções 1 a 5; a 6, CodeRabbit, é condicional e as stories deste projeto não a usam): (1) objetivo, origem e dependências: sim; (2) arquivos, interfaces e exceções ao padrão (`toLowerCase`, não `toLocaleLowerCase`): sim; (3) referências com arquivo:linha e resumo do que importa das stories 017 e 029: sim; (4) autossuficiente, com termos explicados e bordas (E1, E2, `?`, `production`): sim; (5) testes: amostras P1 a P15, mutantes M1 a M15, critérios: sim. Veredito do `@sm`: **pronta para o `@po`**, com D1 a D6 abertas.

**Divergências entre a linha B-74 e o código:** (a) a linha prevê "se não houver fonte"; **há fonte**, e ela prova o contrário da hipótese de salvaguarda ("o Dependabot compara com caixa" é falso: compara sem); (b) a linha diz "a exclusão continua exigindo o nome exato", mas o teste já usa `globMatches` na exclusão (curinga vale: E3 verde) e o Dependabot também ignora caixa na exclusão; "exato" aqui é **caixa exata**; (c) a linha pede "reprova no G1 com a linha e o conserto", mas a mensagem de hoje traz só o nome do grupo e o `FIX`, sem o padrão nem a linha (D2); (d) "Hoje o arquivo não tem padrão com maiúscula": confirmado, e mais: não tem **nenhum** `patterns`.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-08 | 0.1 | Rascunho (Draft) a partir do item B-74: reprodução por execução (C2 a C7 passam, E1 e E2 dão alarme falso), fonte do `dependabot-core` `d516f7f` (compara sem caixa, `patterns` e `exclude-patterns`), desenho A recomendado, 10 ACs, 15 mutantes, 6 decisões para o `@po` | River (`@sm`) |
