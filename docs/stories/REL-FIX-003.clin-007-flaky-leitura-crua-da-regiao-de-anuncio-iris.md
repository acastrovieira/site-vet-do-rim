# REL-FIX-003 — CLIN-007 (IRIS): o teste lê a região de anúncio sem esperar e pode passar vazio

**Status:** Done
**Tipo:** correção de teste E2E instável (SDC) · **Data:** 2026-12-06
**Origem:** achado `TEST-ELE-01` (medium, `category: tests`, `owner: '@dev (teste da ITER-005)'`, `blocking: false`, `status: open`) em `docs/qa/gates/HOMOL-001-homologacao-reposicao-eletrolitica.yml:255-262` ("Herdado da iteração 1, fora da story: CLIN-007 (iris-unificada.spec.ts) flaky; sem diff no delta"; recomendação: "Como na iteração 1"). A iteração 1 do gate (`:34-41`, veredito CONCERNS, 2026-12-03) só o cita no resumo ("TEST-ELE-01 (CLIN-007 flaky)"), sem mais detalhe; o reexame da iteração 2 diz "ABERTO, fora da story: iris-unificada.spec.ts sem diff no delta. Não reexecutado nesta iteração" (`:141`). O detalhe de frequência está na story mãe: `docs/stories/HOMOL-001.homologacao-reposicao-eletrolitica.md:1020` ("flaky **pré-existente**, e não regressão. Falhou em 7/95 no HEAD e em 5/95 em `4b4dc69` (worktree com build próprio). O teste lê a região viva sem esperar (TEST-ELE-01)"). No plano: tarefa **B-06** de `docs/plano-conclusao-2026-12.md:66` ("CLIN-007 flaky e TEST-ELE-01 (E2E da IRIS) | `@qa`, `@dev` | — | 0,5 d | 0 falhas em 10 execuções"). Convenção de ID: `{área}-FIX-{nº}`, a mesma de `REL-FIX-001` e `REL-FIX-002` (a série REL-FIX só tem 001 e 002; 003 conferido livre em `docs/stories/`).
**Executor:** @dev · **Gate:** @qa · **Estimativa:** 0,5 d (a do plano).
**Escopo:** só o corpo do teste CLIN-007 em `web/tests/e2e/iris-unificada.spec.ts` (decisão D2 do @po: nenhuma correção em outros specs; a varredura só classifica). **Nenhuma linha de `web/src/`, banco, API, migration ou produção.** Nenhum teste novo de componente.

## Problema

O teste `CLIN-007: vírgula decimal digitada dá o mesmo resultado que ponto` (`web/tests/e2e/iris-unificada.spec.ts:170-190`, conferido em 2026-12-06) compara duas leituras cruas da região de anúncio (`liveRegion`, `:22`):

```ts
await upc.press('Enter')
const comVirgula = await liveRegion(page).textContent()      // :179, sem esperar
await expect(page.getByRole('heading', { name: /Estágio 2/ })).toBeVisible()
...
await upc.press('Enter')
await expect(page.getByRole('heading', { name: /Estágio 2/ })).toBeVisible()
await expect(page.getByText('Proteinúria: Não Proteinúrico')).toBeVisible()
expect(await liveRegion(page).textContent()).toBe(comVirgula) // :189, leitura imediata
```

No componente, `web/src/components/ferramentas/IRISStagingModel.tsx:235-236`, o envio faz `setLiveText('')` e depois `requestAnimationFrame(() => setLiveText(nextView.liveText))`: o texto da região só chega no quadro de animação seguinte. Isso é **intencional** (um novo envio é anunciado pelo leitor de tela mesmo com texto igual) e **não muda** nesta story. Já as asserções `toBeVisible` do teste passam na hora, porque o `setView(nextView)` do envio é síncrono (o cartão aparece no mesmo evento de teclado), então nada obriga o teste a esperar o quadro em que a região é preenchida.

> **Correção do @po (2026-12-06, conferida no código):** entre os dois envios, o `fill('1.5')` e o `fill('0.05')` disparam `onChange` → `handleFieldChange` → `invalidateResult()` (`IRISStagingModel.tsx`, `setView(null)` e `setLiveText('')`), o mesmo comportamento que o teste "AC11/AC16" do spec já prova ("mudar um campo esvazia resultado e região viva"). Ou seja, ao contrário do que a D3 do @sm supunha, a região e o cartão **não** guardam o primeiro envio quando o segundo é feito: ambos estão vazios antes do segundo Enter. **Números de linha:** quando esta story for implementada o spec já terá a LAB-FIX-003 (bloco `STAGE_TEXT` no topo e 5 testes novos); todas as referências a linhas do spec nesta story são indicativas da data de redação. **Localize sempre pelo nome do teste** (`CLIN-007: vírgula decimal digitada dá o mesmo resultado que ponto`) e dos helpers. Resultado: a comparação depende de o `requestAnimationFrame` já ter rodado nas duas leituras.

**Causa raiz provada pelo orquestrador nesta sessão** (sonda temporária que copiou o corpo do teste e atrasou o `requestAnimationFrame` em 400 ms por envio, Chromium, servidor de produção local; a sonda foi apagada e **não está no repositório**):

| Cenário | 1ª leitura | 2ª leitura | Resultado do teste atual |
|---|---|---|---|
| sem atraso | 97 caracteres | 97 caracteres | passa |
| atraso nos dois envios | `''` | `''` | **passa, comparando vazio com vazio (sem verificar nada)** |
| atraso só no 1º envio | `''` | texto | **falha:** `Expected: ""`, `Received: "Estágio 2 — DRC Leve, via creatinina. O resultado precisa ser confirmado pelo médico-veterinário."` |
| atraso só no 2º envio | texto | `''` | **falha** |

Dois defeitos, portanto: (1) corrida que gera falha intermitente (cenários 3 e 4); (2) o teste **pode passar sem verificar nada** (cenário 2), o que é pior que a falha, porque esconde uma regressão real (região de anúncio que nunca recebe o texto).

**Frequência medida** (registrada como informada pelo orquestrador, sem números inventados): **0 ocorrências em 39 jobs "E2E Public" do CI** varridos e **0 em 148 execuções locais sem atraso** (40 + 108). A causa é determinística; a ocorrência real é rara. **Divergência a resolver (decisão D4):** a story mãe `HOMOL-001` registra falha em **7/95** (HEAD) e **5/95** (`4b4dc69`, "worktree com build próprio") em 2026-12-03, bem mais frequente que os 0/148 de hoje. Esta story não reconcilia os dois conjuntos; só os registra lado a lado.

As outras leituras da região de anúncio do mesmo spec já usam asserção com espera (`await expect(liveRegion(page)).toHaveText(...)`, `:82`, `:135`, `:144`, `:159`, `:203`, `:223`). Só o CLIN-007 lê `textContent()` cru.

## Valor

Um teste de acessibilidade da IRIS (o anúncio do resultado a leitores de tela e o mesmo resultado com vírgula e com ponto, risco clínico de CLIN-007: "1,5" virar 15 = Estágio 4) que não falha à toa e, principalmente, **que não passa vazio**. Fecha `TEST-ELE-01` e o item B-06 sem tocar código de produção.

## Decisões de desenho (propostas pelo @sm; o @po confirma na validação)

> Os itens 2 a 4 abaixo são a proposta original do @sm. **Prevalecem a seção "Decisões do @po" e os ACs**, que mudaram a forma das asserções (texto literal, sem `textContent()`), a prova do segundo envio (D3), a permanência do teste de atraso (D1: não) e a varredura (D2: sem correção fora do CLIN-007).

1. **Só o teste muda.** `IRISStagingModel.tsx` e qualquer outro arquivo de `web/src/` ficam intactos; o `requestAnimationFrame` é comportamento desejado.
2. **Trocar leitura crua por asserção com espera**, no padrão que o próprio spec já usa:
   - antes de guardar o texto com vírgula: `await expect(liveRegion(page)).toHaveText(/^Estágio 2 — .+/)` (não vazio, começa por "Estágio 2 — "); depois ler o valor já estável (`toHaveText` com a expressão garante que a leitura seguinte não é vazia, mas a leitura em si ainda é um `textContent()`; ver Dev Notes para a forma sem leitura crua, por exemplo `expect.poll`);
   - comparação final: `await expect(liveRegion(page)).toHaveText(comVirgula)` (espera a região ter **exatamente** o mesmo texto depois do segundo envio). Como `comVirgula` já é não vazio, a comparação não passa mais com a região vazia.
3. **Prova que não depende de sorte:** `requestAnimationFrame` atrasado por `page.addInitScript`, nos quatro cenários da tabela, contra o teste corrigido (AC6). Se isso vira teste permanente é a decisão D1.
4. **Varredura** de leituras cruas semelhantes em `web/tests/e2e/` (AC8), com classificação de cada ocorrência; decisão D2 sobre corrigir ou só registrar.

## Critérios de aceite

> ACs reforçados pelo @po em 2026-12-06 (D1 a D5 decididas; ver "Decisões do @po"). O teste é localizado pelo nome `CLIN-007: vírgula decimal digitada dá o mesmo resultado que ponto`; `TEXTO_ESTAGIO_2` abaixo é só o nome usado nesta story para o literal `` `Estágio 2 — DRC Leve, via creatinina. ${NOTICE}` `` (o @dev escolhe se declara constante ou escreve o literal na asserção).

- [x] AC1. **Causa confirmada no HEAD antes de corrigir.** Dado o teste CLIN-007 **atual** (da `main` com a LAB-FIX-003 mesclada), quando o @dev o executa por sonda descartável fora do commit (cópia do corpo do teste mais `page.addInitScript` que atrasa o `requestAnimationFrame` em 400 ms nos envios escolhidos), no Chromium local com servidor de produção (`PLAYWRIGHT_USE_PRODUCTION_SERVER=1`, após `npm run build` em `web/`), então os quatro cenários da tabela do "Problema" se reproduzem (sem atraso passa; atraso nos dois passa com `''` = `''`; só no 1º falha; só no 2º falha). Registro em "Medições": comando, mecanismo do atraso (como os envios são distinguidos de outros usos de `requestAnimationFrame` da página) e, por cenário, passa/falha e o comprimento do texto lido (não o texto). Divergência da tabela: registra e volta ao @po antes de qualquer correção. A sonda não entra no commit (`git status --short` limpo fora do spec, AC5).
- [x] AC2. **Primeiro envio com espera e texto exato.** No teste CLIN-007 corrigido, logo depois do Enter com vírgula, há `await expect(liveRegion(page)).toHaveText(TEXTO_ESTAGIO_2)` (texto literal completo, no padrão do teste "AC11/AC16" do mesmo spec). As asserções existentes de título (Estágio 2 visível, Estágio 4 ausente) e de `Proteinúria: Não Proteinúrico` permanecem. Verificação por leitura: o corpo do teste não contém `textContent()`, `innerText()` nem `expect.poll` sobre a região.
- [x] AC3. **Segundo envio provado como origem do texto (D3).** Depois de `creatinine(page).fill('1.5')` e `upc.fill('0.05')` e **antes** do segundo Enter, o teste afirma `await expect(liveRegion(page)).toHaveText('')` e `await expect(resultHeading(page)).toHaveCount(0)` (a edição de campo invalidou o primeiro resultado). Depois do segundo Enter, afirma o título de Estágio 2, `Proteinúria: Não Proteinúrico` e `await expect(liveRegion(page)).toHaveText(TEXTO_ESTAGIO_2)` (o mesmo literal do AC2: igualdade vírgula = ponto). Sem `page.goto`/recarga extra. Verificação por leitura do diff e pela mutação M4 do AC7.
- [x] AC4. **O teste não passa mais com a região vazia.** Nenhuma asserção do CLIN-007 corrigido compara a região com um valor lido em tempo de execução; as duas asserções de texto positivas usam o literal não vazio. Prova objetiva: a mutação M1 do AC7 faz o teste **falhar** na asserção do AC2 (mensagem de `toHaveText`, não erro de sintaxe nem timeout de navegação).
- [x] AC5. **Só o corpo do CLIN-007.** `git diff --name-only origin/main...HEAD` lista apenas `web/tests/e2e/iris-unificada.spec.ts` e o arquivo desta story. No spec, todos os trechos alterados (`git diff origin/main...HEAD -- web/tests/e2e/iris-unificada.spec.ts`) ficam dentro do `test('CLIN-007: ...')` (exceção única: uma constante de texto ao lado de `NOTICE`, se o @dev optar por declarar `TEXTO_ESTAGIO_2`). Zero linha em `web/src/`, nos testes e no bloco `STAGE_TEXT` da LAB-FIX-003, nos helpers, no `beforeEach`, em `playwright.config.ts`, `web/tests/e2e-groups.json` e no CI. O diff não contém `test.skip`, `test.fixme`, `test.only`, `waitForTimeout`, `timeout:` nem `retries` (conferir por `grep` no diff, resultado registrado).
- [x] AC6. **Prova independente do tempo (evidência, não teste permanente: D1).** O CLIN-007 corrigido, executado por sonda descartável com o mesmo mecanismo do AC1, **passa nos quatro cenários** (sem atraso; atraso nos dois envios; só no 1º; só no 2º). Registro em "Medições": comando, mecanismo e resultado de cada cenário (uma execução por cenário, dita como tal). Nenhum caso de atraso entra no spec.
- [x] AC7. **Prova por mutação** (uma por vez, sobre o teste final, só por `page.addInitScript`/`page.evaluate` numa cópia descartável do teste ou por edição local desfeita, **sem commitar e sem tocar `web/src/`**; depois de cada uma, `git diff --stat` só com a mudança pretendida da story): (M1) `requestAnimationFrame` substituído por função que nunca chama o callback → o teste corrigido **falha** no AC2; (M2) os callbacks de `requestAnimationFrame` passam a ser descartados só depois do primeiro texto anunciado (por exemplo, sinalizador ligado por `page.evaluate` antes do segundo Enter) → **falha** na asserção final do AC3; (M3) o teste **original** (restaurado da `main`) com os cenários 2, 3 e 4 → o cenário 2 passa vazio e os 3 e 4 falham (é a mesma medição do AC1, pode ser referenciada); (M4) a cópia do teste corrigido **sem** o segundo `upc.press('Enter')` → **falha** (prova da D3: o texto final só vem do segundo envio). Mutação que sobreviva: registrada com a razão, e o @qa decide no gate.
- [x] AC8. **Varredura só classifica (D2).** O @dev refaz a busca do @sm em `web/tests/e2e/` (comando `grep` exato registrado) e, para **cada** ocorrência fora do CLIN-007, registra em "Medições" uma linha: arquivo e trecho (pelo nome do teste, não só pela linha), classificação ("sem a mesma corrida" ou "candidata") e a razão em uma frase. **Nenhuma correção fora do CLIN-007**, inclusive em `local-extraction-auth.spec.ts` e `public-flows.spec.ts`. Candidata confirmada vira proposta de item para o lote B-10 (texto entregue ao orquestrador, não editado no plano por esta story). Contagem diferente da do @sm (18 ocorrências em 11 arquivos): registra a diferença, não bloqueia.
- [ ] AC9. **Critério de saída do plano (B-06), em duas medidas (D4, D5):** (a) em `web/`, depois de `npm run build`, com `PLAYWRIGHT_USE_PRODUCTION_SERVER=1 PORT=3310 PLAYWRIGHT_HOST=127.0.0.1 PLAYWRIGHT_REUSE_EXISTING_SERVER=0`: `npx playwright test tests/e2e/iris-unificada.spec.ts --project=chromium --retries=0 --repeat-each=10 -g "CLIN-007"` termina com **10 passed, 0 failed, 0 flaky**, e `npx playwright test tests/e2e/iris-unificada.spec.ts --project=chromium --retries=0` (spec inteiro, uma vez) termina sem falha; comandos e linhas de resumo copiados em "Medições"; (b) no CI do PR, o job "E2E Public" verde **sem nenhum teste "flaky"** no relatório (o CI tem `retries: 2`; flaky conta como falha para esta story), com contagens de executados e pulados iguais às da última execução do job na `main` (linha lida do relatório e registrada). Dito como é: 0 em 10 não prova ausência de falha rara; a prova que não depende de sorte é a do AC6 com as mutações do AC7.
- [x] AC10. **Gate de saída (raiz do repositório):** `npm run lint`, `npm run typecheck` e `npm test` verdes, com os números reais registrados. `web/tests/coverage-floor.json` intacto. Nenhum teste novo em `web/tests/unit/` nem em `web/tests/e2e/`.
- [ ] AC11. **Fechamento (tarefa do @qa/@po, não do @dev):** (a) `TEST-ELE-01` em `docs/qa/gates/HOMOL-001-homologacao-reposicao-eletrolitica.yml` passa de `open` a fechado com o commit e as medições do AC6 a AC9, registrado **no gate desta story** (esta story **não** edita o gate da HOMOL-001); o gate anota que a diferença de frequência 7/95 e 5/95 × 0/148 e 0/39 **não foi explicada** (D4); (b) a linha B-06 de `docs/plano-conclusao-2026-12.md` é atualizada pelo orquestrador depois do merge. O @dev só registra a pendência.

## Definição de pronto

AC1 a AC10 marcados com evidência registrada em "Medições" (causa, quatro cenários antes e depois, mutações M1 a M4, varredura classificada, 10 execuções e spec inteiro, CI sem flaky), o diff só no corpo do CLIN-007 (AC5), a ordem de merge com a LAB-FIX-003 respeitada e o AC11 entregue ao @qa/@po. "Estável" sem as 10 execuções e sem os quatro cenários com atraso não conta.

## Decisões para o @po (cada uma com a recomendação do @sm)

- **D1. A prova do `requestAnimationFrame` atrasado vira teste permanente ou só evidência na story?** Opção A: caso extra no spec (por exemplo `CLIN-007 (rAF atrasado)`), com `page.addInitScript` que atrasa o `requestAnimationFrame` e roda a mesma comparação nos quatro cenários. Opção B: só evidência registrada em "Medições" (AC6). **Recomendação @sm: A, com um caso enxuto** (um teste parametrizado por cenário, 4 casos curtos de ~1-2 s cada). Motivo: sem ele, nada impede que alguém reintroduza a leitura crua no CLIN-007 e o defeito volte invisível (as 148 execuções sem atraso nunca o mostraram); com ele, a corrida vira falha determinística. Custo: 4 casos a mais no grupo `public` e atrito com a LAB-FIX-003 no mesmo arquivo (ver Dev Notes). Se o @po preferir B, a prova por mutação do AC7 (M3) fica como única barreira.
- **D2. A varredura (AC8) corrige ou só registra?** Opção A: corrige só as ocorrências com a mesma corrida (leitura crua de região assíncrona usada como asserção) e registra o resto. Opção B: só registra e abre story à parte. **Recomendação @sm: A**, limitada ao que a varredura do @sm já aponta como candidato (hoje, no máximo `local-extraction-auth.spec.ts:82` e a asserção negativa de `public-flows.spec.ts:39`, a confirmar pelo @dev). Nenhuma outra reescrita; se aparecer mais de 3 correções, volta ao @po.
- **D3. Como a segunda rodada prova que o texto veio do segundo envio?** Hoje a região já tem o texto do primeiro envio quando o teste preenche o ponto; um `toHaveText(comVirgula)` final poderia passar com o texto **antigo** se o segundo envio não fizesse nada (o resultado `toBeVisible` também já estaria na tela). Opção A: manter o fluxo e aceitar essa limitação (o texto do cartão é igual de qualquer jeito). Opção B: recarregar a página (`page.goto(IRIS)`), escolher a espécie e repetir com ponto, de modo que a região comece vazia e só o segundo envio possa preenchê-la. **Recomendação @sm: B**, porque o objetivo do teste é "vírgula dá o mesmo resultado que ponto", e só com a região zerada a igualdade final prova que o ponto produziu o texto. Custo: poucas linhas a mais e um `goto`.
- **D4. Frequência divergente.** A story HOMOL-001 registra 7/95 e 5/95 (2026-12-03); as medições recentes registram 0/39 (CI) e 0/148 (local). Sem reconciliar, o "0 em 10 execuções" do plano é um critério fraco (uma taxa de 5-7% daria 0 em 10 por acaso em ~46-58% das vezes). **Recomendação @sm:** aceitar o AC6 (quatro cenários com atraso, determinístico) como a prova principal e o AC9(a) como confirmação, e pedir ao @qa que, no gate, anote que a diferença de frequência não foi explicada (não inventar causa; a hipótese de carga do worktree da época está **não conferida**).
- **D5. Como contar as "10 execuções".** Opção A: `--repeat-each=10` no teste CLIN-007 (10 execuções no mesmo comando). Opção B: 10 invocações separadas do Playwright, cada uma com build já pronto. **Recomendação @sm: A mais uma execução completa do spec `iris-unificada.spec.ts`** (para pegar interferência de ordem entre os casos) e, no CI, o resultado do job do PR.

## Decisões do @po (validação de 2026-12-06)

Prevalecem sobre as recomendações acima e sobre "Decisões de desenho".

- **D1 → B (só evidência; nenhum caso de atraso no spec).** Um teste separado com atraso protege só o próprio corpo, não o do CLIN-007: se alguém reintroduzir a leitura crua no CLIN-007, o caso extra continua passando. Para pegar isso, o atraso teria de ser por envio, o que exige contar chamadas de `requestAnimationFrame` numa página que tem outros usuários dele (`useFormErrorFeedback` e o que o Next/animações usarem): manutenção frágil, a pior propriedade num teste que existe para não ser instável. O defeito "passa sem verificar nada" é fechado na raiz pelo AC2/AC4 (literal não vazio, sem valor lido em execução) e provado por M1 a M4; reintroduzir `textContent()` fica visível em revisão porque o AC2 o proíbe pelo nome.
- **D2 → só classificar; teto de correção fora do CLIN-007 = 0.** `local-extraction-auth.spec.ts` (contagem de caixas marcadas) é E2E autenticado, não roda neste ambiente e o job depende de segredos do dono: mudar sem rodar é risco maior que o achado; além disso, a contagem vem depois de `toBeVisible` do parágrafo "Creatinina", da mesma renderização da lista, e é seguida de `toBeGreaterThan(0)` (lida por mim, sem execução; não é a corrida do CLIN-007). `public-flows.spec.ts` (`expectNoFrameworkOverlay`) é asserção negativa instantânea, outro tipo de risco. Candidata confirmada vira proposta para o lote B-10.
- **D3 → nem A nem B: precondição explícita de região vazia antes do segundo Enter, e literal nas duas asserções.** Conferido no componente: `fill` em creatinina e UPC chama `handleFieldChange` → `invalidateResult()` (`setView(null)`, `setLiveText('')`), comportamento já provado pelo teste "AC11/AC16". Logo, depois do `fill`, a região e o título estão vazios; um `toHaveText(texto)` após o segundo Enter **não** pode passar sem o segundo envio, porque só `handleSubmit` volta a preencher a região. A premissa da D3 do @sm (a região guardaria o texto antigo) estava errada; o risco real é a precondição deixar de valer em silêncio (por exemplo, se um dia editar campo não invalidar). Por isso o AC3 afirma `toHaveText('')` e título ausente antes do Enter: é mais simples que recarregar (sem `goto`, sem repetir a escolha de espécie), determinístico (a invalidação é síncrona no evento de entrada) e prova a origem pela mutação M4. O literal `` `Estágio 2 — DRC Leve, via creatinina. ${NOTICE}` `` nas duas asserções elimina a leitura crua e prova vírgula = ponto por igualdade com o mesmo valor esperado.
- **D4 → aceita a recomendação do @sm.** Prova principal = AC6 + AC7 (determinísticas); AC9 é confirmação. O @qa anota no gate que a diferença 7/95 e 5/95 × 0/148 e 0/39 não foi explicada; nenhuma hipótese de causa é registrada como fato.
- **D5 → A, com `--retries=0` explícito e o spec inteiro uma vez.** Execuções independentes não acrescentam prova para uma causa já reproduzida de forma determinística; o `--retries=0` impede que uma repetição esconda falha. No CI, "flaky" no relatório conta como falha (AC9b).
- **Estimativa:** mantida em **0,5 d** para o @dev (só um corpo de teste muda; a maior parte do tempo é build, sonda e mutações), sem contar o gate do @qa.
- **Observação fora do escopo (para o orquestrador, sem ação aqui):** por leitura, um `requestAnimationFrame` ainda pendente de um envio pode repreencher a região **depois** de uma edição de campo que a esvaziou (anúncio de resultado já invalidado). O teste corrigido não exercita isso (espera o texto antes de editar). Não conferido por execução; se o dono quiser, vira item próprio com mudança em `web/src/`, fora desta story.

## Dependências

- **Ordem de merge: este PR vem DEPOIS da LAB-FIX-003 (B-05).** A LAB-FIX-003 (`docs/stories/LAB-FIX-003.exportacao-avisa-descarte-exame-manual-falha-fechado-e-testes-do-cartao-iris.md`, AC12/AC17) acrescenta testes do cartão por estágio ao mesmo `web/tests/e2e/iris-unificada.spec.ts`. Para não gerar conflito de mesclagem nem tocar o que ela entrega, esta story **parte da `main` já com a LAB-FIX-003** e altera **só** o corpo do teste CLIN-007 (D1-B: nenhum caso novo). Se a LAB-FIX-003 ainda não estiver mesclada quando esta story for implementada: parar e consultar o orquestrador.
- Independente de B-07 e B-08. Não depende de A-09 (o spec roda no grupo `public`, sem sessão).
- Ambiente de desenvolvimento: só Chromium (`/usr/bin/google-chrome` para provas de navegador); servidor de produção local como no job "E2E Public". Sem Supabase local. **Não rodar `playwright install`.**

## Tarefas

1. Sonda descartável com atraso do `requestAnimationFrame` e os quatro cenários contra o teste atual; registrar — AC1.
2. Corrigir o corpo do teste CLIN-007: literal na região após o primeiro Enter, precondição de região vazia e título ausente depois dos `fill`, literal após o segundo Enter — AC2, AC3, AC4, AC5.
3. Rodar, por sonda descartável, os quatro cenários com atraso contra o teste corrigido e registrar (nada de atraso entra no spec, D1-B) — AC6.
4. Mutações M1 a M4, uma por vez, restaurando e conferindo `git diff` — AC7.
5. Refazer a busca da "Varredura" abaixo e classificar cada ocorrência, sem corrigir nada fora do CLIN-007 (D2) — AC8.
6. 10 execuções do teste corrigido e uma do spec completo, com `--retries=0` (comandos do AC9a) — AC9(a).
7. Gates de saída — AC10.
8. Abrir o PR (via @devops), ler o resultado do job "E2E Public" e registrar — AC9(b).
9. Passar ao @qa/@po o fechamento de `TEST-ELE-01` e da linha B-06 — AC11.

## Testing

- **Teste corrigido:** `iris-unificada.spec.ts`, CLIN-007, local (Chromium, servidor de produção) e no job "E2E Public" do CI.
- **Prova independente do tempo:** `requestAnimationFrame` atrasado em 400 ms, quatro cenários, por sonda fora do commit (AC6, D1-B).
- **Mutação:** M1 a M4 (AC7), nunca commitadas.
- **Gates:** `npm run lint`, `npm run typecheck`, `npm test` na raiz (AC10).

## Riscos

- **Corrigir o sintoma e esconder uma regressão real.** Trocar `textContent()` por `toHaveText` com espera tem o efeito colateral de passar a esperar até o `expect.timeout`; se o componente deixar de anunciar, o teste falha (desejado, AC4), mas com a mensagem de timeout. Mitigação: mensagem de asserção explícita (`expect(..., 'região de anúncio...')`).
- **Atraso do `requestAnimationFrame` afetar outras partes da página** (animações da navegação, `motion`). Mitigação: o atraso só existe na sonda descartável (D1-B), nunca no spec.
- **Conflito de mesclagem com a LAB-FIX-003** (mesmo arquivo). Mitigação: ordem de merge, partir da `main` atualizada, diff só no corpo do CLIN-007 (AC5).
- **Critério "0 em 10" fraco** frente à taxa antiga documentada (D4). Mitigação: AC6 como prova principal.
- **Varredura sem fim.** Mitigação: lista fechada (seção "Varredura") e teto de 0 correções fora do CLIN-007 (D2).
- **Precondição do AC3 deixar de valer** (edição de campo não invalidar mais o resultado, por mudança futura do componente). Efeito desejado: o CLIN-007 falha na precondição, apontando a mudança de comportamento, em vez de passar com texto antigo.

## Fora de escopo

- Qualquer mudança em `IRISStagingModel.tsx` ou outro arquivo de `web/src/` (o `requestAnimationFrame` é intencional).
- Os testes que a LAB-FIX-003 acrescenta ao spec, a configuração do Playwright (`retries`, `timeout`, `expect.timeout`), `web/tests/e2e-groups.json` e o CI.
- **Proibido:** `test.skip`, `test.fixme`, `test.only`, `waitForTimeout` para "dar tempo", aumento de `timeout`/`expect.timeout`/`retries`, `retry` por teste, `continue-on-error`, afrouxar a comparação (por exemplo comparar só o prefixo no lugar do texto exato).
- Explicar a diferença de frequência 7/95 × 0/148 (D4) e tornar E2E obrigatório ou mudar a política de "flaky conta como falha" (A-09).
- Atualizar o gate HOMOL-001, o plano ou `docs/STATUS.md` (AC11 passa a tarefa ao @qa/@po).

## Varredura (levantamento do @sm, só leitura, 2026-12-06)

Busca em `web/tests/e2e/` (26 arquivos) por `.textContent(`, `.innerText(`, `.inputValue(`, `.isVisible(`, `.isChecked(`, `.isEnabled(`, `.isDisabled(`, `.getAttribute(` e `.count(`: **18 ocorrências em 11 arquivos**; **2 são o defeito desta story** (`iris-unificada.spec.ts:179` e `:189`). `.inputValue(`, `.isChecked(`, `.isEnabled(` e `.isDisabled(` não aparecem. As 16 restantes, classificadas pelo @sm por leitura (o @dev confirma no AC8):

| Arquivo:linha | Leitura | Classificação do @sm |
|---|---|---|
| `local-extraction-auth.spec.ts:82` | `page.locator('input[type="checkbox"]:checked').count()` | **Candidato.** Contagem crua; ver o que a antecede (a espera pela marcação) antes de decidir. |
| `public-flows.spec.ts:39` | `body.innerText()` com `expect(...).not.toMatch(overlay de erro)` | **Candidato (outro tipo de risco):** asserção negativa lida na hora; passa mesmo se o overlay de erro aparecer depois. Não é a corrida do CLIN-007; o @dev avalia se vale `expect(locator).not.toContainText` com espera. |
| `tools-functional.spec.ts:301` | `anonymousGate.isVisible()` | Sem a corrida: decide o ramo depois de `await expect(anonymousGate.or(validationErrorGate)).toBeVisible()` (`:299`). |
| `auth-utils.ts:57` | `desktopNavigation.isVisible()` | Ramo (menu fixo × botão "Abrir menu") logo depois de `toHaveURL`; o ramo seguinte tem asserção com espera. Risco baixo; o @dev confere. |
| `cross-browser-smoke.spec.ts:117` | `dialogA.isVisible()` | Ramo para saber qual aba perdeu; vem depois de `expect.poll` do armazenamento (REL-FIX-001). Sem a corrida desta story. |
| `motion-runtime.spec.ts:23` e `:51` | `demo.getAttribute('data-demo-scene')` | Baseline guardado de propósito antes de uma espera fixa de 4,3 s e comparação por `toHaveAttribute`; `:51` vem depois de `toHaveAttribute('dashboard')`. Medição deliberada, não asserção. |
| `accessibility-keyboard.spec.ts:246` | `nome.getAttribute('aria-describedby')` | Depois de `toHaveAttribute('aria-invalid', 'true')` (mesmo render). Risco baixo. |
| `public-smoke.spec.ts:52` | `signature.getAttribute('rel')` | Depois de `toHaveAttribute` e `toBeVisible` do mesmo elemento. Sem a corrida. |
| `accessibility-keyboard.spec.ts:33,38,41`; `accessibility-navigation.spec.ts:45`; `mobile-layout.spec.ts:80-81`; `public-flows.spec.ts:104` | `getAttribute`/`textContent` **dentro de `page.evaluate`/`evaluateAll`** | Leitura de DOM dentro do navegador para medir (não é `Locator` lido do lado do teste); não é asserção de região assíncrona. |

Também conferido: no próprio `iris-unificada.spec.ts` há 11 asserções `toHaveText`/`toContainText` com espera; as demais leituras da região de anúncio (`:82`, `:135`, `:144`, `:159`, `:203`, `:223`) já esperam. **Contagem para a story: 2 leituras cruas defeituosas confirmadas (iris-unificada), 2 candidatas (local-extraction-auth:82, public-flows:39), 7 ramos/baselines sem a corrida, 7 dentro de `evaluate`.** (As contagens do @sm são de leitura, não de execução; o @dev refaz o `grep` no AC8.)

## Dev Notes (conferido por leitura, 2026-12-06)

- **Componente:** `web/src/components/ferramentas/IRISStagingModel.tsx:185` (`const [liveText, setLiveText] = useState('')`), `:195` (`setLiveText('')`) e `:235-236` (`setLiveText('')` seguido de `requestAnimationFrame(() => setLiveText(nextView.liveText))`). **Não mexer.**
- **Spec:** helpers em `iris-unificada.spec.ts:20-23` (`speciesButton`, `creatinine`, `submit`, `liveRegion`, `resultHeading`); `beforeEach` (`:12-17`) aborta `example.supabase.co` e fixa o consentimento de analytics. O texto esperado do estágio 2 com vírgula é, na medida da sonda do orquestrador, `Estágio 2 — DRC Leve, via creatinina. O resultado precisa ser confirmado pelo médico-veterinário.` (97 caracteres); para a asserção do AC2 usar o prefixo `Estágio 2 — ` e não o texto inteiro.
- **Forma sem leitura crua (superada pela D3 do @po):** usar o literal `` `Estágio 2 — DRC Leve, via creatinina. ${NOTICE}` `` com `toHaveText` nas duas asserções; o AC2 proíbe `textContent()` e `expect.poll` sobre a região. Texto original do @sm, mantido como histórico: o padrão `toHaveText(regex)` já espera; para obter o valor guardado sem `textContent()` solto pode-se usar `await expect.poll(() => liveRegion(page).textContent()).toMatch(/^Estágio 2 — /)` e só então ler uma vez (a leitura é segura porque o `poll` já provou o conteúdo), ou fixar o texto esperado inteiro como constante (dados sintéticos; o estágio 2 de creatinina 1,5 mg/dL em cão é conteúdo clínico já testado em `:135`). Escolha do @dev, desde que cumpra AC2 a AC4.
- **Mecanismo do atraso (AC6, proposta):** `page.addInitScript(({ delayMs, only }) => { const raf = window.requestAnimationFrame.bind(window); let n = 0; window.requestAnimationFrame = (cb) => { n += 1; return (!only || only.includes(n)) ? (setTimeout(() => raf(cb), delayMs), 0) as unknown as number : raf(cb) } }, ...)`. Cuidado: outras partes da página também usam `requestAnimationFrame` (por exemplo animações); contar só os envios exige filtrar (por exemplo atrasar só depois de `window.__irisSubmit = n`) ou aceitar atraso geral nos cenários 1 e 2 e usar uma chave por envio nos cenários 3 e 4. O @dev escolhe e registra a forma; a tabela do "Problema" é o que precisa ser reproduzido, não este código.
- **Ordem de merge com a LAB-FIX-003:** conferido que ela acrescenta testes (AC12) ao mesmo arquivo; ver "Dependências". O AC5 desta story proíbe tocar neles.
- **Sem PII e sem segredo.** Dados sintéticos (creatinina 1,5, UPC 0,05, espécie Cão); nenhum texto digitado vai para relatório.
- **Não conferido pelo @sm:** execução de qualquer teste (story em rascunho; nenhum E2E rodado nesta sessão pelo @sm); a tabela dos quatro cenários é o registro do orquestrador desta sessão, usado como fato; a varredura é de leitura estática, não de execução; as contagens de 39 jobs do CI e 148 execuções locais são as informadas pelo orquestrador; a origem da diferença de frequência com a HOMOL-001 (D4).

## Registro do @sm

- Rascunho redigido pelo agente @sm (AIOX) em 2026-12-06 a partir de `docs/qa/gates/HOMOL-001-homologacao-reposicao-eletrolitica.yml` (TEST-ELE-01), `docs/stories/HOMOL-001.homologacao-reposicao-eletrolitica.md:1020`, `docs/plano-conclusao-2026-12.md:66`, `web/tests/e2e/iris-unificada.spec.ts:170-190`, `IRISStagingModel.tsx:235-236` e da investigação do orquestrador. Modelos de formato: `REL-FIX-001`, `REL-FIX-002` e `LAB-FIX-003`.
- `[AUTO-DECISION]` Corrigir só o teste, sem mudar `requestAnimationFrame` → o atraso de um quadro é intencional (anúncio repetido de resultado igual); a falha é do teste (reason: instrução do orquestrador e leitura do componente).
- `[AUTO-DECISION]` Prova com atraso injetado como AC e teste permanente deixado ao @po (D1), recomendando A → a corrida só é visível com atraso; sem teste permanente a regressão volta invisível (reason: 0 falhas em 148 execuções locais e 39 jobs sem atraso).
- `[AUTO-DECISION]` Registrar a divergência 7/95 e 5/95 (HOMOL-001) × 0/148 e 0/39 como decisão D4 e não escolher um número → não há dado para reconciliar (reason: Artigo IV, sem invenção).
- `[AUTO-DECISION]` Varredura corrige só o que tiver a mesma corrida (D2-A, teto de 3) → evita reescrever specs fora do escopo (reason: 0,5 d do plano).

## File List

| Arquivo | Ação |
|---|---|
| `web/tests/e2e/iris-unificada.spec.ts` | Modificado: só o corpo do teste `CLIN-007: vírgula decimal digitada dá o mesmo resultado que ponto` |
| `docs/stories/REL-FIX-003.clin-007-flaky-leitura-crua-da-regiao-de-anuncio-iris.md` | Modificado: checkboxes, File List, Dev Agent Record, Medições, Change Log, Status |

## Dev Agent Record

**Agente:** @dev (Dex), modo YOLO, 2026-12-06. Base: `ed76cb6` (contém o merge do PR #43, LAB-FIX-003); o orquestrador comitou `bc21f6f` (só docs) durante a implementação.

**O que mudou no teste CLIN-007** (único trecho alterado do spec; os 5 blocos do `git diff -U0` ficam entre a linha do `test('CLIN-007: ...')` e o `})` que o fecha):
- constante local `textoEstagio2` = `` `Estágio 2 — DRC Leve, via creatinina. ${NOTICE}` `` (declarada dentro do corpo do teste, não ao lado de `NOTICE`);
- logo depois do Enter com vírgula: `await expect(liveRegion(page), 'região de anúncio depois do envio com vírgula').toHaveText(textoEstagio2)` (AC2); as asserções de título (Estágio 2 visível, Estágio 4 ausente) e `Proteinúria: Não Proteinúrico` foram mantidas;
- depois de `creatinine(page).fill('1.5')` e `upc.fill('0.05')`, antes do 2º Enter: `toHaveText('')` na região e `toHaveCount(0)` em `resultHeading(page)` (AC3, D3);
- depois do 2º Enter: títulos mantidos e `await expect(liveRegion(page), 'região de anúncio depois do envio com ponto').toHaveText(textoEstagio2)` (AC3);
- removidas as duas leituras cruas `textContent()` e a comparação com valor lido em execução (AC4). Comentário de 2 linhas dentro do corpo explicando o motivo.

**IDS:** REUSE do padrão `await expect(liveRegion(page)).toHaveText(...)` do teste "AC11/AC16" do mesmo spec e dos helpers `liveRegion`/`resultHeading`/`NOTICE`; nenhum arquivo novo entregue.

**Decisões autônomas:**
- `[AUTO-DECISION]` Constante dentro do corpo ou ao lado de `NOTICE`? → dentro do corpo (reason: mantém o diff 100% dentro do `test('CLIN-007')`, AC5, sem usar a exceção).
- `[AUTO-DECISION]` Distinção dos envios no atraso do `requestAnimationFrame` → janela por sinalizador (`window.__rafMode`) ligado por `page.evaluate` imediatamente antes do Enter escolhido e desligado logo depois dele; toda chamada de `requestAnimationFrame` feita dentro da janela é atrasada (não só a do envio) (reason: dispensa contar chamadas de outros usuários do rAF; a do envio é feita de forma síncrona dentro do evento de teclado, então cai na janela).
- `[AUTO-DECISION]` M1 aplicada desde o `addInitScript` (rAF nunca chama o callback na página inteira, desde o carregamento) → (reason: forma mais fiel ao texto do AC7; a página carregou e o fluxo chegou ao Enter mesmo assim).
- `[AUTO-DECISION]` M4 rodada em duas formas (M4 literal e M4b sem as duas asserções de título pós-Enter) → (reason: a M4 literal falha já no título; a M4b isola e mostra que a asserção de região também falha sozinha).

**Sonda descartável:** `web/tests/e2e/zz-probe-rel-fix-003.spec.ts`, criada, executada e apagada nesta sessão junto com `web/test-results/`; nunca adicionada ao git. `git status --short` conferido depois: só o spec modificado.

**Não feito / não conferido:**
- AC9(b) (job "E2E Public" do CI do PR sem flaky e contagens iguais às da `main`): depende do PR, que é do @devops; pendente.
- AC11: tarefa do @qa/@po (fechar `TEST-ELE-01` no gate desta story, anotar D4) e do orquestrador (linha B-06 do plano após o merge). Registrado aqui como pendência; nada editado no gate da HOMOL-001 nem no plano.
- CodeRabbit não executado (CLI em WSL não disponível neste ambiente Linux).
- Durante as execuções o servidor de produção imprimiu `[WebServer] Error: NEXT_PUBLIC_SUPABASE_ANON_KEY is not configured...` (o ambiente local não tem `.env.local`); os testes da IRIS não dependem disso (Supabase abortado no `beforeEach`). Não investigado (fora do escopo).
- Observação do @po sobre rAF pendente repreencher a região depois de uma edição: não exercitada (fora do escopo).

## QA Results

**Gate:** CONCERNS (sem bloqueio para o PR) · **Revisor:** Quinn (@qa) · **Data:** 2026-12-06 · **HEAD revisado:** `a967592` · Arquivo: `docs/qa/gates/REL-FIX-003-clin-007-leitura-crua-da-regiao-de-anuncio-iris.yml`.

- **Escopo (AC5):** só o corpo do CLIN-007 mudou (5 blocos, linhas 216 a 242); nada em `web/src/`; `grep` no diff por `skip`/`fixme`/`only`/`waitForTimeout`/`timeout`/`retries` vazio; `textContent`/`innerText`/`expect.poll` só nas 2 linhas removidas.
- **Força do teste:** mais forte que o antigo. Comparar cada leitura com o mesmo literal não vazio implica a igualdade vírgula = ponto, fixa o conteúdo anunciado e elimina o "vazio = vazio"; a precondição antes do 2º Enter prova a origem do texto final. Nenhuma asserção antiga foi perdida além das leituras cruas.
- **Refeito pelo @qa (sonda própria, descartável, apagada; `git status --short` vazio):** teste novo passa nos 4 cenários de rAF atrasado em 400 ms; teste antigo passa vazio no cenário 2 e falha nos 3 e 4 (reproduz o AC1); mutações M1, M1b, M2, M4 e as extras M5 ("15" no lugar de "1,5": a região recebe o texto do Estágio 4 e a asserção do AC2 falha) e M6 ("15" no lugar de "1.5") falham todas na asserção esperada.
- **AC9(a):** `--repeat-each=10 --retries=0 -g "CLIN-007"` → 10 passed; spec inteiro → 14 passed (Chromium, servidor de produção, porta 3107).
- **AC10:** lint exit 0; typecheck exit 0; `npm test` 965/965, piso OK.
- **AC8 (amostra de 4):** concordo com `tools-functional`, `local-extraction-auth` (por leitura) e `public-flows`; concordo em parte com `cross-browser-smoke` (não é a corrida do CLIN-007, mas há corrida de ramo: o diálogo do vencedor fecha depois de um `await`) → TEST-RF3-01, low, proposta para o B-10.
- **Achados:** TEST-RF3-01 (low, não bloqueia); REQ-RF3-02 (low, não bloqueia: `origin/main...HEAD` também lista os docs de `bc21f6f`); TEST-RF3-03 (info: diferença de frequência 7/95 e 5/95 × 0/148 e 0/39 **não explicada**, D4); REQ-RF3-04 (medium, condição para Done, não para o PR: AC9(b) não conferido pelo @qa).
- **AC11(a):** `TEST-ELE-01` marcado como fechado no gate da HOMOL-001 (bloco `update_2026_12_06`), com a condição do merge e do AC9(b).
- Status não alterado pelo @qa (instrução do orquestrador): Done depois do AC9(b).

## Medições

Todas em 2026-12-06, Chromium local (canal `chrome`), servidor de produção (`next start`) após `NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder npm run build` em `web/` (build refeita uma vez sobre `ed76cb6`; o spec só tem teste, então as mutações no teste não exigiram nova build).

### Mecanismo da sonda (AC1, AC6, AC7)

Arquivo temporário `web/tests/e2e/zz-probe-rel-fix-003.spec.ts` (apagado; fora do commit), com cópias do corpo ANTIGO (do `ed76cb6`) e do corpo NOVO (idêntico ao do spec), cada uma com ganchos antes e depois de cada `press('Enter')`. `page.addInitScript` troca `window.requestAnimationFrame` por um invólucro que lê `window.__rafMode`: `'delay'` → `setTimeout(() => original(cb), 400)`; `'drop'` → nunca chama o callback; `'none'` → original. O modo é ligado por `page.evaluate` imediatamente antes do Enter escolhido e volta a `'none'` logo depois dele. Toda chamada de rAF feita nessa janela é afetada (não só a do envio); a chamada do envio é síncrona no evento de teclado, então sempre cai na janela. Uma execução por cenário (não repetida).

Comando: `PORT=3107 PLAYWRIGHT_USE_PRODUCTION_SERVER=1 NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder npx playwright test tests/e2e/zz-probe-rel-fix-003.spec.ts --project=chromium --trace off --retries=0 --workers=1 --reporter=list` (em `web/`).

### AC1 / M3 — teste ANTIGO (corpo do `ed76cb6`)

| Cenário | 1ª leitura (comprimento) | 2ª leitura (comprimento) | Resultado |
|---|---|---|---|
| S1 sem atraso | 97 | 97 | passa |
| S2 atraso nos dois envios | 0 | 0 | **passa comparando vazio com vazio** |
| S3 atraso só no 1º | 0 | 97 | **falha** (`toBe`: Expected `""`, Received texto de 97) |
| S4 atraso só no 2º | 97 | 0 | **falha** (`toBe`: Expected texto de 97, Received `""`) |

Reproduz a tabela do "Problema" sem divergência. A mesma medição vale como M3 do AC7 (executada duas vezes nesta sessão, mesmo resultado nas duas).

### AC6 — teste CORRIGIDO

| Cenário | Resultado |
|---|---|
| S1 sem atraso | passa (0,8 s) |
| S2 atraso nos dois envios | passa (2,2 s) |
| S3 atraso só no 1º | passa (1,4 s) |
| S4 atraso só no 2º | passa (1,5 s) |

(tempos da 2ª rodada; na 1ª rodada os quatro também passaram.)

### AC7 — mutações sobre o teste corrigido (uma por vez, só na sonda; `web/src/` intacto)

| Mutação | Resultado | Onde falhou |
|---|---|---|
| M1: rAF nunca chama o callback (desde o `addInitScript`) | **falha** | asserção do AC2: `Error: região de anúncio depois do envio com vírgula` / `expect(locator).toHaveText(expected) failed` / Received `""` |
| M2: callbacks de rAF descartados só a partir de logo antes do 2º Enter (depois do 1º texto anunciado) | **falha** | asserção final do AC3: `Error: região de anúncio depois do envio com ponto` / `toHaveText` / Received `""` |
| M3: teste original nos cenários 2, 3, 4 | S2 passa vazio; S3 e S4 falham | ver AC1 acima |
| M4: corpo corrigido sem o 2º `upc.press('Enter')` | **falha** | primeira asserção pós-Enter: `toBeVisible` do título `Estágio 2` (element(s) not found) |
| M4b: como M4 e também sem as duas asserções de título pós-Enter | **falha** | asserção final do AC3: `Error: região de anúncio depois do envio com ponto` / `toHaveText` / Received `""` |

Nenhuma mutação sobreviveu. Depois de apagar a sonda e `web/test-results/`: `git diff --stat` = `web/tests/e2e/iris-unificada.spec.ts | 10 ++++++++--` (só a mudança da story).

### AC5 — escopo do diff

- `git diff -U0 -- web/tests/e2e/iris-unificada.spec.ts`: 5 blocos, todos dentro do `test('CLIN-007: ...')` (linhas 216 a 242 do arquivo novo); `STAGE_TEXT`, helpers, `beforeEach` e demais testes intactos.
- `git diff -- web/tests/e2e/iris-unificada.spec.ts | grep -nE 'test\.skip|test\.fixme|test\.only|waitForTimeout|timeout:|retries'` → nenhuma linha (exit 1).
- `... | grep -nE 'textContent|innerText|expect\.poll'` → só as 2 linhas **removidas** (`-`) das leituras cruas antigas.
- `git diff --name-only origin/main...HEAD` não conferido antes do commit (o AC fala do PR); no commit desta story entram só o spec e esta story.

### AC8 — varredura (só classificação, D2)

Comando (em `web/`): `grep -rnE '\.(textContent|innerText|inputValue|isVisible|isChecked|isEnabled|isDisabled|getAttribute|count)\(' tests/e2e/`

Resultado: **16 ocorrências em 10 arquivos** (25 arquivos `.ts` em `tests/e2e/` depois da LAB-FIX-003). Diferença com o @sm (18 em 11): são as 2 leituras do próprio CLIN-007 (`iris-unificada.spec.ts`), que deixaram de existir. `inputValue`, `isChecked`, `isEnabled`, `isDisabled` não aparecem.

| Arquivo · teste/função | Leitura | Classificação | Razão |
|---|---|---|---|
| `tools-functional.spec.ts` · `` `${route} fails closed without validated professional access` `` | `anonymousGate.isVisible()` | sem a mesma corrida | decide o ramo depois de `await expect(anonymousGate.or(validationErrorGate)).toBeVisible()`, e cada ramo tem asserção com espera. |
| `auth-utils.ts` · `expectLabArea` | `desktopNavigation.isVisible()` | sem a mesma corrida | ramo menu fixo × botão "Abrir menu" depois de `toHaveURL`; o ramo alternativo faz `toBeVisible` com espera (não lê região assíncrona preenchida depois). |
| `cross-browser-smoke.spec.ts` · `free lab prevents silent loss when two tabs save the same revision` | `dialogA.isVisible()` | sem a mesma corrida | escolhe a aba perdedora depois de `expect.poll` do armazenamento; a asserção seguinte (`toContainText` do alerta) espera. |
| `motion-runtime.spec.ts` · `product demo stays frozen offscreen and advances only while visible` | `demo.getAttribute('data-demo-scene')` | sem a mesma corrida | baseline deliberado lido logo após pausar, comparado por `toHaveAttribute` depois da espera fixa do próprio teste (medição, não leitura de região assíncrona). |
| `motion-runtime.spec.ts` · `product demo preserves progress while its tab is hidden` | `demo.getAttribute('data-demo-scene')` | sem a mesma corrida | vem logo depois de `toHaveAttribute('data-demo-scene', 'dashboard')`, que já fixou o valor. |
| `accessibility-keyboard.spec.ts` · `K4: envio vazio por Enter foca o primeiro inválido...` | `nome.getAttribute('aria-describedby')` | sem a mesma corrida | lido depois de `toHaveAttribute('aria-invalid', 'true')` do mesmo campo e mesma renderização; seguido de `toBeVisible` do erro. |
| `public-smoke.spec.ts` · `` `development signature on ${path}` `` | `signature.getAttribute('rel')` | sem a mesma corrida | depois de `toBeVisible` e dois `toHaveAttribute` do mesmo elemento (atributo estático). |
| `local-extraction-auth.spec.ts` · `extrai, preserva a revisão durante o upload, salva, exibe tabela e exporta` | `page.locator('input[type="checkbox"]:checked').count()` | sem a mesma corrida (por leitura, não executado: E2E autenticado) | conta depois de `toBeVisible` de "leituras encontradas" e do parágrafo "Creatinina" da mesma renderização, e exige só `> 0`. |
| `public-flows.spec.ts` · `expectNoFrameworkOverlay` | `page.locator('body').innerText()` + `not.toMatch` | sem a mesma corrida (risco de outro tipo) | asserção negativa instantânea: não compara valor capturado com outro; pode não ver um overlay que apareça depois, o que é outro risco, já registrado pelo @po na D2. |
| `public-flows.spec.ts` · `public entry pages do not expose broken internal links` | `link.getAttribute('href')` dentro de `evaluateAll` | sem a mesma corrida | leitura de DOM dentro do navegador para listar links. |
| `accessibility-navigation.spec.ts` · `home section labels resolve to real headings` | `getAttribute` dentro de `evaluateAll` | sem a mesma corrida | idem, medição dentro do navegador. |
| `mobile-layout.spec.ts` · `header controls have accessible names on mobile` (2 linhas) | `textContent`/`getAttribute` dentro de `evaluateAll` | sem a mesma corrida | idem. |
| `accessibility-keyboard.spec.ts` · `describeFocused` (3 linhas) | `getAttribute` dentro de `page.evaluate` | sem a mesma corrida | idem. |

**Candidatas confirmadas: 0.** Nenhuma correção fora do CLIN-007; nenhuma proposta nova para o lote B-10 (o risco de `expectNoFrameworkOverlay` já está registrado na D2, se o orquestrador quiser levá-lo ao B-10).

### AC9(a) — 10 execuções e spec inteiro

Em `web/`, com `NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder PLAYWRIGHT_USE_PRODUCTION_SERVER=1 PORT=3310 PLAYWRIGHT_HOST=127.0.0.1 PLAYWRIGHT_REUSE_EXISTING_SERVER=0` (build de `ed76cb6`):
- `npx playwright test tests/e2e/iris-unificada.spec.ts --project=chromium --trace off --retries=0 --repeat-each=10 -g "CLIN-007"` → `10 passed (10.5s)`, nenhuma falha, nenhum flaky.
- `npx playwright test tests/e2e/iris-unificada.spec.ts --project=chromium --trace off --retries=0` → `14 passed (10.8s)`, nenhuma falha.

Dito como é: 0 em 10 não prova ausência de falha rara; a prova que não depende de sorte é AC6 + AC7.

### AC9(b) — CI

Pendente: depende do PR (@devops). Ler o relatório do job "E2E Public" (sem flaky; contagens de executados/pulados iguais às da última execução na `main`).

### AC10 — gate de saída (raiz)

- `npm run lint` → exit 0, sem avisos.
- `npm run typecheck` → exit 0.
- `npm test` → `tests 965 · pass 965 · fail 0 · skipped 0`; "Piso de cobertura: OK."; `web/tests/coverage-floor.json` intacto. Nenhum teste novo em `web/tests/unit/` nem `web/tests/e2e/`.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho criado a partir de TEST-ELE-01 (gate HOMOL-001) e do item B-06 do plano. Status: Draft. Decisões D1 a D5 para o @po | @sm (River) |
| 2026-12-06 | 0.2 | Validação do @po: GO (10/10). D1 → B (só evidência), D2 → só classificar (0 correções fora do CLIN-007), D3 → precondição de região vazia antes do segundo Enter e literal nas duas asserções (premissa do @sm corrigida: `fill` invalida o resultado), D4 → aceita, D5 → `--repeat-each=10` com `--retries=0` mais o spec inteiro. ACs reescritos com comandos e verificações objetivas; mutação M4 acrescentada; referências pelo nome do teste (linhas mudam com a LAB-FIX-003). Status: Ready | @po (Pax) |
| 2026-12-06 | 0.3 | Implementação: corpo do CLIN-007 com literal na região após cada envio e precondição de região vazia e título ausente antes do 2º Enter; AC1 e AC6 (4 cenários antes/depois), M1 a M4 (+M4b) por sonda descartável, varredura classificada (16 ocorrências, 0 candidatas), 10/10 e spec inteiro 14/14 locais, lint/typecheck/test verdes. Pendentes: AC9(b) (CI do PR) e AC11 (@qa/@po). Status: InReview | @dev (Dex) |
| 2026-12-06 | 0.4 | QA gate: CONCERNS (sem bloqueio para o PR). Sonda própria do @qa (4 cenários de atraso, 6 mutações mortas), 10/10 e 14/14, lint/typecheck/965 verdes; achados TEST-RF3-01, REQ-RF3-02, TEST-RF3-03 e REQ-RF3-04; TEST-ELE-01 fechado no gate da HOMOL-001 com condição. Status não alterado | @qa (Quinn) |
| 2026-12-06 | 0.5 | Mesclada pelo PR #44 (`ef1ee54`). AC9(b) conferido pelo orquestrador: CI do PR no commit `f69ebe3` com 12 checks success e 1 skipped, tentativa 1; job "E2E Public" (onde roda o CLIN-007) com 174 passed, 4 skipped, nenhum `flaky` nem repetição, mesmas contagens do PR #43; o mesmo na execução por `workflow_dispatch` em `a967592`. No job "E2E Smoke (chromium-tablet-smoke)" o teste das duas abas (`cross-browser-smoke.spec.ts`, não tocado por esta story; achado TEST-RF3-01 deste gate) deu 1 `flaky`: causa provada por sonda e tratada na `REL-FIX-005` (B-22). Merge autorizado pelo dono ciente disso. Status: InReview → Done | orquestrador |
