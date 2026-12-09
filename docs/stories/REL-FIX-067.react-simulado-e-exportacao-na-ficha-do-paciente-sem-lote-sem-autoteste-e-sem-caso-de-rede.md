# REL-FIX-067: React simulado dos testes de componente sem lote e sem autoteste, e `ExportDownloadLinks` sem caso de queda de conexão nem de segunda tentativa

**Status:** Done (2026-12-09; mesclada pelo PR #133, merge `62dffd3`; gate do `@qa` PASS; CI do PR: run `48364047057` (`pull_request`, cabeça `150d24b`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2256 testes, `src/lib/**` 95.06%, 94.40% e 94.87% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 221 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC) · **Data:** 2026-12-09
**Origem:** item **B-90** de `docs/plano-conclusao-2026-12.md:145` (achados `TEST-LF16-03` e `TEST-LF16-04`, severidade low, do gate da iteração 2 do `@qa` da `LAB-FIX-016`, `docs/qa/gates/LAB-FIX-016-exportacao-da-ficha-do-paciente-baixa-por-fetch-com-aviso-na-propria-ficha.yml`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** **0,1 d** (a da linha; palpite, não medido).
**Dependência:** B-41 (`LAB-FIX-016`, Done). Nenhuma outra.
**Base da medição:** `main` em `b80bd70`, worktree `wt/b90`, Node do ambiente. Medi com cópia fora da árvore (`git archive HEAD`, `node_modules` por link, apagada depois). `npm test` completo **não** foi rodado por mim; rodei só os quatro arquivos citados.
**Sem banco, sem migration, sem E2E, sem mudança em `web/src`.** Nenhum defeito existe hoje: o componente está correto; o que falta é prova que pegue uma regressão.

## Problema

### Em linguagem simples

Os testes do botão "Baixar CSV / Baixar Excel" da ficha do paciente rodam o componente real dentro de um "React de mentira" (`web/tests/unit/support/componente/stubs/react.mjs`). Esse React de mentira difere do real num ponto que importa: refaz a tela na hora de cada mudança de estado, e o real junta as mudanças do mesmo instante num refazer só. Por isso um erro de digitação no componente que só quebra no React real (a lista do efeito de limpeza trocada de `[]` para `[busy]`) passa em tudo. No React real esse erro cancela todo download e deixa os dois links travados em "Preparando o arquivo." para sempre. Além disso, o React de mentira não tem teste próprio: um defeito nele enfraquece os outros testes sem ninguém ver. E faltam dois casos do componente: a queda de conexão (o aviso de rede) e o segundo clique depois de um download terminado.

### No código (árvore `b80bd70`)

1. `web/tests/unit/support/componente/stubs/react.mjs`: o setter do `useState` chama `instancia.renderizar()` de forma síncrona (dentro do `setState`). Não há lote. Não há teste que importe esse arquivo diretamente (`grep` em `web/tests`: só `lab-export-download-links-comportamento.test.ts` e `use-accessible-dialog-foco-inicial.test.ts` usam o suporte, por `support/componente/componente.ts`).
2. `web/src/components/lab/ExportDownloadLinks.tsx:33-35`: `useEffect(() => () => { controllerRef.current?.abort() }, [])`, a limpeza que aborta o download no desmonte.
3. `web/src/components/lab/ExportDownloadLinks.tsx:50-52`: `if (result.kind !== 'aborted') setNotice({ text: EXPORT_MESSAGES[result.kind], warning: true })`. O `kind` `network` nasce em `web/src/lib/lab/export-download.ts:141` (`fetch` rejeita) e `:150` (`blob()` rejeita).
4. `web/tests/unit/lab-export-download-links-comportamento.test.ts` (400 linhas, casos de `(a)` a `(g)`): o `fetch` falso só **resolve** (`Chamada` tem `resolver`, sem `rejeitar`); nenhum caso faz dois downloads seguidos.

## Medido hoje: mutantes vivos na suíte atual

Cada mutante aplicado sozinho na cópia, os quatro arquivos rodados (`lab-export-download-links-comportamento`, `use-accessible-dialog-foco-inicial`, `lab-export-download-links`, e o autoteste novo quando existe), desfeito antes do próximo.

| # | Mutação | Hoje (27 testes nos 3 arquivos existentes) |
|---|---|---|
| N02 | `ExportDownloadLinks.tsx`: lista do efeito `[]` vira `[busy]` | **vivo** (27 passam, 0 falham) |
| S06 | `react.mjs`: `hook.limpeza = efeito()` sem rodar a limpeza anterior antes | **vivo** (27 passam, 0 falham) |
| S06+Q23 | S06 mais efeito sem lista (`})` no lugar de `}, [])`) | **vivo** (27 passam, 0 falham) |
| N07 | componente: `network` não mostra aviso (`result.kind !== 'aborted' && result.kind !== 'network'`) | **vivo** (27 passam, 0 falham) |
| Q23 | efeito sem lista de dependências | morto (6 falham), só por causa do caso `(f)` |

## Desenho (decidido pelo `@sm`; o `@po` pode alterar)

Protótipo medido na cópia, fora da árvore; não aplicado na árvore.

**Stub com lote.** `setState` com valor novo atualiza o valor na hora e agenda **um** render por `queueMicrotask` (flag `renderAgendado`); a microtarefa não renderiza se a instância foi desmontada; `renderizarDeNovo()` e o primeiro render continuam síncronos e limpam o agendamento. Nada além do stub muda para isso. Com o stub novo, os três arquivos existentes seguem verdes (27 de 27), inclusive `use-accessible-dialog-foco-inicial.test.ts` (o hook dele não chama `setState`).

**Autoteste do stub** (arquivo novo, `web/tests/unit/support-componente-react-simulado.test.ts`, 5 casos): (1) efeito com lista roda de novo só quando a lista muda, com a limpeza anterior antes do efeito novo e a limpeza final no desmonte; (2) efeito sem lista roda a cada render, lista vazia roda uma vez; (3) dois `setState` no mesmo instante fazem **um** render, só depois da microtarefa, e valor igual não renderiza; (4) `setState` depois do desmonte não renderiza e é contado, e render já agendado antes do desmonte é descartado; (5) `useRef` é o mesmo objeto entre renders e hook trocado de lugar falha alto. O arquivo importa `stubs/react.mjs` pelo mesmo cast (`as unknown as`) que `componente.ts` usa para o módulo sem tipos.

**Três casos no teste de comportamento:** `Chamada` ganha `rejeitar`. (h) `fetch` que rejeita: texto `Não foi possível falar com o sistema. Verifique a conexão e tente de novo.` (literal, de `EXPORT_MESSAGES.network`), classe de aviso, links liberados, sem a sentinela na árvore. (i) segundo clique, no **outro** formato, depois de um sucesso: novo `fetch` com a URL do outro formato, sinal não abortado, progresso na tela e links travados de novo, depois novo sucesso com nome do arquivo e links liberados. (j) segundo clique depois de uma falha (503): novo `fetch` com a URL do formato clicado, progresso, links travados.

## Critérios de Aceitação

1. **AC1 (stub com lote):** `web/tests/unit/support/componente/stubs/react.mjs` passa a agrupar renders: vários `setState` no mesmo instante geram um render só, numa microtarefa, e a microtarefa não renderiza instância desmontada. O primeiro render e `renderizarDeNovo()` seguem síncronos. A microtarefa confere a flag de agendamento antes de renderizar (é o que torna a guarda `if (instancia.renderAgendado) return` redundante; ver Decisões do `@po`, D3). Os comentários do cabeçalho do arquivo são atualizados (hoje dizem "novo render síncrono") e dizem que o render do `setState` só acontece depois de uma microtarefa, de modo que um teste que lê a árvore depois de um `setState` precisa esperar (`await`). O comentário de `support/componente/componente.ts` que descreve o stub ("novo render a cada `setState`") pode ser ajustado no mesmo sentido; só comentário, nada de código nesse arquivo.
2. **AC2 (autoteste do stub):** arquivo novo em `web/tests/unit/` com os 5 casos acima (ou mais), esperados escritos à mão, comparação por igualdade; só `node:*` e o stub.
3. **AC3 (casos do componente):** os casos (h), (i) e (j) acima no teste de comportamento existente, com os dublês e textos já usados no arquivo (literais escritos à mão), globais restaurados ao fim de cada caso.
4. **AC4 (mutantes mortos):** cada mutante da tabela seguinte cai por pelo menos o teste indicado, medido no protótipo. Cada um aplicado sozinho e desfeito antes do próximo, `git status --short` conferido.
5. **AC5 (nada afrouxado, nada fora de escopo):** nenhum teste existente é apagado, enfraquecido ou tem esperado trocado; o caso `(f)` fica. `git diff` não toca `web/src`, `web/tests/unit/support/characterization/`, `web/tests/unit/support/render/`, `web/tests/coverage-floor.json`, `web/package.json`, `supabase/`, `.github/`, `.aiox-core/`, `docs/plano-conclusao-2026-12.md` nem `docs/STATUS.md`.
6. **AC6 (cabeça verde):** com o stub novo e o código atual, os quatro arquivos passam; o `@dev` registra a contagem (no protótipo: 35 de 35).
7. **AC7 (gate de saída):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, "Piso de cobertura: OK." (o arquivo novo cai em `tests/unit/**/*.test.ts` e roda sozinho; o runner recusa seleção divergente). Contagem esperada: base mais 8 testes (5 do autoteste e 3 do componente).
8. **AC8 (sem PII):** só dados sintéticos; sem log novo.

## Mutantes que `@dev` e `@qa` devem matar

Resultados do protótipo (stub com lote, autoteste e casos `(h)`, `(i)`, `(j)`), nos quatro arquivos.

| # | Mutação | Hoje | Com o protótipo | Cai por |
|---|---|---|---|---|
| N02 | `ExportDownloadLinks.tsx`: lista do efeito `[]` vira `[busy]` | vivo | **morto** (12 falham) | `(a)` a `(g)`, `(h)`, `(i)`, `(j)` |
| N07 | componente: `network` sem aviso | vivo | **morto** (1 falha) | `(h)` |
| S06 | `react.mjs`: sem a limpeza anterior antes de reexecutar o efeito | vivo | **morto** (1 falha) | autoteste caso 1 |
| S06+Q23 | S06 mais efeito sem lista | vivo | **morto** (1 falha) | autoteste caso 1 (o componente sozinho não pega: sem a limpeza, o controlador antigo nunca é abortado) |
| Q23 | efeito sem lista | morto só pelo `(f)` | **morto** (12 falham), e **segue morto sem o caso `(f)`** (11 falham, medido removendo o `(f)` da cópia) | `(a)`, `(c)`, `(d)`, `(e)`, `(g)`, `(h)`, `(i)`, `(j)` |
| N03 | componente: lista `[notice]` | morto | **morto** (12 falham) | os mesmos |
| N04a | componente: `busyRef.current = false` removido do `finally` | só pelo guardrail de fonte (AC11 da `LAB-FIX-016`) | **morto também por comportamento** (2 falham) | `(i)`, `(j)` |
| S01 | stub: efeito ignora a lista | morto | morto (14 falham) | autoteste casos 1 e 2 e vários do componente |
| S02 | stub: desmonte sem rodar as limpezas | morto | morto (3 falham) | `(g)`, autoteste caso 1, `use-accessible-dialog` `(e)` |
| S03 | stub: `useRef` novo a cada render | morto | morto (2 falham) | `(b)`, autoteste caso 5 |
| S04 | stub: `setState` sem render | morto | morto (14 falham) | vários, autoteste caso 3 |
| S05 | stub: `setState` depois do desmonte renderiza sem contar | vivo (mascarado, INFO-LF16-03) | **morto** (1 falha) | autoteste caso 4 |
| S08 | stub: efeitos nunca rodam | morto | morto (10 falham) | vários |
| L1 | stub novo: `setState` volta a renderizar na hora (`instancia.renderizar()` no lugar do agendamento) | n/a | **morto** (2 falham) | autoteste casos 3 e 4 |
| L2 | stub novo: microtarefa renderiza instância desmontada | n/a | **morto** (1 falha) | autoteste caso 4 |

Vivos no protótipo, **não exigidos**: (1) componente sem `controllerRef.current = null` no `finally` (aborta, no desmonte, um controlador de download já terminado: sem efeito visível; não declaro equivalente, o `@qa` decide); (2) stub novo sem a guarda `if (instancia.renderAgendado) return` do agendamento: a microtarefa já descarta o segundo render pela flag, então a guarda é redundante (o `@dev` pode omiti-la).

Mutantes S07 (`trocarGlobais`) e N13 do gate original não pertencem a este item.

## Decisões do `@po` (2026-12-09)

**D1. Mudar o stub compartilhado cabe no escopo "só teste".** A linha B-90 do plano pede literalmente "renders agrupados por microtarefa no stub" e a aceitação pede "a cabeça segue verde com o stub novo". O arquivo fica em `web/tests/unit/support/`, nada de `web/src` muda. O stub de `support/characterization/stubs/react.mjs` é outro arquivo, não é tocado (AC5).

**D2. Risco para os outros consumidores: coberto, com medição do `@po`.** Consumidores do stub: só `componente.ts`, importado por `lab-export-download-links-comportamento.test.ts` e `use-accessible-dialog-foco-inicial.test.ts` (conferido por `grep` em `web/tests`, `web/src` e `web/scripts`). `useAccessibleDialog.ts` usa só `useRef` e `useEffect`, sem `useState`. Medido numa cópia da árvore `07bad37` (`git archive`, apagada depois) com um stub com lote escrito pelo `@po` conforme o Desenho: os três arquivos 27 de 27; a suíte inteira por `node --test 'tests/unit/**/*.test.ts'` (sem o runner, sem cobertura) 2245 de 2245. O AC7 (`npm test` inteiro pelo runner) segue obrigatório para o `@dev`. O texto do cabeçalho pedido no AC1 cobre o risco futuro (teste novo que lê a árvore logo depois de um `setState` sem esperar).

**D3. Mutantes vivos no protótipo.**
- **Componente sem `controllerRef.current = null` no `finally`: declarado equivalente em comportamento, não exigido.** O `finally` só roda depois de `runExportDownload` resolver, isto é, com o `fetch` e a leitura do corpo já terminados (ou falhos); o que o mutante muda é o desmonte chamar `abort()` num controlador sem ninguém escutando: nenhuma mensagem, nenhum `setState` (o `finally` já passou), nenhuma requisição. Um segundo clique sobrescreve o ref antes de qualquer uso. Só um teste que inspecione o `signal` guardado pelo `fetch` falso depois do desmonte o mataria, e isso fixaria um detalhe interno, não comportamento. Medido pelo `@po`: vivo com o stub com lote nos três arquivos (27 de 27). O `@qa` não deve tratá-lo como lacuna.
- **Stub sem a guarda `if (instancia.renderAgendado) return`: declarado equivalente, não exigido, com a condição do AC1.** Sem a guarda, cada `setState` agenda uma microtarefa, mas a primeira renderiza e zera a flag e as seguintes saem sem renderizar porque a microtarefa confere a flag; número e ordem dos renders não mudam. Medido pelo `@po`: vivo nos três arquivos (27 de 27). O `@dev` pode manter ou omitir a guarda; se a microtarefa não conferir a flag, a guarda deixa de ser redundante e o L1/caso 3 do autoteste precisa pegá-la.

**D4. Conferência por amostragem das medições do `@sm` (executada pelo `@po`, cópia da árvore `07bad37`, um mutante por vez, restaurado antes do próximo).** Três arquivos existentes sem mudança: 27 de 27. Coluna "Hoje": N02 vivo (27/27), N07 vivo (27/27), S06 vivo (27/27), S06+Q23 vivo (27/27), Q23 morto (6 falham): **todas iguais às do `@sm`**. Com o stub com lote e sem os testes novos: N02 morto (9 falham), Q23 morto (9 falham), N04a vivo (27/27, coerente com "cai por `(i)`, `(j)`"). Não refeito pelo `@po`: autoteste, casos `(h)` a `(j)` e as contagens da coluna "Com o protótipo" que dependem deles (12, 1, 14 etc.); `lint`, `typecheck` e `npm test` pelo runner.

**D5. Nada mais muda.** ACs, mutantes exigidos, File List e estimativa do `@sm` ficam. Acrescentada a seção "Dev Agent Record" para o `@dev` registrar os mutantes (Tarefa 4).

## Tarefas

- [x] 1. `stubs/react.mjs`: render agrupado por microtarefa e comentários do cabeçalho (AC1).
- [x] 2. Autoteste do stub (AC2).
- [x] 3. `Chamada.rejeitar` e casos `(h)`, `(i)`, `(j)` (AC3).
- [x] 4. Refazer os mutantes da tabela, um por vez, e registrar no Dev Agent Record (AC4).
- [x] 5. `lint`, `typecheck`, `test`; conferir `git diff` contra AC5.

## Riscos e notas

1. O stub é usado por dois arquivos de teste. O segundo (`use-accessible-dialog-foco-inicial.test.ts`) não usa `setState` e passou sem edição no protótipo; o `@dev` confirma na suíte inteira.
2. `typecheck` cobre `tests/` (`tsconfig.json` inclui `**/*.ts`). O cast do módulo `.mjs` no autoteste imita `componente.ts`; **não rodei `tsc` sobre o protótipo**. Se o `@dev` achar tipagem melhor, vale o que passar no `typecheck`.
3. Os textos exatos dos casos `(h)` a `(j)` e os nomes dos testes ficam com o `@dev`, desde que os mutantes da tabela caiam.
4. Não executado: `npm test` completo, `lint` e `typecheck` sobre o protótipo, CodeRabbit (CLI roda só no WSL do dono).

## Texto proposto para o plano

Nenhuma mudança agora. Quando a story for implementada e passar no gate, o `@qa` propõe a linha B-90 como "Implementada ... aguardando CI do PR e merge".

## File List

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/support/componente/stubs/react.mjs` | render agrupado por microtarefa, cabeçalho |
| `web/tests/unit/support-componente-react-simulado.test.ts` | novo: autoteste do stub |
| `web/tests/unit/lab-export-download-links-comportamento.test.ts` | `Chamada.rejeitar` e casos `(h)`, `(i)`, `(j)` |
| `web/tests/unit/support/componente/componente.ts` | só o comentário que descreve o stub (AC1, D2) |
| `docs/stories/REL-FIX-067.react-simulado-e-exportacao-na-ficha-do-paciente-sem-lote-sem-autoteste-e-sem-caso-de-rede.md` | esta story |

## Change Log

| Data | Mudança | Autor |
|---|---|---|
| 2026-12-09 | Story criada em Draft a partir do B-90 e do gate da `LAB-FIX-016` | `@sm` |
| 2026-12-09 | Validada GO (9/10), Status: Draft → Ready; Decisões do `@po` D1 a D5, AC1 com condição da flag e texto do cabeçalho, seção Dev Agent Record | `@po` |
| 2026-12-09 | Implementada em TDD (commit `ad75b8a`): stub com lote, autoteste do stub, casos `(h)`, `(i)`, `(j)`; mutantes conferidos; Status: Ready → Ready for Review | `@dev` |
| 2026-12-09 | orquestrador (`@devops`) | PR #133 mesclado (`62dffd3`); CI do PR: run `48364047057` (`pull_request`, cabeça `150d24b`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2256 testes, `src/lib/**` 95.06%, 94.40% e 94.87% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 221 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48365985068` (`push`, `62dffd3`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2256 testes, "Piso de cobertura: OK."; Vercel: deployment de Production `8417888511` success (17:48 UTC) no commit. Plano atualizado (B-90 concluída); Status: Ready for Review → Done |

## Checklist do `@sm` (story-draft-checklist)

| Item | Resultado |
|---|---|
| Objetivo e contexto claros | OK |
| Passos técnicos com arquivos e linhas medidos hoje | OK |
| ACs testáveis e com mutantes medidos | OK |
| Escopo limitado ao da linha B-90 | OK |
| Riscos e o que não foi executado declarados | OK |
| Dependências e sem PII | OK |

## Dev Agent Record

**Agente:** `@dev` (Dex) · **Data:** 2026-12-09 · **Worktree:** `wt/b90`, branch `local/b90`, base `dbe5f9d`.

**TDD.** Testes escritos antes do stub novo. Com o stub antigo (render síncrono), nos quatro arquivos: 35 testes, 33 passam, 2 falham (autoteste casos 3 e 4, que exigem o lote). Com o stub novo: 35 de 35 (AC6).

**Implementação.**
- `stubs/react.mjs`: `setState` com valor novo atualiza o valor e chama `agendarRender(instancia)`: flag `renderAgendado` mais `queueMicrotask`; a microtarefa sai sem renderizar se a flag já foi limpa ou se a instância foi desmontada (`if (!instancia.renderAgendado || !instancia.montado) return`). `renderizar()` limpa a flag no início, então o primeiro render e `renderizarDeNovo()` seguem síncronos e absorvem um render agendado. Mantive a guarda `if (instancia.renderAgendado) return` (redundante, D3). Cabeçalho reescrito conforme o AC1 (render do `setState` só depois de uma microtarefa; quem lê a árvore precisa de `await`).
- `componente.ts`: só o comentário do cabeçalho.
- Autoteste novo `support-componente-react-simulado.test.ts`, 5 casos, importa o stub pelo mesmo cast `as unknown as` de `componente.ts`; `typecheck` e `lint` verdes com ele.
- `lab-export-download-links-comportamento.test.ts`: `Chamada.rejeitar`, `TEXTO.network` (literal à mão), casos `(h)`, `(i)` (CSV depois XLSX) e `(j)` (503 e de novo CSV). Nenhum caso existente alterado; `(f)` fica.

**Mutantes (AC4).** Cópia da árvore de trabalho fora do worktree (sem `node_modules`, com link), um mutante por vez, aplicado por substituição exata (conferida ocorrência única), arquivos restaurados antes do próximo, base 35/35 antes e depois; cópia apagada ao fim. Quatro arquivos: autoteste, `lab-export-download-links-comportamento`, `use-accessible-dialog-foco-inicial`, `lab-export-download-links`.

| # | Resultado | Falham |
|---|---|---|
| N02 | morto (12) | `(a)` x2, `(c)` x2, `(d)` x2, `(e)`, `(f)`, `(g)`, `(h)`, `(i)`, `(j)` |
| N07 | morto (1) | `(h)` |
| S06 | morto (2) | autoteste 1 e 2 (o protótipo dava 1; o caso 2 também confere a limpeza antes do efeito sem lista) |
| S06+Q23 | morto (2) | autoteste 1 e 2 |
| Q23 | morto (12); sem o `(f)` (`--test-skip-pattern`): morto (11) | os mesmos do N02 |
| N03 | morto (12) | os mesmos do N02 |
| N04a | morto (2) | `(i)`, `(j)` |
| S01 | morto (14) | os 12 do N02 e autoteste 1 e 2 |
| S02 | morto (3) | `(g)`, autoteste 1, `use-accessible-dialog` `(e)` |
| S03 | morto (2) | `(b)`, autoteste 5 |
| S04 | morto (14) | `(a)` x2, `(b)`, `(c)` x2, `(d)` x2, `(e)`, `(f)`, `(h)`, `(i)`, `(j)`, autoteste 1 e 3 |
| S05 (`renderizar()` no lugar da contagem) | morto (1) | autoteste 4 |
| S08 | morto (10) | `(g)`, autoteste 1 e 2, `use-accessible-dialog` (7 casos) |
| L1 | morto (2) | autoteste 3 e 4 |
| L2 | morto (1) | autoteste 4 |
| D3: sem a guarda `if (instancia.renderAgendado) return` | vivo (35/35), equivalente pela D3 | — |
| D3: sem `controllerRef.current = null` no `finally` | vivo (35/35), equivalente pela D3 | — |

**Gate de saída (AC7), da raiz do worktree:** `npm run lint` verde; `npm run typecheck` verde; `npm test` verde, **2253 testes, 2253 passam, 0 falham** (base 2245 + 8), "Piso de cobertura: OK.".

**Escopo (AC5).** `git diff --stat` do commit de teste: só `web/tests/unit/lab-export-download-links-comportamento.test.ts`, `web/tests/unit/support/componente/componente.ts`, `web/tests/unit/support/componente/stubs/react.mjs` e o arquivo novo do autoteste. Nada em `web/src`, `support/characterization/`, `support/render/`, `coverage-floor.json`, `package.json`, `supabase/`, `.github/`, `.aiox-core/`, plano ou STATUS.

**Sem PII (AC8).** Só dados sintéticos (o UUID e o nome de arquivo sintéticos que o arquivo já usava); sem log novo.

**Não executado:** CodeRabbit (CLI só no WSL do dono); E2E (fora do escopo da story).

**Decisões autônomas:** `[AUTO-DECISION]` manter a guarda redundante do agendamento → mantida (reason: D3 permite; deixa o agendamento legível e não muda comportamento). `[AUTO-DECISION]` formato do segundo clique em `(j)` → mesmo formato (CSV), enquanto `(i)` usa o outro (reason: cobrir as duas variações sem caso extra).

## QA Results

**Revisor:** Quinn (`@qa`) · **Data:** 2026-12-09 · **Gate:** `docs/qa/gates/REL-FIX-067-react-simulado-e-exportacao-na-ficha-do-paciente-sem-lote-sem-autoteste-e-sem-caso-de-rede.yml` · **Veredito: PASS**

- **Escopo:** `git diff origin/main...HEAD` (merge-base `b80bd70`) toca só o stub, o comentário de `componente.ts`, o teste de comportamento (`rejeitar` e casos `(h)`, `(i)`, `(j)` no fim), o autoteste novo e esta story. Nada em `web/src` nem nos protegidos do AC5. Casos `(a)` a `(g)` sem diff; `use-accessible-dialog-foco-inicial.test.ts` sem diff e verde.
- **Gate local refeito:** `npm run lint` 0, `npm run typecheck` 0, `npm test` 2253 de 2253, "Piso de cobertura: OK.". Base `b80bd70` medida em cópia: 2245 (+8).
- **Mutantes da story refeitos em cópia** (quatro arquivos, um por vez): N02 (12), N07 (1), S06 (2), S06+Q23 (2), Q23 (12; sem o `(f)`: 11), N03 (12), N04a (2), S05 (1), L1 (2), L2 (1): todos mortos, contagens iguais às do `@dev`. S01 a S04 e S08 não refeitos.
- **D3:** os dois vivos seguem vivos; concordo com a equivalência (o `finally` só roda depois do download, e `export-download.ts` não escuta `abort`; sem a guarda, a conferência da flag na microtarefa descarta o render extra, e sem os dois o autoteste 3 cai).
- **Mutantes próprios:** 12, 10 mortos. Vivos, low, não bloqueantes: **TEST-RF67-01** (a microtarefa sem conferir a flag, afirmada no AC1 e no cabeçalho do stub, passa: render a mais com `setState` e `renderizarDeNovo()` no mesmo instante) e **TEST-RF67-02** (desmonte que roda só a primeira limpeza passa; defeito possível anterior a esta story). Cada um cai com um caso curto, provado por sonda na cópia. Proposta de linha nova (ou dentro da B-93) no gate.
- **Não executado:** CodeRabbit (WSL do dono), E2E (fora do escopo), `check:migrations` (sem `supabase/` no diff).
- **Status:** mantido em Ready for Review; o orquestrador marca Done depois do merge (COND-RF67-01: CI do PR verde).
