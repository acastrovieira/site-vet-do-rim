# REL-FIX-042 — Guardrail do WhatsApp do suporte passa a resolver a ligação de `SUPPORT_HREF` (só teste)

**Status:** Draft
**Tipo:** só teste (SDC) · **Data:** 2026-12-08
**Origem:** item **B-77** de `docs/plano-conclusao-2026-12.md:135` (o que sobra do gate da `LAB-FIX-015`): achado `TEST-LF15-01` (low) de `docs/qa/gates/LAB-FIX-015-texto-do-whatsapp-do-suporte-do-envio-de-laudo-com-acento.yml` (`issues:` em `:169-189`; mutantes vivos Q15, Q16 e Q17 em `mutantes.proprios_vivos`, `:127-133`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** o plano diz 0,05 d; o `@sm` propõe **0,1 d** (D5; ver "Estimativa"). Baixa prioridade.
**Dependência:** `LAB-FIX-015` (B-64, Done, no `main`). Árvore do levantamento: `main` em `ea9bc4c`, worktree `wt-b77`, branch `local/b77`.
**Numeração:** `REL-FIX-042` indicada pelo orquestrador. Linha nova no plano: só a **B-97**, se o `@po` quiser (ver "Texto proposto para o plano").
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

1. **AC1 (TEST-LF15-01; Q15, S01, S02, S06, S07):** `lerSuporte` reprova com problema `AC2 (a): ...` quando `SUPPORT_HREF` não é declarada com `const` (`let`, `var`). Amostras erradas: `let SUPPORT_HREF = ...` sem atribuição; `let` com `SUPPORT_HREF = ...` em função de nível de módulo; `var` com atribuição; `let` com atribuição por desestruturação; `let` com `+=`.
2. **AC2 (TEST-LF15-01; Q16, Q17, S03, S04, S05):** `lerSuporte` resolve o identificador do `href={SUPPORT_HREF}` pelo `TypeChecker` e reprova com `AC2 (a): ...` quando a declaração a que ele se liga não é uma `VariableDeclaration` com nome identificador de nível superior, ou quando há mais de uma. Amostras erradas: `const { SUPPORT_HREF } = {...}` no corpo do componente (Q16); `{ petId, SUPPORT_HREF = '...' }` nos parâmetros desestruturados (Q17); `const [SUPPORT_HREF] = [...]`; `function SUPPORT_HREF() {}` no corpo; parâmetro posicional; `import { SUPPORT_HREF } from './x'`; segunda `const SUPPORT_HREF` no corpo.
3. **AC3 (sem falso positivo):** amostras certas, cada uma devolvendo `[]` no trecho de declaração e uso: `export const SUPPORT_HREF` (forma do template igual); `const SUPPORT_HREF: string = ...`; `{ const SUPPORT_HREF = 'x'; void SUPPORT_HREF }` em bloco que não envolve o `<a>`; função interna com parâmetro `SUPPORT_HREF` fora do `<a>`; uma segunda leitura `void SUPPORT_HREF`; objeto com propriedade `SUPPORT_HREF`.
4. **AC4 (teste novo, amostras do AC1 a AC3):** as amostras entram em **teste novo** (`REL-FIX-042 AC4`, com a lista de amostras e o problema esperado de cada uma), com **12 amostras erradas** (5 do AC1: Q15, S01, S02, S06, S07; 7 do AC2: Q16, Q17, S03, S04, S05, o import e a segunda `const`) e, em teste ao lado (`REL-FIX-042 AC4b`), as **6 amostras certas** do AC3. Cada amostra errada afirma o **prefixo** `AC2 (a)` e não só "deu problema". O `test('AC6 ...')` existente fica **sem edição** (D1).
5. **AC5 (fonte real, nada existente editado):** os 5 testes de hoje seguem verdes sem edição; `lerSuporte` sobre `LaudoUploader.tsx` devolve `problemas` vazio e o mesmo `href` de hoje; `git diff -U0` do arquivo de teste não remove nem edita linha de `test(...)` (o corpo de `lerSuporte` é o único trecho existente que muda).
6. **AC6 (cada mutante morre, medido):** aplicados **um por vez** ao componente em cópia `git archive HEAD` fora da árvore (por AST ou por substituição exata, como o gate), deixam vermelho no arquivo de teste, por causa do `AC2` (e não por erro de leitura): Q15, Q16, Q17, S01 a S07, e os dois controles que já caem hoje (duplicata no corpo; import no lugar da constante), que **têm de continuar caindo**.
7. **AC7 (equivalentes ficam verdes):** `{ const SUPPORT_HREF }` em bloco, `for (const SUPPORT_HREF of ...)` e `catch (SUPPORT_HREF)` fora do `<a>` devolvem `[]` (hoje reprovam; passam a aprovar porque o link não muda); S08 (atributo espalhado) fica **verde e declarado** (Riscos 3); nenhum teste finge prendê-lo.
8. **AC8 (regra da casa):** `guardrails-sem-import.test.ts` verde sem edição; o arquivo continua importando só `node:assert/strict`, `node:fs`, `node:path`, `node:test` e `typescript`, mantém o cabeçalho de guardrail (`:1-4`) e **não** importa nada de `src/`. O programa do `TypeChecker` é em memória (nenhuma leitura de disco além das duas que o teste já faz; nada de rede).
9. **AC9 (mensagens e PII):** os problemas novos dizem o tipo do nó achado (`ts.SyntaxKind`), nunca o valor da constante, o link, o texto nem o número; as amostras usam número fictício (`0`, como o AC6 de hoje); nenhum `console.*` novo; o número de telefone não aparece na story, no teste novo nem na saída.
10. **AC10 (nada em `web/src`):** `git diff --stat` mostra só `web/tests/unit/guardrails/suporte-whatsapp-com-acento.test.ts`, esta story e, no fim, o gate do `@qa` e o plano (do orquestrador). Nenhum arquivo de `web/src`, `supabase/`, `.aiox-core/` nem outro teste muda.
11. **AC11 (sem caractere invisível literal):** nenhum dos arquivos tocados tem caractere invisível literal. Verificação: `rg -nP '[\x{00A0}\x{00AD}\x{034F}\x{061C}\x{115F}\x{1160}\x{17B4}\x{17B5}\x{180E}\x{2000}-\x{200F}\x{2028}-\x{202F}\x{205F}-\x{206F}\x{2800}\x{3000}\x{3164}\x{FEFF}\x{FFA0}]'` sobre os dois arquivos sem achado. Os escapes `á`, `ã`, `́` e `̃` do teste existente ficam como estão.
12. **AC12 (gate de saída):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK." na saída; contagem de `npm test` de 1913 para 1913 mais os testes novos; `git status --porcelain` limpo ao fim. `npm run check:predeploy` recomendado antes de entregar.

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

**Controles que já caem hoje e continuam caindo:** duplicata `const SUPPORT_HREF` no corpo; `import` no lugar da constante; dois `href={SUPPORT_HREF}`.

**Equivalentes ou declarados (têm de ficar verdes):** bloco interno, `for-of` e `catch` fora do `<a>`; `export const`; anotação de tipo; segunda leitura; parâmetro de função interna fora do `<a>`; propriedade com o nome; **S08** (atributo espalhado que sobrescreve o `href`, limite declarado).

**Do verificador:** o `@dev` mede, **antes** do desenho novo, que o detector de hoje deixa passar Q15, Q16, Q17 e S01 a S07 (amostras do AC4 vermelhas) e, depois, que cada uma cai com o motivo certo. Afrouxamentos do próprio verificador a testar: trocar `NodeFlags.Const` por outra bandeira, trocar a checagem do tipo da declaração por `true`, e resolver o símbolo de outro identificador que não o do `href`; cada um deve deixar pelo menos uma amostra vermelha.

## Tarefas

- [ ] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, o gate da `LAB-FIX-015` (`:127-133`, `:169-189`) e o teste inteiro.
- [ ] Cópia `git archive HEAD` fora da árvore (`web/node_modules` por link); confirmar a base (arquivo isolado 5/5; suíte inteira com o número da cabeça).
- [ ] **Medir antes (vermelho do mundo real):** aplicar Q15, Q16, Q17 e S01 a S07 ao componente da cópia e confirmar o arquivo de teste verde (os 5 casos); guardar.
- [ ] **Vermelho (AC4):** escrever o teste novo `REL-FIX-042 AC4` com as amostras erradas do AC1 e AC2 sobre o `lerSuporte` de hoje e ver cada uma cair por falta de problema; escrever o `AC4b` (certas, AC3) e ver o que já passa e o que reprova hoje (bloco, `for-of`, `catch`).
- [ ] **Verde (AC1, AC2, AC3):** reescrever o trecho de declaração e uso de `lerSuporte` com `ts.createProgram` em memória, `getSymbolAtLocation` e a exigência de `const`; manter o prefixo `AC2 (a)`, as mensagens e o retorno de `Suporte`. Ver as amostras verdes e os 5 testes existentes verdes.
- [ ] Conferir AC5: `lerSuporte` no fonte real sem problemas e `href` igual; `git diff -U0` do teste sem remoção de `test(`.
- [ ] Rodar os mutantes (AC6) um por vez em cópia, com o arquivo isolado; depois os controles e os equivalentes (AC7). Registrar `falhou/total` e o teste que caiu.
- [ ] Afrouxar o verificador de três jeitos (Mutantes, "Do verificador") e confirmar amostra vermelha em cada um.
- [ ] Conferir AC8 a AC11 (imports, mensagens sem valor, `git diff --stat`, `rg` dos invisíveis).
- [ ] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` (procurar "Piso de cobertura: OK."); `git status --porcelain` limpo.
- [ ] Marcar as caixas, preencher a File List e o Dev Agent Record.

## Riscos

1. **Falso positivo em refatoração legítima.** Mover `SUPPORT_HREF` para outro módulo (D-04) faz o detector reprovar com `declarations` do tipo `ImportSpecifier`; é o aviso que o cabeçalho do teste já dá ("migrar este teste para importar o módulo novo"). Anotar o template com `as const`/`satisfies` já reprova hoje por AC2 (b) e continua. Sombra do nome que não alcança o `<a>` passa a ser aceita (hoje reprova): é a única mudança que **afrouxa**, e só onde o link não muda (D4).
2. **Programa do `TypeChecker` em teste de guardrail.** Mais pesado que `createSourceFile` (10 a 25 ms por programa, medido), e depende de API pública de `typescript` 5.9.3. Mitigação: um arquivo, `noLib`, `noResolve`, nenhum acesso a disco; `guardrails-sem-import` continua verde.
3. **S08 e `onClick` ficam vivos.** Um atributo espalhado depois do `href` (`{...{ href: ... }}`) ou um `onClick` que redireciona não são vistos por nenhum dos dois desenhos. O S08 foi medido (verde); o `onClick` **não foi medido**. Declarados; sem teste que finja prendê-los.
4. **Teste que passa pela razão errada.** Cada amostra errada afirma o prefixo `AC2 (a)`, para não passar por "erro de leitura" ou por problema de outra regra.
5. **Número no log.** As mensagens citam o tipo do nó, não o valor; o AC9 confere.
6. **Caractere invisível.** Edição futura; o AC11 pede conferência por comando.

## Fora de escopo

- Qualquer mudança em `LaudoUploader.tsx`, `WhatsAppFloat.tsx` ou outro arquivo de `web/src`; o texto, o número e o `encodeURIComponent` não mudam.
- O limite do número trocado nos dois arquivos (Q06 e INFO-LF15-01 do gate; pergunta 2 ao dono).
- Refatorar ou dividir `LaudoUploader.tsx` (D-04) e migrar o guardrail para um módulo extraído.
- Pegar atributo espalhado ou `onClick` que desvia o link (S08); teste de comportamento (clicar e ver o link); conferência em navegador ou no WhatsApp (COND-LF15-02, com o dono).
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

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1 (onde entram as amostras).** Proposta: teste novo `REL-FIX-042 AC4` (e `AC4b`), sem editar `test('AC6 ...')`, porque a linha pede "nenhum teste existente editado" e "amostras novas no AC6" ao mesmo tempo. Alternativa: aceitar edição do AC6 e relaxar a regra "nada editado". Recomendo teste novo.
- **D2 (desenho).** Proposta: B (`TypeChecker`), limites declarados. Alternativa: A (AST endurecido, lista fechada de ocorrências), com 4 falsos positivos medidos. Recomendo B.
- **D3 (atribuição).** Proposta: não varrer atribuição; `const` + `typecheck` cobrem (medido `TS2588`). Alternativa: varredura explícita no guardrail (mais código, mais falso positivo). Recomendo não varrer.
- **D4 (sombra fora do `<a>`).** Proposta: passa a ser aprovada (hoje reprova). Alternativa: manter a reprovação por nome além do B (guardrail mais rígido, volta o falso positivo). Recomendo aprovar.
- **D5 (estimativa).** Proposta: 0,1 d, não 0,05 d (ver abaixo). Se o `@po` fixar 0,05 d, cortar S05 a S07 e o afrouxamento do verificador.
- **D6 (S08 e `onClick`).** Proposta: declarar e não prender. Alternativa: abrir linha própria se o `@po` quiser prender atributo espalhado (B-97, abaixo, seria o lugar).

## Estimativa

O plano diz 0,05 d (cerca de 25 minutos de um dia de 8 h). **Não cabe**: o trabalho tem teste novo com 18 amostras (12 erradas e 6 certas), reescrita do detector com `TypeChecker`, 10 mutantes mais controles e equivalentes rodados um por vez, três afrouxamentos do verificador e o gate (a suíte inteira leva cerca de 65 s com `lint` e `typecheck` na cópia de medição). Proposta: **0,1 d**. O protótipo de B (medição acima) é a parte barata; o que pesa é a prova por mutante.

## Texto proposto para o plano

Alteração na linha B-77 (feita pelo orquestrador, não pelo `@sm`): estimativa 0,1 d; "três amostras novas no autoteste (AC6)" passa a "amostras novas em teste novo, sem editar o AC6"; "(ou resolve o símbolo do `href` pelo `TypeChecker`)" vira o desenho recomendado; história: `REL-FIX-042`.

Linha nova, só se o `@po` aprovar a D6:

> | B-97 | Guardrail do WhatsApp do suporte não vê atributo espalhado nem `onClick` que desvia o link do botão (resíduo da `REL-FIX-042`, só teste): `<a href={SUPPORT_HREF} {...{ href: ... }}>` abre outro texto com o guardrail e o `lint` verdes (medido); `onClick` que redireciona não foi medido. Baixa prioridade | `@dev` `@qa` | B-77 | 0,05 d | Detector reprova atributo espalhado e `onClick` no `<a>` de `SUPPORT_HREF`; cada mutante citado morre; nenhum teste existente editado; `lint`, `typecheck` e `test` verdes |

## File List (prevista)

- `web/tests/unit/guardrails/suporte-whatsapp-com-acento.test.ts` (corpo de `lerSuporte`; testes novos `REL-FIX-042 AC4` e `AC4b`; cabeçalho de comentário se preciso)
- `docs/stories/REL-FIX-042.guardrail-do-whatsapp-do-suporte-resolve-a-ligacao-de-support-href.md` (esta story: caixas, File List, Dev Agent Record)
- No fim, pelo orquestrador: o gate do `@qa` e o plano.

## File List

(a preencher pelo `@dev`)

## Dev Agent Record

(a preencher pelo `@dev`)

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
