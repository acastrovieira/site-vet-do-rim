# REL-FIX-077 — Controle de peso: salvar com falha repetida reinsere o aviso `role="alert"` (contador `falhasDoHistorico` também no `catch` do salvar)

**Status:** Done (2026-12-09; mesclada pelo PR #141, merge `f559516`; gate do `@qa` PASS; CI do PR: run `48402544401` (`pull_request`, cabeça `9dd58ef`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2283 testes, "Piso de cobertura: OK."; "E2E Public" 226 passed e 4 skipped, os 10 testes de `weight-history-safety.spec.ts` na primeira tentativa; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** correção de código mínima + teste (SDC) · **Data:** 2026-12-09
**Origem:** item **B-91** de `docs/plano-conclusao-2026-12.md:146`; decisão D5 da `REL-FIX-037` (`docs/stories/REL-FIX-037.controle-de-peso-limpar-tudo-avisa-e-aviso-a-vista.md`, D5 do `@po`, linha 350) e a execução do `@qa` no gate dela (`docs/qa/gates/REL-FIX-037-controle-de-peso-limpar-tudo-avisa-e-aviso-a-vista.yml`, `closure_proposals.b_91`).
**Base da medição:** `origin/main` em `6db0897` (Node do ambiente; `web/node_modules` do repositório): `npm test` **2275/2275**, "Piso de cobertura: OK." (medido hoje no worktree `/home/user/wt/b91`).
**Executor:** `@dev` (código e testes) e `@qa` (mutantes e gate) · **Estimativa:** **0,1 d** (a linha B-91 diz 0,05 d; a subida cobre o teste de forma novo e a edição de um teste da `REL-FIX-037`; palpite, não medido; ver D1).
**Dependência:** B-85 (`REL-FIX-037`) e B-94 (`REL-FIX-068`), ambas já no `main`. Nenhuma outra.
**Numeração:** `REL-FIX-077` indicada pelo orquestrador (074 a 076 reservados).
**Sem banco, sem migration, sem rota, sem tela nova.** Muda uma linha de `web/src/components/ferramentas/ControlePesoTool.tsx` e acrescenta testes. A ferramenta é pública: **a mudança não toca texto clínico, cálculo, validação nem calculadora** (conferido abaixo; se aparecer um caso que toque, parar e relatar).
**CodeRabbit:** o CLI roda só no WSL do dono; não exigido aqui (mesma prática das stories anteriores).

## Problema

### Em linguagem simples (para o dono)

No controle de peso, quando o navegador recusa gravar um registro novo (disco cheio, armazenamento bloqueado), a ferramenta mostra o aviso "O histórico local precisa de atenção". Se a pessoa clica "Salvar Registro" de novo e o navegador recusa de novo, o texto do aviso é o mesmo, a tela não muda e o aviso **não é anunciado outra vez** (para quem usa leitor de tela, nada acontece; para quem enxerga, não há sinal de que a segunda tentativa também falhou). A `REL-FIX-037` já corrigiu isso para "excluir" e "Limpar tudo" com um contador; o "Salvar" ficou de fora de propósito (D5) e esta story fecha o buraco com uma linha.

### No código (conferido em `6db0897`)

- `ControlePesoTool.tsx:201`: `const [falhasDoHistorico, setFalhasDoHistorico] = useState(0)`.
- `:508`: o bloco do aviso é `{erroStorage && (<div key={falhasDoHistorico} role="alert" ...>`. Só um contador diferente muda a `key` e faz o React inserir o bloco de novo (o texto igual não muda o estado).
- `:271` (`handleDeletar`) e `:282` (`handleLimpar`): `setFalhasDoHistorico((n) => n + 1)` no ramo de falha.
- `:237-265`, `handleSalvar`: o `catch (error)` (`:258-264`) só chama `setErroStorage(error instanceof RegistroPesoError ? error.message : 'Não foi possível salvar o histórico neste navegador.')`. Sem contador. O formulário **fica aberto** com os valores (o `setForm(criarFormInicial())` está no `try`), então a segunda tentativa é o mesmo texto: `setErroStorage` com o mesmo valor não renderiza de novo.
- `peso-controller.ts:104-114`, `escreverStorage`: com `setItem` que lança, grava `ultimoErroStorage` com o texto fixo "O navegador não permitiu salvar o histórico. Verifique o espaço disponível e as configurações de armazenamento antes de tentar novamente." e lança `RegistroPesoError`. É o texto que o spec já chama `TEXTO_GRAVACAO`.

## Reprodução por execução (2026-12-09)

**Método.** Cópia `git archive HEAD` do repositório inteiro em `/tmp/claude-0/s/745113839148/scratchpad/b91-sm/` (fora da árvore; **apagada no fim**; nada versionado), `web/node_modules` por cópia de hard link (`cp -al`; com link simbólico o Next recusa compilar fora da raiz do workspace), build de produção (`npm run build`), servidor `npm run start`. O servidor de desenvolvimento (`npm run dev`) falhou aqui com `ENOENT ... .next/dev/server/pages/_app/build-manifest.json`, então medi no build de produção. O Playwright da raiz pede `chromium-1228` e o ambiente tem `chromium-1243`: usei um `PLAYWRIGHT_BROWSERS_PATH` de rascunho com links `chromium-1228` e `chromium_headless_shell-1228` para os `1243`, com `PLAYWRIGHT_CHANNEL=chromium`, `--project=chromium --workers=1 --trace off`. O teste é um protótipo descartável acrescentado ao fim do spec da cópia (abre com 30 registros e `setItem` que lança, como `abrirComHistorico(page, 'setItem')`, conta inserções do aviso com o `contarInsercoesDoAviso` do spec, preenche o formulário e clica "Salvar Registro" duas vezes).

| Código | O que o protótipo mediu |
|---|---|
| **Base** (`6db0897`, sem a correção) | **Vermelho:** depois da 1ª falha, 1 inserção; depois da 2ª falha, `Expected: 2, Received: 1` (3 s de espera). É o defeito da linha B-91, agora reproduzido por mim (o `@qa` da `REL-FIX-037` já o tinha executado). |
| **Com a correção** (uma linha `setFalhasDoHistorico((n) => n + 1)` no fim do `catch` de `handleSalvar`, na cópia) | **Verde:** o spec inteiro, **9 testes** (os 8 de hoje, três antigos mais `AC7` a `AC10` da `REL-FIX-037`, mais o protótipo; a `REL-FIX-068` não tem testes próprios, reforçou o `esperarAvisoLegivel`), `9 passed (14.3 s)`, sem alterar nenhum dos 8. |
| **Testes de unidade com a correção** | `controle-peso-limpar-componente.test.ts`, `controle-peso-exclusao-componente.test.ts` e `guardrails/erros-nos-componentes.test.ts`: 46 testes, **45 verdes e 1 vermelho**: `REL-FIX-037 AC6: setFalhasDoHistorico é chamado exatamente duas vezes, ... no ramo de falha de handleDeletar e de handleLimpar` (`controle-peso-limpar-componente.test.ts:186-196`). **O AC13 da `REL-FIX-027` (`erros-nos-componentes.test.ts:1164-1175`) fica verde sem edição.** |

Não medido: a repetição do spec novo (`--repeat-each`), Firefox, WebKit e leitor de tela, o `npm run dev` do CI, o servidor com Turbopack do CI.

## Guardrails existentes que precisam seguir verdes (e um que precisa de edição mínima)

- **AC13 da `REL-FIX-027`** (`web/tests/unit/guardrails/erros-nos-componentes.test.ts:1164-1175`): filtra as chamadas `setErroStorage` do componente com **um argumento que é expressão condicional** e exige exatamente `error instanceof RegistroPesoError ? error.message : 'Não foi possível salvar o histórico neste navegador.'`. Chamar `setFalhasDoHistorico` no `catch` não toca essa contagem (medido: verde sem edição). **Proibido** nesta story: segunda chamada `setErroStorage`, mudar o argumento, o texto ou o `instanceof`.
- **AC6 da `REL-FIX-037`** (`web/tests/unit/controle-peso-limpar-componente.test.ts:157-196`), segundo teste (`:186`): hoje afirma que `setFalhasDoHistorico` é chamado **exatamente duas vezes**, em `handleDeletar` e `handleLimpar`, e percorre todas as chamadas exigindo que estejam num `if (resultado.aviso)`. Com a correção ele **reprova** (medido). Isso é o único teste existente que a mudança quebra e a linha B-91 não o cita: é o mesmo caso da D9 da `REL-FIX-037`, que editou 4 linhas do teste da `REL-FIX-034` sem afrouxar. A edição aqui é de **extensão**: três chamadas, funções `['handleSalvar', 'handleDeletar', 'handleLimpar']`, e o laço do `if (resultado.aviso)` passa a cobrir só as duas últimas (a de `handleSalvar` é provada pelo teste novo do AC4). Não pode afrouxar: continua exigindo `(n)=>n+1`, uma por função e nenhuma outra no arquivo. **Decisão do dono necessária? Não**, é só ajuste de teste; mas o `@po` deve confirmar (D2).
- `controle-peso-exclusao-componente.test.ts` (forma do `handleDeletar`, `key`, bloco `role="alert"`): verde sem edição (medido).
- `controle-peso-limpar-componente.test.ts`, os demais testes (forma do `handleLimpar`, `limparHistoricoComAviso`, `console.`, caractere invisível): verdes sem edição (medido, 45 de 46 verdes com a correção).
- `weight-history-safety.spec.ts`, os 8 testes de hoje (`does not mix...`, `requires a patient name...`, `warns instead of silently replacing...`, `AC7` a `AC10` da `REL-FIX-037`, com o `esperarAvisoLegivel` reforçado pela `REL-FIX-068`): verdes e sem edição (medido na cópia, 8 de 8). O arquivo está no grupo `weight-history-safety.spec.ts` de `web/tests/e2e-groups.json:18`, então o CI o roda.

## Diff mínimo esperado em `web/src`

Uma linha, em `web/src/components/ferramentas/ControlePesoTool.tsx`, no fim do `catch` de `handleSalvar`, depois do `setErroStorage(...)` (a ordem entre as duas é indiferente na tela; fica depois para o `setErroStorage(...)` seguir byte a byte como está):

```ts
      setFalhasDoHistorico((n) => n + 1)
```

Nada mais: nem em `peso-controller.ts`, nem no JSX, nem nos textos, nem em `validar`, `carregarRegistros` ou `try`.

**Texto clínico e calculadora (conferido):** o `catch` só trata o aviso de armazenamento do navegador. O diff não toca `ECC_DESCRICOES`, tabelas de ECC, faixas de peso, cálculo de variação, homologação ("Liberada", `ClinicalReviewNotice`), nem mensagens de validação. Se o `@dev` precisar sair da linha única, parar e relatar.

## Critérios de Aceitação

- [x] **AC1 (código).** O `catch` de `handleSalvar` chama `setFalhasDoHistorico((n) => n + 1)` **uma vez, de forma incondicional**, como instrução direta do bloco do `catch` (não dentro do `try`, de `finally`, de `if` nem de função aninhada). A chamada `setErroStorage` com expressão condicional do `catch` fica **idêntica** (mesmo argumento, mesmo texto); `git diff` de `web/src` com **uma** linha acrescentada e nenhuma removida.
- [x] **AC2 (navegador: reanúncio).** Teste novo em `web/tests/e2e/weight-history-safety.spec.ts`, no padrão do `AC10` da `REL-FIX-037` (relógio falso, 30 registros semeados, `Storage.prototype.setItem` que lança depois da carga, `contarInsercoesDoAviso`): preenche o formulário (nome sintético, espécie, peso, ECC, data de hoje) e clica "Salvar Registro" duas vezes; depois da 1ª falha há **1** inserção do aviso e depois da 2ª, **2** (`expect.poll`), sem aumentar depois de `page.clock.runFor(1_000)`. Em cada falha, `esperarAvisoLegivel(page, TEXTO_GRAVACAO)` passa (o aviso segue legível e na árvore de acessibilidade, como a `REL-FIX-068` exige), o histórico gravado é o mesmo de antes (`gravado(page)`), o formulário continua aberto com os valores digitados e `errosDaPagina` é `[]`. **Vermelho na base** (medido: 1 em vez de 2), verde com a correção.
- [x] **AC3 (navegador: formas legítimas).** Teste novo no mesmo spec, em sequência: depois das duas falhas do salvar, guardar a contagem de inserções `k` (com a correção, `k` = 2; na base, 1); (a) esvaziar "Nome do paciente" e clicar "Salvar Registro" mostra o erro de validação do campo, o aviso continua na tela e a contagem **continua `k`** (validar não é falha de armazenamento); (b) preencher o nome de novo, `liberarStorage(page, 'setItem')` e salvar: o registro aparece (31 linhas), o `gravado(page)` tem 31 registros, o aviso some (`toHaveCount(0)`), o formulário fecha e a contagem **continua `k`**; `errosDaPagina` é `[]`. As asserções são relativas a `k` (D4 do `@po`): o AC3 passa na base e na correção e mata S4; o "2" absoluto é do AC2.
- [x] **AC4 (forma por AST).** Arquivo novo `web/tests/unit/controle-peso-salvar-componente.test.ts`, no padrão de `controle-peso-limpar-componente.test.ts` (lê `ControlePesoTool.tsx` como texto, sem importar `src/`): em `handleSalvar`, (a) existe **exatamente um** `catch`; (b) as chamadas a `setFalhasDoHistorico` dentro de `handleSalvar` são exatamente uma, `flat` igual a `setFalhasDoHistorico((n)=>n+1)`, e é **filha direta** do bloco do `catch` (nem `try`, nem `finally`, nem condicional); (c) a chamada `setErroStorage` do `catch` é uma só e seu argumento é a mesma expressão condicional que o AC13 da `REL-FIX-027` trava (o teste novo **não** duplica o texto: confere só que existe uma chamada `setErroStorage` no `catch` e que `handleSalvar` não tem outra); (d) `setFalhasDoHistorico` é chamado em **exatamente três** pontos do arquivo, nas funções `handleSalvar`, `handleDeletar` e `handleLimpar` (nenhum em `carregarRegistros`, `validar`, efeito nem JSX). Cada asserção diz o motivo e onde ampliar.
- [x] **AC5 (edição mínima do teste da `REL-FIX-037`).** No teste `REL-FIX-037 AC6: setFalhasDoHistorico é chamado exatamente duas vezes ...` (`controle-peso-limpar-componente.test.ts:186-196`): o título e a lista esperada passam a três chamadas (`['setFalhasDoHistorico((n)=>n+1)', ...]` três vezes, funções `['handleSalvar', 'handleDeletar', 'handleLimpar']`); o laço que exige o `if (resultado.aviso)` passa a valer só para as chamadas de `handleDeletar` e `handleLimpar` (por exemplo `chamadas.slice(1)`, já que a ordem das três está presa pela lista de funções); o comentário de cabeçalho do arquivo (`:8-9`, "o contador sobe nos dois ramos de falha (excluir e limpar)") passa a citar também o `catch` do salvar. **Só mudam** o título desse teste, as duas listas `deepEqual`, a linha do laço e as linhas 8-9 do comentário (D2 do `@po`); nenhuma outra linha do arquivo muda. O `@dev` mostra o `git diff` desse arquivo no Dev Agent Record e confirma que não afrouxou (a contagem exata e o formato `(n)=>n+1` continuam exigidos).
- [x] **AC6 (guardrails).** `web/tests/unit/guardrails/erros-nos-componentes.test.ts` **verde sem edição** (AC13 da `REL-FIX-027` incluído); `controle-peso-exclusao-componente.test.ts` verde sem edição; os 8 testes de hoje do spec de navegador verdes sem edição e sem repetição.
- [x] **AC7 (escopo).** `git diff origin/main --stat`: só os arquivos da File List. Nenhuma mudança em `peso-controller.ts`, em texto visível ao usuário, em `validar`, em cálculo, em `ClinicalReviewNotice`, em `docs/plano-conclusao-2026-12.md` nem em `docs/STATUS.md`. Sem PII (nomes sintéticos).
- [x] **AC8 (gate).** Da raiz: `npm run lint`, `npm run typecheck` e `npm test` verdes ("Piso de cobertura: OK."); a contagem do `npm test` sobe só pelos testes novos de unidade (base 2275). O spec novo roda verde no Chromium (comando na seção "Como rodar o E2E aqui"); se não rodar, o `@dev` diz exatamente o que falhou.

## Mutantes que os testes devem matar

"Base" = `6db0897` sem a correção. Cada um aplicado à correção do `@dev`, um por vez, em cópia fora da árvore. **Só o S1 foi executado por mim**; os demais são o que os testes do AC2 a AC5 devem matar, a conferir pelo `@dev` e pelo `@qa`.

| Id | Mudança | Quem mata | Medido? |
|---|---|---|---|
| S1 | tirar `setFalhasDoHistorico((n) => n + 1)` do `catch` (é o código de hoje) | AC2 (navegador: 1 em vez de 2) e AC4 (b) e (d) | **Sim, no navegador**: vermelho, `Expected: 2, Received: 1`. AC4 e AC5: não executados |
| S2 | o contador no `try` (depois de `salvarPeso(...)`), não no `catch` | AC2 (a falha não conta: 1 em vez de 2) e AC4 (b) | não |
| S3 | o contador só `if (erroStorage)` (condicional) | AC4 (b): equivalente na tela (a 1ª falha monta o bloco de qualquer jeito, a 2ª conta), por isso a forma incondicional é presa por AST | não |
| S4 | o contador também na validação reprovada (antes do `return` de `handleSalvar`) | AC3 (a): a contagem passaria de 2 para 3 | não |
| S5 | o contador em `carregarRegistros` ou no efeito de carga | AC4 (d): três pontos, funções fixas | não |
| S6 | `(n) => n + 2`, `falhasDoHistorico + 1` ou outro formato | AC4 (b) e AC5 (forma `(n)=>n+1`); equivalente na tela | não |
| S7 | duas chamadas do contador no `catch` | AC4 (b): exatamente uma; equivalente na tela | não |
| S8 | o contador num `finally` ou fora do `catch` | AC4 (b) (filha direta do bloco do `catch`) e AC3 (b) (a contagem não pode subir no sucesso: o aviso nem existe, então é equivalente na tela; fica só pela forma) | não |
| S9 | `key` do bloco `role="alert"` removida ou fixa | AC6 da `REL-FIX-037` e AC2 (já mortos hoje por testes existentes; controle) | não |
| S10 | segunda chamada `setErroStorage` no `catch`, ou mudar o texto ou o `instanceof` | AC13 da `REL-FIX-027` (já existente, verde sem edição) | não |
| S11 | o contador sobe no sucesso do salvar | AC3 (b) só pega se houver aviso a reinserir: não há; **equivalente na tela**, pego por AC4 (b) | não |

Equivalentes na tela (S3, S6, S7, S8, S11): morrem só pela forma; declaradas aqui para o `@qa` não contá-las como falha do teste de navegador.

## Formas legítimas (devem continuar passando)

1. **Primeira falha do salvar** com o histórico já com aviso de leitura corrompida: um aviso só, com o texto do erro de gravação.
2. **Excluir e limpar** com falha: o contador continua subindo por falha, como na `REL-FIX-037` (AC7 a AC10 dela).
3. **Salvar com sucesso** (armazenamento normal): o formulário fecha, o registro entra, nenhum aviso (AC9 da `REL-FIX-037` cobre o ramo sem aviso; AC3 (b) cobre o sucesso depois de falhas).
4. **Validação reprovada** (nome vazio, espécie, peso, ECC, data no futuro): erros por campo, `FormErrorSummary`, sem aviso de armazenamento (teste `requires a patient name and rejects future dates`).
5. **Limite de 500 registros** ou data inválida vinda de `salvarPeso` (`RegistroPesoError` com outra mensagem): mesmo `catch`; o aviso mostra a mensagem do erro e passa a ser reinserido a cada falha igual (efeito desejado e coerente com o texto fixo de gravação). Não executado em navegador; fica coberto pela forma (AC4).

## Tarefas (ordem TDD)

- [x] **T1 (vermelho).** Escrever o teste do AC2 e, com ele, o do AC3; escrever `controle-peso-salvar-componente.test.ts` (AC4). Rodar contra o código de hoje: AC2 vermelho por "1 em vez de 2"; AC4 (b) e (d) vermelhos; AC3 (asserções relativas a `k`) passa hoje e vale como guarda da correção (confirmar).
- [x] **T2 (verde).** Acrescentar a linha única do AC1; editar o teste do AC6 da `REL-FIX-037` (AC5); rodar os arquivos isolados e `npm test`.
- [x] **T3 (mutantes).** S1 a S11 em cópia fora da árvore (`git archive HEAD`, `web/node_modules` por `cp -al`, build de produção, ver "Como rodar o E2E aqui"); apagar a cópia. Marcar checkboxes, File List, Dev Agent Record, Change Log. `lint`, `typecheck`, `test` da raiz.

## Como rodar o E2E aqui (medido hoje)

Cópia fora da árvore com `web/node_modules` por `cp -al`; `npm run build`; depois, de `web/`: `PLAYWRIGHT_BROWSERS_PATH=<dir com links chromium-1228 e chromium_headless_shell-1228 para os 1243 de /opt/pw-browsers> PORT=<livre> PLAYWRIGHT_HOST=127.0.0.1 PLAYWRIGHT_REUSE_EXISTING_SERVER=0 PLAYWRIGHT_USE_PRODUCTION_SERVER=1 PLAYWRIGHT_CHANNEL=chromium npx playwright test tests/e2e/weight-history-safety.spec.ts --project=chromium --workers=1 --trace off`. As mensagens `NEXT_PUBLIC_SUPABASE_URL is not configured` no log do servidor são do proxy sem variáveis de ambiente (apareceram nos testes que passam) e não afetam o spec. Não executado: o mesmo no worktree (o link simbólico de `web/node_modules` impede o build do Next).

## Riscos

- **R1. Teste existente quebra.** O AC6 da `REL-FIX-037` reprova com a correção (medido). Mitigação: AC5, edição de extensão com `git diff` no Dev Agent Record.
- **R2. Spec lento ou flaky.** O formulário tem seletor de ECC por menu e relógio falso; os rótulos usados no protótipo foram `Nome do paciente (obrigatório)`, `Espécie (obrigatório)`, `Peso atual (kg) (obrigatório)` e o botão do ECC com nome que contém "Escore de Condição Corporal"; o ECC foi escolhido por um botão cujo nome contém "Ideal" (primeiro encontrado). O `@dev` confirma os rótulos, usa o `esperarAvisoLegivel` e não usa espera fixa. Repetição do spec: não medida.
- **R3. Seletor do ECC frágil.** Se o texto "Ideal" aparecer em mais de um botão, o protótipo pega o primeiro; o `@dev` fixa a opção por nome exato do `ECC_DESCRICOES` (lê o rótulo no arquivo, não copia dos meus rascunhos).
- **R4. Anúncio para leitor de tela.** A reinserção do bloco `role="alert"` é o mecanismo escolhido pela `REL-FIX-037`; esta story não prova o anúncio em leitor real (NVDA, VoiceOver): não executado, fica de fora.
- **R5. Mensagem do salvar também usa `error.message` de `RegistroPesoError`** (limite de 500, data inválida): o contador também sobe nelas, o que é desejado. Sem teste de navegador próprio (forma 5).

## Fora de escopo

- O aviso fora da vista numa lista longa (AC11 condicional da `REL-FIX-037`, pergunta ao dono sem resposta).
- Qualquer mudança em `peso-controller.ts`, no texto do aviso, em `validar`, no cálculo, nas tabelas de ECC ou na homologação.
- Navegadores reais (Safari, Firefox) e leitor de tela.
- Centralizar o contador num helper (as três chamadas ficam como estão, no padrão da `REL-FIX-037`).
- Plano, `docs/STATUS.md`, gates e `.aiox-core/`: o orquestrador cuida.

## Não conferido (registro do `@sm`)

- `npm run lint` e `npm run typecheck` com a correção: não rodados (protótipo descartável). `npm test` da base: 2275, rodado.
- S2 a S11 e a repetição do spec: não executados.
- Firefox, WebKit, `npm run dev`, Turbopack do CI, leitor de tela real.
- Que o seletor "Ideal" do ECC do protótipo é o melhor para o teste definitivo (R3).

## Invariantes respeitados

Sem migration, sem credencial, sem produção, sem service role (invariantes 1 a 4 e 6 do `CLAUDE.md`: nada a tocar). Sem PII em logs, eventos ou relatórios: o spec usa nomes sintéticos ("Paciente sintético A"); o aviso não mostra dado clínico. Calculadora/texto clínico: intocados (conferido acima). `ControlePesoTool` segue liberada; o diff não altera a homologação.

## File List prevista

| Arquivo | Mudança |
|---|---|
| `web/src/components/ferramentas/ControlePesoTool.tsx` | `+1` linha: `setFalhasDoHistorico((n) => n + 1)` no `catch` de `handleSalvar` |
| `web/tests/unit/controle-peso-salvar-componente.test.ts` | novo: forma do `catch` de `handleSalvar` e três pontos do contador (AC4) |
| `web/tests/unit/controle-peso-limpar-componente.test.ts` | edição mínima do teste `REL-FIX-037 AC6 ... exatamente duas vezes` (AC5) e do comentário de cabeçalho |
| `web/tests/e2e/weight-history-safety.spec.ts` | 2 testes novos (AC2 e AC3), sem editar os 8 de hoje |
| `docs/stories/REL-FIX-077.controle-de-peso-salvar-com-falha-repetida-reanuncia-o-aviso.md` | checkboxes, Dev Agent Record, File List, Change Log |

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1. Estimativa 0,1 d** (a linha diz 0,05 d): a linha previa uma linha e um teste de navegador; há também um teste de forma novo e a edição do AC6 da `REL-FIX-037`. Palpite, não medido. Se preferir 0,05 d, tirar o AC4 e deixar o AC5 mínimo (perde S2, S5, S7, S8 por forma).
- **D2. Edição do teste da `REL-FIX-037` (AC5).** A linha B-91 só cita o guardrail da `REL-FIX-027` ("verde sem edição"), que de fato fica verde. O teste que quebra é outro (AC6 da `REL-FIX-037`). Proposta: editar como extensão (D9 da `REL-FIX-037` fez o mesmo no teste da `REL-FIX-034`). Alternativa: não editar e deixar o teste novo do AC4 provar o conjunto; descartada, porque o teste antigo exige "exatamente duas" e ficaria vermelho.
- **D3. Forma incondicional presa por AST (AC4 b).** S3, S6, S7, S8 e S11 são equivalentes na tela e só a forma os pega. Proposta: prender, no padrão da `REL-FIX-037` (que prende `(n)=>n+1`). Alternativa: aceitar variantes equivalentes e deixar só o navegador; mais flexível e mais fraca.

## Texto proposto para o plano

Linha B-91 inteira, para o orquestrador (6 colunas, 7 barras, sem barra dentro de célula):

| B-91 | Controle de peso, salvar com falha repetida sem reanúncio (origem: `REL-FIX-037`, D5). Story `REL-FIX-077` (Ready, GO 9/10 do `@po`). `ControlePesoTool.tsx`, `handleSalvar` (`catch` de `salvarPeso`): se o navegador recusar gravar duas vezes seguidas com o mesmo texto, o estado não muda e o aviso `role="alert"` não é inserido de novo (mesmo defeito que a `REL-FIX-037` corrige para excluir e limpar; executado pelo `@qa` no gate da `REL-FIX-037` e reproduzido de novo pelo `@sm` em build de produção em `6db0897`: duas falhas seguidas do salvar, com `setItem` que lança, dão 1 inserção do alerta no Chromium em vez de 2). Aplicar o contador `falhasDoHistorico` também no `catch` do salvar (uma linha, `setFalhasDoHistorico((n) => n + 1)`, medida: com ela o spec inteiro de 9 testes passa), sem mexer na chamada condicional de `setErroStorage` que o AC13 da `REL-FIX-027` conta (medido verde sem edição), e acrescentar o teste de navegador ao spec do controle de peso. Medido: a linha quebra um teste da `REL-FIX-037` (AC6, "exatamente duas vezes" em `controle-peso-limpar-componente.test.ts`), que ganha uma extensão mínima. Sem mudar cálculo, validação, texto clínico nem a homologação "Liberada". Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-85 | 0,1 d | Teste que falha antes e passa depois: duas falhas seguidas do salvar dão 2 inserções do alerta, com o aviso legível em cada uma, o histórico gravado intacto e o formulário aberto; validação reprovada depois das falhas não insere o aviso e salvar com o armazenamento liberado fecha o formulário, mostra o registro e tira o aviso; teste de forma novo prende uma só chamada do contador, incondicional, no `catch` de `handleSalvar`, e três pontos no arquivo; edição mínima (sem afrouxar) do AC6 da `REL-FIX-037`; guardrail `erros-nos-componentes.test.ts` verde sem edição; os 8 testes de hoje do spec verdes; `lint`, `typecheck` e `test` verdes |

## Decisões do `@po`

Validação de 2026-12-09 (Pax), **GO 9/10**. Tudo abaixo conferido no código de `6db0897` e por execução em cópia fora da árvore (`git archive HEAD` de `web/` e `docs/`, `node_modules` por link simbólico; **apagada no fim**; nada versionado).

- **D1 — Estimativa 0,1 d: aceita.** Uma linha de código, um arquivo de teste de forma novo, dois testes de navegador e a edição de um teste existente; 0,05 d não cobre. A coluna de estimativa do texto do plano já diz 0,1 d.
- **D2 — Edição do teste da `REL-FIX-037` (AC5): autorizada como extensão, sem afrouxar.** Conferido: com a linha da correção, `controle-peso-limpar-componente.test.ts` + `controle-peso-exclusao-componente.test.ts` + `guardrails/erros-nos-componentes.test.ts` dão 45 de 46, e o único vermelho é `REL-FIX-037 AC6: ... exatamente duas vezes` (o relato do `@sm` confere). Com o protótipo da edição (título, as duas listas com três itens e `['handleSalvar', 'handleDeletar', 'handleLimpar']`, laço em `chamadas.slice(1)`): 46 de 46. Não afrouxa: a contagem exata, o formato `(n)=>n+1` e o `if (resultado.aviso)` de excluir e limpar seguem exigidos; mutante "contador do `handleLimpar` fora do `if`" segue morto pelo teste editado (e pelo AC4 da `REL-FIX-037`). O AC5 foi corrigido: as linhas do comentário são 8-9 (não 7-8) e nenhum nome de teste cita "nos dois ramos" (só o comentário); a edição permitida ficou fechada em título, duas listas, laço e comentário. Qualquer outra edição desse arquivo volta ao `@po`.
- **D3 — Forma incondicional presa por AST (AC4 b): sim.** Protótipo do AC4 (b), (c) e (d) rodado contra a correção (verde) e contra os mutantes, um por vez: S1, S2 (contador no `try`), S3 (`if (erroStorage)`), S5 (contador em `carregarRegistros`), S6 (`n + 2`), S7 (duas chamadas), S8 (`finally`) e S10 (segunda chamada `setErroStorage` com texto fixo) **mortos pelo AC4**. S3 e S8 só o AC4 mata (o AC6 editado da `REL-FIX-037` pula a chamada do salvar, por desenho); S10 escapa do AC13 da `REL-FIX-027` (ele só filtra chamadas com expressão condicional) e é morto pelo AC4 (c). Sem o AC4 esses mutantes viveriam: por isso a trava fica.
- **D4 — AC3 com asserções relativas (correção do `@po`).** O AC3 do `@sm` exigia contagem 2 depois da validação e do sucesso, mas a T1 dizia que o AC3 "passa hoje": na base a contagem depois de duas falhas é 1, então as duas afirmações não fechavam. Agora o AC3 guarda `k` depois das falhas e exige que não suba; o 2 absoluto é só do AC2.
- **Texto clínico, calculadora, validação, homologação:** a mudança é uma linha no `catch` de `handleSalvar` (`ControlePesoTool.tsx:258-264`), que só trata o aviso de armazenamento; não toca `ECC_DESCRICOES`, `validar`, `peso-controller.ts`, cálculo, `ClinicalReviewNotice` nem texto visível. Lint do componente e do teste editado com a correção: 0 erros (`npx eslint` nos dois arquivos, na cópia).
- **Plano:** o texto proposto tem exatamente 7 barras verticais (contado) e nenhuma barra dentro de célula; o status entre parênteses passou de "Draft" para "Ready, GO 9/10 do `@po`".

## Validação do `@po` (10 pontos)

| # | Item | Nota | Observação |
|---|---|---|---|
| 1 | Título claro | 1 | |
| 2 | Descrição do problema | 1 | `catch` de `handleSalvar` sem contador; `handleDeletar` (`:271`) e `handleLimpar` (`:282`) com `setFalhasDoHistorico((n) => n + 1)`; `key={falhasDoHistorico}` em `:508`: conferidos |
| 3 | ACs testáveis | 0,5 | AC3 incoerente com a T1 (contagem absoluta) e AC5 com linhas e alvo do comentário errados: corrigidos (D2, D4) |
| 4 | Escopo dentro e fora | 1 | |
| 5 | Dependências | 1 | B-85 e B-94 no `main` |
| 6 | Estimativa | 1 | D1 |
| 7 | Valor | 1 | reanúncio do aviso a quem usa leitor de tela |
| 8 | Riscos | 1 | R1 medido; R2/R3 delegados ao `@dev` com critério |
| 9 | Critério de pronto | 1 | AC8 (gate) e AC6/AC7 |
| 10 | Alinhamento com plano e origem | 0,5 | a linha B-91 diz que o guardrail da `REL-FIX-027` fica verde sem edição (fica, medido), mas não previa o teste da `REL-FIX-037` que quebra; tratado no AC5 e no texto do plano |

**Total 9/10: GO.** Status Draft → Ready.

Não executado pelo `@po`: E2E (S1 no navegador é do `@sm`), `npm test` completo, `typecheck`, S4, S9 e S11.

`[AUTO-DECISION]` AC3 absoluto ou relativo → relativo (motivo: com o absoluto, a T1 não fecha na base; o 2 já é provado no AC2).
`[AUTO-DECISION]` Forma do laço no AC5 → `chamadas.slice(1)` como exemplo, não exigido (motivo: a ordem já está presa pela lista de funções; qualquer filtro equivalente por nome de função serve).

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Objetivo e valor claros (problema em linguagem simples e no código, arquivo:linha conferido em `6db0897`) | OK |
| Relação com o plano e dependência (B-91, depende da B-85, já no `main`) | OK |
| Arquivos a mudar identificados (File List); sem variável de ambiente, sem API | OK |
| Referências com seção (D5 da `REL-FIX-037`, AC13 da `REL-FIX-027`, `REL-FIX-068`) | OK |
| Autocontida: diff de uma linha, medição na base e com a correção, como rodar o E2E aqui | OK |
| Casos de borda: validação reprovada depois de falhas, sucesso depois de falhas, outras mensagens do `RegistroPesoError` | OK |
| Teste: TDD, cenários, mutantes (S1 medido, S2 a S11 por executar), formas legítimas, guardrails que seguem verdes | OK |
| Sem invenção (Art. IV): o que foi executado está dito; o que não foi, em "Não conferido" | OK |
| CodeRabbit | N/A, mesma prática das stories anteriores (CLI só no WSL do dono) |
| Pendências | D1 a D3 do `@po`; rótulos do formulário no spec definitivo a confirmar pelo `@dev` (R2, R3) |

`[AUTO-DECISION]` Contador depois do `setErroStorage(...)` no `catch` → deixa a chamada do AC13 da `REL-FIX-027` intacta (motivo: ordem indiferente na tela; guardrail medido verde).
`[AUTO-DECISION]` Editar o AC6 da `REL-FIX-037` como extensão → D2 (motivo: medido que reprova com a correção; mesmo caso da D9 da `REL-FIX-037`).
`[AUTO-DECISION]` Teste de forma novo em arquivo separado → não mexer mais no arquivo da `REL-FIX-037` do que o necessário (motivo: diff mínimo e leitura clara).
`[AUTO-DECISION]` Estimativa 0,1 d → palpite, D1.

## File List (real)

| Arquivo | Mudança |
|---|---|
| `web/src/components/ferramentas/ControlePesoTool.tsx` | `+1` linha: `setFalhasDoHistorico((n) => n + 1)` no fim do `catch` de `handleSalvar`, depois do `setErroStorage(...)` (intacto) |
| `web/tests/unit/controle-peso-salvar-componente.test.ts` | novo: 4 testes de forma por AST (AC4 a, b, c, d) |
| `web/tests/unit/controle-peso-limpar-componente.test.ts` | edição D2: comentário das linhas 8-9, título do teste `REL-FIX-037 AC6 ... exatamente três vezes`, as duas listas `deepEqual` e o laço em `chamadas.slice(1)` (6 linhas trocadas, nenhuma outra) |
| `web/tests/e2e/weight-history-safety.spec.ts` | `+101` linhas, `0` removidas: bloco `REL-FIX-077` com AC2 e AC3 e os auxiliares `preencherRegistro` e `esperarFormularioPreenchido`; os 8 testes de antes intactos |
| `docs/stories/REL-FIX-077.controle-de-peso-salvar-com-falha-repetida-reanuncia-o-aviso.md` | Status, checkboxes, File List, Dev Agent Record, Change Log |

`git diff 6db0897 --stat` (antes do commit da story): só os cinco arquivos acima (AC7). Nada em `peso-controller.ts`, texto visível, `validar`, cálculo, `ClinicalReviewNotice`, plano ou `docs/STATUS.md`.

## Dev Agent Record

**Agente:** `@dev` (Dex), 2026-12-09, worktree `/home/user/wt/b91`, branch `local/b91`. Commit do código e testes: `f515ee5`.

### TDD (tudo executado)

1. **Vermelho, unidade (base sem a linha):** `controle-peso-salvar-componente.test.ts` deu 2 de 4: AC4 (b) e (d) vermelhos, (a) e (c) verdes (a forma de hoje já tem um `catch` e um `setErroStorage`).
2. **Vermelho, navegador (base sem a linha, build de produção na cópia):** spec inteiro `9 passed, 1 failed`; o vermelho é o AC2 em `expect.poll(...).toBe(2)` depois da 2ª falha, `Expected: 2, Received: 1`. O AC3 passou na base, como a D4 prevê. Os 8 testes de antes passaram.
3. **Verde:** linha única do AC1 e edição D2. Os 4 arquivos de unidade (`controle-peso-salvar-componente`, `controle-peso-limpar-componente`, `controle-peso-exclusao-componente`, `guardrails/erros-nos-componentes`): **50/50**. O spec inteiro: **10 passed**, depois **50 passed** com `--repeat-each=5 --retries=0 --workers=1` (1,9 min) e **30 passed** com `--repeat-each=3 --workers=3 --retries=0`. Nenhum teste instável.

### Diff do teste da `REL-FIX-037` (AC5)

```diff
-// AC6: o bloco role="alert" tem `key={falhasDoHistorico}` e o contador sobe nos dois
-// ramos de falha (excluir e limpar), para o aviso ser inserido de novo a cada falha.
+// AC6: o bloco role="alert" tem `key={falhasDoHistorico}` e o contador sobe nos ramos de
+// falha (excluir, limpar e o catch do salvar, REL-FIX-077), para o aviso voltar a cada falha.
@@
-test('REL-FIX-037 AC6: setFalhasDoHistorico é chamado exatamente duas vezes, como (n)=>n+1, no ramo de falha de handleDeletar e de handleLimpar', () => {
+test('REL-FIX-037 AC6: setFalhasDoHistorico é chamado exatamente três vezes, como (n)=>n+1, no catch de handleSalvar (REL-FIX-077) e no ramo de falha de handleDeletar e de handleLimpar', () => {
-  assert.deepEqual(chamadas.map(flat), ['setFalhasDoHistorico((n)=>n+1)', 'setFalhasDoHistorico((n)=>n+1)'])
-  assert.deepEqual(chamadas.map(funcaoQueContem), ['handleDeletar', 'handleLimpar'])
-  for (const chamada of chamadas) {
+  assert.deepEqual(chamadas.map(flat), ['setFalhasDoHistorico((n)=>n+1)', 'setFalhasDoHistorico((n)=>n+1)', 'setFalhasDoHistorico((n)=>n+1)'])
+  assert.deepEqual(chamadas.map(funcaoQueContem), ['handleSalvar', 'handleDeletar', 'handleLimpar'])
+  for (const chamada of chamadas.slice(1)) {
```

Não afrouxa: a contagem continua exata (três), o formato `(n)=>n+1` é exigido nas três e as chamadas de `handleDeletar` e `handleLimpar` continuam presas ao `if (resultado.aviso)`. A de `handleSalvar` é presa pelo AC4 (b). A ordem é presa pela lista de funções.

### Mutantes (executados, um por vez, na cópia; resultado real)

Unidade = os 4 arquivos acima (50 testes no código corrigido). Navegador = spec inteiro, build de produção, `--retries=0`.

| Id | Mutação aplicada | Unidade | Navegador |
|---|---|---|---|
| S1 | linha removida (código da base) | **morto**: `REL-FIX-037 AC6`, AC4 (b), AC4 (d) | **morto**: AC2 `Expected: 2, Received: 1` (passo 2 do TDD) |
| S2 | contador no `try`, depois de `salvarPeso(...)`, fora do `catch` | **morto**: AC4 (b) | **morto**: AC2 `Expected: 2, Received: 1` |
| S3 | `if (erroStorage) setFalhasDoHistorico((n) => n + 1)` no `catch` | **morto**: AC4 (b) | não executado (equivalente na tela, segundo a story) |
| S4 | contador também no `return` da validação reprovada | **morto**: `REL-FIX-037 AC6`, AC4 (b), AC4 (d) | **morto**: AC3 (a) `Expected: 2, Received: 3` (k + 1) |
| S5 | contador também em `carregarRegistros` | **morto**: `REL-FIX-037 AC6`, AC4 (d) | não executado |
| S6 | (a) `(n) => n + 2`; (b) `falhasDoHistorico + 1` | **mortos** os dois: `REL-FIX-037 AC6`, AC4 (b), AC4 (d) | não executado (equivalente na tela) |
| S7 | duas chamadas do contador no `catch` | **morto**: `REL-FIX-037 AC6`, AC4 (b), AC4 (d) | não executado (equivalente na tela) |
| S8 | contador num `finally`, fora do `catch` | **morto**: AC4 (b) | não executado (equivalente na tela) |
| S9 | `key={falhasDoHistorico}` removida do bloco `role="alert"` | **morto**: `REL-FIX-037 AC6` (teste da `key`) | **morto**: AC10 x2 (`REL-FIX-037`) e AC2, os três `Expected: 2, Received: 1` |
| S10 | segunda chamada `setErroStorage('Falha ao salvar.')` no `catch` | **morto**: AC4 (c) (o AC13 da `REL-FIX-027` fica verde, como a D3 previu) | não executado |
| S11 | contador também no sucesso do `try` | **morto**: `REL-FIX-037 AC6`, AC4 (b), AC4 (d) | **vivo**: 10 passed. Equivalente na tela, como a story declara |

### Defeito achado e corrigido no meu teste (antes do commit)

Na primeira rodada dos mutantes, S2, S3 e S8 derrubaram o arquivo inteiro e o kernel matou um processo por falta de memória. A causa era o AC4 (b) com `assert.equal(instrucao.parent, clausula.block)`: quando falha, o `assert` tenta montar o diff de dois nós do AST, que formam um grafo enorme ligado por `parent`. Troquei por `assert.equal(instrucao.parent === clausula.block, true, ...)`. Refeitos S1 a S11, sem estouro de memória. O resultado está na tabela.

### Gate (da raiz do worktree, com a correção)

- `npm run lint`: saída 0.
- `npm run typecheck`: saída 0.
- `npm test`: **2279/2279** (`fail 0`, `cancelled 0`, `skipped 0`), "Piso de cobertura: OK.". São 2275 da base mais os 4 testes novos do AC4.

### Como o E2E rodou aqui

Cópia em `/tmp/claude-0/s/745113839148/scratchpad/b91-dev/` (`git archive HEAD` + arquivos alterados; `web/node_modules` por `cp -al`; **apagada no fim**). `npm run build`, depois `PLAYWRIGHT_BROWSERS_PATH=<links chromium-1228 e chromium_headless_shell-1228 para os 1243> PORT=<livre> PLAYWRIGHT_HOST=127.0.0.1 PLAYWRIGHT_REUSE_EXISTING_SERVER=0 PLAYWRIGHT_USE_PRODUCTION_SERVER=1 PLAYWRIGHT_CHANNEL=chromium npx playwright test tests/e2e/weight-history-safety.spec.ts --project=chromium --workers=1 --trace off --retries=0`. O log do servidor mostra os erros já conhecidos `NEXT_PUBLIC_SUPABASE_URL is not configured`, sem efeito no spec.

### Decisões de implementação

- O ECC é escolhido pelo botão cujo nome começa com `ECC 5 — Ideal ` (o rótulo do 5 em `ECC_DESCRICOES`, lido em `src/lib/dieta-renal-calculator.ts:420`; com o espaço final não pega `ECC 4 — Abaixo do ideal`) (R3). A data fica no valor padrão (hoje). O seletor do botão do ECC é `/^Escore de Condição Corporal \(ECC\)/`.
- Sem espera fixa: contagens por `expect.poll`, `page.clock.runFor(1_000)` só no relógio falso (o mesmo padrão do AC10), e asserções com nova tentativa do Playwright.
- AC3 em teste próprio, que repete as duas falhas e guarda `k`. Não depende da ordem nem do estado do AC2 (`fullyParallel`).
- `[AUTO-DECISION]` Trailer `Co-Authored-By` dos commits → `Claude Opus 5.5` (motivo: o lembrete de atribuição do sistema substitui o texto do briefing; o briefing indicava outro nome de modelo).

### Não executado

- Mutantes S3, S5, S6, S7, S8 e S10 no navegador (equivalentes na tela ou fora do alcance do spec; mortos pela forma).
- Firefox e WebKit, `npm run dev` / Turbopack do CI, leitor de tela real (R4).
- `npm run check:predeploy` e CodeRabbit (o CLI só roda no WSL do dono).
- O CI do PR: a estabilidade "na primeira tentativa" foi medida só aqui (50/50 com `--workers=1` e 30/30 com `--workers=3`, sempre com `--retries=0`).

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-12-09 | `@sm` (River) | Draft. |
| 2026-12-09 | `@po` (Pax) | Validada: GO 9/10; Status Ready; AC3 com asserções relativas (D4), AC5 com a edição permitida fechada (D2), T1 coerente; D1 a D3 decididas; "Decisões do `@po`", "Validação do `@po`" e status no texto do plano. |
| 2026-12-09 | `@dev` (Dex) | Implementada em TDD (`f515ee5`): linha única no `catch` de `handleSalvar`, teste de forma novo (AC4), edição D2 do AC6 da `REL-FIX-037`, AC2 e AC3 no spec de navegador; mutantes S1 a S11 executados; `npm test` 2279/2279; Status Ready for Review. |
| 2026-12-09 | orquestrador (`@devops`) | PR #141 mesclado (`f559516`); CI do PR: run `48402544401` (`pull_request`, cabeça `9dd58ef`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2283 testes, "Piso de cobertura: OK."; "E2E Public" 226 passed e 4 skipped, os 10 testes de `weight-history-safety.spec.ts` na primeira tentativa; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48404916902` (`push`, `f559516`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2283 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped; Vercel: deployment de Production `8422799049` success (21:05 UTC) no commit. Plano atualizado (B-91 concluída); Status: Ready for Review → Done |

## QA Results

**Revisor:** `@qa` (Quinn) · **Data:** 2026-12-09 · **Cabeça:** `8240298` · **Base:** `6db0897` · **Gate:** `docs/qa/gates/REL-FIX-077-controle-de-peso-salvar-com-falha-repetida-reanuncia-o-aviso.yml`

**Veredito: PASS.** AC1 a AC8 cumpridos, conferidos por execução do `@qa` (não pelo relato).

- **Escopo:** `git diff --numstat 6db0897..HEAD`: `ControlePesoTool.tsx` +1 -0 (a linha no fim do `catch` de `handleSalvar`, `setErroStorage(...)` intacto); teste de forma novo +118; `controle-peso-limpar-componente.test.ts` +6 -6, só o que a D2 autoriza; spec +101 -0; a story. Nada em `peso-controller.ts`, texto visível, `validar`, cálculo, ECC, `ClinicalReviewNotice` ou homologação. `guardrails/erros-nos-componentes.test.ts` sem diff e verde (AC13 da `REL-FIX-027`).
- **Gate local (raiz do worktree):** `lint` 0, `typecheck` 0, `npm test` **2279/2279** (2275 + 4), "Piso de cobertura: OK.".
- **Teste editado da `REL-FIX-037` não afrouxa:** "contador do `handleLimpar` fora do `if`" morto (REL-FIX-037 AC4 e AC6 editado); "contador do `handleDeletar` removido" morto (REL-FIX-034 AC5, REL-FIX-037 AC6 editado, AC4 (d)).
- **Mutantes de unidade (cópia fora da árvore, apagada):** S1, S2, S3, S8 e S10 mortos; próprios: contador em `queueMicrotask` (morto, AC4 b), contador do `handleDeletar` movido para o `catch` do salvar (morto, quatro testes), ordem trocada no `catch` (vivo, equivalente; INFO-RF77-01).
- **E2E, build de produção, Chromium:** spec inteiro **10 passed**; `--repeat-each=5 --retries=0 --workers=1` **50 passed**, 0 flaky. S1 (base) no navegador: AC2 vermelho, `Expected: 2, Received: 1`.
- **Regressão de comportamento (sondas descartáveis):** a primeira falha insere o aviso uma vez só e fica em 1 depois de 2 s de relógio (sem anúncio duplo); a `key` remonta só o bloco `role="alert"` (irmão do formulário): foco segue no "Salvar Registro" e os valores digitados, inclusive "Observações", ficam; salvar com sucesso depois de falha grava, fecha o formulário e tira o aviso (AC3 b); com aviso de leitura já na tela, cada salvar insere o aviso uma vez (na base, 0).
- **Condição:** COND-RF77-01 (CI do PR: base do `main` mais 4 no "Quality Gates"; os 10 testes de `weight-history-safety.spec.ts` na primeira tentativa no "E2E Public", 0 flaky; se não, volta ao `@dev` sem repetir job).
- **Não executado pelo `@qa`:** CI do PR, rebase, S4/S5/S6/S7/S9/S11 na unidade, mutantes no navegador além do S1, Firefox/WebKit, `npm run dev`/Turbopack, leitor de tela real, `check:predeploy`, CodeRabbit.

`[AUTO-DECISION]` Status → mantido em Ready for Review (motivo: o `@qa` só edita QA Results; o orquestrador põe Done depois do merge).
