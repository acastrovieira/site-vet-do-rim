# LAB-FIX-016 — Exportação na ficha do paciente: baixar por `fetch` e avisar na própria ficha quando falha

**Status:** Draft
**Tipo:** melhoria de experiência (SDC) · **Data:** 2026-12-07
**Origem:** item **B-41** de `docs/plano-conclusao-2026-12.md:101` (origem: D6 da `REL-FIX-011`, `docs/stories/REL-FIX-011.*.md:172`). Dependências B-15 (`LAB-FIX-005`) e B-17 (`REL-FIX-011`): concluídas segundo o plano (`:75`, `:77`). Prioridade baixa; estimativa do plano 0,5 d.
**Executor:** @dev · **Validação:** @po · **Gate:** @qa · **Sem banco, sem migration, sem mudança na rota `web/src/app/api/lab/export/route.ts`, sem mudança de autorização.**

## Problema

**Em linguagem simples.** Na ficha do paciente, quando o veterinário clica em "Baixar CSV" ou "Baixar Excel" e algo dá errado (paciente sem resultado, muitos downloads seguidos, sistema fora do ar, sessão vencida), o navegador **sai da ficha** e mostra uma página branca com um texto técnico entre chaves, por exemplo `{"error":"Pet não encontrado."}`. Não há botão para voltar à ficha nem explicação do que fazer. Nada se perde (a ficha não tem formulário), mas a experiência é ruim e assustadora.

**No código.** Os dois botões são links `<a href>` comuns, sem `download` e sem tratamento de erro: `web/src/app/lab/pacientes/[petId]/page.tsx:364-370` (CSV) e `:371-377` (Excel), dentro do bloco que só existe quando `laudos.some(isLaudoInEvolution)` (`:357`). A página é Server Component (função `async` exportada por padrão em `:91`, sem `'use client'`; a leitura do pet usa `createClient` de servidor). Qualquer resposta que não seja o arquivo é JSON, e o navegador navega para ele.

Referência da própria `REL-FIX-011` (D6) descrevendo o mesmo defeito; os números de linha ali (`:371-383`) estão defasados (hoje `:364-377`).

## Valor

A pessoa continua na ficha, vê um aviso curto em português dizendo o que fazer e pode tentar de novo. O download feliz continua entregando o mesmo arquivo com o mesmo nome.

## O que a rota devolve hoje (conferido por leitura de `route.ts`; a rota **não muda**)

| Resposta | Onde | Corpo | Observação |
|---|---|---|---|
| 200 CSV | `route.ts:223-235` | texto CSV | `Content-Type: text/csv; charset=utf-8`; `Content-Disposition: attachment; filename="<nome>.csv"`; `Cache-Control: no-store`; pode vir `X-Export-Truncated`, `X-Export-Skipped`, `X-RateLimit-Policy` |
| 200 XLSX | `route.ts:240-249` | binário | `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`; `Content-Disposition` com `.xlsx`; mesmos cabeçalhos extras |
| 400 | `:63`, `:67`, `:70`, `:73` | `{error}` | `petId` inválido, formato, período. **Inalcançável pela ficha** em uso normal: a página já faz `notFound()` se o `petId` não é UUID (`page.tsx:93`) e o `format` é fixo; ficam como defesa |
| 401 | `:79` via `authorizationFailureJson` (`web/src/lib/server-api-response.ts:21-39`) | `{ok:false,error:'Não autenticado',code:'UNAUTHENTICATED'}` | sessão vencida. O proxy não redireciona `/api/...` (`AUTHENTICATED_PREFIXES` não inclui `/api`: `web/src/lib/route-authorization.ts:3`), por isso é 401 JSON e não HTML |
| 403 | `:53` (cross-site, não ocorre em fetch do mesmo site) e `:79` (`FORBIDDEN`, `CLINIC_REQUIRED`) | `{error}` ou `{ok:false,error,code}` | sem permissão ou sem clínica ativa |
| 503 (autorização) | `:79` (`AUTHORIZATION_UNAVAILABLE`, `server-authorization.ts:217`) | `{ok:false,error,code}` | permissão não pôde ser confirmada |
| 429 | `:81-91` | `{error:'Muitas exportações em sequência...',code:'RATE_LIMITED'}` + `Retry-After` | limite de 30 por 60 s (`supabase/migrations/20261202120500_iter003_anonymous_rate_limit.sql:219`, versão mais recente das três que definem `lab_export`; não conferido qual está aplicada em produção) |
| 503 (pet) | `:107-113` | `{ok:false,error,code:'LOOKUP_FAILED'}` | falha do banco ao ler o pet |
| 404 | `:114-116` | `{error:'Pet não encontrado.'}` | pet ausente, de outra clínica ou escondido pela RLS (sem oráculo de existência) |
| 500 | `:129-132` | `{error:'Erro ao buscar dados.'}` | falha na consulta de laudos |
| 404 | `:205-210` | `{error}` com texto de `export-selection.ts` | **sem resultado para exportar**: nenhum laudo, período sem dados, ou laudos ilegíveis descartados (textos com contagem em `web/src/lib/lab/export-selection.ts`, funções `exportSkippedEmptyMessage` e `exportNothingFoundMessage`) |

Fatos adicionais (por leitura):
- A rota usa `authorizeClinicalRoute` (`route.ts:3`, `:78`), não `authorizeClinicAccess` (que consta no mapa do `CLAUDE.md`). Nada disso muda aqui.
- **Nome do arquivo** (`route.ts:215-217`): `resultados_<nome do pet sanitizado>_<AAAA-MM-DD>[_parcial].<csv|xlsx>`. O nome do pet passa por `replace(/[^a-zA-Z0-9_-]/g, '_')`, então só ASCII seguro; **contém o nome do paciente** (já é assim hoje, o arquivo cai no disco com ele). A data é UTC (`toISOString`), podendo diferir da data local perto da meia-noite. A rota envia só `filename="..."`, **sem** `filename*`.
- **Tamanho:** a consulta corta em 200 laudos (`EXPORT_LAUDO_LIMIT`, `export-selection.ts:9`; `route.ts:127`) e há 25 chaves em `ALL_LAB_KEYS` (`transform-laudo-data.ts:303-328`, contagem por leitura): no máximo cerca de 5000 linhas. Tamanho em bytes **não medido**. Pequeno o bastante para `blob` em memória; o corte é tema da B-49, fora desta story.
- O 404 de "sem resultado" traz informação útil de segurança clínica (quantos laudos concluídos não puderam ser lidos, `LAB-FIX-003`/`LAB-FIX-010`). Substituí-lo por texto fixo perde essa contagem; ver D2.

## Tabela do comportamento esperado (textos são PROPOSTA; decisão aberta D1 para `@po` e dono)

Regra geral: o aviso nunca contém texto da rota (`error`), `statusText`, mensagem de exceção, id, nome, path ou contagem. O corpo de resposta de erro **não é lido**: só o status decide.

| Situação | Texto fixo proposto | Botão volta? | Foco / leitor de tela |
|---|---|---|---|
| 200 com tipo esperado | "O arquivo foi preparado e o download começou." (sem nome do arquivo, que tem o nome do paciente) | Sim | Foco fica no botão clicado; aviso na região de status |
| 400 | "Não foi possível pedir o arquivo. Atualize a página e tente de novo." | Sim | idem |
| 401 | "Sua sessão terminou. Entre novamente e tente baixar de novo." | Sim | idem |
| 403 | "Sua conta não tem acesso a este arquivo. Se isso não era esperado, fale com o suporte." | Sim | idem |
| 404 | "Não há resultados para exportar deste paciente. Se ele tem laudos concluídos, algum pode não ter sido lido pelo sistema: confira os laudos na ficha." | Sim | idem |
| 429 | "Muitos downloads seguidos. Aguarde um minuto e tente de novo." | Sim | idem |
| 500 | "O sistema não conseguiu preparar o arquivo. Tente de novo em instantes." | Sim | idem |
| 503 (e 502/504) | "O sistema está indisponível no momento. Tente de novo em instantes." | Sim | idem |
| `fetch` lança (queda de conexão) | "Sem conexão com o sistema. Verifique a internet e tente de novo." | Sim | idem |
| Cancelado ao sair da página | nada (sem aviso, sem `setState` depois de desmontar) | n/a | n/a |
| 200 com `Content-Type` diferente do esperado (por exemplo HTML) | "Não foi possível baixar o arquivo. Atualize a página e tente de novo." | Sim | idem |
| Qualquer outro status (3xx, 4xx não listado, 5xx não listado) | mesmo texto da linha acima | Sim | idem |

Acessibilidade comum a todas as linhas:
- Uma única região `<div role="status" aria-live="polite">` **sempre montada** (vazia em repouso), para o leitor de tela anunciar o texto inserido. Sem `role="alert"` (o erro é consequência de um clique, não interrompe).
- Durante o download: botões com `aria-busy="true"` e `aria-disabled="true"` (não `disabled`, para o foco não ser perdido), cliques ignorados; texto de progresso na mesma região: "Preparando o arquivo…".
- O foco **nunca é movido**. O aviso fica visível até a próxima tentativa (sem temporizador) e é limpo ao iniciar nova tentativa.
- O aviso fica logo abaixo dos botões, dentro do mesmo bloco (`page.tsx:359-379`), com o contraste do padrão âmbar de `LaudoIlegivelAviso.tsx` (a conferir pelos testes de contraste existentes).

## Desenho

**Alternativas**
- **(A) Client Component com dois botões** (`<button>` + `fetch` + `blob` + link temporário com `download`). Prós: semântica de botão para ação; estados `aria-busy` naturais. Contras: sem JavaScript os botões não fazem nada (hoje funcionam); o `href` deixa de existir.
- **(A+, recomendada) Client Component que mantém os dois `<a href>` e os melhora**: o `href` fica idêntico ao de hoje; no clique simples (botão principal, sem Ctrl/Cmd/Shift/Alt) chama `preventDefault` e baixa por `fetch`; clique com modificador, botão do meio e antes da hidratação seguem o comportamento nativo de hoje. Prós: **funciona sem JavaScript e antes da hidratação** (como hoje), "mesmos `href`" verificável, abrir em nova aba continua possível. Contras: semântica de link para uma ação que roda na página; antes da hidratação e sem JS o erro ainda cai no JSON cru (igual a hoje, não piora).
- **(B) Manter links e tratar erro numa página** (por exemplo `error`/página de aviso): exige mudar a rota para redirecionar ou criar página intermediária; contraria "sem mudar a rota" e deixa a pessoa sair da ficha. Descartada.
- **(C) Formulário `POST`/Server Action:** a rota é `GET` e não pode mudar. Descartada.

**Next 16.** Leitura do guia `web/node_modules/next/dist/docs/01-app/01-getting-started/05-server-and-client-components.md` (Next `16.4.5`, React `19.2.4`, `web/package.json:53,58`): `'use client'` marca a fronteira, tudo que o arquivo importa vai ao bundle do cliente, e props passadas a Client Components precisam ser serializáveis. Logo: o componente recebe só `petId` (string); a ficha continua Server Component e importa o componente; o módulo puro **não** leva diretiva e não importa nada.

**Pontos a decidir/registrar (recomendação)**
- **Módulo puro** `web/src/lib/lab/export-download.ts` (sem import, sem diretiva, fora de `*.client.ts` para entrar no piso de cobertura de `src/lib/**`, `web/tests/coverage-floor.json`): `exportDownloadUrl(petId, format)` (mesma string de hoje: `/api/lab/export?petId=${petId}&format=${format}`), `exportFailureKind(status)`, tabela `EXPORT_FAILURE_MESSAGES` (texto fixo por tipo), `isExpectedExportContentType(contentType, format)`, `exportFilename(contentDisposition, format)`, e `runExportDownload({ fetcher, url, format, signal })` que devolve `{ ok: true, blob, filename }` ou `{ ok: false, kind, message }` (queda de conexão e aborto tratados dentro; **nunca** repassa `error`, `statusText` nem `reason.message`). Padrão: texto fixo por código, como `web/src/lib/lab/local-extraction/pdf-extraction-error.ts:24-44` e `REL-FIX-023`; difere de `web/src/lib/client-mutation.ts` (`getMutationErrorCopy`, `:107`), que é de cadastro ("Confirmação pendente"), e não serve aqui.
- **Nome do arquivo:** extrair de `Content-Disposition` com preferência a `filename*=UTF-8''...` (decodificado com `decodeURIComponent` dentro de `try`), depois `filename="..."`, depois sem aspas. Higienizar: remover separadores de caminho e caracteres de controle, trocar tudo fora de `[A-Za-z0-9._-]` por `_`, recusar `..` e nome vazio, limitar o comprimento, exigir a extensão do formato pedido. Reserva segura: `resultados.csv` ou `resultados.xlsx` conforme o formato **pedido** (nunca o do cabeçalho). Manter o sufixo `_parcial` é consequência de usar o nome da rota.
- **Clique duplo:** um só download por vez (`useRef` guardando o estado em andamento, não só `useState`); cliques durante o download são ignorados (cada requisição gasta 1 das 30 por minuto).
- **Saída da página:** `AbortController` abortado no `useEffect` de limpeza; resultado de um download abortado é descartado sem estado nem aviso.
- **`URL.revokeObjectURL`:** o link temporário é removido do DOM e a URL revogada depois de um pequeno atraso (valor a decidir pelo `@dev` e provado no WebKit do Playwright), nunca antes do clique ser despachado.
- **Safari/iOS com `blob` + `download`:** **não conferido** (nenhum aparelho nem Safari real nesta sessão). O grupo `cross-browser` roda WebKit só em páginas públicas (`web/tests/e2e-groups.json`). O comportamento no iOS (abrir visualizador em vez de salvar, especialmente `.xlsx`) fica como risco e pergunta ao dono.
- **Sem JavaScript:** recomendada A+ justamente por isso. Em A, a decisão seria aceitar a regressão.
- **Fora desta story, mas relacionado:** ler `X-Export-Truncated`/`X-Export-Skipped` para avisar "arquivo parcial" na ficha (a opção B da `LAB-FIX-005`). O arquivo já traz o aviso dentro e o sufixo `_parcial` (`route.ts:214-217`); ver D4.
- **Compatibilidade com a `REL-FIX-027`/B-65** (ainda **não** no `main`: só a linha B-65 do plano, `:125`): o componente não usa `catch (e)` para mostrar nada, não lê `.message`, não escreve `console.*` com motivo de erro, não renderiza `statusText` nem corpo. O `catch` só classifica como `network`.

## Critérios de Aceitação

Literais escritos à mão nos testes; dados sintéticos; sentinelas como `SENTINELA_INTERNA_export`.

- **AC1** `exportFailureKind`/mensagem: para cada status da tabela (400, 401, 403, 404, 429, 500, 503 e também 502, 504) e para os casos queda de conexão, tipo inesperado e status não listado (302, 418, 599), o texto devolvido é **igual** ao literal da tabela (comparação por igualdade, não regex).
- **AC2** Nenhum texto cru: com a resposta `{ok:false,error:'SENTINELA_INTERNA_export',code:'X'}` com `statusText:'SENTINELA_INTERNA_export'` em cada status da tabela, e com `fetcher` que lança `new Error('SENTINELA_INTERNA_export')`, o resultado e o HTML renderizado do componente não contêm a sentinela. O corpo de erro não é lido (o teste usa um corpo cujo `json()`/`text()` lançaria e passa).
- **AC3** `exportFilename`: com `filename*=UTF-8''...` e `filename="..."` juntos prevalece `filename*`; só `filename="resultados_Rex_2026-12-07_parcial.csv"` devolve o mesmo nome; cabeçalho ausente/vazio, sem extensão esperada, com `../`, `\`, `/`, caracteres de controle, aspas soltas, `%` malformado em `filename*`, nome só de pontos e nome com 300 caracteres devolvem o nome seguro esperado ou a reserva `resultados.csv`/`resultados.xlsx` conforme o formato pedido.
- **AC4** Caminho feliz da lógica: 200 com `Content-Type` do formato pedido devolve `blob` e o nome; 200 com `text/html` para `csv` devolve a mensagem de tipo inesperado; `csv` aceita `text/csv; charset=utf-8`; `xlsx` aceita o tipo OpenXML; o tipo do outro formato é recusado.
- **AC5** A rota fica com **diff vazio**, e os testes existentes de rota e de saída (`web/tests/unit/api-handlers-lab.test.ts`, `lab-export-output.test.ts`) passam sem edição.
- **AC6** Os `href` são idênticos aos de hoje: `exportDownloadUrl(petId,'csv') === '/api/lab/export?petId=<id>&format=csv'` (idem `xlsx`), e o HTML renderizado da ficha/componente contém exatamente esses dois `href` (render estático com `carregarTsx`/`renderizar`, `web/tests/unit/support/render/render.ts`).
- **AC7** Acessibilidade estática: o HTML inicial contém uma região `role="status"` com `aria-live="polite"` **vazia**; os links/botões têm os mesmos nomes acessíveis "Baixar CSV" e "Baixar Excel"; durante o estado ocupado (testado na função/estado puro) `aria-busy="true"` e `aria-disabled="true"` e cliques adicionais são ignorados.
- **AC8** Guardrail de fonte do componente novo (varrer `web/src/components/lab/ExportDownload*.tsx` e o módulo): sem `.message`, sem `statusText`, sem `console.*` com motivo, sem `instanceof Error ?`, sem leitura de `.json()`/`.text()` do corpo de erro; presença de `AbortController` e `revokeObjectURL`.
- **AC9** A ficha continua Server Component (sem `'use client'` em `page.tsx`); o componente novo tem `'use client'`; o módulo puro não tem diretiva nem `import`.
- **AC10** `npm run lint`, `npm run typecheck` e `npm test` verdes; `web/tests/coverage-floor.json` **inalterado** e piso mantido (módulo puro em `src/lib/**` com testes que o cobrem).
- **AC11 (prova em navegador, critério do plano)** Aviso em 404 e em 503 e download no caminho feliz, num navegador. Ver "Prova em navegador" abaixo.

## Prova em navegador (o que é possível; não inventado)

- O grupo `public` do E2E (`web/tests/e2e-groups.json`) roda sem sessão e **não alcança** `/lab/pacientes/<id>` (o proxy manda para o login). Não há página pública que monte o componente, e criar uma só para teste seria código de produção sem requisito. Logo, **não é possível** provar no CI atual sem sessão.
- Possível: teste Playwright no grupo `authenticated-local`/`authenticated-remote`, que já faz login com usuário sintético e abre a ficha (`web/tests/e2e/local-extraction-auth.spec.ts:60-120`, chega à tabela evolutiva e já faz `fetch` de `/api/lab/export` no caminho feliz, `:105-113`). Plano: `page.route('**/api/lab/export*', ...)` devolvendo 404 e 503 e conferir o texto fixo na região de status; caminho feliz com `page.waitForEvent('download')` conferindo `suggestedFilename()`. Esse spec só roda por `npm run test:e2e:local-extraction` (`web/scripts/e2e-upload-ia-cycle.mjs:284`); o CI de autenticado local está **dormente** (`.github/workflows/ci.yml:467-491`, exige `E2E_AUTH_LOCAL_ENABLED=true`, A-09 do plano) e nenhum dos dois comandos que o CI executa nele (`test:e2e:auth-rls:local`, `test:e2e:lab-crud:local`, `ci.yml:568,574`) roda esse spec. Não conferido se `lab-crud.spec.ts` deixa um laudo concluído que abra o bloco dos botões.
- Recomendação: o `@dev` escreve o teste Playwright (entra em grupo existente, sem arquivo fora de grupo: `web/tests/unit/e2e-groups.test.ts`), roda se houver stack local, e a prova **executada** fica como **condição não bloqueante com o dono na A-09** (ativação do E2E autenticado), ou conferência manual do dono na ficha (404: paciente sem laudo; 503: não reproduzível à mão sem derrubar o banco, por isso o 503 depende de `page.route`). A decisão de bloquear ou não o "Done" nisso é D5.

## Mutantes que `@dev` e `@qa` devem matar

1. Mostrar `error` do corpo ou `statusText` no aviso (sentinela AC2).
2. Usar `reason.message` no ramo de queda de conexão.
3. Trocar o texto de 404 pelo de 503 (ou qualquer par) sem teste reprovar (igualdade por status).
4. Tratar 429 ou 503 como sucesso (`response.ok` ignorado ou `status < 500`).
5. Aceitar 200 com `text/html` como arquivo.
6. Nome do arquivo: ignorar `filename*`; não higienizar `../`; devolver nome do cabeçalho com extensão errada; perder `_parcial`.
7. Reserva do nome usar o formato do cabeçalho em vez do pedido.
8. Mudar o `href` (`format` trocado entre csv e xlsx, `petId` omitido).
9. Permitir segundo download durante o primeiro (guarda removida).
10. Não abortar no desmonte; atualizar estado depois de desmontar.
11. Revogar a URL antes do clique ser despachado, ou nunca revogar.
12. Interceptar clique com Ctrl/Cmd/Shift ou botão do meio.
13. Remover a região `role="status"` do HTML inicial, ou montá-la só depois do erro.
14. Mover o foco para o aviso.
15. Trocar `aria-disabled` por `disabled` (perde o foco) sem teste notar.
16. Qualquer edição na rota.

## Tarefas (ordem TDD)

- [ ] 1. Testes vermelhos do módulo puro: AC1, AC3, AC4 (`web/tests/unit/lab-export-download.test.ts`).
- [ ] 2. `web/src/lib/lab/export-download.ts` até verde (sem import, sem diretiva).
- [ ] 3. Testes vermelhos de fluxo com `fetcher` falso: AC2 (sentinelas), clique duplo, aborto.
- [ ] 4. `runExportDownload` até verde.
- [ ] 5. Teste de render estático do componente e da fatia da ficha: AC6, AC7, AC9.
- [ ] 6. Componente `web/src/components/lab/ExportDownloadLinks.tsx` (`'use client'`, recebe só `petId`), trocando os dois `<a>` de `page.tsx:363-378`; manter classes visuais dos dois botões.
- [ ] 7. Guardrail de fonte AC8 (`web/tests/unit/guardrails/exportacao-download.test.ts`, sem importar `src/`, só `node:*` e `typescript`).
- [ ] 8. Teste Playwright da prova em navegador (AC11) no grupo autenticado existente.
- [ ] 9. `lint`, `typecheck`, `test`; confirmar diff vazio da rota; piso inalterado.
- [ ] 10. Atualizar File List e checkboxes.

## Riscos

- Safari/iOS: `blob` + `download` pode abrir visualizador ou não salvar `.xlsx` (não conferido).
- Texto fixo do 404 perde a contagem de laudos ilegíveis do texto da rota (D2); mitigado pelo aviso da ficha (`LaudoIlegivelAviso.tsx`, `page.tsx:303`), que só cobre os 50 laudos mais recentes.
- Antes da hidratação e sem JS, o erro ainda leva ao JSON cru (igual a hoje).
- Download feito por `fetch` consome a mesma cota de 30 por minuto; clique duplo ignorado reduz o consumo.
- Prova em navegador depende do E2E autenticado, hoje dormente.
- Arquivo grande em memória: limitado a cerca de 5000 linhas; tamanho em bytes não medido.

## Fora de escopo

- Mudança na rota `web/src/app/api/lab/export/route.ts` (diff vazio).
- **B-49** (corte em 200 laudos e filtro de período): `docs/plano-conclusao-2026-12.md:109`.
- **B-47** (rótulo de espécie): `:107`.
- Aviso de arquivo parcial na ficha a partir dos cabeçalhos `X-Export-*` (D4).
- Mudar autorização, limite de taxa ou formato dos arquivos.

## Não conferido

- Safari/iOS e qualquer navegador real; esta sessão não executou navegador.
- Tamanho real em bytes do maior arquivo possível.
- Qual das três definições de `lab_export` (30 por 60 s) está aplicada em produção.
- Se `lab-crud.spec.ts` deixa laudo concluído na ficha.
- Contraste exato das cores do aviso (usar o padrão de `LaudoIlegivelAviso.tsx`; testes `iter005-contraste-*` não foram lidos).
- Se a `REL-FIX-027` já alterou a lista de arquivos varridos pelo guardrail B-65 (não está no `main`).
- Nenhum comando de teste foi rodado nesta sessão (story só de leitura de código).

## Invariantes respeitados

Migrations não tocadas. Tenancy e autorização inalteradas (rota não muda; o cliente só chama a mesma URL). Service role e `NEXT_PUBLIC_*` não envolvidos. Cron não envolvido. Calculadoras não envolvidas. Sem PII em log, evento, aviso ou relatório: o aviso é texto fixo, o corpo de erro não é lido, o nome do arquivo (que contém o nome do paciente) vai só para o `download` e nunca para a tela, `console` ou evento.

## Segurança e LGPD

Nenhuma mudança de autorização. O nome do arquivo vem da rota, é higienizado de novo no cliente e usado só no atributo `download`. O conteúdo do `blob` não é logado nem guardado além do clique. O aviso não mostra id, nome nem path.

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1 — Textos do aviso.** Proposta: a tabela acima. Motivo: curtos, sem termo técnico, dizem o que fazer; revisão do dono (público veterinário).
- **D2 — 404.** Proposta: texto fixo único (cobre "pet não encontrado" e "sem resultado"), apontando para a ficha. Motivo: regra "nunca texto cru da rota". Alternativa: repassar o texto do 404 do servidor quando for string (como decidido para a B-65), preservando a contagem de laudos ilegíveis; custo: texto do servidor na tela e dependência do formato.
- **D3 — Desenho A+ (links melhorados) em vez de A (botões).** Motivo: funciona sem JavaScript e mantém os `href`.
- **D4 — Avisar "arquivo parcial" na ficha pelos cabeçalhos `X-Export-*`.** Proposta: **fora**; o arquivo já avisa por dentro e pelo sufixo `_parcial`. Abrir linha no plano se o dono quiser.
- **D5 — A prova em navegador bloqueia o Done?** Proposta: não; teste Playwright escrito e executado se houver stack local, e execução no CI como condição não bloqueante ligada à A-09. Motivo: o E2E autenticado está dormente por decisão do dono.
- **D6 — Texto de sucesso.** Proposta: "O arquivo foi preparado e o download começou." (não "salvo", pois o navegador não confirma). Alternativa: nenhum aviso no sucesso.
- **D7 — 502/504 tratados como 503.** Proposta: sim.

## Perguntas para o dono

1. Nos erros, os textos propostos na tabela estão bons para quem usa a ficha no dia a dia?
2. Quando não há resultado para baixar, basta dizer "confira os laudos na ficha", ou prefere ver a quantidade de laudos que o sistema não conseguiu ler (como a rota diz hoje)?
3. Alguém usa a ficha no iPhone/iPad? Se sim, vale testar o download do Excel num aparelho depois da entrega.

## File List prevista

- `web/src/lib/lab/export-download.ts` (novo)
- `web/src/components/lab/ExportDownloadLinks.tsx` (novo)
- `web/src/app/lab/pacientes/[petId]/page.tsx` (troca dos dois links pelo componente)
- `web/tests/unit/lab-export-download.test.ts` (novo)
- `web/tests/unit/guardrails/exportacao-download.test.ts` (novo)
- `web/tests/e2e/<spec autenticado existente ou novo no grupo>` (prova em navegador)
- `docs/stories/LAB-FIX-016.exportacao-da-ficha-do-paciente-baixa-por-fetch-com-aviso-na-propria-ficha.md` (checkboxes e File List)

## Divergências entre a linha B-41 do plano e o código

- A linha lista 400, 404, 429, 500 e 503, mas a rota também devolve **401, 403** (sessão e clínica) e **503 de autorização** (`route.ts:79`); entram na tabela.
- O 400 é inalcançável pela ficha.
- A linha não cita número de linha; a `REL-FIX-011` cita `page.tsx:371-383`, hoje `:364-377`.
- O `CLAUDE.md` cita `authorizeClinicAccess`; a rota usa `authorizeClinicalRoute`.
- A prova em navegador pedida pelo plano não é executável no CI atual (ver acima).

## Texto proposto para o plano

| B-78 | Exportação na ficha: `lab_export` está definida em três migrations (`20260824004343_distributed_rate_limit.sql:43`, `20261118120000_security_audit_total_hardening.sql:686`, `20261202120500_iter003_anonymous_rate_limit.sql:219`), todas 30 por 60 s; conferir qual está aplicada em produção antes de usar "um minuto" no aviso do 429 (achado da `LAB-FIX-016`) | `@data-engineer` `@qa` | B-41 | 0,1 d | Limite aplicado conferido e anotado; texto do 429 coerente |

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Rascunho (Draft) da story para o B-41, sobre `07fd286` | `@sm` (River) |
