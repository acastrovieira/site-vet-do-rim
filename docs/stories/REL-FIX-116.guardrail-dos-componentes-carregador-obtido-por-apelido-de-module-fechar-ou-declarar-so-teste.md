# REL-FIX-116 — Guardrail dos componentes depois da `REL-FIX-106`: o carregador obtido por um apelido de `module` (`const m = module; m.require.bind(m)`) passa; declarar o limite no L10 (2) com duas amostras limpas (Opção B, decisão do `@po`) (só teste)

**Status:** Done (2026-12-15; PR #189, `c0cd651`)
**Tipo:** só teste e comentário de teste (SDC) · **Data:** 2026-12-15
**Origem:** item **B-173** de `docs/plano-conclusao-2026-12.md:223` (linha que começa com `| B-173 |`), aberta pelo gate e pela story da `REL-FIX-106` (B-141, ponto (1); `docs/stories/REL-FIX-106.guardrail-dos-componentes-contagem-do-l10-amostras-da-subida-por-parenteses-e-for-in-e-assinatura-de-metodo-em-tipo-so-teste.md`, seção "Tamanho", e `docs/qa/gates/REL-FIX-106-guardrail-dos-componentes-contagem-do-l10-amostras-da-subida-por-parenteses-e-for-in-e-assinatura-de-metodo-em-tipo-so-teste.yml`, `closure_proposals.linha_b_173`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,1 d (a do plano; palpite, não medido; a Opção B escolhida é menor: ver "Custo medido das duas opções").
**Dependência:** B-141 (`REL-FIX-106`, Done, no `main`).
**Árvore do levantamento:** worktree `wt-b173`, branch `local/b173`, base `bd946b2`. Último commit do arquivo de teste: `bb2a084` (a `REL-FIX-106`); SHA-256 do arquivo na base `c58ca09a379f026006fb1409e9d9237f8e2365b660bb348ef902108fd2c2795f`, igual ao que a 106 fixou (o arquivo não mudou desde então).
**Numeração:** `REL-FIX-116` indicada pelo orquestrador; linhas novas do plano só **B-181** e **B-182** (ver "Textos para o plano").
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `.github/`, sem `supabase/` e sem `.aiox-core/`.** Muda um arquivo de código: `web/tests/unit/guardrails/erros-nos-componentes.test.ts`.
**Como foi conferido:** leitura mais **execução**, em cópias `git archive HEAD` de `bd946b2` fora da árvore (`@sm`: `/tmp/claude-0/s/944647417887/scratchpad/sm-b173/`, com `base`, `candA`, `candB`, `work2` (variante A'), `plant` (amostras plantadas em `src/components/zz/`); `@po`: `/tmp/claude-0/s/944647417887/scratchpad/po-b173/`, com `base`, `fin` (texto fixado), `probe` (sonda)), `web/node_modules` por link só nas cópias, Node v22.23.5. "Arquivo" = o arquivo mais `guardrails-sem-import` (45 testes) com `node --experimental-strip-types --test`; "suíte" = `npm test`.

## Problema

### Em linguagem simples

O projeto tem um teste que lê o código dos componentes como texto e recusa o que poderia esconder o carregador de módulos do Node (o `require`), porque por ele alguém poderia carregar a biblioteca `react-error-boundary`, proibida nos componentes (ela mostraria o motivo do erro na tela). O teste já recusa `module.require` quando usado como valor. Mas basta dar **outro nome** ao `module` (`const m = module`) e usar `m.require.bind(m)` para o carregador passar sem alarme, e o pacote proibido passa junto (`load('react-error-boundary')`). Isso foi medido e funciona de verdade no Node. Hoje **nenhum arquivo do projeto faz isso** (0 casos), então é uma porta aberta sem uso, não um defeito em produção.

A linha B-173 deixa duas saídas: **fechar a porta** (o teste passa a seguir o apelido dentro do arquivo) ou **dizer no cabeçalho do teste que a porta existe** e fixá-la com amostras que "passam", para ninguém achar que está protegida. O `@sm` mediu as duas; o `@po` escolheu **dizer** (Opção B): o cabeçalho deixa de calar a porta, e fechá-la fica para a linha B-181, onde o custo de fechar (o teste passaria a acusar um nome inocente) fica registrado.

### No código (lido na base `bd946b2`; citações reconferidas pelo `@po`)

| O quê | Onde (`web/tests/unit/guardrails/erros-nos-componentes.test.ts`) | Fato |
|---|---|---|
| L10 (2), o comentário de limites | `:17` (uma linha física); o L11 é a `:18` | diz "module.require como valor (receptor por unwrap)" e, em "ficam fora, declarados", ".require como valor em outro receptor"; o apelido de `module` só aparece no motivo do custo ("ler só module deixaria passar `const m = module; const { require: r } = m`") |
| Receptor de `x.require` como valor | `:484` | `if (ts.isIdentifier(receiver) && receiver.text === 'module') loaderBad(node)`, com `receiver = unwrap(node.expression)` |
| Subida da atribuição (B-148 mexe aqui) | `:468-476` (`assignmentTarget`); o laço que lê os nós começa em `:477` | a Opção B não toca código |
| Termos do L10 (2) | `:1885-1887` (`RF89_L10_TERMS`, 11 trechos); `REL-FIX-089 AC4` em `:1954` | cada trecho tem de aparecer **uma** vez no L10 |
| Amostras acusadas / limpas / custos da 089 | `AC1` `:1894` (`3e` `:1909`, `3f` `:1910`, `4a` `:1911`); `AC3` `:1926` (`l6` `:1934`, `c5` `:1944`, `c6` `:1946`) | `assertAccused` pede só que algum problema contenha o motivo; `assertClean` pede lista vazia |
| Números de linha do problema | `AC2` da 089, `:1917` | seis `deepEqual` com o array exato de problemas |

## Estado de hoje, medido (cada afirmação da linha reproduz)

**Base** `bd946b2`: arquivo **42 testes** (`grep -c '^test('`), arquivo mais `guardrails-sem-import` **45/45**; suíte **2748 testes, 0 falhas**, "Piso de cobertura: OK." (`npm test`, exit 0; `@sm` na cópia `base` e `@po` na sua cópia `base`). A linha cita a base `39f2df0` e a story da 106 cita 2714; **2748 é o número de `bd946b2`**; o `main` do dia já tem mais testes (vale "base do `main` + 0").

Plantio do `@sm` em `src/components/zz/` (cópia `plant`, uma amostra por arquivo): `tsc --noEmit` **0** e `eslint src/components/zz` **0** nos 22 arquivos plantados (a1 a a6, n1 a n4, p1, p2, e1, e4 a e8, c0 a c3); JavaScript emitido por `tsc --module commonjs`, alvos ES2017 e ES2022, **entrega o módulo**. Reconferido pelo `@po`: `const m = module; const load = m.require.bind(m)` e `m.require.call(m, ...)` num arquivo `.cjs` rodado no Node devolvem `node:path` (`sep` igual a `"/"`). `errorUseProblems` sobre as fontes do `@sm` (`sm-b173/tools/cases.json`, 25 casos), **reconferido pelo `@po` caso a caso** com a regra da base e com a regra da Opção A:

| Forma (texto, arquivo `.ts`) | Problemas hoje | Com a regra da Opção A |
|---|---|---|
| a1 `const m = module` / `const load = m.require.bind(m)` / `load('node:path')` | 0 | 1 |
| a2 `m.require.call(m, 'node:path')` | 0 | 1 |
| a3 o mesmo apelido dentro de um método | 0 | 1 |
| a4 dentro de um `set` de outro nome (`set go(v)`) | 0 | 1 |
| a5 num membro de enum de outro nome | 0 | 1 |
| a6 numa propriedade `require: (id: string) => unknown` do objeto | 0 | 1 |
| p1 `const load = m.require.bind(m)` e `load('react-error-boundary')` (o dano) | **0** | 1 |
| n1 `const { require: r } = m` | 1 (só pela desestruturação) | 1 |
| n2 `get require()` que devolve o apelido | 1 (só pelo nome) | 2 |
| n3 o mesmo acessor chamado `go` | **0** | 1 |
| n4 interface `Loader { require(id: string): unknown }` que tipa o apelido | 1 (só pelo nome) | 2 |
| p2 `m.require('react-error-boundary')` (chamada direta) | 1 (já reprovava, REL-FIX-041 AC4) | 1 |
| e1 `as NodeModule`, e2 `let m = module`, e3 `m = module` depois, e7 valor padrão de parâmetro, e8 `const l = m.require`, e9 `m.require.bind(m)` como argumento | 0 cada | 1 cada |
| e4 `const o = { m: module }`, e5 `f(module)` com o parâmetro lido, e6 `const [m] = [module]` | 0 cada | **0 cada** |
| c1 `const m = module` numa função e `m.require` de outro `m` (objeto comum) em outra | 0 | **1 (falso positivo)** |
| c0 `m` que não é `module`, c2 `m = module` só com `m.id`, c3 `m.require(x)` direto | 0 cada | 0 cada |

Na cópia `plant` do `@sm`: e9 dá `tsc` TS2345 e e2 e e3 dão `eslint` `prefer-const` (o lint do projeto já barra essas três); as outras formas compilam, passam o lint e entregam o módulo (p1 chega a pedir o pacote, `MODULE_NOT_FOUND`, ou seja, chama o carregador). Esses três resultados de plantio são do `@sm`, não reconferidos.

Caso real: `= module` (regex `(=|,|\()\s*module\s*($|[,;)\]}])`) em **0 linhas** de `web/src`, `web/tests` e `web/scripts`, fora do arquivo de teste (reconferido pelo `@po` na cópia `fin`). Pela varredura por AST do `@sm` (489 arquivos), o identificador `module` fora de nome de propriedade aparece só em `web/tests/unit/guardrails/leitura-local-erros.test.ts:477,516,517,518`, onde é uma variável de texto (nome de módulo importado), fora do alcance do guardrail; em `web/src`: **0**.

### Divergências da linha B-173 do plano

1. A linha foi medida em `39f2df0`; **tudo reproduz em `bd946b2`** (tabela acima). Só a suíte muda.
2. A linha diz "`= module` em 0 linhas de `web/src`, `web/tests`, `web/scripts` e `web/e2e`": **`web/e2e` não existe** (os E2E ficam em `web/tests/e2e`, coberto por `web/tests`). O resultado (0) vale.
3. A linha diz que o apelido "aparece só como `.require como valor em outro receptor`" no L10 (2), e a linha B-141 diz que o ponto (1) "segue declarado no L10 (2)": conferido, esse trecho trata de **outro receptor** (`process.mainModule.require`, `Module.prototype.require.call`), não do apelido de `module`; o apelido só aparece no motivo do custo. Ou seja, o L10 (2) hoje **não diz** que `const m = module; m.require.bind(m)` passa. Esta story corrige essa omissão.

## Sobreposição com as linhas B-148 e B-161 (ficam fora desta story)

Lidas as duas linhas (`docs/plano-conclusao-2026-12.md:198` e `:211`). **Nenhum ponto delas é feito aqui**; o que se sobrepõe é o **arquivo e linhas de texto vizinhas**:

| Linha | O que pede | Onde toca | Colisão com o texto fixado (Opção B) |
|---|---|---|---|
| B-148 | (1) a subida de `assignmentTarget` passa por `as`, `satisfies`, `<T>` e `!`, ou declarar no L10 (2); (2) só registro | código `:468-476`; `AC1` da 089; se a escolha for "declarar", o L10 (2) `:17` e o fim de `RF89_L10_TERMS` | **Textual, não de sentido.** Se a B-148 declarar, mexe na mesma linha física `:17` e no mesmo fim de lista `:1887`: conflito de merge provável, resolvido por rebase. O trecho fixado aqui fala só do apelido de `module`; não cita `assignmentTarget`, `as`, `satisfies` nem `!`, e não diz nada que a B-148 torne falso (por leitura, não medido: a B-148 mexe só em `assignmentTarget`, que lê objeto literal alvo de atribuição, e `const m = module; m.require.bind(m)` não tem esse objeto). Se a B-148 fechar por código, não toca `:17` |
| B-161 | amostras em `RF88_ARGS` (`a34` a `a37` em `:1809-1812`), caminho por `node_modules` e `String.raw` | L11 `:18` (vizinha física da `:17`), `RF88_ARGS`, `L11_TERMS` | **Nenhum trecho em comum.** Só a vizinhança `:17`/`:18` (o git pode marcar conflito por linhas adjacentes, como a 106 registrou); o texto fixado não fala de template, `node_modules` nem `String.raw`, e o `REL-FIX-088 AC4` (termos do L11) segue verde na cópia `fin` |

Ordem: **esta story primeiro**; a B-148 e a B-161 rebaseiam depois, e o `@dev` delas mede de novo o numstat.

## Decisão do `@po`: Opção B (declarar), com medida

Critério do pedido: o guardrail não pode ter frase falsa, e não se cria falso positivo sem necessidade.

| Medida (cópias de `bd946b2`) | Opção A (fechar, seguir o apelido por nome) | Opção B (declarar) | Quem mediu |
|---|---|---|---|
| `numstat` do arquivo de teste | 28 3 | **6 2** | `@sm`; B reconferida pelo `@po` no texto fixado |
| Código de regra novo | 13 linhas e 1 linha trocada (`:484`) | nenhum | `@sm` |
| Formas do apelido fechadas (das 15 sondadas que entregam o carregador) | 12; seguem passando e4, e5, e6 | 0 (as 15 passam, declaradas) | `@po` (tabela acima) |
| Falso positivo novo | **sim**: c1 dá 1 problema com o `m` de outra função que não é `module` | **nenhum** | `@po` |
| Frase falsa no L10 (2) | não, desde que declare também e4, e5 e e6 e o falso positivo | não (o trecho novo é verdadeiro por execução, F-B adiante) | `@po` |
| Caso real hoje | 0 | 0 | `@po` (`= module`), `@sm` (AST) |
| Suíte | 2748/2748 (base + 0) | **2748/2748 (base + 0)**, "Piso de cobertura: OK." | `@sm` (A); `@po` (B, cópia `fin`) |
| Colisão com a B-148 | código ao lado de `assignmentTarget` e amostras no `AC1` | só a linha `:17` e o fim de `RF89_L10_TERMS` | leitura |

**Por quê B.** (1) Com 0 casos reais, o falso positivo da A (c1) é criado **sem necessidade**, o que o critério veda. (2) A A não dispensa a declaração: e4, e5 e e6 seguem passando com ela (medido), então o L10 (2) precisaria declarar o resto do mesmo jeito; a B faz a declaração que as duas exigem e nada além. (3) A B corrige uma omissão real: hoje o L10 (2) não diz que o apelido passa (divergência 3), embora a B-141 tenha dito que o ponto "segue declarado". (4) A B é menor e não toca código vizinho da B-148. **O que se aceita conscientemente:** `load('react-error-boundary')` por apelido simples segue passando, declarado e fixado por amostra; só revisão humana pega até a B-181. A Opção A inteira (desenho e custo) vai para a **B-181**; as formas que nem a A alcança, para a **B-182**.

[AUTO-DECISION] Fechar (A) ou declarar (B)? → B (razão: critério conservador do pedido; falso positivo da A medido e sem necessidade com 0 casos reais; a declaração é necessária nas duas).
[AUTO-DECISION] Teste novo para o apelido (arquivo 43, base + 1)? → não (razão: as amostras cabem no `REL-FIX-089 AC3`, cujo título já é "o que o carregador por apelido deixa passar"; base + 0, como a 106).
[AUTO-DECISION] Comentário da `l7` do `@sm` → reescrito (razão: o AC6-B do rascunho pedia que o comentário dissesse que a amostra vira acusada quando a brecha fechar, e o texto do `@sm` não dizia; e "o acusa" era ambíguo).
[AUTO-DECISION] Trecho do L10 (2) do `@sm` → mantido, com "REL-FIX-116, B-173:" no início do parêntese (razão: rastreio, como os outros trechos citam REL-FIX e B; o trecho contado não muda).

## Valor

O limite deixa de ser silencioso: o cabeçalho diz que o apelido passa e duas amostras impedem que alguém mude a regra sem perceber (cada uma morre por um mutante próprio). Nenhum arquivo real muda de resultado (0 ocorrências de `= module` fora do arquivo de teste).

## Comportamento esperado

Nenhuma mudança do produto. `erros-nos-componentes.test.ts` **não ganha teste novo** (arquivo 42; suíte igual à base do `main` no momento, **base + 0**; 2748 sobre `bd946b2`); ganha duas amostras limpas dentro do `REL-FIX-089 AC3`, um trecho no `RF89_L10_TERMS` (de 11 para 12) e um trecho no L10 (2).

## Critérios de Aceitação

- **AC1 (nenhum teste afrouxado).** `grep -c '^test('` do arquivo **42 antes e depois**; os 42 nomes iguais e na mesma ordem; nenhum `.skip(`, `.todo(` nem `.only(` novo; as linhas existentes de `assertAccused` e `assertClean` iguais (a lista de limpas do `REL-FIX-089 AC3` só **cresce**); `RF89_L10_TERMS` com os 11 antigos intactos e na mesma ordem; `REL-FIX-083 AC4`, `REL-FIX-088 AC4` e `REL-FIX-089 AC2` verdes sem edição de asserção; nenhuma regra de `errorUseProblems` muda.
- **AC2 (arquivos reais).** `web/src`, `web/package.json` e os dois `package-lock.json` sem diff; `REL-FIX-027 AC8/AC10` (a varredura real) verde; `guardrails-sem-import` verde.
- **AC3 (gate).** `npm run lint`, `npm run typecheck` e `npm test` verdes da raiz; suíte **base do `main` + 0** (2748 sobre `bd946b2`); "Piso de cobertura: OK."; `npm run check:migrations` verde. `git diff --name-only` contra a base: o arquivo de teste e a story; `web/src` e `.github/` sem diff.
- **AC4 (higiene).** Dados sintéticos, sem PII; nenhum caractere invisível literal no arquivo nem na story (Cf, Zs fora de U+0020, CR).
- **AC5 (declarar; B-173 "seguem declarados no L10 (2) com amostra limpa").** O texto fixado adiante entra **exatamente**: arquivo final com SHA-256 `4ec446760ddaad8c65e93dc69c89a6c9f81c91fd89764d70ca9fb1a9c15d5754` sobre `bd946b2` e numstat `6 2` (depois de rebase: as 6 linhas adicionadas e o trecho inserido na `:17` idênticos aos fixados). `l7` e `l7b` limpas; o trecho novo aparece uma vez no L10 (2).
- **AC6 (mutantes).** MB1 a MB7 (tabela adiante) morrem na cabeça, 1/45 cada; MB2, MB5, MB6 e MB7 vivos na base (0/45 cada).
- **AC7 (custos intactos).** n1, n2 e n4 seguem com 1 problema; `c5`, `1d`, `1e`, `c6`, `c6b`, `c7`, `c8`, `c9` sem edição.

## Texto fixado (exato)

Três trocas, sobre `bd946b2`, só em `web/tests/unit/guardrails/erros-nos-componentes.test.ts`.

**1. L10 (2), `:17`.** Na única ocorrência de `Module.prototype.require.call), o pacote em variável (L8)`, inserir logo depois de `Module.prototype.require.call), ` (com o espaço) o texto:

```text
o apelido de module (REL-FIX-116, B-173: const m = module; const load = m.require.bind(m) e load(pacote) passam, como m.require.call(m, pacote); const { require: r } = m e o acessor get require() que devolve o apelido reprovam só pelo nome), 
```

(termina em vírgula e um espaço U+0020; o resto da linha fica igual).

**2 e 3. `RF89_L10_TERMS` e `REL-FIX-089 AC3`**, diff esperado:

```diff
@@ -1884,7 +1884,8 @@ test('REL-FIX-088 AC4: o comentário de limites diz o que a REL-FIX-088 fecha e
 /** Trechos que o L10 (2) tem de trazer (cada um aparece uma vez no L10). */
 const RF89_L10_TERMS = ['espalhamento de array ou de objeto', 'const m = module; const { require: r } = m', 'set require(v)', 'get require() que o devolve', 'REL-FIX-089', 'B-130',
   'const { require: r } = rules', 'porque a regra não lê de onde vem o valor', 'a ligação chamada require (const { require } = props)', 'assinatura de método em tipo (interface e tipo literal)',
-  'isentar o nome em assinatura de método em tipo, acessor ou membro de enum']
+  'isentar o nome em assinatura de método em tipo, acessor ou membro de enum',
+  'const load = m.require.bind(m) e load(pacote) passam']
 const RF89_PKG = "'react-error-boundary'"
 /** Destino das atribuições desestruturadas (membro de objeto, para o prefer-const do lint ficar quieto). */
 const RF89_BOX = 'const box: { r?: (id: string) => unknown } = {}\n'
@@ -1933,6 +1934,9 @@ test('REL-FIX-089 AC3: o que o carregador por apelido deixa passar, e os custos
     ['l5 objeto espalhado fora do alvo de atribuição', RF41_MODULE, 'let p = {}\np = { ...{ require: 1 } }\nexport const o = { ...{ require: 1 }, p }\n'],
     ['l6 método e propriedade chamados require', RF41_MODULE,
       'export const o = { require() { return 1 } }\nexport class C { require() { return 1 } }\nexport class D { require = true }\nexport type T = { require: boolean }\n'],
+    // l7 e l7b: o apelido de module entrega o carregador e passa (limite declarado no L10 (2), B-173); viram acusadas quando a brecha for fechada (B-181). A desestruturação (c5) e o acessor (1d) acusam o apelido só pelo nome require.
+    ['l7 const m = module; const load = m.require.bind(m); load(pacote)', RF41_MODULE, `const m = module\nconst load = m.require.bind(m)\nexport const x = load(${RF89_PKG})\n`],
+    ['l7b m.require.call(m, pacote)', RF41_MODULE, `const m = module\nexport const x = m.require.call(m, ${RF89_PKG})\n`],
   ])
   // Custos aceitos (L10 (2)): reprovam, com o motivo do carregador; o objeto de onde vem a propriedade não é lido.
   assertAccused([
```

**Resultado medido pelo `@po`** (cópia `fin`, texto aplicado por script com escapes): numstat `6 2`; SHA-256 do arquivo `4ec446760ddaad8c65e93dc69c89a6c9f81c91fd89764d70ca9fb1a9c15d5754`; 42 testes, nomes iguais; arquivo 45/45; suíte **2748/2748**, "Piso de cobertura: OK.", exit 0; `npm run lint` 0, `npm run typecheck` 0, `npm run check:migrations` PASS (46 arquivos ativos), todos da raiz da cópia; 0 caracteres invisíveis. Títulos das amostras: `l7 const m = module; const load = m.require.bind(m); load(pacote)` e `l7b m.require.call(m, pacote)`.

### Frases, com a verdade conferida por execução (`@po`)

| # | Frase | Verdade conferida por |
|---|---|---|
| F-B | "o apelido de module (REL-FIX-116, B-173: const m = module; const load = m.require.bind(m) e load(pacote) passam, como m.require.call(m, pacote); const { require: r } = m e o acessor get require() que devolve o apelido reprovam só pelo nome)" | a1, a2, p1: 0 problemas; n1: 1; n2: 1 e n3 (o mesmo acessor chamado `go`): 0, ou seja, só o nome reprova; a1 e a2 entregam o módulo no Node (`.cjs`) |
| F-C | comentário da `l7`: "entrega o carregador e passa"; "A desestruturação (c5) e o acessor (1d) acusam o apelido só pelo nome require" | `l7`/`l7b` limpas (45/45); c5 e 1d acusadas na base; n3 (sem o nome) 0 |
| F-D | comentário da `l7`: "viram acusadas quando a brecha for fechada (B-181)" | MB5 (a regra da Opção A, desenho da B-181) mata pelo `REL-FIX-089 AC3` |

### Mutantes, lista fechada (arquivo mais `guardrails-sem-import`, 45 testes; uma troca por vez; falhas/45; medidos pelo `@po`)

| Id | Troca | Base `bd946b2` | Cabeça (`fin`) | Quem mata |
|---|---|---|---|---|
| MB1 | `load(pacote) passam, como` vira `load(pacote) passa#, como` no L10 | não se aplica (trecho não existe) | 1/45 | `REL-FIX-089 AC4` |
| MB2 | receptor `=== 'module'` passa a `=== 'module' \|\| === 'm'` | **0/45 (vivo)** | 1/45 | `REL-FIX-089 AC3` |
| MB3 | tirar o trecho novo do L10 | não se aplica | 1/45 | `REL-FIX-089 AC4` |
| MB4 | trecho novo do L10 duas vezes | não se aplica | 1/45 | `REL-FIX-089 AC4` |
| MB5 | regra da Opção A (bloco `moduleNames` e `moduleNames.has(receiver.text)`) | **0/45 (vivo)** | 1/45 | `REL-FIX-089 AC3` |
| MB6 | a regra segue `m` só quando o acesso é seguido de `.call` (mata só a `l7b`) | **0/45 (vivo)** | 1/45 | `REL-FIX-089 AC3` |
| MB7 | a regra segue `m` só quando o acesso é seguido de `.bind` (mata só a `l7`) | **0/45 (vivo)** | 1/45 | `REL-FIX-089 AC3` |

Script: `/tmp/claude-0/s/944647417887/scratchpad/po-b173/tools/mut.py` (restaura o arquivo no fim; SHA-256 conferido igual depois). MB6 e MB7 provam que cada amostra é necessária. Nenhum mutante fora da lista conta para o veredito.

### Regra de parada do gate do `@qa` (fixada pelo `@po`)

1. **Confere e para (PASS):** SHA-256 do arquivo igual ao fixado e numstat `6 2` (ou, depois de rebase, as 6 linhas adicionadas e o trecho da `:17` idênticos aos fixados); 42 nomes de `test(` iguais e na mesma ordem; MB1 a MB7 como na tabela; F-B a F-D verdadeiras por execução (sonda: a1, a2, p1 0; n1, n2 1; n3 0); `lint`, `typecheck`, `test` (base do `main` + 0, "Piso de cobertura: OK.") e `check:migrations` verdes; 0 invisíveis.
2. **Vira linha nova, sem iteração (teto do veredito: CONCERNS):** outra forma do apelido que entregue o carregador e passe (vai para a B-181 ou a B-182 se couber nelas; senão, linha nova); mutante fora da lista vivo; mutante equivalente; achado da área da B-148 ou da B-161; melhoria de redação sem frase falsa.
3. **Itera (volta ao `@dev`):** texto diferente do fixado sem justificativa de rebase; frase falsa por execução (F-B a F-D); mutante da lista com resultado diferente do da tabela; teste existente afrouxado ou asserção existente editada; diff fora do arquivo de teste e da story; gate vermelho; caractere invisível.
4. **Máximo de 2 iterações.** Se o item 3 persistir depois da 2ª, veredito FAIL e volta ao `@po`. Sem achado do item 2, o veredito pode ser PASS; com achado do item 2, no máximo CONCERNS.

## Textos para o plano (o `@po` não edita o plano; uma linha física cada, 7 barras)

Linha **B-173** inteira (substitui a linha atual `:223`; o texto original segue sem edição depois de "Texto original da linha:"; o orquestrador troca `{PR}`, `{merge}` e `{CI}`):

```text
| B-173 | **Implementada pela REL-FIX-116 (decisão do `@po`: declarar; o limite fica dito no L10 (2) e fixado por duas amostras limpas)** (PR {PR}, merge {merge}, CI do PR {CI}; story `REL-FIX-116`, GO do `@po`; muda só `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (previsto +6 −2 e SHA-256 `4ec446760ddaad8c65e93dc69c89a6c9f81c91fd89764d70ca9fb1a9c15d5754` sobre `bd946b2`; vale o numstat do `@dev` depois de rebase) e a story; `web/src` sem diff; sem teste novo (arquivo 42, suíte igual à base do `main` mais 0); o L10 (2) passa a dizer que `const m = module; const load = m.require.bind(m)` e `load(pacote)` passam, como `m.require.call(m, pacote)`; `l7` e `l7b` entram como limpas no `REL-FIX-089 AC3` e o `AC4` da 089 passa de 11 para 12 trechos; seguir o apelido por nome (fecha 12 de 15 formas sondadas, com falso positivo por nome) vai para a B-181; array, objeto e parâmetro de função, que nem essa regra alcança, vão para a B-182). Texto original da linha: Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-106` (B-141), só teste: o carregador obtido por um apelido de `module` passa no guardrail; no L10 (2) aparece só como ".require como valor em outro receptor" e, no custo, como `const m = module; const { require: r } = m`. Medido pelo `@sm` da B-141 em cópia de `39f2df0` (plantio em `src/components/zz/` com `tsc --noEmit` 0 e `eslint` 0, JavaScript em CommonJS com alvos ES2017 e ES2022 entregando o módulo, `errorUseProblems` com 0 problemas em cada): `const m = module; const load = m.require.bind(m)` e `load(pacote)`; `m.require.call(m, pacote)`; o mesmo apelido dentro de um método, de um `set` de outro nome e de um membro de enum de outro nome; e numa propriedade `require: (id: string) => unknown`. É por ele que o L10 (2) mantém reprovados, como custo, a desestruturação de `require` de qualquer objeto e o nome `require` em assinatura de método em tipo, acessor e membro de enum: isentá-los deixaria passar `const { require: r } = m`, `get require()` que o devolve e a interface que o tipa (1 problema cada hoje, só pelo nome; reconferido pelo `@po` da B-141: `get require()` que devolve o apelido dá 1 e o mesmo acessor com outro nome dá 0). Caso real hoje: 0 (`= module` em 0 linhas de `web/src`, `web/tests`, `web/scripts` e `web/e2e`, fora do arquivo de teste; medido pelo `@sm`). Conserto candidato: seguir o apelido no arquivo (`const m = module`, sem reatribuição) e tratar `m` como `module` no receptor e na desestruturação, e só depois reduzir os custos do L10 (2); ou manter declarado, com as formas medidas como amostra limpa no `REL-FIX-089 AC3` e a frase do L10 (2) dizendo que passam. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-141 (REL-FIX-106) | 0,1 d (palpite, não medido) | `const m = module` com `m.require` como valor e `const { require: r } = m` reprovam, ou seguem declarados no L10 (2) com amostra limpa; se algum custo do L10 (2) for reduzido, as formas que entregam o carregador pelo apelido seguem acusadas; zero ocorrências no código de hoje, sem exceção nova; sem teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

Linhas novas, só **B-181** e **B-182**:

```text
| B-181 | Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-116` (B-173), só teste: o carregador obtido por um apelido simples de `module` passa no guardrail e fica declarado no L10 (2), com `l7` e `l7b` limpas no `REL-FIX-089 AC3` (decisão do `@po` da B-173: declarar). Opção medida e não escolhida (cópias `git archive` de `bd946b2`): seguir o apelido por nome no arquivo (`const`, `let` ou `var` com inicializador `module` subindo os embrulhos de `unwrap`, atribuição simples `m = module` e valor padrão de parâmetro, repetido até o conjunto não crescer) e testar o receptor de `x.require` como valor contra esse conjunto; das 15 formas sondadas que entregam o carregador e dão 0 problemas hoje, fecha 12 (1 problema cada: `m.require.bind(m)` e `load(pacote)`, `m.require.call(m, pacote)`, dentro de método, de `set` e de membro de enum de outro nome, propriedade `require: (id: string) => unknown`, `as NodeModule`, `let`, atribuição depois, valor padrão de parâmetro, `const l = m.require` e `m.require.bind(m)` como argumento; reconferido pelo `@po`); custo medido: falso positivo por nome, sem escopo (`export function f() { const m = module; return typeof m.id }` com `export function g() { const m = { require: 1 }; return m.require }` dá 1 problema, embora o `m` de `g` não seja `module`); numstat previsto pelo `@sm` +28 −3, suíte base + 0. Caso real hoje: 0 (`= module` em 0 linhas de `web/src`, `web/tests` e `web/scripts`, fora do arquivo de teste). Conserto candidato: essa regra com o falso positivo declarado no L10 (2) e amostra de custo, ou a mesma regra resolvendo o nome pelo escopo (declaração mais próxima) para não acusar `g`. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-173 (REL-FIX-116) | 0,1 d (palpite, não medido) | `l7` e `l7b` passam de limpas a acusadas por decisão do `@po`, com o trecho do L10 (2) reescrito e contado no `REL-FIX-089 AC4`; o falso positivo por nome resolvido pelo escopo ou declarado com amostra de custo; nenhum custo do L10 (2) reduzido; zero ocorrências no código de hoje, sem exceção nova; sem teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

```text
| B-182 | Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-116` (B-173), só teste: o apelido de `module` que não é ligação simples passa no guardrail hoje e também com a regra que segue o apelido por nome (B-181): `const o = { m: module }` com `o.m.require.bind(o.m)`, `function f(n: NodeModule) { return n.require.bind(n) }` com `f(module)` e `const [m] = [module]` com `m.require.bind(m)` (0 problemas em `errorUseProblems` nas duas regras, reconferido pelo `@po` da B-173 em cópias de `bd946b2`; `tsc --noEmit` 0, `eslint` 0 e JavaScript em CommonJS, ES2017 e ES2022, entregando o módulo, medido pelo `@sm`); hoje cabem no trecho genérico "o apelido de module" do L10 (2). Variante medida pelo `@sm`: reprovar o identificador `module` usado como valor fora de receptor de acesso e de nome de propriedade fecha as três, mas quebra o `REL-FIX-089 AC2` (dois dos seis `deepEqual` ganham um problema na linha do `module`, o que obriga editar asserção existente) e reprova também `const m = module; m.id`. Caso real hoje: 0 (`module` como valor em 0 ocorrências de `web/src`, varredura por AST do `@sm`). Conserto candidato: depois da B-181, seguir também objeto, array e parâmetro; ou a variante com o `AC2` editado por decisão do `@po`; ou declarar as três por nome no L10 (2) com amostra limpa. Baixíssima prioridade | `@sm` `@po` `@dev` `@qa` | B-173 (REL-FIX-116); B-181 se o conserto seguir o apelido | 0,1 d (palpite, não medido) | as três formas reprovam com `LOADER_PROBLEM`, ou ficam declaradas por nome no L10 (2) com amostra limpa contada no `REL-FIX-089 AC4`; zero ocorrências no código de hoje, sem exceção nova; sem teste existente afrouxado (editar o `AC2` só por decisão do `@po`); `lint`, `typecheck` e `test` verdes |
```

## Tarefas

- [x] `@po` escolhe a opção (B), fixa o texto exato, os mutantes e a regra de parada, e tira da story o desenho da opção não escolhida (registrado na B-181).
- [x] `@dev` escreve primeiro as amostras `l7` e `l7b` e mede MB2 vivo na base sem elas e morto com elas; depois aplica o trecho do L10 (2) e o termo novo, e confere o SHA-256 fixado (AC5).
- [x] `@dev` mede MB1 a MB7 e roda `lint`, `typecheck`, `test` e `check:migrations` da raiz; varre invisíveis; atualiza a File List.
- [ ] Orquestrador refaz o `numstat` depois do rebase, se B-148 ou B-161 entrarem primeiro.

## Riscos

- **Brecha aberta e declarada:** `load('react-error-boundary')` por apelido de `module` passa; o L10 (2) diz; só revisão humana pega até a B-181. 0 casos hoje.
- **Colisão com B-148 e B-161** na `:17`, no fim de `RF89_L10_TERMS` e na lista de limpas do `AC3`: conflito de merge, não de comportamento; rebase.
- **Contagem por trecho frágil:** uma edição legítima futura do L10 (2) que reescreva o trecho contado obriga a mexer no teste (preço de provar o comentário, como na 106). A B-181, ao fechar, reescreve o trecho por decisão.

## Fora de escopo

- As linhas **B-148** e **B-161**: o mesmo arquivo, outros pontos.
- Fechar a brecha (Opção A): B-181. Objeto, array e parâmetro de função, e a variante A': B-182. Resolver o apelido por escopo: B-181.
- Reduzir os custos do L10 (2): `n1`, `n2` e `n4` seguem reprovando pelo nome.
- Qualquer mudança em `web/src`, em regra de `errorUseProblems`, em outro guardrail, em `.github/` ou no L11.

## Não conferido

- **CI** e Node 22.18.0 do CI (aqui v22.23.5); CodeRabbit (só no WSL do dono).
- Plantio em `src/components/zz/` (`tsc`, `eslint`, emissão ES2017/ES2022) das formas a3 a a6, e1 a e9, n1 a n4: só do `@sm`; o `@po` rodou no Node só a1 e a2 (`.cjs`).
- Variante A' (quebra do `REL-FIX-089 AC2`, `m.id` reprovado) e varredura por AST de 489 arquivos: só do `@sm`.
- numstat 28 3 e suíte da Opção A: só do `@sm` (o `@po` mediu a regra da A como mutante MB5 e na sonda).
- Colisão real de merge com B-148 e B-161 (as duas não têm texto aplicado); só leitura.
- A suíte no `main` de hoje (2751 testes, segundo o orquestrador): o `@po` mediu só sobre `bd946b2` (2748); vale "base do `main` + 0".
- Turbopack/`next build` sobre as formas.

## Perguntas ao dono

Nenhuma bloqueante (sem valor clínico nem produção). Informativa: a porta do apelido de `module` fica aberta e declarada; se o dono preferir fechá-la já, a B-181 tem o desenho medido e o custo (um nome inocente passaria a ser acusado).

## Invariantes respeitados

Só teste e comentário de teste. Nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/` nem `.claude/CLAUDE.md`; `docs/plano-conclusao-2026-12.md` e `docs/STATUS.md` sem edição. Sem PII (amostras sintéticas). Migrations intactas. Artigo IV: cada AC rastreia a B-173 ("seguem declarados no L10 (2) com amostra limpa"); as frases que vão para o `main` são verdadeiras por execução (F-B a F-D).

## File List

Prevista e realizada (`@dev`, `git diff --name-only bd946b2`):

- `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (`l7`, `l7b`, 1 trecho em `RF89_L10_TERMS` e 1 trecho no L10 (2); nenhum teste novo; numstat `6 2` sobre `bd946b2`; commit `ddb26ba`)
- `docs/stories/REL-FIX-116.guardrail-dos-componentes-carregador-obtido-por-apelido-de-module-fechar-ou-declarar-so-teste.md` (esta story)

## Dev Agent Record

**Agente:** Dex (`@dev`), 2026-12-15, worktree `wt-b173`, branch `local/b173`, cabeça de partida `142a481`, base `bd946b2`, Node v22.23.5.

**IDS:** ADAPT. Nenhum arquivo novo no repositório; o texto veio da própria story (seção "Texto fixado"). Script de aplicação próprio fora da árvore (`/tmp/claude-0/s/944647417887/scratchpad/dev-b173/tools/apply.py`): lê o bloco `text` e o bloco `diff` da story, aplica os hunks por troca exata (cada trecho antigo aparece 1 vez) e insere o trecho do L10 (2) depois de `Module.prototype.require.call), `. Story e arquivo sem NBSP nem outro invisível antes da aplicação (varredura Python: 0 e 0). Mutantes com o script do `@po` (`po-b173/tools/mut.py`, lido antes; só troca texto, roda o arquivo mais `guardrails-sem-import` e restaura).

**Ordem pedida na tarefa (amostras primeiro):** cópia `git archive bd946b2` só com o hunk de `l7`/`l7b` (`dev-b173/samp`): MB2 1/45 (morto, `REL-FIX-089 AC3`); na cópia `base` sem as amostras MB2 0/45 (vivo). MB5, MB6 e MB7: 0/45 na base, 1/45 na `samp`.

**Resultado (medido):**

- SHA-256 do arquivo no worktree: `4ec446760ddaad8c65e93dc69c89a6c9f81c91fd89764d70ca9fb1a9c15d5754` (igual ao fixado); `git diff --numstat bd946b2`: `6 2`; `grep -c '^test('` 42; nomes dos 42 iguais e na mesma ordem (`diff` vazio contra a base); o trecho `const load = m.require.bind(m) e load(pacote) passam` aparece 2 vezes no arquivo (1 no L10 (2), 1 em `RF89_L10_TERMS`).
- Arquivo mais `guardrails-sem-import` na cópia `dev-b173/head` (SHA igual): 45/45.
- Mutantes (falhas/45), base `bd946b2` × cabeça: MB1 não se aplica × 1 (`REL-FIX-089 AC4`); MB2 0 × 1 (`AC3`); MB3 não se aplica × 1 (`AC4`); MB4 não se aplica × 1 (`AC4`); MB5 0 × 1 (`AC3`); MB6 0 × 1 (`AC3`); MB7 0 × 1 (`AC3`). Igual à tabela do `@po`. SHA-256 do arquivo da cópia igual depois do script.
- Gate da raiz do worktree (link temporário para `node_modules`, removido antes do commit): `npm run lint` exit 0; `npm run typecheck` exit 0; `npm test` exit 0, 2748 testes, 2748 pass, 0 fail, "Piso de cobertura: OK." (base `bd946b2` + 0); `npm run check:migrations` exit 0, "Migration integrity PASS: 46 active file(s)".
- Invisíveis (Cf, Zs fora de U+0020, CR) no arquivo de teste e na story, depois das edições: 0 e 0.

**Não conferido pelo `@dev`:** CI e Node 22.18.0; CodeRabbit (só no WSL do dono); a suíte no `main` de hoje (medido só sobre `bd946b2`); rebase sobre B-148/B-161; as sondas F-B a F-D (a1, a2, p1, n1, n2, n3) não foram refeitas pelo `@dev`, só os mutantes e a suíte; plantio em `src/components/zz/` e emissão CommonJS (do `@sm`/`@po`).

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Meta e contexto | PASS | meta, origem B-173 com linha, dependência, valor |
| 2. Guia técnico | PASS | arquivo, linhas da base, duas opções com `numstat` medido |
| 3. Referências | PASS | plano `:223`, `:198`, `:211`; story e gate da 106; linhas do arquivo conferidas |
| 4. Auto-contenção | PARTIAL | escolha A ou B, texto exato e regra de parada eram decisão do `@po` |
| 5. Testabilidade | PASS | mutantes e números medidos |
| 6. CodeRabbit | N/A | só roda no WSL do dono |

## Validação do `@po` (10 pontos, `validate-next-story`)

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Título claro | PASS | diz o achado e a saída escolhida |
| 2 | Descrição completa | PASS | "Em linguagem simples" para o dono; código com `arquivo:linha` reconferido (`:17`, `:18`, `:468-477`, `:484`, `:1885-1887`, `:1894`, `:1909-1911`, `:1917`, `:1926`, `:1934`, `:1944`, `:1946`, `:1954`; plano `:198`, `:211`, `:223`; `leitura-local-erros.test.ts:477,516-518`) |
| 3 | AC testáveis | PASS | AC1 a AC7 com número, SHA-256 e mutante |
| 4 | Escopo IN/OUT | PASS | um arquivo de teste; fora: B-148, B-161, B-181, B-182 |
| 5 | Dependências | PASS | B-141 (Done); ordem com B-148/B-161 |
| 6 | Estimativa | PASS | 0,1 d (palpite do plano, declarado) |
| 7 | Valor | PASS | limite deixa de ser silencioso |
| 8 | Riscos | PASS | brecha declarada, colisão textual, contagem frágil |
| 9 | Critério de pronto | PASS | AC5 (SHA e numstat), regra de parada com máximo de 2 iterações |
| 10 | Alinhamento com a fonte | PASS | critério de pronto da B-173 ("seguem declarados no L10 (2) com amostra limpa"); divergências 1 a 3 registradas |

**Veredito: GO, 10/10.** Ajustes do `@po` sobre o rascunho: decisão B; comentário da `l7` reescrito (o do `@sm` não cumpria o AC6-B dele); "REL-FIX-116, B-173:" no trecho do L10; mutantes MB3 a MB7 acrescentados; linhas B-181 (opção não escolhida) e B-182 (formas que nem a A alcança) reescritas para a escolha B; tabela de formas reconferida caso a caso (25 casos, base e regra da A).

## QA Results

**Gate: CONCERNS (não bloqueante, iteração 0, sem retorno ao `@dev`).** Quinn (`@qa`), 2026-12-15, cabeça `702cba6`, base `bd946b2`. Arquivo de gate: `docs/qa/gates/REL-FIX-116-guardrail-dos-componentes-carregador-obtido-por-apelido-de-module-fechar-ou-declarar-so-teste.yml`. Cópias `git archive` em `/tmp/claude-0/s/944647417887/scratchpad/qa-b173/` (`base`, `head`, `probe`, `run`), ferramentas próprias em `/tmp/claude-0/s/944647417887/scratchpad/qa-b173/tools/` (nenhum script de outro agente reaproveitado); Node v22.23.5.

**Regra de parada do `@po`, passo 1 (conferido por execução):**

| Item | Medido pelo `@qa` |
|---|---|
| SHA-256 do arquivo de teste | `4ec446760ddaad8c65e93dc69c89a6c9f81c91fd89764d70ca9fb1a9c15d5754` (igual ao fixado); reconstruído por script próprio a partir dos blocos da story sobre a base: mesmo SHA-256 |
| Diff sobre `bd946b2` | arquivo de teste `6 2`, story `301 0`; nenhum outro arquivo |
| Testes do arquivo | 42 na base e na cabeça, nomes iguais e na mesma ordem; 0 `.skip(`/`.todo(`/`.only(`; arquivo mais `guardrails-sem-import` 45/45 nos dois |
| Mutantes MB1 a MB7 (script próprio) | cabeça: 1/45 cada (MB1, MB3, MB4 no `REL-FIX-089 AC4`; MB2, MB5, MB6, MB7 no `AC3`; MB6 cai na `l7b`, MB7 na `l7`). Base: MB2, MB5, MB6, MB7 0/45; MB1, MB3, MB4 não se aplicam. Igual à tabela |
| F-B | verdadeira: a1, a2, p1 e p1b 0 problemas; `const { require: r } = m` 1 (e com `rules` no lugar de `m`, 1: só o nome); `get require()` que devolve o apelido 1, o mesmo acessor chamado `go` 0; a1 e a2 em `.cts` no Node entregam `node:path` |
| F-C | verdadeira: `l7` e `l7b` limpas, `c5` e `1d` acusadas, só pelo nome (sondas acima) |
| F-D | verdadeira: com a regra da Opção A (MB5), o `REL-FIX-089 AC3` falha; p1 e p1b dão 1 cada |
| Gate local (cópia `head`, da raiz) | `lint` 0, `typecheck` 0, `npm test` 2748/2748 (base `bd946b2` + 0), "Piso de cobertura: OK.", `check:migrations` PASS (46) |
| Higiene | 0 invisível (Cf, Zs fora de U+0020, CR) no teste e na story; sem PII nas linhas adicionadas |

**Passo 2 (sem iteração, teto CONCERNS):** `TEST-RF116-01` (low): cinco variantes do apelido fora das 15 sondadas também entregam o carregador e passam (0 problemas): `m?.require.bind(m)`, `(m as NodeModule).require.bind(m)`, `m.require.apply(m, [pacote])`, `const m = (module)` e o apelido do apelido (`const n = m`). Plantadas em `src/components/zz/` de cópia: `tsc` 0 e `eslint` 0; no Node entregam o módulo. O L10 (2) declara "o apelido de module" de forma genérica, então não há frase falsa. Com a regra da Opção A as cinco dão 1 problema cada: cabem na **B-181**, sem linha nova (B-187 não usada).

**Passo 3:** nada acionado.

**Linhas B-181 e B-182 conferidas** com fontes reescritas pelo `@qa`: 12 de 15 formas fechadas pela regra da A, e4 a e6 não, c1 falso positivo; `= module` em 0 linhas. Textos em `closure_proposals` do gate, cópia exata dos do `@po` (uma linha física, 7 barras cada).

**Condições:** rebase e CI com base do `main` + 0 (COND-RF116-01); B-173, B-181 e B-182 no plano no mesmo PR (COND-RF116-02).

**Não conferido pelo `@qa`:** CI e Node 22.18.0; `npm test` na base (2748 é número da story); emissão CommonJS por `tsc` (só `.cts` no Node); plantio de a3 a a6, e1 a e9, n1 a n4 (só do `@sm`); variante A' da B-182 e varredura por AST; conflito real com B-148 e B-161; números livres B-181, B-182 e B-187 só no plano de `bd946b2`; CodeRabbit (só no WSL do dono).

Gate: CONCERNS → docs/qa/gates/REL-FIX-116-guardrail-dos-componentes-carregador-obtido-por-apelido-de-module-fechar-ou-declarar-so-teste.yml

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Rascunho (Draft) da `REL-FIX-116`, item B-173 do plano, sobre `bd946b2`: Opção A (seguir o apelido, `numstat` 28 3, 12 mutantes mortos) e Opção B (declarar, `numstat` 6 2, 2 mutantes mortos, 1 vivo na base); suíte 2748 (base + 0) nas duas; sobreposição com B-148 e B-161; linhas B-181 e B-182 propostas | River (`@sm`) |
| 2026-12-15 | 0.2.0 | Validated GO (10/10) — Status: Draft → Ready. Decisão: Opção B (declarar); texto exato fixado (SHA-256 `4ec44676…5754`, numstat 6 2), mutantes MB1 a MB7 medidos, regra de parada (máx. 2 iterações, teto CONCERNS para linha nova), linhas B-173, B-181 e B-182 | Pax (`@po`) |
| 2026-12-15 | 0.3.0 | Implementada pelo `@dev`: texto fixado aplicado por script a partir da story (SHA-256 `4ec44676…5754`, numstat 6 2, commit `ddb26ba`); MB1 a MB7 iguais à tabela; `lint`, `typecheck`, `test` (2748, "Piso de cobertura: OK.") e `check:migrations` verdes; 0 invisíveis — Status: Ready → InReview | Dex (`@dev`) |
| 2026-12-15 | 0.4.0 | Gate do `@qa`: CONCERNS não bloqueante (iteração 0); passo 1 da regra de parada conferido por execução (SHA-256 `4ec44676…5754` reconstruído da story, numstat `6 2`, 42 nomes iguais, MB1 a MB7 iguais à tabela, F-B a F-D verdadeiras, 2748 base + 0); `TEST-RF116-01` (cinco variantes do apelido que passam) vai para a B-181, sem linha nova; seção QA Results; Status segue InReview (Done depois do merge, pelo orquestrador) | Quinn (`@qa`) |
| 2026-12-15 | 0.5.0 | Status: InReview → Done. PR #189 mesclado (`c0cd651`); CI do PR run `49607911363` (cabeça `e68ea91`), tentativa 1: 11 jobs success e 1 skipped, 2755 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; CI do `main`, run `49609797667` (`c0cd651`), tentativa 1, 11 jobs success e 1 skipped, 2755 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; **deployment de Production não ocorreu**: o status `Vercel` do commit ficou `failure` com a mensagem "Deployment rate limited — retry in 24 hours." (quarta retenção seguida, depois dos PRs #186, #187 e #188); a produção segue no deployment `8574180264` (`ddc6099`), e os PRs #186 a #189 só mudam teste e documento. Total do CI do PR = base do `main` (2755) + 0. Só teste; nenhum código de produto mudou. Sobras nas linhas B-181 e B-182 do plano | Orquestrador |
