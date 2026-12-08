# REL-FIX-045 — `results-local`: o código do erro do storage só vai para o log se tiver forma de código, e o teste passa a pegar erro com `message` vazia

**Status:** Done (2026-12-08; mesclada pelo PR #109, merge `ff2d800`; gate do `@qa` PASS; CI do PR: run `47980901694` (`pull_request`, cabeça `ccb425d`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2024 testes, `src/lib/**` 94.93%, 94.36% e 95.03% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.64% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** correção pequena de rota (log) + teste (SDC) · **Data:** 2026-12-08
**Origem:** item **B-58** de `docs/plano-conclusao-2026-12.md:118`; achados **SEC-RF18-01** (low, segurança) e **TEST-RF18-01** (low, testes) do gate `docs/qa/gates/REL-FIX-018-falha-do-storage-no-results-local-vira-503-e-nao-pdf-nao-confirmado.yml` (`issues`, linhas `:183` e `:201`; `post_merge` os mantém abertos).
**Executor:** `@dev` (rota, função pura e testes) e `@qa` (mutações e gate) · **Estimativa:** **0,25 d** (a da linha B-58; palpite, não medido: uma função de 3 linhas, uma troca de linha na rota, uma tabela de amostras e dois casos novos no laço que já existe).
**Dependência:** `REL-FIX-018` (B-39), Done e no `main`. Árvore do levantamento: `main` em `f1d4375`, Node 22.23.5.
**Numeração:** `REL-FIX-045` indicada pelo orquestrador.
**Sem banco, sem migration, sem E2E, sem tela.** Muda `web/src` (uma linha da rota e um arquivo novo em `src/lib`) e `web/tests/unit`. O texto do erro e o status HTTP que o usuário recebe **não mudam**.

## Problema

### Em linguagem simples (para o dono)

Quando o médico veterinário confere os valores lidos de um laudo e clica em salvar, o servidor primeiro confirma que o PDF original está guardado no armazenamento de arquivos (o *storage*). Se o armazenamento falha, a tela mostra "Não foi possível conferir o PDF do laudo agora. Nada foi salvo nesta tentativa: aguarde um instante e tente salvar de novo." e o servidor escreve **uma linha no registro técnico (log)** com o código do erro, para a equipe saber o que aconteceu. Isso foi feito na `REL-FIX-018`.

Há dois pontos pequenos que o controle de qualidade deixou anotados:

1. **O código que vai para o log não é conferido.** A biblioteca do armazenamento copia o código direto da resposta do serviço, sem garantir que seja um código curto. Hoje isso é seguro nos casos conhecidos (um número como `500` em texto). Mas se um intermediário (um gateway, um proxy) devolver ali um texto livre, um endereço de arquivo, uma lista ou um texto enorme, **isso vai inteiro para o log**. O log deve ter só código, nunca endereço de arquivo nem conteúdo (regra do projeto: sem dado pessoal em log). A correção: só aceitar código curto (letras, números, `_`, `.`, `-`, até 32 caracteres) e gravar `UNKNOWN` em qualquer outro caso.
2. **Um teste está faltando.** Hoje o servidor responde "tente de novo" (503) para **qualquer** erro do armazenamento, inclusive um erro cuja mensagem de texto veio vazia. Se alguém "simplificar" o código para só tratar erro **com mensagem**, o erro de mensagem vazia voltaria a ser tratado como "PDF não encontrado" (409), o defeito que a `REL-FIX-018` consertou, e **todos os testes de hoje continuariam verdes** (medi isso abaixo). Falta um teste que acuse essa volta.

Nenhum dos dois é defeito que o usuário veja hoje: são portas de segurança no log e no teste.

### No código (conferido em `f1d4375`)

- `web/src/app/api/laudos/[id]/results-local/route.ts:150-151`:
  ```ts
  if (storageError) {
    console.error('[POST /api/laudos/:id/results-local] storage check failed', { code: storageError.statusCode || 'UNKNOWN' })
  ```
  O valor de `statusCode` entra no log como veio: só o `|| 'UNKNOWN'` trata o caso vazio. Não há checagem de tipo, tamanho nem alfabeto.
- Origem do valor, `web/node_modules/@supabase/storage-js` 2.105.4, `dist/index.mjs`: em `handleError` (`:308-316`; a linha do `statusCode` é a `:314`), `const statusCode = err?.statusCode || err?.code || status + ""`, com `err` o JSON da resposta de erro do serviço. O tipo `string` é só da declaração (`index.d.mts`); em execução o valor pode ser qualquer coisa que o JSON traga. `StorageUnknownError` (falha de rede) deixa `statusCode` indefinido (cai em `UNKNOWN`, caso (b) do teste).
- `_getErrorMessage` (`:287-299`) devolve `e.message` quando é string, **inclusive vazia**; só devolve `JSON.stringify(err)` quando nenhum campo é string. Logo uma resposta de erro com `message: ""` produz um `StorageApiError` com `message === ""`, que é falsa em `if (storageError.message)`.
- O teste atual, `web/tests/unit/api-handlers-laudos.test.ts:753-758` (`LOCAL_STORAGE_ERRORS`, quatro casos) e o laço `:760-785`: todo erro de teste tem `message: SENTINEL` (texto não vazio) e `statusCode` `'500'`, ausente ou `''`. O tipo do duplo (`:752`) e o `FakeError` do harness (`web/tests/unit/support/fake-supabase.ts:17-19`) declaram `statusCode?: string`: **nenhum teste passa `statusCode` com tamanho, forma ou tipo estranhos**.
- Fora disso, o `statusCode` do storage **só** é logado nesta linha (`grep -rn statusCode web/src`: único uso fora de teste). Ver "Outros pontos" abaixo.

## Reprodução por execução (2026-12-08, Node 22.23.5, `f1d4375`, cópia `git archive HEAD` fora da árvore)

Scripts e saídas em `/tmp/claude-0/s/933048846366/scratchpad/sm-b58/` (`repro-before.out`, `q20-test.out`, `base-test.out`, `q20-lint.out`, `q20-tc.out`). Teste temporário na cópia, com o harness de `api-handlers-laudos.test.ts` (rota real, `console.error` capturado como argumentos crus e mostrado com `util.inspect`); dados sintéticos; o arquivo temporário foi apagado da cópia antes da suíte.

### 1. O que o log do 503 grava hoje

Todos devolvem **503** e **uma** linha de log. `inspect` é o 2.º argumento do `console.error`:

| `statusCode` do erro do storage | `typeof` gravado | O que vai ao log |
|---|---|---|
| `'500'` (normal) | `string` | `{ code: '500' }` |
| 300 vezes `X` | `string` | `{ code: 'XXXX… (300 caracteres)' }`, inteiro |
| `'500\nerror [POST /api/x] linha forjada'` | `string` | `{ code: '500\\nerror [POST /api/x] linha forjada' }` |
| `'500\u001b[31m\u0000\u0007'` (ESC, NUL, BEL) | `string` | `{ code: '500\\x1B[31m\\x00\\x07' }` |
| `'Object not found: clinics/AAAA/laudos/BBBB/original.pdf'` (sintético) | `string` | `{ code: 'Object not found: clinics/AAAA/laudos/BBBB/original.pdf' }`, **o path inteiro** |
| objeto `{ detail: 'texto livre', nested: { a: 1 } }` | `object` | `{ code: { detail: 'texto livre', nested: { a: 1 } } }` |
| lista `['a', 'b']` | `object` | `{ code: [ 'a', 'b' ] }` |
| número `500` | `number` | `{ code: 500 }` |
| `true` | `boolean` | `{ code: true }` |

Leitura honesta: **no Node, o `util.inspect` já escapa quebra de linha e caractere de controle** (`\\n`, `\\x1B`), então "linha de log forjada" não aparece como linha separada **neste caminho**. O que passa sem nenhuma barreira é **tamanho, texto livre (inclusive path), objeto e lista**. Não medi como o transporte de log da Vercel serializa o 2.º argumento (limite declarado).

### 2. A reescrita `storageError && storageError.message` passa a suíte inteira

Na cópia, só a linha `:150` trocada de `if (storageError) {` para `if (storageError && storageError.message) {` (mutação Q20 do gate), nada mais:

- Com `message: ''` e `statusCode: '500'`: **409** e **zero linhas de log**, em vez do 503 de hoje (mesma amostra, no mesmo teste temporário). É o defeito da `REL-FIX-018` voltando.
- `npm test` (da pasta `web/`): **1962 testes, 1962 passam, 0 falham**, "Piso de cobertura: OK." (`q20-test.out`). A base, sem a reescrita: **1962/1962**, também OK (`base-test.out`).
- `npm run lint`: saída **0**. `npm run typecheck`: saída **0**.
- Restaurada a linha, `cmp` com o original igual.

Ou seja: a reescrita é invisível para toda a verificação que existe hoje. O TEST-RF18-01 está confirmado por execução, não só por leitura.

### 3. Piso de cobertura (base `f1d4375`, medido)

| Escopo | Linhas | Branches | Funções | Piso (linhas/branches/funções) |
|---|---|---|---|---|
| `src/lib/**` (88/94 arquivos) | 94,92% | 94,35% | 95,02% | 93 / 92 / 92 |
| `src/app/api/**` (21/21 rotas) | 93,92% | 91,65% | 95,12% | 91 / 84 / 94 |

A folga mais apertada é a de **funções em `src/app/api/**`** (95,12 contra 94, 1,12 ponto).

### 4. Outros pontos que logam o mesmo valor (sem inflar o escopo)

- **O `statusCode` do storage**: só `results-local/route.ts:151`. Nenhuma rota irmã o lê (`abandon/route.ts:96` registra `removeError.name`, que o storage-js fixa na própria classe, `'StorageApiError'` etc., não vem da resposta). Esta story mexe **só nessa linha**.
- *(Corrigido pelo `@po` na D3: o banco tem o mesmo caminho de gateway.)* **Outros códigos da mesma rota** (`:77` `laudoError.code`, `:116` `petError.code || 'UNKNOWN'`, `:136` `tutorError.code`, `:183` `saveError?.code ?? 'UNKNOWN'`) e em rotas irmãs (`grep` por `.code` com log: `review`, `review/reject`, `abandon`, `reserve`, `status`, `obito`, `exames-manuais`, `export`, crons): vêm de erro do banco (PostgREST/Postgres, código de cinco caracteres ou `PGRST…`), **outra origem**, sem o caminho de gateway que o gate descreveu. Há um padrão validado só em `web/src/lib/tenant-write-rpc.ts:67` (`/^[0-9A-Z]{5}$/`). Estender a regra a esses ~20 pontos é **fora de escopo** (Decisão D3).
- **B-57** (`docs/plano-conclusao-2026-12.md:117`, ainda aberta) vai logar o código do `createSignedUrl` da página de revisão e já pede "forma do código validada (SEC-RF18-01)". Por isso a função fica em `src/lib`, para ela reaproveitar (Desenho).

## Valor

- Fecha a classe "valor desconhecido do serviço de storage vira linha de log" na única linha que existe, com função reaproveitável pela B-57.
- Fecha o único mutante vivo não equivalente da `REL-FIX-018` (Q20).
- Custo: uma função pura de 3 linhas, uma linha de rota, testes. Sem risco de tela, sem mudança de corpo, status ou cabeçalho.

## Desenho (proposta do `@sm`; a decisão é do `@po`, D1)

**Desenho A (recomendado): função pura em `src/lib`.** Novo `web/src/lib/safe-log-code.ts`:

```ts
const SAFE_LOG_CODE_RE = /^[A-Za-z0-9_.-]{1,32}$/

/** Código de log: só string curta no alfabeto do código; qualquer outra coisa vira 'UNKNOWN'. */
export function safeLogCode(value: unknown): string {
  return typeof value === 'string' && SAFE_LOG_CODE_RE.test(value) ? value : 'UNKNOWN'
}
```

Na rota, `:151` vira `{ code: safeLogCode(storageError.statusCode) }` e entra um `import { safeLogCode } from '@/lib/safe-log-code'` (imports absolutos, Artigo VI). Nada mais na rota muda.

Por que A:

- **Testável sem montar a rota inteira**: uma tabela de amostras direta, mais os casos de rota para provar a ligação.
- **Reaproveitável** pela B-57 (que roda em página de servidor, não em rota) sem copiar regex.
- **Cobertura**: arquivo novo de 100% próprio; `src/lib/**` mal se mexe (94,92% de linhas contra 93); `src/app/api/**` não ganha função nova (a rota só troca uma expressão), então a folga de 1,12 ponto em funções não é tocada. **`tests/coverage-floor.json` não muda** (nenhuma entrada em `porArquivo`; D6).
- Segue o precedente do repositório: `tenant-write-rpc.ts:67` valida o código antes de logar; `security-telemetry.ts:118` usa `SAFE_CODE_RE` na telemetria.

**Desenho B (alternativa): função local não exportada dentro de `route.ts`.** Menos um arquivo, mas só se testa pela rota, a B-57 teria de copiar, e uma função a mais conta no piso de funções de `src/app/api/**` (folga 1,12). Não recomendo.

### Regra exata (limites declarados)

1. **Aceita**: `typeof value === 'string'` e casa `/^[A-Za-z0-9_.-]{1,32}$/` (ASCII; 1 a 32 caracteres). `'500'`, `'404'`, `'NoSuchBucket'`, `'Not_Found'`, `'a.b-c'`, 32 caracteres: passam. `'.'`, `'..'` e `'-'` também passam (inofensivos).
2. **Rejeita (devolve `'UNKNOWN'`, sem lançar)**: string vazia, 33 ou mais caracteres, espaço, `/`, `:`, `@`, quebra de linha (também no fim: no JS o `$` sem a flag `m` não casa antes de `\n` final; medido), caractere de controle, não ASCII (inclusive dígitos de largura total), e **qualquer não string** (`undefined`, `null`, número, booleano, lista, objeto, símbolo, objeto cujo `toString` lança).
3. **O `typeof` vem antes do `test`**: `RegExp.test` converte o argumento em texto. Medido: `re.test(['500'])` é `true`, `re.test(500)` é `true` e `re.test({ toString() { return '500' } })` é `true`; com um `toString` que lança, o `test` **lança** e a rota cairia no `catch` (500 `INTERNAL`) em vez do 503.
4. **Não rejeita por significado, só por forma.** Uma string curta no alfabeto, como `joao.silva` ou 32 caracteres hexadecimais seguidos, **passa**. A regra impede path (`/`), e-mail (`@`), frase (espaço), UUID com hífens (36 caracteres) e texto longo; não impede um código curto que por azar carregue um nome. Não há evidência de que o storage devolva isso.
5. **O número `500` (não string) vira `UNKNOWN`**, porque o `storage-js` entrega sempre texto (`status + ""`). Se o `@po` preferir aceitar inteiro, é a D2.
6. Sem truncar: valor longo **não** vira os 32 primeiros caracteres (truncar vazaria o começo de um texto livre); vira `UNKNOWN`.

## O que já existe e fica como está

- Corpo, status, cabeçalhos e texto do 503 (`LOCAL_STORAGE_LOOKUP_FAILED`), o 409 `PDF_NOT_FOUND` do objeto ausente, o 500 `INTERNAL` da exceção do `list`, a ordem das consultas, zero RPC e uma consulta ao storage. Os testes da `REL-FIX-018` e o teste de vazamento (`invariante 7`) ficam **sem edição** (exceto, se preciso, o tipo do duplo na linha `:752`, D5).
- O `if (storageError) {` da linha `:150` **não muda**: a condição é "erro existe", e esta story acrescenta o teste que garante isso.
- Os demais `console.error` da rota (`:77`, `:116`, `:136`, `:183`).

## Critérios de Aceitação

1. **AC1 (a função aceita código curto):** `safeLogCode('500')`, `'404'`, `'NoSuchBucket'`, `'Not_Found'`, `'a.b-c'`, `'x'` (1 caractere) e uma string de exatamente 32 caracteres no alfabeto devolvem o próprio valor. Teste novo `web/tests/unit/safe-log-code.test.ts`, literais escritos à mão (não derivados da regex do código de produção).
2. **AC2 (a função rejeita forma ruim e nunca lança):** devolvem `'UNKNOWN'`: `''`, 33 caracteres, 300 caracteres, `' 500'`, `'500 '`, `'500\n'`, `'500\nerror [POST /api/x] linha forjada'`, `'500\u001b[31m\u0000\u0007'` (escapes `\u`, nunca o caractere literal), path sintético `'clinics/aaaa/laudos/bbbb/original.pdf'`, `'Object not found'`, os quatro ASCII que ficam entre `Z` e `a` `'a[0]'`, `'x^y'`, `` 'a`b' `` e `'a\\b'` (barra invertida; matam o M13, `A-z`), e-mail sintético `'a@b.c'`, UUID sintético de 36 caracteres, `'café'`, dígitos de largura total `'５００'`, `undefined`, `null`, `500`, `true`, `['500']`, `{}`, `{ toString() { return '500' } }`, `Symbol('x')` e `{ toString() { throw new Error('x') } }` (não lança; `UNKNOWN`). Cada amostra com rótulo próprio na falha.
3. **AC3 (a rota loga só código com forma de código):** novos casos no laço de erro do storage em `api-handlers-laudos.test.ts` (ou laço irmão com a mesma asserção): para `statusCode` = 300 caracteres, path sintético, texto com espaço, `'500\nlinha'`, objeto, lista, número `500` e `{ toString() { throw … } }`: **503** com o corpo `LOCAL_STORAGE_LOOKUP_FAILED` (`deepEqual`), `cache-control` literal, sem `Retry-After`, zero RPC, uma chamada `list` (`LOCAL_STORAGE_LIST_CALL`), e os **argumentos crus** do `console.error` iguais a `['[POST /api/laudos/:id/results-local] storage check failed', { code: 'UNKNOWN' }]` (captura crua, como o teste de `invariante 7`, `:800`; a asserção sobre `logs` serializado sozinha não distingue `'UNKNOWN'` de `{…}` convertido). O valor bruto não aparece em nenhum argumento nem em `logs`.
4. **AC4 (continua logando o código bom):** os quatro casos de hoje (`'500'` e `'404'` preservados; `UNKNOWN` para ausente, ausente e `''`) seguem verdes, e um caso novo com `statusCode: 'NoSuchBucket'` loga `NoSuchBucket` (prova que a validação não virou "sempre `UNKNOWN`").
5. **AC5 (TEST-RF18-01, `message` vazia):** dois casos novos em `LOCAL_STORAGE_ERRORS`: `{ name: 'StorageApiError', status: 500, statusCode: '500', message: '' }` e `{ name: 'StorageUnknownError', message: '' }`: ambos **503** `LOOKUP_FAILED` com as mesmas asserções do laço, log `'500'` no primeiro e `'UNKNOWN'` no segundo. **Estes dois passam já no código de hoje** (medido: 503 com `message: ''`); o valor deles é falhar sob a reescrita Q20 (e variantes), AC7/M-R2.
6. **AC6 (rota: a menor mudança):** `git diff -U0 f1d4375 -- 'web/src/app/api/laudos/[id]/results-local/route.ts'` mostra **uma linha removida** (`:151`, o `console.error` do storage) e **uma linha adicionada no lugar** mais **uma linha de `import`**; nenhuma outra. Os outros quatro `console.error` e o `if (storageError) {` intactos.
7. **AC7 (nada afrouxado, só acréscimo):** `git diff -U0 f1d4375 -- web/tests/unit/api-handlers-laudos.test.ts` só tem `+` (D5 do `@po`: valor não string entra por cast local `as never`; o tipo `StorageErrorDouble` da `:752` e o `FakeError` de `support/fake-supabase.ts` **não** mudam). Nenhum `skip`, `todo` ou `only`; contagem de testes sobe **pelo menos** pelo teste da função mais os casos novos da rota.
8. **AC8 (reprodução fecha, por execução):** em cópia `git archive HEAD` fora da árvore: com os testes novos e a rota **de hoje**, ficam vermelhos o teste da função (AC1 e AC2: o módulo ainda não existe) e os 8 valores estranhos do AC3; ficam **verdes** o caso `NoSuchBucket` do AC4 (hoje o valor sai cru e já é código bom: é o controle), os dois casos do AC5 e os casos antigos (medido pelo `@po` com a função presente e a rota de hoje: 8 vermelhos em 64, exatamente os 8 do AC3). Com a função e a rota corrigidas, **todos verdes**. Anotar `pass/tests` e o nome de cada teste vermelho.
9. **AC9 (mutantes):** cada mutante da tabela abaixo, **um por vez**, em cópia `git archive HEAD` fora da árvore, deixa vermelho ao menos um teste novo (ou existente), exceto os marcados equivalentes. O `@dev` e o `@qa` registram o `pass/tests` e o teste que falhou; `git status --porcelain` limpo depois de cada um.
10. **AC10 (gate de saída):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK."; `tests/coverage-floor.json` **não** muda; `src/lib/safe-log-code.ts` com 100% de linhas, branches e funções no relatório; `check:predeploy` recomendado. `git diff --stat` mostra só os arquivos da File List.
11. **AC11 (sem invisível, sem PII):** nenhum arquivo tocado tem caractere invisível ou de controle literal (conferir com o `rg -nP` da `REL-FIX-031`, AC10); os controles nas amostras entram só por escape `\u`; as amostras são sintéticas (nenhum id, nome ou path real); nenhum `console.*` novo em código de produção.

## Mutantes que `@dev` e `@qa` devem matar

Da função (testes de AC1 e AC2), um por vez:

| Id | Mutante | Quem mata |
|---|---|---|
| M1 | tirar o `typeof value === 'string' &&` | `['500']`, `500`, `{ toString() { return '500' } }` (viram aceitos) e o objeto cujo `toString` lança (a função lança) |
| M2 | tirar `^` ou `$` da regex | path sintético, `'Object not found'` (têm trecho válido) |
| M3 | `{1,32}` → `{1,33}` e `{1,31}` | a amostra de exatamente 32 (aceita) e a de 33 (recusada) |
| M4 | `{1,32}` → `{0,32}` ou `*` | `''` |
| M5 | alargar o alfabeto: `\s`, `/`, `:` ou `@`; ou `\w` **sozinho** no lugar da classe (`/^\w{1,32}$/`, perde `.` e `-`) | espaço, path, e-mail, `'500 '`; o `\w` sozinho morre por `'a.b-c'` (AC1). **`[\w.-]` é equivalente** (sem a flag `u`, `\w` é `[A-Za-z0-9_]`; medido: 64/64 verdes): não conta |
| M6 | tirar `_`, `.` ou `-` do alfabeto | `'Not_Found'`, `'a.b-c'` (viram `UNKNOWN`) |
| M7 | acrescentar a flag `m` (ou `s`) à regex | `'500\nerror [POST /api/x] linha forjada'` (passaria) |
| M8 | `.trim()` antes do `test` | `' 500'`, `'500 '`, `'500\n'` |
| M9 | truncar (`slice(0, 32)`) em vez de recusar | 33 e 300 caracteres |
| M10 | fallback `'UNKNOWN'` → `''`, `'unknown'` ou `undefined` | `''`, não string, `toString` que lança |
| M11 | letras só maiúsculas (`[A-Z0-9_.-]`, como o `SAFE_CODE_RE` da telemetria) | `'NoSuchBucket'` |
| M12 | `toLowerCase()` no retorno | `'NoSuchBucket'` |
| M13 | `A-z` no lugar de `A-Za-z` (passa a aceitar `[`, `\`, `]`, `^` e crase) | `'a[0]'`, `'x^y'`, `` 'a`b' ``, `'a\\b'` (AC2; sem essas amostras o mutante **sobrevive**, medido pelo `@po`) |
| M14 | `String(value)` antes do `typeof` (o `typeof` passa a ser sempre verdadeiro) | `500`, `['500']` e `toString` que lança (AC2); na rota, lista, número e `toString` que lança (AC3) e os casos antigos (b) e (c), que passam a logar `'undefined'` |
| M15 | inteiro aceito (`Number.isInteger(value)` devolve `String(value)`) | `500` numérico (AC2 e AC3); contraria a D2 do `@po` |

Da rota (testes de AC3, AC4 e AC5), um por vez:

| Id | Mutante | Quem mata |
|---|---|---|
| M-R1 | a rota volta a `storageError.statusCode \|\| 'UNKNOWN'` (sem a função) | AC3, os 8 valores estranhos |
| M-R2 | `if (storageError && storageError.message)` (Q20) | AC5, os dois casos de `message: ''` (409 em vez de 503) |
| M-R3 | variantes de M-R2: `storageError.message !== ''`; `Boolean(storageError.message)`; `typeof storageError.message === 'string' && storageError.message`; `storageError.message?.length` | AC5, caso 1 e caso 2 |
| M-R4 | `if (storageError && (storageError.message \|\| storageError.statusCode))` | AC5, caso 2 (`message: ''` sem código) |
| M-R5 | `safeLogCode(storageError.message)` ou `safeLogCode(storageError.name)` no lugar de `statusCode` | AC4 (`'500'`, `'NoSuchBucket'`) |
| M-R6 | log sem a função em um segundo `console.error` (duas linhas) | "exatamente uma linha" de `logs` e o `captured` cru |
| M-R7 | valor estranho passa a devolver 500 ou 409 em vez de 503 | status do AC3 |
| M-R8 | o log do 503 volta a ser sem log (remover o `console.error`) | `captured` e `logs` do laço |

Equivalentes: só `[\w.-]` (M5, acima). Qualquer outro que aparecer, o `@dev` justifica por escrito. M-R4 só morre pelo caso 2 do AC5 (`StorageUnknownError` com `message: ''` e sem `statusCode`), medido pelo `@po`: esse caso é obrigatório.

## Tarefas (TDD)

- [x] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story inteira, a rota inteira, `api-handlers-laudos.test.ts:700-815`, `tenant-write-rpc.ts:60-70` e o gate da `REL-FIX-018` (SEC-RF18-01, TEST-RF18-01).
- [x] Cópia `git archive HEAD` fora da árvore (`web/node_modules` por link); medir a base: `npm test` (1962/1962 em `f1d4375`), `lint`, `typecheck`; anotar o total e a cobertura de `src/lib/**` e `src/app/api/**`.
- [x] **Vermelho (função):** criar `web/tests/unit/safe-log-code.test.ts` (AC1 e AC2) com a função ainda inexistente ou devolvendo `''`; ver vermelho pelo motivo certo.
- [x] **Vermelho (rota):** acrescentar ao `api-handlers-laudos.test.ts` os casos de AC3, AC4 e AC5; com a rota de hoje, ver vermelhos só os valores estranhos de AC3 e verdes AC4 e AC5 (que caracterizam o comportamento de hoje).
- [x] **Verde:** criar `web/src/lib/safe-log-code.ts`; trocar só a linha `:151` e acrescentar o `import`; ver tudo verde.
- [x] Aplicar M1 a M15 e M-R1 a M-R8 em cópia, um por vez, restaurando e conferindo com `cmp`; registrar `pass/tests` e o teste vermelho.
- [x] Conferir AC6, AC7 e AC11 (`git diff -U0`, contagens, `rg` dos invisíveis).
- [x] Da raiz: `npm run lint`, `npm run typecheck`, `npm test` ("Piso de cobertura: OK."); conferir 100% de `safe-log-code.ts` e `coverage-floor.json` sem diff.
- [x] Marcar as caixas, preencher a File List e o Dev Agent Record.

## Riscos

1. **Falso `UNKNOWN`.** Um código legítimo com caractere fora do alfabeto (por exemplo com `:` ou espaço) viraria `UNKNOWN` e a equipe perderia a pista. Custo baixo (o código HTTP e os códigos conhecidos do storage são do alfabeto) e o sentido é o seguro; fica registrado como L2 abaixo.
2. **Teste passa pela razão errada.** Um valor que vira `UNKNOWN` por outro motivo (por exemplo por exceção) passaria no AC3 se só se olhasse `logs`; por isso o AC3 pede os argumentos crus e o objeto cujo `toString` lança (M1). O AC9 pede o teste que falhou, não só "ficou vermelho".
3. **Passar valor não string pelo harness.** O duplo e o `FakeError` declaram `statusCode?: string`. Passar `{}` ou `500` exige cast ou alargar o tipo (D5). Alargar o `FakeError` toca `fake-supabase.ts` (usado por outros testes) para pouco ganho; o cast local não toca.
4. **Conflito com a B-57** (que também quer a forma validada): esta story cria a função; a B-57 só a usa. Se a B-57 entrar **antes**, o `@sm` da B-57 teria de criá-la; por isso a ordem recomendada é B-58 primeiro (D3).
5. **Contagem de testes** muda sozinha se outra story entrar antes: o AC7 usa "pelo menos" e diferença.
6. **Escrita à mão de controles na story e no teste:** o AC11 pede conferência por comando.

## Fora de escopo

- Qualquer mudança em `supabase/`, migrations, `.github/`, `.aiox-core/`, `web/tests/coverage-floor.json` e nas telas.
- Os outros `console.error` de `results-local` e das rotas irmãs que logam código **do banco** (D3, linha B-100 proposta).
- A B-57 (`createSignedUrl` na página de revisão): só reaproveita a função depois.
- Mudar o texto, o status ou o corpo do 503, do 409 ou do 500.
- Prova com storage real (A-09, do dono) e com o transporte de log da Vercel.
- Trocar o `if (storageError) {` por qualquer outra condição.

## Não conferido

- **Que valor o storage real devolve em `statusCode`** em produção: sem credencial (invariante 6); só a leitura do `storage-js` 2.105.4 e o harness.
- **Como o log do 2.º argumento é serializado na Vercel** (se objetos aninhados viram texto, se há corte de tamanho): só `util.inspect` do Node 22.23.5 foi observado.
- Que **só** `results-local` loga o `statusCode` do storage em produção: provado por `grep` em `web/src` no `f1d4375`, não por execução.
- `check:predeploy`, CI do PR e E2E: não rodados nesta fase (só story).
- Plataformas além de Linux e Node 22.23.5.
- Se o `storage-js` de versões futuras muda o formato (`dist/index.mjs:312-316` é da 2.105.4).

## Conferência em produção (o que o dono precisa fazer)

**Nada visível para o usuário muda**: mesmo status (503), mesmo texto, mesmo corpo, mesmos cabeçalhos; a tela não é tocada e o alerta continua mostrando o texto do servidor. A única diferença é o **conteúdo de uma linha de log** em um caso anormal (código estranho do storage).

- Depois do merge: o gate normal (CI do PR e do `main`, "Piso de cobertura: OK.", Vercel *Deployment has completed*). Sem runbook novo e sem passo manual.
- Opcional e **fora desta story**: a prova com storage real é a A-09 do dono; não bloqueia o Done.

## Invariantes respeitados

Conferidos contra `.claude/CLAUDE.md`: (1) **migrations append-only**: nenhuma tocada; (2) **tenancy**: `authorizeClinicalRoute` (`:47`) e o filtro `clinic_id` seguem antes de tudo; o path do `list` continua vindo de `authorization.clinicId` e do `id` validado (`:144`), não do cliente; (3) **service role só depois de autorizar**: `createServiceClient()` continua em `:143`, depois da autorização, e a mudança fica depois dele sem criar caminho novo; (4) **cron**: não tocado; (5) **calculadoras não homologadas**: não tocadas; (6) **nada em produção**: só código e teste, sem credencial; (7) **sem PII em logs**: é exatamente o que a story reforça (o log só leva código curto, nunca path, id, nome ou mensagem; as amostras são sintéticas).

## File List (prevista)

- `web/src/lib/safe-log-code.ts` (novo: `safeLogCode`)
- `web/src/app/api/laudos/[id]/results-local/route.ts` (`import` e a linha `:151`)
- `web/tests/unit/safe-log-code.test.ts` (novo: AC1 e AC2)
- `web/tests/unit/api-handlers-laudos.test.ts` (casos de AC3, AC4 e AC5; tipo do duplo se a D5 mandar)
- `docs/stories/REL-FIX-045.codigo-do-storage-validado-no-log-do-results-local.md` (esta story: caixas, File List, Dev Agent Record, Change Log, Status)
- no fim, pelo orquestrador e pelo `@qa`: `docs/qa/gates/REL-FIX-045-...yml` e `docs/plano-conclusao-2026-12.md` (B-58 com o texto proposto abaixo; linha **B-100** nova, D3 do `@po`)

Nenhum arquivo de `supabase/`, `.github/`, `.aiox-core/` nem `web/tests/coverage-floor.json` muda. Nenhum de `web/tests/unit/support/` muda, se a D5 for o cast local.

## Divergências entre a linha B-58 e o código (conferidas em `f1d4375`)

1. **"Teste que falha antes e passa depois: … erro com `message` vazia responde 503"**: o código de hoje **já responde 503** com `message: ''` (medido). O caso de `message` vazia **não falha antes**; ele passa antes e depois e só fica vermelho sob a reescrita Q20 (e variantes). A frase "falha antes" vale só para a parte do `statusCode`. A story separa: AC3 falha antes; AC5 caracteriza e protege.
2. **A linha não diz onde fica a validação**: aqui, função em `src/lib` (D1), porque a B-57 pede a mesma regra.
3. **A linha só trata string**: o `storage-js` lê o JSON da resposta; o valor pode ser objeto, lista, número ou booleano (medido: todos chegam ao log hoje). A regra rejeita não string, e o `typeof` antes do `test` é essencial (M1).
4. **Números de linha do gate** (`:747-752` para `LOCAL_STORAGE_ERRORS`) estão defasados: hoje `:753-758` (a `REL-FIX-019` acrescentou linhas ao arquivo).
5. **O gate diz "Pode ir junto da B-40"**: a B-40 já está Concluída (`REL-FIX-019`); não há carona.
6. **Total de testes**: a B-39 registrou 1269; hoje são **1962** (base medida em `f1d4375`).
7. **O `|| 'UNKNOWN'` de hoje só trata valor "falso"** (`''`, `undefined`, `0`, `false`); tudo o mais, inclusive texto longo e objeto, passa. Com a função, a regra é uma só.

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1 (onde fica a validação):** (A) `web/src/lib/safe-log-code.ts`, função pura, **recomendado**; (B) função local não exportada na rota. Razão: testabilidade, reuso pela B-57 e folga de funções do piso de `src/app/api/**` (1,12 ponto).
- **D2 (número inteiro):** `statusCode` não string (inclusive `500` numérico) vira `UNKNOWN` (recomendado: o `storage-js` entrega texto) ou aceita inteiro positivo de até 3 dígitos?
- **D3 (B-57 e B-100):** (a) ordem B-58 primeiro, B-57 reaproveita a função (recomendado); (b) abrir **B-100** para validar o `.code` do banco nos ~20 pontos de log das rotas, **baixa prioridade**? Texto proposto, sem editar o plano nesta fase: "| B-100 | Rotas (`web/src/app/api/**`), código do erro do banco no log sem conferir a forma (`code: error.code` e `error?.code ?? 'UNKNOWN'` em `results-local`, `review`, `review/reject`, `abandon`, `reserve`, `status`, `obito`, `exames-manuais`, `export` e dois crons; origem: SEC-RF18-01, mesma classe, outra fonte). Reusar a regra de `tenant-write-rpc.ts:67` ou a `safeLogCode` da REL-FIX-045. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-58 | 0,5 d | Teste que falha antes e passa depois: `code` fora do padrão vira `UNKNOWN` em cada rota; `lint`, `typecheck` e `test` verdes |". Contagem do `grep` (até 20 linhas em 11 arquivos): não conferi uma a uma se todas vão para log (D3 pede a conferência na sua própria story).
- **D4 (nome):** `safe-log-code.ts` com `safeLogCode` (proposta) ou outro; só a regra importa.
- **D5 (passar não string no teste):** cast local no teste (`as never` no `error` devolvido, recomendado, não toca o harness) ou alargar `statusCode?: unknown` em `FakeError` (`fake-supabase.ts:18`) e no tipo do duplo.
- **D6 (piso de cobertura):** `coverage-floor.json` sem mudança e sem entrada em `porArquivo` (recomendado; 100% do arquivo novo vem do próprio teste) ou entrada nova em 95/90/100?
- **D7 (estimativa):** manter 0,25 d.

## Validação do `@po` (Pax, 2026-12-08)

**Veredito: GO, 9/10.** Status Draft → Ready. As decisões abertas acima estão fechadas em "Decisões do `@po`" (abaixo), que prevalecem; ACs, mutantes, tarefas e File List já foram ajustados nesta validação.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título e objetivo claros | 1 | Dois achados low do mesmo gate, uma linha de rota, uma função |
| 2 | Descrição completa (problema, estado atual) | 1 | Reprodução por execução refeita pelo `@po` (abaixo): os 8 valores estranhos chegam crus ao log; Q20 invisível para a suíte |
| 3 | Critérios de aceite testáveis | 0,5 | Literais, argumentos crus do `console.error`, `deepEqual` do corpo. Três ajustes nesta validação: AC2 ganha as amostras que matam o M13 (`A-z` sobrevivia, medido); AC8 tinha frase contraditória sobre o `NoSuchBucket` (dizia vermelho e verde); AC7 sem a exceção do tipo (D5) |
| 4 | Escopo dentro e fora definido | 1 | Só `:151` e o `import`; o `if (storageError) {` fica; os outros 19 pontos vão para a B-100 |
| 5 | Dependências mapeadas | 1 | B-39 no `main`; ordem com a B-57 decidida (D3) |
| 6 | Estimativa compatível | 1 | 0,25 d: função de 3 linhas, uma linha de rota, dois arquivos de teste (o `@po` escreveu a versão descartável em menos que isso) |
| 7 | Valor claro | 1 | Fecha SEC-RF18-01 e TEST-RF18-01; nada muda para o usuário |
| 8 | Riscos documentados | 1 | Falso `UNKNOWN`, teste pela razão errada, harness tipado, conflito com a B-57, contagem |
| 9 | Critério de pronto | 1 | AC8 (falha antes, passa depois), AC9 (mutantes), AC10 (gate e cobertura), AC11 (invisíveis) |
| 10 | Alinhamento com plano, achado e fatos do código | 0,5 | Meio ponto a menos: "Outros pontos" afirmava que os códigos do banco vêm de "outra origem, sem o caminho de gateway"; por leitura do `postgrest-js` instalado isso não vale (D3). Plano e gate batem com o resto |

Total 9.

### Fatos conferidos pelo `@po` por execução (cópia `git archive HEAD` de `0f6f3f7` fora da árvore, `web/node_modules` por link, Node 22.23.5)

Saídas em `/tmp/claude-0/s/933048846366/scratchpad/po-b58/` (`q20-test.out`, `q20-lint.out`, `q20-tc.out`, `repro-before.out`, `mutants.out`, `fixed-test.out`, `fixed-lint.out`, `fixed-tc.out`; teste descartável `safe-log-code.test.ts` e os casos de rota acrescentados só na cópia).

- **Log de hoje grava o `statusCode` como veio:** com a rota de `f1d4375`, os argumentos crus do `console.error` trazem `code: 'XXXX…'` (300 caracteres), `code: 'clinics/aaaa/laudos/bbbb/original.pdf'`, `code: 'Object not found'`, `code: '500\nlinha'`, `code: { … }`, `code: [ … ]` e `code: 500` (número). Confirmado.
- **Q20 (`if (storageError && storageError.message) {` na `:150`):** `npm test` **1962/1962**, "Piso de cobertura: OK."; `lint` saída 0; `typecheck` saída 0. Restaurada, `cmp` igual. Confirmado.
- **`RegExp.test` converte o argumento:** `re.test(['500'])` `true`, `re.test(500)` `true`, `re.test({ toString() { return '500' } })` `true`, `re.test('500\n')` `false`; `toString` que lança e `Symbol` fazem o `test` lançar (`TypeError` no símbolo). Confirmado.
- **`statusCode` só é logado em `:151`:** `grep -rn statusCode web/src` fora de teste devolve só essa linha. Confirmado.
- **Desenho A aplicado na cópia** (função, `import` e `:151`): `git diff -U0` da rota mostra exatamente 1 `import` e 1 linha trocada (AC6). Com a rota de hoje e a função presente, **8 vermelhos em 64**, exatamente os 8 do AC3; AC4 e AC5 verdes (AC8). Com a rota corrigida, 64/64. Suíte inteira **1975/1975**, "Piso de cobertura: OK.", `safe-log-code.ts` 100,00 / 100,00 / 100,00; `lint` e `typecheck` saída 0, **com o cast `as never` nos testes** (D5).
- **Mutantes do `@po`, um por vez** (só os dois arquivos de teste, 64 testes; restaurado e `cmp` igual depois de cada um):

| Mutante | Resultado | Quem matou |
|---|---|---|
| regex sem `^` nem `$` (e só sem `^`, e só sem `$`) | morto (5 vermelhos cada) | AC2 e AC3 (300, espaço, path, quebra) |
| `{0,32}` | morto (2) | AC2 (`''`) e o caso antigo `(AC3) statusCode vazio` |
| `\w` sozinho no lugar da classe | morto (1) | AC1 (`'a.b-c'`) |
| `[\w.-]` no lugar da classe | **vivo, equivalente** (64/64) | sem `u`, `\w` é `[A-Za-z0-9_]` |
| `String(value)` antes do `typeof` | morto (7) | AC2, AC3 (lista, número, `toString` que lança), AC5 caso 2 e os antigos (b) e (c) |
| truncar em 32 em vez de `UNKNOWN` | morto (2) | AC2 (33 e 300) e AC3 (300) |
| `Number.isInteger` aceito | morto (2) | AC2 e AC3 (`500` numérico) |
| `A-z` no lugar de `A-Za-z` | **vivo** com as amostras do rascunho; **morto** com `'a[0]'`, `'x^y'`, `` 'a`b' ``, `'a\\b'` | AC2 ajustado |
| `{1,33}` / `{1,31}` | mortos (1 cada) | AC2 (33) / AC1 (32) |
| flag `m` | morto (2) | AC2 e AC3 (quebra de linha) |
| Q20 (`storageError && storageError.message`) | morto (2) | AC5, os dois casos |
| `if (storageError && (storageError.message \|\| storageError.statusCode))` | morto (1) | só AC5 caso 2 |
| rota volta ao `\|\| 'UNKNOWN'` | morto (8) | AC3, os 8 |

### Divergências do `@sm` conferidas

1. "Falha antes" não vale para `message` vazia: **confirmada** (AC5 verde com a rota de hoje; vermelho só sob Q20).
2. A linha B-58 não diz onde fica a validação: **confirmada**; fechada pela D1.
3. A linha só pensa em string: **confirmada** (`handleError`, `storage-js` 2.105.4 `dist/index.mjs:308-320`, lê `err?.statusCode` do JSON; número, lista e objeto chegam ao log, medido).
4. Números de linha do gate defasados: **confirmada** (tipo do duplo em `:752`, array em `:753-758`; o gate cita `:747-752`).
5. "Pode ir junto da B-40": **confirmada**, B-40 Concluída (`REL-FIX-019` Done, plano `:100`).
6. Total de testes: **confirmada** (gate `post_merge` 1269; base medida 1962).
7. `|| 'UNKNOWN'` só trata falso: **confirmada** por leitura e pela medição acima.

## Decisões do `@po` (2026-12-08; prevalecem)

- **D1 — Desenho A**, `web/src/lib/safe-log-code.ts` com `safeLogCode`, exatamente o código da seção "Desenho". Razão: testável sem a rota, reaproveitado pela B-57 e pela B-100, não mexe no piso de funções de `src/app/api/**` (folga 1,12 ponto).
- **D2 — Não string vira `UNKNOWN`, inclusive inteiro.** Razão: o `storage-js` entrega texto quando o serviço não manda código (`status + ""`); uma regra só, reaproveitada sem variante; o status HTTP numérico continua no próprio erro e não é objetivo desta story logá-lo. M15 prende a decisão.
- **D3 — (a) Ordem: B-58 antes da B-57.** A B-57 só importa `safeLogCode`; se a B-57 for rascunhada antes do merge desta, ela declara dependência da B-58 e não cria outra regra. **(b) Abrir a B-100, baixa prioridade, dependente da B-58.** Razão: o argumento do rascunho para deixar o banco de fora ("outra origem, sem o caminho de gateway") **não se sustenta**: no `@supabase/postgrest-js` 2.105.4 instalado, `processResponse` faz `error = JSON.parse(body)` para qualquer resposta não ok (`dist/index.mjs:373`) e entrega esse objeto como `error`, sem conferir `code`. Um proxy ou gateway que responda JSON com `code` em texto livre ou objeto leva isso ao log pelos mesmos 20 pontos, a mesma classe do SEC-RF18-01. Conferidos um a um pelo `@po` em `f1d4375` (todos dentro de `console.error`): `results-local` `:77`, `:116`, `:136`, `:183`; `review` `:84`, `:126`; `review/reject` `:64`, `:94`; `abandon` `:62`; `reserve` `:65`; `status` `:40`; `pets/[id]/obito` `:86`, `:129`; `lab/pacientes/[petId]/exames-manuais` `:77`, `:94`, `:122`; `lab/export` `:108`, `:130`; `cron/purge-claim-events` `:56`; `cron/recover-laudo-claims` `:75`. Vinte pontos em onze arquivos. Fica **fora** desta story (os quatro de `results-local` inclusive), para manter o AC6 em uma linha.
- **D4 — Nome:** `safe-log-code.ts` e `safeLogCode`, como proposto.
- **D5 — Cast local `as never`** no `error` devolvido pelo duplo, nos casos novos. `fake-supabase.ts` e o tipo `StorageErrorDouble` não mudam (AC7 só com `+`). Conferido: `typecheck` e `lint` saída 0 com o cast.
- **D6 — `tests/coverage-floor.json` não muda**, sem entrada em `porArquivo`. Medido: o arquivo novo sai com 100% pelo próprio teste e o piso dos dois escopos segue OK.
- **D7 — Estimativa: 0,25 d**, mantida.

Ajustes feitos nesta validação: AC2 (quatro amostras novas), AC7 (sem exceção), AC8 (frase do controle), tabela de mutantes (M5 esclarecido com o equivalente, M13 a M15 novos, nota do M-R4), tarefa dos mutantes (M1 a M15), File List (B-100 definida), nota de correção em "Outros pontos". Fora disso, o rascunho fica como o `@sm` escreveu.

## Texto proposto para o plano

Linhas em `docs/plano-conclusao-2026-12.md`, 6 colunas. O `@po` não edita o plano; o orquestrador aplica. **B-58** (`:118`) corrigida no critério (divergência 1: o caso de `message` vazia não falha antes) e no texto (onde fica a regra, valor não string):

| B-58 | `results-local` (`web/src/app/api/laudos/[id]/results-local/route.ts`), pendências low do gate da `REL-FIX-018` (story `REL-FIX-045`, GO 9/10 do `@po`): (1) SEC-RF18-01: o log do 503 leva o `statusCode` do storage sem conferir a forma do valor (a biblioteca o lê do JSON de erro do serviço, sem tipo nem tamanho garantidos; texto longo, path, objeto, lista e número chegam ao log, medido); aceitar só string curta (letras, dígitos, `_`, `.`, `-`, até 32 caracteres) e usar `UNKNOWN` no resto, inclusive em qualquer valor não string, por uma função em `web/src/lib/safe-log-code.ts` que a B-57 e a B-100 reaproveitam; (2) TEST-RF18-01: falta o caso de erro do storage com `message` vazia (a reescrita `storageError && storageError.message` passa com a suíte verde e devolveria o erro ao 409). Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-39 | 0,25 d | Teste que falha antes e passa depois: `statusCode` fora do padrão (texto longo, path, objeto, lista, número) vira `UNKNOWN` no log; teste novo de erro com `message` vazia responde 503 (já passa hoje e falha sob a reescrita `storageError && storageError.message`); `lint`, `typecheck` e `test` verdes |

Linha nova **B-100** (D3), depois da última linha da tabela:

| B-100 | Rotas (`web/src/app/api/**`), código do erro do banco no log sem conferir a forma (origem: D3 do `@po` na `REL-FIX-045`, mesma classe do SEC-RF18-01): o `@supabase/postgrest-js` 2.105.4 entrega como `error` o JSON da resposta de erro sem conferir (`dist/index.mjs:373`), então um proxy ou gateway que responda JSON com `code` em texto livre ou objeto leva isso ao log. Vinte pontos em onze arquivos (linhas em `f1d4375`): `laudos/[id]/results-local` `:77`, `:116`, `:136`, `:183`; `laudos/[id]/review` `:84`, `:126`; `laudos/[id]/review/reject` `:64`, `:94`; `laudos/[id]/abandon` `:62`; `laudos/reserve` `:65`; `laudos/[id]/status` `:40`; `pets/[id]/obito` `:86`, `:129`; `lab/pacientes/[petId]/exames-manuais` `:77`, `:94`, `:122`; `lab/export` `:108`, `:130`; `cron/purge-claim-events` `:56`; `cron/recover-laudo-claims` `:75`. Usar a `safeLogCode` da `REL-FIX-045` em cada ponto. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-58 | 0,5 d | Teste que falha antes e passa depois em cada rota: `code` fora do padrão (texto longo, path, objeto) vira `UNKNOWN` no log; código do Postgres ou do PostgREST (`23505`, `PGRST116`) continua no log; `lint`, `typecheck` e `test` verdes |

Nota ao orquestrador (sem texto de linha, fora do pedido): ao abrir a B-57, a coluna de dependência dela passa de `—` para `B-58` (D3a).

## Registro do `@sm`

Lista de conferência `story-draft-checklist` (seções 1 a 5; a 6, CodeRabbit, é condicional e as stories deste projeto não a usam): (1) objetivo, origem e dependências: sim; (2) arquivos, interfaces e exceções ao padrão: sim (arquivo novo em `src/lib` e por quê); (3) ACs testáveis e rastreáveis ao gate: sim (AC3 ao SEC-RF18-01, AC5 ao TEST-RF18-01), com a divergência "falha antes" explicada; (4) tarefas em ordem TDD: sim; (5) riscos, fora de escopo e não conferido: sim. Não existe `accumulated-context.md` neste repositório; a coerência com as vizinhas vem da `REL-FIX-018`, da `REL-FIX-040` (formato) e do gate. Reprodução por execução em cópia `git archive HEAD` fora da árvore; a árvore do worktree não foi editada além desta story. `[AUTO-DECISION]` desenho A em `src/lib` (reason: reuso pela B-57 e folga de funções do piso de `src/app/api/**`); `[AUTO-DECISION]` não editar o plano nem criar B-100 agora, só propor o texto (reason: o `@po` decide na D3).

## Dev Agent Record (Dex, `@dev`, 2026-12-08)

**Agente:** Dex (`@dev`), modo YOLO, TDD. Worktree na branch `local/b58`, base `main` `136d8b7`; Node 22.23.5. Saídas em `/tmp/claude-0/s/933048846366/scratchpad/dev-b58/` (`base-test.out`, `red-1-no-module.out`, `red-2-stub.out`, `green.out`, `mutants.out`, `mutants-r7-r8.out`, `mutants-final.out`, `equiv.mjs`, `equiv.out`, `gate-*.out`). Toda mutação em cópia `git archive HEAD` fora da árvore (`dev-b58/copy`, com `git init` próprio para conferir `git status --porcelain`), `web/node_modules` por link.

### Commits

| Hash | Mensagem |
|---|---|
| `933f638` | `test(laudos)`: vermelho, AC1 a AC5 |
| `3a51561` | `fix(laudos)`: `safeLogCode` e a linha do log da rota |
| `5b9555d` | `test(laudos)`: reforço do AC2 (`'a/b'` e `'a:b'`), mata M5 com `/` e `:` |
| (este) | `docs(story)`: este registro |

### Base, vermelho e verde (por execução)

- **Base `136d8b7`:** `npm test` **1969/1969**, "Piso de cobertura: OK." (`src/lib/**` 94,92 / 94,35 / 95,02; `src/app/api/**` 93,92 / 91,65 / 95,12). O `main` andou desde o levantamento (`f1d4375`, 1962): os números da base acima são os desta árvore.
- **Vermelho 1 (sem o módulo):** os dois arquivos, **9 vermelhos em 63**: o arquivo `safe-log-code.test.ts` inteiro (`ERR_MODULE_NOT_FOUND`) e os 8 valores estranhos do AC3 (300 caracteres, path sintético, texto com espaço, quebra de linha, objeto, lista, número `500`, `toString` que lança). Verdes: o controle `NoSuchBucket` (AC4), os dois casos de `message: ''` (AC5) e todos os antigos.
- **Vermelho 2 (função devolvendo `''`, em cópia):** **42 vermelhos em 97**: os 7 aceitos do AC1, os 27 recusados do AC2 e os mesmos 8 do AC3. É também o AC8 (função presente e rota de hoje = M-R1: exatamente os 8 do AC3 vermelhos).
- **Verde:** os dois arquivos **97/97** (99/99 depois do reforço).

### Mutantes (um por vez, em cópia; `cmp` igual e `git status --porcelain` limpo depois de cada um; `falhas/testes` dos dois arquivos, 99 testes)

| Id | Mutante | Resultado | Quem matou (resumo) |
|---|---|---|---|
| M1 | sem `typeof` | morto 13/99 | AC2 (`undefined`, `null`, `500`, `true`, `['500']`, `toString` `'500'`, `toString` que lança, símbolo), AC3 (número, `toString` que lança), antigos (b) e (c) e AC5 caso 2 (`undefined` vira `'undefined'`) |
| M2 | sem `^` e `$` / só sem `^` / só sem `$` | mortos 22 / 17 / 21 | AC2 e AC3 (300, path, espaço, quebra, controles) |
| M3 | `{1,33}` / `{1,31}` | mortos 1 / 1 | AC2 33 caracteres / AC1 32 caracteres |
| M4 | `{0,32}` / `*` | mortos 2 / 6 | AC2 vazio e o antigo `(AC3) statusCode vazio`; `*` também 300 e 33 |
| M5 | `+\s` / `+/` / `+:` / `+@` / `\w` sozinho | mortos 6 / 1 / 1 / 1 / 2 | espaço; `'a/b'` (reforço); `'a:b'` (reforço); e-mail; `'a.b-c'` e 32 |
| M5 | `[\w.-]` | **vivo, equivalente** (0/99) | sem a flag `u`, `\w` é `[A-Za-z0-9_]`; `equiv.mjs`: 0 divergências em 4650 amostras (pontos de código até U+02FF e terminadores de linha, sozinhos, cercados, 32 e 33 vezes) |
| M6 | sem `_` / sem `.` / sem `-` | mortos 2 / 2 / 2 | `'Not_Found'`, `'a.b-c'`, 32 caracteres |
| M7 | flag `m` | morto 3 | AC2 (`'500\n'`, linha forjada), AC3 quebra de linha |
| M7 | flag `s` | **vivo, equivalente** (0/99) | `s` só muda o `.` fora de classe, e a regex não tem nenhum (o `.` está dentro de `[...]`); `equiv.mjs`: 0 divergências |
| M8 | `.trim()` | morto 3 | `' 500'`, `'500 '`, `'500\n'` |
| M9 | truncar em 32 | morto 4 | AC2 33 e 300, AC3 300 |
| M10 | fallback `''` / `'unknown'` / `undefined` | mortos 41 / 41 / 41 | todos os recusados, AC3 e os antigos (b), (c) e vazio |
| M11 | só maiúsculas | morto 6 | `'NoSuchBucket'` (AC1 e AC4), `'Not_Found'`, `'a.b-c'`, `'x'`, 32 caracteres |
| M12 | `toLowerCase()` | morto 4 | `'NoSuchBucket'` (AC1 e AC4), `'Not_Found'`, 32 |
| M13 | `A-z` | morto 4 | `'a[0]'`, `'x^y'`, `` 'a`b' ``, `'a\\b'` |
| M14 | `String(value)` antes do `typeof` | morto 12 | AC2 (`undefined`, `null`, `500`, `true`, `['500']`, os dois `toString`), AC3 (número, `toString` que lança), antigos (b) e (c), AC5 caso 2 |
| M15 | inteiro aceito | morto 2 | `500` numérico (AC2 e AC3) |
| M-R1 | volta ao `\|\| 'UNKNOWN'` | morto 8 | AC3, os 8 |
| M-R2 | Q20 `storageError && storageError.message` | morto 2 | AC5, os dois casos (409 em vez de 503) |
| M-R3 | `message !== ''` / `Boolean(message)` / `typeof message === 'string' && message` / `message?.length` | mortos 2 / 2 / 2 / 2 | AC5, os dois casos |
| M-R4 | `message \|\| statusCode` | morto 1 | só AC5 caso 2 (`StorageUnknownError`, `message: ''`, sem código) |
| M-R5 | `safeLogCode(message)` / `safeLogCode(name)` | mortos 16 / 16 | laço antigo, AC6 e `invariante 7` da REL-FIX-018 (`'500'`, `'404'`), AC5 caso 1, os 8 do AC3 e AC4 `NoSuchBucket` |
| M-R6 | segundo `console.error` sem a função | morto 17 | "exatamente uma linha" e o `captured` cru |
| M-R7 | valor estranho vira 500 / 409 | mortos 8 / 8 | status do AC3 |
| M-R8 | sem `console.error` | morto 17 | `captured` e `logs` do laço |

Vivos não equivalentes: **nenhum**. Os M5 com `/` e `:` sobreviviam com as amostras do AC2 (o path sintético tem 37 caracteres e caía pelo tamanho; não havia amostra com `:`); reforçados em commit separado (`5b9555d`) com `'a/b'` e `'a:b'`, sem mudar AC. Equivalentes: `[\w.-]` (já previsto) e a flag `s` (nova, justificada acima).

### Gate local (raiz do worktree, depois do `fix` e do reforço)

- `npm run lint` saída 0; `npm run typecheck` saída 0; `npm run check:migrations` saída 0 ("Migration integrity PASS: 45 active file(s)").
- `npm test`: **2017/2017** (base 1969, +48: 37 da função e 11 da rota; 0 `skipped`, 0 `todo`), "**Piso de cobertura: OK.**"; `src/lib/**` 89/95 arquivos, 94,93 / 94,36 / 95,03 (piso 93/92/92); `src/app/api/**` 21/21, 93,92 / 91,64 / 95,12 (piso 91/84/94); `safe-log-code.ts` **100,00 / 100,00 / 100,00**.
- AC6: `git diff -U0` da rota contra `136d8b7` = 1 `import` + 1 linha trocada (a do `console.error` do storage); `if (storageError) {` e os outros `console.error` intactos.
- AC7: `git diff -U0` de `api-handlers-laudos.test.ts` só com `+` (0 linhas removidas); `StorageErrorDouble`, `FakeError` e `web/tests/unit/support/` sem mudança; não string pelo cast local `as never` (D5).
- `git diff 136d8b7 -- web/src` só a rota e o arquivo novo; `.github`, `supabase`, `web/tests/coverage-floor.json` sem diff (D6).
- AC11: `rg -nP` de invisíveis e controles (faixa C0, C1, espaços e marcas de largura zero, BOM, seletores de variação) nos cinco arquivos tocados: nenhuma ocorrência; controles e não ASCII das amostras só por escape `\u` (`'café'`, `'５００'`); amostras sintéticas; nenhum `console.*` novo em produção.
- `check:predeploy`: não rodado (recomendado, não obrigatório no AC10).

### Decisões e desvios

- `[AUTO-DECISION]` Um `test()` por amostra no `safe-log-code.test.ts` (rótulo próprio no nome do teste e na asserção), em vez de um laço dentro de um único teste (reason: o vermelho e o mutante apontam a amostra exata).
- `[AUTO-DECISION]` AC3 e AC4 num laço irmão (`STRANGE_STATUS_CODES`) com captura crua do `console.error`, como o teste do `invariante 7`; AC5 como duas entradas novas em `LOCAL_STORAGE_ERRORS` (reason: o AC5 pede as mesmas asserções do laço que já existe; diff só com `+`).
- Desvio de número: a base desta árvore é 1969, não 1962 (o `main` andou entre o levantamento e a implementação).
- Desvio de amostra: AC2 ganhou `'a/b'` e `'a:b'` (reforço por mutante vivo, permitido pelo AC9); nenhum AC alterado.
- O `origin/main` local já está em `6e867d3` (PR #107), à frente da base `136d8b7`; não rebaseei (fora do meu escopo). `git diff origin/main -- web/src` também mostra só a rota e o arquivo novo.

### File List (implementada)

- `web/src/lib/safe-log-code.ts` (novo)
- `web/src/app/api/laudos/[id]/results-local/route.ts` (`import` e a linha do `console.error` do storage)
- `web/tests/unit/safe-log-code.test.ts` (novo: AC1 e AC2, mais o reforço)
- `web/tests/unit/api-handlers-laudos.test.ts` (AC3, AC4 e AC5; só acréscimo)
- `docs/stories/REL-FIX-045.codigo-do-storage-validado-no-log-do-results-local.md` (esta story)

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-08 | 0.1 | Rascunho (Draft) a partir do item B-58: reprodução por execução (log aceita texto longo, path, objeto, lista e número; a reescrita Q20 deixa 1962/1962, lint e typecheck verdes e devolve 409), desenho A recomendado, 11 ACs, 12 mutantes da função e 8 da rota, 7 decisões para o `@po` | River (`@sm`) |
| 2026-12-08 | 0.2 | Validação do `@po`: GO 9/10, Draft → Ready. Reprodução, Q20 (1962/1962, `lint` e `typecheck` 0), `RegExp.test` e o `grep` refeitos por execução; desenho A aplicado em cópia (1975/1975, 100% do arquivo novo); 16 mutantes próprios, `[\w.-]` equivalente e `A-z` vivo até as amostras novas do AC2; D1 a D7 fechadas, D3 abre a B-100 (o `postgrest-js` também entrega o JSON de erro sem conferir); AC2, AC7, AC8, mutantes (M13 a M15), tarefa e File List ajustados; texto do plano para B-58 e B-100 | Pax (`@po`) |
| 2026-12-08 | 0.3 | Implementação do `@dev`: `safeLogCode` em `web/src/lib/safe-log-code.ts`, `import` e uma linha na rota; testes AC1 a AC5 (vermelho 9/63 sem o módulo, 42/97 com a função devolvendo `''`; verde 99/99); 42 mutantes um por vez, nenhum vivo não equivalente (M5 com `/` e `:` reforçados com `'a/b'` e `'a:b'`; flag `s` declarada equivalente); gate local `lint`, `typecheck`, `check:migrations` 0, `npm test` 2017/2017 e "Piso de cobertura: OK.", `safe-log-code.ts` 100%. Status Ready → Ready for Review | Dex (`@dev`) |
| 2026-12-08 | 1.0 | PR #109 mesclado (`ff2d800`); CI do PR: run `47980901694` (`pull_request`, cabeça `ccb425d`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2024 testes, `src/lib/**` 94.93%, 94.36% e 95.03% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.64% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47981869166` (`push`, `ff2d800`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2024 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment rate limited — retry in 24 hours* (03:49 UTC), sem publicação; produção segue em `6e867d3`, **sem esta mudança de log do servidor**, que entra no próximo deploy aceito. Plano atualizado (B-58 Concluída; linha nova B-100); anotação de fechamento no gate da REL-FIX-018. Status: Done | orquestrador (@devops) |

## QA Results

**Gate:** `docs/qa/gates/REL-FIX-045-codigo-do-storage-validado-no-log-do-results-local.yml` · **Veredito: PASS** · `@qa` (Quinn), 2026-12-08, iteração 1, cabeça `78ae311` contra a base `c64e0c4`.

**Cumprido (AC1 a AC11, refeito em cópias `git archive` fora da árvore):**

- **Escopo e segurança:** em `web/src` só a rota (um `import` e a linha do `console.error` do storage) e `safe-log-code.ts`; `.github`, `supabase`, `coverage-floor.json` e `tests/unit/support` sem diff; testes só com `+`, sem `skip`/`only`/`todo`; status, corpo, cabeçalhos e fluxo do 503 iguais; nenhum service role novo; o único log tocado grava só código de forma válida ou `UNKNOWN`; 0 invisíveis e 0 controles literais.
- **Vermelho e verde:** testes da cabeça sobre o código de `c64e0c4`: 9 em 63 (o arquivo da função e os 8 do AC3); com a função e a rota antiga, 8 em 99, exatamente os 8 do AC3; AC4 e AC5 verdes; cabeça 99/99.
- **Mutantes:** os 42 da story (M1 a M15, M-R1 a M-R8, Q20) morrem um por um, menos os 2 equivalentes declarados (`[\w.-]` e flag `s`), conferidos por força bruta (6.686.720 amostras, 0 divergências). Dos 26 próprios do `@qa`, 21 morrem, 4 são equivalentes (Q12 só no que importa) e 1 vive (Q05).
- **Ataque direto:** 399.658 amostras contra a função (objeto `String`, `Symbol`, `Proxy`, getter e `toPrimitive` que lançam, `BigInt`, todo o BMP, pares UTF-16 no limite de 32, repetições sem estado de `lastIndex`, fuzz): 0 falhas, nunca lança. Na rota, os mesmos valores dão 503 e `{ code: 'UNKNOWN' }` cru.
- **Gate local:** `lint` 0, `typecheck` 0, `npm test` 2017/2017 (base 1969 + 48), "Piso de cobertura: OK.", `safe-log-code.ts` 100/100/100, `check:migrations` PASS.
- **Desvios do `@dev`:** `'a/b'` e `'a:b'` a mais e a flag `s` equivalente, aceitos.

**Achados (low, não bloqueantes; propostos para a B-100):**

- **TEST-RF45-01:** o mutante que aceita objeto `String` (Q05) passa `npm test`, `lint` e `typecheck`; falta a amostra `new String('500')` no AC2. O código entregue está certo e não há caminho em produção.
- **DOC-RF45-01:** o comentário do teste e o Dev Agent Record dizem que o não ASCII entra por escape `\u`, mas `'café'` e os dígitos de largura total estão literais (visíveis; o AC11 só pede escape para controle).

**Produção:** nada visível para o usuário muda; só o gate normal depois do merge. **Condição:** COND-RF45-01, CI do PR verde na cabeça mesclada. **Status:** segue Ready for Review; o Done fica para depois do merge.
