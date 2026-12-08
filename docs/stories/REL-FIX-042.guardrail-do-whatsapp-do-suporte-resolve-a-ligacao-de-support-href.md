# REL-FIX-042 — Guardrail do WhatsApp do suporte passa a resolver a ligação de `SUPPORT_HREF` (só teste)

**Status:** Done (2026-12-08; mesclada pelo PR #107, merge `6e867d3`; gate do `@qa` CONCERNS, não bloqueante, achados low declarados, sem linha nova (D6 do `@po`); CI do PR: run `47975715109` (`pull_request`, cabeça `3d790b2`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1972 testes, `src/lib/**` 94.92%, 94.35% e 95.02% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC) · **Data:** 2026-12-08
**Origem:** item **B-77** de `docs/plano-conclusao-2026-12.md:135` (o que sobra do gate da `LAB-FIX-015`): achado `TEST-LF15-01` (low) de `docs/qa/gates/LAB-FIX-015-texto-do-whatsapp-do-suporte-do-envio-de-laudo-com-acento.yml` (`issues:` em `:169-189`; mutantes vivos Q15, Q16 e Q17 em `mutantes.proprios_vivos`, `:127-133`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** o plano diz 0,05 d; o `@sm` propôs 0,1 d; **decidido 0,15 d** (D5 do `@po`). Baixa prioridade.
**Dependência:** `LAB-FIX-015` (B-64, Done, no `main`). Árvore do levantamento: `main` em `ea9bc4c`, worktree `wt-b77`, branch `local/b77`. **Nota do `@po`:** o `main` remoto está em `ea9bc4c` ou adiante; o `@dev` rebaseia sobre `origin/main` e usa como base a contagem de `npm test` da cabeça rebaseada (1913 em `ea9bc4c`).
**Numeração:** `REL-FIX-042` indicada pelo orquestrador. Linha nova no plano: **nenhuma** (D6 do `@po`: a B-97 não é aberta); só a B-77 muda (ver "Texto proposto para o plano").
**Sem banco, sem migration, sem rota, sem E2E, sem tela, sem código do app (`web/src`).** O componente `LaudoUploader.tsx` está certo e NÃO muda. Só cresce um arquivo de teste: `web/tests/unit/guardrails/suporte-whatsapp-com-acento.test.ts`.
**Como foi conferido:** leitura mais **execução** em cópias `git archive HEAD` de `ea9bc4c` fora da árvore (`web/node_modules` por link; Node v22.23.5, TypeScript 5.9.3; evidências no rascunho `sm-b77/` da sessão, não versionado): 20 mutantes e variações do componente rodados contra o arquivo de teste de hoje; Q15, Q16 e Q17 também na suíte inteira, com `lint` e `typecheck`; dois desenhos prototipados fora da árvore (um deles aplicado de verdade ao arquivo de teste de uma cópia).

## Problema

### Em linguagem simples

Quando o envio de um laudo falha, a tela mostra um aviso vermelho com o botão "Falar com suporte". Ao clicar, o WhatsApp abre com uma mensagem já escrita. Desde a `LAB-FIX-015` a mensagem sai com "Olá" e "Não", e um teste automático vigia isso: ele lê o código do botão e confere o texto do link.

Hoje o botão está certo. O problema é a **vigilância**: o teste descobre "qual é o link do botão" procurando uma variável chamada `SUPPORT_HREF`, **pelo nome**, sem conferir se é essa variável mesmo que o botão usa. Quem escrever, por engano ou por refatoração, uma segunda variável com o mesmo nome mais perto do botão (por exemplo recebê-la como parâmetro com valor padrão, ou declará-la por desestruturação) faz o botão abrir **outro texto** (sem acento, ou errado) e o teste continua verde. O mesmo vale para trocar a constante por uma variável que muda de valor depois. O `@qa` provou isso em três formas; esta story mediu mais caminhos e fecha todos pela raiz: o teste passa a perguntar ao compilador **de qual declaração** é o `SUPPORT_HREF` que o botão usa, e exige que seja a constante de nível superior.

### No código (conferido nesta árvore, `main` em `ea9bc4c`)

- `web/src/components/lab/LaudoUploader.tsx:41-43`: `const SUPPORT_HREF = ` + template com `https://wa.me/<número>?text=${encodeURIComponent('...')}`; único uso em `:888` (`href={SUPPORT_HREF}`, no `<a>` "Falar com suporte" do alerta de falha). O componente é `export function LaudoUploader({ petId }: { petId: string })` em `:100` (o arquivo tem 993 linhas).
- Guardrail `web/tests/unit/guardrails/suporte-whatsapp-com-acento.test.ts` (207 linhas, 5 testes: AC1, AC2, AC3, AC4 e AC6 em `:152`, `:158`, `:163`, `:176`, `:187`). O detector único é `lerSuporte` (`:48`), usado no arquivo real e nas amostras do AC6:
  - `:54-55` coleta como declaração só `ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === 'SUPPORT_HREF'`: **por nome, em qualquer lugar do arquivo, sem olhar escopo**. Não conta `BindingElement`, `Parameter`, `FunctionDeclaration`, `ClassDeclaration` nem import.
  - `:56-66` conta usos `href={SUPPORT_HREF}` (identificador pelo nome, sem resolver).
  - `:71-80` exige exatamente 1 uso e 1 declaração, e que a declaração seja instrução de nível superior. **Não olha `const`**: `let` e `var` passam.
- O teste AC2 (`:158-161`) só olha os problemas que começam por `AC2`; o AC4 (`:176-185`) exige `real.problemas` vazio. Qualquer problema novo tem de manter o prefixo `AC2 (a)` para o AC2 existente pegá-lo sem edição.
- O cabeçalho (`:5-11`) já declara o limite do número trocado nos dois arquivos e que, se `SUPPORT_HREF` for extraída (D-04), o teste migra para importar o módulo novo. Isso não muda.

### Estado de hoje, medido

**Método.** Cópia de `ea9bc4c`; base: `npm test` (`web/`, via `scripts/run-unit-tests.mjs`) **1913/1913** com "Piso de cobertura: OK.", `eslint` 0, `tsc` 0. Cada mutante aplicado sozinho em `LaudoUploader.tsx` (restaurado depois), rodando o arquivo `suporte-whatsapp-com-acento.test.ts` sozinho; Q15, Q16 e Q17 também na suíte inteira, com `lint` e `typecheck`. `BAD` abaixo é um link para o mesmo número com texto sem acento ("Ola! Tive uma falha."), só no rascunho de medição. Nenhuma mutação toca a árvore.

| Id | Mutação no componente | Arquivo de teste de hoje | Suíte inteira / `lint` / `typecheck` |
|---|---|---|---|
| **Q15** (gate) | `let` no lugar de `const` e `function __reset() { SUPPORT_HREF = BAD }` chamada em nível de módulo | **5/5 verde** | **1913/1913**; `eslint` 0, sem aviso; `tsc` 0 |
| **Q16** (gate) | `const { SUPPORT_HREF } = { SUPPORT_HREF: BAD }` na primeira linha do corpo de `LaudoUploader` | **5/5 verde** | **1913/1913**; `eslint` exit 0 com 1 aviso (`no-unused-vars`, `:41`); `tsc` 0 |
| **Q17** (gate) | `{ petId, SUPPORT_HREF = BAD }` nos parâmetros desestruturados de `LaudoUploader` | **5/5 verde** | **1913/1913**; `eslint` exit 0 com 1 aviso (`no-unused-vars`, `:41`); `tsc` 0 |
| S01 | só `let` no lugar de `const` (valor igual) | 5/5 verde | não medido |
| S02 | `var` no lugar de `const` e `SUPPORT_HREF = BAD` em nível de módulo | 5/5 verde | não medido |
| S03 | `const [SUPPORT_HREF] = [BAD]` no corpo (desestruturação de lista) | 5/5 verde | não medido |
| S04 | `function SUPPORT_HREF() { return null }` no corpo | 5/5 verde | não medido |
| S05 | segundo parâmetro posicional `SUPPORT_HREF: string = BAD` em `LaudoUploader` | 5/5 verde | não medido |
| S06 | `let` e `;({ SUPPORT_HREF } = { SUPPORT_HREF: BAD })` em nível de módulo (atribuição por desestruturação) | 5/5 verde | não medido |
| S07 | `let` e `SUPPORT_HREF += 'x'` em nível de módulo | 5/5 verde | não medido |
| S08 | `href={SUPPORT_HREF}` seguido de `{...{ href: BAD }}` no `<a>` (o atributo espalhado vence) | 5/5 verde | não medido |

Já caem hoje (controles; o detector conta mais de uma declaração, ou zero, ou dois usos): `const SUPPORT_HREF = BAD` duplicada no corpo (Q08 do gate), `import { SUPPORT_HREF } from './x'` no lugar da constante, `import { OUTRO as SUPPORT_HREF }`, um segundo componente interno com `href={SUPPORT_HREF}` (dois usos).

**Falso positivo que já existe hoje (medido).** O detector atual **reprova** código que não muda o link do botão, porque conta declarações do nome no arquivo inteiro: `{ const SUPPORT_HREF = 'x' }` num bloco que não envolve o `<a>`, `for (const SUPPORT_HREF of ...)` e `catch (SUPPORT_HREF)` fora do `<a>` (todos reprovados por "2 declarações"). Por outro lado, aprova as formas perigosas acima. O problema é o mesmo: o detector olha o **nome**, não o **escopo**.

### Divergências entre a linha B-77 do plano e o código desta árvore

1. A linha manda **três amostras novas "no autoteste (AC6)"** e, na mesma frase, **"nenhum teste existente editado"**. Acrescentar amostras dentro do `test('AC6 ...')` é editar um teste existente. Esta story põe as amostras em **teste novo** (`REL-FIX-042 AC4`), sem tocar o AC6 (D1).
2. A linha diz "conta como declaração todo `BindingElement` ou parâmetro". Medido: isso não basta. `function SUPPORT_HREF` no corpo (S04) e `class`, `import` e variáveis de laço também são declarações do mesmo nome, e contá-las **por nome** reprova também código legítimo (parágrafo anterior). Esta story recomenda resolver o símbolo (D2) em vez de ampliar a lista de nós.
3. A linha diz "reprova atribuição a ele". Com `const` exigido, atribuição só é possível a `let` ou `var`, que já são reprovados; e atribuir a uma `const` quebra o `tsc` (medido: `TS2588: Cannot assign to 'SUPPORT_HREF' because it is a constant`; o `eslint` não reclama). Esta story **não** acrescenta varredura de atribuição ao guardrail (D3); a atribuição fica coberta por `const` + `typecheck`.
4. A linha diz "`lint` sem erro". Medido: Q15 sem aviso; Q16 e Q17 com **1 aviso** `@typescript-eslint/no-unused-vars` (`exit 0`; o script `lint` não usa `--max-warnings`). Igual ao gate.
5. Linha do plano de B-64 cita `LaudoUploader.tsx:40-42` e `:887`; na árvore de hoje são `:41-43` e `:888`. A linha B-77 não cita linhas, então nada a corrigir nela; vale para quem ler o gate.
6. A estimativa: a linha diz 0,05 d; esta story propõe 0,1 d (ver "Estimativa").
7. O S08 (atributo espalhado que sobrescreve o `href`) **não** está na linha nem no gate. Fica como limite declarado (Riscos 3).

## Valor

O botão "Falar com suporte" é o único atalho que o veterinário tem quando o envio do laudo falha. O guardrail existe para o texto não perder o acento por descuido de manutenção; hoje ele pode ficar verde com o botão abrindo outro texto. Corrigir isso custa um arquivo de teste e não muda nada para o usuário. Também tira um falso positivo (reprovar sombra inofensiva) que obrigaria o próximo `@dev` a contornar o teste.

## Comportamento esperado

Nada muda na tela. No guardrail, o detector `lerSuporte` passa a:

- exigir que `SUPPORT_HREF` seja declarada com `const`;
- achar o identificador do `href={SUPPORT_HREF}` e perguntar ao **TypeChecker** (`getSymbolAtLocation`) a qual declaração ele se liga; aprovar só se for **uma** `VariableDeclaration` com nome identificador, `const`, instrução de nível superior do arquivo;
- reprovar, com mensagem `AC2 (a): ...`, quando a ligação for outra (parâmetro, `BindingElement`, função, classe, import) ou quando houver mais de uma declaração;
- **deixar de** reprovar sombra do nome que não alcança o `<a>` (o link do botão não muda).

O restante do detector (forma do template, `encodeURIComponent`, número, texto, NFC) não muda.

## Desenho

Medi dois desenhos. O protótipo de cada um ficou fora da árvore (`sm-b77/proto.mjs`); o B foi também aplicado ao arquivo de teste real de uma cópia.

| | A. AST endurecido (como a linha sugere) | B. Resolver o símbolo do `href` pelo `TypeChecker` |
|---|---|---|
| Como | exigir `const`; toda ocorrência do identificador no arquivo conta (declaração + 1 uso no `href`, nada mais) | `ts.createProgram` em memória (um arquivo, `noLib`, `noResolve`, `jsx: preserve`, `CompilerHost` com `getSourceFile`, `fileExists` e `readFile` só para o arquivo); `getSymbolAtLocation` no identificador do `href`; exigir 1 declaração, `VariableDeclaration`, `const`, nível superior |
| Mata Q15, Q16, Q17 | sim | sim |
| Mata S01 a S07 | sim | sim |
| Falso positivo (código que não muda o link) | **reprova**: segunda leitura (`void SUPPORT_HREF`), parâmetro de função interna fora do `<a>`, propriedade `{ SUPPORT_HREF: 1 }`, bloco interno sem `<a>` (4 de 4 amostras legítimas) | **não reprova** nenhuma das 4; `export const` e anotação de tipo também passam |
| Custo | ms | 10 a 25 ms por programa (medido); 5 testes do arquivo, ~1 s no total |
| Limite | só vê o nome, não o escopo | não segue import (sem resolver módulos); depois da D-04, `declarations` é `ImportSpecifier` e a mensagem manda migrar o teste |
| Segue `guardrails-sem-import` | sim | sim (`typescript` já é permitido) |

Medido no protótipo B aplicado ao arquivo de teste real (cópia; `lerSuporte` trocado, nenhum `test(` editado): sobre o componente de hoje **5/5** e `eslint` 0, `tsc` 0, `guardrails-sem-import` 3/3. Mutantes: Q15, Q16, Q17, S01 a S07, duplicata no corpo e dois usos **mortos** (cada um derruba AC2 e, conforme o caso, AC1, AC3 e AC4); bloco interno, `for-of` e `catch` fora do `<a>` **verdes** (equivalentes); S08 verde (limite).

**Recomendação: B** (D2). Mesmo custo de uma lista de nós ampliada, resolve a pergunta certa ("este identificador se liga a qual declaração?") e remove o falso positivo do detector atual. A é o plano B se o `@po` não quiser `ts.createProgram` no guardrail.

**Limites declarados do B:** (1) não segue imports; (2) não vê atributo espalhado nem `onClick` que mude o destino (S08; `onClick` não foi medido); (3) `const` + `typecheck` cobrem atribuição, o guardrail não varre atribuições (D3); (4) dependência da API pública de `typescript` (`createProgram`, `getTypeChecker`, `getSymbolAtLocation`, estável na 5.9.3 medida).

## Critérios de Aceitação

Regra comum: o arquivo de teste cresce **por acréscimo de teste novo**; o que muda no existente é só o corpo de `lerSuporte` (e, se preciso, o cabeçalho de comentário). Nenhum `test(...)` existente é editado. Cada AC novo tem um teste cujo nome começa por `REL-FIX-042 ACn`.

1. **AC1 (TEST-LF15-01; Q15, S01, S02, S06, S07, P01):** `lerSuporte` reprova com problema `AC2 (a): ...` quando a declaração a que o `href` se liga não é `const` (`let`, `var`). Amostras erradas: `let SUPPORT_HREF = ...` sem atribuição; `let` com `SUPPORT_HREF = ...` em função de nível de módulo; `var` com atribuição; `let` com atribuição por desestruturação; `let` com `+=`; `export let` com atribuição numa função exportada (P01, burla do `@po`).
2. **AC2 (TEST-LF15-01; Q16, Q17, S03, S04, S05, P02 a P07):** `lerSuporte` resolve o identificador do `href={SUPPORT_HREF}` pelo `TypeChecker` e reprova com `AC2 (a): ...` quando o símbolo tem mais de uma declaração ou quando a declaração não é uma `VariableDeclaration` com nome identificador, `const`, em instrução de nível superior; e reprova também com `AC2 (a): ...` quando o arquivo tem mais de uma declaração de nível superior chamada `SUPPORT_HREF` (variável, função, classe, enum ou import), porque o símbolo da segunda declaração no topo é outro e o `TypeChecker` sozinho aprova (P05, medido; hoje o detector reprova). E reprova com `AC2 (c): ...` quando `encodeURIComponent` se liga a uma declaração do próprio arquivo (função, constante ou import com esse nome): no programa em memória com `noLib`, o global não tem símbolo, então qualquer símbolo é sombra (P07). Amostras erradas: `const { SUPPORT_HREF } = {...}` no corpo do componente (Q16); `{ petId, SUPPORT_HREF = '...' }` nos parâmetros desestruturados (Q17); `const [SUPPORT_HREF] = [...]`; `function SUPPORT_HREF() {}` no corpo; parâmetro posicional; `import { SUPPORT_HREF } from './x'`; `import { OUTRO as SUPPORT_HREF } from './x'` (P02); segunda `const SUPPORT_HREF` no corpo; o `<a>` dentro de uma função cujo parâmetro se chama `SUPPORT_HREF` (P03, sombra dentro do `<a>`); `function SUPPORT_HREF` no topo depois da constante (P04); segunda `const SUPPORT_HREF` no topo (P05); `namespace SUPPORT_HREF` ao lado da constante (P06, reprovação conservadora: não muda o link, mas o símbolo ganha duas declarações); `function encodeURIComponent` no topo, `const encodeURIComponent = ...` no topo e `import { x as encodeURIComponent }` (P07a, P07b, P07c).
3. **AC3 (sem falso positivo):** amostras certas, cada uma devolvendo `[]` no trecho de declaração e uso: `export const SUPPORT_HREF` (forma do template igual); `const SUPPORT_HREF: string = ...`; `{ const SUPPORT_HREF = 'x'; void SUPPORT_HREF }` em bloco que não envolve o `<a>`; função interna com parâmetro `SUPPORT_HREF` fora do `<a>`; uma segunda leitura `void SUPPORT_HREF`; objeto com propriedade `SUPPORT_HREF`; `export { SUPPORT_HREF }` no fim do arquivo; atributo espalhado **antes** do `href` no `<a>` (`{...{ href: ... }}` e depois `href={SUPPORT_HREF}`: o `href` vence).
4. **AC4 (teste novo, amostras do AC1 a AC3):** as amostras entram em **teste novo** (`REL-FIX-042 AC4`, com a lista de amostras e o problema esperado de cada uma), com **todas as amostras erradas do AC1 e do AC2** (6 do AC1 e 15 do AC2: Q16, Q17, S03, S04, S05, o import, P02, a segunda `const` no corpo, P03, P04, P05, P06, P07a, P07b, P07c; 21 no total) e, em teste ao lado (`REL-FIX-042 AC4b`), as **8 amostras certas** do AC3. Cada amostra errada afirma o **prefixo** esperado (`AC2 (a)`; nas três do P07, `AC2 (c)`) e não só "deu problema". O `test('AC6 ...')` existente fica **sem edição** (D1).
5. **AC5 (fonte real, nada existente editado):** os 5 testes de hoje seguem verdes sem edição; `lerSuporte` sobre `LaudoUploader.tsx` devolve `problemas` vazio e o mesmo `href` de hoje; `git diff -U0` do arquivo de teste não remove nem edita linha de `test(...)` (o corpo de `lerSuporte` é o único trecho existente que muda).
6. **AC6 (cada mutante morre, medido):** aplicados **um por vez** ao componente em cópia `git archive HEAD` fora da árvore (por AST ou por substituição exata, como o gate), deixam vermelho no arquivo de teste, por causa do `AC2` (e não por erro de leitura): Q15, Q16, Q17, S01 a S07, P01 e P03 a P07 (tabela "Mutantes"), e os controles que já caem hoje (duplicata no corpo; duplicata no topo; import no lugar da constante; dois usos), que **têm de continuar caindo**.
7. **AC7 (equivalentes ficam verdes; limites declarados):** `{ const SUPPORT_HREF }` em bloco, `for (const SUPPORT_HREF of ...)` e `catch (SUPPORT_HREF)` fora do `<a>` devolvem `[]` (hoje reprovam; passam a aprovar porque o link não muda). Limites declarados (D6), sem teste que finja prendê-los: **S08** na forma literal (`{...{ href: BAD }}` depois do `href`) fica verde no guardrail, mas cai no `typecheck` (`TS2783`, medido pelo `@po`); **S08b** (atributo espalhado de objeto tipado com `href?: string`, depois do `href`) e **S09** (`onClick` com `preventDefault` e `window.open`) ficam verdes no guardrail, no `eslint` e no `tsc` (medido); `href` duplicado no `<a>` cai no `eslint` (`react/jsx-no-duplicate-props`, erro) e no `tsc` (`TS17001`).
8. **AC8 (regra da casa):** `guardrails-sem-import.test.ts` verde sem edição; o arquivo continua importando só `node:assert/strict`, `node:fs`, `node:path`, `node:test` e `typescript`, mantém o cabeçalho de guardrail (`:1-4`) e **não** importa nada de `src/`. O programa do `TypeChecker` é em memória (nenhuma leitura de disco além das duas que o teste já faz; nada de rede).
9. **AC9 (mensagens e PII):** os problemas novos dizem o tipo do nó achado (`ts.SyntaxKind`), nunca o valor da constante, o link, o texto nem o número; as amostras usam número fictício (`0`, como o AC6 de hoje); nenhum `console.*` novo; o número de telefone não aparece na story, no teste novo nem na saída.
10. **AC10 (nada em `web/src`):** `git diff --stat` mostra só `web/tests/unit/guardrails/suporte-whatsapp-com-acento.test.ts`, esta story e, no fim, o gate do `@qa` e o plano (do orquestrador). Nenhum arquivo de `web/src`, `supabase/`, `.aiox-core/` nem outro teste muda.
11. **AC11 (sem caractere invisível literal):** nenhum dos arquivos tocados tem caractere invisível literal. Verificação: `rg -nP '[\x{00A0}\x{00AD}\x{034F}\x{061C}\x{115F}\x{1160}\x{17B4}\x{17B5}\x{180E}\x{2000}-\x{200F}\x{2028}-\x{202F}\x{205F}-\x{206F}\x{2800}\x{3000}\x{3164}\x{FEFF}\x{FFA0}]'` sobre os dois arquivos sem achado. Os escapes `\u00e1`, `\u00e3`, `\u0301` e `\u0303` do teste existente ficam como estão (escritos como escape no fonte, nunca como caractere literal).
12. **AC12 (gate de saída):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK." na saída; contagem de `npm test` igual à da base da cabeça rebaseada (1913 em `ea9bc4c`) mais os testes novos (pelo menos 2); `git status --porcelain` limpo ao fim. `npm run check:predeploy` recomendado antes de entregar.

## Mutantes que `@dev` e `@qa` devem matar

`F` = `LaudoUploader.tsx`, `T` = o teste. Os textos de mutação estão na tabela "Estado de hoje"; `BAD` é um link com o texto sem acento. O `@dev` e o `@qa` aplicam em cópia, nunca na árvore.

| Id | Mutação (resumo) | Hoje | Tem de cair em |
|---|---|---|---|
| Q15 | `let` + reatribuição em nível de módulo | verde | AC2, AC4 (do teste existente) e o novo AC1 |
| Q16 | `const { SUPPORT_HREF } = {...}` no corpo | verde | AC1 a AC4 e o novo AC2 |
| Q17 | `SUPPORT_HREF = BAD` nos parâmetros desestruturados | verde | AC1 a AC4 e o novo AC2 |
| S01 | só `let` | verde | AC2, AC4 |
| S02 | `var` + atribuição | verde | AC2, AC4 |
| S03 | `const [SUPPORT_HREF] = [BAD]` | verde | AC1 a AC4 |
| S04 | `function SUPPORT_HREF` no corpo | verde | AC1 a AC4 |
| S05 | parâmetro posicional | verde | AC1 a AC4 |
| S06 | atribuição por desestruturação (com `let`) | verde | AC2, AC4 |
| S07 | `+=` (com `let`) | verde | AC2, AC4 |
| P01 (`@po`) | `export let` e função exportada que reatribui | verde | AC2, AC4 e o novo AC1 |
| P03 (`@po`) | o `<a>` dentro de `((SUPPORT_HREF: string) => <a href={SUPPORT_HREF}>...</a>)(BAD)` (sombra dentro do `<a>`) | verde | AC1 a AC4 e o novo AC2 |
| P04 (`@po`) | `function SUPPORT_HREF` no topo depois da constante (o `tsc` reprova, `TS2300`) | verde | AC2 e o novo AC2 |
| P07a (`@po`) | `function encodeURIComponent(_t: string) { return 'Ola' }` no topo (`eslint` só avisa; `tsc` 0; suíte 1913/1913) | verde | AC2 e o novo AC2 (`AC2 (c)`) |
| P07b (`@po`) | `const encodeURIComponent = (_t: string) => 'Ola'` no topo | verde | AC2 e o novo AC2 (`AC2 (c)`) |

**Controles que já caem hoje e continuam caindo:** duplicata `const SUPPORT_HREF` no corpo; duplicata `const SUPPORT_HREF` no topo (P05: o desenho B sem a contagem de nível superior a aprova, medido pelo `@po`; o `tsc` reprova com `TS2451`); `import` no lugar da constante; dois `href={SUPPORT_HREF}`.

**Equivalentes ou declarados (têm de ficar verdes no guardrail):** bloco interno, `for-of` e `catch` fora do `<a>`; `export const`; anotação de tipo; segunda leitura; parâmetro de função interna fora do `<a>`; propriedade com o nome; `export { SUPPORT_HREF }`; atributo espalhado antes do `href`; **S08** (cai no `typecheck`, `TS2783`), **S08b** e **S09** (vivos em tudo; limites declarados, D6).

**Do verificador:** o `@dev` mede, **antes** do desenho novo, que o detector de hoje deixa passar Q15, Q16, Q17 e S01 a S07 (amostras do AC4 vermelhas) e, depois, que cada uma cai com o motivo certo. Afrouxamentos do próprio verificador a testar: trocar `NodeFlags.Const` por outra bandeira, trocar a checagem do tipo da declaração por `true`, resolver o símbolo de outro identificador que não o do `href`, tirar a contagem de nível superior e tirar a checagem de `encodeURIComponent`; cada um deve deixar pelo menos uma amostra vermelha (as duas últimas: P05 e P07).

## Tarefas

- [x] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, o gate da `LAB-FIX-015` (`:127-133`, `:169-189`) e o teste inteiro.
- [x] Cópia `git archive HEAD` fora da árvore (`web/node_modules` por link); confirmar a base (arquivo isolado 5/5; suíte inteira com o número da cabeça).
- [x] **Medir antes (vermelho do mundo real):** aplicar Q15, Q16, Q17, S01 a S07, P01, P03, P04 e P07a/P07b ao componente da cópia e confirmar o arquivo de teste verde (os 5 casos); guardar.
- [x] **Vermelho (AC4):** escrever o teste novo `REL-FIX-042 AC4` com as amostras erradas do AC1 e AC2 sobre o `lerSuporte` de hoje e ver cada uma cair por falta de problema; escrever o `AC4b` (certas, AC3) e ver o que já passa e o que reprova hoje (bloco, `for-of`, `catch`).
- [x] **Verde (AC1, AC2, AC3):** reescrever o trecho de declaração e uso de `lerSuporte` com `ts.createProgram` em memória, `getSymbolAtLocation` e a exigência de `const`; manter o prefixo `AC2 (a)`, as mensagens e o retorno de `Suporte`. Ver as amostras verdes e os 5 testes existentes verdes.
- [x] Conferir AC5: `lerSuporte` no fonte real sem problemas e `href` igual; `git diff -U0` do teste sem remoção de `test(`.
- [x] Rodar os mutantes (AC6) um por vez em cópia, com o arquivo isolado; depois os controles e os equivalentes (AC7). Registrar `falhou/total` e o teste que caiu.
- [x] Afrouxar o verificador de cinco jeitos (Mutantes, "Do verificador") e confirmar amostra vermelha em cada um.
- [x] Conferir AC8 a AC11 (imports, mensagens sem valor, `git diff --stat`, `rg` dos invisíveis).
- [x] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` (procurar "Piso de cobertura: OK."); `git status --porcelain` limpo.
- [x] Marcar as caixas, preencher a File List e o Dev Agent Record.

## Riscos

1. **Falso positivo em refatoração legítima.** Mover `SUPPORT_HREF` para outro módulo (D-04) faz o detector reprovar com `declarations` do tipo `ImportSpecifier`; é o aviso que o cabeçalho do teste já dá ("migrar este teste para importar o módulo novo"). Anotar o template com `as const`/`satisfies` já reprova hoje por AC2 (b) e continua. Sombra do nome que não alcança o `<a>` passa a ser aceita (hoje reprova): é a única mudança que **afrouxa**, e só onde o link não muda (D4).
2. **Programa do `TypeChecker` em teste de guardrail.** Mais pesado que `createSourceFile` (10 a 25 ms por programa, medido), e depende de API pública de `typescript` 5.9.3. Mitigação: um arquivo, `noLib`, `noResolve`, nenhum acesso a disco; `guardrails-sem-import` continua verde.
3. **S08b e `onClick` ficam vivos (correção do `@po`).** O S08 literal (`{...{ href: ... }}` depois do `href`) cai no `typecheck` com `TS2783` (medido pelo `@po`; o `@sm` só o mediu no guardrail). Ficam vivos no guardrail, no `eslint` e no `tsc`: atributo espalhado de objeto tipado com `href?: string` depois do `href` (S08b) e `onClick` que chama `preventDefault` e `window.open` (S09), ambos medidos. Declarados (D6); sem teste que finja prendê-los.
4. **Teste que passa pela razão errada.** Cada amostra errada afirma o prefixo `AC2 (a)`, para não passar por "erro de leitura" ou por problema de outra regra.
5. **Número no log.** As mensagens citam o tipo do nó, não o valor; o AC9 confere.
6. **Caractere invisível.** Edição futura; o AC11 pede conferência por comando.
7. **Reprovação conservadora (`@po`).** `namespace SUPPORT_HREF` ou `interface SUPPORT_HREF` ao lado da constante dão ao símbolo duas declarações e o desenho B reprova, embora o link não mude (P06, medido com `namespace`). Aceito: falha fechada, forma improvável.
8. **Atualização do `typescript` (`@po`).** Se uma versão nova mudar `getSymbolAtLocation` em JSX, o símbolo vem vazio e o guardrail reprova ("0 declarações"): falha fechada, não aprovação silenciosa.

## Fora de escopo

- Qualquer mudança em `LaudoUploader.tsx`, `WhatsAppFloat.tsx` ou outro arquivo de `web/src`; o texto, o número e o `encodeURIComponent` não mudam.
- O limite do número trocado nos dois arquivos (Q06 e INFO-LF15-01 do gate; pergunta 2 ao dono).
- Refatorar ou dividir `LaudoUploader.tsx` (D-04) e migrar o guardrail para um módulo extraído.
- Pegar atributo espalhado ou `onClick` que desvia o link (S08b, S09; D6 do `@po`, sem B-97); teste de comportamento (clicar e ver o link); conferência em navegador ou no WhatsApp (COND-LF15-02, com o dono).
- Os demais guardrails do diretório; qualquer teste existente.

## Não conferido (registro do `@sm`)

- Os mutantes S01 a S08 só foram rodados contra o **arquivo de teste isolado**; suíte inteira, `lint` e `typecheck` só para Q15, Q16 e Q17.
- `onClick` que desvia o link: não medido.
- O protótipo B foi aplicado ao arquivo de teste de uma cópia (5/5, `eslint` 0, `tsc` 0, `guardrails-sem-import` 3/3), mas **não** foi rodado na suíte inteira nem no CI; a suíte inteira só foi medida com o teste de hoje.
- Comportamento do desenho B em outro sistema operacional ou outra versão de `typescript` (só Linux, Node v22.23.5, TypeScript 5.9.3).
- Sem conferência em navegador nem no WhatsApp (nenhum dos dois é necessário para esta story).
- `accumulated-context.md`: o arquivo não foi encontrado nesta árvore para cruzar coerência; a coerência com a `LAB-FIX-015` e o gate foi conferida à mão.

## Invariantes respeitados

Nenhuma migration, rota, autorização, dado clínico, segredo ou `service role` tocado (nada de `supabase/`, `web/src/app/api/` nem `web/src/lib/`); tenancy e RLS intactos; sem PII em log (o número de telefone fica fora da story, do teste novo e das mensagens); calculadoras e produção intocadas; nenhum arquivo de `.aiox-core/` editado; story só de teste, `web/src` sem diff.

## Decisões abertas para o `@po` (propostas do `@sm`; decididas em "Decisões do `@po`", que prevalece)

- **D1 (onde entram as amostras).** Proposta: teste novo `REL-FIX-042 AC4` (e `AC4b`), sem editar `test('AC6 ...')`, porque a linha pede "nenhum teste existente editado" e "amostras novas no AC6" ao mesmo tempo. Alternativa: aceitar edição do AC6 e relaxar a regra "nada editado". Recomendo teste novo.
- **D2 (desenho).** Proposta: B (`TypeChecker`), limites declarados. Alternativa: A (AST endurecido, lista fechada de ocorrências), com 4 falsos positivos medidos. Recomendo B.
- **D3 (atribuição).** Proposta: não varrer atribuição; `const` + `typecheck` cobrem (medido `TS2588`). Alternativa: varredura explícita no guardrail (mais código, mais falso positivo). Recomendo não varrer.
- **D4 (sombra fora do `<a>`).** Proposta: passa a ser aprovada (hoje reprova). Alternativa: manter a reprovação por nome além do B (guardrail mais rígido, volta o falso positivo). Recomendo aprovar.
- **D5 (estimativa).** Proposta: 0,1 d, não 0,05 d (ver abaixo). Se o `@po` fixar 0,05 d, cortar S05 a S07 e o afrouxamento do verificador.
- **D6 (S08 e `onClick`).** Proposta: declarar e não prender. Alternativa: abrir linha própria se o `@po` quiser prender atributo espalhado (B-97, abaixo, seria o lugar).

## Validação do `@po`

**Veredito: GO, 8/10** (2026-12-08, Pax). Story só de teste, bem levantada: o estado medido do `@sm` confere por execução (Q15 a Q17 e S01 a S07 verdes hoje, o falso positivo da sombra fora do `<a>`, o desenho B matando tudo sem falso positivo nas amostras dele, o custo por programa). O `@po` achou duas burlas que o desenho B como escrito deixava passar (`encodeURIComponent` sombreada, P07; segunda `const` no topo, P05, que hoje cai e voltaria a passar no guardrail), corrigiu o S08 (cai no `typecheck`) e um caractere combinante literal no AC11; ACs, mutantes, tarefas e estimativa ajustados.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Título claro e objetivo | PASS | Diz o que muda (o guardrail passa a resolver a ligação) e que é só teste |
| 2 | Descrição completa | PASS | Problema em linguagem simples e no código com arquivo:linha conferidos nesta árvore (`LaudoUploader.tsx:41-43` e `:888`; detector `:48-80`; 5 testes) |
| 3 | ACs testáveis | PARCIAL (corrigido pelo `@po`) | Testáveis, mas o AC2 aprovava P05 e P07 (medido no protótipo B), o AC7 dava o S08 como vivo em tudo (cai no `tsc`, `TS2783`) e o AC11 tinha `U+0301` e `U+0303` literais. Corrigidos AC1, AC2, AC3, AC4, AC6, AC7, AC11 e AC12 |
| 4 | Escopo (dentro e fora) | PASS | Um arquivo de teste; `web/src` e testes existentes fora; S08b e `onClick` fora (D6) |
| 5 | Dependências | PASS | B-64 Done no `main`; `@dev` rebaseia sobre `origin/main` |
| 6 | Estimativa | PASS (ajustada) | 0,15 d (D5) |
| 7 | Valor | PASS | Único atalho do veterinário quando o envio falha; tira também um falso positivo |
| 8 | Riscos | PASS (ampliados) | Riscos 3 corrigido; 7 e 8 novos |
| 9 | Critério de pronto | PASS | `lint`, `typecheck`, `test` com "Piso de cobertura: OK.", mutante por mutante, `git diff -U0` sem linha de `test(` removida |
| 10 | Alinhamento com o plano | PARCIAL (corrigido) | Divergências 1 a 7 do `@sm` confirmadas; a linha B-77 precisa de texto novo (desenho, amostras em teste novo, estimativa): ver "Texto proposto para o plano" |

Executor `@dev`, gate `@qa`. Sem UI, sem segurança nova, sem banco, sem PII. CodeRabbit: não se aplica.

### Conferido por execução

Cópia `git archive HEAD` de `3fca7d5` (`local/b77`, base `ea9bc4c`) fora da árvore, `web/node_modules` por link, Node 22.23.5, TypeScript 5.9.3; scripts e saídas no rascunho `po-b77/` da sessão (não versionado): `scripts/mut.py` (mutantes por troca de trecho único, com asserção de unicidade), `scripts/run.sh`, `scripts/lt.sh`, `scripts/tempo.mjs`, `variants/B.ts`, `variants/Bplus.ts`, `variants/Bfinal.ts`, `out/`. Componente e teste restaurados depois de cada mutante e conferidos por `diff -r` contra a base; a árvore ficou limpa. O número de telefone não aparece em nenhuma saída guardada pelo `@po` (mascarado).

1. **Base:** arquivo isolado 5/5; suíte inteira com o teste de hoje 1913/1913, "Piso de cobertura: OK." Confere com o `@sm`.
2. **Hoje (detector atual), arquivo isolado:** Q15, Q16, Q17, S01 a S08 **verdes** (confere). Q15, Q16, Q17 e P07a também na **suíte inteira: 1913/1913** cada, com "Piso de cobertura: OK." (confere). Falso positivo confirmado: bloco interno, `for-of` e `catch` fora do `<a>` reprovados por "2 declarações". Controles: duplicata no corpo, import, dois usos e P02 caem (confere).
3. **Burlas do `@po` contra o detector de hoje:** P01 (`export let`), P03 (sombra dentro do `<a>`), P04 (`function` no topo), P06 (`namespace`), P07a, P07b, P07c (`encodeURIComponent` sombreada), S08b e S09 (`onClick`) **verdes**; já caem no guardrail: `as const` e `satisfies` no template e `declare const` sozinho (`AC2 (b)`), `declare const` antes da constante (`AC2 (a)`, 2 declarações) e valor calculado no template (`String.fromCharCode(79) + ...`, `AC2 (c)`). O `href` duplicado no `<a>` fica verde no guardrail e cai no `eslint` e no `tsc` (item 6).
4. **Protótipo B do `@po`** (`lerSuporte` reescrito na cópia como o AC2 do `@sm`, nenhum `test(` editado): fonte real 5/5. Mata Q15, Q16, Q17, S01 a S07, P01, P02, P03, P04, P06 e os controles; aprova os 9 equivalentes (bloco, `for-of`, `catch`, `export const`, anotação, segunda leitura, parâmetro fora do `<a>`, propriedade, `export { SUPPORT_HREF }`). **Deixa passar P05** (segunda `const` no topo: o símbolo da segunda declaração é outro; hoje cai; o `tsc` reprova com `TS2451`) e **P07a, P07b, P07c** (o desenho não olha a ligação de `encodeURIComponent`; P07a: `eslint` 0 erros e 1 aviso, `tsc` 0, suíte 1913/1913).
5. **Protótipo B com as decisões do `@po`** (`variants/Bfinal.ts`: mais a contagem de declarações de nível superior com o nome e `encodeURIComponent` sem símbolo no programa `noLib`): mata tudo do item 4 mais P05 e P07a a P07c, com as mensagens `AC2 (a)` e `AC2 (c)`; os 9 equivalentes e o espalhado antes do `href` verdes. Na cópia: `eslint src/ scripts/ tests/` 0, `tsc --noEmit` 0, `npm test` (`web/`) **1913/1913**, "Piso de cobertura: OK." (sem testes novos; só o detector trocado).
6. **S08 e vizinhos** (`eslint` no componente e `tsc --noEmit`): S08 literal: guardrail verde, `tsc` **`TS2783`** (cai no gate); S08b (espalhado de objeto tipado `{ href?: string }` depois do `href`): verde, `eslint` 0, `tsc` 0; S09 (`onClick` com `window.open`): verde, 0, 0; espalhado **antes** do `href`: verde e equivalente; `href` duplicado: `react/jsx-no-duplicate-props` (erro) e `TS17001`.
7. **Custo:** mediana de 19 repetições sobre o componente real: `createSourceFile` 8,4 ms; `createProgram` com `getTypeChecker` 16,2 ms (36 ms na primeira). Arquivo de teste isolado: 535 ms hoje, 584 ms com `Bfinal`.
8. **Desenho A** (protótipo do `@sm`, `sm-b77/proto.mjs`, rodado de novo): reprova 4 das 6 amostras legítimas (parâmetro interno, segunda leitura, propriedade, bloco), aprova S08. Confere.

### Burlas testadas pelo `@po`

| Id | Burla | Hoje | B do `@sm` | B do `@po` | `eslint` / `tsc` |
|---|---|---|---|---|---|
| P01 | `export let` + reatribuição em função exportada | verde | cai (`const`) | cai | 0 / 0 |
| P02 | `import { OUTRO as SUPPORT_HREF }` (reexport com alias) | cai | cai (`ImportSpecifier`) | cai | não medido |
| P03 | sombra **dentro** do `<a>` (parâmetro de função que envolve o `<a>`) | verde | cai (`Parameter`) | cai | aviso / 0 |
| P04 | `function SUPPORT_HREF` no topo depois da constante | verde | cai (`FunctionDeclaration`) | cai | 0 / `TS2300` |
| P05 | segunda `const SUPPORT_HREF` no topo | cai | **verde** | cai | 0 / `TS2451` |
| P06 | `namespace SUPPORT_HREF` ao lado (não muda o link) | verde | cai (2 declarações) | cai (conservador) | não medido |
| P07a | `function encodeURIComponent` no topo | verde | **verde** | cai (`AC2 (c)`) | aviso / 0 |
| P07b | `const encodeURIComponent = ...` no topo | verde | **verde** | cai | aviso / 0 |
| P07c | `import { x as encodeURIComponent }` | verde | **verde** | cai | não medido |
| P08 | `as const` no template | cai (`AC2 (b)`) | cai | cai | não medido |
| P09 | `satisfies string` no template | cai (`AC2 (b)`) | cai | cai | não medido |
| P10 | `declare const SUPPORT_HREF: string` (sozinho ou antes) | cai | cai | cai | não medido |
| P11 | valor calculado no template (`String.fromCharCode(79) + ...`) | cai (`AC2 (c)`) | cai | cai | não medido |
| S08b | espalhado tipado `{ href?: string }` depois do `href` | verde | verde | verde (D6) | 0 / 0 |
| S09 | `onClick` com `preventDefault` e `window.open` | verde | verde | verde (D6) | 0 / 0 |

### Não conferido pelo `@po`

- A implementação: só protótipos descartáveis; mensagens, ordem das regras e o texto das amostras são do `@dev`.
- Os afrouxamentos do verificador (Mutantes, "Do verificador"): não rodados pelo `@po`.
- `npm run lint` e `npm run typecheck` da raiz por mutante (só `eslint` no componente e `tsc --noEmit` em `web/`); `lint` e `tsc` de P02, P06, P07c e P08 a P11.
- S01 a S07 na suíte inteira (só no arquivo isolado, como o `@sm`).
- CI, outras plataformas além de Linux, outras versões de Node e `typescript`.

## Decisões do `@po`

Prevalecem sobre as propostas do `@sm` e sobre o texto antigo da story onde houver conflito.

| # | Decisão | Motivo |
|---|---|---|
| D1 | **Teste novo** (`REL-FIX-042 AC4` e `AC4b`); `test('AC6 ...')` sem edição | A linha pede ao mesmo tempo "amostras no AC6" e "nenhum teste existente editado"; vale a segunda, que é a regra da casa e permite ao `@qa` provar por `git diff -U0` |
| D2 | **B (`TypeChecker`), com dois acréscimos**: (i) uma só declaração de nível superior chamada `SUPPORT_HREF` (variável, função, classe, enum ou import), `AC2 (a)`; (ii) `encodeURIComponent` sem símbolo no programa em memória (`noLib`), `AC2 (c)`. Host do compilador escrito à mão, só em memória (`getSourceFile`, `fileExists` e `readFile` só para o arquivo; nenhum `ts.sys`) | Medido: B faz a pergunta certa e não tem os 4 falsos positivos do A; mas, como escrito, aprova P05 (que hoje cai, regressão de controle; só o `tsc` pegaria) e P07 (mesmo defeito do TEST-LF15-01, "pelo nome e não pela ligação", em `encodeURIComponent`). Os dois acréscimos custam umas 15 linhas e foram medidos. Custo de manter `createProgram`: ~8 ms a mais por programa, ~50 ms no arquivo; API pública e estável; se mudar, o guardrail falha fechado (Riscos 8). A fica descartado |
| D3 | **Não varrer atribuição** | Com `const` exigido na declaração ligada ao `href`, atribuição só existe para `let`/`var` (reprovados, inclusive `export let`, P01) ou quebra o `tsc` (`TS2588`) |
| D4 | **Aprovar sombra fora do `<a>`** e reprovar sombra dentro dele | O link não muda fora; dentro, o B pega (P03 medido). Tira o falso positivo de hoje |
| D5 | **0,15 d** | O `@sm` mediu 0,1 d para 18 amostras e 10 mutantes; os acréscimos da D2 somam 2 regras, ~11 amostras e 7 mutantes a medir, mais 2 afrouxamentos do verificador |
| D6 | **Declarar S08b e S09; não abrir a B-97** | O S08 literal já cai no `typecheck` (`TS2783`), então o caso que o `@sm` queria levar à B-97 não está vivo no gate. Os que vivem (espalhado tipado opcional e `onClick`) exigem mudar o comportamento do botão de propósito, fora do risco de manutenção que este guardrail vigia (perder o acento); prendê-los por AST seria uma lista de atributos proibidos sempre incompleta (outros eventos, `ref`, componente envolvente). A prova de comportamento é a COND-LF15-02, com o dono |

**Arquivo que o `@dev` toca:** `web/tests/unit/guardrails/suporte-whatsapp-com-acento.test.ts` (corpo de `lerSuporte` e um auxiliar do programa em memória; 5 → pelo menos 7 testes; nenhuma linha de `test(` existente removida ou editada), mais esta story (caixas, File List, Dev Agent Record).

## Estimativa

O plano diz 0,05 d (cerca de 25 minutos de um dia de 8 h). **Não cabe**: o trabalho tem teste novo com 18 amostras (12 erradas e 6 certas), reescrita do detector com `TypeChecker`, 10 mutantes mais controles e equivalentes rodados um por vez, três afrouxamentos do verificador e o gate (a suíte inteira leva cerca de 65 s com `lint` e `typecheck` na cópia de medição). Proposta: **0,1 d**. O protótipo de B (medição acima) é a parte barata; o que pesa é a prova por mutante. **Decidido pelo `@po`: 0,15 d** (D5).

## Texto proposto para o plano

**Decisão do `@po`:** a linha B-77 precisa de correção (desenho B com dois acréscimos, amostras em teste novo, burlas a mais, estimativa 0,15 d). **Nenhuma linha nova** (D6: sem B-97).

**Linha B-77 corrigida** (substitui a de `docs/plano-conclusao-2026-12.md:135` no `main`; 6 colunas e 7 barras, nenhuma barra dentro de célula):

```
| B-77 | Guardrail do texto do WhatsApp do suporte não resolve a ligação de `SUPPORT_HREF`, o que sobra depois da `LAB-FIX-015` (gate do `@qa`; só teste, sem mudar código; story `REL-FIX-042`, GO 8/10 do `@po`): TEST-LF15-01, o detector de `web/tests/unit/guardrails/suporte-whatsapp-com-acento.test.ts` acha `SUPPORT_HREF` e `encodeURIComponent` pelo nome e não exige `const`; sobrevivem, com os 5 casos verdes, a suíte inteira verde e o `lint` sem erro, `let` reatribuída em nível de módulo, `const { SUPPORT_HREF } = {...}` no corpo de `LaudoUploader`, `SUPPORT_HREF` com valor padrão nos parâmetros desestruturados do componente, o `<a>` dentro de função com parâmetro `SUPPORT_HREF` e `encodeURIComponent` sombreada por função ou constante do arquivo (medido pelo `@po`); em todos o botão abre outro texto. Limites declarados, sem linha nova: atributo espalhado de objeto com `href` opcional depois do `href` e `onClick` que desvia o link (o espalhado literal cai no `typecheck`, `TS2783`). Código atual certo. Origem: gate da `LAB-FIX-015`. Baixa prioridade | `@dev` `@qa` | B-64 | 0,15 d | O detector resolve o identificador do `href` pelo `TypeChecker` (programa em memória, `noLib`) e exige uma `VariableDeclaration` `const` de nível superior, uma só declaração com o nome no topo e `encodeURIComponent` sem declaração no arquivo; sombra fora do `<a>` passa a ser aprovada; amostras erradas e certas em testes novos (`REL-FIX-042 AC4` e `AC4b`), sem editar o AC6 nem outro teste existente; cada mutante citado morre; `lint`, `typecheck` e `test` verdes |
```

**Quando implementada:** o `@qa` preenche o veredito e o `N/N` do `npm test` no início da primeira célula, como nas demais linhas; as outras colunas ficam como acima.

O texto que o `@sm` propôs para a B-97 **não foi aceito** (D6 do `@po`) e saiu desta seção; está na versão 0.1 da story (commit `3fca7d5`), só como histórico.

## File List (prevista)

- `web/tests/unit/guardrails/suporte-whatsapp-com-acento.test.ts` (corpo de `lerSuporte` e auxiliar do programa em memória; testes novos `REL-FIX-042 AC4` e `AC4b`; cabeçalho de comentário se preciso, citando os limites S08b e S09)
- `docs/stories/REL-FIX-042.guardrail-do-whatsapp-do-suporte-resolve-a-ligacao-de-support-href.md` (esta story: caixas, File List, Dev Agent Record)
- No fim, pelo orquestrador: o gate do `@qa` e o plano.

## File List

- `web/tests/unit/guardrails/suporte-whatsapp-com-acento.test.ts` (modificado: cabeçalho de comentário com os limites S08b e S09; corpo de `lerSuporte` reescrito; auxiliares novos `programa`, `nomesDeLigacao`, `nomesNoTopo` e `PALAVRA_DA_DECLARACAO`; testes novos `REL-FIX-042 AC4`, `AC4b` e `AC9`; nenhum `test(...)` existente editado)
- `docs/stories/REL-FIX-042.guardrail-do-whatsapp-do-suporte-resolve-a-ligacao-de-support-href.md` (esta story: status, caixas, File List, Dev Agent Record, Change Log)

## Dev Agent Record

**Agente:** `@dev` (Dex), modo YOLO, TDD. Worktree `wt-b77`, branch `local/b77`, rebaseada sobre `origin/main` em `4a56be9` (base da medição). Node v22, TypeScript 5.9.3. Evidências (não versionadas) no rascunho `dev-b77/` da sessão: `out/vermelho.txt`, `out/diag-amostras.txt`, `out/resumo-hoje.txt`, `out/resumo-final.txt`, `out/resumo-verificador-final.txt`, `out/tempo.txt`, `out/gate-*.txt`; scripts `scripts/mut.py` (adaptado do `po-b77/`, troca de trecho único com asserção), `scripts/vmut.py` e `scripts/run.sh`. Mutações só na cópia `git archive HEAD` (`dev-b77/copia`), restauradas a cada rodada; `diff -r` de `web/src` da cópia contra o worktree vazio no fim.

### Commits

- `5f263d4` `test(guardrails): ...` detector com `TypeChecker` e testes `REL-FIX-042 AC4` e `AC4b`.
- `5f65921` `test(guardrails): ...` reforço `REL-FIX-042 AC9` (afrouxamento do verificador que ficava vivo).
- Este commit de story.

### Vermelho (detector de hoje, antes da troca)

- `REL-FIX-042 AC4`: **17 de 21** amostras erradas sem problema (S01, Q15, S02, S06, S07, P01, Q16, Q17, S03, S04, S05, P03, P04, P06, P07a, P07b, P07c); as 4 que já caíam são os controles (import, P02, segunda `const` no corpo, P05).
- `REL-FIX-042 AC4b`: 7 de 8 certas passavam; o bloco interno fora do `<a>` reprovava ("2 declarações"), o falso positivo do D4.
- O vermelho não foi commitado sozinho: o primeiro commit leva teste e detector juntos, para nenhum commit da branch ficar com a suíte vermelha. A saída do vermelho está em `out/vermelho.txt`.

### Verde (implementação)

- `programa()`: `ts.createProgram` de um arquivo, com `noLib`, `noResolve`, `types: []`, `jsx: preserve` e host escrito à mão (`getSourceFile`, `fileExists` e `readFile` só para o arquivo em memória; nenhum `ts.sys`, nenhuma leitura de disco nem rede).
- `lerSuporte`: acha os `href={SUPPORT_HREF}` (1 exigido, `AC2 (e)`); conta os nomes de valor `SUPPORT_HREF` no nível superior (variável, também por desestruturação, função, classe, enum, namespace, import, `import =`), 1 exigido, `AC2 (a)`; resolve o identificador do `href` com `getSymbolAtLocation` e exige 1 declaração, `VariableDeclaration` com nome identificador (`AC2 (a): o href se liga a <SyntaxKind>`), `const` exato pela máscara `BlockScoped` (`let`, `var`, `using` e `await using` reprovam) e instrução de nível superior; `encodeURIComponent` sem símbolo no programa `noLib` (`AC2 (c): encodeURIComponent se liga a <SyntaxKind> do arquivo`). O resto (template, número, texto, NFC) não mudou.
- Fonte real: `problemas` vazio e `href` idêntico ao do detector antigo (comparado na cópia, sem imprimir o link). Os 5 testes existentes verdes sem edição; `git diff -U0` do teste contra a base só remove linhas do corpo de `lerSuporte` (nenhuma linha de `test(`).

### Mutantes no componente (arquivo de teste isolado, `pass/tests`)

| Grupo | Mutantes | Hoje (5 testes) | Depois (8 testes) | Testes que caem / motivo |
|---|---|---|---|---|
| `let`/`var` | Q15, S01, S02, S06, S07, P01 | 5/5 | 6/8 | AC2, AC4; `AC2 (a): SUPPORT_HREF é let` (ou `var`), esperado const |
| Ligação errada | Q16, Q17, S03 (`BindingElement`), S04 (`FunctionDeclaration`), S05 e P03 (`Parameter`) | 5/5 | 4/8 | AC1, AC2, AC3, AC4; `AC2 (a): o href se liga a <tipo>` |
| Topo | P04 (`function` no topo) | 5/5 | 4/8 | AC1 a AC4; 2 declarações no topo e `FunctionDeclaration` |
| Topo | P06 (`namespace`) | 5/5 | 4/8 | AC1 a AC4; 2 no topo e 2 ligadas (`VariableDeclaration`, `ModuleDeclaration`) |
| `encodeURIComponent` | P07a, P07b, P07c | 5/5 | 6/8 | AC2, AC4; `AC2 (c): encodeURIComponent se liga a FunctionDeclaration` (`VariableDeclaration`, `ImportSpecifier`) |
| Controles | P05 (segunda `const` no topo) | 1/5 | 6/8 | AC2, AC4; 2 declarações no topo |
| Controles | duplicata no corpo | 1/5 | 5/8 | AC1, AC2, AC4; não é nível superior |
| Controles | import, P02 | 1/5 | 4/8 | AC1 a AC4; `ImportSpecifier` |
| Controles | dois usos | 3/5 | 6/8 | AC2, AC4; `AC2 (e)` |
| Extras | `using`, `await using` no lugar de `const` | não medido | 6/8 | AC2, AC4; `é using` / `é await using` |
| Já caíam | P08, P09, P10 (`declare` sozinho e antes), P11, `href` com `.map` sombreado | 1/5 ou 3/5 | 4/8 | AC1 a AC4 (`AC2 (b)`, `(a)`, `(c)`, `(e)`) |

Equivalentes e legítimos verdes **8/8**: bloco, `for-of` e `catch` fora do `<a>` (hoje 1/5, o falso positivo removido), `export const`, anotação de tipo, segunda leitura, parâmetro de função fora do `<a>`, propriedade, `export { SUPPORT_HREF }`, espalhado antes do `href`. Limites declarados (D6) verdes 8/8 no guardrail: S08 (cai no `typecheck`, `TS2783`, medido pelo `@po`), S08b, S09 e `href` duplicado (cai no `eslint` e no `tsc`, medido pelo `@po`).

### Afrouxamentos do verificador (aplicados ao teste na cópia, componente real)

| Id | Afrouxamento | `pass/tests` | Teste que cai |
|---|---|---|---|
| V1a | `NodeFlags.Const` trocado por `NodeFlags.Let` | 3/8 | AC2, AC4, AC6 existentes; `REL-FIX-042 AC4` e `AC4b` |
| V1b | trocado por `NodeFlags.None` | 3/8 | idem |
| V1c | qualquer bandeira de bloco aceita como `const` | 7/8 | `REL-FIX-042 AC4` (S01, Q15, S06, S07, P01) |
| V1d | máscara `NodeFlags.Const` no lugar de `BlockScoped` | **8/8 (vivo)** | ver abaixo |
| V2 | checagem do tipo da declaração trocada por `true` | 8/8 antes do reforço; **7/8** depois | `REL-FIX-042 AC9` |
| V3 | resolver o primeiro `SUPPORT_HREF` do arquivo em vez do do `href` | 6/8 | `REL-FIX-042 AC4` (Q16, Q17, S03, S04, S05, segunda `const` no corpo, P03) e `AC9` |
| V4 | sem a contagem de nível superior | 7/8 | `REL-FIX-042 AC4` (P05) |
| V5 | sem a checagem de `encodeURIComponent` | 6/8 | `REL-FIX-042 AC4` (P07a a P07c) e `AC9` |
| Vx | sem a checagem de nível superior da declaração ligada | 7/8 | `REL-FIX-042 AC4` (segunda `const` no corpo) |

- **V2 reforçado** (commit `5f65921`): era vivo só pelo prefixo, porque, quando o `href` se liga a outro nó, as checagens de `const` e de nível superior também dão `AC2 (a)`; o teste novo `REL-FIX-042 AC9` exige que a mensagem cite o tipo do nó (`BindingElement`, `FunctionDeclaration`, `Parameter`, `ImportSpecifier`, `ModuleDeclaration`) e que nenhuma mensagem cite link ou texto.
- **V1d declarado, não reforçado:** com a máscara `Const`, só `await using` (bandeiras `Const | Using`) passaria no guardrail afrouxado. O detector real reprova `await using` (medido, 6/8). E o `typecheck` reprova o mutante no componente (`TS2851`, medido na cópia: o inicializador de `await using` tem de ser descartável). Não acrescentei amostra porque o AC4 fixa 21 amostras.

### Tempo

Arquivo de teste isolado, mediana de 5 rodadas: **428 ms** antes, **540 ms** depois (o `@po` mediu 535 ms e 584 ms).

### Gate local (raiz do worktree)

- `npm run lint`: exit 0, sem aviso. `npm run typecheck`: exit 0.
- `npm test`: **1962/1962** (base rebaseada 1959/1959, mais 3 testes novos), `src/lib/**` 88/94 arquivos, `src/app/api/**` 21/21, "**Piso de cobertura: OK.**" (`guardrails-sem-import` verde, sem edição).
- `npm run check:migrations`: PASS (45 arquivos ativos).
- `git diff origin/main -- web/src .github supabase`: vazio. AC11: o `rg` do AC11 (mais a faixa `\x{0300}-\x{036F}`) sem achado nos dois arquivos; o número de telefone não aparece no teste nem na story.

### Decisões e desvios

- `[AUTO-DECISION]` Contagem no topo inclui nomes por desestruturação, namespace e `import =` além do que o protótipo `Bfinal` do `@po` contava → incluídos (motivo: `const { SUPPORT_HREF } = ...` no topo ao lado da constante tem símbolo próprio, como o P05; `interface` e `type` ficam fora porque não são valor).
- `[AUTO-DECISION]` `const` exato por `flags & BlockScoped === Const`, não `flags & Const` → máscara (motivo: `await using` tem a bandeira `Const`; V1d).
- `[AUTO-DECISION]` Reforço do V2 em teste novo `REL-FIX-042 AC9` (mensagem com o tipo do nó, AC9), em commit separado, sem mudar o número de amostras do AC4.
- Durante a implementação o `origin/main` avançou de `4a56be9` para `f1d4375` (PR #105: B-74 e REL-FIX-040, sem tocar estes dois arquivos). Não rebaseei de novo; o diff contra `f1d4375` em `web/src`, `.github` e `supabase` também é vazio.
- `npm run check:predeploy` não rodado (recomendado, não exigido).

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Objetivo e contexto | OK | Problema em linguagem simples e no código com arquivo:linha; valor; dependência B-64; 7 divergências com a linha |
| 2. Orientação técnica | OK | Linhas do detector e do componente; dois desenhos medidos; recomendação e limites |
| 3. Referências | OK | Gate (`:127-133`, `:169-189`), plano (`:135`) e teste com linha |
| 4. Autocontida | OK | Tabela de estado medido, mutantes, equivalentes e o que não foi conferido |
| 5. Testes | OK | AC1 a AC12 testáveis; amostras erradas e certas; mutantes que `@dev` e `@qa` matam; ordem TDD |
| 6. CodeRabbit | N/A | Sem seção de CodeRabbit nas stories deste projeto; só teste |

Resultado: **GO para o `@po`**, com D1 a D6 abertas. Olhar primeiro a divergência 1 (a linha pede amostras no AC6 e "nada editado") e a D4 (único ponto em que o guardrail passa a aprovar o que hoje reprova).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-08 | 0.1 | Story criada em Draft a partir da linha B-77 e do gate da `LAB-FIX-015`, com 10 mutantes e 1 limite reproduzidos, dois desenhos prototipados e o escolhido aplicado ao teste de uma cópia | `@sm` (River) |
| 2026-12-08 | 0.2 | Validada pelo `@po`: GO 8/10, Ready. Decisões D1 a D6; acréscimos ao desenho B (contagem no topo, `encodeURIComponent` sem declaração); burlas P01 a P11 medidas; S08 corrigido (cai no `typecheck`); AC1 a AC4, AC6, AC7, AC11 e AC12, mutantes, tarefas, riscos, estimativa (0,15 d) e texto do plano ajustados; sem B-97 | `@po` (Pax) |
| 2026-12-08 | 0.3 | Implementada: detector com `TypeChecker` em memória, testes novos `REL-FIX-042 AC4`, `AC4b` e `AC9`; mutantes e afrouxamentos medidos; gate local verde (1962/1962); Ready for Review | `@dev` (Dex) |
| 2026-12-08 | 1.0 | PR #107 mesclado (`6e867d3`); CI do PR: run `47975715109` (`pull_request`, cabeça `3d790b2`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1972 testes, `src/lib/**` 94.92%, 94.35% e 95.02% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47976682790` (`push`, `6e867d3`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 1972 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed* (03:11 UTC). Plano atualizado (B-77 Concluída); anotação de fechamento no gate da LAB-FIX-015. Status: Done | orquestrador (@devops) |

## QA Results

**Gate:** CONCERNS, não bloqueante (2026-12-08, Quinn). Arquivo: `docs/qa/gates/REL-FIX-042-guardrail-do-whatsapp-do-suporte-resolve-a-ligacao-de-support-href.yml`. Cabeça revisada: `3f79943` (base `84b219d`). Status da story não alterado: Done só depois do merge, com a `COND-RF42-01` (CI do PR verde na cabeça mesclada) cumprida.

**Refeito pelo `@qa`**, em cópia `git archive` fora da árvore, com o worktree sem nenhuma mutação:

- **Escopo:** o diff tem só o teste e esta story; `web/src`, `.github`, `supabase` e `.aiox-core` sem diff. As 13 linhas removidas do teste são do corpo de `lerSuporte`; nenhum `test(` antigo editado (5 para 8). Imports só `node:*` e `typescript`. Com `fs` e `ts.sys` instrumentados, o programa do compilador fez 0 chamadas ao disco. Nenhum caractere invisível literal; o número de telefone não aparece.
- **Vermelho e verde:** o detector de `84b219d` com os testes novos dá 5/8 (17 de 21 amostras erradas sem problema; o bloco interno reprovado); a cabeça dá 8/8.
- **Mutantes da story:** Q15, Q16, Q17, S01 a S07, P01, P03, P04, P06 e P07a a P07c (verdes na base) caem com o prefixo certo; P02, P05, P08 a P11 e os controles seguem caindo; os 10 equivalentes verdes; S08 (`TS2783`), S08b e S09 como declarados.
- **Verificador:** V1a a V1c, V2 a V5 e Vx mortos; V1d vivo, como declarado (só `await using`, que a cabeça reprova e o `tsc` recusa com `TS2851`). Desvios do `@dev` aceitos (vermelho não commitado sozinho, AC9 a mais, V1d).
- **Gate local:** `lint` 0 sem aviso, `typecheck` 0, `npm test` 1962/1962 com "Piso de cobertura: OK." (`src/lib/**` 94,92%, `src/app/api/**` 93,92% em linhas), `check:migrations` PASS. Arquivo isolado: cerca de 0,7 s para 0,9 s.

**Achados** (36 ataques próprios; 13 formas passam o arquivo inteiro com o botão abrindo outro texto, todas por mudança deliberada):

- **TEST-RF42-01 (low):** `encodeURIComponent` global reatribuído antes da constante (`globalThis`, `Object.assign`, `Object.defineProperty`, `eval`, módulo importado, atribuição com `@ts-expect-error`): passa com `lint` exit 0 e `tsc` 0. Já vivo na base.
- **TEST-RF42-02 (low):** S08 literal com `// @ts-expect-error` na linha do `href` passa no guardrail, no `eslint` e no `tsc`.
- **TEST-RF42-03 (low):** afrouxamentos próprios vivos (dois usos, qualquer atributo, ramos da contagem no topo além de variável); as formas que eles soltariam caem no `tsc`.
- **DOC-RF42-01 (low):** os limites declarados citam só S08b e S09.
- **INFO-RF42-01 e 02:** `href={SUPPORT_HREF}` fora do `<a>` do botão (componente falso ou que ninguém usa); `var` em bloco no topo (cai no `eslint` e no `tsc`).

Proposta: declarar na linha B-77 (`closure_proposals.b_77_implementada`), sem linha nova (sem B-97, como na D6), e o fechamento do TEST-LF15-01 para o gate da `LAB-FIX-015` (`closure_lab_fix_015`).

**Não executado:** CI do PR; rebase sobre `f1d4375`; suíte inteira para cada ataque e mutante (só o arquivo isolado, o `eslint` do componente e o `tsc` do `web`); navegador e WhatsApp; `check:predeploy`; CodeRabbit, que não existe neste ambiente.
