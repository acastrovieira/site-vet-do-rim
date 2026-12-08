# REL-FIX-058 — Guardrail de espécie do `/lab`: fechar as folgas low do gate da `REL-FIX-050` (transformação de texto, valor cru, importadores, localidade)

**Status:** Draft (escrita pelo `@sm` em 2026-12-08; aguarda a validação do `@po`)
**Tipo:** só teste (SDC); **nenhum arquivo de `web/src` muda** · **Data:** 2026-12-08
**Base da validação:** `main` em `aa03d5a` (Node 22.23.5, o da CI): `npm test` **2197/2197**, `npm run lint` 0, `npm run typecheck` 0, "Piso de cobertura: OK." (cópia de `git archive HEAD`, fora da árvore).
**Origem:** item **B-106** de `docs/plano-conclusao-2026-12.md:158` (origem: B-47; achados low TEST-RF50-01 a TEST-RF50-04 e DOC-RF50-01 do gate `docs/qa/gates/REL-FIX-050-rotulo-unico-de-especie-no-lab.yml`, mutantes Q1, Q2, Q4, Q9, Q12, Q15, Q16b, Q17, Q18, Q21 e LF14-Q5u, linhas 152 a 162, e `issues` das linhas 235 a 300).
**Executor:** `@dev` (testes) e `@qa` (mutantes e gate) · **Estimativa:** **0,25 d**, a da linha B-106, mantida (dois arquivos de teste; o protótipo desta story tem cerca de 250 linhas e já roda; o tempo vai nas rodadas de mutante, 11 da linha e cerca de 15 próprios; palpite, não medido; ver R6 e D7).
**Dependência:** `REL-FIX-050` (B-47), Done (PR #115). Interage com a `REL-FIX-054` (B-110), mesclada em `aa03d5a`: ver "O que a `REL-FIX-054` mudou".
**Numeração:** `REL-FIX-058` indicada pelo orquestrador. Sem linha nova no plano (só a B-106 muda; se fosse preciso, seria B-111).

## Problema

### Em linguagem simples (para o dono)

O `/lab` mostra a espécie do paciente ("Cão", "Gato", "Suíno", "Réptil") e o selo de status ("Em tratamento") por um texto vindo de um mapa só. Há testes que vigiam o código-fonte para que ninguém volte a desenhar o valor cru do banco ("suino", sem acento) nem a transformar a caixa do texto por CSS ("SUÍNO", "em tratamento"). O `@qa` tentou estragar o código de propósito, de 11 maneiras, e **as 11 passam em todos os gates** (`npm test`, `lint`, `typecheck`): o texto errado iria para a tela sem nenhum teste ficar vermelho.

As folgas são quatro, todas **só de teste**:

1. **Outra transformação de caixa.** O teste de hoje proíbe `capitalize` e `text-transform` escritos em `.ts` e `.tsx`. Passam `uppercase` ou `lowercase` (classes do Tailwind) num elemento em volta da espécie ou do selo, e um arquivo `.css` (CSS module) com `text-transform`.
2. **Valor cru por outro caminho.** O teste de hoje procura `pet.especie` e `p.especie`. Passam `pet?.especie`, `a.especie` (outra variável) e um trecho certo guardado num comentário enquanto o trecho de verdade mostra o valor cru.
3. **Importador escondido.** A lista fechada de quem pode importar o módulo de rótulo não vê `'./especie-paciente.js'` nem `import(` com crase.
4. **Localidade da maiúscula.** Se alguém trocar `'pt-BR'` por `'tr-TR'` na maiúscula do valor desconhecido, "iguana" sairia com I pontuado (U+0130, "Iguana" com um ponto em cima do I) e nenhum teste nota.

**O código de hoje não tem nenhum desses defeitos** (reconferido em `aa03d5a`). Nada muda na tela nem no servidor; a story só fecha as folgas dos testes, para proteger contra mudança futura. Quinta pendência da linha, **DOC-RF50-01** (duas marcas combinantes literais na story `REL-FIX-050`): **já está corrigida** (ver "Divergências"); não há trabalho.

### O que a `REL-FIX-054` mudou (reconferido contra o código de hoje)

A `REL-FIX-054` (B-110) trocou "Canino"/"Felino" por "Cão"/"Gato" (curto e completo), tirou o emoji de espécie do `/lab` e da planilha pública, reescreveu testes dos dois arquivos desta story e criou um guardrail de emoji. Efeito sobre os mutantes desta story:

- **Nenhum dos 11 morreu por causa dela** (medido; tabela abaixo). Os trechos que os mutantes alteram (o `<tr>` da lista, o `<td>` do selo, o `<div>` de "Dados clínicos", o título de laudos, o `.map` da ficha do tutor, o `<p>` do aviso, a maiúscula do valor desconhecido) **continuam existindo** e quase não mudaram de lugar.
- O que **sumiu** do gate da `REL-FIX-050` e fica fora desta story: os mapas de emoji (Q7, M19, Q11 e o `ESPECIE_EMOJI` do guardrail), as "Canino/Felino" e o `PET_ESPECIE_PERMITIDO` com o mapa de emoji. Hoje `PET_ESPECIE_PERMITIDO` tem três formas (`especieLabel(pet.especie)`, `petSpecies={pet.especie}`, `especie={pet.especie}`).
- O que **existe e esta story reaproveita sem desfazer:** `decodificar` (guardrail, `:306`), `read`, `collapse`, `ocorrencias`, `labFiles`, `srcFiles`, `ESCOPO_SEM_EMOJI`, o teste do conjunto de exportações do módulo (`especie-paciente.test.ts:101`) e o AC9 da `REL-FIX-054` (sem marca invisível literal). **Nada disso é editado**, a não ser onde a tabela de ACs diz "reescrito sem perder força".

### No código (conferido em `aa03d5a`)

| O quê | Onde | Fato |
|---|---|---|
| Guardrail de caixa | `web/tests/unit/guardrails/especie-paciente.test.ts:283-291` (AC7) | `/capitalize/i` e `/textTransform\|text-transform/` sobre o texto de cada arquivo de `labFiles` (`.ts` e `.tsx` de `src/app/lab` e `src/components/lab`). Nenhuma classe `uppercase`/`lowercase`, nenhuma leitura de `.css` |
| Guardrail do valor cru | mesmo arquivo, `:223-239` (AC5) | Tira da fonte as três formas permitidas e procura `/\b(?:pet\|p)\s*\.\s*especie\b/` e `pet['especie']`; mais `(?<!=)\{\s*pet\.especie\s*\}`. `pet?.especie` e `a.especie` não casam |
| Trechos e contagens de fonte | mesmo arquivo, `PONTOS` (`:162-192`), `USOS` (`:195-210`), AC6 (`:252-277`) | Contam `ocorrencias(collapse(read(rel)), trecho)` sobre o arquivo **inteiro, com comentários**: um trecho certo dentro de `{/* ... */}` conta como presente |
| Lista fechada de importadores | mesmo arquivo, `:212-218` (AC5/AC10) | `/\bfrom\s*['"][^'"]*\/especie-paciente(?:\.ts)?['"]\|\bimport\s*\(\s*['"][^'"]*\/especie-paciente/`: não vê `.js`, nem crase, nem `export * from`, nem `require` |
| Maiúscula do valor desconhecido | `web/src/lib/lab/especie-paciente.ts:43` | `valor.charAt(0).toLocaleUpperCase('pt-BR') + valor.slice(1)` |
| Teste do módulo | `web/tests/unit/especie-paciente.test.ts:73-80` (AC2) | Casos desconhecidos: `'cão'`, `'outra espécie'`, `'égua'`, `'Suino'`, `'SUINO'`, `'x'`. **Nenhum começa com `i`** |
| Elementos em volta da espécie e do selo | lista `pacientes/page.tsx:168` (`<tbody>`), `:170` (`<tr>`), `:187` (`<td>` espécie), `:191` (`<td>` selo), `:81` (`statusColors`); ficha `pacientes/[petId]/page.tsx:372-381` (`<div>` "Dados clínicos", `<dl>`, `<dd>`); laudos `.../laudos/page.tsx:135` (`<h1>`) e `:138`; ficha do tutor `tutores/[id]/page.tsx:174-192`; aviso `components/lab/ManualExamForm.tsx:229-230`; casco `components/lab/LabShell.tsx:283-284` (`<main>` com `{children}`) | Hoje as 21 ocorrências de `uppercase` e as 2 de `normal-case` do `/lab` estão em `<th>`, `<h2>` e rótulos que não envolvem espécie nem selo (legítimo) |
| Chamadas de rótulo | 11 em 6 arquivos (`especieLabel(` e `statusLabel(`) | 35 elementos ancestrais com `className`; nenhum com expressão que um teste de fonte não possa ler (só literais e o mapa local `statusColors`) |
| CSS no `/lab` | `find web/src -name "*.css"` | Só `src/app/globals.css`; **nenhum** `.module.css` no projeto, nenhum `.css` em `src/app/lab` nem `src/components/lab` |

## Reprodução por execução (2026-12-08, Node 22.23.5, `aa03d5a`)

Scripts e saídas em `/tmp/claude-0/s/933048846366/scratchpad/sm-b106/` (`mk.sh`, `mut.py`, `run1.sh`, `run2.sh`, `proto.sh`, `proto/`, `res/`). Tudo em **cópias** de `git archive HEAD` fora da árvore, com `web/node_modules` por ligação simbólica; a árvore de trabalho não foi tocada.

**Base** (cópia sem mutante): `npm test` exit 0, **2197 testes, 2197 pass, 0 fail**, "Piso de cobertura: OK." (1 min 52 s); `npm run lint` exit 0 (53 s); `npm run typecheck` exit 0 (39 s).

### 1. O problema: os 11 mutantes da linha B-106 passam hoje

Cada um aplicado sozinho a uma cópia nova; `npm test` completo (`run1.sh`), `eslint` dos arquivos tocados e `tsc --noEmit`.

| Mutante (uma alteração em `web/src`) | `npm test` | lint | typecheck | Leitura |
|---|---|---|---|---|
| **Q1** `lowercase` no `<div>` de "Dados clínicos" (`pacientes/[petId]/page.tsx:373`) | 2197/2197 | 0 | 0 | **VIVO** (TEST-RF50-01). Tela: "espécie", "suíno" |
| **Q2** `uppercase` no `<tr>` da lista (`pacientes/page.tsx:170`) | 2197/2197 | 0 | 0 | **VIVO**. Tela: "SUÍNO", "EM TRATAMENTO" |
| **LF14-Q5u** `uppercase` no `<td>` do selo (`:191`) | 2197/2197 | 0 | 0 | **VIVO**. Tela: "EM TRATAMENTO" |
| **Q21** `lowercase` no `<p>` do aviso (`ManualExamForm.tsx:229`) | 2197/2197 | 0 | 0 | **VIVO**. Tela: "(suíno)" e a frase em minúsculas |
| **Q4** `src/app/lab/pacientes/lista.module.css` (`text-transform: lowercase`) aplicado ao `<tbody>` (`:168`) | 2197/2197 | 0 | 0 (também sem `next-env.d.ts`, medido) | **VIVO**. Tela: lista inteira em minúsculas |
| **Q12** `title={pet?.especie}` no `<div>` de "Dados clínicos" | 2197/2197 | 0 | 0 | **VIVO** (TEST-RF50-02). Dica "suino" |
| **Q15** `({pet?.especie})` no `<h1>` de laudos (`:135`) | 2197/2197 | 0 | 0 | **VIVO**. "Laudos — Nome (suino)" |
| **Q16b** bloco `<dt>`+`<dd>` certo dentro de `{/* ... */}` e, ao lado, o bloco real com `{pet?.especie}` | 2197/2197 | 0 | 0 | **VIVO**. "suino" em "Dados clínicos" |
| **Q17** `<p>{petsVivos.map((a) => a.especie).join(", ")}</p>` na ficha do tutor (`tutores/[id]/page.tsx:174`) | 2197/2197 | 0 | 0 | **VIVO**. "suino, reptil" |
| **Q9** arquivo novo `src/lib/lab/rotulo-especie.ts` com `export { especieLabel as rotuloEspecie } from './especie-paciente.js'` | 2197/2197 | 0 | 0 | **VIVO** (TEST-RF50-03). Nada na tela; abre caminho para o rótulo sair por outro nome |
| **Q18** `toLocaleUpperCase('tr-TR')` no lugar de `'pt-BR'` (`especie-paciente.ts:43`) | 2197/2197 | 0 | 0 | **VIVO** (TEST-RF50-04). "iguana" sai com I pontuado (U+0130) |

**Leitura:** **nenhum dos 11 morre hoje**, com ou sem a `REL-FIX-054`. Todos continuam vivos com `npm test` completo verde, `lint` 0 e `typecheck` 0, como no gate da `REL-FIX-050` (que media sobre 2133 testes). A `REL-FIX-054` não fechou nenhuma folga.

### 2. Mutantes próprios do `@sm` (por que o desenho precisa ir além da letra da linha)

Rodados com `node --test 'tests/unit/**/*.test.ts'` (o mesmo glob do `npm test`, sem cobertura, por tempo), `eslint` dos tocados e `tsc`; marcados "(suíte)" quando rodou só isso.

| Mutante | Alteração | Hoje | Leitura |
|---|---|---|---|
| **Qw** | `uppercase` no `<main>` do `LabShell` (`:283`), em volta de todo o `/lab` | 2197/2197, lint 0, tsc 0 | **VIVO**: a espécie e o selo saem em maiúsculas por um ancestral de **outro arquivo** |
| **Q5v** | `md:uppercase` (variante) no `<td>` do selo | 2197/2197, lint 0, tsc 0 | **VIVO** |
| **Qc** | classe do `<td>` do selo vinda de uma `const` do mesmo arquivo com `uppercase` | 2197/2197, lint 0, tsc 0 | **VIVO** |
| **Q4b** | CSS module com `@apply lowercase` (sem a palavra `text-transform`) | 2197/2197, lint 0, tsc 0 | **VIVO** |
| **Q4c** | CSS module fora do `/lab` (`src/components/ui/minusculas.module.css`) importado pela lista | 2197/2197, lint 0, tsc 0 | **VIVO** |
| **Qel** | `a['especie']` no `.map` da ficha do tutor | 2197/2197, lint 0, tsc 0 | **VIVO** |
| **Qtpl** | `` `${a.especie}` `` no `.map` da ficha do tutor | 2197/2197, lint 0, tsc 0 | **VIVO** |
| **Qd2** | `const { especie } = pet` e `{especie}` no título de laudos | 2197/2197, lint 0, tsc 0 | **VIVO** |
| **Q16c** | `<dd>` certo dentro de `{/* ... */}` e, no lugar do real, o texto fixo "Cão" (some o rótulo, a contagem de fonte não nota) | 2197/2197, lint 0, tsc 0 | **VIVO** |
| **Q9b** | `export const carregarRotulos = () => import(`./especie-paciente`)` (crase) em `src/lib/lab` | 2197/2197, lint 0, tsc 0 | **VIVO** |
| **Q9d** | `export { especieLabel as rotuloEspecie } from '../lab/especie-paciente.js'` em `src/lib/forms` | 2197/2197, lint 0, tsc 0 | **VIVO** |
| **Q18b** | `toLocaleUpperCase()` sem localidade | 2197/2197, lint 0, tsc 0 | **VIVO, e equivalente por comportamento** (ver Desenho 5) |
| **Q9f** | `export * from '@/lib/lab/especie-paciente.js'` em `src/lib/lab` | 2197/2197, lint 0, tsc 0 | **VIVO** |
| **Q9g** | `export const m = require('./especie-paciente.cjs')` em `src/lib/lab` | 2197/2197, **lint 1** (`@typescript-eslint/no-require-imports`), tsc 0 | testes verdes e **morre só no `lint`**: a defesa de `require` já existe, mas fora do teste |
| **Q18c** | `toUpperCase()` no lugar de `toLocaleUpperCase('pt-BR')` | 2197/2197, lint 0, tsc 0 | **VIVO, e equivalente por comportamento** (ver desenho 5) |
| Q5f | `first-letter:lowercase` no `<td>` da espécie | 2195/2197 | **morre hoje** (2 testes: `PONTOS` do trecho exato da lista e o AC5 do selo) |
| Qs | `uppercase` dentro de `statusColors.ativo` | 2196/2197 | **morre hoje** (`status-paciente.test.ts`, AC8: as cinco classes de `statusColors` fixadas) |

### 3. Protótipo (em cópia; mostra que o desenho funciona, não é a entrega)

`proto/proto-b106.test.ts` (cerca de 250 linhas, `typescript` para AST, só `node:*`): 9 testes, dos quais 3 são autotestes dos detectores; mais um caso de 7 linhas para o teste do módulo e um de 4 linhas de texto para o guardrail. Tudo escrito por mim só para medir; o `@dev` escreve o teste de verdade (nomes, escapes `\u`, cabeçalho e estilo do arquivo).

- **Base:** o protótipo passa **9/9** em `aa03d5a`; `eslint` 0 e `tsc --noEmit` 0 sobre ele. O de `especie-paciente.test.ts` com o caso de `iguana` passa 20/20.
- **Falso positivo achado e corrigido no protótipo:** a regra do valor cru, ao tratar a desestruturação `{ especie }` como uso cru, reprovou `LabEvolutionTable.tsx:57` (`function LabEvolutionTable({ laudos, especie }: Props)`, **nome de prop**, legítimo). Corrigido: desestruturação em **parâmetro** não conta, só `const { especie } = pet`. Está em R2.
- **Mortos pelo protótipo (um por vez, cópia nova):** Q1, Q2, LF14-Q5u, Q21, Qw, Q5v, Qc (ancestral); Q4, Q4b, Q4c (CSS); Q12, Q15, Q16b, Q17, Qel, Qtpl, Qd2 (valor cru); Q16c (trecho só fora de comentário); Q9, Q9b, Q9d, Q9f, Q9g (importadores); Q18 (`iguana`); Q18b e Q18c (texto de `'pt-BR'`). **Nenhum vivo** entre os de "deve morrer".
- **Tempo:** a varredura de ancestrais cerca de 1 s e a de importadores cerca de 2 s (máquina de 4 núcleos com carga alta); aceitável para `npm test`.

**Limites da reprodução (declarados):** (a) a contagem de testes do `npm test` com o protótipo (2197 + 10) é estimativa, não medida; (b) os mutantes próprios rodaram na suíte sem cobertura (`node --test`), não em `npm test`; o piso de cobertura não muda com arquivo novo que nenhum teste carrega; (c) o protótipo não cobre os mutantes **do teste** (ver "Mutantes do próprio teste").

## Valor

Se alguém, por refatoração ou por engano, pôr uma classe de caixa num elemento em volta da espécie, desenhar o valor cru por outro caminho, esconder um importador do módulo de rótulo ou trocar a localidade da maiúscula, o CI (`lint`, `typecheck`, `test`) hoje fica verde e o texto errado chega à tela de um paciente real. Depois da story, cada um desses casos fica vermelho no mesmo guardrail que já protege a espécie. Custo: dois arquivos de teste. Risco para produção: zero (nenhum arquivo de `web/src` muda).

## Desenho (proposta do `@sm`; a decisão é do `@po`, D1 a D8)

Princípio: **ler o código como árvore (AST), não como texto**, nos pontos em que o texto falha (comentário, ancestral, especificador). O guardrail já usa `typescript` (permitido: "só `node:*` e `typescript` para AST", conferido por `guardrails-sem-import.test.ts`); nada de `src/` é importado em tempo de execução. Funções auxiliares ficam **sem `export`** (o arquivo é um guardrail).

### 1. TEST-RF50-01a: classe de caixa num ancestral (AC1)

**Recomendado (opção B, AST por ancestral):** para cada `CallExpression` `especieLabel(...)` ou `statusLabel(...)` em `labFiles`, subir pelos pais até a raiz do arquivo; em cada elemento JSX do caminho (e no próprio elemento que contém a chamada), juntar os textos literais do atributo `className` (literal, modelo de string com `${}`, qualquer literal dentro de uma expressão, e os literais da `const` do mesmo arquivo cujo nome aparece na expressão, para pegar `statusColors` ou uma constante de classe) e reprovar qualquer token cuja **última parte depois dos `:`** (tirando `[...]`, `!` na frente ou atrás) seja `uppercase`, `lowercase` ou `capitalize`. Isso cobre `sm:uppercase`, `dark:lowercase`, `!uppercase`, `first-letter:uppercase` e `[&_td]:uppercase`. Para o casco, o `{children}` de `LabShell.tsx` e de `app/lab/layout.tsx` entra como alvo da mesma subida (Qw).

| Opção | Prós | Contras |
|---|---|---|
| **A. Texto:** reprovar `uppercase`/`lowercase` em qualquer lugar de `labFiles` | Simples, pega indireção por variável | Falso positivo imediato: 21 usos legítimos de `uppercase` (em `<th>`, `<h2>` e rótulos) e 2 de `normal-case`, em 6 arquivos do `/lab`; exigiria lista de exceções por arquivo e linha, que apodrece |
| **B. AST por ancestral (recomendada)** | Zero falso positivo hoje (os 35 ancestrais medidos não têm classe de caixa); `<th>` e `<h2>` com `uppercase` ficam livres porque não envolvem a chamada; mensagem diz arquivo, token e tag | Não vê classe que vem de **chamada de função** ou de **outro arquivo** (`cn(...)`, prop de componente pai de outro arquivo), só do mesmo arquivo; hoje nenhuma (R1) |
| **C. Só lista fechada de classes por arquivo** (como o `status-paciente.test.ts` faz com `statusColors`) | Pega qualquer mudança | Trava todo ajuste de estilo legítimo; não é o que a linha pede |

`normal-case` fica **fora** (desfaz transformação; legítimo em `<span>` dentro de título em maiúsculas) e `font-variant-caps`/`::first-letter` por CSS também (a linha não pede; D2).

### 2. TEST-RF50-01b: CSS com `text-transform` (AC2)

Dois conjuntos de arquivos, lidos como texto: (i) todo `.css`, `.scss`, `.sass` e `.less` encontrado sob `src/app/lab` e `src/components/lab`; (ii) todo CSS **importado** por um arquivo de `labFiles` (especificador relativo ou `@/`, resolvido para `web/src`, mesmo fora do `/lab`, Q4c). Cada um não pode casar `/text-transform|@apply[^;}]*\b(?:uppercase|lowercase|capitalize)\b/i` (cobre Q4 e Q4b). Se o CSS importado não existir, o teste falha com o caminho (não passa em silêncio). **Limite:** classe global de `globals.css` usada por nome (Q3 do gate, INFO-RF50-01) **não** é coberta; só navegador vê (fora de escopo).

### 3. TEST-RF50-02: valor cru e comentários (AC3 e AC4)

**AC3, valor cru por AST** (substitui a regex do AC5 de hoje, sem afrouxar): em `labFiles`, todo `PropertyAccessExpression` (inclusive `?.`) com nome `especie`, todo acesso por `['especie']` e toda desestruturação **de variável** `const { especie } = x` só pode aparecer (a) como **argumento** de `especieLabel(...)` (subindo parênteses, `!` e `as`) ou (b) como valor do atributo JSX `petSpecies` ou `especie` (as três formas de hoje). Qualquer outra (qualquer objeto: `pet`, `p`, `a`, `item`) reprova com arquivo e trecho. Mata Q12, Q15, Q16b, Q17, Qel, Qtpl e Qd2.

**AC4, trechos e contagens só fora de comentário:** uma função `semComentarios(rel)` devolve o texto do arquivo com os comentários (`//`, `/* */` e `{/* */}` em JSX) trocados por espaços do mesmo tamanho, achados pela árvore (não por regex: `//` em texto de JSX ou em string não é comentário). `PONTOS`, `USOS` e as contagens do AC6 passam a ler `semComentarios(rel)` no lugar de `read(rel)`. Mata Q16c (o `<dd>` certo escondido num comentário não conta mais) e, junto com o AC3, Q16b.

Alternativas medidas: (i) remover comentários por regex (`/\/\*[\s\S]*?\*\/|\/\/.*/g`): quebra com `//` dentro de string ou de texto JSX (ex.: URL) e deixaria `{/* */}` como `{}`; **não recomendada**; (ii) reimprimir com `ts.createPrinter({ removeComments: true })`: muda aspas, parênteses e quebras, e os trechos de `PONTOS` são cópia da fonte; **não recomendada**.

### 4. TEST-RF50-03: importadores (AC5)

Trocar a regex por um detetor AST que, para cada arquivo de `srcFiles`, junta os especificadores de `ImportDeclaration`, `ExportDeclaration` (`export ... from` e `export * from`), `import(...)` e `require(...)` (literal entre aspas ou crase; modelo com `${}`: o trecho antes do primeiro `${`), `import x = require(...)` e `import('...').Tipo`; **resolve** cada um (`@/` para `web/src`, relativo ao arquivo, tirando `?query` e a extensão `.js/.cjs/.mjs/.ts/.tsx/.jsx`) e compara com `src/lib/lab/especie-paciente`; mantém também a comparação pelo nome final `especie-paciente` (uma cópia do módulo em outra pasta). A lista esperada de importadores (os seis de hoje) não muda. Mata Q9, Q9b, Q9d, Q9f e Q9g. Comentário e texto dentro de string (`"from './especie-paciente'"`) **não** contam, porque a árvore não os vê como importação (o regex de hoje os contaria).

### 5. TEST-RF50-04: localidade da maiúscula (AC6)

a) **Comportamento (em `especie-paciente.test.ts`, AC2):** `especieLabel('iguana') === 'Iguana'` e o primeiro ponto de código é `0x49` (não `0x130`), mais `'ibis'`, `'i'` e `'\u0131guana'`. Mata Q18 (`tr-TR`); mataria `az` e `tr`.
b) **Texto (em `guardrails/especie-paciente.test.ts`, AC1 do módulo):** o módulo tem **uma** ocorrência de `.toLocaleUpperCase('pt-BR')` e nenhuma de `.toUpperCase(` nem de `toLocaleUpperCase()` sem localidade. **Necessário porque** medi que, no Node 22.23.5 com `LC_ALL=tr_TR.UTF-8` (a localidade padrão do ICU vira `tr-TR`, conferida em `Intl.DateTimeFormat().resolvedOptions().locale`), `'iguana'.toLocaleUpperCase()` **ainda devolve U+0049** (o caso sem localidade não segue o ambiente), e `toUpperCase()` também: Q18b e Q18c são **equivalentes por comportamento** e só o texto os pega. É uma regra de estilo (fixa o literal `'pt-BR'`); ver D3.

**Não pede mudança em `web/src`:** o módulo de hoje já fixa `'pt-BR'`; a linha B-106 diz "só teste" e isso se confirma.

### 6. DOC-RF50-01 (sem trabalho)

Ver "Divergências": já corrigida no `main`.

### 7. Forma de provar vermelho e verde (aqui o "vermelho" é contra mutantes)

O código de hoje está certo; portanto os testes novos **nascem verdes**. O vermelho é provado **aplicando em cópia** (`git archive HEAD`, fora da árvore) cada mutante da tabela ao código de hoje **com os testes novos** e vendo o arquivo de teste falhar; sem o mutante, o teste passa. Sem os testes novos, os mesmos mutantes ficam verdes (reprodução acima). O par "vivo sem o teste novo, morto com ele" é a prova.

## Critérios de Aceitação

Todos testáveis por unidade. Só `web/tests/unit/guardrails/especie-paciente.test.ts` e `web/tests/unit/especie-paciente.test.ts` mudam (mais a story e a linha do plano).

1. **AC1 — nenhuma classe de caixa num ancestral da espécie ou do selo (TEST-RF50-01a).** Para cada chamada `especieLabel(` ou `statusLabel(` em `labFiles`, e para o `{children}` de `LabShell.tsx` e de `app/lab/layout.tsx`, nenhum elemento JSX no caminho até a raiz do arquivo (o próprio elemento incluso) tem token de `className` cuja última parte (depois dos `:`, sem `[...]` e sem `!`) seja `uppercase`, `lowercase` ou `capitalize`; vale para literal, modelo de string, expressão com literais e `const` do mesmo arquivo. A mensagem de falha diz arquivo, token e tag. O teste afirma que achou ao menos 11 chamadas em ao menos 6 arquivos (varredura vazia não passa; hoje são 11 e 6). `<th>` e `<h2>` com `uppercase` que não envolvem a chamada continuam livres.
2. **AC2 — autoteste do detector de classes.** Um teste (sem ler arquivo) afirma que o detector acha `uppercase`, `lowercase`, `capitalize`, `sm:uppercase`, `dark:lowercase`, `!uppercase`, `first-letter:uppercase`, `[&_td]:uppercase` e `group-hover:sm:lowercase`, e **não** acha `normal-case`, `uppercased`, `text-uppercase-x`, `bg-[url(a:b)]`, `text-xs`; e, sobre fontes de exemplo, que `<tr className="uppercase"><td>{especieLabel(p.especie)}</td></tr>` reprova, que o mesmo `<tr>` com só `<th>` passa, e que a classe vinda de uma `const` do arquivo reprova.
3. **AC3 — CSS (TEST-RF50-01b).** Nenhum `.css`, `.scss`, `.sass` ou `.less` sob `src/app/lab` e `src/components/lab`, nem importado (relativo ou `@/`) por arquivo de `labFiles`, casa `/text-transform|@apply[^;}]*\b(?:uppercase|lowercase|capitalize)\b/i`; CSS importado que não existe falha com o caminho. Hoje nenhum arquivo é varrido (o teste não pode passar por varredura vazia: usa um autoteste com texto de CSS de exemplo, e afirma que `globals.css`, que tem `text-transform: uppercase` em `.badge-clinical`, **não** entra no conjunto, porque nenhuma tela do `/lab` o importa).
4. **AC4 — valor cru por AST (TEST-RF50-02).** Em `labFiles`, todo acesso `.especie` (inclusive `?.`), `['especie']` e toda desestruturação **de variável** com `especie` só ocorre como argumento de `especieLabel(` ou como valor de `petSpecies={...}` ou `especie={...}`; qualquer outro reprova com arquivo e trecho. Desestruturação em **parâmetro** de função (`LabEvolutionTable.tsx:57`) não conta. A regra de hoje (AC5, `:223-239`) é **substituída** por esta sem perder nenhum caso: `{pet.especie}` cru, `${pet.especie}`, `pet['especie']`, `p.especie` continuam reprovando (autoteste com fonte de exemplo, inclusive um acesso dentro de comentário, que **não** reprova).
5. **AC5 — trechos e contagens só fora de comentário (TEST-RF50-02).** `PONTOS`, `USOS` e as contagens do AC6 leem `semComentarios(rel)`; um autoteste afirma que um trecho dentro de `//`, `/* */` e `{/* */}` não conta e que `//` dentro de string ou de texto JSX **não** é tratado como comentário; que o texto tem o mesmo tamanho do original (posições preservadas). Os valores esperados de `PONTOS` e `USOS` não mudam.
6. **AC6 — importadores por AST (TEST-RF50-03).** O teste "só o formulário e as cinco telas importam o módulo" (`:212-218`) usa o detetor de especificadores (importação, reexportação, `import()`, `require`, `import x = require`, `import('...').Tipo`), com resolução de `@/` e relativo e extensão `.js/.cjs/.mjs/.ts/.tsx/.jsx` ignorada, e mantém a lista esperada. Um autoteste afirma que reprovam: `export { a as b } from './especie-paciente.js'`, `` import(`./especie-paciente`) ``, `import('@/lib/lab/especie-paciente.ts')`, `from '../lab/especie-paciente'` em `src/lib/forms/`, `require('./especie-paciente.cjs')`, `import x = require('./especie-paciente')`, `export * from './especie-paciente'`, `import('./especie-paciente').EspeciePaciente`; e que **não** reprovam um comentário com `import x from './especie-paciente'`, uma string com `from './especie-paciente'` e `from './status-paciente'`.
7. **AC7 — localidade da maiúscula (TEST-RF50-04).** (a) Em `especie-paciente.test.ts`, no bloco do AC2: `especieLabel('iguana') === 'Iguana'` com `codePointAt(0) === 0x49`, `'ibis'` → `'Ibis'`, `'i'` → `'I'`, `'\u0131guana'` com primeiro ponto `0x49`. (b) Em `guardrails/especie-paciente.test.ts`, no AC1 do módulo: uma ocorrência de `.toLocaleUpperCase('pt-BR')` e nenhuma de `.toUpperCase(` nem de `toLocaleUpperCase` sem localidade `'pt-BR'` (D3). Escapes `\u` para todo caractere não ASCII.
8. **AC8 — verde com o código de hoje.** Sem nenhum mutante, os testes de hoje e os novos passam; `npm test` total = 2197 + número de casos novos (o protótipo tem 10; o `@dev` registra o número real), "Piso de cobertura: OK."; **nenhum arquivo de `web/src` com diferença** (`git diff --stat` só lista os arquivos da "File List (prevista)").
9. **AC9 — vermelho contra os mutantes (TEST-RF50-01 a 04).** Em cópia, com os testes novos, cada mutante marcado "deve morrer" deixa ≥ 1 caso vermelho: em especial **Q1, Q2, Q4, Q9, Q12, Q15, Q16b, Q17, Q18, Q21 e LF14-Q5u** (os 11 da linha B-106; critério da linha), mais os próprios Qw, Q5v, Qc, Q4b, Q4c, Qel, Qtpl, Qd2, Q16c, Q9b, Q9d, Q9f, Q9g, Q18b e Q18c. Todos vivos com o teste de hoje (tabelas da reprodução).
10. **AC10 — sem editar o que existe, sem afrouxar (REL-FIX-054 intacta).** Os asserts de hoje ficam como estão, **exceto** os três reescritos sem perder força, que o `@dev` aponta no Dev Agent Record: o AC5 de `pet.especie` (substituído pelo AC4 acima), o teste de importadores (AC6 acima) e as leituras de `PONTOS`/`USOS`/AC6 (AC5 acima). Nenhum teste da `REL-FIX-054` é apagado, desligado nem editado (o AC9 dela, sem marca invisível, segue valendo); nenhum `skip`, `only` ou `todo`; o conjunto de exportações do módulo (`especie-paciente.test.ts:101`) intacto.
11. **AC11 — gates, escopo e higiene.** `lint`, `typecheck` e `test` (raiz) verdes; `check:migrations` não se aplica; `supabase/`, `.aiox-core/`, `web/src` e `web/tests/coverage-floor.json` com 0 bytes de diferença; o cabeçalho do guardrail ("Guardrails textuais...") e `guardrails-sem-import.test.ts` continuam verdes (só `node:*` e `typescript`); nenhuma função nova com `export`; nenhum caractere invisível, marca combinante, astral nem emoji **literal** nos arquivos de teste e na story (escapes `\u`); nenhum `console.`; sem PII (dados de exemplo sintéticos).

## Mutantes e reescritas que `@dev` e `@qa` devem matar

Cada um aplicado **em cópia** (`git archive HEAD` fora da árvore), um por vez. "Hoje" = com os testes de hoje (`npm test` 2197; os de "(suíte)" com `node --test` do mesmo glob). "Protótipo" = com o protótipo do `@sm`.

| # | Alteração | Hoje | Protótipo | Deve |
|---|---|---|---|---|
| Q1 | `lowercase` no `<div>` de "Dados clínicos" | **vivo** | morto (AC1) | morrer |
| Q2 | `uppercase` no `<tr>` da lista | **vivo** | morto (AC1) | morrer |
| LF14-Q5u | `uppercase` no `<td>` do selo | **vivo** | morto (AC1) | morrer |
| Q21 | `lowercase` no `<p>` do aviso | **vivo** | morto (AC1) | morrer |
| Qw | `uppercase` no `<main>` do `LabShell` | **vivo** (suíte) | morto (AC1, casco) | morrer |
| Q5v | `md:uppercase` no `<td>` do selo | **vivo** (suíte) | morto (AC1) | morrer |
| Qc | classe do `<td>` do selo por `const` com `uppercase` | **vivo** (suíte) | morto (AC1) | morrer |
| Q4 | CSS module `text-transform: lowercase` no `<tbody>` | **vivo** | morto (AC3) | morrer |
| Q4b | CSS module com `@apply lowercase` | **vivo** (suíte) | morto (AC3) | morrer |
| Q4c | CSS module fora do `/lab` importado pela lista | **vivo** (suíte) | morto (AC3) | morrer |
| Q12 | `title={pet?.especie}` no `<div>` de "Dados clínicos" | **vivo** | morto (AC4) | morrer |
| Q15 | `({pet?.especie})` no `<h1>` de laudos | **vivo** | morto (AC4) | morrer |
| Q16b | bloco certo em comentário e bloco real com `{pet?.especie}` | **vivo** | morto (AC4 e AC5) | morrer |
| Q17 | `.map((a) => a.especie)` na ficha do tutor | **vivo** | morto (AC4) | morrer |
| Qel | `a['especie']` no `.map` | **vivo** (suíte) | morto (AC4) | morrer |
| Qtpl | `` `${a.especie}` `` no `.map` | **vivo** (suíte) | morto (AC4) | morrer |
| Qd2 | `const { especie } = pet` e `{especie}` | **vivo** (suíte) | morto (AC4) | morrer |
| Q16c | `<dd>` certo em comentário e texto fixo "Cão" no real | **vivo** (suíte) | morto (AC5) | morrer |
| Q9 | reexport `from './especie-paciente.js'` em `src/lib/lab` | **vivo** | morto (AC6) | morrer |
| Q9b | `import(` com crase | **vivo** (suíte) | morto (AC6) | morrer |
| Q9d | reexport `../lab/especie-paciente.js` em `src/lib/forms` | **vivo** (suíte) | morto (AC6) | morrer |
| Q9f | `export * from '@/lib/lab/especie-paciente.js'` | **vivo** (suíte) | morto (AC6) | morrer |
| Q9g | `require('./especie-paciente.cjs')` | testes verdes; **morre no `lint`** (`no-require-imports`) | morto (AC6) | morrer no teste também (defesa em profundidade) |
| Q18 | `'tr-TR'` | **vivo** | morto (AC7 a) | morrer |
| Q18b | `toLocaleUpperCase()` sem localidade | **vivo** (suíte) | morto só por AC7 b (equivalente por comportamento) | morrer (D3) |
| Q18c | `toUpperCase()` | **vivo** (suíte) | morto só por AC7 b (equivalente por comportamento) | morrer (D3) |
| Q5f | `first-letter:lowercase` no `<td>` da espécie | morto (2) | morto | continuar morrendo |
| Qs | `uppercase` em `statusColors.ativo` | morto (1) | morto | continuar morrendo |

### Mutantes do próprio teste (o detetor enxugado não pode passar)

Lição da `REL-FIX-055` (o capturador sem teste deixa o mutante voltar): cada detetor novo tem **autoteste**, e o `@qa` aplica ao teste novo, em cópia, estas reduções e vê pelo menos um caso vermelho (o `@sm` **não** as executou, exceto T7; são dedução, ver "Não conferido"):

| # | Redução do teste | Quem deve matar |
|---|---|---|
| T1 | A subida de ancestrais olha só o elemento imediato | autoteste do AC2 (`<tr>` em volta do `<td>`) |
| T2 | O detector de token ignora `!` ou a variante (`sm:`, `first-letter:`) | autoteste do AC2 |
| T3 | O detector ignora `const` do mesmo arquivo | autoteste do AC2 (Qc) |
| T4 | O detetor de importadores ignora `export ... from` ou `import()` | autoteste do AC6 |
| T5 | A resolução ignora `@/` ou a extensão `.js` | autoteste do AC6 |
| T6 | `semComentarios` não remove `{/* */}` de JSX, ou remove `//` de dentro de string | autoteste do AC5 |
| T7 | **Medido:** desestruturação de parâmetro conta como uso cru | a base fica vermelha em `LabEvolutionTable.tsx:57` (falso positivo) |
| T8 | A varredura de `labFiles` fica vazia ou acha menos de 11 chamadas | a asserção de contagem do AC1 |

## Tarefas (ordem TDD)

Aqui o vermelho é contra mutantes (o código de hoje está certo).

- [ ] **T0 Base.** Na árvore de trabalho: `git status --short` vazio; `npm test` 2197/2197 (`aa03d5a`), "Piso de cobertura: OK." como linha de base. Conferir que a story `REL-FIX-050` não tem marca combinante literal (ver "Divergências"). Registrar `main` e contagem.
- [ ] **T1 Vermelho (prova de que o buraco existe).** Em cópia fora da árvore, aplicar os 11 mutantes da linha B-106 (e os próprios que quiser) **sem** os testes novos e registrar `npm test`, `lint` e `typecheck` verdes. O `@dev` repete, não confia.
- [ ] **T2 Detetores com autoteste (AC2, AC5, AC6).** Escrever as funções (token de caixa, classes do elemento, ancestrais, `semComentarios`, especificadores e resolução) e seus autotestes de fonte de exemplo; **ainda sem varrer `web/src`**. Autotestes verdes.
- [ ] **T3 Ancestral e CSS (AC1, AC3).** Varrer `labFiles` e o casco; varrer os `.css` do `/lab` e os importados. Verdes com o código de hoje (11 chamadas, 6 arquivos).
- [ ] **T4 Valor cru e comentário (AC4, AC5).** Trocar a regra do AC5 de `pet.especie` pelo AST; trocar `read` por `semComentarios` em `PONTOS`, `USOS` e AC6. Conferir que `LabEvolutionTable.tsx` não vira falso positivo.
- [ ] **T5 Importadores (AC6).** Trocar a regex do teste de importadores pelo detetor; lista esperada igual.
- [ ] **T6 Localidade (AC7).** Caso `iguana` no módulo e a regra de texto do AC1 do módulo.
- [ ] **T7 Verde.** `npm test` sem mutante (2197 + casos novos), piso OK; `lint` e `typecheck` verdes; `git diff --stat` só nos arquivos da File List.
- [ ] **T8 Vermelho contra mutantes (AC9).** Todos os da tabela (e T1 a T8 do teste), um por vez em cópia; registrar quantos casos falham em cada; restaurar e conferir com `cmp`.
- [ ] **T9 Higiene (AC10 e AC11).** Nenhum não ASCII literal fora de comentário nos testes; nenhum `export` novo; `guardrails-sem-import.test.ts` verde; o AC9 da `REL-FIX-054` verde.
- [ ] **T10** `@dev` preenche o "Dev Agent Record" e a "File List (implementada)"; o `@qa` roda o gate e refaz os mutantes por conta própria.

## Riscos

- **R1. Classe de caixa fora do alcance do AST do mesmo arquivo.** `className={cn(...)}`, classe passada por prop de um pai em **outro** arquivo, regra global de `globals.css` (Q3). O detetor não as vê. Hoje nenhum ancestral tem expressão assim (35 ancestrais medidos). Mitigação opcional (D8): reprovar `className` de ancestral com chamada de função não resolvida, ao custo de uma lista de exceções. Limite escrito no próprio teste.
- **R2. Falso positivo do valor cru (medido uma vez).** `{ laudos, especie }` em parâmetro de `LabEvolutionTable` é nome de prop, não valor; por isso só `const { especie } = x` conta. Futuras comparações legítimas (`pet.especie === 'canino'` para decidir algo) reprovam: a saída é o `@dev` acrescentar a forma à lista de formas permitidas **com justificativa**, como o `PET_ESPECIE_PERMITIDO` faz hoje.
- **R3. Falso positivo da classe de caixa.** Se alguém pôr `uppercase` num elemento que **envolve** a espécie por uma boa razão (cabeçalho de seção), o teste reprova de propósito: o texto da espécie sairia em maiúsculas. A saída é mover a classe para o elemento que só tem o título. Hoje nenhum.
- **R4. Comentário e AST.** `semComentarios` procura comentários pelos limites dos nós da árvore; `//` no início de texto de JSX poderia parecer comentário (o protótipo exclui os limites de `JsxText`). O autoteste do AC5 fixa os dois lados. Se a versão do `typescript` mudar o formato dos nós, o autoteste falha antes do teste de varredura.
- **R5. Tempo e CI.** A varredura por AST de ~250 arquivos custou cerca de 2 s (importadores) e 1 s (ancestrais) no protótipo; aceitável. Se passar de poucos segundos na CI, filtrar por texto **antes** do AST só para descartar arquivos sem a palavra `especie-paciente` **não** serve (uma concatenação de string a esconderia); preferir cache da árvore por arquivo dentro do teste.
- **R6. Estimativa.** 0,25 d cobre o protótipo adaptado ao estilo do arquivo (escapes, cabeçalho, mensagens) e as rodadas de mutante com `npm test` (cerca de 3 min cada em máquina sem carga, 11 + cerca de 15). Se o `@dev` reescrever os três testes do AC10 com cuidado, pode chegar a 0,4 d; não medido (D7).
- **R7. Localidade do ambiente.** A parte (b) do AC7 é regra de estilo e fixa `'pt-BR'`; trocar por `'pt'` exige editar o teste. Medi que o caso sem localidade **não** segue `LC_ALL`; se uma versão nova do Node mudar isso, o comportamento (parte a) já cobre `tr-TR`.

## Fora de escopo

- Qualquer mudança em `web/src` (módulo, telas, `LabShell`, `globals.css`) e em `supabase/`, `.aiox-core/`, plano, gates.
- Q3 (regra global em `globals.css` aplicada por nome de classe), Q7 e Q8 (INFO-RF50-01, já fechados no gate).
- `normal-case`, `font-variant-caps` e `::first-letter` por CSS (a linha não pede; D2).
- Guardrail de importação para `src/app/api`, exportação e ferramentas (o AC10 da `REL-FIX-050` já os cobre pelos nomes originais).
- Conferência em navegador (COND-RF50-02 da `REL-FIX-050`, do dono; não muda aqui).
- Teste de docs para marca combinante (D4).

## Não conferido (registro do `@sm`)

- **Mutantes do próprio teste T1 a T6 e T8** são dedução; só T7 foi medido.
- **Os mutantes próprios** rodaram com `node --test` do glob do `npm test`, sem cobertura, não com `npm test`.
- **`npm test` com o protótipo dentro** (2197 + 10): não rodado inteiro; rodei só os arquivos do protótipo e do módulo.
- **`next build`, E2E e CI do PR:** não rodados (story só de teste; nada de `web/src` muda).
- **Outras localidades** (`az`, `lt`): só `tr-TR` medido; `az` tem a mesma regra do I pontuado por conhecimento geral, não medido aqui.
- **Versão do `typescript`** do projeto não conferida; o protótipo roda com a instalada em `web/node_modules`.
- **Estimativa:** palpite, não medido.

## Invariantes respeitados

1. **Migrations append-only:** nenhuma migration; `supabase/` com 0 bytes.
2. **Tenancy por `clinic_id`:** nada de acesso a dado; o teste lê código-fonte.
3. **Service role:** não usado.
4. **Cron:** não tocado.
5. **Calculadoras:** não tocadas.
6. **Nada em produção:** só teste, local; nenhuma credencial.
7. **Sem PII em logs, eventos ou relatórios:** os exemplos usam valores sintéticos ("iguana", "Cão"); nenhum nome, e-mail, CPF, telefone ou caminho de storage.
- Gate de saída: `lint`, `typecheck` e `test` verdes. Constituição: Art. III (story antes do código), Art. IV (cada afirmação desta story vem de leitura, de execução em cópia ou está em "Não conferido"), Art. V.

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/especie-paciente.test.ts` | detetores com autoteste; AC7 (CSS e ancestral) ampliado; AC5 de `pet.especie` por AST; `semComentarios` em `PONTOS`/`USOS`/AC6; importadores por AST; regra de texto da localidade no AC1 do módulo |
| `web/tests/unit/especie-paciente.test.ts` | caso `iguana` (e `ibis`, `i`, `\u0131guana`) no bloco do AC2 |
| `docs/stories/REL-FIX-058.guardrail-de-especie-fecha-as-folgas-do-gate-da-rel-fix-050.md` | esta story (File List, caixas, Dev Agent Record) |
| `docs/plano-conclusao-2026-12.md` | só a linha B-106 (quem edita é o orquestrador ou o `@po`; ver "Texto proposto") |

**Sem mudança:** `docs/stories/REL-FIX-050.rotulo-unico-de-especie-no-lab.md` (o DOC-RF50-01 já foi corrigido por escape no commit `eb23645`). Nenhum arquivo de `web/src`, `supabase/`, `.aiox-core/`, `coverage-floor.json` nem gate.

## Divergências entre a linha B-106 e o código (`aa03d5a`)

| Linha B-106 diz | Fato | Efeito |
|---|---|---|
| DOC-RF50-01: "duas marcas combinantes literais na story `REL-FIX-050`" | **Já corrigida:** o commit `eb23645` ("marcas combinantes do Dev Agent Record trocadas por escape (DOC-RF50-01)") está no `main`; hoje a story tem **0** marcas combinantes (`Mn`, `Me`, `Cf` e U+200B/U+200C/U+200D/U+FEFF: nenhuma, medido por script) e as linhas 199, 356, 459 e 467 usam `Sui\u0301no` e `O\u0301bito` entre crases. O próprio gate da `REL-FIX-050` registra isso em `post_merge.achados` | Sem trabalho; a story **não** edita a `REL-FIX-050`; a linha B-106 perde o "Junto, DOC-RF50-01" (texto proposto abaixo) |
| "só `capitalize` e `text-transform` em `.ts`/`.tsx` reprovam" | Confere (`:283-291`) | Sem divergência |
| "o valor cru escapa por `pet?.especie`, `a.especie` e comentário" | Confere, e há mais caminhos (`['especie']` em outra variável, modelo de string, `const { especie }`), todos vivos (Qel, Qtpl, Qd2) | O AST cobre todos |
| "a lista fechada de importadores não vê `.js` nem `import()` com crase" | Confere; também não vê `export * from`, `require` e `import('...').Tipo` (Q9f, Q9g; vivos no teste de hoje por leitura da regex e mortos pelo protótipo) | O detetor AST cobre todos |
| "`tr-TR` daria 'Iguana' com I pontuado" | Confere (U+0130); **mas** o caso sem localidade (`toLocaleUpperCase()`) e `toUpperCase()` **não** reproduzem o defeito no Node 22.23.5, nem com `LC_ALL=tr_TR` | A parte de comportamento mata `tr-TR`; os outros dois só por texto (D3) |
| Mutantes "do gate da `REL-FIX-050`" | Os 11 citados continuam aplicáveis ao código de `aa03d5a` (a `REL-FIX-054` não mexeu nos trechos) | Sem divergência |
| 0,25 d | Compatível com dois arquivos de teste; não medido | Mantida (D7) |

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1. Desenho do AC1.** Recomendo **B (AST por ancestral)**. Alternativas: A (texto, falso positivo imediato em `<th>`/`<h2>`) e C (lista fechada por arquivo, trava estilo).
- **D2. O que conta como "caixa".** Recomendo `uppercase`, `lowercase`, `capitalize` e `text-transform`/`@apply` dessas classes; **`normal-case` fica fora** (desfaz); `font-variant-caps` e `::first-letter` por CSS fora (a linha não pede). Confirmar.
- **D3. Regra de texto da localidade (AC7 b).** Recomendo **sim** (uma ocorrência de `.toLocaleUpperCase('pt-BR')`, sem `toUpperCase(` nem versão sem localidade), porque Q18b e Q18c são equivalentes por comportamento e só o texto os pega. Alternativa: só o comportamento (AC7 a), aceitando que Q18b e Q18c sobrevivem como equivalentes.
- **D4. DOC-RF50-01.** Recomendo **fechar sem trabalho** (já corrigido em `eb23645`) e tirar a menção da linha B-106. Alternativa: um teste de docs que reprove marca combinante literal em `docs/stories` e `docs/qa/gates`; **não recomendada** (fora do tema, nenhum teste de docs semelhante existe, e a story `REL-FIX-058` já usa escape).
- **D5. `web/src`.** **Nenhuma mudança** (o TEST-RF50-04 não pede: o módulo de hoje já fixa `'pt-BR'`). Confirmar.
- **D6. Linha nova no plano.** Nenhuma; só a B-106 muda.
- **D7. Estimativa.** Manter 0,25 d (a da linha), com o aviso de R6 (pode chegar a 0,4 d).
- **D8. `className` com chamada de função em ancestral.** Recomendo **aceitar o limite** (R1) e escrevê-lo no teste. Alternativa: reprovar `className` com chamada ou identificador não resolvido em ancestral da espécie ou do selo (hoje 0 casos; mais forte, mas obriga lista de exceções quando `cn(...)` entrar).

## Texto proposto para o plano

Só a linha B-106 muda; **nenhuma linha nova**. Seis colunas, sete barras, nenhuma barra dentro de célula. Substitui a linha atual (`docs/plano-conclusao-2026-12.md:158`):

| B-106 | Guardrail de espécie do `/lab` (`web/tests/unit/guardrails/especie-paciente.test.ts` e `web/tests/unit/especie-paciente.test.ts`), pendências low do gate da `REL-FIX-050` (origem: B-47), story `REL-FIX-058` (Draft, `@sm` 2026-12-08, aguarda o `@po`): hoje os 11 mutantes do gate passam com `npm test` 2197/2197, `lint` e `typecheck` verdes (medido em `aa03d5a`, depois da `REL-FIX-054`; nenhum morreu por causa dela) e há mais vivos próprios (`uppercase` no `<main>` do `LabShell`, CSS com `@apply`, `a['especie']`, `const { especie } = pet`, trecho certo em comentário com texto fixo no lugar, `import()` com crase, `require`, `export *`). Desenho: (1) TEST-RF50-01: varredura por AST de todo ancestral das chamadas de `especieLabel` e `statusLabel` (e do `{children}` do `LabShell` e do layout do `/lab`) sem `uppercase`, `lowercase` nem `capitalize`, com variantes (`sm:`, `first-letter:`, `!`), por literal ou `const` do arquivo, e nenhum `.css` do `/lab` (nem importado por ele) com `text-transform` ou `@apply` dessas classes; (2) TEST-RF50-02: valor cru de `especie` por AST (qualquer objeto, `?.`, `['especie']`, `const { especie } = x`) só como argumento de `especieLabel` ou prop, e trechos e contagens de fonte lidos sem comentários; (3) TEST-RF50-03: importadores por AST (importação, reexportação, `import()` com aspas ou crase, `require`, `export *`), com resolução de `@/` e relativo e qualquer extensão; (4) TEST-RF50-04: caso `iguana` no teste do módulo e regra de texto fixando `toLocaleUpperCase('pt-BR')` (o caso sem localidade e `toUpperCase()` não se distinguem por comportamento no Node 22.23.5). **DOC-RF50-01 já foi corrigido** (`eb23645`): fora da B-106. **Nenhum arquivo de `web/src` muda.** O código de hoje não tem nenhum dos defeitos; é só proteção contra mudança futura. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-47 | 0,25 d | Testes que falham com os mutantes Q1, Q2, Q4, Q9, Q12, Q15, Q16b, Q17, Q18, Q21 e LF14-Q5u do gate da `REL-FIX-050` e passam com o código de hoje; `lint`, `typecheck` e `test` verdes |

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Problema em linguagem simples e no código, com arquivo:linha conferido em `aa03d5a` | OK |
| Problema reproduzido por execução (11 mutantes vivos com `npm test` completo verde, em cópia; mais 17 próprios, 15 vivos e 2 já mortos hoje) | OK |
| Divergências com a linha B-106 declaradas (DOC-RF50-01 já corrigido; Q18b e Q18c equivalentes por comportamento) | OK |
| Interação com a `REL-FIX-054` conferida (nenhum mutante morreu; nada desfeito) | OK |
| Opções comparadas, recomendação, falso positivo medido (`LabEvolutionTable`) | OK |
| ACs testáveis, ligados à origem (TEST-RF50-01 a 04); AC9 usa os 11 mutantes da linha como régua | OK |
| Mutantes, com o que foi medido e o que é dedução; tarefas em ordem TDD (vermelho contra mutantes) | OK |
| Sem migration, sem `web/src`; invariantes do projeto; sem PII; sem caractere invisível, combinante nem emoji literal | OK |
| Sem invenção (Art. IV): afirmações de código lido, de execução em cópia ou marcadas "Não conferido" | OK |
| Pendências | D1 a D8 do `@po`; mutantes T1 a T6 e T8 do teste não executados; estimativa não medida |

`[AUTO-DECISION]` Desenho por AST por ancestral (B) no lugar de varredura por texto → o texto reprova `<th>` legítimo e não vê ancestral (motivo: 21 usos legítimos de `uppercase` medidos e 35 ancestrais sem classe de caixa).
`[AUTO-DECISION]` Substituir a regex do AC5 de `pet.especie` pelo AST em vez de somar uma regra nova → duas regras para o mesmo fim divergem com o tempo (motivo: a regra nova é superconjunto, autoteste mantém os casos de hoje).
`[AUTO-DECISION]` Não editar a story `REL-FIX-050` → o DOC-RF50-01 já foi corrigido em `eb23645` (motivo: 0 marcas combinantes medidas; editar de novo seria ruído).
`[AUTO-DECISION]` Manter 0,25 d → coerência com a linha B-106 e protótipo pronto (motivo: palpite; risco declarado em R6).
`[AUTO-DECISION]` Não pedir mudança em `web/src` no TEST-RF50-04 → o módulo de hoje já fixa `'pt-BR'` (motivo: leitura de `especie-paciente.ts:43` e caso `tr-TR` morto só por teste).

- **Condição:** COND-RF58-01 (CI do PR verde na cabeça mesclada). Navegador: nada a conferir. Sem linha nova no plano; texto da B-106 acima.

## Dev Agent Record

(a preencher pelo `@dev`)

## QA Results

(a preencher pelo `@qa`)

## Change Log

| Data | Versão | Mudança | Autor |
|---|---|---|---|
| 2026-12-08 | 0.1 | Rascunho (Draft): 11 mutantes da linha B-106 reproduzidos vivos com `npm test` 2197/2197, `lint` e `typecheck` verdes (nenhum morreu por causa da `REL-FIX-054`); 15 mutantes próprios; protótipo AST medido (todos mortos, base verde); DOC-RF50-01 já corrigido (`eb23645`); ACs, tarefas TDD, riscos, decisões D1 a D8, texto da linha B-106 | `@sm` (River) |
