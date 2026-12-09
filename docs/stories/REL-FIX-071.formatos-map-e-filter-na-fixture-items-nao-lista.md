# REL-FIX-071 — Testes da leitura de `extracao_local.items`: a fixture ganha `items` com chave `map` e `items` com chave `filter` (só testes)

**Status:** Done (2026-12-09; mesclada pelo PR #140, merge `9b89b6d`; gate do `@qa` PASS; CI do PR: run `48399711816` (`pull_request`, cabeça `ab9f2be`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2279 testes, "Piso de cobertura: OK."; "E2E Public" 224 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC) · **Data:** 2026-12-09
**Origem:** item **B-98** de `docs/plano-conclusao-2026-12.md` (linha que começa com `| B-98 |`): achado `TEST-RF43-01` (low) de `docs/qa/gates/REL-FIX-043-formatos-objeto-na-fixture-items-nao-lista.yml` (reescritas vivas A13, B03 e B04 na tabela `proprias`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,1 d (a do plano; mantida: um arquivo, duas entradas, quatro testes novos medidos). Baixa prioridade.
**Dependência:** B-56 (`REL-FIX-043`, Done, no `main`). Árvore do levantamento: `main` em `ec99ebd`, worktree `wt/b98`, branch `local/b98`. Nenhum arquivo de `web/src` muda.

## Problema

### Em linguagem simples

Alguns laudos antigos guardam, dentro do resultado, uma lista de exames lidos "no local" (`extracao_local.items`). Quando `items` vem num formato que não é lista, a ficha do paciente e a exportação não podem cair. A `LAB-FIX-012` e a `REL-FIX-043` guardaram 12 formatos estranhos numa lista de testes (`FORMATOS_NAO_LISTA`). O gate da `REL-FIX-043` achou que **três reescritas plausíveis da leitura passam a suíte inteira, `lint` e `typecheck`** e só quebram para um objeto que tenha uma chave chamada `map` ou `filter`:

1. exportação lendo `items?.map?.(…) ?? []`: a exportação cai (erro 500) para `{ map: 'x' }`;
2. exportação lendo `'map' in items ? items.map(…)`: o mesmo, para `{ map: 'x' }`;
3. tabela lendo `items?.filter?.(…)[0]`: a ficha do paciente cai para `{ filter: 'x' }`.

Nenhuma das três vaza dado; o código de hoje trata os dois formatos certo (medido abaixo). O que falta é a **rede de proteção**: acrescentar os dois formatos à lista. Só alcançável por dado antigo ou escrita direta no banco (nenhum gravador do repositório produz esse formato, conferido na `LAB-FIX-012`); não conferido em produção.

### No código (conferido em `ec99ebd`)

| O quê | Onde | Fato |
|---|---|---|
| Leitura da exportação | `web/src/app/api/lab/export/route.ts:158-160` | `Array.isArray(result.extracao_local?.items) ? new Map(result.extracao_local.items.map(...)) : new Map<...>()` |
| Leitura da tabela | `web/src/lib/lab/transform-laudo-data.ts:296-300` (`extractLocalEvidence`, usada em `:341`) | `Array.isArray(result.extracao_local?.items) ? result.extracao_local.items.find(...) : undefined` |
| Lista de formatos | `web/tests/unit/support/laudo-items-nao-lista.ts:21-34` (`FORMATOS_NAO_LISTA`, 12 entradas) | as 6 de `items` (`'x'`, `7`, `true`, `null`, `{}`, ausente), `items parecido com lista`, `items com chave find` e 4 de `extracao_local` errado; a de `find` está em `:29`, a última de `items` |
| Quem usa a lista | `web/tests/unit/lab-evolucao-items-nao-lista.test.ts:34` (AC1/AC2), `:102` (AC6), `:132` (AC8), `:148` (AC4); `web/tests/unit/api-handlers-lab.test.ts:672` (exportação, AC5) | cada entrada vira 2 testes novos na tabela (AC1/AC2 e AC4); AC6, AC8 e a exportação iteram a lista dentro de um único teste |

### Estado de hoje, medido

Cópia `git archive HEAD` de `ec99ebd` **do repositório inteiro** (os guardrails leem `docs/` e `supabase/`), com `web/node_modules` por link, fora da árvore, Node do ambiente. Cada medição numa cópia nova; a troca de texto falha se o trecho "De" não casar exatamente uma vez (conferido: casou uma vez em todas).

| Medida | Resultado |
|---|---|
| Base: `npm test` | 2259 testes, 0 falhas, "Piso de cobertura: OK."; `lint` 0; `typecheck` 0 |
| Fixture com `map` e `filter`, código de hoje | verde: 2263/2263 (+4), "Piso de cobertura: OK.", `lint` 0, `typecheck` 0. **O código de hoje trata os dois formatos certo** |

**As três reescritas passam hoje** (suíte inteira, `lint` e `typecheck`), sem a fixture nova (texto exato em "Mutantes"):

| Id | Onde | Suíte | `lint` | `typecheck` |
|---|---|---|---|---|
| M1 | exportação, `new Map(items?.map?.(…) ?? [])` | 2259/2259 | 0 | 0 |
| M2 | exportação, `'map' in items ? new Map(items.map(…))` | 2259/2259 | 0 | 0 |
| M3 | tabela, `items?.filter?.(…)[0]` | 2259/2259 | 0 | 0 |

**Com as duas entradas na lista, as três caem:**

| Id | Falhas | O que cai |
|---|---|---|
| M1 | 1/2263 | `GET /api/lab/export [LAB-FIX-012 AC5]: formatos não-lista de extracao_local exportam o valor como laudo sem evidência, sem aviso nem log` (`TypeError: ...items?.map is not a function`) |
| M2 | 1/2263 | o mesmo teste (`TypeError: ...items.map is not a function`) |
| M3 | 4/2263 | AC1/AC2 e AC4 de `items com chave filter`, AC6 e AC8 (`TypeError: ...items?.filter is not a function`) |

**Cada entrada é necessária (medido isolando, uma de cada vez):**

| Fixture | M1 | M2 | M3 |
|---|---|---|---|
| só `map` (2261) | morre (1) | morre (1) | **viva** (0) |
| só `filter` (2261) | **viva** (0) | **viva** (0) | morre (4) |
| `map` e `filter` (2263) | morre (1) | morre (1) | morre (4) |

Logo o `filter`, que o plano deixa "a critério do `@po`", **é o único que mata M3**: sem ele a reescrita da tabela segue passando. A story entra com as duas.

**Formas legítimas que devem continuar verdes** (medidas com as duas entradas na lista; suíte inteira 2263/2263, `lint` 0, `typecheck` 0):

| Id | Onde | Forma | Resultado |
|---|---|---|---|
| L1 | exportação | `Array.isArray(items) && items.length >= 0 ? new Map(items.map(…)) : new Map()` (guarda de lista com condição extra) | verde 2263/2263 |
| L2 | tabela | `Array.isArray(items) ? items.filter(…)[0] : undefined` (`filter` no lugar de `find`, atrás de `Array.isArray`) | verde 2263/2263 |
| L3 | exportação | `Array.isArray(items) ? new Map(Array.from(items, (item) => [item.parametro, item])) : new Map()` | verde 2263/2263 |

Isto vale como controle: as duas entradas novas exigem a guarda de lista, não uma reescrita específica; qualquer leitura que continue protegida por `Array.isArray` passa.

## Valor

Fecha o achado `TEST-RF43-01`: as três reescritas deixam de passar em silêncio. Nenhum dado é exposto hoje; o ganho é impedir que um "refator enxuto" reintroduza a queda da ficha ou da exportação para dado antigo.

## Comportamento esperado

Nenhuma mudança de comportamento do produto. `FORMATOS_NAO_LISTA` passa de 12 para 14 entradas; as duas novas vão logo depois de `items com chave find`.

## Desenho

Em `web/tests/unit/support/laudo-items-nao-lista.ts`, duas entradas novas dentro de `extracao_local` com `reviewed: true`, e o comentário da lista passa a citar os dois formatos (como a `REL-FIX-043` fez):

```ts
['items com chave map', { reviewed: true, items: { map: 'x' } }],
['items com chave filter', { reviewed: true, items: { filter: 'x' } }],
```

Rótulos únicos, entre aspas simples, sem aspa interna (viram nome de teste). Os dois consumidores não mudam.

## Critérios de Aceitação

- **AC1.** `FORMATOS_NAO_LISTA` passa a ter 14 entradas: as 12 de hoje, sem alteração e na mesma ordem, e as duas novas (`items com chave map` com `items: { map: 'x' }` e `items com chave filter` com `items: { filter: 'x' }`), cada uma dentro de `extracao_local` com `reviewed: true`, logo depois de `items com chave find`.
- **AC2.** Com o código de `main` intacto, a suíte inteira passa com a contagem de base **+4** (AC1/AC2 e AC4 de cada formato novo; em `ec99ebd`, 2259 para 2263) e "Piso de cobertura: OK.". A base é medida pelo `@dev` no `main` em que rebasear, antes de mexer na fixture.
- **AC3.** As reescritas M1, M2 e M3 (texto exato em "Mutantes") passam hoje sem a fixture nova (verde, `lint` e `typecheck` 0) e **caem** com ela: M1 e M2 em 1 teste cada (o de exportação AC5) e M3 em 4 (AC1/AC2 e AC4 de `items com chave filter`, AC6 e AC8). O `@dev` repete a medição no fonte real, antes e depois, e registra falhas/total.
- **AC4.** Teste de remoção: sem `items com chave map`, M1 e M2 voltam a viver; sem `items com chave filter`, M3 volta a viver. As duas entradas são necessárias.
- **AC5.** As formas legítimas L1, L2 e L3 (texto exato em "Mutantes") seguem verdes com a fixture nova (suíte inteira, `lint` e `typecheck`).
- **AC6.** Os testes anteriores seguem verdes (base + 4) e os mutantes que já morriam com a fixture da `REL-FIX-043` (Q2, Q3, Q4, Q5, R1 a R4, M7, E1; ver o gate) continuam morrendo: o `@dev` roda ao menos Q2, Q4 e E1 com a fixture de 14 entradas e registra. O texto exato de Q2 e Q4 está na story `REL-FIX-043` (tabela "As três reescritas do gate passam hoje") e o de E1 na tabela de mutantes da mesma story (linha `E1`); o gate da `REL-FIX-043` (`mutations`) só traz as contagens. Contagens esperadas com 14 entradas (derivadas, não medidas): Q2 4 falhas, Q4 2, E1 1, como na `REL-FIX-043`, já que as entradas novas não são "parecidas com lista" nem têm chave `find`.
- **AC7.** Os dois testes consumidores não mudam (`git diff` de `lab-evolucao-items-nao-lista.test.ts` e `api-handlers-lab.test.ts` vazio); só `laudo-items-nao-lista.ts` e esta story/gate/linha do plano mudam. Nenhum arquivo de `web/src` muda.
- **AC8.** O esperado dos testes não muda nem é derivado do código: continuam literais (`SEM_EVIDENCIA`, `SEM_EVIDENCIA_COM_UNIDADES`, `LINHA_CSV_*`).
- **AC9.** Dados sintéticos, sem PII, sem UUID real, sem texto de laudo real, sem caminho de storage; nenhum caractere invisível literal nos arquivos tocados.
- **AC10.** `npm run lint`, `npm run typecheck` e `npm test` verdes da raiz do worktree.

## Mutantes que `@dev` e `@qa` devem matar

Aplicar por troca de texto numa cópia do **repositório inteiro** (`git archive HEAD` + link de `web/node_modules`); a troca deve casar **exatamente uma vez** (o script falha se casar zero ou mais de uma). "Para" substitui o trecho "De" por inteiro.

| Id | Arquivo | De | Para | Hoje (sem a fixture nova) | Com as duas entradas |
|---|---|---|---|---|---|
| M1 | `web/src/app/api/lab/export/route.ts:158-160` | `Array.isArray(result.extracao_local?.items)\n      ? new Map(result.extracao_local.items.map((item) => [item.parametro, item]))\n      : new Map<HemogramaKey, NonNullable<ResultadoIA['extracao_local']>['items'][number]>()` | `new Map<HemogramaKey, NonNullable<ResultadoIA['extracao_local']>['items'][number]>(result.extracao_local?.items?.map?.((item) => [item.parametro, item]) ?? [])` | verde (2259/2259, `lint` 0, `tsc` 0) | 1 falha (exportação AC5) |
| M2 | idem | idem | `(result.extracao_local?.items && typeof result.extracao_local.items === 'object' && 'map' in result.extracao_local.items)\n      ? new Map(result.extracao_local.items.map((item) => [item.parametro, item]))\n      : new Map<HemogramaKey, NonNullable<ResultadoIA['extracao_local']>['items'][number]>()` | verde (idem) | 1 falha (a mesma) |
| M3 | `web/src/lib/lab/transform-laudo-data.ts:296-300` | `return Array.isArray(result.extracao_local?.items)\n    ? result.extracao_local.items.find((item) => item.parametro === key)\n    : undefined` | `return result.extracao_local?.items?.filter?.((item) => item.parametro === key)[0]` | verde (idem) | 4 falhas |

M1 e M2 só morrem com `items com chave map`; M3 só morre com `items com chave filter` (tabela "Cada entrada é necessária").

**Formas legítimas (devem continuar verdes com a fixture nova):**

| Id | Arquivo | Para (no lugar do mesmo "De" de M1, M2 e M3) | Resultado medido |
|---|---|---|---|
| L1 | `route.ts:158-160` | `Array.isArray(result.extracao_local?.items) && result.extracao_local.items.length >= 0\n      ? new Map(result.extracao_local.items.map((item) => [item.parametro, item]))\n      : new Map<` (só o trecho "De" até `: new Map<`, que casa uma vez) | 2263/2263, `lint` 0, `tsc` 0 |
| L2 | `transform-laudo-data.ts:296-300` | `return Array.isArray(result.extracao_local?.items)\n    ? result.extracao_local.items.filter((item) => item.parametro === key)[0]\n    : undefined` | 2263/2263, `lint` 0, `tsc` 0 |
| L3 | `route.ts:158-160` | `Array.isArray(result.extracao_local?.items)\n      ? new Map(Array.from(result.extracao_local.items, (item) => [item.parametro, item]))\n      : new Map<` (como L1, só o trecho até `: new Map<`) | 2263/2263, `lint` 0, `tsc` 0 |

## Tarefas

- [x] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, o gate da `REL-FIX-043` (`mutations.proprias`, `issues`) e os três arquivos de teste citados.
- [x] Rebasear em `main`; cópia `git archive HEAD` do repositório inteiro fora da árvore (`web/node_modules` por link); medir a base (2259 testes em `ec99ebd`), `lint` e `typecheck` 0; se o `main` tiver mudado `export/route.ts`, `transform-laudo-data.ts` ou a fixture, conferir que os trechos "De" ainda casam uma vez.
- [x] **Vermelho antes (AC3):** aplicar M1, M2 e M3 ao fonte real (cópia), um por vez, com a fixture de hoje, e ver a suíte verde (os três vivos); guardar o resultado.
- [x] Acrescentar as duas entradas (AC1) e ajustar o comentário de `laudo-items-nao-lista.ts`; ver a suíte verde sem mutante (base + 4) (AC2).
- [x] **Vermelho depois (AC3):** reaplicar M1, M2 e M3 com a fixture nova; ver cair nos testes da tabela acima; registrar falhas/total e o nome do teste.
- [x] Teste de remoção (AC4): tirar cada entrada e confirmar que o mutante correspondente volta a viver; devolver a entrada.
- [x] Formas legítimas (AC5) e mutantes anteriores (AC6): rodar L1, L2 e L3 (verdes) e Q2, Q4 e E1 (ainda caem).
- [x] Conferir AC7 a AC9 (`git diff --stat` só tem a fixture; `rg` dos invisíveis; dados sintéticos).
- [x] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` (procurar "Piso de cobertura: OK.").
- [x] Marcar as caixas, preencher a File List e o Dev Agent Record (cada mutante com `falhou/total` e o teste que caiu).

## Riscos

| Risco | Probabilidade | Mitigação |
|---|---|---|
| Rótulo repetido ou com aspas quebra o nome do teste | baixa | rótulos únicos e sem `'` interno (como os 12 de hoje) |
| Alguém reordena a lista e algum teste dependa da posição | baixa | nenhum consumidor usa índice (todos iteram); inserir depois de `items com chave find` |
| Fixture mexida por outro agente em paralelo | baixa | arquivo pequeno; `@dev` rebasa antes de abrir PR |
| O `main` avança e o trecho "De" de um mutante deixa de existir letra a letra (falso verde) | baixa | tarefa 2: conferir os trechos depois do rebase; o script de mutação falha se não casar exatamente uma vez |
| Cópia só de `web/` falha nos guardrails (leem `docs/` e `supabase/`) | média | medir sempre em cópia do repositório inteiro |

## Fora de escopo

- Qualquer mudança em `web/src` (leitura da tabela, exportação, guarda). Os dois formatos novos não vazam dado; o código de hoje já os trata.
- Outros nomes de chave de objeto (`forEach`, `reduce`, `some`, `length` sozinho etc.): não medidos; ver "Não conferido".
- Teste-guarda da própria fixture, E2E da ficha e verificação em produção.
- Divergências já aceitas do gate da `REL-FIX-043` (A03, A05, A12, B06, B09 equivalentes para JSON).

## Não conferido (registro do `@sm`)

- **Outras chaves.** Reescritas que chamem outros métodos de lista (`reduce`, `some`, `forEach`, `flatMap`) sobre `items` não foram medidas; o mesmo padrão (objeto com a chave do método) as derrubaria, mas não executei.
- **Mutantes anteriores com a fixture de 14 entradas.** Q2, Q4, Q5, R1 a R4 e E1 foram medidos pelo `@qa` da `REL-FIX-043` com a fixture de 12; com as duas novas entradas não executei (vira AC6 para o `@dev`).
- **Página inteira e produção.** A queda da ficha com M3 foi medida na função da tabela e no componente (suíte), não na página; se existe laudo real com esses formatos: não verificado (sem credencial de produção).
- **CI.** Não rodou o CI; as medições são locais, da cópia de `ec99ebd`.

## Invariantes respeitados

1. Sem migration, sem SQL, sem manifesto; nada em `supabase/`.
2. Sem tenancy, sem `service_role`, sem rota nova: só um arquivo de suporte de teste.
3. Calculadoras não homologadas não são tocadas.
4. Nada em produção; sem credenciais.
5. Sem PII: dados sintéticos (`x`, `map`, `filter`).
6. Constitution: Story-Driven (Art. III); No Invention (Art. IV: tudo rastreia à linha B-98 e ao gate `TEST-RF43-01`); Quality First (Art. V: `lint`, `typecheck` e `test` verdes).

## Decisões abertas para o `@po` (propostas do `@sm`; decididas em "Decisões do `@po`", que prevalecem)

- **D1 (`filter`).** O plano deixa `items com chave filter` "a critério do `@po`". Recomendo **incluir**: medido, é o único formato que mata M3 (só `map`: M3 viva). Alternativa: só `map` (estimativa igual), deixando M3 viva.
- **D2 (outras chaves).** Recomendo **não** acrescentar `reduce`, `some` etc. (sem reescrita plausível medida; inflaria a lista). Se o `@po` quiser, vira linha nova.
- **D3 (linha nova no plano).** Nenhuma necessária.

## Decisões do `@po` (prevalecem sobre as propostas do `@sm`)

- **D1 — `filter` entra.** *Motivo:* medido pelo `@po` (abaixo), só `items com chave map` deixa M3 viva (2261/2261 com M3 aplicado); só `items com chave filter` a mata (4 falhas). Sem ele o achado `TEST-RF43-01` fica fechado pela metade (a queda da ficha, A13 do gate, segue passando na CI). Custo igual (uma linha, +2 testes).
- **D2 — Outras chaves (`reduce`, `some`, `forEach`, `flatMap`) não entram.** *Motivo:* nenhuma reescrita plausível medida que só elas derrubem; a linha B-98 não as pede (Art. IV). Sem linha nova no plano.
- **D3 — Nenhuma linha nova no plano.** Confirmado.
- **D4 — Correção do AC6.** O AC6 mandava "ver o gate" para Q2, Q4 e E1, mas o gate da `REL-FIX-043` só traz contagens; o texto exato está na story `REL-FIX-043`. AC6 reescrito para apontar a fonte certa e dar as contagens esperadas (derivadas, não medidas).
- **D5 — Linha do plano.** A linha proposta passa a citar "(Ready, GO 9/10 do `@po`)"; conferida com 7 barras verticais (6 colunas), sem barra dentro de célula. Mesmo número de barras da linha B-98 de hoje no plano.

## Validação do `@po`

Validação de 2026-12-09 (Pax), task `validate-next-story.md`, modo YOLO. **GO 9/10.**

**Conferência por amostragem (não confiei no relato do `@sm`).** Cópia `git archive HEAD` do worktree (`5622c9f`, árvore de código igual a `ec99ebd`) **do repositório inteiro**, fora da árvore, `web/node_modules` por link; cada cenário numa cópia nova; troca de texto por script que falha se o trecho "De" não casar exatamente uma vez (casou uma vez em todos); cópias apagadas no fim.

| Cenário | Fixture | `npm test` | Falhas | `lint` / `typecheck` |
|---|---|---|---|---|
| base | 12 | 2259/2259, "Piso de cobertura: OK." | 0 | não executado na base |
| M1 (exportação, `items?.map?.(…) ?? []`) | 12 | 2259/2259 | 0 (**viva**) | 0 / 0 |
| M1 | 14 (`map` e `filter`) | 2262/2263 | 1: `GET /api/lab/export [LAB-FIX-012 AC5]: …` (`TypeError: result.extracao_local?.items?.map is not a function`) | não executado |
| M3 (tabela, `items?.filter?.(…)[0]`) | 12 | 2259/2259 | 0 (**viva**) | 0 / 0 |
| M3 | 14 | 2259/2263 | 4: AC1/AC2 e AC4 `[items com chave filter]`, AC6, AC8 (`TypeError: result.extracao_local?.items?.filter is not a function`) | não executado |
| M3 | 13 (só `map`) | 2261/2261 | 0 (**viva**): confirma D1 | não executado |
| L2 (`Array.isArray` + `filter(…)[0]`) | 14 | 2263/2263 | 0 (verde) | não executado |
| sem mutante | 14 | 2263/2263, "Piso de cobertura: OK." | 0 | não executado |

Bate com o relato do `@sm` em todos os números conferidos. **Não executado pelo `@po`:** M2, L1, L3, remoção de `map` isolada contra M1/M2, Q2/Q4/E1 com 14 entradas, `lint`/`typecheck` com a fixture nova (ficam com o `@dev` e o `@qa`, AC3 a AC6 e AC10).

**Fatos conferidos no código (`5622c9f`):** `route.ts:158-160` e `transform-laudo-data.ts:296-300` com o texto dos trechos "De"; `FORMATOS_NAO_LISTA` com 12 entradas e `items com chave find` como última de `items`; consumidores em `lab-evolucao-items-nao-lista.test.ts:34, :102, :132, :148` e `api-handlers-lab.test.ts:672`; `TEST-RF43-01` e A13/B03/B04 no gate da `REL-FIX-043` (`:92`, `:97`, `:98`, `:154`).

| # | Critério | Resultado | Nota |
|---|---|---|---|
| 1 | Título claro | OK | Diz o que muda e que é só teste |
| 2 | Descrição completa | OK | Linguagem simples, código com linha, medições |
| 3 | ACs testáveis | OK | AC1 a AC10 verificáveis por comando ou `git diff`; AC6 corrigido (D4) |
| 4 | Escopo bem definido | OK | Só a fixture; "Fora de escopo" explícito |
| 5 | Dependências | OK | B-56 (`REL-FIX-043`) Done no `main` |
| 6 | Estimativa | OK | 0,1 d para uma linha e medições |
| 7 | Valor | OK | Fecha `TEST-RF43-01` (queda da ficha e da exportação por refator) |
| 8 | Riscos | OK | Falso verde por "De" que não casa coberto pela tarefa 2 e pelo script |
| 9 | Definition of Done | OK | AC10 (`lint`, `typecheck`, `test`) e AC2 (base + 4, piso) |
| 10 | Alinhamento com plano/épico | Parcial | Alinhado à B-98; o AC6 apontava fonte errada para o texto dos mutantes (corrigido pelo `@po`) |

- Executor `@dev`, gate `@qa` (padrão deste projeto; diferente do executor). CodeRabbit: sem seção nas stories deste projeto (N/A). Segurança: sem PII, sem `web/src`, sem banco, sem migration. Sem decisão do dono pendente.
- `[AUTO-DECISION]` D1 `filter` → incluir (motivo: medido, é o único formato que mata M3).

## Texto proposto para o plano

Linha B-98 inteira, para o orquestrador (6 colunas, 7 barras): a de hoje com a story citada e `filter` decidido como incluído (D1 do `@po`).

| B-98 | Testes da `LAB-FIX-012` e da `REL-FIX-043` (`web/tests/unit/support/laudo-items-nao-lista.ts`, lista `FORMATOS_NAO_LISTA`), achado TEST-RF43-01 (low) do gate da `REL-FIX-043`: com os 12 formatos de hoje, três reescritas plausíveis da leitura de `extracao_local.items` passam a suíte inteira, `lint` e `typecheck` (medido pelo `@qa` e refeito pelo `@sm` em `ec99ebd`, 2259/2259): na exportação (`route.ts:158-160`), `new Map(items?.map?.(…) ?? [])` e `'map' in items ? new Map(items.map(…))` lançam para `items` `{ map: 'x' }`; na tabela (`extractLocalEvidence`), `items?.filter?.(…)[0]` lança para `{ filter: 'x' }`. Nenhuma vaza dado; o código de hoje trata os dois formatos certo. Acrescentar `items com chave map` e `items com chave filter` (só `map` deixa a reescrita da tabela viva). Só a fixture muda. Story `REL-FIX-071` (Ready, GO 9/10 do `@po`). Baixa prioridade | `@dev` `@qa` | B-56 | 0,1 d | Os dois formatos na lista (14 entradas); as três reescritas morrem (1, 1 e 4 testes) e as formas legítimas seguem verdes; testes anteriores verdes (base + 4); `lint`, `typecheck` e `test` verdes |

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/support/laudo-items-nao-lista.ts` | duas entradas e comentário |
| `docs/stories/REL-FIX-071.formatos-map-e-filter-na-fixture-items-nao-lista.md` | esta story (checkboxes, File List real, Change Log) |
| `docs/qa/gates/REL-FIX-071-*.yml` | gate do `@qa` (no fim) |

Nenhum arquivo de `web/src` entra; `lab-evolucao-items-nao-lista.test.ts` e `api-handlers-lab.test.ts` não mudam.

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Objetivo e contexto | OK | Problema em linguagem simples e no código; valor; dependência B-56 |
| 2. Orientação técnica | OK | Arquivos e linhas medidos em `ec99ebd`; texto exato dos mutantes e das formas legítimas; desenho com trecho |
| 3. Referências | OK | Gate da `REL-FIX-043`, linha B-98 e testes com linha |
| 4. Autocontida | OK | Medições com números; limites e não conferido declarados |
| 5. Testes | OK | AC1 a AC10 testáveis; mutantes com antes e depois; remoção isolada; formas legítimas |
| 6. CodeRabbit | N/A | Sem seção de CodeRabbit nas stories deste projeto; só teste |

Resultado: **GO para o `@po`**, com D1 a D3 abertas. Olhar primeiro: D1 (o `filter` não é opcional se M3 deve morrer).

## Dev Agent Record

**Agente:** `@dev` (Dex), modo YOLO com TDD (os mutantes são a prova). **Base:** `57c0bad` (árvore de código igual a `ec99ebd`, o `main` atual; sem rebase necessário, nenhum dos três arquivos mudou). Commit do código: `67960c0`.

**Harness.** Cada cenário numa cópia nova `git archive HEAD` do **repositório inteiro** do worktree, fora da árvore (scratchpad), `web/node_modules` por link; a fixture de 14 entradas é o arquivo real do worktree copiado por cima; as fixtures de 13 (só `map`, só `filter`) são derivadas por troca de texto. Toda troca (mutante e fixture) falha se o trecho "De" não casar exatamente uma vez: casou uma vez em todos os cenários. Cópias apagadas no fim. Os trechos "De" de M1/M2/L1/L3/E1 (`route.ts:158-160`) e M3/L2/Q2/Q4 (`transform-laudo-data.ts:296-300`) conferidos em `57c0bad`.

| Cenário | Fixture | `npm test` (falhas/total) | Testes que caem | `lint` / `typecheck` |
|---|---|---|---|---|
| base | 12 | 0/2259, "Piso de cobertura: OK." | — | não executado na cópia (0/0 no worktree, ver gate local) |
| M1 (antes) | 12 | 0/2259 (**vivo**) | — | 0 / 0 |
| M2 (antes) | 12 | 0/2259 (**vivo**) | — | 0 / 0 |
| M3 (antes) | 12 | 0/2259 (**vivo**) | — | 0 / 0 |
| sem mutante | 14 | 0/2263, "Piso de cobertura: OK." | — | 0 / 0 |
| M1 | 14 | **1/2263** | `GET /api/lab/export [LAB-FIX-012 AC5]: formatos não-lista de extracao_local exportam o valor como laudo sem evidência, sem aviso nem log` | 0 / 0 |
| M2 | 14 | **1/2263** | o mesmo | 0 / 0 |
| M3 | 14 | **4/2263** | `AC1/AC2 [items com chave filter]`, `AC4 [items com chave filter]`, `AC6`, `AC8` | 0 / 0 |
| M1 | 13 (só `map`) | 1/2261 | exportação AC5 (o mesmo) | não executado |
| M2 | 13 (só `map`) | 1/2261 | exportação AC5 (o mesmo) | não executado |
| M3 | 13 (só `map`) | 0/2261 (**vivo**) | — | não executado |
| M1 | 13 (só `filter`) | 0/2261 (**vivo**) | — | não executado |
| M2 | 13 (só `filter`) | 0/2261 (**vivo**) | — | não executado |
| M3 | 13 (só `filter`) | 4/2261 | os mesmos 4 de M3 com 14 | não executado |
| L1 | 14 | 0/2263 (verde) | — | 0 / 0 |
| L2 | 14 | 0/2263 (verde) | — | 0 / 0 |
| L3 | 14 | 0/2263 (verde) | — | 0 / 0 |
| Q2 (`REL-FIX-043`) | 14 | 4/2263 | `AC1/AC2 [items com chave find]`, `AC4 [items com chave find]`, `AC6`, `AC8` | não executado |
| Q4 (`REL-FIX-043`) | 14 | 2/2263 | `AC1/AC2 [items parecido com lista]`, `AC6` | não executado |
| E1 (`REL-FIX-043`) | 14 | 1/2263 | exportação AC5 (o mesmo de M1) | não executado |

- **AC3:** M1, M2 e M3 vivos com 12 (suíte, `lint` e `typecheck`) e mortos com 14 (1, 1 e 4 falhas), como previsto.
- **AC4 (remoção):** sem `items com chave map` (fixture só com `filter`), M1 e M2 voltam a viver; sem `items com chave filter` (só com `map`), M3 volta a viver. As duas entradas são necessárias.
- **AC5:** L1, L2 e L3 verdes com 14 (suíte, `lint` 0, `typecheck` 0).
- **AC6:** Q2 4, Q4 2, E1 1 falhas com 14 entradas: **bate** com as contagens deduzidas na story (nenhuma divergência). Q3, Q5, R1 a R4 e M7 não executados.
- **AC7:** `git diff` de `lab-evolucao-items-nao-lista.test.ts`, `api-handlers-lab.test.ts` e `web/src` vazio; o commit de código só toca `web/tests/unit/support/laudo-items-nao-lista.ts` (+6 −2: duas entradas e o comentário).
- **AC8:** nenhum esperado alterado; os consumidores e as constantes literais (`LINHA_CSV_*`) não mudaram.
- **AC9:** dados sintéticos (`'x'`, `map`, `filter`); varredura por caracteres de formato/espaço invisível (categorias Unicode Cf/Zs fora o espaço, NBSP, soft hyphen) na fixture e nesta story: nenhum.
- **Gate local (raiz do worktree, com a fixture nova):** `npm run lint` 0, `npm run typecheck` 0, `npm test` **2263/2263** (base 2259 + 4), "Piso de cobertura: OK.".
- **Não executado:** E2E (fora de escopo), CI (sem PR), CodeRabbit (a skill pede WSL, indisponível neste ambiente), `lint`/`typecheck` nos cenários marcados "não executado" acima (só a suíte), demais mutantes da `REL-FIX-043`.
- Primeira bateria em segundo plano interrompida pelo limite de tempo durante o `lint` do L3; L3 (completo), Q2, Q4 e E1 rodados de novo em cópias novas (resultados acima são os da segunda rodada para esses quatro).

## File List

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/support/laudo-items-nao-lista.ts` | duas entradas (`items com chave map`, `items com chave filter`) logo depois de `items com chave find`; comentário do topo e da lista citam os dois formatos |
| `docs/stories/REL-FIX-071.formatos-map-e-filter-na-fixture-items-nao-lista.md` | Status, checkboxes, Dev Agent Record, File List, Change Log |

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-09 | 0.1 | Story criada em Draft a partir da linha B-98 e do gate da `REL-FIX-043`; M1, M2 e M3 medidos vivos em `ec99ebd` (cópia do repositório inteiro) e mortos com as duas entradas; remoção isolada e formas legítimas L1 a L3 medidas | `@sm` (River) |
| 2026-12-09 | 0.2 | Validated GO (9/10) — Status: Draft → Ready. D1 `filter` incluído; AC6 corrigido (fonte do texto de Q2, Q4 e E1); linha do plano cita o GO; M1, M3 (vivos com 12, mortos com 14), M3 com só `map` (viva) e L2 (verde) refeitos em cópia | `@po` (Pax) |
| 2026-12-09 | 0.3 | Implementada: fixture com 14 entradas (`67960c0`); M1, M2, M3 vivos antes e mortos depois (1, 1, 4); remoção isolada confirma as duas entradas; L1 a L3 verdes; Q2, Q4, E1 morrem (4, 2, 1); `lint` 0, `typecheck` 0, `npm test` 2263/2263. Status: Ready → Ready for Review | `@dev` (Dex) |
| 2026-12-09 | 1.0 | PR #140 mesclado (`9b89b6d`); CI do PR: run `48399711816` (`pull_request`, cabeça `ab9f2be`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2279 testes, "Piso de cobertura: OK."; "E2E Public" 224 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48401595123` (`push`, `9b89b6d`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2279 testes, "Piso de cobertura: OK.", "E2E Public" 224 passed e 4 skipped; Vercel: deployment de Production `8422390881` success (20:47 UTC) no commit. Plano atualizado (B-98 concluída); Status: Ready for Review → Done | orquestrador (`@devops`) |

## QA Results

**Revisor:** Quinn (`@qa`), 2026-12-09. **Base:** `ec99ebd`; **cabeça revisada:** `61267ba` (`67960c0` teste). Task `qa-gate.md`, modo YOLO, sem confiar no relato do `@dev`.

**Gate: CONCERNS** (não bloqueante) → `docs/qa/gates/REL-FIX-071-formatos-map-e-filter-na-fixture-items-nao-lista.yml`

- **Escopo (AC7):** `git diff ec99ebd..HEAD` só toca `web/tests/unit/support/laudo-items-nao-lista.ts` (+6 −2) e esta story; `web/src`, `lab-evolucao-items-nao-lista.test.ts` e `api-handlers-lab.test.ts` sem diff. Lista de 12 para 14, as 12 antigas intactas e na ordem (AC1).
- **Gate local (raiz do worktree, AC10):** `lint` 0, `typecheck` 0, `npm test` 2263/2263, "Piso de cobertura: OK.". Base medida pelo `@qa` em cópia de `ec99ebd`: 2259 (+4, AC2).
- **Mutantes refeitos (cópia do repositório inteiro, troca que casa uma vez, cópias apagadas):** M2 vivo com 12 (suíte, `lint` 0, `typecheck` 0) e morto com 14 (1 falha, exportação AC5); M3 morto com 14 (4: AC1/AC2 e AC4 `[items com chave filter]`, AC6, AC8); remoção: M3 vivo só com `map`, M1 vivo só com `filter` (AC4); L1 verde com 14, `lint` 0, `typecheck` 0 (AC5). Bate com o Dev Agent Record.
- **Mutantes próprios:** QA1 (exportação com `Array.from` sem guarda) morto (1); QA2 (tabela com `Array.prototype.find.call`) morto (2); QA4 (tabela com `typeof items?.filter === 'function'`) vivo, equivalente para JSON; **QA3** (exportação com `items?.forEach?.(…)`) e **QA5** (tabela com guarda `items?.some`) **vivos e não equivalentes**: lançam para `{ forEach: 'x' }` e `{ some: 'x' }` (sondas com a entrada só na cópia: 1 e 4 falhas).
- **Achado:** TEST-RF71-01 (low): o padrão fechado para `map` e `filter` segue aberto para outros métodos de lista; fora do escopo da B-98 (D2 do `@po`), proposto como linha nova B-122 no gate. A premissa da D2 ("nenhuma reescrita plausível medida") deixa de valer; a decisão de escopo continua certa.
- **Condição:** COND-RF71-01: CI do PR verde, base do `main` + 4, piso OK.
- **Não executado:** M1 (12 e 14), M3 com 12, L2, L3, Q2, Q4, E1 (amostragem); `lint`/`typecheck` em parte dos cenários; CI; E2E; CodeRabbit (WSL indisponível).
- `[AUTO-DECISION]` Status mantido em Ready for Review (o `@qa` só escreve gate e QA Results; o orquestrador põe Done depois do merge).
