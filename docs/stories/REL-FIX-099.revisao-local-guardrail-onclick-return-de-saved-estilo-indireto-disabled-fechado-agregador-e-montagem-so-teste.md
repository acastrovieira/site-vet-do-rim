# REL-FIX-099 — Revisão local do laudo: o guardrail passa a prender o `onClick` que retorna cedo e o aviso no `return` de `saved`, ganha autoteste do agregador e mensagem curta do `disabled` (só testes)

**Status:** Done (2026-12-15; PR #172, `d8cdd8e`)
**Tipo:** só teste (SDC) · **Data:** 2026-12-15
**Origem:** item **B-125** de `docs/plano-conclusao-2026-12.md:175` (linha que começa com `| B-125 |`): o que sobra da `REL-FIX-081` (B-118), os achados `TEST-RF81-01` a `TEST-RF81-06` (todos low) de `docs/qa/gates/REL-FIX-081-revisao-local-guardrail-fecha-return-do-ajudante-style-nome-no-disabled-e-consertos-so-teste.yml` (`issues:` em `:200-287`; formas do `@qa` em `ataques_do_qa`, `:117-148`; falsos positivos em `:150-164`) e o C02 (o `onClick` que retorna cedo), registrado na story `REL-FIX-081` (Divergências e "Decisão do `@po` sobre o gate"). Story de origem: `docs/stories/REL-FIX-081.revisao-local-guardrail-fecha-return-do-ajudante-style-nome-no-disabled-e-consertos-so-teste.md` (Done, no `main`). O N07 citado pela linha está na `REL-FIX-069` (`docs/stories/REL-FIX-069.revisao-local-guardrail-ve-ancestrais-lista-de-atributos-disabled-e-setphase.md:72` e `:85`: "`abort()` extra no `onClick`", declarado como limite).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** **0,1 d** (palpite, não medido) para os pontos 1, 2, 5 e 7 (decisão 1 do `@po`); a linha dizia 0,15 d para os sete. Baixa prioridade.
**Dependência:** B-118 (`REL-FIX-081`, Done, no `main`; o arquivo de teste de hoje já tem os 32 testes). Árvore do levantamento: `main` em `d7eba56`, worktree `wt-b125`, branch `local/b125`.
**Numeração:** `REL-FIX-099` indicada pelo orquestrador. Linhas novas do plano **B-149, B-150 e B-151** usadas pelo corte da decisão 1 do `@po` (texto em "Texto proposto para o plano"). O nome do arquivo guarda o título do rascunho; o escopo vale pelo título e pelas "Decisões do `@po`".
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

> **Nota do `@po`:** D3, D4 e D6 saíram desta story (decisão 1; linhas B-151, B-150 e B-149). D1, D2, D5 e D7 ficam, com o texto exato fixado em "Textos exatos e regra de parada do gate"; onde a proposta abaixo diverge do diff fixado, vale o diff.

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

(Reescritos pelo `@po` para o corte da decisão 1. Todos no arquivo `web/tests/unit/guardrails/leitura-local-erros.test.ts` e nesta story. O resultado esperado é o arquivo do diff fixado em "Textos exatos e regra de parada do gate".)

1. **AC1 (ponto 1, C02; decisão 2).** Novo `retryClickProblems(source)`, tag `(k)`, com a constante `RETRY_CLICKS` e o conserto `RETRY_CLICK_FIX`: o botão de extração tem exatamente um `onClick`, e o texto da expressão, sem espaços, está em `RETRY_CLICKS` (`()=>voidextract()`, `()=>{voidextract()}`, `()=>{voidextract();}`). Teste novo `REL-FIX-099 AC1`: fonte real e `A3C` `[]`; certas (`[]`): o `onClick` em bloco, em bloco com ponto e vírgula, em duas linhas; erradas, `(k)` citando o trecho: handler nomeado, `extract(true)`, `abort()` extra (N07), dois `onClick`, nenhum `onClick`; mutantes sobre o fonte real, pela AST: C02, C02b, C02c e N07, cada um `(k)` citando o trecho, com conserto que cita `RETRY_CLICKS` e "na mesma mudança".
2. **AC2 (ponto 2, X01; decisão 3).** Em `componentReturnProblems`, por acréscimo: o `return` dono do alerta ou do botão tem de ser o último comando do componente; senão `(l)` ou `(k)` com "no return de if (condição)" e o conserto `LAST_RETURN_FIX`. Teste novo `REL-FIX-099 AC2`: fonte real `[]`; amostras do `A3C` (alerta e botão cada um num `if (phase === 'saved') return (...)`) reprovadas; mutante X01 sobre o fonte real (o bloco do alerta movido para o fim do `return` de `if (phase === 'saved')`, pela AST) reprovado com `(l)` citando `no return de if (phase==='saved')` e conserto que cita `COMPONENT_RETURNS`.
3. **AC3 (ponto 7; TEST-RF81-06).** A mensagem da ligação do `disabled` fora do parâmetro cita só o elemento `disabled` do padrão (`excerpt(element ?? node.name)`). Teste novo `REL-FIX-099 AC3`: a casca do fonte real (componente renomeado `LocalExtractionReviewInner` e `export function LocalExtractionReview(props: Props)` que o embrulha) e a casca do `A3C` com padrão longo reprovam com `(k)` citando `parâmetro de X(): disabled = false` e passam em `assertFindingShape` (≤ 300; medido: 284 e 251; antes, 331 e 325); `rf81Problems` da casca passa em `assertFindingShape`.
4. **AC4 (ponto 5; TEST-RF81-04; decisão 6).** `rf81Problems` agrega os quatro verificadores. Teste novo `REL-FIX-099 AC4`: um mutante do fonte real com quatro defeitos (C02 no `onClick`, `<style>` antes do alerta, `disabled={disabled || !length}`, `if (error) return null` antes do `return` principal); cada verificador acusa o seu (com o nome citado) e `rf81Problems` é **igual** à concatenação dos quatro, na ordem.
5. **AC5 (comentários).** Os comentários do diff fixado, letra a letra (cabeçalho da seção nova, uma linha por teste novo, as duas edições do cabeçalho da `REL-FIX-081`, os comentários em `componentReturnProblems` e `disabledPropOnlyProblems`). Nenhum outro comentário existente muda (decisão 8).
6. **AC6 (nada removido, pulado nem afrouxado).** `git diff -U0 origin/main` do arquivo de teste: **174 linhas `+` e 4 `-`**; as 4 `-` são só: a linha do cabeçalho da 081 que diz "chamados só pelos testes REL-FIX-081", as duas do cabeçalho com o C02 como limite (`:2374-2375`) e a linha do `where` de `disabledPropOnlyProblems` (`:2521`). Nenhuma asserção existente muda; nenhum `skip`, `todo` ou `only`; mesmos nomes e ordem dos 32 testes. Contagens: arquivo **32 → 36**; pasta `guardrails` **1137 → 1141**; `npm test` **2680 → 2684** (base `d7eba56`; se outra story entrar antes, base + 4).
7. **AC7 (vermelho antes do verde e mutantes).** Cada mutante da tabela abaixo, aplicado sozinho em cópia `git archive` fora da árvore, deixa o arquivo com o resultado da tabela e derruba o teste `REL-FIX-099` indicado **pelo verificador** (a mensagem é a do verificador ou "o verificador não acusou nada" na amostra), nunca por "ponto não encontrado pela AST".
8. **AC8 (regra da casa).** O arquivo segue importando só `node:assert/strict`, `node:fs`, `node:path`, `node:test` e `typescript`; cabeçalho de guardrail (`:1-5`) intacto; nada de `web/tests/unit/support/`; `guardrails-sem-import.test.ts` e `erros-nos-componentes.test.ts` verdes sem edição.
9. **AC9 (nada em `web/src`).** `git diff --stat origin/main`: só o arquivo de teste e esta story (depois, o gate do `@qa` e o plano, pelo orquestrador).
10. **AC10 (sem caractere invisível, sem PII, sem efeito colateral).** Nenhum caractere Cf, Zs fora de U+0020 nem CR nos arquivos tocados; amostras sintéticas; nenhum `console.*` novo; nenhum arquivo escrito pelo teste.
11. **AC11 (gate de saída).** Da raiz: `npm run lint`, `npm run typecheck`, `npm test` (2684, "Piso de cobertura: OK.") e `npm run check:migrations` verdes; `git status --porcelain` limpo.

## Mutantes que `@dev` e `@qa` devem matar

(Tabela do `@po`, medida em cópia de `d7eba56` com o diff fixado aplicado; arquivo com 36 testes. "comp" = mutante do componente; "teste" = mutante do arquivo de teste.)

| # | Alvo | Mutação | Arquivo (falhou/36) | Teste `REL-FIX-099` que mata |
|---|---|---|---|---|
| C02 | comp | `onClick={() => { if (!length) return; void extract() }}` | 6/36 (`081 AC1` a `AC5`, `099 AC1`) | AC1, "fonte real" com `(k) ...:208: onClick do botão de extração fora de RETRY_CLICKS: ...` |
| C02b, C02c | comp | idem com `if (disabled) return` e `if (!status) return` | 6/36 cada | AC1 |
| N07 | comp | `onClick={() => { void extract(); controllerRef.current?.abort() }}` | 6/36 | AC1 |
| X01 | comp | bloco `{error && (...)}` movido para o fim do `<div role="status">` do `return` de `saved` | 6/36 (`031 AC3`, `069 AC1`, `081 AC1`, `081 AC4`, `081 AC5`, `099 AC2`) | AC2, "fonte real" com `(l) ...:178: o alerta está no return de if (phase==='saved'), não no último comando de LocalExtractionReview(); ...` |
| X01b | comp | o mesmo bloco logo depois da abertura do `<div role="status">` | 6/36 | AC2 |
| R1 a R4 | teste | tirar `componentReturnProblems`, `styleInjectionProblems`, `disabledPropOnlyProblems` ou `retryClickProblems` de `rf81Problems` | 1/36 cada | AC4 ("rf81Problems difere dos quatro verificadores na ordem") |
| R5 | teste | `rf81Problems` devolve só o primeiro verificador não vazio | 1/36 | AC4 |
| V1 | teste | `retryClickProblems` sempre `[]` | 2/36 (`099 AC1`, `AC4`) | AC1 ("handler nomeado: o verificador não acusou nada") |
| V2 | teste | aceitar qualquer `onClick` que comece com `()=>{` | 2/36 | AC1 (N07) |
| V3 | teste | contar só zero `onClick` (`=== 0` no lugar de `!== 1`) | 1/36 | AC1 ("dois onClick") |
| V4 | teste | sem a exigência do último comando | 1/36 | AC2 ("alerta no return de saved") |
| V5 | teste | mensagem volta a `excerpt(node.name)` (padrão inteiro) | 1/36 | AC3 (cita o padrão; 331 caracteres) |
| V6 | teste | `RETRY_CLICKS` sem `()=>{voidextract()}` | 2/36 (`081 AC5`, `099 AC1`) | AC1 ("onClick em bloco") |
| V7 | teste | `RETRY_CLICKS` sem `()=>{voidextract();}` | 1/36 | AC1 |
| **Custo declarado** | comp | `onClick={handleExtract}` com `const handleExtract = () => void extract()` | 7/36 (`023 AC6 (h)`, `081 AC1` a `AC5`, `099 AC1`) | reprova por desenho; a mensagem manda ampliar `RETRY_CLICKS` |
| **Legítimo** | comp | `onClick={() => { void extract() }}` | 7/36, nenhum `099` (as quedas são as de montagem da B-149 e as anteriores à 081) | — |

## Tarefas (ordem TDD)

- [x] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story inteira (sobretudo "Decisões do `@po`" e "Textos exatos e regra de parada do gate").
- [x] Base: arquivo 32/32, pasta `guardrails` 1137, `npm test` 2680 na cabeça do worktree; SHA-256 do arquivo de teste de hoje `fd038151570867222a6d39cc387be0c03ea273f9e59344ae27d9b2a7334e8067`.
- [x] Vermelho: em cópia fora da árvore, aplicar só a seção nova (os quatro testes) sem os verificadores e ver os quatro caírem (ou usar os mutantes V1, V4, V5 e R4 da tabela, que são o vermelho de cada teste).
- [x] Aplicar o diff fixado com `git apply` e conferir o SHA-256 do arquivo resultante (AC1 a AC5).
- [x] Conferir AC6 (`git diff -U0`, 174 `+` e 4 `-`), AC8 a AC10 e as contagens (36, 1141, 2684).
- [x] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` ("Piso de cobertura: OK."), `npm run check:migrations`.
- [x] Mutantes (AC7): cada um sozinho em cópia; registrar `falhou/total` e a primeira mensagem do teste `REL-FIX-099`; apagar a cópia.
- [x] Marcar as caixas, preencher a File List e o Dev Agent Record.

## Frases de comentário do teste novo

Substituída pelo diff fixado em "Textos exatos e regra de parada do gate" (decisão 9). O rascunho F1 a F8 do `@sm` não vale mais.

## Riscos

1. **Falso positivo em refatoração legítima.** `RETRY_CLICKS` reprova `onClick={handleExtract}` e qualquer clique composto; a forma fechada do `disabled` reprova `{ disabled, ...rest }` e `{ disabled = true }`; `{...x}` e `createElement` reprovam em qualquer elemento. Todos dão arquivo, linha e conserto; quem precisar amplia a constante na mesma mudança (mesma natureza do Riscos 1 da `REL-FIX-081`). Hoje 0 achado no fonte real.
2. **Teste que passa pela razão errada** (a causa deste item). O AC9 exige a primeira mensagem de falha de cada mutante; mutante montado sobre o fonte já alterado repete o furo.
3. **A edição da linha `:2880` e das vinte e uma linhas de `rf81Mutants`** toca teste existente. Só entra com a decisão 7; a regra da casa é editar, não apagar nem afrouxar; o `@qa` confere por `git diff -U0`.
4. **Teto de 300 caracteres.** Os verificadores novos e os consertos novos aumentam mensagens; o laço de 300 do AC4 da 081 (`:2844`) cobre os mutantes antigos, e o AC7 acrescenta o padrão longo. Medido nos protótipos: no máximo 284 caracteres (a forma do ponto 7), contra 331 hoje nessa forma.
5. **O `disabled` por forma (`!!disabled`) e a reatribuição por desestruturação** são julgados por AST, não por tipo; formas além das medidas (`for (disabled of …)`, atribuição por `Object.assign`) ficam em "Não conferido".
6. **Caractere invisível** em edição futura (AC14).

## Fora de escopo

- **Pontos 3, 4 e 6 da linha B-125** (decisão 1): estilo por caminho indireto (B-151), `disabled` por forma (B-150) e montagem dos mutantes sob demanda com a decisão sobre o `notEqual` do `AC5` da 081 (B-149).
- O `return` antecipado dentro de `extract()` (ataque AT2 do `@po`, vivo; vai para a B-150).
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
| `web/tests/unit/guardrails/leitura-local-erros.test.ts` | o diff fixado (+174 -4): `LAST_RETURN_FIX`, `RETRY_CLICKS`, `RETRY_CLICK_FIX`, `retryClickProblems`, o último comando em `componentReturnProblems`, o elemento na mensagem de `disabledPropOnlyProblems`, o quarto verificador em `rf81Problems`, `spanOf`, `insertBefore`, `rf99Points` e os testes `REL-FIX-099 AC1` a `AC4` |
| `docs/stories/REL-FIX-099.revisao-local-guardrail-onclick-return-de-saved-estilo-indireto-disabled-fechado-agregador-e-montagem-so-teste.md` | esta story (caixas, File List real, Dev Agent Record, Change Log) |

Nenhum arquivo de `web/src`, `.github/`, `supabase/` nem `.aiox-core/`.

**File List real (`@dev`):** igual à prevista. `git diff --numstat` do arquivo de teste: `174 4`; `git diff --stat origin/main -- web/src`: vazio.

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

## Validação do `@po` (Pax, 2026-12-15)

Refeito por execução em cópias `git archive` de `4381e8b` (mesma árvore de `d7eba56` fora a story), em `/tmp/claude-0/s/944647417887/scratchpad/po-b125/` (`base`, `mut`, `impl`), Node v22.23.5, `tsc --noEmit` do `web/` e `eslint` do componente (ou do arquivo de teste) por forma.

**Tabela "hoje" (base, arquivo 32 testes), uma forma ou mais de cada ponto:**

| Ponto | Forma | `tsc` | `eslint` | Arquivo | Confere com o `@sm`? |
|---|---|---|---|---|---|
| 1 | C02 e C02b no componente | 0 | 0 | 4/32 cada, só montagem (`081 AC1` a `AC4`, "bloco do alerta ou do botão não achado pela AST") | sim |
| 2 | X01 (alerta no fim do `<div role="status">` de `saved`) e X01b (logo depois da abertura) | 0 | 0 | **3/32** nas duas (`031 AC3`, `069 AC1` "Q23: esperado (l), veio (k)", `081 AC4`) | **não**: o `@sm` mediu 2/32; o gate da 081 mediu 3/32. A forma exata do `@sm` não foi reproduzida; nas duas posições que medi dá 3/32, como o gate |
| 3 | S06 (`createElement('style', ...)` irmão do alerta, com import) | 0 | 0 | 0/32 | sim |
| 4 | D09 (reatribuição no corpo) | 0 | 0 | 0/32 | sim |
| 4 | D10 (alias) sem mexer em `:139` / com `disabled: !!disabled` em `:139` | 1 / 0 | 1 aviso nas duas | 3/32 | sim: o `tsc` recusa o alias sem a troca em `:139` |
| 4 | D11 (`disabled \|\| !disabled`) | 0 | 0 | 1/32 (`031 AC3`) | sim |
| 5 | tirar cada um dos três verificadores de `rf81Problems` | — | — | 0/32 nos três | sim |
| 6 | `onClick` em bloco; alerta em ternário | 0 | 0 | 7/32 cada | sim |
| 7 | casca (`LocalExtractionReviewInner` + `export function LocalExtractionReview(props: Props)`) | 0 | 0 | 5/32; a mensagem da ligação do `disabled` tem **331** caracteres | sim (331); o 312 do gate é de outra forma, não reproduzida |

**Checklist de 10 pontos (`story-lifecycle`):**

| # | Ponto | Resultado |
|---|---|---|
| 1 | Título claro | OK depois do ajuste ao corte (o título do rascunho listava sete pontos) |
| 2 | Descrição do problema | OK (linguagem simples e código, arquivo:linha conferidos) |
| 3 | ACs testáveis | OK depois da reescrita: cada AC tem amostra, mutante e número medido |
| 4 | Escopo IN e OUT | **Parcial no rascunho** (sete pontos, 0,15 d contra 0,25 d); corrigido pelo corte |
| 5 | Dependências | OK (B-118 no `main`) |
| 6 | Estimativa | Parcial: palpite (0,1 d), não medido |
| 7 | Valor | OK |
| 8 | Riscos | OK; o `@po` acrescentou o AT2 vivo e a fragilidade do X01 (montagem pelo `if` de `saved`) |
| 9 | Critério de pronto | OK com o diff fixado, o SHA-256 e as contagens |
| 10 | Alinhamento com o plano | OK: pontos 1, 2, 5 e 7 da B-125; 3, 4 e 6 em linhas novas |

**Nota: 8/10. Veredito: GO.** CodeRabbit: N/A (CLI só no WSL do dono), como nas stories anteriores.

**Ataque às regras que ficam** (cópia com o diff aplicado, arquivo de 36 testes):

| Ataque | `tsc` | `eslint` | Arquivo | Resultado |
|---|---|---|---|---|
| AT1: `{...{ onClick: () => {} }}` depois do `onClick` no botão | 1 | 0 | 7/36 (verificadores da 038 e 069: "atributo espalhado em <button>") | morto, e o `tsc` recusa |
| AT2: `if (!length) return` na primeira linha de `extract()` | 0 | 0 | **0/36** | **vivo**: botão sem efeito fora do `onClick`; fora do alcance de `retryClickProblems`; declarado no cabeçalho novo e levado à B-150 |
| AT3: `onClickCapture={(event) => event.stopPropagation()}` no botão | 0 | 0 | 5/36 (lista de atributos da 069) | morto |
| AT4: X01 em ternário no último `return` (`return phase === 'saved' ? (... alerta ...) : (...)`) | 0 | 0 | 4/36; `023 AC6 (h)` acusa pelo verificador ("2 condições acima do botão até o return"); o `099 AC2` cai por "X01: ponto não encontrado pela AST" | morto pelo verificador antigo; a queda do `099 AC2` por montagem está declarada no comentário dele |
| Custo (b): `onClick={() => { void extract(); }}` | 0 | 0 | — | o `eslint` do projeto aceita ponto e vírgula, então é edição legítima plausível: **entrou em `RETRY_CLICKS`** (V7 prende) |
| Custo (b): `onClick={(): void => void extract()}` | 0 | 0 | 6/36 | reprova; forma rara, fica como custo (a mensagem diz o que ampliar) |
| Custo (b): handler nomeado | 0 | 0 | 7/36 | reprova por desenho (custo declarado no cabeçalho e no AC1) |
| Custo (b) do AC2 | — | — | — | o achado novo só aparece para `return` que não é o último comando; fora o `if` de `COMPONENT_RETURNS`, o (d) da 081 já reprovava esses `return`; custo novo só para alerta ou botão no `return` de `saved` (que nunca mostra o aviso) |

**Gate local com o diff aplicado** (cópia `impl`): `npm run lint` 0, `npm run typecheck` 0, `npm test` **2684/2684** (base 2680/2680 medida na cópia `base`) com "Piso de cobertura: OK.", `npm run check:migrations` 0; pasta `guardrails` 1141/1141; arquivo 36/36; 0 caractere invisível no arquivo resultante; maior mensagem nova medida 284 caracteres.

## Decisões do `@po`

1. **Tamanho: cortar.** Esta story fica com os pontos **1, 2, 5 e 7**, só acréscimo e quatro linhas editadas, com diff fixado; **B-149** = ponto 6 (montagem sob demanda e o `notEqual` do `AC5`, o que mais mexe em linha existente); **B-150** = ponto 4 (`disabled` por forma) mais o AT2; **B-151** = ponto 3 (estilo indireto, o de maior custo de falso positivo). Motivo: menor risco de iteração; o ponto 1 entra antes do 6, o que evita a regressão medida pelo `@sm` (com o 6 sozinho, o C02 cairia de 4/32 para 0/32). Estimativa 0,1 d (palpite).
2. **Ponto 1: aceitar só as formas fixas (D1.A)**, com a terceira forma `()=>{voidextract();}` (o `eslint` aceita ponto e vírgula; ver ataque). O handler nomeado reprova (custo declarado).
3. **Ponto 2: exigir o último comando (D2.A).** Morto o X01 nas duas posições; o ternário no último `return` (AT4) já é acusado por verificador antigo.
4. **Ponto 3:** fora; B-151.
5. **Ponto 4:** fora; B-150.
6. **Ponto 5: afirmar no agregador, mais forte que o D5.A do `@sm`:** um mutante com os quatro defeitos e `rf81Problems` igual à concatenação, na ordem. Mata R1 a R5 (o R5, "primeiro não vazio", não morreria com amostras de um defeito só; não medido na proposta do `@sm`).
7. **Linha `:2880`: fora do escopo (B-149).** Avaliação, não prototipada: dispensar o `notEqual` sempre para dois rótulos é **afrouxamento** (uma variante que não se aplica passaria calada nesses rótulos); dispensá-lo só quando o fonte real já tiver a forma, conferido pela AST, é **correção de montagem** (no fonte de hoje a asserção fica igual). A B-149 escolhe com prova.
8. **Comentários antigos (`:1349`, `:1708`, `:1796`, `:2204`): não tocar.** Falam do escopo das stories deles ("aqui"); o cabeçalho novo diz que o N07 passou a ser preso. As duas linhas do cabeçalho da 081 que ficariam falsas (quem chama os verificadores; C02 como limite) são editadas no diff.
9. **Texto exato: fixado pelo diff** desta story (abaixo), com o SHA-256 do arquivo resultante.
10. **Testes anteriores à 081 que caem nas formas legítimas: fora** (anotados na B-149).

`[AUTO-DECISION]` Corte em quatro pontos ou manter os sete → cortar (motivo: pedido do orquestrador por menor risco de iteração; três dos sete pontos mexem em linha existente ou têm custo de falso positivo).
`[AUTO-DECISION]` Onde pôr o AT2 → B-150 (motivo: mesmo tema, botão que não funciona; sem número livre reservado).

## Textos exatos e regra de parada do gate

**O diff é o texto exato.** O `@dev` aplica, da raiz do worktree, o bloco abaixo (copiado entre as cercas, sem as cercas) com `git apply`; o arquivo resultante `web/tests/unit/guardrails/leitura-local-erros.test.ts` tem **SHA-256 `ac6b4ff37c5928fac2c85e9c611fb03eaf196eead9fc8d8c7ecb6bfd958d062e`** (3053 linhas, 36 testes). O arquivo de partida tem SHA-256 `fd038151570867222a6d39cc387be0c03ea273f9e59344ae27d9b2a7334e8067` (o de `d7eba56`). O diff em si tem SHA-256 `27da4dc76e0caeb4f6d0f809178f8751fafed2e347066bcc582dc2e2def71eec` (o bloco extraído com o `\n` final). Qualquer diferença de byte é achado do gate.

Frases de comentário do diff e o que sustenta cada uma (todas medidas pelo `@po`):

| Frase (resumo; o texto é o do diff) | Sustentada por |
|---|---|
| cabeçalho 081: "chamados só pelos testes REL-FIX-081 e REL-FIX-099" | `rg` dos três nomes no arquivo resultante |
| cabeçalho 081: "o onClick que retorna cedo (C02) é preso pela REL-FIX-099" | C02 mata `099 AC1` |
| cabeçalho novo: um só `onClick`, texto em `RETRY_CLICKS`, prende C02 e N07 | C02, C02b, C02c, N07; V2, V3 |
| cabeçalho novo: o `return` dono é o último comando (X01) | X01, X01b; V4 |
| cabeçalho novo: a ligação do `disabled` cita só o elemento | V5 (331 → 284) |
| cabeçalho novo: `rf81Problems` agrega os quatro | R1 a R5 |
| cabeçalho novo: handler nomeado reprova, a mensagem diz o que ampliar | mutante "handler-nomeado" e a amostra do AC1 |
| cabeçalho novo: seguem sem prova o `return` antecipado dentro de `extract()`, a montagem sob demanda, o `disabled` por forma e o estilo indireto | AT2 (0/36), D09 (0/32), S06 (0/32), `onClick` em bloco (7/36 pela montagem) |
| `099 AC1`: handler nomeado reprova por desenho | amostra "handler nomeado" |
| `099 AC2`: sem o `if (phase === 'saved')`, o X01 não se monta e o teste cai com "ponto não encontrado pela AST" | AT4 |
| `099 AC3`: amostras de padrão longo, casca | as duas amostras do teste |
| `099 AC4`: tirar um do agregador deixa o teste vermelho | R1 a R4 |
| comentários em `componentReturnProblems` e `disabledPropOnlyProblems` | V4, V5 |

Mensagens de falha novas (texto exato no diff): `RETRY_CLICK_FIX`, `LAST_RETURN_FIX`, "N onClick no botão de extração, esperado 1", "onClick do botão de extração fora de RETRY_CLICKS: ...", "o alerta/botão está no return de if (...)/num return, não no último comando de X()", e as dos `assert` dos testes novos ("conserto sem RETRY_CLICKS", "conserto sem COMPONENT_RETURNS", "rf81Problems difere dos quatro verificadores na ordem").

**Total:** arquivo 32 + **4** = **36**; pasta `guardrails` 1137 + 4 = 1141; `npm test` 2680 + 4 = **2684**.

**Regra de parada do gate do `@qa`:** o `@qa` devolve (FAIL ou CONCERNS que não vira PASS sem correção) só por: (1) frase de comentário ou mensagem falsa **por execução** (o `@qa` aplica o mutante ou a amostra citada e lê o resultado); (2) regressão contra o `main` (teste que passa em `d7eba56` e cai na cabeça, ou contagem diferente de base + 4); (3) teste antigo afrouxado (qualquer `-` fora das 4 linhas do AC6, asserção mudada, `skip`, `todo` ou `only`); (4) mutante da tabela vivo; (5) arquivo com SHA-256 diferente do fixado sem registro do `@dev`. Cobertura que falta **sem** frase falsa (forma nova que passa) vira linha nova do plano, não iteração. No máximo **2 iterações**; na terceira, o orquestrador decide.

````diff
diff --git a/web/tests/unit/guardrails/leitura-local-erros.test.ts b/web/tests/unit/guardrails/leitura-local-erros.test.ts
index 448d68a..2a19287 100644
--- a/web/tests/unit/guardrails/leitura-local-erros.test.ts
+++ b/web/tests/unit/guardrails/leitura-local-erros.test.ts
@@ -2364,15 +2364,15 @@ test('REL-FIX-069 AC5: refatorações legítimas do fonte real, pela AST, não r
 
 // ---------------------------------------------------------------------------
 // REL-FIX-081 (B-118): o que sobra do gate da REL-FIX-069 (TEST-RF69-01 a 03 e MNT-RF69-01).
-// Três verificadores novos, por acréscimo, chamados só pelos testes REL-FIX-081 (fora de
+// Três verificadores novos, por acréscimo, chamados só pelos testes REL-FIX-081 e REL-FIX-099 (fora de
 // rf69PathProblems e de rf69Problems): componentReturnProblems, (l) e (k), o return do alerta e
 // do botão é o do próprio componente; styleInjectionProblems, (l), sem <style>, <link> nem
 // dangerouslySetInnerHTML; disabledPropOnlyProblems, (k), no disabled só o nome disabled, ligado
 // só como parâmetro do componente. Mutantes montados uma vez, pela AST, a partir do fonte real.
 // Limites declarados (AC6), seguem sem prova: S05 (document.createElement('style') num efeito),
 // CSS global, ajudante ou estilo importado de outro arquivo, esconder por classe (N03, N11),
-// onClick que retorna cedo (C02, linha nova do plano) e embrulho do componente fora do arquivo
-// (na página). disabledPropOnlyProblems é mais estrito que disabledNameProblems (aceita só o nome
+// e embrulho do componente fora do arquivo (na página); o onClick que retorna cedo (C02) é preso
+// pela REL-FIX-099. disabledPropOnlyProblems é mais estrito que disabledNameProblems (aceita só o nome
 // disabled, ligado no arquivo ou não) e é usado sobre o fonte real, onde o tsc recusa nome solto;
 // as amostras antigas com disabled || ocupado seguem aceitas pelo verificador antigo.
 // Custo declarado: componente em const, memo ou forwardRef (já cai hoje pela REL-FIX-031 AC1) e
@@ -2400,6 +2400,7 @@ const EARLY_RETURN_FIX = 'tire o return antecipado ou amplie COMPONENT_RETURNS n
 const STYLE_FIX = 'tire a tag; estilo só por className, ou amplie STYLE_TAGS na mesma mudança'
 const INNER_HTML_FIX = 'tire o dangerouslySetInnerHTML; HTML cru pode trazer <style> que esconde o aviso ou o botão'
 const DISABLED_PROP_FIX = 'deixe disabled={disabled}, só a prop de REVIEW_COMPONENT; ajuste este guardrail na mesma mudança'
+const LAST_RETURN_FIX = 'deixe o alerta e o botão só no último return do componente; o return de COMPONENT_RETURNS não os traz'
 
 /** Nome de uma função para a mensagem: declarada, expressão nomeada, método ou arrow em `const`; senão "função anônima". */
 function functionLabel(fn: ts.Node) {
@@ -2466,6 +2467,13 @@ function componentReturnProblems(source: string, componentName: string): string[
       problems.push(finding(tag, COMPONENT, owner ?? start, found, OWNER_FIX))
       continue
     }
+    // REL-FIX-099 AC2 (X01): o return dono do alerta e do botão é também o último comando do componente.
+    if (returned !== component.body.statements[component.body.statements.length - 1]) {
+      const condition = enclosingIfCondition(returned)
+      const where = condition === null ? 'num return' : `no return de if (${condition})`
+      problems.push(finding(tag, COMPONENT, returned, `o ${what} está ${where}, não no último comando de ${componentName}()`, LAST_RETURN_FIX))
+      continue
+    }
     for (const node of between) {
       problems.push(finding(tag, COMPONENT, node, `${ts.SyntaxKind[node.kind]} entre o ${what} e o return: ${excerpt(node)}`, RETURN_PATH_FIX))
     }
@@ -2518,16 +2526,38 @@ function disabledPropOnlyProblems(source: string, componentName: string): string
   for (const binding of bindingsOf(sf, 'disabled')) {
     const node = binding.node
     if (ts.isParameter(node) && declarations.length === 1 && node.parent === declarations[0]) continue
-    const where = ts.isParameter(node) ? `parâmetro de ${functionLabel(node.parent)}: ${excerpt(node.name)}` : excerpt(node)
+    // REL-FIX-099 AC3 (TEST-RF81-06): cita o elemento disabled do padrão, não o padrão inteiro.
+    const element = descendants(node).find((item) => ts.isBindingElement(item) && ts.isIdentifier(item.name) && item.name.text === 'disabled')
+    const where = ts.isParameter(node) ? `parâmetro de ${functionLabel(node.parent)}: ${excerpt(element ?? node.name)}` : excerpt(node)
     problems.push(finding('k', COMPONENT, node, `disabled ligado fora dos parâmetros de ${componentName}(), ${where}`, DISABLED_PROP_FIX))
   }
   return problems
 }
 
+/** REL-FIX-099 AC1 (C02): textos (sem espaços) aceitos no onClick do botão de extração; hoje só chamar extract(). */
+const RETRY_CLICKS: ReadonlyArray<string> = ['()=>voidextract()', '()=>{voidextract()}', '()=>{voidextract();}']
+const RETRY_CLICK_FIX = 'o clique só chama extract(), como () => void extract(), ou amplie RETRY_CLICKS na mesma mudança'
+
+/** REL-FIX-099 AC1 (C02), tag (k): um só onClick no botão de extração, com o texto em RETRY_CLICKS. */
+function retryClickProblems(source: string): string[] {
+  const button = retryButton(parse(COMPONENT, source))
+  if (typeof button === 'string') return [button]
+  const clicks = button.openingElement.attributes.properties
+    .filter((attribute): attribute is ts.JsxAttribute => ts.isJsxAttribute(attribute) && attribute.name.getText() === 'onClick')
+  if (clicks.length !== 1) {
+    return [finding('k', COMPONENT, clicks[1] ?? button, `${clicks.length} onClick no botão de extração, esperado 1`, RETRY_CLICK_FIX)]
+  }
+  const value = clicks[0].initializer
+  const expression = value && ts.isJsxExpression(value) ? value.expression : undefined
+  if (expression && RETRY_CLICKS.includes(flat(expression))) return []
+  return [finding('k', COMPONENT, clicks[0], `onClick do botão de extração fora de RETRY_CLICKS: ${excerpt(clicks[0])}`, RETRY_CLICK_FIX)]
+}
+
 const rf81Problems = (source: string) => [
   ...componentReturnProblems(source, REVIEW_COMPONENT),
   ...styleInjectionProblems(source),
   ...disabledPropOnlyProblems(source, REVIEW_COMPONENT),
+  ...retryClickProblems(source),
 ]
 
 /** REL-FIX-081: aplica trocas [início, fim, texto] achadas pela AST no fonte real, da última para a primeira. */
@@ -2881,3 +2911,143 @@ test('REL-FIX-081 AC5: refatorações legítimas do fonte real, pela AST, não r
     assert.deepEqual(rf81Problems(altered), [], label)
   }
 })
+
+// ---------------------------------------------------------------------------
+// REL-FIX-099 (B-125): pontos 1, 2, 5 e 7 da linha B-125, o que sobra do gate da REL-FIX-081.
+// retryClickProblems, (k): o botão de extração tem um só onClick, e o texto dele, sem espaços,
+// está em RETRY_CLICKS; prende o onClick que retorna cedo (C02) e o abort() extra no onClick (N07).
+// componentReturnProblems passa a exigir que o return dono do alerta e do botão seja o último
+// comando do componente (X01). A ligação do disabled fora do parâmetro do componente cita só o
+// elemento disabled do padrão. rf81Problems agrega os quatro verificadores.
+// Custo declarado: onClick por handler nomeado (onClick={onExtract}) reprova; a mensagem diz o
+// que ampliar. Seguem sem prova aqui (linhas novas do plano): o return antecipado dentro de
+// extract(), montagem dos mutantes da REL-FIX-081 sob demanda, disabled por forma (reatribuição,
+// alias, tautologia) e estilo por caminho indireto (createElement, tag dinâmica,
+// dangerouslySetInnerHTML por atributo espalhado).
+// ---------------------------------------------------------------------------
+
+const spanOf = (node: ts.Node | undefined, text: string): [number | undefined, number | undefined, string] => [node?.getStart(), node?.getEnd(), text]
+const insertBefore = (position: number | undefined, text: string): [number | undefined, number | undefined, string] => [position, position, text]
+
+/** REL-FIX-099: o onClick do botão de extração e o fim do return de saved no fonte real, achados pela AST. */
+function rf99Points(source: string) {
+  const sf = parse(COMPONENT, source)
+  const button = retryButton(sf)
+  const click = typeof button === 'string'
+    ? undefined
+    : button.openingElement.attributes.properties.find((attribute) => ts.isJsxAttribute(attribute) && attribute.name.getText() === 'onClick')
+  const component = functionsNamed(sf, REVIEW_COMPONENT)[0]
+  const saved = component?.body?.statements.find((statement) => ts.isIfStatement(statement) && flat(statement.expression) === "phase==='saved'")
+  const savedRoot = saved ? descendants(saved).find(ts.isJsxElement) : undefined
+  return { click, savedClose: savedRoot?.closingElement.getStart() }
+}
+
+test('REL-FIX-099 AC1 (C02): o onClick do botão de extração só chama extract(), com o texto em RETRY_CLICKS (C02, C02b, C02c, N07)', () => {
+  // AC5: o handler nomeado reprova por desenho (custo declarado); quem o quiser amplia RETRY_CLICKS na mesma mudança.
+  const source = read(COMPONENT)
+  assert.deepEqual(retryClickProblems(source), [], 'fonte real')
+  assert.deepEqual(retryClickProblems(A3C), [], 'A3C')
+  const click = 'onClick={() => void extract()}'
+  const good: Array<[string, string]> = [
+    ['onClick em bloco', mutate(A3C, click, 'onClick={() => { void extract() }}')],
+    ['onClick em bloco com ponto e vírgula', mutate(A3C, click, 'onClick={() => { void extract(); }}')],
+    ['onClick em duas linhas', mutate(A3C, click, 'onClick={() =>\n          void extract()}')],
+  ]
+  for (const [label, altered] of good) assert.deepEqual(retryClickProblems(altered), [], label)
+  const samples: Array<[string, string, string]> = [
+    ['handler nomeado', mutate(A3C, click, 'onClick={onExtract}'), 'onClick={onExtract}'],
+    ['extract(true)', mutate(A3C, click, 'onClick={() => void extract(true)}'), 'extract(true)'],
+    ['abort() extra (N07)', mutate(A3C, click, 'onClick={() => { void extract(); controllerRef.current?.abort() }}'), 'abort()'],
+    ['dois onClick', mutate(A3C, click, `${click} onClick={() => {}}`), '2 onClick'],
+    ['sem onClick', mutate(A3C, ` ${click}`, ''), '0 onClick'],
+  ]
+  for (const [label, altered, name] of samples) {
+    const problems = retryClickProblems(altered)
+    assertCaughtName(problems, '(k)', name, label)
+    assertFindingShape(problems, ['(k)'], [COMPONENT], [altered], label)
+  }
+  const at = rf99Points(source)
+  const mutants: Array<[string, string, string]> = [
+    ['C02', 'onClick={() => { if (!length) return; void extract() }}', 'if (!length) return'],
+    ['C02b', 'onClick={() => { if (disabled) return; void extract() }}', 'if (disabled) return'],
+    ['C02c', 'onClick={() => { if (!status) return; void extract() }}', 'if (!status) return'],
+    ['N07', 'onClick={() => { void extract(); controllerRef.current?.abort() }}', 'abort()'],
+  ]
+  for (const [label, text, name] of mutants) {
+    const altered = editAt(source, [spanOf(at.click, text)], label)
+    const problems = retryClickProblems(altered)
+    assertCaughtName(problems, '(k)', name, label)
+    assertFindingShape(problems, ['(k)'], [COMPONENT], [altered], label)
+    assert.ok(problems.every((problem) => fixOf(problem).includes('RETRY_CLICKS') && fixOf(problem).includes('na mesma mudança')), `${label}: conserto sem RETRY_CLICKS`)
+  }
+})
+
+test('REL-FIX-099 AC2 (TEST-RF81-01): o return dono do alerta e do botão é o último comando do componente (X01)', () => {
+  // AC5: o return antecipado de COMPONENT_RETURNS segue aceito só sem o alerta e sem o botão; sem o
+  // if (phase === 'saved') no fonte real, o X01 não se monta e este teste cai com "ponto não encontrado pela AST".
+  const source = read(COMPONENT)
+  assert.deepEqual(componentReturnProblems(source, REVIEW_COMPONENT), [], 'fonte real')
+  const inSaved = (block: string) => mutate(mutate(A3C, block, ''), A3C_RETURN,
+    `  if (phase === 'saved') return (\n    <div role="status">\n${block}    </div>\n  )\n${A3C_RETURN}`)
+  const samples: Array<[string, string, string]> = [
+    ['alerta no return de saved', inSaved(A3C_ALERT), '(l)'],
+    ['botão no return de saved', inSaved(A3C_BUTTON), '(k)'],
+  ]
+  for (const [label, altered, tag] of samples) {
+    const problems = componentReturnProblems(altered, 'Tela')
+    assertCaughtName(problems, tag, "no return de if (phase==='saved')", label)
+    assertFindingShape(problems, ['(l)', '(k)'], [COMPONENT], [altered], label)
+  }
+  const at = rf99Points(source)
+  const points = rf81Points(source)
+  const x01 = editAt(source, [spanOf(points.alertBlock, ''), insertBefore(at.savedClose, `${points.alertBlock?.getText()}\n      `)], 'X01')
+  const problems = componentReturnProblems(x01, REVIEW_COMPONENT)
+  assertCaughtName(problems, '(l)', "no return de if (phase==='saved')", 'X01')
+  assertFindingShape(problems, ['(l)', '(k)'], [COMPONENT], [x01], 'X01')
+  assert.ok(problems.every((problem) => fixOf(problem).includes('COMPONENT_RETURNS')), 'X01: conserto sem COMPONENT_RETURNS')
+})
+
+test('REL-FIX-099 AC3 (TEST-RF81-06): a ligação do disabled fora do parâmetro cita só o elemento disabled, dentro de 300 caracteres', () => {
+  // AC5: amostras de padrão longo, o componente renomeado e embrulhado por uma casca com o nome exportado.
+  const source = read(COMPONENT)
+  const points = rf81Points(source)
+  const shell = '\nexport function LocalExtractionReview(props: Props) {\n  return <div hidden><LocalExtractionReviewInner {...props} /></div>\n}\n'
+  const renamed = editAt(source, [spanOf(points.exportKeyword, ''), spanOf(points.component?.name, 'LocalExtractionReviewInner'),
+    insertBefore(source.length, shell)], 'casca')
+  const longPattern = mutate(A3C, 'export function Tela() {',
+    'function TelaInterna({ arquivoDoLaudoSelecionado, imagemDaFotoDoLaudo = null, identificadorDoLaudo, disabled = false, aoSalvar }) {')
+    + 'export function Tela(props) {\n  return <div hidden><TelaInterna {...props} /></div>\n}\n'
+  const samples: Array<[string, string, string, string]> = [
+    ['casca do fonte real', renamed, REVIEW_COMPONENT, 'parâmetro de LocalExtractionReviewInner(): disabled = false'],
+    ['casca do A3C com padrão longo', longPattern, 'Tela', 'parâmetro de TelaInterna(): disabled = false'],
+  ]
+  for (const [label, altered, name, cited] of samples) {
+    const problems = disabledPropOnlyProblems(altered, name)
+    assertCaughtName(problems, '(k)', cited, label)
+    assertFindingShape(problems, ['(k)'], [COMPONENT], [altered], label)
+  }
+  assertFindingShape(rf81Problems(renamed), ['(l)', '(k)'], [COMPONENT], [renamed], 'casca do fonte real, quatro verificadores')
+})
+
+test('REL-FIX-099 AC4 (TEST-RF81-04): rf81Problems traz os achados dos quatro verificadores, na ordem, num mutante com os quatro defeitos', () => {
+  // AC5: cada verificador acusa sozinho um defeito do mutante; tirar um do agregador deixa este teste vermelho.
+  const source = read(COMPONENT)
+  const at = rf99Points(source)
+  const points = rf81Points(source)
+  const four = editAt(source, [
+    spanOf(at.click, 'onClick={() => { if (!length) return; void extract() }}'),
+    insertBefore(points.alertBlock?.getStart(), "<style>{'[role=alert]{display:none}'}</style>\n      "),
+    spanOf(points.disabled, 'disabled={disabled || !length}'),
+    insertBefore(points.mainReturn, 'if (error) return null\n\n  '),
+  ], 'quatro defeitos')
+  const parts: Array<[string, string[], string, string]> = [
+    ['componentReturnProblems', componentReturnProblems(four, REVIEW_COMPONENT), '(l)', 'if (error) return null'],
+    ['styleInjectionProblems', styleInjectionProblems(four), '(l)', '<style>'],
+    ['disabledPropOnlyProblems', disabledPropOnlyProblems(four, REVIEW_COMPONENT), '(k)', 'usa length'],
+    ['retryClickProblems', retryClickProblems(four), '(k)', 'if (!length) return'],
+  ]
+  for (const [label, problems, tag, name] of parts) assertCaughtName(problems, tag, name, label)
+  const all = rf81Problems(four)
+  assert.deepEqual(all, parts.flatMap(([, problems]) => problems), 'rf81Problems difere dos quatro verificadores na ordem')
+  assertFindingShape(all, ['(l)', '(k)'], [COMPONENT], [four], 'quatro defeitos')
+})
````

## Pendências registradas

- **AT2 (vivo):** `if (!length) return` na primeira linha de `extract()` deixa o botão sem efeito e passa em tudo (0/36, `tsc` 0, `eslint` 0). Linha B-150.
- **Fragilidade do X01:** o `099 AC2` monta o X01 a partir do `if (phase === 'saved')`; refatorar a tela de salvo derruba o teste por montagem (declarado no comentário; medido no AT4).
- **`onClick={(): void => void extract()}`** e outras grafias raras reprovam (custo).
- Formas do `@sm` não reproduzidas: o X01 de 2/32 e o 312 do gate.

### Não conferido (`@po`)

- CI, Node fora de v22.23.5, navegador e E2E. O efeito do AT2 na tela foi julgado por leitura (o `return` antes de `setPhase('extracting')`), não executado.
- A proposta de correção do `notEqual` (decisão 7) não foi prototipada.
- A estimativa (0,1 d) é palpite.

## Texto proposto para o plano

**B-125 (implementada; o orquestrador acrescenta no começo da coluna "Tarefa", com PR, data e CI):** `**Implementada pela REL-FIX-099 nos pontos (1), (2), (5) e (7)** (PR e CI a registrar); (6) passou à B-149, (4) à B-150 e (3) à B-151.`

| B-149 | Revisão local do laudo, ponto (6) da B-125 (TEST-RF81-05, low), só teste, em `web/tests/unit/guardrails/leitura-local-erros.test.ts`: `rf81Mutants` monta os 21 mutantes de uma vez, acha o `onClick` do H05 pelo texto e afirma o alerta só em `&&` (`alertRight`); com o `onClick` em bloco ou o alerta em ternário (legítimos pelo AC5 da `REL-FIX-081`) aplicados ao componente, `REL-FIX-081 AC1` a `AC4` caem pela montagem e o `AC5` pelo `assert.notEqual(altered, source, label)` (medido pelo `@po` da `REL-FIX-099`: 7 de 32 em `d7eba56` e 7 de 36 com a `REL-FIX-099`, cada forma). Montar cada mutante sob demanda e achar o `onClick` e o alerta pela AST; no `AC5`, dispensar o `notEqual` só quando o fonte real já tiver a forma da variante, conferido pela AST (dispensa sempre, para dois rótulos, seria afrouxamento; proposta não prototipada). Os testes anteriores à 081 que também caem nessas formas (`REL-FIX-038 AC10`, `REL-FIX-069 AC5`, `REL-FIX-023 AC6 (h)`, `REL-FIX-031 AC3`) ficam fora. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-125 (REL-FIX-099) | 0,1 d (palpite, não medido) | com o `onClick` em bloco e com o alerta em ternário aplicados ao componente em cópia, os testes `REL-FIX-081` ficam verdes pela montagem; os mutantes de hoje seguem mortos pelo verificador; o `notEqual` vale igual no fonte de hoje; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
| B-150 | Revisão local do laudo, ponto (4) da B-125 (TEST-RF81-03, low) e o `return` antecipado dentro de `extract()`, só teste, em `web/tests/unit/guardrails/leitura-local-erros.test.ts`. (1) Botão travado só com o nome `disabled` passa nos verificadores (medido pelo `@po` da `REL-FIX-099` em cópia de `d7eba56`): reatribuição no corpo (`disabled = !file.name.includes('.')`, `tsc` 0, `eslint` 0, 0 de 32), alias (`{ file, file: disabled, ..., disabled: travar = false }` com `disabled: !!disabled` em `canSaveLocalReview`; sem essa troca o `tsc` dá 1 erro; `eslint` 1 aviso; 3 de 32, só montagem e texto igual) e tautologia (`disabled` OU `!disabled` no valor do botão, 1 de 32, só âncora antiga); `{ disabled = true }` passa (INFO-RF81-02, medido pelo `@sm`). Aceitar só `{ disabled }` ou `{ disabled = false }`, nenhuma atribuição a `disabled` e no valor só `disabled`, `(disabled)` e `!!disabled`. (2) AT2 do `@po` da `REL-FIX-099`: `if (!length) return` na primeira linha de `extract()` deixa o botão sem efeito e passa em tudo (`tsc` 0, `eslint` 0, 0 de 36 com a `REL-FIX-099`); prender o começo de `extract()` ou declarar. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-125 (REL-FIX-099) | 0,1 d (palpite, não medido) | testes que falham com cada forma, aplicada ao fonte real pela AST, pelo verificador e não pela montagem, e passam no fonte de hoje; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
| B-151 | Revisão local do laudo, ponto (3) da B-125 (TEST-RF81-02, low), só teste, em `web/tests/unit/guardrails/leitura-local-erros.test.ts`: folha de estilo por caminho indireto passa em tudo; medido pelo `@po` da `REL-FIX-099` em cópia de `d7eba56`: `createElement('style', null, '[role=alert]{display:none}')` irmão do alerta, com `createElement` importado de `react` (`tsc` 0, `eslint` 0, 0 de 32); tag dinâmica com o literal `'style'` e `dangerouslySetInnerHTML` por atributo espalhado (0 de 32, medido pelo `@sm`). Reprovar atributo espalhado, `createElement` e `cloneElement` e os literais `'style'` e `'link'` no componente (0 hoje), com custo declarado (`{...props}` em qualquer elemento reprova), ou só os três últimos, ou declarar; tag montada sem o literal segue sem prova. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-125 (REL-FIX-099) | 0,1 d (palpite, não medido) | testes que falham com as três formas, aplicadas ao fonte real pela AST, pelo verificador, e passam no fonte de hoje; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |

## Dev Agent Record

**Agente:** `@dev` (Dex), 2026-12-15. Worktree `wt-b125`, branch `local/b125`, partindo de `46ea136` (sobre `d7eba56`). Node v22.23.5.

**Diff aplicado, não redigitado.** Bloco extraído da story entre as cercas (`awk`) e aplicado com `git apply`. Conferido por `sha256sum`:

| O quê | Esperado | Medido |
|---|---|---|
| Arquivo de partida | `fd038151...8067` | `fd038151570867222a6d39cc387be0c03ea273f9e59344ae27d9b2a7334e8067` |
| Diff extraído | `27da4dc7...1eec` | `27da4dc76e0caeb4f6d0f809178f8751fafed2e347066bcc582dc2e2def71eec` |
| Arquivo resultante | `ac6b4ff3...062e` | `ac6b4ff37c5928fac2c85e9c611fb03eaf196eead9fc8d8c7ecb6bfd958d062e` |
| `git diff --numstat` | `174 4` | `174 4`; as 4 linhas `-` são as três do cabeçalho da 081 e a do `where` de `disabledPropOnlyProblems` |
| Linhas, `grep -c '^test('` | 3053, 36 | 3053, 36 |

**Base (`d7eba56`, cópia `git archive`):** arquivo 32/32, pasta `guardrails` 1137/1137, `npm test` 2680/2680 com "Piso de cobertura: OK.".

**Gate local (raiz do worktree, com o diff):** `npm run lint` 0; `npm run typecheck` 0; `npm test` **2684/2684**, 0 falha, "Piso de cobertura: OK."; `npm run check:migrations` 0. Arquivo isolado 36/36; pasta `guardrails` 1141/1141 (cópia `git archive` de `f4beb99`). Caracteres invisíveis (Cf, Zs fora de U+0020, CR) no arquivo de teste e na story: 0.

**Mutantes (AC7)**, cada um sozinho numa cópia `git archive HEAD` (`f4beb99`) fora da árvore, arquivo rodado com `node --experimental-strip-types --test`; cópia apagada depois de cada um. Os **18** mutantes da tabela do `@po` (C02, C02b, C02c, N07, X01, X01b, R1 a R5, V1 a V7) estão **mortos** pelo teste `REL-FIX-099` indicado, pelo verificador, nenhum por "ponto não encontrado pela AST":

| # | Arquivo (falhou/36) | Teste `REL-FIX-099` que mata e primeira mensagem |
|---|---|---|
| C02 | 6/36 | AC1, "fonte real": `(k) src/components/lab/LocalExtractionReview.tsx:208: onClick do botão de extração fora de RETRY_CLICKS: onClick={() => { if (!length) return; void extract() }}; conserto: ...` (273 caracteres) |
| C02b, C02c, N07 | 6/36 cada | AC1, "fonte real", `(k)` |
| X01 | 5/36 (ver Divergências) | AC2, "fonte real": `(l) src/components/lab/LocalExtractionReview.tsx:178: o alerta está no return de if (phase==='saved'), não no último comando de LocalExtractionReview(); conserto: ...` (270 caracteres) |
| X01b | 5/36 (ver Divergências) | AC2, "fonte real", `(l)` |
| R1, R2, R3, R4, R5 | 1/36 cada | AC4, "rf81Problems difere dos quatro verificadores na ordem" |
| V1 | 2/36 (`099 AC1`, `AC4`) | AC1, "handler nomeado: o verificador não acusou nada" |
| V2 | 2/36 (`099 AC1`, `AC4`) | AC1, "abort() extra (N07): o verificador não acusou nada" |
| V3 | 1/36 | AC1, "dois onClick: o verificador não acusou nada" |
| V4 | 1/36 | AC2, "alerta no return de saved: o verificador não acusou nada" |
| V5 | 1/36 | AC3, "casca do fonte real: (k) sem citar parâmetro de LocalExtractionReviewInner(): disabled = false" |
| V6 | 2/36 (`081 AC5`, `099 AC1`) | AC1, "onClick em bloco" |
| V7 | 1/36 | AC1, "onClick em bloco com ponto e vírgula" |
| Custo: handler nomeado | 7/36 (`023 AC6 (h)`, `081 AC1` a `AC5`, `099 AC1`) | AC1, "fonte real", `(k)` (reprova por desenho) |
| Legítimo: `onClick` em bloco | 7/36 (`038 AC10`, `069 AC5`, `081 AC1` a `AC5`), nenhum `099` | — |

**Divergências entre a story e a medição:**

- **X01 e X01b: 5/36 na minha forma, 6/36 na do `@po`.** Minha primeira forma tirou o bloco do alerta e deixou a linha em branco que o seguia, sem reindentar; aí `REL-FIX-031 AC3` não cai. Com a forma do `@po` (tira também a linha em branco e reindenta dois espaços) medi **6/36** nas duas posições (`031 AC3`, `069 AC1`, `081 AC1`, `081 AC4`, `081 AC5`, `099 AC2`), igual à tabela. Nas quatro medições o `099 AC2` mata pelo verificador. A diferença é de espaço em branco e está na âncora antiga da `031 AC3`, não no teste novo.
- Nenhuma outra: hashes, `174 4`, 36, 1141, 2684 e as mensagens `:208` e `:178` conferem com a story.

**`[AUTO-DECISION]`** Forma do V1 (o `@po` não fixou o texto) → `if (source.length >= 0) return []` na primeira linha de `retryClickProblems` (motivo: equivalente a "sempre `[]`" sem código inalcançável). V4 → `&& source.length < 0` na condição do último comando (motivo: desliga a regra sem apagar o bloco). R5 → `[...].find((list) => list.length > 0) ?? []`.

**Não conferido (`@dev`):** `tsc` e `eslint` sobre cada mutante (só o arquivo de teste foi rodado); CI; navegador e E2E; CodeRabbit (CLI só no WSL do dono); Node fora de v22.23.5.

## QA Results

**Gate:** CONCERNS, não bloqueante, sem iteração do `@dev` (Quinn, `@qa`, 2026-12-15). Arquivo: `docs/qa/gates/REL-FIX-099-revisao-local-guardrail-onclick-return-de-saved-agregador-e-mensagem-do-disabled-so-teste.yml`. Nenhum item da regra de parada do `@po` acionado.

**Onde medi:** gate local da raiz do worktree (link `web/node_modules` temporário, removido); mutantes e base em cópias `git archive` de `d7eba56` e `b57841d` fora da árvore; Node v22.23.5.

| Conferência | Resultado (execução do `@qa`) |
|---|---|
| Diff contra `d7eba56` | só o arquivo de teste (numstat 174 4) e a story; `web/src`, `.github/`, `supabase/`, `.aiox-core/`, `.claude/` sem diff |
| Texto exato | SHA-256 do arquivo `ac6b4ff3…062e` e do bloco do diff `27da4dc7…1eec` iguais aos fixados; `git diff` do arquivo igual ao bloco byte a byte; 0 caractere invisível |
| Arquivo isolado / pasta `guardrails` | base 32/32 e 1137/1137; cabeça 36/36 e 1141/1141 |
| `npm test` da raiz | base 2680/2680; cabeça 2684/2684, 0 fail, "Piso de cobertura: OK." |
| `lint`, `typecheck`, `check:migrations` | exit 0, exit 0, PASS (45) |
| 18 mutantes da tabela | todos mortos pelo verificador no teste `REL-FIX-099` indicado, contagens iguais à tabela |
| Testes antigos | 32 nomes na ordem; sem `skip`, `todo`, `only`; as 4 linhas removidas são correção de frase (abaixo) |

**Pontos de atenção do orquestrador:** (a) as 4 linhas `-` corrigem frases que ficariam falsas (quem chama os verificadores; C02 deixa de ser limite e passa a ser preso, provado pelo C02 em `099 AC1`; o `where` só cita o elemento, o achado continua) e não afrouxam nada; (b) o cabeçalho novo declara o `return` antecipado dentro de `extract()` "sem prova aqui": verdadeiro (AT2 0/36, `tsc` 0, `eslint` 0); (c) X01 e X01b dão 5/36 na forma do `@dev` e 6/36 na do `@po`, com `099 AC2` caindo pelo verificador nas quatro; nenhuma frase do teste cita contagem, a tabela vale para a forma do `@po`; nenhuma frase falsa; (d) `RETRY_CLICKS` reprova por desenho o handler nomeado e também `() => extract()` e `async () => { await extract() }` (`tsc` 0, `eslint` 0), com mensagem que manda ampliar a lista: custo baixo, falha fechado (OBS-RF99-01).

**Achados (low, vão para a B-157):** TEST-RF99-01, mutante Q10 do `@qa` (aceitar sufixo de `RETRY_CLICKS`) vivo e não equivalente (0/36; testemunha `onClick={() => length > 0 && void extract()}`); OBS-RF99-01, custo do `RETRY_CLICKS` além do handler nomeado não declarado no cabeçalho; OBS-RF99-02, rótulo "três verificadores" do laço do `081 AC4` com o agregador já em quatro (não falso).

**Condição:** CI do PR verde com base do `main` no momento + 4 (COND-RF99-01). Não conferido: CI e Node 22.18.0, mutantes pela suíte inteira, `tsc`/`eslint` na maioria dos mutantes, `check:predeploy`, CodeRabbit.

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-15 | `@sm` (River) | Rascunho (Draft) do item B-125 a partir do gate da `REL-FIX-081`, com as sete formas e os protótipos medidos em cópia de `d7eba56`. |
| 2026-12-15 | `@po` (Pax) | Validada **GO (8/10)**, Draft → Ready. Corte: pontos 1, 2, 5 e 7 aqui; 6, 4 e 3 para B-149, B-150 e B-151. ACs, mutantes e tarefas reescritos; diff exato fixado (SHA-256 do arquivo resultante `ac6b4ff3...`); regra de parada do gate; AT2 vivo registrado. |
| 2026-12-15 | `@dev` (Dex) | Ready → InProgress → InReview. Diff aplicado com `git apply` (SHA-256 do diff e do arquivo conferidos; `174 4`); gate local verde (2684/2684, piso OK); 18 mutantes da tabela mortos; X01 e X01b dão 5/36 sem tirar a linha em branco e 6/36 na forma do `@po` (Dev Agent Record). |
| 2026-12-15 | Quinn (`@qa`) | Gate CONCERNS, não bloqueante, sem iteração: SHA-256 conferidos, 36/36, 2684/2684 com piso OK, lint/typecheck/check:migrations verdes, 18 mutantes da tabela mortos; TEST-RF99-01, OBS-RF99-01 e OBS-RF99-02 para a B-157. QA Results acrescentado; Status mantido em InReview. |
| 2026-12-15 | Orquestrador | Status: InReview → Done. PR #172 mesclado (`d8cdd8e`); CI do PR run `49528283111` (cabeça `3e3942f`), tentativa 1: 11 jobs success e 1 skipped, 2714 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; CI do `main`, run `49529937229` (`d8cdd8e`), tentativa 1, 11 jobs success e 1 skipped, 2714 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; deployment de Production `8565757810` success. Total do CI do PR = base do `main` (2710) + 4. Sobras do gate nas linhas B-149, B-150, B-151 e B-157 do plano |
