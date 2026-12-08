# REL-FIX-055 — Teste da revisão do laudo lido pela IA: fixar a posição do aviso do PDF e fechar os canais de log que a captura não vê

**Status:** Draft
**Tipo:** só teste (SDC); **nenhum arquivo de `web/src` muda** · **Data:** 2026-12-08
**Origem:** item **B-104** de `docs/plano-conclusao-2026-12.md:156` (origem: B-57; achados low TEST-RF49-01 e TEST-RF49-02 do gate `docs/qa/gates/REL-FIX-049-aviso-e-log-quando-o-link-do-pdf-na-revisao-do-laudo-nao-e-gerado.yml`, mutantes Q01, Q14 e Q15, linhas 140, 153 e 154).
**Executor:** `@dev` (teste) e `@qa` (mutantes e gate) · **Estimativa:** **0,1 d**, a da linha B-104, mantida (um arquivo de teste, cerca de 30 linhas; o tempo vai nas rodadas de mutante; palpite, não medido; o protótipo desta story levou menos que isso).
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

1. **AC1 — ordem título, aviso, `AiReviewStandalone`.** Em **cada um dos 14 casos de falha da página** (os 11 de `CODIGOS` e os 3 de `FORA_DO_CONTRATO`), no HTML renderizado as marcas `Revisar laudo lido pela IA`, o texto `AVISO` e `<div data-stub="ai-review"` aparecem **uma vez cada** e com índices em ordem crescente (título < aviso < formulário). A conferência não usa classe CSS, `role` nem ícone. Mensagem de falha mostra os três índices.
2. **AC2 — captura dos fluxos.** `capturandoConsole` substitui, durante `fn`, também `process.stdout.write` e `process.stderr.write`; cada escrita entra em `logs` com nível `process.stdout` ou `process.stderr`; os dois `write` originais são restaurados no `finally`, também quando `fn` rejeita (o teste `AC11` e o da função que rejeita já passam por esse caminho). `assertLogSoDoCodigo` **não** muda: com `logs.length === 1`, qualquer entrada extra falha. Nenhum dos 39 casos de hoje passa a ter saída em `stdout` ou `stderr` (confirmado pelo `npm test` verde).
3. **AC3 — o capturador é testado.** Um teste novo chama, dentro de `capturandoConsole`, `console.dir`, `console.table`, `console.trace`, `process.stdout.write` e `process.stderr.write`, nessa ordem, e afirma os níveis exatos `['process.stdout', 'log', 'error', 'process.stdout', 'process.stderr']` (medidos em `r0`, Node 22.23.5), e que `console.dir`, `console.table`, `console.trace`, `process.stdout.write` e `process.stderr.write` voltaram à identidade original depois. Se uma versão futura do Node mudar o roteamento de `table` ou `trace`, o teste falha de propósito para o `@dev` rever (R3). Um segundo ramo (a cargo do `@dev`; **não prototipado**) confere a restauração dos dois `write` quando `fn` rejeita.
4. **AC4 — verde com o código de hoje.** Sem nenhum mutante, os 39 casos de hoje e o novo (40) passam; `npm test` total 2142/2142 (2141 de hoje mais 1), "Piso de cobertura: OK."; **nenhum arquivo de `web/src` com diferença** (`git diff --stat` só lista os arquivos da "File List (prevista)").
5. **AC5 — vermelho contra os mutantes vivos.** Em cópia, com o teste novo: M1 (aviso abaixo de `AiReviewStandalone`) deixa ≥ 1 caso vermelho (esperado 14, medido 14 em `r1`); M3 (`console.dir` com o caminho) e M4 (`process.stderr.write(storagePath)`) deixam ≥ 1 vermelho cada (medido 22 em `r2` e `r3`). Os mesmos mutantes ficam verdes sem o teste novo (`m1` a `m3`).
6. **AC6 — sem editar o que existe.** Os asserts dos 39 casos de hoje (literais, `AVISO_HTML`, `GOLDEN_SUCESSO`, `CODIGOS`, `FORA_DO_CONTRATO`, `AC5`, `AC8`, `AC11`) ficam como estão; as únicas edições em código existente do arquivo são o corpo de `capturandoConsole` e de `assertAvisoSemBotao`.
7. **AC7 — sem dado real, sem ruído.** Dados sintéticos (os do arquivo); o teste novo não imprime na saída do `npm test` (nenhum `console.dir`/`write` real chega ao terminal: o capturador o engole); nenhum log com caminho, id, nome ou e-mail.
8. **AC8 — gates e escopo.** `lint`, `typecheck` e `test` (raiz) verdes; `check:migrations` não se aplica (nenhum SQL); `supabase/`, `.aiox-core/`, `web/src` e `web/tests/coverage-floor.json` com 0 bytes de diferença; nenhum teste desligado (`skip`/`todo`).

## Mutantes e reescritas que `@dev` e `@qa` devem matar

Cada um aplicado **em cópia** (`git archive HEAD` fora da árvore), um por vez, restaurando e conferindo com `cmp`. "Hoje" = sem o teste novo.

| # | Alteração | Hoje | Deve ser pego por |
|---|---|---|---|
| M1 | `page.tsx`: aviso depois de `<AiReviewStandalone />` | **vivo** (`m1`) | AC1 (14 casos) |
| M2 | `page.tsx`: aviso antes do título (fora do `<div>` do `<h1>`) | vivo (por dedução; `q2` com teste separado: 1 vermelho) | AC1 |
| M3 | `laudo-pdf-link.ts`: `console.dir({ path: storagePath })` depois do `console.error` certo | **vivo** (`m2`) | AC2 e AC5 (22 casos) |
| M4 | `laudo-pdf-link.ts`: `process.stderr.write(storagePath)` depois do `console.error` certo | **vivo** (`m3`) | AC2 e AC5 (22 casos) |
| M5 | `laudo-pdf-link.ts`: `console.table([{ path: storagePath }])` | morto (`m4`, 22) | AC2 (continua morto; regressão) |
| M6 | `laudo-pdf-link.ts`: `console.trace(storagePath)` | morto (`m5`, 22) | AC2 (continua morto; regressão) |
| M7 | `laudo-pdf-link.ts`: `process.stdout.write(storagePath)` | não medido; vivo por dedução | AC2 (esperado 22) |
| M8 | mutante do teste: `capturandoConsole` sem `process.stderr` + M4 no código | n/a | AC3 (medido 1 vermelho em `r4`, só o teste do capturador) |
| M9 | mutante do teste: `capturandoConsole` sem `process.stdout` + M3 ou M7 no código | n/a | AC3 (não medido) |
| M10 | mutante do teste: `capturandoConsole` não restaura `process.stdout.write`/`process.stderr.write` no `finally` | n/a | AC3 (segundo ramo, não prototipado) |
| M11 | segunda chamada `console.error` com `storagePath` como terceiro argumento (já é Q03 da `REL-FIX-049`) | morto (Q03, 22/39) | `assertLogSoDoCodigo` (não pode ficar vivo ao ampliar o capturador) |
| M12 | `page.tsx`: aviso duplicado ou removido | morto (M21 da `REL-FIX-049`; Q12) | AC1 (uma vez cada marca) |

**Equivalentes declarados:** nenhum esperado. Se o `@qa` achar um, deve declará-lo com a execução.

## Tarefas (ordem TDD)

Aqui o vermelho é contra mutantes (o código de hoje está certo).

- [ ] **T0 Base.** Na árvore de trabalho: `git status --short` vazio; `npm test` com 2141/2141 e "Piso de cobertura: OK." como linha de base. Registrar `main` e contagem.
- [ ] **T1 Vermelho (prova de que o buraco existe).** Em cópia fora da árvore, aplicar M1, M3 e M4 sem o teste novo e registrar `npm test` verde (a reprodução desta story, `m1` a `m3`, serve de referência; o `@dev` repete, não confia).
- [ ] **T2 Ordem (AC1).** Em `assertAvisoSemBotao`, as três marcas, unicidade e índices crescentes.
- [ ] **T3 Capturador (AC2).** Em `capturandoConsole`, trocar e restaurar `process.stdout.write` e `process.stderr.write` (restaurar também na rejeição); registrar em `logs` com os níveis `process.stdout` e `process.stderr`.
- [ ] **T4 Teste do capturador (AC3).** Um teste com os cinco canais e a identidade restaurada; incluir o ramo de `fn` que rejeita.
- [ ] **T5 Verde.** `npm test` sem mutante: 2142/2142, piso OK; `lint` e `typecheck` verdes.
- [ ] **T6 Vermelho contra mutantes (AC5).** M1 a M4 (e M5 a M12) um por vez em cópia; registrar quantos testes falham em cada; restaurar com `cmp`.
- [ ] **T7 Escopo (AC6 e AC8).** `git diff --stat`: só o arquivo de teste, a story (File List e caixas) e, se o `@po` mandar, o plano. Nenhum arquivo de `web/src`.
- [ ] **T8** `@dev` preenche o "Dev Agent Record" e a "File List (implementada)"; o `@qa` roda o gate e refaz os mutantes por conta própria.

## Riscos

- **R1. Trocar `process.stdout.write` em teste pode engolir a saída do runner.** Medido: não engoliu (`p1`, `r0`, `npm test` completo com reporter `spec` e cobertura). Mitigação: troca só durante `fn`, restauração no `finally` (AC2), teste de identidade (AC3). Se o `@dev` vir o reporter perder linhas, cair para a opção B (ou só `console.dir` em `NIVEIS` e `process.stderr`) e avisar o `@po`.
- **R2. Dependência do Node.** Se `fn` rodar concorrente a outro teste no mesmo arquivo, a troca poderia capturar a escrita de outro teste. Hoje os casos do arquivo rodam em sequência e cada arquivo é um processo (`node --test`); o arquivo não usa `concurrency`. Se alguém ligar concorrência no arquivo, o AC3 e a troca precisam ser revistos.
- **R3. Roteamento de `console.table` e `console.trace`.** A morte de M5 e M6 depende de o Node chamar `log` e `error` por dentro (medido, não lido no código do Node). O teste do capturador (AC3) falha de propósito se isso mudar numa versão nova do Node; o `@dev` então inclui `table` e `trace` em `NIVEIS`.
- **R4. Ordem por texto.** A marca `<div data-stub="ai-review"` é do **stub** do teste; se o stub mudar de forma, a marca muda junto (um único lugar no arquivo: constante local). O título e o aviso são o texto visível da página, que outros testes já fixam (`AC7`, golden).
- **R5. `fs.writeSync(1 ou 2, ...)`, logger com destino próprio e processo filho continuam fora da captura.** Declarado; não é o caso do código de hoje.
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
| `web/tests/unit/lab-revisao-link-do-pdf.test.ts` | `assertAvisoSemBotao` (ordem); `capturandoConsole` (stdout e stderr); 1 teste novo do capturador |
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

## Texto proposto para o plano

Só a linha B-104 muda; **nenhuma linha nova**. Seis colunas, sete barras; a coluna 2 ganha a correção da premissa, a referência à story e a medida do mutante; as colunas 3 a 5 ficam como estão.

| B-104 | Teste da revisão do laudo lido pela IA (`web/tests/unit/lab-revisao-link-do-pdf.test.ts`), pendências low do gate da `REL-FIX-049` (origem: B-57), story `REL-FIX-055` (Draft): (1) TEST-RF49-01: o teste confere que o aviso "Não foi possível abrir o PDF original agora..." aparece, mas não onde; o mutante que o põe abaixo de `AiReviewStandalone`, longe do lugar do botão, passa em `npm test` (2141/2141), `lint` e `typecheck`; conferir a ordem título, aviso, `AiReviewStandalone` no HTML do erro, por índice de três marcas, nos 14 casos de falha da página; (2) TEST-RF49-02: a captura de log do teste cobre `console.error`, `warn`, `log`, `info` e `debug`; por execução, o mutante que manda o caminho do arquivo por `console.dir` ou `process.stderr.write` passa em tudo (e o por `process.stdout.write`, por dedução), enquanto `console.table` e `console.trace` já ficam vermelhos hoje (22 testes cada, por chegarem como `log` e `error`; a linha dizia que passavam); ampliar a captura para `process.stdout.write` e `process.stderr.write` (recomendada na story; medida: 22 de 39 vermelhos com o mutante, `npm test` 2142/2142 verde com o código de hoje) e testar o próprio capturador, em vez do guardrail de fonte de `web/src/lib/lab/laudo-pdf-link.ts`, que a story mediu e não recomenda (frágil a refatoração legítima). O código de hoje não tem nenhum dos dois defeitos; é só proteção contra mudança futura; nenhum arquivo de `web/src` muda. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-57 | 0,1 d | Teste que falha com o aviso abaixo de `AiReviewStandalone` e com o caminho enviado por `console.dir` ou `process.stderr`, e passa com o código de hoje; o capturador testado (cinco canais e restauração); `lint`, `typecheck` e `test` verdes |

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

## Change Log

| Data | Versão | Mudança | Autor |
|---|---|---|---|
| 2026-12-08 | 0.1 | Rascunho (Draft): problema reproduzido (m1 a m3 vivos com `npm test` verde; m4 e m5 já mortos), desenho (ordem por índice; captura de `stdout`/`stderr` com teste do capturador; guardrail de fonte medido e não recomendado), ACs, mutantes, tarefas TDD, riscos, decisões D1 a D5, texto da linha B-104 | River (`@sm`) |
