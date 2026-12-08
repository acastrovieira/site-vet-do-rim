# REL-FIX-058 — Guardrail de espécie do `/lab`: fechar as folgas low do gate da `REL-FIX-050` (transformação de texto, valor cru, importadores, localidade)

**Status:** Done (2026-12-08; mesclada pelo PR #123, merge `47905b7`; gate do `@qa` CONCERNS, sem bloqueio; CI do PR: run `48110296006` (`pull_request`, cabeça `2a853d7`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2210 testes, `src/lib/**` 95.05%, 94.40% e 94.87% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 215 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC); **nenhum arquivo de `web/src` muda** · **Data:** 2026-12-08
**Base da validação:** `main` em `aa03d5a` (Node 22.23.5, o da CI): `npm test` **2197/2197**, `npm run lint` 0, `npm run typecheck` 0, "Piso de cobertura: OK." (cópia de `git archive HEAD`, fora da árvore).
**Origem:** item **B-106** de `docs/plano-conclusao-2026-12.md:158` (origem: B-47; achados low TEST-RF50-01 a TEST-RF50-04 e DOC-RF50-01 do gate `docs/qa/gates/REL-FIX-050-rotulo-unico-de-especie-no-lab.yml`, mutantes Q1, Q2, Q4, Q9, Q12, Q15, Q16b, Q17, Q18, Q21 e LF14-Q5u, linhas 152 a 162, e `issues` das linhas 235 a 300).
**Executor:** `@dev` (testes) e `@qa` (mutantes e gate) · **Estimativa:** **0,5 d** (revista pelo `@po`, D7; era 0,25 d na linha B-106: as três regras a mais das D1, D2, D9 e D10, cerca de 30 linhas e seus autotestes, e cerca de 40 rodadas de mutante; palpite, não medido).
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

## Desenho (proposta do `@sm`; decidido em "Decisões do `@po`", que prevalece)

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

1. **AC1 — nenhuma classe de caixa num ancestral da espécie ou do selo (TEST-RF50-01a).** Para cada chamada `especieLabel(` ou `statusLabel(` em `labFiles`, e para **todo** `{children}` de qualquer arquivo de `labFiles` (ajuste do `@po`, D1: não só `LabShell.tsx` e `app/lab/layout.tsx`; um `layout.tsx` novo dentro do `/lab` também conta), nenhum elemento JSX no caminho até a raiz do arquivo (o próprio elemento incluso) tem token de `className` cuja última parte (depois dos `:`, sem `[...]` e sem `!`) seja `uppercase`, `lowercase` ou `capitalize`, **ou** seja uma classe citada no seletor de uma regra de `src/app/globals.css` que tenha `text-transform` (ou `@apply`) com esses valores (ajuste do `@po`, D2; hoje só `badge-clinical`, sem uso no `/lab`); vale para literal, modelo de string, expressão com literais e `const` do mesmo arquivo. A mensagem de falha diz arquivo, token e tag. O teste afirma que achou ao menos 11 chamadas em ao menos 6 arquivos (varredura vazia não passa; hoje são 11 e 6) e ao menos 2 `{children}` (`LabShell.tsx` e `app/lab/layout.tsx`). `<th>` e `<h2>` com `uppercase` que não envolvem a chamada continuam livres. **Limite escrito no teste** (D8): 4 das 11 chamadas (`statusLabel(` em `PacienteForm.tsx:25-28`) estão num array fora de JSX; para elas a subida não acha elemento, e o `<select>` que mostra esses rótulos não é vigiado (P7).
2. **AC2 — autoteste do detector de classes.** Um teste (sem ler arquivo) afirma que o detector acha `uppercase`, `lowercase`, `capitalize`, `sm:uppercase`, `dark:lowercase`, `!uppercase`, `first-letter:uppercase`, `[&_td]:uppercase` e `group-hover:sm:lowercase`, e **não** acha `normal-case`, `uppercased`, `text-uppercase-x`, `bg-[url(a:b)]`, `text-xs`; e, sobre fontes de exemplo, que `<tr className="uppercase"><td>{especieLabel(p.especie)}</td></tr>` reprova, que o mesmo `<tr>` com só `<th>` passa, e que a classe vinda de uma `const` do arquivo reprova. Ajuste do `@po` (D1, D2): mais três casos de fonte de exemplo: `{children}` dentro de `<div className="uppercase">` num arquivo qualquer reprova; um token igual a uma classe da lista tirada de um CSS de exemplo (`.caixa-x { text-transform: uppercase }` e `dl.grid dd { text-transform: lowercase }`) reprova (`caixa-x`, `grid`); e a extração desse CSS de exemplo devolve exatamente essas classes.
3. **AC3 — CSS (TEST-RF50-01b).** Nenhum `.css`, `.scss`, `.sass` ou `.less` sob `src/app/lab` e `src/components/lab`, nem importado (relativo ou `@/`) por arquivo de `labFiles`, casa `/text-transform|@apply[^;}]*\b(?:uppercase|lowercase|capitalize)\b/i`; CSS importado que não existe falha com o caminho. Hoje nenhum arquivo é varrido (o teste não pode passar por varredura vazia: usa um autoteste com texto de CSS de exemplo, e afirma que `globals.css`, que tem `text-transform: uppercase` em `.badge-clinical`, **não** entra no conjunto, porque nenhuma tela do `/lab` o importa).
4. **AC4 — valor cru por AST (TEST-RF50-02).** Em `labFiles`, todo acesso `.especie` (inclusive `?.`), `['especie']` e toda desestruturação **de variável** com `especie` só ocorre como argumento de `especieLabel(` ou como valor de **`petSpecies={...}` no `<ManualExamForm>` ou `especie={...}` na `<LabEvolutionTable>`** (ajuste do `@po`, D9: o par elemento e atributo, não só o nome do atributo; hoje são exatamente esses três usos, `pacientes/[petId]/page.tsx:365` e `:370` e `laudos/page.tsx:146`); qualquer outro reprova com arquivo e trecho (mensagem: para um componente novo que recebe a espécie, acrescentar o par à lista com justificativa). Desestruturação em **parâmetro** de função (`LabEvolutionTable.tsx:57`) não conta. A regra de hoje (AC5, `:223-239`) é **substituída** por esta sem perder nenhum caso: `{pet.especie}` cru, `${pet.especie}`, `pet['especie']`, `p.especie` continuam reprovando (autoteste com fonte de exemplo, inclusive um acesso dentro de comentário, que **não** reprova, e `<Cru especie={pet.especie} />`, que reprova).
5. **AC5 — trechos e contagens só fora de comentário (TEST-RF50-02).** `PONTOS`, `USOS` e as contagens do AC6 leem `semComentarios(rel)`; um autoteste afirma que um trecho dentro de `//`, `/* */` e `{/* */}` não conta e que `//` dentro de string ou de texto JSX **não** é tratado como comentário; que o texto tem o mesmo tamanho do original (posições preservadas). Os valores esperados de `PONTOS` e `USOS` não mudam.
6. **AC6 — importadores por AST (TEST-RF50-03).** O teste "só o formulário e as cinco telas importam o módulo" (`:212-218`) usa o detetor de especificadores (importação, reexportação, `import()`, `require`, `import x = require`, `import('...').Tipo`), com resolução de `@/` e relativo e extensão `.js/.cjs/.mjs/.ts/.tsx/.jsx` ignorada, e mantém a lista esperada. Um autoteste afirma que reprovam: `export { a as b } from './especie-paciente.js'`, `` import(`./especie-paciente`) ``, `import('@/lib/lab/especie-paciente.ts')`, `from '../lab/especie-paciente'` em `src/lib/forms/`, `require('./especie-paciente.cjs')`, `import x = require('./especie-paciente')`, `export * from './especie-paciente'`, `import('./especie-paciente').EspeciePaciente`; e que **não** reprovam um comentário com `import x from './especie-paciente'`, uma string com `from './especie-paciente'` e `from './status-paciente'`. **AC6 b (ajuste do `@po`, D10):** em `srcFiles`, fora do próprio módulo, nenhum literal de texto (aspas, crase ou parte de modelo) contém `especie-paciente`, a não ser o especificador de uma importação; autoteste: `const nome = './especie-paciente'` reprova, o especificador de `import { a } from '@/lib/lab/especie-paciente'` não reprova, um comentário não reprova. Hoje a única outra menção em `web/src` é um comentário em `src/lib/lab-free/species-label.ts:4` (medido).
7. **AC7 — localidade da maiúscula (TEST-RF50-04).** (a) Em `especie-paciente.test.ts`, no bloco do AC2: `especieLabel('iguana') === 'Iguana'` com `codePointAt(0) === 0x49`, `'ibis'` → `'Ibis'`, `'i'` → `'I'`, `'\u0131guana'` com primeiro ponto `0x49`. (b) Em `guardrails/especie-paciente.test.ts`, no AC1 do módulo: uma ocorrência de `.toLocaleUpperCase('pt-BR')` e nenhuma de `.toUpperCase(` nem de `toLocaleUpperCase` sem localidade `'pt-BR'` (D3). Escapes `\u` para todo caractere não ASCII.
8. **AC8 — verde com o código de hoje.** Sem nenhum mutante, os testes de hoje e os novos passam; `npm test` total = 2197 + número de casos novos (o protótipo do `@sm` tem 10, mais 1 do AC6 b; o `@dev` registra o número real), "Piso de cobertura: OK."; **nenhum arquivo de `web/src` com diferença** (`git diff --stat` só lista os arquivos da "File List (prevista)").
9. **AC9 — vermelho contra os mutantes (TEST-RF50-01 a 04).** Em cópia, com os testes novos, cada mutante marcado "deve morrer" deixa ≥ 1 caso vermelho: em especial **Q1, Q2, Q4, Q9, Q12, Q15, Q16b, Q17, Q18, Q21 e LF14-Q5u** (os 11 da linha B-106; critério da linha), mais os próprios Qw, Q5v, Qc, Q4b, Q4c, Qel, Qtpl, Qd2, Q16c, Q9b, Q9d, Q9f, Q9g, Q18b e Q18c, e os do `@po` P1, P3, P5, P6, P8 e P13 e o Q3 do gate (ver "Validação do `@po`"). Todos vivos com o teste de hoje (tabelas da reprodução). Os **limites declarados** (P2, P4, P5c, P7, P9, P10) ficam vivos com o teste novo e escritos num comentário dele (D8); o P9, no ponto medido, já morre hoje pelo `status-paciente.test.ts`.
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
| P1 (`@po`) | classe do `<td>` do selo em modelo de string com literal em `${}` | **vivo** | morto (AC1) | morrer |
| P3 (`@po`) | classe do `<td>` do selo por `['px-5 py-4', 'uppercase'].join(' ')` | **vivo** | morto (AC1) | morrer |
| P5 (`@po`) | `import(nome)` com `const nome = './especie-paciente'` em `src/lib/lab` | **vivo** | vivo; morto pelo AC6 b (D10) | morrer |
| P6 (`@po`) | regra `.uppercase-especie { text-transform: uppercase }` em `globals.css` e a classe no `<td>` do selo | **vivo** | vivo; morto pela lista de classes globais (D2) | morrer |
| Q3 (gate) | `dl.grid dd { text-transform: lowercase }` em `globals.css` | **vivo** | vivo; morto pela lista de classes globais (D2: `grid` está no `<dl>` de "Dados clínicos") | morrer |
| P8 (`@po`) | `src/app/lab/pacientes/layout.tsx` novo com `<div className="uppercase">{children}</div>` | **vivo** | vivo; morto com `{children}` de todo o `/lab` (D1) | morrer |
| P13 (`@po`) | `<Cru especie={pet.especie} />` no `<article>` da ficha do tutor (fora do `<p>` travado), com `function Cru({ especie })` que desenha `{especie}` | **vivo** | vivo; morto pelo par elemento e atributo (D9) | morrer |
| P2 (`@po`) | classe `uppercase` de uma `const` de **outro** arquivo (`src/lib/lab/classes-caixa.ts`) no `<td>` do selo | **vivo** | vivo | limite declarado (D8) |
| P4 (`@po`) | `<EspecieCrua {...pet} />` no `<article>` da ficha do tutor (fora do `<p>` travado), com `function EspecieCrua({ especie })` | **vivo** | vivo | limite declarado (D8) |
| P5c (`@po`) | `` import(`./especie-${resto}`) `` com `const resto = 'paciente'` | **vivo** | vivo | limite declarado (D8) |
| P7 (`@po`) | `uppercase` no `<select>` de status do cadastro (`statusLabel` em array fora de JSX) | **vivo** | vivo | limite declarado (D8) |
| P9 (`@po`) | `<Selo texto={statusLabel(...)} />` com `function Selo` do mesmo arquivo em `<span className="uppercase">` | morto (1: `status-paciente.test.ts`, trecho do selo) | vivo | limite declarado (D8); neste ponto já travado |
| P10 (`@po`) | `a[CAMPO]` com `const CAMPO = 'especie' as const` no `.map` da ficha do tutor | **vivo** | vivo | limite declarado (D8) |
| P11 (`@po`) | `[text-transform:uppercase]` no `<td>` do selo | morto (AC7 de hoje) | vivo no protótipo isolado; morto pelo AC7 de hoje, que fica | continuar morrendo |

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

- [x] **T0 Base.** Na árvore de trabalho: `git status --short` vazio; `npm test` 2197/2197 (`aa03d5a`), "Piso de cobertura: OK." como linha de base. Conferir que a story `REL-FIX-050` não tem marca combinante literal (ver "Divergências"). Registrar `main` e contagem.
- [x] **T1 Vermelho (prova de que o buraco existe).** Em cópia fora da árvore, aplicar os 11 mutantes da linha B-106 (e os próprios que quiser) **sem** os testes novos e registrar `npm test`, `lint` e `typecheck` verdes. O `@dev` repete, não confia.
- [x] **T2 Detetores com autoteste (AC2, AC5, AC6).** Escrever as funções (token de caixa, classes do elemento, ancestrais, `semComentarios`, especificadores e resolução) e seus autotestes de fonte de exemplo; **ainda sem varrer `web/src`**. Autotestes verdes.
- [x] **T3 Ancestral e CSS (AC1, AC3).** Varrer `labFiles` e todo `{children}` do `/lab` (D1); lista de classes de caixa de `globals.css` (D2); varrer os `.css` do `/lab` e os importados. Verdes com o código de hoje (11 chamadas, 6 arquivos, 2 `{children}`).
- [x] **T4 Valor cru e comentário (AC4, AC5).** Trocar a regra do AC5 de `pet.especie` pelo AST, com os pares elemento e atributo da D9; trocar `read` por `semComentarios` em `PONTOS`, `USOS` e AC6. Conferir que `LabEvolutionTable.tsx` não vira falso positivo.
- [x] **T5 Importadores (AC6).** Trocar a regex do teste de importadores pelo detetor; lista esperada igual. Acrescentar o AC6 b (literal `especie-paciente` só em especificador, D10).
- [x] **T6 Localidade (AC7).** Caso `iguana` no módulo e a regra de texto do AC1 do módulo.
- [x] **T7 Verde.** `npm test` sem mutante (2197 + casos novos), piso OK; `lint` e `typecheck` verdes; `git diff --stat` só nos arquivos da File List.
- [x] **T8 Vermelho contra mutantes (AC9).** Todos os da tabela (inclusive os do `@po`; e T1 a T8 do teste), um por vez em cópia; os limites declarados (D8) ficam vivos e escritos num comentário do teste; registrar quantos casos falham em cada; restaurar e conferir com `cmp`.
- [x] **T9 Higiene (AC10 e AC11).** Nenhum não ASCII literal fora de comentário nos testes; nenhum `export` novo; `guardrails-sem-import.test.ts` verde; o AC9 da `REL-FIX-054` verde.
- [x] **T10** (parte do `@dev`; o gate é do `@qa`) `@dev` preenche o "Dev Agent Record" e a "File List (implementada)"; o `@qa` roda o gate e refaz os mutantes por conta própria.

## Riscos

- **R1. Classe de caixa fora do alcance do AST do mesmo arquivo.** `className={cn(...)}`, classe passada por prop de um pai em **outro** arquivo, regra global de `globals.css` (Q3). O detetor não as vê. Hoje nenhum ancestral tem expressão assim (35 ancestrais medidos). Mitigação opcional (D8): reprovar `className` de ancestral com chamada de função não resolvida, ao custo de uma lista de exceções. Limite escrito no próprio teste. **Medido pelo `@po`** (D8): também ficam fora o rótulo que passa por variável ou prop antes de chegar ao JSX (P7, P9), o espalhamento `{...pet}` (P4), a chave calculada (P10) e o `import()` com nome montado (P5c). Regra global por **seletor de elemento** (`dd { ... }`, sem classe) segue fora (só navegador vê).
- **R2. Falso positivo do valor cru (medido uma vez).** `{ laudos, especie }` em parâmetro de `LabEvolutionTable` é nome de prop, não valor; por isso só `const { especie } = x` conta. Futuras comparações legítimas (`pet.especie === 'canino'` para decidir algo) reprovam: a saída é o `@dev` acrescentar a forma à lista de formas permitidas **com justificativa**, como o `PET_ESPECIE_PERMITIDO` faz hoje.
- **R3. Falso positivo da classe de caixa.** Se alguém pôr `uppercase` num elemento que **envolve** a espécie por uma boa razão (cabeçalho de seção), o teste reprova de propósito: o texto da espécie sairia em maiúsculas. A saída é mover a classe para o elemento que só tem o título. Hoje nenhum.
- **R4. Comentário e AST.** `semComentarios` procura comentários pelos limites dos nós da árvore; `//` no início de texto de JSX poderia parecer comentário (o protótipo exclui os limites de `JsxText`). O autoteste do AC5 fixa os dois lados. Se a versão do `typescript` mudar o formato dos nós, o autoteste falha antes do teste de varredura.
- **R5. Tempo e CI.** A varredura por AST de ~250 arquivos custou cerca de 2 s (importadores) e 1 s (ancestrais) no protótipo; aceitável. Se passar de poucos segundos na CI, filtrar por texto **antes** do AST só para descartar arquivos sem a palavra `especie-paciente` **não** serve (uma concatenação de string a esconderia); preferir cache da árvore por arquivo dentro do teste.
- **R6. Estimativa.** (Revista pelo `@po` para 0,5 d, D7.) 0,25 d cobria o protótipo adaptado ao estilo do arquivo (escapes, cabeçalho, mensagens) e as rodadas de mutante com `npm test` (cerca de 3 min cada em máquina sem carga, 11 + cerca de 15). Se o `@dev` reescrever os três testes do AC10 com cuidado, pode chegar a 0,4 d; não medido (D7).
- **R7. Localidade do ambiente.** A parte (b) do AC7 é regra de estilo e fixa `'pt-BR'`; trocar por `'pt'` exige editar o teste. Medi que o caso sem localidade **não** segue `LC_ALL`; se uma versão nova do Node mudar isso, o comportamento (parte a) já cobre `tr-TR`.

## Fora de escopo

- Qualquer mudança em `web/src` (módulo, telas, `LabShell`, `globals.css`) e em `supabase/`, `.aiox-core/`, plano, gates.
- Q7 e Q8 (INFO-RF50-01, já fechados no gate). Q3 (regra global em `globals.css`) **sai daqui** pela D2 do `@po` na forma do gate (`dl.grid dd`, morta porque `grid` está no ancestral); regra global só por seletor de elemento, sem classe, continua fora.
- `normal-case`, `font-variant-caps` e `::first-letter` por CSS (a linha não pede; D2).
- Guardrail de importação para `src/app/api`, exportação e ferramentas (o AC10 da `REL-FIX-050` já os cobre pelos nomes originais).
- Conferência em navegador (COND-RF50-02 da `REL-FIX-050`, do dono; não muda aqui).
- Teste de docs para marca combinante (D4).

## Não conferido (registro do `@sm`)

- **Mutantes do próprio teste T1 a T6 e T8** são dedução; só T7 foi medido. (`@po`: T1, T2, T3, T4 e T6 medidos, cada um com 1 vermelho; ver "Validação do `@po`".)
- **Os mutantes próprios** rodaram com `node --test` do glob do `npm test`, sem cobertura, não com `npm test`.
- **`npm test` com o protótipo dentro** (2197 + 10): não rodado inteiro; rodei só os arquivos do protótipo e do módulo.
- **`next build`, E2E e CI do PR:** não rodados (story só de teste; nada de `web/src` muda).
- **Outras localidades** (`az`, `lt`): só `tr-TR` medido; `az` tem a mesma regra do I pontuado por conhecimento geral, não medido aqui. (`@po`: `az` medido, U+0130; `lt` não.)
- **Versão do `typescript`** do projeto não conferida; o protótipo roda com a instalada em `web/node_modules`. (`@po`: 5.9.3.)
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
| `web/tests/unit/guardrails/especie-paciente.test.ts` | detetores com autoteste; AC7 (CSS e ancestral) ampliado; AC5 de `pet.especie` por AST; `semComentarios` em `PONTOS`/`USOS`/AC6; importadores por AST e literal `especie-paciente` só em especificador (D10); todo `{children}` do `/lab` (D1); classes de caixa de `globals.css` (D2); props por par elemento e atributo (D9); limites da D8 num comentário; regra de texto da localidade no AC1 do módulo |
| `web/tests/unit/especie-paciente.test.ts` | caso `iguana` (e `ibis`, `i`, `\u0131guana`) no bloco do AC2 |
| `docs/stories/REL-FIX-058.guardrail-de-especie-fecha-as-folgas-do-gate-da-rel-fix-050.md` | esta story (File List, caixas, Dev Agent Record) |
| `docs/plano-conclusao-2026-12.md` | só a linha B-106 (quem edita é o orquestrador; ver "Texto proposto para o plano (do `@po`; substitui o do `@sm`)") |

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

## Decisões abertas para o `@po` (propostas do `@sm`; histórico, decididas em "Decisões do `@po`")

- **D1. Desenho do AC1.** Recomendo **B (AST por ancestral)**. Alternativas: A (texto, falso positivo imediato em `<th>`/`<h2>`) e C (lista fechada por arquivo, trava estilo).
- **D2. O que conta como "caixa".** Recomendo `uppercase`, `lowercase`, `capitalize` e `text-transform`/`@apply` dessas classes; **`normal-case` fica fora** (desfaz); `font-variant-caps` e `::first-letter` por CSS fora (a linha não pede). Confirmar.
- **D3. Regra de texto da localidade (AC7 b).** Recomendo **sim** (uma ocorrência de `.toLocaleUpperCase('pt-BR')`, sem `toUpperCase(` nem versão sem localidade), porque Q18b e Q18c são equivalentes por comportamento e só o texto os pega. Alternativa: só o comportamento (AC7 a), aceitando que Q18b e Q18c sobrevivem como equivalentes.
- **D4. DOC-RF50-01.** Recomendo **fechar sem trabalho** (já corrigido em `eb23645`) e tirar a menção da linha B-106. Alternativa: um teste de docs que reprove marca combinante literal em `docs/stories` e `docs/qa/gates`; **não recomendada** (fora do tema, nenhum teste de docs semelhante existe, e a story `REL-FIX-058` já usa escape).
- **D5. `web/src`.** **Nenhuma mudança** (o TEST-RF50-04 não pede: o módulo de hoje já fixa `'pt-BR'`). Confirmar.
- **D6. Linha nova no plano.** Nenhuma; só a B-106 muda.
- **D7. Estimativa.** Manter 0,25 d (a da linha), com o aviso de R6 (pode chegar a 0,4 d).
- **D8. `className` com chamada de função em ancestral.** Recomendo **aceitar o limite** (R1) e escrevê-lo no teste. Alternativa: reprovar `className` com chamada ou identificador não resolvido em ancestral da espécie ou do selo (hoje 0 casos; mais forte, mas obriga lista de exceções quando `cn(...)` entrar).

## Texto proposto para o plano (do `@sm`; substituído pelo do `@po`, abaixo)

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

## Validação do `@po` (2026-12-08, Pax)

**Decisão: GO, 9/10. Status: Draft → Ready.** Régua: a linha B-106 (os 11 mutantes do gate da `REL-FIX-050`) e as recomendações das `issues` TEST-RF50-01 a 04 do gate. As "Decisões do `@po`" abaixo prevalecem.

**Checklist de 10 pontos**

| # | Ponto | Resultado | Observação |
|---|---|---|---|
| 1 | Título claro | OK | Diz o tema (guardrail de espécie do `/lab`), a origem (gate da `REL-FIX-050`) e as quatro folgas. |
| 2 | Descrição completa | OK | Linguagem simples e tabela de código com arquivo:linha; linhas do guardrail (`:162`, `:195`, `:223-239`, `:283-291`), do módulo (`:43`), do teste do módulo (`:73-80`, `:101`) e de `LabEvolutionTable.tsx:57` reconferidas em `aa03d5a`; 21 `uppercase` em 6 arquivos e 2 `normal-case` no `/lab`, medidos. |
| 3 | ACs testáveis | OK depois de ajuste | Todos por unidade, com autoteste de cada detetor. Ajustes: AC1 (todo `{children}`, classes de caixa de `globals.css`, limite das 4 chamadas fora de JSX), AC2 (três casos), AC4 (par elemento e atributo), AC6 b (literal `especie-paciente`), AC8 e AC9 (mutantes do `@po`). |
| 4 | Escopo dentro e fora | OK depois de ajuste | Só dois arquivos de teste; `web/src` intacto (D5). Q3 sai de "fora de escopo" (morre de graça pela D2); limites medidos escritos (D8). |
| 5 | Dependências | OK | B-47 no `main` (PR #115); B-110 no `main` (`aa03d5a`), nenhum mutante morreu por ela (refeito, tabela abaixo). |
| 6 | Estimativa | OK depois de ajuste | 0,25 d para 0,5 d (D7). |
| 7 | Valor | OK | Proteção contra texto errado ("SUÍNO", "suino") que hoje passaria com o CI verde; risco de produção zero. |
| 8 | Riscos | OK depois de ajuste | R1 ganha os limites medidos pelo `@po`; R6 com a estimativa nova. Custo de manutenção avaliado abaixo. |
| 9 | Critério de pronto | OK | Par "vivo sem o teste novo, morto com ele" para cada mutante, em cópia; `lint`, `typecheck`, `test`; diff zero em `web/src`. |
| 10 | Alinhamento e veracidade | Parcial | Uma afirmação não batia com o artefato: a story diz que o protótipo mata Q18b e Q18c "por texto de `'pt-BR'`", mas `proto/` não tem essa regra (só o caso `iguana`, em `rf50-04.append.ts`); refiz com a regra do AC7 b e os dois morrem (abaixo). O "4 linhas de texto para o guardrail" fica como desenho, não como medida. |

**Executor e gate:** `@dev` executa, `@qa` faz o gate e refaz os mutantes; story só de teste, sem `@architect` nem `@data-engineer`. CodeRabbit: o CLI roda só no WSL do dono; não exigido aqui (mesma prática das stories anteriores do plano).

**Reprodução por execução** (cópias `git archive HEAD` de `08b65b0` fora da árvore, uma por laço, `web/node_modules` por ligação simbólica; Node 22.23.5, `typescript` 5.9.3; scripts e saídas em `/tmp/claude-0/s/933048846366/scratchpad/po-b106/`, não versionados; dados sintéticos)

1. **Base:** `npm test` exit 0, **2197/2197**, "Piso de cobertura: OK."; `tsc --noEmit` 0.
2. **Os 11 mutantes da linha, com os testes de hoje** (um por cópia; `npm test` completo, `eslint` dos arquivos tocados, `tsc --noEmit`): Q1, Q2, LF14-Q5u, Q21, Q4, Q12, Q15, Q16b, Q17, Q9 e Q18, cada um com `npm test` exit 0, **2197/2197**, "Piso de cobertura: OK.", `eslint` 0 e `tsc` 0: **os 11 vivos**, como o `@sm` mediu.
3. **Os 11 com o protótipo do `@sm`** (arquivo `proto-b106.test.ts` sem mudança, mais `rf50-04.append.ts` no teste do módulo, mais a regra de texto do AC7 b escrita pelo `@po`): **os 11 morrem**. Q1, Q2, LF14-Q5u e Q21 pelo teste de ancestral; Q4 pelo de CSS; Q12, Q15 e Q17 pelo de valor cru; Q16b por esse e pelo de trecho fora de comentário (2 falhas); Q9 pelo de importadores; Q18 pelo caso `iguana` (1 falha no teste do módulo, 19 passam) e pela regra de texto. Base do protótipo: 9/9, 20/20 no teste do módulo com o caso `iguana`, e a regra de texto verde.
4. **Q18b e Q18c** (`toLocaleUpperCase()` e `toUpperCase()`): vivos com o protótipo do `@sm` inteiro (9/9 e 20/20) e mortos **só** pela regra de texto do AC7 b. Confirma a D3.
5. **Sem falso positivo no `/lab` de hoje:** os 9 testes do protótipo passam na base, inclusive com os 21 `uppercase` legítimos (`<th>`, `<h2>`, rótulos de formulário e `LabEvolutionTable`) e com `LabEvolutionTable.tsx:57` (desestruturação de parâmetro). A versão do `@po` (D1, D2, D9, D10; 268 linhas, 19 a mais) também passa 10/10 na base.
6. **Localidade no Node 22.23.5 (ICU 78.3):** com `LC_ALL` vazio, `tr_TR.UTF-8` e `az_AZ.UTF-8` (a localidade padrão do `Intl` vira `und`, `tr-TR` e `az-AZ`), `'iguana'.toLocaleUpperCase()` e `'iguana'.toUpperCase()` começam com U+0049; `toLocaleUpperCase('tr-TR')` e `toLocaleUpperCase('az')` com U+0130; `'pt-BR'` com U+0049, e `'\u0131guana'` com `'pt-BR'` também U+0049. A afirmação da story confere.
7. **DOC-RF50-01:** `eb23645` está no histórico de `aa03d5a` e troca exatamente 2 marcas combinantes (U+0301) por escape na story `REL-FIX-050`; hoje ela tem 0 caracteres das categorias `Mn`, `Me`, `Cf`, `Co`, `Cs`, nenhum U+200B a U+200D, U+FEFF nem astral, e está em NFC; as linhas 199, 356, 459 e 467 usam `Sui\u0301no` e `O\u0301bito` entre crases. Confere; D4.

**Mutantes próprios do `@po`** (contra o desenho; "hoje" = `npm test` completo, `eslint` dos tocados e `tsc` com os testes de hoje; "protótipo" = o do `@sm`; "`@po`" = o protótipo com D1, D2, D9 e D10):

| # | Alteração | Hoje | Protótipo do `@sm` | Versão do `@po` | Decisão |
|---|---|---|---|---|---|
| P1 | classe do `<td>` do selo em modelo de string com literal em `${}` | `npm test` 2197/2197, piso OK, lint 0, tsc 0 (**vivo**) | morto (ancestral) | morto | morrer |
| P3 | classe do `<td>` do selo por `['px-5 py-4', 'uppercase'].join(' ')` | `npm test` 2197/2197, piso OK, lint 0, tsc 0 (**vivo**) | morto (ancestral) | morto | morrer |
| P11 | `[text-transform:uppercase]` no `<td>` do selo | `npm test` 2196/2197, piso OK, lint 0, tsc 0 (morto) | vivo | não rodado (sem regra nova para isso) | continua morrendo pelo AC7 de hoje, que fica |
| P8 | `src/app/lab/pacientes/layout.tsx` novo com `<div className="uppercase">{children}</div>` | `npm test` 2197/2197, piso OK, lint 0, tsc 0 (**vivo**) | vivo | morto (D1) | morrer |
| P6 | `.uppercase-especie { text-transform: uppercase }` em `globals.css` e a classe no `<td>` do selo | `npm test` 2197/2197, piso OK, lint 0, tsc 0 (**vivo**) | vivo | morto (D2) | morrer |
| Q3 | `dl.grid dd { text-transform: lowercase }` em `globals.css` (mutante do gate) | `npm test` 2197/2197, piso OK, lint não se aplica (só CSS), tsc 0 (**vivo**) | vivo | morto (D2) | morrer |
| P13 | `<Cru especie={pet.especie} />` dentro do `<article>` da ficha do tutor (fora do `<p>` travado por `PONTOS`), com `function Cru({ especie })` que desenha `{especie}` | `npm test` 2197/2197, piso OK, lint 0, tsc 0 (**vivo**) | vivo | morto (D9) | morrer |
| P5 | `import(nome)` com `const nome = './especie-paciente'` em `src/lib/lab` | `npm test` 2197/2197, piso OK, lint 0, tsc 0 (**vivo**) | vivo | morto (D10) | morrer |
| P2 | classe `uppercase` de `const` de outro arquivo (`src/lib/lab/classes-caixa.ts`) no `<td>` do selo | `npm test` 2197/2197, piso OK, lint 0, tsc 0 (**vivo**) | vivo | vivo | limite (D8) |
| P4 | `<EspecieCrua {...pet} />` dentro do `<article>` da ficha do tutor (fora do `<p>` travado), com `function EspecieCrua({ especie })` | `npm test` 2197/2197, piso OK, lint 0, tsc 0 (**vivo**) | vivo | vivo | limite (D8) |
| P5c | `` import(`./especie-${resto}`) `` com `const resto = 'paciente'` | `npm test` 2197/2197, piso OK, lint 0, tsc 0 (**vivo**) | vivo | vivo | limite (D8) |
| P7 | `uppercase` no `<select>` de status do cadastro (`statusLabel` em array fora de JSX) | `npm test` 2197/2197, piso OK, lint 0, tsc 0 (**vivo**) | vivo | vivo | limite (D8) |
| P9 | `<Selo texto={statusLabel(...)} />`, `function Selo` do mesmo arquivo com `<span className="uppercase">` | `npm test` 2196/2197, piso OK, lint 0, tsc 0 (morto) | vivo | vivo | limite (D8); neste ponto o selo já é travado pelo `status-paciente.test.ts` |
| P10 | `a[CAMPO]` com `const CAMPO = 'especie' as const` no `.map` da ficha do tutor | `npm test` 2197/2197, piso OK, lint 0, tsc 0 (**vivo**) | vivo | vivo | limite (D8) |

P4 e P13 foram medidos primeiro dentro do `<p>` da ficha do tutor e morriam hoje pelo trecho de `PONTOS` (2 falhas cada, sem valor como prova); a tabela traz a segunda posição, dentro do `<article>` e fora do `<p>`. P9 e P11 já morrem hoje (P9 pelo `status-paciente.test.ts`, trecho exato do selo; P11 pelo AC7 de hoje, `text-transform` no texto).

Também refeitos com a versão do `@po`: os 25 mutantes que o protótipo do `@sm` matava (os 11 da linha menos Q18, e Qw, Q5v, Qc, Q4b, Q4c, Qel, Qtpl, Qd2, Q16c, Q9b, Q9d, Q9f, Q9g, P1, P3) **continuam mortos** (25 de 25).

**Mutantes do próprio teste** (sobre a versão do `@po`, na base, um por vez): T1 (subida só até o primeiro elemento), T2 (token sem tirar variante e `!`), T3 (`const` do arquivo ignorada), T4 (`export ... from` ignorado) e T6 (`semComentarios` sem efeito) deixam cada um 1 teste vermelho (autoteste correspondente). T5 (extensão `.js` na resolução) não foi rodado: a comparação pelo nome final cobre o mesmo caso, então o `@qa` deve reduzir as duas juntas. T8 segue dedução.

**Custo de manutenção do guardrail por AST.** Tamanho: o protótipo tem 249 linhas, a versão do `@po` 268; no arquivo de hoje (514 linhas) a entrega deve somar cerca de 250 a 300 linhas, com os três testes reescritos (AC10). Tempo: cada arquivo de protótipo roda em 3 a 4,5 s (inclui subir o Node e o `typescript`; máquina de 4 núcleos com carga entre 5 e 17). Fragilidade a refatoração legítima, medida ou lida: (a) mover `uppercase` de `<th>`/`<h2>` ou mudar estilo que não envolve a espécie: nada reprova; (b) reorganizar JSX em volta da espécie sem classe de caixa: nada reprova; (c) um componente novo que recebe a espécie crua por prop: reprova de propósito, e a saída é acrescentar o par na lista (D9), como o `PET_ESPECIE_PERMITIDO` já faz hoje; (d) um `layout.tsx` novo no `/lab` com `uppercase` em volta de `{children}`: reprova de propósito (D1); (e) trocar `className="..."` por `cn(...)` com literais: segue vigiado (literal dentro da expressão); com constante de outro arquivo: não vigiado (limite, D8); (f) mudar o formato dos nós em versão nova do `typescript`: os autotestes falham antes das varreduras (R4). Avaliação: custo aceitável para um guardrail de tela clínica; a regra mais frágil é a lista de pares da D9, de propósito curta.

`[AUTO-DECISION]` Generalizar o casco para todo `{children}` do `/lab` → mata P8 sem falso positivo medido (motivo: a lista fixa de dois arquivos não vê um layout novo).
`[AUTO-DECISION]` Classes de caixa de `globals.css` entram no detetor de token → mata P6 e Q3 com cerca de 5 linhas e sem falso positivo (motivo: `badge-clinical` não tem uso no `/lab`; seletor sem classe segue limite).
`[AUTO-DECISION]` Par elemento e atributo no lugar do nome do atributo → mata P13 (motivo: hoje são três usos, todos conhecidos).
`[AUTO-DECISION]` Regra de literal `especie-paciente` (AC6 b) → mata P5; é a alternativa que o próprio gate recomendou para a TEST-RF50-03 (motivo: 0 ocorrência fora de especificador e de comentário hoje).
`[AUTO-DECISION]` Não proibir espalhamento `{...x}` no `/lab` (0 hoje) → seria regra de estilo larga demais para um caso que exige reescrita intencional (motivo: limite declarado, D8).
`[AUTO-DECISION]` Estimativa 0,5 d → regras a mais e cerca de 40 mutantes (motivo: palpite; R6).

## Decisões do `@po` (prevalecem sobre D1 a D8 do `@sm`)

- **D1. Desenho do AC1: B (AST por ancestral), com o casco generalizado.** Toda expressão `{children}` de qualquer arquivo de `labFiles` entra como alvo da subida, não só `LabShell.tsx` e `app/lab/layout.tsx` (P8 morre; base sem falso positivo). A afirmação de contagem passa a cobrir também os `{children}` (ao menos 2). A e C ficam rejeitadas pelos motivos do `@sm`.
- **D2. O que conta como caixa:** `uppercase`, `lowercase`, `capitalize` (com variantes, `!` e colchetes, como o `@sm` propôs) **e** toda classe citada no seletor de uma regra de `src/app/globals.css` com `text-transform: uppercase|lowercase|capitalize` ou `@apply` dessas classes (extraída por texto; hoje só `badge-clinical`, sem uso no `/lab`). Mata P6 e o Q3 do gate. `normal-case`, `font-variant-caps`, `::first-letter` por CSS e regra global só por seletor de elemento ficam fora (limite escrito).
- **D3. Regra de texto da localidade (AC7 b): sim.** Medido: Q18b e Q18c só morrem por ela; o comportamento (AC7 a) mata Q18 (`tr-TR`) e mataria `az` (medido U+0130).
- **D4. DOC-RF50-01: fechado sem trabalho** (já corrigido em `eb23645`, medido); sai da linha B-106. Sem teste de docs.
- **D5. `web/src`: nenhuma mudança.** Confirmado: o módulo já fixa `'pt-BR'`; nenhum dos mutantes exige código.
- **D6. Linha nova no plano: nenhuma.** Só a B-106 muda (texto abaixo); B-111 não é necessária.
- **D7. Estimativa: 0,5 d** (era 0,25 d): as regras das D1, D2, D9 e D10 (cerca de 30 linhas e autotestes) e cerca de 40 rodadas de mutante. Palpite, não medido.
- **D8. Limites aceitos e escritos num comentário do teste** (vivos medidos, todos exigem reescrita intencional): classe de caixa vinda de constante de **outro** arquivo ou de chamada de função não resolvida (P2; `cn(...)` com literais segue vigiado); rótulo que passa por variável ou array antes do JSX (P7, as 4 chamadas de `statusLabel` do cadastro) ou por prop a um componente que aplica a caixa (P9); espalhamento `{...pet}` para um componente que desenha a espécie (P4); chave calculada (`a[CAMPO]`, P10); `import()` com nome montado em partes (P5c); regra global só por seletor de elemento. A alternativa "reprovar `className` com chamada não resolvida" fica rejeitada (lista de exceções quando `cn` entrar).
- **D9. Props permitidas por par elemento e atributo:** o valor cru de `especie` só vale como argumento de `especieLabel` ou em `petSpecies` do `<ManualExamForm>` e `especie` da `<LabEvolutionTable>` (os três usos de hoje). Mata P13. Um componente novo que receba a espécie entra na lista com justificativa (R2).
- **D10. AC6 b: literal `especie-paciente` só em especificador de importação** (fora do módulo, em `srcFiles`; comentário não conta). Mata P5; P5c fica como limite (D8). É a segunda alternativa da recomendação da TEST-RF50-03 no gate.
- **Condição:** COND-RF58-01 (CI do PR verde na cabeça mesclada). Navegador: nada a conferir (nenhuma tela muda).
- **Observação para o orquestrador (sem ação nesta story):** o bloco `closure_d1_rel_fix_054` (proposto no gate da `REL-FIX-054` para o fim do gate da `REL-FIX-050`) ainda não está colado nesse gate em `aa03d5a`; não é trabalho da B-106.

## Texto proposto para o plano (do `@po`; substitui o do `@sm`)

Só a linha B-106 muda; nenhuma linha nova. Seis colunas, sete barras, nenhuma barra dentro de célula (conferido por script). Substitui a linha atual (`docs/plano-conclusao-2026-12.md:158`):

| B-106 | Guardrail de espécie do `/lab` (`web/tests/unit/guardrails/especie-paciente.test.ts` e `web/tests/unit/especie-paciente.test.ts`), pendências low do gate da `REL-FIX-050` (origem: B-47), story `REL-FIX-058` (Ready, GO 9/10 do `@po` em 2026-12-08): hoje os 11 mutantes do gate passam com `npm test` 2197/2197, `lint` e `typecheck` verdes (medido em `aa03d5a` pelo `@sm` e pelo `@po`, depois da `REL-FIX-054`; nenhum morreu por causa dela). Desenho, só teste e por AST: (1) TEST-RF50-01: nenhum ancestral das chamadas de `especieLabel` e `statusLabel` nem de nenhum `{children}` do `/lab` com `uppercase`, `lowercase` ou `capitalize` (com variantes como `sm:` e `first-letter:`, por literal, modelo, expressão ou `const` do arquivo) nem com classe citada em regra de caixa de `globals.css`, e nenhum `.css` do `/lab` (nem importado por ele) com `text-transform` ou `@apply` dessas classes; (2) TEST-RF50-02: `especie` de qualquer objeto (`?.`, `['especie']`, `const { especie } = x`) só como argumento de `especieLabel` ou nas props `petSpecies` do `ManualExamForm` e `especie` da `LabEvolutionTable`, e trechos e contagens de fonte lidos sem comentários; (3) TEST-RF50-03: importadores por AST (importação, reexportação, `import()` com aspas ou crase, `require`, `export *`), com `@/`, relativo e qualquer extensão, e nenhum texto `especie-paciente` fora de especificador; (4) TEST-RF50-04: caso `iguana` no teste do módulo e regra de texto fixando `toLocaleUpperCase('pt-BR')` (sem localidade e `toUpperCase()` não se distinguem por comportamento no Node 22.23.5). Limites escritos no teste: classe vinda de outro arquivo, rótulo passado por variável ou prop, `{...pet}`, chave calculada e `import()` com nome montado. DOC-RF50-01 já corrigido no `main` (`eb23645`), fora desta linha. Nenhum arquivo de `web/src` muda; o código de hoje não tem nenhum dos defeitos. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-47 | 0,5 d | Testes que falham com os mutantes Q1, Q2, Q4, Q9, Q12, Q15, Q16b, Q17, Q18, Q21 e LF14-Q5u do gate da `REL-FIX-050` (e com os da story) e passam com o código de hoje; `lint`, `typecheck` e `test` verdes |

## Dev Agent Record

Dex (`@dev`), 2026-12-08, modo YOLO, worktree `local/b106` rebaseada sobre o `main` `490e3af` (já com a `REL-FIX-054`), Node 22.23.5, `typescript` do projeto. Evidências em `/tmp/claude-0/s/933048846366/scratchpad/dev-b106/` (`base-test.log`, `run.sh`, `trun.sh`, `mut.py` (cópia do `@po`, sem mudança), `tmut.py`, `batch.log`, `res/`, `gate-*.log`). Mutação só em cópias `git archive HEAD` fora da árvore (`web/node_modules` por ligação simbólica), **uma cópia por laço**, apagada ao fim de cada laço; a árvore de trabalho não foi mutada.

**Premissas reconferidas em `490e3af` (depois da `REL-FIX-054`):** 11 chamadas `especieLabel(`/`statusLabel(` em 6 arquivos do `/lab` (4 em array fora de JSX no `PacienteForm.tsx`); os três usos de prop (`pacientes/[petId]/page.tsx` `especie=` e `petSpecies=`, `laudos/page.tsx` `petSpecies=`); seis importadores do módulo e um comentário em `src/lib/lab-free/species-label.ts:4`; `globals.css` com uma regra de caixa (`.badge-clinical`); nenhum `.css` no `/lab`. Há **3** `{children}` no `/lab` (o terceiro em `components/lab/LaudoUploader.tsx`, sem classe de caixa em volta; a afirmação é "ao menos 2"). Nenhuma premissa caiu; todos os patches do `mut.py` do `@po` aplicaram sem ajuste.

| Tarefa | Resultado medido |
|---|---|
| T0 Base (`490e3af` + commits da story, árvore limpa) | `npm test` **2199/2199**, "Piso de cobertura: OK." (29 s) |
| T1 Vermelho (os 42 mutantes da tabela, **com os testes de hoje**, `npm test` completo, um por cópia) | Os 33 de "deve morrer" (os 11 da linha, Qw, Q5v, Qc, Q4b, Q4c, Qel, Qtpl, Qd2, Q16c, Q9b, Q9d, Q9f, Q9g, Q18b, Q18c, P1, P3, P5, P6, Q3, P8, P13): **todos vivos**, 2199/2199, piso OK. Os limites P2, P4, P5c, P7, P10: vivos. Já mortos hoje, como a story diz: Q5f (2), Qs (1, `status-paciente.test.ts`), P11 (1, AC7 de hoje), P9 (1, `status-paciente.test.ts`). `lint`/`typecheck` dos mutantes não refeitos (medidos pelo `@sm` e pelo `@po`) |
| T2 a T6 Testes | `guardrails/especie-paciente.test.ts`: 34 → 43 testes (9 novos; 2 reescritos). `especie-paciente.test.ts`: 19 → 20 (caso `iguana`). Detetores por AST (`typescript`), sem `export`, árvore em cache por arquivo |
| T7 Verde (árvore) | `npm test` **2209/2209** (2199 + 10), "Piso de cobertura: OK." (34 s); `npm run lint` exit 0; `npm run typecheck` exit 0; `npm run check:migrations` PASS (45 arquivos). Arquivo do guardrail: 2,6 s (três medidas: 2658, 2658, 2605 ms; inclui subir o Node e o `typescript`) |
| T8 Vermelho (os 42, **com os testes novos**, `npm test` completo, um por cópia) | **33 de 33 mortos.** Q1, Q2, LF14-Q5u, Q21, Qw, Q5v, Qc, P1, P3, P6, Q3, P8: 1 (ancestral, AC1). Q4, Q4b, Q4c: 1 (CSS, AC3). Q12, Q15, Q17, Qel, Qtpl, Qd2, P13: 1 (valor cru, AC4). Q16b e Q16c: 4 (trecho `PONTOS` sem comentário, `USOS`, valor cru e contagem de chamadas). Q9, Q9b, Q9d, Q9f, Q9g: 2 (importadores e AC6 b). P5: 1 (AC6 b). Q18: 2 (`iguana` e regra de texto). Q18b, Q18c: 1 (regra de texto). Continuam morrendo: Q5f (3), Qs (2), P11 (1), P9 (1, só pelo `status-paciente.test.ts`). **Limites vivos (D8)**: P2, P4, P5c, P7, P10 (2209/2209); escritos no comentário do teste. Sem mutante: 2209/2209 (sem falso positivo no `/lab` de hoje, inclusive `LabEvolutionTable.tsx:57`) |
| Mutantes do próprio teste (base, só o arquivo do guardrail, um por cópia) | T1, T2 (`!` e variante), T3, T4 (`export ... from` e `import()`), T5 (`@/`, extensão, e extensão com o nome final juntos), T6 (`{/* */}` mantido, comentário por regex, sem efeito), T8 (menos arquivos, só `especieLabel`, sem `{children}`): cada um **1 ou 2 vermelhos** (autoteste correspondente). T7 (parâmetro como uso cru): 2 (autoteste e base em `LabEvolutionTable`). Também: classes de `globals.css` ignoradas (1), AC6 b sem efeito (1), props só pelo nome do atributo (1), CSS importado não lido (1), regra de localidade reduzida (1). **Vivo:** apagar a linha que aplica a regra de localidade ao módulo (só um mutante de `web/src`, Q18b ou Q18c, a nota) |
| T9 Higiene | Nenhum caractere das categorias `Mn`, `Me`, `Cf`, `Co`, `Cs`, nem astral, nem U+200B a U+200F, U+2060, U+FE00 a U+FE0F, U+FEFF nos dois testes e na story (NFC); não ASCII só em comentários (acentos); escapes `\u` nas strings; nenhum `export`, `console.`, `skip`, `only` nem `todo` novo; `guardrails-sem-import.test.ts` e o AC9 da `REL-FIX-054` verdes (na suíte) |
| Escopo | `git diff origin/main -- web/src .github supabase .aiox-core web/tests/coverage-floor.json` vazio |

**Reescritos sem perder força (AC10):** (1) o teste "AC5: no /lab, pet.especie só aparece..." e o `PET_ESPECIE_PERMITIDO` viram o detetor `usosDeEspecie` com `PROPS_COM_ESPECIE_CRUA` (pares `ManualExamForm.petSpecies` e `LabEvolutionTable.especie`); o autoteste mantém `{pet.especie}`, `${pet.especie}`, `pet['especie']` e `p.especie` reprovando. (2) A regex de importadores do teste "AC5/AC10: só o formulário e as cinco telas..." vira `importaOModulo` (lista esperada igual; a parte `usamFuncao` não mudou). (3) `PONTOS`, `USOS` e as leituras do AC6 (aviso e `petSpecies=`) leem `semComentarios(rel)`. Nada mais do arquivo foi editado (o AC7 de `capitalize` e `text-transform` fica como estava).

**Desvios do desenho (registrados):** (a) a regra da localidade (AC7 b) virou a função `problemasDeLocalidade` com autoteste (`'tr-TR'`, sem localidade, `toUpperCase()`), para que reduzir a regra não passe em silêncio; ela lê o módulo sem comentários. (b) O conjunto de CSS do AC3 virou a função `cssVigiado` com autoteste, pelo mesmo motivo (sem ela, "não ler o CSS importado" ficava vivo na base). (c) A guarda de varredura do AC4 é "ao menos 8 usos permitidos" (hoje são exatamente 8: 5 argumentos de `especieLabel` e 3 props); Q16b e Q16c também a derrubam. (d) A primeira rodada do lote foi interrompida por mim (só pelos PIDs que iniciei) para acrescentar (a) e (b) e refeita inteira; os números acima são da segunda.

**Não conferido pelo `@dev`:** `lint` e `typecheck` de cada mutante (só `npm test`); Node 22.18.0 da CI; CodeRabbit (só no WSL do dono), diagnóstico SYNAPSE e checklist-runner anexados ao pedido (fora da missão da story; não executados).

`[AUTO-DECISION]` Novo caso `iguana` como teste próprio no bloco do AC2 do módulo, não dentro de um teste existente → AC10 (motivo: não editar assert de hoje).
`[AUTO-DECISION]` Regra de localidade e conjunto de CSS como funções com autoteste → os mutantes do teste T12/T13 ficavam vivos na base (motivo: lição da `REL-FIX-055`, detetor sem autoteste).
`[AUTO-DECISION]` T10 marcado só na parte do `@dev` → o gate é do `@qa` (motivo: autoridade de agente).

### File List (implementada)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/especie-paciente.test.ts` | detetores por AST com autoteste (caixa em ancestral e `{children}`, classes de `globals.css`, CSS do `/lab` e importado, valor cru por par elemento.atributo, `semComentarios`, importadores, texto `especie-paciente`, localidade); três testes reescritos (AC10); limites da D8 em comentário |
| `web/tests/unit/especie-paciente.test.ts` | +1 teste: `iguana`, `ibis`, `i`, `\u0131guana` |
| `docs/stories/REL-FIX-058.guardrail-de-especie-fecha-as-folgas-do-gate-da-rel-fix-050.md` | status, caixas, Dev Agent Record, File List, Change Log |

Nenhum arquivo em `web/src`, `supabase/`, `.github/`, `.aiox-core/` nem `web/tests/coverage-floor.json`. O plano (linha B-106) fica com o orquestrador.

## QA Results

**Gate: CONCERNS, sem bloqueio** (Quinn, `@qa`, 2026-12-08). Arquivo: `docs/qa/gates/REL-FIX-058-guardrail-de-especie-fecha-as-folgas-do-gate-da-rel-fix-050.yml`. Base `c7eea7d`, cabeça `073313c`, `main` `490e3af`. Status da story não alterado (o orquestrador põe Done depois do merge).

- **Escopo:** `git diff c7eea7d..HEAD` só nos dois testes e nesta story; `web/src`, `.github`, `supabase`, `.aiox-core` e `coverage-floor.json` com 0 bytes. Linhas removidas só nas três reescritas do AC10, cada uma superconjunto da regra de antes (a única folga é texto em comentário nas contagens de `petSpecies`, que não chega à tela: INFO-RF58-02). Nenhum caractere invisível, combinante, astral nem emoji literal; nenhum `only`, `skip`, `todo`, `console.` nem `export` novo.
- **Gate local (raiz do worktree):** `npm run lint` 0; `npm run typecheck` 0; `npm test` **2209/2209** (base 2199 + 10), "Piso de cobertura: OK.", cobertura igual à base; `npm run check:migrations` PASS (45).
- **Mutantes da story** (cópia `git archive` por laço, `npm test` completo): **33 de 33 "deve morrer" mortos**, com as mesmas contagens do Dev Agent Record (os 11 da linha, Qw, Q5v, Qc, Q4b, Q4c, Qel, Qtpl, Qd2, Q16c, Q9b, Q9d, Q9f, Q9g, Q18b, Q18c, P1, P3, P5, P6, P8, P13 e o Q3 do gate). Limites da D8 (P2, P4, P5c, P7, P10) vivos, 2209/2209, e escritos no teste; Q5f, Qs, P11 e P9 continuam morrendo.
- **Reduções do próprio teste (U1 a U9, do `@qa`):** 8 caem no autoteste ou no teste correspondente; U9 (guarda "ao menos 8" zerada) vive por natureza. Os 5 desvios do `@dev` (localidade e CSS como funções com autoteste, guarda de 8 usos, lote refeito, caso `iguana` como teste próprio) aceitos.
- **Mutantes próprios (14, com `npm test`, `eslint` e `tsc`):** 7 mortos (`String(pet.especie)`, `pet.especie.toUpperCase()`, `style={{ textTransform }}`, `cn()` local com literais, `uppercase` numa `<span>` distante, dois `@apply uppercase` em `globals.css`). **7 burlas** passam a suíte, o `lint` e o `typecheck`: fora dos limites, **A2** `.map(({ especie }) => especie)` na ficha do tutor (TEST-RF58-01), **A8** `@utility caixa-alta` do Tailwind 4 e **A9** `text-transform: var(--caixa)` em `globals.css` (TEST-RF58-02), **A10** CSS global novo importado pelo layout raiz (TEST-RF58-03); na família dos limites, função declarada que devolve a classe, componente de fora do `/lab` que recebe `pet` inteiro e `Reflect.get(pet, 'especie')` (INFO-RF58-01). Todos low; o código de hoje não tem nenhum desses defeitos.
- **Sem falso positivo:** `uppercase` num `<p>` sem espécie, classes não-caixa e `normal-case` no `<tr>`/`<tbody>`, `uppercase` movido do `<th>` para o `<thead>`: 2209/2209, `lint` e `tsc` 0.
- **Custo:** arquivo do guardrail 3393, 3069 e 3030 ms (antes, 269 a 325 ms, sem `typescript`); +523 linhas em funções sem `export`, cada detetor com autoteste; a lista de pares da D9 tem 2 entradas com justificativa. Aceitável.
- **Navegador:** nada a conferir (só testes mudam).
- **Condição:** COND-RF58-01 (CI do PR verde na cabeça mesclada, main + 10 testes, piso OK).
- **Plano:** textos em `closure_proposals` do gate: linha B-106 implementada, **linha nova B-112** para TEST-RF58-01 a 03, DOC-RF58-01 e INFO-RF58-01 (`[AUTO-DECISION]` quatro burlas naturais fora dos limites justificam a linha; baixa prioridade, não bloqueia este merge), e o bloco `closure_rel_fix_058` para o fim do gate da `REL-FIX-050`.
- **Não executado:** CI do PR; `lint`/`typecheck` dos 33 mutantes da story (só `npm test`); A8, A9 e A10 em navegador ou `next build` (A8 conferido pela API `compile` do Tailwind 4.3.0); CodeRabbit, SYNAPSE e checklist-runner (fora da missão).

## Change Log

| Data | Versão | Mudança | Autor |
|---|---|---|---|
| 2026-12-08 | 0.1 | Rascunho (Draft): 11 mutantes da linha B-106 reproduzidos vivos com `npm test` 2197/2197, `lint` e `typecheck` verdes (nenhum morreu por causa da `REL-FIX-054`); 15 mutantes próprios; protótipo AST medido (todos mortos, base verde); DOC-RF50-01 já corrigido (`eb23645`); ACs, tarefas TDD, riscos, decisões D1 a D8, texto da linha B-106 | `@sm` (River) |
| 2026-12-08 | 0.2.0 | Validated GO (9/10) — Status: Draft → Ready. Os 11 mutantes da linha refeitos vivos (`npm test` 2197/2197, piso OK, `lint` 0, `tsc` 0) e mortos pelo protótipo (Q18b e Q18c só pela regra de texto, que faltava no protótipo); 16 mutantes próprios do `@po` e 5 do próprio teste; D1 a D10 (casco em todo `{children}`, classes de caixa de `globals.css`, props por par elemento e atributo, literal `especie-paciente`, limites declarados); ACs 1, 2, 4, 6, 8 e 9, tarefas, riscos, File List e estimativa (0,5 d) ajustados; texto da linha B-106 | `@po` (Pax) |
| 2026-12-08 | 0.3.0 | Implementada: guardrail por AST; `npm test` 2199 → 2209, piso OK, `lint` e `typecheck` 0; 33 de 33 mutantes "deve morrer" vivos com os testes de hoje e mortos com os novos; limites da D8 vivos e escritos no teste; Status: Ready → Ready for Review | `@dev` (Dex) |
| 2026-12-08 | 1.0 | PR #123 mesclado (`47905b7`); CI do PR: run `48110296006` (`pull_request`, cabeça `2a853d7`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2210 testes, `src/lib/**` 95.05%, 94.40% e 94.87% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 215 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48111889726` (`push`, `47905b7`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2210 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed* em Production (deployment `8385172965`, 2026-12-08 16:55 UTC) e em Preview. Plano atualizado (B-106 Concluída; linha B-112 aberta pelo gate); anotação de fechamento no gate da REL-FIX-050. Status: Done | orquestrador (@devops) |
