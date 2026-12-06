# REL-FIX-012 — IRIS: o quadro de animação pendente repõe, na região de anúncio, o texto de um resultado já invalidado

**Status:** Done (2026-12-06; mesclada pelo PR #68, merge `c3adb28`; gate do `@qa` CONCERNS sem bloqueio, condição do AC10(d) cumprida no CI do PR: run `47686853263` (`pull_request`, cabeça `57f84a7`, tentativa 1): 12 jobs success e 1 skipped; "E2E Public" 178 passed e 4 skipped (os 174 de antes mais os 4 casos novos), os três "E2E Smoke" 3 passed cada, sem teste instável nem repetido; nenhum artefato `playwright-*`. Sem leitor de tela real; sem conferência pendente do dono.)
**Tipo:** correção de defeito de acessibilidade em componente público (SDC, com TDD) · **Data:** 2026-12-06
**Origem:** item **B-18** de `docs/plano-conclusao-2026-12.md:78` (coluna "Critério de saída": "Reprodução registrada (ou descartada por escrito); se confirmada, teste que falha antes e passa depois, sem perder o anúncio repetido do mesmo texto"). A suspeita nasceu como observação do @po na validação da `REL-FIX-003` (`docs/stories/REL-FIX-003.clin-007-flaky-leitura-crua-da-regiao-de-anuncio-iris.md`, seção "Decisões do @po", último item: "Observação fora do escopo ... Não conferido por execução; se o dono quiser, vira item próprio com mudança em `web/src/`"). Esta story é esse item próprio. Convenção de ID: série `REL-FIX`, 012 conferido livre em `docs/stories/` (a série vai até a 010 no worktree de base `51e1327`).
**Executor:** @dev · **Gate:** @qa · **Estimativa:** 0,5 d para o @dev (teto do plano; ver "Validação do @po", D6), sem contar o gate do @qa.
**Escopo:** `web/src/components/ferramentas/IRISStagingModel.tsx` (guardar e cancelar o id do quadro) e casos novos em `web/tests/e2e/iris-unificada.spec.ts`. **Nenhuma regra clínica, nenhum banco, API, migration ou produção.** A IRIS pública **não** é calculadora contida: é liberada (ramo A, aberta com aviso); esta story não muda esse estado nem o de nenhuma outra calculadora (invariante 5 do `.claude/CLAUDE.md`, ver AC9, corrigido pelo @po).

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

Guardar o id do quadro em um `useRef<number | null>` (`useRef` já é importado em `:10`); cancelar o quadro pendente **dentro de** `invalidateResult()` (ponto único pelo qual passam os três caminhos) e no início do reenvio válido; zerar o ref quando o quadro roda; cancelar também ao desmontar (D2). A sequência "esvaziar e repor no quadro seguinte" tem de continuar (anúncio repetido do mesmo texto). Esta seção descreve intenção, não é código a copiar; nada de produção foi escrito nesta story. Nota do @po: o cancelamento no início do reenvio não tem efeito observável hoje (entre dois envios sem edição o texto é o mesmo, porque os campos não são controlados e só mudam por `onChange`), então não tem AC próprio; o AC4 garante que ele não quebra o anúncio repetido.

## Critérios de aceite

> Todos testáveis. Valores clínicos sintéticos (cão, creatinina 2,0 e 6,0). Nenhum texto digitado vai para relatório. ACs reescritos pelo @po em 2026-12-06 (ver "Validação do @po"; decisões D1 a D6). `TEXTO_ESTAGIO_2` é só o nome usado aqui para o literal `` `Estágio 2 — DRC Leve, via creatinina. ${NOTICE}` `` (o mesmo do teste CLIN-007). Testes localizados **pelo nome**, não pela linha.

- [x] AC1. **Edição de campo não repõe anúncio antigo.** Dado cão e creatinina `2.0` e a retenção de quadro (AC7) ligada, quando o usuário envia (o título `Estágio 2 — ...` aparece), edita a creatinina (`fill('6.0')`) antes da liberação, e o quadro é então liberado e a espera do AC7 termina, então `await expect(liveRegion(page)).toHaveText('')` e `await expect(resultHeading(page)).toHaveCount(0)` valem **depois da edição e de novo depois da liberação e da espera**.
- [x] AC2. **Troca de espécie não repõe anúncio antigo.** Mesmo cenário do AC1, com clique em "Gato" (troca Cão → Gato) no lugar da edição: as mesmas duas asserções depois da troca e depois da liberação e da espera.
- [x] AC3. **Envio inválido depois de válido: coberto pelo ponto comum de cancelamento, sem E2E próprio (D3).** Verificação por leitura do diff, registrada em "Medições" com o trecho: (i) o cancelamento do quadro pendente está **dentro** de `invalidateResult()`, não repetido em cada chamador; (ii) os três chamadores continuam chamando `invalidateResult()`: `handleFieldChange`, `selectSpecies` (quando a espécie muda) e o ramo `if (!input)` de `handleSubmit`. Nenhum caso E2E diz cobrir esse caminho (o roteiro "esvaziar a creatinina e reenviar" passaria antes pelo `onChange`, ou seja, pelo caminho do AC1; razão na D3).
- [x] AC4. **O anúncio repetido do mesmo texto continua (regressão da `REL-FIX-003`).** Com a retenção ligada, dois envios válidos iguais seguidos (sem edição entre eles), cada um com liberação e espera: depois de cada envio e antes da liberação, `toHaveText('')` na região; depois da liberação e da espera, `toHaveText(TEXTO_ESTAGIO_2)` e 1 título; nas duas vezes. Os testes existentes `CLIN-007: vírgula decimal digitada dá o mesmo resultado que ponto` e `AC11/AC16: só teclado, resultado síncrono anunciado na região viva` continuam verdes **sem alteração** (`git diff` não toca o corpo deles).
- [x] AC5. **Controle sem edição.** Com a mesma retenção e **sem** edição, depois da liberação e da espera: `toHaveText(TEXTO_ESTAGIO_2)` na região e `toHaveCount(1)` em `resultHeading(page)` (prova que o mecanismo de teste entrega o anúncio normal). Pode ser o mesmo caso do AC4 (primeiro envio), a critério do @dev.
- [x] AC6. **TDD: falha registrada antes da correção, pela razão certa e de forma repetível.** Os casos novos (AC1, AC2, AC4, AC5) são escritos e executados **antes** de qualquer mudança em `web/src/`, sobre a `main` de partida, com `--retries=0`:
  - AC1 e AC2 **falham em 10 de 10** com `--repeat-each=10`, e a falha registrada é a asserção `toHaveText('')` da região **depois da liberação**, com `Received` contendo `Estágio 2 — DRC Leve, via creatinina.` (texto do resultado antigo). Falha em outro ponto (seletor, título que não aparece, a asserção de depois da edição, tempo do teste de 30 s, navegação) **não conta** e volta ao @dev; menos de 10 de 10 também não conta (indica que a espera do AC7 não garante que o quadro liberado foi aplicado) e volta ao @po.
  - AC4 e AC5 **passam** antes e depois da correção.
  - Depois da correção, AC1, AC2, AC4 e AC5 passam 10 de 10 com `--repeat-each=10 --retries=0`. Comando, linha de resumo e o trecho `Expected`/`Received` da falha anterior ficam em "Medições".
- [x] AC7. **Mecanismo de retenção: no caso, fiel ao cancelamento e sem espera por tempo (D1).**
  - (a) **Onde:** `page.addInitScript` chamado **dentro** de cada caso novo (ou de um `test.describe` só com os casos novos), antes do `page.goto`; nunca no `beforeEach` de nível superior do spec, nunca em outro teste. O sinal de retenção começa desligado e é ligado por `page.evaluate` imediatamente antes do envio.
  - (b) **Fiel ao cancelamento (obrigatório):** enquanto retém, o `requestAnimationFrame` substituto devolve um id **único e diferente de zero** por chamada, e `cancelAnimationFrame` também é substituído para **remover** da fila retida o callback com aquele id (e delegar ao original nos demais casos). A sonda do @qa devolve `-1` e não substitui `cancelAnimationFrame` (`/tmp/.../qa-b18/b18-probe.spec.ts`, lido pelo @po): com ela, o componente corrigido não consegue cancelar o callback retido e o AC1 **continuaria falhando depois da correção**. Copiar a sonda sem isso não atende o AC.
  - (c) **Espera sem tempo fixo:** depois da liberação, o teste espera por condição: os callbacks liberados terminaram (contador incrementado pelo envoltório, lido com `expect.poll`) **e** mais dois quadros reais passaram (`page.evaluate` com dois `requestAnimationFrame` encadeados). Proibido `page.waitForTimeout` e `setTimeout` no lugar dessa espera (a sonda usa `waitForTimeout(300)`; não copiar).
  - (d) **Asserções só sobre a região viva e o título de resultado** enquanto a retenção existir; nunca sobre o resumo de erros, foco, animação ou outra parte da página que use `requestAnimationFrame`.
  - (e) Nenhum `test.skip`, `test.fixme`, `test.only`, `test.setTimeout`, aumento de `timeout`/`retries`. Conferido por `grep` no diff, com o comando registrado.
- [x] AC8. **Escopo do diff e guardrails de leitura de fonte.** `git diff --name-only` contra a `main` de partida lista só `web/src/components/ferramentas/IRISStagingModel.tsx`, `web/tests/e2e/iris-unificada.spec.ts` e esta story (mais o gate do @qa, quando existir). Continuam verdes **sem edição** os testes de unidade que leem o componente: em `web/tests/unit/guardrails/iris-e-funil.test.ts`, `ITER-005 AC16: a tela de IRIS calcula de forma síncrona, sem estado de "calculando"` (proíbe `setTimeout` no componente: o cancelamento não pode usar `setTimeout`), `ITER-005 AC20: a tela de IRIS não consulta sessão nem bloqueia o resultado` (lista fechada de **especificadores de módulo** importados, `:91-101`), `ITER-005 AC20: aviso literal ...` e `ITER-005 AC11: ... região viva fora do condicional` (texto exato da tag da região viva); `web/tests/unit/iter005-iris-unificada.test.ts` (`AC21: o componente renderiza os campos do resultado do motor diretamente`, `:284-294`); `web/tests/unit/guardrails/field-e-graficos.test.ts` (`CLIN-009 ...`) e `web/tests/unit/iter005-contraste-selos.test.ts` (selos do IRIS). **Nenhum especificador de módulo novo**: `useEffect`, se usado (D2), entra no import já existente de `'react'` (`:10`), o que a lista fechada permite porque ela compara só o texto depois de `from` (`iris-e-funil.test.ts:91`).
- [x] AC9. **Nenhuma mudança de regra clínica, de texto clínico, visual, nem de contenção/indexação de calculadora.** (i) `git diff` vazio em `web/src/lib/iris-staging.ts`, `web/src/lib/tfg-calculator.ts`, `web/src/app/ferramentas/estadiamento-iris/page.tsx`, `web/src/app/sitemap.ts`, `web/src/components/ferramentas/ClinicalReviewNotice.tsx` e nas páginas das calculadoras contidas (`web/src/app/ferramentas/{reposicao-eletrolitica,dieta-renal,fluidoterapia}/page.tsx`); garantido pelo AC8, conferido com o comando registrado. (ii) No componente, o diff toca só o estado/ref do quadro, `invalidateResult()`, o trecho do envio que agenda o quadro e (D2) um efeito de limpeza; **não** muda `STAGE_META`, `PROT_META`, `BP_META`, rótulos, nem o JSX (a região viva `<p role="status" aria-live="polite" aria-atomic="true" className="sr-only">` e o cartão ficam idênticos). (iii) Estado de contenção conferido pelo @po: a IRIS é **liberada**, não contida (`docs/clinical/homologacao-clinica-checklist-2026-11-19.md:13`, "Liberada (triagem IRIS 2026)"; decisão do dono "ramo A", resultado aberto com aviso, `docs/STATUS.md:156`; sem `ClinicalReviewNotice` nem `robots` em `web/src/app/ferramentas/estadiamento-iris/`; no sitemap, `web/src/app/sitemap.ts:11`); contidas com `ClinicalReviewNotice` e `robots: { index: false }` são Reposição, Dieta Renal e Fluidoterapia (`page.tsx` de cada uma, `:13`/`:36`, `:22`/`:49`, `:13`/`:38`). Esta story mantém os dois estados como estão.
- [x] AC10. **Gate de saída e CI.** *(@dev: (a) e (b) feitos, ver "Medições"; (b) com o `chrome-headless-shell` 1243 por `executablePath`, não o canal `chrome`; (d) pendente: depende do PR pelo @devops.)*
  - (a) Raiz do repositório: `npm run lint`, `npm run typecheck` e `npm test` verdes, com os números reais registrados; `web/tests/coverage-floor.json` intacto.
  - (b) Local, servidor de produção (`npm run build` em `web/` e `PLAYWRIGHT_USE_PRODUCTION_SERVER=1`), projeto `chromium`, `--retries=0`: casos novos com `--repeat-each=10` (AC6) e o spec `iris-unificada.spec.ts` inteiro uma vez. Registrar qual navegador rodou: fora do CI o projeto `chromium` usa o canal `chrome` por padrão (`web/playwright.config.ts:7`, salvo `PLAYWRIGHT_CHANNEL`); no CI, o Chromium da imagem do Playwright. **Não rodar `playwright install`.**
  - (c) **Navegadores:** o spec roda **só** no projeto `chromium` (grupo `public`, `web/tests/e2e-groups.json:6` e `:19`; o job usa os projetos do grupo, `web/scripts/run-e2e-group.mjs:48`, `.github/workflows/ci.yml:354`). A retenção por `addInitScript` foi reproduzida e é exigida só em Chromium; se um dia o spec entrar em outro projeto, o mecanismo tem de ser revalidado lá antes. O componente alterado também é carregado pelo smoke de outros navegadores (`cross-browser-smoke.spec.ts`, `primary public navigation reaches a live tool`, projetos `chromium-tablet-smoke`, `firefox-smoke`, `webkit-smoke`), sem envio do formulário.
  - (d) **CI do PR (regra de merge do dono, `docs/STATUS.md:55`):** os jobs "E2E Public" e os três "E2E Smoke" verdes, com as contagens de executados e pulados lidas e comparadas às da última execução na `main`. Falha **ou** repetição (`flaky`; o CI tem `retries: 2`, `web/playwright.config.ts:41`) em teste que o PR tocou **bloqueia o merge**. Para esta story, "teste que o PR tocou" é (D5): qualquer teste de `iris-unificada.spec.ts` e qualquer teste E2E que carregue `/ferramentas/estadiamento-iris` (hoje, por `grep`: `tools-functional.spec.ts`, `accessibility-keyboard.spec.ts`, `accessibility-axe.spec.ts` pelos cenários `iris-*` de `a11y-scenarios.ts`, `public-smoke.spec.ts`, `public-flows.spec.ts` e o teste de `cross-browser-smoke.spec.ts` citado em (c); `seo-metadata.spec.ts` só lê o XML do sitemap e não carrega a tela, fica fora; o @dev refaz `grep -rln "estadiamento-iris" web/tests/e2e/` e registra a lista final em "Medições"). Repetição em outro teste segue a regra do dono: mesclar, registrar no plano com a causa (ou "não explicada") e avisar o dono.
- [x] AC11. **Fechamento (tarefa do orquestrador/@po, não do @dev):** depois do merge, a linha B-18 de `docs/plano-conclusao-2026-12.md` é atualizada e a B-42 é acrescentada, com os textos de "Texto proposto para o plano" (ajustados ao resultado real); esta story **não** edita o plano nem `docs/STATUS.md`.

## Perguntas abertas para o @po

> **Respondidas** na seção "Validação do @po" (2026-12-06): (a) → D1, (b) → D2, (c) → D3, (d) → D4. Texto original do @sm mantido abaixo como histórico; prevalecem as decisões e os ACs.

- **(a) Retenção de quadro por `addInitScript` no spec, à luz da D1 da `REL-FIX-003`.** Naquela story o @po rejeitou (D1 → B) um caso permanente com `requestAnimationFrame` **atrasado por envio**, porque isso exigiria contar chamadas de `requestAnimationFrame` numa página com outros usuários dele (`useFormErrorFeedback` e o que o Next/animações usarem), "manutenção frágil, a pior propriedade num teste que existe para não ser instável". Aqui o caso é diferente em dois pontos: (1) o teste novo **é** o teste do mecanismo defeituoso (não protege o corpo de outro teste), logo sem ele a correção não tem teste e o AC "falha antes, passa depois" do plano não é possível; (2) a retenção não conta chamadas: liga um sinal só entre o envio e a liberação, como a sonda do @qa fez e como a `REL-FIX-003` fez na evidência (`window.__rafMode`). Risco que permanece: o sinal também retém quadros de outros usuários da página durante a janela (por exemplo o resumo de erros do AC3, que usa `useFormErrorFeedback`); por isso as asserções são só sobre a região viva e os títulos, nunca sobre o resumo. **Recomendação do @sm:** aceitar o caso permanente, restrito a este teste (AC7); alternativa B: sonda descartável como evidência e nenhum teste permanente (a correção ficaria sem proteção contra regressão e o AC6 só valeria uma vez). Decisão do @po.
- **(b) Cancelar o quadro também ao desmontar?** O @qa propôs como opcional. Por leitura (não executado), em React 19 chamar `setLiveText` depois do desmonte não gera aviso nem efeito visível, então o ganho é de higiene, não de comportamento observável, e exigiria um `useEffect` de limpeza (sem import novo, AC8). **Recomendação do @sm:** incluir só se o custo for uma linha de efeito e não houver teste novo para ele; caso contrário, fora. Decisão do @po.
- **(c) O envio inválido depois de válido entra no teste E2E ou fica só coberto pelo mesmo mecanismo?** Esse caminho (`:225-228`) só foi lido, não executado. Incluí-lo no E2E custa um caso a mais e a interação do sinal com o quadro do resumo de erros (ver (a)); deixá-lo de fora o deixa dependente da leitura de que os três caminhos passam por `invalidateResult()`. **Recomendação do @sm:** incluir, porque é o único dos três sem execução e a retenção só afeta a região viva; se a interação com o resumo de erros tornar o caso instável, cair para "só pelo mecanismo comum" e registrar a razão. Decisão do @po.
- **(d) A observação da Dieta Renal vira linha de plano?** Ver "Observação fora de escopo" abaixo. Decisão do @po.

## Observação fora de escopo (para o @po; não investigada, nenhuma ação nesta story)

`web/src/components/ferramentas/DietaRenalCalculator.tsx:228-249` (`handleCalcular`): depois de validar, `setCalculando(true)` (`:232`), `await new Promise((r) => setTimeout(r, 500))` (`:233`) e só então `setResultados(...)` (`:242` e `:245`). Os `onChange` do formulário chamam `setResultados(null)` (`:278`, `:303`, `:317`, `:337`, `:352`) mas nada cancela o `setTimeout` pendente: por leitura, se o usuário mudar o formulário durante os 500 ms, o resultado calculado com os valores **antigos** pode aparecer sobre o formulário já alterado. É o mesmo padrão de "efeito atrasado repõe estado invalidado", mas é saída visível (não só região de leitor de tela) e em calculadora clínica. **Não foi investigado nem reproduzido.** Se o @po quiser, vira linha própria no plano, com reprodução primeiro (como o B-18).

> **@po (D4):** vira a linha **B-42** (texto em "Texto proposto para o plano"), só reprodução primeiro, sem tocar o componente contido. Conferido por leitura: os campos do formulário não ficam desabilitados durante a espera (só o botão de envio tem `disabled={calculando}`, `DietaRenalCalculator.tsx:365`), e a limpeza `handleReset` (`:251-255`) também só faz `setResultados(null)`, sem cancelar a espera. Nenhuma ação nesta story.

## Definição de pronto

AC1 a AC10 marcados com evidência em "Medições" (falha antes em 10 de 10 pela razão certa, passa depois, regressão da `REL-FIX-003`, leitura do diff do AC3, gates, CI sem falha nem repetição em teste tocado), diff restrito ao AC8, e o AC11 entregue ao orquestrador. "Corrigido" sem a falha registrada antes da mudança em `web/src/` (AC6) não conta. Um teste novo que passe antes da correção, ou que dependa de `waitForTimeout`, também não conta.

## Dependências

- Parte da `main` em `51e1327` ou posterior. A `REL-FIX-003` já está mesclada (PR #44), então o spec já tem o CLIN-007 corrigido e o bloco `STAGE_TEXT` da `LAB-FIX-003`; **localizar testes pelo nome**, não por linha (as linhas deste arquivo são da data de redação).
- Independente dos demais itens do plano. O spec roda no grupo `public`, sem sessão e sem Supabase.
- Ambiente: só Chromium (projeto `chromium`; ver AC10(b) sobre o canal local); servidor de produção local como no job "E2E Public" (`PLAYWRIGHT_USE_PRODUCTION_SERVER=1`, após `npm run build` em `web/`). **Não rodar `playwright install`.**
- Decisões do @po D1 a D6 já tomadas (seção "Validação do @po"); nada a perguntar antes de começar.

## Tarefas

1. ~~Resolver as perguntas (a) a (d) com o @po~~ — feito na validação (D1 a D4).
2. Escrever os casos novos no spec (AC1, AC2, AC4, AC5), com a retenção restrita aos casos, fiel ao `cancelAnimationFrame` e com espera por condição — AC1, AC2, AC4, AC5, AC7.
3. Rodar os casos novos **antes** da correção (`--repeat-each=10 --retries=0`, Chromium, servidor de produção) e colar em "Medições" a falha de AC1 e AC2 (10 de 10, `Expected`/`Received`) e a passagem de AC4 e AC5 — AC6.
4. Corrigir `IRISStagingModel.tsx`: id do quadro em `useRef`, cancelamento dentro de `invalidateResult()` e no início do reenvio, ref zerado quando o quadro roda, cancelamento na desmontagem (D2), sem `setTimeout` e sem especificador de import novo — AC1 a AC4, AC8, AC9.
5. Registrar a leitura do diff do AC3 (cancelamento dentro de `invalidateResult()`, três chamadores) — AC3.
6. Rodar depois da correção: casos novos com `--repeat-each=10 --retries=0` e o spec inteiro uma vez — AC6, AC10(b).
7. Conferir com `git diff --name-only` e `git diff` os arquivos do AC8 e do AC9 — AC8, AC9.
8. `npm run lint`, `npm run typecheck`, `npm test` na raiz — AC10(a).
9. PR via @devops; ler "E2E Public" e os três "E2E Smoke", contagens e repetições, e aplicar a regra do AC10(d) — AC10.
10. Entregar ao orquestrador os textos da B-18 e da B-42 (ajustados ao resultado real) — AC11.

## Testing

- **Casos novos:** `web/tests/e2e/iris-unificada.spec.ts`, projeto `chromium`, servidor de produção; retenção do quadro por `addInitScript` dentro dos casos, com ids únicos e `cancelAnimationFrame` substituído (AC7(b)); sinal ligado por `page.evaluate` imediatamente antes do envio; espera por condição depois da liberação (AC7(c)); asserções: região viva `''` e zero `resultHeading` depois da edição ou da troca **e** depois da liberação; controle sem edição com o literal; repetição de envio igual. O caminho "envio inválido depois de válido" não tem caso E2E (D3, AC3).
- **Regressão:** `CLIN-007: vírgula decimal digitada dá o mesmo resultado que ponto` e `AC11/AC16: só teclado, resultado síncrono anunciado na região viva`, sem alteração.
- **Teste de unidade: não há possibilidade para o efeito.** `web/tests/unit/support/render/render.ts:1-18` só oferece `carregarTsx` e `renderizar`, esta última por `renderToStaticMarkup` (render de servidor do primeiro quadro: sem efeito, sem evento, sem `requestAnimationFrame`); `web/package.json` não tem `jsdom`, `happy-dom` nem `testing-library` (`grep` vazio). Os testes de unidade que citam o componente leem o texto-fonte (`iter005-iris-unificada.test.ts:284-294`, `iris-e-funil.test.ts:91-101`). Um teste de leitura de fonte que exigisse `cancelAnimationFrame` provaria só a presença da palavra, não o comportamento, e **não** substitui o E2E; o @sm não o propõe.
- **Gates:** `npm run lint`, `npm run typecheck`, `npm test` na raiz.

## Riscos

- **Cancelar demais e perder o anúncio repetido.** Cancelar no início do reenvio e depois repor tem de manter "esvazia e repõe no quadro seguinte"; um cancelamento que impeça a reposição do envio atual quebra a garantia da `REL-FIX-003`. Mitigação: AC4 e os testes CLIN-007 e AC11/AC16 inalterados.
- **Teste instável por espera.** A espera por "quadros reais depois da liberação" não pode ser `waitForTimeout`; precisa de uma condição (por exemplo, esperar dois quadros dentro da página via `page.evaluate`, como a sonda do @qa, ou `expect(...).toHaveText('')` com o `expect.timeout` padrão sabendo que uma região vazia que **deveria** continuar vazia não tem sinal positivo a esperar). O @dev escolhe e registra; o AC6 (falha pelo motivo certo antes) é o que prova que a espera detecta o defeito. **(@po) Superado pelo AC7(c):** a espera é por condição (callbacks liberados concluídos e dois quadros reais), e o AC6 exige 10 de 10 falhas antes.
- **Retenção global de quadro afetando outras partes da página** (resumo de erros do AC3, animações). Mitigação: AC7 (só no caso) e asserções só sobre região viva e títulos.
- **Reprodução com atraso artificial.** O defeito real depende de editar em ~16 ms; o teste prova o caminho de código, não a frequência no uso. Dito como é no AC6 e em "Limites de verificação".
- **Fonte mudar e guardrails de leitura de fonte quebrarem** (lista fechada de imports do componente; proibição de `setTimeout` no componente). Mitigação: AC8, nenhum especificador de módulo novo, cancelamento sem `setTimeout`.
- **(@po) Mecanismo de teste que não respeita `cancelAnimationFrame`.** Se o substituto devolver id fixo (a sonda devolve `-1`) ou não substituir `cancelAnimationFrame`, o callback retido roda na liberação mesmo depois de o componente corrigido cancelá-lo, e o teste falha antes **e depois** (a correção parece não funcionar). Mitigação: AC7(b).
- **(@po) Teste que passa antes da correção por espera curta demais.** `toHaveText('')` passa na primeira leitura se o quadro liberado ainda não foi aplicado pelo React; aí o teste não detecta o defeito. Mitigação: espera por condição do AC7(c) e exigência de **10 de 10** falhas antes da correção (AC6); menos que isso volta ao @po.
- **(@po) Ações do Playwright durante a retenção.** `fill` e clique em botão foram executados com a retenção ligada na sonda do @qa (12 de 12 e 10 de 10, Chromium, `next dev`); não foi medido com servidor de produção nem fora do Chromium. Mitigação: AC10(c) restringe o mecanismo ao projeto `chromium`; se uma ação travar durante a retenção, o @dev registra e volta ao @po, sem aumentar `timeout`.
- **(@po) O componente alterado também roda nos smokes de Firefox, WebKit e Chromium tablet** (só carrega a tela, sem envio). Mitigação: AC10(d) exige os três "E2E Smoke" sem falha nem repetição nesse teste.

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

## Validação do @po (Pax, 2026-12-06)

Checklist de 10 pontos de `.claude/rules/story-lifecycle.md` (Phase 2), aplicada ao rascunho `f0aed5c` com conferência no código do worktree (base `51e1327`). Nota antes das correções; as correções abaixo já estão aplicadas nos ACs, tarefas, riscos e File List.

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título claro e objetivo | 1 | Diz o defeito e o efeito. |
| 2 | Descrição completa | 1 | Conferidas por leitura todas as linhas citadas de `IRISStagingModel.tsx` (`:10`, `:185`, `:193-196`, `:198-201`, `:203-207`, `:225-228`, `:234-236`, `:270`, `:331`, `:354`, `:379`, `:400`, `:419-421`) e `useFormErrorFeedback.ts:56-57`. |
| 3 | ACs testáveis | 0,5 | Três falhas corrigidas: (i) o mecanismo da sonda devolve `-1` e não substitui `cancelAnimationFrame`, então o teste não passaria depois da correção (AC7(b)); (ii) o roteiro do AC3 ("creatinina esvaziada") passa pelo `onChange` e testaria o caminho do AC1, não o do envio inválido (D3); (iii) a espera depois da liberação estava em aberto, e uma espera curta faria o teste passar antes da correção sem detectar nada (AC7(c), AC6 com 10 de 10). |
| 4 | Escopo (dentro e fora) | 1 | Lista de guardrails de leitura de fonte ampliada no AC8 (proibição de `setTimeout` em `iris-e-funil.test.ts`, teste AC16). |
| 5 | Dependências | 1 | Acrescentado o canal local do Chromium (AC10(b)). |
| 6 | Estimativa | 1 | 0,25 a 0,5 d do plano; fixada em 0,5 d (D6). |
| 7 | Valor | 1 | Claro: único canal do estágio para quem usa leitor de tela. |
| 8 | Riscos | 0,5 | Faltavam: mecanismo infiel ao cancelamento, teste que passa antes por espera curta, smoke de outros navegadores carregando o componente. Acrescentados. |
| 9 | Definição de pronto | 1 | Reforçada (10 de 10 antes, CI sem repetição em teste tocado). |
| 10 | Alinhamento com a fonte | 1 | B-18 (`docs/plano-conclusao-2026-12.md:78`) pede "teste que falha antes e passa depois, sem perder o anúncio repetido": AC6 e AC4. AC9 ajustado ao estado real de contenção. |

**Nota: 9/10. Veredito: GO** (≥ 7), com as correções aplicadas nesta revisão. Status: `Draft` → `Ready`.

### Decisões do @po

Prevalecem sobre as recomendações do @sm e sobre "Correção mínima proposta".

- **D1 (pergunta (a)) → aceita a retenção de quadro por `addInitScript` como teste permanente, restrita aos casos novos e fiel ao cancelamento (AC7).** Confronto com a minha D1 da `REL-FIX-003` (D1 → B, `REL-FIX-003...md:90`): ali recusei o caso permanente por duas razões, e nenhuma vale aqui. (1) "Um teste separado com atraso protege só o próprio corpo, não o do CLIN-007": aqui o corpo do teste **é** o comportamento protegido (o componente não pode repor anúncio invalidado); sem esse caso a correção fica sem teste e o critério do B-18 ("falha antes, passa depois") é impossível. (2) "O atraso teria de ser por envio, o que exige contar chamadas de `requestAnimationFrame`": aqui não se conta nada; um sinal ligado por `page.evaluate` antes do envio retém tudo até a liberação. O que sobra da fragilidade apontada naquela D1 (a retenção pega também outros usuários de `requestAnimationFrame` da página) fica contido por AC7(a) (só nos casos novos), AC7(d) (asserções só na região viva e no título) e AC10(c) (só Chromium, onde foi reproduzido). Condição nova, que a sonda não cumpre: ids únicos e `cancelAnimationFrame` substituído (AC7(b)).
- **D2 (pergunta (b)) → incluir o cancelamento na desmontagem, sem teste novo.** Custo de um efeito de limpeza com `useEffect` no import já existente de `'react'` (a lista fechada de `iris-e-funil.test.ts:91-101` compara só especificadores de módulo, então é permitido), mesmo padrão do vizinho `useFormErrorFeedback.ts:56-57`. Sem efeito observável conhecido (a afirmação sobre o React 19 não avisar `setState` após desmonte não foi conferida neste repositório), por isso nenhum AC de comportamento: verificado por leitura do diff (AC9(ii)).
- **D3 (pergunta (c)) → sem caso E2E para "envio inválido depois de válido"; coberto pelo ponto único de cancelamento dentro de `invalidateResult()`, verificado por leitura do diff (AC3).** Razão, conferida no código: os campos não são controlados (`fieldControlProps` não repassa `value`, `web/src/lib/forms/field-a11y.ts:82-95`; cada `<input>` só tem `onChange` próprio, `IRISStagingModel.tsx:331`, `:354`, `:379`, `:400`), e a espécie só muda por `selectSpecies` (`:203-207`). Logo, entre um envio válido e o quadro dele, o formulário só fica inválido depois de passar por `handleFieldChange` → `invalidateResult()` (caminho do AC1) ou por troca de espécie (AC2). Um E2E "esvaziar a creatinina e reenviar" exercitaria o caminho do AC1 primeiro e daria um falso registro de cobertura do ramo `if (!input)`. Forçar o ramo isolado exigiria mudar o valor do campo por script sem evento, o que não é uso real. A recomendação do @sm (incluir) partia da premissa de que o caso exercitaria o ramo `:225-228`; não exercita.
- **D4 (pergunta (d)) → sim, vira a linha B-42, só com reprodução primeiro e sem tocar o componente contido.** A Dieta Renal é calculadora contida (`web/src/app/ferramentas/dieta-renal/page.tsx:22` `robots: { index: false, follow: true }` e `:49` `ClinicalReviewNotice`), com homologação prevista na C-06 (`HOMOL-003`, `docs/plano-conclusao-2026-12.md`, Sprint C); o guardrail `field-e-graficos.test.ts` chama as contidas de "intocáveis" no comentário do teste CLIN-009. Por isso: o `@qa` reproduz; se confirmar, o `@po` leva como requisito da `HOMOL-003` ou, por decisão do dono, story própria. Texto em "Texto proposto para o plano".
- **D5 (AC10) → "teste que o PR tocou", para a regra de merge do dono (`docs/STATUS.md:55`), inclui todo teste de `iris-unificada.spec.ts` e todo E2E que carregue `/ferramentas/estadiamento-iris`.** O PR muda o componente que esses testes montam; uma repetição neles não pode ser tratada como ruído alheio. Falha ou repetição nesses testes bloqueia o merge; nos demais, vale a regra do dono (mesclar, registrar, avisar).
- **D6 (estimativa) → 0,5 d para o @dev**, teto do plano: a correção é pequena, mas o mecanismo de retenção fiel ao cancelamento, as 10 repetições antes e depois e o build de produção ocupam a maior parte do tempo.
- **Correção de contenção (ponto 1 do pedido do orquestrador):** confirmado o que o @sm leu. A IRIS pública está **liberada**: `docs/clinical/homologacao-clinica-checklist-2026-11-19.md:13` ("Liberada (triagem IRIS 2026)"), decisão do dono "ramo A" em `docs/STATUS.md:156`, sem `ClinicalReviewNotice`/`robots` em `web/src/app/ferramentas/estadiamento-iris/`, no sitemap (`web/src/app/sitemap.ts:11`). AC9 reescrito para garantir que nada muda nem na IRIS nem nas contidas. **Observação para o orquestrador, sem ação aqui:** a coluna de observação daquela linha 13 do checklist de homologação ainda diz "Estágios 2–4 exigem login (`requiresAuth: finalStage >= 2`)", o que contradiz o ramo A (`STATUS.md:156`) e o guardrail que proíbe `requiresAuth` no componente (`iris-e-funil.test.ts`, teste `ITER-005 AC20: a tela de IRIS não consulta sessão nem bloqueia o resultado`). Documento clínico desatualizado; correção é de outro item, não desta story.
- **Caminho do guardrail (ponto 2 do pedido):** o arquivo é `web/tests/unit/guardrails/iris-e-funil.test.ts` (não `web/tests/unit/iris-e-funil.test.ts`); a lista fechada está em `:91-101` e compara só especificadores (`from '...'`). `useRef` já é importado (`IRISStagingModel.tsx:10`) e `useEffect` entraria no mesmo import de `'react'`: **o teste não precisa ser atualizado** e não entra na File List.

### O que o @po não conferiu

- Não executei nenhum teste, build, lint, typecheck nem E2E; nada da sonda do @qa foi reexecutado. Li `b18-probe.spec.ts` (mecanismo) e não os arquivos `.jsonl`.
- Não conferi que ações do Playwright (`fill`, `click`) funcionam durante a retenção com servidor de produção; só que funcionaram na sonda em `next dev` (registro do @qa).
- Não conferi o momento exato em que o React 19 aplica um `setState` feito dentro de um callback de `requestAnimationFrame`; por isso o AC6 exige 10 de 10 falhas antes, como prova empírica de que a espera do AC7(c) basta.
- Não consultei o CI nem o GitHub (contagens da `main` para o AC10 ficam com o @dev/@devops).
- Não reproduzi o defeito da Dieta Renal (D4); a B-42 descreve leitura de código.
- O próximo ID livre `B-42` é do orquestrador: neste worktree o plano vai até a B-38 (`B-39` a `B-41` não aparecem em `docs/`); não conferi as outras branches.

## Texto proposto para o plano

Para o orquestrador aplicar em `docs/plano-conclusao-2026-12.md` (Sprint B) **depois do merge** (AC11), ajustando ao resultado real. Esta story não edita o plano.

**Substituto da linha B-18:**

| B-18 | **Reproduzido em 2026-12-06** pelo `@qa` (sonda descartável com o quadro de animação retido, só Chromium com `next dev`: edição de campo 12/12 e troca de espécie 10/10 repõem na região de anúncio o texto do resultado já invalidado, com zero resultados na tela; controle sem edição 12/12 normal). Correção na story `REL-FIX-012` (validada pelo `@po`, GO 9/10): o quadro pendente é guardado e cancelado em `IRISStagingModel.tsx` (dentro da invalidação, no reenvio e ao desmontar), com teste E2E que retém o quadro só nos casos novos. O envio inválido depois de um válido fica coberto pelo mesmo ponto de cancelamento (D3 da story: o formulário só fica inválido depois de uma edição, que já invalida). Texto original: IRIS pública, região de anúncio para leitor de tela (`IRISStagingModel.tsx`): no envio o texto é esvaziado e reposto no quadro de animação seguinte; pela leitura do código (observação do `@po` na validação da `REL-FIX-003`, **não conferida por execução**), se um campo for editado antes desse quadro rodar, o resultado é invalidado mas o anúncio antigo ainda pode ser reposto. Janela de milissegundos. Primeiro passo: reproduzir com o quadro atrasado; só corrigir se reproduzir | `@dev` implementa; `@qa` gate; `@devops` PR | REL-FIX-003 | 0,5 d | Casos novos falham 10 de 10 antes da correção (região com o texto antigo) e passam 10 de 10 depois, sem perder o anúncio repetido do mesmo texto; lint, typecheck e test verdes; "E2E Public" e os três "E2E Smoke" do PR sem falha nem repetição em teste que carregue a IRIS |

**Linha nova B-42:**

| B-42 | Dieta Renal (calculadora **contida**: `ClinicalReviewNotice` e `noindex`, `web/src/app/ferramentas/dieta-renal/page.tsx:22` e `:49`): `handleCalcular` espera 500 ms (`setTimeout`, `DietaRenalCalculator.tsx:233`) e só depois grava o resultado calculado com os valores do momento do envio (`:242`, `:245`); os campos continuam editáveis durante a espera (só o botão de envio fica desabilitado, `:365`), e as edições e a limpeza esvaziam o resultado (`:254`, `:278`, `:303`, `:317`, `:337`, `:352`) sem cancelar a espera. Pela leitura (observação do `@sm` na `REL-FIX-012`, **não conferida por execução**), mudar o formulário nesses 500 ms pode fazer aparecer o resultado dos valores antigos sobre o formulário já alterado. Primeiro passo: reproduzir; **não mexer no componente contido** sem decisão do dono | `@qa` reproduz; se confirmar, `@po` leva como requisito da `HOMOL-003` (C-06) ou, por decisão do dono, story própria (`@sm` `@po` `@dev` `@qa`) | — | 0,25 d (reprodução); correção a estimar | Reprodução registrada (ou descartada por escrito) com comando e resultado; se confirmada, requisito escrito na C-06 (ou story própria autorizada pelo dono) com teste que falha antes e passa depois; contenção da Dieta Renal (`ClinicalReviewNotice`, `noindex`, fora do sitemap) inalterada |

## File List

| Arquivo | Ação |
|---|---|
| `web/src/components/ferramentas/IRISStagingModel.tsx` | Modificado (@dev, `47ca187`): id do quadro em `useRef` (`liveFrameRef`), `cancelPendingLiveFrame()` chamado dentro de `invalidateResult()`, no início do reenvio válido e na limpeza de um `useEffect` (D2); ref zerado quando o quadro roda; `useEffect` no import já existente de `'react'`; sem `setTimeout`; JSX intacto |
| `web/tests/e2e/iris-unificada.spec.ts` | Modificado (@dev, `99c1919`): bloco `REL-FIX-012: quadro de anúncio retido não repõe resultado invalidado` com quatro casos (AC1, AC2, AC4, AC5) e a retenção de quadro instalada só neles (AC7); só inserções, nenhum teste existente alterado |
| `web/tests/unit/guardrails/iris-e-funil.test.ts` | Modificado (orquestrador, depois do gate): um teste novo de leitura de fonte que trava o cancelamento dentro de `invalidateResult()` e os três chamadores (fecha TEST-RF12-01) |
| `docs/qa/gates/REL-FIX-012-regiao-de-anuncio-iris-repoe-anuncio-de-resultado-invalidado.yml` | Criado (@qa, `235900d`): CONCERNS sem bloqueio; bloco `apos_o_gate` do orquestrador |
| `docs/stories/REL-FIX-012.regiao-de-anuncio-iris-repoe-anuncio-de-resultado-invalidado.md` | Criado (@sm); validado (@po); depois checkboxes, Medições, Dev Agent Record, Change Log |

Depois do gate (orquestrador, achado TEST-RF12-01): `web/tests/unit/guardrails/iris-e-funil.test.ts` ganhou **um** teste, `REL-FIX-012 AC3: o quadro pendente é cancelado dentro de invalidateResult(), ponto comum dos três caminhos` (só inserção; os testes que já existiam continuam verdes sem edição, AC8). Registro no bloco `apos_o_gate` do gate.

## QA Results

**Gate:** CONCERNS (sem bloqueio para o PR; código aprovado) · **Revisor:** Quinn (@qa) · **Data:** 2026-12-06 · **HEAD revisado:** `f348e7a` (base `2c8eed0`) · Arquivo: `docs/qa/gates/REL-FIX-012-regiao-de-anuncio-iris-repoe-anuncio-de-resultado-invalidado.yml`. Evidências brutas em `/tmp/claude-0/s/414586641564/scratchpad/qa-b18-gate/`.

Executado pelo @qa (Chromium `chrome-headless-shell` 1243 por `executablePath`, config descartável fora do repositório, servidor de produção `next start` na porta 3318 subido e derrubado pelo @qa, `--retries=0`):

- **Escopo (AC8, AC9):** `git diff --name-only 2c8eed0` → só componente (+19/-2), spec (+141/-0) e story. Nenhum atributo da região viva, JSX, texto, `STAGE_META`/`PROT_META`/`BP_META` mudou (`grep` no diff vazio). `grep` de `waitForTimeout`/`setTimeout`/`skip`/`only`/`fixme`/`timeout`/`retries` no diff do spec: vazio.
- **AC6 refeito com build própria:** antes (só o componente de `2c8eed0`), `--repeat-each=10 --workers=1` → AC1 e AC2 falham 10 de 10 em "região de anúncio depois da liberação do quadro" (`:453`, `:465`), `Received` com o texto do Estágio 2 em 20 de 20; AC4 e AC5 passam 10 de 10. Depois → 40 de 40.
- **Estabilidade:** casos novos `--repeat-each=30` com 1 worker (120/120) e com 4 workers (120/120); spec inteiro 3 vezes (18/18 cada); `tools-functional`, `accessibility-keyboard`, `accessibility-axe`, `public-smoke`, `public-flows` uma vez (125/125); smoke `primary public navigation reaches a live tool` só no Chromium (1/1). Total dos casos novos depois da correção: 312 execuções, 0 falhas; arquivo inteiro: 54 execuções, 0 falhas. O CI roda "E2E Public" com `--workers=1` (`ci.yml:356`, lido).
- **AC7:** `addInitScript` só dentro dos casos novos; teste temporário `QA-LEAK` (inserido e revertido) confirmou 5 de 5 que um teste sem `installFrameHold`, rodando no mesmo worker logo depois de um caso com retenção, tem `requestAnimationFrame`/`cancelAnimationFrame` nativos e nenhum `__irisFrameHold`.
- **`useEffect(() => cancelPendingLiveFrame, [])`:** estável (a função só lê o ref); `eslint --max-warnings=0` exit 0. Strict Mode limpa na montagem com o ref nulo, antes de qualquer envio: sem perda de anúncio. Executado em `next dev`: REL-FIX-012, CLIN-007 e AC11/AC16 18 de 18.
- **Mutações do @qa (10):** mortas pelo spec novo (b) ref zerado sem `cancelAnimationFrame`, (c) cancelamento só na edição de campo (pega pelo AC2), (f) microtarefa no lugar do quadro (só os casos novos pegam; os antigos passam), (h) efeito sem `[]` (perde o anúncio: AC4, AC5, CLIN-007, AC11/AC16); morta pelos testes antigos (i) `invalidateResult` sem `setLiveText('')`; vivas e aceitas (a) cancelar depois de `setLiveText('')` sem zerar o ref e (d) callback sem zerar o ref (equivalentes: cancelar id já executado é nulo), (e) sem efeito de limpeza (D2), (g) M5 do @dev (equivalente no DOM mesmo com textos diferentes entre envios: os dois callbacks caem no mesmo quadro e o React aplica só o último); viva com achado low (j) cancelamento fora de `invalidateResult` e sem cancelar no ramo inválido.
- **Caminho D3 executado pela primeira vez:** envio válido com o quadro retido, `form.reset()` por script (sem evento: o título continua, nenhum `onChange` rodou), reenvio inválido, liberação → antes da correção 3 de 3 com o Estágio 2 na região e 0 títulos; depois 3 de 3 região vazia. Esvaziar a creatinina com `fill('')` passa antes pelo `onChange` (título some antes do reenvio), como o @po afirmou. Nenhum contraexemplo de uso real encontrado (sem botão de reset; colar, autocompletar, desfazer e arrastar disparam `input`: conhecimento de plataforma, não executado).
- **AC10(a):** `npm run lint` exit 0; `npm run typecheck` exit 0; `npm test` 1073/1073, piso OK; guardrails de leitura de fonte verdes sem edição.
- **Achados:** REQ-RF12-01 (medium, não bloqueia o PR, condição para Done: AC10(d) no CI); TEST-RF12-01 (low, não bloqueia: ramo inválido sem teste permanente, mutação (j) viva no spec); TEST-RF12-02 (info, fechado: vivas a, d, e, g aceitas).
- **Não executado:** CI do PR; tablet, Firefox e WebKit; canal `chrome`; leitor de tela real; autofill/colar com quadro retido; Fast Refresh; CodeRabbit.
- Status não alterado pelo @qa: Done depois do AC10(d) conferido.

## Medições

Executado pelo @dev em 2026-12-06 no worktree `local/b18` (base `2c8eed0`). Ambiente: config descartável **fora do repositório** (`/tmp/claude-0/s/414586641564/scratchpad/dev-b18/playwright.dev-b18.config.ts`), que espelha `timeout` 30 s, `expect.timeout` 10 s e `retries` 0 do `web/playwright.config.ts`, projeto `chromium` (`devices['Desktop Chrome']`) com `executablePath` apontando para `/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell` (o Playwright 1.61.1 pede o build 1228, ausente; **não** foi rodado `playwright install`; não é o canal `chrome` do padrão local). Servidor de produção: `npm run build` em `web/` (com `NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co` e chave anônima de exemplo) e `npm run start -- --hostname localhost --port 3218`, subido e derrubado pelo próprio Playwright (`reuseExistingServer: false`). `web/playwright.config.ts` e `web/tests/e2e-groups.json` não foram alterados. Registros brutos em `/tmp/claude-0/s/414586641564/scratchpad/dev-b18/`.

### AC6: antes da correção (spec `99c1919`, componente igual a `2c8eed0`, build de produção `build-antes.log`)

Comando (em `web/`):

```
npx playwright test -c /tmp/claude-0/s/414586641564/scratchpad/dev-b18/playwright.dev-b18.config.ts iris-unificada.spec.ts -g "REL-FIX-012" --repeat-each=10 --retries=0
```

Resumo (`antes-repeat10.log`): `Running 40 tests using 2 workers` · `20 failed` · `20 passed (2.1m)`.

| Caso | Falhou | Passou |
|---|---|---|
| AC1 (edição da creatinina) | 10 | 0 |
| AC2 (troca Cão → Gato) | 10 | 0 |
| AC4 (dois envios iguais) | 0 | 10 |
| AC5 (controle sem edição) | 0 | 10 |

As 20 falhas são todas na asserção `toHaveText('')` **depois da liberação** (`Error: região de anúncio depois da liberação do quadro`, 20 de 20; `iris-unificada.spec.ts:453` no AC1, 10 vezes, e `:465` no AC2, 10 vezes). Nenhuma falha em seletor, título, asserção de depois da edição/troca, tempo do teste ou navegação. Trecho (AC2; o do AC1 é idêntico, linha `:453`):

```
Error: região de anúncio depois da liberação do quadro

expect(locator).toHaveText(expected) failed

Locator:  locator('main p.sr-only[role="status"][aria-live="polite"]')
Expected: ""
Received: "Estágio 2 — DRC Leve, via creatinina. O resultado precisa ser confirmado pelo médico-veterinário."
Timeout:  10000ms
```

`Received` com esse texto em 20 de 20 falhas (`grep -E "^\s+Received: " antes-repeat10.log | sort | uniq -c`).

### AC6: depois da correção (`47ca187`, novo build de produção `build-depois.log`)

Mesmo comando. Resumo (`depois-repeat10.log`): `Running 40 tests using 2 workers` · `40 passed (20.8s)`. AC1, AC2, AC4 e AC5: 10 de 10 cada.

### AC10(b): spec inteiro e specs que carregam a IRIS (servidor de produção, `47ca187`, `--retries=0`, uma vez)

- `iris-unificada.spec.ts` inteiro: `Running 18 tests using 2 workers` · `18 passed (11.1s)` (14 existentes + 4 novos) — `depois-spec-inteiro.log`.
- `grep -rln "estadiamento-iris" web/tests/e2e/` → `a11y-scenarios.ts`, `tools-functional.spec.ts`, `accessibility-keyboard.spec.ts`, `iris-unificada.spec.ts`, `cross-browser-smoke.spec.ts`, `seo-metadata.spec.ts`, `public-smoke.spec.ts`, `public-flows.spec.ts`; `a11y-scenarios.ts` é importado por `accessibility-axe.spec.ts` (entre outros). Lista final de D5: `iris-unificada`, `tools-functional`, `accessibility-keyboard`, `accessibility-axe`, `public-smoke`, `public-flows` e o teste de `cross-browser-smoke` (`seo-metadata` só lê o sitemap, fora).
- `tools-functional.spec.ts accessibility-keyboard.spec.ts accessibility-axe.spec.ts public-smoke.spec.ts public-flows.spec.ts` (specs inteiros): `Running 125 tests using 2 workers` · `125 passed (1.2m)` — `depois-specs-iris.log`.
- `cross-browser-smoke.spec.ts -g "primary public navigation reaches a live tool"`: `1 passed`, mas **só no Chromium desktop da config descartável**; os projetos `chromium-tablet-smoke`, `firefox-smoke` e `webkit-smoke` **não** foram executados (Firefox e WebKit não estão instalados em `/opt/pw-browsers/`). Ficam para o CI (AC10(d)).

### AC3: leitura do diff

```
   function invalidateResult() {
+    cancelPendingLiveFrame()
     setView(null)
     setLiveText('')
   }
```

(i) O cancelamento está **dentro** de `invalidateResult()`; nenhum chamador o repete. (ii) `grep -n "invalidateResult()" IRISStagingModel.tsx` depois da correção: `:205` (definição), `:212` (`handleFieldChange`), `:217` (`selectSpecies`, `if (next !== species) invalidateResult()`), `:239` (ramo `if (!input)` de `handleSubmit`). Os três chamadores continuam. Nenhum caso E2E diz cobrir o envio inválido (D3).

### AC7(e), AC8, AC9: conferências

- `git diff 2c8eed0 -- web/tests/e2e/iris-unificada.spec.ts | grep -nE "^[+-].*(waitForTimeout|setTimeout|test\.skip|test\.fixme|test\.only|test\.setTimeout|retries|timeout:)"` → nenhuma linha (saída 1). Linhas removidas do spec: 0 (corpos de `CLIN-007` e `AC11/AC16` intactos).
- `git diff --name-only 2c8eed0` antes do commit da story: `web/src/components/ferramentas/IRISStagingModel.tsx`, `web/tests/e2e/iris-unificada.spec.ts` (mais esta story no commit de docs).
- `git diff 2c8eed0 --quiet -- web/src/lib/iris-staging.ts web/src/lib/tfg-calculator.ts web/src/app/ferramentas/estadiamento-iris/page.tsx web/src/app/sitemap.ts web/src/components/ferramentas/ClinicalReviewNotice.tsx web/src/app/ferramentas/{reposicao-eletrolitica,dieta-renal,fluidoterapia}/page.tsx web/tests/coverage-floor.json web/playwright.config.ts web/tests/e2e-groups.json web/tests/unit` → saída 0 (sem diferença).
- Componente: diff de 21 linhas (19 inseridas, 2 removidas): import (`useEffect` no import de `'react'`), `liveFrameRef`, `cancelPendingLiveFrame()`, `useEffect` de limpeza, chamada em `invalidateResult()`, chamada e ref no trecho do envio. Sem `setTimeout` (`grep` vazio), sem mudança de JSX, `STAGE_META`, `PROT_META`, `BP_META` ou textos.
- Guardrails de leitura de fonte, **sem edição**, verdes em `npm test`: `ITER-005 AC16: a tela de IRIS calcula de forma síncrona, sem estado de "calculando"`, `ITER-005 AC20: a tela de IRIS não consulta sessão nem bloqueia o resultado`, `ITER-005 AC20: aviso literal no resultado e no fim da região viva; evento sem requires_auth`, `ITER-005 AC11: campos com Field, botões com aria-pressed, região viva fora do condicional`, `AC21: o componente renderiza os campos do resultado do motor diretamente`, `CLIN-009: IRIS, controle de peso, IRA e a Reposição nova não usam input type="number"`, `AC5: selos de estágio e subestágios do IRIS (claro e escuro) ≥ 4,5:1`.

### Mutações (cada uma aplicada, executada e revertida; `next dev` na porta 3218, para não refazer o build a cada uma; casos novos com `--repeat-each=3 --retries=0`)

| Mutação | AC1 | AC2 | AC4 | AC5 | Resultado |
|---|---|---|---|---|---|
| M1: sem `cancelPendingLiveFrame()` em `invalidateResult()` | 3 falhas | 3 falhas | 3 ok | 3 ok | **morta** (falha em "depois da liberação do quadro") |
| M2: id não guardado no ref (cancelar `null`) | 3 falhas | 3 falhas | 3 ok | 3 ok | **morta** (idem) |
| M3: sem `setLiveText('')` no envio (regressão da REL-FIX-003) | 3 ok | 3 ok | 3 falhas | 3 ok | **morta** (falha em "região de anúncio esvaziada no envio 2") |
| M4: `setLiveText` síncrono no lugar do `requestAnimationFrame` | 3 falhas | 3 falhas | 3 falhas | 3 falhas | **morta** (falha em "vazia enquanto o quadro está retido" e "esvaziada no envio 1") |
| M5: sem cancelamento no início do reenvio | 3 ok | 3 ok | 3 ok | 3 ok | **viva** |
| M6 (mecanismo de teste): `cancelAnimationFrame` substituto não remove da fila (`held.has` no lugar de `held.delete`), com a correção aplicada | 3 falhas | 3 falhas | 3 ok | 3 ok | **morta** (falha em "depois da liberação do quadro"): os casos dependem do cancelamento real |

M5 viva, por quê: só há quadro pendente no reenvio se dois envios acontecerem antes de o primeiro quadro rodar **sem** edição entre eles (qualquer edição ou troca de espécie passa por `invalidateResult()`, que já cancela; os campos não são controlados, D3). Sem edição, os dois quadros pendentes repõem o **mesmo** texto, então não há diferença observável na região viva; o AC4 libera o quadro do 1º envio antes do 2º. O cancelamento no reenvio é higiene (no máximo um quadro pendente), como a nota do @po em "Correção mínima proposta" já previa; nenhum caso o exige. Registros: `mutacao-M1.log` a `mutacao-M6.log`.

### AC10(a): gates da raiz do worktree

| Gate | Antes (`2c8eed0`) | Depois (`47ca187`) |
|---|---|---|
| `npm test` | `tests 1073`, `pass 1073`, `fail 0`, `skipped 0` | `tests 1073`, `pass 1073`, `fail 0`, `skipped 0`; "Piso de cobertura: OK." |
| `npm run lint` | saída 0 (com o spec novo, antes da correção) | saída 0 |
| `npm run typecheck` | saída 0 (com o spec novo, antes da correção) | saída 0 |

`web/tests/coverage-floor.json` intacto. Nenhum servidor ficou de pé: `pgrep -af "next (start|dev)|next-server"` vazio e a porta 3218 fora de `/proc/net/tcp*` ao fim (`ss` não existe neste ambiente).

### Não executado

- AC10(d): CI do PR ("E2E Public" e os três "E2E Smoke") — depende do PR pelo @devops.
- Projetos `chromium-tablet-smoke`, `firefox-smoke`, `webkit-smoke` localmente.
- Canal `chrome` do padrão local (usado o `chrome-headless-shell` 1243).
- Mutações contra servidor de produção (rodadas em `next dev`).
- Leitor de tela real.

## Dev Agent Record

- **Agente:** @dev (Dex), 2026-12-06, modo YOLO; worktree `/tmp/claude-0/s/414586641564/scratchpad/wt-b18`, branch `local/b18`.
- **Commits:** `99c1919` `test(iris): …` (só o spec, vermelho comprovado); `47ca187` `fix(iris): …` (só o componente); este commit `docs(story): …`.
- **IDS:** REUSE do padrão `const frame = requestAnimationFrame(...)` / `cancelAnimationFrame(frame)` de `web/src/hooks/useFormErrorFeedback.ts`, adaptado a um `useRef` porque o quadro é agendado num manipulador de evento e não num efeito; ADAPT da sonda do @qa (`qa-b18/b18-probe.spec.ts`) para o mecanismo do teste, com as diferenças exigidas pelo AC7 (ids únicos numa faixa própria a partir de 1 000 000 001, `cancelAnimationFrame` substituto que remove o retido e delega o resto, espera por condição em vez de `waitForTimeout`). Nenhum arquivo novo no repositório.
- `[AUTO-DECISION]` AC5 em caso próprio, separado do AC4 → quatro casos, como pede a tarefa (reason: o AC5 permite "pode ser o mesmo caso"; separado, o controle de um envio só fica legível na contagem 10 de 10).
- `[AUTO-DECISION]` Callbacks liberados devolvidos a quadros reais (`requestAnimationFrame` nativo), com contador `ran`/`released` lido por `expect.poll`, e depois dois quadros reais encadeados → AC7(c) (reason: executar o callback dentro de um quadro, como no navegador; a prova de que a espera basta é o 10 de 10 do AC6).
- `[AUTO-DECISION]` Removida antes do commit do spec a asserção `aria-pressed` do botão Gato que eu tinha posto no AC2 → só região viva e título enquanto a retenção existe, AC7(d); o "antes" foi refeito com o spec final (é o registro acima).
- `[AUTO-DECISION]` `useEffect(() => cancelPendingLiveFrame, [])` como limpeza (D2) → a função lê o ref (objeto estável), então a closure do primeiro render basta; ESLint (`react-hooks`) sem aviso.
- **Desvios:** mutações medidas com `next dev`, não com servidor de produção; smokes de Firefox/WebKit/Chromium tablet não rodados localmente; navegador local é o `chrome-headless-shell` 1243 por `executablePath`, não o canal `chrome`.
- **Fora do escopo, não feito:** AC10(d) (CI), AC11 (plano), CodeRabbit (não disponível neste ambiente).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho criado a partir do B-18 do plano e da reprodução do @qa (edição 12/12, controle 12/12, troca de espécie 10/10; envio inválido só por leitura). Status: Draft. Perguntas (a) a (d) para o @po | @sm (River) |
| 2026-12-06 | 0.2 | Validação do @po: GO (9/10). D1 → retenção por `addInitScript` aceita como teste permanente, só nos casos novos e fiel ao `cancelAnimationFrame` (a sonda devolvia `-1`; o teste não passaria depois da correção); D2 → cancelar também ao desmontar, sem teste; D3 → envio inválido sem E2E, coberto pelo cancelamento dentro de `invalidateResult()` (campos não controlados: o roteiro proposto passaria antes pela edição); D4 → Dieta Renal vira B-42, só reprodução, sem tocar a calculadora contida; D5 → falha ou repetição em teste do spec ou que carregue a IRIS bloqueia o merge; D6 → 0,5 d. AC6 exige 10 de 10 falhas antes pela razão certa; AC7 com espera por condição; AC8 com os guardrails de leitura de fonte (proibição de `setTimeout`; lista fechada de especificadores permite `useEffect`); AC9 reescrito: IRIS liberada (ramo A), contenção de nenhuma calculadora muda; AC10 só Chromium no spec, "E2E Public" e três "E2E Smoke". Seção "Texto proposto para o plano" (B-18 substituta e B-42). Status: Draft → Ready | @po (Pax) |
| 2026-12-06 | 0.3 | Implementação (@dev): spec vermelho comprovado (`99c1919`, AC1/AC2 falham 10 de 10 na asserção depois da liberação), correção no componente (`47ca187`, 40 de 40 depois), mutações M1 a M6 (M5 viva, explicada), gates. Status: Ready → InReview. AC10(d) e AC11 pendentes (PR/CI e fechamento) | @dev (Dex) |
| 2026-12-06 | 1.0 | Depois do gate: guardrail de leitura de fonte (fecha TEST-RF12-01). PR #68 mesclado (`c3adb28`); AC10(d): run `47686853263` (`pull_request`, cabeça `57f84a7`, tentativa 1): 12 jobs success e 1 skipped; "E2E Public" 178 passed e 4 skipped (os 174 de antes mais os 4 casos novos), os três "E2E Smoke" 3 passed cada, sem teste instável nem repetido; nenhum artefato `playwright-*`. CI do `main` depois do merge, run `47687531495` (`push`, `c3adb28`, tentativa 1): 12 success e 1 skipped, "E2E Public" 178 passed e 4 skipped, os três "E2E Smoke" 3 passed cada, sem teste instável; Vercel no commit: *Deployment has completed*. AC11: plano atualizado (B-18 Concluída, B-42 criada). Status: Done | orquestrador (@devops) |
