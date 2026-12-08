# REL-FIX-052 — Planilha pública: o foco inicial do diálogo não pode roubar o campo que a pessoa já escolheu

**Status:** Done (2026-12-08; mesclada pelo PR #119, merge `2d7aea8`; gate do `@qa` PASS; CI do PR: run `48057901188` (`pull_request`, cabeça `e880b84`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2180 testes, `src/lib/**` 94.99%, 94.39% e 94.98% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 213 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** correção pequena de produto (uma condição em um hook) + testes (SDC) · **Data:** 2026-12-08
**Origem:** item **B-27** de `docs/plano-conclusao-2026-12.md:87` (achado `@po`, adendo 2 da `REL-FIX-005` / B-22; sonda e segunda ocorrência no CI na `REL-FIX-009` / B-32).
**Executor:** `@dev` (hook e testes) e `@qa` (mutações, gate) · **Estimativa:** **0,4 d** (`@po`: 0,3 d do `@sm` + casos de unidade e o terceiro E2E do exame; dentro da faixa 0,25–0,5 d da linha; palpite, não medido).
**Dependência:** nenhuma (a linha B-27 diz "independente"). A B-22 e a B-32 já estão no `main`.
**Árvore do levantamento:** `main` em `cea530f`, Node 22.23.5, Chromium 1243 do Playwright (`/opt/pw-browsers`).
**Numeração:** `REL-FIX-052` indicada pelo orquestrador. Linha nova no plano: nenhuma necessária; se o `@po` quiser separar algo, o número reservado é **B-107** (o orquestrador trocou a B-106 pela B-107 durante o trabalho).
**Sem banco, sem migration, sem rota.** Muda `web/src/hooks/useAccessibleDialog.ts` e `web/tests`. **Não muda texto nem aparência.** Muda um comportamento invisível (quem recebe o foco quando a pessoa foi mais rápida que o foco inicial); ver "Conferência em navegador".

## Problema

### Em linguagem simples (para o dono)

Quando alguém abre "Novo Paciente" ou "Adicionar Exame" na planilha pública, o sistema, **logo depois de desenhar a janela**, coloca o cursor no primeiro campo (Nome do Pet; Data do Exame). Esse passo roda uma fração de segundo **depois** de a janela aparecer, e roda **sempre**, mesmo que a pessoa (ou o ditado por voz, o leitor de tela, uma extensão que preenche formulário) já tenha colocado o cursor em outro campo, por exemplo "Nome do Tutor".

Se isso acontecer, o cursor **pula de volta para o primeiro campo no meio do que a pessoa está digitando**, e o resto do texto cai no campo errado, sem aviso:

- Em "Novo Paciente": o nome do tutor vai parar no campo do pet. O tutor fica vazio e o sistema barra ("Nome do tutor é obrigatório"), então a pessoa percebe. Se parte do texto ficar num campo e parte no outro, os dois ficam preenchidos e o cadastro **é aceito com nomes errados**.
- Em "Adicionar Exame": o primeiro campo é a **data**. Letras digitadas ali são **descartadas em silêncio** (o campo de data só aceita números), então o nome do parâmetro fica vazio ou cortado e a janela não diz nada.

A correção é uma condição só: **se o cursor já estiver dentro da janela quando o foco inicial for disparar, o sistema não mexe**; se não houver nada focado na janela, o foco inicial continua indo para o primeiro campo, como hoje.

### No código (conferido em `cea530f`)

- `web/src/hooks/useAccessibleDialog.ts:49-53`:
  ```ts
  const focusTimer = window.setTimeout(() => {
    const target = initialFocusRef?.current
      ?? dialogRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)
    target?.focus()
  }, 0)
  ```
  O efeito de `:39-97` agenda o timer na montagem. Quando ele dispara, move o foco **sem olhar onde o foco está** (`document.activeElement` só é lido em `:42`, para restaurar o foco ao fechar). O timer é limpo no desmonte (`:89`). *(`@po`: linhas corrigidas; o `@sm` citava `:39-103` e `:93`, o arquivo tem 100 linhas.)*
- `FreePatientForm.tsx:72-77`: `initialFocusRef: petNameRef` (Nome do Pet). `FreeExamForm.tsx:82-87`: `initialFocusRef: examDateRef` (**Data do Exame**, um `<input type="date">`; não é campo de texto; ver `:217`).
- Outros usos do hook (não são formulários da planilha): `FreePatientList.tsx:54-60` e `FreeEvolutionTable.tsx:38-44` (confirmar exclusão; foco inicial no botão Cancelar), `TutorPetActions.tsx:60-71` (dois diálogos em `/lab`; foco inicial no botão Cancelar; *`@po`, por leitura:* o de óbito tem data (`type="date"`), seleção de motivo, motivo livre, observações e o nome de confirmação; o de inativação tem o campo de confirmação por nome, `#delete-confirm`, `:445`).
- Não há teste do hook: `grep -rn useAccessibleDialog web/tests` não acha nada em `tests/unit`; os E2E só **esperam** o foco inicial antes de digitar (`a11y-scenarios.ts:79,93,224`; `tools-functional.spec.ts:176,180,195,222,496,509`; `cross-browser-smoke.spec.ts:75-76`; `accessibility-keyboard.spec.ts:335,350,374,416`), a defesa de teste da B-22 e da B-32.

## Reprodução por execução (2026-12-08) — o primeiro passo da linha B-27

Scripts e saídas em `/tmp/claude-0/s/933048846366/scratchpad/sm-b27/` (`repro.cjs`, `analyze.cjs`, `idle.cjs`, `out/*.json`, `matrix-*.out`). **Produto sem alteração**: cópia `git archive HEAD` do `web/` em `copy/` (`next dev`, porta 3457), Chromium do Playwright (`executablePath` só no script, fora de qualquer arquivo commitado), `Emulation.setCPUThrottlingRate` pelo CDP. Página `/ferramentas/planilha-laboratorial`. Cada tentativa: abrir o diálogo, tocar o campo, digitar com **40 ms por tecla** (`"Tutor Teste"` no tutor; `"Ureia"` no "Parâmetro 1"), ler os valores dos campos 250 ms depois, fechar com Escape. Um paciente de partida foi criado esperando o foco, só para o diálogo de exame existir. Um observador em página (`focusin`, `pointerdown`, com `performance.now()`) registrou a ordem dos focos. Máquina compartilhada (carga média ~22 durante as medições; dois fluxos, patient e exam, rodaram em paralelo contra o mesmo servidor); servidor de desenvolvimento, **não** o build de produção.

### Modos de entrada

| Modo | O que faz | Natureza |
|---|---|---|
| `pw` | `locator.click()` no campo (com as esperas de ação do Playwright), depois digitação com intervalo | entrada pelo CDP, parecida com a de uma pessoa |
| `fast` | espera o campo existir no DOM e clica com `force: true`, sem esperar estabilidade | entrada pelo CDP, o mais cedo que o Playwright consegue |
| `busy` | como `fast`, e uma tarefa longa (120 ms) é enfileirada logo depois do clique que abre o diálogo (página ocupada) | entrada pelo CDP + CPU disputada |
| `obs` | um `MutationObserver` da página chama `.focus()` no campo **no instante em que ele entra no DOM**, antes do timer do hook; depois o Playwright digita com 40 ms por tecla | **sintética**: imita o que extensão, leitor de tela ou ditado fazem; não é toque humano |

### Resultado (texto que mudou de campo / tentativas)

| Diálogo | Desaceleração | `pw` | `fast` | `busy` | `obs` (sintético) |
|---|---|---|---|---|---|
| Novo Paciente (Nome do Tutor) | 4× | 0 / 40 | 0 / 40 | 0 / 40 | **40 / 40** |
| Novo Paciente | 6× | 0 / 40 | 0 / 40 | 0 / 40 | **40 / 40** |
| Adicionar Exame (Parâmetro 1) | 4× | 0 / 40 | 0 / 40 | 0 / 40 | **40 / 40** |
| Adicionar Exame | 6× | 0 / 40 | 0 / 40 | 0 / 40 | **40 / 40** |

- **Entrada pelo CDP (`pw`, `fast`, `busy`): 0 de 480.** Em nenhuma tentativa o toque da pessoa chegou antes do timer. Margem medida entre o foco inicial e o toque: **mínimo 37 ms** (Novo Paciente, 6×, `busy`), mediana de 113 ms a 1200 ms conforme o modo. O timer disparou de 231 ms a 1074 ms **depois do clique que abre o diálogo** (dev server sob desaceleração; não separei a montagem do disparo). Ou seja: a janela existe e a folga mais apertada foi de dezenas de ms, mas a entrada pelo CDP não a acertou.
- **Entrada sintética no instante da inserção (`obs`): 160 de 160 tentativas, os dois diálogos, 4× e 6×.** Em toda tentativa o foco foi do campo escolhido para o primeiro campo (`focusin` do tutor, depois `focusin` do pet), e **o texto inteiro** foi para o campo errado:
  - Novo Paciente: `pet = "Tutor Teste"`, `tutor = ""` nas 80 tentativas (a validação barra o cadastro; **não** vimos paciente gravado com nomes trocados, porque a digitação começou depois do timer; o caso de texto cortado no meio exige a digitação atravessar o instante do timer, não observado).
  - Adicionar Exame: nome do parâmetro `""` e data inalterada nas 80 tentativas: as letras foram **descartadas em silêncio** pelo campo de data. Não testei dígitos (ex.: valor do parâmetro), que a data aceitaria e **mudariam a data do exame**; é leitura, não execução (ver "Não conferido").
- **Depois da correção proposta** (cópia `copy2/`, só a condição de `D1`, porta 3458, mesma máquina): `obs` no paciente **0 / 20** (tutor com `"Tutor Teste"`, pet vazio, 20 de 20), `obs` no exame **0 / 20**, `pw` no paciente 0 / 20. **Foco inicial sem toque preservado** (`idle.cjs`, sem interação): `free-pet-name` no paciente e `free-exam-date` no exame, antes e depois.
- **Teste de unidade protótipo** (cópia, harness `tests/unit/support/componente/`, sem DOM; `document` e `window.setTimeout` falsos): contra o hook de hoje, o caso "foco já dentro do diálogo não é movido" **falha** (o foco vai para `pet`), os casos "foco fora do diálogo" e "foco na raiz do diálogo" passam; com a condição de `D1`, os três passam.

**Veredito da reprodução:** o **mecanismo está provado por execução** (o timer move o foco mesmo com o foco já dentro do diálogo, e o texto vai para o campo errado em 160 de 160 com a entrada sintética), mas **a ocorrência por toque humano pelo CDP não foi reproduzida (0 de 480)**. A story propõe corrigir porque a correção é uma condição, o custo é baixo, a falha é silenciosa em dados clínicos, e a B-32 já mostrou que o timer chega tarde sob disputa de CPU. Se o `@po` preferir fechar a linha por escrito (D5), o texto está em "Texto proposto para o plano".

**Limites declarados da reprodução:** CDP não alcança a latência de um toque real (o clique do Playwright sai depois de idas e voltas ao navegador); dev server e não produção; só Chromium (sem Firefox/WebKit); sem aparelho lento real, sem ditado real, sem extensão real (o `obs` apenas imita); 40 tentativas por célula, mesma página reaberta (não recarregada) em cada tentativa; carga da máquina alta e variável.

## Valor

Fecha uma classe de falha silenciosa na entrada de dados clínicos (texto no campo errado) e deixa o foco inicial coerente com o que a pessoa fez. A mudança não troca nenhuma tela e protege também os diálogos de exclusão e óbito em `/lab`.

## Desenho (proposta do `@sm`; decisão do `@po`, D1 a D6)

### Código (o `@dev` pode ajustar nomes, mantendo o comportamento dos ACs)

Em `useAccessibleDialog.ts`, no corpo do timer (`:49-53`), antes de escolher o alvo:

```ts
const active = document.activeElement
if (active && active !== dialogRef.current && dialogRef.current?.contains(active)) return
```

- **Dentro do diálogo** = algum descendente focado (campo, botão, link). O timer **não move** o foco.
- **Raiz do diálogo focada** (`tabIndex={-1}`; acontece ao clicar no espaço vazio do diálogo, observado na sonda) **não conta como "dentro"**: a pessoa não escolheu campo, então o foco inicial continua indo ao primeiro campo (D2).
- **Fora do diálogo, `body` ou nada focado:** comportamento de hoje (`initialFocusRef` ou o primeiro focável).
- A condição é lida **no disparo do timer**, não na montagem (o foco muda entre as duas).
- Não muda: `open`, Escape, armadilha de Tab, restauração do foco, `closeDisabled`, a lista de dependências.

### Teste (falha antes, passa depois)

1. **Unidade (principal).** `web/tests/unit/use-accessible-dialog-foco-inicial.test.ts`: executa o hook **real** com o `montar` do harness de componente (`tests/unit/support/componente/`) e `document`, `HTMLElement` e `window.setTimeout` falsos via `trocarGlobais`; o timer é guardado e disparado à mão. Casos: (a) foco no abridor, fora do diálogo → o foco inicial vai ao `initialFocusRef`; (b) foco num campo do diálogo → **nenhuma chamada a `.focus()`**; (c) foco na raiz do diálogo → foco inicial vai ao primeiro campo; (d) sem `initialFocusRef`, foco fora → vai ao primeiro focável; (e) desmonte antes do disparo limpa o timer (comportamento de hoje, não regredir). Nota do protótipo: o runner usa `--experimental-strip-types`, que **não aceita propriedades de parâmetro** (`constructor(public x)`) nem `enum`; os dublês de elemento precisam de atribuição explícita.
2. **E2E (secundário, mesmo mecanismo do `obs`).** Em `tools-functional.spec.ts` (grupo `public`), um teste por diálogo: instala na página um `MutationObserver` que foca "Nome do Tutor" (e "Parâmetro 1") no instante da inserção, digita com intervalo, e afirma o valor dos dois campos (tutor completo e pet vazio; nome do parâmetro `Ureia` e data inalterada). Falhou 160 de 160 no código de hoje na sonda; passou 40 de 40 depois (sintético) e a entrada pelo CDP seguiu 20 de 20 sem mudança. Mais um caso sem toque que afirma o foco inicial (já coberto por `tools-functional.spec.ts:176` e `a11y-scenarios.ts:79,93`; o `@dev` só confirma que seguem verdes).
3. **Desaceleração de CPU não entra nos testes commitados** (a reprodução com CDP não acertou a janela e seria lenta e dependente da máquina); fica como sonda manual desta story.

### Efeito nos outros diálogos que usam o hook

Os quatro diálogos de confirmação (exclusão de paciente e de exame na planilha; exclusão e óbito em `/lab`) abrem por clique em um botão **fora** do diálogo; a condição só muda algo se a pessoa focar algo dentro deles antes do timer, caso em que agora o foco fica onde ela pôs (no diálogo de óbito, o campo de motivo; hoje o foco iria ao botão Cancelar e um espaço digitado **ativaria Cancelar**, fechando o diálogo; leitura do código, **não executado**). Nenhum teste existente depende de o timer roubar um foco já dentro do diálogo (conferido por `grep` dos `toBeFocused` listados acima; **não executei os E2E**).

### Efeito no smoke das duas abas (B-22)

`cross-browser-smoke.spec.ts:75-76` espera `Nome do Pet` focado **antes** de digitar. Com a correção continua verdadeiro (o Playwright não foca nada antes da espera); a espera da B-22/B-32 **permanece** e o `@dev` não a remove. Risco: um helper que foque um campo do diálogo antes de esperar o foco inicial passaria a ficar nesse campo e a espera por `Nome do Pet` focado nunca chegaria. Os pontos listados não fazem isso (leitura); o `@dev` roda o smoke (Chromium) e os specs `tools-functional`, `accessibility-keyboard`, `planilha-pdf-download` e `accessibility-axe` para conferir.

### Limites declarados

- Não resolve texto que o **próprio navegador** redireciona por outro motivo (autopreenchimento que troca o campo depois do foco inicial).
- Não torna o foco inicial instantâneo; só impede que ele tire a pessoa do campo escolhido. Ficar sem foco inicial por um instante (leitor de tela) é como hoje.
- Cobertura por navegador: só Chromium (sem Firefox e WebKit locais).

## O que já existe e fica como está

Espera do foco inicial nos testes (B-22/B-32); `ClinicalReviewNotice`, validação dos formulários, `useFormErrorFeedback`, Escape, armadilha de Tab e restauração do foco do hook; nenhuma outra tela.

## Critérios de Aceitação

1. **AC1 (reprodução registrada).** A seção "Reprodução por execução" acima fica na story com contagens, modos, limites e o veredito; o `@dev` pode refazer a sonda `obs` na cópia para ver o teste novo cair antes e passar depois.
2. **AC2 (hook).** Com o foco em um descendente do diálogo (campo, botão, link) no disparo do timer, `useAccessibleDialog` **não** chama `.focus()` em nenhum elemento.
3. **AC3 (foco inicial preservado).** Com o foco fora do diálogo (abridor, `body`, nada), o timer foca o `initialFocusRef` quando existe, ou o primeiro focável do diálogo quando não existe, como hoje.
4. **AC4 (raiz).** Com o foco na **raiz** do diálogo, o timer ainda foca o primeiro campo (D2).
5. **AC5 (momento da leitura).** A condição é avaliada no disparo do timer (foco movido depois da montagem e antes do disparo é respeitado).
6. **AC6 (limpeza intacta).** Desmontar antes do disparo cancela o timer; Escape, Tab preso, `closeDisabled`, overflow do `body` e restauração do foco não mudam.
7. **AC7 (teste de unidade; ajustado pelo `@po`).** `use-accessible-dialog-foco-inicial.test.ts` cobre (a) a (e) do desenho **e** (f) foco no `body` → foco inicial; (g) `document.activeElement` nulo → foco inicial; (h) foco dentro na montagem e fora no disparo → foco inicial; (b2) foco dentro na montagem e no disparo → nenhum `.focus()`. Em (b) o foco é movido para o campo **depois** da montagem e **antes** do disparo (é o que mata M3 e M8). Em (a) o teste afirma também que **nenhum** `.focus()` acontece antes do disparo do timer (mata M12). Contra o hook de hoje **só (b) e (b2) falham**; (c) passa hoje e fica como proteção contra M5 (o `@sm` dizia "b e c"; medido pelo `@po`: (c) passa no código de hoje). Usa o hook real, sem DOM, sem dependência nova, dados sintéticos.
8. **AC8 (E2E; ajustado pelo `@po`).** Três testes na planilha: (1) paciente: "Nome do Tutor" focado no instante da inserção + digitação com intervalo → tutor com o texto inteiro e pet vazio; (2) exame: "Parâmetro 1" focado da mesma forma + letras → nome `Ureia` e data do exame inalterada; (3) exame: "Valor do parâmetro" focado da mesma forma + **dígitos** → valor com os dígitos e data do exame inalterada. Os três falham no código de hoje e passam depois (executado pelo `@dev` antes e depois). O caso (3) existe porque, no código de hoje, os dígitos mudam a data do exame e a data errada é gravada (D5).
9. **AC9 (smoke).** `cross-browser-smoke.spec.ts` verde no Chromium local e no CI; a espera por `toBeFocused` da B-22/B-32 **não** é removida.
10. **AC10 (escopo).** Só `useAccessibleDialog.ts`, o teste de unidade novo e `tools-functional.spec.ts` mudam; nenhum formulário, rota, texto ou CSS.
11. **AC11 (gate).** `npm run lint`, `typecheck` e `test` verdes na raiz (contagem de testes: base + os novos); `check:migrations` inalterado.
12. **AC12 (higiene).** Sem `only`, `skip`, `fixme`, sem aumentar `timeout`, sem `console.` novo, sem caractere invisível literal, sem PII.

## Mutantes e reescritas que `@dev` e `@qa` devem matar

| # | Mutação | Quem mata (medido pelo `@po` em 2026-12-08: unidade do `@po` com os casos do AC7; E2E do `@po` com os três testes do AC8 + "sem toque" + "raiz", 3 a 5 repetições por mutante) |
|---|---|---|
| M1 | remover a condição (código de hoje) | unidade (b), (b2); E2E (1), (2), (3) |
| M2 | condição invertida (só foca se já estiver dentro) | unidade (a), (b), (b2), (c), (d), (f), (g), (h) |
| M3 | ler `document.activeElement` na montagem em vez de no disparo | unidade (b), (h); E2E (1), (2), (3) |
| M4 | trocar `contains` por `active !== document.body` | unidade (a), (c), (d), (h) |
| M5 | `contains` sem excluir a raiz (raiz focada conta como "dentro") | unidade (c); E2E "raiz" |
| M6 | comparar só com `initialFocusRef.current` | unidade (b), (b2) |
| M7 | pular o foco inicial sempre que `document.activeElement` for qualquer `HTMLElement` | unidade (a), (c), (d), (f), (h) |
| M8 | mover a decisão para fora do timer (decide na montagem) | unidade (b), (h) |
| M9 | remover o fallback `querySelector(FOCUSABLE_SELECTOR)` | unidade (d) |
| M10 | não limpar o timer no desmonte | unidade (e) |
| M11 | `document.contains(active)` em vez de `dialogRef.current.contains(active)` (foco em qualquer lugar da página conta) | unidade (a), (d), (f), (h); E2E "sem toque" e (2), (3) (o abridor focado impede o foco inicial) |
| M12 | tirar o timer (foco síncrono no efeito, com a condição) | unidade (a) (`.focus()` antes do disparo), (b), (h); E2E "raiz" |
| M13 | foco inicial nunca mais acontece (`return` no timer) | unidade (a), (c), (d), (f), (g), (h); E2E "sem toque", "raiz", (2), (3) |

Todos os 13 morrem na unidade do `@po`; a correção (`FIX`, idêntica à do `@sm`) passa todos os casos. O `@dev` e o `@qa` refazem a tabela com os testes commitados (o teste do `@po` ficou fora da árvore, em `/tmp/claude-0/s/933048846366/scratchpad/po-b27/orig/tests/unit/po-foco-inicial.test.ts`).

## Tarefas (TDD)

- [x] T1 (vermelho). Escrever `use-accessible-dialog-foco-inicial.test.ts` (casos a a h e b2 do AC7) e rodar contra o hook de hoje: só (b) e (b2) falham. Registrar a saída.
- [x] T2 (vermelho E2E). Escrever os três testes do AC8 em `tools-functional.spec.ts` (paciente, exame com letras, exame com dígitos) com o observador em página; rodar contra o código de hoje: falham. Registrar (Chromium; `executablePath` só por variável de ambiente, nunca em arquivo commitado).
- [x] T3 (verde). Aplicar a condição em `useAccessibleDialog.ts:49-53`; T1 e T2 passam.
- [x] T4. Rodar `tools-functional`, `accessibility-keyboard`, `planilha-pdf-download`, `accessibility-axe` e o smoke (`cross-browser-smoke`, Chromium) e registrar.
- [x] T5. Mutantes M1 a M13, um por vez, em cópia fora da árvore; restaurar e conferir com `cmp`.
- [x] T6. Gate local na raiz: `lint`, `typecheck`, `test`, `check:migrations`.
- [x] T7. Atualizar File List e o Dev Agent Record.

## Riscos

1. **Foco dentro do diálogo por acaso.** Se algo dentro do diálogo ganhar foco por conta própria antes do timer (ex.: `autoFocus` futuro; hoje não há `autoFocus` em `src`, conferido por `grep`), o foco inicial deixa de ir ao primeiro campo. Aceito: é o pedido da linha.
2. **Foco na raiz.** Se o `@po` escolher o contrário em D2, o foco inicial pode não acontecer depois de um clique no espaço vazio do diálogo.
3. **Dependência do teste de unidade do harness** (React simulado, strip-types): se o harness mudar, o teste muda junto; sem DOM, a prova do foco real fica no E2E.
4. **E2E com observador sintético** não é toque humano; cobre o mecanismo, não a frequência.
5. **Conclusão por contagem:** 0 de 480 com CDP significa só que o CDP não acertou a janela; não é prova de que ela não existe.

## Fora de escopo

Qualquer formulário ou tela além do hook; mover o foco inicial para outro campo; reduzir o atraso do timer ou trocar `setTimeout` por outra técnica (`autoFocus`, `requestAnimationFrame`); mexer nos helpers de E2E da B-32; tornar o smoke obrigatório (B-02); diálogos de `/lab` por E2E (precisam de login).

## Não conferido

- Firefox e WebKit (não há local); build de produção; aparelho lento real; ditado por voz e extensão reais.
- ~~**Dígitos** digitados com o foco roubado para a data do exame~~: **conferido pelo `@po` por execução** (ver "Decisões do `@po`", D5): mudam a data e a data errada é gravada.
- Os quatro diálogos de confirmação (exclusão na planilha e os dois de `/lab`) por execução (só leitura e o teste de unidade protótipo; o do `@po` também é de unidade).
- Os E2E existentes depois da correção (só a leitura de que não dependem do roubo de foco); `lint`, `typecheck` e a suíte inteira com o teste novo.
- Cobertura (`tests/coverage-floor.json`): efeito esperado, **não medido**.
- Que a contagem 0 / 480 se repita em outra máquina ou num aparelho real.

## Conferência em navegador (o que o dono precisa fazer)

Nenhum texto ou visual muda. Conferência curta, em computador e no celular, na planilha pública: (1) abrir "Novo Paciente" e "Adicionar Exame" e ver o cursor no **primeiro campo** sem tocar em nada; (2) tocar logo em "Nome do Tutor" e digitar o nome completo: tem que ficar no tutor, com o pet vazio; (3) Escape fecha e devolve o cursor ao botão de origem. Se possível, repetir com ditado por voz ou com um gerenciador de senhas que preencha o formulário.

## Invariantes respeitados

Sem migration e sem manifesto; sem service role e sem `NEXT_PUBLIC_*`; sem cron; calculadoras não homologadas continuam contidas; nada em produção e nada contra produção (a sonda rodou só em `127.0.0.1`, cópia local); **sem PII** (dados sintéticos: "Rex", "Tutor Teste", "Ureia"); sem credenciais; nenhum arquivo de `.aiox-core/` tocado; `executablePath` do Chromium só no script da sonda, fora do repositório.

## File List (prevista)

- `web/src/hooks/useAccessibleDialog.ts` (mudança de 2 linhas)
- `web/tests/unit/use-accessible-dialog-foco-inicial.test.ts` (novo)
- `web/tests/e2e/tools-functional.spec.ts` (dois testes novos)
- `docs/stories/REL-FIX-052.foco-inicial-do-dialogo-nao-rouba-o-campo-que-a-pessoa-ja-escolheu.md` (esta story)
- `docs/plano-conclusao-2026-12.md` (linha B-27, pelo `@po`/`@devops`; não editado pelo `@sm`)

## File List (real, `@dev`)

- `web/src/hooks/useAccessibleDialog.ts` (modificado: a condição de 2 linhas e 1 linha de comentário no corpo do timer)
- `web/tests/unit/use-accessible-dialog-foco-inicial.test.ts` (novo: 9 casos, (a) a (h) e (b2))
- `web/tests/e2e/tools-functional.spec.ts` (modificado: 2 auxiliares e um `describe` novo com 5 testes: AC8 (1), (2), (3), "sem toque" e "raiz"; nenhuma linha existente alterada)
- `docs/stories/REL-FIX-052.foco-inicial-do-dialogo-nao-rouba-o-campo-que-a-pessoa-ja-escolheu.md` (esta story: status, tarefas, File List, Dev Agent Record, Change Log)
- `docs/plano-conclusao-2026-12.md`: **não** editado pelo `@dev` (fica com o `@po`/`@devops`).

## Dev Agent Record

**Agente:** `@dev` (Dex) · **Modo:** YOLO, TDD · **Base:** `main` em `0e81668` (branch `local/b27`) · Node 22, Chromium 1243 do Playwright só por variável de ambiente numa cópia fora da árvore (`playwright.config.ts` da cópia; nada commitado), `next dev` na porta 3481, `--retries=0`. Evidências em `/tmp/claude-0/s/933048846366/scratchpad/dev-b27/`.

### Base (antes de mexer)

`npm test`: 125 arquivos, **2141/2141**, "Piso de cobertura: OK." (`base-npm-test.log`).

### Vermelho (commit `fec012a`, `test(dialog)`)

- **Unidade** (`T1-vermelho-unidade.log`), hook de hoje: 7 de 9 passam; falham **só (b) e (b2)** (o foco vai para `alvoInicial`), como o AC7 prevê.
- **E2E** (`T2-vermelho-e2e.log`, `--repeat-each=5`): AC8 (1), (2) e (3) **falham 5 de 5** (tutor, `Parâmetro 1` e valor vazios: o texto foi para o primeiro campo); "sem toque" e "raiz" **passam 5 de 5**.

### Verde (commit `1c77b32`, `fix(dialog)`)

- Condição no corpo do timer: `const active = document.activeElement` e `if (active && active !== dialogRef.current && dialogRef.current?.contains(active)) return` (D1, D2). Nada mais muda no hook (Escape, Tab, `closeDisabled`, overflow, restauração, dependências).
- Unidade 9/9 (`T3-verde-unidade.log`); E2E REL-FIX-052 **25/25** (5 testes, `--repeat-each=5`, `mut/e2e-FIX.log`).
- **Testes existentes com a correção** (`T4-existentes.log`): `tools-functional` 38/38 (33 de antes + 5 novos), `accessibility-keyboard` 9/9, `accessibility-axe` 62/62, `planilha-pdf-download` 1/1 (110/110). **Smoke das duas abas** (`cross-browser-smoke.spec.ts`, `chromium-tablet-smoke`, `--repeat-each=3`): **9/9** (`T4-smoke.log`). A espera do foco inicial da B-22/B-32 não foi tocada.

### Mutantes (T5)

Um por vez na cópia (`mut/M*.ts`, gerados por `mut/gen.py` a partir da correção), unidade (9 casos) e os 5 E2E com `--repeat-each=5`; ao fim, a cópia voltou à correção e foi conferida com `cmp` contra o worktree (`mut/resumo.txt`). A primeira rodada mostrou M11 caindo também em (b) e (b2) por `TypeError` (o `document` falso não tinha `contains`); acrescentei `contains` ao `document` falso (commit `f28badf`, `test(dialog)`, à parte) e refiz a unidade dos 13 mutantes, da correção e do hook de hoje (`mut/resumo-unidade-v2.txt`): a coluna da unidade abaixo é a da segunda rodada (hoje: só (b) e (b2) seguem falhando; correção 9/9); os E2E não dependem do teste de unidade e são os da primeira.

| # | Unidade (falhas/testes) | E2E que falharam (5 de 5 cada) | Morto |
|---|---|---|---|
| M1 | 2/9: (b), (b2) | AC8 (1), (2), (3) | sim |
| M2 | 8/9: (a), (b), (b2), (c), (d), (f), (g), (h) | todos os 5 | sim |
| M3 | 2/9: (b), (h) | AC8 (1), (2), (3) | sim |
| M4 | 4/9: (a), (c), (d), (h) | sem toque, raiz, AC8 (2), (3) | sim |
| M5 | 1/9: (c) | raiz | sim |
| M6 | 2/9: (b), (b2) | AC8 (1), (2), (3) | sim |
| M7 | 5/9: (a), (c), (d), (f), (h) | sem toque, raiz, AC8 (2), (3) | sim |
| M8 | 2/9: (b), (h) | AC8 (1), (2), (3) | sim |
| M9 | 1/9: (d) | nenhum | sim (unidade) |
| M10 | 1/9: (e) | nenhum | sim (unidade) |
| M11 | 4/9: (a), (d), (f), (h) | sem toque, AC8 (2), (3) | sim |
| M12 | 4/9: (a), (b), (e), (h) | raiz | sim |
| M13 | 6/9: (a), (c), (d), (f), (g), (h) | sem toque, raiz, AC8 (2), (3) | sim |

13 de 13 mortos. Diferenças da tabela do `@po`: M12 cai também em (e) (sem timer, o foco síncrono vem antes da restauração ao abridor). M8 foi escrito como "decide na montagem e não agenda o timer" (o `@po` saía do efeito inteiro); cai nos mesmos casos.

### Gate local (T6, na raiz do worktree, com a correção)

- `npm run lint`: verde. `npm run typecheck`: verde.
- `npm test`: 126 arquivos, **2150/2150** (base 2141 + 9 novos); `src/lib/**` 94,96 % linhas / 94,41 % branches / 95,06 % funções; `src/app/api/**` 93,92 % / 91,64 % / 95,12 %; "**Piso de cobertura: OK.**" (`tests/coverage-floor.json` não mudou).
- `npm run check:migrations`: PASS (45 arquivos ativos), inalterado.
- `git diff origin/main -- web/src`: só `useAccessibleDialog.ts`. `.github` e `supabase`: diff vazio. Nenhum caractere invisível literal nos arquivos tocados (conferido por script). Sem `only`, `skip`, `fixme`, `timeout` novo, `console.` novo ou PII (dados sintéticos: "Tutor Teste", "Ureia", "1503").

### Decisões

- `[AUTO-DECISION]` Esperar o timer antes de digitar nos E2E → `requestAnimationFrame` duas vezes e `setTimeout(0)` na página, em vez de espera fixa (motivo: com a correção o teste passa em qualquer ordem; sem ela, um timer atrasado cai no meio da digitação de 40 ms por tecla e o teste falha do mesmo jeito).
- `[AUTO-DECISION]` Os E2E criam o paciente de partida com `createFreePatient` (já importado de `a11y-scenarios.ts`), com a espera do foco inicial da B-32 intacta.
- Comentário de uma linha no hook explicando a condição (a lógica são as 2 linhas do desenho).

### Desvios

- A File List prevista dizia "dois testes novos" em `tools-functional.spec.ts`; o AC8 pede três e o briefing pede também "sem toque" e "raiz": entraram **cinco**.
- Não refiz a sonda `obs` manual do `@sm` (o AC1 diz "pode"); os E2E do AC8 usam o mesmo mecanismo e caíram 5 de 5 antes da correção.
- Sem Firefox, WebKit nem build de produção (não há local); a conferência do dono em navegador continua pendente.

## Divergências entre a linha B-27 e o código (conferidas em `cea530f`)

1. A linha diz que o resto do texto vai "para o primeiro campo". No **exame**, o primeiro campo é a **Data do Exame** (`FreeExamForm.tsx:82-87`, `:217`), um `<input type="date">`: as letras somem em silêncio e nenhum campo "fica com parte do texto". A frase só descreve bem o diálogo de paciente.
2. A linha diz "o paciente pode ser gravado com nomes trocados". Nas 80 tentativas sintéticas do paciente o resultado foi **pet com o texto inteiro e tutor vazio** (a validação barra, `FreePatientForm.tsx:89`); nomes trocados aceitos exigem a digitação **atravessar** o instante do timer, **não observado**.
3. A linha diz "sob desaceleração de CPU" como caminho de reprodução; com entrada pelo CDP, 0 de 480 (margem mínima 37 ms). Só a entrada sintética no instante da inserção reproduz.
4. A linha cita `useAccessibleDialog.ts:49-53`: confere. Cita só `FreePatientForm` e `FreeExamForm`; o hook tem **mais quatro** usos (listados acima).
5. Fora da linha mas achado: o diálogo de óbito (`TutorPetActions.tsx`) tem foco inicial no botão Cancelar e um campo de texto, então o mesmo timer leva a digitação para o botão Cancelar (por leitura, não executado).

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1.** Forma da correção: condição `contains` com exclusão da raiz, avaliada no disparo do timer (proposta). Alternativa descartada: trocar o `setTimeout` por `autoFocus` ou por foco síncrono (muda o desenho e a ordem do React; fora de escopo).
- **D2.** Raiz do diálogo focada **não** conta como "dentro" (proposta). Alternativa: contar; custo: sem foco inicial depois de clique no espaço vazio.
- **D3.** Teste: unidade (hook real, harness sem DOM) como principal e E2E com observador sintético como secundário (proposta). Alternativa: só unidade (0,2 d).
- **D4.** Os E2E novos em `tools-functional.spec.ts` (grupo `public`, roda no CI do PR) ou em spec próprio (exigiria registrar em `e2e-groups.json`). Proposta: o primeiro.
- **D5.** Como a reprodução por toque humano pelo CDP deu 0 de 480, o `@po` decide: **corrigir** (proposta, pelo mecanismo provado e custo baixo) ou **fechar a linha por escrito** sem mudar o produto (então o texto da linha vira "mecanismo provado, ocorrência não reproduzida" e só os testes de espera da B-22/B-32 ficam). Se corrigir, a conferência do dono é a de "Conferência em navegador".
- **D6.** Registrar que o diálogo de óbito de `/lab` também é afetado e passa a ser protegido, sem teste E2E próprio (exige login).

## Decisões do `@po` (2026-12-08; prevalecem sobre o resto da story)

### Checklist de 10 pontos

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título | 1 | Claro e fiel ao comportamento. |
| 2 | Descrição | 1 | Linguagem simples para o dono e código conferido; linhas `:39-103` e `:93` corrigidas para `:39-97` e `:89`. |
| 3 | ACs testáveis | 0,5 | AC7 dizia que (c) falha hoje (não falha) e não fixava o momento do foco em (b) (sem isso M3 e M8 sobrevivem); ajustados. |
| 4 | Escopo | 1 | Um hook e testes; nenhum formulário, rota, texto ou CSS. |
| 5 | Dependências | 1 | Nenhuma; B-22 e B-32 no `main` e preservadas. |
| 6 | Estimativa | 1 | 0,4 d, dentro da faixa da linha. |
| 7 | Valor | 1 | Fecha uma falha silenciosa em dado clínico (agora com data de exame errada gravada, medida). |
| 8 | Riscos | 1 | Listados; risco 1 aceito. |
| 9 | Critério de pronto | 0,5 | Faltavam casos de unidade e o E2E dos dígitos; incluídos (AC7, AC8). |
| 10 | Alinhamento com o plano | 1 | Cumpre o "reproduzir antes de corrigir" da B-27; divergências conferidas abaixo. |

**Nota: 9/10. GO.** Status: Ready.

### Conferência por execução do `@po`

Cópia `git archive HEAD` do `web/` em `/tmp/claude-0/s/933048846366/scratchpad/po-b27/orig` (`next dev`, porta 3471, Chromium 1243 só por variável de ambiente na cópia); mutantes em `po-b27/mut/`; o hook da cópia foi restaurado e conferido com `cmp` ao fim de cada rodada. Nada mudou na árvore além desta story.

- **Reprodução sintética (sonda `obs` do `@sm`, 6×):** paciente 10 de 10 e exame 10 de 10 com o texto no campo errado. **Entrada pelo CDP (6×):** `pw` 0 de 10 e `busy` 0 de 10 no paciente, `pw` 0 de 10 no exame. Confirma o quadro do `@sm` em escala menor.
- **E2E do `@po` (três testes do AC8 + "sem toque" + "raiz"):** código de hoje, os três testes do AC8 falham 5 de 5 e "sem toque" e "raiz" passam 5 de 5; com a correção, **todos passam 5 de 5**.
- **Achado novo (dígitos):** com "Valor do parâmetro" focado no instante da inserção, digitar `1503` no código de hoje deixa o valor vazio e muda a data do exame de `2026-12-08` para `2026-12-03` (5 de 5). Continuando como uma pessoa faria (preencher nome e valor e salvar), **o exame é gravado com a data errada, sem aviso** (3 de 3; data lida no `localStorage`). Com a correção, a data fica `2026-12-08` e é gravada certa (3 de 3).
- **Unidade do `@po`** (hook real, React simulado do harness, DOM falso; casos do AC7): hoje falham só (b) e (b2); com a correção, todos passam. Mutantes: tabela acima, 13 de 13 mortos.
- **Testes existentes com a correção:** `tools-functional`, `accessibility-keyboard` e `planilha-pdf-download`, **43 de 43**; smoke das duas abas (`cross-browser-smoke.spec.ts`, `chromium-tablet-smoke`, `--repeat-each=3`), **9 de 9**. `accessibility-axe` **não** rodado pelo `@po` (fica no T4 do `@dev`).
- Limites: dev server, só Chromium, máquina compartilhada; os testes do `@po` não são commitados.

### Divergências entre a linha B-27 e o código (conferência do `@po`)

1. **Exame com data primeiro:** confere (`FreeExamForm.tsx:82-87`, `:217-229`). E é pior que a linha diz: letras somem, mas **dígitos mudam a data e a data errada é gravada** (medido acima).
2. **"Nomes trocados":** não observado também pelo `@po` (a digitação sintética começa depois do timer, então o texto inteiro vai para o pet e a validação barra). O dano silencioso medido é outro: a data do exame.
3. **CPU sozinha não acerta a janela:** confere em escala menor (0 de 30 pelo CDP a 6×). Não prova ausência da janela (Risco 5).
4. Além do `@sm`: os dois diálogos de `/lab` têm campos de texto (óbito: cinco controles; inativação: confirmação por nome), não "um `<input>`".

### Decisões

- **D1 — aceita.** Condição `contains` excluindo a raiz, lida no disparo do timer. Motivo: é a menor mudança que passa todos os casos e mata os 13 mutantes; trocar o timer (M12) quebra o caso "raiz" no navegador.
- **D2 — aceita: raiz não conta como "dentro".** Motivo: E2E "raiz" passa com a correção e falha com M5; clicar no espaço vazio não é escolher campo.
- **D3 — aceita, com casos a mais.** Unidade como principal (AC7 ampliado: f, g, h, b2; momento do foco em b; nenhum foco antes do disparo em a) e E2E como secundário (AC8 com o terceiro teste, dígitos). Motivo: sem esses casos M3, M8 e M12 sobreviveriam na unidade.
- **D4 — aceita: `tools-functional.spec.ts`.** Motivo: já está no grupo `public` (`tests/e2e-groups.json`, projeto `chromium`), roda no CI do PR sem mexer na lista de grupos.
- **D5 — corrigir.** Motivo: o mecanismo está provado por execução (sintético, 100 %), a correção é uma condição, nenhum teste existente quebra, e o `@po` mediu um dano silencioso em dado clínico que a linha não previa (exame gravado com data errada). 0 de 480 pelo CDP só mostra que o CDP não acerta a janela; ditado, leitor de tela e extensões focam campos pelo mesmo caminho da sonda. Não fechar por escrito.
- **D6 — aceita sem E2E próprio em `/lab`.** Motivo: os dois diálogos de `/lab` usam o mesmo hook sem nenhum código próprio de foco; a unidade (hook real) cobre o comportamento; E2E de `/lab` exige login e banco, fora do escopo. Efeito por leitura: hoje, digitar num campo de confirmação antes do timer leva as teclas ao botão Cancelar (espaço ou Enter fecham o diálogo; nenhum dado errado é gravado, porque a confirmação por nome não confere); com a correção as teclas ficam no campo. Registrado no plano; conferência em `/lab` fica opcional na conferência do dono.
- **Linha nova:** nenhuma (B-107 não usada).

## Texto proposto para o plano

Substituir a linha **B-27** (`docs/plano-conclusao-2026-12.md:87`) inteira (texto do `@po`, substitui o do `@sm`):

> | B-27 | Planilha pública, foco inicial dos diálogos (`web/src/hooks/useAccessibleDialog.ts:49-53`; formulários `FreePatientForm.tsx` e `FreeExamForm.tsx`, mais quatro diálogos de confirmação que usam o mesmo hook, dois deles em `/lab`): o foco inicial vem num `setTimeout(0)` agendado na montagem e dispara **sem olhar onde o foco está**; se a pessoa (ou ditado, leitor de tela, extensão que preenche formulário) já focou outro campo, o foco volta ao primeiro campo e o resto do texto vai para o campo errado, sem aviso. **Reprodução em 2026-12-08** (story `REL-FIX-052`, Ready, GO 9/10; Chromium 1243, `next dev`, `main` em `cea530f`, desaceleração de 4× e 6× pelo CDP, 40 ms por tecla): entrada pelo CDP **0 de 480** (`@sm`) e 0 de 30 (`@po`); entrada sintética (foco no campo no instante da inserção) **160 de 160** (`@sm`) e 20 de 20 (`@po`) com o texto no campo errado. No paciente o texto inteiro vai para o pet e a validação barra (nomes trocados não observados); no exame o primeiro campo é a data: letras somem e **dígitos mudam a data, e o exame é gravado com a data errada sem aviso** (`@po`, 3 de 3). Com a correção (não mover o foco quando ele já estiver num descendente do diálogo, lido no disparo; raiz focada não conta), tudo passa e o foco inicial sem toque continua no primeiro campo; `tools-functional`, `accessibility-keyboard` e `planilha-pdf-download` 43 de 43 e smoke das duas abas 9 de 9 (`@po`, cópia local). A espera do foco inicial nos testes (B-22 e B-32) **permanece**. Diálogos de `/lab` cobertos pela unidade do hook, sem E2E próprio (exige login). Limites: sem toque humano real, sem Firefox e WebKit, sem produção | `@sm` `@po` `@dev` `@qa` | — (independente; a B-22 continua válida) | 0,4 d | Teste de unidade do hook real que falha antes e passa depois (foco num descendente no disparo não é movido; fora, `body`, nada ou raiz → foco inicial; decisão no disparo, não na montagem; nenhum foco antes do disparo); três E2E (paciente, exame com letras, exame com dígitos e data intacta) que falham antes e passam depois; smoke das duas abas verde com a espera da B-22/B-32 mantida; mutantes M1 a M13 mortos; `lint`, `typecheck` e `test` verdes |

Linha nova: **nenhuma** (B-107 não usada).

## QA Results

Quinn (`@qa`), 2026-12-08. **Gate: PASS.** Arquivo: `docs/qa/gates/REL-FIX-052-foco-inicial-do-dialogo-nao-rouba-o-campo-que-a-pessoa-ja-escolheu.yml`. Revisado `5d80f2c..c92f7d2` (branch `local/b27` rebaseada sobre o `main` `adfaf79`) em cópias `git archive` fora da árvore (rascunho `qa-b27/`, não versionado); o worktree não recebeu mutação.

- **Escopo:** `git diff 5d80f2c..HEAD` só com os quatro arquivos da File List real; em `web/src` só o hook, 3 linhas `+` e nenhuma `-`; `.github`, `supabase` e `coverage-floor.json` sem diff; nenhuma linha removida nos testes; nenhum `only`, `skip`, `fixme`, `timeout` ou `console.` novo; 0 caractere invisível nas 433 linhas acrescentadas. **Conflito do rebase** em `tools-functional.spec.ts` conferido: o arquivo de `adfaf79` sem nenhuma linha removida mais exatamente as 86 linhas de `fec012a`; blocos da B-50 (`REL-FIX-047`, 15 testes) e da B-27 (`REL-FIX-052`, 5 testes) passam juntos no arquivo inteiro. Os commits rebaseados têm as mesmas linhas que os originais.
- **Vermelho e verde:** hook de `5d80f2c` com os testes novos: unidade 7/9, só (b) e (b2) falham; E2E AC8 (1), (2) e (3) falham 5 de 5, "sem toque" e "raiz" passam. Cabeça: unidade 9/9, bloco da story 25/25 e 50/50 (`--retries=0`).
- **Mutantes:** M1 a M13 refeitos, 13 mortos (M12 também em (e), como o `@dev` registrou). 18 próprios (`activeElement` no agendamento, raiz contando, `document.body.contains`, `queueMicrotask` e `requestAnimationFrame` no lugar do timer, foco nunca inicial, checagem só da raiz, diálogo aninhado por `closest`, filho direto, `instanceof HTMLInputElement`, `tagName`, `body` ou nulo bloqueando, vaivém do foco, `blur`, atraso de 300 ms e outros): 17 mortos; **1 vivo**, Q15 (atraso do timer de 0 para 300 ms) com `npm test` 2178/2178, `lint` e `typecheck` verdes: **TEST-RF52-01 (low)**, sem caminho no código entregue (0 ms) e fora dos ACs. Q06, Q08 e Q12 caem na unidade porque o dublê não tem a API (INFO-RF52-01).
- **Regressão (Chromium 1243, `next dev`, `--retries=0`):** `tools-functional.spec.ts` inteiro 53/53; `accessibility-keyboard` 9/9, `planilha-pdf-download` 1/1, `accessibility-axe` 62/62; smoke das duas abas (`chromium-tablet-smoke`, `--repeat-each=3`) 9/9, com a espera da B-22/B-32 intacta. Diálogos de `/lab` (óbito e inativação) só pela unidade do hook (D6).
- **Gate local:** `lint` 0, `typecheck` 0, `npm test` 2178/2178 (base 2169 + 9), `src/lib/**` 94,99 / 94,39 / 94,98, `src/app/api/**` 93,95 / 91,94 / 95,12 (iguais à base), "Piso de cobertura: OK.", `check:migrations` PASS.
- **Documentação:** DOC-RF52-01 (low): o Dev Agent Record cita os hashes e a base de antes do rebase (`fec012a`, `1c77b32`, `f28badf`, `0e81668`) e contagens da base antiga.
- **Condição:** COND-RF52-01 (CI do PR verde na cabeça mesclada, com os três "E2E Smoke"). **Navegador:** conferência do dono pendente (cursor no primeiro campo sem toque; tocar logo em "Nome do Tutor" e digitar; números no valor do parâmetro sem mudar a data; Escape devolve o cursor). Sem linha nova no plano.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-08 | 0.1 | Story criada (Draft) com reprodução por execução (480 tentativas pelo CDP, 160 sintéticas, 60 depois da correção, 40 delas sintéticas), desenho, ACs, mutantes, tarefas, riscos e decisões D1 a D6. | `@sm` (River) |
| 2026-12-08 | 0.2 | `@po *validate`: GO 9/10, Status Ready. Conferência por execução (sintético 20/20, CDP 0/30, achado da data do exame gravada errada com dígitos, E2E e unidade próprios, 13 mutantes mortos, 43/43 + smoke 9/9 com a correção); linhas do hook corrigidas; AC7 e AC8 ajustados; mutantes M11 a M13; tarefas e estimativa (0,4 d); seção "Decisões do `@po`" (D1 a D6) e texto do plano refeito. | `@po` (Pax) |
| 2026-12-08 | 0.3 | `@dev *develop`: vermelho (unidade só (b) e (b2); E2E AC8 5 de 5), correção no hook, M1 a M13 mortos, suítes existentes 110/110 e smoke 9/9, gate local verde (2150/2150); commits `fec012a`, `1c77b32`, `f28badf`; Status Ready for Review. | `@dev` (Dex) |
| 2026-12-08 | 1.0 | PR #119 mesclado (`2d7aea8`); CI do PR: run `48057901188` (`pull_request`, cabeça `e880b84`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2180 testes, `src/lib/**` 94.99%, 94.39% e 94.98% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 213 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48059289959` (`push`, `2d7aea8`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2180 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed* em Production (deployment `8378118306`, 2026-12-08 12:24 UTC) e em Preview. Plano atualizado (B-27 Concluída; sem linha nova). Status: Done | orquestrador (@devops) |
