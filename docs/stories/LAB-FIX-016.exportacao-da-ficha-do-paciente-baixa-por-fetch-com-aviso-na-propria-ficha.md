# LAB-FIX-016 — Exportação na ficha do paciente: baixar por `fetch` e avisar na própria ficha quando falha

**Status:** Done (2026-12-07; mesclada pelo PR #100, merge `54158ba`; gate do `@qa` CONCERNS na iteração 1 e PASS na iteração 2; CI do PR: run `47943858398` (`pull_request`, cabeça `cfacb7d`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1871 testes, `src/lib/**` 94.89%, 94.34% e 94.88% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** melhoria de experiência (SDC) · **Data:** 2026-12-07
**Origem:** item **B-41** de `docs/plano-conclusao-2026-12.md:101` (origem: D6 da `REL-FIX-011`, `docs/stories/REL-FIX-011.*.md:172`). Dependências B-15 (`LAB-FIX-005`) e B-17 (`REL-FIX-011`): concluídas segundo o plano (`:75`, `:77`). **Dependência nova (`@po`):** B-65 (`REL-FIX-027`), que cria o guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` e precisa estar no `main` antes desta. Prioridade baixa; estimativa do plano 0,5 d (mantida).
**Executor:** @dev · **Validação:** @po · **Gate:** @qa · **Sem banco, sem migration, sem mudança na rota `web/src/app/api/lab/export/route.ts`, sem mudança de autorização.**

## Problema

**Em linguagem simples.** Na ficha do paciente, quando o veterinário clica em "Baixar CSV" ou "Baixar Excel" e algo dá errado (paciente sem resultado, muitos downloads seguidos, sistema fora do ar, sessão vencida), o navegador **sai da ficha** e mostra uma página branca com um texto técnico entre chaves, por exemplo `{"error":"Pet não encontrado."}`. Não há botão para voltar à ficha nem explicação do que fazer. Nada se perde (a ficha não tem formulário), mas a experiência é ruim e assustadora.

**No código.** Os dois botões são links `<a href>` comuns, sem `download` e sem tratamento de erro: `web/src/app/lab/pacientes/[petId]/page.tsx:364-370` (CSV) e `:371-377` (Excel), dentro do bloco que só existe quando `laudos.some(isLaudoInEvolution)` (`:357`). A página é Server Component (função `async` exportada por padrão em `:91`, sem `'use client'`; a leitura do pet usa `createClient` de servidor). Qualquer resposta que não seja o arquivo é JSON, e o navegador navega para ele.

Referência da própria `REL-FIX-011` (D6) descrevendo o mesmo defeito; os números de linha ali (`:371-383`) estão defasados (hoje `:364-377`).

**Quando o 404 "sem resultado" aparece pela ficha (conferido pelo `@po`).** Os botões aparecem quando algum laudo está `concluido` com `resultado_ia` não vazio (`isLaudoInEvolution`, `web/src/lib/lab/transform-laudo-data.ts:146-148`), mas a rota só exporta laudos cujo resultado passa em `isStoredResultadoIA` e que têm algum valor. Logo o 404 é alcançável pela ficha quando todos os laudos concluídos são ilegíveis ou não têm nenhum valor exportável. O 404 "Pet não encontrado." pela ficha só acontece por corrida (paciente removido ou clínica ativa trocada em outra aba depois de abrir a ficha).

## Valor

A pessoa continua na ficha, vê um aviso curto em português dizendo o que fazer e pode tentar de novo. O download feliz continua entregando o mesmo arquivo com o mesmo nome.

## O que a rota devolve hoje (conferido por leitura de `route.ts`; a rota **não muda**)

Conferido também pelo `@po`, linha a linha, em `route.ts`, `web/src/lib/server-api-response.ts:23-39`, `web/src/lib/server-authorization.ts:174-183` e `web/src/lib/route-authorization.ts:3`.

| Resposta | Onde | Corpo | Observação |
|---|---|---|---|
| 200 CSV | `route.ts:223-235` | texto CSV | `Content-Type: text/csv; charset=utf-8`; `Content-Disposition: attachment; filename="<nome>.csv"`; `Cache-Control: no-store`; pode vir `X-Export-Truncated`, `X-Export-Skipped`, `X-RateLimit-Policy` |
| 200 XLSX | `route.ts:240-249` | binário | `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`; `Content-Disposition` com `.xlsx`; mesmos cabeçalhos extras |
| 400 | `:63`, `:67`, `:70`, `:73` | `{error}` | `petId` inválido, formato, período. **Inalcançável pela ficha** em uso normal: a página já faz `notFound()` se o `petId` não é UUID (`page.tsx:93`) e o `format` é fixo; ficam como defesa |
| 401 | `:79` via `authorizationFailureJson` (`web/src/lib/server-api-response.ts:23-39`) | `{ok:false,error:'Não autenticado',code:'UNAUTHENTICATED'}` | sessão vencida. O proxy não redireciona `/api/...` (`AUTHENTICATED_PREFIXES` não inclui `/api`: `web/src/lib/route-authorization.ts:3`), por isso é 401 JSON e não HTML |
| 403 | `:53` (cross-site, não ocorre em `fetch` do mesmo site) e `:79` (`FORBIDDEN`, `CLINIC_REQUIRED`) | `{error}` ou `{ok:false,error,code}` | sem permissão ou sem clínica ativa |
| 503 (autorização) | `:79` (`AUTHORIZATION_UNAVAILABLE`) | `{ok:false,error,code}` | permissão não pôde ser confirmada |
| 429 | `:81-91` | `{error:'Muitas exportações em sequência. Aguarde e tente novamente.',code:'RATE_LIMITED'}` + `Retry-After` | limite de 30 por 60 s nas três migrations que definem `lab_export` (`20260824004343_distributed_rate_limit.sql:43`, `20261118120000_security_audit_total_hardening.sql:686`, `20261202120500_iter003_anonymous_rate_limit.sql:219`, conferidas pelo `@po`); não conferido qual está aplicada em produção, e o texto da D1 não depende disso |
| 503 (pet) | `:107-113` | `{ok:false,error,code:'LOOKUP_FAILED'}` | falha do banco ao ler o pet |
| 404 | `:114-116` | `{error:'Pet não encontrado.'}` | pet ausente, de outra clínica ou escondido pela RLS (sem oráculo de existência) |
| 500 | `:129-132` | `{error:'Erro ao buscar dados.'}` | falha na consulta de laudos |
| 404 | `:205-210` | `{error}` com texto de `export-selection.ts` | **sem resultado para exportar**: nenhum laudo, período sem dados, ou laudos ilegíveis descartados (textos com contagem em `web/src/lib/lab/export-selection.ts:72-94`). **Não há campo estruturado com a contagem** no corpo do 404: só o texto `error`. `X-Export-Skipped` só existe no 200 (`:218-221`) |

Fatos adicionais (por leitura):
- A rota usa `authorizeClinicalRoute` (`route.ts:3`, `:78`), não `authorizeClinicAccess` (que consta no mapa do `CLAUDE.md`). Nada disso muda aqui.
- **Nome do arquivo** (`route.ts:215-217`): `resultados_<nome do pet sanitizado>_<AAAA-MM-DD>[_parcial].<csv|xlsx>`. O nome do pet passa por `replace(/[^a-zA-Z0-9_-]/g, '_')`, então só ASCII seguro; **contém o nome do paciente** (já é assim hoje, o arquivo cai no disco com ele). A data é UTC (`toISOString`), podendo diferir da data local perto da meia-noite. A rota envia só `filename="..."`, **sem** `filename*`.
- **Tamanho:** a consulta corta em 200 laudos (`EXPORT_LAUDO_LIMIT`, `export-selection.ts:9`; `route.ts:127`) e há 25 chaves em `ALL_LAB_KEYS` (`transform-laudo-data.ts:303-328`, contagem por leitura): no máximo cerca de 5000 linhas. Tamanho em bytes **não medido**. Pequeno o bastante para `blob` em memória; o corte é tema da B-49, fora desta story.
- O texto do 404 de "sem resultado" traz a contagem de laudos ilegíveis. Esta story **não** a mostra (D2): a ficha já mostra essa contagem para os 50 laudos mais recentes (`LaudoIlegivelAviso`, `page.tsx:303`).
- CSP: `connect-src` inclui `'self'` (`web/src/lib/security-headers.ts:132`, `:203`); o `fetch` é do mesmo site. Nada muda em CSP.

## Tabela final de textos (decisão D1, D2, D6 e D7 do `@po`)

Regra geral: o aviso nunca contém texto da rota (`error`), `statusText`, mensagem de exceção, id, nome, nome do arquivo, path ou contagem. O corpo de resposta de erro **não é lido**: só o status decide. Os textos abaixo são **letra a letra** (ponto final incluído; sem travessão, sem reticências).

| Tipo (`kind`) | Quando | Texto exato |
|---|---|---|
| `progress` | ao começar, até o resultado | `Preparando o arquivo.` |
| `success` | 200 com `Content-Type` do formato pedido e o download disparado | `Arquivo pronto. Se o download não aparecer, tente de novo.` |
| `invalid` | 400 | `Não foi possível pedir o arquivo. Atualize a página e tente de novo.` |
| `session` | 401 | `Sua sessão expirou. Entre novamente e tente baixar de novo.` |
| `forbidden` | 403 | `Sua conta não tem permissão para baixar este arquivo. Atualize a página; se continuar, fale com o suporte.` |
| `empty` | 404 | `Não há resultados para baixar deste paciente. Algum laudo concluído pode não ter sido lido pelo sistema: atualize a página e confira os laudos nesta ficha.` |
| `rate` | 429 | `Muitos downloads seguidos. Aguarde um pouco e tente de novo.` |
| `server` | 500 | `O sistema não conseguiu preparar o arquivo. Tente de novo em instantes.` |
| `unavailable` | 502, 503, 504 | `O sistema está indisponível no momento. Tente de novo em instantes.` |
| `network` | o `fetch` rejeita ou a leitura do corpo do 200 rejeita, sem aborto | `Não foi possível falar com o sistema. Verifique a conexão e tente de novo.` |
| `unexpected` | 200 sem `Content-Type` ou com tipo diferente do pedido; qualquer outro status (2xx diferente de 200, 3xx, 4xx e 5xx não listados); falha ao montar o download no navegador | `Não foi possível baixar o arquivo. Atualize a página e tente de novo.` |
| `aborted` | saída da página durante o download | nenhum texto; nenhum `setState` depois do aborto |

Acessibilidade comum (decisão D3):
- Uma única região `<div role="status" aria-live="polite">` **sempre montada** e **vazia no primeiro render**, logo abaixo dos dois links, dentro do mesmo bloco (`page.tsx:359-379`). Sem `role="alert"`.
- O texto de progresso entra na região ao começar e é trocado pelo resultado; com isso o leitor de tela anuncia também uma segunda falha igual à primeira.
- Durante o download: os dois links recebem `aria-disabled="true"`; clique simples (inclusive Enter) é **ignorado com `preventDefault`** (não abre segundo `fetch` e **não** navega). Sem `aria-busy` nos links (não tem efeito útil em link); o estado é anunciado pela região de status. Sem `disabled` (não existe em `<a>`), sem `role="button"`, sem `tabIndex` novo.
- O foco **nunca é movido**. O aviso fica até a próxima tentativa (sem temporizador) e é trocado pelo progresso ao iniciar nova tentativa.
- Cor: aviso de erro no padrão âmbar de `LaudoIlegivelAviso.tsx` (`text-amber-800` sobre `bg-amber-50`, com as variantes escuras do mesmo arquivo); progresso e sucesso em texto neutro (`text-slate-600`/`dark:text-science-200`). Contraste não medido (ver "Não conferido").

## Desenho (decidido pelo `@po`: A+, D3)

**Alternativas avaliadas pelo `@sm`**
- **(A) Client Component com dois botões** (`<button>` + `fetch` + `blob` + link temporário com `download`). Prós: semântica de botão. Contras: sem JavaScript e antes da hidratação os botões não fazem nada (hoje funcionam); o `href` deixa de existir.
- **(A+, escolhida) Client Component que mantém os dois `<a href>`**: o `href` fica idêntico ao de hoje; no clique simples (botão principal, sem Ctrl/Cmd/Shift/Alt, evento não cancelado) chama `preventDefault` e baixa por `fetch`; clique com modificador, botão do meio, sem JavaScript e antes da hidratação seguem o comportamento nativo de hoje.
- **(B) Página de aviso ou redirecionamento**: exige mudar a rota. Descartada.
- **(C) Formulário `POST`/Server Action:** a rota é `GET` e não pode mudar. Descartada.

**Next 16.** Guia `web/node_modules/next/dist/docs/01-app/01-getting-started/05-server-and-client-components.md` (Next `16.4.5`, React `19.2.4`, `web/package.json:53,58`), lido pelo `@sm`: `'use client'` marca a fronteira, tudo que o arquivo importa vai ao bundle do cliente, e props passadas a Client Components precisam ser serializáveis. Logo: o componente recebe só `petId` (string); a ficha continua Server Component e importa o componente; o módulo puro **não** leva diretiva e não importa nada.

**Onde fica cada coisa (decisão do `@po`, para passar no guardrail da `REL-FIX-027` sem exceção)**

O guardrail da `REL-FIX-027` lê `web/src/components/**`, `web/src/hooks/**` e `web/src/app/**` (menos `app/api`) e aceita só uma lista fechada de usos de uma variável de erro capturada (`catch (x)`, parâmetro de `.catch(`); `web/src/lib/**` está fora do alcance (limite L7 do próprio teste). Por isso **todo `try/catch` que precisa olhar um erro fica no módulo puro**, e o componente só recebe resultados já classificados.

- **Módulo puro** `web/src/lib/lab/export-download.ts` (sem `import`, sem diretiva, fora de `*.client.ts`, para entrar no piso de `src/lib/**` de `web/tests/coverage-floor.json`). Exporta:
  - `type ExportFormat = 'csv' | 'xlsx'`.
  - `exportDownloadUrl(petId, format)`: a mesma string de hoje, `` `/api/lab/export?petId=${petId}&format=${format}` ``.
  - `EXPORT_MESSAGES`: objeto congelado com os textos da tabela acima, por `kind` (`progress`, `success`, `invalid`, `session`, `forbidden`, `empty`, `rate`, `server`, `unavailable`, `network`, `unexpected`).
  - `exportFailureKind(status)`: 400 `invalid`, 401 `session`, 403 `forbidden`, 404 `empty`, 429 `rate`, 500 `server`, 502/503/504 `unavailable`, qualquer outro `unexpected`.
  - `isExpectedExportContentType(contentType, format)`: `csv` aceita tipo de mídia `text/csv` com qualquer parâmetro (comparação sem diferença de maiúsculas, espaços aparados); `xlsx` aceita só `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` com qualquer parâmetro; `null`, vazio e o tipo do outro formato são recusados.
  - `exportFilename(contentDisposition, format)`: regras em "Nome do arquivo" abaixo.
  - `shouldInterceptExportClick(event)`: recebe `{ button, ctrlKey, metaKey, shiftKey, altKey, defaultPrevented }` e devolve `true` só para `button === 0`, sem nenhum modificador e `defaultPrevented === false`.
  - `runExportDownload({ fetcher, url, format, signal })`: **nunca rejeita**. Chama `fetcher(url, { signal })` uma vez. Devolve `{ ok: true, blob, filename }` ou `{ ok: false, kind, message }`, com `message` sempre igual a `EXPORT_MESSAGES[kind]`, e `{ ok: false, kind: 'aborted' }` (sem `message`) quando `signal.aborted` é verdadeiro depois de qualquer rejeição. Não lê o corpo de nenhuma resposta que não seja 200 com tipo esperado; não lê `statusText`; o `catch` não usa o objeto do erro (decide por `signal.aborted`).
  - `triggerBlobDownload({ blob, filename, doc, urls, schedule })`: com dependências injetadas (`doc` com `createElement` e `body`; `urls` com `createObjectURL` e `revokeObjectURL`; `schedule(fn, ms)`), cria a URL, cria um `<a>` com `href` e `download = filename`, anexa, chama `click()`, remove o elemento e **agenda** a revogação depois do clique (atraso escolhido pelo `@dev`, registrado na File List); devolve `EXPORT_MESSAGES.success`, ou `EXPORT_MESSAGES.unexpected` se qualquer passo lançar (sem revogar URL que não foi criada).
- **Componente** `web/src/components/lab/ExportDownloadLinks.tsx` (`'use client'`, recebe só `petId`): renderiza os dois `<a>` com os mesmos `href`, textos, ícones e classes visuais de hoje (`page.tsx:364-377`) e a região de status. No clique: `shouldInterceptExportClick`; se falso, não faz nada (comportamento nativo); se verdadeiro, `preventDefault` e, se já houver download em andamento (`useRef`), retorna; senão marca ocupado, mostra `progress`, cria `AbortController`, chama `runExportDownload` com `fetch` e mostra `result.message` ou o retorno de `triggerBlobDownload`. Desmontar aborta o controlador e nada mais é atualizado. **Regras do componente:** nenhum `catch` com variável (`catch (e)`); `catch {}` sem variável e `finally` são permitidos; nenhum `.catch(`; nenhum `.then(` com dois argumentos; nenhum `console.*`; nenhuma leitura de `.message`, `statusText`, `.json(` ou `.text(`. O que o componente pode mostrar: só `EXPORT_MESSAGES.*` e as strings devolvidas por `runExportDownload` e `triggerBlobDownload`, que são sempre um dos textos da tabela.
- **Ficha** `page.tsx`: troca os dois `<a>` de `:364-377` por `<ExportDownloadLinks petId={petId} />`, dentro do mesmo `<div className="flex flex-wrap gap-2">` ou substituindo-o, mantendo o texto "Janela evolutiva" e o layout. Se o ícone `Download` deixar de ser usado na ficha, o import sai de `page.tsx` (o `lint` acusa). Nada mais muda na ficha.

**Prova de compatibilidade com o guardrail (feita pelo `@po`, fora da árvore).** Cópia por `git archive` desta árvore com `web/src` e `web/tests` da `REL-FIX-027` (`local/b65`, `a4957b3`) por cima, mais um **esboço** do componente acima (só para a prova, não é o código do `@dev`): `erros-nos-componentes.test.ts` passou 16 de 16. Quatro variantes do esboço foram acusadas: `catch (e) { setNotice(String(e)) }`, `catch (e) { if (isAbortError(e)) … }`, `.catch(console.error)` e `(e as Error).name === 'AbortError'`. Evidências em `/tmp/claude-0/s/414586641564/scratchpad/po-b41/` (não versionadas).

**Nome do arquivo (regras exatas de `exportFilename`)**
1. Escolha do valor bruto: `filename*=UTF-8''...` (prefixo sem diferença de maiúsculas), decodificado com `decodeURIComponent` dentro de `try` (falha ignora o `filename*`); senão `filename="..."`; senão `filename=` sem aspas até `;`.
2. Fica só o trecho depois do último `/` ou `\`.
3. Todo caractere fora de `[A-Za-z0-9._-]` vira `_` (isso inclui controle, aspas e espaço).
4. Pontos no começo são removidos.
5. Tem de terminar em `.csv` ou `.xlsx` conforme o formato **pedido**; a parte antes da extensão tem de ter ao menos uma letra ou dígito; o total tem de ter no máximo 200 caracteres.
6. Se qualquer regra falhar: reserva `resultados.csv` ou `resultados.xlsx` conforme o formato **pedido** (nunca o do cabeçalho).
O sufixo `_parcial` da rota se mantém porque o nome vem da rota. O nome vai **só** ao atributo `download` do link temporário: nunca à tela, ao `console`, a evento ou a log. Como o navegador já descarta caminho no atributo `download` e as regras 2 a 4 removem separadores e pontos iniciais, a higienização não abre caminho de escrita fora da pasta de downloads.

**Outros pontos**
- **Clique duplo:** um só download por vez (`useRef`, não só `useState`); clique simples durante o download faz `preventDefault` e é ignorado (cada requisição gasta 1 das 30 por minuto). Clique com modificador durante o download segue nativo (abre nova aba; aceito).
- **Saída da página:** `AbortController` abortado na limpeza do `useEffect`; resultado abortado é descartado sem estado nem aviso.
- **Sem JavaScript e antes da hidratação:** igual a hoje (o erro ainda cai no JSON cru). Aceito e declarado.
- **Safari/iOS com `blob` + `download`:** **não conferido** por ninguém. O projeto `webkit-auth` do Playwright (WebKit de desktop, não Safari de iOS) roda o spec autenticado quando o E2E roda; iPhone/iPad fica como pergunta ao dono.

## Critérios de Aceitação

Literais escritos à mão nos testes; dados sintéticos; sentinela `SENTINELA_INTERNA_export`. Comparação de texto por igualdade, nunca por regex.

- **AC1 (texto por status):** `exportFailureKind` e `EXPORT_MESSAGES` devolvem, para 400, 401, 403, 404, 429, 500, 502, 503, 504, o tipo e o texto exatos da tabela; 200 com tipo inesperado, 204, 302, 418, 501 e 599 dão `unexpected`; queda de conexão dá `network`. Cada texto da tabela aparece escrito letra a letra no teste.
- **AC2 (nenhum texto cru):** para cada status de erro da tabela, com resposta cujo corpo seria `{ok:false,error:'SENTINELA_INTERNA_export',code:'X'}`, `statusText` `SENTINELA_INTERNA_export` e `json()`/`text()`/`blob()` que **lançam** se chamados, `runExportDownload` devolve o texto fixo e nenhum campo do resultado contém a sentinela; com `fetcher` que lança `new Error('SENTINELA_INTERNA_export')` de forma síncrona e com `fetcher` que rejeita com esse erro, devolve `network` sem a sentinela; 200 com tipo certo e `blob()` que rejeita dá `network`.
- **AC3 (nome do arquivo):** `exportFilename` com `filename*=UTF-8''...` e `filename="..."` juntos usa o `filename*`; só `filename="resultados_Rex_2026-12-07_parcial.csv"` devolve o mesmo nome; sem aspas também funciona; cabeçalho ausente ou vazio, extensão diferente da pedida, `../`, `\`, `/`, caracteres de controle, aspas soltas, `%` malformado em `filename*`, nome só de pontos, nome que começa com ponto e nome com 300 caracteres devolvem o nome seguro esperado (escrito no teste) ou a reserva do formato **pedido**.
- **AC4 (caminho feliz da lógica):** 200 com `text/csv; charset=utf-8` para `csv` devolve `{ ok: true }` com o `blob` e o nome; 200 com o tipo OpenXML para `xlsx` idem; `text/html` para `csv`, o tipo de `xlsx` para `csv` e o de `csv` para `xlsx` dão `unexpected`; `fetcher` é chamado uma vez, com a URL exata e o `signal` recebido.
- **AC5 (rota intocada):** `git diff` da rota vazio; `web/tests/unit/api-handlers-lab.test.ts` e `web/tests/unit/lab-export-output.test.ts` passam sem edição.
- **AC6 (mesmos `href`):** `exportDownloadUrl(petId,'csv') === '/api/lab/export?petId=<id>&format=csv'` (idem `xlsx`); o HTML do primeiro render do componente (`carregarTsx`/`renderizar`, `web/tests/unit/support/render/render.ts`) contém exatamente esses dois `href` e os textos "Baixar CSV" e "Baixar Excel"; `page.tsx`, lido como texto, não contém mais `/api/lab/export` e contém `<ExportDownloadLinks petId={petId} />`.
- **AC7 (acessibilidade estática):** no HTML do primeiro render há exatamente uma região `role="status"` com `aria-live="polite"` e conteúdo vazio; nenhum dos links tem `aria-disabled`, `download`, `role`, `target` nem `tabindex`; não há `role="alert"`.
- **AC8 (clique):** `shouldInterceptExportClick` devolve `true` só para botão 0 sem modificadores e não cancelado; `false` para botão 1, botão 2, `ctrlKey`, `metaKey`, `shiftKey`, `altKey` e `defaultPrevented`.
- **AC9 (aborto):** com `signal` já abortado ou abortado durante o `fetcher`, `runExportDownload` devolve `{ ok: false, kind: 'aborted' }` sem `message` e nunca rejeita.
- **AC10 (download no navegador, com dublês):** `triggerBlobDownload` com dublês registra, nesta ordem, `createObjectURL` uma vez, `href` igual à URL criada, `download` igual ao nome, `click()` uma vez, remoção do elemento, e só então `schedule`; a revogação acontece **dentro** da função agendada, nunca antes do `click()`; devolve o texto `success`. Se `createObjectURL` ou `click` lançam, devolve o texto `unexpected` e não revoga URL não criada.
- **AC11 (guardrail de fonte desta story):** `web/tests/unit/guardrails/exportacao-download.test.ts` (cabeçalho padrão dos guardrails, só `node:*` e `typescript`) confere: (a) `export-download.ts` sem `import`, sem diretiva, sem `.message`, sem `statusText`, sem `console.`, sem `.json(` e sem `.text(`; (b) `ExportDownloadLinks.tsx` com `'use client'` na primeira linha, `AbortController` presente, sem `catch (` com variável, sem `.catch(`, sem `console.`, sem `.message`, sem `statusText`, sem `.json(`, sem `.text(`, sem `.focus(`, sem `role="alert"`, sem atributo `disabled` (o `aria-disabled` é permitido); (c) `page.tsx` sem `'use client'`. Cada regra com uma alteração em memória que reprova (o teste nunca roda sobre fonte igual).
- **AC12 (guardrail da `REL-FIX-027` segue verde, sem exceção nova):** `web/tests/unit/guardrails/erros-nos-componentes.test.ts`, como veio do `main`, passa com o componente novo e a ficha alterada; o arquivo do guardrail **não é editado** (nenhum item novo em `ERROR_CONSUMERS`, `CONTROLLED_IMPORTED`, `CONTROLLED_LOCAL`, `SCOPE_DIRS`, `SCOPE_EXCLUDED` nem nos limites L1 a L7).
- **AC13 (fronteira Server/Client):** a ficha continua Server Component; o componente tem `'use client'`; o módulo puro não tem diretiva nem `import`.
- **AC14 (gates):** `npm run lint`, `npm run typecheck` e `npm test` verdes; `web/tests/coverage-floor.json` **inalterado** e piso de `src/lib/**` mantido; `export-download.ts` com 100% de funções cobertas pelos testes desta story.
- **AC15 (teste Playwright escrito; execução não bloqueante, D5):** no spec existente `web/tests/e2e/local-extraction-auth.spec.ts`, depois do trecho que já chega à tabela evolutiva e testa a exportação por `fetch`, sem arquivo novo e sem mexer em `web/tests/e2e-groups.json`: (a) clique em "Baixar CSV" com `page.waitForEvent('download')`: `suggestedFilename()` casa com `^resultados_[A-Za-z0-9_-]+_\d{4}-\d{2}-\d{2}(_parcial)?\.csv$`, a URL da página não muda e a região de status tem o texto `success` exato; (b) idem "Baixar Excel" com `.xlsx`; (c) com `page.route('**/api/lab/export*', …)` devolvendo 404 com corpo `{"error":"SENTINELA_INTERNA_export"}`: a URL não muda, a região de status tem o texto `empty` exato e a página não contém a sentinela; (d) idem 503 com o texto `unavailable`; (e) com resposta atrasada por `page.route`, dois cliques simples seguidos geram **uma** requisição; depois `page.unroute`. O `@dev` registra no Dev Agent Record, com todas as letras, se rodou ou não, onde (stack local por `npm run test:e2e:local-extraction`) e em quais projetos (`chromium`, `chromium-mobile-auth`, `chromium-tablet-auth`, `webkit-auth`). **Não rodado não é provado:** sem execução, o registro diz "escrito, não executado".

## Prova em navegador (decisão D5)

- O grupo `public` do E2E (`web/tests/e2e-groups.json`) roda sem sessão e **não alcança** `/lab/pacientes/<id>`: o proxy manda para o login (`AUTHENTICATED_PREFIXES` inclui `/lab`). Não há página pública que monte o componente, e criar uma só para teste seria código de produção sem requisito. Conferido pelo `@po`.
- O spec `local-extraction-auth.spec.ts` está no grupo `authenticated-local` e já faz login com usuário sintético, chega à tabela evolutiva com laudo concluído e testa a exportação por `fetch` (`:60-113`). Só roda por `npm run test:e2e:local-extraction` (`web/scripts/e2e-upload-ia-cycle.mjs:280-288`, projetos `chromium`, `chromium-mobile-auth`, `chromium-tablet-auth` e `webkit-auth` por padrão). O job de CI autenticado local está **dormente** (`.github/workflows/ci.yml:467-470`, `E2E_AUTH_LOCAL_ENABLED`, A-09) e, mesmo ativo, executa `test:e2e:auth-rls:local` e `test:e2e:lab-crud:local` (`ci.yml:568`, `:574`), **não** esse spec.
- **Exigido para Done:** AC15 escrito, passando em `lint` e `typecheck`, e o registro honesto da execução. **Não exigido para Done:** a execução em navegador. Se não for executada, fica a condição não bloqueante **COND-LF16-01** com o dono (junto da A-09): rodar `npm run test:e2e:local-extraction` num stack local e anexar o resultado. A linha B-41 do plano fecha dizendo "sem prova em navegador executada", nunca "provado em navegador".

## Mutantes que `@dev` e `@qa` devem matar

1. Mostrar `error` do corpo ou `statusText` no aviso (AC2).
2. Usar a mensagem da exceção no ramo de queda de conexão (AC2).
3. Trocar o texto de dois tipos entre si (AC1, igualdade por tipo).
4. Tratar 429 ou 503 como sucesso (`response.ok` ignorado ou `status < 500`) (AC1).
5. Aceitar 200 com `text/html`, sem `Content-Type` ou com o tipo do outro formato (AC4).
6. Nome do arquivo: ignorar `filename*`; não remover `../`; aceitar extensão errada; perder `_parcial`; aceitar nome que começa com ponto (AC3).
7. Reserva do nome usar o formato do cabeçalho em vez do pedido (AC3).
8. Mudar o `href` (`format` trocado, `petId` omitido) (AC6).
9. Permitir segundo download durante o primeiro (AC15 (e); guarda por `useRef`).
10. Não abortar no desmonte (AC11 (b)) ou devolver `message` no aborto (AC9).
11. Revogar a URL antes do `click()`, ou nunca revogar (AC10).
12. Interceptar clique com modificador ou botão do meio (AC8).
13. Remover a região `role="status"` do HTML inicial, montá-la só depois do erro, ou renderizá-la com texto (AC7).
14. Mover o foco para o aviso (AC11 (b), `.focus(`).
15. Pôr `download`, `role`, `target`, `tabindex` ou `aria-disabled` em repouso nos links (AC7).
16. Qualquer edição na rota (AC5).
17. Clique simples durante o download sem `preventDefault` (navega para a rota) (AC15 (e): a URL da página não muda).
18. `catch (e)` no componente, ou `.catch(` com referência (AC11 (b), AC12).
19. Nome do arquivo no texto de sucesso ou em qualquer aviso (AC1: textos exatos).
20. `runExportDownload` rejeitar quando o `fetcher` lança de forma síncrona (AC2).
21. 204 ou outro 2xx tratado como arquivo (AC1).

## Tarefas (ordem TDD)

- [x] 0. Confirmar que a `REL-FIX-027` está no `main` e refazer `local/b41` sobre ele; rodar `erros-nos-componentes.test.ts` antes de começar (verde).
- [x] 1. Testes vermelhos do módulo puro: AC1, AC2, AC3, AC4, AC8, AC9, AC10 (`web/tests/unit/lab-export-download.test.ts`).
- [x] 2. `web/src/lib/lab/export-download.ts` até verde (sem `import`, sem diretiva).
- [x] 3. Teste de render estático do componente e leitura de `page.tsx`: AC6, AC7, AC13 (`web/tests/unit/lab-export-download-links.test.ts`).
- [x] 4. Componente `web/src/components/lab/ExportDownloadLinks.tsx` e troca na ficha (`page.tsx:364-377`), mantendo classes, ícones e textos dos links.
- [x] 5. Guardrail de fonte AC11 (`web/tests/unit/guardrails/exportacao-download.test.ts`), com alterações em memória que reprovam.
- [x] 6. AC12: rodar `erros-nos-componentes.test.ts` sem editá-lo.
- [x] 7. AC15: casos Playwright em `local-extraction-auth.spec.ts`; rodar se houver stack local; registrar a execução ou "escrito, não executado".
- [x] 8. `lint`, `typecheck`, `test`; diff vazio da rota; piso inalterado.
- [x] 9. Atualizar File List (com o atraso escolhido para a revogação) e checkboxes.

**Iteração 2** (escopo fechado pelo `@po` na seção "Decisão do `@po` sobre o gate (iteração 1)")

- [x] 10. Suporte novo em `web/tests/unit/support/componente/` (React simulado; só `node:*` e `typescript`), sem editar `support/characterization/` nem `support/render/`.
- [x] 11. AC16: `web/tests/unit/lab-export-download-links-comportamento.test.ts`, casos (a) a (g), com `fetch`, `document`, `URL` e `window.setTimeout` falsos restaurados ao fim de cada caso.
- [x] 12. AC17: caso do nome só com dígitos em `web/tests/unit/lab-export-download.test.ts` (só acréscimo).
- [x] 13. Mutantes um por vez: os 16 da iteração 2 mortos; os 44 já mortos seguem mortos; só o Q14 vivo.
- [x] 14. DOC-LF16-01: hashes, base, contagens e a correção do "59 de 59" no Dev Agent Record.
- [x] 15. `lint`, `typecheck`, `test`, `check:migrations`; `git diff 52641ca -- web/src` vazio.

## Riscos

- Safari/iOS: `blob` + `download` pode abrir visualizador ou não salvar `.xlsx` (não conferido).
- O texto fixo do 404 não mostra a contagem de laudos ilegíveis (D2); mitigado pelo aviso da ficha (`LaudoIlegivelAviso.tsx`, `page.tsx:303`), que cobre só os 50 laudos mais recentes, enquanto a rota olha até 200.
- Antes da hidratação e sem JS, o erro ainda leva ao JSON cru (igual a hoje).
- Download por `fetch` consome a mesma cota de 30 por minuto; clique duplo ignorado reduz o consumo.
- Prova em navegador depende de alguém rodar o spec autenticado (COND-LF16-01).
- Arquivo grande em memória: limitado a cerca de 5000 linhas; tamanho em bytes não medido.
- Ordem de merge: se a `REL-FIX-027` mudar antes do merge, o AC12 vale contra a versão que estiver no `main`.

## Fora de escopo

- Mudança na rota `web/src/app/api/lab/export/route.ts` (diff vazio).
- **B-49** (corte em 200 laudos e filtro de período): `docs/plano-conclusao-2026-12.md:109`.
- **B-47** (rótulo de espécie): `:107`.
- Aviso de arquivo parcial na ficha a partir dos cabeçalhos `X-Export-*` (D4; proposta de linha B-78).
- Mostrar a contagem de laudos ilegíveis no aviso do 404 (D2; exigiria campo estruturado novo na rota).
- Mudar autorização, limite de taxa ou formato dos arquivos.

## Não conferido

- Safari/iOS e qualquer navegador real; nem o `@sm` nem o `@po` executaram navegador.
- Se o evento `download` do Playwright dispara para link de `blob` com `download` em `webkit-auth` (esperado, não executado).
- Tamanho real em bytes do maior arquivo possível.
- Qual das três definições de `lab_export` está aplicada em produção (irrelevante para o texto decidido; ver D1).
- Se `lab-crud.spec.ts` deixa laudo concluído na ficha (irrelevante: o AC15 usa `local-extraction-auth.spec.ts`).
- Contraste exato das cores do aviso (testes `iter005-contraste-*` não lidos).
- `npm test`, `lint` e `typecheck` não foram rodados nesta árvore pelo `@po`; a única execução foi o guardrail da `REL-FIX-027` numa cópia fora da árvore, com um esboço do componente.

## Invariantes respeitados

Migrations não tocadas. Tenancy e autorização inalteradas (rota não muda; o cliente só chama a mesma URL, do mesmo site, com os cookies de sempre). Service role e `NEXT_PUBLIC_*` não envolvidos. Cron não envolvido. Calculadoras não envolvidas. Sem PII em log, evento, aviso ou relatório: o aviso é texto fixo, o corpo de erro não é lido, o nome do arquivo (que contém o nome do paciente) vai só para o atributo `download` e nunca para a tela, `console`, evento ou log.

## Segurança e LGPD

Nenhuma mudança de autorização. O nome do arquivo vem da rota, é higienizado de novo no cliente (regras exatas acima) e usado só no atributo `download`. O conteúdo do `blob` não é logado nem guardado além do clique; a URL do `blob` é revogada. O aviso não mostra id, nome, nome do arquivo nem path. Nenhum evento de telemetria novo.

## Decisões abertas para o `@po` (propostas do `@sm`, mantidas como registro)

- **D1 — Textos do aviso.** Proposta: a tabela do rascunho.
- **D2 — 404.** Proposta: texto fixo único. Alternativa: repassar o texto do 404 do servidor.
- **D3 — Desenho A+ (links melhorados) em vez de A (botões).**
- **D4 — Avisar "arquivo parcial" pelos cabeçalhos `X-Export-*`.** Proposta: fora.
- **D5 — A prova em navegador bloqueia o Done?** Proposta: não.
- **D6 — Texto de sucesso.** Proposta: "O arquivo foi preparado e o download começou."
- **D7 — 502/504 tratados como 503.** Proposta: sim.

## Validação do @po (Pax, 2026-12-07, `local/b41` em `87d2cc5`, base `07fd286`)

**Veredito: GO 9/10. Status: Ready.**

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título claro | 1 | Diz o que muda e onde |
| 2 | Descrição completa | 1 | Problema em linguagem simples e no código; tabela de respostas conferida linha a linha pelo `@po` (status, corpo, cabeçalhos do 200, posição dos links em `page.tsx:364-377`) |
| 3 | ACs testáveis | 0,5 | No rascunho: AC6 pedia render da ficha inteira (Server Component assíncrono com Supabase, não renderizável pelo utilitário estático); AC7 punha `aria-busy` em link; AC11 era "prova em navegador" sem forma executável. Reescritos pelo `@po` (AC6 a AC15) |
| 4 | Escopo IN/OUT | 1 | Rota com diff vazio; fora de escopo explícito |
| 5 | Dependências | 0,5 | Faltava a B-65 (`REL-FIX-027`): o guardrail dela varre `src/app/**` e `src/components/**` e decide onde o `try/catch` pode ficar. Acrescentada como pré-condição e AC12 |
| 6 | Estimativa | 1 | 0,5 d do plano, mantida (o desenho ficou mais preciso, não maior) |
| 7 | Valor | 1 | A pessoa fica na ficha e sabe o que fazer |
| 8 | Riscos | 1 | Safari/iOS, contagem do 404, sem JS, cota, prova pendente |
| 9 | Critério de Done | 1 | Gates mais ACs; a prova em navegador ficou como decisão D5, agora decidida |
| 10 | Alinhamento com o plano | 1 | B-41 coberta; divergências da linha do plano listadas e com texto de correção |

**Conferências do `@po`, por leitura:** cada status e corpo da tabela da rota; cabeçalhos do caminho feliz (`Content-Type`, `Content-Disposition` só com `filename="..."`, `Cache-Control`, `X-Export-*`, `X-RateLimit-Policy`); ausência de campo estruturado com contagem no 404; os links em `page.tsx:364-377` dentro do bloco de `:357`; a condição de exibição (`isLaudoInEvolution`) e por que o 404 é alcançável; o grupo `public` não alcança a ficha; o spec autenticado roda em quatro projetos, inclusive `webkit-auth`, e não é chamado pelo CI; o limite `lab_export` de 30 por 60 s nas três migrations; CSP com `connect-src 'self'`.

**Compatibilidade com a `REL-FIX-027`:** como escrito pelo `@sm`, o desenho **passaria** se o `@dev` pusesse o `catch` no módulo puro, mas não o fixava (o download por `blob` e o aborto podiam ir para o componente com `catch (e)`, e formas naturais como `isAbortError(e)` ou `.catch(console.error)` reprovam). Agora fixado: todo `catch` que olha erro fica em `src/lib`, o componente não tem `catch` com variável e só mostra textos da tabela. Provado com esboço numa cópia (16 de 16 verde; 4 variantes acusadas).

**Caracteres invisíveis:** conferido por script Python (`/tmp/claude-0/s/414586641564/scratchpad/po-b41/invisiveis.py`) antes e depois da edição: nenhum caractere de controle, de formato, de uso privado nem espaço especial literal; sem `CR`, sem BOM, termina com quebra de linha.

## Decisões do @po (2026-12-07)

- **D1 — Textos: a tabela final acima, com regras de redação.** Curtos, sem termo técnico, dizem o que fazer, não afirmam o que o sistema não sabe. Mudanças sobre a proposta: 429 "Aguarde um pouco" no lugar de "Aguarde um minuto" (o texto não depende de qual definição de `lab_export` está em produção nem do `Retry-After`; mesmo termo já usado em outros avisos do site); 401 alinhado ao texto que o site já usa ("Sua sessão expirou. Entre novamente..."); 403 sugere atualizar antes (o `CLINIC_REQUIRED` pode se resolver ao recarregar) e só depois o suporte; queda de conexão sem afirmar "sem conexão" (o `fetch` também rejeita por outros motivos); progresso sem reticências. Perguntas que seguem abertas vão ao dono sem bloquear a story; se o dono mudar algum texto, a mudança é só no módulo e no teste literal.
- **D2 — 404: texto fixo único, sem contagem.** A regra do projeto para erro de componente é texto fixo, nunca texto cru (B-60, B-65). A contagem só poderia vir de campo estruturado, e o 404 da rota não tem nenhum (só `error` em texto); `X-Export-Skipped` existe só no 200. Extrair número de dentro do texto é proibido. Como a rota não muda, a contagem fica fora; a ficha já mostra a contagem dos 50 mais recentes. Se o dono quiser a contagem no aviso, isso é story nova com campo estruturado na rota.
- **D3 — A+ mantido, com ajustes.** Menor risco: sem JavaScript e antes da hidratação o comportamento é o de hoje (com botões puros, o clique não faria nada); os `href` seguem verificáveis; abrir em nova aba continua. Link que baixa arquivo é uso comum de link, e o papel não muda (sem `role="button"`). Ajustes: `aria-disabled="true"` só durante o download e com `preventDefault` no clique simples (sem isso o link navegaria); sem `aria-busy` nos links; anúncio pela região de status com progresso e resultado; foco não se move.
- **D4 — Aviso de arquivo parcial: fora.** O arquivo já avisa por dentro e pelo sufixo `_parcial`; ler `X-Export-*` pede regra própria (inteiro validado, texto fixo) e conversa com a B-49. Vira proposta de linha **B-78** (abaixo), dependente de decisão do dono.
- **D5 — Prova em navegador não bloqueia o Done; o teste escrito, sim.** AC15 obrigatório (Playwright com `page.route` no spec autenticado existente) e registro literal da execução. A execução fica como **COND-LF16-01** com o dono, junto da A-09. Nada é chamado de "provado em navegador" sem ter sido rodado.
- **D6 — Texto de sucesso:** `Arquivo pronto. Se o download não aparecer, tente de novo.` Não diz "salvo" nem "começou" (o navegador não confirma; no iOS pode abrir visualizador) e diz o que fazer.
- **D7 — 502 e 504 como 503: sim.** Vêm da infraestrutura na frente da rota e significam o mesmo para quem usa. Outros 5xx (501, 599) caem em `unexpected`.
- **B-78 do `@sm` (conferir `lab_export` em produção): descartada.** Com "Aguarde um pouco" o texto não depende do limite; as três migrations têm o mesmo valor; agentes não têm acesso a produção. O número B-78 passa a ser usado para o aviso de arquivo parcial (D4).

## Pendências registradas

- **COND-LF16-01 (D5, não bloqueante, com o dono junto da A-09):** executar `npm run test:e2e:local-extraction` num stack local (quatro projetos, inclusive `webkit-auth`) e anexar o resultado à story.
- **B-78 (D4, proposta):** aviso de arquivo parcial na ficha (texto abaixo).
- Safari/iOS (`blob` + `download`, sobretudo `.xlsx`): não conferido por ninguém; pergunta ao dono.
- Informativo, sem linha no plano: o mapa do `.claude/CLAUDE.md` cita `authorizeClinicAccess()`, e a rota de exportação usa `authorizeClinicalRoute` (`route.ts:3`).

## Perguntas para o dono

1. Os textos da tabela estão bons para quem usa a ficha no dia a dia? Algum soa técnico ou frio demais?
2. Quando não há resultado para baixar, o aviso diz que algum laudo pode não ter sido lido e pede para conferir a ficha, mas não diz quantos (a ficha já mostra esse número para os 50 laudos mais recentes). Está bom assim, ou o número precisa aparecer no aviso? (Se precisar, é uma melhoria separada.)
3. Quando o arquivo vem incompleto (paciente com mais de 200 laudos, ou laudos que o sistema não conseguiu ler), o próprio arquivo avisa e o nome termina em `_parcial`. Quer também um aviso na ficha na hora do download (linha B-78)?
4. Alguém da equipe baixa o CSV ou o Excel pelo iPhone ou iPad? Se sim, vale um teste no aparelho depois da entrega, porque ninguém conferiu isso.
5. O teste em navegador desta mudança fica escrito, mas só roda quando o teste com login for ligado (A-09). Pode ser rodado junto da A-09?

## Texto proposto para o plano

**Correção da linha B-41** (substitui a linha inteira; a linha atual não cita 401 e 403, nem a dependência da B-65, e o critério pede uma prova que hoje ninguém roda):

| B-41 | Exportação na ficha do paciente: "Baixar CSV" e "Baixar Excel" são links simples (`web/src/app/lab/pacientes/[petId]/page.tsx:364-377`); qualquer erro da rota (`web/src/app/api/lab/export/route.ts`: 400, 401, 403, 404, 429, 500, 503) leva a pessoa a uma página com JSON cru. Trocar por download via `fetch` com aviso de texto fixo na própria ficha, mantendo os mesmos `href` (sem JavaScript, com Ctrl/Cmd ou com o botão do meio, o comportamento de hoje), sem mudar a rota e sem mostrar texto da rota (origem: D6 da `REL-FIX-011`; story `LAB-FIX-016`). Baixa prioridade | `@ux-design-expert` `@sm` `@po` `@dev` `@qa` | B-15, B-17, B-65 | 0,5 d | Teste de unidade com texto fixo por status (400, 401, 403, 404, 429, 500, 502, 503, 504, queda de conexão, tipo inesperado) e sem texto da rota; guardrail da `REL-FIX-027` verde sem exceção nova; teste Playwright escrito para o aviso em 404 e 503 e o download no caminho feliz, com a execução registrada (se não executado, condição COND-LF16-01 com o dono junto da A-09); `lint`, `typecheck` e `test` verdes |

**Linha nova B-78** (D4), para colar depois da última linha B:

| B-78 | Exportação na ficha: avisar na própria ficha quando o arquivo baixado é parcial. No 200 a rota já manda `X-Export-Truncated` (`total=<n>; limit=200`) e `X-Export-Skipped` (`<n>`) (`web/src/app/api/lab/export/route.ts:218-221`), e o arquivo já avisa por dentro e pelo sufixo `_parcial`; depois da B-41 a ficha mostra só "Arquivo pronto". Se entrar: ler só esses cabeçalhos, número validado como inteiro positivo, texto fixo (contagem só do cabeçalho validado, nunca de texto), sem mudar a rota; decidir junto com a B-49 (origem: D4 da `LAB-FIX-016`). Baixa prioridade; depende de decisão do dono | `@ux-design-expert` `@sm` `@po` `@dev` `@qa` | B-41, B-49 | 0,25 d | Decisão do dono registrada; se entrar, teste de unidade com cabeçalho ausente, inválido e válido e texto fixo letra a letra; `lint`, `typecheck` e `test` verdes |

**B-80:** não usada por esta story. **B-79:** reservada, não tocada.

## File List prevista (ajustada pelo `@po`)

- `web/src/lib/lab/export-download.ts` (novo)
- `web/src/components/lab/ExportDownloadLinks.tsx` (novo)
- `web/src/app/lab/pacientes/[petId]/page.tsx` (troca dos dois links pelo componente)
- `web/tests/unit/lab-export-download.test.ts` (novo: AC1 a AC4, AC8 a AC10)
- `web/tests/unit/lab-export-download-links.test.ts` (novo: AC6, AC7, AC13)
- `web/tests/unit/guardrails/exportacao-download.test.ts` (novo: AC11)
- `web/tests/e2e/local-extraction-auth.spec.ts` (casos do AC15)
- `docs/stories/LAB-FIX-016.exportacao-da-ficha-do-paciente-baixa-por-fetch-com-aviso-na-propria-ficha.md` (checkboxes, File List, Dev Agent Record)

Não tocar: a rota, `web/tests/e2e-groups.json`, `web/tests/coverage-floor.json`, `web/tests/unit/guardrails/erros-nos-componentes.test.ts`, o plano.

## Divergências entre a linha B-41 do plano e o código

- A linha lista 400, 404, 429, 500 e 503, mas a rota também devolve **401, 403** (sessão e clínica) e **503 de autorização** (`route.ts:79`); entram na tabela e no texto proposto.
- O 400 é inalcançável pela ficha.
- A linha não cita número de linha; a `REL-FIX-011` cita `page.tsx:371-383`, hoje `:364-377`.
- O `CLAUDE.md` cita `authorizeClinicAccess`; a rota usa `authorizeClinicalRoute`.
- A prova em navegador pedida pelo plano não é executável no CI atual (D5).
- A linha não cita a dependência da B-65.

## Dev Agent Record

**Agente:** Dex (`@dev`), modo YOLO, 2026-12-07. Worktree `local/b41`. A iteração 1 foi escrita sobre o `main` `e30e002` (traz a `REL-FIX-027`/B-65) e a branch foi depois rebaseada sobre o `main` `256e53e`; os hashes e as contagens abaixo são os de depois do rebase (correção DOC-LF16-01, iteração 2).

### Commits

| Hash | Mensagem |
|---|---|
| `19c10b0` | `test(lab): testes vermelhos da exportação da ficha por fetch (AC1 a AC4, AC6 a AC11, AC13) [B-41]` |
| `5dd98b4` | `fix(lab): exportação da ficha baixa por fetch e avisa na própria ficha [B-41]` |
| `d152f01` | `test(lab): casos Playwright do download e do aviso na ficha (AC15) [B-41]` |
| `b11c38e` | `test(lab): guardrail reforçado contra mutantes vivos (descarte após aborto, finally, aria-disabled nos dois links) [B-41]` |
| `ec24184` | `docs(story): LAB-FIX-016 implementada, aguardando gate do @qa [B-41]` |
| `a2425f2` | `test(lab): comportamento do componente da exportação com React simulado (AC16) e nome só com dígitos (AC17) [B-41]` (iteração 2) |
| (este) | `docs(story): LAB-FIX-016 iteração 2 implementada, aguardando gate do @qa [B-41]` (iteração 2) |

Antes do rebase, os mesmos quatro primeiros commits tinham os hashes `dd565d0`, `a2e5b68`, `24d0336` e `35585d7` (já não existem na branch).

### Contagens (`npm test`, da raiz do worktree)

| Momento | Testes | `src/lib/**` linhas / branches / funções (arquivos) | `src/app/api/**` linhas / branches / funções (rotas) | Piso |
|---|---|---|---|---|
| Base (`256e53e`, `main`) | 1709 de 1709 | 94,68 / 94,16 / 94,79 (87/93) | 93,92 / 91,65 / 95,12 (21/21) | OK |
| Iteração 1 (`ec24184`) | 1744 de 1744 | 94,77 / 94,26 / 94,88 (88/94) | 93,92 / 91,65 / 95,12 (21/21) | OK |
| Iteração 2 (`a2425f2`) | 1757 de 1757 | 94,77 / 94,26 / 94,88 (88/94) | 93,92 / 91,65 / 95,12 (21/21) | OK |

A base foi medida pelo `@dev` na iteração 2 numa cópia por `git archive 256e53e`; a linha da iteração 1 é a do gate do `@qa` e foi conferida igual na iteração 2 (que não muda `web/src`). `src/lib/lab/export-download.ts`: 100 / 100 / 100 (linhas, branches, funções). `web/tests/coverage-floor.json` inalterado. Iteração 1: mais 35 testes (24 em `lab-export-download.test.ts`, 6 em `lab-export-download-links.test.ts` e 5 em `guardrails/exportacao-download.test.ts`; o reforço de `b11c38e` entrou dentro de casos existentes do guardrail). Iteração 2: mais 13 testes (12 em `lab-export-download-links-comportamento.test.ts` e 1 em `lab-export-download.test.ts`). Os números de antes do rebase registrados na iteração 1 (1649 e 1684, sobre `a91e469` e `35585d7`) não valem para a branch atual.

### Vermelho e verde

- **Vermelho** (`19c10b0`, antes do código): `lab-export-download.test.ts` e `lab-export-download-links.test.ts` falharam no carregamento (`ERR_MODULE_NOT_FOUND` de `src/lib/lab/export-download.ts` e de `src/components/lab/ExportDownloadLinks.tsx`); no guardrail, 3 dos 5 casos falharam com `ENOENT` dos mesmos arquivos (os 2 que passaram leem só a ficha e a rota, que já existiam).
- **Verde** (`5dd98b4`): os três arquivos novos, `erros-nos-componentes.test.ts` (sem edição, sem exceção nova: AC12) e `lab-laudo-ilegivel-aviso.test.ts` (64 de 64); depois `npm test` inteiro verde (1744 de 1744 depois do rebase, conferido pelo `@qa`).

### E2E (AC15)

**Escrito, não executado.** Casos acrescentados em `web/tests/e2e/local-extraction-auth.spec.ts`, dentro do teste existente, depois da exportação por `fetch` e antes da checagem de layout: (a) CSV e (b) Excel com `page.waitForEvent('download')`, nome pela expressão da story, URL da página igual e texto `success` exato na região de status; (c) 404 e (d) 503 com `page.route` e corpo `{"error":"SENTINELA_INTERNA_export"}`, texto exato e `page.content()` sem a sentinela; (e) resposta presa por `page.route` até liberar, `dblclick()` no CSV, `aria-disabled="true"` nos dois links, terceiro clique simples no Excel com `force: true` (o Playwright trata `aria-disabled` como desabilitado e recusaria o clique sem `force`), URL igual e **uma** requisição contada; `page.unroute` ao fim de cada caso.

- Tentativa: `npm run test:e2e:local-extraction` terminou com `Missing LOCAL_SUPABASE_URL. Set it in the shell or in web/.env.local.` (exit 1). O stack local do Supabase não pode subir neste ambiente: `docker info` responde `failed to connect to the docker API at unix:///var/run/docker.sock; check if the path is correct and if the daemon is running: dial unix /var/run/docker.sock: connect: no such file or directory`.
- Provado só: `npx playwright test tests/e2e/local-extraction-auth.spec.ts --list` lista 4 testes em 1 arquivo (`chromium`, `chromium-mobile-auth`, `chromium-tablet-auth`, `webkit-auth`); `lint` e `typecheck` verdes com o spec.
- Fica a **COND-LF16-01** com o dono (junto da A-09). Nada foi visto em navegador.

### Mutantes (um por vez, numa cópia por `git archive HEAD`, arquivo restaurado depois de cada um)

Testes usados: os três arquivos novos e `erros-nos-componentes.test.ts`. Script e saídas fora da árvore (`/tmp/claude-0/s/414586641564/scratchpad/dev-b41/mutantes.py`, `mutantes-1.txt`, `mutantes-2.txt`).

- **Mutantes da story (1 a 21), 35 variantes:** todos mortos, exceto o 16, que não é de código testável: "qualquer edição na rota" é conferida por `git diff e30e002 -- web/src/app/api/lab/export/route.ts` vazio (conferido) e pelos testes da rota que seguem verdes. Variantes: 1 (`statusText` e corpo no aviso), 2 (mensagem da exceção), 3 (`rate` e `server` trocados), 4 (`status >= 500`), 5 (aceita qualquer tipo, aceita sem tipo, aceita o tipo do outro formato), 6 (ignora `filename*`, não corta `../`, aceita extensão errada, apaga `_parcial`, aceita ponto inicial), 7, 8 (formato fixo, sem `petId`), 9, 10 (sem abortar no desmonte, `message` no aborto), 11 (revoga antes do clique, nunca revoga), 12 (aceita `ctrlKey`, aceita botão do meio), 13 (`role="note"`, texto no primeiro render, `role` só depois do aviso), 14, 15 (`download`, `aria-disabled="false"` em repouso, `target`), 17, 18 (`catch (e)`, `.catch(`), 19, 20 (sem o `catch` externo; `fetcher` chamado fora do `try`), 21.
- **Próprios do `@dev`, 22:** 502 como `server`; todo 5xx como `server`; tipo sem `toLowerCase`; tipo sem `trim`; sem limite de 200; sem exigir letra ou dígito antes da extensão; regex sem a flag `u`; sem conferir aborto depois do `fetch`; idem depois do `blob`; falha do `blob` como `unexpected`; clique sem `finally` para remover o link; `catch` sem revogar a URL criada; atraso de revogação 0; revogação silenciosa que lança; sem o ramo `filename="..."`; `finally` sem `busyRef.current = false`; `aria-disabled` só no CSV; sem descarte do resultado depois do aborto no componente; extensão aceita sem diferença de maiúsculas; `EXPORT_MESSAGES` sem `Object.freeze`; `filename*` só com `UTF-8` maiúsculo; sem `defaultPrevented`.
- **1ª rodada:** 59 variantes, 56 mortas, 3 vivas (`finally` sem liberar a guarda, `aria-disabled` só num link, sem descarte depois do aborto no componente). Os três só seriam pegos pelo E2E, que não rodou.
- **Reforço** em commit separado (`b11c38e`, antes do rebase `35585d7`): o guardrail AC11 (b) passou a exigir `if (x.signal.aborted) return`, `finally` com `xRef.current = false` e `setBusy(false)`, e `aria-disabled` nos dois `<a>` (exatamente dois), cada regra com alteração em memória que reprova.
- **2ª rodada:** 59 de 59 mortas. Nenhum equivalente declarado.
- **Correção (DOC-LF16-01, iteração 2):** o "59 de 59 mortas" valia só para a lista acima, que não tinha mutantes de ordem e de estado do componente (por exemplo, `preventDefault` depois da guarda, `useEffect` sem lista de dependências, link CSV pedindo `xlsx`). A rodada do `@qa` (61 mutantes) achou 17 vivos pela suíte do projeto e a do `@po` confirmou 3 deles. A rodada válida é a da iteração 2, abaixo.

### Gate local da iteração 1 (da raiz do worktree, em `35585d7`, antes do rebase)

- `npm run lint`: exit 0. `npm run typecheck`: exit 0. `npm test`: exit 0, 1684 de 1684 (antes do rebase; depois dele, 1744 de 1744), "**Piso de cobertura: OK.**" (números na tabela acima). `npm run check:migrations`: `Migration integrity PASS: 45 active file(s)`.
- **Build:** `npm run build` no worktree falhou antes de compilar porque o Turbopack não aceita `web/node_modules` como link simbólico para fora da raiz (`Could not find the Next.js package (next/package.json)`; não é erro do código). Rodado então numa cópia por `git archive HEAD` (`35585d7`) com `node_modules` copiado por hard link: `✓ Compiled successfully`, exit 0, rota `/lab/pacientes/[petId]` dinâmica como antes. O `check:predeploy` inteiro (que inclui o grupo E2E `public`) **não** foi rodado; o grupo `public` não alcança a ficha.
- Diff vazio contra `e30e002` em: `web/src/app/api/lab/export/route.ts`, `web/tests/coverage-floor.json`, `web/tests/e2e-groups.json`, `web/tests/unit/guardrails/erros-nos-componentes.test.ts`, `.github/`, `supabase/`.
- Caracteres invisíveis: todos os arquivos tocados conferidos com `po-b41/invisiveis.py` (0 ocorrências, sem `CR`, sem BOM, terminam com quebra de linha). Caracteres de controle nos testes são montados por `String.fromCharCode`, sem escape `\u` no fonte.

### Decisões e desvios em relação à story

- `[AUTO-DECISION]` Atraso da revogação da URL do blob → `EXPORT_REVOKE_DELAY_MS = 60_000` (60 s) (motivo: dar tempo ao navegador para começar a salvar mesmo em máquina lenta; o blob tem no máximo cerca de 5000 linhas).
- O componente mostra `EXPORT_MESSAGES[result.kind]` em vez de `result.message`: o AC11 (b) proíbe `.message` no componente; o valor é o mesmo (`message` é sempre `EXPORT_MESSAGES[kind]`, provado no AC1).
- `triggerBlobDownload` é genérica no tipo do link (`<L extends DownloadLinkLike>`) e o componente a chama com `<HTMLAnchorElement>`, porque o `tsc` não infere o tipo a partir do `document.createElement` sobrecarregado.
- Se o `click()` lança, o link temporário é removido (`finally`) e a URL **criada** é revogada na hora; se o agendamento lança, idem e o texto é `unexpected`. A story pedia só "não revogar URL não criada"; isso é mais estrito.
- `runExportDownload` confere `signal.aborted` também depois do `fetch` resolver e depois do `blob()` (resultado chegado depois do aborto é descartado mesmo que o `fetcher` ignore o sinal) e tem um `catch` externo que devolve `unexpected` para falha fora do `fetch` e do `blob()` (por exemplo, leitura de cabeçalho que lança). Nenhum `catch` usa o objeto do erro.
- Região de status: sem classe enquanto vazia (não ocupa espaço); com texto, neutro (`text-slate-600`/`dark:text-science-200`) para progresso e sucesso e âmbar do `LaudoIlegivelAviso.tsx` para aviso. O bloco do componente tem `sm:max-w-md` para o aviso longo não alargar a linha.
- Guardrail AC11 (b) com regras a mais que a story (guarda de um download por vez, `event.preventDefault()`, `useRef`, `.then(`, mais o reforço acima) e um caso que lê a rota como texto (âncora `attachment; filename="`), sem editar a rota.
- No E2E (e), os dois cliques rápidos são `dblclick()` e o terceiro usa `force: true` (motivo acima).
- Fora do escopo do `@dev` nesta tarefa e não executados: diagnóstico SYNAPSE e revisão CodeRabbit (a CLI roda por WSL, indisponível aqui).

### Iteração 2 (2026-12-07, sobre `52641ca`/`8cfd98a`)

Escopo: o fechado pelo `@po` (AC16, AC17, mutantes que passam a valer, DOC-LF16-01). `git diff 52641ca -- web/src` vazio; nenhuma linha removida em `web/tests` (só acréscimos); `support/characterization/` e `support/render/` sem diff.

**Suporte novo** `web/tests/unit/support/componente/` (partiu do harness do `@qa`, reescrito para a árvore):
- `componente-hooks.mjs`: hooks de módulo que transpilam o `.tsx` em memória com `typescript.transpileModule`, resolvem `@/` para `src/` (módulos reais) e trocam `react`, `react/jsx-runtime`, `react/jsx-dev-runtime` e `lucide-react` pelos stubs da pasta.
- `stubs/react.mjs`: React simulado com `useState` (novo render síncrono a cada `setState` com valor novo; valor igual não renderiza), `useRef`, `useEffect` com lista de dependências (sem lista, roda a cada render, com a limpeza anterior antes), desmonte que roda as limpezas, contagem de `setState` depois do desmonte e conferência da ordem dos hooks. `stubs/react-jsx-runtime.mjs` e `stubs/lucide-react.mjs` (lista fechada: `Download`).
- `componente.ts`: `register()` dos hooks, `carregarComponente`, `montar` (com `renderizarDeNovo` e `desmontar`), busca na árvore, texto dos filhos, `esvaziarFila` e `trocarGlobais` (restaura os descritores anteriores, inclusive a ausência do global).
- Só `node:*` e `typescript`. O `guardrails-sem-import.test.ts` varre só `tests/unit/guardrails/`; o suporte não é guardrail (executa código de `src/`), por isso não leva o cabeçalho de guardrail, como `support/characterization/`.

**Testes novos (13):**
- `web/tests/unit/lab-export-download-links-comportamento.test.ts` (AC16, 12 casos): globais falsos só dentro do caso e restaurados; (a) clique simples no CSV e, em caso separado, no Excel: `preventDefault` uma vez, um `fetch` com a URL exata e `AbortSignal`, texto `progress` com a classe neutra, `aria-disabled="true"` nos dois links; (b) durante o download, clique simples no mesmo link e no outro: `preventDefault` nos dois e nenhum `fetch` a mais; (c) sucesso no CSV (`resultados_Rex_2026-12-07_parcial.csv`) e no Excel (`../pasta/resultados_Rex_2026-12-07.xlsx` vira `resultados_Rex_2026-12-07.xlsx`): ordem exata `createObjectURL`, `createElement:a`, `appendChild`, `click`, `remove`, `setTimeout:60000`, `download` igual ao nome higienizado, nada revogado antes da função agendada e revogação dentro dela, texto `success` com a classe neutra, links sem `aria-disabled`, nome fora da árvore; (d) 404 e 503: `empty` e `unavailable` com a classe de aviso, sem a sentinela, links liberados, nenhum download; (e) `createObjectURL` que lança: `unexpected` com a classe de aviso, nada agendado nem revogado; (f) dois renders novos durante o download não abortam o `signal` e o download termina em `success`; (g) desmonte durante o download aborta o `signal` e, com a resposta chegando depois, nenhum `setState`, nenhum render e nenhum download; desmonte ocioso não lança.
- `web/tests/unit/lab-export-download.test.ts` (AC17, 1 caso): `exportFilename('attachment; filename="2026.csv"', 'csv')` é `2026.csv`.

**Mutantes (um por vez, numa cópia por `git archive` de `a2425f2` com `web/node_modules` por link, arquivo restaurado depois de cada um e cópia conferida igual ao worktree no fim).** Lista do `@qa` (`qa-b41/mutantes.py`), 61 mutantes: 36 variantes da lista da story e 25 do `@qa`. Testes: os três arquivos da iteração 1, `erros-nos-componentes.test.ts` e o arquivo novo do AC16 (mais os dois testes da rota no H16). Sem mutante: verde. Resultado: **60 mortos, 1 vivo (Q14)**.
- **Os 16 da iteração 2, todos mortos:** H17 (AC16 (b)), Q01 (AC16 (b)), Q02 (AC16 (a)), Q03 (AC16 (a)), Q04 (AC16 (c)), Q05 (AC16 (d)), Q06 (AC16 (g)), Q07 (AC16 (c)), Q08 (AC16 (c)), Q09 (AC16 (a), CSV), Q10 (AC16 (a), Excel), Q11 (AC16 (c), Excel), Q12 (AC17), Q19 (AC16 (e)), Q22 (AC16 (g)), Q23 (AC16 (c), (d) e (f): a limpeza roda a cada render, aborta o download e os links não voltam).
- **Prova de que estavam vivos:** os mesmos 16, rodados numa cópia por `git archive 52641ca` contra os quatro arquivos de teste da iteração 1: 16 de 16 vivos.
- **Os 44 já mortos seguem mortos:** H01a, H01b, H02, H03, H04, H05a, H05b, H05c, H06a, H06b, H06c, H06d, H06e, H07, H08a, H08b, H09, H10a, H10b, H11a, H11b, H12a, H12b, H13a, H13b, H14, H15a, H15b, H15c, H16, H18a, H18b, H19, H20, H21, Q13, Q15, Q16, Q17, Q18, Q20, Q21, Q24, Q25.
- **Vivo:** Q14 (`filename` sem aspas sem `trim`), aceito pelo `@po` (INFO-LF16-01).
- Script e saídas fora da árvore, não versionados: `/tmp/claude-0/s/933048846366/scratchpad/dev2-b41/` (`mutantes.py`, `mutantes.txt`, `mutantes.json`, `mutantes-antes.py`, `mutantes-antes.txt`).

**Gate local da iteração 2 (da raiz do worktree, em `a2425f2`):** `npm run lint` exit 0; `npm run typecheck` exit 0; `npm test` exit 0, 117 arquivos, 1757 de 1757, `src/lib/**` 94,77 / 94,26 / 94,88 (88/94), `src/app/api/**` 93,92 / 91,65 / 95,12 (21/21), "**Piso de cobertura: OK.**"; `export-download.ts` 100 / 100 / 100; `npm run check:migrations`: `Migration integrity PASS: 45 active file(s)`. `git diff 52641ca -- web/src` vazio; sem diff em `web/package.json`, `package-lock.json`, `web/tests/coverage-floor.json`, `web/tests/e2e-groups.json`, `erros-nos-componentes.test.ts`, `.github/`, `.aiox-core/`, `supabase/`, `docs/qa/` e no plano. Caracteres invisíveis: arquivos tocados conferidos com `qa-b41/invisiveis.py` (0 ocorrências, sem `CR`, sem BOM, com quebra de linha final).

**Decisões e desvios da iteração 2**
- `[AUTO-DECISION]` Caso (f): novo render explícito (`renderizarDeNovo()`, como o de um componente pai) durante o download, além dos renders dos `setState` → (motivo: no React simulado o render do `setState` é síncrono, então o render do progresso acontece antes de o controlador ir para o ref; o render explícito é o que de fato cai durante o download, como o render agrupado do React real).
- `[AUTO-DECISION]` Caso (c) do Excel com caminho no `Content-Disposition` (`../pasta/`) → (motivo: prova pelo componente que o nome que chega ao `download` é o higienizado, não o bruto).
- `[AUTO-DECISION]` Tarefas da iteração 2 acrescentadas como 10 a 15 em "Tarefas" → (motivo: o brief pede as tarefas da iteração 2 marcadas e a seção do `@po` não tinha caixas; nenhum AC, escopo ou título mudou).
- E2E do AC15 segue **escrito, não executado** (COND-LF16-01). CodeRabbit e diagnóstico SYNAPSE não rodados (INFO-LF16-02, sem ação).

### Não conferido

- Qualquer navegador real: nada foi visto em navegador; o E2E do AC15 está escrito e não executado (COND-LF16-01).
- Safari/iOS (`blob` + `download`, sobretudo `.xlsx`) e se o evento `download` do Playwright dispara para link de `blob` no `webkit-auth`.
- Leitor de tela anunciando a região de status; contraste das cores do aviso.
- Comportamento com React StrictMode em desenvolvimento (efeito montado duas vezes): por leitura, a limpeza aborta um controlador ainda nulo e nada muda.
- Grupo E2E `public` do `check:predeploy`.
- Tamanho real em bytes do maior arquivo possível.

## File List

| Arquivo | Mudança |
|---|---|
| `web/src/lib/lab/export-download.ts` | novo: textos fixos, mapa status para tipo, tipo de conteúdo, nome do arquivo, clique simples, `runExportDownload`, `triggerBlobDownload` (revogação agendada para **60 s** depois do clique, `EXPORT_REVOKE_DELAY_MS = 60_000`) |
| `web/src/components/lab/ExportDownloadLinks.tsx` | novo: Client Component com os dois `<a href>` de sempre e a região `role="status"` |
| `web/src/app/lab/pacientes/[petId]/page.tsx` | os dois links trocados por `<ExportDownloadLinks petId={petId} />`; import de `Download` removido |
| `web/tests/unit/lab-export-download.test.ts` | novo: AC1 a AC4, AC6, AC8 a AC10 |
| `web/tests/unit/lab-export-download-links.test.ts` | novo: AC6, AC7, AC13 |
| `web/tests/unit/guardrails/exportacao-download.test.ts` | novo: AC11 (a), (b), (c), com reforço contra mutantes |
| `web/tests/e2e/local-extraction-auth.spec.ts` | casos do AC15 (escritos, não executados) |
| `web/tests/unit/lab-export-download-links-comportamento.test.ts` | novo na iteração 2: AC16, comportamento do componente com React simulado (12 casos) |
| `web/tests/unit/lab-export-download.test.ts` | iteração 2: caso do AC17 acrescentado (nome só com dígitos) |
| `web/tests/unit/support/componente/componente.ts` | novo na iteração 2: API do suporte (`register`, montar, busca na árvore, globais trocados e restaurados) |
| `web/tests/unit/support/componente/componente-hooks.mjs` | novo na iteração 2: hooks de módulo (transpila `.tsx`, alias `@/`, stubs) |
| `web/tests/unit/support/componente/stubs/react.mjs` | novo na iteração 2: React simulado (`useState`, `useRef`, `useEffect` com dependências, desmonte) |
| `web/tests/unit/support/componente/stubs/react-jsx-runtime.mjs` | novo na iteração 2: `jsx` como objeto simples |
| `web/tests/unit/support/componente/stubs/lucide-react.mjs` | novo na iteração 2: ícone `Download` |
| `docs/stories/LAB-FIX-016.exportacao-da-ficha-do-paciente-baixa-por-fetch-com-aviso-na-propria-ficha.md` | status, checkboxes, Dev Agent Record, File List, Change Log |

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Rascunho (Draft) da story para o B-41, sobre `07fd286` | `@sm` (River) |
| 2026-12-07 | 0.2 | Validação do `@po`: GO 9/10, Status Ready. D1 a D7 decididas (tabela final de textos letra a letra; 404 fixo sem contagem; A+ com `aria-disabled` e `preventDefault` durante o download, sem `aria-busy` nos links; parcial fora, linha B-78; prova em navegador como COND-LF16-01; sucesso sem "começou"; 502/504 como 503). Dependência da B-65 (`REL-FIX-027`) e AC12 do guardrail dela, com prova em cópia (16 de 16 verde, 4 variantes acusadas); todo `catch` que olha erro no módulo puro. ACs reescritos (AC1 a AC15), regras exatas do nome do arquivo, mutantes 17 a 21, tarefas, File List, riscos, não conferido, perguntas ao dono e texto para o plano (correção da B-41, B-78 nova; B-78 do `@sm` descartada). Conferência de caracteres invisíveis por script | Pax (`@po`) |
| 2026-12-07 | 0.3 | Implementação: módulo puro, componente cliente, troca na ficha, testes de unidade e guardrail (vermelho e verde), casos E2E escritos e não executados (COND-LF16-01), 59 mutantes mortos (3 vivos na 1ª rodada, guardrail reforçado), gate local verde, build numa cópia. Status Ready for Review | Dex (`@dev`) |
| 2026-12-07 | 0.4 | Decisão do `@po` sobre o gate CONCERNS da iteração 1: iteração 2 só de testes e registro (AC16 e AC17 novos, 16 mutantes que passam a valer, DOC-LF16-01), `web/src` sem diff; UX-LF16-01 vira pergunta ao dono; `trim` da regra 1 aceito; linha B-90 não criada. Status Ready | Pax (`@po`) |
| 2026-12-07 | 0.5 | Iteração 2: suporte `support/componente/` (React simulado), AC16 (12 casos) e AC17 (1 caso); 61 mutantes da lista do `@qa`, 60 mortos e só o Q14 vivo (os 16 da iteração 2 vivos em `52641ca` e mortos agora); DOC-LF16-01 corrigido (hashes e base de depois do rebase, contagens, "59 de 59"); gate local verde (1757 de 1757); `web/src` sem diff. Status Ready for Review (iteração 2) | Dex (`@dev`) |
| 2026-12-07 | 1.0 | PR #100 mesclado (`54158ba`); CI do PR: run `47943858398` (`pull_request`, cabeça `cfacb7d`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1871 testes, `src/lib/**` 94.89%, 94.34% e 94.88% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47944913568` (`push`, `54158ba`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste (a Vercel também publicou um status 'Deployment rate limited — retry in 24 hours' no commit, antes do status final; o deployment de produção 8363658871 terminou com sucesso), 1871 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed*. Plano atualizado (B-41 Concluída; linhas novas B-78 e B-90). Status: Done | orquestrador (@devops) |

## QA Results

### Iteração 1

**Revisor:** Quinn (`@qa`), 2026-12-07, `local/b41` em `ec24184`, base `87998b7` (branch rebaseada sobre o `main` `256e53e`). Gate: `docs/qa/gates/LAB-FIX-016-exportacao-da-ficha-do-paciente-baixa-por-fetch-com-aviso-na-propria-ficha.yml`. Evidências fora da árvore, em `/tmp/claude-0/s/933048846366/scratchpad/qa-b41/` (cópias `git archive`, com `web/node_modules` por link; cópia dos mutantes conferida igual à cabeça no fim).

**Veredito: CONCERNS** (não bloqueante para o merge).

- **Escopo:** 8 arquivos, igual à File List. Rota, `supabase/`, `.github/`, `.aiox-core/`, `coverage-floor.json`, `e2e-groups.json`, `erros-nos-componentes.test.ts` e os testes da rota sem diff desde `87998b7`. Nenhuma linha removida em `web/tests`; nenhum `skip`, `only` ou `todo`.
- **Gate local:** `lint` 0; `typecheck` 0; `npm test` 1744/1744, `src/lib/**` 94,77/94,26/94,88, `src/app/api/**` 93,92/91,65/95,12, "Piso de cobertura: OK."; `export-download.ts` 100/100/100; `check:migrations` PASS (45 arquivos).
- **Vermelho e verde:** testes de `19c10b0` sobre `87998b7`: 5 de 7 falham (módulo e componente ausentes); sobre a cabeça: 35 de 35.
- **Comportamento:** harness do `@qa` (fonte real do componente com React simulado, sem navegador): 87 de 87. Cada status (400, 401, 403, 404, 429, 500, 502, 503, 504, 204, 302, 418, 501, 599, tipo errado, sem tipo, `fetch` e `blob()` rejeitados, falha ao montar o download) dá o texto da tabela letra a letra; sentinela e nome do arquivo nunca aparecem na tela; `aria-disabled` e `preventDefault` durante o download; duplo clique e clique no outro formato ignorados; revogação da URL só no timer de 60 s; desmonte aborta sem `setState`; nenhum `console`.
- **Mutantes:** 61 rodados (36 variantes da lista da story, 25 do `@qa`). Pela suíte do projeto: 44 mortos, 17 vivos. Pela suíte mais o harness: 59 mortos, 2 vivos (Q12, Q14).
- **Achados:** TEST-LF16-01 (medium): o componente só tem prova por fonte; 15 mutantes dele passam na suíte, inclusive a variante de ordem do mutante 17 (`preventDefault` depois da guarda) e o `useEffect` sem lista de dependências; proposta de linha B-90. TEST-LF16-02 (low): nome só com dígitos sem caso. DOC-LF16-01 (low): Dev Agent Record com hashes, base e contagens de antes do rebase e "59 de 59 mortos". UX-LF16-01 (low): `aria-disabled` sem mudança visual. INFO-LF16-01 (`trim` do `filename` sem aspas, desvio brando da regra 1) e INFO-LF16-02 (CodeRabbit e SYNAPSE não rodados).
- **Condições:** COND-LF16-01 (dono, junto da A-09, não bloqueante): rodar o E2E do AC15, escrito e **não executado** (sem `LOCAL_SUPABASE_URL`, sem daemon do Docker, sem navegadores do Playwright; só `--list`, 4 testes). COND-LF16-02 (bloqueante para o merge): CI do PR verde na cabeça mesclada.
- **Plano:** textos em `closure_proposals` do gate (B-41 implementada, B-78 da story e B-90); o `@qa` não editou o plano.

### Iteração 2

**Revisor:** Quinn (`@qa`), 2026-12-07, `local/b41` em `11b9158`, base da iteração `52641ca`. Evidências em `/tmp/claude-0/s/933048846366/scratchpad/qa2-b41/` (cópia `git archive` da cabeça com `web/node_modules` por link, conferida igual à cabeça no fim).

**Veredito: PASS.** O achado medium da iteração 1 (TEST-LF16-01) está fechado com prova; duas pendências low novas de teste (TEST-LF16-03 e TEST-LF16-04), não bloqueantes, com linha nova B-90 proposta no gate.

- **Limites:** `git diff 52641ca..HEAD` só com a story, o teste novo do AC16, o caso do AC17 e `web/tests/unit/support/componente/`; `web/src` sem diff; nada em `package.json`/lock, `coverage-floor.json`, `e2e-groups.json`, rota, plano, gates, `.github/`, `.aiox-core/`, guardrails, `support/characterization/` e `support/render/`; nenhuma linha removida em `web/tests`, nenhum `skip`, `only` ou `todo`; na story, só Status e Dev Agent Record reescritos (ACs, título e decisões intactos); zero invisíveis literais.
- **Suporte novo (React simulado):** fiel o bastante para os casos provarem o que dizem (fonte real do componente e do módulo; os 16 mutantes do escopo caem por comportamento); sem vazamento de estado entre testes; globais restaurados pelo descritor original (o primeiro caso prova); coerente com `guardrails-sem-import` e com o padrão de `support/characterization/`. Limites: render síncrono dentro do `setState`, sem o lote do React, e nenhum autoteste do stub (TEST-LF16-03).
- **Desvios `[AUTO-DECISION]` do `@dev`:** caso (f) com render explícito, aceito (é o render que, no simulado, cai depois de o controlador ir para o ref; compensa a falta de lote para o efeito sem lista, não para uma lista que muda com o estado); caso (c) com `../pasta/`, aceito (o Q08 cai nele); tarefas 10 a 15, aceitas (caixas para o escopo do `@po`, sem mudar AC, escopo ou título).
- **Mutantes:** os 61 da iteração 1 refeitos um por vez: 60 mortos, só o Q14 vivo (aceito pelo `@po`); os 16 em escopo caem pelo caso esperado (H17 e Q01 pelo (b), Q23 pelo (c) e (d), Q06 e Q22 pelo (g), Q12 pelo AC17). 24 novos do `@qa` (16 no componente, 8 no React simulado): 19 mortos; vivos N13 (equivalente), S05 (mascarado) e três com achado: N02 (`useEffect` com `[busy]`: no React real aborta todo download e prende os links) e S06 (stub sem a limpeza antes de reexecutar o efeito; com ele, Q23 e N03 voltam a passar), TEST-LF16-03; N07 (queda de conexão sem aviso no componente), TEST-LF16-04. Experimento fora da árvore com renders agrupados no stub: cabeça verde (1757/1757) e N02 morto.
- **DOC-LF16-01:** hashes da tabela iguais ao `git log`; hashes de antes do rebase ausentes do repositório, como dito; base `256e53e`; 1757, 1744 e os números de cobertura iguais aos do `@qa`; "59 de 59" corrigido. Fechado.
- **Gate local na raiz:** `npm run lint` 0; `npm run typecheck` 0; `npm test` 1757/1757 (48 da LAB-FIX-016), `src/lib/**` 94,77/94,26/94,88, `src/app/api/**` 93,92/91,65/95,12, "Piso de cobertura: OK."; `export-download.ts` 100/100/100; `ExportDownloadLinks.tsx` 110 de 110 linhas, 9 de 9 funções; `npm run check:migrations` PASS (45).

| Id | Severidade | Estado |
|---|---|---|
| TEST-LF16-01 | medium | fechado (AC16) |
| TEST-LF16-02 | low | fechado (AC17) |
| DOC-LF16-01 | low | fechado |
| UX-LF16-01 | low | aceito pelo `@po` (pergunta 6 ao dono) |
| INFO-LF16-01 e 02 | info | aceitos pelo `@po` |
| TEST-LF16-03 | low | aberto: React simulado sem lote e sem autoteste (N02, S06), linha B-90 |
| TEST-LF16-04 | low | aberto: queda de conexão e segunda tentativa sem caso no componente (N07), linha B-90 |
| INFO-LF16-03 | info | aceito (N13 equivalente, S05 mascarado) |

**Condições:** COND-LF16-01 (E2E do AC15 com o dono, junto da A-09, não bloqueante; não tentado de novo) e COND-LF16-02 (CI do PR verde com os 48 testes da story, bloqueante para o merge). **Não executado:** navegador e React real, E2E, CI, build, CodeRabbit (WSL), SYNAPSE, `npm test` da base `256e53e`, produção. Textos finais do plano em `closure_proposals` do gate (`b_41_implementada`, `b_78`, `b_90`). Status da story não alterado pelo `@qa`.

## Decisão do `@po` sobre o gate (iteração 1)

**Pax (`@po`), 2026-12-07, `local/b41` em `52641ca`.** Gate lido: `docs/qa/gates/LAB-FIX-016-exportacao-da-ficha-do-paciente-baixa-por-fetch-com-aviso-na-propria-ficha.yml` (CONCERNS, iteração 1).

**Decisão: iteração 2**, só de testes e registro, com escopo fechado abaixo. O merge espera o gate da iteração 2. A linha B-90 proposta pelo gate **não** é criada: o que ela levaria entra nesta iteração.

**Conferência do `@po`.** Três mutantes do componente rodados um por vez numa cópia por `git archive` de `52641ca` (com `web/node_modules` por link), contra os três testes desta story e `erros-nos-componentes.test.ts`: sem mutante, 51 de 51; **H17** (`preventDefault` depois da guarda), **Q23** (`useEffect` sem lista de dependências) e **Q09** (o link CSV pede `xlsx`) passam os três com 51 de 51 (vivos). Arquivo restaurado e conferido igual ao do worktree. Evidências fora da árvore, não versionadas: `/tmp/claude-0/s/933048846366/scratchpad/po2-b41/` (`mut3.py`, `mut3.txt`). Confirma o TEST-LF16-01 como o `@qa` escreveu.

**Motivo**
1. A story mudou código de aplicação (componente cliente novo de 110 linhas na ficha do paciente), e o comportamento desse componente não tem nenhuma prova que rode no CI: a suíte só renderiza o HTML inicial e o guardrail lê o fonte. O E2E do AC15 depende do stack local e da A-09, sem data. Mutantes como o H17 trazem de volta exatamente o defeito que a B-41 corrige (o clique leva à página com JSON cru) e o Q23 faz todo download abortar, e ambos passariam com tudo verde.
2. O custo é baixo e conhecido: o harness do `@qa` usa só `node:*` e `typescript` (já dependência do `web/`), e o projeto já tem o mesmo padrão em `web/tests/unit/support/characterization/` (ITER-004: transpilar o `.tsx` em memória e trocar `react` e `lucide-react` por stubs via `register()`). Sem dependência nova, sem jsdom, sem mudar `web/src`. Estimativa: 0,25 d (a mesma do gate para a B-90).
3. Adiar levaria a prova para uma linha de baixa prioridade sem data, e o Dev Agent Record seguiria afirmando "59 de 59 mortos", o que a rodada do `@qa` e a do `@po` não confirmam. A própria story pedia que o 9 e o 17 morressem (pelo AC15 (e), que não rodou).
4. Não há pressa: a B-41 é de baixa prioridade e o código está correto hoje (harness do `@qa`, 87 de 87). O custo da espera é só o atraso do merge, aceito.

**Escopo fechado da iteração 2 (`@dev`)**

- **AC16 (comportamento do componente, novo; TEST-LF16-01).** Teste de unidade novo em `web/tests/unit/` que executa o fonte real de `web/src/components/lab/ExportDownloadLinks.tsx` e o `web/src/lib/lab/export-download.ts` real, sem jsdom e sem dependência nova:
  - Suporte novo em `web/tests/unit/support/` (pasta própria, por exemplo `support/componente/`): hooks de módulo registrados por `register()` que transpilam o `.tsx` com `typescript.transpileModule` e trocam `react`, `react/jsx-runtime` e `lucide-react` por um React simulado com `useState`, `useRef` e `useEffect` com lista de dependências, novo render a cada `setState`, desmonte que roda as limpezas e contagem de `setState` depois do desmonte. Só `node:*` e `typescript`. Pode partir do harness do `@qa` (`/tmp/claude-0/s/933048846366/scratchpad/qa-b41/harness/`). **Não editar** `support/characterization/` nem `support/render/`.
  - `fetch`, `document`, `URL` e `window.setTimeout` falsos, trocados só dentro do teste e restaurados ao fim de cada caso.
  - Casos mínimos, com comparação por igualdade e textos da tabela escritos letra a letra: (a) clique simples no CSV e, em caso separado, no Excel: `preventDefault` chamado, `fetch` chamado uma vez com a URL exata do formato clicado, texto `progress` na região de status, `aria-disabled="true"` nos dois links; (b) durante o download, clique simples no mesmo link e no outro: `preventDefault` chamado nos dois e nenhum `fetch` a mais; (c) sucesso: `download` do link temporário igual ao nome higienizado vindo do `Content-Disposition` da rota, revogação da URL só dentro da função passada a `window.setTimeout` com 60000 ms (nunca antes), texto `success` com a classe neutra do componente, links de volta sem `aria-disabled`; (d) 404 e 503: texto `empty` e `unavailable` com a classe de aviso do componente; (e) `createObjectURL` que lança: texto `unexpected` com a classe de aviso, nunca `success`; (f) novo render durante o download (por exemplo, o do próprio `setState` do progresso) não aborta o `signal` passado ao `fetch`; (g) desmonte durante o download aborta esse `signal` e depois dele não há `setState`. As classes são comparadas com os literais do componente escritos no teste.
- **AC17 (nome só com dígitos, novo; TEST-LF16-02).** Em `web/tests/unit/lab-export-download.test.ts`, um caso do AC3: `exportFilename('attachment; filename="2026.csv"', 'csv')` devolve `2026.csv`. Só acréscimo.
- **Mutantes que passam a valer** (mortos pela suíte do projeto, um por vez, com o registro de cada um no Dev Agent Record; nomes e trechos como no gate e em `/tmp/claude-0/s/933048846366/scratchpad/qa-b41/mutantes.py`): **H17** (`preventDefault` depois da guarda), **Q01** (`busyRef.current = true` removido), **Q02** (`setBusy(true)` removido), **Q03** (sem texto de progresso), **Q04** (sucesso em âmbar), **Q05** (falha em cor neutra), **Q06** (`finally` mexe em estado depois do aborto), **Q07** (revogação imediata no componente), **Q08** (nome da rota trocado pela reserva no componente), **Q09** (link CSV baixa `xlsx`), **Q10** (URL do `fetch` fixa em `csv`), **Q11** (formato pedido fixo em `csv`), **Q19** (sucesso mostrado quando `triggerBlobDownload` devolve `unexpected`), **Q22** (controlador não guardado no ref), **Q23** (`useEffect` sem lista de dependências) e **Q12** (nome só com dígitos para a reserva). Os 44 mutantes já mortos seguem mortos.
- **DOC-LF16-01.** No Dev Agent Record e no cabeçalho de Status: commits e base de depois do rebase (`19c10b0`, `5dd98b4`, `d152f01`, `b11c38e` sobre `256e53e`), contagens atuais do `npm test` e a correção do "59 de 59 mortas", dizendo que a lista não incluía ordem e estado do componente. Os commits da iteração 2 entram na tabela.
- **Limites da iteração 2.** `git diff 52641ca -- web/src` vazio (nenhuma mudança de código de aplicação); sem mudança em `web/package.json`, `package-lock.json`, `web/tests/coverage-floor.json`, `web/tests/e2e-groups.json`, `web/tests/unit/guardrails/erros-nos-componentes.test.ts`, na rota, no plano, nos gates e em `.aiox-core/`; nenhum teste existente removido, pulado ou afrouxado; `lint`, `typecheck` e `test` verdes. Título, AC1 a AC15 e decisões D1 a D7 sem mudança.
- **Gate da iteração 2 (`@qa`).** Refazer a rodada de mutantes; esperado: só o Q14 vivo (aceito abaixo). O `@qa` reescreve a proposta de linha B-41 implementada sem a menção à B-90 e com os números novos.

**O que não entra e para onde vai**
- **UX-LF16-01** (`aria-disabled` sem mudança visual): fora, porque pede mudança de código de aplicação e a D3 não pede estado visual. Vira a **pergunta 6 ao dono**: "Enquanto o arquivo é preparado, os botões de baixar ficam inativos, mas continuam com a mesma aparência; o aviso 'Preparando o arquivo.' aparece logo abaixo. Vale deixá-los visivelmente apagados nesse momento?" Se o dono quiser, story nova; sem linha no plano agora.
- **INFO-LF16-01** (`trim` do `filename` sem aspas): `[AUTO-DECISION]` aceitar o `trim` como parte da regra 1 → a regra passa a ser lida como "senão `filename=` sem aspas até `;`, com os espaços das pontas aparados" (motivo: é mais brando que o texto original, a rota sempre manda o nome entre aspas e recusar `a.csv ;` não protege nada). O Q14 deixa de ser defeito e não precisa morrer.
- **INFO-LF16-02** (CodeRabbit e diagnóstico SYNAPSE não rodados): nenhuma ação.
- **COND-LF16-01** (prova em navegador, com o dono, junto da A-09) e **COND-LF16-02** (CI do PR verde, bloqueante para o merge): seguem como no gate.
- **B-90:** não criada; o número fica livre. **B-78:** sem mudança.
