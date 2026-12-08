# REL-FIX-043 — Testes da leitura de `extracao_local.items`: a fixture ganha `items` parecido com lista e `items` com chave `find` (só testes)

**Status:** Draft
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
["items com chave find", { reviewed: true, items: { find: 'x' } }],
```

Os rótulos viram nomes de teste (`AC1/AC2 [<rótulo>]`, `AC4 [<rótulo>]`); evitar `'` repetido e manter únicos. Os dois consumidores iteram a lista e não precisam de edição. Os esperados continuam literais escritos à mão no teste (a guarda não é oráculo); o item do formato novo traz de propósito `unidade` diferente de `mg/dL`.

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

- Prova só o que a lista do gate pede: Q2, Q4, Q5 (tabela) e a variante E1 (exportação). Não prova toda reescrita possível da leitura (ex.: `Object.values(items).find(...)` não foi medida; ver "Não conferido").
- O formato "parecido com lista" prova vazamento de `unit` e dos campos de referência vazios, não de faixa clínica (ver D2).
- Não prova a página inteira (ficha do paciente): a queda da página por erro de renderização foi inferida na `LAB-FIX-012` (boundary `web/src/app/error.tsx`), a partir do componente; aqui a prova também é no nível da função e do componente.
- O AC4 (componente) **não** cai com Q4 e Q5 (o HTML ainda contém "Creatinina" e a data); só Q2 cai nele. Isso é esperado e não é lacuna: o vazamento de Q4 e Q5 é de `unit` e referência, que o AC1/AC2 e o AC6 pegam.

## Critérios de Aceitação

- **AC1.** `FORMATOS_NAO_LISTA` passa a ter 12 entradas: as 10 de hoje, sem alteração, e as duas novas (`items parecido com lista` com `items: { length: 1, 0: <item de creatinina> }` e `items com chave find` com `items: { find: 'x' }`), cada uma dentro de `extracao_local` com `reviewed: true`.
- **AC2.** O item de `items parecido com lista` tem `parametro: 'creatinina'`, `valor: 2.1`, `unidade` diferente de `mg/dL` (usar `'µmol/L'`), `ref_min: null` e `ref_max: null`.
- **AC3.** Com o código de `main` (`ea9bc4c`) intacto, os testes da tabela (AC1/AC2, AC4, AC6, AC8) e da exportação (AC5) passam com os dois formatos novos; a suíte inteira passa com 1917 testes (+4: AC1/AC2 e AC4 de cada formato) e "Piso de cobertura: OK.".
- **AC4.** As reescritas Q2, Q4 e Q5 aplicadas a `extractLocalEvidence` (texto exato na seção "Mutantes") passam hoje sem a fixture nova (verde, `lint` e `typecheck` 0) e **caem** com ela: Q2 em 4 testes, Q4 e Q5 em 2 cada. O `@dev` repete a medição no fonte real antes e depois e registra falhas/total.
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
| Q3 | T | `items?.find(…)` (só `?.` em `items`) | morta hoje (gate Q3: 10 falhas) | morta | continuar morta; com a fixture, também nos dois formatos de objeto |
| M7 | T | `(items ?? []).find` | morta hoje (gate M7) | morta | continuar morta |

Equivalentes declarados (não perseguir): T2 (`typeof items?.find === 'function'` em `T`) e E2 (`typeof items?.map === 'function'` em `R`): para JSON são equivalentes ao `Array.isArray` (0 falhas com e sem a fixture nova).

**Remover uma entrada nova da fixture deve fazer algum mutante reaparecer** (teste de "remoção"): sem `find`, Q2 volta a viver; sem `parecido com lista`, Q4, Q5 e E1 voltam a viver. O `@qa` confere removendo cada uma.

## Tarefas

- [ ] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, o gate da `LAB-FIX-012` (`:99-103`, `:199-214`) e os três arquivos de teste citados.
- [ ] Cópia `git archive HEAD` fora da árvore (`web/node_modules` por link); confirmar a base: 1913 testes e 120 arquivos, `lint` e `typecheck` 0.
- [ ] **Vermelho antes de escrever (AC4, AC5):** aplicar Q2, Q4, Q5 e E1 ao fonte real (cópia), com a fixture de hoje, e ver a suíte verde (as quatro vivas); guardar o resultado.
- [ ] Acrescentar as duas entradas (AC1, AC2) e ajustar os comentários de `laudo-items-nao-lista.ts`; ver a suíte verde sem mutante (1917/1917) (AC3).
- [ ] **Vermelho depois (AC4, AC5):** reaplicar Q2, Q4, Q5 e E1 com a fixture nova; ver cair nos testes da tabela acima; registrar falhas/total e o nome do teste.
- [ ] Teste de remoção: tirar cada entrada nova e confirmar que o mutante correspondente volta a viver; devolver a entrada.
- [ ] Conferir AC6 a AC9 (`git diff --stat` só tem a fixture; `rg` dos invisíveis; dados sintéticos).
- [ ] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` (procurar "Piso de cobertura: OK.").
- [ ] Marcar as caixas, preencher a File List e o Dev Agent Record (cada mutante com `falhou/total` e o teste que caiu).

## Riscos

| Risco | Probabilidade | Mitigação |
|---|---|---|
| Item do formato novo com a mesma unidade de `unidades` (`mg/dL`) esconde o vazamento de Q4 e Q5 no ramo com `unidades` | baixa | AC2 fixa `µmol/L`; o ramo sem `unidades` e a chave `referenceStatus` já distinguem, mas o AC1/AC2 deve manter os dois ramos |
| Rótulo repetido ou com aspas quebra o nome do teste | baixa | rótulos únicos e sem `'` interno (como os dez de hoje) |
| Alguém reordena a lista e algum teste dependa da posição | baixa | nenhum consumidor usa índice (medido: todos iteram); inserir depois de `items ausente` |
| Fixture mexida por outro agente em paralelo | baixa | arquivo pequeno; `@dev` rebasa antes de abrir PR |

## Fora de escopo

- Qualquer mudança em `web/src` (leitura da tabela, exportação, guarda).
- Divergências anteriores entre tabela e exportação em lista válida (`parametro` duplicado: primeiro x último; INFO-LF12-01 do gate, aceita; Q10 `findLast` viva).
- A coluna "Unidade" da tabela afirmar a unidade de outros exames para valor sem unidade (B-54, do dono).
- Teste de página inteira (E2E da ficha) e verificação em produção.
- Formatos além dos dois (tabela "Outros formatos" acima).
- Teste-guarda da própria fixture (ver D3).

## Não conferido (registro do `@sm`)

- **Reescritas além de Q2, Q4 e Q5.** Não medidas: `Object.values(items).find(...)`, `Array.from(items, fn)`, `[...items]`, `for...in`. Podem ser tão plausíveis quanto as três do gate; a fixture nova mata as que leem o elemento `0` de um objeto com `length` ou chamam `.find` direto, mas não foi medido para cada uma.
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

## Decisões abertas para o `@po`

- **D1 (formatos).** Entram só os dois do gate (recomendado). Alternativa: acrescentar `{ length: 1 }`, sem ganho medido.
- **D2 (item com `observation`).** O item do formato "parecido com lista" tem `ref_min` e `ref_max` nulos e sem `observation` (como sugere o gate). Recomendo manter assim (menor mudança). Alternativa: dar ao item um `observation` com faixa para provar também que `referenceMin`, `referenceMax` e `referenceSource` não vazam; custo: o item deixa de ser o do gate e fica mais longo. Qual?
- **D3 (teste-guarda da fixture).** Um teste que afirme que cada entrada de `FORMATOS_NAO_LISTA` realmente não tem `items` em lista e que as duas novas continuam presentes (evita que alguém "limpe" a fixture e os mutantes revivam sem aviso). Recomendo **não** (o teste de remoção do `@qa` e os mutantes AC4 já protegem; inflaria o escopo). Se sim, a estimativa vai para 0,15 d.
- **D4 (E1).** Manter o AC5 (a exportação contra E1) como critério, já que a fixture o mata de graça (recomendado), ou tirar do escopo.
- **D5 (linha nova no plano).** Nenhuma linha nova é necessária (nenhum achado fora de escopo precisa de dono). Se o `@po` quiser acompanhar "outras reescritas não medidas" (ver "Não conferido"), seria a **B-98**; não proposta.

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
