# REL-FIX-070: Guardrail dos componentes fecha as formas da iteração 3 (literal embrulhado, parâmetro `this`, inicializador de parâmetro, `error` repetido) (só testes)

**Status:** Draft (2026-12-09; `@sm`, aguardando validação do `@po`)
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

- **(1) Literal embrulhado e `require` como membro.** Uma função local `unwrap(expressão)` tira parênteses, `as`, `satisfies`, `<T>` e `!` (os cinco guards `ts.isParenthesizedExpression`, `isAsExpression`, `isSatisfiesExpression`, `isTypeAssertionExpression`, `isNonNullExpression`) antes de comparar o módulo; a chamada `require` vale também como membro (`x.require(...)`, `x['require'](...)`). **Sem** `ts.skipOuterExpressions`: não está em `typescript.d.ts` (medido: 0 ocorrências), só existe em tempo de execução, e o guardrail não pode depender de API interna.
- **(2) Parâmetro `this`.** Antes de escolher o 1º e o 2º parâmetros das fronteiras de classe, descartar o parâmetro cujo nome é o identificador `this` (só de tipo, não existe em execução).
- **(3) Inicializador de parâmetro.** A leitura dos usos passa a visitar a **função inteira** (parâmetros e corpo, menos a própria declaração vigiada, que já está em `declarations`), em vez de só o corpo. Medido no protótipo: 0 problema nos 119 arquivos reais.
- **(4) `error` repetido.** Na fronteira do Next, **todo** elemento do padrão cuja propriedade seja `error` vira variável de erro (não só o 1º); elemento com `error` que não seja identificador continua falhando fechado. `{ error: e }` sozinho e `{ error, digest: d }` seguem legítimos.

## Critérios de Aceitação

Todos em `web/tests/unit/guardrails/erros-nos-componentes.test.ts`, por acréscimo, no estilo da `REL-FIX-041` (`assertAccused`, `assertClean`, um teste por regra, cabeçalho de seção `REL-FIX-070 (B-96)`). Literais escritos à mão. Os 26 testes existentes e as 106 burlas e 12 legítimos de `evasions()` e do AC11 continuam **sem edição**; a única edição permitida em código existente é a do verificador (`unwrap`, `realParameters`, `moduleSpec`, escopo das fronteiras) e do comentário de limites.

1. **AC1 (TEST-RF41-01, literal embrulhado):** `errorUseProblems` acusa, pelo motivo `react-error-boundary por import de subcaminho, reexport, import() ou require`, as formas 1a a 1k da tabela (inclui subcaminho e template embrulhado). Controles `[]`: `import(('./x'))`, `module.require('react')`, `x.require('react-error-boundary-x')`, `import('react-error-boundary-x' as string)` e `{ require: 1 }.require`.
2. **AC2 (TEST-RF41-02, `this`):** acusa 2a, 2b e 2c, pelos motivos `uso não permitido de error` (2a) e `uso não permitido de info` (2b e 2c). Controles `[]`: `getDerivedStateFromError(this: void)` e `componentDidCatch(this: unknown, _e, _i)` sem uso do erro. A forma c1 continua acusada.
3. **AC3 (TEST-RF41-03, inicializador):** acusa 3a a 3f, pelo motivo `uso não permitido de` com a variável certa (`info`, `error`). Controles `[]`: `getDerivedStateFromError(_e, msg = 'x')`, `componentDidCatch(_e, _i, p = 'x')` e a fronteira do Next com `{ error, reset = () => undefined }` usando só `error.digest`. A forma c2 continua acusada.
4. **AC4 (TEST-RF41-04, `error` repetido):** acusa 4a a 4e em `.ts` e `.tsx` (4a e 4b nos dois), pelo motivo `uso não permitido de e` (ou `f`). Controles `[]`: `{ error: e }` usando só `e.digest` e `{ error, digest: d }`. A forma c3 continua acusada.
5. **AC5 (refatorações legítimas continuam passando e a mensagem diz onde ampliar):** `assertClean` sobre as formas da seção "Refatorações legítimas" (R-L1 a R-L10), todas `[]` hoje e com o protótipo; e, para **uma** forma acusada por regra nova (1b, 2b, 3a e 4a), a mensagem do problema contém o arquivo, a linha e o `FIX_HINT` ("use uma função da lista ... ou inclua a função na lista com esse teste"). O comentário de limites ganha a linha **L9**: o que a `REL-FIX-070` fecha e **onde ampliar** (as constantes `BOUNDARY_METHODS`, `FORBIDDEN_BOUNDARY_MODULE` e `ERROR_CONSUMERS`, e a lista de legítimos deste AC5) e o que **continua fora** (nome ou pacote montado em tempo de execução, L8; valor dinâmico). Nenhuma frase de L1 a L8 é removida.
6. **AC6 (DOC-RF41-01):** um caso novo, `assertAccused`: o fonte real de `global-error.tsx` lido como `src/app/global-error.ts` com `digest: error.message ??` no objeto do `console.error` é acusado por `uso não permitido de error`; e o mesmo fonte sem edição dá `[]`. A frase do Dev Agent Record da `REL-FIX-041` **não é editada** (story Done, histórico); a correção fica registrada no Dev Agent Record desta story.
7. **AC7 (mutantes das regras novas morrem, cada um sozinho):** os mutantes R1 a R15 da tabela seguinte **reprovam** o arquivo de teste (guardrail mais `guardrails-sem-import`), cada um aplicado sozinho no verificador de uma cópia fora da árvore, na forma indicada. O `@dev` registra, por mutante, o teste que caiu.
8. **AC8 (zero ocorrência hoje, sem exceção):** o AC8/AC10 do guardrail (varredura dos arquivos reais) segue verde com as regras novas; **nenhuma lista de exceção nova**, nenhum mínimo por pasta ou âncora afrouxado. Mensagem de falha dessa varredura inalterada.
9. **AC9 (nada afrouxado):** nenhum teste existente removido, pulado (`skip`, `todo`, `only`) ou editado; as regras da `REL-FIX-027` e da `REL-FIX-041` (AC1 a AC7 dela) seguem verdes e sem alteração de asserção; `test(` cresce só pelos testes novos.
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

- [ ] **1. Cópia fora da árvore** do repositório inteiro com `node_modules` por link; reproduzir a tabela "Medição" (formas vivas hoje) e a base 26/26.
- [ ] **2. Testes novos** (AC1 a AC6) no arquivo de teste: vermelho contra o verificador de hoje (AC12).
- [ ] **3. Regras** no verificador: `unwrap`, `require` como membro, descarte do `this`, leitura da função inteira, todo elemento `error` na fronteira do Next; linha L9 no comentário (AC5).
- [ ] **4. Verde** do arquivo e da varredura real (AC8); legítimos R-L1 a R-L10 `[]`.
- [ ] **5. Mutantes** R1 a R15 (AC7), um por vez, na cópia; registrar o teste que cai; apagar a cópia.
- [ ] **6. Gate** (AC13): da raiz, `npm run lint`, `npm run typecheck`, `npm test`; `git diff --stat origin/main` (AC10).
- [ ] **7. Story.** Checkboxes, File List real, Dev Agent Record, Change Log.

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

Sem mudança de texto da linha B-96 além de uma nota no fim da coluna de origem: "Story `REL-FIX-070` (Draft). Medido em `ec99ebd`: as 25 formas (1) a (4) passam hoje no verificador; o conserto coube em 32 linhas de diff no protótipo sem `ts.skipOuterExpressions` (fora de `typescript.d.ts`); DOC-RF41-01 fecha por caso de teste, sem editar a story `REL-FIX-041`." Responsáveis, dependência, estimativa e critério ficam como estão; o critério ganha "mais as refatorações legítimas R-L1 a R-L10 seguem passando e a mensagem de falha diz onde ampliar".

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

## File List (prevista pelo `@sm`)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/erros-nos-componentes.test.ts` | `unwrap`, `realParameters`, `moduleSpec` com `require` como membro, escopo da função inteira, todo elemento `error` da fronteira do Next; testes `REL-FIX-070` AC1 a AC6; linha L9 |
| `docs/stories/REL-FIX-070.guardrail-dos-componentes-fecha-formas-da-iteracao-3-so-testes.md` | checkboxes, File List real, Dev Agent Record, Change Log |

Não tocam o diff: `web/src/**`, `web/package.json`, `supabase/`, E2E, `docs/plano-conclusao-2026-12.md`, `docs/STATUS.md`, `docs/qa/gates/`, `.aiox-core/`.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-09 | 0.1 | Rascunho (Draft) da story, com formas e mutantes medidos em `ec99ebd` | `@sm` (River) |
