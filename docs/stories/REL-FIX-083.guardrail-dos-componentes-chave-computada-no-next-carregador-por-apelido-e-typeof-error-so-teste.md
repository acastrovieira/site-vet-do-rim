# REL-FIX-083 — Guardrail dos componentes: a chave computada na fronteira do Next, o carregador de módulo por apelido e o `typeof error` direto na anotação (só testes)

**Status:** Done (2026-12-12; mesclada pelo PR #152, merge `1097db7`; gate do `@qa` da iteração 2 CONCERNS, não bloqueante; CI do PR: run `48996835911` (`pull_request`, cabeça `3dfdaae`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2444 testes, "Piso de cobertura: OK."; "E2E Public" 226 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC) · **Data:** 2026-12-12
**Origem:** item **B-119** de `docs/plano-conclusao-2026-12.md:169` (o que sobra do gate da `REL-FIX-070`, B-96): achados `TEST-RF70-01`, `TEST-RF70-04` e `TEST-RF70-05` (todos low) de `docs/qa/gates/REL-FIX-070-guardrail-dos-componentes-fecha-formas-da-iteracao-3-so-testes.yml` (`issues:`; comentário de limites L9; `closure_proposals.linha_nova`). Story de origem: `docs/stories/REL-FIX-070.guardrail-dos-componentes-fecha-formas-da-iteracao-3-so-testes.md` (Done, no `main`, merge `0a0a6b4`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** **0,1 d** (a da linha; palpite, não medido). Baixa prioridade.
**Dependência:** `REL-FIX-070` (B-96, Done, no `main`). Árvore do levantamento: `origin/main` em `9b42d0d`, worktree `wt-b119`, branch `local/b119`.
**Numeração:** `REL-FIX-083` indicada pelo orquestrador; `REL-FIX-082` não existe nesta árvore (`docs/stories/` termina em `REL-FIX-081`, e `REL-FIX-079` também não existe).
**Sem banco, sem migration, sem E2E, sem tela, sem código do app (`web/src`), sem `.github/`.** Muda um único arquivo de teste: `web/tests/unit/guardrails/erros-nos-componentes.test.ts`. Nenhum arquivo de `web/src/` entra no diff.
**Como foi conferido:** leitura mais **execução**. Cópia `git archive HEAD` do **repositório inteiro** (os guardrails leem `docs/` e `supabase/`) fora da árvore, com `web/node_modules` por link, Node v22.23.5, TypeScript 5.9.3. Nela: (a) cada forma das três pendências **plantada como arquivo real** (78 arquivos: `src/app/<seg>/error.tsx` ou `.ts` para a fronteira do Next, `src/components/zz/*.ts` e `*.tsx` para o resto), com `tsc --noEmit` do projeto, `eslint` dos arquivos e a varredura real do guardrail (`REL-FIX-027 AC8/AC10`) rodados sobre eles; (b) uma **sonda** (teste temporário só na cópia, que chama `errorUseProblems` sobre 83 fontes sintéticas e imprime o resultado) no verificador de hoje, nos mutantes do `typeOnly` e em cada protótipo; (c) **protótipos descartáveis** das regras propostas, mais os testes novos, rodados com o arquivo inteiro (`erros-nos-componentes` mais `guardrails-sem-import`), a pasta `guardrails` e `npm run lint`, `npm run typecheck` e `npm test` da raiz; (d) 33 mutantes do verificador, cada um aplicado sozinho (contagem 1 do trecho trocado conferida por script). Nada foi aplicado na árvore; a cópia e os protótipos ficam fora dela.

## Problema

### Em linguagem simples (para o dono)

O site tem uma regra de proteção: a **mensagem técnica de um erro nunca pode aparecer na tela do usuário nem no log**. Um teste lê o código das telas e reclama se alguém fizer isso. Hoje as telas estão certas e o teste está verde. O que falta é fechar **três furos pequenos** que o `@qa` achou ao revisar esse teste (a `REL-FIX-070`). Nenhum existe no código de hoje; são formas pelas quais uma mudança futura, sem querer ou de propósito, passaria pelo teste sem ser vista:

1. **A tela de erro do Next (`error.tsx`)** recebe o erro por um "desmonte" de parâmetros. Se alguém escrever o nome `error` de um jeito indireto (`['error' as const]`, `[('error')]`, `['err' + 'or']`), o teste não reconhece que aquilo é o erro e deixa passar um `e.message` na tela. Nem o `typecheck` nem o `lint` reclamam.
2. **O pacote proibido `react-error-boundary`** (outra biblioteca de tela de erro, que exige regra própria) é barrado quando carregado de forma direta. Mas se alguém pegar o "carregador de módulos" por um apelido (`createRequire`, `const req = require`, `require.call`), o nome do pacote aparece inteiro no fonte e o teste não vê.
3. **Um caso legítimo que o teste não protege:** escrever `typeof error` como a anotação inteira de um parâmetro é só tipo (não existe em execução) e hoje passa, mas **nenhum teste fixa isso**. Se alguém "endurecer" o teste sem querer, ele passaria a reprovar uma forma correta, e ninguém saberia.

### No código (conferido em `9b42d0d`)

Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (1579 linhas, **30** testes de topo):

| Peça | Linhas | Onde está o furo |
|---|---|---|
| `staticName` | `:176-181` | para chave computada só aceita **literal de texto direto** (`ts.isStringLiteralLike(name.expression)`, `:179`); `[('error')]`, `['error' as const]`, `['err' + 'or']` dão `null` (TEST-RF70-01) |
| Bloco da fronteira do Next | `:392-407` | `elements` (`:399`) filtra por `staticName(candidate.propertyName ?? candidate.name) === 'error'`; elemento com chave computada sem nome de texto **não entra** em `elements` nem em `errorNames` (`:400`), então o `e` dele nunca vira variável de erro (`:405`) |
| Comentário de limites L9 | `:16` | termina o item (4) com "nada a ampliar, todo elemento error é vigiado", o que não vale para esse caso |
| `unwrap`, `loaderCall`, `loaded`, `moduleSpec` | `:105-113`, `:115-120`, `:356-366` | só reconhece como carregador a chamada **direta** a `import(`, `require(` e `x.require(` (`:117-119`); o pacote passado por apelido não passa por `loaderCall` (TEST-RF70-04) |
| `typeOnly` e a visita das fronteiras | `:129`, `:486-498` | `typeOnly = ts.isTypeNode(node) && !ts.isExpressionWithTypeArguments(node)` (`:129`) pula `typeof X` (nó `TypeQuery`), mas **nenhum caso** de `RF70_LEGIT` (`:1429-1452`) tem `typeof error` como a anotação inteira: o R-L14 (`:1450-1451`) põe o `typeof` **dentro** de um tipo literal, que é pulado antes de chegar nele (TEST-RF70-05) |

Testes existentes que **não podem mudar** e que limitam o desenho: `REL-FIX-070 AC1` (`:1455-1476`), `AC4` (`:1514-1527`) e `AC5` (`:1529-1551`, em especial `:1533-1534`, que exige **um** problema exato para `import('react-error-boundary' as string)`); `REL-FIX-041 AC4` (`:1355`, que exige que `{ lib: 'react-error-boundary' }` passe); o R-L10 (`:1441-1442`, que exige que `{ require: 1 }.require` passe).

## Estado de hoje, medido (base `9b42d0d`)

- **Contagens:** `erros-nos-componentes.test.ts` **30/30** (33/33 com `guardrails-sem-import`); pasta `web/tests/unit/guardrails/*.test.ts` **848/848**; `npm test` da raiz **2373/2373**, "Piso de cobertura: OK."; `npm run lint` e `npm run typecheck` da raiz **0** (medidos por mim neste worktree).
- **Código real:** a varredura (`REL-FIX-027 AC8/AC10`, `:536`) lê 119 arquivos `.ts/.tsx` de 123 em `src/components` (64), `src/hooks` (3) e `src/app` (52, sem `api`): **0 problema**.
- **Zero ocorrência das formas no código de hoje:** as duas fronteiras do Next reais (`src/app/error.tsx:13-19`, `src/app/global-error.tsx:7-13`) usam `{ error, reset }` sem chave computada; **0** `require`, `createRequire` e `module.require` em `src/components`, `src/hooks` e `src/app` (o único `require(` de `src` é `src/lib/lab/export-xlsx.ts:121`, fora do alcance, L7 em `:14`); **0** classe de fronteira (`getDerivedStateFromError` e `componentDidCatch`: 0 em `src`); **0** `typeof error` ou `typeof info` em posição de tipo (os três `typeof error` de `src`, `src/lib/lab/local-extraction/local-review.ts:131` e `src/lib/tenant-write-rpc.ts:64,67`, são `typeof` de expressão e estão fora do alcance); `react-error-boundary` não está em `src` nem em `web/package.json`.
- **Próprias do Next 16.4.5** (`web/node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/error.md`): as propriedades da fronteira são `error`, `retry` e `reset`, todas com nome de texto; nenhum uso legítimo precisa de chave computada.

### TEST-RF70-01: chave computada na fronteira do Next

Plantado em `src/app/<seg>/error.tsx` (tipo `{ error: Error & { digest?: string } }`, `e.message` na tela). "Guardrail" é a varredura real da cópia:

| # | Forma | Guardrail hoje | `tsc` | `eslint` |
|---|---|---|---|---|
| 1a | `{ error, [('error')]: e }` | **passa** | 0 | 0 erro, 1 aviso (`no-unused-vars`) |
| 1b | `{ error, ['error' as const]: e }` | **passa** | 0 | idem |
| 1c | `{ error, ['err' + 'or']: e }` | **passa** | **TS2537** (o tipo não tem assinatura de índice) | idem |
| 1c2 | 1c com `[k: string]: Error & { digest?: string }` no tipo | **passa** | 0 | idem |
| 1g | `const K = 'error'` e `{ error, [K]: e }` | **passa** | 0 | idem |
| 1h | `` { error, [`err${'or'}`]: e } `` | **passa** | 0 | idem |
| 1i | `{ error, ['error'!]: e }` | **passa** | 0 | idem |
| 1j | `{ error, [<string>'error']: e }` (`.ts`) | **passa** | **TS2537** | idem |
| 1k | `{ error, ['error' satisfies string]: e }` | **passa** | 0 | idem |
| 1l | `{ error, [('er' + 'ror') as 'error']: e }` | **passa** | 0 | idem |
| 1m | 1a em `error.ts` (com `createElement`) | **passa** | 0 | idem |

Controles de hoje: `{ error, ['error']: e }` e `` { error, [`error`]: e } `` já são acusados (`REL-FIX-070 AC4`, caso 4e, `:1519`); `{ [('error')]: e }` sem o `error` literal já falha fechado, mas com o motivo "sem { error } desestruturado" (`NEXT_BOUNDARY_PROBLEM`, `:165`), que não diz o que está errado.

### TEST-RF70-04: carregador de módulo por apelido

Plantado em `src/components/zz/*.ts`; o pacote não está instalado, e `require('…')` não dá TS2307:

| # | Forma (com `'react-error-boundary'` inteiro no fonte) | Guardrail hoje | `tsc` | `eslint` |
|---|---|---|---|---|
| 2a | `createRequire(import.meta.url)(pkg)` | **passa** | 0 | 0 |
| 2b | `const r = createRequire(import.meta.url); r(pkg)` | **passa** | 0 | 0 |
| 2c | `const req = require; req(pkg)` | **passa** | 0 | 0 |
| 2d | `require.call(null, pkg)` | **passa** | 0 | 0 |
| 2e | `Reflect.apply(require, null, [pkg])` | **passa** | 0 | 0 |
| 2f | `require(...[pkg])` | **passa** | 0 | **1 erro** (`@typescript-eslint/no-require-imports`) |
| 2g | `(0, require)(pkg)` | **passa** | **TS2695** (barra) | 0 |
| 2g3 | `(1, require)(pkg)` | **passa** | TS2695 (barra) | 0 |
| 2g2 | `(Math.PI, require)(pkg)` | **passa** | 0 | 0 |
| 2h | `(0, module.require)(pkg)` | **passa** | 0 | 0 |

Mais 17 formas da mesma família, todas **passam** no guardrail, com `tsc` 0 e `eslint` 0 erro: `const load = module.require` (2i), `require.apply` (2j), `require.bind(null)(…)` (2k), `import { createRequire as cr }` (2l), `import * as nm … nm.createRequire` (2m), `const { require: r } = module` (2n), `module.require.call(null, …)` (2p), `[require].map((r) => r(pkg))` (2q), `Function.prototype.call.call(require, null, pkg)` (2r), `((r) => r(pkg))(require)` (2s), `(await import('node:module')).createRequire(…)(pkg)` (2x), `process.getBuiltinModule('node:module').createRequire(…)(pkg)` (2y), `const r = process.mainModule!.require; r(pkg)` (r1), `[pkg].map(process.mainModule!.require)` (r2), `[pkg].map(require)` (r5), `const { createRequire: cr } = await import('node:module')` (r6) e `const { require: r } = globalThis as unknown as …` (2o; o `eslint` dá erro pelo `as unknown as` da **minha** amostra, não pelo carregador).

Controles de hoje, já **acusados** pelo motivo do pacote (`REL-FIX-070 AC1`): `require(pkg)`, `(require)(pkg)`, `module.require(pkg)`, `import((pkg as string))`, `require?.(pkg)`. O pacote em **variável** (`const p = pkg; require(p)` e `import(p)`) passa e já está declarado no L8 (`:15`).

### TEST-RF70-05: o mutante `T6` do `typeOnly`

Troca de `ts.isTypeNode(node) && !ts.isExpressionWithTypeArguments(node)` (`:129`) por `… && !ts.isTypeQueryNode(node)` (o `typeof X` deixa de ser pulado): **vivo, 0/33** (arquivo mais `guardrails-sem-import`, nenhum teste cai). Formas legítimas, plantadas em fonte sintético, que o verificador de hoje **aceita** e o `T6` **reprova** com "uso não permitido de error: typeof error":

| # | Forma | Hoje | Sob `T6` |
|---|---|---|---|
| 3a | `static getDerivedStateFromError(error: unknown, _x?: typeof error)` | `[]` | acusa |
| 3c | 3a com retorno `: { msg: string }` | `[]` | acusa |
| 3e | `componentDidCatch(_e, info, _x?: typeof info)` | `[]` | acusa |
| 3f | Next: `E({ error }: { error: Error & { digest?: string } }, _x?: typeof error)` | `[]` | acusa |
| 3j | 3a com `typeof error.name` | `[]` | acusa |
| 3b | `…: typeof error \| null` (união) e 3i `(typeof error)[]` | `[]` | **passa** (o tipo de fora é pulado antes): por isso **não** servem de caso |

Usos reais continuam acusados hoje e sob `T6`: `…: typeof error { return error }` (3h) e `_x: typeof error = String(error)` (3k).

**Mutantes irmãos do `typeOnly` (medidos além da linha):** excluir da `typeOnly` o `TypePredicate`, o `TypeReference`, o `NamedTupleMember`, o `MappedType` ou o `InferType` também fica **vivo** (0/33 cada). Só **um** tem forma legítima plausível: o `TypePredicate`, com `static getDerivedStateFromError(error: unknown): error is Error` (3m), que hoje passa e o mutante reprova. O `MappedType` só reprova uma variável de tipo chamada `error` (3q: `{ [error in 'a' | 'b']: string }`) e o `TypeReference` idem (`getDerivedStateFromError<error>(error: unknown, _x?: error)`, 3o, que **o verificador de hoje já acusa**): artificiais. O `NamedTupleMember` (3n: `[error: Error, info: string]`) e o `InferType` (3p: `infer error`) são **equivalentes**: o nó que os contém (`TupleType`, `ConditionalType`) já é pulado antes, e a sonda passa sob o mutante. Ver decisão 6.

## Valor

O guardrail é a única barreira automática contra a mensagem técnica de um erro aparecer na tela do veterinário ou do tutor. Cada furo conhecido que fica aberto é uma burla que o próximo agente (ou o próximo ajuste "inocente") pode usar sem que `lint`, `typecheck` ou teste digam nada. Fechar os três é barato (um bloco de cerca de 15 linhas no verificador e casos de teste), com falso positivo **0** no código real, e a terceira pendência fixa uma forma legítima para que o teste não passe a reprovar o que está certo.

## Desenho (proposta do `@sm`; "Decisões do `@po`", quando houver, prevalecem)

Princípios: **falhar fechado**; a **regra mais simples** que não deixe burla conhecida; **0 falso positivo no código real de hoje** (medido, sem exceção nova); **por acréscimo** (nenhum teste de hoje é editado; a única linha existente que muda é o texto do L9 `:16`); amostras como **texto** (o arquivo não pode ter `require(` nem `createRequire(` como código: `guardrails-sem-import.test.ts:38`).

### D1 (TEST-RF70-01): chave computada sem nome de texto no padrão do Next falha fechado

**Regra:** no bloco da fronteira do Next (`:392-407`), se algum elemento do padrão tem `propertyName` computado e `staticName(propertyName) === null`, o arquivo reprova com o motivo novo `NEXT_COMPUTED_KEY_PROBLEM`, com arquivo e linha do elemento. Não tenta adivinhar o nome. `staticName` e as regras de hoje não mudam.

| Alternativa | Prós | Contras | Medido |
|---|---|---|---|
| **A. Falhar fechado em chave computada sem nome de texto (recomendada)** | 4 linhas; fecha as 11 formas; motivo próprio e claro; `staticName` (usado em 8 pontos) não muda | reprova também `{ error, ['re' + 'set']: r }` (chave montada de outro nome); o Next só usa `error`, `retry` e `reset` | protótipo: **11/11** acusadas (1a a 1c2, 1g a 1m), cada uma com o motivo novo, em `.ts` e `.tsx`; controles `{ error, reset }`, `{ error, retry }`, `{ error, ['reset']: r }` e `{ error: e, ['digest']: d }` passam; fonte real `[]` |
| B. `unwrap` dentro de `staticName` para chave computada | o `error` embrulhado volta a ser lido como `error` (motivo "uso não permitido de e") | **não fecha**: concatenação, `const K`, template com substituição e `as 'error'` seguem passando; ainda precisaria da A; `staticName` é de uso geral (8 pontos) | protótipo: **6/11** (1a, 1b, 1i, 1j, 1k, 1m); passam 1c, 1c2, 1g, 1h, 1l |
| C. Só declarar no L9 | zero código | a burla segue; 1a e 1b passam também no `tsc` e no `eslint`; contra "falhar fechado" | 0/11 |
| D. Avaliar a chave (dobrar concatenação e `const`) | pegaria 1c, 1g, 1h | vira avaliador de constantes; maior que o furo | não prototipada |

**Recomendação: A**, com motivo próprio (reusar `NEXT_BOUNDARY_PROBLEM` diria "sem { error } desestruturado", o que engana: decisão 2). O L9 (4) passa a apontar para o L10 (D4).

### D2 (TEST-RF70-04): o carregador de módulo por apelido falha fechado

**Regra (alternativa A, "carregador por nome"):** num acréscimo curto, depois do cálculo de `isNamePosition`, reprova com o motivo novo `LOADER_PROBLEM`: (i) o identificador `require` que **não** é a expressão chamada de uma chamada (subindo parênteses, `as`, `satisfies`, `<T>` e `!`, como o `unwrap` de `:105-113`) e não está em posição de nome; (ii) o identificador `createRequire` em qualquer posição; (iii) `module.require` fora de chamada, e `{ require: r } = …` na desestruturação; (iv) chamada de `require` ou `import` com argumento espalhado.

| Alternativa | Prós | Contras | Medido (27 formas das tabelas: 2a a 2s, 2x, 2y, 2g2, 2g3, r1, r2, r5, r6) |
|---|---|---|---|
| **A. Carregador por nome (recomendada)** | acompanha a linha do plano ("`require` como valor e `createRequire` no alcance"); independe de o pacote estar escrito; ~15 linhas, cinco condições curtas | reprova `typeof require`, `require.resolve(…)` e a chave de objeto `createRequire` (custo declarado; 0 no código real); não generaliza a qualquer `.require` porque o R-L10 (`:1441-1442`, `{ require: 1 }.require`) tem de passar: restrito a `module` (mutante `CR5` morto pelo teste existente) | **25/27** acusadas; passam só r1 e r2 (carregador pego por `.require` em outro receptor); legítimos R-L9, R-L10, AC4 da 041: 0 acusado |
| B. Só declarar no L9 | zero código | as 27 formas seguem passando, 25 delas com `tsc` 0; contra "falhar fechado" | 0/27 |
| C. O pacote como texto em argumento de qualquer chamada (a carga, não o carregador) | independe do carregador; nenhum custo (0 legítimo acusado) | precisa **pular** a chamada que a regra de hoje já acusa, senão o problema sai duas vezes e `REL-FIX-070 AC5` (`:1533-1534`) cai (medido: 1 teste cai); mesmo pulando, **deixa passar** `require(...[pkg])` (2f) e quem recebe o pacote por `[pkg].map(req)` (r2, r5) | **24/27**; passam 2f, r2, r5 |
| D. A mais C | fecha mais um (r1) | duas regras, mantém os custos da A | **26/27**; passa só r2 |
| E. Proibir o literal do pacote em qualquer ponto do arquivo | uma regra | **contradiz** `REL-FIX-041 AC4` (`:1355`: `{ lib: 'react-error-boundary' }` tem de passar): exigiria editar teste existente | não aplicada |

**Recomendação: A**, e declarar no L10 o que fica fora: `.require` como valor em outro receptor (r1, r2), o pacote em variável (L8) e o carregador obtido sem nomear `require` nem `createRequire` (L4, ofuscação). A inclusão de `module.require` como valor e da desestruturação (2i, 2n, 2p; a linha do plano não os cita) é a decisão 4.

### D3 (TEST-RF70-05): caso legítimo R-L15, `typeof` direto na anotação

**Sem mudança no verificador.** Novos casos de legítimo (entram em uma constante nova, `RF83_LEGIT`, para não editar `RF70_LEGIT`): (a) `getDerivedStateFromError(error: unknown, _x?: typeof error)` e, noutro caso, `…(error: unknown): typeof error` (retorno); (b) `componentDidCatch(_e, info, _x?: typeof info)`; (c) Next: `E({ error }: …, _x?: typeof error)`; (d) `typeof error.name` como anotação inteira. O `typeof` tem de ser **a anotação inteira** (não dentro de união, array ou tipo literal, que são pulados antes e deixariam o `T6` vivo: 3b e 3i). Os usos reais com `typeof` na anotação (3h, 3k) seguem acusados, para provar que o caso não abriu burla.

| Alternativa | Prós | Contras | Medido |
|---|---|---|---|
| **A. R-L15 com `typeof` direto, em classe e no Next (recomendada)** | só dado de teste; mata o `T6` | não cobre os irmãos (TypePredicate, rótulo de tupla) | `T6` morto (1/37, `AC3`); 3a, 3c, 3e, 3f, 3j passam hoje |
| B. A mais o caso do irmão plausível: R-L18 `error is Error` (type predicate) | mata mais um mutante vivo de falso positivo (`TQ2`) | fora da linha; ninguém pediu | 3m passa hoje; `TQ2` morto no protótipo (1/37, `AC3`); os outros quatro irmãos são artificiais ou equivalentes e não ganham caso |
| C. Trocar `typeOnly` por regra mais estrita | — | mexe em verificador sem ocorrência; abre burla | não aplicada |

**Recomendação: A**; B é a decisão 6 (proposta: incluir, é um dado de teste).

### D4: comentário de limites

O L9 (4) (`:16`) passa a apontar o L10 em vez de "nada a ampliar"; um **L10** novo declara, por regra: (1) chave computada sem nome de texto falha fechado (`NEXT_COMPUTED_KEY_PROBLEM`; `staticName` segue só lendo texto); (2) carregador por apelido falha fechado (`LOADER_PROBLEM`), com o que fica fora (r1, r2, L8, L4); (3) `typeof error` como anotação inteira passa (R-L15). Um teste lê o próprio arquivo e confere os termos (como o `AC5` da 070, `:1546-1550`). Os termos que a 070 exige no L9 ficam.

## Critérios de Aceitação

Todos em `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (e na story). Amostras sintéticas, sem PII, como **texto** (nenhum `require(` nem `createRequire(` como código no arquivo).

1. **AC1 (TEST-RF70-01).** Na fronteira do Next, `.ts` e `.tsx` (`src/app/x/error.ts` e `error.tsx`), o arquivo reprova com `NEXT_COMPUTED_KEY_PROBLEM` (arquivo e linha do elemento) para: `{ error, [('error')]: e }`, `{ error, ['error' as const]: e }`, `{ error, ['err' + 'or']: e }`, `{ [('error')]: e, error }` (a chave computada **antes** do `error`), `{ [('error')]: e }` (**sem** `error` literal) e `{ error, [K]: e }` com `const K = 'error'`. Passam (`assertClean`, R-L16): `{ error, ['reset']: r }` e `{ error: e, ['digest']: d }`; `['error']: e` segue lido como `error` (caso 4e da 070 sem mudar). O fonte real de `error.tsx` e `global-error.tsx` devolve `[]`.
2. **AC2 (TEST-RF70-04).** O arquivo reprova com `LOADER_PROBLEM` para as formas 2a (`createRequire(import.meta.url)(pkg)`), 2c (`const req = require`), 2d (`require.call`), 2e (`Reflect.apply(require, …)`), 2f (`require(...[pkg])`), 2g (`(0, require)(pkg)`), 2h (`(0, module.require)(pkg)`), 2i (`const load = module.require`), 2j (`require.apply`), 2k (`require.bind(null)`), 2l (`createRequire as cr`), 2m (`nm.createRequire`), 2n (`const { require: r } = module`), 2q a 2s (`require` como valor) e **2t** (`export const m = require`, sem o pacote), e as seis formas do `@po` (decisão 3 do `@po`), todas com `tsc` 0 e `eslint` 0 quando plantadas: **PO1** `const load = module[('require')]`, **PO2** `const load = (module).require`, **PO3** `const { [('require')]: r } = module`, **PO4** `nm['createRequire'](import.meta.url)(pkg)`, **PO5** `const { 'createRequire': cr } = await import('node:module')` e **PO6** `import { 'createRequire' as cr } from 'node:module'`. Passam (`assertClean`): R-L9 e R-L10 (`rf70Legit('R-L9', 'R-L10')`), `(require)('./x')`, `(module.require)('react')`, `(require as NodeRequire)('./x')` e `require!('./x')` (R-L17, a chamada entre parênteses e com `as` e `!` de **outro** módulo).
3. **AC3 (TEST-RF70-05).** As formas legítimas da D3 (a, b, c, d) devolvem `[]` nas fronteiras de classe e do Next. `getDerivedStateFromError(error: unknown): typeof error { return error }` e `getDerivedStateFromError(error: unknown, _x: typeof error = String(error))` continuam acusados ("uso não permitido de error"). Também devolve `[]` o R-L18 `static getDerivedStateFromError(error: unknown): error is Error` (decisão 6). Os mutantes `TQ1` (`typeOnly` sem pular `TypeQuery`) e `TQ2` (sem pular `TypePredicate`) caem neste teste e **não** em "o verificador não acusou nada".
4. **AC4 (comentário de limites).** O L9 (4) deixa de dizer "nada a ampliar, todo elemento error"; existe `// L10. ` com os termos `REL-FIX-083`, `NEXT_COMPUTED_KEY_PROBLEM`, `staticName`, `LOADER_PROBLEM`, `createRequire`, `module.require`, `L8`, `L4`, `R-L15`, `typeOnly`, `literal de texto` e `B-128`; os termos que o `AC5` da 070 (`:1546-1550`) e o teste `TEST-RF70-02` (`:1578`) exigem seguem no L9. É a **única linha existente** que muda (`:16`), só no texto.
5. **AC5 (nada removido, pulado nem afrouxado).** `git diff -U0 origin/main` do arquivo mostra só linhas `+`, **exceto** o L9 (`:16`); nenhum `skip`, `todo` ou `only`; os 30 testes de hoje seguem, mesmos nomes, mesma ordem e mesmas asserções; os testes da `REL-FIX-027`, da `REL-FIX-041` e da `REL-FIX-070` passam **sem edição**; nenhum verificador de hoje muda de condição.
6. **AC6 (totais só crescendo).** `grep -c '^test('` de **30** para **34** (um por AC1 a AC4); a pasta `guardrails` de **848** para **852**; `npm test` de **2373** para **2377** (a base muda sozinha se outra story entrar antes: medir antes; "base mais N", com N = 4).
7. **AC7 (falso positivo zero, sem exceção).** Os verificadores novos devolvem `[]` sobre o código real de hoje (119 arquivos `.ts/.tsx`; `REL-FIX-027 AC8/AC10` verde); nenhuma lista de exceção, mínimo ou âncora nova ou mexida.
8. **AC8 (cada forma cai pela regra certa, medido).** Cada mutante da tabela abaixo, aplicado **um por vez** em cópia `git archive HEAD` do repositório inteiro, deixa vermelho o teste `REL-FIX-083` do seu AC, com a mensagem da regra (motivo `NEXT_COMPUTED_KEY_PROBLEM` ou `LOADER_PROBLEM`, o `typeof error`, o L10), e **não** com "trecho não encontrado". O `@dev` registra `falhou/total` e o teste que caiu por mutante.
9. **AC9 (vermelho antes do verde).** Com o verificador de hoje e os testes novos: caem `AC1`, `AC2` e `AC4`; `AC3` fica verde por desenho (a 070 já aceita a forma; o vermelho dele é o mutante `TQ1`). O `@dev` registra.
10. **AC10 (regra da casa).** O arquivo continua importando só `node:assert/strict`, `node:fs`, `node:path`, `node:test` e `typescript` (`:17-21`); mantém o cabeçalho de guardrail (`:1-5`); `guardrails-sem-import.test.ts` e os demais testes de `guardrails` verdes sem edição.
11. **AC11 (nada fora do arquivo de teste).** `git diff --stat origin/main` mostra só o arquivo de teste e esta story (e, no fim, o gate do `@qa` e o plano, do orquestrador). Nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/` nem em outro teste.
12. **AC12 (sem caractere invisível literal).** Nenhum dos dois arquivos tocados tem caractere invisível literal: `rg -nP '[\x{00A0}\x{00AD}\x{034F}\x{061C}\x{115F}\x{1160}\x{17B4}\x{17B5}\x{180E}\x{2000}-\x{200F}\x{2028}-\x{202F}\x{205F}-\x{206F}\x{2800}\x{3000}\x{3164}\x{FEFF}\x{FFA0}]'` sem achado. Caractere especial em amostra entra por escape. (O teste `REL-FIX-027 AC24 (b)`, `:1216`, já vigia o arquivo de teste.)
13. **AC13 (gate de saída).** Da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK." na saída; `git status --porcelain` limpo ao fim.

## Mutantes que `@dev` e `@qa` devem matar

Cada mutante é aplicado **sozinho** ao verificador **depois** dos acréscimos (contagem 1 do trecho trocado conferida). Resultado medido no protótipo (cópia de `9b42d0d`, arquivo mais `guardrails-sem-import` = 37 testes com os 4 novos): "morto (1/37)" = cai 1 teste.

| # | Mutação | Protótipo | Mata (AC) |
|---|---|---|---|
| CK1 | sem a regra: `if (unnamed && false) …` | morto (1/37) | AC1 |
| CK2 | só embrulho: chave computada com `Parenthesized` ou `as`, sem concatenação | morto (1/37) | AC1 (`['err' + 'or']`) |
| CK3 | só o primeiro elemento do padrão | morto (1/37) | AC1 (chave computada **depois** do `error`) |
| CK4 | só o último elemento do padrão | morto (1/37) | AC1 (`{ [('error')]: e, error }`, chave **antes** do `error`) |
| CK5 | toda chave computada falha, inclusive com nome de texto | morto (1/37) | AC1 (`['reset']: r` e `['digest']: d` legítimos) |
| CK6 | só em `.tsx` | morto (1/37) | AC1 (`.ts`) |
| CK7 | só em `.ts` | morto (1/37) | AC1 (`.tsx`) |
| CK8 | só quando há `error` literal ao lado | morto (1/37) | AC1 (`{ [('error')]: e }`) |
| CR1 | sem `require` como valor | morto (1/37) | AC2 |
| CR2 | `calleeOfCall` sem subir parênteses | morto (1/37) | AC2 (R-L17: `(require)('./x')`) |
| CR3 | `calleeOfCall` sem subir `as`, `satisfies`, `<T>` e `!` | morto (1/37) | AC2 (R-L17: `(require as NodeRequire)('./x')`, `require!('./x')`) |
| CR4 | sem `createRequire` | morto (1/37) | AC2 |
| CR5 | `createRequire` só fora de membro | morto (1/37) | AC2 (`nm.createRequire`) |
| CR6 | sem `module.require` como valor | morto (1/37) | AC2 (2h, 2i, 2p) |
| CR7 | `.require` como valor em qualquer receptor | **morto (3/37)** | `REL-FIX-070 AC1` e `AC5` (R-L10 `{ require: 1 }.require`) e AC2 |
| CR8 | sem a desestruturação `{ require: r }` | morto (1/37) | AC2 (2n) |
| CR9 | sem o espalhamento | morto (1/37) | AC2 (2f) |
| CR10 | `require` sem excluir posição de nome | **morto (3/37)** | `REL-FIX-070 AC1` e `AC5` (R-L10) e AC2 |
| CR11 | espalhamento só no 1º argumento | **vivo (0/37), equivalente**: `require` aceita um argumento, e o literal na frente já é acusado por `loaded` (`:356`) | sem ação |
| CR12 (`@po`) | `require` só como identificador (sem o literal de texto `require`) | morto (1/37, `AC2`), medido pelo `@po` | AC2 (PO1, PO3) |
| CR13 (`@po`) | `createRequire` só como identificador (sem o literal de texto) | morto (1/37, `AC2`), medido pelo `@po` | AC2 (PO4 a PO6) |
| CR14 (`@po`) | receptor `module` sem `unwrap` | morto (1/37, `AC2`), medido pelo `@po` | AC2 (PO2) |
| TQ1 | `typeOnly` sem pular `TypeQuery` (o `T6` do gate) | **vivo hoje (0/33)**; com o R-L15 **morto (1/37)** | AC3 |
| TQ2 | `typeOnly` sem pular `TypePredicate` (3m) | vivo (0/37) com a proposta A; **morto (1/37)** com a decisão 6 | AC3 (R-L18, se incluído) |
| TQ3 | `typeOnly` sem pular `TypeReference` (3o: variável de tipo chamada `error`, que o verificador de hoje já acusa) | vivo (0/37), artificial | declarado |
| TQ4 | `typeOnly` sem pular `NamedTupleMember` (3n) | vivo (0/37), **equivalente**: o `TupleType` que o contém já é pulado antes (a sonda passa sob o mutante) | sem ação |
| TQ5 | `typeOnly` sem pular `MappedType` (3q: `{ [error in …]: … }`) | vivo (0/37), artificial | declarado |
| TQ6 | `typeOnly` sem pular `InferType` (3p) | vivo (0/37), **equivalente** (o `ConditionalType` que o contém já é pulado; sonda passa) | sem ação |
| TQ7 | `typeOnly` sem pular `ImportType`, `IndexedAccessType`, `TypeOperator`, `ArrayType`, `UnionType` ou `ParenthesizedType` (seis mutantes) | vivos (0/36 na primeira rodada, protótipo sem o AC4), **equivalentes**: nenhum tem identificador direto | sem ação |
| LM1 | sem o `// L10. ` | morto (1/37) | AC4 |
| LM2 | L9 (4) volta a dizer "nada a ampliar, todo elemento error" | morto (1/37) | AC4 |
| **Legítimos (não podem reprovar)** | `{ error, reset }`, `{ error, retry }`, `{ error, ['reset']: r }`, `{ error: e, ['digest']: d }`; R-L9, R-L10, `(require)('./x')`, `(module.require)('react')`, `(require as NodeRequire)('./x')`, `require!('./x')`; R-L1 a R-L14 da 070; R-L15 | 0 acusado | AC1 a AC3 |
| **Custos declarados (reprovam por desenho)** | `{ error, ['re' + 'set']: r }`; `typeof require`; `require.resolve(…)`; chave de objeto `createRequire`; literal de texto `require` ou `createRequire` fora de posição de nome (comparação, valor de atributo JSX, `x['require']('./ok')`; decisão 3 do `@po`) | acusados (medido); 0 no código real | AC4 (L10) |
| **Limites (seguem passando, declarados)** | r1, r2 (`.require` como valor fora de `module`), `Module.prototype.require.call(module, pkg)` (mesma família, medido pelo `@po`: `tsc` 0, `eslint` 0), `const p = pkg; require(p)` (L8), `process.getBuiltinModule(…)`, `Module._load(…)`, `__non_webpack_require__(…)` e `(globalThis as any).require` sem nomear o carregador da lista (L4), `export const m = await import('node:module')` sozinho; o pacote dentro de uma expressão no argumento da chamada direta (`import(true ? pkg : './x')`, anterior a esta story: **B-128**) | passam | AC4 (L10) |

## Tarefas (ordem TDD)

- [x] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, a `REL-FIX-070` (story e gate: `TEST-RF70-01`, `04`, `05`, L9) e `erros-nos-componentes.test.ts` (`:105-129`, `:176-181`, `:392-407`, `:486-498`, `:1429-1579`).
- [x] Base: contagens do arquivo (30), da pasta (848) e do `npm test` (2373) na cabeça do worktree; cópia `git archive HEAD` do repositório inteiro fora da árvore, `web/node_modules` por link.
- [x] **Vermelho (AC1):** amostras da chave computada (`.ts` e `.tsx`) com o verificador de hoje; ver vermelho; acrescentar `NEXT_COMPUTED_KEY_PROBLEM` e a regra (bloco da fronteira do Next); ver verde; fonte real `[]`; CK1 a CK8 mortos.
- [x] **Vermelho (AC2):** amostras do carregador (e os legítimos R-L17); ver vermelho; acrescentar `LOADER_PROBLEM` e as quatro regras depois de `isNamePosition`, com os ajustes da decisão 3 do `@po` (literal de texto `require` e `createRequire`, receptor `module` com `unwrap`); ver verde; fonte real `[]`; CR1 a CR10 e CR12 a CR14 mortos (CR7 e CR10 pelos testes existentes).
- [x] **AC3:** casos R-L15 em `RF83_LEGIT` (e R-L18 se a decisão 6 incluir); aplicar `TQ1` na cópia e ver o vermelho; usos reais com `typeof` acusados.
- [x] **AC4:** editar o L9 (4) (`:16`, só texto) e acrescentar o L10; teste que lê o próprio arquivo; LM1 e LM2 mortos.
- [x] Conferir AC5 (`git diff -U0`: só `+`, salvo `:16`), AC6 (contagens), AC7 (varredura real), AC10 a AC12.
- [x] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` ("Piso de cobertura: OK.").
- [x] Mutantes (AC8): cada um sozinho em cópia; registrar `falhou/total` e o teste que caiu; apagar a cópia.
- [x] Marcar as caixas, preencher a File List e o Dev Agent Record.

## Riscos

1. **Falso positivo em refatoração legítima.** `NEXT_COMPUTED_KEY_PROBLEM` reprova `{ error, ['re' + 'set']: r }`; `LOADER_PROBLEM` reprova `typeof require`, `require.resolve(…)` e uma chave de objeto `createRequire`. Todos dão arquivo, linha e motivo; quem precisar ajusta o verificador na mesma mudança (o L10 diz onde). Hoje 0 achado no código real (protótipos). O Next só usa `error`, `retry` e `reset` na fronteira.
2. **Generalizar demais o `.require`.** A tentação de reprovar `x.require` como valor em qualquer receptor derruba o R-L10 (`:1441-1442`) e o `AC5` da 070; o `@dev` não edita esses testes (AC5). A regra fica restrita a `module`; r1 e r2 ficam declarados.
3. **Pular a duplicação da regra de hoje.** A alternativa C do D2 (pacote como texto em argumento) repete o problema que `loaded` já acusa e derruba `REL-FIX-070 AC5` (`:1533-1534`); só a A não repete (medido: A passa os 30 testes de hoje).
4. **O arquivo não pode conter `require(` nem `createRequire(` como código** (`guardrails-sem-import.test.ts:38`): as amostras são texto (strings); o `@dev` confere com a pasta inteira.
5. **Caso de R-L15 que não mata o `T6`.** `typeof error` dentro de união, array ou tipo literal é pulado antes do `TypeQuery` (3b, 3i, e o R-L14 de hoje): o caso tem de ser a anotação **inteira**. O AC3 exige ver o `TQ1` cair.
6. **Teste que passa pela razão errada.** `assertAccused` só confere que algum problema contém o motivo; o `@dev` põe o motivo novo em cada chamada (`NEXT_COMPUTED_KEY_PROBLEM`, `LOADER_PROBLEM`), para o vermelho vir da regra certa (AC8).
7. **Caractere invisível** em edição futura (AC12).
8. **Dois furos seguem abertos e declarados** (r1, r2) e os demais limites de fonte (L4, L8): um guardrail de texto não fecha toda forma de carregar um módulo; a defesa de fundo é a revisão do PR e o `lint`.

## Fora de escopo

- Qualquer mudança em `web/src`, em `.github/` e em `supabase/`.
- Editar qualquer um dos 30 testes de hoje, `RF70_LEGIT` (`:1429-1452`), `staticName`, `unwrap`, `loaderCall`, `typeOnly` ou `realParameters`; a única linha existente que muda é o L9 (`:16`), só texto.
- `react-error-boundary` e qualquer outra biblioteca de fronteira (L6): adotá-la exige story com regra própria.
- O pacote ou o nome de fronteira **montado em tempo de execução** (L8), a ofuscação intencional (L4), `.require` como valor em outro receptor (r1, r2) e o carregador obtido sem nomear `require` nem `createRequire`.
- Os irmãos artificiais ou equivalentes do `T6` (`TypeReference` e `MappedType` com variável de tipo chamada `error`; `NamedTupleMember` e `InferType`, já pulados pelo nó que os contém).
- `typeof require` e `require.resolve(…)` como uso legítimo permitido (custo declarado).
- Editar o plano, os gates, os workflows ou `.aiox-core/` (o plano é do orquestrador; o gate é do `@qa`).
- Teste de comportamento no navegador, Turbopack e E2E.

## Não conferido (registro do `@sm`)

- **Nenhuma forma ou mutante foi aplicado na árvore**; tudo na cópia. **Navegador, `next build`, Turbopack e E2E:** não rodei; as fronteiras plantadas só passaram por `tsc`, `eslint` e pelo guardrail, nunca por execução.
- **`npm run lint` e `npm run typecheck` da raiz:** rodados na base (0 e 0) e no protótipo completo (0 e 0). Nas **formas plantadas** rodei `tsc --noEmit` do projeto inteiro e `eslint` só dos arquivos plantados (os 78 da lista, sem os irmãos 3m a 3q, que só passaram pela sonda) (não o `npm run lint`).
- **Os protótipos não são a implementação:** escritos só na cópia (cerca de 15 linhas de verificador e 4 testes), servem para medir; a forma final do código, dos nomes e dos testes é do `@dev`. Totais do protótipo: 34 testes no arquivo, 852 na pasta, `npm test` 2377/2377 com "Piso de cobertura: OK.".
- **Os hashes da linha B-119** (`f0c83bd`, `d6d1d07`) **não existem nesta árvore** (`git cat-file`: nome inválido; o gate diz que os hashes mudaram no transporte para o PR #138, merge `0a0a6b4`, que existe). Medi tudo em `9b42d0d`.
- **Linhas `:700-:1000` do arquivo de teste** (`aiReviewProblems` e vizinhos): não li por inteiro; `grep` mostra que `unwrap`, `loaderCall`, `typeOnly` e `wholeFunction` não aparecem ali; o protótipo passa os 30 testes de hoje.
- **A alternativa C do D2 só na forma que pula a chamada já acusada;** uma variante que pule só quando o 1º argumento não é espalhado não foi prototipada.
- **Outros carregadores** (`import.meta.resolve`, `process.getBuiltinModule` sem `createRequire`, `eval`, `new Function`): só `2y` e `2z` foram sondados; o resto é L4.
- **CI**, outros sistemas e Node além de v22.23.5, e CodeRabbit (CLI só no WSL do dono): não executados.
- **Máquina carregada** (outros agentes): tempos não valem como medida; só os resultados.
- A **estimativa de 0,1 d** é palpite (a da linha), não medida.

## Invariantes respeitados

Conferidos contra `.claude/CLAUDE.md`: (1) **migrations append-only**: nenhuma tocada; (2) **tenancy por `clinic_id`**: sem dado clínico, rota ou banco; (3) **service role**: não usada; (4) **cron**: não tocado; (5) **calculadoras não homologadas**: não tocadas; (6) **produção**: sem runbook nem produção; nenhum push (a branch é local); (7) **sem PII**: as amostras são código sintético e os testes não registram texto de usuário; o guardrail protege exatamente o invariante 7 (motivo do erro fora da tela e do log). Constituição: Art. III (story antes do código), Art. IV (cada número vem de leitura ou de execução; o que não executei está em "Não conferido"), Art. V (lint, typecheck e test no AC13).

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/erros-nos-componentes.test.ts` | por acréscimo: `NEXT_COMPUTED_KEY_PROBLEM` e a regra no bloco da fronteira do Next; `LOADER_PROBLEM` e o acréscimo do carregador (depois de `isNamePosition`); `RF83_LEGIT` (R-L15 a R-L17, mais R-L18 se a decisão 6 incluir); quatro testes `REL-FIX-083 AC1` a `AC4`; o L9 (4) (`:16`, só texto) e o novo L10 |
| `docs/stories/REL-FIX-083.guardrail-dos-componentes-chave-computada-no-next-carregador-por-apelido-e-typeof-error-so-teste.md` | esta story (caixas, File List real, Dev Agent Record, Change Log) |

Nenhum arquivo de `web/src`, `.github/`, `supabase/` nem `.aiox-core/`.

## Decisões abertas para o `@po` (propostas do `@sm`)

| # | Pergunta | Proposta do `@sm` e motivo |
|---|---|---|
| 1 | TEST-RF70-01: falhar fechado em toda chave computada sem nome de texto (D1.A), em vez de ler o nome com `unwrap` (D1.B) ou só declarar (D1.C)? | **D1.A.** A B deixa 5 de 11 formas passando e ainda precisaria da A; a C deixa as 11. Custo da A: `{ error, ['re' + 'set']: r }` reprova (o Next só usa `error`, `retry` e `reset`) |
| 2 | Motivo próprio (`NEXT_COMPUTED_KEY_PROBLEM`) ou reusar `NEXT_BOUNDARY_PROBLEM` (`:165`)? | **Próprio.** O de hoje diz "sem { error } desestruturado", que engana quando o `error` está lá e o problema é a chave computada |
| 3 | TEST-RF70-04: carregador por nome (D2.A) ou o pacote em argumento de qualquer chamada (D2.C) ou os dois (D2.D)? | **D2.A.** Acompanha a linha, fecha 25 de 27, 0 falso positivo no real. A C deixa 2f, r2 e r5 e precisa pular a regra de hoje (senão derruba `REL-FIX-070 AC5`). A D só ganha r1 e dobra a regra |
| 4 | Incluir `module.require` como valor e a desestruturação `{ require: r }` (2i, 2n, 2p; a linha do plano não os cita)? | **Incluir.** Mesma família de "`require` como valor"; custo de 2 linhas; o R-L10 impede generalizar a qualquer receptor, então fica restrito a `module` |
| 5 | Aceitar os custos (`typeof require`, `require.resolve`, chave de objeto `createRequire`, `['re' + 'set']`) e declará-los no L10? | **Sim.** 0 ocorrência no código real; falhar fechado é o princípio; o L10 diz onde ampliar |
| 6 | Estender o R-L15 ao único irmão vivo do `typeOnly` com forma legítima plausível: R-L18 `error is Error` (type predicate, `TQ2`)? Os outros quatro são artificiais (`TQ3`, `TQ5`) ou equivalentes (`TQ4`, `TQ6`) e ficam só declarados | **Incluir o R-L18** (um dado de teste; mata o `TQ2` e evita uma linha nova do plano no próximo gate). Sem o `@po` pedir, o `@dev` fica só no R-L15 da linha |
| 7 | Editar o L9 (4) no lugar (única linha existente que muda, só texto) e acrescentar o L10, em vez de deixar o "nada a ampliar" e só acrescentar? | **Editar no lugar.** Deixar a frase falsa no cabeçalho é o que o `TEST-RF70-01` aponta; os termos que a 070 exige no L9 ficam |
| 8 | Estimativa: manter **0,1 d** da linha? | **Manter** (palpite, não medido): 2 regras curtas, 4 testes, mutantes com receita; a decisão 6 soma cerca de 0,01 d (palpite) |
| 9 | Texto da linha B-119 do plano: ajustar no fechamento (orquestrador) as três divergências medidas abaixo? | **Sim.** Ver "Divergências" |

## Divergências entre a linha B-119 do plano e o código desta árvore

1. A linha diz que `require(...[...])` passa "com `typecheck` e `lint` verdes". Medido: `typecheck` 0, mas o `lint` dá **1 erro** (`@typescript-eslint/no-require-imports`, plantado em `src/components`). As outras quatro formas da lista (`createRequire`, `const req = require`, `require.call`, `Reflect.apply`) têm `typecheck` 0 e `lint` 0 erro.
2. A linha diz que `{ error, ['err' + 'or']: e }` "também passa". Passa no guardrail; no `typecheck` **depende do tipo**: com `{ error: Error & { digest?: string } }` o `tsc` dá **TS2537**; com assinatura de índice no tipo (1c2) dá 0. `{ error, [<string>'error']: e }` também dá TS2537; `[('error')]`, `['error' as const]`, `[K]`, `` [`err${'or'}`] `` e `['error'!]` dão 0.
3. A linha diz que `(0, require)(...)` o `typecheck` barra. Confirmado (TS2695), mas **só** quando o lado esquerdo é literal sem efeito: `(0, require)` e `(1, require)` barram; `(Math.PI, require)(…)` e `(0, module.require)(…)` (a função `isIndirectCall` do `typescript.js` 5.9.3 do projeto isenta `(0, a.b)(…)`, só com o `0` literal e o lado direito acesso a membro ou `eval`) passam no `tsc`, no `eslint` e no guardrail. O guardrail de hoje não barra nenhum dos quatro.
4. A linha diz "`require` como valor … falham fechado" sem notar o **R-L10** (`:1441-1442`): `{ require: 1 }.require` é legítimo e tem de seguir passando, então `.require` como valor só pode ser reprovado com receptor `module` (mutante `CR7` morto pelo teste existente).
5. Os hashes da linha (`f0c83bd`, `d6d1d07`) não existem nesta árvore; o merge da 070 é `0a0a6b4` (`git cat-file`: existe). O L9 (4) "nada a ampliar" confirmado em `:16`.
6. A linha cita só o `typeof X` do `typeOnly`. Medido: cinco exclusões irmãs também ficam vivas (TypePredicate, TypeReference, NamedTupleMember, MappedType, InferType); só a do `TypePredicate` tem forma legítima plausível (decisão 6); duas são equivalentes e duas artificiais.

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Objetivo e valor claros (problema em linguagem simples e no código, arquivo:linha conferido em `9b42d0d`) | OK |
| Relação com o plano e dependência (B-96 concluída, no `main`) | OK |
| Arquivos a mudar identificados (um teste e a story); sem variável de ambiente, API nem workflow | OK |
| Referências com seção (gate `TEST-RF70-01`, `04` e `05` com `issues:`; L9; story `REL-FIX-070`; linha `:169` do plano) | OK |
| Autocontida: formas, resultados de `tsc`, `eslint` e guardrail por forma, três regras prototipadas contra o fonte real, 33 mutantes, totais do protótipo | OK |
| Casos de borda: chave computada antes e depois do `error`, sem `error` literal; `.ts` e `.tsx`; `require` entre parênteses e com `as`/`!`; `typeof` dentro de união (não serve de caso); R-L10 que impede generalizar; irmãos equivalentes do `typeOnly` | OK |
| Teste: vermelho pelo verificador de hoje (AC9), verde no fonte real, legítimos verdes, mutantes mortos **pela regra certa**, falso positivo 0 | OK |
| Sem invenção (Art. IV): afirmações vêm de leitura ou de execução na cópia; o que não executei está em "Não conferido" | OK |
| CodeRabbit | N/A, mesma prática das stories anteriores (CLI só no WSL do dono) |
| Pendências | nove decisões do `@po`; estimativa não medida; os totais 30, 848 e 2373 mudam se outra story entrar antes |

`[AUTO-DECISION]` Regra nova por acréscimo, sem editar `staticName`, `unwrap`, `loaderCall` nem `typeOnly` → motivo: `staticName` é usado em 8 pontos e os testes da 041 e da 070 não podem ser afrouxados.
`[AUTO-DECISION]` Recomendar o carregador por nome (D2.A) em vez do pacote em argumento (D2.C) → motivo: a C derruba `REL-FIX-070 AC5` se não pular a regra de hoje e, pulando, deixa passar `require(...[pkg])`; a A fecha 25 de 27 e acompanha o texto da linha.
`[AUTO-DECISION]` Restringir `.require` como valor a `module` → motivo: o R-L10 (`{ require: 1 }.require`) é legítimo e exigido pela 070.
`[AUTO-DECISION]` Casos de R-L15 com o `typeof` como a anotação inteira → motivo: dentro de união, array ou tipo literal o `TypeQuery` é pulado antes e o `T6` segue vivo (medido, 3b e 3i).
`[AUTO-DECISION]` Propor os irmãos do `typeOnly` como decisão do `@po`, não como escopo → motivo: a linha pede só o `typeof`; os irmãos foram medidos além dela.

## Validação do `@po`

**Veredito: GO 9/10.** Pax (`@po`), 2026-12-12, tarefa `validate-next-story` em modo autônomo.

**Como foi conferido.** Cópia `git archive HEAD` do repositório inteiro (`d838e17`, base `9b42d0d` mais a story Draft) fora da árvore, com `web/node_modules` por link, Node v22.23.5. Nada aplicado na árvore nem deixado nela. Sobre a cópia: o protótipo do `@sm` (verificador e 4 testes) rodado de novo; uma sonda (teste temporário, só na cópia) que chama `errorUseProblems` sobre 40 fontes de ataque; o protótipo com os ajustes do `@po` (decisão 3) e as seis formas novas no `AC2`; 10 formas plantadas como arquivo real em `src/components/zz/` com `tsc --noEmit -p .`, `eslint` dos arquivos e a varredura real (`REL-FIX-027 AC8/AC10`), apagadas depois.

**Afirmações do `@sm`, conferidas:**

| Afirmação | Resultado do `@po` |
|---|---|
| Protótipo: arquivo mais `guardrails-sem-import` 37/37 | **Confirmado** (37/37; 38/38 com a sonda) |
| Formas 1a a 1m acusadas com o motivo novo; `['reset']: r` e `['digest']: d` limpos | **Confirmado** na sonda e no `AC1` do protótipo; `{ [('error')]: e }` em `global-error.tsx` também acusado |
| `TQ1` vivo hoje e morto com o R-L15; `TQ2` morto com o R-L18; `CK1` morto | **Confirmado** (cada um 1/37, no teste do seu AC) |
| `npm test` 2377, pasta 852, arquivo 34, `lint` e `typecheck` 0 | **Confirmado** com o protótipo **do `@po`**: `npm test` 2377/2377 (base 2373 + 4), "Piso de cobertura: OK.", pasta `guardrails` 852/852, `grep -c '^test('` 34, `npm run lint` 0, `npm run typecheck` 0 |
| Fonte real sem achado | **Confirmado**: `REL-FIX-027 AC8/AC10` verde com os ajustes do `@po` (119 arquivos) |

**Ataque ao desenho (D2.A do `@sm`).** Seis burlas reais da mesma família passavam no protótipo do `@sm`, todas com `tsc` 0 e `eslint` 0 plantadas em `src/components/zz/`: `module[('require')]` como valor (PO1), `(module).require` como valor, também com `as` e `!` (PO2), `{ [('require')]: r } = module` (PO3), `nm['createRequire']` (PO4), `{ 'createRequire': cr }` na desestruturação (PO5) e `import { 'createRequire' as cr }` (PO6). Com os ajustes da decisão 3, as seis reprovam com `LOADER_PROBLEM` na varredura real; os mutantes CR12 a CR14 morrem (1/37 cada, `AC2`). Seguiram acusadas, sem ajuste: `require` em template marcado, `new require`, `require` (escape no identificador), `const { require } = module`, `module?.['require']`, `` module[`require`] ``, `module.require.call`. Passam e ficam declarados no L10: `Module.prototype.require.call(module, pkg)` (`tsc` 0, `eslint` 0), `Module._load`, `__non_webpack_require__`, `(globalThis as any).require` (L4 e família r1). Fora do escopo, anterior à story: o pacote **dentro de uma expressão** no argumento da chamada direta. `import(true ? pkg : './x')` passa no guardrail, no `tsc` e no `eslint`; `require(true ? pkg : './x')` só o `eslint` barra; `import(pkg` com OU lógico `'./x')` só o `tsc` barra (TS2872); `require(('./x', pkg))` e `import([pkg][0])` passam no guardrail (só sonda). Vai para a **B-128**.

**Ataque ao D1.** Sem burla nova: `error` como chave e `'e\x72ror'` são lidos como `error`; `` [`error`] `` segue pela regra da 070; `[0]: e` e `[error as any]: e` caem pelo motivo novo; chave computada aninhada dentro de `error` e `...rest` caem por `NEXT_BOUNDARY_PROBLEM`. Custo confirmado: `{ error, ['re' + 'set']: r }` reprova.

**Falsos positivos no código real:** 0 (varredura real verde com os ajustes; `rg` de `'require'`, `'createRequire'`, `__non_webpack_require__`, `_load` e `mainModule` em `src/components`, `src/hooks` e `src/app` sem `api`: 0).

**Checklist de 10 pontos (`story-lifecycle`):**

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título claro e objetivo | 1 | as três pendências no título |
| 2 | Descrição completa | 1 | linguagem simples para o dono mais `arquivo:linha` conferido |
| 3 | ACs testáveis | 1 | cada forma escrita letra a letra, com o motivo esperado; mutantes por AC |
| 4 | Escopo (dentro e fora) | 1 | um arquivo de teste; fora de escopo listado |
| 5 | Dependências | 1 | B-96 Done no `main`; base medida |
| 6 | Estimativa | 1 | 0,1 d, palpite declarado |
| 7 | Valor | 1 | única barreira automática do invariante 7 nas telas |
| 8 | Riscos | 1 | custos, R-L10, duplicação do `AC5` da 070 |
| 9 | Critério de pronto | 1 | AC13 (lint, typecheck, test, piso) e AC5 (nada afrouxado) |
| 10 | Alinhamento com a origem | **0** | o desenho recomendado deixava seis burlas da própria família que a linha pede fechar ("`require` como valor e `createRequire` no alcance"); corrigido pela decisão 3 do `@po` |

**Total: 9/10, GO** (o ponto 10 cai pelo levantamento de burlas incompleto no D2, já corrigido nesta validação; nada bloqueia o `@dev`).

## Decisões do `@po` (prevalecem sobre o Desenho)

| # | Decisão | Motivo |
|---|---|---|
| D1 | **D1.A**: toda chave computada sem nome de texto no padrão da fronteira do Next falha fechado | fecha as 11 formas; a B deixa 5; a D vira avaliador de constantes; o Next só tem `error`, `retry` e `reset`, todas com nome de texto |
| D2 | **Motivo próprio** `NEXT_COMPUTED_KEY_PROBLEM` | o de hoje diz "sem { error } desestruturado", falso quando o `error` está lá |
| D3 | **D2.A (carregador por nome), com três ajustes do `@po`**: (a) o literal de texto `require` (inclusive template sem substituição) conta como o identificador `require` (reprova fora de posição de nome e fora de chamada direta); (b) `createRequire` reprova como identificador **ou** literal de texto em qualquer posição; (c) o receptor de `.require` como valor passa por `unwrap` antes de comparar com `module`. Sem a C nem a D | a A sem os ajustes deixava PO1 a PO6 passando (`tsc` 0, `eslint` 0); os três ajustes mudam três condições, fecham as seis e não acusam nada no código real; a C e a D não fecham PO1 a PO6 (o pacote vai pelo apelido) e duplicam a regra de hoje |
| D4 | **Incluir** `module.require` como valor e a desestruturação `{ require: r }` | mesma família de "`require` como valor"; restrito a `module` por causa do R-L10 |
| D5 | **Aceitar e declarar no L10** os custos: `typeof require`, `require.resolve(…)`, chave de objeto `createRequire`, `{ error, ['re' + 'set']: r }` e, pela D3, o literal de texto `require` ou `createRequire` fora de posição de nome | 0 no código real; falhar fechado; a mensagem e o L10 dizem onde ampliar |
| D6 | **Incluir o R-L18** (`error is Error`), em `RF83_LEGIT`, no `AC3` | um dado de teste; mata o `TQ2` (medido); os outros irmãos ficam declarados |
| D7 | **Editar o L9 (4) no lugar**, só texto, e acrescentar o L10 | a frase "nada a ampliar" é a que o `TEST-RF70-01` aponta; os termos exigidos pela 070 e pelo `TEST-RF70-02` ficam |
| D8 | **Manter 0,1 d** (palpite, não medido) | a D3 soma três condições e seis casos no mesmo teste; o protótipo do `@po` já roda verde |
| D9 | **Sim**: o orquestrador ajusta a linha B-119 no fechamento (texto abaixo) e cria a **B-128** | as divergências 1 a 6 foram conferidas; a B-128 guarda a burla anterior achada no ataque |

`[AUTO-DECISION]` Seis burlas novas do carregador → fechar nesta story, não na B-128 (motivo: mesma família que a linha pede fechar, três condições, 0 falso positivo real, mutantes mortos).
`[AUTO-DECISION]` Pacote dentro de expressão no argumento da chamada direta → B-128 (motivo: anterior à story, regra (1) da 070; fechar aqui obriga a pular o problema que `loaded` já dá, para não derrubar `REL-FIX-070 AC5`, e isso é desenho novo).
`[AUTO-DECISION]` Os casos PO1 a PO6 entram no teste `REL-FIX-083 AC2` (motivo: os totais do AC6 ficam em base + 4).

## Pendências registradas

- **B-128** (nova, baixa prioridade): o pacote proibido dentro de uma expressão no argumento da chamada direta de carregador. Texto pronto abaixo.
- Limites declarados no L10, sem linha: `Module.prototype.require.call`, `Module._load`, `__non_webpack_require__`, `globalThis.require` (família r1 e L4).

## Texto proposto para o plano

**Linha B-119 (no fechamento):** trocar "com `typecheck` e `lint` verdes" por "com `typecheck` verde (o `lint` barra `require(...[...])`)"; trocar "`{ error, ['err' + 'or']: e }` também passa" por "`{ error, ['err' + 'or']: e }` também passa no guardrail (o `typecheck` barra conforme o tipo, TS2537)"; acrescentar "`.require` como valor só com receptor `module` (o R-L10 exige `{ require: 1 }.require` limpo)"; trocar "Medido em cópia de `f0c83bd` e reconferido em `d6d1d07`" por "Medido em cópia de `9b42d0d` (os hashes antigos não existem nesta árvore; merge da 070 `0a0a6b4`)".

**Linha nova:**

| B-128 | Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-083` (B-119), só teste: o pacote `react-error-boundary` com o literal inteiro no fonte, mas dentro de uma expressão no argumento de uma chamada direta de carregador, passa no guardrail (medido pelo `@po` em cópia de `d838e17`, base `9b42d0d`, com o protótipo da B-119): `import(true ? 'react-error-boundary' : './x')` passa também no `typecheck` e no `lint` (plantado); em `require(true ? … : './x')` só o `lint` barra; com OU lógico e `'./x'` só o `typecheck` barra (TS2872); `require(('./x', …))` e `import([…][0])` passam no guardrail (só sonda). Anterior à B-119: a regra (1) da `REL-FIX-070` lê só o literal desembrulhado (`loaded`). Conserto candidato: reprovar a chamada carregadora cujo argumento contém o literal do pacote (ou subcaminho) em qualquer ponto, sem repetir o problema que `loaded` já dá (o `REL-FIX-070 AC5` exige um só), ou declarar no L10. Nenhum caso existe hoje. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-119 | 0,1 d (palpite, não medido) | as formas reprovam com motivo próprio ou ficam declaradas no comentário de limites; `REL-FIX-070 AC5` sem edição; zero ocorrências no código de hoje, sem exceção nova; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |

## Não conferido (registro do `@po`)

- Os mutantes CK2 a CK8, CR1 a CR11, TQ3 a TQ7, LM1 e LM2 não foram refeitos por mim (só CK1, TQ1, TQ2 e CR12 a CR14); o `@dev` refaz todos (AC8).
- `tsc` e `eslint` de A14 e A16 (`require(('./x', pkg))`, `import([pkg][0])`): só sonda.
- Navegador, `next build`, Turbopack, E2E, CI e CodeRabbit: não executados. Como o bundler do Next trata `module.require` e `createRequire` num componente: não conferido.

## File List (real)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/erros-nos-componentes.test.ts` | por acréscimo (160 linhas `+`, 1 `-`): `NEXT_COMPUTED_KEY_PROBLEM` e `LOADER_PROBLEM`; regra da chave computada no bloco da fronteira do Next (depois de `errorNames`); bloco do carregador por apelido (`directCallee`, `loaderBad`, cinco condições) depois do laço do `arguments`; L9 (4) editado só no texto (a única linha `-`) e L10 novo; `RF83_LEGIT` (R-L15 a R-L18), `rf83Legit`, `rf83Head`; testes `REL-FIX-083 AC1` a `AC4` |
| `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (iteração 2) | 22 linhas `+`, 2 `-` contra `f79b489`: `assignmentTarget` e a condição do `PropertyAssignment` ao lado da do `BindingElement`; L10 (2) reescrito (as duas `-` são a linha do L10 e a da lista de termos do `REL-FIX-083 AC4`, ambas acrescentadas por esta story na iteração 1); amostras 2u, 2v, 2w no `AC2`; legítimo `R-L17 p = { require: false }`; termo `'atribuição'` no `AC4`. Contra `origin/main` (`7db5ecb`): 180 `+`, 1 `-` (o L9) |
| `docs/stories/REL-FIX-083.guardrail-dos-componentes-chave-computada-no-next-carregador-por-apelido-e-typeof-error-so-teste.md` | status, caixas das tarefas, esta File List, Dev Agent Record e Change Log (iterações 1 e 2) |

Nenhum arquivo de `web/src`, `.github/`, `supabase/` nem `.aiox-core/`.

## Dev Agent Record

**Agente:** Dex (`@dev`), 2026-12-12, modo YOLO. Worktree `wt-b119`, branch `local/b119`, sem push. Node v22.23.5. Evidências (logs, sonda, script e saída dos mutantes) fora da árvore, no scratchpad da sessão (`dev-b119/`).

**Commits:**

| Hash | Mensagem | Fase |
|---|---|---|
| `b9699cf` | `test(lab): autotestes da chave computada no Next, do carregador por apelido e do typeof error na anotação [B-119]` | vermelho (constantes dos dois motivos, `RF83_LEGIT`, quatro testes; verificador sem regra nova) |
| `df8fcee` | `test(lab): guardrail dos componentes reprova chave computada no Next e carregador por apelido [B-119]` | verde (duas regras, L9 (4), L10) |
| `9e2c6ce` | `test(lab): reforço dos autotestes do carregador por apelido contra três mutantes vivos [B-119]` | reforço (mutantes próprios X2, X4, X10) |
| este | `docs(story): REL-FIX-083 implementada, aguardando gate do @qa [B-119]` | story |

**Contagens (antes → depois):** `grep -c '^test('` 30 → **34**; `assert.` 71 → 81; linhas 1579 → 1738; arquivo mais `guardrails-sem-import` 33/33 → **37/37**; pasta `guardrails` 848/848 → **852/852**; `npm test` da raiz 2373/2373 → **2377/2377** (base + 4), "Piso de cobertura: OK." (`src/lib/**` linhas 95,06%, `src/app/api/**` linhas 93,95%).

**Vermelho (`b9699cf`, AC9):** 37 testes, 34 passam, 3 caem: `AC1` (`1a { error, [('error')]: e } (src/app/x/error.ts): não acusado por "…chave computada sem nome de texto…"`), `AC2` (`2a createRequire(import.meta.url)(…): não acusado por "carregador de módulo por apelido…"`) e `AC4` (`L10 fora do comentário de limites`); `AC3` verde por desenho. Sonda (cópia do arquivo com `assertAccused` registrando em vez de parar, fora da árvore): as **38** formas acusáveis do `AC1` (12) e do `AC2` (26) **passavam** no verificador de hoje; os 7 legítimos do `AC3` limpos; os 2 usos reais com `typeof` já acusados.

**Verde (`df8fcee`):** 37/37 no arquivo; pasta 852/852; `REL-FIX-027 AC8/AC10` (varredura real) verde: as duas regras novas não acusam nada no código real (AC7), sem exceção, mínimo nem âncora nova.

**Mutantes (AC8):** script aplica cada um **sozinho** numa cópia `git archive HEAD` do repositório inteiro (`web/node_modules` por link), confere contagem 1 do trecho trocado, roda arquivo mais `guardrails-sem-import` (37 testes) e restaura. Rodada final sobre `9e2c6ce`:

| Mutante | Resultado | Teste que caiu / mensagem |
|---|---|---|
| CK1 a CK8 | **mortos**, 1/37 cada | `REL-FIX-083 AC1` (CK1, CK3, CK6: 1a; CK2: 1c `['err' + 'or']`; CK4: 1d chave antes do `error`; CK5: R-L16 `['reset']: r`; CK7: 1a em `.tsx`; CK8: 1e sem `error` literal), sempre "não acusado por …chave computada…" ou o legítimo pelo rótulo |
| CR1, CR4, CR5, CR6, CR8, CR9, CR12, CR13, CR14 | **mortos**, 1/37 cada | `REL-FIX-083 AC2`: 2c, 2a, 2m, 2h, 2n, 2f, PO1, PO4, PO2, cada um "não acusado por carregador de módulo por apelido…" |
| CR2, CR3 (e CR3 separado em `as`, `satisfies`, `<T>`, `!`) | **mortos**, 1/37 cada | `REL-FIX-083 AC2`, legítimo R-L17 reprovado |
| CR7, CR10 | **mortos**, 3/37 | `REL-FIX-070 AC1`, `REL-FIX-070 AC5` e `REL-FIX-083 AC2` (R-L10 e R-L9) |
| CR11 | vivo 0/37, **equivalente** (como a story) | sem ação |
| TQ1, TQ2 | **mortos**, 1/37 | `REL-FIX-083 AC3` (R-L15 e R-L18 deixam de ser `[]`), não "não acusou nada" |
| TQ3, TQ5 | vivos 0/37, artificiais, declarados (como a story) | sem ação |
| TQ4, TQ6, TQ7 (seis) | vivos 0/37, **equivalentes** (como a story) | sem ação |
| LM1, LM2 | **mortos**, 1/37 | `REL-FIX-083 AC4` ("L10 fora…", "L9 (4) ainda diz…") |
| X1 `directCallee` aceita qualquer argumento de chamada | morto 1/37 | AC2, 2e |
| X2 só literal simples (sem template) | vivo na 1ª rodada → reforço `9e2c6ce` (PO3 com template) → **morto** 1/37 | AC2 |
| X3 desestruturação lida pelo `name` | morto 1/37 | AC2, 2n |
| X4 espalhamento sem `unwrap` no callee | vivo na 1ª rodada → reforço (`(require)(...[…])`) → **morto** 1/37 | AC2 |
| X5 linha do padrão em vez do elemento | morto 1/37 | AC1, "linha do elemento" |
| X6 linha fixa 1 no carregador | morto 1/37 | AC2, "linha do apelido" |
| X7 `require` sem a exceção da chamada direta | morto 2/37 | `REL-FIX-041 AC4` e AC2 |
| X8 `module.require` sem a exceção da chamada direta | morto 3/37 | `REL-FIX-070 AC1`, `AC5` e AC2 |
| X9 sem `ts.isComputedPropertyName` na regra do Next | vivo 0/37, **equivalente** por leitura: `staticName` só devolve `null` para chave computada ou bigint, e chave bigint em padrão não é TS válido (não conferido com `tsc`) | sem ação |
| X10 receptor qualquer identificador (não só `module`) | vivo na 1ª rodada → reforço (R-L17 `o.require` de objeto comum limpo) → **morto** 1/37 | AC2 |
| X11 motivo novo trocado por `NEXT_BOUNDARY_PROBLEM` | morto 1/37 | AC1 |
| X12 `createRequire` só como literal | morto 1/37 | AC2, 2a |

Total: 52 mutantes; **40 mortos**, 12 vivos, todos equivalentes ou artificiais declarados (CR11, TQ3 a TQ7, X9). Nenhum mutante caiu com "trecho não encontrado".

**Conferências:** AC5: `git diff -U0 9b42d0d` do arquivo tem uma única linha `-`, o L9 (`:16`), trocada só no texto do item (4) (de "nada a ampliar, todo elemento error é vigiado." para "todo elemento error é vigiado, e a chave computada sem nome de texto falha fechado (L10)."); nenhum `skip`, `only` nem `todo`; os 30 testes de hoje sem edição. AC10: imports só `node:assert/strict`, `node:fs`, `node:path`, `node:test` e `typescript`; `guardrails-sem-import` verde (as amostras com `require` e `createRequire` são texto). AC11: `git diff --stat 9b42d0d` só o arquivo de teste e a story. AC12: varredura de caractere invisível nos dois arquivos sem achado.

**Gate local (raiz do worktree, cabeça `9e2c6ce`):** `npm run lint` 0; `npm run typecheck` 0; `npm test` 2377/2377, "Piso de cobertura: OK."; `npm run check:migrations` PASS (45 arquivos ativos).

**Desvios em relação à story (todos por acréscimo, nenhum afrouxa):**
- AC2 ganhou casos além da lista: 2p (`module.require.call`, citado no CR6), PO2 também com `as NodeModule` e `!` (citados no ataque do `@po`) e, pelo reforço, `(require)(...[…])` e PO3 com template sem substituição.
- R-L17 ganhou `(require satisfies NodeRequire)('./x')` e `(<NodeRequire>require)('./x')` (o CR3 cita `satisfies` e `<T>`) e um caso separado `o.require` de objeto comum (mata o X10).
- R-L15 tem seis casos (os quatro da D3, o retorno `: typeof error` e o Next também em `.ts`).
- AC1 e AC2 conferem arquivo e linha exatos de uma forma cada (`rf83Head`), além do `assertAccused`.
- Os dois motivos novos saem sem a dica `FIX_HINT` (que fala da lista de funções e não se aplica); o texto do motivo aponta o L10.
- O roteiro do `@dev` (`brief-aiox-dev.txt`) é o da `REL-FIX-026`; segui o processo dele adaptado a esta story (prova em cópia de workflow não se aplica).

**Não conferido:** navegador, `next build`, Turbopack e E2E; CI do GitHub; CodeRabbit (CLI só no WSL do dono); `tsc` e `eslint` das formas novas plantadas como arquivo real (o `@sm` e o `@po` plantaram as da story; os casos extras do reforço só passaram pelo verificador); a equivalência do X9 só por leitura; Node além de v22.23.5.

### Iteração 2 (TEST-RF83-01, decisão do `@po` pós-gate)

**Agente:** Dex (`@dev`), 2026-12-12, modo YOLO. Worktree `wt-b119`, branch `local/b119`, cabeça de partida `f79b489` (rebaseada sobre o `main` `7db5ecb`), sem push e sem rebase. Node v22.23.5. Evidências no scratchpad da sessão (`dev-b119/it2/`: logs do vermelho, verde, plantio, mutantes e gate).

**Commits:**

| Hash | Mensagem | Fase |
|---|---|---|
| `e510fa2` | `test(lab): autotestes da desestruturação por atribuição do require e termo atribuição no L10 [B-119]` | vermelho (2u, 2v, 2w no `AC2`; legítimo R-L17; `'atribuição'` no `AC4`) |
| `818a77f` | `test(lab): guardrail dos componentes reprova a desestruturação por atribuição do require e o L10 declara os custos [B-119]` | verde (regra e L10 (2)) |
| este | `docs(story): REL-FIX-083 iteração 2, aguardando novo gate do @qa [B-119]` | story |

**Regra (instrução 1).** No bloco do carregador, `assignmentTarget(literal)` sobe do `ObjectLiteralExpression` por `ParenthesizedExpression`, `ArrayLiteralExpression`, `SpreadElement`, `ObjectLiteralExpression` e `PropertyAssignment` (só como inicializador) e exige o `left` de um `=` (`EqualsToken`) ou o `initializer` de `for-of`/`for-in`; ao lado da condição do `BindingElement`, `PropertyAssignment` com `staticName(node.name) === 'require'` cujo objeto é alvo reprova com `loaderBad(node)`. `staticName`, `unwrap`, `loaderCall`, `typeOnly`, `isNamePosition` e `directCallee` sem edição. `ShorthandPropertyAssignment` fora, como a instrução 1 (a abreviada já cai pela regra do identificador).

**Vermelho (`e510fa2`):** 37 testes, 35 passam; caem `AC2` (`2u ({ require: box.r } = module): não acusado por "carregador de módulo por apelido…"`) e `AC4` (`L10 sem "atribuição"`). Sonda em cópia: 2u, 2v e 2w com **0** problema no verificador de antes; o legítimo novo do R-L17 já limpo.

**Verde (`818a77f`):** arquivo mais `guardrails-sem-import` 37/37; pasta `guardrails` **919/919**; `REL-FIX-027 AC8/AC10` (varredura real) verde: a regra nova não acusa nada no código real, sem exceção nem ajuste de teste; nenhum teste existente caiu.

**Contagens:** `test(` 34 (sem teste novo); `assert.` 81; linhas 1738 → 1758; `npm test` **2444/2444** (base 2440 + 4, sem mudança), "Piso de cobertura: OK." (`src/lib/**` linhas 95,06%, `src/app/api/**` 93,95%).

**Plantio como arquivo real** (cópia `git archive HEAD` fora da árvore, `src/components/zz/`, `tsc --noEmit -p .` do projeto, `eslint` da pasta, varredura real; base = arquivo de teste de `f79b489` na mesma cópia):

| Forma | `tsc` | `eslint` | Antes (`f79b489`) | Agora |
|---|---|---|---|---|
| 2u `({ require: box.r } = module)` | 0 | 0 | passa | **acusa** (linha 2) |
| 2v `let r: (id: string) => unknown = String` e `({ 'require': r } = module)` | 0 | 0 | passa | **acusa** |
| 2w `for ({ require: r } of [module]) break` | 0 | 0 | passa | **acusa** |
| `[{ require: box.r }] = [module]` | 0 | 0 | passa | **acusa** |
| `({ a: { require: box.r } } = { a: module })` | 0 | 0 | passa | **acusa** |
| `({ require: box.r = x } = module)` | 0 | 0 | passa | **acusa** (linha do `require`) |
| `[...[{ require: box.r }]] = [module]` | 0 | 0 | passa | **acusa** |
| `({ require: (box.r) } = module)` | 0 | 0 | passa | **acusa** |
| `({ x: [{ require: box.r }] } = { x: [module] })` | 0 | 0 | passa | **acusa** |
| `for ({ require: r } in { a: 1 })` | TS2491 | 0 | passa | acusa |
| `({ ...{ require: box.r } } = module)` | 0 | 0 | passa | **passa** (ver desvios) |
| legítimos: `p = { require: false }`, `[{ require: 1 }]`, `f({ require: 2 })`, `q = [{ require: 3 }]` | 0 | 0 | limpo | limpo |

**Mutantes (instrução 4, AC8):** cada um aplicado sozinho na cópia (trecho com contagem conferida), arquivo mais `guardrails-sem-import`, restaurado no fim (0 falha):

| Mutante | Resultado | Teste que caiu / mensagem |
|---|---|---|
| Z1 sem a regra nova | **morto**, 1/37 | `REL-FIX-083 AC2`, "2u … não acusado por carregador de módulo por apelido…" |
| Z2 alvo aceita qualquer lado do `=` | **morto**, 1/37 | `REL-FIX-083 AC2`, legítimo `R-L17 p = { require: false }` reprovado |
| Z3 sem `for-of`/`for-in` | **morto**, 1/37 | `REL-FIX-083 AC2`, "2w … não acusado…" |
| Z4 só chave identificador (`ts.isIdentifier` no lugar de `staticName`) | **morto**, 1/37 | `REL-FIX-083 AC2`, "2v … não acusado…" |
| Z5 L10 sem "atribuição" (as três ocorrências) | **morto**, 1/37 | `REL-FIX-083 AC4`, `L10 sem "atribuição"` |

**Conferências:** AC5: contra `origin/main` (`7db5ecb`) o arquivo tem 180 `+` e uma só `-` (o L9); contra `f79b489` (iteração 2) 22 `+` e 2 `-`, as duas em linhas que a própria story criou na iteração 1 (o L10 e a lista de termos do `AC4`, onde só entra `'atribuição'`; os termos de antes ficam); 0 `skip`, `only`, `todo`; nenhum teste removido nem afrouxado. AC10: imports só `node:*` e `typescript`. AC11: `git diff --stat 7db5ecb` só o arquivo de teste, a story e o gate do `@qa`. AC12: varredura de caractere invisível (controles, C1, U+0085, U+00A0, U+00AD, larguras zero, bidi, seletores de variação, tags) no teste e na story: 0.

**Gate local (raiz do worktree, cabeça `818a77f`):** `npm run lint` 0; `npm run typecheck` 0; `npm test` 2444/2444, "Piso de cobertura: OK."; `npm run check:migrations` PASS (45 arquivos ativos).

**Desvios (iteração 2):**
- A amostra 2v usa `let r: (id: string) => unknown = String` (forma do ataque do `@qa`), não `let r = String`: plantada, a grafia da instrução dá `tsc` TS2739 (`NodeRequire` não é `StringConstructor`); o guardrail acusa as duas. As variáveis de 2u e 2w seguem a mesma tipagem do ataque do `@qa`.
- `({ ['require']: r } = module)` passa a dar dois problemas na mesma linha (o do literal `'require'` e o da regra nova), igual ao que a declaração `const { ['require']: r } = module` já dava; continua acusada, nenhum teste conta problemas dessa forma.
- `({ ...{ require: box.r } } = module)` fica passando: no AST é `SpreadAssignment` (não `SpreadElement`, o único espalhamento da instrução 1); `tsc` 0 e `eslint` 0, mas o Node v22.23.5 recusa a sintaxe (`SyntaxError: '...' must be followed by an assignable reference in assignment contexts`), então não roda. Não ampliei a regra nem o L10 (fora da instrução); fica para o `@po` decidir (B-130 ou declarar).

**Não conferido (iteração 2):** CI do GitHub; Turbopack, `next build` e SWC (se aceitam ou recusam a forma do `SpreadAssignment`); navegador e E2E; CodeRabbit (CLI só no WSL do dono); suíte inteira, `tsc` e `eslint` por mutante; Node além de v22.23.5.

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-12 | `@sm` (River) | Rascunho (Draft) do item B-119 a partir do gate da `REL-FIX-070`, com as formas plantadas (78 arquivos), os protótipos das três regras e 33 mutantes medidos em cópia de `9b42d0d`. |
| 2026-12-12 | `@po` (Pax) | Validada: GO 9/10, Draft → Ready. Decisões D1 a D9; a D3 fecha seis burlas do carregador achadas no ataque (PO1 a PO6: literal de texto `require` e `createRequire`, receptor `module` com `unwrap`), com CR12 a CR14; R-L18 incluído (`TQ2`); AC2, AC3, AC4, mutantes, custos, limites e tarefas ajustados; linha nova B-128 proposta. Protótipo do `@po` em cópia: `npm test` 2377/2377, pasta 852, arquivo 34, `lint` e `typecheck` 0. |
| 2026-12-12 | `@dev` (Dex) | Implementada em TDD (`b9699cf` vermelho, `df8fcee` verde, `9e2c6ce` reforço): `NEXT_COMPUTED_KEY_PROBLEM`, `LOADER_PROBLEM`, L9 (4) e L10, `RF83_LEGIT` e testes `REL-FIX-083 AC1` a `AC4`; 52 mutantes (40 mortos, 12 equivalentes ou artificiais declarados); `npm test` 2377/2377, piso OK, `lint`, `typecheck` e `check:migrations` verdes. Ready → Ready for Review. |
| 2026-12-12 | `@po` (Pax) | Decisão pós-gate sobre o gate CONCERNS do `@qa`: iteração 2 mínima do `@dev` (TEST-RF83-01: atribuição desestruturada do `require` falha fechado; L10 (2) corrigido e custos do TEST-RF83-03 declarados; três amostras e um legítimo no AC2; termo `atribuição` no AC4), depois novo gate do `@qa`; TEST-RF83-02 e 03 na linha nova B-130; B-128 sem mudança; totais na cabeça rebaseada: pasta 915 → 919, `npm test` 2440 → 2444. Ready for Review → volta ao `@dev`. |
| 2026-12-12 | `@dev` (Dex) | Iteração 2 em TDD (`e510fa2` vermelho, `818a77f` verde): `PropertyAssignment` `require` em objeto literal alvo de atribuição (`=`, `for-of`, `for-in`) reprova com `LOADER_PROBLEM`; L10 (2) diz declaração e atribuição e declara os custos do TEST-RF83-03 com remissão à B-130; 2u, 2v, 2w no `AC2`, legítimo `R-L17 p = { require: false }`, `'atribuição'` no `AC4`; Z1 a Z5 mortos (1/37 cada); totais sem mudança (arquivo 34, pasta 919, `npm test` 2444/2444, piso OK); `lint`, `typecheck` e `check:migrations` verdes. Ready (iteração 2) → Ready for Review. |
| 2026-12-12 | `@po` (Pax) | Decisão pós-gate da iteração 2 (gate CONCERNS, não bloqueante): mesclar sem iteração 3; TEST-RF83-04 e TEST-RF83-05 na B-130, com o critério da B-130 exigindo o L10 (2) corrigido; linha B-119 com a remissão da frase do L10 que não confere; "Linhas para o plano" igualada a `closure_proposals` do gate; bloco `po_decision_iteracao_2` no gate. Status segue Ready for Review. |
| 2026-12-12 | orquestrador (`@devops`) | PR #152 mesclado (`1097db7`); CI do PR: run `48996835911` (`pull_request`, cabeça `3dfdaae`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2444 testes, "Piso de cobertura: OK."; "E2E Public" 226 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `49028471650` (`push`, `1097db7`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2444 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped; Vercel: deployment de Production `8502360072` success (21:28 UTC) no commit. Plano atualizado (B-119 concluída; linhas novas B-128 e B-130); anotação de fechamento no gate da REL-FIX-070; Status: Ready for Review → Done |

## QA Results

**Veredito: CONCERNS, não bloqueante.** Quinn (`@qa`), 2026-12-12, gate em `docs/qa/gates/REL-FIX-083-guardrail-dos-componentes-chave-computada-no-next-carregador-por-apelido-e-typeof-error-so-teste.yml`. Cabeça `d90959a`, rebaseada sobre o `main` `7db5ecb`; os hashes do Dev Agent Record são os de antes do rebase (arquivo de teste idêntico par a par: `b9699cf` = `056db2d`, `df8fcee` = `db08e69`, `9e2c6ce` = `246a9b9`).

**Como foi conferido.** Leitura do diff e **execução**: gate local na raiz do worktree; cópia `git archive HEAD` do repositório inteiro fora da árvore (`web/node_modules` por link, Node v22.23.5) para sonda, plantio como arquivo real (`tsc --noEmit -p .` do projeto, `eslint` dos arquivos e varredura real `REL-FIX-027 AC8/AC10`) e mutantes um por vez; cópia de `origin/main` para medir a base. Tudo apagado no fim; a árvore só ganha o gate e esta seção.

| Ponto | Resultado do `@qa` |
|---|---|
| Escopo (AC11) | só o arquivo de teste (+160, -1) e a story; nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/` |
| Nada afrouxou (AC5) | a única linha `-` é o L9, conferida por script: só o item (4) muda de texto, os termos exigidos pela 070 e pelo `TEST-RF70-02` seguem; `test(` 30 → 34, nomes antigos iguais e na mesma ordem; `assert.` 71 → 81; 0 `skip`, `only`, `todo` |
| Vermelho e verde (AC9) | `056db2d`: 34/37, caem `AC1`, `AC2` e `AC4` pela regra nova, `AC3` verde; `db08e69` e `246a9b9`: 37/37 |
| Gate local (AC13) | `lint` 0; `typecheck` 0; `npm test` **2444/2444** (base `7db5ecb` medida: 2440, +4), "Piso de cobertura: OK." (`src/lib/**` linhas 95,06%, `src/app/api/**` 93,95%); `check:migrations` PASS (45); pasta `guardrails` 915 → 919; `git status` limpo |
| Falso positivo no código real (AC7) | 0 (varredura real verde) |
| Caractere invisível (AC12) | 0 no teste e na story (lista do AC12 mais CR, U+0085 e controles) |
| Mutantes (AC8) | 24 da story refeitos: 21 mortos pela regra certa, CR11, TQ4 e X9 equivalentes (CR11 e X9 com o `tsc` medido: TS2554 e TS2538); 4 do `@dev` (X2, X4, X7, X10) mortos; 20 próprios: 12 mortos, Y4 equivalente, Y6 e Y7 barrados pelo `tsc`, 5 vivos não equivalentes (abaixo) |
| Desvios do `@dev` | coerentes, todos por acréscimo: casos a mais no AC2 e no R-L17 seguem CR3, CR6, o ataque do `@po` e os mutantes X2, X4 e X10; R-L15 com seis casos cobre a D3; motivos sem `FIX_HINT` seguem o precedente do `NEXT_BOUNDARY_PROBLEM` |

**Ataque (38 formas e 18 legítimas próprias, plantadas).** Sem burla nova na chave computada do Next. No carregador, todas as formas da story e as variantes do `@qa` (`Reflect.get(module, 'require')`, `require.main!.require`, `module.require.bind`, `catch ({ require: r })`, `(require)` como valor, `require` como valor padrão, `eval('require')`, espalhamento com `!` e em `module.require`) caem com `LOADER_PROBLEM`. Passam, declaradas no L10: `.require` em outro receptor (`globalThis.module.require`, `mm = module`, `module.parent!.require`, `Object.assign({}, module).require`) e nome montado (L4, L8).

**Achados (todos low, sem ocorrência no código de hoje):**
- **TEST-RF83-01** (burla): a desestruturação **por atribuição** passa no guardrail, no `tsc` e no `eslint`: `({ require: box.r } = module)`, `({ 'require': r } = module)` e `for ({ require: r } of [module])`. A regra só lê declaração; o L10 (2) diz que `({ require: r } = module)` falha fechado.
- **TEST-RF83-02** (amostras): Y1 (`const { 'require': r } = module`), Y2 (`module.require(...[pkg])`) e Y5 (linha do `require` em linha própria) ficam vivos por falta de caso no AC2; o código está certo hoje.
- **TEST-RF83-03** (falso positivo): `LOADER_PROBLEM` reprova, sem estar entre os custos do L10, desestruturar `require` de qualquer objeto (`function Field({ require: isRequired })`), ligação chamada `require`, método `require` em interface, `get require()` e membro de enum `require` (todos com `tsc` 0 e `eslint` 0); faltam casos legítimos para `{ 'require': true }` e `submodule.require` (Y8, Y13).

**Condições:** COND-RF83-01 (CI do PR verde com a base do `main` mais 4 e "Piso de cobertura: OK.") e COND-RF83-02 (rebase e gate local refeito se o `main` andar). **Fechamento:** linha B-119, B-128 sem mudança, linha nova `B-NN` com os três achados (pode ir junto da B-128) e bloco `closure_rel_fix_083` para o gate da `REL-FIX-070`, em `closure_proposals` do gate.

**Não executado:** CI e Node 22.18.0; suíte inteira, `tsc` e `eslint` por mutante; mutantes da story fora da amostra; plantio das formas 1a a 2y e PO1 a PO6 da story (vistas pela sonda e pelos testes); Turbopack, navegador, `next build`, E2E, `check:predeploy`; CodeRabbit (CLI só no WSL do dono).

## Decisão do `@po` pós-gate

**Decisão: iteração 2 mínima do `@dev` nesta story (TEST-RF83-01: corrigir a regra para a atribuição e o texto do L10), depois novo gate do `@qa`. TEST-RF83-02 e TEST-RF83-03 vão para a linha nova B-130; a B-128 fica como está.** Pax (`@po`), 2026-12-12, sobre a cabeça `dd32368` (rebaseada sobre o `main` `7db5ecb`). Conferido por leitura do arquivo de teste (`:17`, `:427-471`, `:1690-1737`), da evidência do `@qa` (`qa-b119/attack-head.txt`, linhas Q1 a Q3: 0 problema) e por `grep` em `web/src`.

### a) TEST-RF83-01: o L10 (2) afirma algo falso? Contradiz AC?

- **Afirma, sim.** O L10 (2) (`:17`) diz que falha fechado "`module.require` como valor (receptor por unwrap) ou desestruturado (`({ require: r } = module)`)". A grafia entre parênteses com `= module` é exatamente a **atribuição** desestruturada, e a sonda do `@qa` dá `Q1 ({ require: r } = module) … problemas=0`. A regra (iii) (`:470`) só lê `BindingElement` (declaração); na atribuição o `require` é nome de `PropertyAssignment`, isento por `isNamePosition` (`:430`).
- **Contradiz o AC4 e a D4/D7 do `@po`, não só a letra.** A letra do AC4 (os 12 termos) é cumprida, mas o AC4 existe para que o comentário de limites diga a verdade sobre o que fecha e o que fica fora; a D7 desta própria story pediu editar o L9 (4) justamente porque "deixar a frase falsa no cabeçalho é o que o `TEST-RF70-01` aponta". Fechar a story com uma frase falsa nova no L10 repete o defeito que ela corrige. Além disso, a D4 do `@po` decidiu **incluir** a desestruturação `{ require: r }` de `module` ("mesma família de `require` como valor"); a atribuição é a mesma família, com `tsc` 0 e `eslint` 0.
- **Por que corrigir a regra, e não só o texto.** Só o texto deixaria uma burla conhecida, declarada, dentro da família que a D4 mandou fechar, contra o princípio da story ("falhar fechado; a regra mais simples que não deixe burla conhecida"). A correção é uma condição a mais ao lado da `:470`, com o mesmo perfil de custo da declaração (qualquer receptor), e 0 ocorrência no código real (abaixo).

### b) TEST-RF83-03: custo aceitável ou correção já?

- **Custo aceitável, mas tem de ser declarado já no L10** (a iteração 2 mexe no L10 de qualquer jeito). `grep -rnE "\brequire\s*[:(=]|get require|'require'" web/src` acha só `src/lib/lab/export-xlsx.ts:121` (`require('adm-zip')`, fora do alcance, L7); nenhum `{ require: … }` em props, nenhuma ligação, método, acessor nem membro de enum chamado `require` em `src/components`, `src/hooks` nem `src/app`. Num formulário o nome usual é `required` (atributo HTML), que o `@qa` mostrou limpo. Quem cair recebe arquivo, linha e motivo (falha fechado).
- **A correção (restringir a desestruturação ao receptor `module`, ampliar a posição de nome do carregador) fica na B-130**: ela não é trivial (restringir ao receptor reabre `catch ({ require: r })`, `[module].map(({ require: r }) => …)` e `for ({ require: r } of [module])`, que não têm receptor direto), e nenhum caso existe hoje. Os casos legítimos `{ 'require': true }` e `submodule.require` (Y8, Y13) também vão para a B-130: só matam mutantes mais estritos, sem burla.
- **TEST-RF83-02** (Y1, Y2, Y5): o código está certo hoje; são amostras a mais. Ficam na B-130 para a iteração 2 continuar mínima.

### Instrução ao `@dev` (iteração 2, só `web/tests/unit/guardrails/erros-nos-componentes.test.ts` e esta story)

1. **Regra.** No bloco do carregador (`:461-472`), ao lado da condição do `BindingElement` (`:470`), acrescentar: `PropertyAssignment` com `staticName(node.name) === 'require'` (identificador ou literal de texto) cujo objeto literal é **alvo de atribuição** reprova com `LOADER_PROBLEM` (`loaderBad(node)`). "Alvo de atribuição": subindo do `ObjectLiteralExpression` por `ParenthesizedExpression`, `ArrayLiteralExpression`, `SpreadElement`, `PropertyAssignment` (como inicializador) e `ObjectLiteralExpression` aninhados, chega-se ao `left` de um `BinaryExpression` com `=` (`EqualsToken`) ou ao `initializer` de `ForOfStatement`/`ForInStatement`. Objeto literal à **direita** do `=` ou fora de atribuição continua limpo (R-L10 e R-L17 `{ require: 1 }`). Sem editar `staticName`, `unwrap`, `loaderCall`, `typeOnly`, `isNamePosition` nem `directCallee`. A abreviada `({ require } = module)` e a chave computada `({ ['require']: r } = module)` já caem hoje; não mudar.
2. **AC2 (só acréscimo dentro do teste `REL-FIX-083 AC2`).** Três amostras acusadas com `LOADER_PROBLEM`: `({ require: box.r } = module)` seguida de `box.r?.(pacote)`; `let r = String` e `({ 'require': r } = module)` seguida de `r(pacote)`; `for ({ require: r } of [module]) break` seguida de `r(pacote)`. Um legítimo novo, no grupo `R-L17` de `RF83_LEGIT` (para entrar no `rf83Legit('R-L17')` que o AC2 já chama): objeto literal à direita de atribuição, por exemplo `let p = {}` e `p = { require: false }`. Amostras como texto (nenhum `require(` como código, `guardrails-sem-import`).
3. **L10 (2), só texto.** Trocar "ou desestruturado ({ require: r } = module)" por texto que diga declaração **e** atribuição (`const { require: r } = module`, `({ require: r } = module)`, `for ({ require: r } of …)`), e acrescentar aos custos aceitos: desestruturar a propriedade `require` de qualquer objeto, em declaração ou atribuição (`function Field({ require: isRequired })`), ligação chamada `require` (`const { require } = props`) e o nome `require` em assinatura de método, acessor (`get require()`) e membro de enum; citar `B-130` como onde reduzir esses custos. Acrescentar `'atribuição'` à lista de termos do teste `REL-FIX-083 AC4` (`:1734-1735`), para o texto corrigido não regredir. Os termos atuais ficam.
4. **Mutantes (AC8, acréscimo):** Z1 sem a regra nova (cai `AC2`); Z2 alvo aceita qualquer lado do `=` (cai `AC2` pelo legítimo novo do R-L17); Z3 sem `for-of`/`for-in` (cai `AC2`, forma do `for`); Z4 só chave identificador (troca `staticName` por `ts.isIdentifier`; cai `AC2`, forma `'require'`); Z5 L10 sem "atribuição" (cai `AC4`). Registrar `falhou/total` e o teste que caiu.
5. **Gate de saída:** `npm run lint`, `npm run typecheck`, `npm test` da raiz ("Piso de cobertura: OK."), `check:migrations`; AC5 (contra `origin/main` só linhas `+`, salvo o L9), AC11 e AC12 refeitos. **Totais não mudam** (nenhum `test(` novo): arquivo 34, pasta 919, `npm test` 2444 (base 2440 + 4) na cabeça rebaseada. Atualizar File List, Dev Agent Record (seção "Iteração 2") e Change Log; status volta a Ready for Review para o gate da iteração 2.

### Totais reais na cabeça rebaseada (INFO-RF83-01)

Os 848 → 852 e 2373 → 2377 do Dev Agent Record e do AC6 são de `9b42d0d`. Na cabeça rebaseada sobre `7db5ecb` (medido pelo `@qa`, gate `gates_run_by_qa`): pasta `guardrails` **915 → 919**; `npm test` da raiz **2440 → 2444** (base 2440 + 4), "Piso de cobertura: OK."; arquivo 30 → 34 `test(`; arquivo mais `guardrails-sem-import` 33 → 37. O N = 4 do AC6 vale igual.

### Linhas para o plano

Decisão: **B-130 separada** da B-128. A B-128 é anterior à B-119 (o pacote dentro de uma expressão no argumento da chamada direta, regra (1) da 070) e tem conserto próprio; a B-130 são as pendências desta story que não entram na iteração 2 (amostras e custos do `LOADER_PROBLEM`). As duas podem virar uma story só (mesmo arquivo). A B-128 fica com o texto da validação, sem mudança. A B-119 só vale para o plano depois do gate da iteração 2; se os totais mudarem, o orquestrador usa os do novo gate. **Atualizado pelo `@po` depois do gate da iteração 2:** os blocos da B-119 e da B-130 abaixo são iguais a `closure_proposals.linha_implementada` e `closure_proposals.linha_nova` do gate (com os dois ajustes da "Decisão do `@po` pós-gate, iteração 2"); a B-128 segue sem mudança.

```text
| B-119 | **Implementada em 2026-12-12, aguardando CI do PR e merge** (story `REL-FIX-083`, GO 9/10 do `@po`; gate do `@qa` da iteração 2 CONCERNS, não bloqueante, `docs/qa/gates/REL-FIX-083-guardrail-dos-componentes-chave-computada-no-next-carregador-por-apelido-e-typeof-error-so-teste.yml`: AC1 a AC13 cumpridos; só `web/tests/unit/guardrails/erros-nos-componentes.test.ts` e a story mudam, `web/src` sem diff; `NEXT_COMPUTED_KEY_PROBLEM` (chave computada sem nome de texto na fronteira do Next) e `LOADER_PROBLEM` (`require` e `module.require` fora de chamada direta, `createRequire`, desestruturação e espalhamento) falham fechado, com o L9 (4) corrigido e o L10 novo; R-L15 e R-L18 fixam `typeof error` e `error is Error`; única linha removida é o L9, só no texto; 0 teste removido; 24 mutantes da story refeitos pelo `@qa` (21 mortos, 3 equivalentes); iteração 2 mínima do `@dev` pedida pelo `@po` pós-gate (`e510fa2` vermelho, `818a77f` verde): a desestruturação por atribuição do `require` (`({ require: r } = module)`, `({ 'require': r } = module)`, `for ({ require: r } of …)`, TEST-RF83-01, fechado) falha fechado com `LOADER_PROBLEM`, plantada como arquivo real pelo `@qa` com `typecheck` e `lint` verdes e acusada (0 antes), também em array, aninhamento, default, encadeada e `for await`, sem falso positivo em objeto com `require` à direita do `=`, em argumento, `return`, inicializador ou default de parâmetro; o L10 (2) diz declaração e atribuição e lista os custos do `LOADER_PROBLEM` (TEST-RF83-03) com remissão à B-130, 42 de 43 frases conferidas por execução (a que não confere, "espalhamento" sem distinguir o de objeto, TEST-RF83-05, sem efeito hoje, fica para a B-130); Z1 a Z5 mortos; na cabeça rebaseada sobre `7db5ecb`, pasta `guardrails` 915 para 919 e `npm test` 2444/2444 (base 2440, +4), "Piso de cobertura: OK."; pendências low na B-128 e na B-130). Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-070` (B-96), só teste, pendências low do gate do `@qa` (`docs/qa/gates/REL-FIX-070-guardrail-dos-componentes-fecha-formas-da-iteracao-3-so-testes.yml`). Medido em cópia de `9b42d0d` (os hashes antigos não existem nesta árvore; merge da 070 `0a0a6b4`). (1) TEST-RF70-01: na fronteira do Next, `{ error, [('error')]: e }` e `{ error, ['error' as const]: e }` com `e.message` na tela passam no guardrail, no `typecheck` e no `lint` (plantados): a chave computada embrulhada não é lida como `error`; `{ error, ['err' + 'or']: e }` também passa no guardrail (o `typecheck` barra conforme o tipo, TS2537); o L9 diz "nada a ampliar" na regra (4). (2) TEST-RF70-04: o pacote por apelido do carregador passa com o literal inteiro no fonte (`createRequire(import.meta.url)('react-error-boundary')`, `const req = require`, `require.call`, `Reflect.apply(require, ...)`, `require(...[...])`), com `typecheck` verde (o `lint` barra `require(...[...])`); `(0, require)(...)` o `typecheck` barra. (3) TEST-RF70-05: mutante vivo `typeOnly` sem pular `typeof X`: reprovaria a forma legítima `getDerivedStateFromError(error: unknown, _x?: typeof error)` (o `typeof` como anotação inteira), que nenhum caso fixa; só falso positivo. Nenhum caso existe hoje. Conserto candidato: chave computada sem nome estático no padrão do Next falha fechado; `require` como valor e `createRequire` no alcance falham fechado (ou declarar no L9); `.require` como valor só com receptor `module` (o R-L10 exige `{ require: 1 }.require` limpo); legítimo R-L15 com `typeof error` direto na anotação. Só o arquivo de teste muda. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-96 | 0,1 d | As formas (1) e (2) reprovam com motivo próprio ou ficam declaradas no comentário de limites; a forma do (3) passa e entra nas refatorações legítimas, com o mutante morto; zero ocorrências no código de hoje, sem exceção nova; os testes da `REL-FIX-027`, da `REL-FIX-041` e da `REL-FIX-070` seguem sem afrouxar; `lint`, `typecheck` e `test` verdes |
```

```text
| B-128 | Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-083` (B-119), só teste: o pacote `react-error-boundary` com o literal inteiro no fonte, mas dentro de uma expressão no argumento de uma chamada direta de carregador, passa no guardrail (medido pelo `@po` em cópia de `d838e17`, base `9b42d0d`, com o protótipo da B-119): `import(true ? 'react-error-boundary' : './x')` passa também no `typecheck` e no `lint` (plantado); em `require(true ? … : './x')` só o `lint` barra; com OU lógico e `'./x'` só o `typecheck` barra (TS2872); `require(('./x', …))` e `import([…][0])` passam no guardrail (só sonda). Anterior à B-119: a regra (1) da `REL-FIX-070` lê só o literal desembrulhado (`loaded`). Conserto candidato: reprovar a chamada carregadora cujo argumento contém o literal do pacote (ou subcaminho) em qualquer ponto, sem repetir o problema que `loaded` já dá (o `REL-FIX-070 AC5` exige um só), ou declarar no L10. Nenhum caso existe hoje. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-119 | 0,1 d (palpite, não medido) | as formas reprovam com motivo próprio ou ficam declaradas no comentário de limites; `REL-FIX-070 AC5` sem edição; zero ocorrências no código de hoje, sem exceção nova; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

```text
| B-130 | Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-083` (B-119, com a iteração 2), só teste, pendências low do gate do `@qa` (`docs/qa/gates/REL-FIX-083-guardrail-dos-componentes-chave-computada-no-next-carregador-por-apelido-e-typeof-error-so-teste.yml`), medidas em cópias de `d90959a` e `2144113` (base `7db5ecb`). (1) TEST-RF83-02: três mutantes vivos e não equivalentes por falta de amostra no `REL-FIX-083 AC2` (o código está certo hoje): desestruturação só com chave identificador (deixa passar `const { 'require': r } = module`), espalhamento só em `require` identificador (deixa passar `module.require(...[...])`) e linha do nó pai (linha errada com `require` em linha própria dentro de expressão de várias linhas). (2) TEST-RF83-03: `LOADER_PROBLEM` reprova formas legítimas, com `typecheck` e `lint` verdes, declaradas como custo no L10 pela iteração 2 da B-119: desestruturar a propriedade `require` de qualquer objeto, em declaração ou atribuição (`function Field({ require: isRequired })`, `const { require: r } = rules`), ligação chamada `require` (`const { require } = props`), assinatura de método `require` em interface, `get require()` em classe e membro de enum `require`; e faltam casos legítimos para `{ 'require': true }` e `submodule.require` como valor (dois mutantes mais estritos vivos). (3) TEST-RF83-04: a regra da atribuição desestruturada (iteração 2 da B-119) só tem amostras de objeto imediato no `AC2`, sem linha conferida; vivos e não equivalentes, com o código certo hoje: subida sem array (deixa passar `[{ require: r }] = [module]` e `for ([{ require: r }] of [[module]])`), sem espalhamento de array (`[...[{ require: r }]] = [module]`), sem objeto aninhado (`({ a: { require: r } } = { a: module })`), todos com `typecheck` e `lint` verdes e o carregador entregue no Node, e linha do objeto em vez da propriedade (objeto alvo em várias linhas); e dois vivos só de falso positivo sem legítimo (`for-of` aceito em qualquer parte do laço, qualquer operador binário no lugar do `=`). (4) TEST-RF83-05: `({ ...{ require: r } } = module)` (espalhamento de objeto) passa no guardrail com `typecheck` e `lint` verdes, e o L10 (2) diz "espalhamento" sem distinguir do de array; sem efeito hoje: em ES2022 o Node recusa a sintaxe e, com o alvo ES2017 do projeto, o `tsc` emite com `__rest`, que roda mas não copia o `require` (não é propriedade própria de `module`); SWC e Turbopack não conferidos. Nenhum caso existe hoje. Conserto candidato: as amostras do (1) no `AC2`, com a linha conferida por `rf83Head`; restringir a desestruturação (declaração e atribuição) ao receptor `module` por `unwrap` sem reabrir formas já fechadas sem receptor direto (`catch ({ require: r })`, `[module].map(({ require: r }) => …)`, `for ({ require: r } of [module])`) e ampliar a posição de nome do carregador (assinatura de método, acessor, membro de enum), ou manter os custos declarados; os dois casos legítimos em `RF83_LEGIT`; no (3), as quatro amostras no `AC2` (array, espalhamento de array, aninhado e várias linhas com `rf83Head`) e os dois legítimos (objeto na expressão do `for-of`, objeto à esquerda de operador que não é atribuição); no (4), subir também pelo espalhamento de objeto ou dizer "espalhamento de array" no L10 e declarar o de objeto. Pode ir na mesma story da B-128. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-119 | 0,1 d (palpite, não medido) | as amostras do (1) e do (3) entram no `REL-FIX-083 AC2` e os mutantes vivos do (1) e do (3) morrem; o (4) reprova, com amostra no `AC2`, ou o L10 (2) passa a dizer "espalhamento de array" e declara o de objeto entre os que ficam fora (em qualquer caso, nenhuma frase do L10 afirma cobertura que a regra não tem); os falsos positivos do (2) passam ou seguem declarados no L10, com os dois casos legítimos novos e nenhuma forma fechada pela B-119 reaberta; zero ocorrências no código de hoje, sem exceção nova; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

`[AUTO-DECISION]` TEST-RF83-01 → iteração 2 com correção da regra e do texto (motivo: o L10 (2) declara fechada a forma exata que passa; a D4 mandou fechar essa família; uma condição a mais, 0 no código real).
`[AUTO-DECISION]` TEST-RF83-03 → declarar os custos no L10 na iteração 2; correção na B-130 (motivo: 0 caso hoje, falha fechado com motivo; restringir ao receptor reabre formas sem receptor e é desenho novo).
`[AUTO-DECISION]` TEST-RF83-02 → B-130 (motivo: código certo hoje; manter a iteração 2 mínima).
`[AUTO-DECISION]` Linha nova B-130, não fundida na B-128 (motivo: origem e conserto diferentes; podem ir numa story só).

**Não conferido pelo `@po` nesta decisão:** não rodei sonda, plantio, mutantes nem os gates locais; a burla Q1 a Q3 e os falsos positivos são os medidos pelo `@qa` (`qa-b119/attack-head.txt` lido, Q1 a Q3 com 0 problema). O desenho do "alvo de atribuição" da instrução 1 não foi prototipado; se o `@dev` medir falso positivo no código real ou queda de teste existente, para e devolve ao `@po`. Os totais 915/919 e 2440/2444 são os do gate do `@qa` (não remedidos por mim).

## QA Results, iteração 2

**Veredito: CONCERNS, não bloqueante. TEST-RF83-01 fechado.** Quinn (`@qa`), 2026-12-12, mesmo gate (`docs/qa/gates/REL-FIX-083-guardrail-dos-componentes-chave-computada-no-next-carregador-por-apelido-e-typeof-error-so-teste.yml`, bloco `iteracao_2`). Cabeça `2144113` sobre o `main` `7db5ecb`; iteração 2 = `e510fa2` (vermelho), `818a77f` (verde), `2144113` (story), sobre `f79b489`. O que vale da iteração 1 segue no gate sem edição; aqui só o que mudou.

**Como foi conferido.** Execução: gate local na raiz do worktree; cópia `git archive` de `2144113` fora da árvore (`web/node_modules` por link, Node v22.23.5) para sonda, plantio como arquivo real (`tsc --noEmit -p .` do projeto, `eslint` da pasta, varredura real), emissão com `node --check` e mutantes um por vez; base pelo arquivo de teste de `f79b489` na mesma cópia. Cópia apagada no fim.

| Ponto | Resultado do `@qa` |
|---|---|
| TEST-RF83-01 (as três formas do gate 1) | plantadas: `tsc` 0, `eslint` 0, acusadas com `LOADER_PROBLEM` na linha 2; na base `f79b489`, 0 problema. **Fechado** |
| Ataque à regra nova (33 formas) | caem também: aninhamento, array, default no alvo e do elemento, parênteses no alvo, encadeada (`a = { require: r } = module`), vírgula, `for-of` com array, `for await`, default aninhado, espalhamento de array, escape unicode na chave, `for-in` (o `tsc` barra). Passam sem efeito: atribuição composta, objeto em chamada e objeto com `as`, `satisfies` ou `!` à esquerda (o `tsc` barra, TS2364, e o Node recusa); chave montada (valor dinâmico, L9). Passa e é achado novo: espalhamento de objeto (TEST-RF83-05) |
| Falsos positivos (19 legítimos) | objeto literal com `require` à direita do `=`, em argumento, `return`, inicializador, default de parâmetro, encadeada, composta, vírgula, condicional, `for-of`, `for-in`, JSX: todos limpos; código real: 0 chave `require` em `web/src`, varredura real verde |
| L10 frase a frase | 43 frases executadas: o que "falha fechado" falha, os custos reprovam (com remissão à B-130), o que "fica fora" passa no `LOADER_PROBLEM`; 42 de 43 conferem: "espalhamento" não cobre o de objeto (TEST-RF83-05) |
| Nada afrouxou | iteração 2 contra `f79b489`: +22 -2 (o L10, só o item (2), e a lista de termos do `AC4`, que só ganha `'atribuição'`); contra `origin/main`: +180 -1 (o L9); `test(` 34, os 30 nomes antigos iguais e na mesma ordem; 0 `skip`, `only`, `todo` nas linhas novas |
| Vermelho e verde | `e510fa2`: 35/37, caem `AC2` (2u) e `AC4` (`L10 sem "atribuição"`); cabeça: 37/37; pasta `guardrails` 919/919 |
| Mutantes | Z1 a Z5 do `@po` mortos, 1/37 cada, pela regra certa. 10 próprios: Z14 equivalente; Z6 e Z10 só com testemunha que o `tsc` barra; Z7, Z8, Z9, Z13 e Z15 vivos e não equivalentes (array, espalhamento de array, aninhado, linha, subida inteira); Z11 e Z12 vivos só de falso positivo (TEST-RF83-04) |
| Gate local (cabeça `2144113`) | `lint` 0; `typecheck` 0; `npm test` **2444/2444**, "Piso de cobertura: OK." (`src/lib/**` linhas 95,06%, `src/app/api/**` 93,95%); `check:migrations` PASS (45); `git status` limpo |
| Desvios do `@dev` | aceitos: 2v com tipo (a grafia `let r = String` dá TS2739, medido); `['require']` com dois problemas na mesma linha (a declaração já dava 2, medido); espalhamento de objeto não coberto: aceito como pendência low (TEST-RF83-05) |

**Achados novos (low, sem ocorrência no código de hoje, para a B-130):**
- **TEST-RF83-04** (amostras): a regra da atribuição só tem amostras de objeto imediato; com a subida por array, por espalhamento de array ou por objeto aninhado retirada, ou com a linha do objeto no lugar da propriedade, os 37 testes passam, e as testemunhas (`[{ require: r }] = [module]`, `[...[{ require: r }]] = [module]`, `({ a: { require: r } } = { a: module })`, objeto alvo em várias linhas) têm `tsc` 0, `eslint` 0 e entregam o carregador no Node. Faltam também legítimos para `for-of` e operador que não é atribuição.
- **TEST-RF83-05** (espalhamento de objeto): `({ ...{ require: box.r } } = module)` passa no guardrail com `tsc` 0 e `eslint` 0, e o L10 (2) diz "espalhamento" sem distinguir. Sem efeito hoje: em ES2022 o Node recusa a sintaxe; com o alvo ES2017 do `tsconfig` o `tsc` emite com `__rest`, o Node roda, e `box.r` fica `undefined` (`require` não é propriedade própria de `module`). Corrige o "o Node recusa" do Dev Agent Record: vale só sem rebaixamento.

**Estado dos achados:** TEST-RF83-01 fechado; TEST-RF83-02 e 03 seguem na B-130 (os custos do 03 agora declarados no L10); 04 e 05 acrescentados à B-130. `closure_proposals` do gate conferido e ajustado: B-119 cita o gate da iteração 2 e o que ele mediu; B-128 sem mudança; B-130 com os itens (3) e (4); `closure_rel_fix_083` com a atribuição e o residual. A seção "Linhas para o plano" acima fica desatualizada na B-119 e na B-130: valem os textos do gate. Cada linha com 7 barras, numa linha só (conferido por script).

**Condições (sem mudança):** COND-RF83-01 (CI do PR verde com a base do `main` mais 4 e "Piso de cobertura: OK.") e COND-RF83-02 (rebase e gate local refeito se o `main` andar). Status fica Ready for Review.

**Não executado:** CI e Node 22.18.0; SWC/Turbopack, `next build`, navegador e E2E (como o bundler trata o espalhamento de objeto no alvo e o objeto `module`); suíte inteira, `tsc` e `eslint` por mutante; mutantes e plantio da iteração 1 não refeitos (confirmação indireta pelo 37/37, 919/919 e 2444/2444); `check:predeploy`; CodeRabbit (CLI só no WSL do dono); diagnóstico SYNAPSE e checklist-runner (fora da missão de gate).

## Decisão do `@po` pós-gate, iteração 2

**Decisão: mesclar como está, sem iteração 3. TEST-RF83-04 e TEST-RF83-05 ficam na B-130, como o `@qa` pôs; o critério da B-130 passa a exigir a correção do L10 (2).** Pax (`@po`), 2026-12-12, sobre a cabeça `1f17db5` (gate da iteração 2 em `2144113`, `main` `7db5ecb`). Conferido por leitura do bloco `iteracao_2`, dos issues TEST-RF83-04 e 05 e de `closure_proposals` do gate, e da seção "QA Results, iteração 2".

- **Por que não repetir o precedente do gate 1.** No gate 1 a frase do L10 (2) declarava fechada `({ require: r } = module)`, uma forma que **entrega o carregador** (burla funcional, `tsc` 0, `eslint` 0), dentro da família que a D4 mandou fechar. Aqui a frase é **larga**, não falsa sobre uma burla: "espalhamento" vale para o de array (coberto e medido) e não distingue o de objeto, e `({ ...{ require: box.r } } = module)` **não entrega o carregador** (sem rebaixamento o Node recusa a sintaxe; com o alvo ES2017 do `tsconfig`, `box.r` fica `undefined`). O guardrail existe para barrar o carregador; nada que o entregue passa hoje por causa dessa frase. 42 de 43 frases do L10 conferem por execução.
- **TEST-RF83-04** é falta de amostra: a regra da cabeça está certa (o `@qa` mediu as testemunhas acusadas na cabeça); só nenhum teste a fixa contra regressão. Sem burla hoje, sem caso no código.
- **Custo da iteração 3:** mais um ciclo completo `@dev` + `@qa` (gate local, ataque, mutantes) por uma palavra de comentário e amostras que a B-130 já lista no mesmo arquivo. O QA loop admite até 5 iterações, mas o limite é teto, não meta; a terceira só se justificaria por burla funcional ou AC violado, e nenhum dos dois ocorre (AC1 a AC13 cumpridos, o AC4 inclusive com o termo `'atribuição'`).
- **Por que a frase pode esperar a B-130:** ela não esconde burla, está registrada no gate (TEST-RF83-05) e agora também na linha B-119 do plano (remissão abaixo), e a B-130 passa a ter como **critério** que o L10 (2) seja corrigido: ou a regra sobe pelo espalhamento de objeto (com amostra no `AC2`) e a frase passa a valer, ou o texto diz "espalhamento de array" e declara o de objeto entre os que ficam fora; em qualquer caso, nenhuma frase do L10 afirma cobertura que a regra não tem.

**Ajustes nas linhas do plano** (feitos nos três lugares: esta story, `closure_proposals` do gate e as cópias avulsas `impl.txt` e `b130.txt` do `@po`; `b128.txt` sem mudança):
1. B-119: "42 de 43 frases conferidas por execução" ganha "(a que não confere, "espalhamento" sem distinguir o de objeto, TEST-RF83-05, sem efeito hoje, fica para a B-130)".
2. B-130, critério: "o (4) reprova ou fica declarado no L10;" vira "o (4) reprova, com amostra no `AC2`, ou o L10 (2) passa a dizer "espalhamento de array" e declara o de objeto entre os que ficam fora (em qualquer caso, nenhuma frase do L10 afirma cobertura que a regra não tem);".

A seção "Linhas para o plano" acima voltou a ser igual a `closure_proposals` (B-119 = `linha_implementada`, B-128 = `linha_b_128`, B-130 = `linha_nova`); cada linha com 7 barras, numa linha só (conferido por script). Condições COND-RF83-01 e COND-RF83-02 sem mudança. Status segue Ready for Review; próximo passo: `@devops` abre o PR.

`[AUTO-DECISION]` Iteração 3 ou mesclar → mesclar (motivo: a forma do TEST-RF83-05 não entrega o carregador, a frase é larga e não falsa sobre burla, o TEST-RF83-04 é só amostra; a B-130 fica obrigada a corrigir o L10).
`[AUTO-DECISION]` Onde registrar a frase que não confere → na linha B-119 e no critério da B-130 (motivo: o plano não deve dizer "L10 conferido" sem a ressalva enquanto a B-130 não entra).

**Não conferido pelo `@po` nesta decisão:** não rodei sonda, plantio, mutantes nem gates locais (números do `@qa`); como SWC e Turbopack tratam o espalhamento de objeto no alvo e o objeto `module` num componente (o "não entrega o carregador" foi medido só com `tsc` e Node v22.23.5); CI do PR.
