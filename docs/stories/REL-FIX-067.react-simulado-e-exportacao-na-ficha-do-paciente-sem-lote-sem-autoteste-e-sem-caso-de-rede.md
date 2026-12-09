# REL-FIX-067: React simulado dos testes de componente sem lote e sem autoteste, e `ExportDownloadLinks` sem caso de queda de conexão nem de segunda tentativa

**Status:** Draft (2026-12-09; escrita pelo `@sm`, aguardando validação do `@po`)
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

1. **AC1 (stub com lote):** `web/tests/unit/support/componente/stubs/react.mjs` passa a agrupar renders: vários `setState` no mesmo instante geram um render só, numa microtarefa, e a microtarefa não renderiza instância desmontada. O primeiro render e `renderizarDeNovo()` seguem síncronos. Os comentários do cabeçalho do arquivo são atualizados (hoje dizem "novo render síncrono").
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

## Tarefas

- [ ] 1. `stubs/react.mjs`: render agrupado por microtarefa e comentários do cabeçalho (AC1).
- [ ] 2. Autoteste do stub (AC2).
- [ ] 3. `Chamada.rejeitar` e casos `(h)`, `(i)`, `(j)` (AC3).
- [ ] 4. Refazer os mutantes da tabela, um por vez, e registrar no Dev Agent Record (AC4).
- [ ] 5. `lint`, `typecheck`, `test`; conferir `git diff` contra AC5.

## Riscos e notas

1. O stub é usado por dois arquivos de teste. O segundo (`use-accessible-dialog-foco-inicial.test.ts`) não usa `setState` e passou sem edição no protótipo; o `@dev` confirma na suíte inteira.
2. `typecheck` cobre `tests/` (`tsconfig.json` inclui `**/*.ts`). O cast do módulo `.mjs` no autoteste imita `componente.ts`; **não rodei `tsc` sobre o protótipo**. Se o `@dev` achar tipagem melhor, vale o que passar no `typecheck`.
3. Os textos exatos dos casos `(h)` a `(j)` e os nomes dos testes ficam com o `@dev`, desde que os mutantes da tabela caiam.
4. Não executado: `npm test` completo, `lint` e `typecheck` sobre o protótipo, CodeRabbit (CLI roda só no WSL do dono).

## Texto proposto para o plano

Nenhuma mudança agora. Quando a story for implementada e passar no gate, o `@qa` propõe a linha B-90 como "Implementada ... aguardando CI do PR e merge".

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/support/componente/stubs/react.mjs` | render agrupado por microtarefa, cabeçalho |
| `web/tests/unit/support-componente-react-simulado.test.ts` | novo: autoteste do stub |
| `web/tests/unit/lab-export-download-links-comportamento.test.ts` | `Chamada.rejeitar` e casos `(h)`, `(i)`, `(j)` |
| `docs/stories/REL-FIX-067.react-simulado-e-exportacao-na-ficha-do-paciente-sem-lote-sem-autoteste-e-sem-caso-de-rede.md` | esta story |

## Change Log

| Data | Mudança | Autor |
|---|---|---|
| 2026-12-09 | Story criada em Draft a partir do B-90 e do gate da `LAB-FIX-016` | `@sm` |

## Checklist do `@sm` (story-draft-checklist)

| Item | Resultado |
|---|---|
| Objetivo e contexto claros | OK |
| Passos técnicos com arquivos e linhas medidos hoje | OK |
| ACs testáveis e com mutantes medidos | OK |
| Escopo limitado ao da linha B-90 | OK |
| Riscos e o que não foi executado declarados | OK |
| Dependências e sem PII | OK |

## QA Results

(a preencher pelo `@qa`)
