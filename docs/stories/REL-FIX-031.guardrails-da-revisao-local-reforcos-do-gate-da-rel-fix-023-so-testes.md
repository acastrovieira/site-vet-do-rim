# REL-FIX-031 — Reforços do guardrail da revisão local, pendências low do gate da REL-FIX-023 (só testes)

**Status:** Draft (2026-12-07, `@sm`)
**Tipo:** só teste (SDC) · **Data:** 2026-12-07
**Origem:** item **B-67** de `docs/plano-conclusao-2026-12.md:126`; achados `TEST-RF23-01` a `TEST-RF23-05` do gate `docs/qa/gates/REL-FIX-023-leitura-local-do-pdf-texto-fixo-para-erro-desconhecido-e-guardrail-reforcado.yml` (`issues:` em `:286-353`; mutantes vivos do `@qa` em `:202-217`; `closure_rel_fix_027` em `:479-495`), reduzidos pela `REL-FIX-027` (B-65; gate `docs/qa/gates/REL-FIX-027-revisao-da-leitura-por-ia-texto-fixo-para-queda-de-conexao-e-guardrail-dos-componentes.yml`).
**Executor:** @dev · **Gate:** @qa · **Estimativa:** **0,15 d** no plano; a proposta do `@sm` é 0,2 d (D6). Baixa prioridade.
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
| Q19 | `extractLocalDraftFromPdf(file, options).catch((cause: unknown) => { setError(String(cause)); return null as unknown as LocalExtractionDraft })` | vive | **mata** | mata (pela 027) | **vivo** | **divergência 1** |
| Q19b | igual à Q19 com `return null as never` | vive | **mata** | mata (pela 027) | morto (027) | confere |
| Q20 | `disabled={disabled \|\| phase === 'error'}` no botão (`:209`) | vive | vive | **vive** | vivo | AC3 |
| Q21 | alerta com `{error && phase !== 'error' && (` (`:237`) | vive | vive | **vive** | vivo | AC3 |
| Q22 | em `page.tsx`, `{false && <ManualExamForm petId={petId} petSpecies={pet.especie} />}` no lugar da linha `:145` | **vive** (só o autoteste do M30 cai, porque a âncora de `:145` sumiu) | vive | **vive** | vivo | AC3 |
| Q23 | `const localSaveFailureMessage = (r: unknown) => String(r)` dentro de `saveReviewedResults` | vive | **mata** | mata (pela 027) | **vivo** | **divergência 1** |
| Q24 | `fetch` trocado por auxiliar `enviar(` fora de `saveReviewedResults` (o auxiliar tem `try/catch` com `String(cause)`) | vive | **mata** (o `catch` do auxiliar usa o motivo) | mata (pela 027) | vivo (limite declarado, risco 4) | **divergência 1**; AC1 (t) |
| Q25 | `Promise.allSettled` com `settled['rea' + 'son']` gravado em `body.error` e o `throw` igual ao de hoje (forma do gate) | vive | **mata** | mata (pela 027) | morto (027) | confere |
| Q28 | `error.trim() !== ''` trocado por `/\p{L}/u.test(error)` (`local-review.ts:131`) | n/a | n/a | **vive** (`local-review-save-message` 6/6) | vivo | AC5 |

Observações do `@sm` sobre a tabela:

- **Q17 e Q25 têm duas formas.** Se a mutação **troca** a linha `setError(photoErrorMessage(reason))` por `const show = setError; show(String(reason))`, a 023 também mata (o `(e)` do AC6 nota que o `setError` sumiu); se **mantém** a linha e acrescenta as duas, só a 027 mata. Vale a forma que mantém (a do gate, TEST-RF23-02). Idem Q25: se o `throw` passa a receber outro argumento, o `(a)` do AC8 cai; mantendo `localSaveResponseMessage(body)` e gravando o texto em `body.error`, só a 027 mata.
- **Q22 cai só por âncora.** `leitura-local-erros.test.ts:557-565` troca a linha `      <ManualExamForm petId={petId} petSpecies={pet.especie} />\n` por `mutate()`; com a linha já alterada pela Q22, o `mutate()` falha por "trecho não encontrado" e o teste `AC6 (h)` cai por isso, **não** porque `promiseProblems` viu algo. Confirmado: o teste do fonte real (`AC6 (h): o botão de tentar de novo aparece em erro…`) segue verde com a página alterada; só o autoteste cai.
- **Q24** só morre na 027 por causa do `try/catch` do auxiliar; a forma limite do gate (auxiliar sem usar o motivo) segue sem vazar nada e não é testável por texto. Ver AC1 (t) e D3.

Mutantes novos do `@sm` (cada um com diff exato na seção "Mutantes"; mesma medição):

| Mutante | O que muda | 023 | 027 | Suíte inteira | Fecha em |
|---|---|---|---|---|---|
| R01 | sombra de `localSaveResponseMessage` por `const` dentro de `saveReviewedResults` (a S19 do gate) | vive | vive | **vive** | AC1 |
| R02 | classe local `class LocalSaveResponseError extends Error {}` dentro de `saveReviewedResults` | vive | vive | **vive** | AC1 |
| R03 | `localSaveResponseMessage as _semUso` no import e outro `import { localSaveResponseMessage }` de `local-extraction/outro` (a S18 do gate) | vive | vive | **vive** | AC1 |
| R04 | o mesmo para `LocalSaveResponseError` | vive | vive | **vive** | AC1 |
| R05 | o mesmo para `localSaveFailureMessage` | vive | **mata** | mata (pela 027) | AC1 (reforço da 023, duplica a 027) |
| R06 | `function localSaveResponseMessage(b: unknown) { return String(b) }` no nível do módulo, import mantido | vive | vive | **vive** | AC1 |
| R07 | o mesmo para `localSaveFailureMessage` | vive | **mata** | mata (pela 027) | AC1 (idem R05) |
| R08 | parâmetro homônimo: `async function saveReviewedResults(localSaveResponseMessage: (b: unknown) => string = (b) => String(b)) {` | vive (cai só o autoteste, por âncora) | vive | **vive** | AC1 |
| R09 | parâmetro homônimo `pdfExtractionFailure` em `extract(...)` | **vive** (`declaredNames` não vê parâmetro) | **mata** | mata (pela 027) | AC1, se D4 = sim |
| R10 | `.catch(() => null)` na chamada do extrator | vive | vive | **vive** | AC2 |
| R11 | `.then((valor) => valor)` na chamada do extrator | vive | vive | **vive** | AC2 |
| R12 | `reason.name === 'TimeoutError'` no lugar de `'AbortError'` no `aborted` da foto | vive | vive | **vive** | AC2 (só a forma 2b, D2) |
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

**O que falta conferir.** Os nomes `localSaveResponseMessage` e `LocalSaveResponseError` (e, por D4, `localSaveFailureMessage`) são os importados de `@/lib/lab/local-extraction/local-review`, **sem alias, sem outra ligação com o mesmo nome** (declaração, parâmetro, classe local, import do mesmo nome de outro módulo). Hoje `saveProblems` só olha o nome importado (`:236-240`).

**Forma.** Função nova `bindingProblems(file, source, expected)` com `expected` uma lista de pares `[nome, módulo]`, chamada no fim de `saveProblems`, antes de `return problems` (`:241`), com os três pares do plano (e o quarto e o quinto, de `pdfExtractionFailure` e `photoErrorMessage`, só se D4 = sim). Para cada nome, varre o arquivo inteiro e junta **toda ligação** do nome: import nomeado, import padrão, import de namespace, `FunctionDeclaration`, `ClassDeclaration`, `FunctionExpression` e `ClassExpression` nomeadas, `VariableDeclaration` (inclusive desestruturada, por `bindingNames`, `:87-90`) e `Parameter`. Passa só se há **exatamente uma** ligação, ela é import nomeado, de `module`, com `imported === local` e não é `import type`. Tag `(n)`.

**Forma de (t) (D3).** Em `saveProblems`: exatamente uma chamada `fetch(` em `saveReviewedResults` e nenhuma no resto do componente. Tag `(t)`. Mata a Q24 também na 023 (o auxiliar `enviar(` deixa zero `fetch(` na função).

**Amostra certa (A1).**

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
| E4 | `  async function salvar() {` vira `  async function salvar(localSaveFailureMessage: (motivo: unknown) => string) {` (só com D4 = sim; sem D4 o nome não está na lista) | `localSaveFailureMessage` |
| E5 | depois da linha de import entra `function localSaveResponseMessage(corpo: unknown) { return String(corpo) }` | `localSaveResponseMessage` |
| E6 | a linha de import vira `import { localSaveFailureMessage, localSaveResponseMessage } from '@/lib/lab/local-extraction/local-review'` e entra `import type { LocalSaveResponseError } from '@/lib/lab/local-extraction/local-review'` | `LocalSaveResponseError` |
| E7 | a linha de import vira `import { localSaveFailureMessage, LocalSaveResponseError } from '@/lib/lab/local-extraction/local-review'` (some `localSaveResponseMessage`) | `localSaveResponseMessage` (sem ligação) |

(t), se D3 = sim, com amostra própria A1t: `async function salvar() { const r = await fetch('/x'); return r }` certa (`[]`); errada `async function salvar() { const r = await enviar('/x'); return r }`, com `async function enviar(u: string) { return fetch(u) }` no arquivo (zero na função, uma fora): `(t)`.

### Reforço 2 (TEST-RF23-02, só a forma estrita opcional): `extract()`, no AC6 (`extractProblems`)

**O que falta conferir.** Em toda `extract()`: nenhum `.catch(` nem `.then(`; no ramo da foto, `reason` aparece só como único argumento de `photoErrorMessage(...)` e dentro do cálculo de `aborted`. Hoje o ramo da foto só confere os nós `setError` e `setPhase` (`:301-306`) e a função não olha `.catch(`/`.then(` (só `catch` de bloco, `:276-280`).

**Forma.** Função nova `photoBranchProblems(file, source)`, chamada no fim de `extractProblems`, antes de `return problems` (`:329`). Tag `(i)`: cada `CallExpression` em `extract()` cujo `memberName` (`:56-62`) é `catch` ou `then`. Tag `(j)`: cada identificador `reason` do ramo da foto que não esteja (1) como único argumento da única chamada `photoErrorMessage(...)` nem (2) dentro do inicializador da única declaração `aborted`. **Forma 2b (só se D2 = b):** tag `(o)`: o inicializador de `aborted` é exatamente `reason instanceof DOMException && reason.name === 'AbortError'` (comparado por `flat`, `:41`).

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

**Amostras erradas (A2 com a troca exata):**

| # | Troca exata em A2 | Esperado |
|---|---|---|
| E1 | `await extractLocalDraftFromPdf(file, options)` vira `await extractLocalDraftFromPdf(file, options).catch(() => null)` | `(i)` |
| E2 | o mesmo trecho vira `await extractLocalDraftFromPdf(file, options).then((valor) => valor)` | `(i)` |
| E3 | `      setError(photoErrorMessage(reason))` vira `      console.error(reason)` + `\n      setError(photoErrorMessage(reason))` | `(j)` |
| E4 | a mesma linha vira `      setError(photoErrorMessage(reason))` + `\n      const mostrar = setError\n      mostrar(String(reason))` | `(j)` |
| E5 | `setPhase(aborted ? 'idle' : 'error')` vira `setPhase(aborted ? 'idle' : reason instanceof Error ? 'error' : 'error')` | `(j)` |
| E6 | `async function extract() {` vira `async function extrair() {` | falha fechada (`(0)`) |
| E7 (2b) | `reason.name === 'AbortError'` vira `reason.name === 'TimeoutError'` | `(o)` |

**Amostra certa B (2a, prova de que não reprova refatoração legítima da regra do cancelamento):** A2 com `const aborted = reason instanceof DOMException && ['AbortError', 'TimeoutError'].includes(reason.name)` devolve `[]` (só vale com D2 = a; com D2 = b ela passa a devolver `(o)`).

### Reforço 3 (TEST-RF23-03): a promessa do botão, do alerta e da página, no AC6 (h) (`promiseProblems`)

**O que falta conferir.** O texto de erro da tela promete "Tente de novo ou lance o exame manualmente, mais abaixo nesta página". Hoje só se prende a condição de exibição do botão e a ordem das tags. Falta: (k) nenhum atributo do botão de extração depende de `phase` nem de `error`; (l) o alerta é `{error && (…)}` com o lado esquerdo exatamente `error`; (m) `LaudoUploader` e `ManualExamForm` não estão sob nenhuma condição em `page.tsx`.

**Forma.** Acréscimo no fim de `promiseProblems`, antes de `return problems` (`:353`), ou função nova chamada ali. (k): sobe do texto "Extrair parâmetros gratuitamente" (`:345`) até o `JsxElement` de `button`; para cada atributo (`JsxAttribute` ou espalhamento), qualquer identificador `phase` ou `error` nele é problema. (l): acha as `JsxExpression` cujo conteúdo é o identificador `error` e cujo pai é `JsxElement` (o `<p>{error}</p>`); exige **exatamente uma**; sobe até o `&&` mais próximo e exige o lado esquerdo `error` por `flat`. (m): para cada tag `LaudoUploader` e `ManualExamForm` (`:337-340`), sobe os ancestrais até a função e reprova `JsxExpression`, `ConditionalExpression` ou `BinaryExpression` no caminho.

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

1. **AC1 (TEST-RF23-01):** `saveProblems` chama `bindingProblems` (tag `(n)`) para `localSaveResponseMessage` e `LocalSaveResponseError` (e para `localSaveFailureMessage`, `pdfExtractionFailure` e `photoErrorMessage` se D4 = sim). Com A1 devolve `[]`; com E1, E2, E3, E5, E6 e E7 devolve `(n)` citando o nome da tabela (E4 só se D4 = sim). Sobre o fonte real passa sem edição; com `mutate()` do fonte real, R01, R02, R03, R04, R06 e R08 são reprovados (e R05 e R07 também). Se D3 = sim, `(t)` conforme a amostra A1t e Q24 reprovada sobre o fonte real.
2. **AC2 (TEST-RF23-02, forma estrita):** conforme D2. Se aceita (a ou b): `extractProblems` chama `photoBranchProblems`; A2 devolve `[]`; E1 e E2 devolvem `(i)`; E3, E4 e E5 devolvem `(j)`; E6 devolve falha fechada. Sobre o fonte real passa sem edição; R10 e R11 reprovados (e Q17, Q18, Q19 e Q19b também reprovados na 023, em duplicidade com a 027). Se D2 = b, E7 devolve `(o)` e R12 é reprovado; se D2 = a, a amostra certa B devolve `[]`.
3. **AC3 (TEST-RF23-03):** `promiseProblems` acusa (k), (l) e (m) conforme as amostras do Reforço 3: A3c e A3p devolvem `[]`; E1 a E3 devolvem `(k)`; E4 e E5, `(l)`; E6, E7 e E8, `(m)`. Sobre o fonte real passa sem edição; Q20, Q21, Q22, R14, R15, R16, R17 e R18 são reprovados **pelo verificador**: o teste novo aplica cada uma ao fonte com `mutate()` e afirma o problema com a tag `(k)`, `(l)` ou `(m)` (nunca só "o teste ficou vermelho"), e o `@qa` confere em cópia que Q22, R17 e R18 deixam vermelho o teste do **fonte real** (`AC6 (h)`), não só o autoteste por âncora (AC11).
4. **AC4 (TEST-RF23-04):** `extractorProblems` chama `orderAndSizeProblems`: A4 e OK2 devolvem `[]`; E1 e E2 devolvem `(d)`; E3, E4 e E5 devolvem `(e)`. Sobre o fonte real passa sem edição; Q12, Q13, R19, R21 e R22 reprovados; R20 continua aceito.
5. **AC5 (TEST-RF23-05):** o teste novo do Reforço 5 passa sobre o fonte real sem edição e fica **vermelho** em cópia com Q28, R23, R24 e R25 aplicadas a `local-review.ts` (um por vez).
6. **AC6 (nada em `web/src`; fonte real sem edição):** `git diff --stat` do trabalho mostra só os dois arquivos de teste, esta story e, no fim, o gate do `@qa` e o plano. **Nenhum** arquivo de `web/src`, `supabase/`, `.aiox-core/` ou `web/tests/unit/guardrails/erros-nos-componentes.test.ts` muda. Todos os verificadores novos devolvem `[]` sobre o fonte real de `246646c` (ou da cabeça do `main` na hora, se igual nesses arquivos).
7. **AC7 (mensagens):** cada problema novo segue `(tag) arquivo:linha: o que foi achado; conserto: ...`, com o caminho de `COMPONENT`, `EXTRACTOR` ou `LAUDOS_PAGE` (`:15-18`) e a linha do nó; o trecho do código achado tem no máximo 90 caracteres e a mensagem inteira no máximo 300; nenhuma mensagem despeja o arquivo (teste: `assert.ok(problem.length <= 300)` e a mensagem não contém uma linha inteira de 120 caracteres do fonte).
8. **AC8 (nada removido, pulado nem afrouxado):** `git diff -U0` dos dois arquivos de teste mostra **só linhas `+`** (nenhuma `-`); nenhum `skip`/`todo`/`only`. As contagens só crescem: `grep -c '^test('` em `leitura-local-erros.test.ts` de 10 para **pelo menos 14** (um teste novo por AC1 a AC4; D2 = fora reduz para 13), em `local-review-save-message.test.ts` de 6 para **7**; `grep -c 'assert\.'` de 12 e de 31 para mais. Os 10 + 6 testes atuais seguem passando sem edição.
9. **AC9 (regra da casa):** `guardrails-sem-import.test.ts` e `erros-nos-componentes.test.ts` verdes **sem edição**; `leitura-local-erros.test.ts` continua importando só `node:assert/strict`, `node:fs`, `node:path`, `node:test` e `typescript` (`:6-10`) e mantém o cabeçalho de guardrail (`:1-5`). Nenhum verificador novo importa outro teste.
10. **AC10 (sem caractere invisível literal):** nenhum dos arquivos tocados (os dois testes e esta story) tem caractere invisível literal. Verificação: `rg -nP '[\x{00A0}\x{00AD}\x{034F}\x{061C}\x{115F}\x{1160}\x{17B4}\x{17B5}\x{180E}\x{2000}-\x{200F}\x{2028}-\x{202F}\x{205F}-\x{206F}\x{2800}\x{3000}\x{3164}\x{FEFF}\x{FFA0}]'` sobre os três arquivos sem achado (a lista é a de `INVISIBLE`, `erros-nos-componentes.test.ts:1131`). As ferramentas de edição convertem a sequência de escape `\u` em caractere literal: o `—` do Reforço 5 (travessão, visível, inofensivo) pode ser gravado como está, mas **qualquer escape de caractere invisível** (por exemplo para a regra D4 do INFO-RF23-01) tem de ser gravado **por script** (`node -e` ou `python3`) e conferido pelo comando acima.
11. **AC11 (cada mutante morre):** aplicados **um por vez**, em cópia `git archive HEAD` fora da árvore (a árvore nunca é mutada), com o fonte restaurado a cada um: Q12, Q13, Q20, Q21, Q22, Q28 e R01 a R04, R06, R08, R10, R11, R14 a R19, R21 a R25 deixam vermelho o **teste sobre o fonte real** (não só o autoteste por âncora) nos arquivos novos; Q19, Q23, Q24, R05, R07 e R09 também ficam vermelhos na 023 (Q19 só com D2 = a ou b, Q24 só com D3 = sim, R09 só com D4 = sim); R20 fica verde. O Dev Agent Record traz, por mutante, `pass/tests` e o nome do teste que falhou, e a base `pass/tests` antes e depois.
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

**Do teste (para o `@qa` tentar além das listadas):**

- T1: o verificador novo devolvendo sempre `[]`: o autoteste de cada AC tem de ficar vermelho (por isso o vermelho vem **antes** do verde, Tarefas).
- T2: remover do verificador a varredura de `Parameter` (cai R08), de `import type` (cai E6), do import padrão ou de namespace: cada tag tem de ter uma amostra que a segura.
- T3: trocar a falha fechada por `[]` quando o botão, o alerta, `MAX_PDF_BYTES` ou o `return digitalDraft` não são achados: as amostras E6 do Reforço 2, E5 do 3 e E5 do 4 seguram.
- T4: `getStart()` trocado por `getFullStart()` ou comparação por `>=` no `(d)`: E1 e E2 do Reforço 4 seguram.
- T5: o cálculo de `MAX_PDF_BYTES` passando a aceitar identificador: E4 do Reforço 4 segura.
- T6: no Reforço 5, apagar `'!!!'`, `'+++'` ou `'—'`: R23, R24 e R25 voltam a viver (AC11 segura).

## Tarefas

- [ ] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story inteira, o gate da `REL-FIX-023` (`:186-217`, `:286-353`, `:479-495`) e os dois arquivos de teste.
- [ ] Cópia `git archive HEAD` fora da árvore, `web/node_modules` por link; confirmar a base: três arquivos 32/32 e suíte inteira 1654/1654.
- [ ] **Vermelho (reforço 1):** escrever o teste `REL-FIX-031 AC1` com A1 e E1 a E7 e `bindingProblems` ainda devolvendo `[]`; ver vermelho em todas as erradas. Implementar `bindingProblems`; ver verde; ligar ao fim de `saveProblems`; fonte real verde; aplicar R01 a R04, R06, R08 (e R05, R07, e Q23); ver vermelho no teste do fonte real.
- [ ] **Vermelho (reforço 3):** o mesmo para AC3 (A3c, A3p, E1 a E8), verificador ligado no fim de `promiseProblems`; aplicar Q20, Q21, Q22, R14 a R18.
- [ ] **Vermelho (reforço 4):** o mesmo para AC4 (A4, E1 a E5, OK2); aplicar Q12, Q13, R19 a R22 (R20 verde).
- [ ] **Vermelho (reforço 2), conforme D2:** o mesmo para AC2; aplicar R10, R11 (e R12 se 2b).
- [ ] **Reforço 5:** escrever o teste novo, ver verde; aplicar Q28, R23, R24, R25 a `local-review.ts` em cópia e ver vermelho; R26 já vermelho no teste antigo.
- [ ] Conferir AC6 a AC10 (`git diff --stat`, `git diff -U0` sem linhas `-`, contagens, `rg` dos invisíveis).
- [ ] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` (procurar "Piso de cobertura: OK.").
- [ ] Marcar as caixas, preencher a File List e o Dev Agent Record (mutantes com `pass/tests` e o teste que falhou).

## Riscos

1. **Falso positivo que reprove uma refatoração legítima do componente.** Os verificadores novos são mais estritos que os de hoje: extrair o alerta para um subcomponente (`<ErrorAlert error={error} />`), mover o `fetch` do salvamento para um módulo (`lab-submission`), trocar o `<button>` por um componente de botão, ou renomear `phase`/`error` reprova com a mensagem "conserto: ...". É o custo aceito de um guardrail de forma (INFO-RF23-05, mesma natureza do gate da 023); a mensagem diz o arquivo, a linha e o que fazer. **Mitigação:** cada checagem falha **fechada e explicando** (nunca passa vazia), e as formas mais prováveis de refatoração (mover a regra do cancelamento da foto, calcular `MAX_PDF_BYTES` com `_` ou parênteses) têm amostra certa que **tem** de passar (amostra B do Reforço 2, OK2 do 4).
2. **Acoplamento do teste à forma do código.** (k) e (l) amarram o teste ao nome das variáveis `phase` e `error` e ao `role="alert"` por `<p>{error}</p>`; (n) amarra aos nomes das três funções; (d) à ordem do fluxo do extrator. Quem renomear tem de ajustar o teste na mesma mudança. A alternativa (resolver símbolos com `ts.Program`/`TypeChecker`) exigiria `tsconfig` e leitura de vários arquivos; fora da regra de guardrail (`node:*` e `typescript`, sem importar `src/`) e mais lenta. Não adotada.
3. **Duplicar a 027.** Os reforços 1 e 2 repetem, na 023, o que a 027 já pega para vazamento de texto (Q17, Q18, Q19, Q23, Q25). Se a 027 for afrouxada ou refatorada (B-76), a 023 continua de pé; se for apertada, a duplicata é redundante, não errada. Os dois guardrails não compartilham código (`guardrails-sem-import`).
4. **`10_485_760` e o cálculo de `MAX_PDF_BYTES`.** O verificador calcula só `NumericLiteral`, parênteses e `*`; qualquer outra forma (por exemplo `10 << 20`, ou `10 * KB * KB`) reprova com "não consegui calcular". Aceitável (nenhuma está no fonte), documentado na mensagem.
5. **Teste que passa pela razão errada.** Q22, R08, R17 e R18 hoje caem no teste do `M30`/`M23` só por âncora quebrada; o autoteste novo tem de afirmar o **problema do verificador** (`promiseProblems`/`saveProblems` devolveu a tag), não só "o teste ficou vermelho". Por isso AC3 e AC11 pedem a morte pelo teste do fonte real.
6. **Contagem de testes na base muda sozinha** se outra story entrar antes: o AC12 usa "pelo menos" e a diferença (+5), não o total absoluto.
7. **Caractere invisível.** A story e os testes novos não carregam nenhum; o risco é de edição futura (as ferramentas convertem `\u` em literal). AC10 pede conferência por comando.

## Fora de escopo

- Qualquer mudança em `web/src` (componente, extrator, página, `local-review.ts`, `pdf-extraction-error.ts`).
- **B-73** (`error` vazio do servidor no lançamento manual e na reserva do envio de laudo), **B-75** (exclusão no controle de peso sem aviso) e **B-76** (pendências low da iteração 2 da `REL-FIX-027` no guardrail `erros-nos-componentes.test.ts`): linhas próprias do plano; esta story **não edita** `erros-nos-componentes.test.ts`.
- Provas em navegador (COND-RF23-02 e COND-RF27-02, com o dono, junto da A-09).
- INFO-RF23-01 (invisíveis voltam como vieram, decidido na D3 da `REL-FIX-027`), INFO-RF23-02 (lista de `ui-e-textos.test.ts`), INFO-RF23-03 (`console` por chave computada no módulo de erros, só o lint pega) e a Q29 (equivalente em proteção). Nenhum entra.
- O canal lateral `window.addEventListener('unhandledrejection')` (limite de prova por fonte, `:177` do gate).
- Editar o plano, os gates ou `.aiox-core/` (o plano e o gate são do orquestrador e do `@qa`).

## Não conferido (registro do `@sm`)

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

## Decisões abertas para o @po (propostas do `@sm`)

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

**Quando implementada** (a linha B-67, `docs/plano-conclusao-2026-12.md:126`; 6 colunas e 7 barras; os números entre `<>` o orquestrador preenche depois do merge):

```
| B-67 | **Implementada em 2026-12-07, aguardando CI do PR e merge** (story `REL-FIX-031`, GO do `@po`; gate do `@qa` <veredito>). Guardrails da revisão local (`web/tests/unit/guardrails/leitura-local-erros.test.ts`) e o teste de valor `web/tests/unit/local-review-save-message.test.ts`, só teste, sem mudar código: fechadas as pendências low TEST-RF23-01 a 05 do gate da `REL-FIX-023`, que a `REL-FIX-027` (B-65) já havia reduzido. Medido em cópia de `246646c`: Q19, Q23 e Q24 já morriam pela 027; vivos de verdade eram Q12, Q13, Q20, Q21, Q22 e Q28. Reforços por AST: (1) nomes `localSaveResponseMessage`, `LocalSaveResponseError` (e <D4>) com uma só ligação, importada sem alias de `local-review`, e um só `fetch(` em `saveReviewedResults` <D3>; (2) <D2: sem `.catch(`/`.then(` em `extract()` e `reason` da foto só em `photoErrorMessage(reason)` e `aborted` | fora, ver B-83>; (3) botão de extração sem `phase` nem `error` nos atributos, alerta `{error && (…)}` e as duas tags de `laudos/page.tsx` fora de condição; (4) `throw` de `PDF_SCANNED_TOO_MANY_PAGES` depois de `return digitalDraft` e antes de `openLocalOcrSession(`, e `MAX_PDF_BYTES` calculado igual a 10 MB; (5) `error` visível sem letra volta igual (`'409'`, `'!!!'`, `'+++'`, travessão). Cada reforço com autoteste sobre amostra sintética e sobre o fonte real alterado; <N> mutantes (Q12, Q13, Q19 a Q24, Q28 e R01 a R25) mortos, R20 aceito; testes 1654 → <1659+>; `web/src` sem diff. Fechamento anotado no gate da `REL-FIX-023` | `@sm` `@po` `@dev` `@qa` | B-60; B-65 | 0,2 d | Cada mutação viva listada no gate da `REL-FIX-023` e não morta pelo guardrail da `REL-FIX-027` cai no teste sobre o fonte real; nenhum teste existente afrouxado; contagens só crescem; `lint`, `typecheck` e `test` verdes |
```

**Linha nova, só se sobrar algo** (números livres a partir de **B-83**), condicional à decisão do `@po`:

```
| B-83 | Regra de cancelamento da foto e prova de que o `fetch` do salvamento não é embrulhado (o que sobra da `REL-FIX-031` se D2 = (a) e D3 = não): R12, `aborted` da foto com `reason.name === 'TimeoutError'` (`web/src/components/lab/LocalExtractionReview.tsx:91`), segue vivo na suíte inteira; e Q24 (auxiliar `enviar(` fora de `saveReviewedResults`) só morre pela 027. Nenhum dos dois vaza texto. Pinar o texto exato de `aborted` ou exigir um só `fetch(` no componente, só teste. Baixa prioridade, só se o dono quiser o ramo da foto preso por texto | `@dev` `@qa` | B-67 | 0,05 d | `aborted` com texto exato no guardrail da `REL-FIX-023` e um só `fetch(` no componente; cada mutante morre no teste sobre o fonte real; `lint`, `typecheck` e `test` verdes |
```

Se D2 = (b) e D3 = sim, a linha B-83 **não** é criada.

## File List (prevista)

- `docs/stories/REL-FIX-031.guardrails-da-revisao-local-reforcos-do-gate-da-rel-fix-023-so-testes.md` (esta story)
- `web/tests/unit/guardrails/leitura-local-erros.test.ts` (verificadores novos e testes novos; só linhas `+`)
- `web/tests/unit/local-review-save-message.test.ts` (um teste novo no fim; só linhas `+`)
- No fim do ciclo, pelo `@qa` e pelo orquestrador (não pelo `@dev`): `docs/qa/gates/REL-FIX-031-*.yml`, anotação de fechamento no gate da `REL-FIX-023` e `docs/plano-conclusao-2026-12.md`.

## Change Log

| Data | Versão | Mudança | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Story criada (Draft) para a B-67, com a medição de 39 mutantes (13 do gate e 26 novos) em cópia de `246646c`, as cinco sobras em AC, amostras sintéticas, decisões D1 a D7 e texto proposto para o plano | `@sm` |
