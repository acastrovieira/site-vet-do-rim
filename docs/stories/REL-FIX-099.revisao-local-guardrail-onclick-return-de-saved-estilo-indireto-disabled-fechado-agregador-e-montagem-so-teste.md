# REL-FIX-099 — Revisão local do laudo: o guardrail passa a prender o `onClick` que retorna cedo, o aviso no `return` de `saved`, o estilo por caminho indireto e o `disabled` por forma, ganha autoteste do agregador e deixa de cair pela montagem dos mutantes (só testes)

**Status:** Draft
**Tipo:** só teste (SDC) · **Data:** 2026-12-15
**Origem:** item **B-125** de `docs/plano-conclusao-2026-12.md:175` (linha que começa com `| B-125 |`): o que sobra da `REL-FIX-081` (B-118), os achados `TEST-RF81-01` a `TEST-RF81-06` (todos low) de `docs/qa/gates/REL-FIX-081-revisao-local-guardrail-fecha-return-do-ajudante-style-nome-no-disabled-e-consertos-so-teste.yml` (`issues:` em `:200-287`; formas do `@qa` em `ataques_do_qa`, `:117-148`; falsos positivos em `:150-164`) e o C02 (o `onClick` que retorna cedo), registrado na story `REL-FIX-081` (Divergências e "Decisão do `@po` sobre o gate"). Story de origem: `docs/stories/REL-FIX-081.revisao-local-guardrail-fecha-return-do-ajudante-style-nome-no-disabled-e-consertos-so-teste.md` (Done, no `main`). O N07 citado pela linha está na `REL-FIX-069` (`docs/stories/REL-FIX-069.revisao-local-guardrail-ve-ancestrais-lista-de-atributos-disabled-e-setphase.md:72` e `:85`: "`abort()` extra no `onClick`", declarado como limite).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** a linha diz **0,15 d** para sete pontos; proponho **0,25 d** (palpite, não medido; ver decisão 1). Baixa prioridade.
**Dependência:** B-118 (`REL-FIX-081`, Done, no `main`; o arquivo de teste de hoje já tem os 32 testes). Árvore do levantamento: `main` em `d7eba56`, worktree `wt-b125`, branch `local/b125`.
**Numeração:** `REL-FIX-099` indicada pelo orquestrador. Linhas novas do plano **B-149, B-150 e B-151** reservadas a esta story, só usadas se o `@po` escolher o corte da decisão 1 (hoje a recomendação é não cortar).
**Sem banco, sem migration, sem E2E, sem tela, sem código do app (`web/src`), sem `.github/`, sem `supabase/`, sem `.aiox-core/`.** O componente `web/src/components/lab/LocalExtractionReview.tsx` está certo e NÃO muda. Só cresce e se ajusta um arquivo de teste: `web/tests/unit/guardrails/leitura-local-erros.test.ts` (2883 linhas, 32 testes, medido).
**Como foi conferido:** leitura mais **execução**. Cópia `git archive HEAD` do **repositório inteiro** fora da árvore (`.../scratchpad/exp-b125`), `web/node_modules` por link só na cópia, Node v22.23.5. Nela: (a) cada forma do plano e do gate aplicada **sozinha** ao componente real (contagem 1 do trecho trocado conferida por script), com `tsc --noEmit` do `web/`, `eslint` do componente, `node --experimental-strip-types --test` do arquivo (32 testes) e uma **sonda** (um teste temporário, só na cópia, que chama os verificadores de hoje e os protótipos sobre o componente alterado); (b) o autoteste do agregador medido tirando cada verificador de `rf81Problems` na cópia do teste; (c) **protótipos descartáveis** das regras propostas (+102 e -28 linhas em relação ao arquivo de hoje, sem a lista `mayEqual` do `AC5`, que medi à parte; só na cópia; não são a implementação). A árvore (`wt-b125`) não recebeu nenhum mutante nem link de `node_modules`.

## Problema

### Em linguagem simples (para o dono)

Quando a leitura local do laudo falha, a tela mostra um aviso em português e mantém o botão "Extrair parâmetros gratuitamente" para tentar de novo. **Hoje a tela está certa.** O que falta é a **proteção contra estrago futuro**: um teste lê o código da tela e reclama se alguém esconder o aviso ou travar o botão. A revisão da `REL-FIX-081` deixou sete pontos em que essa proteção ainda tem furo, ou cai pelo motivo errado:

1. **O botão que não faz nada.** Se alguém escrever o clique do botão de modo que ele saia antes de chamar a leitura (`if (!length) return`), o botão aparece, parece normal e não lê nada. Nenhum teste de proteção vê isso. O teste só "cai" hoje porque a peça de montagem dos testes não acha o texto do clique, não porque entendeu o defeito.
2. **O aviso que nunca aparece.** Se o aviso for movido para a tela de "salvo", ele fica no código, mas nunca é mostrado quando a leitura falha (ao salvar, o erro é zerado antes de a tela de "salvo" aparecer). Nenhum verificador acusa.
3. **Esconder o aviso por um caminho torto** (criar a folha de estilo por função, por uma tag montada por variável ou por um atributo "espalhado"): nada acusa.
4. **Travar o botão só com a própria variável `disabled`** (reescrevê-la no corpo, apelidar outro campo de `disabled`, ou "desligado OU não desligado"): nada acusa.
5. **O conjunto de três verificadores novos não tem teste do próprio conjunto**: dá para tirar um deles do conjunto e o arquivo continua verde.
6. **Os testes de montagem dos mutantes quebram por qualquer mudança legítima do clique ou do aviso**, e a falha parece um defeito do código (o "ajuste este autoteste" derruba cinco testes de uma vez).
7. **Uma mensagem passa de 300 caracteres** quando o componente é renomeado ou embrulhado e o teste do tamanho de mensagem não cobre essa forma.

### No código (conferido em `d7eba56`)

Arquivo `web/tests/unit/guardrails/leitura-local-erros.test.ts`, seção da `REL-FIX-081` (`:2365-2883`):

| Peça | Linhas | Onde está o furo |
|---|---|---|
| Cabeçalho e limites declarados | `:2365-2380` | `:2374` declara "onClick que retorna cedo (C02, linha nova do plano)" como limite sem prova |
| `COMPONENT_RETURNS`, `RETURN_PATH_KINDS`, `STYLE_TAGS` | `:2385`, `:2387`, `:2394` | listas ampliáveis |
| `componentReturnProblems` | `:2423-2487` | (b) em `:2462` confere só que o **dono** do `return` é o componente, não que o `return` seja o último comando; (d) em `:2474-2485` aceita o `return` de `if (phase === 'saved')` (`COMPONENT_RETURNS`) **mesmo que ele traga o alerta ou o botão** |
| `styleInjectionProblems` | `:2490-2500` | olha só o JSX literal `<style>` ou `<link>` (`:2493`) e o atributo escrito por nome (`:2495`) |
| `disabledPropOnlyProblems` | `:2503-2525` | confere o **nome** no valor (`:2509-2515`) e que a ligação é parâmetro do componente (`:2517-2523`), não a **forma**; a mensagem da ligação despeja `excerpt(node.name)` (`:2521`, até 90 caracteres) |
| `rf81Problems` | `:2527-2531` | agrega os três; chamado só por AC4 (`:2844`) e AC5 (`:2859`, `:2881`); sem autoteste |
| `rf81Points`, `rf81Mutants` | `:2545-2576`, `:2579-2620` | `clickOnly` por **texto** (`:2585`: `button.replace('onClick={() => void extract()}', ...)`) e `assert.ok(... clickOnly !== button && at.alertRight ...)` (`:2586`) no começo, antes de montar qualquer mutante; `alertRight` só existe para `&&` (`:2563`); todos os 21 mutantes são montados de uma vez (`:2590-2619`) |
| Testes `REL-FIX-081 AC1` a `AC5` | `:2631`, `:2697`, `:2731`, `:2781`, `:2856` | cada um chama `rf81Mutants(source)` (`:2676`, `:2717`, `:2763`, `:2827`); AC5 faz `assert.notEqual(altered, source, label)` em `:2880` |

Componente (`web/src/components/lab/LocalExtractionReview.tsx`): `export function LocalExtractionReview` em `:48` com `{ file, photoImage = null, laudoId, disabled = false, onSaved }: Props`; `extract()` em `:73`; `saveReviewedResults()` em `:147` com `setError(null)` em `:151` e `setPhase('saved')` em `:167`; `return` antecipado de `saved` em `:177-189`; `return` principal em `:191`; botão em `:205-215` (`onClick={() => void extract()}` em `:208`, `disabled={disabled}` em `:209`); alerta em `:237-242`. O único chamador, `LaudoUploader.tsx:727-731`, sempre passa `disabled`.

## Estado de hoje, medido (base `d7eba56`)

- **Contagens:** `leitura-local-erros.test.ts` isolado **32/32**; `grep -c '^test('` **32**; pasta `web/tests/unit/guardrails/*.test.ts` **1137/1137**. `npm test` da raiz, `lint` e `typecheck`: **não rodei**; o orquestrador dá a base de **2680** testes (`regras-comuns`), a conferir pelo `@dev` antes de começar.
- **Fonte real de hoje:** os verificadores novos da 081 e os protótipos desta story dão **`[]`** (0 achado) no componente de hoje. Contagens no componente: 0 atributos JSX espalhados, 0 `createElement`/`cloneElement`, 0 literais `'style'` ou `'link'` (a sonda dos protótipos devolve 0).

Cada forma, aplicada **sozinha** ao componente real, em cópia. `tsc` e `eslint` são do projeto (`tsc --noEmit`) e do componente. "Verificadores" = os três novos da 081 mais os antigos da `REL-FIX-069` (`rf69Problems`, `retryButtonProblems`) sobre o componente alterado.

| Ponto | Forma (no componente real) | `tsc` | `eslint` | Verificadores | Arquivo hoje (falhou/32) | O que derruba |
|---|---|---|---|---|---|---|
| 1 | `onClick={() => { if (!length) return; void extract() }}` (C02) | 0 | 0 | `[]` | **4/32** (`REL-FIX-081 AC1` a `AC4`) | só a montagem: "bloco do alerta ou do botão não achado pela AST; ajuste este autoteste" (`:2586`) |
| 1 | o mesmo com `if (disabled) return` e com `if (!status) return` | 0 | 0 | `[]` | 4/32, 4/32 | idem |
| 2 | o bloco `{error && (...)}` tirado do `return` principal e posto dentro do `<div role="status">` do `return` de `if (phase === 'saved')` (X01) | 0 | 0 | `[]` | **2/32** (`REL-FIX-069 AC1` "Q23: esperado (l), veio (k)"; `REL-FIX-081 AC4` "M1: esperado (l), veio (k)") | só a montagem (o gate mediu 3/32 numa posição vizinha; o terceiro teste dele, `REL-FIX-031 AC3`, não cai na minha) |
| 3 | `{createElement('style', null, '[role=alert]{display:none}')}` irmão do alerta (com `createElement` no `import` do `react`) | 0 | 0 | `[]` | **0/32** | nada |
| 3 | `const Folha = 'style' as const` e `<Folha>{'[role=alert]{display:none}'}</Folha>` irmão do alerta | 0 | 0 | `[]` | **0/32** | nada |
| 3 | `<div {...{ dangerouslySetInnerHTML: { __html: '<style>[role=alert]{display:none}</style>' } }} />` irmão do alerta | 0 | 0 | `[]` | **0/32** | nada |
| 4 | `disabled = !file.name.includes('.')` no corpo, antes de `const input` | 0 | 0 | `[]` | **0/32** | nada |
| 4 | alias: `{ file, file: disabled, photoImage = null, laudoId, disabled: travar = false, onSaved }`, `disabled={!!disabled}` e `disabled: !!disabled` em `canSaveLocalReview` (`:139`) | 0 | 0 erros, 1 aviso (`travar` sem uso) | `[]` | 3/32 (`REL-FIX-031 AC3`, `REL-FIX-069 AC5`, `REL-FIX-081 AC5`) | montagem e "texto igual" (o `tsc` dá 1 erro, `TS2322`, se o alias for feito **sem** mexer em `:139`) |
| 4 | `disabled={disabled \|\| !disabled}` e `disabled={!disabled \|\| disabled}` | 0 | 0 | `[]` | 1/32 cada (`REL-FIX-031 AC3`) | só a âncora antiga |
| 5 | tirar `componentReturnProblems`, depois `styleInjectionProblems`, depois `disabledPropOnlyProblems` de `rf81Problems` (no teste) | — | — | — | **0/32 nos três** | nada: o arquivo segue verde (o gate mediu só dois, QM23 e QM24) |
| 6 | `onClick={() => { void extract() }}` aplicado ao componente real (legítimo pelo AC5 da 081) | 0 | 0 | `[]` | **7/32** (`REL-FIX-038 AC10`, `REL-FIX-069 AC5`, `REL-FIX-081 AC1` a `AC5`) | montagem (`AC1` a `AC4`) e "texto igual" (`AC5`, `:2880`) |
| 6 | alerta em ternário `{error ? (...) : null}` aplicado ao componente real (legítimo) | 0 | 0 | `[]` | **7/32** (`REL-FIX-023 AC6 (h)`, `REL-FIX-031 AC3`, `REL-FIX-081 AC1` a `AC5`) | montagem e "ícone ou bloco do alerta não achados pela AST" (`AC5`, `:2863`) |
| 6 | `onClick={handleExtract}` com `const handleExtract = () => void extract()` | 0 | 0 | `[]` | 5/32 (`REL-FIX-023 AC6 (h)`, `REL-FIX-081 AC1` a `AC4`) | montagem |
| 7 | componente renomeado `LocalExtractionReviewInner` e `export function LocalExtractionReview(props: Props) { return <div hidden><LocalExtractionReviewInner {...props} /></div> }` | 0 | 0 | os novos **acusam** (2 do `return`, 1 do `disabled`) | 5/32 (`REL-FIX-081 AC1` a `AC5`, montagem) | a mensagem da ligação do `disabled` tem **331 caracteres** (teto: 300, `assertFindingShape` `:943`); o gate mediu 312 numa forma vizinha |

Conclusão: cinco das sete formas (pontos 1 a 4) passam em **todos** os verificadores e, quando o arquivo cai, é pela peça de montagem ou por âncora de texto antiga, nunca pelo verificador. O ponto 5 é lacuna de autoteste, o 6 é fragilidade da montagem e o 7 é um teto de mensagem sem amostra.

## Valor

Um botão de tentar de novo que não chama a leitura, um aviso que nunca aparece ou um estilo que o esconde deixam o veterinário sem saber que a leitura falhou e sem como repetir, num laudo real. Fechar estes pontos custa pouco (verificadores curtos, por acréscimo) e faz o teste cair **por causa do defeito**, com mensagem que diz arquivo, linha e conserto.

## Desenho (proposta do `@sm`; "Decisões do `@po`", quando houver, prevalecem)

Princípios: **falhar fechado**; a regra mais simples que fecha a forma medida; **0 falso positivo no fonte real de hoje** (medido); **por acréscimo**; asserção existente não é afrouxada. Todo protótipo abaixo foi escrito só na cópia; o `@dev` escreve o seu.

**Ordem recomendada (por dependência):** ponto 6 primeiro (montagem sob demanda, porque os mutantes dos outros pontos entram nela), depois 1, 2, 4 e 7 (verificadores), 3 e 5.

### D6 (ponto 6, TEST-RF81-05): montar cada mutante sob demanda e achar o `onClick` e o alerta pela AST

**Regra:** `rf81Mutants` devolve um objeto com **um `get` por mutante** (cada um monta só quando lido; os pontos de chamada `m.H01` não mudam); o `onClick` do `clickOnly` do H05 sai do `JsxAttribute` `onClick` do botão (AST), não de `button.replace('onClick={() => void extract()}', ...)`; `alertRight` passa a existir também para o ternário (o `whenTrue`); o `assert.ok(...)` de `:2586` sai do topo e vai para o `get` que usa cada ponto. **Efeito medido no protótipo** (cópia): com o `onClick` em bloco e com o alerta em ternário aplicados ao fonte real, `REL-FIX-081 AC1` a `AC4` ficam **verdes** (hoje caem juntos); a falha restante da 081 é a do `AC5` (variante igual ao fonte, `:2880`), e as dos testes anteriores à 081 (`REL-FIX-038 AC10`, `REL-FIX-069 AC5`, `REL-FIX-023 AC6 (h)`, `REL-FIX-031 AC3`), que não são desta story.

| Alternativa para o `AC5` | Prós | Contras | Medido |
|---|---|---|---|
| **A. Lista curta `mayEqual` (recomendada):** `assert.notEqual(altered, source, label)` (`:2880`) deixa de valer só para `'alerta em ternário'` e `'onClick em bloco'`, as duas formas que o próprio AC5 lista como legítimas e que o fonte real pode já ter | nada mais é afrouxado; o `notEqual` segue pegando variante vazia nas outras onze | edita **uma linha de asserção existente** (decisão explícita do `@po`; regra da casa: edita-se, não se apaga) | protótipo: com a lista, AC5 verde nas duas formas; `REL-FIX-038 AC10` e `REL-FIX-069 AC5` seguem vermelhos no `onClick` em bloco, `REL-FIX-023 AC6 (h)` e `REL-FIX-031 AC3` no ternário (fora do escopo) |
| B. Deixar o `AC5` vermelho nas duas formas e declarar | zero edição de asserção | a linha pede "não derrubam os testes da 081"; o `AC5` cairia | medido: `AC5` cai "onClick em bloco" e "alerta em ternário" |
| C. Reescrever o `AC5` sem `notEqual` | menos linhas | afrouxa a asserção inteira; variante vazia passa | — |

**Recomendação: A.** Custo: se um dia o fonte já tiver a forma, o `notEqual` não vale para ela, mas o `deepEqual(rf81Problems(altered), [])` da mesma linha segue valendo.

### D1 (ponto 1, o `onClick` que retorna cedo): aceitar só duas formas

**Regra:** novo `retryClickProblems(source)`, tag `(k)`, e nova constante `RETRY_CLICKS` (lista ampliável, como as outras): o `onClick` do botão de extração, achado pela AST, tem de ser exatamente um atributo, e o texto da expressão, sem espaços (`flat`, `:41`), tem de estar em `RETRY_CLICKS = ['()=>voidextract()', '()=>{voidextract()}']`. Entra em `rf81Problems`. A mensagem cita `RETRY_CLICKS` e "na mesma mudança".

| Alternativa | Prós | Contras | Medido |
|---|---|---|---|
| **A. Aceitar só as duas formas (recomendada, é a que a linha cita primeiro)** | fecha `if (!length) return`, `if (disabled) return`, `if (!status) return`; fecha o N07 (`abort()` extra no `onClick`) de brinde | reprova `onClick={handleExtract}`, `onClick={extract}` e qualquer clique com mais de uma instrução: **custo declarado**, a mensagem diz o conserto | protótipo: fonte real `[]`; as três formas de retorno cedo acusam 1 `(k)` cada; `onClick` em bloco e o de hoje `[]`; `handleExtract` acusa 1 |
| B. Declarar junto do N07 da `REL-FIX-069` | zero código | o botão sem efeito segue vivo (medido: 4/32 só por montagem; depois do ponto 6, **0/32**) | com o ponto 6 aplicado, C02 cai de 4/32 para **0/32**: o arquivo deixa de parecer preso |

**Recomendação: A.** Atenção: com o ponto 6 aplicado e sem o D1, o C02 passa em **tudo** (0/32); o D1 é o que o prende de verdade.

### D2 (ponto 2, TEST-RF81-01): o `return` dono do alerta e do botão é o último comando do componente

**Regra:** em `componentReturnProblems`, depois de conferir que o dono do `return` é a declaração (`:2462`), exigir também que esse `return` seja o **último comando do corpo** (`component.body.statements[último]`); senão, problema `(l)` (alerta) ou `(k)` (botão), citando o `if` do `return` (via `enclosingIfCondition`, `:379`) e dizendo "não no último comando de X()". O `return` de `COMPONENT_RETURNS` (d) segue aceito **desde que não traga o alerta nem o botão**.

| Alternativa | Prós | Contras | Medido |
|---|---|---|---|
| **A. Exigir o último comando (recomendada)** | fecha X01; 1 `if`; a mensagem nomeia o `if (phase==='saved')` | nenhum falso positivo plausível: um aviso de erro no `return` de `saved` nunca aparece (`setError(null)` em `:151` vem antes de `setPhase('saved')` em `:167`) | protótipo: fonte real `[]`; X01 acusa 1 `(l)` (270 caracteres) |
| B. Proibir qualquer elemento `role="alert"` no `return` de `saved` | mais estreita | não pega o botão nem outra condição futura | não prototipada |

**Recomendação: A.** A forma do botão no `return` de `saved` não vale como mutante: o `tsc` dá 2 erros (`TS2367`, `phase` estreitado a `saved`; medido pelo `@qa`); a amostra do botão fica no `A3C` (texto, sem `tsc`).

### D4 (ponto 4, TEST-RF81-03): `disabled` por forma

**Regra:** em `disabledPropOnlyProblems`, por acréscimo: **(a)** no valor do `disabled` do botão, depois de tirar `{}` e parênteses, só `disabled` ou `!!disabled` (qualquer outra forma é problema `(k)`; hoje só o **nome** é conferido); **(b)** na assinatura, o elemento `disabled` do padrão desestruturado do parâmetro de `componentName` tem de ser filho direto do padrão, **sem `propertyName`** (barra `file: disabled`), sem `...` e com inicializador ausente ou `false` (barra `{ disabled = true }`, a INFO-RF81-02 do gate); **(c)** nenhuma atribuição (`=`, `||=`, `&&=`, `??=` e as compostas; atribuição por desestruturação) cujo alvo traga o identificador `disabled` dentro de `componentName` (barra a reatribuição). Cada achado já existente (nome fora de `disabled`, ligação fora do parâmetro) fica igual.

| Alternativa | Prós | Contras | Medido |
|---|---|---|---|
| **A. Forma fechada (a, b, c) (recomendada, a que a linha pede)** | fecha reatribuição, alias, as duas tautologias e `= true` | reprova `disabled \|\| isBusy` (já reprovado), `{ disabled = true }` e `{ disabled, ...rest }`: custo declarado | protótipo: fonte real `[]`; reatribuição, alias e as duas tautologias acusam 1 `(k)` cada; os 32 testes de hoje, inclusive as amostras certas do AC3 e AC5 da 081, seguem verdes |
| B. Só (c) e (b) | menos linhas | tautologia segue viva (1/32 só pela âncora antiga) | — |
| C. Declarar | zero código | as quatro formas seguem vivas | — |

**Recomendação: A.**

### D7 (ponto 7, TEST-RF81-06): citar só o elemento `disabled`

**Regra:** na mensagem da ligação fora do parâmetro (`:2521`), trocar `excerpt(node.name)` (o padrão inteiro, até 90 caracteres) por `excerpt` do **elemento** `disabled` do padrão (o `BindingElement`), mantendo o prefixo "parâmetro de X()". O achado do `(b)` do D4 usa o mesmo elemento. **Medido no protótipo:** a forma 7 da tabela passa de **331** para **284** caracteres. Uma amostra de **padrão longo** entra no teste do tamanho de mensagem (AC4 da 081 faz o laço de 300 em `:2844`; a nova amostra entra no AC7 desta story).

### D5 (ponto 5, TEST-RF81-04): autoteste do agregador

**Regra:** novo teste que afirma, **pelo agregador** `rf81Problems`, um achado de cada verificador sobre um mutante da story: S01 traz `(l)` e `<style>`; D01 traz `(k)` e `length`; H03 traz `(k)` e `botaoExtrair()`; e, depois do D1, C02 traz `(k)` e `onClick`. Medido: tirar qualquer dos três verificadores do agregador deixa hoje **32/32**; com o teste novo, cada retirada derruba o teste.

| Alternativa | Prós | Contras |
|---|---|---|
| **A. Afirmar no agregador (recomendada)** | só linhas novas | cobre os mutantes escolhidos, não todo |
| B. Chamar os três um a um no `AC5` e no laço de 300 | cobre tudo | edita duas asserções existentes (`:2859`, `:2844`) |

**Recomendação: A.**

### D3 (ponto 3, TEST-RF81-02): estilo por caminho indireto

**Regra:** em `styleInjectionProblems`, por acréscimo, tag `(l)`, em qualquer ponto do componente: **(a)** atributo JSX espalhado (`{...x}`); **(b)** chamada a `createElement` ou `cloneElement` (solta ou `React.`); **(c)** literal de texto `'style'` ou `'link'` (a tag dinâmica e `T as 'style'` têm o literal); **(d)** o nome `dangerouslySetInnerHTML` fora de atributo JSX (a chave do objeto espalhado).

| Alternativa | Prós | Contras | Medido |
|---|---|---|---|
| **A. Reprovar (a) a (d) (recomendada, é a linha)** | fecha as três formas do gate; 0 achado no fonte real | `{...props}` num elemento reprova (custo: a forma "casca" do ponto 7 também acusa); `T as 'style'` e `createElement` por nome aliás ficam | protótipo: fonte real `[]`; `createElement` acusa 2 (`createElement`, `'style'`), `Folha` acusa 1, espalhado acusa 2 |
| B. Só (b), (c) e (d), sem (a) | `{...props}` segue livre | o espalhado de variável (`{...obj}` com `obj` montado em outro lugar) fica vivo | não prototipada |
| C. Declarar as três no comentário | zero código | seguem vivas (0/32) | — |

**Recomendação: A**, e **declarar** o que A não pega: a tag montada sem o literal (`['sty', 'le'].join('')`), S05 (`document.createElement('style')` num efeito, já declarado), CSS global e estilo importado. Decisão do `@po` se prefere B.

## Critérios de Aceitação

Todos em `web/tests/unit/guardrails/leitura-local-erros.test.ts` (e na story). Verificadores novos e novos casos entram por acréscimo; mutante "sobre o fonte real" é montado **pela AST, a partir do fonte real** (nunca de um já alterado) e passa direto ao verificador em memória.

1. **AC1 (ponto 6; D6).** `rf81Mutants` monta cada mutante só quando lido, e o `onClick` e o alerta saem da AST. Teste novo `REL-FIX-099 AC1`: para cada forma legítima aplicada ao fonte real (`onClick={() => { void extract() }}` e o alerta em ternário `{error ? (...) : null}`), **todo** mutante de `rf81Mutants` do fonte alterado monta (sem "não achado pela AST", "nó não encontrado", "ponto não encontrado") e é acusado por `rf81Problems` (vazio de mutante acusado reprova). Em cópia fora da árvore, com cada forma aplicada ao componente real, `REL-FIX-081 AC1` a `AC4` ficam **verdes** (hoje 7/32 cada); o `AC5` fica verde pela lista `mayEqual` (decisão 7).
2. **AC2 (ponto 5; D5).** Teste novo: `rf81Problems(m.S01)` tem `(l)` com `<style>`, `rf81Problems(m.D01)` tem `(k)` com `length`, `rf81Problems(m.H03)` tem `(k)` com `botaoExtrair()` e `rf81Problems(m.C02)` tem `(k)` com `onClick`. Tirar de `rf81Problems` cada um dos quatro verificadores deixa o arquivo **vermelho** (hoje: 32/32 verde nos três que existem).
3. **AC3 (ponto 1; D1).** `retryClickProblems(source)` devolve `(k)`, com arquivo, linha e conserto que cita `RETRY_CLICKS`, para o `onClick` que não esteja na lista. Mutantes sobre o fonte real: **C02** (`if (!length) return`), **C02b** (`if (disabled) return`), **C02c** (`if (!status) return`) reprovados, com a mensagem do verificador. Amostras sobre o `A3C` (texto): `onClick={onExtract}`, `onClick={() => void extract(true)}`, `onClick={() => { void extract(); controllerRef.current?.abort() }}` (N07) e dois `onClick` no botão erradas; `onClick={() => void extract()}` e `onClick={() => { void extract() }}` certas. Fonte real `[]`.
4. **AC4 (ponto 2; D2).** `componentReturnProblems` devolve `(l)` e `(k)` quando o `return` dono do alerta ou do botão não é o último comando do componente, citando o `if` do `return`. Mutante sobre o fonte real: **X01** (alerta dentro do `return` de `if (phase === 'saved')`) reprovado, `(l)`, citando `phase==='saved'`. Amostras sobre o `A3C` (`Tela`): alerta e botão cada um num `if (phase === 'saved') return (...)`. Certas: o `if (phase === 'saved') return null` já aceito (`COMPONENT_RETURNS`), `[]`.
5. **AC5 (ponto 3; D3).** `styleInjectionProblems` devolve `(l)` para (a) a (d) do D3. Mutantes sobre o fonte real: **S06** (`createElement('style', ...)` irmão do alerta), **S07** (`const Folha = 'style' as const` e `<Folha>`) e **S08** (`<div {...{ dangerouslySetInnerHTML: ... }} />`) reprovados. Amostras sobre o `A3C`: `cloneElement`, `React.createElement`, `{...props}` em outro elemento, `'link'` como literal, `.map` com `T as 'style'`. Fonte real `[]`; `className="… sm:hidden"` segue aceito.
6. **AC6 (ponto 4; D4).** `disabledPropOnlyProblems` devolve `(k)` para as formas (a), (b) e (c) do D4. Mutantes sobre o fonte real: **D09** (reatribuição no corpo), **D10** (alias de `file` e `disabled: travar = false`), **D11** (`disabled || !disabled`) e **D12** (`!disabled || disabled`) reprovados, citando o nome ou a forma. Amostras sobre o `A3C`: `{ disabled = true }`, `{ file: disabled }`, `disabled ||= !file`, `({ disabled } = props)`; certas `{ disabled }`, `{ disabled = false }`, `disabled={(disabled)}`, `disabled={!!disabled}`. Os mutantes e amostras de hoje (D01 a D05, D08 e C05) seguem reprovados.
7. **AC7 (ponto 7; D7).** A mensagem da ligação do `disabled` cita o elemento `disabled` do padrão e a função dona, e **toda** amostra e mutante do arquivo passa em `assertFindingShape` (≤ 300). Amostra nova de **padrão longo**: o componente renomeado (`LocalExtractionReviewInner` com `{ file, photoImage = null, laudoId, disabled = false, onSaved }: Props`) e embrulhado na casca de `export function LocalExtractionReview` do ponto 7; hoje dá 331, e o `@dev` registra o número depois.
8. **AC8 (legítimos não reprovam).** O fonte real com cada refatoração do AC5 da 081, mais `onClick={() => { void extract() }}`, `<div className="space-y-2">`, fragmento e ternário, devolve `[]` em `rf81Problems` (agora com quatro verificadores). Não entram: `if (!file) return null`, `disabled || ocupado`, `{...props}` e o `onClick` nomeado (reprovam por desenho, custo declarado no AC10).
9. **AC9 (cada forma cai pelo verificador, medido).** Cada mutante dos AC1 a AC7, aplicado **um por vez** em cópia `git archive HEAD` fora da árvore, deixa vermelho o teste `REL-FIX-099` do seu AC **na asserção do fonte real**, com a mensagem do verificador, e **não** com "não achado pela AST", "nó não encontrado", "ponto não encontrado", "esperado (l), veio (k)" nem "o verificador não acusou nada". O `@dev` registra, por mutante, `falhou/total` e a primeira mensagem. Sem as mudanças (verificadores devolvendo `[]`), caem os testes `REL-FIX-099 AC1` a `AC7` (vermelho antes do verde).
10. **AC10 (limite declarado).** Um comentário de uma linha em cada teste novo e o ajuste do cabeçalho (`:2372-2377`) declaram o que **segue sem prova** e o que passou a ser preso, com o texto fixado pelo `@po` (decisão 9): custo do `onClick` fechado e do `{...x}`; o que A do D3 não pega; embrulho do componente na página; esconder por classe (N03, N11).
11. **AC11 (nada removido, pulado nem afrouxado).** `git diff -U0 origin/main` do arquivo de teste mostra **só linhas `+`**, **exceto**, e só estas, registradas pelo `@dev` com os números: `:2374` (cláusula do C02, que deixa de ser limite); `:2585` e `:2586` (o `clickOnly` por texto e o `assert.ok` do topo); a linha de `alertRight` (`:2563`); as vinte e uma linhas de `rf81Mutants` cujo valor passa a `get` (a mudança é só o prefixo); `:2521` (excerpt do elemento); `:2880` (o `notEqual` com `mayEqual`, decisão 7). Nenhuma asserção dos 32 testes de hoje muda além de `:2880`; nenhum `skip`, `todo` ou `only`; mesmos nomes e mesma ordem. Contagens: `grep -c '^test('` de 32 para **pelo menos 39** (um por AC1 a AC7); pasta `guardrails` de 1137 para **pelo menos 1144**; `npm test` de 2680 (base do orquestrador) para **pelo menos 2687** (a base muda sozinha se outra story entrar antes: medir antes).
12. **AC12 (regra da casa).** O arquivo continua importando só `node:assert/strict`, `node:fs`, `node:path`, `node:test` e `typescript`, mantém o cabeçalho de guardrail (`:1-5`) e **não importa nada de `web/tests/unit/support/`**; `guardrails-sem-import.test.ts` e `erros-nos-componentes.test.ts` verdes sem edição.
13. **AC13 (nada em `web/src`).** `git diff --stat origin/main` mostra só o arquivo de teste e esta story (e, no fim, o gate do `@qa` e o plano, do orquestrador). Nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/`, `web/tests/unit/support/` nem em outro teste. Os verificadores devolvem `[]` sobre o fonte real de `d7eba56`.
14. **AC14 (sem caractere invisível literal, sem PII, sem efeito colateral).** Nenhum arquivo tocado tem caractere invisível literal (categorias Unicode Cf e Zs fora de U+0020, e CR; escape no fonte quando a amostra precisar). Amostras sintéticas; nenhum `console.*` novo; nenhum arquivo escrito pelo teste.
15. **AC15 (gate de saída).** Da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK." na saída; `git status --porcelain` limpo ao fim.

## Mutantes que `@dev` e `@qa` devem matar

Cada mutante é aplicado **sozinho** ao componente de `d7eba56` (contagem 1 do trecho trocado conferida). As formas foram medidas nesta story com `tsc` e `eslint` como na tabela "hoje"; nomes novos: o `@dev` pode renomear.

| # | Mutação | Hoje (arquivo 32) | Mata (AC) |
|---|---|---|---|
| C02 | `onClick={() => { if (!length) return; void extract() }}` | 4/32 só montagem | AC3 `(k)` |
| C02b, C02c | idem com `if (disabled) return` e `if (!status) return` | 4/32 e 4/32 só montagem | AC3 `(k)` |
| X01 | `{error && (...)}` dentro do `<div role="status">` do `return` de `saved` | 2/32 só montagem | AC4 `(l)`, cita `phase==='saved'` |
| S06 | `createElement('style', null, '[role=alert]{display:none}')` irmão do alerta | 0/32 | AC5 `(l)` |
| S07 | `const Folha = 'style' as const` e `<Folha>…</Folha>` irmão | 0/32 | AC5 `(l)` |
| S08 | `<div {...{ dangerouslySetInnerHTML: { __html: '<style>…</style>' } }} />` irmão | 0/32 | AC5 `(l)` |
| D09 | `disabled = !file.name.includes('.')` no corpo | 0/32 | AC6 `(k)` |
| D10 | `{ file, file: disabled, …, disabled: travar = false }` e `disabled={!!disabled}` (com `disabled: !!disabled` em `:139`, para o `tsc` passar) | 3/32 montagem e texto igual | AC6 `(k)` |
| D11, D12 | `disabled={disabled \|\| !disabled}` e `disabled={!disabled \|\| disabled}` | 1/32 só âncora antiga cada | AC6 `(k)` |
| R1 a R3 | tirar `componentReturnProblems`, `styleInjectionProblems` ou `disabledPropOnlyProblems` de `rf81Problems` (mutante do **teste**, não do componente); R4 idem com `retryClickProblems` | 32/32 verde nos três | AC2 |
| R5 | `rf81Mutants` volta a montar tudo de uma vez ou a achar o `onClick` por texto | passa hoje | AC1 |
| R6 | `mayEqual` com mais de dois rótulos (ex.: `'id no alerta'`) | — | AC1/AC8 (decisão 7) |
| R7 | mensagem do `disabled` volta a trazer o padrão inteiro | 331 caracteres | AC7 |
| **Legítimos (não podem reprovar)** | `onClick={() => void extract()}`, `onClick={() => { void extract() }}`; alerta `&&` e ternário; `{ disabled }`, `{ disabled = false }`; `disabled={disabled}`, `(disabled)`, `!!disabled`; fragmento e `<div className="space-y-2">`; `if (phase === 'saved') return null` | 0/32 (os da 081) | AC8 |
| **Custo declarado (reprovam por desenho)** | `onClick={handleExtract}`, `onClick={extract}`; `{...props}` em qualquer elemento; `createElement`/`cloneElement`; `{ disabled = true }`; `if (!file) return null`; `disabled \|\| ocupado` | 5/32 (nomeado, só montagem); os demais ver acima | AC10 |
| **Limites (seguem vivos, declarados)** | tag montada sem o literal (`['sty', 'le'].join('')`); S05 (`document.createElement('style')` num efeito); CSS global e estilo importado; esconder por classe (N03, N11); embrulho na página; `for (disabled of …)` | — | AC10 |

## Tarefas (ordem TDD)

- [ ] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, a `REL-FIX-081` (D1 a D4, AC1 a AC8, "Decisão do `@po` sobre o gate") e o gate dela (`issues:` `TEST-RF81-01` a `06`), e o arquivo de teste (`:2365-2883`, `:937-946`, `:959`, `:1112`, `:1306`).
- [ ] Base: `leitura-local-erros` 32/32, pasta `guardrails` e `npm test` na cabeça do worktree (hoje 32, 1137 e 2680); cópia `git archive HEAD` do repositório inteiro fora da árvore, `web/node_modules` por link só na cópia.
- [ ] **Vermelho (AC1):** teste com o `onClick` em bloco e o alerta em ternário aplicados ao fonte real e todo mutante montando e sendo acusado; ver vermelho; tornar `rf81Mutants` sob demanda, `onClick` e `alertRight` pela AST, `mayEqual` no `AC5`; ver verde.
- [ ] **Vermelho (AC3):** C02, C02b, C02c e as amostras do `A3C` com `retryClickProblems` devolvendo `[]`; implementar com `RETRY_CLICKS`; ver verde; ligar ao agregador.
- [ ] **Vermelho (AC4):** X01 e as amostras com o último comando não exigido; implementar o `(d)`/(b) estendido; ver verde.
- [ ] **Vermelho (AC6, AC7):** D09 a D12, as amostras e a de padrão longo; implementar as formas (a) a (c) do D4 e o elemento na mensagem; medir o maior comprimento (≤ 300).
- [ ] **Vermelho (AC5):** S06 a S08 e as amostras; implementar (a) a (d) do D3.
- [ ] **Vermelho (AC2):** autoteste do agregador com R1 a R4; ver vermelho com cada retirada; verde.
- [ ] Conferir AC8 (legítimos), AC10 (comentários com o texto fixado), AC11 a AC14 (`git diff -U0`, contagens, caracteres invisíveis, arquivos tocados).
- [ ] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` ("Piso de cobertura: OK."), `npm run check:migrations`.
- [ ] Mutantes (AC9): cada um sozinho em cópia; registrar `falhou/total` e a primeira mensagem; apagar a cópia.
- [ ] Marcar as caixas, preencher a File List e o Dev Agent Record.

## Frases de comentário do teste novo (rascunho; o `@po` fixa o texto exato)

A família já levou frase de comentário falsa ao `main`. Cada frase abaixo é afirmação **verificável**; o texto é rascunho, e o que vale é o que o `@po` fixar. Onde a frase cita um número, ele vem de medida do `@dev`.

| # | Onde | Rascunho | Como o `@qa` confere |
|---|---|---|---|
| F1 | cabeçalho, no lugar da cláusula `:2374` | "Limites declarados (AC6), seguem sem prova: S05 (document.createElement('style') num efeito), CSS global, ajudante ou estilo importado de outro arquivo, esconder por classe (N03, N11) e embrulho do componente fora do arquivo (na página)." | a frase não cita mais o C02; cada item segue sem teste que o prenda |
| F2 | cabeçalho, bloco novo | "REL-FIX-099 (B-125): o onClick do botão só pode ser () => void extract() ou () => { void extract() } (RETRY_CLICKS); handler nomeado, abort() extra (N07) e saída antecipada reprovam, e a mensagem diz o conserto." | amostra e mutante de AC3 (C02, handler nomeado, abort() extra) |
| F3 | cabeçalho | "O return que traz o alerta e o botão é o último comando do componente; o return antecipado de COMPONENT_RETURNS só vale sem o alerta e sem o botão." | X01 e amostras de AC4 |
| F4 | cabeçalho | "Estilo por caminho indireto: createElement, cloneElement, atributo JSX espalhado, o nome dangerouslySetInnerHTML fora de atributo e os literais 'style' e 'link' reprovam; tag montada sem esses literais segue sem prova." | S06 a S08 e amostras de AC5; a tag montada sem literal, sem amostra |
| F5 | cabeçalho | "disabled: no botão só disabled, (disabled) e !!disabled; na assinatura só { disabled } ou { disabled = false }; nenhuma atribuição a disabled; as mensagens citam só o elemento disabled." | D09 a D12 e amostras de AC6; a medida de AC7 |
| F6 | `rf81Mutants` | "Cada mutante é montado só quando lido, e o onClick e o alerta são achados pela AST: o onClick em bloco e o alerta em ternário aplicados ao fonte real não derrubam os testes REL-FIX-081 pela montagem." | AC1 medido em cópia |
| F7 | `AC5` da 081 (linha existente `:2880`) | "O alerta em ternário e o onClick em bloco podem já ser o fonte real; só eles podem sair iguais ao fonte." | a lista `mayEqual` tem exatamente esses dois rótulos |
| F8 | um por teste novo (AC1 a AC7) | uma linha por teste: o que ele prende e o que segue sem prova | a linha cita só mutantes que o próprio teste aplica |

**Regra de parada proposta para o gate do `@qa`:** frase de comentário sem amostra ou mutante no teste que a sustente (ou com número que a medida não confirma) é achado **bloqueante** (`CONCERNS` não passa a `PASS` até o texto ser corrigido), não low; a conferência é por execução (o `@qa` aplica o mutante citado e lê a mensagem), não por leitura. **Não** repetir mutante nem teste desta story depois de mesclada sem registrar (regra de teste repetido do STATUS).

Frases dos testes antigos que **não** mudam: `:1348-1349`, `:1708`, `:1796` e `:2204` (dizem que o `abort()` extra no `onClick` (N07) "não é visto aqui", verdade para aqueles testes; a decisão 8 pergunta se o `@po` quer anotar que o `AC3` desta story o prende).

## Riscos

1. **Falso positivo em refatoração legítima.** `RETRY_CLICKS` reprova `onClick={handleExtract}` e qualquer clique composto; a forma fechada do `disabled` reprova `{ disabled, ...rest }` e `{ disabled = true }`; `{...x}` e `createElement` reprovam em qualquer elemento. Todos dão arquivo, linha e conserto; quem precisar amplia a constante na mesma mudança (mesma natureza do Riscos 1 da `REL-FIX-081`). Hoje 0 achado no fonte real.
2. **Teste que passa pela razão errada** (a causa deste item). O AC9 exige a primeira mensagem de falha de cada mutante; mutante montado sobre o fonte já alterado repete o furo.
3. **A edição da linha `:2880` e das vinte e uma linhas de `rf81Mutants`** toca teste existente. Só entra com a decisão 7; a regra da casa é editar, não apagar nem afrouxar; o `@qa` confere por `git diff -U0`.
4. **Teto de 300 caracteres.** Os verificadores novos e os consertos novos aumentam mensagens; o laço de 300 do AC4 da 081 (`:2844`) cobre os mutantes antigos, e o AC7 acrescenta o padrão longo. Medido nos protótipos: no máximo 284 caracteres (a forma do ponto 7), contra 331 hoje nessa forma.
5. **O `disabled` por forma (`!!disabled`) e a reatribuição por desestruturação** são julgados por AST, não por tipo; formas além das medidas (`for (disabled of …)`, atribuição por `Object.assign`) ficam em "Não conferido".
6. **Caractere invisível** em edição futura (AC14).

## Fora de escopo

- Qualquer mudança em `web/src` (o componente, o extrator, a página, o CSS), em `.github/` e em `supabase/`.
- Os testes de antes da `REL-FIX-081` que também caem quando o fonte real já tem o `onClick` em bloco (`REL-FIX-038 AC10`, `REL-FIX-069 AC5`) ou o alerta em ternário (`REL-FIX-023 AC6 (h)`, `REL-FIX-031 AC3`): ficam como estão (a linha pede os testes da 081).
- Esconder por classe CSS (N03, N11), `await` pendente no `catch` (B11, Q28), tag montada sem o literal, S05, CSS global e estilo importado de outro arquivo.
- `web/tests/unit/support/componente/` e `support-componente-react-simulado.test.ts` (B-117).
- Editar o plano, os gates, os workflows ou `.aiox-core/` (o plano é do orquestrador; o gate é do `@qa`).
- Teste de comportamento no navegador e E2E.

## Não conferido (registro do `@sm`)

- **Nenhum mutante foi aplicado na árvore**; todos na cópia. **Navegador, E2E e o efeito das formas na tela:** não rodei; julgado por leitura do componente e da semântica do React (o `return` de `saved` não mostra o alerta, `setError(null)` em `:151` antes de `setPhase('saved')` em `:167`).
- **`npm run lint`, `npm run typecheck` e `npm test` da raiz:** não rodei. Rodei `tsc --noEmit` do `web/` e `eslint` **só do componente** em cada forma (o `eslint` do projeto e o da cópia do teste com os protótipos não foram medidos); a pasta `guardrails` (1137) foi medida só na base.
- **`T as 'style'` com `.map`, `cloneElement`, `React.createElement` e `disabled ||= x`** não foram aplicados ao componente (o gate mediu a tag dinâmica, `tsc` 0); só entram como amostra do `A3C`, não medida.
- **Os protótipos não são a implementação.** São +102 e -28 linhas só na cópia; passam os 32 testes de hoje e dão o resultado das tabelas, mas **não escrevi** os sete testes `REL-FIX-099`, as amostras sobre o `A3C` nem medi o comprimento de toda mensagem nova (só as formas listadas: 331 hoje e 284 depois no ponto 7; 270 no X01).
- **A forma exata do `@qa` do X01** (3/32 no gate) não está nesta árvore: a minha põe o alerta dentro do `<div role="status">` e dá 2/32; o terceiro teste do gate não reproduzi.
- **CI**, outros sistemas e Node além de v22.23.5, e CodeRabbit (CLI só no WSL do dono): não executados. Máquina carregada por outros agentes: tempos não valem como medida.

## Invariantes respeitados

Conferidos contra `.claude/CLAUDE.md`: (1) **migrations append-only**: nenhuma tocada; (2) **tenancy por `clinic_id`**: sem dado clínico, rota ou banco; (3) **service role**: não usada; (4) **cron**: não tocado; (5) **calculadoras não homologadas**: não tocadas; (6) **produção**: sem runbook nem produção; nenhum push (a branch é local); (7) **sem PII**: as amostras são código sintético e os testes não registram texto de usuário. Constituição: Art. III (story antes do código), Art. IV (cada número vem de leitura ou de execução; o que não executei está em "Não conferido"), Art. V (lint, typecheck e test no AC15).

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/leitura-local-erros.test.ts` | `RETRY_CLICKS` e `retryClickProblems`; `(b)` do `componentReturnProblems` com o último comando; branches novos do `styleInjectionProblems`; forma fechada, atribuição e elemento na mensagem do `disabledPropOnlyProblems`; `rf81Problems` com o quarto verificador; `rf81Points` e `rf81Mutants` sob demanda e pela AST; mutantes C02 a D12; sete testes `REL-FIX-099 AC1` a `AC7`; comentários F1 a F8; troca do `notEqual` do `AC5` pela lista `mayEqual` |
| `docs/stories/REL-FIX-099.revisao-local-guardrail-onclick-return-de-saved-estilo-indireto-disabled-fechado-agregador-e-montagem-so-teste.md` | esta story (caixas, File List real, Dev Agent Record, Change Log) |

Nenhum arquivo de `web/src`, `.github/`, `supabase/` nem `.aiox-core/`.

## Decisões abertas para o `@po` (propostas do `@sm`)

| # | Pergunta | Proposta do `@sm` e motivo |
|---|---|---|
| 1 | Cabem os sete pontos numa story, ou corta? | **Cabem; não cortar.** Todos mexem no mesmo arquivo e na mesma montagem (`rf81Mutants`, `rf81Problems`): três PRs em sequência no mesmo arquivo custam mais do que um, e o ponto 6 precisa vir antes dos outros. Estimativa **0,25 d** (palpite: a 081 gastou 0,15 d com três verificadores e cinco testes; aqui são quatro verificadores pequenos, um autoteste, uma refatoração de montagem e sete testes). **Se o `@po` preferir cortar:** story 099 = pontos 6, 5, 7 e 2 (montagem, agregador, mensagem, último comando); **B-149** = pontos 1 e 4 (o `onClick` e o `disabled`); **B-150** = ponto 3 (estilo indireto, o de mais custo de falso positivo); **B-151** não usada |
| 2 | Ponto 1: aceitar só as duas formas do `onClick` (D1.A) ou declarar junto do N07? | **Aceitar** (D1.A). Com o ponto 6 aplicado, o C02 cai de 4/32 para **0/32**: declarar deixaria um botão sem efeito passando em tudo. Custo declarado: handler nomeado e clique composto reprovam |
| 3 | Ponto 2: exigir o último comando (D2.A)? | **Sim.** Nenhum uso legítimo de alerta no `return` de `saved` (o erro é zerado antes) |
| 4 | Ponto 3: reprovar `{...x}`, `createElement`/`cloneElement` e os literais `'style'`/`'link'` (D3.A), ou só os três últimos, ou declarar? | **D3.A**, como a linha pede; custo declarado: `{...props}` em qualquer elemento reprova. Se o `@po` não quiser esse custo, **D3.B** (sem o espalhado) |
| 5 | Ponto 4: forma fechada (D4.A), inclusive `{ disabled = true }` reprovando? | **Sim.** Fecha a INFO-RF81-02 (equivalente hoje, porque o único chamador sempre passa `disabled`) |
| 6 | Ponto 5: afirmar no agregador (D5.A) ou chamar um a um nos dois testes existentes (D5.B)? | **D5.A**: só linhas novas; D5.B edita `:2859` e `:2844` |
| 7 | Ponto 6: editar a linha `:2880` (`mayEqual` com os dois rótulos) para o `AC5` não cair "texto igual"? | **Sim, a lista de dois rótulos** (D6.A). Sem isso o `AC5` da 081 cai nas duas formas e o critério da linha ("não derrubam os testes da 081") não fecha. As edições de montagem (`:2563`, `:2585`, `:2586` e as vinte e uma linhas de `rf81Mutants`) são de **ajudante**, não de asserção |
| 8 | Anotar nos comentários antigos (`:1348-1349`, `:1708`, `:1796`, `:2204`) que o `abort()` extra (N07) é preso pelo `AC3` desta story? | **Não tocar.** As frases seguem verdadeiras para aqueles testes; a anotação entra só no F2 |
| 9 | Fixar o texto exato das frases F1 a F8 e a regra de parada do gate | **Fixar** (tabela acima). Regra proposta: frase de comentário sem amostra ou mutante que a sustente é achado bloqueante, conferido por execução pelo `@qa` |
| 10 | Os testes anteriores à 081 que também caem nas duas formas legítimas (`REL-FIX-038 AC10`, `REL-FIX-069 AC5`, `REL-FIX-023 AC6 (h)`, `REL-FIX-031 AC3`) entram? | **Não.** A linha diz "os testes da `REL-FIX-081`"; ficam declarados em "Fora de escopo" |

## Divergências entre a linha B-125 do plano e o código desta árvore

1. **Ponto 1:** a linha diz "antes da 081 0 de 27, depois o arquivo cai 4 de 32, mas só porque a montagem não acha o `onClick`": **confere** (4/32, só `REL-FIX-081 AC1` a `AC4`, com `tsc` e `eslint` 0). Mas, **depois** do ponto 6 sozinho, o C02 cai para **0/32**, e a linha não diz isso: o ponto 1 não é opcional se o 6 entrar.
2. **Ponto 2:** a linha não diz quantos testes caem; medi **2/32** na posição que usei, o gate 3/32 na dele. A conclusão (só montagem) vale nas duas.
3. **Ponto 4:** a linha lista "alias de outra prop na desestruturação"; o `tsc` **recusa** a forma do gate sem trocar `disabled,` por `disabled: !!disabled` em `canSaveLocalReview` (`:139`; erro `TS2322`, `File` não é `boolean`), e o `eslint` dá 1 aviso (`travar` sem uso). A forma só vale como mutante com a troca em `:139`.
4. **Ponto 4:** `{ disabled = false }` é aceito pela linha; `{ disabled = true }` hoje passa em tudo (INFO-RF81-02) e a regra nova o reprova: ampliação pequena, a decisão 5.
5. **Ponto 5:** a linha cita o autoteste do agregador; medi que tirar **qualquer** dos três verificadores deixa o arquivo 32/32 (o gate mediu dois). Com o D1, o quarto verificador entra no agregador e no autoteste.
6. **Ponto 6:** a linha diz "montar cada mutante sob demanda e achar o `onClick` pela AST", o que (medido no protótipo) fecha `AC1` a `AC4` da 081, **mas não o `AC5`**: ele cai por "texto igual" (e "ícone ou bloco do alerta não achados pela AST" no ternário) porque a variante é igual ao fonte. Daí a decisão 7. A linha também não nomeia o handler nomeado (`onClick={handleExtract}`: 5/32 hoje) como forma legítima que o D1 passa a reprovar por desenho.
7. **Ponto 7:** a linha cita 312 caracteres; na minha forma da casca deu **331** (hoje) e **284** com o elemento só. O 331 passa de 300, como a linha afirma para o 312; o 284 cabe.
8. **Estimativa:** a linha diz 0,15 d; proponho 0,25 d, decisão 1.

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Objetivo e valor claros (problema em linguagem simples e no código, arquivo:linha conferido em `d7eba56`) | OK |
| Relação com o plano e dependência (B-118 concluída, no `main`) | OK |
| Arquivos a mudar identificados (um teste e a story); sem variável de ambiente, API nem workflow | OK |
| Referências com seção (gate `TEST-RF81-01` a `06` com linhas; story `REL-FIX-081`; `REL-FIX-069:72` e `:85`; linha 175 do plano) | OK |
| Autocontida: formas medidas em cópia, regras prototipadas contra o fonte real, comprimentos de mensagem medidos | OK |
| Casos de borda: C02 em três formas, `{ disabled = true }`, `onClick` nomeado, ternário e `onClick` em bloco já no fonte, alias que o `tsc` recusa | OK |
| Teste: vermelho pelo verificador vazio (AC9), verde no fonte real, legítimos verdes, mutantes mortos **pelo verificador** e não pela montagem | OK |
| Sem invenção (Art. IV): afirmações vêm de leitura ou de execução na cópia; o que não executei está em "Não conferido" | OK |
| CodeRabbit | N/A, mesma prática das stories anteriores (CLI só no WSL do dono) |
| Pendências | dez decisões do `@po`; estimativa não medida; `lint`, `typecheck` e `npm test` da raiz não rodados pelo `@sm`; a base de 2680 vem do orquestrador |

`[AUTO-DECISION]` Verificador novo para o `onClick` (`retryClickProblems`) em vez de estender os de hoje → motivo: o `onClick` é a quarta peça, sem verificador; estender o `retryButtonProblems` antigo (REL-FIX-023) editaria teste anterior.
`[AUTO-DECISION]` Recomendar não cortar a story → motivo: mesmo arquivo, mesma montagem e o ponto 6 é pré-requisito dos outros; a decisão é do `@po`.
`[AUTO-DECISION]` Afirmar o agregador por amostra (D5.A) em vez de editar o `AC5` e o laço de 300 → motivo: "nenhum teste existente afrouxado".
`[AUTO-DECISION]` Mutantes passados ao verificador em memória, a partir do fonte real → motivo: é o que a linha pede ("pelo verificador e não pela montagem").

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-15 | `@sm` (River) | Rascunho (Draft) do item B-125 a partir do gate da `REL-FIX-081`, com as sete formas e os protótipos medidos em cópia de `d7eba56`. |
