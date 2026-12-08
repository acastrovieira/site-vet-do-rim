# REL-FIX-049 — Revisão do laudo lido pela IA: se o link do PDF original não puder ser gerado, a página avisa e registra só o código do erro

**Status:** Draft (2026-12-08)
**Tipo:** correção pequena de página (aviso visível + log) + testes (SDC) · **Data:** 2026-12-08
**Origem:** item **B-57** de `docs/plano-conclusao-2026-12.md:117` (origem: D6 (ii) da `REL-FIX-018`, `docs/stories/REL-FIX-018.falha-do-storage-no-results-local-vira-503-e-nao-pdf-nao-confirmado.md:269-271`).
**Executor:** `@dev` (função, componente, página e testes) e `@qa` (mutações e gate) · **Estimativa:** **0,25 d** (a da linha B-57; palpite, não medido). Vale se o teste da página for só de fonte (opção B de D3). Com execução da página real (opção A de D3, recomendada) o `@sm` estima **0,4 d**, por causa do suporte de teste novo; o `@po` decide em D3.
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
4. **AC4 (sucesso igual a hoje).** Com `{ data: { signedUrl: URL }, error: null }`, a página renderiza o botão com `href` igual a `URL`, `target="_blank"`, `rel="noopener noreferrer"`, as mesmas classes e o texto "Abrir PDF original para conferir"; **não** renderiza o aviso; **zero** chamada a `console.error`/`warn`/`log`. O HTML dessa página é **idêntico, byte a byte**, ao capturado do `main` `9fdbaf9` antes da mudança (golden gravado pelo `@dev` no passo vermelho, T1; comparação com HTML literal, não derivada do código novo).
5. **AC5 (sem chamada fora do ramo).** Com `status` diferente de `aguardando_revisao` (por exemplo `concluido`, `erro`) ou com `storage_path` vazio/nulo, **zero** chamada a `createSignedUrl`, **sem** aviso, **sem** botão e **sem** log.
6. **AC6 (parâmetros da chamada preservados).** `createSignedUrl` é chamado uma vez, com bucket `'laudos'`, o `storage_path` do laudo e `300`.
7. **AC7 (texto e forma do aviso).** O componente do aviso, renderizado sozinho, produz o texto exato de D1, sem `<a>`, sem `<button>`, sem `href`, sem dado variável (nenhuma prop). O texto tem acentuação correta (`Não`, `não`) e passa nos guardrails de texto existentes.
8. **AC8 (fonte da página).** `page.tsx` não chama `createSignedUrl` diretamente (a chamada fica na função de `src/lib/lab`), contém **uma** única referência ao componente do aviso (e só dentro do ramo `aguardando_revisao`), uma única referência à função nova, e **nenhum** `console.` (o log fica fora da página). *(Guardrail de fonte; complementa AC1 a AC6, que são por execução se D3 for a opção A.)*
9. **AC9 (invariantes).** Sem `service role`, sem migration, sem mudança de rota, de `AiReviewStandalone`, de `safe-log-code.ts` nem de `coverage-floor.json` (salvo decisão em D5); sem PII em log, em teste ou no relatório.
10. **AC10 (gates).** `npm run lint`, `npm run typecheck` e `npm test` verdes na raiz, com "Piso de cobertura: OK." e sem queda em `src/lib/**` abaixo dos números da base; o `@dev` roda também, por nome, os guardrails `erros-nos-componentes`, `ui-e-textos` e `mensagens-de-erro-com-acento` (ver Riscos).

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
| M19 | tirar `aria-hidden` do ícone | AC7 |
| M20 | colocar o aviso fora do ramo `aguardando_revisao` (por exemplo acima do `if`) | AC5, AC8 |
| M21 | remover o aviso da página (deixar só a função e o log) | AC1, AC8 |
| M22 | `AiReviewStandalone` deixa de ser renderizado no erro | AC1 |
| M23 | a função lança no erro (em vez de devolver `unavailable`) | AC1 |
| M24 | desestruturar `supabase.storage` e perder o `this` (`const { from } = supabase.storage`) | AC1 a AC6 se o duplo do teste depender do `this`; **o duplo deve depender do `this`** para pegar isto *(equivalente?)* |
| M25 | `console.error` movido para a página | AC8 |

## Tarefas (TDD)

- [ ] **T1 (vermelho, sobre o `main` `9fdbaf9`).** Gravar o **golden** do HTML do sucesso e, se D3 for a opção A, criar o suporte que executa a página real (troca de `@/lib/server-lab-context`, `AiReviewStandalone`, `next/navigation`, `next/link`; reaproveitar a ideia de `sm-b57/hooks.mjs`). Escrever `web/tests/unit/lab-revisao-link-do-pdf.test.ts` com os ACs 1 a 8 e rodar contra o código de hoje: os de erro (AC1 a AC3) devem falhar pelo motivo certo (sem aviso, sem log); AC4 a AC6 devem passar; registrar números no Dev Agent Record.
- [ ] **T2.** Criar `web/src/lib/lab/laudo-pdf-link.ts` (forma mínima do storage, bucket `laudos`, 300 s, `safeLogCode`). Testes de função com objeto simples (não usar o harness `fake-supabase`), capturando `console`.
- [ ] **T3.** Criar `PdfOriginalIndisponivelAviso.tsx` (sem props, `role="note"`, `AlertTriangle` com `aria-hidden`, classes do `LaudoIlegivelAviso`).
- [ ] **T4.** Editar `page.tsx`: trocar o bloco `:54-62` pela função, e `:92-102` por "botão ou aviso"; atualizar o comentário de `:54-55`. Sem mudar mais nada.
- [ ] **T5.** Verde: `lint`, `typecheck`, `npm test` na raiz; medir `src/lib/**` e conferir "Piso de cobertura: OK."; rodar por nome os guardrails citados no AC10.
- [ ] **T6.** Mutantes M1 a M25 em cópia; registrar `falhas/testes` por mutante; `cmp` igual e `git status --porcelain` limpo depois de cada um.
- [ ] **T7.** Atualizar File List, checkboxes e Dev Agent Record. **Não** editar o plano nem o gate (cabem ao `@po`/`@qa`/orquestrador).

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
- `web/tests/unit/support/` (arquivo(s) novo(s) só se D3 for a opção A; nome a critério do `@dev`)
- `docs/stories/REL-FIX-049.aviso-e-log-quando-o-link-do-pdf-na-revisao-do-laudo-nao-e-gerado.md` (esta story)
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

## Change Log

| Data | Quem | O que |
|---|---|---|
| 2026-12-08 | `@sm` (River) | Story criada em Draft a partir da linha B-57 (`docs/plano-conclusao-2026-12.md:117`), com reprodução por execução da página real (cinco retornos de `createSignedUrl`, três bordas), texto proposto, ACs, mutantes M1 a M25 e decisões D1 a D8. Sem alteração de código, plano ou gate. |
