# Story LAB-ING-002: Entrada de exame por foto na extração local gratuita (sem IA, sem custo por uso)

## Status

Done

**ID:** `LAB-ING-002` (confirmado pelo @po em 2026-12-01). O prefixo `LAB-ING` já nomeia a trilha de ingestão de exames (`LAB-ING-001`) e esta story amplia o que entra na extração local. `ITER-008.1` foi descartado: daria a entender que a Sprint 8 já foi detalhada, e o plano diz que ela só se detalha depois da Sprint 4 (`docs/plano-iteracao-2026-12.md`, linha 218). Atenção para não confundir: a `LAB-ING-001` especifica um bounded context **separado** (`exam_ingestion`, conectores, fila de revisão). Esta story **não** pertence a ele e trabalha dentro do pipeline atual de `laudos_pdf`.

**Executor:** @dev (uploader, validação, sanitização, pré-processamento, extrator de imagem, conversão para PDF, revisão e testes). Sem tasks de @data-engineer: a D1 = A não tem migration.
**Quality gate:** @qa (`*qa-gate`), diferente do executor. CodeRabbit roda só em WSL; se estiver indisponível, o @qa registra revisão manual em QA Results (padrão da `ITER-002.1`).
**Push/PR:** @devops, depois do gate.
**Fonte:** pedido direto do dono em 2026-12-01 ("encontrar outra maneira de extrair os dados dos exames do PDF e de fotos de exames que não gaste tokens"), com aprovação do passo "aceitar foto, com pré-processamento simples no navegador antes do OCR"; `docs/plano-iteracao-2026-12.md` (Sprint 8, candidato vindo do legado: "foto do laudo pela câmera", linha 227); `docs/architecture/ADR-003-exam-ingestion-evidence-preservation.md`; `docs/STATUS.md` (§3, P0-1); decisão do dono sobre a D1 (2026-12-01).

## Story

**Como** veterinário que recebe o exame do laboratório como foto (impresso, ou tela de outro aparelho) e não como PDF,
**quero** tirar a foto pelo celular ou escolher uma imagem do dispositivo e passar pela mesma extração gratuita do PDF, conferindo cada número ao lado da imagem antes de salvar,
**para que** o resultado entre na evolução do paciente sem digitação do zero, sem IA paga e sem enviar a imagem a terceiros.

## Contexto

**Antecipação de candidato.** O plano vigente lista "foto do laudo pela câmera" como candidato da Sprint 8 (`docs/plano-iteracao-2026-12.md`, linha 227) e diz que a Sprint 8 só se detalha depois da Sprint 4 (linha 218). Esta story antecipa o candidato por **decisão do dono** (2026-12-01). Ela não reordena as Sprints 1 a 5.

**Fatos verificados no código em 2026-12-01** (arquivo:linha; `HEAD` `535b5af` na redação do @sm, reconferidos pelo @po sobre `c62474b`):

### 1. Como o OCR do PDF escaneado funciona hoje e o que serve para imagem

- `web/src/lib/lab/local-extraction/pdf-extractor.client.ts` (`'use client'`, `:1`). A função `extractLocalDraftFromPdf` (`:58`) valida `file.type` e tamanho (10 MB, `:6`, `:62-63`), exige a assinatura `%PDF-` (`:68-76`), lê o texto digital com `pdfjs-dist` (`:78-111`) e só cai no OCR se o texto digital for curto ou sem itens (`:111-115`, mínimo de 40 caracteres, `:10`).
- OCR: importa `tesseract.js` (7.0.0, `web/package.json:62`), cria o worker com idioma `por` e `OEM.LSTM_ONLY` e assets **same-origin** (`workerPath: '/vendor/tesseract/worker.min.js'`, `corePath`, `langPath`, `:121-135`), define `PSM.AUTO` e `preserve_interword_spaces` (`:145-148`). Para cada página: renderiza em `canvas` com escala entre 1 e 2, limitada a `MAX_CANVAS_PIXELS = 2_500_000` (`:9`, `:157-166`), chama `worker.recognize(canvas)` (`:167`) e junta `recognition.data.text` (`:168`). Chama `parseLocalLabText(ocrPages, 'ocr')` (`:175`). O cancelamento é por `AbortSignal` com `worker.terminate()` (`:137-142`).
- **O que se reaproveita para uma imagem:** o worker e a configuração do Tesseract (`:121-148`), o cancelamento, o progresso (`LocalPdfExtractionProgress`), o parser (`text-parser.ts`, `parseLocalLabText`) e todo o fluxo de revisão. `worker.recognize` aceita `canvas`, `File` e `Blob` (`node_modules/tesseract.js/src/index.d.ts:149-150`). **O que é novo:** a entrada (hoje `file.type !== 'application/pdf'` é recusado, `:62`), a validação por assinatura de JPEG/PNG, a sanitização de metadados, o pré-processamento, a conversão para PDF e a exibição da imagem ao lado dos valores.
- Os assets `public/vendor/tesseract/*` são copiados de `node_modules` por `web/scripts/prepare-ocr-assets.mjs:5-11`. Não há dependência de CDN; o teste `tests/unit/local-extraction.test.ts:140-168` já proíbe `openai|gemini|cdn.jsdelivr|unpkg` no extrator e exige `worker-src 'self' blob:` em `vercel.json`. O E2E público `tests/e2e/local-ocr-assets.spec.ts` roda no CI (`.github/workflows/node.js.yml:51`).
- O `item.page` de itens vindos de leitura automática é `>= 1`; `page === 0` significa lançamento manual (`reviewed-result.ts:203`). Uma foto é a página 1.
- A confiança por item hoje é decidida em `text-parser.ts:108-112`: qualquer `flag` vira `low`; `pdf-text` com unidade vira `high`; todo o resto, inclusive `ocr`, vira `medium` (rótulo "Conferir", `web/src/components/lab/ReviewFields.tsx:14-18`). Logo, OCR já nunca aparece como "Boa leitura".

### 2. Armazenamento da evidência (decidido: D1 = A)

O fluxo atual **exige que o original seja um PDF em um path fixo**, em várias camadas: uploader (`LaudoUploader.tsx:148`, `:157-167`, `:316`, `:466`), reserva (`private.reserve_laudo_upload`, `20260718120000_…sql:205-224`, grava `clinics/{clinic}/laudos/{laudo}/original.pdf`; o navegador não escolhe o path), bucket `laudos` privado com `allowed_mime_types = ARRAY['application/pdf']` e 10 MB (`20261118120000_…sql:135-140`), policy de `storage.objects` que exige `^clinics/<uuid>/laudos/<uuid>/original\.pdf$` e linha pendente do ator, sem policy de UPDATE (`20261118120000_…sql:177-214`; `20260718120000_…sql:424-450`), CHECK `chk_laudos_pdf_canonical_storage_path` (`20261118120000_…sql:149-175`), `claim_laudo_ia` (`20261201120500_…sql:357-365`) e `save_local_laudo_result` (`20261201120300_…sql:321-328`) com `path_mismatch`, e a rota `results-local` (`route.ts:111-121` e `:140-150`, que confere o objeto antes de salvar).

**Decisão do dono (D1 = A):** a foto sanitizada é convertida em PDF no navegador e enviada como `original.pdf` pelo fluxo existente. **Nenhuma** dessas camadas muda; não há migration, pgTAP novo nem runbook de banco. A dependência `jspdf` já existe (`web/package.json:49`, versão instalada 4.2.1, usada hoje em `web/src/lib/lab-free/pdf-export.ts`).

**Fato que muda o desenho da sanitização (verificado pelo @po):** o `jsPDF` 4.2.1 embute o JPEG **byte a byte** (`node_modules/jspdf/dist/jspdf.es.js`, `processJPEG`: lê as dimensões e grava os bytes recebidos com filtro `DCTDecode`, sem reprocessar). Portanto, se o JPEG da câmera for entregue ao `addImage` como está, **o EXIF e o GPS vão parar dentro do PDF**. A imagem tem de ser sanitizada **antes** de chegar ao `jsPDF` (AC3).

**Premissa aceita pelo dono (EXIF):** com os metadados removidos, o que se guarda é uma **cópia sanitizada** da foto (reempacotada em PDF), não os bytes exatos do aparelho. Isso relativiza a leitura literal do ADR-003 (§7, inv. 10, "originais não são alterados"); a proveniência de que o PDF veio de foto fica registrada no resultado salvo (D4).

### 3. Relação com a análise por IA

`parse-laudo` só aceita PDF (`supabase/functions/parse-laudo/index.ts:146`, `:445`, `:516`). Com a D1 = A, o objeto guardado **é** um PDF válido, então o claim (`claim_laudo_ia`) e a Edge aceitariam a análise de um laudo vindo de foto; o servidor não distingue foto de PDF (não há coluna nem path diferente). O pedido do dono é "sem IA". A tela hoje oferece "Analisar com IA" quando há `laudoId` e ainda não há resultado (`LaudoUploader.tsx:608-640`). Decisão: D2.

### 4. CSP e permissões

- CSP (`web/src/lib/security-headers.ts:2`): `img-src 'self' data: blob: https://*.supabase.co https://supabase.com`, `worker-src 'self' blob:`, `connect-src 'self' https://*.supabase.co …`. Pré-visualizar a foto com `URL.createObjectURL` (`blob:`) é permitido por `img-src`; o OCR carrega só de `'self'`. A story não usa `<video>`.
- `Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()` em `web/src/lib/security-headers.ts:12-13` e `web/vercel.json:31-32`.
- **Não confirmado neste ambiente (sem navegador móvel):** que `<input type="file" accept="image/*" capture="environment">` abre a câmera nativa com `camera=()`. A expectativa é que a política restrinja a Web API (`getUserMedia`), não o seletor de arquivo que delega ao sistema operacional. Fica como verificação manual em aparelho (V1). A story **não altera** a política.

### 5. Registro da origem "foto" (D4, verificado pelo @po)

- O corpo de `results-local` passa por `parseReviewedLocalExtractionPayload` (`reviewed-result.ts:111-131`), que só aceita as chaves `items`, `laboratory`, `collectionDate`, `resultDate` e `source` (`:114`) e só aceita `source` igual a `'pdf-text'` ou `'ocr'` (`parseSource`, `:33-38`).
- `buildReviewedLocalResult` grava `extracao_local = { schema_version: 2, parser_version, source, reviewed: true, items }` (`:188-226`); cada item recebe `observation.evidence.source` (`:203`).
- O tipo de `source` está repetido em três uniões literais: `types.ts:9` (`LocalExtractionSource`), `canonical-observation.ts:72` e `transform-laudo-data.ts:91`. A tela de revisão decide o rótulo com ternário binário: `draft.source === 'ocr' ? 'OCR local' : 'texto do PDF'` (`LocalExtractionReview.tsx:228`), ou seja, um valor novo apareceria como "texto do PDF".
- **SQL:** `private.save_local_laudo_result` existe só em `20261201120300_…sql:212-360` (a `…120500_…` **não** a redefine; ela redefine `claim_laudo_ia`, `validate_reviewed_laudo_result`, `confirm_laudo_ia_review` e outras). A função valida apenas que `p_result` é um objeto JSON (`:250-252`) e tem no máximo 262.144 bytes (`:254-256`); **não inspeciona** `extracao_local`, `source` nem chaves internas. `private.validate_reviewed_laudo_result` (`…120500_…sql:769`), que tem lista de chaves permitidas, é chamada só por `confirm_laudo_ia_review` (`:945`, caminho da IA), não pelo caminho local. Nenhuma migration, teste pgTAP ou Edge Function contém `'pdf-text'`/`'ocr'`. Logo, **nenhuma das alternativas da D4 é recusada pelo banco** nem exige migration.

### 6. Testes existentes onde entram os novos

- Unitários: `web/tests/unit/local-extraction.test.ts` (no script `test` de `web/package.json:17`), com testes de parser, do payload revisado (`:110-136`), do "fluxo sem provedor" (`:140-168`) e da proibição de origem `manual` no fluxo de PDF (`:281`). Os testes novos de lógica pura entram em arquivo novo `web/tests/unit/photo-intake.test.ts`, registrado no script `test`.
- E2E público (sem login): `web/tests/e2e/local-ocr-assets.spec.ts` desenha texto sintético em `canvas` e roda o Tesseract real com os assets same-origin; é o precedente para imagens sintéticas. `npm run test:e2e:local-extraction` exige Supabase local autenticado (não executável neste ambiente).

### 7. Dependência P0-1

`docs/STATUS.md` §3 (linha 60): P0-1 "Faixa de referência com 'até' vira valor do paciente (`text-parser.ts:127`)", atribuída à Sprint 1, **sem story**. Uma foto aumenta a chance de a faixa de referência ser lida junto com o valor. Ver D5 (condição de liberação).

## Restrições explícitas

- **Sem migration.** A D1 = A não altera banco, bucket, policy, RPC, Edge Function nem `supabase/migration-integrity.json`. **Se, durante a implementação, aparecer necessidade de migration, o @dev para e devolve ao @po** (não cria migration, não chama @data-engineer por conta própria).
- **Nada em produção.** Nenhum agente recebe credenciais de produção. Liberação só pelo @devops, com confirmação explícita do dono e depois das condições de liberação (seção própria).
- **Sem IA, sem OCR em servidor, sem terceiros.** A imagem só sai do aparelho dentro do `original.pdf` enviado ao Storage do Supabase, depois de o usuário pedir o envio. Nenhuma biblioteca, fonte ou asset carregado de CDN externo; nenhuma dependência nova sem justificativa no Dev Agent Record.
- **Nenhum analito novo, nenhuma alteração** em faixas de referência, unidades canônicas, `parameter-catalog.ts` ou na lógica de `text-parser.ts` (P0-1 é da Sprint 1).
- **Tenancy por clínica** (invariante 2) e **service role só depois de autorizar** (invariante 3): o path de Storage continua gerado no servidor; o navegador nunca o escolhe.
- **Sem PII** em logs, eventos e relatórios (invariante 7): nada de nome de arquivo, bytes, texto de OCR, EXIF ou coordenadas.
- **Permissions-Policy e CSP inalteradas.**
- **Sem promessa de acurácia** em código, interface, testes ou docs: não existe medição da taxa de acerto do leitor local (`docs/STATUS.md`).
- `web/AGENTS.md`: o Next.js 16 difere do que se conhece; consultar `web/node_modules/next/dist/docs/` antes de escrever código de rota/página.
- `git push`/PR só com o @devops; gate final com o @qa.

## Dependências

- D1 a D5 decididas (seção "Decisões"); nenhuma bloqueia o desenvolvimento.
- Sem dependência de Sprint 1 para **desenvolver**. A correção da P0-1 é **condição de liberação** em produção (D5), não do `Done`.
- Sem relação de ordem com as migrations da `ITER-002`/`ITER-002.1` (ainda não aplicadas em produção): esta story não toca banco.
- Sem `accumulated-context.md` no repositório; a coerência foi conferida lendo `ITER-002.1`, `LAB-ING-001` e `LAB-EVO-001`.

## Critérios de aceitação

Cada critério indica a origem: **[Dono]** pedido de 2026-12-01 ou decisão D1; **[Plano]** candidato da Sprint 8; **[ADR-003]**; **[INV n]** invariante n de `.claude/CLAUDE.md`; **[Código]** restrição verificada (arquivo:linha no Contexto). Itens que dependem de celular real **não** estão nos ACs: ficam em "Verificação manual em aparelho".

### Entrada e validação

1. **Entrada por imagem e por câmera, acessível, sem alterar a do PDF.** Dado o uploader do `/lab`, quando o usuário escolhe "imagem do dispositivo" ou "tirar foto", então abre um `<input type="file">` com `accept` de JPEG/PNG (o de câmera com `capture="environment"`, sem `getUserMedia`). O controle de PDF (`accept="application/pdf"`, `LaudoUploader.tsx:466`) continua idêntico. Os controles novos têm rótulo visível, operam por teclado com foco visível, alvo `min-h-11` e mensagens de erro associadas (`role="alert"` ou `aria-describedby`). Teste: E2E ou teste de componente confere os atributos e o rótulo acessível. [Dono]; [Plano]; [Código: `LaudoUploader.tsx:449-466`]
2. **Tipo decidido pela assinatura; tamanho e dimensões limitados antes de decodificar.** Função pura aceita só JPEG (`FF D8 FF`) e PNG (`89 50 4E 47 0D 0A 1A 0A`) pelos primeiros bytes, independentemente de extensão e de `type`. HEIC/HEIF (caixa `ftyp` com marca `heic`, `heix`, `hevc`, `mif1` etc.), GIF, WebP, SVG, PDF no controle de imagem, arquivo vazio e assinatura trocada são recusados com mensagem própria; para HEIC, a mensagem orienta a exportar em JPEG ou mudar a câmera do iPhone para "Mais compatível" (D3). Tamanho máximo de 10 MB (`LaudoUploader.tsx:152`, bucket `10485760`). Largura e altura são lidas do cabeçalho (JPEG SOF, PNG IHDR) e recusadas fora de mínimo/máximo em constantes nomeadas; cabeçalho truncado ou corrompido é recusado sem travar a tela. Teste em `photo-intake.test.ts` executa cada caso com bytes sintéticos. [ADR-003 §9]; [Dono]
3. **Metadados removidos antes de qualquer uso e comprovadamente ausentes no PDF.** A imagem é decodificada pelo navegador com a orientação EXIF aplicada nos pixels e reencodada (canvas → JPEG) **antes** de ser exibida, entregue ao OCR, embutida no PDF ou enviada. Como o `jsPDF` 4.2.1 embute o JPEG byte a byte (Contexto §2), há duas travas: (a) função pura que remove do JPEG os segmentos APP1 a APP13, APP15 e COM (EXIF, XMP, IPTC, comentários); (b) função pura que, sobre os bytes **finais** do PDF, procura marcadores de metadado de imagem (`Exif\0\0`, `http://ns.adobe.com/xap`, `<x:xmpmeta`, `Photoshop 3.0`) e, se achar, **aborta o envio** com código de erro fixo. As propriedades do PDF (título, assunto, autor, palavras-chave) não contêm o nome do arquivo. Teste em `node:test`: um JPEG sintético com EXIF contendo GPS fictício passa pela trava (a), é embutido com o `jsPDF` real (build `node`) e os bytes do PDF resultante passam na trava (b) sem nenhum marcador; o mesmo JPEG **sem** a trava (a) é detectado pela trava (b) (prova de que o teste enxerga o vazamento). [Dono]; [LGPD]; [Código: `jspdf.es.js`, `processJPEG`]
4. **A imagem não vai a terceiros.** Nenhuma requisição leva a imagem, o texto do OCR ou o resultado a outro host além do Storage do Supabase, no mesmo envio manual que o PDF usa; assets do OCR e do pré-processamento são same-origin; a CSP (`security-headers.ts:2`) não é afrouxada. O teste "fluxo sem provedor" (`local-extraction.test.ts:140`) passa a cobrir os arquivos novos e proíbe `openai|gemini|cdn.jsdelivr|unpkg`. [Dono]; [Código]

### Pré-processamento e OCR

5. **Pré-processamento simples, em funções puras, só para o OCR e com saída segura.** Escala de cinza, ajuste de contraste e correção de inclinação operam sobre um buffer de pixels (testáveis em `node:test`, sem `canvas`) e produzem uma cópia derivada usada **apenas** como entrada do OCR: ela não é exibida como original, não vai para o PDF e não é enviada. Se a inclinação não puder ser estimada com segurança ou exceder o intervalo documentado em constante, a imagem não é rotacionada e o fluxo segue sem erro. Testes com buffers sintéticos provam: tons de cinza corretos, contraste monotônico sem saturar tudo, inclinação sintética conhecida estimada dentro da tolerância documentada, imagem uniforme não gira. [Dono]; [ADR-003 §7 inv. 10: derivado não substitui a evidência]
6. **Mesmo OCR, mesmo parser e limite de memória.** Uma função de extração a partir de imagem devolve o **mesmo** `LocalExtractionDraft` (`types.ts:36-44`) com `source: 'ocr'`, `pageCount = 1` e `item.page = 1`, reutilizando worker `por`, `LSTM_ONLY`, assets same-origin, `AbortSignal` (cancelar encerra o worker) e progresso do extrator de PDF; o trecho comum é extraído de `pdf-extractor.client.ts` em vez de duplicado. A imagem entregue ao OCR respeita um teto de pixels em constante nomeada (referência: `MAX_CANVAS_PIXELS = 2_500_000`, `pdf-extractor.client.ts:9`), reduzindo a escala quando necessário, e `canvas`/blobs são liberados depois do uso. Falha de decodificação ou de memória vira mensagem ao usuário, não tela travada. Teste: função pura de cálculo de escala pelo teto; E2E público (Chromium) roda a extração de imagem sintética com os assets same-origin, no padrão de `local-ocr-assets.spec.ts`. [Dono]; [Código: `pdf-extractor.client.ts:121-175`]

### Revisão humana

7. **Mesma revisão obrigatória do PDF; nada é gravado sem confirmação.** Os valores da foto passam por `LocalExtractionReview` com o mesmo gate: caixa de conferência explícita e botão de salvar desabilitado sem ela (`LocalExtractionReview.tsx:272-291`); alterar um valor desmarca a confirmação (`:55`); a gravação continua por `results-local` → `save_local_laudo_result`. Para laudo de foto, o texto da confirmação fala em comparar com **a foto** (hoje diz "comparando com o PDF original", `:274`). Teste: a lógica que habilita o salvar é executada com e sem confirmação. [Dono]; [ADR-003 §11]
8. **Origem "foto" visível na tela e registrada no resultado salvo (D4).** O cabeçalho da revisão mostra "Leitura de foto (OCR local)" e um aviso fixo de que a leitura de foto pode trocar dígitos ou perder vírgulas e deve ser conferida número a número. No envio, o cliente manda `inputKind: 'photo'`; `parseReviewedLocalExtractionPayload` passa a aceitar essa chave **opcional**, só com o valor `'photo'` e só quando `source === 'ocr'` (qualquer outra combinação é `ApiValidationError`); `buildReviewedLocalResult` grava `extracao_local.input_kind = 'photo'`; sem a chave, nada muda no resultado (PDF e manual idênticos ao atual). O tipo `ResultadoIA['extracao_local']` ganha `input_kind?: 'photo'`; `schema_version` continua `2`; as uniões de `source` não mudam. Testes: payload de foto gera `input_kind: 'photo'` e `source: 'ocr'`; `inputKind` com `pdf-text`, com `manual`, com valor diferente ou com tipo errado é recusado; payload de PDF sem a chave produz resultado sem `input_kind`. [Dono: recomendação aceita junto com a D1]; [ADR-003 §1: proveniência]; [Código: Contexto §5]
9. **A imagem sanitizada aparece ao lado dos valores.** Durante a revisão, a imagem sanitizada (cópia local, `blob:`) fica visível junto aos valores, com texto alternativo e forma de ampliar; a URL é revogada ao trocar de arquivo e ao desmontar (como `LaudoUploader.tsx:203-207`). Em viewport estreita (390 px), a imagem não cobre os campos. Teste: E2E com viewport móvel ou teste de componente confere `alt`, presença dos campos e revogação. [Dono]; [Código: CSP permite `blob:` em `img-src`]
10. **Baixa confiança sinalizada, com plano B explícito e limite de tempo.** Primeiro passo do @dev (no máximo meio dia): verificar, com imagem sintética, se `recognize` com saída `blocks` traz palavras com `confidence` numérica (`tesseract.js` 7.0.0, `index.d.ts:77`, `:203-210`; por padrão só vem `text`, `createWorker.js:168-170`). **Plano A** (se confirmar): o item cujas palavras do valor ficam abaixo de um limiar em constante nomeada recebe confiança `low` ("Revisão necessária", `ReviewFields.tsx:14-18`); teste executa a função pura que mapeia confiança das palavras para o nível do item. **Plano B** (se não confirmar ou estourar o tempo): todos os itens de foto ficam em `medium` ("Conferir"), o aviso fixo do AC8 continua, e a limitação é registrada no Dev Agent Record com a evidência da verificação. Em ambos os planos, a confiança de item de foto **nunca** passa de `medium` (teste) e o limiar não é apresentado como calibrado. [Dono: "avaliar sinalizar baixa confiança"]; [Código: `text-parser.ts:108-112`]

### Evidência, autorização e IA

11. **Evidência guardada como `original.pdf` pelo fluxo existente, sem migration.** O PDF gerado no navegador contém a imagem sanitizada (uma página, dimensões proporcionais à imagem), tem `type` `application/pdf`, começa com `%PDF-` e tem no máximo 10 MB (se passar, recusar antes do envio com mensagem); é enviado pelo mesmo caminho do PDF: reserva no servidor (`/api/laudos/reserve`), path gerado pela RPC, `upsert: false`, sem policy de UPDATE, bucket conferindo MIME e tamanho, `results-local` conferindo o objeto antes de salvar (`route.ts:140-150`). Nada remove o objeto. `git diff` não toca `supabase/`, `supabase/migration-integrity.json`, rotas de reserva/abandono/claim nem `parse-laudo`. Teste: função de montagem do PDF executada em `node:test` com JPEG sintético devolve bytes com assinatura `%PDF-` e uma página. [Dono: D1 = A]; [ADR-003 §1, §4]; [INV 2, INV 3]; [Código: Contexto §2]
12. **Análise por IA indisponível para laudo vindo de foto (D2).** No fluxo de foto, a tela não mostra "Analisar com IA" e explica que a leitura de foto é gratuita e feita no aparelho; o código do fluxo de foto não chama a invocação da análise (`/api/laudos/…/claim` ou `parse-laudo`). Fica registrado na própria story e no Dev Agent Record que isso é **UX**, não controle de acesso: o servidor não distingue o PDF de foto e um membro autorizado que chamasse a API diretamente consumiria a cota da própria clínica, como com qualquer PDF. Teste: teste de componente/fonte prova que o ramo de foto não renderiza o botão nem referencia a invocação. [Dono: "sem IA"]; [Código: `LaudoUploader.tsx:608-640`]
13. **Permissões do navegador e CSP inalteradas.** `Permissions-Policy` (`camera=()`) e a CSP não mudam nesta story (`git diff` sem alteração em `security-headers.ts` e `vercel.json`). Se a câmera não abrir pelo `capture` (V1), a escolha de imagem continua funcionando (o usuário fotografa pelo app de câmera e seleciona) e o @dev devolve o ponto ao @po em vez de afrouxar a política. [Código: `security-headers.ts:12-13`; `vercel.json:31-32`]

### Qualidade, privacidade e gates

14. **Testes com imagens sintéticas e nenhuma promessa de acurácia.** Os testes usam só imagens geradas por script ou `canvas`, com nomes e valores fictícios (texto nítido, inclinado, baixo contraste, JPEG com EXIF/GPS fictício, arquivo corrompido, assinatura trocada, dimensões acima do limite) e afirmam **comportamento** (validação, sanitização, limites, chegada à revisão, nada gravado sem confirmação), nunca taxa de acerto. Nenhum texto de interface, documentação ou teste afirma que a leitura de foto é precisa ou confiável. [Dono]; [INV 7]; [`docs/STATUS.md`]
15. **Sem PII em logs, eventos e erros.** Nenhum log, evento, telemetria ou mensagem de erro contém nome do arquivo, bytes, texto do OCR, metadados ou coordenadas; erros usam códigos fixos. Teste executa os caminhos de erro (assinatura inválida, arquivo corrompido, metadado encontrado no PDF, cancelamento) com um nome de arquivo sentinela e prova que nem a mensagem nem o que é logado o contêm. [INV 7]
16. **Gates verdes e nenhuma regressão.** `npm run lint`, `npm run typecheck`, `npm test` (com `photo-intake.test.ts` no script `test` de `web/package.json`), `npm run build` e `npm run check:migrations` (manifesto **inalterado**) passam; os E2E públicos novos passam localmente em Chromium; os testes existentes de extração local passam sem mudança de expectativa, inclusive a proibição de `manual` no fluxo automático (`local-extraction.test.ts:281`). O tamanho do bundle da rota do `/lab` antes e depois é registrado no Dev Agent Record (o `jspdf` passa a ser carregado nessa rota; usar `import()` dinâmico, como o OCR). [Constituição art. V]; [Código]

## Verificação manual em aparelho (fora dos gates automáticos)

Não pode ser feita neste ambiente (sem celular). Responsável: o @dev, se tiver aparelho, ou o dono, num ambiente que **não** seja produção (local ou homologação), com laudo fictício ou documento sem dados de paciente. Resultado registrado no Dev Agent Record (aparelho, sistema, navegador, resultado), sem foto anexada.

- **V1. Câmera com `capture` e `camera=()`:** em Chrome Android e Safari iOS, o controle "tirar foto" abre a câmera nativa. Se não abrir: AC13 (sem mudar a política; devolver ao @po).
- **V2. HEIC no iPhone:** com a câmera em "Alta eficiência", verificar se o seletor/câmera do Safari entrega JPEG (conversão automática) ou HEIC. Se entregar HEIC, a recusa orientada do AC2 deve aparecer; a decisão de suportar HEIC fica para story própria (D3).
- **V3. Memória e tempo:** foto de 12 MP ou mais em iPhone e em Android modesto: a tela não trava, a redução do AC6 acontece, o OCR termina ou mostra erro tratável, e a orientação da foto aparece correta no PDF gerado.

## Definição de pronto

- AC1 a AC16 atendidos e evidenciados no Dev Agent Record (saída dos gates, nomes dos testes, resultado da verificação do AC10 com plano A ou B, tamanho do bundle).
- Nenhuma migration, nenhuma alteração em `supabase/`, em `Permissions-Policy`/CSP, em faixas de referência, unidades canônicas ou analitos (revisão do `git diff` pelo @qa).
- `@qa *qa-gate` com veredito PASS, CONCERNS ou WAIVED; só então o @qa move o Status para `Done`.
- **Verificação em aparelho (V1 a V3):** se registrada, entra como evidência do gate. **Se ninguém tiver testado em aparelho até o gate, a story pode ir a `Done` apenas com veredito CONCERNS** (nunca PASS), com a pendência listada em QA Results; a verificação passa a ser condição de liberação (L2).
- **Liberação em produção não faz parte do Done.**

## Condições de liberação em produção (fora do Done)

- **L1 (D5):** o defeito P0-1 (`text-parser.ts`, faixa com "até" vira valor do paciente) corrigido e em produção, pela story da Sprint 1. Até lá, o código desta story pode ser integrado ao repositório, mas **não** é liberado em produção.
- **L2:** V1 a V3 registradas no Dev Agent Record ou em QA Results.
- **L3:** confirmação explícita do dono e deploy pelo @devops, pelo procedimento de release vigente em `docs/runbooks/` (invariante 6). Não há runbook de banco porque não há migration.

## Fora de escopo

- **Medição da taxa de acerto** do leitor local com laudos reais: story própria; depende de o dono fornecer laudos anonimizados.
- **HEIC/HEIF** (D3), WebP, GIF, vários arquivos por laudo, várias páginas em fotos, colagem de duas fotos.
- **IA sobre foto**, OCR em servidor, serviços de OCR de terceiros, segmentação automática da página, recorte inteligente de tabela, correção de perspectiva (só inclinação, aprovada pelo dono).
- Qualquer alteração em `parameter-catalog.ts`, faixas de referência, unidades canônicas, novos analitos e a correção da P0-1 (Sprint 1).
- Guardar a foto como imagem nativa, distinguir foto de PDF no banco, bloquear a IA no servidor para laudo de foto (todos exigiriam migration; D1/D2).
- Mudança de `Permissions-Policy`, CSP ou de qualquer header.
- Câmera ao vivo com `getUserMedia` e visor próprio.
- Migrar para o bounded context `exam_ingestion` da `LAB-ING-001`; conectores; fila de revisão administrativa.
- Política de retenção e purge dos originais (DPO/ADR-003 §13).
- Exames de imagem diagnóstica (ultrassom, radiografia): esta story é de **laudo laboratorial** fotografado.
- Inclusão dos E2E novos no workflow de CI (`.github/workflows/node.js.yml`) é do @devops, depois do gate.

## Decisões

| # | Decisão | Quem decidiu | Resultado | Alternativas descartadas |
|---|---|---|---|---|
| D1 | Como guardar a evidência da foto | Dono, 2026-12-01 | **A.** Converter a foto sanitizada em PDF no navegador e enviar como `original.pdf`, **sem migration**. Premissa de EXIF aceita pelo dono: o que se guarda é cópia sanitizada, não os bytes do aparelho. Se aparecer necessidade de migration, o @dev para e devolve | **B.** Guardar a imagem como imagem: exigia migrations de bucket, policy, CHECK de path, reserva, claim e save, pgTAP e runbook, e mexia na cadeia do claim da `ITER-002` ainda não aplicada em produção (L, 6 a 8 dias). **C.** Não guardar a foto: inadmissível pelo ADR-003 §4 e exigiria migration de `save_local_laudo_result` |
| D2 | IA para laudo vindo de foto | @po, 2026-12-01 (proposta do @sm aceita) | **Indisponível, só na interface** (AC12). É UX, não controle: o servidor não distingue o PDF de foto. Não há bloqueio no servidor porque exigiria marcar a origem no banco (migration), e o risco residual é limitado: só um membro autorizado da clínica, chamando a API de propósito, gastaria a cota da própria clínica, como faria com qualquer PDF | Disponível para foto (custo e qualidade de PDF só-imagem não medidos, contra o pedido "sem IA"); bloqueio no servidor (exige migration) |
| D3 | HEIC/HEIF | @po, 2026-12-01 (proposta do @sm aceita) | **Fora de escopo, com recusa orientada pela assinatura** (AC2). Não há decodificador HEIC nas dependências e adicioná-lo seria dependência nova (WASM) com revisão de segurança. **Não confirmado** se o Safari do iPhone converte HEIC em JPEG no seletor: verificação manual V2 e risco registrado | Decodificador HEIC same-origin (story seguinte, se V2 mostrar que é necessário) |
| D4 | Registro da origem "foto" no resultado salvo | @po, 2026-12-01 (recomendação do orquestrador ouvida pelo dono) | **Manter `source: 'ocr'` e acrescentar o marcador opcional `extracao_local.input_kind = 'photo'`** (corpo: `inputKind: 'photo'`, aceito só com `source === 'ocr'`), AC8. Motivos: `source` descreve o **método** de leitura (a foto é lida por OCR); as três uniões de `source` (`types.ts:9`, `canonical-observation.ts:72`, `transform-laudo-data.ts:91`) e o rótulo binário da revisão (`LocalExtractionReview.tsx:228`) ficam intactos; campo opcional e aditivo não exige `schema_version` novo; resultados antigos continuam válidos (ausência = PDF ou legado). O SQL não valida o conteúdo de `p_result` além de objeto e tamanho (`20261201120300_…sql:250-256`; a `…120500_…` não redefine a função), então **não exige migration**. O marcador é declarado pelo cliente: serve de proveniência, **não** de autorização | Valor novo `source: 'ocr-photo'`: também não seria recusado pelo banco, mas mudaria três uniões literais e `parseSource`, faria a revisão exibir "texto do PDF" (ternário em `:228`) se algum ramo fosse esquecido, e misturaria método com meio de captura |
| D5 | A P0-1 bloqueia esta story? | Dono, em conversa; registrado pelo @po em 2026-12-01 | **Desenvolve em paralelo; não é liberada em produção antes da correção da P0-1.** Condição de liberação L1, fora do Done | Bloquear o desenvolvimento; liberar sem a correção confiando só na revisão humana |
| D6 | `camera=()` com `capture` | @dev verifica (V1) | Se funcionar, nada muda. Se não, a escolha de imagem continua e o ponto volta ao @po; qualquer mudança de política vira story própria com revisão de segurança | — |

## Tasks / Subtasks

### @dev
- [x] Verificar `blocks`/`confidence` por palavra com imagem sintética, no máximo meio dia, e escolher plano A ou B (AC10); registrar no Dev Agent Record
- [x] Validação por assinatura, tamanho e dimensões em funções puras + testes (AC2)
- [x] Decodificação com orientação, reencode, trava (a) de segmentos e trava (b) nos bytes finais do PDF + teste com `jsPDF` real e JPEG sintético com EXIF/GPS fictício (AC3)
- [x] Pré-processamento (cinza, contraste, inclinação) em funções puras + testes (AC5)
- [x] Extrator de imagem reutilizando worker, progresso, cancelamento e parser; extrair o trecho comum de `pdf-extractor.client.ts`; teto de pixels (AC6)
- [x] Controles de entrada no uploader (imagem e câmera), acessíveis (AC1)
- [x] Revisão de foto: texto da confirmação, origem visível, aviso fixo, imagem ao lado, confiança conforme plano A/B (AC7, AC9, AC10)
- [x] `inputKind`/`input_kind` em `reviewed-result.ts` e no tipo `ResultadoIA` + testes de aceitação e recusa (AC8)
- [x] Montagem do PDF com `import()` dinâmico do `jspdf` e envio pelo fluxo existente (AC11)
- [x] Ocultar "Analisar com IA" no fluxo de foto + teste (AC12)
- [x] Teste "fluxo sem provedor" ampliado; testes de PII com nome sentinela; E2E públicos com imagens sintéticas (AC4, AC14, AC15)
- [x] `npm run lint`, `typecheck`, `test`, `build`, `check:migrations`; registrar tamanho do bundle (AC16)
- [x] V1 a V3 em aparelho, se houver aparelho; senão, registrar "não verificado" no Dev Agent Record (registrado: **não verificado**, sem aparelho)

### @qa
- [ ] Executar os gates e conferir AC1 a AC16 com evidência de **execução**, não de regex; revisar ausência de PII, de promessa de acurácia e de qualquer mudança em `supabase/`, headers e catálogo
- [ ] `*qa-gate` e veredito em QA Results (no máximo CONCERNS se V1 a V3 não tiverem sido feitas)

### @devops
- [ ] Após o gate: commit/push/PR; incluir os E2E públicos novos no workflow de CI
- [ ] Liberação em produção só depois de L1, L2 e L3

## Riscos

- **Acurácia desconhecida do OCR em foto** (sombra, reflexo, ângulo, desfoque, moiré de tela). Mitigação: revisão obrigatória, origem visível, imagem ao lado, aviso fixo, nenhuma promessa (AC7 a AC10, AC14).
- **Dígito trocado ou vírgula perdida passa na revisão** por pressa. Mitigação: confirmação explícita; leitura de foto nunca acima de "Conferir" (AC10).
- **P0-1 agravada pela foto** (faixa lida como valor). Mitigação: condição de liberação L1 (D5).
- **EXIF/GPS dentro do PDF** (o `jsPDF` embute o JPEG como está). Mitigação: reencode + duas travas, com teste que prova que a trava enxerga o vazamento (AC3).
- **HEIC no iPhone** pode chegar como HEIC e ser recusado. Mitigação: recusa orientada (AC2); verificação V2; story própria se necessário (D3).
- **Memória e tempo em celulares** com fotos de 12 MP ou mais. Mitigação: limites do AC2 e redução do AC6; verificação V3.
- **Câmera bloqueada por `camera=()`** (não confirmado). Mitigação: escolha de imagem continua; V1; D6.
- **Banco não distingue foto de PDF.** Mitigação: marcador `input_kind` no resultado salvo (D4); limitação aceita pelo dono com a D1.
- **IA acionável por chamada direta à API para laudo de foto.** Aceito: só membro autorizado, cota da própria clínica (D2).
- **Evidência é derivado, não o original** (relativização do ADR-003 inv. 10). Aceito pelo dono (premissa da D1); proveniência pela D4.
- **Peso do `jspdf` no `/lab`.** Mitigação: `import()` dinâmico e medição do bundle (AC16).
- **Ninguém testar em aparelho.** Mitigação: gate no máximo CONCERNS e liberação bloqueada por L2.
- **Confusão com `LAB-ING-001`.** Mitigação: nota de escopo no topo.

## Complexidade

- **M, 3 a 4 dias de @dev** (D1 = A, sem migration): entrada e validação, sanitização com travas, pré-processamento em funções puras com testes, extrator de imagem reaproveitando o do PDF, revisão com imagem e origem, montagem do PDF, imagens sintéticas e E2E públicos. O AC10 tem limite de meio dia para a verificação, com plano B.
- Valor de negócio: o veterinário que só recebe o exame como foto deixa de digitar do zero e continua sem custo por uso; o risco principal é de qualidade de leitura e de privacidade, não de volume de código.

## Dev Agent Record

**Agente:** @dev (Dex), modo YOLO, 2026-12-01. Sem commit e sem push. Nenhuma alteração em `supabase/`, `security-headers.ts`, `vercel.json`, `text-parser.ts`, `parameter-catalog.ts`, faixas ou unidades (`git diff --stat -- supabase` vazio). Nenhuma dependência nova (`jspdf`, `tesseract.js` e `pdfjs-dist` já instalados), por isso `check:audit` não foi necessário. Nenhuma necessidade de migration apareceu.

### AC10: plano A (confirmado)

Verificação feita no primeiro passo, com Chromium (Playwright) e os assets same-origin de `/vendor/tesseract`: `worker.recognize(canvas, {}, { text: true, blocks: true })` com o texto sintético "Creatinina 1,8 mg/dL 0,5 a 1,8" devolveu `blocks` com `confidence` numérica por palavra (`Creatinina` 92, `1,8` 96, `mg/dL` 96, `0,5` 95, `a` 95, `1,8` 96; reconhecimento em 156 ms). Com a segunda linha desfocada (`blur(2.2px)`), a palavra `mg/dL` caiu para 55, o que mostra que a confiança varia por palavra. Implementação: `photo-confidence.ts` acha a linha do OCR igual à `rawLine` do item e usa a menor confiança das palavras que contêm o `valueText`; abaixo de `PHOTO_LOW_WORD_CONFIDENCE = 70` o item vira `low` ("Revisão necessária", flag `ocr_low_word_confidence`). Sem evidência (linha ou palavra não encontradas), o item fica em `medium`. Em qualquer caso, item de foto **nunca** passa de `medium` (teste). O limiar **não é calibrado**: não há medição com laudos reais. O item de baixa confiança continua pré-selecionado como no parser (decisão abaixo); a caixa de conferência continua obrigatória.

### D2/AC12: UX, não controle de acesso

No fluxo de foto a tela não mostra "Analisar com IA" (mostra "A leitura de foto é gratuita e feita neste aparelho. A análise por IA não está disponível para laudos enviados como foto.") e `handleAnalyzeWithAI` retorna cedo quando `localReviewPresentation(...).offerAiAnalysis` é falso. Isso é **UX, não controle de acesso**: o servidor não distingue o PDF gerado de foto, e um membro autorizado que chamasse a API diretamente consumiria a cota da própria clínica, como com qualquer PDF.

### Decisões autônomas

- [AUTO-DECISION] Limites em constantes (`photo-intake.ts`) → lado mínimo 400 px; lado máximo 12.000 px; até 50 MP no cabeçalho; cópia sanitizada até 8 MP em JPEG qualidade 0,85; OCR até 2,5 MP (`MAX_OCR_IMAGE_PIXELS`, mesma referência do PDF) (motivo: 12 MP de celular passam; 48 MP são recusados antes de decodificar; o PDF fica muito abaixo de 10 MB).
- [AUTO-DECISION] Inclinação → corrige até ±8° (`MAX_DESKEW_DEGREES`), busca até ±30° para reconhecer inclinação maior e recusá-la (`null`, sem girar); tolerância documentada 0,5° em imagem sintética; abaixo de 0,3° não reamostra (motivo: sem a busca ampla, 20° caía num máximo local de 7,2° e a imagem seria girada errado; o teste cobre 12°, 20° e −25°).
- [AUTO-DECISION] Trava "b" roda duas vezes: ao montar o PDF e de novo sobre os bytes do `File` imediatamente antes da reserva (motivo: "aborta o envio"). O PDF é gerado com `compress: false` para que a trava enxergue os bytes da imagem.
- [AUTO-DECISION] Nome fixo `laudo-foto.pdf` e propriedades fixas (título "Laudo laboratorial (foto)"); o nome do arquivo original nunca é lido.
- [AUTO-DECISION] O aviso genérico do parser "O texto veio de OCR local e exige conferência cuidadosa com o PDF." é removido do rascunho de foto no extrator de imagem (pós-processamento, `text-parser.ts` intacto); vale o aviso fixo do AC8, que fala em foto.
- [AUTO-DECISION] No celular, a foto fica **acima** da revisão (`order-1`, altura máxima 40dvh, botão "Ampliar"/"Reduzir" com `aria-pressed`); no desktop fica ao lado, como o visualizador de PDF (motivo: comparar número a número sem a imagem cobrir campos).
- [AUTO-DECISION] O texto de confirmação do PDF continua literal no componente (o teste existente `local-extraction.test.ts:157` procura esse texto no arquivo; AC16 pede expectativas inalteradas); o texto de foto vem de `local-review.ts`.
- [AUTO-DECISION] E2E público sem login: a página de teste é servida pela interceptação do Playwright, na mesma origem do app e com os cabeçalhos reais de `security-headers.ts` (CSP e `Permissions-Policy`), e carrega os módulos reais de `src/lib/lab/local-extraction/` com os tipos removidos (`node:module` `stripTypeScriptTypes`). Assim o E2E exercita o código real sem precisar de sessão ou banco.
- [AUTO-DECISION] Trecho comum do OCR extraído para `ocr-worker.client.ts` (`openLocalOcrSession`), usado pelo PDF escaneado e pela foto; `LocalPdfExtractionProgress` continua exportado de `pdf-extractor.client.ts` e ganhou a fase `preprocessing`.

### IDS (reuso)

REUSE: worker/parâmetros do Tesseract (extraídos de `pdf-extractor.client.ts`), `parseLocalLabText`, `LocalExtractionReview`, `ReviewItemCard`, `createIdempotentSubmitter`, fluxo de reserva/upload/`results-local`, `jspdf` instalado. ADAPT: `reviewed-result.ts` (chave opcional `inputKind`), `LaudoUploader.tsx`, `LocalExtractionReview.tsx`. CREATE (sem equivalente no repositório): validação por assinatura e remoção de segmentos JPEG, trava sobre o PDF, pré-processamento de pixels, confiança por palavra, decisões puras da revisão.

### Evidência dos gates (saída real, da raiz)

- `npm run lint` → `eslint src/` sem erros nem avisos.
- `npm run typecheck` → `tsc --noEmit` sem erros.
- `npm test` → `# tests 275 / # pass 275 / # fail 0` (inclui `tests/unit/photo-intake.test.ts`, 23 testes, registrado no script `test`).
- `npm run build` → `✓ Compiled successfully`, `Finished TypeScript`, rota `ƒ /lab/pacientes/[petId]/laudos` gerada; saída 0.
- `npm run check:migrations` → `Migration integrity PASS: 37 active file(s), SHA-256 raw bytes, 7 disclosed transition(s).` (manifesto inalterado).
- `npm run check:edge` → `Edge Function configuration PASS.`
- E2E públicos em Chromium (Chrome local, `--project=chromium`): `tests/e2e/photo-intake.spec.ts` (3 testes) e `tests/e2e/local-ocr-assets.spec.ts` (1) → `4 passed`.
- CodeRabbit: não executado (só roda em WSL, indisponível neste ambiente); revisão manual fica com o @qa, como na `ITER-002.1`.

### Testes novos (o que executam)

`tests/unit/photo-intake.test.ts`: assinatura (JPEG, PNG, HEIC por marca principal e compatível, AVIF, GIF, WebP, SVG com BOM, PDF, vazio, desconhecido, extensão/`type` trocados), 10 MB, dimensões mínimas/máximas/área, cabeçalho truncado e corrompido; trava "a" (APP1 EXIF/XMP, APP13, COM removidos; dados após SOS idênticos; idempotente); **`jsPDF` real em node** com JPEG sintético contendo EXIF com GPS fictício: sem a trava "a" o GPS aparece no PDF e a trava "b" o detecta (`PHOTO_METADATA_IN_PDF`); com a trava "a" o PDF começa com `%PDF-`, tem uma página `DCTDecode`, `MediaBox` proporcional e nenhum marcador; escala pelo teto de pixels; cinza BT.601; contraste monotônico sem saturar; inclinação sintética de 4° e −3° estimada e corrigida dentro de 0,5°; imagem uniforme e 12°/20°/−25° não giram; cópia derivada não altera a entrada; plano A (nunca acima de `medium`, `low` abaixo do limiar); habilitação do salvar; apresentação de foto/PDF; `inputKind` aceito só com `ocr` e recusado com `pdf-text`, `manual`, valor ou tipo errado; PDF sem a chave produz `extracao_local` com as mesmas chaves de antes; módulos de foto sem IA, rede, CDN ou `console.*`; caminhos de erro com nome sentinela sem vazamento e sem log. `tests/unit/local-extraction.test.ts`: o teste "fluxo sem provedor" passou a cobrir os sete módulos novos. `tests/e2e/photo-intake.spec.ts`: foto sintética desenhada em canvas, com EXIF/GPS fictício inserido → cópia e PDF sem marcador, sem GPS e sem o nome; OCR Tesseract real → rascunho `source: 'ocr'`, `pageCount: 1`, itens na página 1, nenhum `high`; nenhuma requisição a outra origem; assinatura trocada, HEIC e JPEG corrompido recusados com código fixo; orientação EXIF 6 aplicada nos pixels (1200×800 → 800×1200, canto conferido) e tag removida.

### Navegador real (Chromium, `next dev` com página temporária)

Página temporária `src/app/tmp-lab-ing-002/page.tsx` renderizando `LaudoUploader`, Supabase fictício (`https://ficticio-lab-ing-002.supabase.co`, interceptado pelo Playwright), `/api/laudos/reserve`, `/abandon` e `/results-local` interceptados (o `results-local` simulado responde com `buildReviewedLocalResult` real), sem sessão e sem banco. A página foi removida, `web/AGENTS.md` (reescrito pelo `next dev`) restaurado com `git checkout` e `.next/dev` apagado. Resultados: `Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()` e CSP inalteradas na resposta; controle de PDF com `accept="application/pdf"`; imagem com `accept="image/jpeg,image/png"`; câmera com `capture="environment"`; botões com nome acessível, `min-height: 44px`, foco visível (`:focus-visible`, contorno sólido) e Enter abrindo o seletor; recusas com mensagem em `role="alert"` ligada por `aria-describedby` (GIF com nome `.jpg`, HEIC, JPEG corrompido), tela respondendo e nome sentinela ausente do DOM; foto sintética 1400×1000 com EXIF/GPS → cópia `blob:` exibida sem EXIF (preparo em ~210 ms); OCR real em ~0,9 s → "3 leituras encontradas · Leitura de foto (OCR local)", aviso fixo, confirmação "comparando com a foto", Creatinina 1,8, Ureia 85, Fósforo 5,2, todos "Conferir"; salvar desabilitado antes do envio e sem conferência; alterar um valor desmarcou a conferência; envio: 1 reserva, upload multipart com parte `application/pdf` que contém `%PDF-`, sem `Exif`, sem GPS, sem o nome; "Foto salva com sucesso!", nenhum botão "Analisar com IA"; duplo clique em salvar → **um** POST com `inputKind: 'photo'`, `source: 'ocr'`, itens na página 1, resultado com `input_kind: 'photo'`; origens contatadas: só o app e o Supabase fictício; nenhuma chamada a `claim`/`parse-laudo`. Celular (390×844): imagem no topo (356×254), 0 sobreposições com 19 campos, sem rolagem horizontal; "Ampliar" com `aria-pressed="true"`; ao "Trocar", a URL `blob:` da foto foi revogada. Regressão do PDF escaneado após a extração do trecho comum: um PDF só-imagem gerado por `buildSanitizedPhotoPdf` caiu no OCR ("2 leituras encontradas · OCR local", valores 2,1/0,5/1,8 e 85/21/60, texto de confirmação do PDF, sem aviso de foto).

### Tamanho do bundle (AC16)

Medido em `.next` (`page_client-reference-manifest.js` da rota `/lab/pacientes/[petId]/laudos`, soma dos `entryJSFiles`; o `next build` 16 não imprime tamanhos). Antes (HEAD `6f5fa49`): 12 chunks, 914.463 B (289.278 B gzip). Depois: 12 chunks, 935.080 B (296.192 B gzip), ou seja +20.617 B (+6.914 B gzip), referente às funções puras e ao extrator de imagem. O `jspdf` entra só por `import()` dinâmico (chunks lazy, fora do carregamento inicial da rota); o `tesseract.js` continua lazy como antes.

### Verificação manual em aparelho (V1 a V3): **não verificado**

Sem aparelho neste ambiente. V1 (câmera com `capture` sob `camera=()`), V2 (HEIC no Safari do iPhone) e V3 (memória/tempo com foto de 12 MP ou mais e orientação no PDF) ficam para o dono. Pela regra de Done, o gate fica no máximo em CONCERNS e a liberação depende de L2.

### Achados e riscos para o @qa

- A CSP não tem `blob:` em `connect-src`: `fetch(blob:)` é bloqueado. O fluxo não depende disso (`createImageBitmap` e `<img>` usam `img-src`), e a CSP não foi alterada.
- Em imagem desfocada, o Tesseract leu "a" como "à" (`21 à 60`); o regex de intervalo do parser não aceita "à", e a faixa cai na leitura posicional. É território da P0-1/Sprint 1 (`text-parser.ts` intocado), reforça a condição L1.
- O worker do Tesseract escreve "Estimating resolution as …" no console (interno, sem PII; já acontece no PDF escaneado).
- `createImageBitmap(..., { imageOrientation: 'from-image' })` em Safari antigo pode falhar; a falha vira `PHOTO_DECODE_FAILED` com mensagem fixa. Coberto por V2/V3.
- Fotos até 50 MP passam no cabeçalho; decodificar isso exige ~200 MB em memória. Ver V3; se necessário, reduzir `MAX_PHOTO_PIXELS`.
- O E2E novo não está no workflow de CI (é do @devops, depois do gate). O `next dev` usado pelo Playwright reescreve `web/AGENTS.md`; restaurar antes de commitar.
- Contrato existente: nada atrapalhou. `results-local`, `save_local_laudo_result` e a rota não mudaram; só `parseReviewedLocalExtractionPayload` aceita a chave opcional e `ResultadoIA['extracao_local']` ganhou `input_kind?: 'photo'`.

### Arquivos temporários (fora do repositório)

Screenshots e scripts de verificação em `/tmp/claude-0/-home-user-site-vet-do-rim/486afabb-5b8d-5f87-bf5e-333c7e0c3f38/scratchpad/` (01 a 12, `ui-check.json`).

## File List

| Arquivo | Ação | Autor |
|---|---|---|
| `docs/stories/LAB-ING-002.entrada-por-foto.md` | criado | @sm |
| `docs/stories/LAB-ING-002.entrada-por-foto.md` | validado e editado (decisões, ACs) | @po |
| `docs/stories/LAB-ING-002.entrada-por-foto.md` | status, tasks, Dev Agent Record, File List, Change Log | @dev |
| `web/src/lib/lab/local-extraction/photo-intake.ts` | criado (assinatura, dimensões, trava "a", trava "b", limites, erros fixos) | @dev |
| `web/src/lib/lab/local-extraction/photo-pdf.ts` | criado (montagem do PDF com `import()` do `jspdf`) | @dev |
| `web/src/lib/lab/local-extraction/photo-preprocess.ts` | criado (cinza, contraste, inclinação) | @dev |
| `web/src/lib/lab/local-extraction/photo-confidence.ts` | criado (plano A do AC10) | @dev |
| `web/src/lib/lab/local-extraction/local-review.ts` | criado (apresentação, habilitação do salvar, corpo do POST) | @dev |
| `web/src/lib/lab/local-extraction/ocr-worker.client.ts` | criado (trecho comum do Tesseract) | @dev |
| `web/src/lib/lab/local-extraction/image-extractor.client.ts` | criado (sanitização no navegador e OCR da foto) | @dev |
| `web/src/lib/lab/local-extraction/pdf-extractor.client.ts` | alterado (usa `ocr-worker.client.ts`) | @dev |
| `web/src/lib/lab/local-extraction/reviewed-result.ts` | alterado (`inputKind` → `input_kind`) | @dev |
| `web/src/lib/lab/local-extraction/types.ts` | alterado (`LocalInputKind`, `inputKind?`) | @dev |
| `web/src/lib/lab/transform-laudo-data.ts` | alterado (`input_kind?: 'photo'`) | @dev |
| `web/src/components/lab/LaudoUploader.tsx` | alterado (entrada por foto, imagem ao lado, sem IA na foto) | @dev |
| `web/src/components/lab/LocalExtractionReview.tsx` | alterado (revisão de foto) | @dev |
| `web/tests/unit/photo-intake.test.ts` | criado | @dev |
| `web/tests/unit/local-extraction.test.ts` | alterado ("fluxo sem provedor" cobre os módulos novos) | @dev |
| `web/tests/e2e/photo-intake.spec.ts` | criado | @dev |
| `web/package.json` | alterado (script `test` inclui `photo-intake.test.ts`) | @dev |

## QA Results

### Review Date: 2026-12-01

### Reviewed By: Quinn (Guardian) — `*qa-gate`, gate independente

**Escopo revisado:** `git diff 6f5fa49..HEAD` (`97e9e07`), 18 arquivos. Li o código de `photo-intake.ts`, `photo-pdf.ts`, `image-extractor.client.ts`, `ocr-worker.client.ts`, `photo-preprocess.ts`, `photo-confidence.ts`, `local-review.ts`, o diff de `pdf-extractor.client.ts`, `reviewed-result.ts`, `types.ts`, `transform-laudo-data.ts`, `LaudoUploader.tsx` (da escolha do arquivo até o `upload` do Storage), `LocalExtractionReview.tsx`, a rota `results-local` (uso de `parseReviewedLocalExtractionPayload`) e os testes novos. O Dev Agent Record não foi usado como evidência: os gates foram reexecutados, e o teste adversarial de metadados é meu.

[AUTO-DECISION] Criar arquivo de gate em `docs/qa/gates/`? → não (motivo: o pedido proíbe arquivos novos no repositório; mesmo padrão da `ITER-002.1`).
[AUTO-DECISION] CodeRabbit → indisponível (só roda em WSL); substituído por revisão manual do diff, registrada nos achados.
[AUTO-DECISION] Servidor dos E2E → `next start` sobre o build reexecutado (`PLAYWRIGHT_USE_PRODUCTION_SERVER=1`), em vez de `next dev` (motivo: o `next dev` reescreve `web/AGENTS.md`; o build de produção também é o alvo mais fiel).

#### Gates (saída real, 2026-12-01, árvore limpa em `97e9e07`)

| Gate | Comando | Resultado |
|---|---|---|
| Fora de escopo intocado | `git diff 6f5fa49..HEAD --stat -- supabase web/vercel.json web/src/lib/security-headers.ts` | vazio (nem `text-parser.ts` nem `parameter-catalog.ts` no diff) |
| Lint | `npm run lint` | `eslint src/` sem saída, exit 0 |
| Typecheck | `npm run typecheck` | `tsc --noEmit`, exit 0 |
| Testes unitários | `npm test` | `tests 275, pass 275, fail 0`, exit 0 (com `photo-intake.test.ts` no script `test`) |
| Build | `npm run build` | exit 0, `✓ Compiled successfully`, `Finished TypeScript`; rota `ƒ /lab/pacientes/[petId]/laudos` gerada |
| Manifesto | `npm run check:migrations` | `Migration integrity PASS: 37 active file(s), SHA-256 raw bytes, 7 disclosed transition(s).` (inalterado) |
| Edge | `npm run check:edge` | `Edge Function configuration PASS.` |
| E2E Chromium | `PLAYWRIGHT_USE_PRODUCTION_SERVER=1 npx playwright test tests/e2e/photo-intake.spec.ts tests/e2e/local-ocr-assets.spec.ts --project=chromium --trace off` | `4 passed (3.5s)` (o log do servidor mostra `NEXT_PUBLIC_SUPABASE_URL is not configured` numa rota não usada pelos testes; ruído do ambiente) |
| Árvore após os E2E | `git status --short` | vazia |

#### Teste adversarial de metadados (fora do repositório)

Scripts em `/tmp/claude-0/-home-user-site-vet-do-rim/486afabb-5b8d-5f87-bf5e-333c7e0c3f38/scratchpad/qa-adv/` (`adv-node.mts`, `adv-browser.mjs`, `info.mts`).

**Fluxo real no Chromium** (`preparePhotoEvidence` de produção, com tipos removidos, `jsPDF` real; nome de arquivo sentinela): entradas decodificáveis com (1) APP0 JFXX e APP14 carregando GPS em texto, dois APP1 EXIF (texto e GPS binário TIFF), XMP, APP2 ICC, APP13, COM; (2) EXIF e GPS binário **depois do EOI** (trailer); (3) APP1 com GPS binário sem cabeçalho `Exif\0\0`; (4) PNG com `eXIf` (GPS binário), `tEXt`, `iTXt` (XMP) e `zTXt`, com CRC correto. **Resultado: as quatro foram aceitas e, em todas, nem o PDF nem a cópia exibida contêm o GPS em texto, o GPS binário ou o nome; a cópia sanitizada tem só APP0 (JFIF), DQT, SOF e DHT antes do SOS (nenhum APP1/APP2); nenhuma requisição externa.** O reencode por canvas acontece sempre antes do `jsPDF` (`image-extractor.client.ts:76-93`; único chamador de `buildSanitizedPhotoPdf`), PNG vira JPEG, e o original só é usado para validar o cabeçalho e para `createImageBitmap`; o `blob:` exibido, o OCR e o upload usam só a cópia sanitizada (`LaudoUploader.tsx:217-249`, `:359`, upload de `pdfFile`).

**Travas puras isoladas (sem o canvas)** — aqui o metadado sobrevive (ver Q-01): `stripJpegMetadata` mantém GPS posto em APP0/APP14 e copia o trailer depois do EOI; `assertPhotoPdfSafe` aceita PDF com GPS binário (sem `Exif\0\0`) e `buildSanitizedPhotoPdf` aceitou um JPEG com GPS binário no trailer e GPS em APP0/APP14, devolvendo PDF com o dado. Para PNG, a trava (b) só enxergou o `<x:xmpmeta` do `iTXt`, não o `eXIf`. Proteção efetiva hoje: o reencode por canvas, não as travas.

#### Critérios de aceitação

| AC | Veredito | Evidência |
|---|---|---|
| 1 | PARCIAL | Implementado: `accept="image/jpeg,image/png"`, câmera com `capture="environment"` (`LaudoUploader.tsx:617`), sem `getUserMedia`; PDF intacto; rótulos (`aria-label`, texto visível), `min-h-11`, `focus-visible:outline`, erro em `role="alert"` ligado por `aria-describedby`. **Falta o teste pedido** (E2E ou componente) no repositório: a verificação do @dev foi uma página temporária removida (Q-02). Foco visível não reconferido por Tab (Q-05) |
| 2 | ATENDIDO | `validatePhotoBytes`/`validatePhotoFile` (assinatura, 10 MB antes de ler, SOF/IHDR antes de decodificar, mín./máx. em constantes, truncado/corrompido); HEIC/GIF/WebP/SVG/PDF/vazio recusados; testes de unidade e E2E executados. Teto de 50 MP alto (Q-03) |
| 3 | ATENDIDO (com Q-01) | Reencode sempre antes de exibir/OCR/PDF/envio; trava (a) e (b) conforme a letra do AC; teste com `jsPDF` real prova que (b) enxerga o vazamento sem (a). Meu teste adversarial no Chromium: sem vazamento. As travas sozinhas são contornáveis (Q-01) |
| 4 | ATENDIDO | Nenhuma requisição externa no E2E nem no meu teste; assets `/vendor/tesseract`; `jspdf` e `tesseract.js` por `import()`; CSP e `Permissions-Policy` sem diff; "fluxo sem provedor" cobre os 7 módulos |
| 5 | ATENDIDO | `photo-preprocess.ts` puro; correção só abaixo de ±8° e fora disso `null`; derivado só vai ao `recognize` (`image-extractor.client.ts:140-148`); testes de cinza, contraste, inclinação 4°/−3° e recusa de 12°/20°/−25° |
| 6 | ATENDIDO | `openLocalOcrSession` compartilhado (PDF e foto), `source: 'ocr'`, `pageCount 1`, `page 1` (E2E com Tesseract real), teto `MAX_OCR_IMAGE_PIXELS`, canvas liberado, erros viram mensagem fixa |
| 7 | ATENDIDO | `canSaveLocalReview` exige conferência; `updateItem` e demais edições chamam `setConfirmed(false)` (`LocalExtractionReview.tsx:62-67`, `:130`, `:254`); texto "comparando com a foto"; gravação pela mesma rota |
| 8 | ATENDIDO | Rótulo "Leitura de foto (OCR local)" e aviso fixo; `parseInputKind` só aceita `'photo'` com `source === 'ocr'` (`reviewed-result.ts:46-52`), usado pela rota `results-local`; `input_kind` gravado; sem a chave nada muda (testes) |
| 9 | PARCIAL | Implementado: `alt`, "Ampliar" com `aria-pressed`, revogação no efeito, ordem acima no celular. **Falta o teste pedido** no repositório (Q-02) |
| 10 | ATENDIDO | Plano A: `photo-confidence.ts` nunca devolve acima de `medium`; `low` abaixo de 70; limiar declarado "não calibrado" no código e não exibido ao usuário. Itens `low` continuam pré-selecionados (Q-04) |
| 11 | ATENDIDO | PDF de uma página, `%PDF-`, `application/pdf`, nome fixo `laudo-foto.pdf`, conferido de novo antes da reserva (`LaudoUploader.tsx:359`); mesmo caminho de reserva/upload; nada em `supabase/` |
| 12 | PARCIAL | Ramo de foto não mostra o botão e `handleAnalyzeWithAI` retorna cedo (`LaudoUploader.tsx:474`, `:818`); D2 dita honestamente como UX na story e no Dev Agent Record. O teste executa só `localReviewPresentation` e a ausência de invocação nos módulos novos; **o ramo do `LaudoUploader` não tem teste** (Q-02) |
| 13 | ATENDIDO | `security-headers.ts` e `vercel.json` sem diff |
| 14 | ATENDIDO | Só imagens sintéticas; nenhum texto de UI, teste ou doc promete acurácia (busca no diff) |
| 15 | ATENDIDO | Mensagens fixas por código; `photoErrorMessage` não repassa texto bruto; teste com nome sentinela e console capturado; módulos novos sem `console.*`; nome do arquivo não vai ao DOM nem ao PDF |
| 16 | ATENDIDO | Gates verdes (acima); testes existentes sem mudança de expectativa; bundle registrado no Dev Agent Record |

#### Achados

| # | Sev. | Categoria | Achado | Recomendação |
|---|---|---|---|---|
| Q-01 | medium | security | As travas (a) e (b) não seguram metadado sozinhas: `stripJpegMetadata` mantém APP0 e APP14 (`photo-intake.ts:241-243`) e copia tudo depois do SOS, inclusive o trailer após o EOI (`:273-275`); a trava (b) procura só 4 literais (`:291-296`) e deixa passar GPS binário em TIFF sem `Exif\0\0` e `eXIf` de PNG. `embedJpegInPdf` (sem sanitizar) é exportado (`photo-pdf.ts:33`). Hoje não há vazamento porque o canvas reencoda antes (provado no Chromium), mas a "dupla trava" do AC3 é mais fraca do que a story descreve | Cortar no primeiro EOI depois do SOS; trocar a remoção por lista de permissão (aceitar só APP0 JFIF sem miniatura, DQT, SOF, DHT, DRI, SOS); acrescentar à trava (b) `MM\0*`, `II*\0`, `ICC_PROFILE`, `JFXX`, `8BIM`; deixar `embedJpegInPdf` fora da API pública (ou só teste); incluir os casos do meu teste adversarial em `photo-intake.test.ts` |
| Q-02 | medium | tests | AC1, AC9 e AC12 pedem teste automatizado da UI (atributos, rótulo acessível, `alt`, revogação, ausência do botão de IA no ramo de foto). Não há nenhum no repositório; a verificação do @dev foi uma página temporária removida. O E2E novo cobre só os módulos de lógica | E2E com a página real (ou teste de componente) que confira atributos, `aria-describedby`, `alt`, revogação do `blob:` e ausência de "Analisar com IA" depois do envio de foto |
| Q-03 | medium | performance | `MAX_PHOTO_PIXELS = 50_000_000` (`photo-intake.ts:26`): um PNG de poucos KB com 7000×7000 passa no cabeçalho e o `createImageBitmap` decodifica cerca de 196 MB antes de reduzir. Risco de travar aba em celular (V3) | Reduzir o teto (por exemplo, 24 MP) ou decodificar já reduzido (`createImageBitmap` com `resizeWidth`/`resizeHeight`), e medir na V3 |
| Q-04 | low | requirements | Item que o próprio Tesseract marcou como incerto (`low`, `ocr_low_word_confidence`) continua pré-selecionado (`photo-confidence.ts:72-84` não altera `selected`). A conferência obrigatória cobre, mas o padrão facilita salvar sem olhar | Avaliar com o @po deixar itens `low` de foto desmarcados |
| Q-05 | low | docs | O Dev Agent Record diz "foco visível (`:focus-visible`, contorno sólido)", mas o próprio `ui-check.json` do @dev registra `outline: none`, `focusVisible: false` (foco programático). As classes `focus-visible:outline…` existem; não reconferi por Tab | Reconferir por teclado no teste do Q-02 |
| Q-06 | low | tests | O E2E carrega os fontes reais com tipos removidos e `tesseract.js`/`jspdf` em UMD por *shim*: testa a lógica de produção, não o bundle do Next nem os componentes. Não está no CI (do @devops) | Aceitável para a lógica; incluir no CI e complementar com Q-02 |
| Q-07 | low | security | O PDF leva `/Producer (jsPDF 4.2.1)` e `/CreationDate` com o fuso do aparelho. Não é PII nem dado da foto | Aceitar; registrar |
| Q-08 | low | tests | O "1 Issue" do overlay do Next na screenshot de desenvolvimento é o aviso de modo dev "eval() is not supported… React requires eval() in development mode" (CSP sem `unsafe-eval`), que aparece também nos logs de `next dev` da `ITER-002.1` (página de outra tela); o outro registro de console é o "Estimating resolution" do worker do Tesseract. Nenhum erro de hidratação nos logs. É ruído do ambiente, não da tela nova | Nenhuma; não afrouxar a CSP |
| Q-09 | low | security | Ausência de APP1/APP2 na saída do canvas provada só no Chromium; Safari e Firefox não verificados | Incluir na V3 a checagem dos bytes do PDF gerado no Safari |

**Regressão (item 5):** a refatoração do OCR do PDF é só extração do trecho comum para `ocr-worker.client.ts` (mesmos parâmetros, cancelamento e progresso; ganhou um `assertNotAborted` depois do `import`). Testes existentes de extração local, `iter002-laudo-ia-flow` e `laudo-reanalysis` passam sem mudança de expectativa; no PDF, `offerAiAnalysis` é `true` e o fluxo de IA não muda. O filtro de avisos no rascunho de foto (`image-extractor.client.ts:153`) remove só o aviso genérico de OCR; valores conflitantes, ambíguos e "nenhum parâmetro" continuam.

#### Não verificado

- V1 (câmera com `capture` sob `camera=()`), V2 (HEIC no Safari do iPhone) e V3 (memória e tempo com foto de 12 MP ou mais, orientação no PDF): sem aparelho. Pela Definição de pronto, o veredito fica no máximo em CONCERNS e a V1–V3 vira condição de liberação (L2).
- Fluxo autenticado com Supabase (`local-extraction-auth.spec.ts`): Docker indisponível, não executado.
- UI real (`LaudoUploader`) no navegador: não reexecutada pelo @qa (exigiria página temporária no repositório); avaliada por leitura de código e pelas screenshots do @dev.
- Foco visível por teclado (Q-05).

#### Decisão

Sem achado high ou critical e sem caminho de vazamento de metadados no fluxo real. Concerns: Q-01 a Q-03 (medium), Q-04 a Q-09 (low); AC1, AC9 e AC12 parciais por falta de teste automatizado da UI. Liberação em produção continua bloqueada por L1 (P0-1), L2 (V1–V3) e L3 (dono + @devops pelo runbook).

### Gate Status

Gate: CONCERNS → registrado nesta seção (sem arquivo em `docs/qa/gates/`, ver AUTO-DECISION). Próximo passo: @devops `*push` (incluir os E2E novos no CI); @po `*review-concerns LAB-ING-002` (Q-01 a Q-04).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-01 | 0.1.0 | Rascunho (`Draft`): story aberta por pedido do dono, antecipando o candidato "foto do laudo pela câmera" da Sprint 8; investigação de OCR, armazenamento, CSP, IA e testes; decisões D1 a D6 em aberto | @sm (River) |
| 2026-12-01 | 0.2.0 | Decisões registradas: D1 = A (dono), D2 indisponível só na interface, D3 HEIC fora com recusa orientada, D4 `source: 'ocr'` + `input_kind: 'photo'` (verificado que o SQL não valida o conteúdo do resultado), D5 como condição de liberação; ID `LAB-ING-002` mantido. Removido das seções normativas tudo que valia só para B/C. ACs consolidados de 23 para 16; AC10 com plano B e limite de tempo; AC3 reescrito após verificar que o `jsPDF` 4.2.1 embute o JPEG byte a byte; verificação manual em aparelho separada (V1 a V3) e regra de Done sem aparelho; condições de liberação L1 a L3 | @po (Pax) |
| 2026-12-01 | 0.2.1 | Validated GO (10/10) — Status: Draft → Ready | @po (Pax) |
| 2026-12-01 | 0.3.0 | Status: Ready → InProgress (início do `*develop`, @dev) | @dev (Dex) |
| 2026-12-01 | 0.4.0 | Implementação concluída (AC1 a AC16; plano A do AC10; V1 a V3 não verificados, sem aparelho); gates verdes. Status: InProgress → InReview | @dev (Dex) |
| 2026-12-01 | 0.4.1 | QA Gate CONCERNS — Status: InReview → Done. Gates reexecutados verdes (lint, typecheck, 275 testes, build, check:migrations, check:edge, 4 E2E em Chromium); `supabase/`, CSP e `Permissions-Policy` intocados; teste adversarial de metadados sem vazamento no fluxo real (Chromium). Teto máximo CONCERNS por V1 a V3 não verificados. AC1, AC9 e AC12 parciais (sem teste automatizado persistente da UI, Q-02); Q-01 e Q-03 medium, Q-04 a Q-09 low. Liberação em produção segue bloqueada por L1 a L3 | @qa (Quinn) |
| 2026-12-01 | 0.4.2 | Correções pós-gate dos achados Q-01, Q-03 e Q-04, a pedido do dono. **Q-01:** a trava (a) passou a ser lista de segmentos permitidos (JFIF, tabelas, quadros, SOS e Adobe de 12 bytes), percorre os dados comprimidos e corta no EOI; a trava (b) passou a conferir a estrutura do JPEG embutido no PDF (só segmentos permitidos, nada entre o EOI e o `endstream`, exatamente uma imagem), além de reconhecer `ICC_PROFILE` e `JFXX`; a função que embute sem sanitizar foi renomeada para `unsafeEmbedJpegInPdf`. **Q-03:** `MAX_PHOTO_PIXELS` de 50 MP para 25 MP. **Q-04:** item cuja palavra do valor ficou abaixo do limiar de confiança sai desmarcado. Testes novos em `web/tests/unit/photo-intake.test.ts` (seis JPEGs adversariais com GPS binário, com o `jsPDF` real; bomba de dimensões; item desmarcado). Gates: lint e typecheck limpos, 278 testes, build, E2E em Chromium 4/4 (um ajuste de expectativa: a imagem de entrada gerada por `canvas.toBlob` traz perfil ICC). Não reavaliado pelo @qa; Q-02 e Q-05 a Q-09 seguem abertos; V1 a V3 seguem sem verificação em aparelho | orquestrador (a pedido do dono) |
