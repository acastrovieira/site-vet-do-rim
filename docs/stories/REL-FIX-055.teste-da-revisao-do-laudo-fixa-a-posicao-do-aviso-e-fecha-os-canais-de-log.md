# REL-FIX-055 — Teste da revisão do laudo lido pela IA: fixar a posição do aviso do PDF e fechar os canais de log que a captura não vê

**Status:** Done (2026-12-08; mesclada pelo PR #118, merge `1d95821`; gate do `@qa` PASS; CI do PR: run `48052925046` (`pull_request`, cabeça `987cac3`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2171 testes, `src/lib/**` 94.99%, 94.39% e 94.98% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 208 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC); **nenhum arquivo de `web/src` muda** · **Data:** 2026-12-08
**Base da validação:** `main` em `adfaf79` (Node 22.23.5): `npm test` **2169/2169**, "Piso de cobertura: OK.". Os arquivos desta story (`page.tsx`, `laudo-pdf-link.ts`, `PdfOriginalIndisponivelAviso.tsx`, o teste e `support/pagina/`) são idênticos entre `0e81668` e `adfaf79` (`git diff --quiet`); só as contagens totais da suíte mudam (2141 do `@sm` viram 2169).
**Origem:** item **B-104** de `docs/plano-conclusao-2026-12.md:156` (origem: B-57; achados low TEST-RF49-01 e TEST-RF49-02 do gate `docs/qa/gates/REL-FIX-049-aviso-e-log-quando-o-link-do-pdf-na-revisao-do-laudo-nao-e-gerado.yml`, mutantes Q01, Q14 e Q15, linhas 140, 153 e 154).
**Executor:** `@dev` (teste) e `@qa` (mutantes e gate) · **Estimativa:** **0,1 d**, a da linha B-104, mantida (um arquivo de teste, cerca de 30 linhas; o tempo vai nas rodadas de mutante; palpite, não medido; o protótipo desta story levou menos que isso). Mantida pelo `@po`: o `GOLDEN_ERRO`, o segundo teste do capturador e o comentário do AC9 somam cerca de 20 linhas, já prototipadas.
**Dependência:** `REL-FIX-049` (B-57), Done e no `main` (PR #113). Árvore do levantamento: `main` em `0e81668`, Node 22.23.5.
**Numeração:** `REL-FIX-055` indicada pelo orquestrador.

## Problema

### Em linguagem simples (para o dono)

Na tela de revisão de um laudo lido pela IA, quando o link temporário do PDF original não pode ser gerado, a página mostra um aviso ("Não foi possível abrir o PDF original agora...") e o servidor registra uma linha de log só com o código do erro, sem o caminho do arquivo. Isso já está certo, já está em `main` e tem teste (`REL-FIX-049`).

O teste que protege isso tem duas folgas, achadas pelo `@qa` ao tentar estragar o código de propósito:

1. **Onde o aviso aparece.** O teste confere que o aviso existe, mas não onde. Se alguém mover o aviso para baixo do formulário de revisão, longe de onde ficava o botão, nada fica vermelho. Quem revisa poderia não ver o aviso.
2. **Por onde o log sai.** O teste "escuta" cinco formas de log do servidor, mas não todas. Se alguém acrescentar uma linha que escreve o **caminho do arquivo** por uma forma que o teste não escuta, tudo continua verde e o caminho (dado do paciente) iria para o log.

O código de hoje **não tem nenhum dos dois defeitos** (lido e medido pelo `@qa`; reconferido aqui). Esta story só fecha as duas folgas do teste, para proteger contra mudança futura. Ninguém é atingido hoje; nada muda na tela nem no servidor.

### No código (conferido em `0e81668`)

| O quê | Onde | Fato |
|---|---|---|
| Ordem na página | `web/src/app/lab/pacientes/[petId]/laudos/[laudoId]/revisao/page.tsx:75` (`<h1>`), `:103` (`<PdfOriginalIndisponivelAviso />`), `:104` (`<AiReviewStandalone ... />`) | Hoje: título, aviso, `AiReviewStandalone`. A posição não é conferida por nenhum teste |
| Conferência do aviso | `web/tests/unit/lab-revisao-link-do-pdf.test.ts:124-131` (`assertAvisoSemBotao`) | Só `includes` (aviso, ausência do botão, stub do `AiReviewStandalone`, título). **Nenhum índice, nenhuma ordem** |
| Captura de log | mesmo arquivo, `:77` (`NIVEIS = ['error', 'warn', 'log', 'info', 'debug']`) e `:79-88` (`capturandoConsole`) | Substitui só esses cinco métodos de `console`. `console.dir` e as escritas diretas em `process.stdout` e `process.stderr` não passam por ali |
| Asserção do log | `:113-122` (`assertLogSoDoCodigo`) | Exige `logs.length === 1`, nível `error`, dois argumentos, etiqueta e `{ code }`, e nenhum dado proibido. Qualquer entrada a mais em `logs` já a derruba; por isso **basta ampliar a captura**, a asserção não muda |
| Função sob teste | `web/src/lib/lab/laudo-pdf-link.ts:27` e `:33` | Hoje só duas chamadas `console.error(LOG_LABEL, { code: ... })`; nenhum outro `console.` nem `process.std` |
| Guardrail de fonte que já existe | teste `AC8` (`:270-278`) | Cobre `page.tsx` (sem `createSignedUrl`, sem `console.`, um aviso, uma chamada). **Não cobre `laudo-pdf-link.ts`** |

## Reprodução por execução (2026-12-08, Node 22.23.5, `0e81668`)

Tudo em **cópias** de `git archive HEAD` fora da árvore (`web/node_modules` por ligação simbólica; a árvore de trabalho não foi tocada), em `/tmp/claude-0/s/933048846366/scratchpad/sm-b104/`. Saídas brutas de `npm test`: `m1.out` a `m5.out`, `base.out`, `p1.out` a `p3.out`.

**Base** (`copy`, sem mutante): `npm test` exit 0; **2141 testes, 2141 pass, 0 fail, 0 skipped**; "Piso de cobertura: OK."; `tsc --noEmit` 0; `eslint` do teste e da função 0. O arquivo do teste sozinho: 39 casos, 39 pass.

### 1. O problema: os mutantes passam hoje (`npm test` completo, um por cópia)

| Cópia | Mutante (uma linha mudada em `web/src`) | `npm test` | Leitura |
|---|---|---|---|
| `m1` | `page.tsx`: `<PdfOriginalIndisponivelAviso />` movido para **depois** de `<AiReviewStandalone />` | exit **0**; 2141/2141; piso OK | **VIVO** (TEST-RF49-01). `tsc` 0 e `eslint` 0 também |
| `m2` | `laudo-pdf-link.ts`: `console.dir({ path: storagePath })` depois do `console.error` certo | exit **0**; 2141/2141; piso OK | **VIVO**. O caminho `caminho-reconhecivel` aparece 22 vezes na **saída do `npm test`** (`m2.out`), isto é, vazou para o stdout sem o teste notar |
| `m3` | `laudo-pdf-link.ts`: `process.stderr.write(storagePath)` depois do `console.error` certo | exit **0**; 2141/2141; piso OK | **VIVO**. `tsc` 0 e `eslint` 0 também. O caminho aparece uma vez em `m3.out` |
| `m4` | `console.table([{ path: storagePath }])` | exit 1; 22 testes falham | **Morto hoje, por acaso** (ver a divergência abaixo) |
| `m5` | `console.trace(storagePath)` | exit 1; 22 testes falham | **Morto hoje, por acaso** |

### 2. A premissa da linha B-104 está meio errada (divergência declarada)

A linha B-104 diz que a captura "não cobre `console.dir`, `console.table`, `console.trace` nem `process.stderr`" e que o mutante por esses canais "passa em tudo". **Por execução, só `console.dir` e `process.stderr` (e, por extensão, `process.stdout`) passam.** `console.table` (m4) e `console.trace` (m5) já ficam vermelhos hoje (22 testes cada): na execução, eles chegam ao teste como chamadas aos métodos `log` e `error`, que a captura já substitui. **Não li o código do Node**; a conclusão é do resultado, no Node 22.23.5. Consequência: a lista de canais "faltantes" que importa é `console.dir`, `process.stdout.write` e `process.stderr.write`; `table` e `trace` entram na story só como regressão a manter (M5 e M6) e no teste do capturador (AC3), para que uma mudança de versão do Node não os reabra sem aviso.

### 3. Protótipos do teste (em cópia; mostram que o desenho funciona, não são a entrega)

| Cópia | O quê | Resultado |
|---|---|---|
| `p1` | Baseline + `capturandoConsole` que também substitui `process.stdout.write` e `process.stderr.write` | `npm test` exit 0, **2141/2141**, piso OK; `tsc` 0; `eslint` 0. O reporter `spec` e a cobertura do `node --test` não foram engolidos pela troca (ela vale só durante `fn`) |
| `p2` | `p1` + mutante `console.dir({ path })` | **22 de 39 vermelhos**; `npm test` exit 1. Funciona **mesmo sem** pôr `'dir'` em `NIVEIS` (o `dir` cai em `process.stdout`) |
| `p3` | `p1` + mutante `process.stderr.write(storagePath)` | **22 de 39 vermelhos**; `npm test` exit 1 |
| `q0` / `q1` / `q2` | teste de ordem **separado** (índices das três marcas), contra o código de hoje, contra o aviso abaixo de `AiReviewStandalone` (M1) e contra o aviso acima do título (M2) | q0 verde 40/40; q1 **1 vermelho** (`ordem das marcas: 646 < 1483 < 793`); q2 **1 vermelho** |
| `r0` | Desenho recomendado completo: ordem dentro de `assertAvisoSemBotao` + capturador com os dois fluxos + teste do capturador (40 casos) | **40/40** verdes; `npm test` exit 0, **2142/2142**, piso OK; `tsc` 0; `eslint` 0. Ordem dos canais medida: `console.dir`, `console.table`, `console.trace`, `stdout.write`, `stderr.write` viram `["process.stdout","log","error","process.stdout","process.stderr"]` |
| `r1` | `r0` + M1 (aviso abaixo do `AiReviewStandalone`) | **14 vermelhos** de 40 (os 11 + 3 casos de falha da página), `r0` verde |
| `r2` / `r3` | `r0` + M3 (`console.dir`) / M4 (`process.stderr.write`) | **22 vermelhos** de 40 cada |
| `r4` | `r0` com o **capturador sem `stderr`** (mutante do teste) + M4 no código | **1 vermelho** de 40: só o teste do capturador mata. Sem ele o mutante do teste sobrevive (o teste do capturador **é necessário**) |
| `g0`, `g2` a `g5` | Guardrail de fonte (opção B abaixo), regra: duas menções a `console`, duas chamadas `console.error(LOG_LABEL, { code: `, nenhum `process.std*` | `g0` verde 40/40; `g2` (dir) e `g3` (stderr) **1 vermelho** cada; `g4` (table) e `g5` (trace) 23 vermelhos |

**Limites da reprodução (declarados):** (a) os protótipos `p*`, `q*`, `r*`, `g*` foram escritos por mim só para medir; o `@dev` escreve o teste de verdade e pode mudar nomes; (b) o mutante M7 (`process.stdout.write`), o M10 e o M11 abaixo **não foram executados**, só deduzidos; (c) `r1` a `r4` rodaram só o arquivo do teste, não o `npm test` inteiro (o `npm test` inteiro rodou em `r0`, `p1` a `p3` e nos `m*`); (d) lint e typecheck dos mutantes só em `m1` e `m3`.

## Valor

Se o aviso mudar de lugar ou se o caminho do arquivo do paciente passar a ser escrito por um canal de log que o teste não escuta, o CI (`lint`, `typecheck`, `test`) hoje continua verde e ninguém percebe. Depois da story, os dois casos ficam vermelhos no CI, no mesmo arquivo que já protege a revisão. Custo: um arquivo de teste; risco para produção: zero (nenhum arquivo de `web/src` muda).

## Desenho (proposta do `@sm`; a decisão é do `@po`, D1 a D3)

### 1. Teste de ordem (TEST-RF49-01)

Dentro de `assertAvisoSemBotao` (que já roda nos 14 casos de falha da página: 11 de `CODIGOS` e 3 de `FORA_DO_CONTRATO`), conferir **por índice de três marcas de texto** no HTML:

1. o título: `Revisar laudo lido pela IA`;
2. o aviso: a constante `AVISO` (texto do aviso);
3. o formulário: `<div data-stub="ai-review"` (o stub de `AiReviewStandalone`, `support/pagina/stubs/ai-review-standalone.mjs`).

Cada marca tem de aparecer **exatamente uma vez** (a mesma técnica de `split(...).length - 1` que o arquivo já usa) e os índices têm de estar em ordem crescente. Sem classe CSS, sem seletor, sem depender do `<div role="note">` nem do ícone. A ordem do HTML é a ordem de leitura na tela e de foco por teclado.

- Por que no helper e não num teste separado: no protótipo, o teste separado (`q1`) deu 1 vermelho; no helper (`r1`) o mesmo mutante dá 14, e nenhum caminho de falha novo pode escapar da ordem. Custo: nenhum teste novo para a ordem.
- O "título" continua o `<h1>` da página, não o `<title>` do `generateMetadata` (que não vai no HTML renderizado).
- Não fixa a posição **do botão** no caminho de sucesso: o golden `GOLDEN_SUCESSO` (AC4 da `REL-FIX-049`) já fixa o HTML inteiro.

### 2. Canais de log (TEST-RF49-02): duas opções

| | **A. Ampliar a captura (recomendada)** | **B. Guardrail de fonte de `laudo-pdf-link.ts`** |
|---|---|---|
| O que faz | `capturandoConsole` passa a trocar também `process.stdout.write` e `process.stderr.write` durante `fn` (restaurando no `finally`), guardando cada escrita em `logs` como `['process.stdout' \| 'process.stderr', chunks]`. `assertLogSoDoCodigo` não muda: qualquer entrada a mais derruba | Teste de fonte lê `laudo-pdf-link.ts` e exige: exatamente duas menções a `console`, duas chamadas `console.error(LOG_LABEL, { code: `, nenhum `process.std*` |
| Pega | tudo o que **chega a** `process.stdout`/`process.stderr` ou aos cinco métodos, **qualquer que seja o nome da chamada** (`console.dir`, `table`, `trace`, `group`, `process.stderr.write`, `const c = console; c.dir(...)`, `import { stderr } from 'node:process'`, logger que escreve no stdout) | só o que **está escrito no arquivo** como `console`/`process.std*` (nomes) |
| Não pega | `fs.writeSync(1 ou 2, ...)`, `worker_threads`, processo filho, logger com destino próprio (arquivo ou rede) | `const c = console`, `globalThis`, `import { stderr } from 'node:process'`, `fs.writeSync`, qualquer logger importado; **não vê a rota nem a página** (a página já tem o `AC8`) |
| Fragilidade a refatoração legítima | **Baixa.** Uma refatoração que continue mandando só `{ code }` por `console.error` passa sem mexer no teste. Trocar `console.error` por um logger do projeto, se ele escrever em `stdout`/`stderr`, também passa (e o teste exigirá então o formato do logger, que hoje não existe) | **Alta.** Um terceiro `console.error` legítimo (novo ramo de falha), renomear `LOG_LABEL`, quebrar a chamada em várias linhas, a palavra `console` num comentário e trocar por um logger derrubam o teste sem defeito. Cada refatoração honesta exige editar o guardrail |
| Risco próprio | Mexer em `process.stdout.write` durante o teste pode engolir a saída do runner. **Medido em `p1` e `r0`**: não engoliu (a troca vale só durante `fn`, e os casos de um arquivo rodam em sequência); `npm test` completo verde. Se o `@dev` encontrar o contrário, cair para B | Nenhum de runtime |
| Custo | cerca de 12 linhas no capturador + 1 teste do próprio capturador (AC3) | cerca de 6 linhas, 1 teste |

`[AUTO-DECISION]` Recomendar **A** (captura por efeito, não por nome) → mata os três canais vivos (`dir`, `stdout`, `stderr`) pelos dois caminhos de execução (função e página), não quebra com refatoração legítima e cobre canais que ninguém listou; B só vê nomes, é frágil e duplica o papel do `AC8` num arquivo só (motivo: B foi medida, mata os mesmos mutantes, mas a manutenção cai sobre toda refatoração honesta). **B não é recomendada nem como complemento**; o `@po` pode pedi-la (D1).

**O teste do próprio capturador é parte da recomendação (AC3).** Sem ele, quem enxugar o capturador (tirar `stderr`, por exemplo) deixa o mutante M3/M4 voltar a viver sem nenhum teste vermelho: provado em `r4` (só o teste do capturador falha). Com o código de hoje certo, a única forma de provar que a captura de fato pega o canal é chamar o canal dentro dela.

### 3. Forma de provar vermelho e verde (aqui o "vermelho" é contra mutantes)

O código de hoje está certo; portanto os testes novos **nascem verdes** no código de hoje. O vermelho é provado **aplicando em cópia** (`git archive HEAD`, fora da árvore) cada mutante M1 a M4 (e os demais da tabela) ao código de hoje **com o teste novo** e vendo o arquivo de teste falhar; sem o mutante, o teste passa. Sem os testes novos, os mesmos mutantes ficam verdes (a reprodução acima, `m1` a `m3`). O par "vivo sem o teste novo, morto com ele" é a prova.

## Critérios de Aceitação

Todos testáveis por unidade. Só o arquivo `web/tests/unit/lab-revisao-link-do-pdf.test.ts` muda (mais a story e a linha do plano).

1. **AC1 — ordem título, aviso, `AiReviewStandalone`, e o aviso no lugar do botão (ajustado pelo `@po`, D2 e D3).** Em **cada um dos 14 casos de falha da página** (os 11 de `CODIGOS` e os 3 de `FORA_DO_CONTRATO`), dentro de `assertAvisoSemBotao`: (a) no HTML renderizado as marcas `Revisar laudo lido pela IA`, o texto `AVISO` e `<div data-stub="ai-review"` aparecem **uma vez cada** e com índices em ordem crescente (título < aviso < formulário); a mensagem de falha mostra os três índices; a conferência não usa classe CSS, `role` nem ícone; (b) **o HTML inteiro é igual a `GOLDEN_ERRO`**, uma constante derivada do literal `GOLDEN_SUCESSO` trocando o trecho do botão (de `<a href="${URL_ASSINADA}"` até `${BOTAO}</a>`) por `AVISO_HTML`; antes de derivar, o teste confere que cada um dos dois limites aparece **exatamente uma vez** em `GOLDEN_SUCESSO` (sem isso, um `indexOf` de `-1` geraria um golden errado em silêncio). Motivo de (b): o contrato da `REL-FIX-049` é o aviso "no lugar do botão"; só a ordem deixa vivos o aviso dentro do cabeçalho, embrulhado em `<div hidden>` ou num `<div>` extra (M13 a M15, medidos).
2. **AC2 — captura dos fluxos.** `capturandoConsole` substitui, durante `fn`, também `process.stdout.write` e `process.stderr.write`; cada escrita entra em `logs` com nível `process.stdout` ou `process.stderr`; os dois `write` originais são restaurados no `finally`, também quando `fn` rejeita (o teste `AC11` e o da função que rejeita já passam por esse caminho). `assertLogSoDoCodigo` **não** muda: com `logs.length === 1`, qualquer entrada extra falha. Nenhum dos 39 casos de hoje passa a ter saída em `stdout` ou `stderr` (confirmado pelo `npm test` verde). **A janela de captura não atravessa macrotarefa** (nada de `setImmediate`/`setTimeout` dentro dela): medido pelo `@po`, esperar um `setImmediate` antes de restaurar engole os relatórios do runner e derruba o arquivo (R1).
3. **AC3 — o capturador é testado (dois testes; ajustado pelo `@po`).** (a) Um teste chama, dentro de `capturandoConsole`, `console.dir`, `console.table`, `console.trace`, `process.stdout.write` e `process.stderr.write`, nessa ordem, e afirma os níveis exatos `['process.stdout', 'log', 'error', 'process.stdout', 'process.stderr']` (medidos em `r0` e refeitos pelo `@po`, Node 22.23.5), e que `console.dir`, `console.table`, `console.trace`, `process.stdout.write` e `process.stderr.write` voltaram à identidade original depois. Se uma versão futura do Node mudar o roteamento de `table` ou `trace`, o teste falha de propósito para o `@dev` rever (R3). (b) Um segundo teste faz `fn` escrever em `process.stderr` e rejeitar, confere que a rejeição chega com o mesmo erro e que `console.dir`, `console.error`, `console.log`, `process.stdout.write` e `process.stderr.write` voltaram à identidade original (prototipado pelo `@po`: verde). O `@dev` pode juntar (a) e (b) num teste só; as contagens do AC4 mudam de acordo.
4. **AC4 — verde com o código de hoje.** Sem nenhum mutante, os 39 casos de hoje e os 2 novos (41) passam; `npm test` total **2171/2171** (2169 de `adfaf79` mais 2; 2170 se o `@dev` juntar os dois testes do AC3), "Piso de cobertura: OK." (medido pelo `@po` no protótipo: exit 0, 2171/2171, piso OK, `tsc --noEmit` 0, `eslint` do arquivo 0, nenhuma ocorrência de `reconhecivel` na saída); **nenhum arquivo de `web/src` com diferença** (`git diff --stat` só lista os arquivos da "File List (prevista)").
5. **AC5 — vermelho contra os mutantes vivos (ajustado pelo `@po`).** Em cópia, com os testes novos, cada mutante marcado "deve morrer" na tabela de mutantes deixa ≥ 1 caso vermelho; em particular M1, M2, M2b, M13, M14 e M15 (posição: 14 cada, medido) e M3, M4, M7, M18 a M23 (canais: 22 cada, medido). M1, M3, M4 e M7 ficam verdes com o teste de hoje (M1, M3 e M4 refeitos pelo `@po` com `npm test` inteiro sobre `adfaf79`: exit 0, 2169/2169, piso OK).
6. **AC6 — sem editar o que existe.** Os asserts dos 39 casos de hoje (literais, `AVISO_HTML`, `GOLDEN_SUCESSO`, `CODIGOS`, `FORA_DO_CONTRATO`, `AC5`, `AC8`, `AC11`) ficam como estão; as únicas edições em código existente do arquivo são o corpo de `capturandoConsole` e de `assertAvisoSemBotao`; o que entra é novo: as constantes `GOLDEN_ERRO` (e os dois limites do botão) e a lista dos fluxos, e os testes do AC3.
7. **AC7 — sem dado real, sem ruído.** Dados sintéticos (os do arquivo); o teste novo não imprime na saída do `npm test` (nenhum `console.dir`/`write` real chega ao terminal: o capturador o engole); nenhum log com caminho, id, nome ou e-mail.
8. **AC8 — gates e escopo.** `lint`, `typecheck` e `test` (raiz) verdes; `check:migrations` não se aplica (nenhum SQL); `supabase/`, `.aiox-core/`, `web/src` e `web/tests/coverage-floor.json` com 0 bytes de diferença; nenhum teste desligado (`skip`/`todo`).
9. **AC9 — limites declarados no próprio teste (novo, do `@po`).** Um comentário curto junto de `capturandoConsole` diz o que a captura **não** vê, medido pelo `@po`: escrita direta no descritor (`fs.writeSync(2, ...)`, M24), log adiado para depois de `fn` (`setImmediate`, M25) e `process.emitWarning` (M26), além de logger com destino próprio e processo filho (R5). Sem prometer cobertura que não existe.

## Mutantes e reescritas que `@dev` e `@qa` devem matar

Cada um aplicado **em cópia** (`git archive HEAD` fora da árvore), um por vez, restaurando e conferindo com `cmp`. "Hoje" = com o teste de hoje (39 casos). "Proposto" = com o protótipo do `@po` (41 casos: ordem e `GOLDEN_ERRO` no helper, captura dos dois fluxos, os dois testes do AC3), contagem de casos vermelhos no arquivo. Tabela refeita pelo `@po` sobre `adfaf79` (scripts e saídas em `/tmp/claude-0/s/933048846366/scratchpad/po-b104/`); prevalece sobre a do `@sm`.

| # | Alteração | Hoje | Proposto | Deve |
|---|---|---|---|---|
| M1 | `page.tsx`: aviso depois de `<AiReviewStandalone />` | **vivo** (39/39; `npm test` 2169/2169) | 14 | morrer (AC1) |
| M2 | `page.tsx`: aviso antes do `<div>` do título | **vivo** | 14 | morrer (AC1) |
| M2b | `page.tsx`: aviso antes do link "Laudos do paciente" (topo) | **vivo** | 14 | morrer (AC1) |
| M12 | `page.tsx`: aviso duplicado | morto (15) | 15 | morrer (AC1, `AC8`) |
| M13 | `page.tsx`: aviso dentro do `<div>` do cabeçalho, depois do `<p>` | **vivo** | 14 (só pelo `GOLDEN_ERRO`; a ordem sozinha deixa vivo) | morrer (AC1 b) |
| M14 | `page.tsx`: aviso embrulhado em `<div hidden>` no lugar certo | **vivo** | 14 (só pelo `GOLDEN_ERRO`) | morrer (AC1 b) |
| M15 | `page.tsx`: aviso embrulhado em `<div className="order-last">` | **vivo** | 14 (só pelo `GOLDEN_ERRO`) | morrer (AC1 b) |
| M3 | `laudo-pdf-link.ts`: `console.dir({ path: storagePath })` depois do `console.error` certo | **vivo** (`npm test` 2169/2169; caminho 22 vezes na saída) | 22 | morrer (AC2) |
| M4 | `process.stderr.write(storagePath)` | **vivo** (`npm test` 2169/2169) | 22 | morrer (AC2) |
| M7 | `process.stdout.write(storagePath)` | **vivo** (medido pelo `@po`) | 22 | morrer (AC2) |
| M5 | `console.table([{ path: storagePath }])` | morto (22) | 22 | morrer (regressão; AC3 fixa o roteamento) |
| M6 | `console.trace(storagePath)` | morto (22) | 22 | morrer (regressão) |
| M16 | `console.log(storagePath)` | morto (22) | 22 | morrer |
| M17 | `console.warn({ path: storagePath })` | morto (22) | 22 | morrer |
| M18 | `import nodeConsole from 'node:console'` e `nodeConsole.dir({ path })` | **vivo** | 22 | morrer (AC2) |
| M19 | `import { stderr } from 'node:process'` e `stderr.write(storagePath)` | **vivo** | 22 | morrer (AC2) |
| M20 | desestruturação: `const { dir } = console; dir({ path })` | **vivo** | 22 | morrer (AC2) |
| M21 | alias: `const c = console; c.dir({ path })` | **vivo** | 22 | morrer (AC2) |
| M22 | `globalThis['con' + 'sole'].dir({ path })` | **vivo** | 22 | morrer (AC2) |
| M23 | `queueMicrotask(() => console.dir({ path }))` | **vivo** | 22 | morrer (AC2) |
| M24 | `fs.writeSync(2, storagePath)` | **vivo** | **vivo** (41/41) | limite declarado (AC9, R5) |
| M25 | `setImmediate(() => console.error(storagePath))` (log depois de `fn`) | **vivo** | **vivo** (41/41) | limite declarado (AC9, R1) |
| M26 | `process.emitWarning(storagePath)` | **vivo** | **vivo** (41/41) | limite declarado (AC9) |
| M11 | segunda chamada `console.error` com `storagePath` como terceiro argumento (Q03 da `REL-FIX-049`) | morto (Q03, 22/39; não refeito pelo `@po`) | esperado 22 | morrer (`assertLogSoDoCodigo`) |
| M8 | **teste:** fluxos só `stdout` (sem `stderr`) + M4 no código | n/a | 1 (só o AC3 a) | morrer (AC3) |
| M9 | **teste:** fluxos só `stderr` (sem `stdout`) + M3 ou M7 no código | n/a | 1 (só o AC3 a), nos dois | morrer (AC3) |
| M10 | **teste:** não restaura os dois `write` no `finally` | n/a | arquivo inteiro vermelho (`tests 1, fail 1`: o runner perde os relatórios) | morrer |
| M27 | **teste:** restaura os dois `write` depois de `await fn()`, fora do `finally` | n/a | arquivo vermelho (`tests 10, fail 1`, a partir do primeiro caso que rejeita) | morrer |

**Leitura:** M10 e M27 morrem, mas por falha opaca do arquivo (o capturador preso engole a saída do runner), não pela asserção de identidade do AC3; é aceitável (falha alta, nunca verde), e o AC3 (b) torna o motivo explícito quando a restauração falha só na rejeição. **Equivalentes declarados:** nenhum. **Limites declarados:** M24 a M26 (AC9).

**Guardrail de fonte (opção B, medido pelo `@po` com o protótipo `g0` do `@sm`, sem a captura):** mata M3, M4, M7, M18, M20, M21, M23 e M25 por contagem de menções (1 vermelho cada); **fica vivo com M19 (`import { stderr } from 'node:process'`), M22 (`globalThis`), M24 e M26**; não vê a página. A captura (A) mata M19 e M22 e não mata M25; nenhuma das duas mata M24 e M26.

## Tarefas (ordem TDD)

Aqui o vermelho é contra mutantes (o código de hoje está certo).

- [x] **T0 Base.** Na árvore de trabalho: `git status --short` vazio; `npm test` com 2169/2169 (`adfaf79`) e "Piso de cobertura: OK." como linha de base. Registrar `main` e contagem.
- [x] **T1 Vermelho (prova de que o buraco existe).** Em cópia fora da árvore, aplicar M1, M3, M4 e M7 sem o teste novo e registrar `npm test` verde (a reprodução desta story, `m1` a `m3`, serve de referência; o `@dev` repete, não confia).
- [x] **T2 Ordem e lugar do botão (AC1).** Em `assertAvisoSemBotao`, as três marcas, unicidade e índices crescentes; depois `assert.equal(saida, GOLDEN_ERRO)`, com `GOLDEN_ERRO` derivado de `GOLDEN_SUCESSO` (limites do botão conferidos uma vez cada).
- [x] **T3 Capturador (AC2).** Em `capturandoConsole`, trocar e restaurar `process.stdout.write` e `process.stderr.write` (restaurar também na rejeição); registrar em `logs` com os níveis `process.stdout` e `process.stderr`.
- [x] **T4 Testes do capturador (AC3).** (a) os cinco canais, níveis exatos e identidade restaurada; (b) `fn` que escreve em `stderr` e rejeita: mesmo erro e identidade restaurada. Comentário dos limites (AC9).
- [x] **T5 Verde.** `npm test` sem mutante: 2171/2171 (ou 2170, AC4), piso OK; `lint` e `typecheck` verdes.
- [x] **T6 Vermelho contra mutantes (AC5).** Todos os da tabela (M1 a M27, M2b), um por vez em cópia; M24 a M26 devem ficar vivos (limites do AC9); registrar quantos testes falham em cada; restaurar com `cmp`.
- [x] **T7 Escopo (AC6 e AC8).** `git diff --stat`: só o arquivo de teste, a story (File List e caixas) e, se o `@po` mandar, o plano. Nenhum arquivo de `web/src`.
- [ ] **T8** (parte do `@dev` feita: "Dev Agent Record" e "File List (implementada)"; falta o gate do `@qa`) `@dev` preenche o "Dev Agent Record" e a "File List (implementada)"; o `@qa` roda o gate e refaz os mutantes por conta própria.

## Riscos

- **R1. Trocar `process.stdout.write` em teste pode engolir a saída do runner.** Medido: não engoliu (`p1`, `r0`, `npm test` completo com reporter `spec` e cobertura). Mitigação: troca só durante `fn`, restauração no `finally` (AC2), teste de identidade (AC3). Se o `@dev` vir o reporter perder linhas, parar e avisar o `@po` (não trocar de desenho sozinho). **Medido pelo `@po`:** se a janela atravessa uma macrotarefa (um `await` de `setImmediate` antes de restaurar), os relatórios do runner do próprio arquivo são engolidos e o arquivo fica vermelho (`tests 35, fail 1` sem mutante); e se a restauração falhar (M10, M27), o arquivo inteiro fica vermelho de forma opaca. Os dois casos falham alto, nunca em silêncio; por isso a janela fica restrita a `fn` (AC2) e o log adiado vira limite declarado (M25, AC9).
- **R2. Dependência do Node.** Se `fn` rodar concorrente a outro teste no mesmo arquivo, a troca poderia capturar a escrita de outro teste. Hoje os casos do arquivo rodam em sequência e cada arquivo é um processo (`node --test`); o arquivo não usa `concurrency`. Se alguém ligar concorrência no arquivo, o AC3 e a troca precisam ser revistos.
- **R3. Roteamento de `console.table` e `console.trace`.** A morte de M5 e M6 depende de o Node chamar `log` e `error` por dentro (medido, não lido no código do Node). O teste do capturador (AC3) falha de propósito se isso mudar numa versão nova do Node; o `@dev` então inclui `table` e `trace` em `NIVEIS`.
- **R4. Ordem por texto.** A marca `<div data-stub="ai-review"` é do **stub** do teste; se o stub mudar de forma, a marca muda junto (um único lugar no arquivo: constante local). O título e o aviso são o texto visível da página, que outros testes já fixam (`AC7`, golden).
- **R5. `fs.writeSync(1 ou 2, ...)`, `process.emitWarning`, log adiado para depois de `fn`, logger com destino próprio e processo filho continuam fora da captura.** Declarado e medido (M24 a M26); não é o caso do código de hoje. Registrado no próprio teste (AC9).
- **R7. `GOLDEN_ERRO` derivado do golden do sucesso.** Uma mudança legítima no HTML da página já obriga a atualizar `GOLDEN_SUCESSO` (AC4 da `REL-FIX-049`); `GOLDEN_ERRO` acompanha sem edição própria. Se o botão mudar de forma, os limites do recorte deixam de aparecer uma vez cada e o teste falha com mensagem clara (AC1 b), em vez de comparar com um golden errado.
- **R6. O capturador engole a saída real durante `fn`.** Se um teste futuro precisar *ver* um `console.log` de diagnóstico dentro de `capturandoConsole`, não verá. Aceito: é o comportamento que já existe para `error`, `warn`, `log`, `info` e `debug`.

## Fora de escopo

- Qualquer mudança em `web/src` (página, componente, função), em `AiReviewStandalone`, em `safe-log-code.ts`, no piso de cobertura, em `supabase/` ou `.aiox-core/`.
- Pôr `console.dir` etc. sob lint (`no-console`) em `src/lib`: decisão de lint do projeto, não desta story.
- Guardrail de fonte (opção B), a menos que o `@po` decida (D1).
- Deduplicação de logs, ou novo canal de observabilidade para o servidor.
- Conferência em navegador do aviso (COND-RF49-02 da `REL-FIX-049`, do dono; não muda aqui).
- Os testes da página inteira com `AiReviewStandalone` real (hoje é um stub).

## Não conferido (registro do `@sm`)

- **Código do Node.** Não li por que `console.table` e `console.trace` chegam a `log` e `error`; só medi o resultado (R3).
- **M2, M7, M9, M10 e o segundo ramo do AC3** não foram executados no `npm test`; M2 só como teste separado em `q2`; M7, M9 e M10 são dedução.
- **Variantes do capturador.** Medi só a troca de `process.stdout.write` e `process.stderr.write` por função própria que devolve `true`. Não medi `console.group`, `console.assert` nem `process.stdout.end`.
- **`npm test` inteiro com os mutantes sobre o teste novo.** `r1` a `r4` rodaram só o arquivo do teste (`node --test` direto).
- **`lint` e `typecheck` dos mutantes** só em `m1` e `m3` (ambos 0).
- **Concorrência de testes.** Não conferi se o `run-unit-tests.mjs` ou o `UNIT_TEST_GLOB` põem `--test-concurrency`; o runner roda um arquivo por processo, e os casos dentro do arquivo são sequenciais (sem `{ concurrency }` no arquivo).
- **CI do PR.** Nada rodou no CI: tudo local.

## Invariantes respeitados

1. **Migrations append-only:** nenhuma migration; `supabase/` com 0 bytes.
2. **Tenancy por `clinic_id`:** nada de acesso a dado; o teste usa duplos e dados sintéticos.
3. **Service role:** não usado.
4. **Cron:** não tocado.
5. **Calculadoras:** não tocadas.
6. **Nada em produção:** só teste, local; nenhuma credencial.
7. **Sem PII em logs, eventos ou relatórios:** a story **reforça** o invariante (fecha canais por onde o caminho do arquivo poderia vazar) e usa dados sintéticos.
- Gate de saída: `lint`, `typecheck` e `test` verdes. Constituição: Art. III (story antes do código), Art. IV (cada afirmação desta story vem de leitura, de execução em cópia ou está em "Não conferido"), Art. V.

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/lab-revisao-link-do-pdf.test.ts` | `assertAvisoSemBotao` (ordem e `GOLDEN_ERRO`); `capturandoConsole` (stdout e stderr, comentário dos limites); 2 testes novos do capturador (ajustado pelo `@po`) |
| `docs/stories/REL-FIX-055.teste-da-revisao-do-laudo-fixa-a-posicao-do-aviso-e-fecha-os-canais-de-log.md` | esta story (File List, caixas, Dev Agent Record) |
| `docs/plano-conclusao-2026-12.md` | só a linha B-104 (quem edita é o orquestrador ou o `@po`; ver "Texto proposto") |

Nenhum arquivo de `web/src`, `supabase/`, `.aiox-core/`, `coverage-floor.json` nem gate.

## Divergências entre a linha B-104 e o código (`0e81668`)

| Linha B-104 diz | Fato | Efeito |
|---|---|---|
| O mutante por `console.dir`, `console.table`, `console.trace` ou `process.stderr` "passa em tudo" | Passam `console.dir` e `process.stderr`; `console.table` e `console.trace` já ficam vermelhos hoje (22 testes cada), por chegarem ao teste como `log` e `error` | Os três canais que importam são `dir`, `stdout` e `stderr`; `table` e `trace` viram regressão (M5, M6) e entram no teste do capturador. O texto proposto para o plano corrige isso |
| "capturar esses canais **ou** acrescentar um guardrail de fonte" | As duas opções foram medidas; ambas matam M3 e M4; a captura é menos frágil | Recomendada: captura (D1) |
| "só as duas chamadas `console.error` com a etiqueta e `{ code }`" | Confere com `laudo-pdf-link.ts:27` e `:33` | Sem divergência |
| 0,1 d | Compatível com o escopo (um arquivo de teste); não medido | Mantida |

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1. Captura ou guardrail de fonte.** Recomendo **A (captura dos fluxos)** pelos motivos da tabela do Desenho; B (guardrail) não recomendada. Alternativa: A **e** B, se o `@po` quiser a regra "só duas chamadas `console.error`" escrita, ao custo de fragilidade a refatoração.
- **D2. Ordem no helper ou em teste próprio.** Recomendo no `assertAvisoSemBotao` (14 casos, 0 teste novo). Alternativa: um teste novo só para a ordem (1 caso por mutante); ganha clareza, perde cobertura dos 14 caminhos.
- **D3. Marca do formulário.** Recomendo `<div data-stub="ai-review"` (a marca do stub, já usada no arquivo). Alternativa: só `data-stub="ai-review"`. Em qualquer caso, nunca classe CSS.
- **D4. Linha nova no plano.** Nenhuma: só a linha B-104 muda, como no pedido (ver abaixo).
- **D5. Texto da linha B-104.** Aceitar a correção da premissa (`table` e `trace` já morrem), proposta abaixo.

## Validação do `@po` (Pax, 2026-12-08)

**Veredito: GO, 9/10.** Status Draft → Ready. As decisões abertas D1 a D5 estão fechadas em "Decisões do `@po`" (abaixo), que prevalecem; AC1, AC2, AC3, AC4, AC5 e AC6, o AC9 novo, a tabela de mutantes, as tarefas T0, T1, T2, T4, T5 e T6, os riscos R1 e R5, o risco R7 novo, a File List e o texto do plano foram ajustados nesta validação.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título e objetivo claros | 1 | Duas folgas do teste, nomeadas pelos ids do gate (TEST-RF49-01 e -02) |
| 2 | Descrição completa (problema, estado atual) | 1 | Linguagem simples e código com arquivo:linha; reprodução refeita pelo `@po` (abaixo) e confere |
| 3 | Critérios de aceite testáveis | 0,5 | Testáveis e ligados à origem. Ajustes: o AC1 só com ordem deixava vivos três mutantes de lugar (M13 a M15, medidos), por isso entrou o `GOLDEN_ERRO`; o ramo de rejeição do AC3 não tinha forma; contagens do AC4 eram de `0e81668` (2141) |
| 4 | Escopo dentro e fora definido | 1 | Um arquivo de teste; `web/src`, lint `no-console`, navegador e logger fora |
| 5 | Dependências mapeadas | 1 | `REL-FIX-049` Done no `main`; os arquivos da story são idênticos em `0e81668` e `adfaf79` |
| 6 | Estimativa compatível | 1 | 0,1 d; o protótipo completo do `@po` cabe nisso |
| 7 | Valor claro | 1 | Fecha dois mutantes vivos do gate (e seis vizinhos medidos) sem tocar produção |
| 8 | Riscos documentados | 0,5 | R1 dizia "medido: não engoliu"; o `@po` mediu o caso em que engole (janela que atravessa macrotarefa) e a falha opaca de M10; limites (log adiado, `emitWarning`) não estavam declarados |
| 9 | Critério de pronto | 1 | AC4 (verde), AC5 (vermelho por mutante), AC8 (gate e escopo) |
| 10 | Alinhamento com plano, gate e código | 1 | Premissa errada da linha B-104 (`table` e `trace` já morrem) achada pelo `@sm` e confirmada pelo `@po`; linhas `:75`, `:103`, `:104` e gate `:140`, `:153`, `:154` conferidos |

Total 9.

### Fatos conferidos pelo `@po` por execução (cópias `git archive HEAD` de `8356870` sobre `adfaf79`, fora da árvore, `web/node_modules` por link, Node 22.23.5)

Scripts e saídas em `/tmp/claude-0/s/933048846366/scratchpad/po-b104/` (`scripts/mut.py` aplica variante do teste e mutantes; `scripts/runfile.sh` roda o arquivo; `proto/` tem as variantes: `O` o teste de hoje, `T` o desenho do `@sm` com o ramo de rejeição, `TG` = `T` com `GOLDEN_ERRO`, `TGI` = `TG` esperando um `setImmediate`, `G` o guardrail de fonte do `@sm`; `runs/*.out` as saídas; `base.out`, `page-mutants.txt`, `log-mutants.txt`).

- **Base `adfaf79`:** `npm test` exit 0, 2169/2169, 0 skipped, "Piso de cobertura: OK."; o arquivo sozinho 39/39.
- **Mutantes do `@sm` vivos hoje, com `npm test` inteiro:** M1, M3 e M4, cada um: exit 0, 2169/2169, piso OK. M7 (`process.stdout.write`), que o `@sm` só deduziu: vivo no arquivo (39/39), caminho 21 vezes na saída.
- **Protótipo escolhido (`TG`):** arquivo 41/41; `npm test` exit 0, **2171/2171**, piso OK; `tsc --noEmit` 0; `eslint` do arquivo 0; nenhuma ocorrência de `reconhecivel` na saída do `npm test` (o capturador não deixa nada vazar com o código de hoje).
- **Mutantes de lugar:** M1, M2, M2b: 14 vermelhos em `T` e em `TG`; M13, M14, M15: vivos em `T` (41/41), 14 vermelhos em `TG`; M12: 15 em todos.
- **Mutantes de canal:** M3, M4, M7, M18 a M23: vivos em `O`, 22 vermelhos em `TG`; M5, M6, M16, M17: 22 já hoje e com `TG`; M24, M25, M26: vivos em `O` e em `TG` (limites).
- **Mutantes do teste:** M8 + M4 e M9 + M3 ou M7: 1 vermelho (só o AC3 a); sem esse teste ficariam vivos. M10: arquivo vermelho (`tests 1`); M27: arquivo vermelho (`tests 10`, `fail 1`).
- **Janela com macrotarefa (`TGI`):** sem mutante, o arquivo fica vermelho (`tests 35`, `fail 1`): os relatórios do runner caem no capturador. Por isso o log adiado (M25) fica como limite, não como alvo.
- **Guardrail de fonte (`G`):** ver o parágrafo abaixo da tabela de mutantes; vivo com M19 e M22.

## Decisões do `@po` (2026-12-08; prevalecem)

- **D1. Captura em tempo de execução, sem guardrail de fonte.** Fica a opção A. Medido: A mata M19 (`import { stderr } from 'node:process'`) e M22 (`globalThis`), que enganam o guardrail; o guardrail só ganha em M25 (log adiado), e por contagem de menções a `console`, que quebra em refatoração legítima (terceiro ramo de falha, comentário com a palavra). O par A + B não compensa: B mataria um único mutante a mais ao custo de fragilidade permanente. M25 fica como limite declarado (AC9). O `AC8` de hoje (fonte da página sem `console.`) continua como está.
- **D2. Ordem no helper, mais o golden do erro.** A ordem por índice fica em `assertAvisoSemBotao` (14 casos), como proposto, pela mensagem legível; **acrescenta-se `assert.equal(saida, GOLDEN_ERRO)`**, derivado de `GOLDEN_SUCESSO` trocando o botão por `AVISO_HTML`. Fecha o contrato "no lugar do botão" da `REL-FIX-049` (M13 a M15, vivos só com a ordem) sem fragilidade nova: o golden do sucesso já fixa o HTML inteiro.
- **D3. Marca do formulário:** `<div data-stub="ai-review"`, como proposto; nunca classe CSS.
- **D4. Nenhuma linha nova no plano** (nada de B-111): os limites M24 a M26 ficam declarados no teste e na story, sem trabalho futuro pedido.
- **D5. Texto da linha B-104:** aceita a correção da premissa (`table` e `trace` já morrem), com as contagens de `adfaf79` e as decisões acima (texto abaixo, prevalece sobre o do `@sm`).
- **D6. Dois testes no AC3** (canais e rejeição); o `@dev` pode juntá-los, ajustando as contagens.
- **D7. Contagens de referência:** base 2169 (`adfaf79`); se o `main` andar antes do `@dev`, vale a base do T0 mais 2.

## Texto proposto para o plano

Só a linha B-104 muda; **nenhuma linha nova**. Seis colunas, sete barras. Texto do `@po` (prevalece sobre o do `@sm`):

| B-104 | Teste da revisão do laudo lido pela IA (`web/tests/unit/lab-revisao-link-do-pdf.test.ts`), pendências low do gate da `REL-FIX-049` (origem: B-57), story `REL-FIX-055` (Ready, GO 9/10 do `@po`): (1) TEST-RF49-01: o teste confere que o aviso "Não foi possível abrir o PDF original agora..." aparece, mas não onde; o mutante que o põe abaixo de `AiReviewStandalone` passa em `npm test` (2169/2169 em `adfaf79`), `lint` e `typecheck`; conferir, nos 14 casos de falha da página, a ordem título, aviso, `AiReviewStandalone` por índice de três marcas e o HTML inteiro igual ao golden do sucesso com o botão trocado pelo aviso (sem isso, o aviso dentro do cabeçalho ou embrulhado em `<div hidden>` passa); (2) TEST-RF49-02: a captura de log do teste cobre `console.error`, `warn`, `log`, `info` e `debug`; por execução, o mutante que manda o caminho do arquivo por `console.dir`, `process.stderr.write` ou `process.stdout.write` passa em tudo, enquanto `console.table` e `console.trace` já ficam vermelhos hoje (22 testes cada, por chegarem como `log` e `error`; a linha dizia que passavam); ampliar a captura para `process.stdout.write` e `process.stderr.write` e testar o próprio capturador (canais e restauração, também quando a função rejeita); sem guardrail de fonte de `web/src/lib/lab/laudo-pdf-link.ts` (medido: enganado por `import { stderr } from 'node:process'` e por `globalThis`, frágil a refatoração legítima); escrita direta no descritor, log adiado e `process.emitWarning` ficam como limites declarados. O código de hoje não tem nenhum dos dois defeitos; é só proteção contra mudança futura; nenhum arquivo de `web/src` muda. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-57 | 0,1 d | Teste que falha com o aviso fora do lugar do botão (abaixo de `AiReviewStandalone`, acima do título, no cabeçalho ou escondido) e com o caminho enviado por `console.dir`, `process.stderr` ou `process.stdout`, e passa com o código de hoje; o capturador testado (cinco canais e restauração); `lint`, `typecheck` e `test` verdes |

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Problema em linguagem simples e no código, com arquivo:linha conferido em `0e81668` | OK |
| Problema reproduzido por execução (mutantes vivos com `npm test` verde, em cópia) | OK (`m1` a `m5`) |
| Premissa da linha B-104 conferida; divergência declarada (`table` e `trace` já morrem) | OK |
| Opções comparadas, recomendação, fragilidade do guardrail dita | OK (A recomendada; B medida) |
| ACs testáveis, ligados à origem (TEST-RF49-01 e -02) | OK |
| Mutantes, com o que foi medido e o que é dedução; tarefas em ordem TDD (vermelho contra mutantes) | OK |
| Sem migration, sem `web/src`; invariantes do projeto | OK |
| Sem invenção (Art. IV): afirmações de código lido, de execução em cópia ou marcadas "Não conferido" | OK |
| Pendências | D1 a D5 do `@po`; M2, M7, M9, M10 e o ramo de rejeição do AC3 não executados; Node não lido |

`[AUTO-DECISION]` Recomendar a captura por efeito (A) e o teste do capturador → a captura por nome (B) é frágil e o capturador sem teste deixa o mutante voltar (motivo: `r4`).
`[AUTO-DECISION]` Ordem no helper `assertAvisoSemBotao` → 14 casos com o mesmo código (motivo: `r1` 14 vermelhos contra 1 do teste separado `q1`).
`[AUTO-DECISION]` Não editar o plano nem gate; só propor o texto da linha → o plano é do orquestrador (motivo: escopo do pedido).
`[AUTO-DECISION]` Manter 0,1 d → um arquivo de teste e um protótipo medido (motivo: coerência com a linha B-104; palpite).

## Dev Agent Record (Dex, `@dev`, 2026-12-08)

**Agente:** Dex (`@dev`), modo YOLO. **Árvore:** worktree em `local/b104` sobre `main` `adfaf79` (story validada em `386208d`), Node 22.23.5. **Commit do teste:** `056aaee`. Evidências (scripts, cópias e saídas): `/tmp/claude-0/s/933048846366/scratchpad/dev-b104/` (`mut.py` aplica mutante com a numeração desta story; `runfile.sh` roda só o arquivo; `t1.sh` roda o `npm test` inteiro; `mutantes.txt`, `t1.txt`, `base.out`, `gate.out`, `runs/*.out`).

### O que foi feito

- **AC1 (ordem e lugar do botão):** em `assertAvisoSemBotao`, as três marcas (`Revisar laudo lido pela IA`, `AVISO`, `<div data-stub="ai-review"`) uma vez cada e com índices crescentes (a mensagem mostra os três índices); depois `assert.equal(saida, GOLDEN_ERRO)`. `GOLDEN_ERRO` sai de `goldenDoErro()`, que confere que `INICIO_BOTAO` e `FIM_BOTAO` aparecem uma vez cada em `GOLDEN_SUCESSO` antes de recortar.
- **AC2 (fluxos):** `capturandoConsole` troca também `process.stdout.write` e `process.stderr.write` (lista `FLUXOS`), registra em `logs` como `process.stdout` e `process.stderr` e restaura no `finally`. Nenhuma espera de macrotarefa dentro da janela. `assertLogSoDoCodigo` não mudou.
- **AC3 (dois testes, D6):** canais (`console.dir`, `table`, `trace`, `stdout.write`, `stderr.write` dão `['process.stdout', 'log', 'error', 'process.stdout', 'process.stderr']`, identidades restauradas) e rejeição (mesmo erro; `console.dir`, `error`, `log` e os dois `write` restaurados).
- **AC9:** comentário dos limites junto de `capturandoConsole` (`fs.writeSync`, `setImmediate`, `process.emitWarning`, logger com destino próprio, processo filho; e a janela que não pode atravessar macrotarefa).
- **AC6:** só os corpos de `capturandoConsole` e `assertAvisoSemBotao` mudaram em código existente; o resto é novo (`INICIO_BOTAO`, `FIM_BOTAO`, `goldenDoErro`, `GOLDEN_ERRO`, `FLUXOS`, os dois testes).

### Base, vermelho e verde

- **T0 (base `adfaf79`, árvore do worktree):** `npm test` exit 0, **2169/2169**, 0 skipped, "Piso de cobertura: OK." (`src/lib/**` 94,99/94,39/94,98; `src/app/api/**` 93,95/91,94/95,12).
- **T1 (buraco existe, `npm test` inteiro em cópia, teste de hoje):** M1, M3, M4 e M7: exit 0, 2169/2169, piso OK cada um; o caminho `reconhecivel` aparece na saída 22 vezes (M3), 1 (M4) e 10 (M7).
- **T5 (verde, worktree com o teste novo):** arquivo 41/41; `npm test` exit 0, **2171/2171**, 0 skipped, "Piso de cobertura: OK." (mesmos números de cobertura da base); nenhuma ocorrência de `reconhecivel` na saída; os dois testes do capturador aparecem no relatório (o runner não foi engolido).

### T6: mutantes (um por vez, em cópia de `git archive HEAD` com `web/node_modules` por link; só o arquivo; falhas/testes)

| # | Hoje (teste de `adfaf79`) | Com o teste novo |
|---|---|---|
| M1, M2, M2b | 0/39 (vivo) | 14/41 cada |
| M12 | 15/39 | 15/41 |
| M13, M14, M15 | 0/39 (vivo) | 14/41 cada |
| M3, M4, M7 | 0/39 (vivo) | 22/41 cada |
| M5, M6, M16, M17 | 22/39 | 22/41 cada |
| M18, M19, M20, M21, M22, M23 | 0/39 (vivo) | 22/41 cada |
| M11 | 22/39 | 22/41 |
| M24, M25, M26 | 0/39 (vivo) | **0/41 (vivo; limites declarados no AC9)** |
| M8 + M4 (teste só `stdout`) | n/a | 1/41 (só o AC3 a) |
| M9 + M3, M9 + M7 (teste só `stderr`) | n/a | 1/41 cada (só o AC3 a) |
| M10 (teste não restaura os `write`) | n/a | arquivo vermelho: `tests 1`, `fail 1` |
| M27 (restaura fora do `finally`) | n/a | arquivo vermelho: `tests 11`, `fail 1` |

Todos os "deve morrer" morreram; M24 a M26 ficaram vivos, como declarado. As cópias ficam fora da árvore; o worktree não foi mutado (`git diff adfaf79 -- web/src` vazio).

### Gate local (raiz do worktree, depois de `056aaee`)

`npm run lint` 0; `npm run typecheck` 0; `npm test` exit 0, 2171/2171, piso OK; `npm run check:migrations` PASS (45 arquivos; não se aplica, nenhum SQL). `git diff adfaf79 -- web/src .github supabase .aiox-core web/tests/coverage-floor.json` vazio. Nenhum `skip`/`todo` no arquivo. Linhas acrescentadas: nenhum caractere invisível ou de controle (conferido por script); não ASCII só em comentários, como nos testes vizinhos; nas strings novas, `\u00e3` e `\u00ed` por escape.

### Desvios e observações

- **M27:** `tests 11` (a story e o `@po` registraram `tests 10`); mesmo resultado (arquivo vermelho, `fail 1`). Não investigado a fundo: a contagem depende de quantos relatórios o runner consegue emitir antes de a saída ficar presa.
- **M8 e M9 sozinhos** (sem mutante no código) também deixam 1 vermelho (o AC3 a), como esperado pela asserção dos níveis.
- **Linha B-104 do plano:** não editada (D4/D5: é do orquestrador ou do `@po`); por isso o plano não está na File List implementada.
- `[AUTO-DECISION]` Dois testes no AC3, sem juntar → mantém a contagem de referência 2171 e o motivo de cada falha explícito (motivo: D6 permite; separar dá mensagem mais clara).
- `[AUTO-DECISION]` Limites de `GOLDEN_ERRO` conferidos numa função `goldenDoErro()` no carregamento do arquivo → se falhar, o arquivo inteiro cai com a mensagem do limite (motivo: o AC1 b pede a conferência antes de derivar; o protótipo `TG` do `@po` não a tinha).
- `[AUTO-DECISION]` Comentários novos em português acentuado e strings novas só com escape `\u` → precedente da `REL-FIX-050` e da `REL-FIX-053` (motivo: o briefing proíbe não ASCII literal novo no teste; os comentários seguem os do arquivo).

### File List (implementada)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/lab-revisao-link-do-pdf.test.ts` | `assertAvisoSemBotao` (ordem e `GOLDEN_ERRO`); `capturandoConsole` (stdout e stderr, comentário dos limites); `INICIO_BOTAO`, `FIM_BOTAO`, `goldenDoErro`, `GOLDEN_ERRO`, `FLUXOS`; 2 testes do capturador |
| `docs/stories/REL-FIX-055.teste-da-revisao-do-laudo-fixa-a-posicao-do-aviso-e-fecha-os-canais-de-log.md` | status, tarefas, Dev Agent Record, File List, Change Log |

## QA Results

Quinn (`@qa`), 2026-12-08. **Gate: PASS.** Arquivo: `docs/qa/gates/REL-FIX-055-teste-da-revisao-do-laudo-fixa-a-posicao-do-aviso-e-fecha-os-canais-de-log.yml`. Revisado `386208d..b05ba8f` em cópias `git archive` fora da árvore (rascunho `qa-b104/`, não versionado); o worktree não recebeu mutação.

- **Escopo:** `git diff 386208d..HEAD` só no teste e nesta story; `web/src`, `.github`, `supabase`, `.aiox-core` e `coverage-floor.json` sem diff. No teste, +82 e -1 (a linha removida é uma linha em branco): nenhuma asserção existente removida ou afrouxada; nenhum `skip`, `todo`, `only` nem `concurrency`. 0 caractere invisível ou de controle nas linhas novas; não ASCII só em comentários.
- **Captura:** os dois `write` trocados só durante `fn` e restaurados no `finally` (também na rejeição); os 41 relatórios do arquivo aparecem inteiros na saída do `npm test`; nada do que os testes do capturador escrevem chega ao terminal.
- **Mutantes da story:** refeitos um por vez; todos os "deve morrer" morrem com as contagens da tabela (posição 14, M12 15, canais 22, M8 e M9 1, M10 e M27 arquivo vermelho); M24 a M26 vivos (limites do AC9). M27 deu `tests` 16, 16, 13 e 16 em quatro rodadas: a contagem varia (desvio do `@dev` aceito).
- **Mutantes próprios:** 15 sobre o código, 12 mortos (7 deles vivos com o teste de antes: irmão extra junto do aviso, texto extra antes do aviso, `Buffer` no `stderr`, `console.error` guardado no carregamento do módulo, `new Console(process.stderr)`, escrita com callback, log depois de `setImmediate` dentro da função) e **3 vivos** com `npm test` 2171/2171, `lint` 0 e `typecheck` 0: `process.nextTick` e `setTimeout` adiando o log para depois de `fn`, e `process._rawDebug`. São variantes dos limites já declarados, mas o comentário do AC9 nomeia só `setImmediate` e `fs.writeSync`: **TEST-RF55-01 (low)**, sem caminho no código entregue e sem linha nova. 11 sobre o capturador e as asserções: os vivos são equivalentes ou edições deliberadas do capturador (INFO-RF55-01); a ordem do AC1 a é subsumida pelo `GOLDEN_ERRO` e fica pela mensagem (INFO-RF55-02); sem o `GOLDEN_ERRO`, M13 e M14 voltam a viver.
- **Gate local:** `lint` 0, `typecheck` 0, `npm test` 2171/2171 (+2), "Piso de cobertura: OK.", `src/lib/**` 94,99 / 94,39 / 94,98 e `src/app/api/**` 93,95 / 91,94 / 95,12 (iguais à base), `check:migrations` PASS; arquivo isolado 5 vezes 41/41.
- **Desvios do `@dev`:** aceitos (M27 com contagem variável; `goldenDoErro()` é a conferência que o AC1 b pede; plano fora da File List por D4 e D5; T8 aberta até o gate e o merge).
- **Condição:** COND-RF55-01 (CI do PR verde na cabeça mesclada). Navegador: nada a conferir. Sem linha nova no plano; texto da B-104 e bloco de fechamento para o gate da `REL-FIX-049` em `closure_proposals`.

## Change Log

| Data | Versão | Mudança | Autor |
|---|---|---|---|
| 2026-12-08 | 0.1 | Rascunho (Draft): problema reproduzido (m1 a m3 vivos com `npm test` verde; m4 e m5 já mortos), desenho (ordem por índice; captura de `stdout`/`stderr` com teste do capturador; guardrail de fonte medido e não recomendado), ACs, mutantes, tarefas TDD, riscos, decisões D1 a D5, texto da linha B-104 | River (`@sm`) |
| 2026-12-08 | 0.2 | Validada GO (9/10) pelo `@po`: Draft → Ready. Base `adfaf79` (2169); `GOLDEN_ERRO` no AC1 (D2); captura sem guardrail (D1); AC3 com ramo de rejeição; AC9 novo (limites); tabela de mutantes refeita e ampliada (M2b, M13 a M27); R1 e R5 corrigidos, R7 novo; texto da linha B-104 | Pax (`@po`) |
| 2026-12-08 | 0.3 | Implementada (`056aaee`): ordem e `GOLDEN_ERRO` no helper, captura de `stdout`/`stderr`, dois testes do capturador, limites declarados; mutantes da tabela refeitos (todos os "deve morrer" mortos; M24 a M26 vivos); gate local verde (2171/2171, piso OK). Ready → Ready for Review | Dex (`@dev`) |
| 2026-12-08 | 1.0 | PR #118 mesclado (`1d95821`); CI do PR: run `48052925046` (`pull_request`, cabeça `987cac3`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2171 testes, `src/lib/**` 94.99%, 94.39% e 94.98% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 208 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48054361388` (`push`, `1d95821`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2171 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed* em Production (deployment `8377456084`, 2026-12-08 11:55 UTC) e em Preview. Plano atualizado (B-104 Concluída; sem linha nova); anotação de fechamento no gate da REL-FIX-049. Status: Done | orquestrador (@devops) |
