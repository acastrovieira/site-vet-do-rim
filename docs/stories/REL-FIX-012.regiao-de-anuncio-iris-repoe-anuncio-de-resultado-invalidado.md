# REL-FIX-012 — IRIS: o quadro de animação pendente repõe, na região de anúncio, o texto de um resultado já invalidado

**Status:** Draft
**Tipo:** correção de defeito de acessibilidade em componente público (SDC, com TDD) · **Data:** 2026-12-06
**Origem:** item **B-18** de `docs/plano-conclusao-2026-12.md:78` (coluna "Critério de saída": "Reprodução registrada (ou descartada por escrito); se confirmada, teste que falha antes e passa depois, sem perder o anúncio repetido do mesmo texto"). A suspeita nasceu como observação do @po na validação da `REL-FIX-003` (`docs/stories/REL-FIX-003.clin-007-flaky-leitura-crua-da-regiao-de-anuncio-iris.md`, seção "Decisões do @po", último item: "Observação fora do escopo ... Não conferido por execução; se o dono quiser, vira item próprio com mudança em `web/src/`"). Esta story é esse item próprio. Convenção de ID: série `REL-FIX`, 012 conferido livre em `docs/stories/` (a série vai até a 010 no worktree de base `51e1327`).
**Executor:** @dev · **Gate:** @qa · **Estimativa:** 0,25 a 0,5 d (a do plano).
**Escopo:** `web/src/components/ferramentas/IRISStagingModel.tsx` (guardar e cancelar o id do quadro) e um caso novo em `web/tests/e2e/iris-unificada.spec.ts`. **Nenhuma regra clínica, nenhum banco, API, migration ou produção.** A calculadora continua contida (invariante 5 do `.claude/CLAUDE.md`, ver AC9).

## Problema

### O que o código faz (lido em `51e1327`, 2026-12-06)

`web/src/components/ferramentas/IRISStagingModel.tsx`:

- `:185` — `const [liveText, setLiveText] = useState('')`.
- `:193-196` — `invalidateResult()` faz só `setView(null)` e `setLiveText('')`. Não há `cancelAnimationFrame` em nenhum ponto do arquivo (`grep` por `requestAnimationFrame` no arquivo acha só `:236`).
- `:235-236` — no envio válido: `setLiveText('')` e `requestAnimationFrame(() => setLiveText(nextView.liveText))`. O retorno de `requestAnimationFrame` não é guardado. O comentário em `:234` dá o motivo: "um novo envio é anunciado mesmo com o mesmo texto" (garantia da `REL-FIX-003`; **não muda** nesta story).
- Três caminhos chamam `invalidateResult()`:
  1. edição de campo: `handleFieldChange` (`:198-201`), ligado ao `onChange` de creatinina (`:331`), SDMA (`:354`), UPC (`:379`) e pressão (`:400`);
  2. troca de espécie: `selectSpecies` (`:203-207`, chamada pelo `onClick` de `:270`), só quando a espécie muda (`if (next !== species)`, `:204`);
  3. envio inválido depois de um válido: `handleSubmit`, ramo `if (!input)` (`:225-228`, chamada em `:226`).
- `:419-421` — a região viva: `<p role="status" aria-live="polite" aria-atomic="true" className="sr-only">{liveText}</p>`, sempre montada.

Consequência por leitura: se uma dessas invalidações acontece **entre** o `requestAnimationFrame` do envio e o quadro em que ele roda, o callback pendente ainda executa `setLiveText(nextView.liveText)` com o texto do resultado antigo. O cartão já foi removido (`setView(null)`), mas a região viva volta a ter o texto, e um leitor de tela anuncia "Estágio N — ..." sobre um resultado que o usuário acabou de invalidar.

Contraste no próprio repositório: `web/src/hooks/useFormErrorFeedback.ts:56-57` guarda o id do quadro (`const frame = requestAnimationFrame(...)`) e o cancela na limpeza do efeito (`return () => cancelAnimationFrame(frame)`).

### O que o @qa reproduziu (2026-12-06, por execução)

Sonda descartável **fora do repositório**: `/tmp/claude-0/s/414586641564/scratchpad/qa-b18/b18-probe.spec.ts` e `playwright.b18.config.ts`. Um `addInitScript` substitui o `requestAnimationFrame` da página para reter os callbacks enquanto um sinal (`window.__b18Hold`) está ligado e liberá-los depois (`window.__b18Release`). Fluxo: espécie Cão, creatinina sintética `2.0`, sinal ligado, envio, (edição ou troca de espécie), liberação, espera de alguns quadros reais. Registros: `.../qa-b18/results-run1.jsonl` (24 linhas) e `.../qa-b18/results.jsonl` (10 linhas); contagem refeita pelo @sm nesta sessão a partir dos arquivos.

| Cenário | Execuções | Resultado lido nos registros |
|---|---|---|
| Edição de campo com o quadro retido (`creatinine.fill('6.0')` depois do envio) | 12 de 12 | região viva recebe "Estágio 2 — DRC Leve, via creatinina. ..." com **zero** títulos de resultado visíveis e o campo já em outro valor |
| Controle: sem edição, mesmo retido e liberado | 12 de 12 | região recebe o texto e há 1 título visível (comportamento normal) |
| Troca de espécie com o quadro retido (Cão → Gato) | 10 de 10 | região recebe o texto do Estágio 2 com zero títulos visíveis |
| Envio inválido depois de válido | **não executado** | só leitura de código (`:225-228`) |

Limites da reprodução: só Chromium, só `next dev`, sem leitor de tela real; o atraso é provocado por retenção artificial do quadro. No uso real a janela é de milissegundos (um quadro, ~16 ms): é preciso editar o campo nesse intervalo. Por isso o plano pede reprodução antes de corrigir; ela foi feita, com o mecanismo acima.

## Valor

A região viva é o único canal pelo qual um usuário de leitor de tela é informado do estágio. Anunciar o estágio de um resultado que já não existe na tela é informação clínica enganosa para esse usuário, ainda que a janela seja curta. A correção é pequena e o padrão já existe no hook vizinho.

## Correção mínima proposta (do @qa, não implementada; o @dev confirma ou propõe melhor)

Guardar o id do quadro em um `useRef<number | null>` (`useRef` já é importado em `:10`); cancelar o quadro pendente em `invalidateResult()` e no início do reenvio válido; zerar o ref quando o quadro roda. A sequência "esvaziar e repor no quadro seguinte" tem de continuar (anúncio repetido do mesmo texto). Opcionalmente cancelar também ao desmontar (pergunta (b) abaixo). Esta seção descreve intenção, não é código a copiar; nada de produção foi escrito nesta story.

## Critérios de aceite

> Todos testáveis. Valores clínicos sintéticos (cão, creatinina 2,0 e 6,0). Nenhum texto digitado vai para relatório.

- [ ] AC1. **Edição de campo não repõe anúncio antigo.** Dado um envio válido (cão, creatinina `2.0`) com o quadro de animação retido entre o envio e a liberação, quando o usuário edita um campo (`fill` na creatinina) antes da liberação e o quadro é então liberado, então a região viva (`liveRegion`) está `''` e há zero títulos de resultado (`resultHeading`) depois da edição **e** depois da liberação e de alguns quadros reais.
- [ ] AC2. **Troca de espécie não repõe anúncio antigo.** Mesmo cenário do AC1, com troca Cão → Gato no lugar da edição: região `''` e zero títulos depois da troca e depois da liberação.
- [ ] AC3. **Envio inválido depois de válido não repõe anúncio antigo.** Mesmo cenário, com um segundo envio inválido (por exemplo, creatinina esvaziada) no lugar da edição, antes da liberação: região viva `''` e zero títulos depois da liberação. A cobertura é por E2E ou, se o @po decidir assim (pergunta (c)), apenas pelo mesmo mecanismo comum de `invalidateResult()`, com a razão registrada; neste último caso o AC3 é verificado por leitura do diff (as três chamadas de `invalidateResult()` em `:199`, `:204` e `:226` continuam passando pelo mesmo cancelamento).
- [ ] AC4. **O anúncio repetido do mesmo texto continua (regressão da `REL-FIX-003`).** Dois envios válidos iguais seguidos (sem edição entre eles) continuam esvaziando e repondo a região: a região fica `''` no intervalo entre o envio e o quadro seguinte e volta ao literal `Estágio 2 — DRC Leve, via creatinina. ${NOTICE}` depois dele, nas duas vezes. O teste existente `CLIN-007: vírgula decimal digitada dá o mesmo resultado que ponto` e o `AC11/AC16: só teclado, resultado síncrono anunciado na região viva` continuam verdes sem alteração.
- [ ] AC5. **Controle sem edição.** Com a mesma retenção de quadro e **sem** edição, depois da liberação a região viva tem o literal do AC4 e há 1 título de resultado visível (o mecanismo de teste não esvazia o anúncio normal).
- [ ] AC6. **TDD, com a falha registrada antes da correção.** O(s) caso(s) novo(s) em `web/tests/e2e/iris-unificada.spec.ts` (AC1, AC2, AC5 e, conforme a pergunta (c), AC3) são escritos e executados **antes** da mudança em `web/src/`, e **falham** no `51e1327`/`main` pelo motivo certo: asserção de região `''` recebendo o texto "Estágio 2 — ..." (mensagem de `toHaveText`, não erro de sintaxe, de seletor nem de timeout de navegação). A saída da falha (comando, asserção, texto esperado e recebido) é colada em "Medições". Depois da correção, os mesmos casos passam, com o comando e a linha de resumo registrados. O caso de controle (AC5) e o de regressão (AC4) passam **antes e depois**.
- [ ] AC7. **A retenção de quadro fica restrita ao caso.** O mecanismo de retenção do quadro só existe dentro do(s) caso(s) novo(s) (por exemplo, `addInitScript` no próprio teste, ligado só entre o envio e a liberação), nunca no `beforeEach` do spec e nunca em outro teste. Nenhum `waitForTimeout` como substituto de espera por condição (a espera por "alguns quadros reais" usa quadros ou asserção, ver risco de espera abaixo), nenhum `test.skip`, `test.fixme`, `test.only`, aumento de `timeout`/`retries`. Conferido por `grep` no diff.
- [ ] AC8. **Escopo do diff.** `git diff --name-only` lista só `web/src/components/ferramentas/IRISStagingModel.tsx`, `web/tests/e2e/iris-unificada.spec.ts` e esta story (mais o gate do @qa, quando existir). Os testes de leitura de fonte que tocam o componente (`web/tests/unit/guardrails/iris-e-funil.test.ts:91-101`, lista fechada de imports do componente; `web/tests/unit/iter005-iris-unificada.test.ts:284-294`) continuam verdes sem edição; **nenhum import novo** no componente (`useRef` e `useEffect` vêm de `'react'`, já listado).
- [ ] AC9. **Nenhuma mudança visual e nenhuma mudança de regra clínica.** O JSX do componente não muda (a região viva em `:419-421` e o cartão de resultado ficam idênticos); `web/src/lib/iris-staging.ts` e `web/src/lib/tfg-calculator.ts` intactos (`git diff` vazio nesses arquivos); estado de contenção da página inalterado: o @sm leu que a IRIS **não** usa `ClinicalReviewNotice` nem `noindex` (ver "Divergência com o pedido" abaixo), então o critério é "a story não altera `web/src/app/ferramentas/estadiamento-iris/page.tsx`, `web/src/app/sitemap.ts` nem o aviso `IRIS_RESULT_NOTICE`", e o @dev mantém a invariante 5 do `.claude/CLAUDE.md` para as calculadoras que ela de fato contém.
- [ ] AC10. **Gate de saída (raiz do repositório):** `npm run lint`, `npm run typecheck` e `npm test` verdes, com os números reais registrados; `web/tests/coverage-floor.json` intacto. O E2E do spec é executado localmente no Chromium com `--retries=0`, spec inteiro uma vez e o caso novo com `--repeat-each=10`; no CI do PR, o job "E2E Public" fica verde **sem nenhum teste "flaky"** (o CI tem `retries: 2`; flaky conta como falha), com as contagens de executados e pulados lidas e comparadas às da última execução do job na `main`.
- [ ] AC11. **Fechamento (tarefa do orquestrador/@po, não do @dev):** a linha B-18 de `docs/plano-conclusao-2026-12.md` é atualizada depois do merge; esta story **não** edita o plano nem `docs/STATUS.md`.

## Perguntas abertas para o @po

- **(a) Retenção de quadro por `addInitScript` no spec, à luz da D1 da `REL-FIX-003`.** Naquela story o @po rejeitou (D1 → B) um caso permanente com `requestAnimationFrame` **atrasado por envio**, porque isso exigiria contar chamadas de `requestAnimationFrame` numa página com outros usuários dele (`useFormErrorFeedback` e o que o Next/animações usarem), "manutenção frágil, a pior propriedade num teste que existe para não ser instável". Aqui o caso é diferente em dois pontos: (1) o teste novo **é** o teste do mecanismo defeituoso (não protege o corpo de outro teste), logo sem ele a correção não tem teste e o AC "falha antes, passa depois" do plano não é possível; (2) a retenção não conta chamadas: liga um sinal só entre o envio e a liberação, como a sonda do @qa fez e como a `REL-FIX-003` fez na evidência (`window.__rafMode`). Risco que permanece: o sinal também retém quadros de outros usuários da página durante a janela (por exemplo o resumo de erros do AC3, que usa `useFormErrorFeedback`); por isso as asserções são só sobre a região viva e os títulos, nunca sobre o resumo. **Recomendação do @sm:** aceitar o caso permanente, restrito a este teste (AC7); alternativa B: sonda descartável como evidência e nenhum teste permanente (a correção ficaria sem proteção contra regressão e o AC6 só valeria uma vez). Decisão do @po.
- **(b) Cancelar o quadro também ao desmontar?** O @qa propôs como opcional. Por leitura (não executado), em React 19 chamar `setLiveText` depois do desmonte não gera aviso nem efeito visível, então o ganho é de higiene, não de comportamento observável, e exigiria um `useEffect` de limpeza (sem import novo, AC8). **Recomendação do @sm:** incluir só se o custo for uma linha de efeito e não houver teste novo para ele; caso contrário, fora. Decisão do @po.
- **(c) O envio inválido depois de válido entra no teste E2E ou fica só coberto pelo mesmo mecanismo?** Esse caminho (`:225-228`) só foi lido, não executado. Incluí-lo no E2E custa um caso a mais e a interação do sinal com o quadro do resumo de erros (ver (a)); deixá-lo de fora o deixa dependente da leitura de que os três caminhos passam por `invalidateResult()`. **Recomendação do @sm:** incluir, porque é o único dos três sem execução e a retenção só afeta a região viva; se a interação com o resumo de erros tornar o caso instável, cair para "só pelo mecanismo comum" e registrar a razão. Decisão do @po.
- **(d) A observação da Dieta Renal vira linha de plano?** Ver "Observação fora de escopo" abaixo. Decisão do @po.

## Observação fora de escopo (para o @po; não investigada, nenhuma ação nesta story)

`web/src/components/ferramentas/DietaRenalCalculator.tsx:228-249` (`handleCalcular`): depois de validar, `setCalculando(true)` (`:232`), `await new Promise((r) => setTimeout(r, 500))` (`:233`) e só então `setResultados(...)` (`:242` e `:245`). Os `onChange` do formulário chamam `setResultados(null)` (`:278`, `:303`, `:317`, `:337`, `:352`) mas nada cancela o `setTimeout` pendente: por leitura, se o usuário mudar o formulário durante os 500 ms, o resultado calculado com os valores **antigos** pode aparecer sobre o formulário já alterado. É o mesmo padrão de "efeito atrasado repõe estado invalidado", mas é saída visível (não só região de leitor de tela) e em calculadora clínica. **Não foi investigado nem reproduzido.** Se o @po quiser, vira linha própria no plano, com reprodução primeiro (como o B-18).

## Definição de pronto

AC1 a AC10 marcados com evidência em "Medições" (falha registrada antes, passa depois, regressão da `REL-FIX-003`, gates, CI sem flaky), diff restrito ao AC8, perguntas (a) a (d) respondidas pelo @po antes de implementar, e o AC11 entregue ao orquestrador. "Corrigido" sem a falha registrada antes da mudança em `web/src/` (AC6) não conta.

## Dependências

- Parte da `main` em `51e1327` ou posterior. A `REL-FIX-003` já está mesclada (PR #44), então o spec já tem o CLIN-007 corrigido e o bloco `STAGE_TEXT` da `LAB-FIX-003`; **localizar testes pelo nome**, não por linha (as linhas deste arquivo são da data de redação).
- Independente dos demais itens do plano. O spec roda no grupo `public`, sem sessão e sem Supabase.
- Ambiente: só Chromium; servidor de produção local como no job "E2E Public" (`PLAYWRIGHT_USE_PRODUCTION_SERVER=1`, após `npm run build` em `web/`). **Não rodar `playwright install`.**

## Tarefas

1. Resolver as perguntas (a) a (d) com o @po (antes de qualquer código) — todas as ACs.
2. Escrever o(s) caso(s) novo(s) no spec (AC1, AC2, AC5, AC3 conforme (c), AC4) com retenção de quadro restrita ao caso — AC1 a AC5, AC7.
3. Rodar o spec **antes** da correção, no Chromium com servidor de produção, e colar a falha em "Medições"; conferir que AC4 e AC5 passam — AC6.
4. Corrigir `IRISStagingModel.tsx` (id do quadro em `useRef`, cancelar em `invalidateResult()` e no início do reenvio, zerar quando o quadro roda; desmontagem conforme (b)) — AC1 a AC4, AC8, AC9.
5. Rodar o spec depois da correção (caso novo com `--repeat-each=10`, spec inteiro uma vez, `--retries=0`) e registrar — AC6, AC10.
6. Conferir que `iris-staging.ts`, `tfg-calculator.ts`, a página e o sitemap da IRIS não mudaram — AC9.
7. `npm run lint`, `npm run typecheck`, `npm test` na raiz — AC10.
8. Abrir o PR (via @devops), ler o resultado do job "E2E Public" e registrar — AC10.
9. Passar a atualização da linha B-18 ao orquestrador — AC11.

## Testing

- **Caso(s) novo(s):** `web/tests/e2e/iris-unificada.spec.ts`, Chromium, servidor de produção; retenção do quadro por `addInitScript` e sinal ligado só entre o envio e a liberação; asserções: região viva `''` e zero `resultHeading` depois da edição (ou troca, ou envio inválido) **e** depois da liberação; controle sem edição com o literal; repetição de envio igual.
- **Regressão:** `CLIN-007: vírgula decimal digitada dá o mesmo resultado que ponto` e `AC11/AC16: só teclado, resultado síncrono anunciado na região viva`, sem alteração.
- **Teste de unidade: não há possibilidade para o efeito.** `web/tests/unit/support/render/render.ts:1-18` só oferece `carregarTsx` e `renderizar`, esta última por `renderToStaticMarkup` (render de servidor do primeiro quadro: sem efeito, sem evento, sem `requestAnimationFrame`); `web/package.json` não tem `jsdom`, `happy-dom` nem `testing-library` (`grep` vazio). Os testes de unidade que citam o componente leem o texto-fonte (`iter005-iris-unificada.test.ts:284-294`, `iris-e-funil.test.ts:91-101`). Um teste de leitura de fonte que exigisse `cancelAnimationFrame` provaria só a presença da palavra, não o comportamento, e **não** substitui o E2E; o @sm não o propõe.
- **Gates:** `npm run lint`, `npm run typecheck`, `npm test` na raiz.

## Riscos

- **Cancelar demais e perder o anúncio repetido.** Cancelar no início do reenvio e depois repor tem de manter "esvazia e repõe no quadro seguinte"; um cancelamento que impeça a reposição do envio atual quebra a garantia da `REL-FIX-003`. Mitigação: AC4 e os testes CLIN-007 e AC11/AC16 inalterados.
- **Teste instável por espera.** A espera por "quadros reais depois da liberação" não pode ser `waitForTimeout`; precisa de uma condição (por exemplo, esperar dois quadros dentro da página via `page.evaluate`, como a sonda do @qa, ou `expect(...).toHaveText('')` com o `expect.timeout` padrão sabendo que uma região vazia que **deveria** continuar vazia não tem sinal positivo a esperar). O @dev escolhe e registra; o AC6 (falha pelo motivo certo antes) é o que prova que a espera detecta o defeito.
- **Retenção global de quadro afetando outras partes da página** (resumo de erros do AC3, animações). Mitigação: AC7 (só no caso) e asserções só sobre região viva e títulos.
- **Reprodução com atraso artificial.** O defeito real depende de editar em ~16 ms; o teste prova o caminho de código, não a frequência no uso. Dito como é no AC6 e em "Limites de verificação".
- **Fonte mudar e guardrails de leitura de fonte quebrarem** (lista fechada de imports do componente). Mitigação: AC8, nenhum import novo.

## Fora de escopo

- Qualquer mudança no JSX, na região viva, no cartão, nos textos ou nas regras do estadiamento (`iris-staging.ts`, `tfg-calculator.ts`).
- Contenção, `noindex` e homologação clínica de calculadoras (invariante 5): a IRIS não é contida hoje (AC9); nada disso muda aqui.
- `useFormErrorFeedback.ts` (já cancela o próprio quadro) e qualquer outro componente; a Dieta Renal (observação acima).
- Configuração do Playwright (`retries`, `timeout`, `expect.timeout`), `web/tests/e2e-groups.json` e o CI.
- **Proibido:** `test.skip`, `test.fixme`, `test.only`, `waitForTimeout` para "dar tempo", aumento de `timeout`/`retries`, `continue-on-error`.
- Atualizar o plano ou `docs/STATUS.md` (AC11 passa ao orquestrador).

## Limites de verificação (o que o @sm **não** executou nem conferiu)

- **Nenhum teste, build ou suíte foi executado pelo @sm.** `lint`, `typecheck` e `npm test` não rodaram; nenhum E2E rodou.
- A reprodução (12/12 edição, 12/12 controle, 10/10 troca de espécie) é do @qa, de hoje; o @sm só reconferiu a contagem lendo `results-run1.jsonl` e `results.jsonl` e leu a sonda `b18-probe.spec.ts`. Só Chromium, só `next dev`, sem leitor de tela real: **não se sabe** como um leitor de tela real se comporta nessa janela (o que foi medido é o conteúdo do DOM da região viva).
- **Envio inválido depois de válido** (AC3): apenas leitura de código (`IRISStagingModel.tsx:225-228`); nunca executado.
- A sonda retém **todos** os `requestAnimationFrame` da página enquanto o sinal está ligado, não só o do componente; o @sm não verificou quais outros quadros foram retidos além do campo `heldAfterSubmit` registrado na sonda.
- Não conferido que o `useRef` com `cancelAnimationFrame` resolve os três caminhos: a correção não foi escrita nem executada (decisão de desenho do @qa, lida, não testada).
- Não conferido que React 19 não avisa em `setState` após desmonte (pergunta (b)); é conhecimento do framework, não verificado neste repositório.
- A `DietaRenalCalculator` foi apenas lida (`:228-249`, `:278-352`); o comportamento descrito é inferência da leitura.
- **Divergência com o pedido (contenção):** o pedido dizia que a calculadora continua contida por `ClinicalReviewNotice` e `noindex`. Lido no código: `grep` por `ClinicalReviewNotice`, `noindex` e `robots` em `web/src/app/ferramentas/estadiamento-iris/` e em `IRISStagingModel.tsx` não retorna nada; `ClinicalReviewNotice` é usado só em `reposicao-eletrolitica/page.tsx`, `dieta-renal/page.tsx` e `fluidoterapia/page.tsx`; `web/src/app/sitemap.ts:11` lista `/ferramentas/estadiamento-iris`. Ou seja, a IRIS pública está aberta com o aviso `IRIS_RESULT_NOTICE` (ramo A, `web/src/lib/iris-staging.ts:25`), não contida. O AC9 foi escrito conforme o código; se o @po entender que isso é outra coisa, corrige. O CI e o job "E2E Public" não foram consultados.

## Registro do @sm

- Rascunho redigido pelo agente @sm (AIOX, River) em 2026-12-06 a partir de `docs/plano-conclusao-2026-12.md:78` (B-18), da `REL-FIX-003` (formato e D1 do @po), de `IRISStagingModel.tsx`, `useFormErrorFeedback.ts`, `DietaRenalCalculator.tsx`, `web/tests/unit/support/render/render.ts`, dos testes de unidade que leem o componente e da reprodução do @qa em `/tmp/claude-0/s/414586641564/scratchpad/qa-b18/`. Modelo de formato: `REL-FIX-003`.
- `[AUTO-DECISION]` Uma story só para os três caminhos, correção única em `invalidateResult()` → todos passam pelo mesmo ponto de código (reason: leitura de `:193-196`, `:199`, `:204`, `:226`).
- `[AUTO-DECISION]` Recomendar caso E2E permanente restrito, diferente da D1-B da `REL-FIX-003` → ali o atraso protegia o corpo de outro teste; aqui o teste é o único guardião da correção e o plano exige "falha antes, passa depois"; a decisão fica como pergunta (a) (reason: coerência com a D1 sem contradizê-la).
- `[AUTO-DECISION]` Não propor teste de unidade → sem DOM nem efeito na infraestrutura de unidade (reason: `render.ts` só faz `renderToStaticMarkup`; sem jsdom).
- `[AUTO-DECISION]` Observação da Dieta Renal só registrada, sem AC → fora do B-18 e não investigada (reason: Artigo IV, sem invenção).
- `[AUTO-DECISION]` AC9 escrito conforme o código (IRIS sem `ClinicalReviewNotice` nem `noindex`, no sitemap) e não conforme o pedido → divergência registrada em "Limites de verificação" (reason: Artigo IV, só o que foi lido).

## File List

| Arquivo | Ação |
|---|---|
| `web/src/components/ferramentas/IRISStagingModel.tsx` | A modificar (@dev): id do quadro em `useRef`, cancelamento em `invalidateResult()` e no reenvio |
| `web/tests/e2e/iris-unificada.spec.ts` | A modificar (@dev): caso(s) novo(s) com retenção de quadro restrita ao caso |
| `docs/stories/REL-FIX-012.regiao-de-anuncio-iris-repoe-anuncio-de-resultado-invalidado.md` | Criado (@sm); depois checkboxes, Medições, Dev Agent Record, Change Log |

## Medições

(a preencher pelo @dev: falha antes da correção com comando, asserção, esperado e recebido; passagem depois; regressão do AC4; `--repeat-each=10`; spec inteiro; lint, typecheck, test; CI.)

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho criado a partir do B-18 do plano e da reprodução do @qa (edição 12/12, controle 12/12, troca de espécie 10/10; envio inválido só por leitura). Status: Draft. Perguntas (a) a (d) para o @po | @sm (River) |
