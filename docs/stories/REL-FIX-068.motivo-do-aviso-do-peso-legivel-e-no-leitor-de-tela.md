# REL-FIX-068: Controle de peso: o spec prova que o motivo do aviso é legível e chega ao leitor de tela

**Status:** Done (2026-12-09; mesclada pelo PR #137, merge `03b4da1`; gate do `@qa` PASS; CI do PR: run `48388755075` (`pull_request`, cabeça `7970729`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2264 testes, "Piso de cobertura: OK."; "E2E Public" 224 passed e 4 skipped, os 8 testes de `weight-history-safety.spec.ts` na primeira tentativa; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** reforço de teste de navegador (SDC) · **Data:** 2026-12-09
**Origem:** item **B-94** do plano; achados **TEST-RF37-01** e **TEST-RF37-02** (low) do gate da `REL-FIX-037` (`docs/qa/gates/REL-FIX-037-controle-de-peso-limpar-tudo-avisa-e-aviso-a-vista.yml`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** **0,05 d**
**Dependência:** `B-85` (`REL-FIX-037`), já mesclada. Árvore do levantamento: `origin/main` em `5d6cf7c`, worktree `wt/b94`, branch `local/b94`.
**Sem banco, sem migration, sem rota, sem código de aplicação.** Só `web/tests/e2e/weight-history-safety.spec.ts`.

## Problema

Quando o navegador recusa gravar ou apagar o histórico de peso, a ferramenta mostra um bloco `role="alert"` com um título e, num `div` filho, o motivo (`ControlePesoTool.tsx:507-515`). O spec da `REL-FIX-037` mede que o aviso está "visível e legível" na função `esperarAvisoLegivel` (`weight-history-safety.spec.ts:143-153`): `toBeVisible` do bloco e do parágrafo do motivo, mais uma caixa maior que 50 por 10 px. Essa medida **não pega** formas de esconder o texto no filho do bloco, nem o que o leitor de tela recebe:

- `opacity-0` no `div` filho (o `toBeVisible` do Playwright não olha opacidade);
- `max-h-0 overflow-hidden` no `div` filho (a caixa do parágrafo continua com tamanho);
- `text-transparent` no parágrafo do motivo (a caixa não muda);
- o filho fora da tela, `absolute -left-[9999px]`;
- `aria-hidden` no filho (`getByText` e a caixa medem o DOM, não a árvore de acessibilidade): o alerta seria anunciado sem título nem motivo.

Nenhuma dessas formas existe no código. É a mesma família do TEST-RF34-04, agora no filho do bloco. O reforço da `REL-FIX-034` (AC13) só proíbe essas classes no próprio bloco.

## Medido hoje (execução do `@sm`, em cópia fora da árvore)

`origin/main` `5d6cf7c`, spec inteiro, Chromium (canal `chrome`), `--workers=1 --trace off`, `next dev --webpack` só na cópia (com `node_modules` por link simbólico o Turbopack não sobe).

- **Linha de base:** 8/8 verdes.
- **Seis mutantes em `ControlePesoTool.tsx`, um por vez:** os seis passam, **8/8 verdes em cada um** (tabela abaixo). Lint, typecheck e `npm test` com os mutantes: não reexecutados por mim; o gate da `REL-FIX-037` registra que passam.
- **Protótipo da medida nova** (só na cópia, apagada): com `elementFromPoint` no centro da caixa, opacidade computada até o bloco, cor computada do parágrafo e `toMatchAriaSnapshot`, o spec fica 8/8 no código de hoje (3 rodadas seguidas) e **falha nos seis mutantes** (2 testes vermelhos por mutante; 1 nos M4 e M6 em rodadas em que o mutante só atinge um dos dois fluxos). Não isolei qual verificação mata qual mutante.

### Armadilhas que o protótipo expôs (o `@dev` precisa tratar)

1. **Faixa de cookies cobre o rodapé da janela** (1280 x 720 por padrão do projeto). Depois de clicar na última linha, o aviso fica abaixo da dobra. Com `scrollIntoViewIfNeeded` o texto para na borda inferior, **debaixo da faixa**, e `elementFromPoint` devolve o parágrafo da faixa (falso vermelho no AC8 do código limpo). Rolar com `scrollIntoView({ block: 'center', behavior: 'instant' })` dentro do `evaluate` resolveu.
2. **`behavior: 'instant'` é necessário:** com o padrão a rolagem é suave e a medida lê a caixa ainda em movimento (`top` de -1550 px, `elementFromPoint` nulo).
3. **A cor computada vem em `oklch(...)`** (Chrome), não em `rgb`. A prova de "não transparente" tem de tratar alfa em `rgba(..., 0)` **e** em `oklch(... / 0)` / `color(... / 0)`, ou comparar com o alfa lido de forma independente do formato.

## Critérios de Aceitação

Texto do plano (B-94) mantido; os ACs abaixo são a decomposição testável. AC2, AC3, AC5, AC6 e AC9 com a redação do `@po` (ver "Decisões do `@po`", que prevalecem).

- [x] **AC1.** `esperarAvisoLegivel` confere que o elemento no centro da caixa do parágrafo do motivo, achado por `document.elementFromPoint` depois de rolar o motivo para o centro da janela sem animação, é o próprio parágrafo ou um descendente dele (pega `max-h-0 overflow-hidden` e o filho fora da tela).
- [x] **AC2.** Confere que a opacidade computada do parágrafo, multiplicada pela dos ancestrais até o bloco `role="alert"`, é maior que **0,5** (limiar fixado pelo `@po`, D2) (pega `opacity-0` no filho).
- [x] **AC3.** Confere que a cor computada do texto do motivo não é transparente (alfa maior que zero, lido de forma independente da sintaxe: `rgb`/`rgba`, `oklch(... / a)`, `color(... / a)` e a palavra `transparent`; por exemplo pintando a cor computada num `canvas` 1 x 1 e lendo o alfa do pixel, D3) (pega `text-transparent`).
- [x] **AC4.** Confere com `toMatchAriaSnapshot` que o bloco expõe à árvore de acessibilidade um alerta com o título e o texto do motivo (pega `aria-hidden` no filho).
- [x] **AC5.** Os oito mutantes da tabela (os seis do gate, Q03 e Q04 nas duas variantes) morrem no spec, cada um sozinho, **com o servidor de produção subindo depois da edição**: `next build` da cópia com o mutante aplicado e `PLAYWRIGHT_USE_PRODUCTION_SERVER=1 PLAYWRIGHT_REUSE_EXISTING_SERVER=0`, `--project=chromium --workers=1 --retries=0 --trace off`, porta própria; nunca recompilação a quente nem servidor reaproveitado. Arquivo restaurado (md5 conferido) depois de cada um.
- [x] **AC6.** Os 8 testes existentes do spec seguem verdes **sem afrouxar** (nenhuma linha removida, `toBeVisible` e a caixa de 50 por 10 px mantidos, nenhum `skip`, `only`, `retry` ou espera fixa nova). **Estabilidade, tolerância zero no código de hoje:** (i) contra o build de produção (como o job "E2E Public"), `--project=chromium --workers=1 --retries=0 --repeat-each=10`: **80/80**, zero falha; (ii) `next dev` (`--webpack` se o Turbopack não subir na cópia), 3 rodadas seguidas com `--retries=0`: 8/8 cada. Uma falha em qualquer rodada volta à T2 (não se repete a rodada para "passar"). Todos os usos de `esperarAvisoLegivel` (AC7 e AC8) ganham a medida por estarem na função.
- [x] **AC7.** Sem mudar código de aplicação, cálculo, validação nem a homologação "Liberada" (`docs/clinical/` sem diff), e **sem trava nova por AST** (guardrail de código-fonte): o reforço é de navegador.
- [x] **AC8.** `lint`, `typecheck` e `test` verdes na raiz ("Piso de cobertura: OK."); `web/tests/e2e-groups.json` e `playwright.config.ts` sem diff (o spec já está no grupo).
- [x] **AC9.** Cada verificação nova tem mensagem própria no `expect` (por exemplo `'AC1: ...'` a `'AC4: ...'`), e o Dev Agent Record traz a **tabela de isolamento**: por mutante, quais testes ficaram vermelhos e a mensagem da verificação que falhou primeiro. Cada uma das quatro verificações (AC1 a AC4) tem de ser a que falha em pelo menos um mutante; uma verificação que não mata nenhum mutante sozinha é relatada, não removida.

## Mutantes que os testes novos precisam matar (6 do gate, em 8 variantes)

Todos em `web/src/components/ferramentas/ControlePesoTool.tsx`, no `div` filho (linha 510) ou no parágrafo do motivo (linha 512), condicionais à confirmação aberta (`confirmDeletar !== null` para excluir, `confirmLimpar` para limpar). Ids Q do gate entre parênteses. Resultado de hoje (`@sm`, `next dev`): **todos vivos (8/8)**. O gate define o Q03 com a confirmação de **excluir** aberta e o Q04 com a de **limpar** aberta; o `@sm` mediu os dois com a condição dos dois fluxos. Correção do `@po` (C1): entram as duas variantes (a, a do gate; b, a do `@sm`).

| # | Mutação | Fluxo atingido | Hoje | Quem deve matar |
|---|---|---|---|---|
| M1a (Q03, do gate) | `aria-hidden` no `div` filho | só excluir (`confirmDeletar !== null`) | não medido pelo `@sm` | AC4 |
| M1b (Q03) | `aria-hidden` no `div` filho | excluir e limpar (condição `confirmDeletar !== null \|\| confirmLimpar`) | vivo | AC4 |
| M2a (Q04, do gate) | `opacity-0` no `div` filho | só limpar (`confirmLimpar`) | não medido pelo `@sm` | AC2 |
| M2b (Q04) | `opacity-0` no `div` filho | excluir e limpar | vivo | AC2 |
| M3 (Q05) | `max-h-0 overflow-hidden` no `div` filho | idem | vivo | AC1 |
| M4 (Q06) | `text-transparent` no parágrafo do motivo | só limpar (`confirmLimpar`) | vivo | AC3 |
| M5 (Q11) | `absolute -left-[9999px]` no `div` filho | excluir e limpar | vivo | AC1 |
| M6 (Q16) | `text-transparent` no parágrafo do motivo | só excluir (`confirmDeletar !== null`) | vivo | AC3 |

Definição usada na medição: o `div` filho passa a `<div aria-hidden={cond || undefined}>` (M1) ou `<div className={cond ? "opacity-0" : undefined}>` (M2, e com `max-h-0 overflow-hidden` em M3, `absolute -left-[9999px]` em M5), com `cond = confirmDeletar !== null || confirmLimpar` (em M1a, `cond = confirmDeletar !== null`; em M2a, `cond = confirmLimpar`); o parágrafo do motivo ganha `${confirmLimpar ? "text-transparent" : ""}` (M4) ou `${confirmDeletar !== null ? "text-transparent" : ""}` (M6) na `className`. O `@dev` refaz a medição em cópia (restaurar o arquivo depois de cada um), do jeito do AC5, e registra a tabela do AC9.

## Tarefas

- [x] **T1 (vermelho).** Em cópia fora da árvore (`git archive` de `web/` **e** `supabase/`, sem o `supabase/` o `next build` falha no typecheck; `node_modules` por link para o do repositório principal; `next build --webpack` se o Turbopack recusar a raiz), aplicar os oito mutantes um por vez e rodar o spec de hoje do jeito do AC5: confirmar os oito vivos.
- [x] **T2 (verde).** Reforçar `esperarAvisoLegivel` (AC1 a AC4), tratando as três armadilhas acima. Spec limpo 8/8.
- [x] **T3.** Refazer os oito mutantes contra o spec novo, do jeito do AC5: todos vermelhos. Tabela de isolamento do AC9.
- [x] **T4.** Estabilidade do AC6 (80/80 no build de produção e 3 rodadas em `next dev`, sempre `--retries=0`). `lint`, `typecheck`, `test` da raiz. Marcar checkboxes, File List e Change Log. Encerrar os servidores próprios e apagar a cópia.

## Riscos

- **Falso vermelho por sobreposição** (faixa de cookies, cabeçalho fixo): tratado pela rolagem centralizada e instantânea; se o `@dev` achar outra sobreposição, medir antes de afrouxar qualquer verificação.
- **Instabilidade:** o relógio falso (`page.clock`) já é instalado; a medida nova não deve usar espera fixa. Se uma rodada falhar, relatar, não repetir.
- **`toMatchAriaSnapshot` e texto do motivo:** os dois textos são constantes do spec (`TEXTO_GRAVACAO`, `TEXTO_APAGAR`), sem dado clínico nem PII.
- **Fora do Chromium:** o spec só roda no projeto `chromium`; não há medida em outros navegadores.
- **Navegador do CI diferente do local:** o CI usa o Chromium da imagem do Playwright (sem `channel`); aqui só o canal `chrome` roda (o `chromium_headless_shell` da versão do Playwright não está instalado, medido pelo `@po`). A primeira medida no Chromium do CI é a do PR (COND do gate).

## Fora de escopo

- Código de aplicação, inclusive o `ControlePesoTool.tsx` (os mutantes só existem em cópia).
- Travar essas classes por AST ou por leitura de código-fonte.
- O aviso fora da vista depois de "Confirmar" na última linha (AC11 condicional da `REL-FIX-037`, pergunta ao dono sem resposta) e o reanúncio no salvar (B-91).
- Que o leitor de tela de fato fale: não é mensurável no Playwright; a árvore de acessibilidade é o limite.
- Plano e `docs/STATUS.md`: quem edita é o orquestrador.

## File List prevista

| Arquivo | Mudança |
|---|---|
| `web/tests/e2e/weight-history-safety.spec.ts` | `esperarAvisoLegivel` ganha as quatro verificações (AC1 a AC4); nenhuma linha existente removida |
| `docs/stories/REL-FIX-068.motivo-do-aviso-do-peso-legivel-e-no-leitor-de-tela.md` | checkboxes, Dev Agent Record, File List real, Change Log |

## Decisões do `@po` (2026-12-09; prevalecem sobre os ACs, os mutantes e as tarefas do `@sm`)

Conferido por execução pelo `@po` em cópia fora da árvore (`git archive` de `web/` e `supabase/` da `53565f4`, `node_modules` por link, porta 3894 própria; servidor encerrado e cópia apagada ao fim), com um protótipo próprio da medida em `esperarAvisoLegivel` (rolagem `scrollIntoView({ block: 'center', behavior: 'instant' })`, `elementFromPoint` no centro, opacidade acumulada até o `role="alert"`, alfa da cor por `canvas` 1 x 1 e `toMatchAriaSnapshot` com título e motivo). **Build de produção** (`next build --webpack`; o Turbopack recusa a raiz da cópia com `node_modules` por link) e `PLAYWRIGHT_USE_PRODUCTION_SERVER=1`, canal `chrome`, `--workers=1 --retries=0`.

**O que o `@po` conferiu**

- **Spec limpo com o protótipo:** `--repeat-each=3` 24/24 e, com novo build, `--repeat-each=10` **80/80**, zero falha.
- **Oito mutantes, cada um com novo `next build` depois da edição** (servidor subindo depois, sem recompilação a quente), md5 do componente restaurado igual ao do worktree. Testes vermelhos e verificação que falhou:

| Mutante | Vermelhos | Verificação que falhou |
|---|---|---|
| M1a (Q03, só excluir) | AC7 (1) | AC4 (`toMatchAriaSnapshot`) |
| M1b (Q03, dois fluxos) | AC7 e AC8 (2) | AC4 |
| M2a (Q04, só limpar) | AC8 (1) | AC2 (opacidade) |
| M2b (Q04, dois fluxos) | AC7 e AC8 (2) | AC2 |
| M3 (Q05) | AC7 e AC8 (2) | AC1 (`elementFromPoint`) |
| M4 (Q06, limpar) | AC8 (1) | AC3, cor `rgba(0, 0, 0, 0)` |
| M5 (Q11) | AC7 e AC8 (2) | AC1 |
| M6 (Q16, excluir) | AC7 (1) | AC3, cor `rgba(0, 0, 0, 0)` |

- Cada uma das quatro verificações é a primeira a falhar em pelo menos um mutante: nenhuma é redundante com a ordem AC1, AC2, AC3, AC4.
- **Não executado pelo `@po`:** o Chromium da imagem do CI (headless shell não instalado aqui), o grupo `public` inteiro, `next build` com Turbopack, `lint`/`typecheck`/`npm test` com o protótipo (o protótipo não vai para a árvore; o `@dev` escreve a versão dele).

**Decisões**

- **D1. (a) Escopo → a medida cabe no "só teste" e é a que a linha B-94 pede.** As quatro verificações moram em `esperarAvisoLegivel`, no spec, e são as que o critério da linha cita como exemplo; a rolagem para o centro é efeito do teste, não do app. Nada de AST, nada de código de aplicação.
- **D2. Limiar da opacidade → 0,5 fixo** (o `@sm` sugeria; hoje é 1, `opacity-0` dá 0).
- **D3. Alfa da cor → independente do formato.** Medido: no build de produção o `text-transparent` sai `rgba(0, 0, 0, 0)`; a cor normal pode sair em `oklch` (armadilha 3 do `@sm`). Uma leitura que só entenda `rgba` passa a depender do formato do navegador; o `canvas` 1 x 1 funcionou nos dois casos.
- **D4. (b) Estabilidade → AC6 e AC5 reescritos.** O CI roda contra o build de produção com `--workers=1` e `retries: 2`; uma repetição verde num teste novo esconde instabilidade. Por isso: 80/80 no build de produção com `--retries=0` e mutantes medidos com servidor de produção subindo depois da edição. Medir só em `next dev` (como o `@sm`) não basta.
- **D5. (c) Tabela de isolamento → exigida (AC9).** Custo baixo (a mensagem do `expect` já identifica a verificação) e é o que prova que cada verificação nova serve para algo e que o `@qa` pode refazer mutante a mutante.

**Correções do `@po`**

- **C1. Mutantes do gate fiéis:** Q03 (só excluir) e Q04 (só limpar) entram como M1a e M2a; as variantes do `@sm` ficam como M1b e M2b. Oito no total.
- **C2. Cópia para o build:** `git archive` de `web/` e `supabase/` (sem `supabase/`, o `next build` falha no typecheck de `tests/unit/parse-laudo-contracts.test.ts`, medido).
- **C3. Pasta do `@sm`:** `/tmp/claude-0/s/745113839148/scratchpad/b94-sm/` ainda existe com o `mut.py` (a cópia `cp/` foi apagada); não é do `@po` e ficou intacta.

`[AUTO-DECISION]` Exigir a tabela de isolamento → sim (motivo: barata, mede a utilidade de cada verificação e torna o gate reprodutível).
`[AUTO-DECISION]` Repetição exigida → `--repeat-each=10` no build de produção (motivo: o gate da `REL-FIX-037` usou 80 execuções; 10 x 8 testes dá a mesma ordem, ~3 min medidos).
`[AUTO-DECISION]` Variantes do gate e do `@sm` → as duas (motivo: a linha nomeia os mutantes do gate; as do `@sm` já foram medidas e custam só dois builds).

## Validação do `@po` (checklist de 10 pontos, `validate-next-story`)

| # | Ponto | Resultado |
|---|---|---|
| 1 | Título claro e objetivo | OK |
| 2 | Descrição completa (arquivo:linha conferidos: `ControlePesoTool.tsx:507-515`, spec `:143-153`) | OK |
| 3 | ACs testáveis | OK depois de D2, D3 e AC9 |
| 4 | Escopo (só o spec; fora de escopo explícito) | OK |
| 5 | Dependências (B-85 mesclada; base `5d6cf7c`) | OK |
| 6 | Estimativa (0,05 d; o protótipo cabe em ~25 linhas) | OK |
| 7 | Valor (fecha TEST-RF37-01 e 02) | OK |
| 8 | Riscos | OK, com o risco do navegador do CI acrescentado |
| 9 | Critério de pronto e estabilidade | Parcial no rascunho: estabilidade só em `next dev` e "se o ambiente permitir"; corrigido em AC5 e AC6 |
| 10 | Alinhamento com a linha B-94 e o gate | Parcial no rascunho: Q03 e Q04 com condição diferente da do gate e sem isolamento; corrigido em C1 e AC9 |

**Nota: 8/10. GO.** Status: Draft → Ready. Confiança alta: protótipo do `@po` 80/80 no build de produção e os oito mutantes vermelhos, cada verificação matando ao menos um.

- Executor `@dev`, gate `@qa` (prática das stories `REL-FIX`; campos `executor`/`quality_gate` do template não usados). CodeRabbit: CLI só no WSL do dono, não exigido.
- Segurança: só teste de navegador, textos constantes do spec e registros sintéticos; sem PII, rota, banco ou migration.
- `.aiox/accumulated-context.md`: não fornecido; coerência conferida com o gate e a story da `REL-FIX-037`.

## Texto proposto para o plano

Acrescentar à linha B-94, depois de "Baixa prioridade": ` Story `REL-FIX-068` (Ready, GO 8/10 do `@po`); seis mutantes medidos vivos em 2026-12-09 (8/8 verdes cada); protótipo do `@po` 80/80 no build de produção sem repetição e mata os seis (Q03 e Q04 também na condição do gate), cada verificação nova matando ao menos um; armadilhas: faixa de cookies cobre o rodapé, rolagem suave e cor em `oklch`.` (sem barras novas).

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-09 | `@sm` (River) | Rascunho (Draft) do item B-94: mutantes medidos vivos no código de hoje e protótipo da medida em cópia. |
| 2026-12-09 | `@po` (Pax) | Validated GO (8/10) — Status: Draft → Ready. AC2, AC3, AC5, AC6 reescritos, AC9 novo (isolamento), Q03 e Q04 na condição do gate (C1); protótipo e oito mutantes medidos no build de produção. |
| 2026-12-09 | `@dev` (Dex) | Implementada (commit `0202098`): `esperarAvisoLegivel` com AC1 a AC4; oito mutantes vivos no spec antigo e mortos no novo (build de produção refeito a cada um); 80/80 no build de produção e 3 x 8/8 em `next dev`; lint, typecheck e `npm test` (2248) verdes. Status: Ready → Ready for Review. |
| 2026-12-09 | orquestrador (`@devops`) | PR #137 mesclado (`03b4da1`); CI do PR: run `48388755075` (`pull_request`, cabeça `7970729`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2264 testes, "Piso de cobertura: OK."; "E2E Public" 224 passed e 4 skipped, os 8 testes de `weight-history-safety.spec.ts` na primeira tentativa; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48390546008` (`push`, `03b4da1`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2264 testes, "Piso de cobertura: OK.", "E2E Public" 224 passed e 4 skipped; Vercel: deployment de Production `8420983468` success (19:50 UTC) no commit. Plano atualizado (B-94 concluída); Status: Ready for Review → Done |

## File List (real)

| Arquivo | Mudança |
|---|---|
| `web/tests/e2e/weight-history-safety.spec.ts` | `esperarAvisoLegivel` ganha as quatro verificações (AC1 a AC4); `git diff --stat`: 41 inserções, 0 remoções |
| `docs/stories/REL-FIX-068.motivo-do-aviso-do-peso-legivel-e-no-leitor-de-tela.md` | Status, checkboxes, Dev Agent Record, File List, Change Log |

Sem diff em `web/src`, `docs/clinical/`, `web/tests/e2e-groups.json`, `web/playwright.config.ts` e `supabase/`.

## Dev Agent Record

**Agente:** `@dev` (Dex) · **Modo:** YOLO · **Base:** `621f935` (story Ready) sobre `5d6cf7c`.

### Implementação

Uma única chamada `motivo.evaluate(...)` depois das verificações antigas (mantidas sem mudança): `scrollIntoView({ block: 'center', behavior: 'instant' })`, `document.elementFromPoint` no centro do retângulo e `paragrafo.contains(...)` (AC1); produto de `getComputedStyle(el).opacity` do parágrafo até o ancestral `role="alert"`, inclusive (AC2, limiar 0,5 do D2); cor computada pintada num `canvas` 1 x 1 e alfa lido do pixel (AC3, D3). Para não ler um alfa falso quando o `canvas` recusa a sintaxe da cor (a atribuição inválida mantém o `fillStyle` anterior, preto opaco), o `fillStyle` recebe antes uma sentinela `#010203`; se continuar igual a ela, o alfa vira -1 e o AC3 falha, com a cor computada na mensagem. Depois, `toMatchAriaSnapshot` do bloco (AC4): `alert` com `paragraph` do título e `paragraph` do motivo (valores por `JSON.stringify` das constantes do spec). Cada `expect` com mensagem `AC1:` a `AC4:`. Sem espera fixa, `skip`, `only` nem `retry`; `toMatchAriaSnapshot` usa o tempo padrão do `expect`, como os demais.

`[AUTO-DECISION]` Sentinela no `canvas` → sim (motivo: sem ela, uma cor que o `canvas` não entenda daria alfa 255 e o AC3 passaria em silêncio). Limite conhecido: uma cor computada exatamente `rgb(1, 2, 3)` seria lida como recusada (falso vermelho, nunca falso verde).

### Ambiente da medição

- Cópia fora da árvore: `git archive HEAD web supabase` do worktree em `/tmp/claude-0/s/745113839148/scratchpad/b94-dev/cp/`, `web/node_modules` por link simbólico para o do repositório principal; apagada ao fim.
- Build: `next build --webpack` (só na cópia), `.next` apagado antes de cada build; servidor `next start` subido pelo `webServer` do Playwright com `PLAYWRIGHT_USE_PRODUCTION_SERVER=1 PLAYWRIGHT_REUSE_EXISTING_SERVER=0 PORT=3294`; `--project=chromium --workers=1 --retries=0 --trace off`. Nenhuma recompilação a quente nas medidas de mutante.
- Navegador: canal `chrome` (padrão local do `playwright.config.ts`), `/usr/bin/google-chrome`, "Google Chrome for Testing 158.0.8127.88"; Playwright 1.61.1. `~/.cache/ms-playwright` não existe aqui, então o Chromium/headless shell do Playwright (o do CI) **não foi executado**.
- md5 do `ControlePesoTool.tsx` do worktree: `ca4ae01ebeab69f317eb89d263dc2c40`; conferido igual na cópia depois de cada uma das 18 execuções (2 limpas e 16 de mutante).
- O log do servidor de produção mostra erros do `middleware` (sem variáveis do Supabase na cópia); não afetaram a página pública da ferramenta.

### T1 (spec de hoje, `5d6cf7c`) — build de produção refeito por mutante

| Execução | Resultado |
|---|---|
| Código limpo | 8/8 verdes |
| M1a, M1b, M2a, M2b, M3, M4, M5, M6 (cada um com `next build` novo) | **8/8 verdes em cada um: os oito vivos** |

### T2/AC6 — estabilidade do spec novo no código de hoje

- (i) Build de produção, `--repeat-each=10 --retries=0`: **80/80**, zero falha (1,7 min).
- (ii) `next dev --webpack` (servidor próprio na porta 3294, `.next` apagado antes, encerrado depois), 3 rodadas seguidas `--retries=0`: **8/8, 8/8, 8/8**.
- Nenhuma rodada repetida.

### T3/AC5 e AC9 — tabela de isolamento (spec novo, build de produção refeito por mutante)

| Mutante | Resultado | Testes vermelhos | Verificação que falhou primeiro (mensagem) |
|---|---|---|---|
| M1a (Q03, `aria-hidden`, só excluir) | 1 falhou, 7 passaram | AC7 (excluir) | `AC4: a árvore de acessibilidade expõe o alerta com o título e o motivo` |
| M1b (Q03, `aria-hidden`, dois fluxos) | 2 falharam, 6 passaram | AC7 e AC8 | AC4 nos dois |
| M2a (Q04, `opacity-0`, só limpar) | 1 falhou, 7 passaram | AC8 (limpar) | `AC2: a opacidade acumulada do motivo até o bloco role="alert" é maior que 0,5` |
| M2b (Q04, `opacity-0`, dois fluxos) | 2 falharam, 6 passaram | AC7 e AC8 | AC2 nos dois |
| M3 (Q05, `max-h-0 overflow-hidden`) | 2 falharam, 6 passaram | AC7 e AC8 | `AC1: o centro do motivo mostra o próprio motivo (nem recortado, nem fora da tela, nem coberto)` nos dois |
| M4 (Q06, `text-transparent`, só limpar) | 1 falhou, 7 passaram | AC8 | `AC3: a cor do texto do motivo não é transparente (cor computada rgba(0, 0, 0, 0))` |
| M5 (Q11, `absolute -left-[9999px]`) | 2 falharam, 6 passaram | AC7 e AC8 | AC1 nos dois |
| M6 (Q16, `text-transparent`, só excluir) | 1 falhou, 7 passaram | AC7 | AC3, cor `rgba(0, 0, 0, 0)` |

Os oito mortos; cada uma das quatro verificações é a primeira a falhar em ao menos um mutante (AC1: M3, M5; AC2: M2a, M2b; AC3: M4, M6; AC4: M1a, M1b). Nenhuma verificação sem mutante. Resultado igual ao do protótipo do `@po`.

### Gate de saída (raiz do worktree)

- `npm run lint`: verde. `npm run typecheck`: verde. `npm test`: **2248 testes, 2248 pass, 0 fail**, "Piso de cobertura: OK." (igual à base `5d6cf7c`).

### Não executado

- Chromium da imagem do CI (headless shell do Playwright não instalado aqui); a primeira medida nele é a do PR.
- Grupo `public` inteiro do E2E e outros projetos do Playwright (o spec só roda no `chromium`).
- `next build`/`next dev` com Turbopack (a cópia com `node_modules` por link exige `--webpack`).
- CodeRabbit (CLI só no WSL do dono).

### Limpeza

Servidores próprios (porta 3294) encerrados: os de produção pelo próprio Playwright, o `next dev` pelo grupo de processo; nenhum processo alheio tocado. Cópia `/tmp/claude-0/s/745113839148/scratchpad/b94-dev/` apagada.

## QA Results

**Revisor:** Quinn (`@qa`), 2026-12-09. **Base:** `5d6cf7c`; **cabeça revisada:** `a67fbd8` (`0202098` teste). Gate independente.

- **Escopo:** diff contra `5d6cf7c` só no spec (+41, nenhuma linha removida) e nesta story; sem diff em `web/src`, `docs/clinical`, `e2e-groups.json`, `playwright.config.ts` e `supabase`. Sem `skip`/`only`/`retry`/espera fixa; `toBeVisible` e a caixa de 50 por 10 px mantidos.
- **Gate local (refeito na raiz do worktree):** `lint` 0, `typecheck` 0, `npm test` 2248/2248, "Piso de cobertura: OK.".
- **Estabilidade (cópia fora da árvore, `next build --webpack` novo, placeholders do job E2E Public, porta 3394, canal `chrome`):** `--workers=1 --retries=0 --repeat-each=10`: **80/80**, zero falha.
- **Mutantes da story (build novo a cada um, md5 restaurado conferido):** M1a morto por AC4 (AC7 vermelho), M2a por AC2 (AC8), M3 por AC1 (AC7 e AC8), M6 por AC3 (AC7, cor `rgba(0, 0, 0, 0)`). Não refeitos: M1b, M2b, M4, M5.
- **Burlas próprias (12, nos dois fluxos):** mortas `invisible` e fonte zero (pelo `toBeVisible` antigo), `sr-only` (pela caixa antiga), `clip-path` e sobreposição opaca (AC1), `aria-hidden` só no parágrafo (AC4). **Vivas (8/8):** texto recuado para fora da caixa, cor igual à do fundo, sobreposição com `pointer-events-none`, `filter: opacity(0)`, `-webkit-text-fill-color` transparente e alfa de 5%. Não bloqueiam: a linha B-94 pede os seis mutantes do gate da `REL-FIX-037`, todos mortos; as vivas são esconderijos deliberados ou falta de contraste (TEST-RF68-01 e 02, low).
- **Risco de CI:** baixo; não medidos aqui o headless shell do Playwright da imagem do CI, o build com Turbopack, o grupo `public` inteiro e o efeito do `retries: 2`. Condição COND-RF68-01: no PR, "E2E Public" com 0 flaky e os 8 testes do spec na primeira tentativa; flaky nesse spec bloqueia o merge.
- **Não executado:** as 3 rodadas em `next dev` do AC6 (ii), leitor de tela real, CodeRabbit (CLI só no WSL do dono).
- `[AUTO-DECISION]` Veredito com seis burlas vivas → PASS (motivo: fora do critério da linha B-94; nenhuma reproduz um caminho de código atual; registradas como low com ação proposta).
- `[AUTO-DECISION]` Status não alterado (Ready for Review) → Done só depois do merge, pelo orquestrador.

### Gate Status

Gate: PASS → docs/qa/gates/REL-FIX-068-motivo-do-aviso-do-peso-legivel-e-no-leitor-de-tela.yml
