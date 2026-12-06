# REL-FIX-014 — O piso de cobertura sobe para o valor medido depois que a `REL-FIX-013` tornou a medida determinística

**Status:** Done (2026-12-06; mesclada pelo PR #71, merge `b4c675f`; executada pelo @qa, gate PASS, com conferência independente do orquestrador; CI do PR: run `47698707833` (`pull_request`, cabeça `1519370`, tentativa 1, Node 22.18.0): 12 jobs success e 1 skipped; no "Quality Gates", `src/lib/**` 83/89, 94.04%, 93.21% e 93.96% contra o piso 93/92/92, e `src/app/api/**` 21/21, 91.85%, 85.93% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 178 passed e 4 skipped, os três "E2E Smoke" 3 passed cada, sem teste instável nem repetido; nenhum artefato `playwright-*`.)
**Tipo:** manutenção do gate de cobertura (SDC) · **Data:** 2026-12-06 · **Validação:** GO 8/10 pelo @po em 2026-12-06 (ver "Validação do @po"; as decisões de lá prevalecem sobre as recomendações do @sm abaixo)
**Origem:** item B-45 de `docs/plano-conclusao-2026-12.md:105` ("Subir o piso de `src/lib/**` depois da `REL-FIX-013` (B-44)"; critério do plano: "6 execuções locais e a do CI com os mesmos números; `tests/coverage-floor.json` com os valores novos e entrada no `historico` (`checkCoverageFloorHistory` sem problema); `npm test` verde"). Regra: `docs/qa/estrategia-de-testes-e-cobertura.md:208` (§3.4, `piso_final = max(piso, floor(medido) − 1)`) e `:214` (§3.5, item 1, "o piso só sobe").
**Executor:** @qa (a §3.5 diz que é o @qa quem sobe o piso no gate) · **Gate:** @qa (revisão de outra rodada, se o @po quiser) · **Estimativa:** 0,1 dia (plano). Sem banco, sem migration, sem E2E, sem mudança de tela, sem código de produção do app, sem script de cobertura.

## Problema

Desde a B-44 (`REL-FIX-013`, PR #69, `4666861`) o `src/lib/**` mede o mesmo número em toda execução, e a conta ficou longe do piso. O piso vigente é o fixado em 2026-12-02 pela `ITER-004` (`web/tests/coverage-floor.json:9-11` e `:19-21`), quando `src/lib/**` media 91,51 / 91,22 / 93,41. Hoje `src/lib/**` mede 94,04 / 93,21 / 93,96 e `src/app/api/**` mede 91,85 / 85,93 / 95,12. A catraca da §3.5 (item 1) manda subir o piso no gate de toda story posterior quando `floor(medido) − 1` passa o piso; isso não foi aplicado desde a `ITER-004` (o `historico` do arquivo mostra 90/90/92 e 91/78/93 em todas as entradas, `coverage-floor.json:40-127`). Com o piso baixo, uma regressão de cobertura de até 4 pontos em `src/lib/**` passa o gate sem aviso.

## Valor

O gate volta a morder perto do valor real: uma story que tire cobertura de `src/lib/**` (e, conforme a decisão do @po, de `src/app/api/**`) fica vermelha no CI em vez de passar escondida na folga herdada de antes da B-44. O piso novo é derivado do valor medido pela regra da estratégia, não de estimativa.

## O que já existe (conferido por leitura e por medição, 2026-12-06, worktree em `bc6a318`)

### Medições do orquestrador (fatos desta story; evidências em `/tmp/claude-0/s/414586641564/scratchpad/qa-b45/`)

- **Árvore:** `bc6a318` (cabeça da `main`, depois dos merges da B-44/PR #69 e da B-21/PR #70).
- **Local, Node 22.23.5:** 6 execuções seguidas de `npm test` (de `web/`), as 6 com exit 0 e com `coverage/coverage-summary.md` idêntico byte a byte (`summary1.md` a `summary6.md`, mesmo md5). Os `lcov.info` diferem em bytes entre execuções (`lcov-sha.txt`: 6 hashes distintos), mas o resumo calculado não.
- **CI, Node 22.18.0:** run `47696566906` (evento `push`, `main` em `bc6a318`), job "Quality Gates" (`ci-main-quality-gates.log:1608-1609`): mesmos números do local.

| Escopo | Arquivos | Linhas (escopo inteiro) | Branches | Funções | Piso vigente (L/B/F) |
|---|---:|---:|---:|---:|---|
| `src/lib/**` | 83/89 carregados | 94,04% | 93,21% | 93,96% | 90 / 90 / 92 |
| `src/app/api/**` | 21/21 | 91,85% | 85,93% | 95,12% | 91 / 78 / 93 |

### Regra aplicada ao valor medido (§3.4 e §3.5)

`novo = max(piso, floor(medido) − 1)`, por métrica:

| Escopo | Métrica | Medido | `floor − 1` | Piso hoje | **Piso novo** | Muda? |
|---|---|---:|---:|---:|---:|---|
| `src/lib/**` | linhas | 94,04 | 93 | 90 | **93** | sim |
| `src/lib/**` | branches | 93,21 | 92 | 90 | **92** | sim |
| `src/lib/**` | funções | 93,96 | 92 | 92 | **92** | não (`floor(93,96) − 1 = 92`) |
| `src/app/api/**` | linhas | 91,85 | 90 | 91 | **91** | não (`max(91, 90)`) |
| `src/app/api/**` | branches | 85,93 | 84 | 78 | **84** | sim |
| `src/app/api/**` | funções | 95,12 | 94 | 93 | **94** | sim |

A coluna "Piso novo" de `src/lib/**` é a que a linha B-45 do plano estima (93/92/92, `plano:105`). Os de `src/app/api/**` entram porque o @po escolheu o caminho B (D1, "Validação do @po").

### Onde o piso está e o que o verificador exige

- `web/tests/coverage-floor.json`: `fase` `"final"` (`:3`), `decididoPor` `"@qa"` (`:4`); `escopos` com `src/lib/**` (`:8-17`, valores em `:9-11`) e `src/app/api/**` (`:18-24`, valores em `:19-21`); `porArquivo` (`:26-38`, não muda); `historico` é um array de objetos `{ data, story, por, fase, motivo, valores }` (`:39-128`), com a última entrada em `:117-127` (`HOMOL-001.2`, 2026-12-04, valores 90/90/92 e 91/78/93). As entradas de piso da `ITER-004` assinam `por: "@qa"` (`:43`, `:54`); as da `HOMOL-001` e da `HOMOL-001.2` assinam "@dev (registro; conferência pelo @qa no *qa-gate)" (`:65`, `:76`, `:87`, `:98`, `:109`, `:120`). Esta story é do @qa, então `por` é `"@qa"`.
- `checkCoverageFloorHistory` (`web/scripts/lib/coverage-floor.mjs:340-385`):
  - cada entrada precisa de `data`, `story`, `por`, `fase` e `motivo` como texto não vazio (`:355-357`);
  - valor que cai em relação à entrada anterior, ou escopo que some, exige `motivoBaixa` (`:358-375`); aumento nunca é problema;
  - os `valores` da **última** entrada têm de ser `isDeepStrictEqual` aos valores atuais de `escopos`, só as três métricas (`:377-381`: o `snapshot` de `escopos` com `linhasEscopoInteiro`, `branches`, `funcoes`, `null` quando ausente), e a `fase` da última entrada tem de ser igual à `fase` do arquivo (`:382`). Ou seja: mudar `escopos` sem acrescentar a entrada nova, ou acrescentar entrada com valores diferentes, faz `npm test` falhar (`check-coverage-floor.mjs` chama a função antes de ler o lcov, `:42-47`).
  - A entrada nova tem de repetir **os dois escopos** em `valores`, inclusive o que não mudou; se faltar um escopo, o verificador pede `motivoBaixa` (`:371-375`).
- O verificador compara a medida com o piso por `value < floor` (`:242`), então piso 93 aceita 93,00% e reprova 92,99%.

### Testes que fixam o piso antigo

- **`web/tests/unit/coverage-floor.test.ts:228-244`** (teste "AC3: tests/coverage-floor.json é válido, com os valores do @qa e historico consistente"): `:242` fixa `{ 'src/lib/**': [90, 90, 92], 'src/app/api/**': [91, 78, 93] }` e o comentário de `:241` ("Piso final fixado pelo @qa no *qa-gate da ITER-004 …"). **Vai falhar assim que o piso subir; tem de mudar junto**, na mesma story (só `:241-242`, valores e comentário). É a única mudança em arquivo de teste.
- `web/tests/unit/guardrails/inventario-handlers-de-rota.test.ts:127-130` lê o mesmo arquivo, mas só confere `exigirTodosCarregados === true` do escopo `src/app/api/**`; não fixa valores e não muda.
- Os outros testes do verificador usam config sintética (`config()`, `coverage-floor.test.ts:21-60`), não leem o arquivo real; não mudam. O teste da CLI (`:441-455`) usa lcov e piso próprios.
- `npm run check:coverage` existe só em `web/` (`web/package.json:19`: `node scripts/check-coverage-floor.mjs`); **não há esse script no `package.json` da raiz**. Da raiz valem `npm test` (`npm --prefix web test`, `package.json:12`), que roda cobertura e o piso (`run-unit-tests.mjs:55`).

### Docs que citam o piso antigo como valor vigente

Procurado `90/90/92`, `91/78/93` (e com espaços) fora de `docs/_archive/`:

- **Vigente, precisa mudar:** `web/tests/coverage-floor.json` (o arquivo em si) e `web/tests/unit/coverage-floor.test.ts:242`. No plano, `docs/plano-conclusao-2026-12.md:105` (a própria linha B-45, que o orquestrador atualiza com o "Texto proposto para o plano" abaixo; esta story não edita o plano).
- **Histórico, não se edita:** `docs/plano-conclusao-2026-12.md:104` (B-44, texto do que foi medido na época); `docs/qa/gates/ITER-004-…yml:58-59`, `HOMOL-001-…yml:49`, `ITER-005-…yml:317`, `ITER-006-…yml:43-44`, `LAB-FIX-007-…yml:307` (valores de cada gate na data dele); as stories `ITER-004`, `ITER-006`, `HOMOL-001`, `LAB-FIX-007`, `REL-FIX-013` (fechadas ou com o texto de decisão da época); a entrada `ITER-004` de `coverage-floor.json:56` e as demais do `historico`.
- `docs/STATUS.md:18` cita só valores medidos em 2026-12-04, sem o piso; é registro datado. A linha `main` do `STATUS.md` (`:16`) é do orquestrador atualizar depois do merge, como nas stories anteriores.
- `docs/qa/estrategia-de-testes-e-cobertura.md` cita os pisos provisórios da Onda 0 (`:195-198`, `:385`) como histórico da decisão; a regra (§3.4, §3.5) não muda. Nada a editar.

### Folga depois da subida (quanto pode deixar de ser coberto antes de o piso novo reprovar)

(Refeito pelo @po com o lcov de `bc6a318`.) O rascunho do @sm usou o lcov de `a60c16e` (`dev-b44/lcov1.info`) e ficou aproximado. O lcov da 6ª execução do orquestrador em `bc6a318` foi guardado depois (`qa-b45/lcov-run6-bc6a318.info`); passado por `parseLcov` e `evaluateCoverage` do worktree (`/tmp/claude-0/s/414586641564/scratchpad/po-b45/folga.mjs`, saída em `folga.txt`), dá os totais **exatos** abaixo, com as mesmas porcentagens do `summary1.md`. A diferença contra `a60c16e` é a B-21 (`web/src/lib/forms/paciente-form.ts`): `src/lib/**` ganhou 16 linhas (todas cobertas), 1 branch e 1 função (cobertos); `src/app/api/**` não mudou.

"Folga" = quantas linhas/branches/funções cobertas podem passar a descobertas, com o denominador fixo, sem cair abaixo do piso: `H − ceil(piso × denominador / 100)`.

| Escopo | Métrica | Cobertos / denominador (`bc6a318`) | 1 unidade vale | Folga com o piso antigo | **Folga com o piso novo** |
|---|---|---:|---:|---:|---:|
| `src/lib/**` | linhas | 12.787 / 13.598 (13.244 carregadas + 354 de arquivos não carregados) | 0,007 pt | 548 | **140** |
| `src/lib/**` | branches | 3.239 / 3.475 | 0,029 pt | 111 | **42** |
| `src/lib/**` | funções | 685 / 729 | 0,137 pt | 14 | **14** (piso não muda) |
| `src/app/api/**` | linhas | 2.613 / 2.845 | 0,035 pt | 24 | **24** (piso não muda) |
| `src/app/api/**` | branches | 568 / 661 | 0,151 pt | 52 | **12** |
| `src/app/api/**` | funções | 39 / 41 | 2,439 pt | 0 | **0** (já era 0 com 93: 38/41 = 92,68% reprova os dois pisos) |

Leitura: depois da subida, `src/lib/**` tolera perder 140 linhas ou 42 branches; `src/app/api/**` tolera perder 12 branches. Com código novo (denominador crescendo), o piso de branches 84 de `src/app/api/**` só reprova se os ramos novos tiverem cobertura bem abaixo de 84%: com 50% de cobertura dos ramos novos, são precisos mais de 37 ramos novos numa story para reprovar; com 70%, mais de 91 (`(568 + r·N) / (661 + N) < 0,84`).

### Riscos

- **RISK-B45-01 (folga menor, esperado).** É o objetivo da story, mas muda a rotina de quem entrega: uma story que acrescente código em `src/lib/**` ou em `src/app/api/**` com poucos testes passa a reprovar o `npm test` por cobertura, não por teste. Mitigação: a regra do plano ("nenhum piso rebaixado") continua valendo; baixar só com `motivoBaixa` e decisão do @qa (§3.5 item 2). A folga de branches de `src/app/api/**` cai de 52 para 12 (tabela acima).
- **RISK-RF13-03 (herdado da `REL-FIX-013`, low).** A regra B escolhe funções e ramos de `storage.ts` pelo registro de maior `H` (hoje 69/51 de funções e 171/145 de ramos, conferido no lcov de `bc6a318`); a folga de funções entre os dois primeiros registros é de 1 (69/51 contra 71/50), e uma instância intermediária varia 1 ramo entre execuções. Se o par de funções virar 71/50, `src/lib/**` vai a 93,57% de funções (684/731), **acima do piso 92, que esta story não muda**. Em branches, o segundo par conhecido de `storage.ts` é 128/82 (folga de 63 no gate da `REL-FIX-013`), que levaria `src/lib/**` a 92,54% (3.176/3.432, conta do @po sobre o lcov de `bc6a318`, não medido numa execução): acima do piso novo 92 por 0,54 ponto (18 branches). O gate de `REL-FIX-013` mostrou que a regra B não troca de registro em 16 lcov reais embaralhados; o risco é de a hipótese falhar um dia, não de ocorrer hoje. Não conferido: nenhuma execução minha com a ordem trocada.
- **RISK-B45-03 (sensibilidade ao Node e ao CI).** As 6 execuções locais (Node 22.23.5) e o CI (Node 22.18.0) deram os mesmos números, mas o piso novo não tem a folga de 4 pontos que a medida tinha; se uma mudança de versão do Node mudar a contagem de linhas ou de funções anônimas, o gate pode reprovar sem mudança de código. Mitigação: registrar no `motivo` Node e run; se acontecer, é achado novo.
- **RISK-B45-04 (`src/app/api/**` funções 94 não tem folga).** 39 de 41 funções; uma função que deixe de ser exercitada já reprova (38/41 = 92,68%), no piso novo (94) e no antigo (93). Com o denominador fixo, 93 e 94 dão o mesmo resultado (granularidade de 2,44 pontos por função). **Correção do @po:** com o denominador crescendo, 94 aperta um pouco: uma story que acrescente 3 funções de rota e cubra 2 fica com 41/44 = 93,18%, que passava com 93 e reprova com 94 (simulado, `po-b45/m-api-funcoes.info`). É o efeito pretendido da catraca (função nova de rota sem teste), não variação de medida.
- **RISK-B45-05 (estabilidade da medida de `src/app/api/**`).** Conferido pelo @po: o lcov de `bc6a318` não tem registro `SF:` repetido em `src/app/api/**` (o único arquivo repetido é `storage.ts`, 49 registros), então o defeito da B-44 não alcança esse escopo; o resumo de `src/app/api/**` foi o mesmo nas 6 execuções locais, no CI (Node 22.18.0) e nas 6 execuções do @dev em `a60c16e` (REL-FIX-013, "Medições"). Não há variação conhecida que derrube 12 branches sem mudança de código.
- **Medida de hoje pode mudar antes do merge.** O piso vem do valor medido em `bc6a318`; se outra story mesclar antes, o @qa remede (a tarefa 2 e a AC1 já tratam isso: o `motivo` cita a árvore efetivamente medida).

## Comportamento esperado

1. `web/tests/coverage-floor.json` com os `escopos` nos valores novos (caminho B, decisão D1 do @po: os dois escopos), mais **uma** entrada nova no fim do `historico`, e mais nada: `porArquivo`, `fase`, `decididoPor`, `fonte`, `lcov` e as `excluir` inalterados.
2. `web/tests/unit/coverage-floor.test.ts:241-242` com os valores novos, para o teste "AC3: tests/coverage-floor.json é válido…" continuar verde.
3. O piso novo morde: cobertura medida entre o piso antigo e o novo reprova o gate.

## Critérios de Aceitação

1. **AC1 — árvore e medição registradas no `motivo`.** Antes de editar, o @qa confere que a base é a cabeça da `main` (ou diz qual é) e refaz a medição (D3): se a base for `bc6a318`, **1** execução local de `npm test` com o resumo igual ao `summary1.md` (as 6 execuções e o CI do orquestrador em `bc6a318` ficam como evidência); se a `main` andou e o diff novo toca `web/src/` ou `web/tests/`, **6** execuções locais com o mesmo resumo e a linha do CI da nova cabeça. Se algum número medido diferir da tabela acima, o piso novo é calculado do número medido (a tabela de regra é a conta, não o valor), e a diferença é registrada na story.
2. **AC2 — valores novos em `escopos`** (caminho B, D1). `src/lib/**` com `linhasEscopoInteiro` 93, `branches` 92, `funcoes` 92; `src/app/api/**` com `linhasEscopoInteiro` 91, `branches` 84, `funcoes` 94. Teste de aceitação: `JSON.parse` do arquivo e comparação com esses valores (é o que `coverage-floor.test.ts:242` faz depois da AC8).
3. **AC3 — entrada nova no `historico`.** Uma entrada acrescentada **no fim** do array, com `data` `"2026-12-06"`, `story` `"REL-FIX-014"`, `por` `"@qa"`, `fase` `"final"`, `motivo` e `valores`. O `motivo` cita: a árvore medida (`bc6a318`, cabeça da `main` depois dos PRs #69 e #70), o run do CI (`47696566906`, `push`, Node 22.18.0) e o local (Node 22.23.5, 6 execuções iguais), os números medidos dos dois escopos (`src/lib/**` 94,04/93,21/93,96; `src/app/api/**` 91,85/85,93/95,12) e a regra (`max(piso, floor(medido) − 1)`). `valores` repete os **dois escopos**, com os mesmos números que `escopos` tem depois da edição (inclusive o escopo que não mudou). A entrada **não** leva `motivoBaixa` (nada baixa).
4. **AC4 — histórico antigo e demais campos intocados.** `git diff` do arquivo mostra só: as 4 linhas de valor de `escopos` que mudam (`:9`, `:10`, `:20`, `:21`), a linha `:127` (`}` → `},`, fecho da última entrada antiga) e as linhas acrescentadas da entrada nova; nenhuma das 8 entradas antigas editada, reordenada ou apagada; `porArquivo`, `fase`, `decididoPor`, `fonte`, `lcov`, `excluir` e `exigirTodosCarregados` sem diferença.
5. **AC5 — nenhum piso rebaixado.** Cada métrica de `escopos`, depois da edição, é **maior ou igual** à de antes (as três métricas dos dois escopos) e nenhuma é `null` onde era número.
6. **AC6 — `porArquivo` intocado.** Nenhuma das 11 entradas de `porArquivo` (`:27-37`) muda de valor ou de `aPartirDe`; nenhuma entrada nova.
7. **AC7 — `checkCoverageFloorHistory` sem problema.** `checkCoverageFloorHistory` do `real` devolve `[]` (o teste `coverage-floor.test.ts:228-244` verifica isso em `:232`); a última entrada tem `valores` iguais aos de `escopos` e `fase` igual à do arquivo (`coverage-floor.mjs:377-382`).
8. **AC8 — teste que fixa o valor atualizado.** `web/tests/unit/coverage-floor.test.ts:242` passa a fixar os valores do AC2 (e o comentário de `:241` cita a `REL-FIX-014`). Nenhum outro teste é editado; `inventario-handlers-de-rota.test.ts` e os demais testes de `coverage-floor.test.ts` ficam sem diff.
9. **AC9 — o piso novo morde.** Prova registrada na story, com comando, código de saída e mensagem, de que cobertura entre o piso antigo e o novo reprova, para **cada uma das 4 métricas que sobem**: linhas de `src/lib/**` (janela 90 a 93), branches de `src/lib/**` (90 a 92), branches de `src/app/api/**` (78 a 84) e funções de `src/app/api/**` (93 a 94). Funções de `src/lib/**` e linhas de `src/app/api/**` não mudam e não têm janela. Forma, determinística e sem tocar o repositório:
   - copiar `web/coverage/lcov.info` da AC1 para fora do repositório e fazer uma cópia mutada por métrica, alterando só os totais (`LH`, `BRH`, `FNF`/`FNH`) de arquivos com **um único registro `SF:`** no escopo. **Não** usar `src/lib/lab-free/storage.ts`: tem 49 registros e `parseLcov` recalcula `LF/LH` pela união de `DA` e escolhe `FNF/FNH` e `BRF/BRH` por par (REL-FIX-013), então mexer nos totais dele não tem o efeito esperado. Para funções de `src/app/api/**`, baixar `FNH` não serve (38/41 = 92,68% já fica abaixo do antigo 93): somar ao mesmo registro 3 em `FNF` e 2 em `FNH` (41/44 = 93,18%), o que equivale a 3 funções novas com 2 cobertas, e não zerar `FNH` de nenhuma rota (`exigirTodosCarregados`);
   - para cada cópia, em `web/`: `node scripts/check-coverage-floor.mjs --lcov <cópia> --summary <arquivo fora do repositório>` deve sair com código `1` e a linha `- <escopo>: <métrica> <valor>% abaixo do piso <93|92|84|94>%`; e `node scripts/check-coverage-floor.mjs --config <piso antigo> --lcov <cópia> --summary <fora>`, com `<piso antigo>` = `git show <base>:web/tests/coverage-floor.json` salvo fora do repositório (`--config` é aceito, `check-coverage-floor.mjs:3` e `:33`), deve sair com `0`;
   - `git status --short` depois só com os arquivos da AC11.
   Ensaio do @po (2026-12-06, lcov de `bc6a318`, configuração nova simulada fora do repositório, `po-b45/mutar.mjs`, `exits.txt`, `mordida.txt`): linhas de `src/lib/**` −200 → 92,57%; branches de `src/lib/**` −60 → 91,48%; branches de `src/app/api/**` −20 → 82,90%; funções de `src/app/api/**` 41/44 → 93,18%. As 4 cópias saem com `0` contra o piso antigo e com `1` contra o novo; o lcov sem mutação sai com `0` nos dois. O @qa repete com a configuração real gravada.
10. **AC10 — gate de saída.** Da raiz: `npm run lint`, `npm run typecheck`, `npm test` e `npm run check:migrations` verdes. O `npm test` imprime, na linha de `src/lib/**`, os pisos novos (93%, 92%, 92%) e, na de `src/app/api/**`, 91%, 84%, 94%. Observação: `npm run check:coverage` só existe em `web/` (`web/package.json:19`), não na raiz; se o @qa o rodar, é `npm --prefix web run check:coverage` depois de um `npm test`.
11. **AC11 — escopo do diff.** `git diff --name-only` contra a base contém só `web/tests/coverage-floor.json`, `web/tests/unit/coverage-floor.test.ts`, esta story e o arquivo de gate do @qa (`docs/qa/gates/REL-FIX-014-….yml`). `git diff -U0` de `coverage-floor.test.ts` mostra só as linhas `:241` (comentário) e `:242` (valores), nenhuma outra. Nada em `web/src/`, `web/scripts/`, `supabase/`, `.github/`, `docs/plano-conclusao-2026-12.md`, `docs/STATUS.md`, `docs/qa/estrategia-de-testes-e-cobertura.md`.
12. **AC12 — linha do CI depois do merge.** O orquestrador registra, no Change Log, o run do CI do PR e do `main` depois do merge, com a linha de `src/lib/**` (e de `src/app/api/**`) igual à do AC1 e o passo do piso verde.

## Tarefas

- [x] 1. O @po decide o escopo (A ou B de "Decisões abertas"): caminho B (D1, "Validação do @po").
- [x] 2. @qa: refazer a medição na árvore final (cabeça da `main` no momento) e calcular o piso novo pela regra; se a árvore for `bc6a318`, conferir que os números batem com a tabela; registrar a folga em unidades com o `lcov` real (AC1).
- [x] 3. Editar `web/tests/coverage-floor.json` (`escopos` e entrada nova de `historico`) e `web/tests/unit/coverage-floor.test.ts:241-242` (AC2 a AC8).
- [x] 4. Provar que o piso novo morde, com mutação temporária revertida (AC9).
- [x] 5. Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` e `npm run check:migrations` (AC10); conferir `git diff --name-only` e `git diff` do arquivo (AC4, AC11).
- [x] 6. Gate do @qa; File List e Change Log.

## Fora de escopo

- Mudar a regra de §3.4 e §3.5 da estratégia.
- Mudar os pisos de `porArquivo` (motores clínicos) ou acrescentar entradas lá.
- Mudar os scripts de cobertura (`web/scripts/lib/coverage-floor.mjs`, `check-coverage-floor.mjs`, `run-unit-tests.mjs`) ou o workflow do CI.
- Escrever teste novo para subir a cobertura; mexer em `web/src/`.
- Rebaixar piso.
- Editar o plano ou o `STATUS.md` (do orquestrador, depois do merge).
- Escopos novos, ou incluir `src/**` total (segue só relatório).

## Limites de verificação (declarados)

- Não rodei `npm test` nesta redação; os números medidos são do orquestrador (6 execuções locais e o run do CI em `bc6a318`), conferidos por leitura de `summary1.md` e do log do CI (`ci-main-quality-gates.log:1608-1609`); li uma vez, não repeti a comparação dos 6 resumos nem dos hashes.
- Os totais absolutos (folga em unidades) vinham de um lcov da cabeça `a60c16e`, não de `bc6a318`. (@po: superado; a tabela de folga foi refeita com `qa-b45/lcov-run6-bc6a318.info`, ver "Folga depois da subida".)
- Não conferi o mecanismo do Node, nem se um Node diferente de 22.18.0 e 22.23.5 daria outros números.
- Não rodei a mutação do AC9 nem o `check-coverage-floor.mjs` com lcov alterado; a forma recomendada decorre da leitura do script (`--lcov` em `:49`, saída `1` se `result.ok` for falso em `:67`), não de execução. (@po: ensaiado, ver AC9.)
- Não busquei o plano no CI de outros ramos; confirmei que `REL-FIX-014` não aparece em nenhum ramo local ou remoto desta cópia.
- CodeRabbit só no WSL do dono: não executado.

## Decisões abertas para o @po

(Resolvidas pelo @po: ver "Validação do @po", D1 a D3. Texto do @sm mantido como registro.)

- **D1 — Escopo: só `src/lib/**` (letra do plano) ou os dois escopos (letra da estratégia)?**
  - **Fato:** a linha B-45 do plano (`plano:105`) fala só de `src/lib/**` ("Subir o piso de `src/lib/**` …", valor estimado 93/92/92). A §3.5 item 1 (`estrategia:214`) manda subir "o piso de **alguma métrica**" sempre que `floor(medido) − 1` o supera, sem restringir a escopo; pela medição, `src/app/api/**` também passa: branches 78 → 84 e funções 93 → 94 (linhas ficam em 91).
  - **Caminho A, só `src/lib/**`:** `escopos` muda em 2 valores (linhas 90 → 93, branches 90 → 92). `src/app/api/**` fica 91/78/93, com 7,93 pontos de folga em branches (52 branches) e 2,12 em funções (0 funções, ver RISK-B45-04). A entrada de `historico` repete 91/78/93 para `src/app/api/**`. `coverage-floor.test.ts:242` passa a `{ 'src/lib/**': [93, 92, 92], 'src/app/api/**': [91, 78, 93] }`. O gate segue em desacordo com a §3.5 item 1 para `src/app/api/**` (a catraca continua sem aplicar lá), e vira nova linha futura do plano. Segue a letra do plano; menor mudança.
  - **Caminho B, os dois escopos:** `escopos` muda em 4 valores (os dois de A mais `src/app/api/**` branches 78 → 84 e funções 93 → 94). A entrada de `historico` traz 93/92/92 e 91/84/94. `coverage-floor.test.ts:242` passa a `{ 'src/lib/**': [93, 92, 92], 'src/app/api/**': [91, 84, 94] }`. A folga de branches de `src/app/api/**` cai de 52 para 12 (aproximado); a de funções continua 0 (já era 0). A linha B-45 do plano precisa de redação nova (texto abaixo); o AC9 pede uma prova a mais (branches de `src/app/api/**`). Segue a letra da estratégia.
  - **Recomendação do @sm (a decisão é do @po):** **caminho B.** Razões: (1) a §3.5 item 1 não filtra por escopo e a regra existe para "o piso só sobe"; deixar `src/app/api/**` com 7,93 pontos de folga repete a situação que a B-45 quer corrigir; (2) o custo é uma folga de 12 branches (bem acima de zero) e nenhuma folga a menos em funções; (3) o `@qa` assina o piso da `ITER-004` para os dois escopos, e dois escopos no mesmo `historico` ficam simétricos; (4) o plano mesmo diz "aplicar a regra ao valor medido (não a esta estimativa)", o que remete à regra, não ao escopo. Contra: o plano não pede; a B-45 é item de 0,1 d com a letra restrita a `src/lib/**`. Se o @po preferir A, nada a mais é necessário além de registrar a decisão e abrir linha própria se quiser tratar `src/app/api/**` depois.
- **D2 — `por` da entrada nova.** `"@qa"`, pelo que a §3.5 diz e pelo padrão da `ITER-004` (`coverage-floor.json:43`, `:55`). A alternativa seria "@dev (registro; conferência pelo @qa no *qa-gate)" como nas entradas da `HOMOL-001`, que só registravam `porArquivo`. Recomendação: `"@qa"`; o @po confirma.
- **D3 — Quantas execuções locais o @qa refaz?** As 6 do orquestrador valem para `bc6a318`; se a `main` andar antes do merge, o @qa repete as 6. Recomendação: se a cabeça da `main` não mudou, 1 execução de conferência basta (AC1).

## Validação do @po (Pax, 2026-12-06)

Checklist de 10 pontos de `.claude/rules/story-lifecycle.md` (Phase 2), aplicada ao rascunho com conferência no código do worktree (`local/b45`, base `bc6a318`) e nas evidências do orquestrador em `/tmp/claude-0/s/414586641564/scratchpad/qa-b45/`. Evidências do @po fora do repositório: `/tmp/claude-0/s/414586641564/scratchpad/po-b45/` (`folga.mjs`, `folga.txt`, `mutar.mjs`, `m-*.info`, `piso-antigo.json`, `piso-novo-B.json`, `exits.txt`, `mordida.txt`). Nota antes das correções; as correções já estão aplicadas acima.

**Conferido (sem divergência):** regra em `docs/qa/estrategia-de-testes-e-cobertura.md:208` (§3.4) e `:214` (§3.5 item 1, "alguma métrica", sem restrição de escopo); linha B-45 em `docs/plano-conclusao-2026-12.md:105`; `checkCoverageFloorHistory` em `web/scripts/lib/coverage-floor.mjs:340-385` (campos obrigatórios `:355-357`, queda sem `motivoBaixa` `:358-370`, escopo removido `:371-375`, `isDeepStrictEqual` com o `snapshot` das três métricas `:377-381`, `fase` `:382`; `HISTORY_METRICS` = `SCOPE_METRICS` em `:15` e `:333`); comparação `value < floor` em `:242`; `check-coverage-floor.mjs` chama a catraca antes do lcov (`:42-47`), aceita `--lcov` (`:49`) e `--config` (`:3`, `:33`); `web/tests/unit/coverage-floor.test.ts:228-244` fixa `[90, 90, 92]` e `[91, 78, 93]` em `:242`, comentário em `:241`; `inventario-handlers-de-rota.test.ts:125-130` só lê `exigirTodosCarregados`; `package.json:12` e `web/package.json:19`; `run-unit-tests.mjs:55`; `coverage-floor.json` com 8 entradas de `historico` e 11 de `porArquivo`. Números: `summary1.md` a `summary6.md` com o mesmo md5 (`c74ef5f0…`), 1147 testes, 0 falhas em `run1.log` a `run6.log`; `node.txt` v22.23.5; `ci-main-quality-gates.log:1608-1609` com os mesmos números, `bc6a3180…` em `:126`, `node-version: 22.18.0` em `:151`, run `47696566906` na URL do artefato (`:1670`).

**Corrigido na story:** linhas do `por` no `coverage-floor.json` (`:54`, não `:55`; `:65`, não `:64`); tabela de folga refeita com o lcov de `bc6a318` (exata: 140 linhas e 42 branches em `src/lib/**`, 12 branches em `src/app/api/**`); RISK-RF13-03 com as contas sobre `bc6a318` (92,54% de branches e 93,57% de funções no pior par); RISK-B45-04 (94 aperta, sim, quando o denominador cresce); risco novo RISK-B45-05 (estabilidade de `src/app/api/**`); AC1 (quantas execuções, D3); AC2 e AC10 fixados no caminho B; AC4 (a linha `:127` muda de `}` para `},`, não é só acréscimo); AC9 reescrito (as 4 métricas que sobem, sem `storage.ts`, funções da API pelo denominador, prova contra o piso antigo com `--config`, ensaio do @po); AC11 com o critério verificável `git diff -U0` para o teste.

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título claro e objetivo | 1 | Diz o que muda e por quê. |
| 2 | Descrição completa | 0,5 | Fatos conferem; duas referências de linha erradas no `coverage-floor.json`; folga aproximada (lcov de outra cabeça) e uma afirmação errada no RISK-B45-04. Corrigidos. |
| 3 | ACs testáveis | 0,5 | AC9 tinha duas armadilhas: mexer nos totais de um arquivo repetido (`storage.ts`) não muda nada, e baixar `FNH` da API nunca cai na janela 93 a 94; a prova "passa contra o piso antigo" não dizia como. AC4 descrevia o diff de forma inexata. Reescritos, com ensaio. |
| 4 | Escopo (dentro e fora) | 1 | AC11 e "Fora de escopo" claros. |
| 5 | Dependências | 1 | B-44 Done (PR #69); base `bc6a318` inclui a B-21. |
| 6 | Estimativa | 1 | 0,1 d do plano; o ensaio do AC9 mostra que cabe. |
| 7 | Valor | 1 | Gate com 3 a 8 pontos de folga herdada volta a morder perto do medido. |
| 8 | Riscos | 0,5 | Faltava a estabilidade da medida de `src/app/api/**` (essencial para D1); RISK-B45-04 subestimava o efeito do 94. Acrescentado e corrigido. |
| 9 | Definição de pronto | 1 | AC10 a AC12 cobrem gate local, diff e CI depois do merge. |
| 10 | Alinhamento com a fonte | 0,5 | A letra da B-45 cobre só `src/lib/**`; a §3.5 cobre todas as métricas. Divergência documentada pelo @sm e resolvida em D1, com linha substituta do plano. |

**Nota: 8/10. Veredito: GO** (≥ 7), com as correções aplicadas nesta revisão. Status: `Draft` → `Ready`.

### Decisões do @po

Prevalecem sobre as recomendações do @sm.

- **D1 → caminho B, os dois escopos: `src/lib/**` 93/92/92 e `src/app/api/**` 91/84/94.** Razões: (1) a §3.5 item 1 (`estrategia:214`) é a regra do gate e não filtra escopo; a própria linha B-45 manda "aplicar a regra ao valor medido (não a esta estimativa)"; ficar no A repete em `src/app/api/**` o que a B-45 corrige em `src/lib/**` (catraca não aplicada desde a `ITER-004`, folga de 7,93 pontos em branches); (2) **a medida de `src/app/api/**` é tão estável quanto a de `src/lib/**`, e mais simples**: não há `SF:` repetido no escopo (o único é `storage.ts`), e o resumo foi o mesmo nas 6 execuções locais, no CI e nas 6 do @dev em `a60c16e`; a folga de 12 branches (1,8 ponto) só é consumida por mudança real de código ou de teste; (3) PR comum não trava: com código novo, só reprova se os ramos novos tiverem cobertura bem abaixo de 84% (mais de 37 ramos novos a 50% numa story); um handler novo testado passa; (4) funções 94 não muda nada com o denominador fixo (folga 0 com 93 e com 94) e aperta só quando entra função de rota sem teste, que é o que a catraca quer; (5) custo marginal: 2 valores a mais e uma prova a mais no AC9. Contra, aceito: a letra do plano não pede `src/app/api/**`; o orquestrador aplica a linha substituta (caminho B) depois do merge.
- **D2 → `por: "@qa"`.** A §3.5 atribui a subida ao @qa, e é o padrão das duas entradas de piso da `ITER-004` (`coverage-floor.json:43`, `:54`); as entradas `@dev (registro; …)` da `HOMOL-001` só registravam `porArquivo`. Se quem gravar o arquivo for outro agente a pedido do @qa, o `por` continua `"@qa"` e o Dev Agent Record diz quem editou.
- **D3 → 1 execução de conferência se a base for `bc6a318`; 6 execuções e a linha do CI se a `main` andou com mudança em `web/src/` ou `web/tests/`.** As 6 do orquestrador e o run `47696566906` já atendem o critério do plano ("6 execuções locais e a do CI com os mesmos números") para `bc6a318`; o diff desta story não muda cobertura de `src/` (só o JSON e duas linhas de teste). Se a `main` andou só em `docs/`, 1 execução basta, com a nova cabeça citada no `motivo`. O CI do próprio PR (AC12) é a conferência final.

### O que o @po não conferiu

- Não rodei `npm test`, `lint`, `typecheck` nem `check:migrations`: os números são do orquestrador, conferidos por leitura e md5; o lcov usado nas contas é o da 6ª execução, um só.
- O ensaio do AC9 usou uma cópia simulada da configuração nova fora do repositório, não o arquivo que o @qa vai gravar.
- Não sei se outra versão do Node (fora de 22.18.0 e 22.23.5) muda as contagens (RISK-B45-03).
- Não conferi se a `main` andou depois de `bc6a318` no remoto; o worktree está em `bc6a318`.

## Texto proposto para o plano

Para o orquestrador aplicar em `docs/plano-conclusao-2026-12.md` (Sprint B) **depois do merge**, ajustando ao resultado real e à decisão do @po. Esta story não edita o plano.

**Substituto da linha B-45, caminho B (decidido pelo @po, D1):**

| B-45 | Subir o piso de cobertura depois da `REL-FIX-013` (B-44). Medido na `main` em `bc6a318` (depois dos PRs #69 e #70): local, Node 22.23.5, 6 execuções seguidas de `npm test` com o mesmo `coverage-summary.md`; CI, Node 22.18.0, run `47696566906` (`push`), mesmos números. `src/lib/**` 94,04 / 93,21 / 93,96 contra o piso 90 / 90 / 92; `src/app/api/**` 91,85 / 85,93 / 95,12 contra 91 / 78 / 93. Regra da estratégia (`max(piso, floor(medido) − 1)`, `docs/qa/estrategia-de-testes-e-cobertura.md:208` e `:214`): `src/lib/**` 93 / 92 / 92 e `src/app/api/**` 91 / 84 / 94. Story `REL-FIX-014`. Registrar a entrada nova (2026-12-06, `por` `@qa`, fase `final`) no `historico` de `tests/coverage-floor.json` | `@qa` | B-44 | 0,1 d | `tests/coverage-floor.json` com os valores novos e entrada no `historico` (`checkCoverageFloorHistory` sem problema); nenhum piso rebaixado e `porArquivo` intocado; `coverage-floor.test.ts:242` com os valores novos; prova de que o piso novo morde (mutação temporária, revertida); lint, typecheck, test e `check:migrations` verdes |

(Variante do caminho A descartada pela D1 do @po; removida.)

## Dev Agent Record

Executor: Quinn (@qa), 2026-12-06, worktree `local/b45` sobre `bc6a318`. Evidências fora do repositório em `/tmp/claude-0/s/414586641564/scratchpad/qa-b45/`.

### Medição (AC1, D3)

- Base: `bc6a318` (`origin/main` na cópia local; o worktree em `10a30fe` só acrescenta esta story). Remoto não consultado.
- 1 execução de `npm test`, de `web/`, Node 22.23.5, antes de editar: exit 0, 1147 testes, 1147 passam, 0 falham (`qa-conferencia.log`). `coverage/coverage-summary.md` copiado para `qa-summary-conferencia.md`: md5 `c74ef5f0ee3fb13a4153e7a9a1cc3700`, `cmp` igual ao `summary1.md`. lcov em `qa-lcov-conferencia.info`.
- **Nenhuma diferença** em relação à tabela de "O que já existe": `src/lib/**` 94,04 / 93,21 / 93,96 e `src/app/api/**` 91,85 / 85,93 / 95,12. Piso novo pela regra: 93/92/92 e 91/84/94.
- `storage.ts` no lcov da conferência (`storage-pares.txt`): 49 registros; `parseLcov` escolhe 748/705, 69/51, 171/145; três primeiros pares por FNH 69/51, 71/50, 69/50; por BRH 171/145, 128/82, 122/77 (iguais aos do RISK-RF13-03).

### Edição (AC2 a AC8), commit `665e156`

- `web/tests/coverage-floor.json`: `src/lib/**` `linhasEscopoInteiro` 90 → 93 e `branches` 90 → 92; `src/app/api/**` `branches` 78 → 84 e `funcoes` 93 → 94; entrada nova no fim do `historico` (2026-12-06, `REL-FIX-014`, `@qa`, `final`, sem `motivoBaixa`). O `git diff -U0` mostra o fecho como `    },` acrescentado depois da linha 126 (o `    }` antigo vira o fecho da entrada nova); é a mesma mudança que a AC4 descreve.
- `web/tests/unit/coverage-floor.test.ts`: só `:241` (comentário) e `:242` (`[93, 92, 92]` e `[91, 84, 94]`).
- Conferência por programa (`ac4-ac7-conferencia.txt`): as 8 entradas antigas do `historico` iguais às de `bc6a318`, na mesma ordem; `porArquivo` igual (11 entradas); `schema`, `fase`, `decididoPor`, `fonte`, `lcov`, `excluir` e `exigirTodosCarregados` iguais; nenhuma métrica baixou; `valores` da entrada nova iguais a `escopos`; `checkCoverageFloorHistory` → `[]`.

### Prova de que o piso novo morde (AC9)

Script próprio (`ac9-scripts/mutar_qa.py`, com `python3 -I`; não reaproveita os arquivos do @po). Cópias em `ac9/`, cada uma mudando um total de um registro com um único `SF:`, fora de `porArquivo` e das exclusões; a mutação tira a folga + 1, o controle tira a folga. Em `web/`: `node scripts/check-coverage-floor.mjs [--config <ac9/piso-antigo.json>] --lcov <cópia> --summary <ac9/out/…>`; `piso-antigo.json` = `git show bc6a318:web/tests/coverage-floor.json`. Códigos em `ac9/exits.txt`.

| Cópia | Mutação | Piso antigo | Piso novo | Mensagem com o piso novo |
|---|---|---:|---:|---|
| `base` | nenhuma | 0 | 0 | — |
| `m1-lib-linhas` | `photo-intake.ts` LH 462 → 321 (−141) | 0 | 1 | `- src/lib/**: linhasEscopoInteiro 93.00% abaixo do piso 93%` (12646/13598 = 92,9996%) |
| `c1-lib-linhas-folga` | LH 462 → 322 (−140) | 0 | 0 | — (93,01%) |
| `m2-lib-branches` | `photo-intake.ts` BRH 176 → 133 (−43) | 0 | 1 | `- src/lib/**: branches 91.97% abaixo do piso 92%` |
| `c2-lib-branches-folga` | BRH 176 → 134 (−42) | 0 | 0 | — (92,00%) |
| `m3-api-branches` | `api/lab/export/route.ts` BRH 90 → 77 (−13) | 0 | 1 | `- src/app/api/**: branches 83.96% abaixo do piso 84%` |
| `c3-api-branches-folga` | BRH 90 → 78 (−12) | 0 | 0 | — (84,11%) |
| `m4-api-funcoes` | `api/cron/cleanup-storage/route.ts` FNF 1 → 4, FNH 1 → 3 (41/44) | 0 | 1 | `- src/app/api/**: funcoes 93.18% abaixo do piso 94%` |

Os controles confirmam por execução a folga da tabela "Folga depois da subida": 140 linhas e 42 branches em `src/lib/**`, 12 branches em `src/app/api/**`. Observação (INFO-B45-06 no gate): em `m1` a mensagem arredonda 92,9996% para "93.00%"; o veredito está certo, só a mensagem confunde. Fora do escopo (não mexer em `web/scripts/`).

### Gate de saída (AC10, AC11)

Da raiz, depois do commit de configuração: `npm run lint` exit 0 (sem aviso); `npm run typecheck` exit 0; `npm test` exit 0, 1147/1147, linha `src/lib/**` `83/89 | 94.04% | 93% | 93.21% | 92% | 93.96% | 92%`, linha `src/app/api/**` `21/21 | 91.85% | 91% | 85.93% | 84% | 95.12% | 94%`, "Piso de cobertura: OK."; `npm run check:migrations` exit 0, "Migration integrity PASS: 45 active file(s)" (`gate-*.log`, `gate-exits.txt`). `git diff --name-only bc6a318` ao fim: os dois arquivos de teste, esta story e o gate.

### Limites

- Executor e revisor são o mesmo agente (LIM-B45-01 no gate); a conferência independente fica com o orquestrador (lista no gate).
- Não houve CI do PR (AC12, do orquestrador). Não testei outras versões do Node nem uma execução com o par de `storage.ts` trocado. CodeRabbit indisponível aqui (só no WSL do dono).

## File List

| Arquivo | Mudança |
|---|---|
| `web/tests/coverage-floor.json` | `escopos` com os valores novos; entrada nova no fim do `historico` (2026-12-06, `REL-FIX-014`, `@qa`, `final`) |
| `web/tests/unit/coverage-floor.test.ts` | Só `:241-242`: valores e comentário do teste "AC3: tests/coverage-floor.json é válido…" |
| `docs/stories/REL-FIX-014.piso-de-cobertura-sobe-para-o-medido-depois-da-juncao-dos-registros.md` | Esta story |
| `docs/qa/gates/REL-FIX-014-piso-de-cobertura-sobe-para-o-medido-depois-da-juncao-dos-registros.yml` | Gate (criado pelo @qa na execução) |

## Registro do @sm

- Rascunho redigido pelo @sm (River) em 2026-12-06 a partir de `docs/plano-conclusao-2026-12.md:105`, da `REL-FIX-013` (modelo de formato e origem do item B-45), de `docs/qa/estrategia-de-testes-e-cobertura.md:204-216`, de `web/tests/coverage-floor.json`, de `web/scripts/lib/coverage-floor.mjs:340-385` e de `web/tests/unit/coverage-floor.test.ts:228-244`, com as medições do orquestrador em `qa-b45/`. Identificador `REL-FIX-014` escolhido por não existir em nenhum ramo local ou remoto no momento da redação.
- `[AUTO-DECISION]` `por` da entrada nova `"@qa"` → a §3.5 diz que o @qa sobe o piso e a entrada da `ITER-004` assina assim (reason: padrão do arquivo; D2 confirma com o @po).
- `[AUTO-DECISION]` A prova de que o piso morde mira linhas e branches de `src/lib/**` (e métricas do caminho B), não funções de `src/lib/**` → o piso de funções de `src/lib/**` não muda (92), então não há janela entre antigo e novo para provar (reason: aritmética da tabela de regra).
- `[AUTO-DECISION]` O teste `coverage-floor.test.ts:242` entra no escopo de edição, só nessa linha e no comentário → ele fixa o valor antigo e reprova assim que o piso sobe; deixá-lo sem mudar quebraria `npm test` (reason: conferido por leitura).
- Pergunta de escopo (A ou B) deixada para o @po com recomendação (B), sem decidir por ele.
- Não conferido: execução de qualquer comando desta story; totais absolutos de `bc6a318`; mutação do AC9; efeito de outra versão do Node. Nenhum código de produção ou de teste foi escrito.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho a partir do item B-45 do plano, com a regra aplicada à medida de `bc6a318` (local e CI), folga aproximada, riscos, e pergunta de escopo (A ou B) para o @po | River (@sm) |
| 2026-12-06 | 0.2 | Validação: **GO 8/10**, `Draft` → `Ready`. D1 → caminho B (`src/lib/**` 93/92/92, `src/app/api/**` 91/84/94); D2 → `por` `"@qa"`; D3 → 1 execução se a base for `bc6a318`, 6 e CI se a `main` andou em `web/`. Folga refeita com o lcov de `bc6a318`; AC1, AC2, AC4, AC9, AC10 e AC11 revistos (AC9 com ensaio das 4 métricas que sobem); riscos corrigidos (RISK-RF13-03, RISK-B45-04) e RISK-B45-05 novo; referências de linha corrigidas | Pax (@po) |
| 2026-12-06 | 0.3 | Execução pelo @qa: conferência da D3 em `bc6a318` (resumo idêntico ao `summary1.md`); piso `src/lib/**` 93/92/92 e `src/app/api/**` 91/84/94 com entrada nova no `historico` e teste AC3 atualizado (commit `665e156`); AC9 com 4 mutações e 3 controles fora do repositório; lint, typecheck, test (1147/1147) e `check:migrations` verdes; gate **PASS**; `Ready` → `InReview` | Quinn (@qa) |
| 2026-12-06 | 1.0 | AC12. PR #71 mesclado (`b4c675f`); CI do PR: run `47698707833` (`pull_request`, cabeça `1519370`, tentativa 1, Node 22.18.0): 12 jobs success e 1 skipped; no "Quality Gates", `src/lib/**` 83/89, 94.04%, 93.21% e 93.96% contra o piso 93/92/92, e `src/app/api/**` 21/21, 91.85%, 85.93% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 178 passed e 4 skipped, os três "E2E Smoke" 3 passed cada, sem teste instável nem repetido; nenhum artefato `playwright-*`. run `47699512524` (`push`, `main` em `b4c675f`, tentativa 1): 12 jobs success e 1 skipped, as mesmas duas linhas de cobertura e "Piso de cobertura: OK."; "E2E Public" 178 passed e 4 skipped, os três "E2E Smoke" 3 passed cada, sem teste instável nem repetido; Vercel "Deployment has completed". Plano atualizado (B-45 Concluída, B-48 criada). Status: Done | orquestrador (@devops) |
