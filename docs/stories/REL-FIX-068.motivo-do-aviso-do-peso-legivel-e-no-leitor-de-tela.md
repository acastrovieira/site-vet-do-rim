# REL-FIX-068: Controle de peso: o spec prova que o motivo do aviso é legível e chega ao leitor de tela

**Status:** Draft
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

Texto do plano (B-94) mantido; os ACs abaixo são a decomposição testável.

- [ ] **AC1.** `esperarAvisoLegivel` confere que o elemento no centro da caixa do parágrafo do motivo, achado por `document.elementFromPoint` depois de rolar o motivo para o centro da janela sem animação, é o próprio parágrafo ou um descendente dele (pega `max-h-0 overflow-hidden` e o filho fora da tela).
- [ ] **AC2.** Confere que a opacidade computada do parágrafo, multiplicada pela dos ancestrais até o bloco `role="alert"`, é maior que um limiar fixado na story do `@dev` (sugestão: 0,5) (pega `opacity-0` no filho).
- [ ] **AC3.** Confere que a cor computada do texto do motivo não é transparente (alfa maior que zero, em qualquer sintaxe de cor que o navegador devolva) (pega `text-transparent`).
- [ ] **AC4.** Confere com `toMatchAriaSnapshot` que o bloco expõe à árvore de acessibilidade um alerta com o título e o texto do motivo (pega `aria-hidden` no filho).
- [ ] **AC5.** Os seis mutantes da tabela morrem no spec (vermelho em pelo menos um teste de cada), no código de hoje; o spec limpo fica verde (3 rodadas seguidas, `--workers=1`, e 1 rodada contra o build de produção se o ambiente permitir; se não, dizer o que falhou).
- [ ] **AC6.** Os 8 testes existentes do spec seguem verdes **sem afrouxar** (nenhuma linha removida, `toBeVisible` e a caixa de 50 por 10 px mantidos, nenhum `skip`, `only`, `retry` ou espera fixa nova) e **sem repetição** (zero reexecução em 3 rodadas). Todos os usos de `esperarAvisoLegivel` (AC7 e AC8) ganham a medida por estarem na função.
- [ ] **AC7.** Sem mudar código de aplicação, cálculo, validação nem a homologação "Liberada" (`docs/clinical/` sem diff), e **sem trava nova por AST** (guardrail de código-fonte): o reforço é de navegador.
- [ ] **AC8.** `lint`, `typecheck` e `test` verdes na raiz ("Piso de cobertura: OK."); `web/tests/e2e-groups.json` e `playwright.config.ts` sem diff (o spec já está no grupo).

## Mutantes que os testes novos precisam matar (6, medidos vivos no código de hoje)

Todos em `web/src/components/ferramentas/ControlePesoTool.tsx`, no `div` filho (linha 510) ou no parágrafo do motivo (linha 512), condicionais à confirmação aberta (`confirmDeletar !== null` para excluir, `confirmLimpar` para limpar), como no gate. Ids Q do gate entre parênteses. Resultado de hoje: **todos vivos (8/8)**.

| # | Mutação | Fluxo atingido | Hoje | Quem deve matar |
|---|---|---|---|---|
| M1 (Q03) | `aria-hidden={true}` no `div` filho | excluir e limpar (condição `confirmDeletar !== null \|\| confirmLimpar`) | vivo | AC4 |
| M2 (Q04) | `opacity-0` no `div` filho | idem | vivo | AC2 (e AC1 se a caixa ficar sob outro elemento) |
| M3 (Q05) | `max-h-0 overflow-hidden` no `div` filho | idem | vivo | AC1 |
| M4 (Q06) | `text-transparent` no parágrafo do motivo | só limpar (`confirmLimpar`) | vivo | AC3 |
| M5 (Q11) | `absolute -left-[9999px]` no `div` filho | excluir e limpar | vivo | AC1 |
| M6 (Q16) | `text-transparent` no parágrafo do motivo | só excluir (`confirmDeletar !== null`) | vivo | AC3 |

Definição usada na medição: o `div` filho passa a `<div aria-hidden={cond || undefined}>` (M1) ou `<div className={cond ? "opacity-0" : undefined}>` (M2, e com `max-h-0 overflow-hidden` em M3, `absolute -left-[9999px]` em M5), com `cond = confirmDeletar !== null || confirmLimpar`; o parágrafo do motivo ganha `${confirmLimpar ? "text-transparent" : ""}` (M4) ou `${confirmDeletar !== null ? "text-transparent" : ""}` (M6) na `className`. O `@dev` refaz a medição em cópia (restaurar o arquivo depois de cada um) e registra vermelho por mutante.

## Tarefas

- [ ] **T1 (vermelho).** Em cópia fora da árvore (sem `node_modules` real: link para o do repositório principal; `next dev --webpack` só na cópia), aplicar M1 a M6 um por vez e rodar o spec: confirmar os seis vivos no spec de hoje.
- [ ] **T2 (verde).** Reforçar `esperarAvisoLegivel` (AC1 a AC4), tratando as três armadilhas acima. Spec limpo 8/8.
- [ ] **T3.** Refazer M1 a M6 contra o spec novo: todos vermelhos. Registrar qual verificação matou cada um.
- [ ] **T4.** 3 rodadas do spec limpo (zero falha, zero repetição). `lint`, `typecheck`, `test` da raiz. Marcar checkboxes, File List e Change Log.

## Riscos

- **Falso vermelho por sobreposição** (faixa de cookies, cabeçalho fixo): tratado pela rolagem centralizada e instantânea; se o `@dev` achar outra sobreposição, medir antes de afrouxar qualquer verificação.
- **Instabilidade:** o relógio falso (`page.clock`) já é instalado; a medida nova não deve usar espera fixa. Se uma rodada falhar, relatar, não repetir.
- **`toMatchAriaSnapshot` e texto do motivo:** os dois textos são constantes do spec (`TEXTO_GRAVACAO`, `TEXTO_APAGAR`), sem dado clínico nem PII.
- **Fora do Chromium:** o spec só roda no projeto `chromium`; não há medida em outros navegadores.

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

## Texto proposto para o plano

Acrescentar à linha B-94, depois de "Baixa prioridade": ` Story `REL-FIX-068` (Draft); seis mutantes medidos vivos em 2026-12-09 (8/8 verdes cada); protótipo mata os seis; armadilhas: faixa de cookies cobre o rodapé, rolagem suave e cor em `oklch`.` (sem barras novas).

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-09 | `@sm` (River) | Rascunho (Draft) do item B-94: mutantes medidos vivos no código de hoje e protótipo da medida em cópia. |
