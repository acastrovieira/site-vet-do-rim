# REL-FIX-031 — Reforços do guardrail da revisão local, pendências low do gate da REL-FIX-023 (só testes)

**Status:** Done (2026-12-07; mesclada pelo PR #96, merge `76cab24`; gate do `@qa` CONCERNS nas duas iterações, não bloqueante, adiamentos aceitos pelo `@po` para a B-86; CI do PR: run `47921456977` (`pull_request`, cabeça `02a7259`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1691 testes, `src/lib/**` 94.67%, 94.11% e 94.78% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC) · **Data:** 2026-12-07
**Origem:** item **B-67** de `docs/plano-conclusao-2026-12.md:126`; achados `TEST-RF23-01` a `TEST-RF23-05` do gate `docs/qa/gates/REL-FIX-023-leitura-local-do-pdf-texto-fixo-para-erro-desconhecido-e-guardrail-reforcado.yml` (`issues:` em `:286-353`; mutantes vivos do `@qa` em `:202-217`; `closure_rel_fix_027` em `:479-495`), reduzidos pela `REL-FIX-027` (B-65; gate `docs/qa/gates/REL-FIX-027-revisao-da-leitura-por-ia-texto-fixo-para-queda-de-conexao-e-guardrail-dos-componentes.yml`).
**Executor:** @dev · **Gate:** @qa · **Estimativa:** **0,2 d** (D6 do `@po`; o plano dizia 0,15 d). Baixa prioridade.
**Dependência:** `REL-FIX-023` (B-60) e `REL-FIX-027` (B-65), as duas Done e no `main`. Árvore do levantamento: `main` em `246646c`.
**Numeração:** `REL-FIX-031` indicada pelo orquestrador.
**Sem banco, sem migration, sem E2E, sem tela, sem código do app (`web/src`).** O componente, o extrator, a página e `local-review.ts` NÃO mudam: estão certos. Só crescem dois arquivos de teste.

## Problema

### Em linguagem simples

Quando o laudo é lido no próprio aparelho (o PDF ou a foto) e algo dá errado, a tela de revisão só pode mostrar um texto fixo, escrito por nós, em português. Ela nunca pode mostrar nem registrar o **texto cru do erro**: aquele texto técnico, em inglês, vem do navegador ou da biblioteca de leitura e pode carregar pedaço do arquivo do paciente. A `REL-FIX-023` trocou o texto cru pelo texto fixo, e um teste automático (o guardrail `web/tests/unit/guardrails/leitura-local-erros.test.ts`) lê o código da tela e reprova se alguém, num ajuste futuro, voltar a mostrar o erro cru.

O `@qa` da `REL-FIX-023` estragou o código de propósito (mutações) para ver se o guardrail reclamava, e **cinco tipos de estrago passaram batido com a suíte verde**. Nenhum estraga a tela hoje; o risco é de manutenção: quem mexer nessas linhas continua com o CI verde. A `REL-FIX-027` já fechou, por outro guardrail, a maior parte das formas de **vazar o texto**; o que sobra são brechas **diferentes**: um nome que pode ser trocado por outro sem o teste notar (a mensagem do salvamento), regras da tela que não vazam texto mas quebram a promessa "tente de novo ou lance o exame manualmente", limites do PDF (10 MB; PDF digital de 11 a 20 páginas) e um caso de texto de erro que o teste de unidade não cobre (`'409'`). Esta story só **acrescenta testes**; nenhuma linha de produção muda.

### No código (conferido por leitura e por execução em cópia `git archive HEAD` de `246646c`, Node 22.23.5)

O guardrail da `REL-FIX-023` (`web/tests/unit/guardrails/leitura-local-erros.test.ts`, 585 linhas, 10 testes) recebe o **texto** do fonte e roda o verificador por AST (`typescript`), para exercitá-lo contra o fonte real e contra fontes alteradas:

| Verificador | Linhas | AC da `REL-FIX-023` | O que confere hoje |
|---|---|---|---|
| `saveProblems` | `:145-242` | AC8 | `saveReviewedResults` no componente: uma só `new LocalSaveResponseError(localSaveResponseMessage(body))` (`:152-161`), nenhum acesso a `message` (`:163-164`), uma só `.catch(` da forma `sent.json().catch(() => null)` (`:166-182`), nada converte o motivo em texto (`:184-207`), o `catch` só chama `localSaveFailureMessage(reason)` (`:209-234`) e os **nomes** `localSaveFailureMessage`, `LocalSaveResponseError` e `localSaveResponseMessage` são importados de `local-review` (`:236-240`, **só pelo nome importado**: não olha o nome local, declaração homônima, nem import do mesmo nome de outro módulo) |
| `extractProblems` | `:250-330` | AC6 | `extract()`: `pdfExtractionFailure` importada sem alias e sem homônima (`:254-266`; `declaredNames` em `:128-135` **não conta parâmetro**), ramo do PDF com uma só declaração e um só `setError(message)` (`:308-321`); ramo da foto só confere os **nós** `setError(photoErrorMessage(reason))` e `setPhase(aborted ? 'idle' : 'error')` (`:301-306`) |
| `promiseProblems` | `:333-354` | AC6 (h) | `LaudoUploader` antes de `ManualExamForm` na página, um só botão "Extrair parâmetros gratuitamente" sob `(phase === 'idle' \|\| phase === 'error') && (`; **não olha** `disabled` do botão, o alerta, nem se as duas tags da página estão sob condição |
| `extractorProblems` | `:381-433` | AC5 | `pdf-extractor.client.ts`: seis `new PdfExtractionError('CODIGO')` na ordem, cada um no `if` esperado (`EXPECTED_THROWS`, `:361-368`), sem `catch`, sem `new Error(`, sem acesso a `message`; **não olha** a posição do throw de `PDF_SCANNED_TOO_MANY_PAGES` no fluxo, nem o valor de `MAX_PDF_BYTES` |

O guardrail geral da `REL-FIX-027` (`web/tests/unit/guardrails/erros-nos-componentes.test.ts`, 1161 linhas, 16 testes) varre todos os componentes e reprova qualquer uso do motivo do erro fora de uma lista fechada (`errorUseProblems`, `:206-433`): `console.*`, `.then(` com tratador de rejeição (`:262-264`), `.catch(` com tratador que não seja função literal ou com parâmetro usado (`:265-276`), `Promise.allSettled` (`:254`), chamada por chave computada (`:256-258`) e prende `photoErrorMessage`, `pdfExtractionFailure` e `localSaveFailureMessage` ao **import exato**, sem alias nem sombra (`ERROR_CONSUMERS`, `:114-121`; `consumerAllowed`, `:216-227`). **Não prende** `localSaveResponseMessage` nem `LocalSaveResponseError` (não são consumidores do motivo), e não olha nada de `disabled`, alerta, página, extrator nem `MAX_PDF_BYTES`.

Fonte que os verificadores leem (todos conferidos nesta árvore):

- `web/src/components/lab/LocalExtractionReview.tsx`: imports `:18-28`; `extract()` `:73-104` (chamada do extrator `:83-85`, ramo da foto `:89-93` com `aborted` em `:91`, ramo do PDF `:94-100` com `pdfExtractionFailure(reason)` em `:97`); `saveReviewedResults` `:147-175` (único `fetch(` em `:156`, throw controlado `:165`, `catch` `:169-174`); botão de extração `:205-215` (`disabled={disabled}` em `:209`, rótulo em `:213`); alerta `:237-242` (`<p>{error}</p>` em `:240`).
- `web/src/lib/lab/local-extraction/pdf-extractor.client.ts`: `MAX_PDF_BYTES = 10 * 1024 * 1024` em `:18`; `return digitalDraft` em `:108`; `throw new PdfExtractionError('PDF_SCANNED_TOO_MANY_PAGES')` em `:112`; `openLocalOcrSession(` em `:115`.
- `web/src/app/lab/pacientes/[petId]/laudos/page.tsx`: `<LaudoUploader petId={petId} />` em `:142` e `<ManualExamForm petId={petId} petSpecies={pet.especie} />` em `:145`, os dois direto no JSX, sem condição.
- `web/src/lib/lab/local-extraction/local-review.ts`: `LocalSaveResponseError` `:117`; `localSaveResponseMessage` `:129-132` (a regra D4 em `:131`: `typeof error === 'string' && error.trim() !== '' ? error : LOCAL_SAVE_FALLBACK_MESSAGE`); `localSaveFailureMessage` `:140-143`.
- `web/tests/unit/local-review-save-message.test.ts` (109 linhas, 6 testes): o teste `REL-FIX-023 AC7 (D4)` em `:79-107`.

### Estado de hoje, medido

**Método.** Cópia `git archive HEAD` de `246646c` fora da árvore (`web/node_modules` por link simbólico), `node --test` dentro de `web/`. Base: os três arquivos (`leitura-local-erros`, `erros-nos-componentes`, `local-review-save-message`) **32 testes / 32 verdes**; a suíte inteira (`node --test "tests/unit/**/*.test.ts"`, o glob de `web/scripts/lib/unit-test-discovery.mjs:11`) **1654 testes / 1654 verdes**. Cada mutação foi aplicada ao fonte real, os três arquivos rodados **um por vez** e o fonte restaurado; as que sobreviveram aos três foram refeitas contra a suíte inteira. **"Mata" = um teste que roda o verificador sobre o fonte real falha.** Cair só no autoteste porque a âncora do `mutate()` sumiu (o texto que ele procura deixou de existir) **não é morte** (é o caso da Q22, ver abaixo). Gate de saída de `lint` e `typecheck` por mutação: **não rodado** (ver "Não conferido").

Mutantes citados na linha B-67 e no gate (Q12, Q13, Q17 a Q25, Q28):

| Mutante | Mutação (fonte real) | `leitura-local-erros` (023) | `erros-nos-componentes` (027) | Suíte inteira | O plano dava | Fecha em |
|---|---|---|---|---|---|---|
| Q12 | `if (pdf.numPages > PDF_MAX_OCR_PAGES) throw ...` movido para antes de `parseLocalLabText(digitalPages, 'pdf-text')` (extrator) | vive | vive | **vive** | vivo | AC4 |
| Q13 | `MAX_PDF_BYTES = 20 * 1024 * 1024` (extrator `:18`) | vive | vive | **vive** | vivo | AC4 |
| Q17 | foto: mantém `setError(photoErrorMessage(reason))` e acrescenta `const show = setError` e `show(String(reason))` | vive | **mata** | mata (pela 027) | morto (027) | confere |
| Q18 | foto: `console.error(reason)` antes do `setError` | vive | **mata** | mata (pela 027) | morto (027) | confere |
| Q19 | `extractLocalDraftFromPdf(file, options).catch((cause: unknown) => { setError(String(cause)); return null as unknown as LocalExtractionDraft })` | vive | **mata** | mata (pela 027) | **vivo** | **divergência 1**; AC2 `(i)` em duplicidade |
| Q19b | igual à Q19 com `return null as never` | vive | **mata** | mata (pela 027) | morto (027) | confere; AC2 `(i)` em duplicidade |
| Q20 | `disabled={disabled \|\| phase === 'error'}` no botão (`:209`) | vive | vive | **vive** | vivo | AC3 |
| Q21 | alerta com `{error && phase !== 'error' && (` (`:237`) | vive | vive | **vive** | vivo | AC3 |
| Q22 | em `page.tsx`, `{false && <ManualExamForm petId={petId} petSpecies={pet.especie} />}` no lugar da linha `:145` | **vive** (só o autoteste do M30 cai, porque a âncora de `:145` sumiu) | vive | **vive** | vivo | AC3 |
| Q23 | `const localSaveFailureMessage = (r: unknown) => String(r)` dentro de `saveReviewedResults` | vive | **mata** | mata (pela 027) | **vivo** | **divergência 1**; AC1 `(n)` em duplicidade |
| Q24 | `fetch` trocado por auxiliar `enviar(` fora de `saveReviewedResults` (o auxiliar tem `try/catch` com `String(cause)`) | vive | **mata** (o `catch` do auxiliar usa o motivo) | mata (pela 027) | vivo (limite declarado, risco 4) | **divergência 1**; só a 027 (D3 = não) |
| Q25 | `Promise.allSettled` com `settled['rea' + 'son']` gravado em `body.error` e o `throw` igual ao de hoje (forma do gate) | vive | **mata** | mata (pela 027) | morto (027) | confere |
| Q28 | `error.trim() !== ''` trocado por `/\p{L}/u.test(error)` (`local-review.ts:131`) | n/a | n/a | **vive** (`local-review-save-message` 6/6) | vivo | AC5 |

Observações do `@sm` sobre a tabela:

- **Q17 e Q25 têm duas formas.** Se a mutação **troca** a linha `setError(photoErrorMessage(reason))` por `const show = setError; show(String(reason))`, a 023 também mata (o `(e)` do AC6 nota que o `setError` sumiu); se **mantém** a linha e acrescenta as duas, só a 027 mata. Vale a forma que mantém (a do gate, TEST-RF23-02). Idem Q25: se o `throw` passa a receber outro argumento, o `(a)` do AC8 cai; mantendo `localSaveResponseMessage(body)` e gravando o texto em `body.error`, só a 027 mata.
- **Q22 cai só por âncora.** `leitura-local-erros.test.ts:557-565` troca a linha `      <ManualExamForm petId={petId} petSpecies={pet.especie} />\n` por `mutate()`; com a linha já alterada pela Q22, o `mutate()` falha por "trecho não encontrado" e o teste `AC6 (h)` cai por isso, **não** porque `promiseProblems` viu algo. Confirmado: o teste do fonte real (`AC6 (h): o botão de tentar de novo aparece em erro…`) segue verde com a página alterada; só o autoteste cai.
- **Q24** só morre na 027 por causa do `try/catch` do auxiliar; a forma limite do gate (auxiliar sem usar o motivo) segue sem vazar nada e não é testável por texto. Ver D3 (o `@po` decidiu não prender: fica com a 027).

Mutantes novos do `@sm` (cada um com diff exato na seção "Mutantes"; mesma medição):

| Mutante | O que muda | 023 | 027 | Suíte inteira | Fecha em |
|---|---|---|---|---|---|
| R01 | sombra de `localSaveResponseMessage` por `const` dentro de `saveReviewedResults` (a S19 do gate) | vive | vive | **vive** | AC1 |
| R02 | classe local `class LocalSaveResponseError extends Error {}` dentro de `saveReviewedResults` | vive | vive | **vive** | AC1 |
| R03 | `localSaveResponseMessage as _semUso` no import e outro `import { localSaveResponseMessage }` de `local-extraction/outro` (a S18 do gate) | vive | vive | **vive** | AC1 |
| R04 | o mesmo para `LocalSaveResponseError` | vive | vive | **vive** | AC1 |
| R05 | o mesmo para `localSaveFailureMessage` | vive | **mata** | mata (pela 027) | AC1 (D4 parcial; duplica a 027) |
| R06 | `function localSaveResponseMessage(b: unknown) { return String(b) }` no nível do módulo, import mantido | vive | vive | **vive** | AC1 (o `tsc` também barra, TS2440, medido pelo `@po`) |
| R07 | o mesmo para `localSaveFailureMessage` | vive | **mata** | mata (pela 027) | AC1 (idem R05; o `tsc` também barra, TS2440) |
| R08 | parâmetro homônimo: `async function saveReviewedResults(localSaveResponseMessage: (b: unknown) => string = (b) => String(b)) {` | vive (cai só o autoteste, por âncora) | vive | **vive** | AC1 |
| R09 | parâmetro homônimo `pdfExtractionFailure` em `extract(...)` | **vive** (`declaredNames` não vê parâmetro) | **mata** | mata (pela 027) | só a 027 (D4 parcial: `pdfExtractionFailure` fora da lista) |
| R10 | `.catch(() => null)` na chamada do extrator | vive | vive | **vive** | AC2 |
| R11 | `.then((valor) => valor)` na chamada do extrator | vive | vive | **vive** | **equivalente** (`.then` de um argumento propaga a rejeição); fica viva por decisão (D2) |
| R12 | `reason.name === 'TimeoutError'` no lugar de `'AbortError'` no `aborted` da foto | vive | vive | **vive** | residual declarado (D2: forma 2b recusada) |
| R13 | `aborted` com `\|\| (reason as { code?: string }).code === 'ABORT'` | vive | **mata** | mata (pela 027) | confere |
| R14 | `disabled={disabled \|\| error !== null}` no botão | vive | vive | **vive** | AC3 |
| R15 | `hidden={phase === 'error'}` no botão | vive | vive | **vive** | AC3 |
| R16 | alerta com `{error && phase !== 'saving' && (` | vive | vive | **vive** | AC3 |
| R17 | página: `{pet && <LaudoUploader petId={petId} />}` | vive (só autoteste, por âncora) | vive | **vive** | AC3 |
| R18 | página: `{pet.especie ? <ManualExamForm petId={petId} petSpecies={pet.especie} /> : null}` | vive (só autoteste, por âncora) | vive | **vive** | AC3 |
| R19 | `MAX_PDF_BYTES = 10 * 1024 * 1000` | vive | vive | **vive** | AC4 |
| R20 | `MAX_PDF_BYTES = 10_485_760` (**equivalente**: tem de continuar aceito) | vive | vive | vive | AC4 (não pode reprovar) |
| R21 | checagem do OCR movida para **depois** de `openLocalOcrSession(` | vive | vive | **vive** | AC4 |
| R22 | `MAX_PDF_BYTES = 5 * 1024 * 1024` | vive | vive | **vive** | AC4 |
| R23 | `error.trim() !== ''` trocado por `/[\p{L}\p{N}]/u.test(error)` | n/a | n/a | **vive** | AC5 |
| R24 | trocado por `/[\p{L}\p{N}\p{P}]/u.test(error)` | n/a | n/a | **vive** | AC5 |
| R25 | trocado por `/[\x21-\x7e]/.test(error)` | n/a | n/a | **vive** | AC5 |
| R26 | trocado por `error.length > 0` (espaços passam) | n/a | n/a | **mata** (`local-review-save-message`, o teste de espaços já existente) | confere |

Os que sobreviveram aos três arquivos foram refeitos contra a suíte inteira (1654 testes) e continuaram vivos; os que a 027 mata não foram refeitos na suíte inteira (basta um teste vermelho). R26 morre no teste de espaços que já existe em `local-review-save-message.test.ts`.

### Divergências entre a linha B-67 do plano e o código desta árvore

1. **Três mutantes que a linha B-67 manda matar já morrem hoje** pela 027: **Q19**, **Q23** e **Q24** (na forma do gate com `try/catch` no auxiliar). O que a 023 ainda não faz é morrer sozinha neles; o reforço continua válido como defesa em profundidade (dois guardrails independentes, que não podem compartilhar código por causa de `guardrails-sem-import`), mas **o risco real que sobra é menor** do que o plano diz. Sobram vivos de verdade (na suíte inteira): **Q12, Q13, Q20, Q21, Q22, Q28**.
2. **TEST-RF23-05 não é do arquivo que a linha B-67 abre.** O cabeçalho da linha fala do guardrail `leitura-local-erros.test.ts`, mas o `AC7` com `error` visível sem letra está em `web/tests/unit/local-review-save-message.test.ts:79-107`, um teste de valor, não por AST. A story toca **dois** arquivos de teste. E, por ser teste de valor, o "autoteste do verificador" da sobra (5) é a morte dos mutantes Q28 e R23 a R25 aplicados ao fonte em cópia, não um verificador sobre fonte sintética.
3. **O gate manda "repetir para `localSaveFailureMessage`, `localSaveResponseMessage` e `LocalSaveResponseError`"; o plano e o `closure_rel_fix_027` do gate (`:493-495`) já reduziram para os dois últimos**, porque a 027 prende o primeiro. Conferido: a 027 prende `localSaveFailureMessage` (`erros-nos-componentes.test.ts:117`) e não prende os outros dois. A story segue o plano (dois nomes) e propõe incluir o primeiro (D4), sem custo.
4. **A checagem de "declaração homônima" do AC6 tem um buraco que o plano não cita:** `declaredNames` (`leitura-local-erros.test.ts:128-135`) lê funções, classes e variáveis, **não parâmetros**. Um parâmetro homônimo (R08, R09) passa. Copiar a checagem do AC6 para o AC8, como o plano manda, copiaria o buraco; por isso o AC1 usa uma varredura de ligações que inclui parâmetro, import padrão e import de namespace (R08 só morre assim).
5. **A forma estrita do TEST-RF23-02 não fecha vazamento novo.** Todas as formas que vazam texto (Q17, Q18, Q19, Q19b, R13) morrem na 027. O que a forma estrita mata a mais são mutantes que **engolem** o erro sem mostrar texto (R10, R11) e, só na forma 2b, a regra de cancelamento da foto (R12). Ver D2.

## Valor

O guardrail da revisão local é o que impede alguém de, numa refatoração, voltar a mostrar texto cru de erro na tela do laudo (invariante 7 de `.claude/CLAUDE.md`) ou de quebrar a promessa "tente de novo ou lance o exame manualmente" sem alarme. Fechar as brechas dá ao `@dev` de amanhã um vermelho imediato se ele trocar a função de mensagem por outra homônima, esconder o botão em erro, mover a checagem do OCR para antes do texto digital ou mudar o limite de 10 MB, sem custo para a produção.

## Comportamento esperado

Nenhum comportamento muda. `LocalExtractionReview.tsx`, `pdf-extractor.client.ts`, `page.tsx` e `local-review.ts` ficam byte a byte iguais. Os dois arquivos de teste só **crescem**: novas funções verificadoras e novos testes em `leitura-local-erros.test.ts`, e um teste novo no fim de `local-review-save-message.test.ts`. O fonte real passa em todos os verificadores novos **sem edição**.

## Reforços (o que entra em cada AC existente, a forma e o autoteste)

Regras comuns aos cinco reforços:

- **Por AST com `typescript`**, nunca por regex sobre o texto quando há alternativa por AST (só `node:*` e `typescript` são importados; regra de `guardrails-sem-import.test.ts:14`). Os verificadores novos são **funções que recebem o texto do fonte** (como as de hoje) e são chamadas por dentro dos verificadores existentes, **por acréscimo de linhas** (nenhuma linha existente é editada).
- **Falha fechada:** se o verificador não acha o que procura (botão, alerta, função, declaração), devolve problema, nunca `[]`.
- **Mensagem de falha** no formato `(tag) arquivo:linha: o que foi achado (até 90 caracteres); conserto: o que fazer`, como a 027 (`erros-nos-componentes.test.ts:209`, `FIX_HINT` em `:38`), sem despejar o arquivo.
- **Autoteste:** cada verificador roda sobre as amostras sintéticas abaixo (a certa devolve `[]`; cada errada devolve o problema com a `tag` indicada) **e** sobre o fonte real alterado por `mutate()` (`:436-441`) com as âncoras listadas em "Mutantes". Ele usa `assertCaught` (`:443-446`). Não repete a lógica do verificador no teste.

### Reforço 1 (TEST-RF23-01): nomes da mensagem do salvamento, no AC8 (`saveProblems`)

**O que falta conferir.** Os nomes `localSaveResponseMessage` e `LocalSaveResponseError` (e, pela D4 do `@po`, `localSaveFailureMessage`) são os importados de `@/lib/lab/local-extraction/local-review`, **sem alias, sem outra ligação com o mesmo nome** (declaração, parâmetro, classe local, import do mesmo nome de outro módulo). Hoje `saveProblems` só olha o nome importado (`:236-240`).

**Forma.** Função nova `bindingProblems(file, source, expected)` com `expected` uma lista de pares `[nome, módulo]`, chamada no fim de `saveProblems`, antes de `return problems` (`:241`), com **exatamente três pares**: `localSaveFailureMessage`, `LocalSaveResponseError` e `localSaveResponseMessage`, os três com o módulo `@/lib/lab/local-extraction/local-review` (os mesmos nomes de `:238`; pela D4 do `@po`, `pdfExtractionFailure` e `photoErrorMessage` **não** entram). Para cada nome, varre o arquivo inteiro e junta **toda ligação** do nome: import nomeado (pelo nome local), import padrão, import de namespace, `FunctionDeclaration`, `ClassDeclaration`, `FunctionExpression` e `ClassExpression` nomeadas, `VariableDeclaration` (inclusive desestruturada, por `bindingNames`, `:87-90`) e `Parameter`. Passa só se há **exatamente uma** ligação, ela é import nomeado, de `module`, com `imported === local` e não é `import type`. Tag `(n)`.

**Sem checagem de `fetch(` (D3 do `@po` = não).** A Q24 que vaza texto morre na 027; a forma sem `try/catch` no auxiliar não vaza nada e é refatoração legítima (ver D3).

**Amostra certa (A1).** O autoteste chama `bindingProblems(COMPONENT, fonte, pares)` direto, com os mesmos três pares de `saveProblems` (A1 não tem `saveReviewedResults`, então não passa por `saveProblems`).

```ts
import { localSaveFailureMessage, localSaveResponseMessage, LocalSaveResponseError } from '@/lib/lab/local-extraction/local-review'
export function Tela() {
  async function salvar() {
    throw new LocalSaveResponseError(localSaveResponseMessage(null))
  }
  return localSaveFailureMessage(salvar)
}
```

**Amostras erradas (cada uma é A1 com a troca exata; esperado `(n)` citando o nome):**

| # | Troca exata em A1 | Nome citado |
|---|---|---|
| E1 | a primeira linha vira `import { localSaveFailureMessage, localSaveResponseMessage as _semUso, LocalSaveResponseError } from '@/lib/lab/local-extraction/local-review'` e entra, logo depois, `import { localSaveResponseMessage } from '@/lib/lab/local-extraction/outro'` | `localSaveResponseMessage` |
| E2 | `  async function salvar() {` vira `  async function salvar() {` + `\n    const localSaveResponseMessage = (corpo: unknown) => String(corpo)` | `localSaveResponseMessage` |
| E3 | no mesmo ponto entra `\n    class LocalSaveResponseError extends Error {}` | `LocalSaveResponseError` |
| E4 | `  async function salvar() {` vira `  async function salvar(localSaveFailureMessage: (motivo: unknown) => string) {` | `localSaveFailureMessage` |
| E5 | depois da linha de import entra `function localSaveResponseMessage(corpo: unknown) { return String(corpo) }` | `localSaveResponseMessage` |
| E6 | a linha de import vira `import { localSaveFailureMessage, localSaveResponseMessage } from '@/lib/lab/local-extraction/local-review'` e entra `import type { LocalSaveResponseError } from '@/lib/lab/local-extraction/local-review'` | `LocalSaveResponseError` |
| E7 | a linha de import vira `import { localSaveFailureMessage, LocalSaveResponseError } from '@/lib/lab/local-extraction/local-review'` (some `localSaveResponseMessage`) | `localSaveResponseMessage` (sem ligação) |
| E8 (`@po`) | a primeira linha vira `import { localSaveFailureMessage, localSaveFailureMessage as localSaveResponseMessage, LocalSaveResponseError } from '@/lib/lab/local-extraction/local-review'` | `localSaveResponseMessage` (ligação única, do módulo certo, mas com `imported !== local`) |

E8 segura a regra `imported === local`: um verificador que conferisse só o módulo e a contagem aprovaria. Import padrão e de namespace entram na varredura, mas não têm amostra que os distinga: o alias sozinho já deixa zero ligações (E7), e a ligação duplicada no topo do arquivo é erro do `tsc` (medido para a função homônima no módulo, R06: TS2440; não medido para import padrão).

### Reforço 2 (TEST-RF23-02, forma estrita reduzida pela D2 do `@po`): nenhuma `.catch(` em `extract()`, no AC6 (`extractProblems`)

**O que falta conferir.** Em toda `extract()`: nenhuma chamada `.catch(`. Hoje a função só conta `catch` de bloco (`:276-280`). A 027 já reprova `.catch(` com parâmetro usado e `.then(` com tratador de rejeição (`erros-nos-componentes.test.ts:262-276`), mas aceita `.catch(() => null)`, que **engole** a falha do PDF: `extracted` vira `null`, `setDraft(null)` e `setPhase('review')` rodam, e a tela fica sem rascunho, sem alerta e sem o botão de tentar de novo (R10; suíte inteira, `tsc` e `eslint` verdes, medido pelo `@po`). **Fora, pela D2:** `.then(` (com um argumento propaga a rejeição, então R11 é equivalente; com dois, a 027 já reprova), a restrição de `reason` no ramo da foto (todo vazamento ali já morre na 027: Q17, Q18, R13; e o ramo da foto é da LAB-ING-002) e o texto exato de `aborted` (R12, residual declarado).

**Forma.** Função nova `extractCatchProblems(source)`, chamada no fim de `extractProblems`, antes de `return problems` (`:329`). Acha a `extract()` por `functionsNamed` (`:43-47`); se não há exatamente uma, devolve `(0)` (falha fechada). Tag `(i)`: cada `CallExpression` em `extract()` cujo `memberName` (`:56-62`) é `catch`.

**Amostra certa (A2).**

```ts
async function extract() {
  try {
    const extracted = photoImage
      ? await extractLocalDraftFromImage(photoImage, options)
      : await extractLocalDraftFromPdf(file, options)
    setDraft(extracted)
  } catch (reason) {
    if (photoImage) {
      const aborted = reason instanceof DOMException && reason.name === 'AbortError'
      setPhase(aborted ? 'idle' : 'error')
      setError(photoErrorMessage(reason))
    } else {
      const { cancelled, message } = pdfExtractionFailure(reason)
      setPhase(cancelled ? 'idle' : 'error')
      setError(message)
    }
  }
}
```

**Amostras (A2 com a troca exata):**

| # | Troca exata em A2 | Esperado |
|---|---|---|
| E1 | `await extractLocalDraftFromPdf(file, options)` vira `await extractLocalDraftFromPdf(file, options).catch(() => null)` | `(i)` |
| E2 | o mesmo trecho vira `await extractLocalDraftFromPdf(file, options).catch((cause: unknown) => { setError(String(cause)); return null as never })` | `(i)` |
| E3 | `async function extract() {` vira `async function extrair() {` | falha fechada (`(0)`) |
| OK1 | o mesmo trecho de E1 vira `await extractLocalDraftFromPdf(file, options).then((valor) => valor)` | `[]` (`.then(` de um argumento fica de fora, D2) |

### Reforço 3 (TEST-RF23-03): a promessa do botão, do alerta e da página, no AC6 (h) (`promiseProblems`)

**O que falta conferir.** O texto de erro da tela promete "Tente de novo ou lance o exame manualmente, mais abaixo nesta página". Hoje só se prende a condição de exibição do botão e a ordem das tags. Falta: (k) nenhum atributo do botão de extração depende de `phase` nem de `error`; (l) o alerta é `{error && (…)}` com o lado esquerdo exatamente `error`; (m) `LaudoUploader` e `ManualExamForm` não estão sob nenhuma condição em `page.tsx`.

**Forma.** Acréscimo no fim de `promiseProblems`, antes de `return problems` (`:353`), ou função nova chamada ali. (k): sobe do texto "Extrair parâmetros gratuitamente" (`:345`) até o `JsxElement` de `button`; para cada atributo (`JsxAttribute` ou espalhamento), qualquer identificador `phase` ou `error` nele é problema. (l): acha as `JsxExpression` cujo conteúdo é o identificador `error` e cujo pai é `JsxElement` (o `<p>{error}</p>`); exige **exatamente uma**; sobe até o `&&` mais próximo e exige o lado esquerdo `error` por `flat`. (m): para cada tag `LaudoUploader` e `ManualExamForm` (`:337-340`), sobe os ancestrais até a função e reprova `JsxExpression`, `ConditionalExpression` ou `BinaryExpression` no caminho.

**Caminho até o `return` (D8 do `@po`).** "Sobe até o `&&` mais próximo" não basta: o alerta dentro de outro bloco `{phase !== 'error' && (<>{error && (…)}</>)}` passaria em (l), e o botão dentro do mesmo tipo de bloco passaria em (h) e (k), com a promessa quebrada. Por isso (k) e (l) também sobem do nó (o texto do botão; o `<p>{error}</p>`) até o `return` do componente e contam as expressões condicionais **ancestrais** (`&&`, `||`, `??` ou `?:`): tem de haver **exatamente uma**, a do AC6 (h) para o botão e `error && (` para o alerta. Nenhuma no caminho do alerta é falha fechada `(l)`. Conferido pelo `@po` por protótipo fora da árvore: no fonte real, uma em cada caminho.

**Limite declarado.** Indireção por variável local (`const bloqueado = disabled || phase === 'error'` e `disabled={bloqueado}`) não é vista por (k), como o auxiliar da Q24 não era visto pelo AC8: o guardrail é de forma, não de fluxo de dados (risco 8).

**Amostra certa do componente (A3c).**

```tsx
export function Tela() {
  const [phase, setPhase] = useState('idle')
  const [error, setError] = useState(null)
  return (
    <section>
      {(phase === 'idle' || phase === 'error') && (
        <button type="button" onClick={() => void extract()} disabled={disabled}>
          Extrair parâmetros gratuitamente
        </button>
      )}
      {error && (
        <div role="alert">
          <p>{error}</p>
        </div>
      )}
    </section>
  )
}
```

**Amostra certa da página (A3p).**

```tsx
export default function Pagina() {
  return (
    <div>
      <LaudoUploader petId={petId} />
      <ManualExamForm petId={petId} petSpecies={pet.especie} />
    </div>
  )
}
```

**Amostras erradas (troca exata; o verificador roda `promiseProblems(componente, página)`):**

| # | Troca exata | Esperado |
|---|---|---|
| E1 | em A3c, `disabled={disabled}` vira `disabled={disabled \|\| phase === 'error'}` | `(k)` |
| E2 | em A3c, `disabled={disabled}` vira `disabled={disabled \|\| error !== null}` | `(k)` |
| E3 | em A3c, `disabled={disabled}` vira `disabled={disabled} hidden={phase === 'error'}` | `(k)` |
| E4 | em A3c, `{error && (` vira `{error && phase !== 'error' && (` | `(l)` |
| E5 | em A3c, `<p>{error}</p>` vira `<p>{String(error)}</p>` (some o lugar que mostra `error`) | `(l)` (falha fechada: 0 lugares) |
| E6 | em A3p, a linha do `ManualExamForm` vira `{false && <ManualExamForm petId={petId} petSpecies={pet.especie} />}` | `(m)` |
| E7 | em A3p, a linha do `LaudoUploader` vira `{pet && <LaudoUploader petId={petId} />}` | `(m)` |
| E8 | em A3p, a linha do `ManualExamForm` vira `{pet.especie ? <ManualExamForm petId={petId} petSpecies={pet.especie} /> : null}` | `(m)` |
| E9 (`@po`) | em A3c, o bloco do alerta (de `      {error && (` até o segundo `      )}`, inclusive) fica entre uma linha nova `      {phase !== 'error' && (<>` antes e uma linha nova `      </>)}` depois | `(l)` (duas condicionais no caminho) |
| E10 (`@po`) | em A3c, o bloco do botão (de `      {(phase === 'idle' \|\| phase === 'error') && (` até o primeiro `      )}`, inclusive) fica entre uma linha nova `      {phase !== 'error' && (<>` antes e uma linha nova `      </>)}` depois | `(k)` (duas condicionais no caminho; o `(h)` de hoje segue aprovando) |

### Reforço 4 (TEST-RF23-04): posição do throw do OCR e `MAX_PDF_BYTES`, no AC5 (`extractorProblems`)

**O que falta conferir.** (d) em `extractLocalDraftFromPdf`, o `throw new PdfExtractionError('PDF_SCANNED_TOO_MANY_PAGES')` vem **depois** do único `return digitalDraft` e **antes** da chamada `openLocalOcrSession(`; (e) `MAX_PDF_BYTES` vale 10 MB (10 485 760). Hoje o AC5 prende a ordem dos seis códigos e a condição de cada `throw` (`:395-400`), não a posição no fluxo nem o valor.

**Forma.** Função nova `orderAndSizeProblems(file, source)`, chamada no fim de `extractorProblems`, antes de `return problems` (`:432`). (d): exatamente um `ReturnStatement` com `digitalDraft`, um `new PdfExtractionError('PDF_SCANNED_TOO_MANY_PAGES')` e uma chamada `openLocalOcrSession`, e `getStart()` em ordem crescente. (e): exatamente uma `VariableDeclaration` `MAX_PDF_BYTES`, cujo inicializador é **calculado pela AST**, sem `eval`: `NumericLiteral` (o `text` do TypeScript já vem sem `_`), parênteses e `*` entre eles; qualquer outra forma (identificador, chamada) é problema "não consegui calcular". Aceita `10 * 1024 * 1024` e `10_485_760` (R20).

**Amostra certa (A4).**

```ts
import { PDF_MAX_OCR_PAGES, PdfExtractionError } from './pdf-extraction-error.ts'
const MAX_PDF_BYTES = 10 * 1024 * 1024
export async function extractLocalDraftFromPdf(file: File) {
  const pdf = await abrir(file)
  const digitalDraft = ler(pdf)
  if (digitalDraft.items.length > 0) {
    return digitalDraft
  }
  if (pdf.numPages > PDF_MAX_OCR_PAGES) {
    throw new PdfExtractionError('PDF_SCANNED_TOO_MANY_PAGES')
  }
  const ocr = await openLocalOcrSession(file, pdf.numPages)
  return ocr
}
```

**Amostras erradas (troca exata em A4):**

| # | Troca exata | Esperado |
|---|---|---|
| E1 | o bloco `if (pdf.numPages > PDF_MAX_OCR_PAGES) {…}` sai de onde está e entra logo antes de `const digitalDraft = ler(pdf)` | `(d)` |
| E2 | o mesmo bloco vai para logo **depois** de `const ocr = await openLocalOcrSession(file, pdf.numPages)` | `(d)` |
| E3 | `10 * 1024 * 1024` vira `20 * 1024 * 1024` | `(e)` |
| E4 | `10 * 1024 * 1024` vira `LIMITE` (e entra `const LIMITE = 10 * 1024 * 1024`) | `(e)` (não calculável) |
| E5 | a linha de `MAX_PDF_BYTES` some | `(e)` (falha fechada) |
| OK2 | `10 * 1024 * 1024` vira `10_485_760` | `[]` (equivalente; não pode reprovar) |

### Reforço 5 (TEST-RF23-05): `error` visível sem letra volta igual, no AC7 (`local-review-save-message.test.ts`)

**O que falta conferir.** A regra D4 (`local-review.ts:131`) manda mostrar `error` quando há **algum caractere que não seja espaço**. O AC7 existente (`:79-107`) testa texto com letra (`Laudo não encontrado`, `x`) e espaços nas pontas; não testa texto visível sem letra, então `/\p{L}/u` no lugar de `trim()` (Q28) passa.

**Forma.** **Teste de valor**, sem AST, num teste novo no fim de `local-review-save-message.test.ts`: para cada texto de `['409', '!!!', '+++', '—']`, `localSaveResponseMessage({ ok: false, error: texto })` devolve exatamente `texto`; `'  409\n'` devolve `'  409\n'` (sem aparar); e `localSaveFailureMessage(new LocalSaveResponseError(localSaveResponseMessage({ ok: false, error: '409' })))` devolve `'409'`. Cada texto mata o que o anterior não mata (medido em cópia, ver "Mutantes"): `'409'` mata Q28; `'!!!'` mata também R23; `'+++'` mata R24; `'—'` mata R25. Sem autoteste de verificador: aqui o autoteste é aplicar Q28 e R23 a R25 ao `local-review.ts` **em cópia** e ver o teste novo vermelho (AC11).

## Critérios de Aceitação

Regra comum: cada reforço entra **por acréscimo** nos verificadores existentes (nenhuma linha existente editada ou removida) e vem com um teste novo cujo nome começa por `REL-FIX-031 ACn (TEST-RF23-0x)`.

1. **AC1 (TEST-RF23-01):** `saveProblems` chama `bindingProblems` (tag `(n)`) com exatamente os três pares `localSaveFailureMessage`, `LocalSaveResponseError` e `localSaveResponseMessage`, de `@/lib/lab/local-extraction/local-review` (D4). `bindingProblems(COMPONENT, A1, pares)` devolve `[]`; com E1 a E8 devolve `(n)` citando o nome da tabela. Sobre o fonte real passa sem edição; com `mutate()` do fonte real, R01, R02, R03, R04, R06 e R08 são reprovados, e R05, R07 e Q23 também (em duplicidade com a 027). Nenhuma checagem de `fetch(` (D3).
2. **AC2 (TEST-RF23-02, forma estrita reduzida, D2):** `extractProblems` chama `extractCatchProblems` (tag `(i)`): A2 e OK1 devolvem `[]`; E1 e E2 devolvem `(i)`; E3 devolve `(0)`. Sobre o fonte real passa sem edição; com `mutate()` do fonte real, R10 é reprovado, e Q19 e Q19b também (em duplicidade com a 027). R11 (equivalente) e R12 (residual declarado) **continuam aceitos**: nenhuma regra nova sobre `.then(`, sobre `reason` no ramo da foto nem sobre o texto de `aborted`.
3. **AC3 (TEST-RF23-03):** `promiseProblems` acusa (k), (l) e (m) conforme as amostras do Reforço 3: A3c e A3p devolvem `[]`; E1 a E3 e E10 devolvem `(k)`; E4, E5 e E9, `(l)`; E6, E7 e E8, `(m)`; (k) e (l) contam as condicionais ancestrais até o `return` (D8). Sobre o fonte real passa sem edição; Q20, Q21, Q22, R14, R15, R16, R17 e R18 são reprovados **pelo verificador**: o teste novo aplica cada uma ao fonte com `mutate()` e afirma o problema com a tag `(k)`, `(l)` ou `(m)` (nunca só "o teste ficou vermelho"), e o `@qa` confere em cópia que Q22, R17 e R18 deixam vermelho o teste do **fonte real** (`AC6 (h)`), não só o autoteste por âncora (AC11).
4. **AC4 (TEST-RF23-04):** `extractorProblems` chama `orderAndSizeProblems`: A4 e OK2 devolvem `[]`; E1 e E2 devolvem `(d)`; E3, E4 e E5 devolvem `(e)`. Sobre o fonte real passa sem edição; Q12, Q13, R19, R21 e R22 reprovados; R20 continua aceito.
5. **AC5 (TEST-RF23-05):** o teste novo do Reforço 5 passa sobre o fonte real sem edição e fica **vermelho** em cópia com Q28, R23, R24 e R25 aplicadas a `local-review.ts` (um por vez).
6. **AC6 (nada em `web/src`; fonte real sem edição):** `git diff --stat` do trabalho mostra só os dois arquivos de teste, esta story e, no fim, o gate do `@qa` e o plano. **Nenhum** arquivo de `web/src`, `supabase/`, `.aiox-core/` ou `web/tests/unit/guardrails/erros-nos-componentes.test.ts` muda. Todos os verificadores novos devolvem `[]` sobre o fonte real de `246646c` (ou da cabeça do `main` na hora, se igual nesses arquivos).
7. **AC7 (mensagens):** cada problema novo segue `(tag) arquivo:linha: o que foi achado; conserto: ...`, com o caminho de `COMPONENT`, `EXTRACTOR` ou `LAUDOS_PAGE` (`:15-18`) e a linha do nó; o trecho do código achado tem no máximo 90 caracteres e a mensagem inteira no máximo 300; nenhuma mensagem despeja o arquivo (teste: `assert.ok(problem.length <= 300)` e a mensagem não contém uma linha inteira de 120 caracteres do fonte).
8. **AC8 (nada removido, pulado nem afrouxado):** `git diff -U0` dos dois arquivos de teste mostra **só linhas `+`** (nenhuma `-`); nenhum `skip`/`todo`/`only`. As contagens só crescem: `grep -c '^test('` em `leitura-local-erros.test.ts` de 10 para **pelo menos 14** (um teste novo por AC1 a AC4), em `local-review-save-message.test.ts` de 6 para **7**; `grep -c 'assert\.'` de 12 e de 31 para mais. Os 10 + 6 testes atuais seguem passando sem edição.
9. **AC9 (regra da casa):** `guardrails-sem-import.test.ts` e `erros-nos-componentes.test.ts` verdes **sem edição**; `leitura-local-erros.test.ts` continua importando só `node:assert/strict`, `node:fs`, `node:path`, `node:test` e `typescript` (`:6-10`) e mantém o cabeçalho de guardrail (`:1-5`). Nenhum verificador novo importa outro teste.
10. **AC10 (sem caractere invisível literal):** nenhum dos arquivos tocados (os dois testes e esta story) tem caractere invisível literal. Verificação: `rg -nP '[\x{00A0}\x{00AD}\x{034F}\x{061C}\x{115F}\x{1160}\x{17B4}\x{17B5}\x{180E}\x{2000}-\x{200F}\x{2028}-\x{202F}\x{205F}-\x{206F}\x{2800}\x{3000}\x{3164}\x{FEFF}\x{FFA0}]'` sobre os três arquivos sem achado (a lista é a de `INVISIBLE`, `erros-nos-componentes.test.ts:1131`). As ferramentas de edição convertem a sequência de escape `\u` em caractere literal: o `—` do Reforço 5 (travessão, visível, inofensivo) pode ser gravado como está, mas **qualquer escape de caractere invisível** (por exemplo para a regra D4 do INFO-RF23-01) tem de ser gravado **por script** (`node -e` ou `python3`) e conferido pelo comando acima.
11. **AC11 (cada mutante morre):** aplicados **um por vez**, em cópia `git archive HEAD` fora da árvore (a árvore nunca é mutada), com o fonte restaurado a cada um: Q12, Q13, Q19, Q19b, Q20, Q21, Q22, Q23, R01 a R08, R10, R14 a R19, R21 e R22 (25) deixam vermelho, em `leitura-local-erros.test.ts`, um teste que roda o verificador sobre o **fonte real** (não só o autoteste por âncora); Q28 e R23 a R25 (4) deixam vermelho o teste novo de `local-review-save-message.test.ts`; R20 fica verde; R26 segue vermelho no teste antigo. Por decisão (D2 a D4), Q24, R09 e R13 ficam com a 027 (seguem vermelhos em `erros-nos-componentes.test.ts`) e R11 e R12 seguem **verdes** na suíte inteira: é a prova de que as regras novas não amarram o código além do decidido. O Dev Agent Record traz, por mutante, `pass/tests` e o nome do teste que falhou, e a base `pass/tests` antes e depois.
12. **AC12 (gate de saída):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com a saída do `npm test` trazendo "Piso de cobertura: OK."; o total de testes passa de 1654 para **pelo menos 1659** (4 novos em `leitura-local-erros` e 1 em `local-review-save-message`). `npm run check:predeploy` recomendado antes de entregar. `git status --porcelain` limpo ao fim.
13. **AC13 (sem PII, sem efeito colateral):** as amostras são código sintético (nenhum nome, e-mail, CPF, telefone nem texto clínico); nenhum `console.*` novo; nenhum arquivo escrito fora de `web/tests/unit/`.

## Mutantes que `@dev` e `@qa` devem matar

Cada diff é **texto exato** do fonte desta árvore (`246646c`); `F` = `LocalExtractionReview.tsx`, `X` = `pdf-extractor.client.ts`, `P` = `laudos/page.tsx`, `R` = `local-review.ts`. A medição "hoje" está na seção "Estado de hoje, medido".

**Do gate (Q):**

| Id | Arquivo | De | Para |
|---|---|---|---|
| Q12 | X | o bloco `    if (pdf.numPages > PDF_MAX_OCR_PAGES) {\n      throw new PdfExtractionError('PDF_SCANNED_TOO_MANY_PAGES')\n    }\n\n` (de `:111-114`) | removido, e o mesmo bloco inserido antes de `    const digitalDraft = parseLocalLabText(digitalPages, 'pdf-text')\n` |
| Q13 | X | `const MAX_PDF_BYTES = 10 * 1024 * 1024` | `const MAX_PDF_BYTES = 20 * 1024 * 1024` |
| Q19 | F | `: await extractLocalDraftFromPdf(file, options)\n` | `: await extractLocalDraftFromPdf(file, options).catch((cause: unknown) => { setError(String(cause)); return null as unknown as LocalExtractionDraft })\n` |
| Q19b | F | o de Q19 | `: await extractLocalDraftFromPdf(file, options).catch((cause: unknown) => { setError(String(cause)); return null as never })\n` (acrescentada pelo `@po`; medida: 023 vive, 027 mata) |
| Q20 | F | `          disabled={disabled}\n          className="flex min-h-11 w-full items-center` | `          disabled={disabled \|\| phase === 'error'}\n          className="flex min-h-11 w-full items-center` |
| Q21 | F | `      {error && (\n        <div className="flex items-start gap-2 rounded-xl border border-amber-200` | `      {error && phase !== 'error' && (\n        <div className="flex items-start gap-2 rounded-xl border border-amber-200` |
| Q22 | P | `      <ManualExamForm petId={petId} petSpecies={pet.especie} />` | `      {false && <ManualExamForm petId={petId} petSpecies={pet.especie} />}` |
| Q23 | F | `    type SaveBody =` | `    const localSaveFailureMessage = (r: unknown) => String(r)\n    type SaveBody =` |
| Q24 | F | `        const sent = await fetch(` + `` `/api/laudos/${laudoId}/results-local` `` + `, {` e `export function LocalExtractionReview(` | `fetch(` trocado por `enviar(`, e antes do componente `async function enviar(url: string, init: RequestInit) {\n  try { return await fetch(url, init) } catch (cause) { throw new LocalSaveResponseError(String(cause)) }\n}\n\n` |
| Q28 | R | `typeof error === 'string' && error.trim() !== '' ? error` | `typeof error === 'string' && /\p{L}/u.test(error) ? error` |

**Novos do `@sm` (R):**

| Id | Arquivo | De | Para |
|---|---|---|---|
| R01 | F | `    type SaveBody =` | `    const localSaveResponseMessage = (b: unknown) => String(b)\n    type SaveBody =` |
| R02 | F | `    type SaveBody =` | `    class LocalSaveResponseError extends Error {}\n    type SaveBody =` |
| R03 | F | `  localSaveResponseMessage,\n` e `import { createIdempotentSubmitter }` | `  localSaveResponseMessage as _semUso,\n` e, antes do segundo, `import { localSaveResponseMessage } from '@/lib/lab/local-extraction/outro'\n` |
| R04 | F | `  LocalSaveResponseError,\n` e o mesmo ponto | `  LocalSaveResponseError as _SemUso,\n` e `import { LocalSaveResponseError } from '@/lib/lab/local-extraction/outro'\n` |
| R05 | F | `  localSaveFailureMessage,\n` e o mesmo ponto | `  localSaveFailureMessage as _semUso,\n` e `import { localSaveFailureMessage } from '@/lib/lab/local-extraction/outro'\n` |
| R06 | F | `export function LocalExtractionReview(` | `function localSaveResponseMessage(b: unknown) { return String(b) }\n\nexport function LocalExtractionReview(` |
| R07 | F | `export function LocalExtractionReview(` | `function localSaveFailureMessage(r: unknown) { return String(r) }\n\nexport function LocalExtractionReview(` |
| R08 | F | `  async function saveReviewedResults() {` | `  async function saveReviewedResults(localSaveResponseMessage: (b: unknown) => string = (b) => String(b)) {` |
| R09 | F | `  async function extract() {` | `  async function extract(pdfExtractionFailure: (r: unknown) => { cancelled: boolean; message: string } = (r) => ({ cancelled: false, message: String(r) })) {` |
| R10 | F | `: await extractLocalDraftFromPdf(file, options)\n` | `: await extractLocalDraftFromPdf(file, options).catch(() => null) as LocalExtractionDraft\n` |
| R11 | F | `: await extractLocalDraftFromPdf(file, options)\n` | `: await extractLocalDraftFromPdf(file, options).then((valor) => valor)\n` |
| R12 | F | `reason instanceof DOMException && reason.name === 'AbortError'` | `reason instanceof DOMException && reason.name === 'TimeoutError'` |
| R13 | F | o mesmo trecho | `(reason instanceof DOMException && reason.name === 'AbortError') \|\| (reason as { code?: string }).code === 'ABORT'` |
| R14 | F | o de Q20 | `          disabled={disabled \|\| error !== null}\n          className="flex min-h-11 w-full items-center` |
| R15 | F | o de Q20 | `          disabled={disabled}\n          hidden={phase === 'error'}\n          className="flex min-h-11 w-full items-center` |
| R16 | F | o de Q21 | `      {error && phase !== 'saving' && (\n        <div className="flex items-start gap-2 rounded-xl border border-amber-200` |
| R17 | P | `      <LaudoUploader petId={petId} />` | `      {pet && <LaudoUploader petId={petId} />}` |
| R18 | P | o de Q22 | `      {pet.especie ? <ManualExamForm petId={petId} petSpecies={pet.especie} /> : null}` |
| R19 | X | `const MAX_PDF_BYTES = 10 * 1024 * 1024` | `const MAX_PDF_BYTES = 10 * 1024 * 1000` |
| R20 | X | o mesmo | `const MAX_PDF_BYTES = 10_485_760` (**tem de continuar verde**) |
| R21 | X | o bloco do OCR e `    const ocr = await openLocalOcrSession(options, pdf.numPages)\n` (`:111-115`) | `    const ocr = await openLocalOcrSession(options, pdf.numPages)\n` seguido do bloco do OCR |
| R22 | X | `const MAX_PDF_BYTES = 10 * 1024 * 1024` | `const MAX_PDF_BYTES = 5 * 1024 * 1024` |
| R23 | R | o de Q28 | `typeof error === 'string' && /[\p{L}\p{N}]/u.test(error) ? error` |
| R24 | R | o de Q28 | `typeof error === 'string' && /[\p{L}\p{N}\p{P}]/u.test(error) ? error` |
| R25 | R | o de Q28 | `typeof error === 'string' && /[\x21-\x7e]/.test(error) ? error` |
| R26 | R | o de Q28 | `typeof error === 'string' && error.length > 0 ? error` (**já morre hoje**; tem de continuar morrendo) |

**Decisões do `@po` sobre a lista:** Q24, R09 e R13 ficam só com a 027 (D3, D4); R11 é equivalente e R12 é residual declarado (D2); nenhum dos cinco entra no AC11 como morte na 023. O controle `Q24lim` do `@po` (o auxiliar `enviar(` só com `return fetch(url, init)`, sem `try/catch`) vive em tudo, inclusive `tsc` e `eslint`, e **não é defeito**: é refatoração legítima (D3).

**Do teste (para o `@qa` tentar além das listadas):**

- T1: o verificador novo devolvendo sempre `[]`: o autoteste de cada AC tem de ficar vermelho (por isso o vermelho vem **antes** do verde, Tarefas).
- T2: remover do verificador a varredura de `Parameter` (cai R08 e E4), de `import type` (cai E6) ou a comparação `imported === local` (cai E8). Import padrão e de namespace ficam na varredura sem amostra própria (ver a nota depois da tabela do Reforço 1).
- T3: trocar a falha fechada por `[]` quando a `extract()`, o botão, o alerta, `MAX_PDF_BYTES` ou o `return digitalDraft` não são achados: as amostras E3 do Reforço 2, E5 do 3 e E5 do 4 seguram.
- T7 (`@po`): trocar a contagem das condicionais ancestrais de (k) e (l) por "a mais próxima": E9 e E10 do Reforço 3 seguram.
- T4: `getStart()` trocado por `getFullStart()` ou comparação por `>=` no `(d)`: E1 e E2 do Reforço 4 seguram.
- T5: o cálculo de `MAX_PDF_BYTES` passando a aceitar identificador: E4 do Reforço 4 segura.
- T6: no Reforço 5, apagar `'!!!'`, `'+++'` ou `'—'`: R23, R24 e R25 voltam a viver (AC11 segura).

## Tarefas

- [x] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story inteira, o gate da `REL-FIX-023` (`:186-217`, `:286-353`, `:479-495`) e os dois arquivos de teste.
- [x] Cópia `git archive HEAD` fora da árvore, `web/node_modules` por link; confirmar a base: três arquivos 32/32 e suíte inteira 1654/1654.
- [x] **Vermelho (reforço 1):** escrever o teste `REL-FIX-031 AC1` com A1 e E1 a E8 e `bindingProblems` ainda devolvendo `[]`; ver vermelho em todas as erradas. Implementar `bindingProblems`; ver verde; ligar ao fim de `saveProblems`; fonte real verde; aplicar R01 a R04, R06, R08 (e R05, R07, e Q23); ver vermelho no teste do fonte real.
- [x] **Vermelho (reforço 3):** o mesmo para AC3 (A3c, A3p, E1 a E10), verificador ligado no fim de `promiseProblems`; aplicar Q20, Q21, Q22, R14 a R18.
- [x] **Vermelho (reforço 4):** o mesmo para AC4 (A4, E1 a E5, OK2); aplicar Q12, Q13, R19 a R22 (R20 verde).
- [x] **Vermelho (reforço 2), conforme D2:** o mesmo para AC2 (A2, E1 a E3, OK1), `extractCatchProblems` ligado no fim de `extractProblems`; aplicar R10, Q19 e Q19b (vermelho) e R11 e R12 (verdes).
- [x] **Reforço 5:** escrever o teste novo, ver verde; aplicar Q28, R23, R24, R25 a `local-review.ts` em cópia e ver vermelho; R26 já vermelho no teste antigo.
- [x] Conferir AC6 a AC10 (`git diff --stat`, `git diff -U0` sem linhas `-`, contagens, `rg` dos invisíveis).
- [x] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` (procurar "Piso de cobertura: OK.").
- [x] Marcar as caixas, preencher a File List e o Dev Agent Record (mutantes com `pass/tests` e o teste que falhou).

## Riscos

1. **Falso positivo que reprove uma refatoração legítima do componente.** Os verificadores novos são mais estritos que os de hoje: extrair o alerta para um subcomponente (`<ErrorAlert error={error} />`), trocar o `<button>` por um componente de botão, ou renomear `phase`/`error` reprova com a mensagem "conserto: ...". É o custo aceito de um guardrail de forma (INFO-RF23-05, mesma natureza do gate da 023); a mensagem diz o arquivo, a linha e o que fazer. **Mitigação:** cada checagem falha **fechada e explicando** (nunca passa vazia), e as formas mais prováveis de refatoração (calcular `MAX_PDF_BYTES` com `_` ou parênteses; `.then(` de um argumento na chamada do extrator) têm amostra certa que **tem** de passar (OK2 do Reforço 4, OK1 do 2). Mover o `fetch` do salvamento e a regra de cancelamento da foto **não** reprovam (D2, D3).
2. **Acoplamento do teste à forma do código.** (k) e (l) amarram o teste ao nome das variáveis `phase` e `error` e ao `role="alert"` por `<p>{error}</p>`; (n) amarra aos nomes das três funções; (d) à ordem do fluxo do extrator. Quem renomear tem de ajustar o teste na mesma mudança. A alternativa (resolver símbolos com `ts.Program`/`TypeChecker`) exigiria `tsconfig` e leitura de vários arquivos; fora da regra de guardrail (`node:*` e `typescript`, sem importar `src/`) e mais lenta. Não adotada.
3. **Duplicar a 027.** Os reforços 1 e 2 repetem, na 023, parte do que a 027 já pega (Q19, Q19b, Q23, R05, R07), só onde isso sai de graça (a mesma lista de nomes de `:238`; a mesma regra `.catch(` que mata a R10, viva de verdade). O resto da sobreposição (Q17, Q18, Q24, Q25, R09, R13) ficou fora pelas D2 a D4. Se a 027 for afrouxada ou refatorada (B-76), esses ficam só lá. Os dois guardrails não compartilham código (`guardrails-sem-import`).
4. **`10_485_760` e o cálculo de `MAX_PDF_BYTES`.** O verificador calcula só `NumericLiteral`, parênteses e `*`; qualquer outra forma (por exemplo `10 << 20`, ou `10 * KB * KB`) reprova com "não consegui calcular". Aceitável (nenhuma está no fonte), documentado na mensagem.
5. **Teste que passa pela razão errada.** Q22, R08, R17 e R18 hoje caem no teste do `M30`/`M23` só por âncora quebrada; o autoteste novo tem de afirmar o **problema do verificador** (`promiseProblems`/`saveProblems` devolveu a tag), não só "o teste ficou vermelho". Por isso AC3 e AC11 pedem a morte pelo teste do fonte real.
6. **Contagem de testes na base muda sozinha** se outra story entrar antes: o AC12 usa "pelo menos" e a diferença (+5), não o total absoluto.
7. **Caractere invisível.** A story e os testes novos não carregam nenhum; o risco é de edição futura (as ferramentas convertem `\u` em literal). AC10 pede conferência por comando.
8. **Indireção por variável local** (`@po`). (k) não vê `const bloqueado = disabled || phase === 'error'` seguido de `disabled={bloqueado}`, nem (l) uma condição calculada antes do `return`. Limite declarado do guardrail de forma, como o auxiliar da Q24 para o AC8; não entra amostra.

## Fora de escopo

- Qualquer mudança em `web/src` (componente, extrator, página, `local-review.ts`, `pdf-extraction-error.ts`).
- **B-73** (`error` vazio do servidor no lançamento manual e na reserva do envio de laudo), **B-75** (exclusão no controle de peso sem aviso) e **B-76** (pendências low da iteração 2 da `REL-FIX-027` no guardrail `erros-nos-componentes.test.ts`): linhas próprias do plano; esta story **não edita** `erros-nos-componentes.test.ts`.
- Provas em navegador (COND-RF23-02 e COND-RF27-02, com o dono, junto da A-09).
- INFO-RF23-01 (invisíveis voltam como vieram, decidido na D3 da `REL-FIX-027`), INFO-RF23-02 (lista de `ui-e-textos.test.ts`), INFO-RF23-03 (`console` por chave computada no módulo de erros, só o lint pega) e a Q29 (equivalente em proteção). Nenhum entra.
- O canal lateral `window.addEventListener('unhandledrejection')` (limite de prova por fonte, `:177` do gate).
- Editar o plano, os gates ou `.aiox-core/` (o plano e o gate são do orquestrador e do `@qa`).

## Não conferido (registro do `@sm`; o que o `@po` conferiu depois está em "Validação do `@po`")

- **`npm run lint` e `npm run typecheck` com os mutantes aplicados** (o gate registra só a Q19 e a Q19b com lint/typecheck; esta story mediu só os testes). Os mutantes que mudam o tipo do componente (R08, R09, R10, R12, R13) podem ser barrados pelo `tsc` ou pelo `eslint` mesmo com a suíte verde; isso **não** muda o que o guardrail deve pegar.
- **O esboço dos verificadores** foi prototipado **fora da árvore** só para confirmar que a abordagem por AST funciona (passa sobre o fonte real; reprova Q12, Q13, Q20, Q21, Q22, Q23, Q24, R01 a R06, R08, R10, R11, R14 a R19, R21, R22; aceita R20; não reprova R12 nem R13 na forma 2a); **não é a implementação** e não foi rodado como teste do `node:test`. O `@dev` escreve o seu.
- **O teste do Reforço 5 em prototipagem** reprovou Q28 (4 textos), R23 (`'!!!'`, `'+++'`, `'—'`), R24 (`'+++'`) e R25 (`'—'`) e passou no fonte real (4/4).
- **Efeito dos mutantes em navegador** (a tela de verdade): nenhum; tudo por leitura e por teste.
- **CI** (jobs `Quality Gates`, E2E): não rodado; só os testes unitários em cópia. Plataformas além de Linux e Node 22.23.5.
- **Q19 e Q24 nas formas exatas do `@qa`** (os scripts `mutacoes-dev/` e `qa-b60/` citados no gate não estão nesta árvore): refiz por diff próprio; o efeito é o descrito no gate.
- **A forma 2b** (pinar `aborted`) não foi prototipada além de E7; o texto exato é o de `LocalExtractionReview.tsx:91`.
- **Variantes que o `@po` pode decidir diferente** (D1 a D7) não foram medidas além do que está acima.

## Invariantes respeitados

Conferidos contra `.claude/CLAUDE.md`: (1) **migrations append-only**: nenhuma migration tocada; (2) **tenancy por `clinic_id`**: sem dado clínico, sem rota, sem banco; (3) **service role**: não usada; (4) **cron**: não tocado; (5) **calculadoras não homologadas**: não tocadas; (6) **produção**: sem runbook nem produção envolvidos, nenhum push (a branch é local); (7) **sem PII**: as amostras são código sintético, os testes não registram texto clínico e nenhum verificador novo imprime mais que 90 caracteres do fonte. A story reforça a invariante 7 (texto cru de erro nunca na tela nem em log). Artigos da constituição: III (story antes do trabalho), IV (sem invenção: cada afirmação cita arquivo:linha desta árvore e o que não foi conferido está acima) e V (qualidade: `lint`, `typecheck` e `test` verdes).

## Decisões abertas para o @po (propostas do `@sm`; decididas em "Decisões do `@po`")

| # | Decisão | Proposta do `@sm` | Motivo |
|---|---|---|---|
| D1 | Aceitar o escopo medido (matar Q12, Q13, Q20, Q21, Q22, Q28 e as sobras da AC1 que a 027 não pega) e declarar Q19, Q23, Q24 como "já mortas pela 027" (divergência 1)? | **Sim** | Medido por execução; o reforço de Q23 e Q24 na 023 é defesa em profundidade (custo baixo, ver D3 e D4), não correção de brecha |
| D2 | Sobra (2), a forma estrita opcional: (**fora**) não fazer; (**a**) fazer só `.catch(`/`.then(` proibidos em `extract()` e `reason` do ramo da foto só em `photoErrorMessage(reason)` e dentro de `aborted`; (**b**) fazer (a) e prender também o texto exato de `aborted` (`reason instanceof DOMException && reason.name === 'AbortError'`) | **(a)** | Prós de entrar: pega engolir a rejeição (`.catch(() => null)`, `.then(v => v)`, R10 e R11, que a 027 aceita porque o tratador não tem parâmetro e o `.then` só tem um argumento) e deixa a 023 de pé sozinha contra o vazamento do ramo da foto (Q17, Q18, Q19, Q19b), caso a 027 mude; custo de ~0,03 d. Contras: o ramo da foto é da LAB-ING-002, fora do escopo da B-60; os vazamentos de texto já morrem na 027 (nada de novo a proteger contra vazamento); aumenta o acoplamento à forma de `extract()`. **(b)** pega a regra de cancelamento da foto (R12) mas pina um texto que um refator legítimo pode mover (por exemplo para `photoErrorMessage`); por isso fora. R12 vira linha nova do plano só se o `@po` quiser (ver texto proposto) |
| D3 | AC1 (t): exigir exatamente um `fetch(` no componente, dentro de `saveReviewedResults` (mata Q24 também na 023)? | **Sim** | O plano lista a Q24 e o gate a chamou de "limite declarado". Esta checagem é a única por AST que a prende sem simular o que o auxiliar faz. Custo: ~6 linhas. Contra: mover o `fetch` do salvamento para um módulo reprovaria (aceito: o conserto é ajustar o teste na mesma mudança) |
| D4 | Incluir `localSaveFailureMessage`, `pdfExtractionFailure` e `photoErrorMessage` na mesma chamada de `bindingProblems` (o plano manda só os dois outros nomes)? | **Sim** | Zero código novo (só mais três pares na lista); fecha R05, R07 e R09 (o buraco do `declaredNames` no AC6, divergência 4) também na 023. Contra: sobrepõe a 027 |
| D5 | Os textos do Reforço 5: `['409', '!!!', '+++', '—']` (4) ou só `'409'` como o gate recomenda? | **Os quatro** | O gate recomenda só `'409'`, que mata Q28 e **não** mata R23 a R25 (medido). `'!!!'`, `'+++'` e `'—'` custam uma linha cada e fecham a família "exigir tipo de caractere". Se o `@po` preferir o mínimo do gate, R23 a R25 viram residuais declarados |
| D6 | Estimativa | **0,2 d** (o plano diz 0,15 d) | Quatro verificadores novos com 20 amostras e a medição de 25 mutantes; se D2 = fora e D3 = não, 0,15 d basta |
| D7 | Guardar a regra de "sem invisível literal" também como teste na suíte (como a 027 fez no AC24 (b), `erros-nos-componentes.test.ts:1131-1161`)? | **Não** | O comando do AC10 cobre o `@dev` e o `@qa`; um teste novo exigiria uma lista de arquivos (e o gate do `@qa` ainda não existe, a 027 listou o dela) e outra cópia de `INVISIBLE` (guardrail não importa guardrail). Se o `@po` quiser, entra como 15 linhas no mesmo arquivo |

## Texto proposto para o plano

(Reescrito pelo `@po` depois das decisões; a proposta do `@sm`, com marcadores `<D2>`, `<D3>` e `<D4>` e a linha B-83 condicional, fica superada.)

**Quando implementada** (a linha B-67, `docs/plano-conclusao-2026-12.md:126`; 6 colunas e 7 barras, nenhuma barra dentro de célula; o `@qa` preenche `<veredito>` e o `N/N` do `npm test`):

```
| B-67 | **Implementada em 2026-12-07, aguardando CI do PR e merge** (story `REL-FIX-031`, GO 8/10 do `@po`; gate do `@qa` <veredito>). Guardrails da revisão local (`web/tests/unit/guardrails/leitura-local-erros.test.ts`) e o teste de valor `web/tests/unit/local-review-save-message.test.ts`, só teste, `web/src` sem diff: fechadas as pendências low TEST-RF23-01 a 05 do gate da `REL-FIX-023`, que a `REL-FIX-027` (B-65) já havia reduzido. Medido em cópia de `246646c`: Q19, Q23 e Q24 já morriam pela 027; vivos de verdade eram Q12, Q13, Q20, Q21, Q22 e Q28. Reforços por AST: (1) `localSaveFailureMessage`, `LocalSaveResponseError` e `localSaveResponseMessage` com uma só ligação no componente (inclusive parâmetro), importada sem alias de `local-review`; (2) nenhuma `.catch(` em `extract()` (`.catch(() => null)` engolia a falha do PDF e deixava a tela sem saída); (3) botão de extração sem `phase` nem `error` nos atributos e alerta `{error && (…)}`, cada um sob uma só condição, e as duas tags de `laudos/page.tsx` fora de condição; (4) `throw` de `PDF_SCANNED_TOO_MANY_PAGES` depois de `return digitalDraft` e antes de `openLocalOcrSession(`, e `MAX_PDF_BYTES` calculado igual a 10 MB; (5) `error` visível sem letra volta igual (`'409'`, `'!!!'`, `'+++'`, travessão). Cada reforço com autoteste sobre amostra sintética e sobre o fonte real alterado; 29 mutantes mortos no teste sobre o fonte real (Q12, Q13, Q19, Q19b, Q20 a Q23, Q28, R01 a R08, R10, R14 a R19, R21 a R25), R20 (equivalente) aceito; Q24, R09 e R13 ficam com o guardrail da 027; R11 equivalente; R12 (regra de cancelamento da foto, LAB-ING-002) residual declarado na story; testes 1654 → `npm test` 1659/1659, piso de cobertura OK. Fechamento anotado no gate da `REL-FIX-023` | `@sm` `@po` `@dev` `@qa` | B-60; B-65 | 0,2 d | Cada mutação viva listada no gate da `REL-FIX-023` e não morta pelo guardrail da `REL-FIX-027` cai no teste sobre o fonte real; nenhum teste existente afrouxado; contagens só crescem; `lint`, `typecheck` e `test` verdes |
```

**Linha nova: nenhuma.** Não sobra item para a B-83 (que fica livre): a Q24 na forma sem `try/catch` é refatoração legítima, não defeito (D3); a R11 é equivalente; a R12 (regra de cancelamento da foto) é residual de baixo risco, fora do escopo da B-60, e o conserto certo seria mudar código (levar a regra para uma função pura testada por valor), não pinar texto em guardrail (D2). Se o dono quiser a R12 presa, abre-se linha própria depois, por decisão dele.

**Fechamento no gate.** O bloco de fechamento (`closure_rel_fix_031`, escrito pelo `@qa` em `closure_proposals` do gate da `REL-FIX-031` e aplicado pelo orquestrador depois do merge) vai para `docs/qa/gates/REL-FIX-023-leitura-local-do-pdf-texto-fixo-para-erro-desconhecido-e-guardrail-reforcado.yml`, ao lado do `closure_rel_fix_027` (`:479-495`). Fecha o `residual` deixado lá: **TEST-RF23-01** (o resto: `localSaveResponseMessage` e `LocalSaveResponseError`; a parte (4), fetch embrulhado, segue limite declarado, agora com o vazamento preso pela 027), **TEST-RF23-02** (forma estrita, reduzida pela D2 a `.catch(` em `extract()`; o resto já estava na 027), **TEST-RF23-03**, **TEST-RF23-04** e **TEST-RF23-05**, e as vivas Q12, Q13, Q20, Q21, Q22 e Q28 de `qa_proprias.vivas`. Residual que o bloco registra: R12, sem linha no plano. Não fecha COND-RF23-02 (prova em navegador, com a A-09) nem INFO-RF23-02 e INFO-RF23-03 (fora de escopo).

## Validação do `@po`

**Veredito: GO, 8/10** (2026-12-07, Pax). Story só de teste, bem levantada: a tabela "mutante × quem mata hoje" do `@sm` confere por execução, linha a linha, inclusive as três divergências do plano. O `@po` reduziu o escopo onde a proposta passava do critério do item (low, só teste, menor conjunto que mata os vivos de verdade sem amarrar o teste à forma do código): fora a checagem de `fetch(` (D3), a forma estrita do ramo da foto e o `.then(` (D2) e dois dos cinco nomes da D4. Achou três furos nas fontes sintéticas e nos ACs, corrigidos na story (E8, E9 e E10, D8; A1 que reprovaria com a D4 cheia).

### Checklist de 10 pontos (`validate-next-story`, `.claude/rules/story-lifecycle.md`)

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Título claro e objetivo | PASS | Diz o que é (guardrails, só testes) e de onde vem (gate da `REL-FIX-023`) |
| 2 | Descrição completa | PASS | Problema em linguagem simples e no código, com linhas conferidas nesta árvore (`saveProblems` `:145-242`, `declaredNames` `:128-135`, `promiseProblems` `:333-354`, extrator `:105-115`, `local-review.ts:131`) |
| 3 | ACs testáveis | PARCIAL (corrigido pelo `@po`) | Com a D4 cheia, a amostra "certa" A1 reprovaria (não importa `pdfExtractionFailure` nem `photoErrorMessage`); "sobe até o `&&` mais próximo" aprovaria o alerta e o botão embrulhados em outra condição; nenhuma amostra segurava `imported === local`; o T2 prometia amostra para import padrão e namespace que não existe. Corrigidos: D4 parcial, D8 com E9 e E10, E8, T2 reescrito |
| 4 | Escopo (dentro e fora) | PASS | `web/src` intocado; `erros-nos-componentes.test.ts` fora; B-73, B-75, B-76 fora |
| 5 | Dependências | PASS | `REL-FIX-023` e `REL-FIX-027` Done; `e30e002` (merge do PR #91, B-65) é ancestral de `246646c` (conferido por `git merge-base`) |
| 6 | Estimativa | PASS | 0,2 d (D6) |
| 7 | Valor | PASS | Vermelho imediato para quem esconder o botão ou o alerta em erro, tirar o formulário manual da página, mexer no limite de 10 MB, mover a checagem do OCR ou trocar a função de mensagem por homônima |
| 8 | Riscos | PASS | Riscos 1 a 7 certos; o `@po` acrescentou o 8 (indireção por variável local) e ajustou o 1 e o 3 às decisões |
| 9 | Critério de pronto | PASS | `lint`, `typecheck`, `test` com "Piso de cobertura: OK.", contagens 10 → 14 e 6 → 7, 1654 → pelo menos 1659, AC11 por mutante |
| 10 | Alinhamento com o plano | PARCIAL (corrigido) | Divergências 1 a 4 confirmadas; mas a proposta ia além da linha B-67 em pontos redundantes com a 027 ou que amarram forma (`fetch(` único, `.then(`, ramo da foto, cinco nomes). Reduzido; texto do plano reescrito |

Executor `@dev`, gate `@qa`. Sem UI nova, sem segurança nova, sem banco. CodeRabbit: não se aplica (não rodado).

### Conferido por execução

Cópia `git archive HEAD` de `b9acb3d` (`local/b67`; `web/src` igual a `246646c`) fora da árvore, `web/node_modules` por link, Node 22.23.5. Ferramentas e saídas em `/tmp/claude-0/s/414586641564/scratchpad/po-b67/` (`tools/muts.py`, `tools/run.py`, `tools/tsc.py`, `tools/a3.cjs`, `run-base.out`, `run-full.out`, `tsc-muts.out`). Cada mutação aplicada ao fonte da cópia por troca exata de trecho único, fonte restaurado depois de cada uma e conferido por `diff -r` contra a árvore ao fim de cada rodada.

1. **Base:** `leitura-local-erros` 10/10, `erros-nos-componentes` 16/16, `local-review-save-message` 6/6; suíte inteira (`node --test "tests/unit/**/*.test.ts"`) 1654/1654. Confere com o `@sm`.
2. **Os três arquivos, por mutante (Q12, Q13, Q19, Q19b, Q20 a Q24, Q28, R01 a R26 e o controle Q24lim; Q17, Q18 e Q25 não refeitas):** confere linha a linha com as duas tabelas do `@sm`. Q19, Q19b, Q23, Q24, R05, R07, R09 e R13 caem só na 027 (12/16, quatro testes, entre eles `REL-FIX-027 AC8/AC10`, que roda sobre o fonte real); a 023 fica 10/10 em todos eles. Q12, Q13, Q20, Q21, Q28, R01 a R04, R06, R10, R11, R12, R14 a R16, R19 a R25 vivos nos três. Q22, R17 e R18 derrubam só `REL-FIX-023 AC6 (h): mover o formulário manual ou esconder o botão em erro cai (M30)` (o autoteste, por âncora); R08 derruba só `REL-FIX-023 AC8: outras reescritas do salvamento caem` (âncora do M23). R26 morre no teste de espaços existente. **As divergências 1, 2 e 4 do `@sm` se confirmam.**
3. **Suíte inteira** para Q12, Q13, Q20, Q21, Q22, Q28, R01 a R04, R06, R08, R10 a R12, R14 a R19, R21 a R25 e o controle `Q24lim`: 1654/1654 em todos, menos Q22, R08, R17 e R18 (1653/1654, só o autoteste por âncora). Confere.
4. **`tsc --noEmit` e `eslint` nos arquivos mutados** (amostra; base: `tsc` código 0): Q12, Q20, Q21, Q24lim, R01, R08, R10, R11, R12, R15, R17 e R21 passam nos dois (R01 e R08 com um aviso do `eslint`, não erro). **Barrados pelo `tsc`:** R06 (TS2440, o import conflita com a função homônima do módulo), R03 (TS2307, porque o módulo `outro` não existe; com um módulo real passaria) e Q22 (TS18047, `pet` possivelmente nulo dentro de `false && …`; uma condição verdadeira, como na R17, passa). Nada disso muda o que o guardrail tem de pegar, mas qualifica o risco real: R06/R07/E5 já não passam no gate de saída.
5. **Reforço 5 em protótipo** (teste descartável na cópia, apagado depois): fonte real 6/6; Q28 0/6; R23 3/6 (`'!!!'`, `'+++'`, `'—'`); R24 5/6 (`'+++'`); R25 5/6 (`'—'`); R26 6/6 (morre no teste antigo). Confere com o `@sm`: cada texto mata o que o anterior não mata.
6. **`10_485_760`:** o `text` do `NumericLiteral` no TypeScript da árvore vem `"10485760"` (sem `_`); `0x10` vem `"16"`. O cálculo do Reforço 4 por `text` funciona como a story diz.
7. **Caminho condicional (D8), protótipo fora da árvore** (`tools/a3.cjs`, `tools/path.cjs`): no fonte real, uma condicional ancestral no caminho do botão e uma no do alerta, um só `<p>{error}</p>`; A3c 1 e 1; E9 alerta 2; E10 botão 2; as três fontes sem erro de parse.

### Ataque às fontes sintéticas e aos ACs

- **Amostra certa que reprovaria:** A1 com a D4 cheia (cinco pares): `pdfExtractionFailure` e `photoErrorMessage` sem ligação em A1 dariam `(n)`. Resolvido pela D4 parcial e pelo AC1, que agora diz com quais pares o autoteste chama `bindingProblems`.
- **Amostra errada que um verificador razoável aprovaria:** (1) alerta ou botão dentro de um segundo bloco condicional, que "o `&&` mais próximo" não vê (E9, E10; D8); (2) `localSaveFailureMessage as localSaveResponseMessage` do módulo certo, que um verificador que conferisse só módulo e contagem aprovaria (E8).
- **AC que reprovaria refatoração legítima:** o `(t)` da D3 (mover o `fetch` para um auxiliar ou para `lab-submission`), o `(o)` da forma 2b (mover a regra de cancelamento) e o `(j)` (levar a detecção de cancelamento para uma função `isAbort(reason)`). Os três saíram (D2, D3). O `.then(` da forma (a) reprovaria código equivalente (R11): saiu.
- **AC que não dava para testar como escrito:** o T2 pedia amostra para cada ligação, mas import padrão e namespace não têm forma que só eles peguem (a duplicata é erro do `tsc`; o alias sozinho já dá zero ligações). Reescrito.
- **Aceito como está:** (k) sobre todos os atributos do botão (um `aria-busy={phase === 'extracting'}` futuro reprovaria; o botão só aparece em `idle` e `error`, então não há motivo legítimo hoje, e a mensagem diz o conserto); (l) e (m) amarrados aos nomes `error`, `LaudoUploader` e `ManualExamForm` (risco 2).

### Não conferido pelo `@po`

- A implementação dos verificadores: só os protótipos acima (caminho condicional, cálculo de `MAX_PDF_BYTES`, Reforço 5). `bindingProblems`, `extractCatchProblems` e `orderAndSizeProblems` não foram prototipados pelo `@po`; os mutantes que eles devem matar foram medidos vivos hoje, não mortos por um verificador.
- `tsc` e `eslint` nos demais mutantes (só a amostra do item 4); o `npm run lint` da raiz não foi rodado por mutante (só `eslint` nos arquivos mutados).
- `npm test` da raiz e "Piso de cobertura: OK." na base (só `node --test` dentro de `web/`).
- R02, R04, R05, R07, R09, R13, R14, R16, R18, R19, R20, R22 com `tsc`/`eslint`.
- Q17, Q18 e Q25 (o `@sm` as dá mortas pela 027 e o `closure_rel_fix_027` do gate diz o mesmo; não refeitas).
- CI, navegador, outras plataformas além de Linux e Node 22.23.5.

## Decisões do `@po`

| # | Decisão | Motivo |
|---|---|---|
| D1 | **Sim.** Escopo medido aceito; Q19, Q23 e Q24 registradas como "já mortas pela 027" | Confirmado por execução (item 2). O plano dava os três como vivos; a 027 os mata no teste sobre o fonte real |
| D2 | **Forma reduzida: só `.catch(` proibida em `extract()`** (tag `(i)`, função `extractCatchProblems`). Fora: `.then(`, a restrição de `reason` no ramo da foto (`(j)`) e o texto de `aborted` (`(o)`, forma 2b) | `.catch(() => null)` (R10) é o único vivo de verdade aqui: engole a falha do PDF e deixa a tela sem rascunho, sem alerta e sem botão, com suíte, `tsc` e `eslint` verdes; custa ~5 linhas. `.then(` de um argumento propaga a rejeição (R11 é equivalente) e com dois a 027 já reprova. Todo vazamento do ramo da foto (Q17, Q18, R13) já morre na 027, o ramo é da LAB-ING-002 e `(j)` reprovaria uma refatoração legítima da detecção de cancelamento; R12 fica residual declarado |
| D3 | **Não.** Sem checagem de um só `fetch(` | A Q24 que vaza (auxiliar com `try/catch` e `String(cause)`) já morre na 027; a forma sem `try/catch` (controle `Q24lim`, medido vivo em tudo) não vaza nada e é refatoração legítima, que o próprio risco 1 do `@sm` citava. Defesa em profundidade que só reprovaria código certo não paga o custo |
| D4 | **Parcial: só `localSaveFailureMessage`** entra junto de `LocalSaveResponseError` e `localSaveResponseMessage` (três pares). `pdfExtractionFailure` e `photoErrorMessage` ficam fora | Os três são a lista que `saveProblems` já confere em `:238` e A1 já importa os três: custo zero e o AC8 fica coerente. Os outros dois são do `extract()` (AC6) e da foto (LAB-ING-002), presos pela 027 (R09 morre lá); misturá-los em `saveProblems` fazia A1 reprovar. O furo de parâmetro do `declaredNames` no AC6 (divergência 4) fica coberto pela 027 e registrado aqui |
| D5 | **Sim, os quatro textos** `'409'`, `'!!!'`, `'+++'`, `'—'` | Teste de valor, não amarra forma; cada texto mata uma variante que o anterior deixa viva (item 5). O travessão é visível e já aparece em outros testes de unidade |
| D6 | **0,2 d** | Quatro verificadores (com a regra de caminho da D8) e um teste de valor, 33 amostras e 29 mutantes medidos; a redução das D2 e D3 compensa a D8 |
| D7 | **Não** | O comando do AC10 basta para três arquivos; um teste novo traria outra cópia de `INVISIBLE` (guardrail não importa guardrail) |
| D8 (`@po`) | **(k) e (l) contam as condicionais ancestrais até o `return`: exatamente uma**; amostras E9 e E10 | "O `&&` mais próximo" deixa passar o alerta ou o botão escondidos por um segundo bloco `phase !== 'error' && (…)`, a mesma brecha da Q21 e da Q20 por outro caminho. Conferido por protótipo: fonte real e A3c passam, E9 e E10 reprovam |
| D9 (`@po`) | **E8 no Reforço 1 e T2 reescrito** | Sem E8 nada segura `imported === local`; a promessa do T2 sobre import padrão e namespace não era testável |
| D10 (`@po`) | **Sem linha B-83** | Nada sobra que valha linha: Q24 sem `try/catch` não é defeito, R11 é equivalente e R12 é residual de baixo risco fora da B-60 (ver "Texto proposto para o plano") |

**Arquivos que o `@dev` toca:** `web/tests/unit/guardrails/leitura-local-erros.test.ts` (10 → pelo menos 14 testes, só linhas `+`) e `web/tests/unit/local-review-save-message.test.ts` (6 → 7 testes, só linhas `+`), mais esta story (caixas, File List, Dev Agent Record). Suíte inteira 1654 → pelo menos 1659.

## File List (prevista)

- `docs/stories/REL-FIX-031.guardrails-da-revisao-local-reforcos-do-gate-da-rel-fix-023-so-testes.md` (esta story)
- `web/tests/unit/guardrails/leitura-local-erros.test.ts` (verificadores novos e testes novos; só linhas `+`)
- `web/tests/unit/local-review-save-message.test.ts` (um teste novo no fim; só linhas `+`)
- No fim do ciclo, pelo `@qa` e pelo orquestrador (não pelo `@dev`): `docs/qa/gates/REL-FIX-031-*.yml`, anotação de fechamento no gate da `REL-FIX-023` e `docs/plano-conclusao-2026-12.md`.

## File List

Do `@dev` (diff de `e7a137c` até a cabeça de `local/b67`; `web/src`, `supabase/`, `.aiox-core/` e `erros-nos-componentes.test.ts` sem diff):

- `web/tests/unit/guardrails/leitura-local-erros.test.ts` (modificado: verificadores novos, quatro linhas de ligação nos verificadores existentes e quatro testes novos; só linhas `+`)
- `web/tests/unit/local-review-save-message.test.ts` (modificado: um teste novo no fim; só linhas `+`)
- `docs/stories/REL-FIX-031.guardrails-da-revisao-local-reforcos-do-gate-da-rel-fix-023-so-testes.md` (esta story: Status, caixas, File List, Dev Agent Record, Change Log e o `N/N` do texto do plano)

Iteração 2 (`cd6a0ad..HEAD`): só `web/tests/unit/guardrails/leitura-local-erros.test.ts` (modificado: `extractStateProblems`, acréscimos do `(k)` e do `(l)`, `withRetryClick`, testes `REL-FIX-031 AC14` e `AC15`, amostras do AC17; linhas `-` só nas do AC16 e do AC17) e esta story. `local-review-save-message.test.ts`, `web/src` e `erros-nos-componentes.test.ts` sem diff.

## Dev Agent Record

**Agente:** `@dev` (Dex), modo YOLO. **Data:** 2026-12-07. Node 22.23.5, TypeScript 5.9.3. Branch local `local/b67` sobre `e7a137c` (`main` em `246646c`), sem push.

### Commits

| Hash | Título |
|---|---|
| `f93fd62` | `test(guardrails): autotestes dos reforços da revisão local, vermelho do TDD [B-67]` (verificadores vazios: os quatro autotestes novos vermelhos, 17/21 nos dois arquivos) |
| `f88a2f6` | `test(guardrails): verificadores por AST dos reforços da revisão local [B-67]` (verde) |
| `407dd70` | `test(guardrails): âncoras pela AST onde R11, R12 e R20 mudam o fonte [B-67]` |
| `42973cd` | `test(guardrails): amostras do @dev contra mutantes vivos do verificador [B-67]` |
| este | `docs(story): REL-FIX-031 implementada, aguardando gate do @qa [B-67]` |

### O que entrou

- `bindingProblems(file, source, expected)` (tag `(n)`) com `SAVE_BINDINGS` (exatamente os três pares da D4), chamada no fim de `saveProblems`. Varre import nomeado (nome local), import padrão, de namespace, função, classe (declaração e expressão), variável (inclusive desestruturada e a do `catch`) e parâmetro.
- `extractCatchProblems(source)` (tag `(i)`; `(0)` se não há uma só `extract()`), chamada no fim de `extractProblems`. Só `.catch(` (D2): nenhuma regra sobre `.then(`, `reason` da foto ou `aborted`.
- `promiseGuardProblems(component, page)` (tags `(k)`, `(l)`, `(m)`), chamada no fim de `promiseProblems`, com `conditionsUpToReturn` (D8: `&&`, `||`, `??` e `?:` ancestrais até o `return`, exatamente uma).
- `orderAndSizeProblems(file, source)` (tags `(d)`, `(e)`), chamada no fim de `extractorProblems`; `bytesValue` calcula `MAX_PDF_BYTES` pela AST (literal numérico, parênteses e `*`, sem `eval`).
- Teste de valor `REL-FIX-031 AC5 (TEST-RF23-05)` em `local-review-save-message.test.ts`, com os quatro textos da D5; o travessão entra por escape (`\u2014`), gravado por script.
- Mensagens: `(tag) arquivo:linha: achado; conserto: ...`, trecho do código com no máximo 90 caracteres; cada autoteste confere a forma, o caminho (`COMPONENT`, `EXTRACTOR` ou `LAUDOS_PAGE`), no máximo 300 caracteres e nenhuma linha de 120 ou mais caracteres do fonte dentro da mensagem (AC7).

### Decisões do `@dev`

- [AUTO-DECISION] Âncoras do `mutate()` que R11, R12 e R20 destroem → nesses três pontos a variante troca o texto do nó achado pela AST (operando do `await` do extrator do PDF, inicializador de `aborted`, inicializador de `MAX_PDF_BYTES`), e o teste confere que, sobre o fonte de hoje, o resultado é igual ao `mutate()` com o trecho da story (reason: com a âncora literal, R11, R12 e R20 aplicadas ao fonte derrubavam o autoteste novo por âncora, e o AC11 pede R20 verde e R11 e R12 verdes na suíte inteira; medido antes e depois). Commit próprio (`407dd70`).
- [AUTO-DECISION] Mutantes do verificador vivos → amostras do `@dev` acrescentadas, sem mudar as da story: E11 a E15 no AC3 e E6 no AC4 (reason: sem elas sobreviviam a falha fechada sem `<button>`, sem a tag na página e sem `return digitalDraft`, e a remoção, uma por vez, de cada um dos três tipos de nó do `(m)`). Commit próprio (`42973cd`).
- [AUTO-DECISION] Problema sem nó (nada achado) → linha `1` na mensagem (reason: o formato pede `arquivo:linha`; não há nó para apontar).
- [AUTO-DECISION] `N/N` do texto proposto para o plano preenchido com `1659/1659` (reason: instrução do orquestrador; o `<veredito>` fica com o `@qa`).
- Os autotestes do AC2 e do AC4 também afirmam que o verificador aceita R11, R12 e R20 sobre o fonte real (prova, dentro da suíte, de que as regras não amarram além da D2 e do AC4).

### Contagens (AC8)

- `leitura-local-erros.test.ts`: `^test(` 10 → 14; `assert.` 12 → 32.
- `local-review-save-message.test.ts`: `^test(` 6 → 7; `assert.` 31 → 34.
- `git diff -U0 e7a137c HEAD -- web/tests`: 0 linhas `-`; nenhum `skip`, `todo` nem `only`.
- AC10: nos três arquivos, 0 caractere invisível da lista, 0 CR, 0 tabulação, 0 espaço no fim de linha (conferido por `python3 -I`); nenhum travessão literal acrescentado (os que existem já estavam na base).

### Gate de saída (raiz do worktree, código de saída)

`npm run lint` 0; `npm run typecheck` 0; `npm test` 0 (**1659/1659**, 0 falhas, 0 puladas, "Piso de cobertura: OK."; `guardrails-sem-import` e `erros-nos-componentes` verdes sem edição); `npm run check:migrations` 0 (45 arquivos ativos). `git status --porcelain` limpo. `npm run check:predeploy`: não rodado.

### AC11: mutantes do fonte

Cópia `git archive HEAD` fora da árvore (`web/node_modules` por link), troca exata de trecho único (o texto da tabela "Mutantes"), um por vez, fonte restaurado e conferido por `diff -r` contra a árvore ao fim. Base antes (`e7a137c`): 023 10/10, 027 16/16, `local-review-save-message` 6/6, suíte inteira 1654/1654. Base depois (cabeça): 14/14, 16/16, 7/7, suíte inteira 1659/1659.

| Mutante | 023 | 027 | msg | Teste sobre o fonte real que falha |
|---|---|---|---|---|
| Q12, Q13, R19, R21, R22 | 12/14 | 16/16 | 7/7 | `REL-FIX-023 AC5: o extrator lança só PdfExtractionError…` (e o autoteste AC4) |
| Q19, Q19b | 12/14 | 12/16 | 7/7 | `REL-FIX-023 AC6: extract() usa pdfExtractionFailure…` (e AC2; a 027 também) |
| R10 | 12/14 | 16/16 | 7/7 | `REL-FIX-023 AC6: extract() usa pdfExtractionFailure…` (e AC2) |
| Q20, Q21, R14, R15, R16 | 12/14 | 16/16 | 7/7 | `REL-FIX-023 AC6 (h): o botão de tentar de novo aparece em erro…` (e AC3) |
| Q22, R17, R18 | 11/14 | 16/16 | 7/7 | `REL-FIX-023 AC6 (h): o botão de tentar de novo aparece em erro…` (e AC3 e o autoteste M30 por âncora) |
| R01, R02, R03, R04, R06 | 12/14 | 16/16 | 7/7 | `REL-FIX-023 AC8: salvar valores conferidos…` (e AC1) |
| Q23, R05, R07 | 12/14 | 12/16 | 7/7 | `REL-FIX-023 AC8: salvar valores conferidos…` (e AC1; a 027 também) |
| R08 | 11/14 | 16/16 | 7/7 | `REL-FIX-023 AC8: salvar valores conferidos…` (e AC1 e o autoteste M23 por âncora) |
| Q28, R23, R24, R25 | 14/14 | 16/16 | 6/7 | `REL-FIX-031 AC5 (TEST-RF23-05)…` |
| R26 | 14/14 | 16/16 | 6/7 | `REL-FIX-023 AC7 (D4)…` (o teste antigo de espaços) |
| R20 | 14/14 | 16/16 | 7/7 | nenhum (verde; suíte inteira 1659/1659) |
| R11, R12 | 14/14 | 16/16 | 7/7 | nenhum (verdes; suíte inteira 1659/1659 cada) |
| Q24, R09 | 14/14 | 12/16 | 7/7 | só a 027 (D3, D4) |
| R13 | 13/14 | 12/16 | 7/7 | só a 027; na 023 cai só o autoteste AC2, pela conferência "igual ao `mutate()` da story" do R12 (o trecho de `aborted` existe dentro da forma da R13), não o teste sobre o fonte real |

Resultado: as 25 mortes previstas em `leitura-local-erros` e as 4 em `local-review-save-message` confirmadas, cada uma num teste sobre o fonte real (AC1 a AC4) ou no teste de valor (AC5).

### Mutantes do verificador (cada regra nova removida ou afrouxada, uma por vez, na cópia)

Todos derrubam o autoteste do AC correspondente (13/14 ou menos), menos um equivalente:

| Grupo | Mutantes | Amostra que segura |
|---|---|---|
| `bindingProblems` | sempre `[]` (T1); sem `Parameter` (T2); sem `import type` (T2); sem `imported === local` (T2); sem módulo; aceita mais de uma ligação; sem variável; sem classe; sem função; zero ligações passa (T3); só dois pares | E1; E4; E6; E8; E1; E2; E2; E3; E5; E7; E4 |
| `extractCatchProblems` | sempre `[]` (T1); `extract()` não achada passa (T3); proíbe também `.then(` | E1; E3; OK1 |
| `(k)` | sem olhar atributos; só `phase`; condição mais próxima em vez da contagem (T7); botão não achado passa (T3) | E1; E2; E10; E11 (dev) |
| `(l)` | zero lugares passa (T3); condição mais próxima (T7); sem conferir `error` à esquerda | E5 (cai por exceção, `shown[0]` indefinido); E9; E4 |
| `(m)` | sem `JsxExpression`; sem `?:`; sem `&&`/binária; sem nada; tag ausente passa (T3) | E14 (dev); E12 (dev); E13 (dev); E6; E15 (dev) |
| `(d)` | comparação invertida (T4); sem a ordem; só "return antes do throw"; só "throw antes do OCR"; âncora ausente passa (T3) | A4 e o fonte real; E1; E2; E1; E6 (dev) |
| `(e)` | aceita identificador (T5); sem comparar o valor; declaração ausente passa (T3); `getText()` no lugar de `text` (o `_` deixa de ser aceito); `+` no lugar de `*` | E4; E3; E5 (cai por exceção); OK2; A4 e o fonte real |
| ligações | cada uma das quatro chamadas novas removida | R01; R10; E1; Q12 |
| mensagens | trecho sem limite de 90; sem `arquivo:linha` | Q19 (320 caracteres); todas |

**Equivalente:** `getStart()` trocado por `getFullStart()` no `(d)` (T4) segue verde: os três nós estão em instruções ou expressões distintas, sem sobreposição, e o início com a trivia de um vem depois do fim do anterior, então a ordem não muda. Sem reforço.

**T6 (Reforço 5), medido:** sem `'+++'`, R24 volta a viver; sem o travessão, R25 volta a viver; sem `'!!!'`, nada volta (R23 segue morta pelo `'+++'` e pelo travessão); sem o `'409'` da lista, Q28 segue morta pelas duas asserções seguintes, que também usam `'409'`. O `'!!!'` é redundante para estes mutantes, mas é da D5 e fica.

### Não conferido

- `npm run lint` e `npm run typecheck` com cada mutante aplicado (só os testes); `npm run check:predeploy`.
- CI do PR, navegador, outras plataformas além de Linux e Node 22.23.5.
- Q17, Q18 e Q25 (fora do AC11; não refeitas).
- CodeRabbit: não rodado (sem CLI neste ambiente).
- Os autotestes por âncora literal existentes (M23, M30) continuam caindo por âncora em R08, Q22, R17 e R18, como antes; não mexidos (nenhum teste existente editado).

### Iteração 2 (`@dev`, 2026-12-07)

**Commits:** `75c59bb` `test(guardrails): iteração 2, autotestes AC14, AC15 e amostras do AC17, vermelho do TDD [B-67]` (13/16: AC3 pela E18, AC14 e AC15 vermelhos com `extractStateProblems` vazia e sem as checagens novas); `ae484c8` `test(guardrails): iteração 2 dos reforços da revisão local [B-67]` (verde, com o conserto do AC16); e o commit desta story.

**O que entrou:** `extractStateProblems` (`(0)`, `(p)`, `(q)`), ligada no fim de `extractProblems`; no `(k)`, um só `onClick` com uma só chamada a `extract`; no `(l)`, `role="alert"` literal entre o `<p>{error}</p>` e a condição, e a mensagem com o operador achado (`conditionOperator`) e o esperado `error && (`; `sameAsStory` recebe o nó e o texto original, só compara quando os dois batem e usa `assert.ok` com mensagem curta; `withPdfCall` afirma o `await`. Testes novos `REL-FIX-031 AC14 (TEST-RF31-02)` e `REL-FIX-031 AC15 (TEST-RF31-03)`; E9 (AC1), E16, E17, E18 (AC3) e OK3 (AC4) acrescentadas.

**Linhas `-` em `git diff -U0 cd6a0ad..HEAD -- web/tests` (todas do AC16 e do AC17):** a mensagem do `(l)` ("condição do alerta é …, esperada error"); a assinatura e o corpo de `sameAsStory` (duas linhas); a chamada a `sameAsStory` em `withPdfCall`, em `withAborted` e em `withMaxPdfBytes`.

**Decisões e desvios:**
- [AUTO-DECISION] S08 aplicado pela AST (`withRetryClick`, no mesmo molde do AC16, com conferência igual ao `mutate()` da story sobre o fonte de hoje) → (reason: com a âncora literal, OK4 aplicado ao fonte derrubava o autoteste AC15 por âncora, e o AC18 pede OK4 verde na suíte inteira).
- [AUTO-DECISION] Amostras do `@dev` E4 e E5 (AC14) e E21 (AC15) → (reason: sem elas sobreviviam os mutantes do verificador "(q) aceita mais de um `setError(message)`", "(p) sem `try` passa" e "role com qualquer valor").
- **AC18 não cumprido como escrito no S01.** O S01 (troca de ordem no ramo do PDF) passa em todos os verificadores (o teste `REL-FIX-023 AC6` sobre o fonte real e o AC14 ficam verdes; a OK1 do AC14 é essa forma), mas a suíte inteira fica **1660/1661**: cai o autoteste antigo `REL-FIX-023 AC6: reescritas do ramo do PDF em extract() caem (M11, M12, M25 e variantes)`, só por âncora (`PDF_BRANCH` contém a ordem de hoje). É anterior a `f93fd62` e a regra da iteração proíbe editá-lo; o gate da iteração 1 já registrava o mesmo (S01 equivalente, "só o autoteste por âncora PDF_BRANCH cai"). Não adaptado; fica para decisão do `@po`.

**Contagens:** `leitura-local-erros.test.ts` `^test(` 14 → 16, `assert.` 32 → 41; `local-review-save-message.test.ts` 7, sem diff. AC10: 0 invisível, CR, tabulação ou espaço no fim de linha (`python3 -I`).

**Gate de saída (raiz):** `lint` 0, `typecheck` 0, `npm test` 0 (**1661/1661**, +2 sobre 1659, "Piso de cobertura: OK.", `src/lib/**` 94.62% e `src/app/api/**` 93.92% em linhas), `check:migrations` 0; `git status --porcelain` limpo.

**AC18 em cópia `git archive` (um mutante por vez, fonte restaurado e conferido por `diff -r`).** Base: 16/16, 16/16, 7/7; suíte 1661/1661.

| Mutante | 023 | 027 | Teste sobre o fonte real que falha (e autoteste) |
|---|---|---|---|
| S02 | 13/16 | 16/16 | `REL-FIX-023 AC6: extract() usa pdfExtractionFailure…` (`(p)`; AC14; AC2 pelas aceitações de R11/R12) |
| S02b | 13/16 | 15/16 | `REL-FIX-023 AC6: extract()…` (`(p)`; AC14; AC2) |
| S16 | 12/16 | 16/16 | `REL-FIX-023 AC6: extract()…` (`(q)`; AC14; AC2; e o antigo por âncora `PDF_BRANCH`) |
| S07 | 14/16 | 16/16 | `REL-FIX-023 AC6 (h)…` (`(l)`; AC15) |
| S08 | 15/16 | 16/16 | `REL-FIX-023 AC6 (h)…` (`(k)`; o AC15 afirma a tag sobre a variante e fica verde) |
| S03b | 15/16 | 16/16 | só o AC2, com "a chamada do PDF não está sob await em extract(); ajuste este autoteste" |
| S23, S24, R11, R12, R20, OK4 | 16/16 | 16/16 | nenhum; suíte inteira 1661/1661 cada |
| S01 | 15/16 | 16/16 | nenhum sobre o fonte real; suíte 1660/1661 (âncora do teste antigo, ver desvio) |
| R13 | 16/16 | 12/16 | só a 027 |

Os 29 do AC11 seguem mortos com o mesmo teste sobre o fonte real da tabela da iteração 1 (023 a 13/16 ou 14/16; Q28 e R23 a R25 em `local-review-save-message` 6/7); R26 segue morto no teste antigo; Q24 e R09 só na 027.

**Saída TAP de `leitura-local-erros` (linhas):** antes (`cd6a0ad`): base 94, S23 **785**, S03b 111; depois: base 106, S23 106 (verde), S03b 123.

**Mutantes do verificador (iteração 2), todos mortos salvo os marcados:**

| Mutante | Resultado |
|---|---|
| V02 do `@qa` (sem expressão de função nomeada) | AC1 cai (E9) |
| V05 do `@qa` (sem `\|\|` no caminho) | AC3 cai (E17) |
| V06 do `@qa` (sem `?:` no caminho) | AC3 cai (E16) |
| V09 do `@qa` (sem parênteses no `(e)`) | AC4 cai (OK3) |
| V13 do `@qa` (`replaceNode` com `getFullStart()`) | AC2, AC4 e AC15 caem ("variante difere do mutate() da story") |
| `extractStateProblems` sempre `[]` | AC14 cai (E1) |
| `extract()` não achada passa no `(p)`/`(q)` | AC14 cai (E3) |
| `(p)` aceita `setError(null)` em qualquer lugar de `extract()` | AC14 cai (S02b) |
| `(p)` sem `try` passa | AC14 cai (E5 do `@dev`) |
| `(q)` sem exigir instrução direta | AC14 cai (E2) |
| `(q)` aceita mais de um `setError(message)` | AC14 cai (E4 do `@dev`) |
| `(k)` sem a checagem do `onClick` / `onClick` sem exigir `extract` | AC15 cai (E19) |
| `(l)` sem a checagem do `role` / `role` com qualquer valor | AC15 cai (E20 / E21 do `@dev`) |
| mensagem do `(l)` de volta a "esperada error" | AC3 cai (E18) |
| `sameAsStory` sem comparar | **vivo, equivalente**: a comparação só confere o próprio autoteste; o V13 prova que ela está ativa |
| `withPdfCall` sem a asserção do `await` | **vivo sobre o fonte de hoje**; com S03b o AC2 cai do mesmo jeito (123 linhas), só que com mensagem menos clara: a asserção é de diagnóstico |

Os 43 mutantes do verificador da iteração 1 foram refeitos: mesmos resultados (o único vivo segue `getFullStart()` no `(d)`, equivalente).

**Não conferido:** `lint`/`typecheck` por mutante; `check:predeploy`; CI, rebase sobre o `main` (COND-RF31-02), navegador; CodeRabbit.

## Change Log

| Data | Versão | Mudança | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Story criada (Draft) para a B-67, com a medição de 39 mutantes (13 do gate e 26 novos) em cópia de `246646c`, as cinco sobras em AC, amostras sintéticas, decisões D1 a D7 e texto proposto para o plano | `@sm` |
| 2026-12-07 | 0.2 | Validada pelo `@po` (GO 8/10, Draft → Ready): tabela de mutantes conferida por execução (mais Q19b e o controle Q24lim); D1 a D10 decididas (D2 reduzida a `.catch(` em `extract()`, D3 não, D4 parcial, D8 caminho condicional com E9 e E10, E8 no Reforço 1); ACs 1, 2, 3, 8 e 11, mutantes, T2, T3, T7, tarefas, riscos 1, 3 e 8 e texto do plano reescritos; sem B-83 | `@po` |
| 2026-12-07 | 0.3 | Implementada pelo `@dev` (Ready → Ready for Review): `bindingProblems`, `extractCatchProblems`, (k), (l) e (m) com o caminho da D8, `orderAndSizeProblems` e o teste de valor da D5; 29 mutantes do fonte mortos no teste sobre o fonte real, R11, R12 e R20 verdes na suíte inteira; amostras do `@dev` E11 a E15 e E6 contra mutantes vivos do verificador; gate de saída verde, `npm test` 1659/1659 | `@dev` |
| 2026-12-07 | 0.4 | Decisão do `@po` sobre o gate CONCERNS: iteração 2 com AC14 a AC19 (TEST-RF31-01 a 04 e DOC-RF31-01; S02, S23, S24 e R13 conferidos em cópia; protótipo das checagens novas); B-86 não usada; colunas da B-67 conferidas; Status Ready | `@po` |
| 2026-12-07 | 0.5 | Iteração 2 implementada pelo `@dev` (Ready → Ready for Review): AC14 a AC17 (`extractStateProblems`, `onClick` e `role` no `(k)` e no `(l)`, mensagem do `(l)`, `sameAsStory` restrita ao nó, `await` em `withPdfCall`, amostras E9, E16, E17, E18 e OK3 mais E4, E5 e E21 do `@dev`); `npm test` 1661/1661; S01 registrado como não cumprido no AC18 (âncora de teste antigo) | `@dev` |
| 2026-12-07 | 0.6 | Decisão do `@po` sobre a reabertura do gate: TEST-RF31-05 e 06 adiados para a B-86 (texto final da linha); nota do `@qa` ao AC18 sobre o S01 aceita; `b_67_implementada` e `residual` do `closure_rel_fix_031` ajustados para apontar para a B-86; Status Ready for Review | `@po` |
| 2026-12-07 | 1.0 | PR #96 mesclado (`76cab24`); CI do PR: run `47921456977` (`pull_request`, cabeça `02a7259`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1691 testes, `src/lib/**` 94.67%, 94.11% e 94.78% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47922931229` (`push`, `76cab24`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 1691 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed*. Plano atualizado (B-67 Concluída; linha nova B-86); anotação de fechamento no gate da REL-FIX-023. Status: Done | orquestrador (@devops) |

## QA Results

**Gate do `@qa` (Quinn, 2026-12-07): CONCERNS, não bloqueante para o merge.** Arquivo: `docs/qa/gates/REL-FIX-031-guardrails-da-revisao-local-reforcos-do-gate-da-rel-fix-023-so-testes.yml`. Base `e7a137c`, cabeça `2aa17b1`. Evidências fora da árvore em `/tmp/claude-0/s/414586641564/scratchpad/qa-b67/` (cópias `git archive`, `web/node_modules` por link; a árvore nunca foi mutada).

**A story está cumprida (AC1 a AC13).**

- **Escopo:** `git diff e7a137c..HEAD` só com os dois testes e a story; `web/src`, `.github/`, `supabase/`, `.aiox-core/`, `package.json` e `erros-nos-componentes.test.ts` sem diff. Testes só com linhas `+` (589 e 10); `test(` 10 → 14 e 6 → 7; `assert.` 12 → 32 e 31 → 34; nenhum `skip`, `todo` ou `only`. Zero invisível, controle, CR ou tab nos três arquivos (`python3 -I`).
- **Vermelho e verde:** em `f93fd62`, 17/21 (os quatro autotestes novos falham); na cabeça, 14/14 e 7/7; `guardrails-sem-import` 3/3 e `erros-nos-componentes` 16/16 sem edição.
- **Mutantes da story (36, um por vez, em cópia):** tabela do Dev Agent Record confirmada linha a linha. As 25 mortes do AC11 em `leitura-local-erros` caem num teste sobre o fonte real e as 4 do AC5 no teste de valor; Q22, R17 e R18 derrubam o `AC6 (h)` sobre o fonte real; R26 segue morto no teste antigo; R20, R11 e R12 ficam verdes na suíte inteira (1659/1659 cada); Q24, R09 e R13 caem na 027.
- **Gate local (raiz):** `lint` 0, `typecheck` 0, `npm test` **1659/1659** (1654 + 5) com "Piso de cobertura: OK." (`src/lib/**` 94.62%, `src/app/api/**` 93.92% em linhas), `check:migrations` PASS.

**Desvios do `@dev`:** (a) âncoras pela AST em R11, R12 e R20: aceito; sobre o fonte de hoje a variante é igual ao `mutate()` da story (a conferência roda e está viva), mas `sameAsStory` compara por substring e reprova refatoração legítima que contém o trecho (TEST-RF31-01). (b) E11 a E15 e E6: aceitas; só acréscimo, cada uma segura um mutante do verificador. (c) `1659/1659`: confirmado.

**Achados (nenhum bloqueante):**

- **TEST-RF31-02 (medium):** sem o `setError(null)` do início de `extract()`, uma nova leitura que dá certo deixa o aviso da falha anterior acima da revisão; suíte, `lint` e `typecheck` verdes. Fora do escopo decidido para a B-67; linha nova proposta.
- **TEST-RF31-01 (low):** `sameAsStory` derruba os autotestes AC2 e AC4 em R13 e em refatorações legítimas (S23, S24) com "variante difere" e despeja o arquivo no relatório.
- **TEST-RF31-03 (low):** vivos o botão de extração com `onClick` que não chama `extract()`, o alerta sem `role="alert"` e o cancelamento do PDF sem aviso.
- **TEST-RF31-04 (low):** mutantes do verificador vivos sem amostra (ternário e OU lógico no caminho da D8, parênteses em `MAX_PDF_BYTES`, expressão de função nomeada).
- **DOC-RF31-01 (low):** mensagem do `(l)` com ternário: "condição do alerta é error, esperada error".
- INFO-RF31-01 e 02: formas equivalentes reprovadas dentro dos riscos 1 e 2; import padrão e de namespace sem amostra (D9).

**Mutantes do `@qa`:** fonte, 25 próprios: 13 mortos pela suíte, 3 só pelo `lint`/`typecheck`, 5 equivalentes, 4 vivos. Verificador: 22 do `@dev` refeitos (T1 a T7; 21 mortos, 2 deles por exceção, aceitável; 1 equivalente confirmado, `getFullStart()` no `(d)`), T6 confirmado (sem `'+++'` R24 vive, sem o travessão R25 vive, sem `'!!!'` nada volta), 18 próprios (7 mortos, 6 equivalentes ou redundantes, 5 vivos).

**Condições:** COND-RF31-01 (CI do PR verde na cabeça mesclada) e COND-RF31-02 (rebase sobre o `main` `dfdd7ca` ou posterior e gate local refeito antes do PR). **Não executado:** CI, rebase, E2E e navegador, `check:predeploy`, build, 21 mutantes do verificador do `@dev`, Q17, Q18 e Q25, CodeRabbit (ver `not_executed` no gate).

### Iteração 2 (`@qa`, Quinn, 2026-12-07)

**Gate: CONCERNS, não bloqueante para o merge.** O arquivo é o mesmo, `docs/qa/gates/REL-FIX-031-guardrails-da-revisao-local-reforcos-do-gate-da-rel-fix-023-so-testes.yml`, com a iteração 1 preservada e o bloco `iteracao_2` acrescentado. Cabeça `2715af9`, base da iteração `cd6a0ad`. Evidências em `/tmp/claude-0/s/414586641564/scratchpad/qa-b67/it2/`, cópias `git archive`; a árvore nunca foi mutada.

**Escopo.** `git diff cd6a0ad..HEAD` tem só `leitura-local-erros.test.ts` e esta story. As 6 linhas removidas são exatamente as do AC16 e do AC17: a mensagem do `(l)`, as duas linhas de `sameAsStory` e as três chamadas dela. `web/src` e os outros testes estão sem diff, e `guardrails-sem-import` e `erros-nos-componentes` seguem verdes. `test(` passa de 14 para 16 e `assert.` de 32 para 41. Nenhum caractere invisível.

**Vermelho e verde.** Em `75c59bb`, 13/16, com AC3 (E18), AC14 e AC15 falhando. Na cabeça, 16/16 e suíte inteira 1661/1661.

**Achados da iteração 1, todos fechados com prova em cópia:**

| Achado | Prova |
|---|---|
| TEST-RF31-02 | S02 e S02b caem no `REL-FIX-023 AC6` sobre o fonte real, com `(p)` |
| TEST-RF31-03 | S16 cai pelo `(q)` no `AC6` sobre o fonte real; S07 e S08 caem no `AC6 (h)` sobre o fonte real |
| TEST-RF31-04 | V02, V05, V06 e V09 morrem |
| DOC-RF31-01 | A mensagem passa a dizer o operador e o esperado `error && (` |
| TEST-RF31-01 | Com S23 e S24, a 023 fica 16/16. S23, S24, R11, R12, R20 e OK4 dão suíte inteira 1661/1661. R13 cai só na 027. Com S23, a saída TAP tem 111 linhas (antes, 785); com S03b, 128 linhas e a mensagem curta. O V13 mostra que a conferência segue viva. |

Os 29 do AC11 seguem mortos num teste sobre o fonte real ou no teste de valor.

**Desvios do `@dev`:**
- **(1) e (2) aceitos.** `withRetryClick` segue o molde do AC16, e E4, E5 e E21 são só acréscimo e seguram mutantes do verificador.
- **Mutantes de apoio vivos confirmados e aceitáveis.** `sameAsStory` sem comparar é equivalente. A asserção do `await` é só de diagnóstico: com S03b o AC2 cai mesmo sem ela, só que com mensagem enganosa.
- **(3) S01.** A suíte fica 1660/1661 e cai só o autoteste antigo `REL-FIX-023 AC6: reescritas do ramo do PDF…`, por "trecho não encontrado" no `PDF_BRANCH`. O S01 é refatoração equivalente, aceita por todos os verificadores sobre o fonte real; é a OK1 do AC14. É limite pré-existente, da classe dos autotestes por âncora M23 e M30, e o AC18 errou ao listá-lo como "suíte inteira verde": sob a regra "nenhum teste anterior a `f93fd62` é editado", isso não pode valer. Registrado como **DOC-RF31-02 (low)**, com texto proposto ao `@po` em `iteracao_2.desvio_3_S01.texto_para_a_story` do gate. **Não impede o PR.**

**Achados novos (ataques do `@qa` às checagens novas):**
- **TEST-RF31-05 (medium).** O aviso pode ser apagado ou escondido sem que nenhum teste reprove.
  - N06: `setError(null)` no `finally` de `extract()`. Suíte inteira verde, e `tsc` e `eslint` também. Toda falha volta à tela sem aviso.
  - N02b: `hidden={phase === 'error'}` no alerta. Cai só um autoteste por âncora; os testes sobre o fonte real passam.
- **TEST-RF31-06 (low).**
  - Mutantes do fonte vivos: N10 (`if (cancelled) return` antes do `setError(message)`), N01 (`disabled` literal), N08 (`aria-hidden`) e N07 (teórico). N03 e N11, que escondem por classe CSS, ficam como limite.
  - Mutantes do verificador vivos sem amostra: W02, W03, W08 e W10.
- **INFO-RF31-03.** N05 é falso positivo equivalente. N04 é do ramo da foto, fora pela D2.

Os dois achados novos vão numa linha nova proposta (`closure_proposals.b_nn`, sem número).

**Mutantes da iteração 2:**
- **Fonte, 36 da story refeitos:** iguais ao esperado.
- **Fonte, próprios:** 12 novos. Nenhum morto por regressão; 1 equivalente reprovado (N05). Vivem N06, N12, N02, N02b, N10, N01, N08, N07, N03 e N11, mais N04, fora pela D2.
- **Verificador, conjunto da iteração 1 refeito:** mesmos resultados, agora com V02, V05, V06 e V09 mortos.
- **Verificador, 16 novos do `@qa`:** 5 mortos, 7 equivalentes ou de diagnóstico, 4 vivos sem amostra, mais o W07, teórico.

**Gate local na raiz:**

| Comando | Resultado |
|---|---|
| `lint` | 0 |
| `typecheck` | 0 |
| `npm test` | **1661/1661**, "Piso de cobertura: OK." |
| Cobertura `src/lib/**` | 94.62% linhas, 94.07% ramos, 94.62% funções |
| Cobertura `src/app/api/**` | 93.92% linhas, 91.65% ramos, 95.12% funções |
| `check:migrations` | PASS (45) |

**Condições:** COND-RF31-01 (CI do PR verde) e COND-RF31-02 (rebase sobre `dfdd7ca` ou posterior e gate local refeito).

**Não executado:** CI, rebase, E2E e navegador, `check:predeploy`, build, `tsc` e `eslint` em parte dos vivos, parte dos mutantes do verificador do `@dev`, Q17, Q18 e Q25, CodeRabbit.

## Decisão do `@po` sobre o gate (iteração 2)

**Decisão (2026-12-07, Pax): iteração 2 agora, só teste e story, antes do PR. A B-86 não é usada.** O gate (CONCERNS, iteração 1) confirma AC1 a AC13. Os seis achados acionáveis cabem numa iteração pequena: são checagens sobre nós que os verificadores já acham, mais amostras e um conserto no autoteste que esta própria story criou. Nada reabre o desenho das D1 a D10. Uma linha nova no plano, com story, validação e gate próprios, custaria mais que as cerca de 40 linhas de teste. Status volta para **Ready**.

### Conferido por execução pelo `@po`

Fiz uma cópia `git archive HEAD` de `cd6a0ad` fora da árvore, com `web/node_modules` por link, em Node 22.23.5. Evidências em `/tmp/claude-0/s/414586641564/scratchpad/po-b67-it2/` (`tools/muts.py`, `run3.out`, `run-full-s02.out`, `proto.ts`). Antes de cada mutação a cópia estava na base: `leitura-local-erros` 14/14 e `local-review-save-message` 7/7. O fonte foi restaurado depois de cada mutação e conferido por `diff -r` contra a árvore.

- **S02** (sem o `setError(null)` do início de `extract()`): continua 14/14 na 023 e 16/16 na 027, e a suíte inteira dá **1659/1659**. Confirmado vivo.
- **S23** (`aborted` com `&& controller.signal.aborted` a mais): a 023 fica 13/14 e cai só `REL-FIX-031 AC2`; a 027 fica 16/16. A saída TAP do arquivo tem **789 linhas**, contra 98 na base, por causa do despejo do `assert.equal`. Confirmado.
- **S24** (`MAX_PDF_BYTES = 10 * 1024 * 1024 * 1`): a 023 fica 13/14 e cai só `REL-FIX-031 AC4`; a 027 fica 16/16. Confirmado.
- **R13**: a 023 fica 13/14 (só o `AC2`, por "variante difere"), e a 027 fica 12/16, como a story espera.
- **Protótipo das checagens novas** (um teste descartável acrescentado só à cópia e apagado depois; 15/15 no arquivo):
  - No fonte real, `(p)`, `(q)`, o `onClick` do `(k)` e o `role` do `(l)` devolvem `[]`.
  - Reprovam como esperado: S02 e S02b com `(p)`, S08 com `(k)`, S07 com `(l)` e S16 com `(q)`.
  - A3c passa nas duas checagens novas.
  - Com as amostras novas: E16 dá `(l)`, E17 dá `(k)`, OK3 dá `[]` e E9 do Reforço 1 dá `(n)`. Logo, os verificadores atuais já seguram essas formas; faltavam só as amostras.
  - A comparação restrita ao nó deixa passar S24 com Q13 por cima e o `(e)` acusa o valor.

### Decisão por achado

| Achado | Decisão | Motivo |
|---|---|---|
| TEST-RF31-02 (medium, S02) | **Iteração 2 agora** (AC14) | É regressão que o usuário veria: o aviso de erro antigo fica acima de uma leitura bem-sucedida. Fechar custa uma checagem sobre o corpo de `extract()`, que o AC6 já localiza. A B-67 trata justamente da promessa da tela em erro, então o desenho fica igual. O código de hoje está certo e só falta o teste |
| TEST-RF31-01 (low, `sameAsStory`) | **Iteração 2 agora** (AC16) | O defeito nasceu nesta story (desvio (a), `407dd70`). Mesclar como está deixaria um autoteste que reprova refatoração legítima (S23, S24) e despeja cerca de 790 linhas. Na prática isso recria a regra sobre o texto de `aborted` que a D2 tirou. O conserto é pequeno e local: comparar só quando o nó trocado é o próprio trecho da story, com mensagem curta. Não aceito como risco declarado |
| TEST-RF31-03 (low: S08, S07, S16) | **Iteração 2 agora** (AC14 para o S16; AC15 para o S08 e o S07) | As três quebram partes da promessa da tela: "tente de novo" que não faz nada, alerta que o leitor de tela não anuncia, cancelamento sem aviso. Cada uma é uma checagem de uma ou duas condições sobre um nó já achado (o botão, o alerta, o ramo do PDF). Protótipo conferido |
| TEST-RF31-04 (low: V02, V05, V06, V09) | **Iteração 2 agora** (AC17) | Só amostras, sem mudar verificador. Os verificadores de hoje já acusam as quatro formas (protótipo), mas nada prende isso. A V09 é falso positivo em espera: `(10 * 1024) * 1024`, que a story promete aceitar |
| DOC-RF31-01 (low) | **Iteração 2 agora** (AC17) | Ajuste de uma mensagem criada nesta story. A refatoração S14 continua reprovada (risco 1), mas a mensagem passa a dizer o conserto em vez de se contradizer |
| INFO-RF31-01 | **Nenhuma ação** | S14 e S19 estão dentro dos riscos 1 e 2 aceitos; os autotestes antigos por âncora não são editados (AC8) |
| INFO-RF31-02 | **Nenhuma ação** | Já declarado na D9 |

### Critérios de Aceitação da iteração 2

Regras comuns:
- Tudo é só teste e story; `web/src` fica sem diff.
- `guardrails-sem-import.test.ts` e `erros-nos-componentes.test.ts` continuam verdes sem edição.
- AC1 a AC13 continuam valendo, inclusive a lista do AC11.
- Mensagens novas no formato do AC7, com no máximo 300 caracteres.
- Nenhum teste anterior a `f93fd62` é editado.
- Nas linhas criadas por esta story (`f93fd62..42973cd`), só mudam as que o AC16 e o AC17 citam; o resto é acréscimo.
- Testes novos têm nome que começa por `REL-FIX-031 ACn`.

14. **AC14 (TEST-RF31-02 e o S16 da TEST-RF31-03):** a função nova `extractStateProblems(source)` é chamada no fim de `extractProblems`, antes do `return problems`. Ela acha a única `extract()` por `functionsNamed`; se não achar, devolve `(0)`.
    - **Tag `(p)`:** entre as instruções diretas do corpo de `extract()` antes do `TryStatement`, tem de haver **exatamente uma** `ExpressionStatement` cujo texto, por `flat`, é `setError(null)`. Se não houver `try` no corpo, é falha fechada `(p)`.
    - **Tag `(q)`:** a chamada `setError(message)` em `extract()` é única, é instrução direta (`ExpressionStatement`) e está no bloco `else` do `if (photoImage)` do `catch`. Não pode estar sob `if`, ternário nem `&&`.
    - **Amostras:** A5 é a A2 com a linha `  setError(null)\n` inserida logo depois de `async function extract() {\n`. Resultados:
      - A5 devolve `[]`.
      - E1 (a própria A2, sem a linha) devolve `(p)`.
      - E2 (A5 com `      setError(message)\n` trocado por `      if (!cancelled) setError(message)\n`) devolve `(q)`.
      - E3 (A5 com `async function extract() {` trocado por `async function extrair() {`) devolve `(0)`.
      - OK1 (A5 com `      setPhase(cancelled ? 'idle' : 'error')\n      setError(message)\n` trocado por `      setError(message)\n      setPhase(cancelled ? 'idle' : 'error')\n`, a forma do S01) devolve `[]`.
    - **Fonte real:** passa sem edição.
    - **Fonte real alterado por `mutate()`:** S02 (`    setPhase('extracting')\n    setError(null)\n    setConfirmed(false)\n` vira `    setPhase('extracting')\n    setConfirmed(false)\n`) dá `(p)`, e S16 (`        setError(message)\n` vira `        if (!cancelled) setError(message)\n`) dá `(q)`.
    - **Teste novo:** `REL-FIX-031 AC14 (TEST-RF31-02)`.
15. **AC15 (S08 e S07 da TEST-RF31-03):** dois acréscimos em `promiseGuardProblems`.
    - **No `(k)`:** o botão de extração tem exatamente um atributo `onClick`, e dentro dele há exatamente uma chamada ao identificador `extract`, como em `onClick={() => void extract()}`.
    - **No `(l)`:** entre o `<p>{error}</p>` e a condição do alerta há um `JsxElement` com o atributo `role="alert"` (literal de texto).
    - **Amostras sobre A3c:**
      - E19: `onClick={() => void extract()}` vira `onClick={() => void cancelar()}` e dá `(k)`.
      - E20: `<div role="alert">` vira `<div>` e dá `(l)`.
      - OK4: `onClick={() => void extract()}` vira `onClick={() => { void extract() }}` e dá `[]`.
    - **Fonte real alterado:**
      - S08: `          onClick={() => void extract()}\n` vira `          onClick={cancelExtraction}\n` e dá `(k)`.
      - S07: ` dark:text-amber-200" role="alert">` vira ` dark:text-amber-200">` e dá `(l)`.
    - **Teste novo:** `REL-FIX-031 AC15 (TEST-RF31-03)`.
    - **Limite:** a indireção (`onClick={tentarDeNovo}` com `tentarDeNovo` chamando `extract()`) reprova e fica no risco 1, com a mensagem dizendo o conserto. Já a indireção que esconde o botão segue no risco 8.
16. **AC16 (TEST-RF31-01; muda linhas desta story, criadas em `407dd70`):**
    - **(a) `sameAsStory`** passa a receber o nó trocado e o texto original dele. Só compara com o `mutate()` da story quando **o texto do nó (`getText()`) é exatamente o trecho original da story** e o trecho de contexto existe no fonte. Os três trechos originais são:
      - `extractLocalDraftFromPdf(file, options)` em `withPdfCall`;
      - `reason instanceof DOMException && reason.name === 'AbortError'` em `withAborted`;
      - `10 * 1024 * 1024` em `withMaxPdfBytes`.
      A comparação usa `assert.ok(variante === esperado, mensagem)`, com mensagem curta (rótulo, "variante difere do mutate() da story" e o trecho original). Não pode haver `assert.equal` entre fontes inteiras.
    - **(b) `withPdfCall`:** depois de subir da chamada até o operando, afirma que o pai do operando é um `AwaitExpression`. A mensagem é curta: `<rótulo>: a chamada do PDF não está sob await em extract(); ajuste este autoteste`. Isso impede que ele troque o corpo de `extract()`.
    - **Sobre o fonte real de hoje**, a conferência continua viva: o mutante de verificador V13 (`replaceNode` cortando a partir de `getFullStart()`) ainda derruba os autotestes AC2 e AC4.
    - **Com S23, S24 ou R13 aplicados ao fonte**, os autotestes AC2 e AC4 passam: `leitura-local-erros` fica todo verde em S23 e S24, e R13 cai só na 027.
    - **Com S03b** (`await` removido sem cast), o autoteste AC2 cai com a mensagem do (b) e a saída TAP do arquivo não passa de 200 linhas.
17. **AC17 (TEST-RF31-04 e DOC-RF31-01):** amostras acrescentadas aos arrays dos testes `REL-FIX-031 AC1`, `AC3` e `AC4` (só acréscimo) ou a um teste novo.
    - **E9 do Reforço 1:** A1 com `\n    const montar = function localSaveResponseMessage(corpo: unknown) { return String(corpo) }\n    void montar` inserido depois de `  async function salvar() {` dá `(n)` citando `localSaveResponseMessage`. Segura a V02.
    - **E16 do Reforço 3:** em A3c, o bloco do alerta fica entre `      {phase === 'error' ? null : (<>\n` e `      </>)}\n` e dá `(l)`. Segura a V06.
    - **E17 do Reforço 3:** em A3c, o bloco do botão fica entre `      {oculto || (<>\n` e `      </>)}\n` e dá `(k)`. Segura a V05.
    - **OK3 do Reforço 4:** em A4, `10 * 1024 * 1024` vira `(10 * 1024) * 1024` e dá `[]`. Segura a V09.
    - **E18 do Reforço 3 (DOC-RF31-01):** em A3c, `      {error && (` vira `      {error ? (` e o `      )}` que fecha o alerta vira `      ) : null}`. O resultado é `(l)` com uma mensagem que cita o operador achado (`?:`) e a forma esperada `error && (`, e que não contém `esperada error,` sem o `&& (`. Para isso muda a linha da mensagem do `(l)` em `promiseGuardProblems` ("condição do alerta é …, esperada error"): a mensagem passa a dizer o operador da condição achada (`&&`, `||`, `??` ou `?:`) e o esperado `error && (`.
18. **AC18 (mutantes e refatorações, medidos em cópia `git archive HEAD`, um por vez):**
    - **Têm de cair**, cada um com a tag afirmada no teste novo **e** com vermelho num teste sobre o fonte real:
      - S02, S02b (o `setError(null)` movido para depois de `setDraft(extracted)`) e S16, no `REL-FIX-023 AC6`;
      - S07 e S08, no `REL-FIX-023 AC6 (h)`.
    - **Mutantes do verificador que têm de cair:** V02, V05, V06 e V09 (pelas amostras do AC17); V13 (AC16); e um mutante de verificador por checagem nova:
      - `extractStateProblems` devolvendo sempre `[]`;
      - `(p)` aceitando `setError(null)` depois do `try`;
      - `(q)` sem exigir instrução direta;
      - `(k)` sem a checagem do `onClick`;
      - `(l)` sem a checagem do `role`.
    - **Têm de passar** (suíte inteira verde): S01, S23, S24, R11, R12, R20 e OK4. R13 fica vermelho só em `erros-nos-componentes.test.ts`.
    - **Os 29 do AC11 continuam mortos** como antes.
    - **Registro:** o Dev Agent Record traz `pass/tests` e o nome do teste que falhou em cada um.
19. **AC19 (gate de saída e contagens):**
    - `leitura-local-erros.test.ts` vai de 14 para **pelo menos 16** testes; `local-review-save-message.test.ts` fica em 7.
    - Suíte inteira: **+2** sobre a base em que a branch estiver (1659 em `cd6a0ad`; se houver rebase, a diferença vale).
    - `git diff -U0 cd6a0ad..HEAD -- web/tests` mostra linhas `-` só nas linhas do AC16 e do AC17 (`sameAsStory`, `withPdfCall`, `withAborted`, `withMaxPdfBytes` e a mensagem do `(l)`), e o Dev Agent Record lista cada uma.
    - `npm run lint`, `npm run typecheck` e `npm test` verdes da raiz, com "Piso de cobertura: OK.".
    - Comando do AC10 sem achado; `git status --porcelain` limpo.

### Tarefas da iteração 2

- [x] Cópia `git archive HEAD` fora da árvore; confirmar a base (14/14, 7/7, suíte 1659/1659) e S02, S23, S24 e R13 como no registro acima.
- [x] **Vermelho:** escrever os testes `REL-FIX-031 AC14` e `AC15`, mais as amostras do AC17, com `extractStateProblems` devolvendo `[]` e sem as checagens novas do `(k)` e do `(l)`; ver vermelho nas amostras erradas e nos mutantes S02, S16, S07 e S08.
- [x] Implementar `extractStateProblems` (ligada no fim de `extractProblems`) e os acréscimos do `(k)` e do `(l)`; ver verde no fonte real e nas amostras certas (A5, OK1, OK4, A3c).
- [x] AC16: restringir `sameAsStory` ao nó e afirmar o `await` em `withPdfCall`; medir S23, S24, R13, S03b e V13.
- [x] AC17: amostras E9, E16, E17, E18 e OK3 e a mensagem do `(l)`; medir V02, V05, V06 e V09.
- [x] AC18 inteiro em cópia (inclusive os 29 do AC11 e os mutantes de verificador das checagens novas); AC19 da raiz.
- [x] Atualizar o Dev Agent Record (desvios, se houver) e a File List; Status **Ready for Review**.

### Estimativa

**0,1 d** para a iteração 2. O total da B-67 fica 0,2 d mais 0,1 d.

### B-86

**Não é usada.** Todo achado acionável entra na iteração 2, e os dois `INFO` não pedem ação. A proposta `closure_proposals.b_nn` do gate fica superada. O `@qa` reescreve, no gate da iteração 2, o `closure_rel_fix_031` (o `residual` deixa de apontar para linha nova) e a `b_67_implementada`.

### Colunas da linha B-67 (`closure_proposals.b_67_implementada`)

Valem as colunas **do plano atual**, como nas linhas implementadas B-69 e B-72, que mantiveram responsáveis, dependência e critério do plano (conferido em `dfdd7ca`). A exceção é a estimativa, que mudou por decisão do `@po` (D6 e esta iteração), no mesmo formato da B-65:

- **Responsáveis:** `` `@dev` `@qa` ``. O plano diz isso; o `` `@sm` `@po` `@dev` `@qa` `` da proposta da story não vale.
- **Dependência:** `B-60; B-65`. É igual no plano e na proposta.
- **Estimativa:** `0,2 d (mais 0,1 d da iteração 2)`. O 0,15 d do plano e o 0,2 d da proposta ficam superados.
- **Critério de pronto:** vale o texto do plano (sexta coluna da linha B-67 em `docs/plano-conclusao-2026-12.md:126`), sem o "contagens só crescem" que a proposta da story acrescentou.

## Decisão do `@po` sobre o gate (iteração 2, reabertura)

**Decisão (2026-12-07, Pax): adiar TEST-RF31-05 (medium) e TEST-RF31-06 (low) para a linha nova B-86. A story vai a PR; o Status é Ready for Review.** Esta decisão substitui o "B-86 não é usada" da seção da iteração 2.

**Motivo.** As duas iterações fecharam o que o gate da `REL-FIX-023` pedia (TEST-RF23-01 a 05) e os seis achados da iteração 1. O que sobra são regressões futuras hipotéticas, que exigem alguém escrever código errado de propósito: N06 e N12 apagam o aviso no `finally`; N02 e N02b escondem o alerta. O código de hoje está certo. Os outros vivos são bordas das checagens novas ou mutantes do verificador. Uma iteração 3 seguiria a mesma curva: cada regra de forma nova abre bordas novas. O item é de baixa prioridade, só de teste, e já cumpre o que se propôs. Por isso o resto vai para linha própria, com a sua validação. INFO-RF31-03 não pede ação: a N05 está no risco 1 e a N04 é do ramo da foto, fora pela D2.

**S01 e o AC18 (DOC-RF31-02): aceito o texto do `@qa`, sem mudança.** Ele vale como nota ao AC18; o AC18 e o teste antigo não são editados:

> **Nota ao AC18 (S01), registrada depois do gate da iteração 2.** O S01 troca a ordem entre `setPhase(cancelled ? 'idle' : 'error')` e `setError(message)` no ramo do PDF. É refatoração equivalente e todos os verificadores a aceitam sobre o fonte real: o `REL-FIX-023 AC6` e o `REL-FIX-031 AC14`, cuja OK1 é essa forma. A suíte inteira fica 1660/1661 só porque o autoteste antigo `REL-FIX-023 AC6: reescritas do ramo do PDF em extract() caem (M11, M12, M25 e variantes)`, anterior a `f93fd62`, usa o trecho fixo `PDF_BRANCH` com a ordem de hoje e cai por "trecho não encontrado para a alteração". É o mesmo limite pré-existente dos autotestes por âncora M23 e M30 (INFO-RF31-01). Pela regra da iteração 2, esse teste não é editado. No S01, o AC18 vale como "aceito por todos os verificadores sobre o fonte real", não como "suíte inteira verde". Quem fizer essa refatoração ajusta o `PDF_BRANCH` na mesma mudança.

**Linha B-86 do plano (texto final).** É a `closure_proposals.b_nn` do gate, só com o número. São 6 colunas e 7 barras, sem barra dentro de célula:

```
| B-86 | Revisão local do laudo (`web/src/components/lab/LocalExtractionReview.tsx`), o que sobra do gate da `REL-FIX-031` (B-67, iteração 2), só teste: (1) TEST-RF31-05 (medium): nada impede que o aviso de erro seja apagado depois do `catch` ou escondido; com `setError(null)` no `finally` de `extract()` (mutante N06) toda falha volta à tela sem aviso, e com `hidden={phase === 'error'}` no elemento do alerta (N02b) o aviso some em erro, com suíte inteira, `lint` e `typecheck` verdes; no guardrail `web/tests/unit/guardrails/leitura-local-erros.test.ts`, o `(p)` passa a exigir que nenhum `setError(null)` venha depois do `try` e o `(l)` que nenhum elemento entre o parágrafo do erro e a condição tenha `hidden`, `aria-hidden` ou atributo com `phase`; (2) TEST-RF31-06 (low): `if (cancelled) return` antes do `setError(message)` (N10), botão com `disabled` literal (N01) e alerta com `aria-hidden` (N08) passam; amostras para os mutantes vivos do verificador W02, W03, W08 e W10; esconder por classe CSS (N03, N11) fica como limite declarado. Baixa prioridade | `@dev` `@qa` | B-67 | 0,1 d | Teste que falha com `setError(null)` no `finally` de `extract()` e com `hidden` no alerta e passa no fonte de hoje; cada mutante vivo listado no gate da `REL-FIX-031` (iteração 2) cai no teste sobre o fonte real ou fica declarado; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

**`closure_proposals.b_67_implementada`: vale com um ajuste.** As colunas estão certas e são as que decidi na iteração 2: `` `@dev` `@qa` ``, `B-60; B-65`, `0,2 d (mais 0,1 d da iteração 2)` e o critério do plano. O único ajuste é que "propostos para linha nova)" vira "adiados pelo `@po` para a B-86)". Texto final:

```
| B-67 | **Implementada em 2026-12-07, aguardando CI do PR e merge** (story `REL-FIX-031`, GO 8/10 do `@po`, com iteração 2 decidida pelo `@po` depois do gate; gate do `@qa` CONCERNS nas duas iterações, não bloqueante: na iteração 2 os seis achados da iteração 1 fecharam e sobraram TEST-RF31-05, medium, e TEST-RF31-06, low, adiados pelo `@po` para a B-86). Guardrails da revisão local (`web/tests/unit/guardrails/leitura-local-erros.test.ts`) e o teste de valor `web/tests/unit/local-review-save-message.test.ts`, só teste, `web/src` sem diff: fechadas as pendências low TEST-RF23-01 a 05 do gate da `REL-FIX-023`, que a `REL-FIX-027` (B-65) já havia reduzido. Reforços por AST: (1) `localSaveFailureMessage`, `LocalSaveResponseError` e `localSaveResponseMessage` com uma só ligação no componente (inclusive parâmetro), importada sem alias de `local-review`; (2) nenhuma `.catch(` em `extract()`; (3) botão de extração sem `phase` nem `error` nos atributos e com `onClick` chamando `extract()`, alerta `{error && (…)}` com `role="alert"`, cada um sob uma só condição, e as duas tags de `laudos/page.tsx` fora de condição; (4) `throw` de `PDF_SCANNED_TOO_MANY_PAGES` depois de `return digitalDraft` e antes de `openLocalOcrSession(`, e `MAX_PDF_BYTES` calculado igual a 10 MB; (5) `error` visível sem letra volta igual (`'409'`, `'!!!'`, `'+++'`, travessão); (6) na iteração 2, `extract()` limpa o aviso anterior com `setError(null)` antes do `try` e o ramo do PDF sempre mostra a mensagem. Medido pelo `@qa` em cópia: 29 mutantes da story mortos no teste sobre o fonte real ou de valor (Q12, Q13, Q19, Q19b, Q20 a Q23, Q28, R01 a R08, R10, R14 a R19, R21 a R25) e mais 5 da iteração 2 (S02, S02b, S16, S07, S08); R11, R12, R20 e as refatorações S23, S24 e OK4 verdes na suíte inteira; Q24, R09 e R13 ficam com o guardrail da 027; R12 residual declarado; S01 (troca de ordem equivalente) aceito por todos os verificadores, com o autoteste antigo da `REL-FIX-023` caindo só por âncora (limite pré-existente, DOC-RF31-02); testes 1654 → `npm test` 1661/1661, piso de cobertura OK (`src/lib/**` 94.62%, `src/app/api/**` 93.92% em linhas). Fechamento anotado no gate da `REL-FIX-023` | `@dev` `@qa` | B-60; B-65 | 0,2 d (mais 0,1 d da iteração 2) | Cada mutação viva listada no gate da `REL-FIX-023` e ainda não morta pelo guardrail da `REL-FIX-027` cai no teste sobre o fonte real; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

**`closure_proposals.closure_rel_fix_031`: vale com um ajuste no `residual`.** Ele passa a apontar para a B-86; `data`, `aplicado_por`, `itens`, `how` e `status` ficam como o `@qa` escreveu. Texto final do `residual`, com a indentação do bloco `texto`:

```
  residual: >-
    R12 (regra de cancelamento da foto, LAB-ING-002): residual declarado, sem linha no plano.
    S01 (troca de ordem equivalente no ramo do PDF): o autoteste REL-FIX-023 AC6 "reescritas do ramo do PDF…"
    o reprova só pela âncora PDF_BRANCH. É limite pré-existente, declarado em DOC-RF31-02 do gate da
    REL-FIX-031.
    Aviso apagado no finally ou escondido no alerta (TEST-RF31-05, medium) e as bordas das checagens novas
    (TEST-RF31-06, low): na B-86 do plano (decisão do @po).
    Não fecha COND-RF23-02 (prova em navegador, com o dono, junto da A-09) nem INFO-RF23-02 e INFO-RF23-03.
```
