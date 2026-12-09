# REL-FIX-064: Demonstração da página inicial: o cartão "Estadiamento IRIS" mostra "Cão" no campo "Espécie"

**Status:** Done (2026-12-09; mesclada pelo PR #132, merge `5d6cf7c`; gate do `@qa` PASS; CI do PR: run `48358664968` (`pull_request`, cabeça `880fe42`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2248 testes, `src/lib/**` 95.06%, 94.40% e 94.87% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 221 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** correção de texto (SDC) · **Data:** 2026-12-09
**Origem:** item **B-115** (novo; ainda sem linha no plano).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** **0,05 d**
**Dependência:** `—`. Árvore do levantamento: `main` em `4de1224`, worktree `wt-b115`, branch `local/b115`.
**Sem banco, sem migration, sem rota, sem E2E.** Troca um literal em `web/src/components/marketing/ProductDemo.tsx` e acrescenta um teste de unidade.

## Problema

Na demonstração da página inicial, o cartão "Estadiamento IRIS" (`SceneIRIS`) lista quatro campos. O de "Espécie" mostra **"Canino"** (`ProductDemo.tsx:200`: `{ label: 'Espécie', value: 'Canino' }`). O produto fala "Cão" e "Gato" (`REL-FIX-054`, B-110, na planilha pública e no `/lab`); a demonstração da home ficou de fora.

É o único "Canino" de texto visível em `web/src/components/marketing/` (conferido por `grep` em `marketing/` e `marketing/home/`; não há "Felino" nem "Gato" ali). Os demais "Canino" de `web/src` são o valor gravado do Lab Free e uma citação bibliográfica, fora de escopo.

## Decisão do dono (escrita, prevalece)

Em **2026-12-08** o dono confirmou "Cão" na demonstração da página inicial. Em **2026-12-09** pediu que esse tipo de ajuste seja o mais prático e objetivo possível: **canino = Cão, felino = Gato**. Esta story não reabre o texto e não acrescenta nada além da troca.

## Critérios de Aceitação

- [x] **AC1.** No cartão "Estadiamento IRIS" da demonstração da página inicial, o campo "Espécie" mostra **"Cão"**.
- [x] **AC2.** A palavra "Canino" deixa de aparecer no cartão (e, por consequência, em `ProductDemo.tsx`).
- [x] **AC3.** Os outros três campos do cartão (Creatinina `2.8 mg/dL`, SDMA `25 µg/dL`, UPC `0,3`) e as demais cenas ficam como estão.
- [x] **AC4.** `lint`, `typecheck` e `test` verdes.

## Tarefas (TDD)

- [x] **T1 (vermelho).** Criar `web/tests/unit/demo-home-especie-cao.test.ts`. O teste lê o texto de `ProductDemo.tsx` (leitura de arquivo, sem importar `src/`; a função `SceneIRIS` não é exportada e a demonstração só chega nela por temporizador, por isso não há renderização). Recorta o corpo de `SceneIRIS` (de `function SceneIRIS(` até `function SceneLaudo(`) e afirma: (a) existe exatamente uma ocorrência de `label: 'Espécie', value: 'Cão'`; (b) `Canino` não aparece no recorte nem no arquivo inteiro; (c) o recorte foi achado (autoteste: não vazio e contém `Estadiamento IRIS`). Acento só por escape (`ã`, `é`), como em `lab-free-rotulo-especie.test.ts`. Rodar: falha em (a) e (b).
- [x] **T2 (verde).** Trocar `'Canino'` por `'Cão'` em `ProductDemo.tsx:200`. Rodar o teste novo e `npm test`: verde.
- [x] **T3.** Mutantes abaixo; `lint`, `typecheck` e `test` da raiz verdes. Marcar checkboxes e preencher a File List.

## Testes existentes afetados

Nenhum quebra, conferido por `grep` em `web/tests/`:

- `web/tests/unit/guardrails/ui-e-textos.test.ts:83,93-95,224,232` lê `ProductDemo.tsx`, mas só confere `clearInterval`, `performance.now()`, `playing && canAnimate`, o aviso "Demonstração ilustrativa com dados fictícios" e a importação de `framer-motion`. Nenhuma linha fixa "Canino": segue verde sem edição.
- `web/tests/unit/guardrails/especie-paciente.test.ts:991-994` (AC3 da `REL-FIX-054`) proíbe "Canino"/"Felino" só em `src/app/lab/`, `src/components/lab/` e no módulo de espécie; não alcança `marketing/`.
- E2E (`web/tests/e2e/`): nenhum teste abre a demonstração da home nem procura "Canino" nela (os "Canino"/"canino" achados são do Lab Free e do `/lab`; "Estadiamento IRIS" nos E2E é link e título da ferramenta `/ferramentas`, não o cartão da demonstração).

## Mutantes (3)

| # | Mutação | Quem mata |
|---|---|---|
| M1 | Voltar `'Cão'` para `'Canino'` | (a) e (b) |
| M2 | `'Cão'` vira `'Gato'` ou `'Cao'` (sem til) | (a) |
| M3 | `'Cão'` acrescentado em outra cena e o cartão da IRIS continua `'Canino'` (ou o literal some do recorte) | (a) e (b), por causa do recorte de `SceneIRIS` |

## Fora de escopo

- A planilha pública (`lab-free`): já resolvida pela `REL-FIX-054`.
- O `/lab` e qualquer outro texto, inclusive o nome do paciente e a raça da cena `SceneDashboard` ("Thor", "Labrador, 9a").
- Guardrail novo de espécie para `marketing/`, tabela extensa de mutantes, E2E e navegador.
- Plano, gates, `.aiox-core/`: o orquestrador cuida do plano.

## File List prevista

| Arquivo | Mudança |
|---|---|
| `web/src/components/marketing/ProductDemo.tsx` | `:200`, `'Canino'` para `'Cão'` |
| `web/tests/unit/demo-home-especie-cao.test.ts` | novo (T1) |
| `docs/stories/REL-FIX-064.demo-da-home-mostra-cao-na-especie.md` | checkboxes, File List real, Change Log |

## Decisões do `@po`

Validação de 2026-12-09, **GO 10/10**. Checklist: título claro; problema com arquivo e linha (`ProductDemo.tsx:200`, conferido); ACs testáveis; escopo fechado e "Fora de escopo" explícito; sem dependência; estimativa coerente (um literal e um teste); valor (decisão escrita do dono); risco baixo e coberto por mutantes; DoD no AC4; alinhado à `REL-FIX-054` (B-110).

- **D1.** Nenhum teste existente fixa "Canino" na home: `ui-e-textos.test.ts` lê `ProductDemo.tsx` sem conferir a espécie; `especie-paciente.test.ts` não alcança `marketing/`; os "Canino" de `frontend-safety`, `lab-free-*` e dos E2E são valor gravado do Lab Free ou do `/lab`.
- **D2.** O teste proposto pega a volta de "Canino": simulado em cópia fora da árvore (sem tocar código), falha no arquivo atual em (a) e (b), passa com "Cão" e mata M1, M2 ("Gato" e "Cao") e M3.
- **D3.** Sem acréscimo de escopo, conforme o pedido do dono de 2026-12-09.

## Texto proposto para o plano

Linha B-115 inteira, para o orquestrador (6 colunas, 7 barras):

| B-115 | Demonstração da página inicial (`ProductDemo.tsx:200`, cartão "Estadiamento IRIS"), o campo "Espécie" mostra "Canino"; passa a mostrar "Cão" (decisão do dono de 2026-12-08; canino = Cão, felino = Gato). Story `REL-FIX-064` (Ready, GO 10/10 do `@po`). Um literal e um teste de unidade; nenhum teste existente fixa o texto antigo | `@sm` `@po` `@dev` `@qa` | — | 0,05 d | `lint`, `typecheck` e `test` verdes; o teste novo falha antes da troca e passa depois; "Canino" some de `ProductDemo.tsx` |

## Dev Agent Record

**Agente:** `@dev` (Dex), modo YOLO com TDD. **Base:** `b094c4f` (sobre `main` `4de1224`), branch `local/b115`. Commit do código: `d0514b7`.

- **Base:** `npm test` 2217/2217.
- **Vermelho (T1):** teste novo contra o código de hoje: autoteste do recorte passa; (a) AC1 e (b) AC2 falham.
- **Verde (T2):** `'Canino'` para `'Cão'` em `ProductDemo.tsx:200`; os 3 testes passam.
- **Mutantes** (cópia fora da árvore, apagada no fim): M1 (`'Canino'` de volta) morto por (a) e (b); M2 (`'Gato'` e `'Cao'`) morto por (a); M3 (`'Cão'` acrescentado em `SceneLaudo` com a IRIS em `'Canino'`) morto por (a) e (b); M3 (literal removido do recorte) morto por (a).
- **Gate local:** `lint` 0, `typecheck` 0, `test` 2220/2220 (2217 + 3), "Piso de cobertura: OK.", `check:migrations` 0.
- Nenhum teste existente editado; sem banco, migration, rota ou E2E.

## File List

| Arquivo | Mudança |
|---|---|
| `web/src/components/marketing/ProductDemo.tsx` | `:200`, `'Canino'` para `'Cão'` |
| `web/tests/unit/demo-home-especie-cao.test.ts` | novo: recorte de `SceneIRIS`, AC1 e AC2 (3 testes) |
| `docs/stories/REL-FIX-064.demo-da-home-mostra-cao-na-especie.md` | checkboxes, Dev Agent Record, File List, Change Log, Status |

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-09 | `@sm` (River) | Rascunho (Draft) do item B-115 a partir da decisão do dono de 2026-12-08 e 2026-12-09. |
| 2026-12-09 | `@po` (Pax) | Validada: GO 10/10; Status Ready; "Decisões do `@po`" e texto do plano atualizados. |
| 2026-12-09 | `@dev` (Dex) | Implementada (TDD, 3 mutantes mortos, gate verde); Status Ready for Review. |
| 2026-12-09 | orquestrador (`@devops`) | PR #132 mesclado (`5d6cf7c`); CI do PR: run `48358664968` (`pull_request`, cabeça `880fe42`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2248 testes, `src/lib/**` 95.06%, 94.40% e 94.87% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 221 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48360605268` (`push`, `5d6cf7c`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2248 testes, "Piso de cobertura: OK."; Vercel: deployment de Production `8417236084` success (17:22 UTC) no commit. Plano atualizado (B-115 concluída); Status: Ready for Review → Done |

## QA Results

**Revisor:** Quinn (`@qa`), 2026-12-09. **Base:** `b094c4f`; **cabeça revisada:** `71b9cfc` (`d0514b7` código e teste). Gate proporcional, como pedido pelo dono.

- **Escopo:** só `ProductDemo.tsx` (uma linha), o teste novo e esta story; nenhum teste antigo tocado; sem `only`/`skip`; sem caractere invisível nem emoji; "Canino" some de `web/src/components/marketing/`.
- **ACs:** AC1 a AC4 cumpridos; AC3 conferido em `ProductDemo.tsx:199-202` (Creatinina, SDMA e UPC intactos).
- **Mutantes** (cópia fora da árvore, apagada): M1, M2 (`'Gato'` e `'Cao'`), M3 (`'Cão'` em `SceneLaudo` com IRIS `'Canino'`; literal removido) mortos; próprios Q1 (`'Cão'` duplicado), Q2 (`'Cão'` em NFD), Q3 (`'canino'` minúsculo) e Q4 (marcador `SceneLaudo` renomeado) mortos.
- **Gate local:** `lint` 0, `typecheck` 0, `npm test` 2220/2220, "Piso de cobertura: OK.", `check:migrations` PASS (45 ativos).
- **Achado:** TEST-RF64-01 (low, não bloqueia): o cabeçalho do teste diz "Acento só por escape" e a T1 pede escape, mas as linhas 23-24 usam acento literal (NFC; funciona e falha do lado seguro em NFD). Corrigir quando o arquivo for tocado.
- **Condição:** COND-RF64-01, CI do PR verde na cabeça mesclada.
- **Não executado:** navegador/E2E (fora de escopo), CI do PR (não há PR), CodeRabbit (indisponível aqui).
- `[AUTO-DECISION]` Status não alterado (Ready for Review) → a missão proíbe marcar Done (motivo: instrução explícita).

### Gate Status

Gate: PASS → docs/qa/gates/REL-FIX-064-demo-da-home-mostra-cao-na-especie.yml
