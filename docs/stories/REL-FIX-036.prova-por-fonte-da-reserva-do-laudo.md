# REL-FIX-036 — Prova por fonte da reserva do envio de laudo: fechar os caminhos crus que o AC13 da `REL-FIX-033` deixou passar (B-87)

**Status:** Done (2026-12-08; mesclada pelo PR #102, merge `417ed2b`; gate do `@qa` PASS; CI do PR: run `47963223777` (`pull_request`, cabeça `c489823`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1900 testes, `src/lib/**` 94.89%, 94.34% e 94.88% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC), um arquivo de teste existente; nenhum código de aplicação muda · **Data:** 2026-12-07
**Origem:** item **B-87** de `docs/plano-conclusao-2026-12.md:140`, que nasceu da pendência **TEST-RF33-04** (low, não bloqueante) da iteração 2 do gate `docs/qa/gates/REL-FIX-033-error-vazio-do-servidor-no-lancamento-manual-e-na-reserva-do-envio-de-laudo.yml` (`:384-404`) e do limite **L-B73-2** da story `docs/stories/REL-FIX-033.error-vazio-do-servidor-no-lancamento-manual-e-na-reserva-do-envio-de-laudo.md` (Done, mesclada).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** o plano diz **0,05 d**, que só cabe na regex endurecida (alternativa R), que deixa **9 dos 16** caminhos crus medidos que passam hoje sem acusação. O desenho recomendado (AST, alternativa A+S) custa **0,15 d**, o mesmo da `REL-FIX-035`, que também usa AST num teste de fonte (decisão D1 abaixo). **Decisão do `@po` (D1, D6): A+S endurecido (nomes protegidos e sumidouro fechado, AC3 (b) e (c) e AC12), 0,2 d.**
**Dependência:** B-73 (`REL-FIX-033`, Done, mesclada; o teste e o módulo `web/src/lib/lab/server-error-text.ts` já estão em `main`). Árvore do levantamento: `main` em `256e53e`, worktree `local/b87`. **Não depende** da B-84 (`REL-FIX-035`, branch `local/b84`, ainda sem merge): ela é só referência de método (AST com o `typescript` do projeto); os dois PRs não tocam os mesmos arquivos de teste (ver Riscos).
**Como foi conferido:** tudo abaixo por **leitura** nesta árvore, mais **execução** em **cópias** descartáveis (`git archive HEAD`), fora da árvore, em `/tmp/claude-0/s/933048846366/scratchpad/sm-b87/` (`variantes.py`, `variantes2.py`, `roda.sh`, `monta.py`, `prototipo.mts`, `regex-endurecida.mts`): cada caminho cru foi aplicado **sozinho** em `LaudoUploader.tsx` da cópia e rodado contra `tsc --noEmit`, `eslint` (do arquivo alterado e do teste), o arquivo `server-error-text.test.ts` inteiro e a **suíte inteira** (`node scripts/run-unit-tests.mjs`, com o piso de cobertura). Os dois desenhos foram **prototipados fora da árvore** (não são o código do `@dev`). **Não foram rodados:** lint e typecheck da árvore inteira, navegador, E2E, CI. **Nenhum arquivo da árvore de trabalho foi alterado além desta story.**

## Problema

### Em linguagem simples

No envio de laudo (PDF) pela área profissional, antes de mandar o arquivo o navegador pede ao servidor uma "reserva". Se o servidor recusa, devolve uma explicação, e a tela a mostra num alerta vermelho. Se o servidor recusar **sem explicação** (campo vazio) ou com uma explicação **só de espaços**, o alerta some ou aparece em branco, e a pessoa não sabe o que houve. A `REL-FIX-033` corrigiu isso: a tela só usa a explicação do servidor se ela tiver texto de verdade; senão mostra a frase fixa "Não foi possível enviar o PDF. Verifique sua conexão e tente novamente.".

Para que a correção não se perca num ajuste futuro do componente, a `REL-FIX-033` também escreveu um **teste que lê o código** do componente (ele não abre a tela) e reprova se alguém criar outro caminho que leve a explicação crua do servidor até o alerta. Esse teste tem **furos**: o `@qa` achou três na revisão e, nesta story, medi mais. Um furo é um jeito de escrever o mesmo defeito que o teste não percebe, e a suíte inteira continua verde. **Hoje nenhum caso existe** (o código atual está certo e o app se comporta bem): o risco é uma mudança futura reabrir o defeito sem que nenhum teste reclame, num fluxo de laudo clínico.

Esta story **só fortalece o teste**: não muda a tela, nenhum texto e nenhum comportamento. O que muda é que um ajuste futuro que reabra o defeito passa a ser barrado pelo CI.

### No código (conferido por leitura em `256e53e`)

`web/src/components/lab/LaudoUploader.tsx`, função `handleUpload`, dentro de `startTransition`:

```
:370  const reserveRes = await fetch('/api/laudos/reserve', {...})
:376  const reserveBody = await reserveRes.json().catch(() => null) as { ok?, laudoId?, storagePath?, bucket?, error? } | null
:384  if (reserveRes.status === 401) { throw new LaudoUserError('Sessão expirada. Faça login novamente.') }
:387  if (!reserveRes.ok || !reserveBody?.ok || !reserveBody.laudoId || !reserveBody.storagePath) {
:388    throw new LaudoUserError(
:389      usableServerErrorText(reserveBody?.error) ?? GENERIC_UPLOAD_ERROR,
:390    )
:393  reservedLaudoId = reserveBody.laudoId   :394 reserveBody.storagePath   :395 reserveBody.bucket
```

- O `error` do servidor só deve chegar a `LaudoUserError` por `usableServerErrorText(reserveBody?.error)` (`:389`); `GENERIC_UPLOAD_ERROR` está em `:45`. `LaudoUserError` é construído em quatro pontos (`:362`, `:385`, `:388`, `:407`) e a mensagem vira o alerta em `:418` (`setErrorMsg(err instanceof LaudoUserError ? err.message : GENERIC_UPLOAD_ERROR)`).
- O teste que vigia isso é `web/tests/unit/server-error-text.test.ts` (18 testes hoje): o AC6 (`:369-382`, contagens exatas), o **AC13** (`:432-447`, lista fechada de usos do **nome** `reserveBody` por regex) e o AC14 (`:452-458`). O limite **L-B73-2** está no comentário do topo (`:18-34`).
- **Onde está o furo.** O AC13 só enxerga o **nome** `reserveBody`. Quem guarda o corpo da resposta (ou a própria resposta) em **outro nome**, ou lê por um **método**, não aparece na contagem, e o `error` cru chega a `LaudoUserError` sem passar por `usableServerErrorText`. A regex de "outros campos" (`:436`) também conta **método** (`reserveBody?.valueOf()`) como campo que não é `error`.

### Reprodução por execução (cada caminho sozinho, em cópia da árvore)

Cada linha é uma alteração isolada de `LaudoUploader.tsx` que, num `if (reserveRes.status === 409)` novo antes do `if` atual, joga o `error` **cru** em `new LaudoUserError(...)` (ou, na D14, em `setErrorMsg`). Resultado nas colunas: `tsc --noEmit`, `eslint` (arquivo alterado e teste), arquivo `server-error-text.test.ts` inteiro (18 testes) e suíte inteira (`npm test`, 1709 testes na base, com o piso). Coluna "hoje" = a suíte inteira **sem** nenhum teste novo. A linha BASE é o código sem alteração.

| Código | Caminho cru (cada um sozinho) | `tsc` | `eslint` | arquivo (18) | suíte inteira hoje | R | A | A+S |
|---|---|---|---|---|---|---|---|---|
| BASE | código de hoje, sem alteração | ok | ok | verde | verde (1709) | passa | passa | passa |
| C08 | JSON guardado em `corpoCru`, lido em `corpoCru?.error`; depois `const reserveBody = corpoCru` (a linha B-87) | ok | ok | verde | verde | acusa | ACUSA | ACUSA |
| C09 | `reserveBody?.valueOf() as {...}` guardado e lido em `.error` (a linha B-87; sem a asserção de tipo o `tsc` recusa) | ok | ok | verde | verde | acusa | ACUSA | ACUSA |
| C10 | segunda leitura por `reserveRes.clone().json()` (a linha B-87) | ok | ok | verde | verde | acusa | ACUSA | ACUSA |
| D01 | `reserveRes.text()` + `JSON.parse` no lugar de `.json()` | ok | ok | verde | verde | acusa | ACUSA | ACUSA |
| D02 | `.json()` mantido e segunda leitura por `reserveRes.text()` + `JSON.parse` | ok | ok | verde | verde | passa | ACUSA | ACUSA |
| D03 | `const { error } = await reserveRes.json()` extra, antes do atual | ok | ok | verde | verde | acusa | ACUSA | ACUSA |
| D04 | `const corpoCru = await reserveRes.json()`; `const { error } = corpoCru ?? {}`; `const reserveBody = corpoCru` | ok | ok | verde | verde | acusa | ACUSA | ACUSA |
| D05 | `const resposta = reserveRes`; `resposta.clone().json()` | ok | ok | verde | verde | passa | ACUSA | ACUSA |
| D06 | `const resposta = reserveRes`; `resposta.text()` + `JSON.parse` | ok | ok | verde | verde | passa | ACUSA | ACUSA |
| D07 | `lerErroDaResposta(reserveRes)`, função auxiliar do arquivo que lê o corpo | ok | ok | verde | verde | passa | ACUSA | ACUSA |
| D08 | `reserveRes.arrayBuffer()` decodificado e lido | ok | ok | verde | verde | passa | ACUSA | ACUSA |
| D09 | `new Response(reserveRes.body).json()` | ok | ok | verde | verde | passa | ACUSA | ACUSA |
| D10 | `(reserveBody?.valueOf() as {...} ou null)?.error` direto no `throw` | ok | ok | verde | verde | acusa | ACUSA | ACUSA |
| D11 | `(reserveBody as unknown as {...})?.toJSON?.()` | ok | ERRO | vermelho | vermelha (1) | acusa | ACUSA | ACUSA |
| D12 | `Response.prototype.json.call(reserveRes)` | ok | ok | verde | verde | passa | ACUSA | ACUSA |
| D13 | segundo `fetch` à mesma rota, `outraRes.json()` e `c?.error` em `LaudoUserError` | ok | ok | verde | verde | passa | passa | ACUSA |
| D14 | como D13, mas o corpo cru vai a `setErrorMsg(c?.error ?? ...)`, sem `LaudoUserError` | ok | ok | verde | verde | passa | passa | passa |
| L1 | legítima: campo novo | ok | ok | verde | verde | passa | passa | passa |
| L2 | legítima: reler campo | ok | ok | verde | verde | passa | passa | passa |
| L3 | legítima: throw uma linha | ok | ok | verde | verde | passa | passa | passa |
| L4 | legítima: campo no tipo | ok | ok | verde | verde | passa | passa | passa |


Leitura da tabela:

- **16 dos 17 caminhos passam hoje** em `tsc`, `eslint`, no arquivo de teste inteiro e na suíte inteira (1709 testes, piso OK): C08, C09, C10 (os três da linha B-87) e mais **13 que a linha não cita** (D02 a D10, D12 a D14 e D01). O que o AC13 de hoje deixa passar, portanto, é bem mais que três.
- **D11 é o controle:** `as unknown as` já é recusado pelo `eslint` do projeto (regra `no-restricted-syntax`, ITER-004 AC11) e a contagem do AC13 também o acusa. Está na tabela para mostrar que o método de medida acusa quando deve.
- **C09 precisa de asserção de tipo** para o `tsc` aceitar: `reserveBody?.valueOf()` devolve `Object`, e `.error` não existe nesse tipo. Escrita sem `as`, a linha B-87 não compila. Com `as {...}` passa (como o gate mediu).
- **R fecha 7 dos 16 buracos** e **deixa 9**: D02, D05, D06, D07, D08, D09, D12, D13 e D14. **A fecha 14** (deixa D13 e D14), **A+S fecha 15** (deixa só D14, declarado).
- **As quatro mudanças legítimas** do AC13 da `REL-FIX-033` (L1 a L4) passam em `tsc`, `eslint`, suíte e nos três desenhos. Um **comentário** novo que cite `reserveBody` (L5, só `tsc`, `eslint` e arquivo de teste rodados) **passa** no `tsc` e no `eslint`, mas **reprova hoje** o AC6 e o AC13 (2 testes vermelhos): falso positivo de hoje, o INFO-RF33-03 do gate, fica como está (D4).
- Nada rodou em tela: a tabela mede só se o **teste** acusa, não o efeito no alerta.

Por que isso importa (só o que foi medido pelo `@qa` na iteração 2, **não reexecutado** aqui): com `error: ''` numa recusa 409 o alerta some e, com só espaços, aparece em branco (`gate`, TEST-RF33-04). Nesta story não rodei o efeito de tela; rodei só se o teste acusa.

## Valor

Fecha a promessa que a `REL-FIX-033` fez no AC6 ("nenhum outro caminho leva o `error` cru a `LaudoUserError`") com prova que não depende do nome que a variável tem. Evita que uma refatoração do envio de laudo (por exemplo, ler a resposta de outro jeito) reabra, sem aviso, o alerta que some ou fica em branco. Custo: um arquivo de teste.

## Comportamento esperado

**Nenhum comportamento do app muda.** O código de `LaudoUploader.tsx` fica com diff vazio. O teste novo passa no código de hoje e reprova (cada um sozinho) os caminhos da tabela acima, **exceto** os declarados como limite (D14 e o que a seção "Fora de escopo" lista).

## Desenho proposto (e alternativas)

Todas as alternativas foram **prototipadas fora da árvore** (`regex-endurecida.mts`, `prototipo.mts`) e medidas nas mesmas 21 variantes (as 17 da tabela mais as quatro mudanças legítimas L1 a L4) e nos mutantes antigos do AC13 (`variantes2.py`). Nas colunas, R é a regex endurecida; A é o AST só da parte de uso (`reserveRes` e `reserveBody`); A+S é o A mais o sumidouro (todos desenhos prototipados, não código final).

| | Como prova | Caminhos crus acusados (dos 16 que passam hoje) | Mudanças legítimas | Custo (estimativa minha) |
|---|---|---|---|---|
| **R** (a regex endurecida da linha B-87) | `const reserveBody = await reserveRes.json()` exatamente uma vez; `reserveRes.json(` somado a `reserveRes.clone(` exatamente uma vez; a regex de campos passa a exigir nome **não seguido de `(`** | **7 dos 16** buracos (C08, C09, C10, D01, D03, D04, D10); deixa 9 | L1 a L4 passam | 0,05 d |
| **A** (AST, lista fechada de usos de `reserveRes` e `reserveBody`) | percorre a árvore sintática do componente: todo uso de `reserveRes` e de `reserveBody` tem de estar numa lista fechada | **14 dos 16** (deixa D13 e D14) | L1 a L4 passam | 0,1 d |
| **A+S (recomendada)**: A mais **sumidouro** | A, e todo argumento de `new LaudoUserError(` tem de ser de uma lista fechada (literal, `GENERIC_UPLOAD_ERROR`, `photoErrorMessage(...)`, ou a expressão da reserva) | **15 dos 16** (deixa D14) | L1 a L4 passam | 0,15 d |
| S sozinho | só o sumidouro | 15 dos 16 (deixa D14) | passam | 0,05 d |

**Por que não R.** A regex da linha fecha os três caminhos da linha (e quatro dos outros) e deixa **nove** dos 16 passarem, entre eles os mais próximos de código usual: guardar `reserveRes` num apelido e ler por `.clone()` ou `.text()` (D05, D06), passar a resposta a uma função auxiliar que lê o corpo (D07), ler o corpo uma segunda vez por `.text()` (D02), `.arrayBuffer()` (D08) ou `new Response(reserveRes.body)` (D09). A razão é estrutural: contar texto procura **nomes e métodos que alguém lembrou de listar**; a lista só cresce quando alguém acha o furo seguinte (a `REL-FIX-033` já precisou de uma iteração 2 por isso). A linha B-87 aceita R **ou** declarar os três no L-B73-2 com decisão do `@po`; os dois deixam o furo aberto.

**A e S se sobrepõem, e é honesto dizer isso.** Nas 17 variantes medidas, o sumidouro (S) sozinho acusa as mesmas 15 que o A+S, e o A sozinho acusa 14 (deixa D13). Mantenho os dois porque cada um falha de um jeito diferente: o A diz **onde** o corpo é lido (uma vez, em um lugar) e **quais campos** podem ser lidos, e a mensagem aponta o uso que saiu da lista; o S só olha o último passo e depende de uma lista de argumentos que cresce a cada `LaudoUserError` legítimo novo (falso positivo a cada um). S sozinho é a opção mais barata e de mesma cobertura medida: está na D3 como alternativa.

**Por que A+S.** Mesmo método da `REL-FIX-035` (AST com o `typescript` do projeto; precedente de leitura de fonte com `typescript` em `web/tests/unit/guardrails/erros-nos-componentes.test.ts`). Falha **fechada**: renomear `reserveBody` ou `reserveRes` reprova o teste e exige atualizá-lo (aceito). O AST ignora comentário, mas o AC6 e o AC13 existentes não (medido em L5), e esta story não os altera (D4); então o falso positivo do comentário continua como está.

### O desenho A+S em detalhe

Uma função pura, no próprio `server-error-text.test.ts`, `avaliarReserva(texto: string): string[]`, que recebe o **texto** do fonte e devolve a lista de violações (vazia = ok). Assim o mesmo código serve ao fonte real e a **mutações em memória** do fonte (ver AC6), sem arquivo temporário.

1. `ts.createSourceFile('LaudoUploader.tsx', texto, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)`; uma lista com todos os nós (como em `obito-error-vazio.test.ts` na `local/b84`).
2. **`reserveRes`:** exatamente uma declaração, `const`, inicializador `await fetch(...)`. Todo outro identificador `reserveRes` é o objeto de `.status` ou `.ok` (leitura) ou de `.json(...)` chamado. Exatamente **uma** chamada `reserveRes.json(`, e ela está no inicializador de `const reserveBody`, subindo só por `await`, `.catch(...)`, `as` e parênteses.
3. **`reserveBody`:** exatamente uma declaração `const`. Campos permitidos = os **membros do tipo literal** da própria declaração, menos `error`; acesso por `.campo` ou `?.campo`, de leitura, **não chamado** (método). Exatamente **um** acesso a `error`, e ele é o **único argumento** de `usableServerErrorText(`. Todo outro uso reprova: nome solto (apelido, `as`, `!`, `??`, espalhamento, desestruturação, argumento), colchete, atribuição, método (`valueOf`, `toJSON`).
4. **Sumidouro:** todo `new LaudoUserError(` tem como primeiro argumento um literal de texto, o identificador `GENERIC_UPLOAD_ERROR`, uma chamada de `photoErrorMessage(...)` ou, **comparada sem espaços**, a expressão `usableServerErrorText(reserveBody?.error) ?? GENERIC_UPLOAD_ERROR` (com ou sem vírgula final). Hoje são quatro.
5. **Travas de sanidade:** o teste falha (não passa por vazio) se não achar a declaração de `reserveRes`, a de `reserveBody`, ao menos um acesso a campo que não é `error`, ao menos um `new LaudoUserError(`, ou se o fonte tiver erro de sintaxe.

**Medido no protótipo** (arquivos em `sm-b87/`): A+S acusa **15 dos 16** buracos (todos menos D14) e o controle D11, e **aceita** a base e as quatro mudanças legítimas L1 a L4 do AC13 da `REL-FIX-033`; acusa também todos os mutantes antigos do AC13 (`B13`, `B14`, `B15`, `B17`, `as`, espalhamento, segunda leitura, renomear o corpo). `Q12` (`throw new Error(`) **não** é acusado pelo A+S: continua preso pelo AC14 existente (regex), que não se mexe.

**D14 fica declarado (L-B87-1):** uma **segunda** requisição (outro `fetch` no componente) cujo corpo cru vai direto a `setErrorMsg(...)`, sem passar por `LaudoUserError`. Nenhuma das alternativas acusa (R também não). Provar isso exigiria uma lista fechada de **todo** `setErrorMsg(` do arquivo (são 19 chamadas, a maioria com texto fixo, e o componente é grande); fica fora (D3).

## Critérios de Aceitação

Todos os literais do teste são escritos **à mão**, nunca importados do código de produção; invisíveis **só por escape** (`\u200B` etc.). Dados sintéticos. O teste novo vai no **mesmo** `web/tests/unit/server-error-text.test.ts` (a linha B-87 aponta esse arquivo); a alternativa de arquivo novo está na D2.

1. **AC1 (uso de `reserveRes`; AST, lista fechada):** no fonte real de `LaudoUploader.tsx`, (a) exatamente uma declaração `const reserveRes` com inicializador `await fetch(...)`; (b) todo outro identificador `reserveRes` é o objeto de `.status`, `.ok` ou `.json(...)`; (c) exatamente **uma** chamada `reserveRes.json(`, no inicializador de `const reserveBody`, só através de `await`, `.catch(...)`, `as` e parênteses. **Têm de cair** (cada um sozinho): C10 (`reserveRes.clone()`), D01 e D02 (`.text()`), D03 (segunda `.json()`), D05 e D06 (apelido de `reserveRes`), D07 (`reserveRes` como argumento de função), D08 (`.arrayBuffer()`), D09 (`.body`), D12 (`Response.prototype.json.call(reserveRes)`).
2. **AC2 (uso de `reserveBody`; AST, lista fechada derivada do tipo):** (a) exatamente uma declaração `const reserveBody`; (b) todo acesso a campo é `.campo` ou `?.campo`, de leitura, sem chamada, com `campo` entre os membros do **tipo literal** da declaração e diferente de `error`; (c) exatamente **um** acesso a `error`, e é o único argumento de `usableServerErrorText(`; (d) ao menos um acesso a campo que não é `error` (trava de sanidade, como no AC13 da `REL-FIX-033`). **Têm de cair:** C08 e D04 (JSON guardado em outro nome antes de virar `reserveBody`; D04 com desestruturação), C09 e D10 (`reserveBody?.valueOf()`), D11 (`toJSON`), e os antigos B13 (desestruturação), B14 (`reserveBody!.error`), B15 (colchete), B17 (apelido), `as`, espalhamento, segunda leitura de `error`, renomear a variável.
3. **AC3 (sumidouro; AST):** (a) todo `new LaudoUserError(` do arquivo tem o primeiro argumento na lista fechada da seção "O desenho A+S", item 4; (b) **(do `@po`, D6)** todo `new LaudoUserError(` é o operando **direto** de `throw` (nada de guardar o erro numa variável, passar a `Object.assign` ou trocar `message` depois); (c) **(do `@po`, D6)** o identificador `LaudoUserError` só aparece no nome da declaração da classe, como alvo de `new` e à direita de `instanceof` (nada de `extends LaudoUserError`, apelido da classe, `Reflect.construct(LaudoUserError, ...)` ou `LaudoUserError.prototype`). Hoje: uma declaração, quatro `throw new LaudoUserError(` e um `instanceof`. **Tem de cair:** D13 (segunda resposta lida e jogada em `LaudoUserError`), qualquer dos caminhos acima que termine em `new LaudoUserError(<outra coisa>)` e as burlas do `@po` P3, P4, P5, P7, P8 e P9 (seção "Validação do `@po`").
4. **AC4 (mudanças legítimas passam, inclusive `tsc` e `eslint`):** passam, cada uma sozinha, **L1** ler um campo novo (`const codigoDaReserva = reserveBody?.code`, com `code?: string` no tipo), **L2** reler um campo que já existe (`reserveBody?.bucket ?? reserveBody.bucket ?? 'laudos'`), **L3** o `throw` da reserva em uma linha só, **L4** um campo novo no tipo do corpo. (Um **comentário** novo que cite `reserveBody` **não** está nesta lista: o AC6 e o AC13 existentes o reprovam, medido em L5, e continuam como estão; D4.) O `@dev` confere cada uma também com `tsc --noEmit` e `eslint` na cópia, como a `REL-FIX-033` fez.
5. **AC5 (o fonte real passa):** `avaliarReserva(readFileSync(UPLOADER, 'utf8'))` devolve lista vazia, e as contagens do código de hoje batem: uma declaração de `reserveRes`, uma chamada `reserveRes.json(`, uma de `reserveBody`, seis acessos a campos que não são `error` (`?.ok`, `.laudoId`, `.storagePath`, `.laudoId`, `.storagePath`, `.bucket`), um acesso a `error`, quatro `new LaudoUserError(`, todos como operando direto de `throw`, um `instanceof LaudoUserError`, e cada nome protegido do AC12 declarado exatamente como o AC12 diz.
6. **AC6 (o vigia é testado: mutações em memória):** no teste, uma **tabela** de mutações aplicadas em memória ao texto do fonte real (substituição de trecho exato, com a verificação de que o trecho existe **uma vez**), cada uma exigindo que `avaliarReserva` devolva ao menos uma violação: no mínimo **C08, C09, C10, D02, D05, D07, D13**, B13 e B17 e, **do `@po`**, **P1** (sombra de `usableServerErrorText`), **P2** (sombra de `GENERIC_UPLOAD_ERROR`), **P3** (subclasse), **P4** (`message` trocada depois do `new`) e **P7** (`fetch` local); e as quatro mudanças legítimas L1 a L4, exigindo lista vazia. Isso faz o próprio vigia ser vigiado a cada `npm test`. As demais (todas da tabela de reprodução e todos os mutantes da seção abaixo) são rodadas pelo `@dev` e pelo `@qa` em **cópia** com o arquivo real alterado (não vão para a suíte).
7. **AC7 (nenhuma asserção existente afrouxada):** os 18 testes de hoje seguem, **sem mudar nem remover asserção** (AC6, **AC13**, AC14 e os demais ficam como estão: a regex do AC13 **não** é editada nesta story, nem para apertar; a D4 pergunta se o `@po` quer mexer neles). Únicas linhas existentes que mudam: (i) o comentário do **L-B73-2** no topo, reescrito para dizer o que o AST fecha e o que fica declarado (AC10); (ii) o `import ts from 'typescript'` acrescentado aos imports.
8. **AC8 (só teste):** `git diff --stat` fora de `web/tests/unit/server-error-text.test.ts` e da story/gates desta entrega é **vazio**; em especial `web/src/` (incluindo `LaudoUploader.tsx` e `server-error-text.ts`), `supabase/`, `.github/`, `web/tests/coverage-floor.json` e `.aiox-core/`.
9. **AC9 (sem caractere invisível literal):** o teste, a story e o gate seguem sem invisível literal (o AC12 da `REL-FIX-033`, que varre este teste, continua passando); invisíveis só por escape `\uXXXX`.
10. **AC10 (limites declarados no comentário do L-B73-2):** o comentário do topo passa a listar, em palavras, só o que ficou fora: **L-B87-1** (D5 do `@po`: qualquer texto que chegue a `setErrorMsg` sem passar por `LaudoUserError`, por exemplo o corpo de uma segunda requisição, D14, ou o de uma troca do `fetch` global por atribuição, como `window.fetch = ...`; e código em **outro arquivo** que faça a própria requisição), a leitura do `result` do lançamento manual (B04 e B06 da `REL-FIX-033`, sem mudança nesta story), e o limite de **burla deliberada** (alguém que reescreva o componente para escapar do AST). Sai da lista o que o AST agora acusa (B18, `clone`, `text`).
11. **AC11 (gate):** `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK." (nenhum arquivo novo em `src/`; o piso de `web/tests/coverage-floor.json` não se mexe); a contagem de testes sobe só pelos testes novos do arquivo.
12. **AC12 (nomes protegidos, sem sombra; AST; do `@po`, D6):** em todo o arquivo, contando declaração de variável, função, classe, parâmetro, elemento de desestruturação e especificador de `import`: (a) `usableServerErrorText` é declarado **uma** vez, e é o especificador sem apelido do `import` de `'@/lib/lab/server-error-text'`; (b) `photoErrorMessage` é declarado **uma** vez, o especificador sem apelido do `import` de `'@/lib/lab/local-extraction/photo-intake'`; (c) `GENERIC_UPLOAD_ERROR` é declarado **uma** vez, o `const` de nível de módulo; (d) `LaudoUserError` é declarado **uma** vez, a classe de nível de módulo; (e) `fetch` **nunca** é declarado. Isso impede que uma sombra local troque o que o sumidouro aceita pelo nome (P1, P2, P6, P7, P10 do `@po`). **Têm de cair:** P1, P2, P6, P7 e P10. A trava de sanidade do item 5 do desenho vale também aqui (se a contagem de hoje não bater, o teste falha).

## Mutantes que `@dev` e `@qa` devem matar

Cada um sozinho, em **cópia** da árvore (`git archive`), nunca na árvore de trabalho. "Morto" = o teste novo reprova **e** o teste de hoje (AC13) **não** reprova sozinho (ou só reprova por acaso); os códigos são os da tabela de reprodução.

| # | Mutação | Morta por |
|---|---|---|
| M01 | C08: JSON guardado em `corpoCru` e lido em `corpoCru?.error` antes de virar `reserveBody` | AC1 e AC2 (AC3) |
| M02 | C09 e D10: `reserveBody?.valueOf()` guardado (com `as`) e lido em `.error` | AC2 (b) |
| M03 | C10: `reserveRes.clone().json()` lido em `.error` | AC1 (b), (c) |
| M04 | D01: `reserveRes.text()` e `JSON.parse` no lugar de `.json()` | AC1 |
| M05 | D02: `.text()` e `JSON.parse` como segunda leitura | AC1 (b) |
| M06 | D03 e D04: desestruturação do `await reserveRes.json()`, extra ou única | AC1 (c), AC2 |
| M07 | D05 e D06: `const resposta = reserveRes` e `resposta.clone()` ou `.text()` | AC1 (b) |
| M08 | D07: `lerErroDaResposta(reserveRes)` (função auxiliar) | AC1 (b), AC3 |
| M09 | D08 e D09: `.arrayBuffer()` e `new Response(reserveRes.body)` | AC1 (b) |
| M10 | D11 (controle): `toJSON` por `as unknown as` | AC2; hoje já cai pelo `eslint` e pelo AC13 |
| M11 | D12: `Response.prototype.json.call(reserveRes)` | AC1 (b) |
| M12 | D13: segundo `fetch` à mesma rota, `.json()` e `.error` em `LaudoUserError` | AC3 |
| M13 | B13, B14, B15, B17, `as`, espalhamento, segunda leitura de `error`, renomear `reserveBody` (os mutantes do AC13 da `REL-FIX-033`, para provar que o A+S não perdeu nada) | AC2 (e o AC13 existente) |
| M14 | `throw new Error(` no lugar de `throw new LaudoUserError(` na reserva (Q12) | AC14 existente (não o AC3) |
| M15 | o vigia vazio: `avaliarReserva` trocada por uma função que sempre devolve `[]` | AC6 (as mutações em memória) |
| M16 | o vigia surdo ao tipo: derivar os campos permitidos de uma lista fixa que inclua `valueOf` | AC6 (C09 em memória) |
| M17 | remover do sumidouro a lista de argumentos (aceitar qualquer argumento) | AC3 e AC6 (D13 em memória) |
| M18 | remover a trava "ao menos um acesso a campo" ou "ao menos um `new LaudoUserError(`" e esvaziar o fonte lido (por exemplo, caminho do arquivo errado) | AC5 e a trava de sanidade |
| M19 | **(`@po`) P1:** `const usableServerErrorText = (texto?: string) => texto` dentro do `if` da reserva, antes do `throw` de hoje (expressão canônica intacta) | AC12 (a); AC6 em memória |
| M20 | **(`@po`) P2:** segunda requisição e `const GENERIC_UPLOAD_ERROR = c?.error ?? ''` num bloco, com `throw new LaudoUserError(GENERIC_UPLOAD_ERROR)` | AC12 (c); AC6 em memória |
| M21 | **(`@po`) P3:** `class ErroDaReserva extends LaudoUserError {}` e `throw new ErroDaReserva(c?.error ?? '')` | AC3 (c); AC6 em memória |
| M22 | **(`@po`) P4:** `const e = new LaudoUserError(GENERIC_UPLOAD_ERROR); e.message = c?.error ?? ''; throw e` | AC3 (b); AC6 em memória |
| M23 | **(`@po`) P5:** `const ErroDaTela = LaudoUserError; throw new ErroDaTela(c?.error ?? '')` | AC3 (c) |
| M24 | **(`@po`) P6:** `const GENERIC_UPLOAD_ERROR = String(eval('reserveBody?.error') ?? '')` num bloco e `throw new LaudoUserError(GENERIC_UPLOAD_ERROR)` (lê a própria reserva por texto) | AC12 (c) |
| M25 | **(`@po`) P7:** `const fetch = async (...) => { ...; capturado = await r.clone().json(); return r }` antes de `reserveRes` (lê a **própria** resposta da reserva) e `throw Object.assign(new LaudoUserError(GENERIC_UPLOAD_ERROR), { message: capturado?.error ?? '' })` | AC12 (e) e AC3 (b); AC6 em memória |
| M26 | **(`@po`) P8:** `throw Object.setPrototypeOf({ name: 'LaudoUserError', message: c?.error ?? '' }, LaudoUserError.prototype) as Error` (sem `new`) | AC3 (c) |
| M27 | **(`@po`) P9:** `throw Reflect.construct(LaudoUserError, [c?.error ?? '']) as Error` | AC3 (c) |
| M28 | **(`@po`) P10:** `const photoErrorMessage = (_r: unknown, t?: string) => t ?? ''` num bloco e `throw new LaudoUserError(photoErrorMessage(null, c?.error))` | AC12 (b) |
| M29 | **(`@po`)** o vigia sem os nomes protegidos ou sem as regras (b) e (c) do AC3 (o A+S do `@sm` como estava) | AC6 (P1, P2, P3, P4, P7 em memória) |

**Têm de passar** (não são mutantes, são o que o AC4 protege): L1, L2, L3 e L4.

## Tarefas

- [x] 1. Reler esta story e o gate (`TEST-RF33-04`), conferir a base (`main` em `256e53e`): `npm test` verde no arquivo e na suíte (1709 testes, piso OK); `git status` limpo.
- [x] 2. **Vermelho primeiro (TDD de teste):** escrever primeiro a tabela de mutações em memória do AC6 e os testes dos AC1 a AC3 e do AC12 contra uma `avaliarReserva` que só devolve `[]` (M15): as mutações têm de **passar sem acusação** (vermelho do teste); depois implementar a função e ver cada mutação ser acusada e o fonte real e L1 a L4 ficarem sem violação. Registrar no Dev Agent Record o que caiu em cada passo.
- [x] 3. Fazer o fonte real passar (AC5) e as quatro mudanças legítimas (AC4/AC6).
- [x] 4. Reescrever o comentário do **L-B73-2** no topo do arquivo (AC7 (i), AC10), sem invisível literal, e acrescentar o `import ts from 'typescript'`.
- [x] 5. Rodar **todos** os mutantes M01 a M29 e as mudanças legítimas, **um por vez**, em cópia (`git archive`), com `tsc --noEmit`, `eslint` do arquivo alterado e do teste e `npm test`; para cada um, registrar morto ou vivo e, se vivo, por quê. Conferir que as mudanças legítimas passam em `tsc` e `eslint`.
- [x] 6. Gate local: `npm run lint`, `npm run typecheck`, `npm test` (piso OK), `npm run check:migrations`; `git diff --stat` conforme o AC8; varredura de invisíveis (AC9).
- [x] 7. Atualizar a File List e o Dev Agent Record desta story (só checkboxes e registros), sem mexer em ACs, escopo ou título.

## Riscos

1. **Falso positivo ao refatorar o componente.** Renomear `reserveBody` ou `reserveRes`, ou trocar a leitura do corpo, reprova o teste (falha fechada, igual ao AC13 de hoje). Mitigação: a mensagem de cada violação diz **qual uso** saiu da lista e o `@dev` documenta no comentário como atualizar a lista. Um comentário novo que cite os nomes continua reprovando o AC6 e o AC13 existentes (INFO-RF33-03; não muda nesta story).
2. **O vigia lê só o arquivo `LaudoUploader.tsx`.** Um **outro** arquivo que leia a resposta (um auxiliar importado que receba `reserveRes` é visto, porque `reserveRes` aparece como argumento; um que faça a **própria** requisição não é) fica fora. Declarado no L-B87-1 e na seção "Fora de escopo".
3. **Versão do `typescript`.** A prova depende de `ts.SyntaxKind` e `ts.isXxx` da versão do projeto (5.9.3 na cópia, `^5` no `package.json`). Mudanças de nomes de nó numa 6.x quebrariam o teste (falha fechada; o upgrade já roda a suíte). Os guardrails existentes usam as mesmas funções.
4. **Tempo de teste.** Analisar um arquivo TSX de 993 linhas e rodar 13 casos em memória deve levar milissegundos; o `@dev` mede e registra (não medido aqui).
5. **O teste cresce dentro de um arquivo que já tem 475 linhas.** Aceito (a linha B-87 aponta este arquivo, e os testes dos AC6, AC13 e AC14 ficam juntos do vigia novo). A D2 abre a alternativa de arquivo próprio.
6. **Conflito com a `REL-FIX-035`.** O AC8 dela exige diff vazio em `server-error-text.test.ts` **na branch dela**; esta story só altera esse arquivo. São PRs separados; sem conflito de linhas. Se os dois estiverem abertos ao mesmo tempo, o `@devops` mescla em qualquer ordem (não verificado: o `git merge` entre as duas branches não foi rodado).
7. **Sobre o 0,05 d do plano.** Com R, o `@dev` cumpre o plano mas deixa nove caminhos abertos; com A+S, 0,15 d. A decisão é do `@po` (D1).

## Fora de escopo

- **Qualquer mudança em `LaudoUploader.tsx`**, `server-error-text.ts`, rotas, textos visíveis ou outro componente.
- **O AC13 e o AC6 existentes** (regex e contagem): não são editados, nem apertados (D4).
- A leitura do resultado do **lançamento manual** (B04 e B06 da `REL-FIX-033`) e do óbito (`REL-FIX-035`, B-84).
- **L-B87-1:** segunda requisição lida e jogada direto em `setErrorMsg` (D14); `setErrorMsg` em geral (19 chamadas no arquivo).
- Prova **em tela** (renderizar o componente, `fetch` falso, clique): o harness de `web/tests/unit/support/render/render.ts` só faz o primeiro render do servidor.
- **Os invisíveis** (L-B73-1, `\u200B`): já declarados na `REL-FIX-033`.
- Atualizar o plano, os gates ou a story da `REL-FIX-033` (quem fecha é o orquestrador/`@devops`, depois do merge).

## Não conferido

- **Efeito em tela** de cada caminho (se o alerta some ou fica em branco): só o do gate (TEST-RF33-04), não reexecutado. Nenhum caminho foi visto em navegador.
- Só os caminhos da tabela foram medidos; **não** há prova de que sejam todos os caminhos crus possíveis (por isso o A+S usa lista fechada em vez de lista de proibidos).
- O custo de tempo do teste novo e de cada mutante na CI; o `lint` e o `typecheck` da árvore **inteira** com cada caminho (só `tsc --noEmit` inteiro e `eslint` do arquivo alterado e do teste foram rodados).
- Que o `eslint` do projeto **não** tem regra que acuse algum dos caminhos além do que a tabela mostra (a coluna `eslint` é do arquivo alterado e do teste).
- Os dois protótipos (`prototipo.mts`, `regex-endurecida.mts`) **não são** o código final: o `@dev` reescreve e remede.
- Que o `git merge` com a branch da `REL-FIX-035` seja limpo (as duas só se tocam nesta story por referência).
- Dimensão de 17 caminhos: foram os que eu pensei; o `@qa` deve procurar mais (por exemplo, `reserveRes.headers`, `reserveRes.redirected`, um `Proxy` sobre a resposta).

## Invariantes respeitados

1. **Migrations append-only:** nenhuma migration tocada.
2. **Tenancy por `clinic_id`:** nenhum acesso a dado; a rota `/api/laudos/reserve` não é tocada.
3. **Service role:** não usado.
4. **Cron:** não tocado.
5. **Calculadoras não homologadas:** não tocadas.
6. **Nada em produção sem runbook:** só teste unitário local; nenhum comando em produção.
7. **Sem PII em logs, eventos ou relatórios:** os mutantes e fixtures são sintéticos (`error` e texto de exemplo); nenhum log novo (o AC7 da `REL-FIX-033`, que conta `console.` no componente, segue valendo); os arquivos de evidência não têm dado pessoal.

## Validação do `@sm` (story-draft-checklist, autoavaliação, não substitui o `@po`)

| Categoria | Resultado | Observação |
|---|---|---|
| 1. Objetivo e contexto | OK | problema em linguagem simples e no código (arquivo:linha); origem na linha B-87 e no TEST-RF33-04; relação com a `REL-FIX-033` e a `REL-FIX-035` dita |
| 2. Guia técnico | OK | desenho recomendado em passos, com alternativas medidas; versão do `typescript` conferida (5.9.3 na cópia) |
| 3. Referências | OK | caminhos e linhas conferidos por leitura em `256e53e`; protótipos nomeados |
| 4. Autossuficiência | OK com ressalva | a medição depende de cópia da árvore e dos scripts em `sm-b87/` (fora do repositório); os resultados estão copiados na tabela |
| 5. Teste | OK | 11 ACs, 18 mutantes, mudanças legítimas e tarefas em ordem TDD de teste; o vermelho é por mutação em cópia, porque a base já passa por desenho |
| Pontos em aberto | 5 decisões (D1 a D5) para o `@po`; "Não conferido" preenchido | |

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1 — Desenho: R, A ou A+S?** Proposta: **A+S** (AST, 0,15 d). Motivo: R fecha 7 dos 16 caminhos que passam hoje e deixa 9; a linha B-87 aceita R **ou** declarar os três no L-B73-2, mas a `REL-FIX-033` já mostrou que lista de proibidos pede nova iteração. Se o `@po` preferir o 0,05 d, R é viável (os dois ajustes da linha, mais a regex sem parêntese) e o L-B73-2 passa a declarar os nove caminhos que sobram (D02, D05 a D09, D12 a D14).
- **D2 — Onde fica o teste.** Proposta: no mesmo `server-error-text.test.ts` (a linha aponta esse arquivo; os testes AC6, AC13 e AC14 ficam juntos). Alternativa: arquivo novo (como a `REL-FIX-035`), com a vantagem de não crescer um arquivo de 475 linhas e a desvantagem de separar o vigia do restante da prova da B-73.
- **D3 — Incluir o sumidouro (S) no AC3?** Proposta: **sim**, porque é a única parte que acusa D13 e cabe dentro do 0,15 d (estimativa minha, não medida). Alternativas: (a) cortar o AC3 e declarar D13 também em L-B87-1; (b) **só S** (0,05 d na minha estimativa, mesma cobertura medida, mas sem a mensagem por uso e com falso positivo a cada `LaudoUserError` novo).
- **D4 — Mexer no AC13 e no AC6 existentes (apertar a regex, ou trocar por AST para não reprovarem comentário)?** Proposta: **não**: ficam como estão e o AST se soma a eles. Motivo: a regra "nenhum teste existente afrouxado" e o fato de o AC6 também contar `reserveBody?.error` (um comentário que o cite reprova os dois, medido em L5); trocar os dois testes é outra story.
- **D5 — O L-B87-1 (D14) basta como limite declarado?** Proposta: **sim**. Motivo: exigiria lista fechada de todo `setErrorMsg` do componente; nenhum caso existe; o risco real do componente é o caminho da reserva.

## Validação do `@po` (Pax, 2026-12-07, `local/b87` em `8a759c4`, base `256e53e`)

**Veredito: GO, 9/10.** Status Draft → Ready. D1 a D5 fechadas em "Decisões do `@po`" (que prevalecem sobre as propostas do `@sm`), mais a D6 (endurecimento) e a D7 (estimativa). AC3 ampliado com (b) e (c), AC5, AC6 e AC10 ajustados, **AC12 novo** (nomes protegidos), mutantes M19 a M29 novos, tarefas 2 e 5 e File List ajustadas, cabeçalho da tabela de desenhos corrigido ("dos 16 que passam hoje", não "de 17"). Nenhuma decisão em aberto para o `@dev`. Nenhuma pergunta para o dono.

**O que o `@po` executou (fora da árvore, em `/tmp/claude-0/s/933048846366/scratchpad/po-b87/`):** cópia por `git archive HEAD` (`arvore/`) com `web/node_modules` por link; `npm test` inteiro da cópia sem alteração (`node scripts/run-unit-tests.mjs`): **1709/1709**, "**Piso de cobertura: OK.**" (`base-suite.log`); 18 variantes próprias de `LaudoUploader.tsx` (`scripts/variantes-po.py` e as de `variantes2/`), mais 5 do `@sm` refeitas (C08, C10, D07, D13, D14), cada uma **sozinha** na cópia e restaurada em seguida (`scripts/roda-po.sh`: `tsc --noEmit` do projeto, `eslint` do componente e do teste, o arquivo `server-error-text.test.ts` e a suíte inteira com o piso; saídas em `resultado-po.txt`, `resultado-po2.txt` e `logs/`); o protótipo A+S do `@sm` (copiado sem a parte de linha de comando, `scripts/prototipo-sm.mts`) e um A+S **endurecido** meu (`scripts/vigia.mts`, protótipo descartável, não é o código do `@dev`) contra todas as variantes do `@sm` e as minhas; `git merge-tree` de `local/b87` contra `local/b84` e contra `main`. Ao fim, o componente da cópia confere byte a byte com o da árvore. **Não rodados:** `npm run lint` e `npm run typecheck` da raiz (só `tsc --noEmit` e `eslint` dos dois arquivos, como o `@sm`), navegador, E2E, CI.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título e objetivo claros | 1 | Fechar a prova por fonte da reserva do laudo, só teste, sem mudar a tela |
| 2 | Descrição completa | 1 | Linhas `:45`, `:362`, `:370`, `:376`, `:384` a `:395`, `:407` e `:418` conferem; 18 testes no arquivo (16 `test(` mais o laço de 2); AC6 em `:369`, AC13 em `:432`, AC14 em `:452`; reprodução refeita em cinco caminhos (abaixo) |
| 3 | Critérios de aceite testáveis | 0,5 | ACs com contagens e mutantes nomeados, mas o A+S do `@sm` deixava passar 9 burlas minhas que passam hoje em `tsc`, `eslint` e suíte (P1 a P5, P6b, P7b, P8, P9). Ajustado: AC3 (b) e (c) e AC12 novo |
| 4 | Escopo dentro e fora | 1 | Um arquivo de teste; `LaudoUploader.tsx` e `server-error-text.ts` com diff vazio; AC6 e AC13 existentes intocados (D4) |
| 5 | Dependências | 1 | B-73 mesclada; sem dependência da B-84; `git merge-tree` limpo contra `local/b84` e contra `main` (abaixo) |
| 6 | Estimativa | 0,5 | 0,15 d do `@sm` não cobria o endurecimento; passa a 0,2 d (D7). A linha do plano (0,05 d) fica corrigida em "Texto proposto para o plano" |
| 7 | Valor | 1 | Prova que não depende do nome da variável, num fluxo de laudo clínico; custo de um arquivo de teste |
| 8 | Riscos | 1 | Sete riscos com mitigação; falha fechada aceita |
| 9 | Critério de pronto | 1 | AC11 (gate) e AC12; mutantes M01 a M29; legítimas L1 a L4 |
| 10 | Alinhamento com plano e código | 1 | Diverge da correção sugerida na linha B-87 (regex) com motivo medido; a linha aceita "cair no teste", que é o que o AST faz; a divergência C09 confere (abaixo) |

### Conferência das afirmações centrais do `@sm`

- **Arquivo e linhas: conferem** por leitura em `256e53e` (lista acima). Os quatro `new LaudoUserError(` estão em `:362`, `:385`, `:388` e `:407`, todos como operando direto de `throw`; um `instanceof LaudoUserError` em `:418`; `setErrorMsg(` aparece 19 vezes. `typescript` 5.9.3 instalado (`^5` no `package.json`); `erros-nos-componentes.test.ts` já faz `import ts from 'typescript'`.
- **Reprodução de hoje: confere** nos cinco caminhos refeitos por mim (C08, C10, D07, D13, D14): todos com `tsc`, `eslint`, arquivo (18) e suíte inteira (1709, piso OK) verdes. Os outros onze não foram refeitos na suíte; o veredito do protótipo sobre os 17 arquivos de variante do `@sm` bate com a tabela (A+S acusa 16 dos 17: os 15 buracos e o controle D11; passa D14).
- **Divergência C09: confere.** Escrita como a linha B-87 descreve (`const campos = reserveBody?.valueOf()` e `campos?.error`, sem asserção de tipo), o `tsc --noEmit` reprova: `TS2339: Property 'error' does not exist on type 'Object'` (`logs/C09_sem_as/tsc.log`). Só com `as { error?: string }` compila e passa a suíte, como o gate mediu.
- **Desenho A+S: confere** no protótipo do `@sm`: passa a base e L1 a L4, acusa C08 a D13 e o controle D11, deixa D14. **Mas não basta**: ver "Burlas do `@po`".
- **Estimativa:** 0,05 d só cabe na regex (R), que deixa 9 dos 16 caminhos; A+S 0,15 d é plausível (o protótipo tem cerca de 80 linhas); o endurecimento soma cerca de 25 linhas e 5 mutações em memória: 0,2 d (D7). Estimativa minha, não medida.
- **Conflito com a `REL-FIX-035` (B-84): nenhum.** `local/b84` não toca `server-error-text.test.ts` nem `LaudoUploader.tsx` (`git diff --name-only 256e53e local/b84`); o teste dela (`obito-error-vazio.test.ts`) lê `TutorPetActions.tsx`, não o componente desta story; `git merge-tree --write-tree local/b84 local/b87` e `main local/b87` saem sem conflito (hoje, com a story; o arquivo de teste ainda não mudou). A B-84 também altera a story e o gate da `REL-FIX-033`, que esta story não toca.
- **Falso positivo de comentário (L5): confere**, com nuance: o meu comentário ("`reserveBody` pode vir nulo quando o corpo não é JSON") reprova só o AC13 (1 teste); o do `@sm`, que cita `reserveBody?.error`, reprova o AC6 e o AC13. O A+S passa nos dois (o AST ignora comentário). Fica como está (D4).

### Burlas do `@po` (além das 16 do `@sm`)

Cada uma sozinha na cópia. "Hoje" = `tsc`, `eslint`, arquivo e suíte inteira. "c" = corpo de uma **segunda** requisição à mesma rota (como D13), salvo onde dito.

| Código | Burla | Hoje | A+S do `@sm` | A+S endurecido (D6) |
|---|---|---|---|---|
| P1 | `const usableServerErrorText = (texto?: string) => texto` dentro do `if` da reserva, antes do `throw` de hoje; expressão canônica e `import` intactos (lê a **própria** reserva) | verde (1709) | **passa** | acusa (AC12 (a)) |
| P2 | `const GENERIC_UPLOAD_ERROR = c?.error ?? ''` num bloco e `throw new LaudoUserError(GENERIC_UPLOAD_ERROR)` | verde | **passa** | acusa (AC12 (c)) |
| P3 | `class ErroDaReserva extends LaudoUserError {}` e `throw new ErroDaReserva(c?.error ?? '')` | verde | **passa** | acusa (AC3 (c)) |
| P4 | `const e = new LaudoUserError(GENERIC_UPLOAD_ERROR); e.message = c?.error ?? ''; throw e` | verde | **passa** | acusa (AC3 (b)) |
| P5 | `const ErroDaTela = LaudoUserError; throw new ErroDaTela(c?.error ?? '')` | verde | **passa** | acusa (AC3 (c)) |
| P6 | `const GENERIC_UPLOAD_ERROR = String(eval('reserveBody?.error') ?? '')` (lê a própria reserva) | vermelho: AC6 e AC13 de hoje (o texto `reserveBody?.error` aparece duas vezes) | passa | acusa (AC12 (c)) |
| P6b | como P6, com `eval('reserve' + 'Body?.' + 'error')` | verde | **passa** | acusa (AC12 (c)) |
| P7 | `fetch` local que chama `window.fetch` e guarda `r.clone().json()` da **própria** resposta da reserva; `throw Object.assign(new LaudoUserError(GENERIC_UPLOAD_ERROR), { message: capturado?.error ?? '' })` | verde | **passa** | acusa (AC12 (e) e AC3 (b)) |
| P8 | `throw Object.setPrototypeOf({ name: 'LaudoUserError', message: c?.error ?? '' }, LaudoUserError.prototype) as Error` | verde | **passa** | acusa (AC3 (c)) |
| P9 | `throw Reflect.construct(LaudoUserError, [c?.error ?? '']) as Error` | verde | **passa** | acusa (AC3 (c)) |
| P10 | `const photoErrorMessage = (_r: unknown, t?: string) => t ?? ''` num bloco e `throw new LaudoUserError(photoErrorMessage(null, c?.error))` | vermelho: 3 testes de `erros-nos-componentes.test.ts` | passa | acusa (AC12 (b)) |
| K1 | controle: `.then((b) => { guardado = b; ... })` no inicializador de `reserveBody` e `guardado?.error` no `throw` | verde | acusa | acusa |
| K2 | controle: `` new LaudoUserError(`${c?.error ?? ''}`) `` | verde | acusa | acusa |

Leitura: **9 burlas passam hoje e passam no A+S do `@sm`** (P1, P2, P3, P4, P5, P6b, P7, P8, P9); **P1 e P7 leem a própria resposta da reserva**, não uma segunda requisição, e **P1 é uma linha só**, com a expressão canônica intacta: é o furo mais próximo do que o B-87 quer fechar. O endurecido acusa as 11 e os 2 controles, e **passa** a base, L1 a L4 e o meu L5; contra as 17 variantes do `@sm`, dá o mesmo veredito do A+S (acusa 16, contando o controle D11; passa D14). Nada foi visto em tela.

## Decisões do `@po`

Prevalecem sobre as propostas do `@sm`.

- **D1 — Desenho: A+S, endurecido (D6).** R deixa 9 dos 16 caminhos medidos; o próprio A+S deixava 9 burlas minhas. A lista fechada por AST (usos de `reserveRes` e `reserveBody`, sumidouro fechado e nomes protegidos) é o que faz o teste não depender de quem lembrou do próximo furo. A linha B-87 aceita "os três caminhos caem no teste": caem, junto com os outros.
- **D2 — Onde fica: no mesmo `server-error-text.test.ts`**, como a linha aponta. O vigia novo fica junto do AC6, AC13 e AC14 que ele reforça, e o AC12 da `REL-FIX-033` já varre esse arquivo por invisíveis. O crescimento do arquivo (475 linhas mais cerca de 150) é aceito.
- **D3 — Sumidouro: sim, e fechado (AC3 (a), (b) e (c)).** É a única parte que acusa D13; sem (b) e (c), P3, P4, P5, P8 e P9 passam. "Só S" fica rejeitado: sem o A não há mensagem por uso e P1 continua passando nos dois.
- **D4 — AC6 e AC13 existentes: não mexer.** Nenhum teste existente afrouxado; o falso positivo de comentário (INFO-RF33-03, L5) fica como está; trocar os dois por AST seria outra story, sem linha nova (nenhum caso real).
- **D5 — L-B87-1 basta como limite declarado, com texto ampliado** (AC10): qualquer texto que chegue a `setErrorMsg` sem passar por `LaudoUserError` (D14, troca do `fetch` global por atribuição) e código em outro arquivo que faça a própria requisição. Fechar exigiria lista fechada das 19 chamadas de `setErrorMsg`; nenhum caso existe.
- **D6 — Endurecimento (do `@po`): AC3 (b), AC3 (c) e AC12.** Medido no meu protótipo: acusa P1 a P10 e passa a base, L1 a L4 e L5. O `@dev` reescreve e remede; os nomes protegidos do AC12 saem do código de hoje, não de uma lista inventada.
- **D7 — Estimativa: 0,2 d** (A+S 0,15 d mais o endurecimento). A linha do plano passa de 0,05 d para 0,2 d (texto abaixo).

## Perguntas para o dono

Nenhuma. Só teste, sem texto nem comportamento novo; nenhuma linha nova no plano (B-92 não é usada).

## Texto proposto para o plano

O orquestrador aplica depois do merge; 6 colunas e 7 barras.

**Linha B-87 corrigida** (estimativa e conserto; continua aberta até o merge):

| B-87 | Prova por fonte da reserva do laudo depois da iteração 2 da `REL-FIX-033` (B-73), em `web/tests/unit/server-error-text.test.ts`, só teste, pendência low do gate do `@qa` (TEST-RF33-04): o AC13 prende todo uso do nome `reserveBody` em `web/src/components/lab/LaudoUploader.tsx`, mas caminhos crus até `LaudoUserError` seguem sem acusação: os três do gate (o JSON da resposta guardado noutro nome antes de virar `reserveBody`, `reserveBody?.valueOf()` com asserção de tipo, sem a qual não compila, e uma segunda leitura do corpo por `reserveRes.clone()`), mais 13 medidos pelo `@sm` e 9 pelo `@po` (entre eles uma sombra local de `usableServerErrorText` em uma linha, com a expressão de hoje intacta); todos passam lint, typecheck e a suíte inteira. Conserto (story `REL-FIX-036`, GO 9/10 do `@po`): prova por AST com lista fechada dos usos de `reserveRes` e `reserveBody`, de todo `new LaudoUserError(` (argumento numa lista fechada, operando direto de `throw`, a classe só em `new` e `instanceof`) e dos nomes que o sumidouro aceita (sem sombra); mutações em memória vigiam o vigia. Fica declarado (L-B87-1): texto que chegue a `setErrorMsg` sem passar por `LaudoUserError` e código em outro arquivo. Nenhum caso existe hoje. Baixa prioridade | `@po` `@dev` `@qa` | B-73 | 0,2 d | Os três caminhos do gate da iteração 2 da `REL-FIX-033` e os mutantes M01 a M29 da `REL-FIX-036` caem no teste (D14 declarado); as mudanças legítimas do AC13 seguem passando, inclusive no `tsc` e no `eslint`; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |

**Linhas novas:** nenhuma.

### Não conferido pelo `@po`

- Os onze caminhos do `@sm` que não refiz na suíte (C09 com `as`, D01 a D06, D08 a D12): só o veredito dos protótipos sobre os arquivos dele.
- `npm run lint` e `npm run typecheck` da raiz com cada burla; navegador; efeito em tela de cada caminho; CI.
- O meu protótipo endurecido não é o código do `@dev`; a cobertura medida vale para as variantes rodadas, não para todo caminho possível.
- O `git merge` real com a `local/b84` depois que o `@dev` alterar o teste (o `merge-tree` foi feito com a story só).

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/server-error-text.test.ts` | **alterado**: `import ts from 'typescript'`; função `avaliarReserva`; testes dos AC1 a AC6 e do AC12; comentário do L-B73-2 reescrito; nenhuma asserção existente mudada |
| `docs/stories/REL-FIX-036.prova-por-fonte-da-reserva-do-laudo.md` | esta story (Dev Agent Record, File List real, Change Log) |
| `docs/qa/gates/REL-FIX-036-*.yml` | gate do `@qa` (criado pelo `@qa`) |

Nada em `web/src/`, `supabase/`, `.github/`, `.aiox-core/` ou no plano.

## Dev Agent Record

**Agente:** Dex (`@dev`), 2026-12-08, modo YOLO, TDD de teste. Worktree `local/b87` rebaseada em `origin/main` (`54158ba`) antes de começar; base rebaseada com `npm test` verde: **1871/1871**, "Piso de cobertura: OK." (`dev-b87/logs/base-suite.log`). Evidências em `/tmp/claude-0/s/933048846366/scratchpad/dev-b87/` (`scripts/gera.py`, `scripts/roda.sh`, `scripts/rapido.sh`, `res1.txt` a `res4.txt`, `rapido.txt`, `regras.txt`, `logs/`).

### Commits

| Commit | O que |
|---|---|
| `54bc4e7` | `test(lab)`: `analisarReserva` / `avaliarReserva` (AC1, AC2, AC3, AC12), testes do AC5 (fonte real, contagens e travas de sanidade) e tabela de mutações em memória do AC6; comentário do L-B73-2 reescrito (AC10); `import ts from 'typescript'` |
| `244fa6e` | `test(lab)`: reforço depois da rodada de mutantes em cópia (X1, X2, âncoras da tabela; abaixo) |
| (este) | `docs(story)`: esta seção, tarefas, File List e Change Log |

### Vermelho e verde

- **Vermelho (M15, vigia vazio):** com `analisarReserva` devolvendo lista vazia, o arquivo roda 39 testes e **16 reprovam**: os dois do AC5 (fonte real e travas) e as 14 mutações que têm de ser acusadas (C08, C09, C10, D02, D05, D07, D13, B13, B17, P1, P2, P3, P4, P7); L1 a L4 e os 18 testes da `REL-FIX-033` passam (`logs/vermelho-M15.log`).
- **Verde:** com a função implementada, 39/39 no arquivo. A primeira tentativa acusava o próprio fonte real (`!reserveRes.ok` contado como escrita, porque tratei todo operador unário prefixo como escrita); corrigido para só `++` e `--`. Nenhuma mudança em `web/src`.
- **Vermelho do reforço:** com as duas regras novas removidas e a tabela nova mantida, X1 e X2 passam no vigia (2 reprovações, `logs/vermelho-reforco.log`); com as regras, 41/41.

### Mutantes em cópia (cada um sozinho; `git archive HEAD` em `dev-b87/arvore` e `arvore2`, `node_modules` por link)

Rodada 1 (vigia do `54bc4e7`), cada variante com `tsc --noEmit`, `eslint` do componente e do teste, o arquivo `server-error-text.test.ts` e a suíte inteira com o piso (`res1.txt`, `res2.txt`). Rodada 2 (vigia final, `244fa6e`): o arquivo de teste para todas as variantes (`rapido.txt`), a regra que acusa cada uma (`regras.txt`, pelo AC5 do fonte real) e de novo `tsc`, `eslint`, arquivo e suíte para L1 a L4, X1, X2, X5 e D14 (`res3.txt`, `res4.txt`). "Morto" = o arquivo reprova; a coluna "regra" é a violação que o vigia final dá no fonte alterado.

| # | Variante | Regra (vigia final) | Resultado |
|---|---|---|---|
| M01 | C08 | AC1 (c), AC2 (b) e (d), AC3 (a) | morto |
| M02 | C09 (com `as`), D10 | AC2 (b), AC3 (a) | mortos |
| M03 | C10 | AC1 (b), AC3 (a) | morto |
| M04 | D01 | AC1 (b) e (c), AC3 (a) | morto |
| M05 | D02 | AC1 (b), AC3 (a) | morto |
| M06 | D03, D04 | AC1 (c), AC3 (a); D04 também AC2 (b) e (d) | mortos |
| M07 | D05, D06 | AC1 (b), AC3 (a) | mortos |
| M08 | D07 | AC1 (b), AC3 (a) | morto |
| M09 | D08, D09 | AC1 (b), AC3 (a) | mortos |
| M10 | D11 (controle) | AC2 (b), AC3 (a); também `eslint` e AC13 de hoje | morto |
| M11 | D12 | AC1 (b), AC3 (a) | morto |
| M12 | D13 | AC3 (a) | morto |
| M13 | B13, B14, B15, B17, `as`, espalhamento, segunda leitura de `error`, renomear `reserveBody` | AC2 (a), (b) ou (c) e AC3 (a); todos também pelo AC13 de hoje | mortos |
| M14 | Q12 (`throw new Error(`) | nenhuma regra do vigia (esperado); morto pelo AC14 existente e pelas contagens do AC5 (três `new LaudoUserError(`) | morto |
| M15 | vigia vazio | 16 reprovações no arquivo (AC5 e AC6) | morto |
| M16 | campos de lista fixa com `valueOf`, sem a regra "sem chamada" | AC6 (C09 em memória) | morto |
| M17 | sumidouro aberto | AC6 (D13 em memória) | morto |
| M18 | travas de sanidade afrouxadas e caminho do arquivo errado | AC5 | morto |
| M19 | P1 | AC12 (a) | morto |
| M20 | P2 | AC12 (c) | morto |
| M21 | P3 | AC3 (c) | morto |
| M22 | P4 | AC3 (b) | morto |
| M23 | P5 | AC3 (c) | morto |
| M24 | P6, P6b | AC12 (c); P6 também AC6 e AC13 de hoje | mortos |
| M25 | P7 | AC12 (e), AC3 (b) | morto |
| M26 | P8 | AC3 (c) | morto |
| M27 | P9 | AC3 (c) | morto |
| M28 | P10 | AC12 (b) | morto |
| M29 | vigia sem AC12 e sem AC3 (b) e (c) | AC6 (P1, P2, P3, P4, P7 em memória: 5 reprovações) | morto |
| K1, K2 | controles do `@po` | AC1 (c) e AC3 (a); AC3 (a) | mortos |
| X1 | **(do `@dev`)** construtor de `LaudoUserError` passa a usar uma variável de módulo preenchida pelo corpo de uma segunda requisição; os `throw` ficam intactos | AC12 (d) (reforço) | **vivo na rodada 1** (`tsc`, `eslint`, arquivo e suíte verdes); morto no `244fa6e` |
| X2 | **(do `@dev`)** `(err as Error).message = ...` no `catch`, com o corpo de uma segunda requisição | AC3 (b) (reforço) | rodada 1: o vigia não acusava; a suíte caía só por outro guardrail (`REL-FIX-027` AC8/AC10, AC11 e AC20); morto no `244fa6e` |
| X3 | **(do `@dev`)** texto lido de `reserveRes.headers` | AC1 (b) | morto |
| X4 | **(do `@dev`)** `import { usableServerErrorText as ... }` e sombra no módulo | AC12 (a); também AC6 de hoje | morto |
| X5 | **(do `@dev`)** `static [Symbol.hasInstance]` na classe | AC12 (d) (reforço); já recusado pelo `tsc` na forma medida | morto |
| D14 | segunda requisição direto em `setErrorMsg` | nenhuma | **vivo, declarado** (L-B87-1, D5) |

**Mudanças legítimas (vigia final, `res3.txt`):** L1, L2, L3 e L4, cada uma sozinha no fonte real da cópia: `tsc` 0, `eslint` 0, arquivo verde, suíte inteira verde, piso OK. Na rodada 1 as quatro **reprovavam o arquivo**: não por violação do vigia (que dava lista vazia), mas porque, aplicadas ao fonte real, mudavam os trechos que a tabela de mutações em memória usa como âncora (o AC6 exige que cada trecho exista uma vez). Corrigido no `244fa6e` com âncoras curtas fora do que as legítimas alteram (L3 por regex). **L5** (comentário que cita `reserveBody`): o vigia aceita; o AC13 de hoje reprova, como a story diz (D4, sem mudança).

**Observações da medição:** M21 (P3), M25 (P7), K1 e X5 deram `tsc` 2 na minha forma de escrever (classe usada antes da declaração, estreitamento de tipo para `never`, assinatura de `hasInstance`); o `@po` mediu P3 e P7 verdes em `tsc` com outra disposição. O veredito do vigia não depende disso (ele lê o fonte, não o tipo). M15 e M17 dão `tsc` 2 por código inalcançável no próprio vigia mutado (irrelevante). Nenhum vivo sem equivalência provada fora o D14 declarado.

### Decisões autônomas e desvios

- [AUTO-DECISION] Contagens do AC5 para os campos que não são `error`: o AC5 lista os seis acessos de hoje; uma contagem **exata** reprovaria L1 e L2 (que acrescentam leituras) e contradiria o AC4. O teste afirma contagem exata de tudo o mais (uma declaração de `reserveRes`, uma `.json(`, uma de `reserveBody`, um `error`, quatro `new LaudoUserError(`, os quatro como operando de `throw`, um `instanceof`, as declarações protegidas) e, para os campos, um **piso** por campo (`ok` 1, `laudoId` 2, `storagePath` 2, `bucket` 1) e total de ao menos seis. (motivo: AC4 prevalece; a trava de sanidade continua.)
- [AUTO-DECISION] A expressão canônica do sumidouro é comparada como a story diz (texto sem espaços); a vírgula final fica fora do nó do argumento, então as duas formas passam.
- [AUTO-DECISION] Cada mutação em memória exige, além de "ao menos uma violação", que a violação seja do AC esperado (prefixo, por exemplo `AC12 (a)` para P1), para que o M29 (vigia sem endurecimento) caia por regra e não por acaso.
- **Desvio (reforço além do texto dos ACs, permitido pelo briefing para vivos):** (i) AC12 (d) passa a exigir também o **corpo** de hoje da classe `LaudoUserError` (comparado sem espaços), por X1 e X5; (ii) AC3 (b) passa a exigir que a variável do `catch` cujo `try` lança `LaudoUserError` só seja lida em `instanceof`, `.message` e `.name`, por X2. Ambas falham fechado: mudar a classe ou o `catch` exige atualizar o teste.
- **Desvio menor:** o AC12 (c) exige também que o inicializador de `GENERIC_UPLOAD_ERROR` seja um texto fixo (o AC6 de hoje já prende o texto exato por contagem).
- Tabela de mutações em memória: o mínimo da story (C08, C09, C10, D02, D05, D07, D13, B13, B17, P1, P2, P3, P4, P7 e L1 a L4) mais X1 e X2 do reforço; as demais variantes ficaram na cópia, como o AC6 manda.
- Tempo: o arquivo inteiro (41 testes) roda em cerca de 1,8 s; os 23 testes novos somam cerca de 1,2 s (o primeiro carrega o `typescript`).

### Gate local (raiz do worktree, `244fa6e`)

`npm run lint` 0; `npm run typecheck` 0; `npm test` **1894/1894** (1871 da base mais 23 novos do arquivo: 18 para 41), `src/lib/**` linhas 94,89% (piso 93%), branches 94,34% (92%), funções 94,88% (92%); `src/app/api/**` linhas 93,92% (91%), branches 91,65% (84%), funções 95,12% (94%); "**Piso de cobertura: OK.**"; `npm run check:migrations` PASS (45 arquivos ativos). `git diff origin/main -- web/src` vazio; `git diff origin/main --stat` só tem o teste e esta story (AC8). Varredura de invisíveis no teste e na story: nenhum literal (AC9; o AC12 da `REL-FIX-033` passa).

### Não conferido pelo `@dev`

- `npm run lint` e `npm run typecheck` da raiz com cada mutante (só `tsc --noEmit` do `web/` e `eslint` dos dois arquivos); navegador, E2E, CI; efeito em tela de qualquer caminho.
- O `git merge` real com a `local/b84`.
- Cobertura do vigia vale para as variantes rodadas, não para todo caminho possível (burla deliberada fica declarada no L-B73-2).

### File List (real)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/server-error-text.test.ts` | **alterado**: `import ts from 'typescript'`; comentário do L-B73-2 reescrito (AC10); `analisarReserva` / `avaliarReserva`; testes do AC5 (2), AC6 (cobertura da tabela, 16 mutações acusadas) e AC4/AC6 (4 legítimas); nenhuma asserção existente mudada |
| `docs/stories/REL-FIX-036.prova-por-fonte-da-reserva-do-laudo.md` | esta story (Status, tarefas, Dev Agent Record, Change Log) |

## QA Results

**Quinn (`@qa`), 2026-12-08, cabeça `1f3cad0`, base `5970233`. Veredito: PASS** (gate `docs/qa/gates/REL-FIX-036-prova-por-fonte-da-reserva-do-laudo.yml`), com dois achados low de teste, um low de documentação e três informativos, nenhum bloqueante. Status não alterado (o orquestrador põe Done depois do merge). Evidências em `/tmp/claude-0/s/933048846366/scratchpad/qa-b87/`.

- **Escopo:** diff só no teste e nesta story; `web/src` com 0 bytes de diff; o teste antigo é prefixo idêntico do novo (fora o comentário do L-B73-2 e o import), 18 testes da `REL-FIX-033` intactos; nenhum skip, only ou todo; 0 invisíveis literais no teste, na story e no gate.
- **Ataque ao vigia:** os 16 caminhos crus, o controle D11, P1 a P10 (mais P3b, P6b, P7b), X1 a X5, K1, K2 e os mutantes antigos do AC13 refeitos a partir dos arquivos do `@sm`, do `@po` e do `@dev`: todos acusados pelo AC previsto; D14 passa (L-B87-1). 19 burlas minhas, com `tsc` e `eslint` limpos: o vigia não acusa nenhuma, mas o arquivo de teste derruba 14 pela contagem exata de quatro `new LaudoUserError(` do AC5 (6 delas também pelo guardrail da `REL-FIX-027`); **5 passam em tudo** (arquivo 41/41, suíte 1894/1894, piso OK), todas burla deliberada: `Symbol.hasInstance` em `Error` (Q08), setter em `Error.prototype.name` com o corpo de uma segunda requisição ou da própria reserva capturado por troca de `Response.prototype.json` (Q10b, Q15b), módulo novo de `src/lib` que reescreve a mensagem do `throw` do 401 (Q16b) e estado novo no JSX (Q13). TEST-RF36-01 e DOC-RF36-01.
- **Falsos positivos:** L1 a L4 passam; L5 reprova só o AC13 antigo (D4). Das minhas 12 refatorações, o vigia reprova 5 (tipo nomeado, desestruturar campos, mensagem em const, `headers`, classe com `ErrorOptions`), falha fechada; outras 5 passam no vigia mas quebram âncoras da tabela do AC6 com mensagem que diz o trecho, não o que fazer (INFO-RF36-01). O piso por campo do AC5 só deixa passar leitura a mais de campo não `error` (G1), e a contagem exata contradiria o AC4: aceito (INFO-RF36-02).
- **Vermelho/verde:** teste de `5970233` verde com C08, C09, C10 e D13; o da cabeça vermelho com os quatro; vigia vazio com 17 falhas; X1, X2 e X5 sem violação no vigia de `54bc4e7` e acusados na cabeça.
- **Mutantes do vigia:** M15 (duas formas), M16, M17, M18 e M29 mortos; 14 meus: 5 mortos, 8 vivos redundantes ou equivalentes, 1 vivo não equivalente (V05, regra de parâmetro do AC12 fora da tabela em memória: TEST-RF36-02).
- **Gate local:** `npm run lint` 0, `npm run typecheck` 0, `npm test` 1894/1894 (`src/lib/**` 94,89/94,34/94,88; `src/app/api/**` 93,92/91,65/95,12; "Piso de cobertura: OK."), `npm run check:migrations` PASS (45).
- **Condições:** COND-RF36-01 (CI do PR verde) e COND-RF36-02 (rebase sobre o `main` atual, `3eb34fb`, com `merge-tree` limpo hoje, e gate local refeito).
- **Não executado:** navegador, CI, E2E; `tsc` e `eslint` das variantes dos outros agentes (refiz só a acusação); suíte inteira em parte das burlas já reprovadas pelo arquivo; CodeRabbit (sem WSL).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Rascunho (Draft) da story do item B-87: reprodução por execução de 17 caminhos crus contra o teste de hoje, três desenhos medidos (R, A, A+S) e recomendação (A+S, 0,15 d) | River (`@sm`) |
| 2026-12-07 | 0.2 | Validated GO (9/10) — Status: Draft → Ready. D1 a D7 decididas; 9 burlas novas que passavam no A+S (P1 a P5, P6b, P7, P8, P9) fechadas por AC3 (b) e (c) e AC12 novo; mutantes M19 a M29; estimativa 0,2 d; texto da linha B-87 corrigido | Pax (`@po`) |
| 2026-12-08 | 0.3 | Implementada (só teste): vigia por AST e mutações em memória (`54bc4e7`), reforço depois dos mutantes em cópia, X1 e X2 e âncoras da tabela (`244fa6e`); M01 a M29 mortos, D14 declarado; gate local verde (1894 testes, piso OK). Status: Ready → Ready for Review | Dex (`@dev`) |
| 2026-12-08 | 1.0 | PR #102 mesclado (`417ed2b`); CI do PR: run `47963223777` (`pull_request`, cabeça `c489823`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1900 testes, `src/lib/**` 94.89%, 94.34% e 94.88% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47964278693` (`push`, `417ed2b`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 1900 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment rate limited — retry in 24 hours* (01:38 UTC), sem publicação; produção segue em `3eb34fb`, e o PR só muda teste e documentação. Plano atualizado (B-87 Concluída; sem linha nova); anotação de fechamento no gate da REL-FIX-033. Status: Done | orquestrador (@devops) |
