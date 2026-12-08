# REL-FIX-043 — Testes da leitura de `extracao_local.items`: a fixture ganha `items` parecido com lista e `items` com chave `find` (só testes)

**Status:** Done (2026-12-08; mesclada pelo PR #108, merge `fea3791`; gate do `@qa` PASS; CI do PR: run `47978611613` (`pull_request`, cabeça `e893c70`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1976 testes, `src/lib/**` 94.92%, 94.35% e 95.02% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC) · **Data:** 2026-12-08
**Origem:** item **B-56** de `docs/plano-conclusao-2026-12.md:116` (o que sobra do gate da `LAB-FIX-012`): achado `TEST-LF12-01` (low) de `docs/qa/gates/LAB-FIX-012-tabela-evolutiva-nao-cai-com-items-que-nao-e-lista.yml` (`issues:` em `:199-214`; mutantes Q2, Q4 e Q5 em `:99-103`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,1 d (a do plano; mantida: um arquivo, duas entradas, quatro testes novos medidos). Baixa prioridade.
**Dependência:** `LAB-FIX-012` (B-37, Done, no `main`). Árvore do levantamento: `main` em `ea9bc4c`. Nenhum arquivo de `web/src` muda.

## Problema

### Em linguagem simples

Alguns laudos antigos têm, dentro do resultado gravado, uma lista de exames lidos "no local" (`extracao_local.items`). Quando essa lista vem num formato estranho, a ficha do paciente não pode cair. A `LAB-FIX-012` corrigiu isso para dez formatos estranhos (texto, número, verdadeiro/falso, vazio, objeto vazio, ausente e quatro tipos de `extracao_local` errado) e guardou os dez numa lista de testes. Esses testes protegem a correção contra quem a desfizer.

O revisor (`@qa`) achou dois formatos que ficaram fora dessa lista, e por isso **três jeitos plausíveis de reescrever a correção passam com todos os testes verdes**, embora estraguem algo:

1. um objeto com a chave `find` (`{ find: 'x' }`): uma reescrita "mais enxuta" da leitura faria a ficha do paciente cair de novo para quem tem esse laudo;
2. um objeto "parecido com lista" (`{ length: 1, 0: exame }`): duas outras reescritas passam a ler esse objeto como se fosse lista e mostram, na tela, unidade e faixa que a exportação ignora. Tela e arquivo exportado passariam a contar histórias diferentes para o mesmo laudo.

O código de hoje trata os dois formatos certo (medido abaixo). O que falta é a **rede de proteção**: acrescentar os dois formatos à lista de testes. Só alcançável por dado antigo ou escrita direta no banco (nenhum gravador do repositório produz esse formato, conferido na `LAB-FIX-012`); não conferido em produção.

### No código (conferido em `ea9bc4c`)

| O quê | Onde | Fato |
|---|---|---|
| Leitura da tabela | `web/src/lib/lab/transform-laudo-data.ts:296-300` (`extractLocalEvidence`), usada em `:341` | `Array.isArray(result.extracao_local?.items) ? result.extracao_local.items.find(...) : undefined` |
| Leitura da exportação | `web/src/app/api/lab/export/route.ts:155-157` | `Array.isArray(result.extracao_local?.items) ? new Map(result.extracao_local.items.map(...)) : new Map()` |
| Guarda | `web/src/lib/lab/transform-laudo-data.ts:139-144` (`isStoredResultadoIA`) | só olha os itens quando `items` é lista; para os dois formatos novos devolve `true` (medido) |
| Lista de formatos | `web/tests/unit/support/laudo-items-nao-lista.ts:16-27` (`FORMATOS_NAO_LISTA`, 10 entradas) | termina em `items ausente` (`:22`) e quatro `extracao_local` errados (`:23-26`) |
| Quem usa a lista | `web/tests/unit/lab-evolucao-items-nao-lista.test.ts:34` (AC1/AC2), `:101` (AC6), `:125` (AC8), `:148` (AC4); `web/tests/unit/api-handlers-lab.test.ts:566` (exportação, AC5) | cada entrada vira 2 testes novos na tabela (AC1/AC2 e AC4); AC6, AC8 e a exportação iteram a lista dentro de um único teste |

### Estado de hoje, medido

Cópia `git archive HEAD` de `ea9bc4c` fora da árvore (`web/node_modules` por link), Node 22.23.5. Scripts e logs em `/tmp/claude-0/s/933048846366/scratchpad/sm-b56/` (`mutate.mjs`, `run1.sh`).

| Medida | Resultado |
|---|---|
| Base: `npm test` (da pasta `web`) | 1913 testes, 120 arquivos, 0 falhas, "Piso de cobertura: OK."; `lint` 0; `typecheck` 0 |
| Fixture com os dois formatos, código de hoje (alvo e suíte inteira) | verde: 1917/1917 (+4 testes). **O código atual trata os dois formatos certo**, na tabela (linha sem evidência: sem `unit` quando não há `unidades`, `unit: 'mg/dL'` quando há; nenhuma chave de referência) e na exportação (linhas CSV iguais às de laudo sem evidência, sem aviso nem log) |
| `isStoredResultadoIA` para os dois formatos | `true` (executado) |

**As três reescritas do gate passam hoje** (suíte inteira + `lint` + `typecheck`), sem a fixture nova:

| Id | Reescrita aplicada em `extractLocalEvidence` (`transform-laudo-data.ts:296-300`) | Suíte | `lint` | `typecheck` |
|---|---|---|---|---|
| Q2 | `return result.extracao_local?.items?.find?.((item) => item.parametro === key)` | 1913/1913 | 0 | 0 |
| Q4 | `return Array.prototype.find.call(result.extracao_local?.items ?? [], (item: { parametro: string }) => item.parametro === key) as NonNullable<ResultadoIA['extracao_local']>['items'][number] \| undefined` (precisa do `as` para o `tsc`; sem ele dá TS2339) | 1913/1913 | 0 | 0 |
| Q5 | `return Array.from(result.extracao_local?.items ?? []).find((item) => item.parametro === key)` | 1913/1913 | 0 | 0 |

**Com os dois formatos na lista, as três caem** (os dois arquivos de teste que usam a lista):

| Id | Falhas | O que cai |
|---|---|---|
| Q2 | 4 | AC1/AC2 e AC4 de `items com chave find`, AC6 e AC8 (`result.extracao_local?.items?.find is not a function`) |
| Q4 | 2 | AC1/AC2 de `items parecido com lista` e AC6 (vaza unidade `µmol/L`, `referenceMin/Max: null` e `not_classified`) |
| Q5 | 2 | os mesmos dois de Q4 |

Cada formato mata um conjunto diferente (medido isolando): só `find` mata Q2 (4 falhas) e deixa Q4, Q5 vivos; só `parecido com lista` mata Q4 e Q5 (2 falhas cada) e deixa Q2 vivo. **Os dois são necessários e se completam.**

**Efeito colateral útil, na exportação (não pedido pelo gate):** o mutante E1 (`route.ts:155-157` lendo com `Array.from(result.extracao_local?.items ?? [])`) também passa hoje na suíte inteira; com `items parecido com lista` na lista, o teste de caracterização da exportação (`api-handlers-lab.test.ts:566`) cai (1 falha, a unidade `µmol/L` aparece no CSV). Isso mostra que a linha B-56 está certa ao dizer que os formatos "entram nos testes da tabela e da exportação de uma vez", mas o lado da exportação protege a rota, não as reescritas Q2, Q4 e Q5 (que mexem só na tabela).

### Divergências entre a linha B-56 do plano e o código desta árvore

1. A linha diz que Q4 e Q5 mostram "unidade e faixa na tela, campo vazio no CSV". Só a **tela** muda: Q4 e Q5 mexem em `transform-laudo-data.ts`; o CSV não muda (a exportação é outro código). Executado: com Q4 ou Q5, a tabela vaza `unit` e `referenceStatus: 'not_classified'`; o CSV não é tocado. A "divergência tela x arquivo" é o efeito, não uma falha do CSV.
2. A linha diz que a unidade e a faixa vazam. Para o formato do gate (`unidade: 'µmol/L'`, `ref_min` e `ref_max` nulos) **não há faixa**: vaza `unit` (com e sem `unidades`), `referenceMin: null`, `referenceMax: null` e `referenceStatus: 'not_classified'`. Não vaza `referenceSource`. Para provar faixa é preciso um `observation` no item (ver D2).
3. A linha não diz como é o item dentro do objeto "parecido com lista". Q4 e Q5 só se distinguem do código se o item tiver `parametro: 'creatinina'`; a unidade do item deve **diferir** da usada em `unidades` (`mg/dL`), senão o vazamento de `unit` fica invisível no ramo com `unidades`. O gate sugere `µmol/L` (usado aqui).
4. A linha diz "só arquivo de teste muda": confirmado, **um** arquivo (`laudo-items-nao-lista.ts`). Nenhum dos dois testes consumidores precisa mudar.
5. A suíte tem 1913 testes em 120 arquivos; o gate cita 343 testes em 18 arquivos (conjunto que o `@qa` rodou na época). Não é divergência, só a base de contagem.

## Valor

Fecha a última brecha do gate da `LAB-FIX-012`: a leitura defensiva de `extracao_local.items` passa a ter testes para os formatos de objeto que mais parecem lista, nos dois leitores. Sem isso, uma reescrita "de limpeza" da leitura (`?.find?.`, `Array.from`, `Array.prototype.find.call`) passaria na CI e reintroduziria a queda da ficha do paciente (Q2) ou uma tela diferente do CSV (Q4, Q5). Risco clínico indireto e baixo (alcançável só por dado legado), custo pequeno.

## Comportamento esperado

Nenhum comportamento de produto muda. Depois da story, `FORMATOS_NAO_LISTA` tem 12 entradas; os testes da tabela (AC1/AC2, AC4, AC6, AC8) e da exportação (AC5) passam a cobrir os dois formatos novos com os mesmos esperados dos outros: a tabela dá a linha de laudo sem evidência local; a exportação dá a linha de CSV de laudo sem evidência local, sem aviso nem log.

## Desenho

**Desenho A (recomendado):** acrescentar duas entradas a `FORMATOS_NAO_LISTA`, logo depois de `items ausente` (`laudo-items-nao-lista.ts:22`), e atualizar o comentário de `:1-4` e `:9-15` ("lista F") para citar os dois formatos de objeto. Nada mais:

```ts
['items parecido com lista', { reviewed: true, items: { length: 1, 0: { parametro: 'creatinina', valor: 2.1, unidade: 'µmol/L', ref_min: null, ref_max: null } } }],
['items com chave find', { reviewed: true, items: { find: 'x' } }],
```

Os rótulos viram nomes de teste (`AC1/AC2 [<rótulo>]`, `AC4 [<rótulo>]`); manter únicos e, como não têm `'` interno, entre aspas simples, como os oito de hoje sem aspa interna (ajuste do `@po`). Os dois consumidores iteram a lista e não precisam de edição. Os esperados continuam literais escritos à mão no teste (a guarda não é oráculo); o item do formato novo traz de propósito `unidade` diferente de `mg/dL`.

**Desenho B (descartado):** copiar os dois formatos em testes próprios nos dois arquivos. Perde o "entra nos dois de uma vez" (AC6 da `LAB-FIX-012`) e duplica esperados. Descartado.

### Outros formatos que valem entrar (e os que não)

Medido por execução (mesmo harness, mutantes Q2, Q4, Q5, E1 e variações):

| Candidato | Resultado | Recomendação |
|---|---|---|
| `{ length: 1 }` (parecido com lista sem o elemento 0) | mata Q4, Q5 (4 falhas cada: o item `undefined` lança) e E1; **não** mata Q2 | **Não entra**: redundante com `parecido com lista` (mesmo conjunto de mutantes) |
| `items: 'abc'` (texto de vários caracteres) | não mata Q2, Q4 nem Q5 (0 falhas): cada caractere vira "item" sem `parametro`, nenhum lança nem casa | **Não entra** |
| `{ map: 'x', length: 1, 0: item }` | não mata nada a mais (0 falhas em Q2 e no mutante `typeof items.map === 'function'`) | **Não entra** |
| `typeof items?.find === 'function'` / `typeof items?.map === 'function'` no lugar de `Array.isArray` (mutantes T2 e E2) | equivalentes para JSON: JSON não carrega função, e `Object.prototype` não tem `find` nem `map` (0 falhas com e sem os formatos novos) | Declarar equivalentes; não perseguir |

Motivo: JSON só produz texto, número, booleano, `null`, objeto e lista. Os dez de hoje cobrem os seis tipos; os dois novos cobrem as duas formas de objeto que distinguem as reescritas conhecidas. Qualquer outro formato é variação sem mutante novo.

### Limites declarados

- Prova o que a lista do gate pede (Q2, Q4, Q5, na tabela), a variante E1 (exportação) e as reescritas R1, R3 e R4 medidas pelo `@po`. Não prova toda reescrita possível da leitura.
- O formato "parecido com lista" prova vazamento de `unit` e dos campos de referência vazios, não de faixa clínica (ver D2).
- Não prova a página inteira (ficha do paciente): a queda da página por erro de renderização foi inferida na `LAB-FIX-012` (boundary `web/src/app/error.tsx`), a partir do componente; aqui a prova também é no nível da função e do componente.
- O AC4 (componente) **não** cai com Q4 e Q5 (o HTML ainda contém "Creatinina" e a data); só Q2 cai nele. Isso é esperado e não é lacuna: o vazamento de Q4 e Q5 é de `unit` e referência, que o AC1/AC2 e o AC6 pegam.

## Critérios de Aceitação

- **AC1.** `FORMATOS_NAO_LISTA` passa a ter 12 entradas: as 10 de hoje, sem alteração, e as duas novas (`items parecido com lista` com `items: { length: 1, 0: <item de creatinina> }` e `items com chave find` com `items: { find: 'x' }`), cada uma dentro de `extracao_local` com `reviewed: true`.
- **AC2.** O item de `items parecido com lista` tem `parametro: 'creatinina'`, `valor: 2.1`, `unidade` diferente de `mg/dL` (usar `'µmol/L'`), `ref_min: null` e `ref_max: null`.
- **AC3.** Com o código de `main` intacto, os testes da tabela (AC1/AC2, AC4, AC6, AC8) e da exportação (AC5) passam com os dois formatos novos; a suíte inteira passa com a contagem de base **+4** (AC1/AC2 e AC4 de cada formato; em `ea9bc4c`, 1913 → 1917) e "Piso de cobertura: OK.". A base é medida pelo `@dev` no `main` em que rebasear, antes de mexer na fixture.
- **AC4.** As reescritas Q2, Q4, Q5, R1, R3 e R4 aplicadas a `extractLocalEvidence` (texto exato na seção "Mutantes") passam hoje sem a fixture nova (verde, `lint` e `typecheck` 0) e **caem** com ela: Q2 e R4 em 4 testes cada; Q4, Q5, R1 e R3 em 2 cada. O `@dev` repete a medição no fonte real antes e depois e registra falhas/total.
- **AC5.** O mutante E1 (exportação lendo com `Array.from`) cai com a fixture nova no teste `api-handlers-lab.test.ts:566` (1 falha).
- **AC6.** Os dois testes consumidores não mudam (`git diff` de `lab-evolucao-items-nao-lista.test.ts` e `api-handlers-lab.test.ts` vazio); só `laudo-items-nao-lista.ts` e esta story/gate/linha do plano mudam. Nenhum arquivo de `web/src` muda.
- **AC7.** O esperado dos testes não muda nem é derivado do código: continuam literais (`SEM_EVIDENCIA`, `SEM_EVIDENCIA_COM_UNIDADES`, `LINHA_CSV_*`); nenhum esperado novo é calculado por `isStoredResultadoIA` ou pelas funções sob teste.
- **AC8.** Sem PII, sem UUID real, sem texto de laudo real, sem caminho de storage nos dados novos (sintéticos).
- **AC9.** `npm run lint`, `npm run typecheck` e `npm test` verdes da raiz; nenhum caractere invisível literal nos arquivos tocados (conferir com `rg`).

## Mutantes que `@dev` e `@qa` devem matar

`T` = `web/src/lib/lab/transform-laudo-data.ts`, `R` = `web/src/app/api/lab/export/route.ts`. Texto exato de `ea9bc4c`. "Hoje" = medição acima. Aplicar em cópia fora da árvore.

| Id | Arquivo | De | Para | Hoje | Tem de cair em |
|---|---|---|---|---|---|
| Q2 | T `:296-300` | `return Array.isArray(result.extracao_local?.items)\n    ? result.extracao_local.items.find((item) => item.parametro === key)\n    : undefined` | `return result.extracao_local?.items?.find?.((item) => item.parametro === key)` | verde (1913/1913, `lint` 0, `tsc` 0) | AC1/AC2 e AC4 de `items com chave find`, AC6, AC8 (4) |
| Q4 | T `:296-300` | idem | `return Array.prototype.find.call(result.extracao_local?.items ?? [], (item: { parametro: string }) => item.parametro === key) as NonNullable<ResultadoIA['extracao_local']>['items'][number] \| undefined` | verde (idem) | AC1/AC2 de `items parecido com lista`, AC6 (2) |
| Q5 | T `:296-300` | idem | `return Array.from(result.extracao_local?.items ?? []).find((item) => item.parametro === key)` | verde (idem) | os mesmos de Q4 (2) |
| E1 | R `:155-157` | `Array.isArray(result.extracao_local?.items)\n      ? new Map(result.extracao_local.items.map((item) => [item.parametro, item]))` | `Array.from(result.extracao_local?.items ?? []).length > 0\n      ? new Map(Array.from(result.extracao_local?.items ?? []).map((item) => [item.parametro, item]))` | verde (0 falhas) | exportação `api-handlers-lab.test.ts:566` (1) |
| R1 | T `:296-300` | idem | `return Object.values(result.extracao_local?.items ?? {}).find((item) => item.parametro === key)` | verde (medido pelo `@po`) | os mesmos de Q4 (2) |
| R3 | T `:296-300` | idem | `const items = result.extracao_local?.items ?? []` + `for (let i = 0; i < items.length; i++) { if (items[i].parametro === key) return items[i] }` + `return undefined` | verde (medido pelo `@po`) | os mesmos de Q4 (2) |
| R4 | T `:296-300` | idem | `const items = result.extracao_local?.items` + `return items && typeof items === 'object' && 'find' in items ? items.find((item) => item.parametro === key) : undefined` | verde (medido pelo `@po`) | os mesmos de Q2 (4) |
| Q3 | T `:296-300` | idem | `return result.extracao_local?.items?.find((item) => item.parametro === key)` | morta (10 falhas: AC1/AC2 e AC4 de `'x'`, `7`, `true`, `{}`; AC6; AC8) | continuar morta (14 com a fixture: somam AC1/AC2 e AC4 de cada formato novo) |
| M7 | T `:296-300` | idem | `return (result.extracao_local?.items ?? []).find((item) => item.parametro === key)` | morta (10, os mesmos de Q3) | continuar morta (14) |
| R2 | T `:296-300` | idem | `for (const item of result.extracao_local?.items ?? []) { if (item.parametro === key) return item }` + `return undefined` | morta (8: AC1/AC2 e AC4 de `7`, `true`, `{}`; AC6; AC8) | continuar morta (12 com a fixture: somam AC1/AC2 e AC4 de cada formato novo) |

Equivalentes declarados (não perseguir): T2 (`typeof items?.find === 'function'` em `T`) e E2 (`typeof items?.map === 'function'` em `R`): para JSON são equivalentes ao `Array.isArray` (0 falhas com e sem a fixture nova). R5 (`result.extracao_local?.items instanceof Array` no lugar de `Array.isArray` em `T`): equivalente no mesmo realm, e o `resultado_ia` vem de `JSON` no mesmo processo (0 falhas com e sem a fixture; medido pelo `@po`).

Contagens de falha medidas pelo `@po` nos dois arquivos que usam a lista (`lab-evolucao-items-nao-lista.test.ts` e `api-handlers-lab.test.ts`, 76 testes hoje, 80 com a fixture); Q2, Q4, Q5, E1, R1, R3 e R4 também na suíte inteira com `lint` e `typecheck` (ver "Validação do `@po`").

**Remover uma entrada nova da fixture deve fazer algum mutante reaparecer** (teste de "remoção"): sem `find`, Q2 e R4 voltam a viver; sem `parecido com lista`, Q4, Q5, R1, R3 e E1 voltam a viver. O `@qa` confere removendo cada uma.

## Tarefas

- [x] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, o gate da `LAB-FIX-012` (`:99-103`, `:199-214`) e os três arquivos de teste citados.
- [x] Rebasear em `main`; cópia `git archive HEAD` fora da árvore (`web/node_modules` por link); medir a base (1913 testes e 120 arquivos em `ea9bc4c`), `lint` e `typecheck` 0; se o `main` tiver mudado `transform-laudo-data.ts`, `export/route.ts` ou a fixture, conferir que os trechos "De" dos mutantes ainda existem letra a letra.
- [x] **Vermelho antes de escrever (AC4, AC5):** aplicar Q2, Q4, Q5, R1, R3, R4 e E1 ao fonte real (cópia), um por vez, com a fixture de hoje, e ver a suíte verde (os sete vivos); guardar o resultado.
- [x] Acrescentar as duas entradas (AC1, AC2) e ajustar os comentários de `laudo-items-nao-lista.ts`; ver a suíte verde sem mutante (base + 4; 1917/1917 em `ea9bc4c`) (AC3).
- [x] **Vermelho depois (AC4, AC5):** reaplicar Q2, Q4, Q5, R1, R3, R4 e E1 com a fixture nova; ver cair nos testes da tabela acima; registrar falhas/total e o nome do teste. Conferir que Q3, M7 e R2 continuam mortos.
- [x] Teste de remoção: tirar cada entrada nova e confirmar que o mutante correspondente volta a viver; devolver a entrada.
- [x] Conferir AC6 a AC9 (`git diff --stat` só tem a fixture; `rg` dos invisíveis; dados sintéticos).
- [x] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` (procurar "Piso de cobertura: OK.").
- [x] Marcar as caixas, preencher a File List e o Dev Agent Record (cada mutante com `falhou/total` e o teste que caiu).

## Riscos

| Risco | Probabilidade | Mitigação |
|---|---|---|
| Item do formato novo com a mesma unidade de `unidades` (`mg/dL`) esconde o vazamento de Q4 e Q5 no ramo com `unidades` | baixa | AC2 fixa `µmol/L`; o ramo sem `unidades` e a chave `referenceStatus` já distinguem, mas o AC1/AC2 deve manter os dois ramos |
| Rótulo repetido ou com aspas quebra o nome do teste | baixa | rótulos únicos e sem `'` interno (como os dez de hoje) |
| Alguém reordena a lista e algum teste dependa da posição | baixa | nenhum consumidor usa índice (medido: todos iteram); inserir depois de `items ausente` |
| Fixture mexida por outro agente em paralelo | baixa | arquivo pequeno; `@dev` rebasa antes de abrir PR |
| O `main` avança e o trecho "De" de um mutante deixa de existir letra a letra (a medição "antes" vira falso verde) | baixa | tarefa 2: conferir os trechos depois do rebase; o script de mutação falha se não achar o trecho (acrescentado pelo `@po`) |

## Fora de escopo

- Qualquer mudança em `web/src` (leitura da tabela, exportação, guarda).
- Divergências anteriores entre tabela e exportação em lista válida (`parametro` duplicado: primeiro x último; INFO-LF12-01 do gate, aceita; Q10 `findLast` viva).
- A coluna "Unidade" da tabela afirmar a unidade de outros exames para valor sem unidade (B-54, do dono).
- Teste de página inteira (E2E da ficha) e verificação em produção.
- Formatos além dos dois (tabela "Outros formatos" acima).
- Teste-guarda da própria fixture (ver D3).

## Não conferido (registro do `@sm`)

- **Reescritas além de Q2, Q4 e Q5.** (Superado pelo `@po`: `Object.values`, `for...of`, laço por índice, `'find' in` e `instanceof` medidos; ver "Validação do `@po`". Seguem não medidos: `Array.from(items, fn)`, `[...items]`, `for...in`.) Podem ser tão plausíveis quanto as três do gate; a fixture nova mata as que leem o elemento `0` de um objeto com `length` ou chamam `.find` direto, mas não foi medido para cada uma.
- **Página inteira.** A queda da ficha do paciente com `find` pela reescrita Q2 não foi executada na página; só na função da tabela e no componente (herdado da `LAB-FIX-012`).
- **Produção.** Se existe laudo real com esses formatos: não verificado (agentes não têm credencial de produção).
- **CI.** Esta story não rodou o CI; as medições são locais, da cópia de `ea9bc4c`.
- **Cobertura.** Não medi se `src/lib/**` e `src/app/api/**` mudam com a fixture (ramos já cobertos pelos dez formatos; esperado: sem mudança).

## Invariantes respeitados

1. Sem migration, sem SQL, sem manifesto; nada em `supabase/`.
2. Sem tenancy, sem `service_role`, sem rota nova: só um arquivo de suporte de teste.
3. Calculadoras não homologadas não são tocadas.
4. Nada em produção; sem credenciais.
5. Sem PII: dados sintéticos (`laudo-sintetico`, `Lab Sintetico`, `mg/dL`, `µmol/L`).
6. Constitution: Story-Driven (Art. III); No Invention (Art. IV: tudo rastreia à linha B-56 e ao gate `TEST-LF12-01`); Quality First (Art. V: `lint`, `typecheck` e `test` verdes).

## Decisões abertas para o `@po` (propostas do `@sm`; decididas em "Decisões do `@po`", que prevalecem)

- **D1 (formatos).** Entram só os dois do gate (recomendado). Alternativa: acrescentar `{ length: 1 }`, sem ganho medido.
- **D2 (item com `observation`).** O item do formato "parecido com lista" tem `ref_min` e `ref_max` nulos e sem `observation` (como sugere o gate). Recomendo manter assim (menor mudança). Alternativa: dar ao item um `observation` com faixa para provar também que `referenceMin`, `referenceMax` e `referenceSource` não vazam; custo: o item deixa de ser o do gate e fica mais longo. Qual?
- **D3 (teste-guarda da fixture).** Um teste que afirme que cada entrada de `FORMATOS_NAO_LISTA` realmente não tem `items` em lista e que as duas novas continuam presentes (evita que alguém "limpe" a fixture e os mutantes revivam sem aviso). Recomendo **não** (o teste de remoção do `@qa` e os mutantes AC4 já protegem; inflaria o escopo). Se sim, a estimativa vai para 0,15 d.
- **D4 (E1).** Manter o AC5 (a exportação contra E1) como critério, já que a fixture o mata de graça (recomendado), ou tirar do escopo.
- **D5 (linha nova no plano).** Nenhuma linha nova é necessária (nenhum achado fora de escopo precisa de dono). Se o `@po` quiser acompanhar "outras reescritas não medidas" (ver "Não conferido"), seria a **B-98**; não proposta.

## Validação do `@po`

Pax (`@po`), 2026-12-08, na cabeça `cb3555b` do worktree `local/b56` (base `ea9bc4c`). Evidências fora do repositório, em `/tmp/claude-0/s/933048846366/scratchpad/po-b56/`: cópia `base/` (`git archive HEAD`, `web/node_modules` por link), `mutate.mjs` (mutantes e formatos, falha se o trecho não existir), `run.sh`, `full.sh`, `guard.ts`, um diretório `m-<caso>/` e um `log-<caso>.log` por medição. Node 22.23.5. A árvore do worktree não foi tocada fora deste arquivo.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Comentário |
|---|---|---|---|
| 1 | Título claro | 1 | Diz o quê (dois formatos na fixture), onde (`extracao_local.items`) e que é só teste. |
| 2 | Descrição completa | 1 | Linguagem simples e código com linhas conferidas (`:296-300`, `:341`, `route.ts:155-157`, `:139-144`, consumidores `:34`, `:101`, `:125`, `:148` e `api-handlers-lab.test.ts:566`). |
| 3 | ACs testáveis | 1 | Testáveis e com contagens; o AC3 fixava 1917 (o `main` anda) e o AC4 só pedia as três do gate: ajustados (base + 4; R1, R3, R4). |
| 4 | Escopo (dentro e fora) | 1 | Um arquivo de suporte de teste; `web/src` fora; formatos extras fora com medição. |
| 5 | Dependências | 1 | B-37 (`LAB-FIX-012`) Done no `main`. |
| 6 | Estimativa | 1 | 0,1 d, a do plano; mantida (D3 não entra). |
| 7 | Valor | 1 | Fecha o TEST-LF12-01; custo pequeno. |
| 8 | Riscos | 0,5 | Faltava o risco do rebase mudar o trecho "De" dos mutantes (falso verde no "antes"); acrescentado. |
| 9 | Critério de pronto | 0,5 | Mutantes com antes e depois, mas as linhas Q3 e M7 estavam com as colunas trocadas (sem o "Para" e sem contagem com a fixture); refeitas por execução, e R1 a R5 acrescentados. |
| 10 | Alinhamento com o plano | 1 | Divergências 1 a 4 conferidas e corretas (abaixo); texto do plano ajustado. |
| | **Total** | **9/10** | **GO** |

### Conferido por execução (afirmações centrais do `@sm`)

Nos dois arquivos que usam a lista (`lab-evolucao-items-nao-lista.test.ts` e `api-handlers-lab.test.ts`): 76 testes hoje, 78 com um formato novo, 80 com os dois. "find" = só `items com chave find`; "parecido" = só `items parecido com lista`.

| Caso | Sem a fixture | Só "find" | Só "parecido" | Os dois | Testes que caem com os dois |
|---|---|---|---|---|---|
| código de hoje | 0 | 0 | 0 | 0 | nenhum |
| Q2 `?.find?.(…)` | 0 | 4 | 0 | 4 | AC1/AC2 e AC4 `[items com chave find]`, AC6, AC8 |
| Q4 `Array.prototype.find.call` | 0 | 0 | 2 | 2 | AC1/AC2 `[items parecido com lista]`, AC6 |
| Q5 `Array.from(…).find` | 0 | 0 | 2 | 2 | os mesmos de Q4 |
| E1 `Array.from` na exportação | 0 | 0 | 1 | 1 | `GET /api/lab/export [LAB-FIX-012 AC5]: formatos não-lista…` |

Confere com o `@sm`: Q2, Q4, Q5 e E1 vivos hoje; Q2 cai em 4, Q4 e Q5 em 2 cada, E1 em 1; cada formato mata um conjunto diferente (só "find" mata Q2; só "parecido" mata Q4, Q5 e E1), então os dois são necessários. `isStoredResultadoIA` devolve `true` para os dois formatos (`guard.ts`, executado).

Suíte inteira (`npm test` da pasta `web`), `eslint src/ scripts/ tests/` e `tsc --noEmit` em cada cópia (`full.sh`):

| Cópia | Fixture | Suíte | Piso de cobertura | `lint` | `typecheck` |
|---|---|---|---|---|---|
| código de hoje | de hoje | 1913/1913 | OK | 0 | 0 |
| código de hoje | com os dois | **1917/1917** (+4) | OK | 0 | 0 |
| Q2 | de hoje | 1913/1913 (viva) | OK | 0 | 0 |
| Q4 | de hoje | 1913/1913 (viva) | OK | 0 | 0 |
| Q5 | de hoje | 1913/1913 (viva) | OK | 0 | 0 |
| E1 | de hoje | 1913/1913 (vivo) | OK | 0 | 0 |
| R1 | de hoje | 1913/1913 (viva) | OK | 0 | 0 |
| R3 | de hoje | 1913/1913 (viva) | OK | 0 | 0 |
| R4 | de hoje | 1913/1913 (viva) | OK | 0 | 0 |
| Q2 | com os dois | 1913/1917 (4 falhas, as mesmas da tabela acima: nenhuma fora dos dois arquivos) | OK | não rodado | não rodado |

Os sete mutantes vivos hoje passam também `lint` e `typecheck`: são reescritas que a CI aceitaria.

### Reescritas próprias (além de Q2, Q4 e Q5)

Mesmo harness; texto exato na seção "Mutantes".

| Id | Reescrita de `extractLocalEvidence` | Sem a fixture | Só "find" | Só "parecido" | Os dois | Veredito |
|---|---|---|---|---|---|---|
| R1 | `Object.values(items ?? {}).find(…)` | 0 | 0 | 2 | 2 | viva hoje; **a fixture mata** (pelo "parecido": vaza `µmol/L` e `not_classified`) |
| R2 | `for (const item of items ?? [])` | 8 | 10 | 10 | 12 | já morta hoje (`items: 7`, `true` e `{}` não são iteráveis) |
| R3 | laço por índice até `items.length` | 0 | 0 | 2 | 2 | viva hoje; **a fixture mata** (pelo "parecido") |
| R4 | `items && typeof items === 'object' && 'find' in items ? items.find(…)` | 0 | 4 | 0 | 4 | viva hoje; **a fixture mata** (pelo "find": `items.find is not a function`) |
| R5 | `items instanceof Array` no lugar de `Array.isArray` | 0 | 0 | 0 | 0 | equivalente (mesmo realm; dado vindo de JSON) |
| Q3 | `items?.find(…)` | 10 | 12 | 12 | 14 | já morta hoje (10, como no gate); continua |
| M7 | `(items ?? []).find(…)` | 10 | 12 | 12 | 14 | já morta hoje; continua |

Conclusão: das cinco reescritas novas, três vivem hoje e as três morrem com a fixture (R1 e R3 pelo "parecido", R4 pelo "find"), o que reforça o desenho de dois formatos complementares; R2 já morre; R5 é equivalente. Nenhuma pede formato além dos dois.

### Divergências 1 a 4 do `@sm` (conferidas)

1. **Procede, como precisão de redação.** Q4 e Q5 só mexem em `transform-laudo-data.ts`; a exportação não muda (o mutante que mexe nela é o E1). "Campo vazio no CSV" é o que o CSV já mostra sem `unidades`; com `unidades`, o CSV mostra `mg/dL` e a tela `µmol/L`. O efeito é a tela divergir do CSV, não o CSV mudar. Texto do plano ajustado.
2. **Procede.** Com `ref_min` e `ref_max` nulos e sem `observation`, o que vaza na tela é `unit` (o `printedUnit` ausente cai em `evidence.unidade`), `referenceMin: null`, `referenceMax: null` e `referenceStatus: 'not_classified'` (`transform-laudo-data.ts:343-352`, ramo da evidência); não há faixa nem `referenceSource`. Texto do plano ajustado ("faixa" sai).
3. **Procede.** O item precisa de `parametro: 'creatinina'` (é a chave que a tabela procura) e de unidade diferente de `mg/dL`: no ramo com `unidades`, a evidência vence (`unit: evidence.unidade`), e com `mg/dL` o `unit` vazado seria igual ao esperado nesse ramo. O mutante ainda cairia (pelas chaves de referência no `deepEqual` do AC1/AC2 e pelo ramo sem `unidades` do AC6), mas o ramo com `unidades` deixaria de mostrar a troca de unidade, que é o efeito clínico. AC2 fixa `µmol/L`.
4. **Procede.** Só `web/tests/unit/support/laudo-items-nao-lista.ts` muda; os dois consumidores iteram a lista (`for…of FORMATOS_NAO_LISTA`) e não precisam de edição (medido: o código de hoje fica verde com a fixture nova, sem tocar neles).

### Outros ajustes do `@po` na story

- Rótulo `items com chave find` entre aspas simples no trecho do desenho (não tem `'` interno; os oito rótulos de hoje sem aspa interna usam aspas simples).
- AC3 deixa de fixar 1917: base medida pelo `@dev` depois do rebase + 4.
- AC4, mutantes, tarefas e teste de remoção ganham R1, R3 e R4; Q3, M7 e R2 entram como "continuar mortas" com contagem; R5 entra nos equivalentes.
- Risco novo: trecho "De" que some com o rebase.

### O que o `@po` não conferiu

- `{ length: 1 }`, `items: 'abc'` e `{ map: 'x', length: 1, 0: item }` (tabela "Outros formatos"): aceitos do `@sm` sem refazer; não são decisivos (D1 não os inclui).
- T2 e E2: aceitos do `@sm` sem refazer.
- `Array.from(items, fn)`, `[...items]` e `for...in`: não medidos. `[...items]` lança para `7` e `true` como R2 (inferido, não executado).
- Cobertura por arquivo antes e depois: só conferi "Piso de cobertura: OK." nas duas rodadas.
- CI, página inteira e produção: como o `@sm`.

## Decisões do `@po`

Prevalecem sobre as propostas do `@sm` em "Decisões abertas".

- **D1 — Formatos: só os dois do gate.** *Motivo:* juntos matam todas as reescritas vivas medidas (Q2, Q4, Q5, R1, R3, R4 e E1), cada um um conjunto diferente; `{ length: 1 }` mata o mesmo conjunto do "parecido" (medido pelo `@sm`) e não acrescenta mutante.
- **D2 — Item sem `observation`, como no gate.** *Motivo:* um `observation` com faixa não mata nenhum mutante a mais entre os medidos (todos os que leem o "parecido" já caem pela `unit` e por `referenceStatus`), e alongaria o item. A prova de que a **faixa** não vaza fica declarada como não feita (limite já escrito) e a palavra "faixa" sai do texto do plano.
- **D3 — Sem teste-guarda da fixture.** *Motivo:* os dez formatos de hoje também não têm guarda; uma retirada da fixture aparece no diff revisado; o teste de remoção do `@qa` prova a necessidade de cada entrada no gate. Estimativa fica em 0,1 d.
- **D4 — Manter o E1 no AC5.** *Motivo:* sai de graça (o mesmo formato "parecido" mata) e protege a outra metade da paridade tela x CSV, que é o motivo da lista única (AC6 da `LAB-FIX-012`).
- **D5 — Sem linha nova (a B-98 não é criada).** *Motivo:* as "outras reescritas não medidas" do `@sm` foram medidas pelo `@po` (R1 a R5): três morrem com a fixture, uma já morre, uma é equivalente. Não sobra achado fora de escopo sem dono.

## Texto proposto para o plano

Linha B-56 corrigida (6 colunas, 7 barras; o orquestrador aplica):

| B-56 | Testes da `LAB-FIX-012` (`web/tests/unit/support/laudo-items-nao-lista.ts`, lista `FORMATOS_NAO_LISTA`), achado TEST-LF12-01 (low) do gate da `LAB-FIX-012`: a lista não tem `items` "parecido com lista" (`{ length: 1, 0: item }`) nem `items` com chave `find` (`{ find: 'x' }`); por isso três reescritas plausíveis da correção passariam com a suíte verde: `items?.find?.(…)` lança para `{ find: 'x' }` e derrubaria a ficha; `Array.prototype.find.call` e `Array.from` leriam evidência de um objeto que a exportação ignora (a tela mostraria a unidade do item e `not_classified`, e o CSV seguiria com a unidade de `unidades` ou campo vazio). A correção atual trata os dois casos certo (executado pelo `@qa`); só alcançável por dado antigo ou escrita direta. Acrescentar os dois formatos à lista (entram nos testes da tabela e da exportação de uma vez). Só a fixture muda; os dois testes que a usam, não. Story `REL-FIX-043` | `@dev` `@qa` | B-37 | 0,1 d | Os dois formatos na lista; as três reescritas (Q2, Q4 e Q5 do gate da `LAB-FIX-012`), as três medidas pelo `@po` (R1, R3 e R4) e o mutante E1 da exportação morrem; testes anteriores verdes (base + 4); `lint`, `typecheck` e `test` verdes |

Linhas novas: nenhuma (D5).

## File List (prevista)

- `docs/stories/REL-FIX-043.formatos-objeto-na-fixture-items-nao-lista.md` (esta story)
- `web/tests/unit/support/laudo-items-nao-lista.ts` (duas entradas e comentário)
- (no fim) `docs/qa/gates/REL-FIX-043-*.yml` (`@qa`) e a linha B-56 do plano (orquestrador)

Nenhum arquivo de `web/src` entra; `lab-evolucao-items-nao-lista.test.ts` e `api-handlers-lab.test.ts` não mudam.

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Objetivo e contexto | OK | Problema em linguagem simples e no código; valor; dependência B-37 |
| 2. Orientação técnica | OK | Arquivos e linhas; texto exato dos mutantes; desenho com trecho |
| 3. Referências | OK | Gate (`:99-103`, `:199-214`), plano (`:116`) e testes com linha |
| 4. Autocontida | OK | Medições com números; limites e não conferido declarados |
| 5. Testes | OK | AC1 a AC9 testáveis; mutantes com antes e depois; teste de remoção |
| 6. CodeRabbit | N/A | Não há seção de CodeRabbit nas stories deste projeto; só teste |

Resultado: **GO para o `@po`**, com as decisões D1 a D5 abertas. Olhar primeiro: divergências 1 a 3 (a linha atribui ao CSV um efeito que é só da tela; o item precisa de `unidade` diferente) e D2.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-08 | 0.1 | Story criada em Draft a partir da linha B-56 e do gate da `LAB-FIX-012`; Q2, Q4 e Q5 reproduzidas (vivas hoje, caem com os dois formatos); E1 (exportação) acrescentado; formatos extras medidos e descartados | `@sm` (River) |
| 2026-12-08 | 0.2 | Validated GO (9/10) — Status: Draft → Ready. Afirmações centrais refeitas por execução; R1 a R5 medidos (R1, R3 e R4 entram no AC4); Q3 e M7 refeitos; AC3 relativo à base; risco do rebase; D1 a D5 decididas; texto do plano proposto | `@po` (Pax) |
| 2026-12-08 | 0.3 | Implementada: duas entradas em `FORMATOS_NAO_LISTA` e comentário; base 1962 → 1966; os sete mutantes vivos caem, Q3, M7 e R2 seguem mortos, R5 equivalente; teste de remoção feito. Status: Ready → Ready for Review | `@dev` (Dex) |
| 2026-12-08 | 1.0 | PR #108 mesclado (`fea3791`); CI do PR: run `47978611613` (`pull_request`, cabeça `e893c70`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1976 testes, `src/lib/**` 94.92%, 94.35% e 95.02% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47979534305` (`push`, `fea3791`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 1976 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment rate limited — retry in 24 hours* (03:31 UTC), sem publicação; produção segue em `6e867d3`, e o PR só muda teste e documentação. Plano atualizado (B-56 Concluída; linha nova B-98); anotação de fechamento no gate da LAB-FIX-012. Status: Done | orquestrador (@devops) |

## Dev Agent Record

**Agente:** `@dev` (Dex), 2026-12-08, modo YOLO. Worktree `local/b56` rebaseado de `ea9bc4c` para `origin/main` em `f1d4375`. Node 22.23.5. Evidências fora do repositório em `/tmp/claude-0/s/933048846366/scratchpad/dev-b56/`: `base/` (`git archive HEAD` depois do rebase, `web/node_modules` por link), `scripts/mutate.mjs` (o do `@po`, com a injeção de formatos desligada; falha se o trecho "De" não existir), `scripts/run.sh` (uma cópia por medição, apagada no fim), `scripts/depois.sh`, `antes.txt`, `depois.txt`, `alvo-resumo.txt`, `logs/` (um log por medição) e `gate-*.log`.

### Rebase e base medida

- `ea9bc4c..f1d4375` não toca `transform-laudo-data.ts`, `export/route.ts`, a fixture nem os dois testes consumidores (só `guardrails/ci-workflows.test.ts` e `guardrails/dependabot.test.ts`). Os trechos "De" de Q2 a R5, Q3, M7 e E1 existem letra a letra: o `mutate.mjs` aplicou todos sem erro, e cada cópia mutada difere da base (conferido com `diff`).
- Base (`npm test` da raiz, antes de mexer na fixture): **1962 testes, 120 arquivos, 0 falhas**, "Piso de cobertura: OK.". A base de `ea9bc4c` (1913) não vale mais; o AC3 vira 1962 → 1966.

### Vermelho antes (fixture de hoje, fonte real em cópia)

Suíte inteira + `eslint src/ scripts/ tests/` + `tsc --noEmit`, um mutante por cópia:

| Mutante | Suíte | Piso | `lint` | `typecheck` |
|---|---|---|---|---|
| Q2, Q4, Q5, E1, R1, R3, R4 (cada um) | 1962/1962 (vivo) | OK | 0 | 0 |

### Verde e vermelho depois (fixture nova)

| Cópia | Suíte inteira | Nos dois arquivos da lista | Testes que caem |
|---|---|---|---|
| código intacto | 1966/1966, piso OK, `lint` 0, `tsc` 0 | 0/80 | nenhum |
| Q2 | 4 falhas/1966 | 4/80 | AC1/AC2 e AC4 `[items com chave find]`, AC6, AC8 (`result.extracao_local?.items?.find is not a function`) |
| R4 | 4/1966 | 4/80 | os mesmos de Q2 (`items.find` não é função) |
| Q4 | 2/1966 | 2/80 | AC1/AC2 `[items parecido com lista]` e AC6 (vaza `unit: 'µmol/L'` e `referenceStatus: 'not_classified'`) |
| Q5 | 2/1966 | 2/80 | os mesmos de Q4 |
| R1 | 2/1966 | 2/80 | os mesmos de Q4 |
| R3 | 2/1966 | 2/80 | os mesmos de Q4 |
| E1 | 1/1966 | 1/80 | `GET /api/lab/export [LAB-FIX-012 AC5]: formatos não-lista…` (o CSV traz `µmol/L`) |
| Q3 | não rodada | 10/76 hoje → 14/80 | continua morta (somam AC1/AC2 e AC4 dos dois formatos novos) |
| M7 | não rodada | 10/76 → 14/80 | continua morta |
| R2 | não rodada | 8/76 → 12/80 | continua morta |
| R5 | não rodada | 0/76 → 0/80 | equivalente (declarado pelo `@po`; nada novo) |

Nenhuma falha fora dos dois arquivos que usam a lista. Vivo sem equivalência provada: nenhum.

### Teste de remoção (nos dois arquivos da lista, 78 testes)

| Fixture | Q2 | R4 | Q4 | Q5 | R1 | R3 | E1 |
|---|---|---|---|---|---|---|---|
| sem `items com chave find` | 0 (volta a viver) | 0 (volta a viver) | 2 | 2 | 2 | 2 | 1 |
| sem `items parecido com lista` | 4 | 4 | 0 (volta a viver) | 0 (volta a viver) | 0 (volta a viver) | 0 (volta a viver) | 0 (volta a viver) |

Confere com o previsto: cada entrada nova é necessária.

### Gate local (raiz do worktree, fixture nova)

- `npm run lint` 0; `npm run typecheck` 0; `npm run check:migrations` PASS (45 arquivos).
- `npm test`: **1966/1966**, 120 arquivos, "Piso de cobertura: OK."; `src/lib/**` linhas 94.92%, branches 94.35%, funções 95.02%; `src/app/api/**` linhas 93.92%, branches 91.65%, funções 95.12% (iguais à base: a fixture não muda cobertura).
- `git diff origin/main -- web/src .github supabase web/tests/unit/lab-evolucao-items-nao-lista.test.ts web/tests/unit/api-handlers-lab.test.ts` vazio (AC6).
- `rg` de caracteres invisíveis (U+200B a U+200F, U+202A a U+202E, U+2060 a U+2064, U+FEFF, U+00A0, U+00AD, U+2028, U+2029) na fixture e nesta story: nenhum. O `µ` é U+00B5 visível, literal como nos outros testes de unidade (a story não pede escape).

### Decisões e desvios

- `[AUTO-DECISION]` Base do AC3 → 1962 (medida depois do rebase), não 1913 (motivo: o AC3 manda medir no `main` rebaseado).
- `[AUTO-DECISION]` Cópias "depois" usam o arquivo real da fixture do worktree, não uma substituição de texto (motivo: medir exatamente o que vai para o commit).
- Q3, M7, R2 e R5 medidos só nos dois arquivos da lista, não na suíte inteira (não pedidos no AC4).
- IDS: REUSE do harness do `@po` (`mutate.mjs`), ADAPT do `run.sh`; na árvore, ADAPT da fixture existente (sem arquivo novo).

### Self-critique e DoD

- ACs 1 a 9 conferidos acima; esperados continuam literais (AC7: só a fixture mudou); dados sintéticos sem PII nem UUID (AC8).
- Comentário da fixture atualizado (`:1-6` e lista F) para os dois formatos novos.

## File List

- `web/tests/unit/support/laudo-items-nao-lista.ts` (modificado: duas entradas e comentário)
- `docs/stories/REL-FIX-043.formatos-objeto-na-fixture-items-nao-lista.md` (esta story: status, tarefas, Dev Agent Record, File List)

## QA Results

### Review Date: 2026-12-08

### Reviewed By: Quinn (`@qa`)

Gate independente na cabeça `c8e50ec` contra a base `953db6e` (story validada). Tudo em cópia fora da árvore, em `/tmp/claude-0/s/933048846366/scratchpad/qa-b56/` (`mutate.mjs` e `run.sh` próprios, um log por medição). A árvore do worktree não foi mutada.

- **Escopo:** só a fixture e a story mudam; `web/src`, `.github/`, `supabase/` e os dois testes consumidores intocados; as 10 entradas antigas iguais e na mesma ordem; nenhum caractere invisível (conferido por ponto de código). O `µ` é U+00B5, visível, a mesma forma do código (`canonical-observation.ts`) e de 7 testes de unidade: desvio aceito.
- **Vermelho e verde:** base 1962/1962 e cabeça 1966/1966 (+4), piso de cobertura OK nas duas, cobertura igual. Q2, Q4, Q5, R1, R3, R4 e E1 vivos na base (suíte inteira, `lint` 0, `typecheck` 0) e mortos na cabeça (Q2 e R4 em 4, Q4, Q5, R1 e R3 em 2, E1 em 1, só nos dois arquivos da lista). Q3 e M7 em 14 e R2 em 12 também na suíte inteira; R5 equivalente. Teste de remoção confere: cada entrada nova é necessária.
- **Ataque:** 23 reescritas próprias (14 na tabela, 9 na exportação). Zero burla: nenhuma vaza dado de item não lista com a suíte verde. 13 vivas na base morrem com a fixture; 2 já morriam; 5 são equivalentes para JSON. Três seguem vivas e passam suíte, `lint` e `typecheck`, sem vazamento: `items?.map?.(…)` e `'map' in items` na exportação lançam para `{ map: 'x' }`, e `items?.filter?.(…)[0]` na tabela lança para `{ filter: 'x' }` (TEST-RF43-01, low, linha B-98 proposta).
- **Gate local (raiz do worktree):** `lint` 0, `typecheck` 0, `npm test` 1966/1966 (`src/lib/**` 94.92/94.35/95.02; `src/app/api/**` 93.92/91.65/95.12; "Piso de cobertura: OK."), `check:migrations` PASS.
- **Achados:** TEST-RF43-01 (low), DOC-RF43-01 (low: "Outros formatos" e D5 dizem que nada sobra), INFO-RF43-01 e 02. Condição COND-RF43-01: CI do PR verde na cabeça mesclada.
- `[AUTO-DECISION]` Status não alterado (Ready for Review) → a missão proíbe marcar Done (motivo: instrução explícita); o orquestrador põe Done depois do merge.

### Gate Status

Gate: PASS → docs/qa/gates/REL-FIX-043-formatos-objeto-na-fixture-items-nao-lista.yml
