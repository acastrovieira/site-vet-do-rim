# REL-FIX-049 — Revisão do laudo lido pela IA: se o link do PDF original não puder ser gerado, a página avisa e registra só o código do erro

**Status:** Done (2026-12-08; mesclada pelo PR #113, merge `cea530f`; gate do `@qa` PASS; CI do PR: run `47990133925` (`pull_request`, cabeça `d643dbc`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2086 testes, `src/lib/**` 94.94%, 94.38% e 95.04% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.64% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** correção pequena de página (aviso visível + log) + testes (SDC) · **Data:** 2026-12-08
**Origem:** item **B-57** de `docs/plano-conclusao-2026-12.md:117` (origem: D6 (ii) da `REL-FIX-018`, `docs/stories/REL-FIX-018.falha-do-storage-no-results-local-vira-503-e-nao-pdf-nao-confirmado.md:269-271`).
**Executor:** `@dev` (função, componente, página e testes) e `@qa` (mutações e gate) · **Estimativa:** **0,4 d** (D7 do `@po`: D3 = opção A, execução da página real com suporte de teste novo; a linha B-57 dizia 0,25 d; palpite, não medido).
**Dependência:** `REL-FIX-045` (B-58), Done e no `main` (`safeLogCode` em `web/src/lib/safe-log-code.ts`, PR #109). A linha B-57 diz "Dependência: —"; hoje a dependência existe e está satisfeita. Árvore do levantamento: `main` em `9fdbaf9`, Node 22.23.5.
**Numeração:** `REL-FIX-049` indicada pelo orquestrador.
**Sem banco, sem migration, sem rota, sem E2E.** Muda `web/src` (um arquivo novo em `src/lib/lab`, um componente novo, uma página) e `web/tests/unit`. **Muda texto visível** (um aviso novo na tela de revisão): texto proposto em "Desenho", decisão do `@po` em D1.

## Problema

### Em linguagem simples (para o dono)

Quando a IA lê um laudo e o laudo fica "aguardando revisão", o veterinário abre a tela de revisão para conferir os valores lidos. Nessa tela existe o botão **"Abrir PDF original para conferir"**, que abre o PDF em outra aba por um link temporário (vale 5 minutos). Para gerar esse link, a página pede ao armazenamento de arquivos (o *storage*) um endereço assinado.

Se o armazenamento falhar nesse pedido, hoje acontece **só isto: o botão some**. A tela não diz nada e o servidor não escreve nada no registro (log). Quem revisa vê uma tela que parece normal, sem botão de PDF, e não tem como saber que o PDF existia e não pôde ser aberto. Pode confirmar a revisão sem ter conferido os valores com o original, sem saber que isso aconteceu. E quem cuida do sistema também não fica sabendo: não há linha no log para procurar.

A correção é pequena: a página continua funcionando exatamente como hoje, mas, nesse caso, mostra um aviso curto no lugar do botão ("não foi possível abrir o PDF original agora; recarregue a página") e o servidor escreve **uma linha no log só com o código do erro** (sem caminho do arquivo, sem identificador de laudo ou de paciente, sem a mensagem do erro).

### No código (conferido em `9fdbaf9`)

- `web/src/app/lab/pacientes/[petId]/laudos/[laudoId]/revisao/page.tsx:54-62`:
  ```ts
  let pdfUrl: string | null = null
  if (laudo.status === 'aguardando_revisao' && laudo.storage_path) {
    const { data: signed } = await supabase.storage
      .from('laudos')
      .createSignedUrl(laudo.storage_path, 300)
    pdfUrl = signed?.signedUrl ?? null
  }
  ```
  Só `data` é lido; o `error` nem é declarado. O comentário de `:54-55` ("se falhar, a página segue sem link") registra a decisão antiga. Erro, `data` nulo e `data` sem `signedUrl` colapsam em `pdfUrl = null`.
- `:92-102`: `{pdfUrl && ( <a href={pdfUrl} target="_blank" rel="noopener noreferrer" ...>Abrir PDF original para conferir</a> )}`. Sem `pdfUrl`, nada é renderizado no lugar. `:103`: `<AiReviewStandalone ... />` renderiza igual, com ou sem link.
- A página é um server component sem `try/catch` nem `console` (nenhum log hoje). O arquivo não tem teste: `grep -rn "revisao/page\|revisao" web/tests` só acha menções a `aguardando_revisao` e a `docs/stories/REL-FIX-027...`; **nenhum teste importa, renderiza ou lê o fonte desta página**.
- O valor do erro vem do `@supabase/storage-js` 2.105.4 (`web/node_modules/@supabase/storage-js/dist/index.mjs`): `createSignedUrl` (`:1011-1023`) roda dentro de `handleOperation` (`:471-486`), que devolve `{ data: null, error }` para qualquer `StorageError` (e **relança** o que não for `StorageError`). `handleError` (`:308-321`) monta `StorageApiError` com `statusCode = err?.statusCode || err?.code || status + ""` (texto vindo do JSON da resposta, sem forma garantida; é a mesma origem da `REL-FIX-045`) e, para falha de rede (sem `json()`), `StorageUnknownError`, **sem `statusCode`** (o log sairia `UNKNOWN`).

## Reprodução por execução (2026-12-08, Node 22.23.5, `9fdbaf9`)

Scripts e saídas em `/tmp/claude-0/s/933048846366/scratchpad/sm-b57/` (`hooks.mjs`, `stub-*.mjs`, `repro.mjs`, `repro2.mjs`, `repro-before.out`, `repro2-before.out`). **A página real** (`page.tsx` do worktree, transpilada em memória pelo `typescript` do `web/node_modules`) foi executada e renderizada com `react-dom/server` (`renderToStaticMarkup`). Só quatro módulos foram trocados por stubs: `@/lib/server-lab-context` (devolve uma clínica e um cliente Supabase simulado), `@/components/lab/AiReviewStandalone` (cliente; renderiza nada), `next/navigation` e `next/link`. O `createSignedUrl` simulado devolve o que a linha da tabela diz; `console.error/warn/log/info` foram capturados. Dados sintéticos; nada foi alterado no worktree.

### 1. O que a página renderiza e o que vai ao log hoje (`status: aguardando_revisao`, `storage_path` presente)

| Retorno simulado de `createSignedUrl` | Chamadas | Botão "Abrir PDF original para conferir" | Aviso | Log |
|---|---|---|---|---|
| `{ data: { signedUrl }, error: null }` (sucesso) | 1 | **sim** (`<a href="<url>" target="_blank" rel="noopener noreferrer">`) | não | nenhum |
| `{ data: null, error: { name: 'StorageApiError', statusCode: '500' } }` | 1 | **não** | **não** | **nenhum** |
| `{ data: null, error: { message } }` (sem `statusCode`) | 1 | não | não | **nenhum** |
| `{ data: null, error: null }` | 1 | não | não | **nenhum** |
| `{ data: {}, error: null }` (sem `signedUrl`) | 1 | não | não | **nenhum** |

No caso de erro, o HTML inteiro é só o link "Laudos do paciente", o título e a linha "arquivo · enviado em"; **nada** no lugar do botão. Confirmado: o defeito existe como a linha B-57 descreve.

### 2. Casos de borda da mesma página (`repro2-before.out`)

| Situação | Chamadas a `createSignedUrl` | Resultado |
|---|---|---|
| `createSignedUrl` **rejeita** (lança) | 1 | a página **lança** (`fetch failed`); sem `error.tsx` em `web/src/app/lab` (só `loading.tsx`), o erro sobe ao limite de erro do Next. Fora do escopo (ver "Fora de escopo"). |
| `status: concluido` | **0** | sem botão e sem aviso (a página mostra "Este laudo já foi revisado..."). Correto como está. |
| `aguardando_revisao` com `storage_path: null` | **0** | sem botão e sem aviso. Hoje a coluna é `NOT NULL` (`supabase/migrations/20260531000000_full_schema_setup.sql:147`); o `| null` do tipo local (`page.tsx:40`) é só cautela. Fora do escopo. |

### 3. Existe teste da página? Como testar

**Não existe.** Maneiras de testar, com os limites de cada uma:

1. **Função extraída** (`src/lib/lab/laudo-pdf-link.ts`, proposta): recebe o `storage` e o caminho, devolve `{ status: 'ready', url }` ou `{ status: 'unavailable' }` e faz o log. Roda com `node:test` puro, sem harness; entra no piso de `src/lib/**`. **Limite:** não prova que a página usa a função nem que mostra o aviso.
2. **Componente do aviso** (`src/components/lab/PdfOriginalIndisponivelAviso.tsx`, proposta): renderizado com `carregarTsx` e `renderizar` de `web/tests/unit/support/render/render.ts` (React real, HTML estático), como o `LaudoIlegivelAviso` em `web/tests/unit/lab-laudo-ilegivel-aviso.test.ts:100-134`. **Limite:** não prova onde a página o coloca.
3. **Guardrail de fonte da página** (precedente: `lab-laudo-ilegivel-aviso.test.ts:166-173`, que lê `pacientes/[petId]/page.tsx` e confere uma única linha de uso): barato, mas é **texto**, não execução (um `if` errado passa).
4. **Execução da página real**, como na reprodução acima: precisa de um carregador de módulos de teste que troque os quatro módulos citados. O `render-hooks.mjs` atual **não** troca módulos (só resolve `@/` e transpila `.tsx`); o `route-module-hooks.mjs` troca `@/lib/supabase/server`, `@/lib/supabase/service` e `next/headers`, mas não `@/lib/server-lab-context`, `next/navigation` nem `next/link`. Seria um arquivo de suporte novo, de umas 40 linhas (a reprodução usou 5 arquivos pequenos). **Vantagem:** é o único jeito de provar, por execução, "erro do storage: aviso visível e log só do código; com link gerado, página igual à de hoje", que é o critério de aceite da linha B-57. **Limite:** `AiReviewStandalone` (cliente) entra como stub; o que ele renderiza fica fora.

O `fake-supabase.ts` **não** serve: `storageBucket` só expõe `list` e `remove` (`fake-supabase.ts:139-146`) e `failClosed` lança em qualquer outro método. O teste novo usa um objeto simples com `createSignedUrl`, sem tocar o harness.

### 4. Outros pontos do app que chamam `createSignedUrl` (só lista; nenhum entra aqui)

`grep -rn "createSignedUrl\|createSignedUrls\|getPublicUrl" web/src supabase/functions web/tests`: **uma única chamada em todo o repositório, a desta página** (`page.tsx:60`). Não há outro ponto com o mesmo defeito para esta função. Outros usos do storage, que **não** são `createSignedUrl` e só estão listados para completar o mapa (não conferidos quanto a log além do que se lê abaixo):

| Ponto | Operação | O que acontece no erro (por leitura) |
|---|---|---|
| `web/src/app/api/laudos/[id]/results-local/route.ts:146` | `list` | tratado e logado só com código na `REL-FIX-018`/`REL-FIX-045` (B-39, B-58). |
| `web/src/app/api/laudos/[id]/abandon/route.ts:93` | `remove` | erro marca `storageCleanup = 'unconfirmed'` e loga `{ name: removeError.name }` (nome do erro, sem path). |
| `web/src/components/lab/LaudoUploader.tsx:401` | `upload` | erro libera a reserva e mostra `GENERIC_UPLOAD_ERROR`; log só fora de produção. |
| `supabase/functions/parse-laudo/index.ts:775` | `download` | erro ou ausência viram `ProviderFailure("storage_missing", retryable)`; se loga, **não conferido** (D6 (i) da `REL-FIX-018` já registrava isso). |

## Valor

- Quem revisa a leitura da IA passa a saber que o PDF existia e não abriu, em vez de seguir sem o botão e sem aviso. A decisão de confirmar a revisão continua sendo da pessoa.
- Quem cuida do sistema passa a ter uma linha no log para procurar quando o armazenamento falhar nessa tela, com o código do erro (por exemplo `404` ou `500`) e **sem** dado clínico, identificador ou caminho.
- A forma do código no log é validada (`safeLogCode`), como pede a linha B-57 ("com a forma do código validada (SEC-RF18-01)").

## Desenho (proposta do `@sm`; a decisão é do `@po`, D1 a D5)

### Texto visível (papel do `@ux-design-expert` assumido por `@sm` e `@po`, conforme o briefing)

**Texto recomendado (dois enunciados, 85 caracteres):**

> Não foi possível abrir o PDF original agora. Recarregue a página para tentar de novo.

Por que este texto, em português simples e sem prometer o que o código não garante:

- Diz o que aconteceu ("não foi possível abrir o PDF original agora") sem dizer **por quê**: o código não sabe a causa. O erro de `createSignedUrl` pode ser falha momentânea do armazenamento **ou** arquivo ausente/política que nega (não conferido contra o Supabase; ver "Não conferido"); por isso o texto **não** diz "o arquivo está salvo", "tente novamente em instantes" nem "o problema é temporário".
- "Recarregue a página para tentar de novo" é uma **instrução**, não uma promessa de que vai funcionar. Recarregar refaz o pedido: a página é dinâmica (lê cookie de clínica ativa em `requireLabClinicContext`, por leitura do código; **não medido em navegador**), então um novo carregamento chama `createSignedUrl` de novo.
- Não cita caminho, identificador, nome do arquivo nem código de erro (nada de PII, nada que o veterinário precise entender).
- "agora" vem da linha B-57 ("o PDF não pôde ser aberto agora").

Alternativa (D1, opção 2), três enunciados: "Não foi possível abrir o PDF original agora. Recarregue a página para tentar de novo. Os valores lidos pela IA continuam abaixo, mas sem o PDF para conferir." Acrescenta o fato de que a lista abaixo continua na tela (verdadeiro: `AiReviewStandalone` renderiza igual) e deixa explícito que não há o que conferir. Contra: mais longo que o "curto" da linha; empurra o leitor para decidir sobre a confirmação, que não é papel do aviso.

**Forma e lugar:**

- Componente de servidor novo `PdfOriginalIndisponivelAviso` (`web/src/components/lab/PdfOriginalIndisponivelAviso.tsx`), **sem props e sem estado**, reaproveitando o tom e as classes do `LaudoIlegivelAviso` (`web/src/components/lab/LaudoIlegivelAviso.tsx`): `role="note"` (nota estática, sem região viva; o aviso já está na página quando ela carrega), ícone `AlertTriangle` com `aria-hidden`, caixa âmbar (`border-amber-200 bg-amber-50 text-amber-800`, e as variantes `dark:`), `text-sm`. Sem o `mb-4` (a página já espaça os filhos com `space-y-6`).
- Na página, **no mesmo lugar do botão** (`page.tsx:92-102`, dentro do ramo `aguardando_revisao`), acima de `AiReviewStandalone`: botão quando o link existe, aviso quando não. Nada muda nos outros ramos (`concluido` e demais status não chamam `createSignedUrl` e **não** mostram o aviso).
- Sem botão "Recarregar" (exigiria componente cliente ou `router.refresh`; a linha B-57 pede só "recarregar a página"). Se o `@po` quiser o botão, é D4.

### Código (proposta; o `@dev` pode ajustar nomes, mantendo o comportamento dos ACs)

Arquivo novo `web/src/lib/lab/laudo-pdf-link.ts`:

```ts
// forma mínima do cliente de storage usada aqui (a do SDK é assinável a ela)
export type LaudoPdfLink = { status: 'ready'; url: string } | { status: 'unavailable' }
export async function createLaudoPdfLink(storage, storagePath: string): Promise<LaudoPdfLink>
```

Comportamento: `storage.from('laudos').createSignedUrl(storagePath, 300)` (mesmos bucket e 300 s de hoje); se `error` (verdade), **uma** linha `console.error('[lab laudo review page] original PDF signed url failed', { code: safeLogCode(error.statusCode) })` e `unavailable`; se `error` for nulo e `data?.signedUrl` não for texto não vazio, **uma** linha com `{ code: 'UNKNOWN' }` e `unavailable` (violação do contrato do SDK; sem esta linha o silêncio voltaria por esse caminho; D2); senão `ready`. Texto do log em inglês e sem acento, como o das rotas (`results-local`), para não cair nos guardrails de acentuação de mensagem. Não captura exceção lançada (comportamento de hoje; ver "Fora de escopo").

A página passa `supabase.storage` (objeto, **sem desestruturar**, para manter o `this`) e `laudo.storage_path`; a condição `laudo.status === 'aguardando_revisao' && laudo.storage_path` permanece na página (mantém zero chamada nos outros status).

### Limites declarados

- O log leva **só** o código (`statusCode` do erro do storage, validado pela `safeLogCode`) e uma etiqueta fixa. Falha de rede (sem `statusCode`) e código fora da forma saem `UNKNOWN`: o log diz **que** falhou, não **por quê**.
- O aviso não distingue "falha momentânea" de "arquivo ausente"; os dois dão o mesmo texto. Recarregar não ajuda no segundo (nesse caso, `results-local` já responde `409 PDF_NOT_FOUND` ao salvar, `route.ts:158-162`, e a pessoa recebe esse texto).
- Não bloqueia a confirmação da revisão: a decisão é de quem revisa. A story **não** muda `AiReviewStandalone` nem a rota de revisão.
- Um log por carregamento da página com falha (sem deduplicação). Em produção, a falha reaparece a cada recarga.
- O teste da página real (D3 opção A) exerce a página com stubs; não prova o Supabase de verdade nem o navegador.

### Piso de cobertura (efeito esperado; **não medido** nesta fase)

Base medida pelo CI do `main` no fechamento da B-58 (`docs/plano-conclusao-2026-12.md:118`): `src/lib/**` 94.93% linhas, 94.36% branches, 95.03% funções, contra o piso 93/92/92; `src/app/api/**` 93.92/91.64/95.12 contra 91/84/94. O arquivo novo em `src/lib/lab` (cerca de 20 linhas, 3 a 4 ramos) fica 100% coberto pelos testes unitários, então o esperado é **sem queda** em `src/lib/**`; **sem mudança** em `src/app/api/**`; `src/components/**` e `src/app/lab/**` **não** entram no piso (`web/tests/coverage-floor.json`, escopos `src/lib/**` e `src/app/api/**`). Recomendação: **sem alterar** `coverage-floor.json` e sem entrada em `porArquivo` (D5). O `@dev` mede com `npm test` e registra os números no Dev Agent Record.

## O que já existe e fica como está

- Condição de chamada (`aguardando_revisao` e `storage_path`), bucket `laudos`, validade de 300 s, o botão (classes, `target`, `rel`, texto "Abrir PDF original para conferir") e `AiReviewStandalone` (`page.tsx:57`, `:60`, `:93-103`).
- `safeLogCode` e seu teste (`web/src/lib/safe-log-code.ts`, `web/tests/unit/safe-log-code.test.ts`): **não mudam**.
- `results-local` e demais rotas: nada muda.

## Critérios de Aceitação

Os ACs 1 a 4 e 7 preservam a redação do critério de teste da linha B-57 ("aviso visível e log só do código; com link gerado, página igual à de hoje").

1. **AC1 (aviso visível).** Com `aguardando_revisao`, `storage_path` presente e `createSignedUrl` devolvendo `{ data: null, error }`, a página renderiza o aviso com **exatamente** o texto decidido em D1 (recomendado: "Não foi possível abrir o PDF original agora. Recarregue a página para tentar de novo."), em um elemento com `role="note"` e ícone `aria-hidden`; **não** renderiza o botão "Abrir PDF original para conferir"; **continua** renderizando `AiReviewStandalone` e o restante da página; **não lança**.
2. **AC2 (log só do código).** No mesmo caso, há **uma** única chamada a `console.error`, com a etiqueta fixa e um objeto cujas **únicas** chaves são `code`; `code` é `safeLogCode(error.statusCode)`: `'500'` com `statusCode: '500'`, `'404'` com `'404'`, `'UNKNOWN'` com `statusCode` ausente, vazio, número, lista, objeto, texto com `/` ou espaço, texto de mais de 32 caracteres. Nenhum argumento do log contém o `storage_path`, o `id` do laudo, o `petId`, o `clinicId`, o nome do arquivo nem a `message` do erro (a amostra do teste usa mensagem e caminho reconhecíveis e confere que não aparecem em nenhum argumento, serializados).
3. **AC3 (resposta fora do contrato).** `createSignedUrl` devolvendo `{ data: null, error: null }`, `{ data: {}, error: null }` ou `{ data: { signedUrl: '' }, error: null }` produz o mesmo aviso (AC1) e **uma** linha de log com `{ code: 'UNKNOWN' }`. (Depende de D2.)
4. **AC4 (sucesso igual a hoje).** Com `{ data: { signedUrl: URL }, error: null }`, a página renderiza o botão com `href` igual a `URL`, `target="_blank"`, `rel="noopener noreferrer"`, as mesmas classes e o texto "Abrir PDF original para conferir"; **não** renderiza o aviso; **zero** chamada a `console.error`/`warn`/`log`. O HTML dessa página é **idêntico, byte a byte**, ao capturado do `main` `9fdbaf9` antes da mudança (golden gravado pelo `@dev` no passo vermelho, T1; comparação com HTML literal, não derivada do código novo). O teste fixa o fuso antes de renderizar (`process.env.TZ = 'UTC'` no topo do arquivo, ou equivalente), porque a página formata `created_at` com `toLocaleDateString('pt-BR')` no fuso do processo: medido pelo `@po`, um golden gravado com `10:00Z` fica vermelho em `Pacific/Kiritimati` e `Etc/GMT+12` e volta a verde com o fuso fixado no teste.
5. **AC5 (sem chamada fora do ramo).** Com `status` diferente de `aguardando_revisao` (por exemplo `concluido`, `erro`) ou com `storage_path` vazio/nulo, **zero** chamada a `createSignedUrl`, **sem** aviso, **sem** botão e **sem** log.
6. **AC6 (parâmetros da chamada preservados).** `createSignedUrl` é chamado uma vez, com bucket `'laudos'`, o `storage_path` do laudo e `300`.
7. **AC7 (texto e forma do aviso).** O componente do aviso, renderizado sozinho, produz o texto exato de D1, sem `<a>`, sem `<button>`, sem `href`, sem dado variável (nenhuma prop). O texto tem acentuação correta (`Não`, `não`) e passa nos guardrails de texto existentes. O HTML inteiro do componente é comparado com um literal escrito à mão (classes, `role` e o `<svg>` do ícone), para que troca de classe não passe (M26). Nota: com `lucide-react` 1.16.0 o ícone sem `aria-label` já sai com `aria-hidden="true"` (`dist/esm/Icon.mjs:36`), então tirar o `aria-hidden` do código (M19) não muda o HTML; o `@dev` mantém o atributo explícito, como no `LaudoIlegivelAviso`.
8. **AC8 (fonte da página).** `page.tsx` não chama `createSignedUrl` diretamente (a chamada fica na função de `src/lib/lab`), contém **uma** única referência ao componente do aviso, uma única referência à função nova, e **nenhum** `console.` (o log fica fora da página). *(Guardrail de fonte; complementa AC1 a AC6, que são por execução se D3 for a opção A.)*
9. **AC9 (invariantes).** Sem `service role`, sem migration, sem mudança de rota, de `AiReviewStandalone`, de `safe-log-code.ts` nem de `coverage-floor.json` (salvo decisão em D5); sem PII em log, em teste ou no relatório.
10. **AC10 (gates).** `npm run lint`, `npm run typecheck` e `npm test` verdes na raiz, com "Piso de cobertura: OK." e `src/lib/lab/laudo-pdf-link.ts` com 100% de linhas, branches e funções (o protótipo do `@po` saiu com 90% de branches por uma guarda não exercida e baixou `src/lib/**` de 94,36% para 94,35% de branches; com o arquivo novo inteiro coberto, o escopo não cai); o `@dev` roda também, por nome, os guardrails `erros-nos-componentes`, `ui-e-textos` e `mensagens-de-erro-com-acento` (ver Riscos).
11. **AC11 (exceção lançada: como hoje).** Se `createSignedUrl` **rejeitar** (exceção que não vira `{ data, error }`), a página continua rejeitando, como hoje (D6): a função não envolve a chamada em `try/catch`. *(Prende o escopo: engolir toda exceção como "PDF indisponível" esconderia defeito de programação; M27.)*

## Mutantes e reescritas que `@dev` e `@qa` devem matar

Cada um, aplicado **em cópia** (`git archive HEAD`), deve deixar pelo menos um teste vermelho. Os marcados *(equivalente?)* o `@qa` confere e declara.

| # | Alteração | Deve ser pego por |
|---|---|---|
| M1 | remover o `console.error` do ramo de erro | AC2 |
| M2 | logar `error.message`, o `error` inteiro, `storagePath` ou `laudoId` em vez do código | AC2 (mensagem e caminho reconhecíveis) |
| M3 | logar `error.statusCode` cru, sem `safeLogCode` (`String(...)`, `error.statusCode`) | AC2 (amostras de forma estranha: lista, objeto, texto com `/`, longo) |
| M4 | logar `error.status` (número) em vez de `statusCode` | AC2 |
| M5 | trocar a chave `code` por outra, ou acrescentar uma segunda chave | AC2 (chaves exatas) |
| M6 | logar com `console.warn` ou `console.log` | AC2 (captura os três níveis) |
| M7 | duas chamadas de log por falha (ou uma por tentativa de leitura) | AC2 (exatamente uma) |
| M8 | não ler `error` (volta ao código de hoje: só `data`) | AC1, AC2 |
| M9 | tratar só `error` e ignorar `data` nulo/sem `signedUrl` (silêncio no caminho fora do contrato) | AC3 |
| M10 | `signedUrl: ''` aceito como link (`!== undefined` em vez de texto não vazio) | AC3 |
| M11 | mostrar o aviso também no sucesso | AC4 |
| M12 | mostrar o botão e o aviso juntos no erro | AC1 |
| M13 | mostrar o aviso quando `status !== 'aguardando_revisao'` (ou sem chamar o storage) | AC5 |
| M14 | chamar `createSignedUrl` com `storage_path` vazio/nulo, ou fora do ramo `aguardando_revisao` | AC5 |
| M15 | trocar bucket `'laudos'`, validade `300` ou o caminho passado | AC6 |
| M16 | alterar uma classe, o `target`, o `rel` ou o texto do botão | AC4 (golden byte a byte) |
| M17 | alterar o texto do aviso (acento, ponto final, palavra) | AC1, AC7 |
| M18 | trocar `role="note"` por `role="alert"` ou remover o `role` | AC1, AC7 |
| M19 | tirar `aria-hidden` do ícone | **equivalente** (medido pelo `@po`): `lucide-react` 1.16.0 põe `aria-hidden="true"` sozinho; o HTML não muda |
| M20 | colocar o aviso fora do ramo `aguardando_revisao` (por exemplo acima do `if`) | com a condição `status === 'unavailable'`: **equivalente** (medido pelo `@po`; o resultado só existe dentro do ramo); com `status !== 'ready'` ou `!pdfLink`: AC5 |
| M21 | remover o aviso da página (deixar só a função e o log) | AC1, AC8 |
| M22 | `AiReviewStandalone` deixa de ser renderizado no erro | AC1 |
| M23 | a função lança no erro (em vez de devolver `unavailable`) | AC1 |
| M24 | desestruturar `supabase.storage` e perder o `this` (`const { from } = supabase.storage`) | AC1 a AC6 se o duplo do teste depender do `this`; **o duplo deve depender do `this`** para pegar isto *(equivalente?)* |
| M25 | `console.error` movido para a página | AC8 |
| M26 | trocar uma classe do aviso (por exemplo voltar o `mb-4`) | AC7 (HTML literal do componente) |
| M27 | `try/catch` na função que transforma exceção em `unavailable` | AC11 |
| M28 | `if (error && error.statusCode)` no lugar de `if (error)` | **equivalente** (medido pelo `@po`): sem `statusCode` o caminho do `data` nulo dá o mesmo aviso e o mesmo `UNKNOWN` |
| M29 | etiqueta do log diferente da de D8 | AC2 (igualdade da etiqueta) |

## Tarefas (TDD)

- [x] **T1 (vermelho, sobre o `main` `9fdbaf9`).** Gravar o **golden** do HTML do sucesso e, se D3 for a opção A, criar o suporte que executa a página real em `web/tests/unit/support/pagina/` (hooks e quatro stubs: `@/lib/server-lab-context`, `AiReviewStandalone`, `next/navigation`, `next/link`; React real; sem tocar `render/`, `componente/` nem `route-module-hooks.mjs`). Fixar o fuso no teste (AC4). O duplo do storage depende do `this` (M24) sem `const self = this` (a regra `@typescript-eslint/no-this-alias` reprova; o protótipo do `@po` caiu nela). Escrever `web/tests/unit/lab-revisao-link-do-pdf.test.ts` com os ACs 1 a 8 e rodar contra o código de hoje: os de erro (AC1 a AC3) devem falhar pelo motivo certo (sem aviso, sem log); AC4 a AC6 devem passar; registrar números no Dev Agent Record.
- [x] **T2.** Criar `web/src/lib/lab/laudo-pdf-link.ts` (forma mínima do storage, bucket `laudos`, 300 s, `safeLogCode`). Testes de função com objeto simples (não usar o harness `fake-supabase`), capturando `console`.
- [x] **T3.** Criar `PdfOriginalIndisponivelAviso.tsx` (sem props, `role="note"`, `AlertTriangle` com `aria-hidden`, classes do `LaudoIlegivelAviso`).
- [x] **T4.** Editar `page.tsx`: trocar o bloco `:54-62` pela função, e `:92-102` por "botão ou aviso"; atualizar o comentário de `:54-55`. Sem mudar mais nada.
- [x] **T5.** Verde: `lint`, `typecheck`, `npm test` na raiz; medir `src/lib/**` e conferir "Piso de cobertura: OK."; rodar por nome os guardrails citados no AC10.
- [x] **T6.** Mutantes M1 a M29 em cópia (M19, M20 com `=== 'unavailable'` e M28 são equivalentes declarados); registrar `falhas/testes` por mutante; `cmp` igual e `git status --porcelain` limpo depois de cada um.
- [x] **T7.** Atualizar File List, checkboxes e Dev Agent Record. **Não** editar o plano nem o gate (cabem ao `@po`/`@qa`/orquestrador).

## Riscos

- **Guardrails existentes que olham `src/app` e `src/components`.** `erros-nos-componentes.test.ts` varre `src/components`, `src/hooks` e `src/app` (sem `src/app/api`) com lista fechada de usos de erro (`SCOPE_DIRS`, `:42-43`), e `ui-e-textos.test.ts` e `mensagens-de-erro-com-acento.test.ts` olham texto. **Não conferido** se um arquivo novo de componente ou a página editada acionam algum; o `@dev` roda os três por nome (AC10). A escolha de manter `console` fora da página e de escrever o log em inglês e sem acento reduz esse risco; não o elimina.
- **Tipo do `storage`.** O tipo do SDK precisa ser atribuível à forma mínima da função; se o `typecheck` reclamar, ajustar o tipo da função, **não** castar com `as never` na página.
- **Execução da página real (D3 opção A).** Depende de trocar módulos em tempo de carga; é suporte de teste novo e pode quebrar com mudança futura do Next. Mitigação: se o suporte ficar frágil, cair para a opção B (fonte) **e** manter AC1 a AC6 na função e no componente.
- **Mais de um log por falha em produção.** Cada recarga com falha gera uma linha. Aceito (baixa prioridade, falha rara); sem deduplicação (fora de escopo).
- **Texto prometendo demais.** Mitigado pelo texto recomendado (instrução, não promessa). Qualquer alteração de texto pelo `@po` deve manter essa propriedade.
- **Dois deploys diferentes.** Pelo fechamento da B-58 (`docs/plano-conclusao-2026-12.md:118`), a produção seguia em `6e867d3` sem a mudança de log do servidor; esta mudança também só aparece no próximo deploy aceito.

## Fora de escopo

- Outros pontos de storage e a Edge Function (lista acima): só registrados; **nenhum entra**.
- **Exceção lançada** por `createSignedUrl` (não é `StorageError`): a página continua lançando como hoje; tratar é outra decisão (D6).
- `aguardando_revisao` sem `storage_path` (coluna é `NOT NULL`): sem aviso, como hoje.
- Botão "Recarregar" ou nova tentativa automática; contador de falhas; deduplicação do log; alerta externo.
- Bloquear ou condicionar o botão "Confirmar revisão e incluir na evolução" à abertura do PDF.
- Mudar a validade (300 s), o bucket, `AiReviewStandalone`, `results-local` ou a `safeLogCode`.
- A B-100 (código do banco nos logs das rotas): outra linha, não relacionada a esta tela.

## Não conferido

- **O que o Supabase devolve em `createSignedUrl` para objeto inexistente ou negado por política** (erro com `statusCode` como `404`/`400`, ou sucesso com URL que depois não abre). Não rodei contra Supabase de verdade (sem credenciais, por regra). Por isso o texto do aviso não diz a causa e a story não afirma que "recarregar resolve".
- **O visual do aviso em navegador** (contraste no tema escuro, quebra de linha em tela estreita, convivência com a barra lateral): só por analogia ao `LaudoIlegivelAviso`. Precisa de conferência em navegador (ver abaixo).
- Se os guardrails `erros-nos-componentes`, `ui-e-textos` e `mensagens-de-erro-com-acento` aceitam, sem ajuste, um componente novo e a página editada (Riscos).
- Se `console.error` de um server component aparece nos logs de produção como esperado (as rotas já o usam; para páginas, só por leitura).
- Se `supabase.storage` (objeto) é aceito pelo `typecheck` como a forma mínima da função (depende da escrita do `@dev`).

## Conferência em navegador e em produção (o que o dono precisa fazer)

- **Navegador/local:** abrir uma revisão de laudo de teste que esteja `aguardando_revisao` e ver o aviso. Não há como forçar a falha do storage em produção sem prejudicar o serviço; a conferência visual do aviso se faz renderizando o componente (ou apontando o ambiente local/de teste para um bucket sem permissão). Olhar: tema claro e escuro, tela estreita (celular), leitura do texto.
- **Produção:** o efeito só aparece depois do próximo deploy aceito. Com a falha real (rara), conferir **uma linha** no log com `code` e etiqueta fixa, **sem** caminho, identificador ou mensagem. Sem falha, nada muda: a página fica igual à de hoje (AC4).
- Nenhuma ação de produção é exigida do agente (invariante 6). Nada de migration nem de dados.

## Invariantes respeitados

1. Migrations append-only: nenhuma migration.
2. Tenancy por `clinic_id` + membership: a leitura do laudo continua com `clinic_id` e RLS (`page.tsx:44-50`, sem mudança); o link continua sendo gerado pelo cliente do usuário, com a policy de Storage da clínica decidindo (comentário de `:54-55`).
3. Service role: não usado.
4. Cron: não tocado.
5. Calculadoras: não tocadas.
6. Nada em produção sem runbook: nada a executar em produção.
7. Sem PII em log: o log leva só `code` validado e etiqueta fixa; os testes provam que caminho, `id`s, nome do arquivo e mensagem não aparecem (AC2).

## File List (prevista)

- `web/src/lib/lab/laudo-pdf-link.ts` (novo)
- `web/src/components/lab/PdfOriginalIndisponivelAviso.tsx` (novo)
- `web/src/app/lab/pacientes/[petId]/laudos/[laudoId]/revisao/page.tsx` (editado: `:54-62` e `:92-102`)
- `web/tests/unit/lab-revisao-link-do-pdf.test.ts` (novo)
- `web/tests/unit/support/pagina/` (novo, D3 = A: hooks de módulo, carregador e quatro stubs; nomes finais a critério do `@dev`)
- `docs/stories/REL-FIX-049.aviso-e-log-quando-o-link-do-pdf-na-revisao-do-laudo-nao-e-gerado.md` (esta story)
- Arquivos reais da pasta de suporte (`@dev`): `web/tests/unit/support/pagina/pagina-hooks.mjs`, `web/tests/unit/support/pagina/pagina.ts`, `web/tests/unit/support/pagina/stubs/server-lab-context.mjs`, `web/tests/unit/support/pagina/stubs/ai-review-standalone.mjs`, `web/tests/unit/support/pagina/stubs/next-navigation.mjs`, `web/tests/unit/support/pagina/stubs/next-link.mjs`. O golden do sucesso fica como literal dentro do teste (sem arquivo à parte).
- Depois do merge, com autoria de outros agentes: gate do `@qa` em `docs/qa/gates/` e fechamento da linha B-57 em `docs/plano-conclusao-2026-12.md`.

## Divergências entre a linha B-57 e o código (conferidas em `9fdbaf9`)

1. **Números de linha.** A linha cita `page.tsx:54-62` e link em `:92`: **conferem** hoje. A D6 da `REL-FIX-018` citava `:53-61` e `:58-62` (deriva de uma linha; a linha B-57 já está corrigida).
2. **"o `error` nem é lido":** confere (`page.tsx:58`, só `{ data: signed }`).
3. **"sem aviso e sem log":** confere por execução (tabela 1; nenhum log em nenhum dos cinco retornos).
4. **"Dependência: —":** hoje há dependência da `REL-FIX-045` (`safeLogCode`), já no `main`.
5. **"`@ux-design-expert` (texto)":** pelo briefing, o texto foi proposto pelo `@sm` e vai ao `@po` (D1); sem passagem pelo `@ux-design-expert`.
6. **"registrar log só com o código do erro":** o código do erro é o `statusCode` do `StorageError`; falha de rede não tem `statusCode` (log `UNKNOWN`). A linha não diz isso.
7. **"mostrar um aviso ... (recarregar a página)":** para erro permanente (arquivo ausente) recarregar não ajuda; o texto recomendado só instrui, não promete. A linha não distingue os casos.
8. **Casos além do `error`:** `data` nulo ou sem `signedUrl` sem `error` também deixam a página sem botão e sem aviso; a linha só fala em "com erro". Proposta: tratar igual (D2).
9. **"página igual à de hoje" no sucesso:** não há teste nem golden hoje; a story cria o golden no T1 (AC4).

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1 (texto do aviso):** (1) dois enunciados, **recomendado**: "Não foi possível abrir o PDF original agora. Recarregue a página para tentar de novo."; (2) três enunciados, acrescentando "Os valores lidos pela IA continuam abaixo, mas sem o PDF para conferir."; (3) outro texto do `@po`, mantendo a regra de não prometer a causa nem o efeito do recarregar.
- **D2 (resposta fora do contrato):** `data` nulo ou sem `signedUrl` **sem** `error` também mostra o aviso e loga `UNKNOWN` (recomendado, evita o silêncio voltar por esse caminho) ou só `error` dispara aviso e log?
- **D3 (como testar a página):** (A) executar a página real com carregador de módulos de teste novo (**recomendado**; único jeito de provar o AC da linha B-57 por execução; estimativa 0,4 d) ou (B) função + componente + guardrail de fonte da página (0,25 d; a página fica coberta só por texto)?
- **D4 (botão "Recarregar"):** só o texto (**recomendado**, é o que a linha pede) ou um botão que recarrega (exige componente cliente)?
- **D5 (piso e arquivo de função):** função em `web/src/lib/lab/laudo-pdf-link.ts`, **sem** mudar `coverage-floor.json` (recomendado) ou função local não exportada na página (perde o piso e o teste puro) ou entrada nova em `porArquivo`?
- **D6 (exceção lançada):** deixar como hoje (**recomendado**, fora de escopo) ou abrir **B-104** (baixa prioridade) para tratar `createSignedUrl` que lança (hoje a página lança e cai no limite de erro do Next; sem `error.tsx` em `web/src/app/lab`)?
- **D7 (estimativa):** manter 0,25 d se D3 = B; 0,4 d se D3 = A.
- **D8 (etiqueta do log):** `'[lab laudo review page] original PDF signed url failed'` (proposta, em inglês e sem acento, como as rotas) ou outra.

Linha nova no plano: **nenhuma é necessária agora**. Só se o `@po` aceitar a D6 (b): **B-104**, que o `@po`/orquestrador escreve; o `@sm` não edita o plano.

## Validação do `@po` (Pax, 2026-12-08)

**Veredito: GO, 9/10.** Status Draft → Ready. As decisões abertas acima estão fechadas em "Decisões do `@po`" (abaixo), que prevalecem; ACs, mutantes, tarefas, File List e estimativa já foram ajustados nesta validação.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título e objetivo claros | 1 | Uma tela, um defeito (link que some sem aviso nem log), uma correção |
| 2 | Descrição completa (problema, estado atual) | 1 | Tabela dos cinco retornos refeita pelo `@po` por execução (abaixo), igual à do `@sm` |
| 3 | Critérios de aceite testáveis | 0,5 | Por execução da página real, com literais. Quatro ajustes nesta validação: AC4 dependia do fuso do processo (medido); AC7 não pegava troca de classe do aviso (M26 vivo, medido); AC8 pedia "só dentro do ramo", que o texto não prova e que é equivalente no desenho (M20); AC10 pedia "sem queda" do escopo, que o protótipo violou por 0,01 ponto; AC11 novo prende a D6 |
| 4 | Escopo dentro e fora definido | 1 | Uma chamada de `createSignedUrl` em todo o repositório; outros usos do storage só listados |
| 5 | Dependências mapeadas | 1 | B-58 (`safeLogCode`) no `main`; divergência com o "—" da linha registrada |
| 6 | Estimativa compatível | 1 | 0,4 d com a opção A: o protótipo descartável do `@po` (suporte, função, componente, página, 23 testes) coube nisso |
| 7 | Valor claro | 1 | Quem revisa passa a saber que o PDF não abriu; quem cuida do sistema ganha uma linha de log sem PII |
| 8 | Riscos documentados | 0,5 | Faltava o fuso no golden (medido) e a borda "rejeita (`fetch failed`)" da reprodução não é o que uma falha de rede produz no `storage-js` instalado (abaixo) |
| 9 | Critério de pronto | 1 | AC1 a AC11, mutantes M1 a M29, gates do AC10 |
| 10 | Alinhamento com plano e fatos do código | 1 | Linha B-57, `page.tsx`, `safe-log-code.ts` e o gate da `REL-FIX-045` batem com a story |

Total 9.

### Fatos conferidos pelo `@po` por execução (cópia `git archive HEAD` de `a3767f0` fora da árvore, `web/node_modules` por link, Node 22.23.5)

Saídas em `/tmp/claude-0/s/933048846366/scratchpad/po-b57/` (`repro-sm-refeito.out`, `base-red.out`, `fix-green.out`, `fix-npmtest.out`, `tz.out`, `mutants.out`, `mutants.py`; cópias `base/` e `fix/`).

- **Tabela dos cinco retornos:** o `repro.mjs` do `@sm`, rodado de novo, dá saída igual à `repro-before.out` (`diff` vazio): uma chamada em cada caso, botão só no sucesso, nenhum aviso e nenhum log nos cinco. Confirmado.
- **Única chamada:** `grep -rn "createSignedUrl\|createSignedUrls\|getPublicUrl" web/src supabase/functions web/tests` devolve só `page.tsx:60`. Confirmado.
- **Sem teste da página:** nenhum arquivo de `web/tests` cita `revisao/page` nem `[laudoId]/revisao`; as menções a "revisao" são a `aguardando_revisao`, a stories e à lista de palavras do guardrail de acento. Confirmado.
- **Opção A viável e estável (protótipo descartável):** suporte novo `tests/unit/support/pagina/` (hooks de cerca de 40 linhas no padrão de `render-hooks.mjs`, mais quatro stubs de uma a três linhas), função, componente e página como em "Desenho", e um teste com 23 casos. Na base (`page.tsx` de hoje): **16 vermelhos em 23** (todos os de erro e fora do contrato, AC7 e AC8; AC4, AC5, AC6 e a borda verdes). Com a correção: 23/23; 15 repetições seguidas sem falha; suíte inteira na cópia **2053/2053**, "Piso de cobertura: OK.", com os guardrails `erros-nos-componentes`, `ui-e-textos` e `mensagens-de-erro-com-acento` verdes; `typecheck` saída 0 passando `supabase.storage` (sem cast) para a forma mínima da função (fecha um item de "Não conferido"); `lint` com 1 erro só no teste do protótipo (`no-this-alias`, T1 ajustada). O `node --test` roda cada arquivo em processo próprio, então os stubs registrados por `register()` não vazam para outros testes.
- **Fuso:** o golden gravado com `created_at` às `10:00Z` fica vermelho com `TZ=Pacific/Kiritimati` e `TZ=Etc/GMT+12` e verde com `process.env.TZ = 'UTC'` no teste (`tz.out`). AC4 ajustado.
- **Cobertura:** `laudo-pdf-link.ts` do protótipo saiu 100/90/100 e `src/lib/**` de branches 94,35% (base 94,36%), piso OK. AC10 ajustado para exigir 100% no arquivo novo.
- **`storage-js` 2.105.4:** `_handleRequest` (`dist/index.mjs:358-370`) manda qualquer falha do `fetch` para `handleError`, que devolve `StorageUnknownError` (sem `statusCode`); `handleOperation` (`:471-486`) a entrega como `{ data: null, error }`. Logo, **falha de rede não lança**: vira aviso e log `UNKNOWN`. A linha "createSignedUrl rejeita (`fetch failed`)" da reprodução do `@sm` é uma simulação; na biblioteca instalada a página só lança com erro que não é `StorageError` (defeito ou `shouldThrowOnError`). No sucesso, `signedUrl` é sempre texto (`encodeURI(...)`, `:1021`), então o AC3 cobre um caminho fora do contrato do SDK atual (defesa barata, D2). `from(id)` usa `this` (`:2937-2939`), o que justifica o M24.

### Mutantes do `@po` contra o protótipo (um por vez, em cópia; teste do protótipo, 23 casos)

| Mutante | Resultado (vermelhos/23) | Quem matou |
|---|---|---|
| aviso no ramo errado (`status === 'ready'`) | morto (15) | AC1, AC2, AC3, AC4 |
| log com o `error` inteiro (junto do código, ou sozinho) | morto (11 cada) | AC2 |
| log com o path (junto do código, ou no lugar dele) | morto (11 cada) | AC2 |
| log sem `safeLogCode`: `String(statusCode)` ou `statusCode` cru | morto (8 cada) | AC2 (vazio, número, lista, objeto, `/`, espaço, 33 caracteres, path) |
| código tirado de `error.message` / de `error.status` | morto (11 / 10) | AC2 |
| aviso também no sucesso | morto (1) | AC4 (golden) |
| `data` nulo sem aviso nem log (`ready` com URL vazia) | morto (3) | AC3 |
| `data` nulo com aviso e sem log | morto (3) | AC3 |
| `signedUrl: ''` aceito | morto (1) | AC3 |
| texto que promete ("está salvo… a página vai abrir") | morto (15) | AC1, AC7 |
| texto sem acento | morto (15) | AC1, AC7 |
| `role="alert"` | morto (12) | AC1, AC7 |
| sem `aria-hidden` no ícone | **vivo, equivalente** | `lucide-react` 1.16.0 já põe o atributo (M19) |
| aviso acima do ternário com `=== 'unavailable'` | **vivo, equivalente** | o resultado só existe no ramo (M20) |
| aviso acima do ternário com `!== 'ready'` | morto (4) | AC5 |
| desestruturar o `storage` (perde o `this`) | morto (16) | AC1 a AC6 (duplo depende do `this`) |
| `console.warn` / dois logs / chave renomeada / etiqueta trocada | mortos (11 / 11 / 11 / 14) | AC2 |
| bucket trocado / validade 3600 | mortos (1 cada) | AC6 |
| sem checar `storage_path` / chamar em qualquer status | mortos (2 cada) | AC5 |
| função lança no erro | morto (11) | AC1 |
| `try/catch` que vira `unavailable` | morto (1) | AC11 (borda) |
| botão e aviso juntos | morto (14) | AC1 |
| `if (error && statusCode)` | **vivo, equivalente** | mesmo aviso e mesmo `UNKNOWN` (M28) |
| `AiReviewStandalone` some no erro | morto (11) | AC1 |
| `console.error` movido para a página | morto (6) | AC2, AC3, AC8 |
| classe do botão trocada | morto (1) | AC4 (golden) |
| classe do aviso trocada (`mb-4`) | **vivo** no protótipo | AC7 ajustado (HTML literal do componente, M26) |

### Texto do aviso em português simples

"Não foi possível abrir o PDF original agora. Recarregue a página para tentar de novo." Duas frases curtas, voz de quem fala com a pessoa, sem termo técnico, sem código e sem causa. "Agora" não promete que volta; "para tentar de novo" é instrução, não garantia. "Abrir" descreve o que a pessoa queria fazer (o sistema não gerou o link, mas para quem revisa o efeito é não conseguir abrir). Passa nos guardrails de texto (medido no protótipo). Aprovado como está (D1).

### Divergências da linha B-57 conferidas

Os nove itens do `@sm` estão **confirmados**: linhas `:54-62` e `:92` batem; `error` não é lido (`:58`); sem aviso e sem log (refeito por execução); dependência real da B-58; texto sem passagem pelo `@ux-design-expert`; falha de rede sai `UNKNOWN`; recarregar não resolve arquivo ausente; `data` nulo sem `error` também silencia; não havia golden. Acréscimo do `@po` (10): a linha diz "com erro do storage" e o `storage-js` instalado transforma falha de rede em `error` (não em exceção), então o critério da linha cobre também a falha de rede, que é o caso mais provável.

## Decisões do `@po` (2026-12-08; prevalecem)

- **D1 — Texto (1), dois enunciados:** "Não foi possível abrir o PDF original agora. Recarregue a página para tentar de novo." Razão: curto como pede a linha, simples, não afirma causa nem efeito do recarregar. A opção (2) empurra quem revisa para uma decisão que não é papel do aviso.
- **D2 — `data` nulo ou sem `signedUrl` sem `error` também avisa e loga `UNKNOWN`.** Razão: no SDK atual o caminho é inalcançável (`signedUrl` sempre texto no sucesso), mas a defesa custa um ramo e impede que o silêncio volte por uma mudança da biblioteca; AC3 e os mutantes de `data` nulo provam.
- **D3 — Opção A (página real com carregador novo).** Razão: é a única que prova por execução o critério da linha ("aviso visível e log só do código; com link gerado, página igual à de hoje"); o protótipo mostrou que é viável, estável (15/15), isolado por processo e verde na suíte inteira. Condições: fuso fixado no teste (AC4), golden literal, duplo do storage dependente do `this` sem `no-this-alias`, suporte em pasta própria sem mexer nos suportes existentes. Se o suporte quebrar por mudança futura do Next, a queda para a opção B segue a mitigação de "Riscos".
- **D4 — Só o texto, sem botão "Recarregar".** Razão: é o que a linha pede; um botão exigiria componente cliente e mais superfície.
- **D5 — Função em `web/src/lib/lab/laudo-pdf-link.ts`, `coverage-floor.json` sem mudança e sem `porArquivo`.** Razão: teste puro e piso de `src/lib/**`; com o arquivo novo em 100/100/100 (AC10) o escopo não cai.
- **D6 — Exceção lançada fica como hoje; sem B-104.** Razão: no `storage-js` 2.105.4 a falha de rede não lança (vira `error`, conferido acima); sobra exceção de defeito ou de `shouldThrowOnError`, que a página não usa. Engolir tudo esconderia defeito. AC11 prende o comportamento.
- **D7 — Estimativa 0,4 d.** Razão: D3 = A.
- **D8 — Etiqueta `'[lab laudo review page] original PDF signed url failed'`.** Razão: inglês e sem acento como as rotas, fixa, sem dado variável; o teste confere por igualdade (M29).

Ajustes feitos nesta validação: Status, estimativa, AC4 (fuso), AC7 (HTML literal; M19 equivalente), AC8 (sem "só dentro do ramo"), AC10 (100% do arquivo novo), AC11 novo, mutantes M19, M20 e M26 a M29, T1 e T6, File List. Fora disso, o rascunho fica como o `@sm` escreveu.

## Texto proposto para o plano

Linha **B-57** de `docs/plano-conclusao-2026-12.md` (`:117`) corrigida (dependência, estimativa, papel do texto, falha de rede e `data` sem link), 6 colunas. O `@po` não edita o plano; o orquestrador aplica. Nenhuma linha nova (D6: sem B-104).

| B-57 | Revisão do laudo lido pela IA (`web/src/app/lab/pacientes/[petId]/laudos/[laudoId]/revisao/page.tsx:54-62`, link em `:92`): se o link temporário do PDF original não puder ser gerado (`createSignedUrl` com erro, inclusive falha de rede, que o `storage-js` 2.105.4 devolve como erro sem código; ou resposta sem link), a página segue sem o link, sem aviso e sem log (o `error` nem é lido); quem revisa não sabe que o PDF existia e não pôde ser aberto. Manter a página funcionando, mas mostrar um aviso curto ("Não foi possível abrir o PDF original agora. Recarregue a página para tentar de novo.") e registrar log só com o código do erro, sem path nem id, com a forma do código validada pela `safeLogCode` da `REL-FIX-045` (SEC-RF18-01) (origem: D6 da `REL-FIX-018`). Story `REL-FIX-049`, GO 9/10 do `@po`. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-58 | 0,4 d | Teste que executa a página real e falha antes e passa depois com erro do storage: aviso visível e log só do código; com link gerado, página igual à de hoje (HTML literal); `lint`, `typecheck` e `test` verdes |

## Dev Agent Record (`@dev`, Dex, 2026-12-08)

Worktree `local/b57` rebaseada sobre o `main` `47b1831` (o `page.tsx` é o mesmo de `9fdbaf9`). Node 22.23.5. Evidências em `/tmp/claude-0/s/933048846366/scratchpad/dev-b57/` (`base-npmtest.out`, `golden-base.json`, `gen-golden.ts`, `red.out`, `green.out`, `mutants.py`, `mutants.out`, `gate-*.out`, `guardrails.out`).

### Base (antes de mexer)

`npm test` na raiz: 122 arquivos, **2038/2038**, "Piso de cobertura: OK."; `src/lib/**` 94.93% linhas, 94.37% branches, 95.03% funções; `src/app/api/**` 93.92/91.64/95.12.

### T1 (vermelho), commit `3e2f7de`

- Suporte novo `web/tests/unit/support/pagina/` (hooks no padrão de `componente-hooks.mjs`, com erro de transpilação explícito; quatro stubs). Não mexi em `render/`, `componente/` nem `route-module-hooks.mjs`.
- Golden: HTML da página de hoje com o link gerado, gravado por `gen-golden.ts` (fora da árvore) contra o `page.tsx` da base, com `TZ=UTC`; ficou igual, byte a byte, ao do protótipo do `@po`. Entrou no teste como literal (o `·` escrito como `\u00b7`).
- Duplo do storage: classe cujo `createSignedUrl` é uma *arrow function* que lê `this` do `from` (sem `const self = this`; `eslint` limpo). Desestruturar o storage, na função ou na página, quebra a chamada (M24a e M24b mortos).
- `process.env.TZ = 'UTC'` no teste; conferido também com `TZ=Pacific/Kiritimati` e `TZ=Etc/GMT+12` no processo: 39/39 nos dois.
- `lab-revisao-link-do-pdf.test.ts` com 39 casos (função: 16; página: AC1/AC2 11, AC3 3, AC4 1, AC5 4, AC6 1, AC11 1; AC7 1; AC8 1). Contra o código de hoje: **32 vermelhos, 7 verdes**. Vermelhos pelo motivo certo: AC1 a AC3 falham na primeira asserção (o HTML sai sem o aviso; sem log); função e componente falham por módulo inexistente (import dinâmico dentro de cada teste, para não derrubar o arquivo); AC8 falha em "chamada direta ao storage na página". Verdes, como a story prevê: AC4 (golden), AC5 (4), AC6 e AC11.

### T2 a T4 (verde), commit `9479f3d`

- `web/src/lib/lab/laudo-pdf-link.ts`: `createLaudoPdfLink(storage, storagePath)` com a forma mínima `SignedUrlStorage`; bucket `laudos`, 300 s; `if (error)` loga `{ code: safeLogCode(error.statusCode) }`; sem `error` e sem `signedUrl` texto não vazio loga `{ code: 'UNKNOWN' }` (D2); etiqueta exatamente a da D8; sem `try/catch` (D6). Import relativo com `.ts`, como os demais de `src/lib`.
- `web/src/components/lab/PdfOriginalIndisponivelAviso.tsx`: sem props, `role="note"`, `AlertTriangle` com `aria-hidden` explícito, classes do `LaudoIlegivelAviso` sem o `mb-4`, texto exatamente o da D1.
- `page.tsx`: o bloco do link virou `const pdfLink = ... ? await createLaudoPdfLink(supabase.storage, laudo.storage_path) : null` (condição do ramo mantida na página; `supabase.storage` passado inteiro, sem cast; `typecheck` aceitou) e o botão passou a `pdfLink?.status === 'ready' && (...)`, seguido de `pdfLink?.status === 'unavailable' && <PdfOriginalIndisponivelAviso />`; comentário atualizado. Nada mais mudou na página.
- Teste do arquivo: **39/39**; `laudo-pdf-link.ts` 100/100/100.

### T6, mutantes (um por vez, em cópia fora da árvore em `dev-b57/mut/`, restaurando e conferindo com `cmp` contra o worktree)

Formato `falhas/testes` do arquivo de teste; "quem matou" pelo prefixo dos testes vermelhos.

| Mutante | Resultado | Quem matou |
|---|---|---|
| M1 sem `console.error` no erro | morto 22/39 | AC1/AC2, função |
| M2 `message` junto / `error` inteiro / `storagePath` junto / `storagePath` no lugar | mortos 22/39 cada | AC1/AC2, função |
| M3 `String(statusCode)` / `statusCode` cru | mortos 18/39 cada | AC1/AC2, função |
| M4 `error.status` | morto 20/39 | AC1/AC2, função |
| M5 chave renomeada / segunda chave | mortos 22/39 cada | AC1/AC2, função |
| M6 `console.warn` / `console.log` | mortos 22/39 cada | AC1/AC2, função |
| M7 dois logs | morto 22/39 | AC1/AC2, função |
| M8 não lê `error` | morto 4/39 | AC1/AC2, função |
| M9 ignora `data` nulo (URL vazia como pronta) | morto 6/39 | AC3, função |
| M10 `url === undefined` | morto 2/39 | AC3, função |
| M11 aviso também no sucesso | morto 1/39 | AC4 |
| M12 botão e aviso juntos | morto 14/39 | AC1/AC2, AC3 |
| M13 aviso com `!== 'ready'` (sem chamar o storage) | morto 2/39 | AC5 |
| M14 chama com `storage_path` vazio / em qualquer status | mortos 2/39 cada | AC5 |
| M15 bucket / 3600 s / caminho trocado | mortos 13/39 cada | AC1/AC2, AC6, função |
| M16 classe / `rel` / texto do botão | mortos 1/39 cada | AC4 (golden) |
| M17 sem acento / sem ponto final / palavra trocada | mortos 15/39 cada | AC1/AC2, AC3, AC7 |
| M18 `role="alert"` / sem `role` | mortos 15/39 cada | AC1/AC2, AC3, AC7 |
| M19 sem `aria-hidden` | **vivo, equivalente** (declarado na story; `lucide-react` 1.16.0 põe o atributo) | — |
| M20 aviso acima do ternário com `=== 'unavailable'` | **vivo, equivalente** (declarado na story) | — |
| M20 aviso acima do ternário com `!== 'ready'` | morto 4/39 | AC5 |
| M21 aviso removido da página | morto 15/39 | AC1/AC2, AC3, AC8 |
| M22 `AiReviewStandalone` some no erro | morto 14/39 | AC1/AC2, AC3 |
| M23 função lança no erro | morto 22/39 | AC1/AC2, função |
| M24 desestruturar o storage na função / na página | mortos 33/39 e 17/39 | AC1 a AC6, AC11, função |
| M25 `console.error` movido para a página | morto 17/39 | AC1/AC2, AC8, função |
| M26 `mb-4` de volta no aviso | morto 15/39 | AC1/AC2, AC3, AC7 |
| M27 `try/catch` que vira `unavailable` | morto 2/39 | AC11, função |
| M28 `if (error && error.statusCode)` | **vivo, equivalente** (declarado na story) | — |
| M29 etiqueta diferente | morto 28/39 | AC1/AC2, AC3, função |

Nenhum vivo sem equivalência declarada; sem reforço necessário.

### T5, gate local (raiz do worktree, depois do commit `9479f3d`)

- `npm run lint`: saída 0. `npm run typecheck`: saída 0. `npm run check:migrations`: PASS (45 arquivos ativos).
- `npm test`: 123 arquivos, **2077/2077** (base 2038 + 39), "Piso de cobertura: OK."; `src/lib/**` **94.94%** linhas, **94.38%** branches, **95.04%** funções (base 94.93/94.37/95.03; sem queda); `src/app/api/**` 93.92/91.64/95.12 (igual à base); `src/lib/lab/laudo-pdf-link.ts` **100/100/100**. `coverage-floor.json` sem mudança.
- Guardrails por nome: `guardrails/erros-nos-componentes` 23/23, `guardrails/ui-e-textos` 25/25, `guardrails/mensagens-de-erro-com-acento` 7/7.
- `git diff origin/main -- web/src`: só os três arquivos da File List; `.github` e `supabase` sem diferença. Nenhum caractere invisível literal nos arquivos alterados (conferido por script, categorias Unicode Cf/Zs/Zl/Zp/Cc além de espaço, tab e quebra de linha).

### Desvios e notas

- Nenhum desvio de escopo. Os nomes finais da pasta de suporte estão na File List.
- A story falava em `carregarTsx` para o componente; usei `carregarModulo` do suporte novo (mesmos hooks da página), para o teste registrar um só conjunto de hooks.
- `[AUTO-DECISION]` golden como literal no teste, e não como arquivo `.html` à parte (o protótipo do `@po` usava arquivo) → literal (razão: a File List prevê só o teste e a pasta de suporte; o literal deixa a comparação visível no próprio teste).
- PII: os testes usam caminho, mensagem, ids e nome de arquivo sintéticos e reconhecíveis e conferem que nenhum aparece no log serializado; nada disso entra neste relatório.

## QA Results

**Gate do `@qa` (Quinn, 2026-12-08): PASS.** Arquivo: `docs/qa/gates/REL-FIX-049-aviso-e-log-quando-o-link-do-pdf-na-revisao-do-laudo-nao-e-gerado.yml`. Cabeça revisada `2e2f3c7` contra a base `38bd178`. Evidências em `/tmp/claude-0/s/933048846366/scratchpad/qa-b57/` (cópias `git archive` fora da árvore; o worktree não recebeu mutação).

- **Escopo e segurança.** Em `web/src`, só os três arquivos da File List; `.github`, `supabase`, `coverage-floor.json`, `src/app/api` e `tests/e2e` sem diff; nos testes, só arquivos novos. O log tem duas chamadas, as duas `console.error(etiqueta, { code })`: no erro, `safeLogCode(error.statusCode)`; sem link, `UNKNOWN`. Medido na página real: nenhum path, id, nome de arquivo, `message` nem `error` inteiro em nenhum caminho. Os stubs só valem no processo do próprio teste (padrão do Node 22, um processo por arquivo; medido junto de outros testes). Nenhum caractere invisível literal.
- **Vermelho e verde refeitos.** Testes da cabeça sobre a página de `38bd178`: 32 vermelhos em 39, pelo motivo certo. O golden do sucesso passa na base, então é o HTML de antes, e não mudou entre `3e2f7de` e a cabeça. Verde 39/39 em `TZ=UTC`, `Pacific/Kiritimati`, `Etc/GMT+12` e `America/Sao_Paulo`; 10 repetições sem falha.
- **Mutantes.** Da story, 47 variantes de M1 a M29: 44 mortas e 3 equivalentes conferidas (M19, M20 com `=== 'unavailable'`, M28). Do `@qa`, 22 no código: 19 mortas e 3 vivas com `npm test` 2077/2077, `lint` 0 e `typecheck` 0, nenhuma presente no código entregue: Q01, o aviso abaixo de `AiReviewStandalone` (TEST-RF49-01); Q14 e Q15, o caminho do arquivo por `console.dir` ou `process.stderr`, canais que o teste não captura (TEST-RF49-02). Mais 5 no próprio teste: sem o fuso fixo, o AC4 fica vermelho em Kiritimati e GMT+12; o duplo dependente do `this` é o que mata M24; regravar só o golden não esconde o M11.
- **Gate local.** `lint` 0, `typecheck` 0, `npm test` 2077/2077 (123 arquivos), "Piso de cobertura: OK.", `src/lib/**` 94,94/94,38/95,04, `src/app/api/**` 93,92/91,64/95,12, `laudo-pdf-link.ts` 100/100/100, `check:migrations` PASS. Guardrails por nome: `erros-nos-componentes` 23/23, `ui-e-textos` 25/25, `mensagens-de-erro-com-acento` 7/7.
- **Escolhas do `@dev`.** O golden como literal no teste foi aceito: a prova é a execução na base, não a palavra do `@dev`. O componente carregado por `carregarModulo` também foi aceito: mesmo React real e HTML inteiro comparado com literal.
- **Texto.** "Não foi possível abrir o PDF original agora. Recarregue a página para tentar de novo." Está em português simples, com acentuação certa, e não promete causa nem efeito.
- **Achados.** TEST-RF49-01 e TEST-RF49-02 são low e não bloqueiam; vão para a linha nova B-104, com o texto proposto no gate. INFO-RF49-01 e INFO-RF49-02 estão fechados.
- **Condições.** COND-RF49-01: CI do PR verde na cabeça mesclada. COND-RF49-02: o dono confere o aviso no navegador (posição, tema claro e escuro, tela de celular, leitura); não bloqueia o merge.
- **Não executado.** CI, navegador, Supabase real, logs da Vercel, suíte da base, `check:predeploy` e CodeRabbit (indisponível neste ambiente).

Status segue **Ready for Review**; Done só depois do merge, com COND-RF49-01 cumprida.

## Change Log

| Data | Quem | O que |
|---|---|---|
| 2026-12-08 | `@sm` (River) | Story criada em Draft a partir da linha B-57 (`docs/plano-conclusao-2026-12.md:117`), com reprodução por execução da página real (cinco retornos de `createSignedUrl`, três bordas), texto proposto, ACs, mutantes M1 a M25 e decisões D1 a D8. Sem alteração de código, plano ou gate. |
| 2026-12-08 | `@po` (Pax) | Validação: GO 9/10, Draft → Ready. Fatos refeitos por execução (tabela, única chamada, sem teste), protótipo descartável da opção A (16/23 vermelhos na base, 23/23 e suíte 2053/2053 com a correção), mutantes do `@po`, D1 a D8 decididas, ACs 4, 7, 8 e 10 ajustados, AC11 e M26 a M29 novos, estimativa 0,4 d, texto proposto para a linha B-57. Sem alteração de código, plano ou gate. |
| 2026-12-08 | `@dev` (Dex) | Implementação em TDD: teste da página real (39 casos; 32 vermelhos na base), função, componente e página; mutantes M1 a M29 (vivos só M19, M20 com `=== 'unavailable'` e M28, equivalentes declarados); gate local verde (2077/2077, piso OK, arquivo novo 100%). Ready → Ready for Review. Sem alteração de ACs, escopo, título, plano ou gate. |
| 2026-12-08 | 1.0 | PR #113 mesclado (`cea530f`); CI do PR: run `47990133925` (`pull_request`, cabeça `d643dbc`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2086 testes, `src/lib/**` 94.94%, 94.38% e 95.04% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.64% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47991037676` (`push`, `cea530f`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2086 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment rate limited — retry in 24 hours* (05:01 UTC), sem publicação; **produção segue em `6e867d3`, sem este aviso da revisão do laudo nem as mudanças dos PRs #109, #111 e #112**; o preview do PR #113 também teve *Deployment rate limited*. Plano atualizado (B-57 Concluída; linha nova B-104); anotação de fechamento no gate da REL-FIX-018. Status: Done | orquestrador (@devops) |
