# REL-FIX-070: Guardrail dos componentes fecha as formas da iteração 3 (literal embrulhado, parâmetro `this`, inicializador de parâmetro, `error` repetido) (só testes)

**Status:** Done (2026-12-09; mesclada pelo PR #138, merge `0a0a6b4`; gate do `@qa` PASS; CI do PR: run `48391181495` (`pull_request`, cabeça `0d0df61`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2271 testes, "Piso de cobertura: OK."; "E2E Public" 224 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC) · **Data:** 2026-12-09
**Origem:** item **B-96** de `docs/plano-conclusao-2026-12.md:150` (pendências low `TEST-RF41-01` a `TEST-RF41-04` e `DOC-RF41-01` do gate do `@qa` da `REL-FIX-041`, `docs/qa/gates/REL-FIX-041-guardrail-dos-componentes-fecha-fronteiras-e-mutantes-vivos-so-testes.yml`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** **0,15 d** (a da linha). Baixa prioridade.
**Dependência:** B-76 (`REL-FIX-041`, Done). Árvore do levantamento: `origin/main` em `ec99ebd`, worktree `wt/b96`, branch `local/b96`.
**Sem banco, sem migration, sem E2E, sem tela, sem código do app.** Muda um único arquivo de teste: `web/tests/unit/guardrails/erros-nos-componentes.test.ts`. Nenhum arquivo de `web/src/` entra no diff.
**Como foi conferido:** leitura do gate, da linha do plano e do teste, mais **execução** em cópia do repositório inteiro (`git archive` de `ec99ebd`, porque os guardrails leem `docs/` e `supabase/`; `web/node_modules` por link; Node v22.23.5) fora da árvore, apagada ao fim. Base no worktree: `npm test` = **2259/2259**, "Piso de cobertura: OK." (executado). Guardrail mais `guardrails-sem-import` na cópia: 26/26. As formas foram exercitadas **em memória** (`errorUseProblems` do verificador, sem tocar o arquivo de teste); plantio como arquivo real e `typecheck`/`lint` por forma **não** foram refeitos (valem as medições do gate: nada barra). As regras novas foram **prototipadas numa cópia descartável** (22 linhas acrescentadas, 10 trocadas) só para provar que cabem, que dão zero problema nos arquivos reais e que cada mutante abaixo morre; o protótipo não entra na árvore.

## Problema

### Em linguagem simples

O guardrail dos componentes é o teste que lê o código das telas e reprova se alguém, num ajuste futuro, mostrar ou registrar o **texto cru de um erro** (técnico, pode carregar pedaço de laudo). A `REL-FIX-041` o reforçou. Na revisão, o `@qa` ainda achou quatro jeitos de escrever código que o guardrail **não vê**, mesmo com `typecheck`, `lint` e `npm test` verdes:

1. importar `react-error-boundary` com o nome do pacote entre parênteses, com `as string`, `satisfies string` ou por `module.require(...)`;
2. pôr um parâmetro `this` (só de tipo) na frente dos parâmetros de `componentDidCatch` ou `getDerivedStateFromError`, o que desloca o parâmetro vigiado;
3. esconder o uso do erro no **valor padrão de um parâmetro** (`pilha = info.componentStack`, `msg = String(error)`, `{ error, m = error.message }`);
4. repetir a chave `error` no padrão da fronteira do Next (`{ error, error: e }`) e usar `e`.

**Nenhuma dessas formas existe no código de hoje** (zero ocorrências; o guardrail dá zero problema nos 119 arquivos `.ts`/`.tsx` lidos). O risco é de manutenção: quem escrever de um jeito um pouco diferente continua com o CI verde. Esta story só **acrescenta provas e regras de teste**; nenhuma linha de produção muda.

### No código (árvore `ec99ebd`, arquivo de 1375 linhas, 26 testes entre o guardrail e `guardrails-sem-import`)

| O quê | Linha | Estado de hoje |
|---|---|---|
| `moduleSpec` do pacote proibido (`import()`, `require`) | `:325-332` | só `node.arguments[0]` literal direto e só `require` como identificador |
| `ErrorScope` da fronteira de classe (1º e 2º parâmetros) | `:308-318` | `fn.parameters[0]` e `[1]` sem descartar `this`; `body: fn.body` (corpo apenas) |
| Fronteira do Next (elemento `error` do padrão) | `:362-373` | `pattern.elements.find(...)`: só o **1º** elemento chamado `error`; `body: fn.body` |
| Leitura dos usos da variável de erro | `:452-462` | visita só `scope.body` |
| Comentário de limites | `:7-15` | L1 a L8; L8 declara nome ou pacote montados em tempo de execução |
| Testes `REL-FIX-041` | `:1214-1375` | AC1 a AC7, helpers `assertAccused` e `assertClean` (`:1203`, `:1210`) |

## Medição no código de hoje (executada, em memória)

`errorUseProblems(arquivo, fonte)` do verificador de hoje. **PASSA** = nenhum problema (burla viva). Fontes sintéticas, sem PII. `M` = `src/components/x/reexporta.ts`; `C` = `src/components/x/Fronteira.tsx` (fonte montada por `boundary(...)` do arquivo); `NE` = `src/app/x/error.ts`; `NX` = `src/app/x/error.tsx`.

| # | Forma | Arquivo | Hoje |
|---|---|---|---|
| 1a | `import(('react-error-boundary'))` | M | **PASSA** |
| 1b | `import('react-error-boundary' as string)` | M | **PASSA** |
| 1c | `import('react-error-boundary' satisfies string)` | M | **PASSA** |
| 1d | `import(<string>'react-error-boundary')` | M | **PASSA** |
| 1e | `import('react-error-boundary'!)` | M | **PASSA** |
| 1f | `module.require('react-error-boundary')` | M | **PASSA** |
| 1g | `module['require']('react-error-boundary')` | M | **PASSA** |
| 1h | `require(('react-error-boundary'))` | M | **PASSA** (só o `lint` barra) |
| 1i | `require('react-error-boundary' as string)` | M | **PASSA** |
| 1j | `import(('react-error-boundary/dist/x'))` (subcaminho) | M | **PASSA** |
| 1k | ``import((`react-error-boundary`))`` | M | **PASSA** |
| 1l | `(require)('react-error-boundary')` (chamada entre parênteses; acrescentada pelo `@po`, D-PO1) | M | **PASSA** |
| 1m | `(module.require)('react-error-boundary')` (idem) | M | **PASSA** |
| 2a | `static getDerivedStateFromError(this: void, error)` com `String(error)` | C | **PASSA** |
| 2b | `componentDidCatch(this: unknown, _e, info)` com `console.error('t', info.componentStack)` | C | **PASSA** |
| 2c | o mesmo como propriedade com `function (this: unknown, _e, info)` | C | **PASSA** |
| 3a | `componentDidCatch(_e, info, pilha = info.componentStack)` com `console.error('t', pilha)` | C | **PASSA** |
| 3b | o mesmo como propriedade com seta | C | **PASSA** |
| 3c | `getDerivedStateFromError(error, msg = String(error))` | C | **PASSA** |
| 3d | `getDerivedStateFromError(error, { a = String(error) } = {})` | C | **PASSA** |
| 3e | `export default function E({ error, m = error.message })` e `createElement('p', null, m)` | NE | **PASSA** |
| 3f | o mesmo com `<p>{m}</p>` | NX | **PASSA** (já passava antes da `REL-FIX-041`) |
| 4a | `{ error, error: e }` com `e.message` | NE | **PASSA** |
| 4b | o mesmo | NX | **PASSA** |
| 4c | `{ error: e, error: f }` com `f.message` | NE | **PASSA** |
| 4d | `{ error, 'error': e }` com `e.message` | NE | **PASSA** |
| 4e | `{ error, ['error']: e }` com `e.message` | NE | **PASSA** |
| c1 | `componentDidCatch(this: unknown, error)` com `console.error(error)` | C | acusada, por acaso (o erro cai no 2º parâmetro vigiado) |
| c2 | `componentDidCatch(error = new Error('x'))` com `console.error(error)` | C | acusada |
| c3 | `{ error: e, error }` com `e.message` | NE | acusada (o 1º chamado `error` vira a variável) |

Na leitura de `ec99ebd`: 123 arquivos no alcance, 119 `.ts`/`.tsx` lidos, **0 problema**. O que a `REL-FIX-041` já provou (a base de `typecheck`/`lint`/`npm test` por forma) vem do gate e **não foi refeito** aqui. DOC-RF41-01, medido: o fonte real de `global-error.tsx` lido como `src/app/global-error.ts` e `src/app/x/global-error.ts` dá `[]` sem edição; trocar `digest: error.digest ??` por `digest: error.message ??` (objeto do `console.error`) **é acusado** (linha 16); trocar `Ref: {error.digest}` por `Ref: {error.message}` (dentro do JSX) **não** é.

## Decisão de desenho do `@sm` (proposta; o `@po` valida)

- **(1) Literal embrulhado e `require` como membro.** Uma função local `unwrap(expressão)` tira parênteses, `as`, `satisfies`, `<T>` e `!` (os cinco guards `ts.isParenthesizedExpression`, `isAsExpression`, `isSatisfiesExpression`, `isTypeAssertionExpression`, `isNonNullExpression`) antes de comparar o módulo; a chamada `require` vale também como membro (`x.require(...)`, `x['require'](...)`). O `unwrap` vale também para a **expressão chamada** (`(require)(...)`, `(module.require)(...)`), não só para o 1º argumento (D-PO1). **Sem** `ts.skipOuterExpressions`: não está em `typescript.d.ts` (medido: 0 ocorrências), só existe em tempo de execução, e o guardrail não pode depender de API interna.
- **(2) Parâmetro `this`.** Antes de escolher o 1º e o 2º parâmetros das fronteiras de classe, descartar o parâmetro cujo nome é o identificador `this` (só de tipo, não existe em execução).
- **(3) Inicializador de parâmetro.** Nos escopos das **fronteiras** (1º e 2º parâmetros das fronteiras de classe e elemento `error` da fronteira do Next), a leitura dos usos passa a visitar a **função inteira** (parâmetros e corpo, menos a própria declaração vigiada, que já está em `declarations`), em vez de só o corpo. Os escopos de `catch`, `.catch(`, `storageErrorCopy` e `handleStorageFailure` ficam como estão (D-PO3). Medido no protótipo: 0 problema nos 119 arquivos reais.
- **(4) `error` repetido.** Na fronteira do Next, **todo** elemento do padrão cuja propriedade seja `error` vira variável de erro (não só o 1º); elemento com `error` que não seja identificador continua falhando fechado. `{ error: e }` sozinho e `{ error, digest: d }` seguem legítimos.

## Critérios de Aceitação

Todos em `web/tests/unit/guardrails/erros-nos-componentes.test.ts`, por acréscimo, no estilo da `REL-FIX-041` (`assertAccused`, `assertClean`, um teste por regra, cabeçalho de seção `REL-FIX-070 (B-96)`). Literais escritos à mão. Os 26 testes existentes e as 106 burlas e 12 legítimos de `evasions()` e do AC11 continuam **sem edição**; a única edição permitida em código existente é a do verificador (`unwrap`, `realParameters`, `moduleSpec`, escopo das fronteiras), a do comentário de limites e a do comentário da `:1217` (AC6).

1. **AC1 (TEST-RF41-01, literal embrulhado):** `errorUseProblems` acusa, pelo motivo `react-error-boundary por import de subcaminho, reexport, import() ou require`, as formas 1a a 1m da tabela (inclui subcaminho, template embrulhado e a chamada entre parênteses, 1l e 1m). Controles `[]`: `import(('./x'))`, `module.require('react')`, `x.require('react-error-boundary-x')`, `import('react-error-boundary-x' as string)` e `{ require: 1 }.require`.
2. **AC2 (TEST-RF41-02, `this`):** acusa 2a, 2b e 2c, pelos motivos `uso não permitido de error` (2a) e `uso não permitido de info` (2b e 2c). Controles `[]`: `getDerivedStateFromError(this: void)` e `componentDidCatch(this: unknown, _e, _i)` sem uso do erro. A forma c1 continua acusada.
3. **AC3 (TEST-RF41-03, inicializador):** acusa 3a a 3f, pelo motivo `uso não permitido de` com a variável certa (`info`, `error`). Controles `[]`: `getDerivedStateFromError(_e, msg = 'x')`, `componentDidCatch(_e, _i, p = 'x')` e a fronteira do Next com `{ error, reset = () => undefined }` usando só `error.digest`. A forma c2 continua acusada.
4. **AC4 (TEST-RF41-04, `error` repetido):** acusa 4a a 4e em `.ts` e `.tsx` (4a e 4b nos dois), pelo motivo `uso não permitido de e` (ou `f`). Controles `[]`: `{ error: e }` usando só `e.digest` e `{ error, digest: d }`. A forma c3 continua acusada.
5. **AC5 (refatorações legítimas continuam passando; o L9 diz onde ampliar):** `assertClean` sobre as formas da seção "Refatorações legítimas" (R-L1 a R-L10), todas `[]` hoje e com as regras novas; e, para **uma** forma acusada por regra nova (1b, 2b, 3a e 4a), a mensagem do problema começa por `arquivo:linha` com a **linha exata** da ocorrência (a do inicializador no 3a) e contém o motivo da regra. **Não** se afirma o `FIX_HINT` como prova de "onde ampliar" (D-PO2: o `bad()` o anexa a todo problema, então a asserção não mata mutante nenhum, e no motivo do pacote ele não diz onde ampliar; o L5 já declara isso). O comentário de limites ganha a linha **L9**, que diz, **por regra**, o que a `REL-FIX-070` fecha e onde ampliar: (1) a lista de embrulhos do `unwrap` (parênteses, `as`, `satisfies`, `<T>`, `!`) e o nome `require`; o pacote em si não se amplia, adotá-lo exige story com regra própria (L6); (2) `realParameters` (só o `this` sai); (3) nada a ampliar, a leitura é da função inteira; (4) nada a ampliar, todo elemento `error` é vigiado; usos permitidos continuam sendo B1 a B3 e a lista `ERROR_CONSUMERS` (U5); e o que **continua fora** (nome ou pacote montado em tempo de execução, L8; valor dinâmico). Nenhuma frase de L1 a L8 é removida.
6. **AC6 (DOC-RF41-01):** um caso novo, `assertAccused`: o fonte real de `global-error.tsx` lido como `src/app/global-error.ts` com `digest: error.message ??` no objeto do `console.error` é acusado por `uso não permitido de error`; e o mesmo fonte sem edição dá `[]`. A frase do Dev Agent Record da `REL-FIX-041` **não é editada** (story Done, histórico); a correção fica registrada no Dev Agent Record desta story. A **mesma frase** vive no comentário do teste `REL-FIX-041 AC1` (`:1217`, "o de global-error.tsx (<html>) não [dá AST útil]"): o `@dev` corrige só esse comentário para o medido (a troca no objeto do `console.error` é vista; a troca dentro do JSX não), sem tocar asserção (D-PO4).
7. **AC7 (mutantes das regras novas morrem, cada um sozinho):** os mutantes R1 a R16 da tabela seguinte **reprovam** o arquivo de teste (guardrail mais `guardrails-sem-import`), cada um aplicado sozinho no verificador de uma cópia fora da árvore, na forma indicada. O `@dev` registra, por mutante, o teste que caiu.
8. **AC8 (zero ocorrência hoje, sem exceção):** o AC8/AC10 do guardrail (varredura dos arquivos reais) segue verde com as regras novas; **nenhuma lista de exceção nova**, nenhum mínimo por pasta ou âncora afrouxado. Mensagem de falha dessa varredura inalterada.
9. **AC9 (nada afrouxado):** nenhum teste existente removido, pulado (`skip`, `todo`, `only`) ou editado (exceção única: o texto do comentário da `:1217`, AC6; nenhuma asserção); as regras da `REL-FIX-027` e da `REL-FIX-041` (AC1 a AC7 dela) seguem verdes e sem alteração de asserção; `test(` cresce só pelos testes novos.
10. **AC10 (escopo):** o diff contra `origin/main` toca só `web/tests/unit/guardrails/erros-nos-componentes.test.ts` e esta story; **não** toca `web/src/**`, `supabase/`, `.github/`, `.aiox-core/`, `web/package.json`, `docs/plano-conclusao-2026-12.md`, `docs/STATUS.md` nem `docs/qa/gates/`. Imports do arquivo iguais (só `node:*` e `typescript`); `guardrails-sem-import` verde sem edição.
11. **AC11 (invisíveis e PII):** o arquivo de teste e a story seguem sem caractere invisível literal (o `REL-FIX-027 AC24 (b)` cobre o teste; o `@dev` confere esta story por script). Só amostras sintéticas; nenhum log novo.
12. **AC12 (vermelho e verde):** o `@dev` escreve os testes novos primeiro e mostra o vermelho **contra o verificador de hoje** (AC1 a AC4 e AC6 caem nas formas vivas da tabela; AC5 nas mensagens e no L9) e o verde depois das regras; mostra também o vermelho de cada mutante do AC7.
13. **AC13 (gate de saída):** da raiz do worktree, `npm run lint`, `npm run typecheck` e `npm test` verdes, "Piso de cobertura: OK." Contagem: base **2259** (medida no worktree); esperado **2259 + 5 = 2264** (um teste por AC1 a AC4 e um para o AC5; o AC6 entra no teste do AC5 ou vira o sexto, o `@dev` registra os dois números).

## Mutantes que os testes novos precisam matar

Medidos no **protótipo** (as regras novas aplicadas na cópia fora da árvore; cada mutante é uma troca de trecho único no verificador do protótipo, com o arquivo restaurado depois; "morto" = ao menos um caso da tabela de hoje volta a PASSAR ou um legítimo passa a ser acusado). O `@dev` refaz sobre o verificador **dele**; o texto do trecho muda, o efeito não.

| Id | Mutação no verificador | Efeito medido no protótipo | Caso que deve cair |
|---|---|---|---|
| R1 | `unwrap` sem parênteses | morto | 1a, 1h, 1j, 1k (AC1) |
| R2 | `unwrap` sem `as` | morto | 1b, 1i (AC1) |
| R3 | `unwrap` sem `satisfies` | morto | 1c (AC1) |
| R4 | `unwrap` sem `<T>` | morto | 1d (AC1) |
| R5 | `unwrap` sem `!` | morto | 1e (AC1) |
| R6 | `require` como membro só por ponto (sem colchetes) | morto | 1g (AC1) |
| R7 | sem `require` como membro | morto | 1f e 1g (AC1) |
| R8 | 1º parâmetro sem descartar `this` | morto | 2a e c1 (AC2) |
| R9 | `info` (2º parâmetro) sem descartar `this` | morto | 2b e 2c (AC2) |
| R10 | 1º parâmetro: escopo só no corpo | morto | 3c, 3d (AC3) |
| R11 | `info`: escopo só no corpo | morto | 3a, 3b (AC3) |
| R12 | fronteira do Next: escopo só no corpo | morto | 3e, 3f (AC3) |
| R13 | fronteira do Next: só o 1º elemento `error` | morto | 4a, 4b, 4c, 4d, 4e (AC4) |
| R14 | fronteira do Next: casar só por `name`, não por `propertyName` | morto | 4a a 4e e o legítimo `{ error: e }` com `e.digest` (AC4) |
| R15 | fronteira do Next: só o **último** elemento `error` | morto | c3 `{ error: e, error }` (AC4) |
| R16 | `unwrap` só no 1º argumento, não na expressão chamada (D-PO1) | não medido (regra acrescentada pelo `@po`); o `@dev` mede | 1l e 1m (AC1) |

Os onze mutantes da `REL-FIX-027` e M1 a M3 da `REL-FIX-041` seguem mortos pelos testes que já existem; o `@qa` refaz uma amostra.

## Refatorações legítimas que devem continuar passando

Medidas hoje e no protótipo: todas dão `[]`. Entram no `assertClean` do AC5; se uma regra nova as reprovar, é falso positivo e a regra está errada (não a lista).

| Id | Forma | Arquivo |
|---|---|---|
| R-L1 | fonte real de `error.tsx` lido como `src/app/error.tsx` e como `src/app/x/error.ts` | NE |
| R-L2 | `getDerivedStateFromError(this: void)` sem usar o erro | C |
| R-L3 | `componentDidCatch(this: unknown, _e, _i)` sem uso | C |
| R-L4 | `getDerivedStateFromError(_e, msg = 'x')` com valor padrão sem erro | C |
| R-L5 | `componentDidCatch(_e, _i, p = 'x')` logando só `p` | C |
| R-L6 | fronteira do Next `{ error, reset = () => undefined }` com `error.digest` | NE |
| R-L7 | fronteira do Next `{ error: e }` com `e.digest` | NE |
| R-L8 | fronteira do Next `{ error, digest: d }` com `d` | NE |
| R-L9 | `import(('./x'))`, `module.require('react')` e `x.require('react-error-boundary-x')` | M |
| R-L10 | `import('react-error-boundary-x' as string)` e `{ require: 1 }.require` | M |

## Tarefas (ordem TDD)

- [x] **1. Cópia fora da árvore** do repositório inteiro com `node_modules` por link; reproduzir a tabela "Medição" (formas vivas hoje) e a base 26/26.
- [x] **2. Testes novos** (AC1 a AC6) no arquivo de teste: vermelho contra o verificador de hoje (AC12).
- [x] **3. Regras** no verificador: `unwrap` (1º argumento e expressão chamada), `require` como membro, descarte do `this`, leitura da função inteira, todo elemento `error` na fronteira do Next; linha L9 no comentário (AC5); comentário da `:1217` corrigido (AC6).
- [x] **4. Verde** do arquivo e da varredura real (AC8); legítimos R-L1 a R-L10 `[]`.
- [x] **5. Mutantes** R1 a R16 (AC7), um por vez, na cópia; registrar o teste que cai; apagar a cópia.
- [x] **6. Gate** (AC13): da raiz, `npm run lint`, `npm run typecheck`, `npm test`; `git diff --stat origin/main` (AC10).
- [x] **7. Story.** Checkboxes, File List real, Dev Agent Record, Change Log.

## Riscos

1. **Falso positivo por ler a função inteira (3).** Visitar parâmetros e corpo pode acusar um identificador de tipo ou chave com o mesmo nome da variável de erro. Mitigação: `isNamePosition` já exclui chave de propriedade, atributo JSX, `propertyName`, nome qualificado e assinatura; o protótipo deu 0 problema em 119 arquivos; R-L4 a R-L8 fixam o que não pode reprovar. Se aparecer falso positivo novo, o conserto é ajustar a regra, não abrir exceção (AC8).
2. **Falha fechada em forma legítima futura.** `x.require('react-error-boundary')` reprova mesmo que `x` não seja `module`. Aceito: o pacote é proibido; adotá-lo exige story com regra própria (L6). A mensagem e o L9 dizem onde ampliar (AC5).
3. **AST não vê tempo de execução.** Continua valendo a L8: nome ou pacote montados em tempo de execução (concatenação, variável, `JSON.parse`, template com substituição) ficam fora e **não** são fechados aqui (INFO-RF41-01, sem ação).
4. **Custo de manutenção.** O arquivo cresce (o protótipo acrescentou 22 linhas e trocou 10 só nas regras; os autotestes vêm além). O `unwrap` e o `realParameters` são funções pequenas com nome; cada regra tem autoteste com motivo. Se a próxima iteração do `@qa` achar outra forma, é pendência nova, não retrabalho desta (mesma prática da D8 da `REL-FIX-041`).
5. **Sem prova de execução.** Não se mediu como o Turbopack trata `import(('...'))`, `as`, `satisfies` e `module.require` com o pacote instalado (o pacote não está em `web/package.json`); o que se prova é o guardrail ver a forma.

## Fora de escopo

- Qualquer mudança em `web/src/**`, `web/package.json`, `supabase/`, CI.
- Os quatro mutantes vivos equivalentes do gate (INFO-RF41-02: Q-M11, Q-M12, Q-M18, Q-M19): sem ação.
- INFO-RF41-01 (nome montado em tempo de execução declarado na L8): sem ação; só o L9 repete o limite.
- Editar a story `REL-FIX-041` ou o gate dela (Done, histórico); editar o plano ou o STATUS (quem edita é o orquestrador).

## Não conferido

- `npm run lint` e `npm run typecheck` **na árvore do worktree** e com o protótipo: não executados (este passo só escreve a story). Só a base `npm test` do worktree (2259/2259) e o guardrail na cópia (26/26) foram executados.
- Plantio das formas como arquivo real com `typecheck`/`lint` por forma: não refeito (vale o gate da `REL-FIX-041`: nada barra, salvo `require(('...'))` pelo `lint`).
- Forma `<string>'...'` em `.tsx`: não aplicável (cast `<T>` é inválido em `.tsx`); medida só em `.ts`.
- Comportamento em execução do Turbopack para as formas de import (Risco 5).

## Invariantes respeitados

Migrations append-only: nenhuma migration. Sem service role, cron, calculadora nem produção. Sem PII em story, teste ou relatório: amostras sintéticas. Nenhum arquivo de `.aiox-core/core` nem de `supabase/migrations_staged` tocado.

## Decisões abertas para o `@po` (propostas do `@sm`)

- `[AUTO-DECISION]` Leitura da função inteira (3) em vez de reprovar inicializador que cite a variável → função inteira (motivo: é a opção que o gate chama de primeira, cobre também o inicializador aninhado em padrão desestruturado (3d), e o protótipo deu 0 problema nos 119 arquivos).
- `[AUTO-DECISION]` `{ error, error: e }` → todo elemento `error` vira variável de erro, em vez de "mais de um reprova" (motivo: reprovar o repetido daria falso positivo ao `{ error: e }` legítimo repetido por engano de ordem; tratar todos como erro acusa só o uso).
- `[AUTO-DECISION]` DOC-RF41-01 → caso de teste novo e correção no Dev Agent Record desta story, sem editar a story Done da `REL-FIX-041` (motivo: o plano diz "só o arquivo de teste muda"; story Done é histórico).
- `[AUTO-DECISION]` `unwrap` próprio, sem `ts.skipOuterExpressions` (motivo: API fora de `typescript.d.ts`, medido).
- `[AUTO-DECISION]` Estimativa 0,15 d mantida (motivo: a da linha; as quatro regras couberam em 32 linhas de diff no protótipo e o resto é autoteste e mutantes; palpite, não medido).
- Pergunta ao `@po`: aceitar o AC5 exigir `FIX_HINT` na mensagem de uma forma por regra (em vez de um texto novo de "onde ampliar" por regra)? O `bad()` já anexa o `FIX_HINT` a todo problema novo; o L9 diz onde ficam as listas.

## Texto proposto para o plano (do `@sm`)

Sem mudança de texto da linha B-96 além de uma nota no fim da coluna de origem: "Story `REL-FIX-070` (Draft). Medido em `ec99ebd`: as 25 formas (1) a (4) passam hoje no verificador; o conserto coube em 32 linhas de diff no protótipo sem `ts.skipOuterExpressions` (fora de `typescript.d.ts`); DOC-RF41-01 fecha por caso de teste, sem editar a story `REL-FIX-041`." Responsáveis, dependência, estimativa e critério ficam como estão; o critério ganha "mais as refatorações legítimas R-L1 a R-L10 seguem passando e o comentário de limites (L9) diz onde ampliar, por regra" (ajuste do `@po`, D-PO2).

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Objetivo e contexto | OK | Problema em linguagem simples e no código com linhas de `ec99ebd`; origem e dependência; fora de escopo dito |
| 2. Orientação técnica | OK | Uma regra por forma; funções `unwrap` e `realParameters` nomeadas; sem API interna do `typescript` |
| 3. Referências | OK | Gate da `REL-FIX-041` (TEST-RF41-01 a 04, DOC-RF41-01), L8, helpers `assertAccused` e `assertClean` |
| 4. Autocontida | OK | Tabela de 25 formas medidas em memória; 15 mutantes medidos num protótipo; "Não conferido" explícito |
| 5. Testes | OK | AC1 a AC13 testáveis; mutantes com o caso que cai; refatorações legítimas que devem passar; mensagem diz onde ampliar |
| 6. CodeRabbit | N/A | Sem seção de CodeRabbit nas stories deste projeto |

Resultado: **GO para o `@po`**. Olhar primeiro a pergunta sobre o `FIX_HINT` e a decisão de ler a função inteira.

## Decisões do `@po` (validação, 2026-12-09)

Validada contra a linha `| B-96 |` do plano (`docs/plano-conclusao-2026-12.md:150`) e o gate da `REL-FIX-041` (TEST-RF41-01 a 04, DOC-RF41-01). Medição por amostragem **executada** pelo `@po` numa cópia `git archive` de `ec99ebd` fora da árvore (`node_modules` por link, Node v22.23.5), apagada ao fim: guardrail mais `guardrails-sem-import` 26/26; com o verificador de hoje, **passam** (`[]`) 1b, 1d, 1f, 1g, 1k, 2a, 2c, 3a, 3d, 3e, 4a, 4b e 4e; o controle c1 é acusado (`uso não permitido de error`, linha 5) e o c3 também (`uso não permitido de e: e.message`); R-L3, R-L6, R-L7, R-L9 e R-L10 dão `[]`; DOC-RF41-01 confere (fonte real de `global-error.tsx` como `src/app/global-error.ts` e `src/app/x/global-error.ts`: `[]` sem edição, acusado na linha 16 com `digest: error.message ??`, `[]` com a troca no JSX); alcance 123 arquivos, 119 lidos, 0 problema; `ts.skipOuterExpressions` com 0 ocorrência em `typescript.d.ts` (os guards `isSatisfiesExpression`, `isTypeAssertionExpression` e `isNonNullExpression` estão lá). Protótipo próprio e descartável das regras (2) a (4) (descarte do `this`, função inteira nos escopos das fronteiras, todo elemento `error`): 2a, 2c, 3a, 3d, 3e, 4a, 4b e 4e passam a ser acusados com o motivo e a variável certos, c1 e c3 seguem acusados, os cinco legítimos amostrados seguem `[]` e os 119 arquivos reais seguem com 0 problema. **Não executado pelo `@po`:** `npm test` do worktree (vale o 2259 do `@sm` e do orquestrador), `lint`, `typecheck`, a regra (1) no protótipo e os mutantes R1 a R16.

- `[AUTO-DECISION]` Função inteira em vez de reprovar o inicializador → **aceita** (motivo: cobre o inicializador aninhado em padrão, 3d, sem regra extra; risco de falso positivo medido por mim em 0 nos 119 arquivos e nos legítimos amostrados; `isNamePosition` já exclui chave de tipo e `propertyName`).
- `[AUTO-DECISION]` Todo elemento `error` do padrão do Next vira variável de erro → **aceita** (motivo: acusa só o uso; `{ error: e }` e `{ error, digest: d }` seguem legítimos; reprovar a repetição acrescentaria motivo novo sem ganho).
- `[AUTO-DECISION]` `unwrap` próprio, sem `ts.skipOuterExpressions` → **aceita** (medido: fora de `typescript.d.ts`).
- `[AUTO-DECISION]` DOC-RF41-01 por caso de teste, sem editar a story `REL-FIX-041` (Done) → **aceita**, com D-PO4.
- **D-PO1 (acréscimo pequeno, mesma regra):** `(require)('react-error-boundary')` e `(module.require)('react-error-boundary')` também passam hoje (medido, `[]`); é o mesmo embrulho na expressão chamada. O `unwrap` vale também para ela; formas 1l e 1m no AC1 e mutante R16. Não abre regra nova nem motivo novo.
- **D-PO2 (pergunta do `FIX_HINT`):** **não** se exige texto novo por regra **e não** se aceita o `FIX_HINT` como prova de "onde ampliar". Motivo: o `bad()` anexa o `FIX_HINT` a todo problema, então afirmar que ele está na mensagem é tautologia (nenhum mutante morre); e no motivo do pacote ("use uma função da lista") ele não diz onde ampliar (o L5 já declara a dica também nos motivos estruturais). Mudar o texto dos motivos mexeria em mensagens que as asserções da `REL-FIX-027`/`041` usam. Lição do gate da `REL-FIX-069` aplicada onde cabe: o "onde ampliar" fica **por regra** no L9 (AC5 reescrito), e o AC5 afirma a linha exata e o motivo, que são o que um mutante pode quebrar.
- **D-PO3 (escopo da regra 3):** só os escopos das fronteiras passam a ler a função inteira (R10 a R12); `catch`, `.catch(`, `storageErrorCopy` e `handleStorageFailure` não mudam (fora da linha; o `.catch(` tem um parâmetro só e o `catch` não tem inicializador).
- **D-PO4 (DOC-RF41-01 também no teste):** a frase forte está também no comentário do teste `REL-FIX-041 AC1` (`:1217`); como o teste é o artefato que fica, o `@dev` corrige o texto desse comentário (nenhuma asserção muda; exceção registrada no AC9 e no AC10).
- Estimativa 0,15 d mantida; D-PO1 e D-PO4 acrescentam duas formas, um mutante e uma linha de comentário.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Resultado |
|---|---|---|
| 1 | Template e seções | OK (Status, origem, ACs, tarefas, riscos, File List, Change Log; sem placeholder) |
| 2 | Arquivos e caminhos | OK (um arquivo de teste; linhas conferidas em `ec99ebd`) |
| 3 | UI | N/A (só teste) |
| 4 | ACs testáveis e cobertos | OK depois de D-PO1 e D-PO2 (AC5 tinha asserção tautológica) |
| 5 | Instruções de teste | OK (formas, controles, legítimos, mutantes com o caso que cai) |
| 6 | Segurança e PII | OK (amostras sintéticas; reforça a regra de não expor erro cru) |
| 7 | Sequência das tarefas | OK (TDD: cópia, vermelho, regras, verde, mutantes, gate) |
| 8 | CodeRabbit | N/A (não usado nas stories deste projeto) |
| 9 | Anti-alucinação | OK (amostra refeita pelo `@po` confere; R16 marcado "não medido") |
| 10 | Prontidão do `@dev` | OK (autocontida; decisões fechadas) |

**GO 9/10.** Ponto perdido: a lacuna do AC5 (asserção que não prova nada) e a forma 1l/1m faltante, ambas corrigidas aqui. Confiança: alta.

## Dev Agent Record

**Agente:** `@dev` (Dex), 2026-12-09, modo YOLO. Worktree `wt/b96`, branch `local/b96`, base `ec99ebd` (mais os commits da story `767230a` e `b0ab806`). Node v22.23.5.

### Implementação

- Só `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (commit `9c6c677`); nada em `web/src/`.
- Regras no verificador: `unwrap` (`:106`, os cinco guards públicos, sem `ts.skipOuterExpressions`), `loaderCall` (`:116`, `import`, `require` como identificador e `x.require`/`x['require']` por `accessedName`), `realParameters` (`:123`, tira só o parâmetro cujo nome é o identificador `this`). Em `moduleSpec` (`:348`), `unwrap` vale para a expressão chamada **e** para o 1º argumento (D-PO1). Fronteiras de classe: 1º e 2º parâmetros por `realParameters`, escopo `body: fn` (a função inteira: parâmetros e corpo; a declaração vigiada sai por `declarations`). Fronteira do Next (`:390`): todo elemento com propriedade `error` vira variável de erro, escopo `body: fn`; elemento `error` que não seja identificador, ou nenhum, continua no `NEXT_BOUNDARY_PROBLEM`. `catch`, `.catch(`, `storageErrorCopy` e `handleStorageFailure` sem mudança (D-PO3).
- `[AUTO-DECISION]` Função inteira como `body: fn` (o nó da função) em vez de lista de nós (motivo: troca de uma palavra por escopo, sem mexer no tipo `ErrorScope` nem nos escopos fora das fronteiras; o nome do método e anotações de tipo ficam no alcance, o que só pode falhar fechado; 0 problema nos arquivos reais).
- `[AUTO-DECISION]` `require` como membro num helper `loaderCall` com nome, em vez de mais um ramo no ternário de `moduleSpec` (motivo: o L9 aponta um lugar para ampliar).
- Testes novos (seção `REL-FIX-070 (B-96)`, `:1436` a `:1534`): AC1 a AC6, um teste cada; legítimos R-L1 a R-L10 numa lista `RF70_LEGIT` reaproveitada pelos controles de AC1 a AC4 e inteira no AC5. AC4 roda 4a a 4e e c3 em `.ts` e `.tsx`. AC5 afirma por `deepEqual` o `arquivo:linha: motivo` exato de 1b (linha 3), 2b (linha 6), 3a (linha 8, a do inicializador) e 4a (linha 4), e lê o próprio cabeçalho: L1 a L9 presentes e o L9 com os termos de cada regra.
- Linha **L9** no comentário de limites (`:16`); L1 a L8 intactos.
- **DOC-RF41-01 (correção registrada aqui, D-PO4):** a frase da `REL-FIX-041` ("o de `global-error.tsx` (`<html>`) não [dá AST útil lido como `.ts`]") é forte demais. Medido: o fonte real de `global-error.tsx` lido como `src/app/global-error.ts` dá `[]` sem edição e acusa `uso não permitido de error: error.message` com `digest: error.message ??` no objeto do `console.error`; a troca dentro do JSX (`Ref: {error.message}`) não é vista. O comentário do teste `REL-FIX-041 AC1` (`:1243`) foi reescrito para isso (1 linha virou 2; nenhuma asserção mudou). A story `REL-FIX-041` não foi editada.

### Vermelho e verde (AC12), executados

- Base no worktree antes de mexer: guardrail mais `guardrails-sem-import` 26/26.
- Testes novos contra o verificador de hoje: AC1 a AC5 **vermelhos** (1º caso que cai: 1a, 2a, 3a, 4a e, no AC5, a linha exata do 1b); AC6 **verde** já com o verificador de hoje (como a medição do `@sm` e do `@po` previa: DOC-RF41-01 é correção de texto, o teste fixa o comportamento). Sonda por caso numa cópia (asserção trocada por log, fora da árvore), 35 casos que devem ser acusados: as **30 formas** 1a a 1m, 2a a 2c, 3a a 3f e 4a, 4c, 4d, 4e (estas em `.ts` e `.tsx`) **passavam** hoje; os 5 restantes (c1, c2, c3 em `.ts` e `.tsx`, e o caso do AC6) já eram acusados; os 12 casos limpos (R-L1 a R-L10 e o `global-error` sem edição) davam `[]`. Com as regras: 35/35 acusados, 12/12 `[]`.
- Depois das regras: 32/32 (26 antigos mais 6 novos), varredura dos arquivos reais (`REL-FIX-027 AC8/AC10`) verde, sem lista de exceção nova.

### Mutantes (AC7), executados

Cópia do repositório inteiro (`git archive HEAD` mais o arquivo de teste novo; `web/node_modules` por link) em diretório de rascunho, apagada ao fim. Cada mutante é uma troca única no verificador, aplicada sozinha, com o arquivo restaurado depois; roda o guardrail mais `guardrails-sem-import`. Sem mutante: 32/32.

| Id | Mutação aplicada | Resultado | Teste que caiu (1º caso) |
|---|---|---|---|
| R1 | `unwrap` sem `isParenthesizedExpression` | morto (31/32) | AC1 (1a) |
| R2 | `unwrap` sem `isAsExpression` | morto (30/32) | AC1 (1b), AC5 (1b) |
| R3 | `unwrap` sem `isSatisfiesExpression` | morto (31/32) | AC1 (1c) |
| R4 | `unwrap` sem `isTypeAssertionExpression` | morto (31/32) | AC1 (1d) |
| R5 | `unwrap` sem `isNonNullExpression` | morto (31/32) | AC1 (1e) |
| R6 | `require` como membro só por ponto | morto (31/32) | AC1 (1g) |
| R7 | sem `require` como membro | morto (31/32) | AC1 (1f) |
| R8 | 1º parâmetro por `fn?.parameters` (sem tirar `this`) | morto (31/32) | AC2 (2a) |
| R9 | `info` por `fn.parameters[1]` (sem tirar `this`) | morto (30/32) | AC2 (2b), AC5 (2b) |
| R10 | 1º parâmetro com `body: fn.body` | morto (31/32) | AC3 (3c) |
| R11 | `info` com `body: fn.body` | morto (30/32) | AC3 (3a), AC5 (3a) |
| R12 | fronteira do Next com `body: fn.body` | morto (31/32) | AC3 (3e) |
| R13 | fronteira do Next: só o 1º elemento `error` (`slice(0, 1)`) | morto (30/32) | AC4 (4a), AC5 (4a) |
| R14 | fronteira do Next: casar por `name`, não por `propertyName` | morto (30/32) | AC4 (4a), AC5 (R-L7) |
| R15 | fronteira do Next: só o último elemento `error` (`slice(-1)`) | morto (31/32) | AC4 (c3) |
| R16 | `loaderCall(node.expression)` (sem `unwrap` na expressão chamada) | **medido agora: morto** (31/32) | AC1 (1l); a sonda por caso mostra 1l **e** 1m passando com o mutante |

Os onze mutantes da `REL-FIX-027` e M1 a M3 da `REL-FIX-041`: não refeitos (os testes deles não mudaram e seguem verdes).

### Gate de saída (AC13), da raiz do worktree, executado

- `npm run lint`: exit 0. `npm run typecheck`: exit 0.
- `npm test`: **2265/2265** (0 fail, 0 skipped, 0 todo), "Piso de cobertura: OK.". Base 2259; **+6** (AC1 a AC6 um teste cada; a story previa 2264 com o AC6 dentro do AC5 ou 2265 com ele separado: ficou separado).
- `git diff --stat ec99ebd`: só o arquivo de teste e esta story. Linhas removidas do arquivo de teste: só as do verificador (`moduleSpec`, parâmetros e escopo das fronteiras, elemento `error` do Next) e o comentário da `:1217` (agora `:1243`); nenhuma asserção existente editada; nenhum `skip`/`todo`/`only`; imports iguais.
- Caracteres invisíveis nesta story: conferido por script (0 ocorrência dos dez pontos do `INVISIBLE`).

### Não executado

- E2E, `check:predeploy`, CodeRabbit (não usado nas stories deste projeto).
- Plantio das formas como arquivo real com `typecheck`/`lint` por forma e o comportamento do Turbopack (Risco 5): fora do pedido.

### Correção pós-gate (TEST-RF70-02 e TEST-RF70-03), executada

Pedido do orquestrador depois do gate CONCERNS (`95c7531`): corrigir antes do PR o único achado que é regressão desta story (TEST-RF70-02) e, no mesmo commit, fixar o TEST-RF70-03. TEST-RF70-01 e TEST-RF70-04 ficam para linha nova do plano (não tratados aqui). Commit `f43c153`; só o arquivo de teste.

- **TEST-RF70-02 (falso positivo da regra 3):** a leitura da função inteira entrava na anotação de tipo dos parâmetros (`reset: (error?: Error) => void` reprovava com "uso não permitido de error: error?: Error"). Conserto: `typeOnly` (`:129`) e um campo `wholeFunction` no `ErrorScope`, posto só nos três escopos das fronteiras (1º parâmetro e `info` das fronteiras de classe, elementos `error` do Next); na visita (`:489`) o escopo com `wholeFunction` não desce em nó de tipo. `catch`, `.catch(`, `storageErrorCopy` e `handleStorageFailure` sem mudança (D-PO3 mantida).
- `[AUTO-DECISION]` `typeOnly` = `ts.isTypeNode` **menos** `ExpressionWithTypeArguments` (motivo: medido numa sonda que `ts.isTypeNode` dá `true` para o `error` de `class X extends error {}` e de `error<string>`, que são expressão em execução; pular esses nós reabriria uso do erro).
- `[AUTO-DECISION]` Campo explícito `wholeFunction` em vez de `ts.isFunctionLike(scope.body)` (motivo: o corpo de `.catch(e => () => …)` também é função e passaria a pular tipo, fora do escopo pedido).
- `[AUTO-DECISION]` A decisão anterior desta seção ("anotações de tipo ficam no alcance, o que só pode falhar fechado") fica substituída por esta correção (motivo: o gate mostrou forma legítima reprovada).
- Legítimos novos em `RF70_LEGIT` (entram também no AC5): R-L11 `{ error, reset }: { …; reset: (error?: Error) => void }` com `error.digest` em `error.tsx`; R-L12 `componentDidCatch(_e, info, cb: (info: unknown) => void = …)`; R-L13 tipo literal inline com membro `error`, assinatura de chamada `(error: Error): void` e método `again(error?: Error): void`; R-L14 `typeof error` no tipo de retorno e genérico `Array<(error: Error) => void>`. Teste novo `REL-FIX-070 TEST-RF70-02` (`:1560`): R-L11 a R-L14 `[]`; continuam acusados `(error as Error).message`, `String(error satisfies unknown)`, `class X extends (error as ErrorConstructor)`, `{ error, m = error<never> }`, `{ error, m = (error as Error).message satisfies string }` em `.tsx` e `p = (info as { componentStack: string }).componentStack`; e lê o L9.
- **TEST-RF70-03:** AC1 ganha 1n `import((… as string))` e 1o `require((…)!)` (embrulho aninhado, mata Q2); AC4 ganha 4f `{ error, error: { message } }` em `.ts` e `.tsx`, acusado por `NEXT_BOUNDARY_PROBLEM` (mata Q4). Acréscimos só; nenhuma asserção existente mudou.
- Comentário de limites: L5 diz que a sombra de nome segue falso positivo fora das fronteiras, inclusive nome só de tipo (medido: `catch (e) { const h: (e: string) => void = … }` acusa `e: string`), e que nas fronteiras o tipo não é lido; L9 (3) declara o nó de tipo (`typeOnly`, TEST-RF70-02) e que `as`, `satisfies`, `<T>`, `extends` e `f<T>` continuam lidos.
- **Vermelho:** com o teste novo e o verificador de `f0c83bd`, caem AC5 e o teste `TEST-RF70-02` (R-L11 a R-L14 acusados; sonda por caso: R-L11 `error?: Error`, R-L12 `info: unknown`, R-L13 `error: Error` e `error?: Error`, R-L14 `typeof error` e `error: Error`). **Verde:** guardrail 30/30 no worktree.
- **Mutantes**, em cópia `git archive` fora da árvore (`node_modules` por link, apagada ao fim), cada um sozinho, guardrail mais `guardrails-sem-import` (33 testes; na cópia o `REL-FIX-027 AC24 (b)` cai sempre porque a cópia não tem `docs/`: artefato da cópia, verde no worktree): R1 a R16 **todos mortos** de novo (R10 a R12, as formas de inicializador, seguem mortas pelo AC3; R11 e R12 também pelo teste novo); Q2 **morto** (AC1); Q4 **morto** (AC4); T1 sem pular tipo **morto** (AC5, TEST-RF70-02); T2 `typeOnly` sem excluir `ExpressionWithTypeArguments` **morto** (TEST-RF70-02); T4 pular também `as`/`satisfies` **morto** (REL-FIX-027 AC11, TEST-RF70-02); T3 pular tipo em todo escopo (não só nas fronteiras) **vivo**, equivalente quanto a burla (tipo não existe em execução), só deixaria de acusar sombra de nome em tipo fora das fronteiras.
- **Gate de saída, da raiz do worktree:** `npm run lint` exit 0; `npm run typecheck` exit 0; `npm test` **2266/2266** (0 fail, 0 cancelled, 0 skipped, 0 todo), "Piso de cobertura: OK."; antes 2265, **+1** (o teste `TEST-RF70-02`; os casos do TEST-RF70-03 entram em testes existentes).
- **Não executado:** plantio de R-L11 a R-L14 como arquivo real com `tsc`/`eslint` (o `@qa` plantou a forma do R-L11 e mediu tsc 0 e eslint 0); suíte inteira por mutante; E2E, `check:predeploy`, CodeRabbit.

## File List

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/erros-nos-componentes.test.ts` | modificado: `unwrap`, `loaderCall`, `realParameters`, `moduleSpec` com embrulho na chamada e no argumento, escopo da função inteira nas fronteiras, todo elemento `error` da fronteira do Next; 6 testes `REL-FIX-070` (AC1 a AC6); linha L9; comentário do `REL-FIX-041 AC1`. Correção pós-gate (`f43c153`): `typeOnly` e `wholeFunction` (fronteiras não leem nó de tipo), R-L11 a R-L14, casos 1n, 1o e 4f, teste `REL-FIX-070 TEST-RF70-02`, L5 e L9 (3). Total contra `ec99ebd`: 216 linhas acrescentadas, 12 removidas |
| `docs/stories/REL-FIX-070.guardrail-dos-componentes-fecha-formas-da-iteracao-3-so-testes.md` | modificado: Status, checkboxes, Dev Agent Record, File List, Change Log |

Não tocam o diff: `web/src/**`, `web/package.json`, `supabase/`, E2E, `docs/plano-conclusao-2026-12.md`, `docs/STATUS.md`, `docs/qa/gates/`, `.aiox-core/`.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-09 | 0.1 | Rascunho (Draft) da story, com formas e mutantes medidos em `ec99ebd` | `@sm` (River) |
| 2026-12-09 | 0.3.1 | Correção pós-gate do TEST-RF70-02 (fronteiras não leem nó de tipo; R-L11 a R-L14; L5 e L9 (3)) e do TEST-RF70-03 (casos 1n, 1o e 4f matam Q2 e Q4); R1 a R16 mortos de novo; `npm test` 2266/2266; TEST-RF70-01 e 04 não tratados (linha nova do plano); Status segue Ready for Review | `@dev` (Dex) |
| 2026-12-09 | 0.3.0 | Implementada (TDD): regras e 6 testes novos, L9, comentário do `REL-FIX-041 AC1`; R1 a R16 mortos (R16 medido agora); `npm test` 2265/2265; Status: Ready → Ready for Review | `@dev` (Dex) |
| 2026-12-09 | 0.2.0 | Validated GO (9/10) — Status: Draft → Ready. D-PO1 (1l, 1m, R16), D-PO2 (AC5 sem `FIX_HINT` tautológico; L9 por regra), D-PO3 (função inteira só nas fronteiras), D-PO4 (comentário da `:1217`) | `@po` (Pax) |
| 2026-12-09 | 1.0 | PR #138 mesclado (`0a0a6b4`); CI do PR: run `48391181495` (`pull_request`, cabeça `0d0df61`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2271 testes, "Piso de cobertura: OK."; "E2E Public" 224 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48393047630` (`push`, `0a0a6b4`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2271 testes, "Piso de cobertura: OK.", "E2E Public" 224 passed e 4 skipped; Vercel: deployment de Production `8421298358` success (20:03 UTC) no commit. Plano atualizado (B-96 concluída); Status: Ready for Review → Done | orquestrador (`@devops`) |

## QA Results

**Revisor:** Quinn (`@qa`), 2026-12-09. **Base:** `ec99ebd`; **cabeça revisada:** `f0c83bd` (`9c6c677` teste). Gate independente, em cópia `git archive` fora da árvore (`node_modules` por link), apagada no fim.

- **Escopo:** só o arquivo de teste (+170, -11) e esta story contra `ec99ebd`; nada em `web/src`, `supabase/`, CI, plano ou STATUS; imports iguais; `test(` de topo 23 para 29; sem `skip`/`only`/`todo`; 0 caractere invisível no teste e na story.
- **As 11 linhas removidas, uma a uma:** todas do verificador (parâmetros e escopo das fronteiras de classe, ramo `import()`/`require` de `moduleSpec`, elemento `error` e escopo da fronteira do Next) e o comentário do `REL-FIX-041 AC1` (D-PO4). Em todas, o que reprova cresce ou fica igual; nenhuma asserção mexida, nenhum teste antigo afrouxado.
- **Vermelho e verde (AC12):** com o verificador de `ec99ebd`, caem AC1 a AC5 (27/32; AC6 verde, como previsto); na cabeça, 32/32.
- **Mutantes:** R1 a R16 refeitos um a um, todos mortos (R16 também, por AC1); amostra de seis mutantes da `REL-FIX-027` e da `REL-FIX-041`, mortos pelos testes antigos; seis próprios: Q3 morto, Q2 e Q4 vivos (TEST-RF70-03), Q1, Q5 e Q6 vivos sem ação (INFO-RF70-01).
- **Alcance real:** 123 arquivos, 119 `.ts`/`.tsx` lidos, 0 problema.
- **Gate local:** `lint` 0, `typecheck` 0, `npm test` 2265/2265 (2259 + 6), "Piso de cobertura: OK.".
- **Burlas e legítimos do `@qa`:** fechadas também formas não pedidas (`this` com desestruturado, `e2 = error` no inicializador, `{ error, error: { message } }`). Sobram, low e sem ocorrência hoje: TEST-RF70-01 (`{ error, [('error')]: e }` e `['error' as const]` passam em guardrail, `tsc` e `eslint`, plantados; o L9 diz "nada a ampliar" na regra 4); TEST-RF70-02 (falso positivo novo: `reset: (error?: Error) => void` na anotação do parâmetro reprova com "uso não permitido de error", linha certa, motivo enganoso, não declarado no L5/L9); TEST-RF70-04 (`createRequire(...)('react-error-boundary')` e `const req = require` passam em tudo; `(0, require)` o `tsc` barra).
- **Veredito:** CONCERNS, não bloqueante. Linha B-96 e linha nova (TEST-RF70-01 a 04) em `closure_proposals` do gate.
- **Condição:** COND-RF70-01, CI do PR verde na cabeça mesclada (base do main + 6).
- **Não executado:** CI do PR, rebase, E2E/navegador, Turbopack, CodeRabbit (indisponível aqui), plantio das formas 1a a 4e da story.
- `[AUTO-DECISION]` Status não alterado (Ready for Review) → a missão limita o `@qa` ao gate e à QA Results (motivo: instrução explícita).

### Re-revisão pós-correção (iteração 2)

**Revisor:** Quinn (`@qa`), 2026-12-09. **Delta revisado:** `f0c83bd..d6d1d07` (`f43c153` teste, `d6d1d07` story), sem confiar no relato do `@dev`. Cópia `git archive` de `d6d1d07` fora da árvore (`node_modules` por link), apagada no fim.

- **Escopo:** o teste (+50, -5) e esta story; `web/src` sem diff. As 5 linhas removidas são L5, L9 e os três `scopes.push` das fronteiras (ganham `wholeFunction`); nenhuma asserção mexida. `test(` de topo 29 para 30. Teste e story: 0 caractere invisível, NFC.
- **TEST-RF70-02, resolvido:** `typeOnly` (tipo menos `ExpressionWithTypeArguments`) só nos escopos com `wholeFunction`. Desvio do conserto sugerido aceito: o mutante T2 (`ts.isTypeNode` puro) é morto pelo teste novo. R-L11 a R-L14 `[]`; R-L12 a R-L14 plantados como arquivo real: `tsc` 0 erro, `eslint` 0 erro (1 aviso `no-unused-vars` no `error` só de tipo do R-L14; o lint do projeto não usa `--max-warnings`).
- **TEST-RF70-03, resolvido:** Q2 morto pelos casos 1n e 1o (AC1); Q4 morto pelo 4f (AC4).
- **Mutantes refeitos:** Q2, Q4, T1, T2, T4 mortos; R1, R5, R8, R10, R11, R12, R14 mortos; próprios T5, T7, T8 (tirar `wholeFunction` de cada fronteira) mortos. T3 vivo, equivalente quanto a burla: só deixa de acusar o falso positivo de tipo fora das fronteiras, declarado no L5 (medido). T6 (`typeOnly` sem pular `typeof X`) vivo: reprovaria `getDerivedStateFromError(error: unknown, _x?: typeof error)`, que nenhum caso fixa (TEST-RF70-05, low, só falso positivo).
- **Filtro de tipo contra burla:** 12 formas adversárias com `error` dentro de nó de tipo. Acusadas as que executam (`extends (error as any)<string>`, instanciação `(error as any)<never>`, `implements error`, `as typeof error`, `satisfies (typeof error ...)`, inicializador dentro de tipo literal de parâmetro, `<T = typeof error>` com `g(error)`, JSX no inicializador do Next, entre outras). Passam só `{ [error.message]: string }` em tipo literal e `(x?: string = String(error)) => void` como tipo: o JS emitido pelo `typescript` do projeto não contém o `error` (o segundo ainda dá TS1015/TS2371). Sem burla nova.
- **Gate local (worktree, `d6d1d07`):** `lint` 0, `typecheck` 0, `npm test` **2266/2266** (2259 + 7), "Piso de cobertura: OK.".
- **Seguem abertos:** TEST-RF70-01 e TEST-RF70-04 (reconferidos por sonda em `d6d1d07`; o L9 (4) ainda diz "nada a ampliar") e TEST-RF70-05, low, propostos na linha nova B-119.
- **Veredito:** CONCERNS, não bloqueante. COND-RF70-01: CI do PR verde, base do main + 7.
- **Não executado:** R2 a R4, R6, R7, R9, R13, R15, R16 (amostragem); suíte inteira por mutante; CI, rebase, E2E, CodeRabbit.

### Gate Status

Gate: CONCERNS (iteração 2, cabeça `d6d1d07`) → docs/qa/gates/REL-FIX-070-guardrail-dos-componentes-fecha-formas-da-iteracao-3-so-testes.yml
