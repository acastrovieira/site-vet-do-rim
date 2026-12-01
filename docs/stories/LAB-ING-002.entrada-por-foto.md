# Story LAB-ING-002: Entrada de exame por foto na extração local gratuita (sem IA, sem custo por uso)

## Status

Draft

**ID:** `LAB-ING-002`. Justificativa em uma linha: o prefixo `LAB-ING` já nomeia a trilha de ingestão de exames (`LAB-ING-001`) e esta story amplia o que entra na extração local, não o plano de sprints (`LAB-EVO-001`) nem a iteração de laudo por IA (`ITER-002*`). Atenção para não confundir: a `LAB-ING-001` especifica um bounded context **separado** (`exam_ingestion`, conectores, fila de revisão); esta story **não** pertence a ele e trabalha dentro do pipeline atual de `laudos_pdf`. Alternativa de nome para o @po, se preferir ligar à agenda: `ITER-008.1`.

**Executor:** @dev para o uploader, o pré-processamento, o extrator de imagem, a revisão e os testes; @data-engineer **somente se** a decisão D1 escolher a opção B (migration); @architect para a D1 e a D4. @devops para push/PR e para qualquer aplicação em produção, pelo runbook e com confirmação do dono.
**Quality gate:** @qa (`*qa-gate`), diferente dos executores. CodeRabbit roda só em WSL; se indisponível, o @qa registra revisão manual em QA Results (padrão da `ITER-002.1`).
**Fonte:** pedido direto do dono em 2026-12-01 ("encontrar outra maneira de extrair os dados dos exames do PDF e de fotos de exames que não gaste tokens"), com aprovação de abrir esta story para o passo "aceitar foto", com pré-processamento simples no navegador antes do OCR; `docs/plano-iteracao-2026-12.md` (Sprint 8, candidato vindo do legado: "foto do laudo pela câmera"); `docs/architecture/ADR-003-exam-ingestion-evidence-preservation.md`; `docs/STATUS.md` (§3, P0-1).

## Story

**Como** veterinário que recebe o exame do laboratório como foto (impresso, ou tela de outro aparelho) e não como PDF,
**quero** tirar a foto pelo celular ou escolher uma imagem do dispositivo e passar pela mesma extração gratuita do PDF, conferindo cada número ao lado da imagem antes de salvar,
**para que** o resultado entre na evolução do paciente sem digitação do zero, sem IA paga e sem enviar a imagem a terceiros.

## Contexto

**Antecipação de candidato.** O plano vigente lista "foto do laudo pela câmera" como candidato da Sprint 8 (`docs/plano-iteracao-2026-12.md`, linha 227), e diz que a Sprint 8 só se detalha depois da Sprint 4 (linha 218). Esta story antecipa o candidato por **decisão do dono** (2026-12-01). Ela não reordena as Sprints 1 a 5.

**Fatos verificados no código em 2026-12-01** (arquivo:linha; `HEAD` `535b5af`):

### 1. Como o OCR do PDF escaneado funciona hoje e o que serve para imagem

- `web/src/lib/lab/local-extraction/pdf-extractor.client.ts` (`'use client'`, `:1`). A função `extractLocalDraftFromPdf` (`:58`) valida `file.type` e tamanho (10 MB, `:6`, `:62-63`), exige a assinatura `%PDF-` (`:68-76`), lê o texto digital com `pdfjs-dist` (`:78-111`) e só cai no OCR se o texto digital for curto ou sem itens (`:111-115`, mínimo 40 caracteres, `:10`).
- OCR: importa `tesseract.js` (7.0.0, `web/package.json`), cria o worker com idioma `por` e `OEM.LSTM_ONLY` e assets **same-origin** (`workerPath: '/vendor/tesseract/worker.min.js'`, `corePath`, `langPath`, `:121-135`), define `PSM.AUTO` e `preserve_interword_spaces` (`:145-148`). Para cada página: renderiza em `canvas` com escala entre 1 e 2, limitada a `MAX_CANVAS_PIXELS = 2_500_000` (`:9`, `:157-166`), chama `worker.recognize(canvas)` (`:167`) e junta `recognition.data.text` (`:168`). Chama `parseLocalLabText(ocrPages, 'ocr')` (`:175`). O cancelamento é por `AbortSignal` com `worker.terminate()` (`:137-142`).
- **O que se reaproveita para uma imagem:** o worker e a configuração do Tesseract (`:121-148`), o cancelamento, o progresso (`LocalPdfExtractionProgress`), o parser (`text-parser.ts`, `parseLocalLabText`) e todo o fluxo de revisão. `worker.recognize` aceita `canvas`, `File` e `Blob` (`node_modules/tesseract.js/src/index.d.ts:149-150`). **O que é novo:** a entrada (hoje `file.type !== 'application/pdf'` rejeita, `:62`), a validação por assinatura de JPEG/PNG, a sanitização de metadados, o pré-processamento e a exibição da imagem ao lado dos valores.
- Os assets `public/vendor/tesseract/*` são copiados de `node_modules` por `web/scripts/prepare-ocr-assets.mjs:5-11` (worker, três núcleos LSTM e `por.traineddata.gz`). Não há dependência de CDN; o teste `tests/unit/local-extraction.test.ts:140-168` já proíbe `openai|gemini|cdn.jsdelivr|unpkg` no extrator e exige `worker-src 'self' blob:` em `vercel.json`.
- O `item.page` de itens vindos de leitura automática é `>= 1`; `page === 0` significa lançamento manual (`web/src/lib/lab/local-extraction/reviewed-result.ts:203`). Uma foto é a página 1.
- A confiança por item hoje é decidida em `text-parser.ts:108-112`: qualquer `flag` vira `low`; `pdf-text` com unidade vira `high`; todo o resto, inclusive `ocr`, vira `medium` (rótulo "Conferir", `web/src/components/lab/ReviewFields.tsx:14-18`). Logo, OCR já nunca aparece como "Boa leitura".

### 2. Armazenamento da evidência (define o tamanho da story)

O fluxo atual **exige que o original seja um PDF em um path fixo**, em várias camadas:

| Camada | Onde | O que exige |
|---|---|---|
| Uploader | `web/src/components/lab/LaudoUploader.tsx:148` (`file.type !== 'application/pdf'`), `:157-167` (assinatura `%PDF-`), `:316` (`contentType: 'application/pdf'`), `:466` (`accept="application/pdf"`) | PDF, 10 MB (`:152`) |
| Reserva | `web/src/app/api/laudos/reserve/route.ts:61` → RPC `private.reserve_laudo_upload(p_pet_id)` (`supabase/migrations/20260718120000_laudo_upload_reservation.sql:131-230`) | A **reserva** grava `storage_path = clinics/{clinic}/laudos/{laudo}/original.pdf` e `nome_arquivo = 'original.pdf'` (`:205-224`); o navegador **não** escolhe o path (`LaudoUploader.tsx:279-285`); a assinatura da RPC é só `p_pet_id` |
| Bucket | `supabase/migrations/20261118120000_security_audit_total_hardening.sql:135-140` | `laudos`, privado, `file_size_limit = 10485760`, `allowed_mime_types = ARRAY['application/pdf']`. `supabase/config.toml:118` tem `file_size_limit = "10MiB"` global e nenhum bucket `laudos` local (o bucket vem da migration) |
| Policy de `storage.objects` | `20261118120000_…sql:177-214` (`private.can_access_reserved_laudo_object`) usada por `reserved_upload_laudos` (INSERT) e `reserved_read_laudos` (SELECT) (`20260718120000_…sql:424-450`) | O nome do objeto precisa casar `^clinics/<uuid>/laudos/<uuid>/original\.pdf$` e existir uma linha `laudos_pdf` pendente do ator. **Não há policy de UPDATE** (sem `upsert`) |
| CHECK da tabela | `20261118120000_…sql:149-175` (`chk_laudos_pdf_canonical_storage_path`) | para `origem_resultado IN ('pdf_ia','pdf_local')`, `storage_path` é exatamente `clinics/%s/laudos/%s/original.pdf` |
| Claim / save | `private.claim_laudo_ia` vigente em `20261201120500_iter002_review_fixes.sql:359-365` e `save_local_laudo_result` em `20261201120300_iter002_review_and_transactional_results.sql:321-325` | recusam com `path_mismatch` se o path não for o canônico `.pdf` |
| API | `web/src/app/api/laudos/[id]/results-local/route.ts:111-121` (compara `laudo.storage_path` com o path `.pdf`) e `:140-150` (`storage.list` procura o objeto `original.pdf` antes de salvar); `web/src/app/api/laudos/[id]/abandon/route.ts:82` | path `.pdf` e objeto existente |
| IA | `supabase/functions/parse-laudo/index.ts:146` (assinatura `%PDF-`), `:445` e `:516` (`mime_type`/`data:application/pdf`) | PDF |
| Cron | `web/src/app/api/cron/cleanup-storage/route.ts:12-20,54-62` | hoje **não remove nada** (guarda de preservação, ADR-003 §3, nota de contenção) |

**O que o ADR-003 exige sobre o original.** A Opção C (extrair e descartar) é **inadmissível** (§4, "Decisão"); os originais são preservados (§1) e "originais não são alterados; derivados, previews e extrações possuem identidade, hash e proveniência próprios" (§7, invariante 10); validação por magic bytes além do MIME e limites de tamanho/tipo (§9). O ADR descreve o contexto **novo** `exam_ingestion`, e o pipeline legado `laudos_pdf` está sob *preservation hold* (§1, §3); a story usa o ADR como diretriz de evidência, sem migrar para o contexto novo.

**Conclusão.** Guardar a foto **como imagem** exige migration (path, MIME, policy, constraint, reserva, claim, save) e mexe na cadeia do claim de IA da `ITER-002`, ainda não aplicada em produção. Há **um caminho sem migration**: converter a foto em PDF no navegador, antes do upload, preservando a imagem dentro do PDF (a dependência `jspdf` já existe, `web/package.json:49`, usada hoje só em `web/src/lib/lab-free/pdf-export.ts`). As opções estão na decisão D1, com prós, contras e impacto em LGPD e evidência; **esta story não decide a implementação**.

**Ponto de LGPD que vale para as duas opções.** O dono pediu remover metadados EXIF (localização) antes de qualquer upload. Isso significa que **o arquivo guardado nunca é o byte a byte da foto original**: é uma cópia sanitizada. Portanto o ganho de "fidelidade de bytes" da opção B sobre a A é menor do que parece, e o que se chama de evidência passa a ser a imagem sanitizada. O @po e o DPO precisam aceitar isso explicitamente (D1, premissa).

### 3. Relação com a análise por IA

`parse-laudo` só aceita PDF (`index.ts:146`, `:445`, `:516`). Foto guardada como imagem (opção B) **falharia** com erro de PDF inválido. Com a opção A, o arquivo é um PDF válido e a Edge poderia lê-lo tecnicamente, mas **não confirmei** se o provedor lê bem um PDF composto só por imagem. O pedido do dono é explícito: "sem IA". A tela hoje oferece "2. Analisar com IA e gerar tabela" quando há `laudoId` (`LaudoUploader.tsx:609-640`). Se o botão aparecer para laudo vindo de foto, ele gasta tokens com qualidade não medida. Decisão D2 (@po); proposta do @sm: indisponível. Nota: ocultar o botão é só UX; o servidor não sabe que o laudo veio de foto (opção A) e continua autorizando pelo claim.

### 4. CSP e permissões

- CSP (`web/src/lib/security-headers.ts:2`): `img-src 'self' data: blob: https://*.supabase.co https://supabase.com`, `worker-src 'self' blob:`, `connect-src 'self' https://*.supabase.co …`. Pré-visualizar a foto com `URL.createObjectURL` (`blob:`) é permitido por `img-src`; o OCR carrega só de `'self'`. Não há `media-src` (herda `default-src 'self'`); a story não usa `<video>`.
- `Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()` em `web/src/lib/security-headers.ts:12-13` e `web/vercel.json:31-32`.
- **Não confirmado (ponto a verificar pelo @dev em aparelho real):** que `<input type="file" accept="image/*" capture="environment">` abre a câmera nativa com `camera=()`. A expectativa é que a política restrinja a Web API de captura (`getUserMedia`), não o seletor de arquivo que delega ao sistema operacional, mas **não consegui confirmar isso neste ambiente** (sem navegador móvel). A story **não altera** a política. Se a verificação falhar, o @dev para e devolve ao @po: mudar `camera=()` é decisão de segurança com AC próprio (D6).

### 5. Testes existentes onde entram os novos

- Unitários: `web/tests/unit/local-extraction.test.ts` (313 linhas, 13 testes; já está no script `test` de `web/package.json:17`). Tem testes de parser e do payload revisado, e um teste de "fluxo sem provedor" que lê o fonte do componente e do extrator (`:140-168`) e outro que proíbe origem `manual` no fluxo de PDF (`:281`). Os testes novos de lógica pura (assinatura, limites, EXIF, pré-processamento, confiança) entram em arquivo novo `web/tests/unit/photo-intake.test.ts`, registrado no script `test`, e o teste de "provider-free" passa a cobrir os arquivos novos.
- E2E: `web/tests/e2e/local-ocr-assets.spec.ts` (Playwright, sem login) já desenha texto sintético em `canvas` ("Creatinina 2,1 mg/dL") e roda o Tesseract real com os assets same-origin: é o precedente para as imagens sintéticas. `npm run test:e2e:local-extraction` (`web/package.json:33`) executa `scripts/e2e-upload-ia-cycle.mjs --local --local-extraction`, que roda `tests/e2e/local-extraction-auth.spec.ts` e exige Supabase local autenticado (não executável neste ambiente).

### 6. Dependência P0-1

`docs/STATUS.md` §3 (linha 60): P0-1 "Faixa de referência com 'até' vira valor do paciente (`text-parser.ts:127`)", atribuída à Sprint 1, **sem story**. Não reverifiquei a causa; confio no STATUS. Uma foto aumenta a chance de a faixa de referência ser lida junto com o valor. Ver D5.

## Restrições explícitas

- **Nada em produção.** Nenhum agente recebe credenciais de produção. Aplicação só pelo @devops, com runbook ativo em `docs/runbooks/` e confirmação explícita do dono (invariante 6).
- **Sem IA, sem OCR em servidor, sem terceiros.** A imagem só sai do aparelho como o arquivo guardado em Storage (mesmo caminho do PDF) depois de o usuário pedir o envio. Nenhuma biblioteca, fonte ou asset carregado de CDN externo.
- **Nenhum analito novo, nenhuma alteração** em faixas de referência, unidades canônicas ou `parameter-catalog.ts` (Sprint 1).
- **Migrations append-only** com `supabase/migration-integrity.json` atualizado e `npm run check:migrations` verde, **se** a D1 escolher a opção B; pgTAP para toda policy/RPC nova. Não editar migration existente.
- **Tenancy por clínica** (invariante 2). **Service role só depois de autorizar** (invariante 3). O path de Storage continua gerado no servidor; o navegador nunca o escolhe.
- **Sem PII** em logs, eventos e relatórios (invariante 7): nada de nome de arquivo, bytes, texto de OCR, EXIF ou coordenadas.
- Calculadoras e tabelas clínicas não são tocadas.
- `git push`/PR só com o @devops; gate final com o @qa.
- **Sem promessa de acurácia** em código, interface, testes ou docs: não existe medição da taxa de acerto do leitor local (`docs/STATUS.md`).
- `web/AGENTS.md`: o Next.js 16 difere do que se conhece; consultar `web/node_modules/next/dist/docs/` antes de escrever código de rota/página.

## Dependências

- **D1** (armazenamento da evidência) é **bloqueante**: define se há migration e quem executa. A story não vai para `Ready` sem a D1.
- **D2** (IA para laudo de foto), **D3** (HEIC) e **D5** (P0-1) são do @po; **D4** é do @architect.
- Se a D1 = B: `ITER-002` e `ITER-002.1` (Done, **ainda não aplicadas em produção**) alteram a cadeia de `claim_laudo_ia`/`save_local_laudo_result`; qualquer migration nova da B nasce depois de `20261201120500_iter002_review_fixes.sql` e entra na mesma janela de deploy, em ordem.
- Sem dependência de Sprint 1 para **desenvolver**; o risco da P0-1 está em D5.
- Sem `accumulated-context.md` no repositório (busca feita); a coerência entre stories foi conferida lendo `ITER-002.1`, `LAB-ING-001` e `LAB-EVO-001`.

## Critérios de aceitação

Cada critério indica a origem: **[Dono]** pedido de 2026-12-01; **[ADR-003]**; **[INV n]** invariante n de `.claude/CLAUDE.md`; **[Código]** restrição técnica verificada (arquivo:linha no Contexto).

### Entrada

1. **Duas formas de entrada de imagem, sem alterar a do PDF.** O uploader oferece, além do PDF, (a) escolher uma imagem do dispositivo e (b) tirar a foto pela câmera nativa do celular (`<input type="file" accept="…" capture="environment">`, sem `getUserMedia`). O fluxo de PDF (`accept="application/pdf"`, `LaudoUploader.tsx:466`) segue idêntico. [Dono]; [Código: `LaudoUploader.tsx:466`]
2. **Tipos aceitos decididos pela assinatura, não pela extensão nem pelo MIME declarado.** Aceita JPEG (`FF D8 FF`) e PNG (`89 50 4E 47 0D 0A 1A 0A`) conferidos nos primeiros bytes (função pura). Arquivo com `type` de imagem e assinatura diferente é recusado; HEIC/HEIF (caixa `ftyp` com marca `heic`, `heix`, `mif1` etc.), GIF, WebP, SVG, PDF no controle de imagem e qualquer outro tipo são recusados com mensagem própria e orientação (por exemplo, para HEIC, mudar o iPhone para "Mais compatível" ou exportar em JPEG). HEIC fora do escopo conforme D3. [Dono]; [ADR-003 §9: "validação por magic bytes além de MIME"]; [Código: espelha `LaudoUploader.tsx:157-167`]
3. **Limites de tamanho e de dimensões.** Tamanho máximo de 10 MB (igual ao do PDF, `LaudoUploader.tsx:152` e bucket `10485760`). Dimensões mínima e máxima em pixels lidas do cabeçalho (JPEG SOF, PNG IHDR) **antes** de decodificar a imagem inteira; acima do máximo, recusar com mensagem (proteção contra imagem gigante comprimida) ou reduzir conforme definir o @dev e documentar; as constantes ficam no código, com nome, e nos testes. Imagem corrompida ou truncada é recusada sem travar a tela. [ADR-003 §9: limites de tamanho/tipo]; [INV 7 não vazar conteúdo em erro]; [Código: limite do bucket]
4. **Metadados removidos antes de qualquer upload.** A imagem que sai do navegador (para OCR, exibição e Storage) não contém EXIF, XMP, IPTC nem coordenadas GPS, e a orientação EXIF já está aplicada nos pixels. Teste executa a lógica com um JPEG **sintético** que contém EXIF com GPS fictício e orientação diferente de 1 e prova: nenhum segmento de metadado no resultado e orientação correta. Se a D1 = A, o teste também prova que os metadados **não** sobrevivem dentro do PDF gerado (ponto a verificar: se a biblioteca embute o fluxo JPEG como está, os metadados iriam junto). [Dono]; [LGPD, abertura do `CLAUDE.md`]
5. **A imagem não vai a terceiros.** Nenhuma requisição leva a imagem, o texto do OCR ou o resultado a outro host além do próprio Storage do Supabase, no mesmo envio manual que o PDF usa; assets do OCR e do pré-processamento são same-origin; nenhuma dependência nova carregada de CDN; a CSP (`security-headers.ts:2`) não é afrouxada. O teste "fluxo sem provedor" (`local-extraction.test.ts:140`) passa a incluir os arquivos novos e proíbe `openai|gemini|cdn.jsdelivr|unpkg`. [Dono]; [Código]

### Pré-processamento

6. **Pré-processamento simples, só no navegador, só para o OCR.** Aplica escala de cinza, ajuste de contraste e correção de inclinação sobre uma cópia derivada, usada apenas como entrada do OCR. A imagem pré-processada **não** é gravada como evidência nem exibida como se fosse o original (o que o usuário vê e o que fica guardado é a imagem sanitizada da D1). [Dono]; [ADR-003 §7 inv. 10: derivados têm identidade própria]
7. **Funções puras, testáveis e com saída segura.** Escala de cinza, contraste e estimativa de inclinação operam sobre um buffer de pixels (sem depender de `canvas` para serem testadas em `node:test`). Se a inclinação não puder ser estimada com segurança, ou exceder o intervalo que o @dev definir e documentar, a imagem **não** é rotacionada e o fluxo continua (sem erro). Testes com buffers sintéticos provam: tons de cinza corretos, contraste monotônico sem saturar tudo, inclinação sintética conhecida estimada dentro da tolerância documentada, imagem sem texto/uniforme não gira. [Dono]; [restrição de teste da `ITER-002.1`: testar lógica executando-a]
8. **Mesmo OCR e mesmo parser.** Existe uma função de extração a partir de imagem que devolve o **mesmo** `LocalExtractionDraft` (`types.ts:36-44`) com `pageCount = 1` e `item.page = 1`, reutilizando worker `por`, `LSTM_ONLY`, assets same-origin, `AbortSignal` (cancelar encerra o worker) e progresso do extrator de PDF (extrair o trecho comum em vez de duplicá-lo). Reaproveita `parseLocalLabText`; **não** altera `parameter-catalog.ts`, faixas de referência nem unidades canônicas. [Dono]; [Código: `pdf-extractor.client.ts:121-175`; `reviewed-result.ts:203`]
9. **Limite de pixels para o OCR no celular.** A imagem entregue ao OCR respeita um teto de pixels documentado (referência: `MAX_CANVAS_PIXELS = 2_500_000` no PDF, `pdf-extractor.client.ts:9`), reduzindo a escala quando necessário, e libera `canvas`/blob depois de usar. Falha de memória ou de decodificação vira mensagem para o usuário, não tela travada. [Código]; ponto a verificar em aparelho real (limites de `canvas` do iOS Safari não confirmados)

### Revisão humana

10. **Mesma revisão obrigatória do PDF; nada vai à evolução sem confirmação.** Os valores extraídos da foto passam por `LocalExtractionReview` com o mesmo gate: confirmação explícita do veterinário (caixa de conferência) e botão de salvar desabilitado sem ela (`LocalExtractionReview.tsx:272-291`); nenhum valor pré-preenchido é gravado sem aparecer na revisão; o texto da confirmação passa a falar da **foto** (hoje diz "comparando com o PDF original", `:274`). Alterar um valor continua desmarcando a confirmação (`:55`). A gravação continua por `results-local` → `save_local_laudo_result`. [Dono]; [ADR-003 §11 confirmações humanas]; [Código]
11. **A origem "foto" fica visível e rastreável.** O cabeçalho da revisão mostra que a leitura veio de **foto** (hoje distingue só "OCR local" e "texto do PDF", `:228`), com aviso fixo de que a leitura de foto erra mais (dígito trocado, vírgula perdida) e deve ser conferida número a número. Como a origem é registrada no resultado salvo é a decisão D4. [Dono]; [ADR-003 §1: proveniência]
12. **A imagem aparece ao lado dos valores.** Durante a revisão, a imagem sanitizada (cópia local, `blob:`) fica visível junto aos valores, com forma de ampliar e de abrir em outra aba, texto alternativo, e a URL é revogada ao trocar o arquivo ou ao desmontar (como `LaudoUploader.tsx:203-207`). Em tela estreita, a imagem não esconde os campos. [Dono]; [Código: CSP permite `blob:` em `img-src`]
13. **Baixa confiança sinalizada, só com dado confirmado.** Confirmado no código instalado: `Word.confidence` existe no `tesseract.js` 7.0.0 (`index.d.ts:203-210`), mas `recognize` entrega só `text` por padrão (`createWorker.js:168-170`); as palavras só vêm se a chamada pedir `blocks` (`index.d.ts:77`). O @dev **primeiro verifica**, com uma imagem sintética, que `blocks` traz palavras com `confidence` numérica. Se confirmar, o item cujas palavras do valor ficam abaixo de um limiar documentado recebe confiança `low` e o rótulo "Revisão necessária" (já existe, `ReviewFields.tsx:14-18`); a confiança de foto **nunca sobe** acima de `medium` (padrão atual de OCR, `text-parser.ts:108-112`). O limiar **não é calibrado**: é uma constante nomeada, não vira promessa de acurácia. Se não confirmar, todos os itens de foto ficam em `medium` ("Conferir") e a limitação é registrada no Dev Agent Record. Teste executa a função pura que mapeia confiança de palavras para o nível do item. [Dono: "avaliar sinalizar baixa confiança"]; [Código]
14. **Nenhuma regressão no fluxo de PDF e de lançamento manual.** Os testes existentes de extração local continuam passando sem alteração de expectativa; a origem `manual` continua proibida no fluxo automático (`local-extraction.test.ts:281`). [Código]

### Evidência e gravação (depende da D1)

15. **A evidência da foto é preservada e recuperável, sem descarte.** Depois do envio, a imagem sanitizada fica em Storage privado da clínica, recuperável por membro autorizado por link assinado (como `revisao/page.tsx:56-61`), e `results-local` só grava depois de confirmar que o objeto existe (`route.ts:140-150`). Nada remove o objeto (o cron é guarda sem mutação, `cleanup-storage/route.ts:54-62`). Conforme a D1: **A** (PDF com a imagem dentro, sem migration): o objeto segue `original.pdf` e os gates de path, bucket e policy continuam como estão. **B** (imagem nativa): migrations novas (bucket MIME, função de policy, constraint de path, reserva, claim e save) e pgTAP; ver D1. [ADR-003 §1, §4 Opção C inadmissível, §7 inv. 7 e 8]; [Código]
16. **Autorização e tenancy intactas.** O path continua gerado pelo servidor na reserva; `upsert: false`; sem policy de UPDATE; tipo/tamanho conferidos no servidor pelo bucket; autoridade só por membership ativa da clínica. Se a D1 = B, as policies e RPCs novas têm FORCE RLS preservado, não autorizam por `profiles.role`, e o pgTAP prova a recusa a membro de outra clínica. [INV 2, INV 3]; [Código]
17. **IA conforme a D2.** Com a proposta do @sm (D2 = indisponível), laudo vindo de foto **não** mostra "Analisar com IA" e explica que a leitura de foto é gratuita e local; o fluxo de foto nunca invoca `parse-laudo` (teste prova que o componente do fluxo de foto não referencia a invocação). O botão ocultado é só UX; nenhuma regra de cota ou claim muda. Se o @po decidir o contrário, este AC é reescrito antes de `Ready`. [Dono: "sem IA"]; [Código: `parse-laudo/index.ts:146`]
18. **Permissões do navegador inalteradas.** `Permissions-Policy` (`camera=()`) e a CSP **não** são alteradas por esta story. O @dev verifica em Chrome Android e Safari iOS reais que o `input capture` abre a câmera nativa e registra o resultado no Dev Agent Record. Se não abrir, a escolha de arquivo continua funcionando (o usuário tira a foto pelo app de câmera e a seleciona) e o @dev devolve o ponto ao @po (D6) em vez de afrouxar a política. [Código: `security-headers.ts:12-13`; `vercel.json:31-32`]

### Qualidade, privacidade e acessibilidade

19. **Imagens sintéticas de teste, sem dado real.** Um conjunto pequeno e versionado de imagens geradas por script ou por `canvas` (precedente: `local-ocr-assets.spec.ts`), com nomes e valores fictícios: texto nítido; texto inclinado; baixo contraste; ruído; JPEG com EXIF/GPS fictício; arquivo corrompido; assinatura trocada; dimensões acima do limite. Os testes afirmam **comportamento** (validação, sanitização, limites, fluxo até a tela de revisão, nenhuma gravação sem confirmação) e **não** afirmam taxa de acerto do OCR. [Dono]; [INV 7: sem dado real]
20. **Sem promessa de acurácia.** Nenhum texto de interface, documentação ou teste afirma que a leitura da foto é precisa ou confiável. Fica registrado em "Fora de escopo" que a medição com laudos reais é story própria e depende de o dono fornecer laudos anonimizados. [Dono]; [`docs/STATUS.md`: sem medição]
21. **Sem PII em logs e eventos.** Nenhum log, evento, telemetria ou mensagem de erro contém nome do arquivo, bytes, texto do OCR, metadados da imagem ou coordenadas; erros usam códigos fixos. Teste executa os caminhos de erro (arquivo inválido, corrompido, cancelamento) e prova que a mensagem e o que se loga não contêm o nome do arquivo de entrada. [INV 7]
22. **Acessibilidade mínima do novo controle.** Os controles de escolher imagem e de tirar foto têm rótulo acessível visível, operam por teclado (Enter/Espaço, foco visível), e cada mensagem de erro de validação fica associada ao controle (`role="alert"` ou `aria-describedby`) e é anunciada. Alvo de toque mínimo como no restante do uploader (`min-h-11`). Sem ampliar o escopo da Sprint 5. [Dono]; [`LaudoUploader.tsx:449-457`]
23. **Gates e QA.** `npm run lint`, `npm run typecheck`, `npm test` (testes novos no script `test`), `npm run build`, `npm run check:migrations` (manifesto inalterado se D1 = A; atualizado se D1 = B) e, se houver migration, `supabase db reset --local --no-seed` e `supabase test db --local` passam. O @qa registra o veredito em QA Results. Se a D1 = B, há runbook de aplicação em `docs/runbooks/` antes de qualquer produção. [INV 6]; [Constituição, art. V]

## Definição de pronto

- AC1 a AC23 atendidos e evidenciados (saída dos gates, nomes dos testes, resultado do teste em aparelho real do AC18) no Dev Agent Record.
- D1, D2, D3, D4 e D5 registradas pelos responsáveis **antes** de `Ready`; D6 registrada pelo @dev.
- Nenhum valor de referência, unidade canônica ou analito alterado (revisão do `git diff` pelo @qa).
- `@qa *qa-gate` com veredito PASS/CONCERNS/WAIVED; só então o @qa move o Status para `Done`.
- **Aplicação em produção não faz parte do Done.** Fica com o @devops, pelo runbook e com confirmação do dono.

## Fora de escopo

- **Medição da taxa de acerto** do leitor local com laudos reais: story própria; depende de o dono fornecer laudos anonimizados.
- **HEIC/HEIF** (conforme D3), WebP, GIF, vários arquivos por laudo, várias páginas em fotos, colagem de duas fotos.
- **IA sobre foto**, OCR em servidor, serviços de OCR de terceiros, segmentação automática da página ou recorte inteligente de tabela, correção de perspectiva (apenas inclinação, que o dono aprovou).
- Qualquer alteração em `parameter-catalog.ts`, faixas de referência, unidades canônicas, novos analitos (Sprint 1).
- Correção do defeito P0-1 (`text-parser.ts`, Sprint 1; ver D5).
- Mudança de `Permissions-Policy`, CSP ou de qualquer header (ver D6).
- Câmera ao vivo com `getUserMedia` e visor próprio.
- Migrar para o bounded context `exam_ingestion` da `LAB-ING-001`; conectores; fila de revisão administrativa.
- Política de retenção e purge dos originais (DPO/ADR-003 §13).
- Exames de imagem diagnóstica (ultrassom, radiografia): esta story é de **laudo laboratorial** fotografado.
- Aplicar migration, deploy ou configuração em produção.

## Decisões em aberto

| # | Decisão | Quem decide | Opções (resumo) | Bloqueia |
|---|---|---|---|---|
| D1 | Como guardar a evidência da foto | @architect e @data-engineer opinam; @po decide; DPO/dono confirma a premissa de EXIF | **A.** converter a foto sanitizada em PDF no navegador e enviar como `original.pdf`. **B.** guardar a imagem como imagem (migration). **C.** não guardar. Detalhe abaixo | `Ready` e o tamanho da story |
| D2 | O botão "Analisar com IA" fica indisponível para laudo vindo de foto? | @po | **Proposta @sm: indisponível** (pedido "sem IA"; custo e qualidade não medidos; na B a Edge recusaria de qualquer forma). Alternativa: disponível, só com a opção A, assumindo o custo e a qualidade da leitura de PDF só-imagem **não verificada** | AC17 |
| D3 | HEIC/HEIF do iPhone entra? | @po | **Proposta @sm: fora de escopo.** Evidência: não há decodificador HEIC nas dependências (`web/package.json`; busca por `heic` sem resultado) e adicioná-lo seria dependência nova (WASM) com revisão de segurança; o navegador do iPhone pode entregar JPEG no seletor, **não confirmado aqui**; a assinatura HEIC é recusada com orientação (AC2). Alternativa: story seguinte com decodificador same-origin | AC2 |
| D4 | Como a origem "foto" é registrada no resultado salvo | @architect (com @dev) | Reaproveitar `source: 'ocr'` (nada muda) **ou** novo valor (por exemplo `'ocr-photo'`). O novo valor passa por `parseSource` (`reviewed-result.ts:33-38`), `canonical-observation.ts` e `transform-laudo-data.ts` (todos aparecem na busca por `pdf-text`); **não achei validação desse valor em SQL** (a busca por `pdf-text` em `supabase/` não retornou arquivo), mas não li todas as versões de `save_local_laudo_result`. O @dev confirma antes de implementar | AC11 (registro) |
| D5 | A P0-1 bloqueia esta story? | @po | **(i)** bloqueia a liberação (merge/produção) até a correção da Sprint 1; **(ii)** não bloqueia, porque a revisão humana é obrigatória, e o AC11 já avisa que foto erra mais; **(iii)** bloqueia só o `Done` de produção. Proposta do @sm: desenvolver em paralelo e **não liberar em produção** antes da P0-1 | Liberação |
| D6 | Verificação de `camera=()` com `capture` (AC18) | @dev verifica; segurança revisa se for preciso mudar | Se funcionar, nada muda. Se não, mudança de política vira AC próprio, revisado por segurança | AC18 |

### Detalhe da D1

**Premissa comum às três opções (EXIF).** Para atender "remover EXIF antes de qualquer upload", o que se guarda é uma **cópia sanitizada** (re-encode ou remoção de segmentos), não o arquivo original da câmera. Isto relativiza a diferença de "fidelidade de bytes" entre A e B e conflita com a leitura literal do ADR-003 (inv. 10: originais não são alterados; derivados com identidade e proveniência próprias). O @po/dono/DPO devem aceitar que a "evidência" desta story é a imagem sanitizada, e o registro de proveniência (que o arquivo é derivado de foto) é o D4.

**Opção A, converter a foto em PDF no navegador (sem migration).**
- Prós: nenhuma migration; reserva, bucket (`application/pdf`), policy, CHECK de path, `claim_laudo_ia`, `save_local_laudo_result`, `results-local`, `abandon` e a página de revisão seguem iguais; o PDF resultante é lido pelo mesmo visualizador/`createSignedUrl`; menor raio de impacto sobre a cadeia de IA da `ITER-002` ainda não aplicada; entrega mais rápida.
- Contras: o objeto guardado é um **derivado** (foto reempacotada), com hash diferente do da foto; a reserva grava `nome_arquivo = 'original.pdf'` e a origem como `pdf_local`, então **o banco não distingue "foto" de "PDF"** (a proveniência só existiria no JSON do resultado, D4); depende de `jspdf` no cliente (peso no bundle e comportamento de embutir JPEG **não verificados**; risco de os metadados irem junto, AC4); a Edge de IA, tecnicamente, passaria a receber esse PDF (D2).
- LGPD/evidência: EXIF removido, minimização atendida; evidência = PDF sanitizado derivado; rastreabilidade de que veio de foto fraca no banco.

**Opção B, guardar a imagem como imagem (migration).**
- Prós: o objeto é uma imagem de verdade (visualizador nativo, sem PDF de embrulho); o tipo pode ser distinguido no banco (nome/extensão/origem) e a proveniência fica explícita.
- Contras: **migration obrigatória** e várias camadas: `allowed_mime_types` do bucket (`20261118120000_…sql:135-140`), regex e função da policy (`:177-214`), `chk_laudos_pdf_canonical_storage_path` (`:149-175`), `reserve_laudo_upload` (assinatura só com `p_pet_id`, `20260718120000_…sql:131-230`), `claim_laudo_ia` (`20261201120500_…sql:359-365`), `save_local_laudo_result` (`20261201120300_…sql:321-325`), as rotas `results-local` e `abandon`, a página de revisão e o uploader; manifesto de integridade e pgTAP; **toca a cadeia do claim de IA ainda não aplicada em produção** (precisa ordem e janela de deploy conjuntas); a Edge de IA recusa imagem (`index.ts:146`); a fidelidade de bytes continua relativizada pelo EXIF; mais execução do @data-engineer e revisão do @architect.
- LGPD/evidência: igual à A quanto ao EXIF; melhor proveniência no banco; maior superfície de mudança em tabela clínica e policy de Storage (revisão de segurança necessária).

**Opção C, não guardar a foto (só os valores).** Listada por completeza e **não recomendada**: contraria o ADR-003 (§4, Opção C inadmissível) e exigiria alterar `results-local` (que exige o objeto, `:140-150`) e `save_local_laudo_result` (migration), perdendo a evidência para conferência futura.

**Leitura do @sm sobre o tamanho (não é decisão):** a opção A é a de menor mudança, mas a que menos distingue a origem; a B é a mais fiel ao tipo de arquivo, mas a mais cara e a que mais mexe no que já está em validação. A escolha cabe ao @architect/@data-engineer e ao @po.

## Tasks / Subtasks

### @po / @architect / @data-engineer
- [ ] Decidir D1 (e a premissa de EXIF), D2, D3, D4 e D5; registrar na seção "Decisões em aberto"; validar a story (`*validate-story-draft`) e mover para `Ready`
- [ ] Se D1 = B: @data-engineer propõe o desenho das migrations (bucket, policy, constraint, reserva, claim, save) e o @architect valida

### @dev
- [ ] Verificar em aparelho real a câmera com `capture` e `camera=()` (AC18) e a existência de `blocks`/`confidence` por palavra (AC13); registrar no Dev Agent Record
- [ ] Validação por assinatura, tamanho e dimensões (funções puras) + testes (AC2, AC3)
- [ ] Sanitização de metadados e aplicação da orientação + teste com JPEG sintético com EXIF/GPS fictício (AC4)
- [ ] Pré-processamento (cinza, contraste, inclinação) em funções puras + testes (AC6, AC7, AC9)
- [ ] Extrator de imagem reutilizando o worker e o parser; extrair o trecho comum do `pdf-extractor.client.ts` (AC8)
- [ ] Controles de entrada no uploader (imagem e câmera), acessíveis (AC1, AC22)
- [ ] Revisão com origem "foto", aviso, imagem ao lado dos valores e confiança por palavra (AC10 a AC13)
- [ ] Gravação conforme a D1 (A: conversão para PDF + teste de que o metadado não sobrevive; B: junto com o @data-engineer) (AC15, AC16)
- [ ] Indisponibilizar IA para laudo de foto conforme D2 (AC17)
- [ ] Imagens sintéticas, testes e E2E sem dado real; testes no script `test` de `web/package.json` (AC19, AC21)
- [ ] `npm run lint`, `typecheck`, `test`, `build`, `check:migrations` (AC23)

### @data-engineer (somente se D1 = B)
- [ ] Migrations append-only + `supabase/migration-integrity.json` + pgTAP (Clínica A x Clínica B, MIME, path) (AC15, AC16, AC23)

### @qa
- [ ] Executar os gates e conferir AC1 a AC23 com evidência de **execução**, não de regex; revisar ausência de PII e a ausência de promessa de acurácia
- [ ] `*qa-gate` e veredito em QA Results

### @devops
- [ ] Após o gate: commit/push/PR; aplicação em produção só pelo runbook e com confirmação do dono

## Riscos

- **Acurácia desconhecida do OCR em foto** (sombra, reflexo, ângulo, desfoque, tela moiré). Mitigação: revisão obrigatória, origem visível, imagem ao lado, aviso fixo, nenhuma promessa (AC10 a AC13, AC20).
- **Dígito trocado ou vírgula perdida passa na revisão** por pressa do usuário. Mitigação: a confirmação é explícita e a leitura de foto nunca sobe de "Conferir" (AC13); sem automatismo.
- **P0-1** agrava com foto (faixa de referência lida como valor). Mitigação: D5.
- **EXIF/GPS vazando** para Storage ou dentro do PDF (opção A). Mitigação: AC4 com teste executável.
- **Memória e tempo em celulares** com fotos de 12 MP ou mais. Mitigação: AC3 e AC9 (limites e redução); Tesseract é lento em aparelho modesto, e já há aviso de demora no fluxo de PDF (`LocalExtractionReview.tsx:213`).
- **Câmera bloqueada por `camera=()`** (não confirmado). Mitigação: D6; a escolha de arquivo continua funcionando.
- **Migration na cadeia do claim ainda não aplicada em produção** (opção B). Mitigação: ordem de migrations e janela de deploy conjunta com `ITER-002`/`ITER-002.1`.
- **Evidência é derivado, não o original** (relativização do ADR-003 inv. 10). Mitigação: premissa explícita da D1 e proveniência (D4).
- **Biblioteca de PDF no cliente** (opção A): peso do bundle e comportamento de embutir JPEG não verificados. Mitigação: verificação no AC4 e medição do tamanho do bundle no `build`.
- **Confusão com `LAB-ING-001`** (contexto `exam_ingestion` separado). Mitigação: nota de escopo no topo; esta story não usa o contexto novo.
- **Sem medição de qualidade.** Mitigação: story própria com laudos anonimizados do dono.

## Complexidade

- **Sem migration (D1 = A): M**, 3 a 4 dias de agente: entrada e validação, sanitização, pré-processamento em funções puras com testes, extrator de imagem reaproveitando o do PDF, revisão com imagem e origem, conversão para PDF, imagens sintéticas e E2E.
- **Com migration (D1 = B): L**, 6 a 8 dias somando @dev e @data-engineer: tudo acima, mais migrations de bucket/policy/constraint/reserva/claim/save, manifesto, pgTAP, ajuste de `results-local`, `abandon` e da página de revisão, runbook e coordenação com a janela de deploy da `ITER-002`.
- Valor de negócio: o veterinário que só recebe o exame como foto deixa de digitar do zero e continua sem custo por uso; o risco principal é de qualidade e de privacidade, não de volume de código.

## Dev Agent Record

_(a preencher pelo @dev: decisões D4 e D6, verificações do AC13 e do AC18, evidências dos gates)_

## File List

| Arquivo | Ação | Autor |
|---|---|---|
| `docs/stories/LAB-ING-002.entrada-por-foto.md` | criado | @sm |

## QA Results

_(a preencher pelo @qa)_

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-01 | 0.1.0 | Rascunho (`Draft`): story aberta por pedido do dono, antecipando o candidato "foto do laudo pela câmera" da Sprint 8; investigação de OCR, armazenamento, CSP, IA e testes; decisões D1 a D6 em aberto | @sm (River) |
