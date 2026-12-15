# REL-FIX-111 — Exportação da ficha do paciente: avisar na própria ficha quando o arquivo baixado é parcial (cabeçalhos `X-Export-Truncated` e `X-Export-Skipped`)

**Status:** Done (2026-12-15; PR #184, `bd946b2`)
**Tipo:** funcionalidade pequena de tela, sem mudança de rota (SDC) · **Data:** 2026-12-15
**Origem:** item **B-78** de `docs/plano-conclusao-2026-12.md:136` (linha que começa com `| B-78 |`); origem da linha: D4 da `LAB-FIX-016` (`docs/stories/LAB-FIX-016.exportacao-da-ficha-do-paciente-baixa-por-fetch-com-aviso-na-propria-ficha.md:231` e `:264`). **Decisão do dono, escrita por ele em 2026-12-15, literal: "B-78: entra, com prioridade baixa."** É tudo o que ele decidiu; o resto desta story é proposta do `@sm`, a validar pelo `@po` e, no texto novo, pelo `@ux-design-expert`.
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,25 d (a do plano; palpite, não medido). Baixa prioridade.
**Dependência:** B-41 (`LAB-FIX-016`, Done) e B-49 (`REL-FIX-051`, Done); as duas estão no `main`. Árvore do levantamento: `main` em `11449ba`, worktree `wt-b78`, branch `local/b78`.
**Numeração:** `REL-FIX-111` indicada pelo orquestrador (maior número no `docs/stories/` desta árvore: `REL-FIX-105`). Linha nova do plano só se o `@po` cortar (ver "Texto proposto para o plano"): **B-174** (o número reservado pelo `@sm` foi tomado depois por outro item; renumerada pelo `@po` a pedido do orquestrador). O `@po` cortou (D4): a B-174 entra.
**Sem banco, sem migration, sem mudança da rota `web/src/app/api/lab/export/route.ts`, sem E2E novo obrigatório.**
**Como foi conferido:** só leitura (`arquivo:linha` da árvore em `11449ba`) mais um protótipo descartável de validação e de texto, fora da árvore (`/tmp/claude-0/s/944647417887/scratchpad/sm-b78/proto.mjs`, não é a implementação). Nada de `npm test`, `lint` ou `typecheck` rodado (o worktree não tem `node_modules`); ver "Não conferido".

## Problema

### Em linguagem simples (para o dono)

Na ficha do paciente, "Baixar CSV" e "Baixar Excel" geram uma planilha com os resultados dos exames. Em dois casos a planilha sai **incompleta de propósito**:

1. o paciente tem **mais de 200 laudos concluídos**: a planilha leva só os 200 mais recentes;
2. algum laudo concluído **não pôde ser lido** pelo sistema e ficou de fora.

Hoje o sistema já avisa **dentro da planilha** (uma linha de aviso no fim do arquivo) e **no nome do arquivo** (termina em `_parcial`). Mas, na ficha, depois do clique, a tela diz só "Arquivo pronto. Se o download não aparecer, tente de novo." Quem baixa e fecha o arquivo sem abrir, ou só olha a tela, não fica sabendo que a planilha está incompleta. Esta story faz a ficha **dizer na hora**, com os números, que o arquivo é parcial. A planilha, o nome do arquivo e o servidor não mudam.

### No código (conferido em `11449ba`)

- A rota monta os dois cabeçalhos só no 200: `web/src/app/api/lab/export/route.ts:224-227` (`truncationHeaders`: `'X-Export-Truncated': \`total=${totalLaudos}; limit=${EXPORT_LAUDO_LIMIT}\`` só com `limitNotice`, e `'X-Export-Skipped': String(skippedLaudos)` só com `skippedLaudos > 0`) e os espalha no CSV (`:237`) e no XLSX (`:252`). O aviso de dentro e o sufixo `_parcial` saem em `:220` e `:223`. O 404 vem antes (`:213-214`), sem cabeçalho. **Divergência com a linha B-78:** ela cita `:218-221`; na árvore de hoje as linhas são `:224-227` (a base andou).
- A ficha usa `web/src/components/lab/ExportDownloadLinks.tsx` (`'use client'`), chamado em `web/src/app/lab/pacientes/[petId]/page.tsx:355`. No clique simples, `download()` (`:37`) chama `runExportDownload` (`web/src/lib/lab/export-download.ts:160`), que faz `fetch` com `signal` (`:139`), lê só `status`, `content-type` e `content-disposition` (`:140-153`) e devolve `{ ok: true, blob, filename }` (`:153`). **Nenhum cabeçalho `X-Export-*` é lido hoje** (`grep` em `web/src`: só a rota os escreve, `route.ts:225-226`).
- Depois do blob, `triggerBlobDownload` (`export-download.ts:200`) devolve `EXPORT_MESSAGES.success` ("Arquivo pronto. Se o download não aparecer, tente de novo.", `:22`) ou `unexpected`; o componente grava `setNotice({ text, warning: text !== EXPORT_MESSAGES.success })` (`ExportDownloadLinks.tsx:62`), classe neutra para sucesso (`:16`, `NEUTRAL_CLASS`) e âmbar para aviso (`:17`, `WARNING_CLASS`).
- Leitor de tela: uma única região `<div role="status" aria-live="polite">` sempre presente (`ExportDownloadLinks.tsx:101-106`), que troca de texto: "Preparando o arquivo." (`EXPORT_MESSAGES.progress`, `export-download.ts:21`) e depois o resultado. Sem `role="alert"` (o guardrail proíbe, `web/tests/unit/guardrails/exportacao-download.test.ts:54`, `COMPONENT_FORBIDDEN`). O aviso de arquivo parcial entra na mesma região: um único anúncio, educado, no lugar de "Arquivo pronto".

### Legibilidade dos cabeçalhos pelo cliente (por leitura)

A ficha chama `/api/lab/export` na **mesma origem** (URL relativa, `exportDownloadUrl`, `export-download.ts:53`). Em requisição de mesma origem o navegador entrega ao script todos os cabeçalhos da resposta; `Access-Control-Expose-Headers` só vale para resposta de outra origem. `grep -rn "Access-Control\|cors" web/src web/next.config.*` não acha nada: **nenhum `Access-Control-Expose-Headers` é necessário, e a story não adiciona nenhum** (mudaria a rota, o que o AC8 proíbe). `Headers.get` não diferencia maiúsculas, então `get('x-export-truncated')` serve. Não conferido em navegador real nem em produção (CDN/Vercel preservar cabeçalhos `X-*`): ver "Não conferido".

### O que a B-49 já entregou e o que sobra

A B-49 (`REL-FIX-051`, Done, PR #114, `0d697c7`, `docs/plano-conclusao-2026-12.md:109`) cuidou do **404**: quando nada sobra do período e o paciente tem mais de 200 laudos, o texto do 404 ganha uma frase com o total, o limite e quantos laudos mais antigos não foram lidos (função pura `exportTruncatedSearchNotice` em `web/src/lib/lab/export-selection.ts`, usada em `route.ts:213`). Ela **não mexeu** no 200, nos cabeçalhos nem na tela (a linha dela diz: "200, cabeçalhos, consulta e tela sem mudança"), e a tela não lê o corpo do 404 (`export-download.ts`, "o corpo de resposta de erro nunca é lido"). **Sobra o 200**: o arquivo parcial entregue. Não há conflito de desenho com a B-49: o texto novo é só do 200 e não toca `exportTruncatedSearchNotice`. Dependência "decidir junto com a B-49" da linha B-78: cumprida por esta leitura (a B-49 não deixou nada a decidir sobre o 200).

## Valor

Quem exporta para enviar a um colega, ou para conferir um valor, pode usar uma planilha sem o histórico antigo (ou sem um laudo ilegível) sem perceber. O aviso já está no arquivo, mas só quem o abre e rola até a última linha o vê. Dizer na ficha, no momento do download, quanto ficou de fora reduz o risco de decisão clínica com base em dado incompleto. Prioridade baixa por decisão do dono: o arquivo já se avisa por dentro.

## Desenho (proposta do `@sm`; "Decisões abertas para o `@po`" prevalecem)

**Onde mora a regra:** função pura nova `exportPartialNotice(headers)` em `web/src/lib/lab/export-download.ts` (módulo puro: sem import, sem `console.`, sem `.message`, sem `.json(`/`.text(`; `moduleProblems` em `web/tests/unit/guardrails/exportacao-download.test.ts:57` (com `MODULE_FORBIDDEN`, `:53`) acusa qualquer um). Recebe só `{ get(name: string): string | null }`, lê os dois cabeçalhos e devolve o texto fixo ou `null`.

**Validação (só do cabeçalho; nunca de texto livre):**

- `X-Export-Skipped`: o valor inteiro tem de casar `^[1-9][0-9]*$` (só dígitos, sem sinal, sem zero à esquerda, sem espaço, sem ponto, sem expoente) e `Number.isSafeInteger`. Senão, ignorado.
- `X-Export-Truncated`: o valor inteiro tem de casar `^total=([0-9]+); limit=([0-9]+)$` (a forma exata que a rota monta, `route.ts:225`), cada número com a mesma regra de inteiro positivo seguro, e `total > limit` (a rota só envia o cabeçalho quando `total > limit`, `export-selection.ts:30`). Senão, ignorado.
- "Mais antigos" = `total - limit`, calculado a partir dos dois inteiros validados (nunca copiado de texto).
- Teto: **ver D2** (proposta: nenhum número inventado; só o teto objetivo de inteiro seguro do JavaScript).
- Cabeçalho ausente ou inválido: ignorado em silêncio, sem registro (sem log, sem PII), a tela fica como hoje.

Protótipo (fora da árvore, `proto.mjs`) confirmou as bordas: `null`, `''`, `total=200; limit=200`, `total=0250; limit=200`, `total=-1; limit=200`, `total=250;limit=200` (sem espaço), `total=1e3; limit=200`, `total=9007199254740993; limit=200`, `total=<b>; limit=200` e um valor de 5000 caracteres dão todos "inválido" (nenhum texto); `total=250; limit=200` e `total=201; limit=200` dão válido; para `X-Export-Skipped`: `1`, `2` e `9007199254740991` válidos; `0`, `-1`, `01`, `1.5`, `abc`, ` 3` e `9007199254740992` inválidos.

**Como entra no fluxo:** `runExportDownload` (`export-download.ts:160`) passa a acrescentar ao resultado de sucesso o campo `partialNotice: string` **somente quando** o texto não é `null`. Sem aviso, o objeto é exatamente `{ ok: true, blob, filename }` (o teste existente `web/tests/unit/lab-export-download.test.ts:327` usa `assert.deepEqual` e segue verde, sem edição; um campo `undefined` o quebraria, por isso "só quando"). No componente, depois de `triggerBlobDownload`: se `text === EXPORT_MESSAGES.success` e há `result.partialNotice`, o aviso (classe `WARNING_CLASS`) substitui o texto; se `text` é `unexpected` (o download local falhou), o `unexpected` vale e o aviso de parcial não aparece (não se diz "arquivo pronto" sem arquivo). Exportação completa: nenhum cabeçalho, nada muda.

### Texto proposto (RASCUNHO, a passar pelo `@ux-design-expert` antes da implementação; nenhum texto novo entra sem ele)

Regra de composição (rascunho): `Arquivo pronto, mas incompleto.` + (frase de truncamento, se houver) + (frase de laudo ilegível, se houver) + `Se o download não aparecer, tente de novo.` Frases separadas por um espaço; contagens só dos inteiros validados.

| Parte | Condição | Texto (rascunho) |
|---|---|---|
| Abertura | qualquer aviso válido | `Arquivo pronto, mas incompleto.` |
| Truncamento, mais de 1 laudo fora | `total - limit` ≥ 2 | `Ele contém os {limit} laudos mais recentes de {total}; {total - limit} laudos mais antigos ficaram de fora.` |
| Truncamento, 1 laudo fora | `total - limit` = 1 | `Ele contém os {limit} laudos mais recentes de {total}; 1 laudo mais antigo ficou de fora.` |
| Ilegível, 1 | `skipped` = 1 | `1 laudo concluído não pôde ser lido pelo sistema e ficou fora do arquivo. Confira esse laudo nesta ficha.` |
| Ilegível, mais de 1 | `skipped` ≥ 2 | `{skipped} laudos concluídos não puderam ser lidos pelo sistema e ficaram fora do arquivo. Confira esses laudos nesta ficha.` |
| Fecho | sempre que há aviso | `Se o download não aparecer, tente de novo.` |

Exemplos montados (protótipo): `Arquivo pronto, mas incompleto. Ele contém os 200 laudos mais recentes de 250; 50 laudos mais antigos ficaram de fora. Se o download não aparecer, tente de novo.` e, para `total=201`, `...de 201; 1 laudo mais antigo ficou de fora.`. As frases de laudo ilegível seguem o vocabulário do aviso que já está dentro do arquivo (`web/src/lib/lab/export-selection.ts:40-46`: "não pôde ser lido pelo sistema", "ficou fora deste arquivo", "confira esse laudo na ficha do paciente"). Pontos para o `@ux-design-expert`: tom (a linha pede texto fixo, sem alarme); se o fecho "Se o download não aparecer..." fica; se "incompleto" ou "parcial" (o arquivo e o nome usam "parcial" no truncamento e "incompleto" no ilegível, `export-selection.ts:31` e `:43`); se vale uma frase de ação ("peça ao suporte..."), que o `@sm` **não** propõe por não existir fluxo para ela; leitura por leitor de tela de números e ponto e vírgula; contraste da classe âmbar (já existente, `ExportDownloadLinks.tsx:17`). Nenhum cabeçalho, nome de paciente, nome de arquivo ou texto da rota entra no aviso.

## Texto (`@ux-design-expert`)

Revisão do rascunho acima (Uma, 2026-12-15, árvore em `6a50fba`). Esta tabela **substitui o rascunho** como proposta para a D1; o `@po` valida e, se aceitar, atualiza os literais dos AC3, AC4 e AC5 (esta seção não edita ACs). Só leitura de código; nada executado em navegador.

### Textos exatos

Composição: abertura + frase de truncamento (se houver) + frase de laudo ilegível (se houver) + fecho, separados por um espaço, nessa ordem (truncamento primeiro, como o aviso de dentro do arquivo, `web/src/app/api/lab/export/route.ts:220`). Marcadores: `{limit}` e `{total}` são os inteiros validados de `X-Export-Truncated`; `{d}` = `total - limit`, calculado pelo código; `{n}` é o inteiro validado de `X-Export-Skipped`. A frase de laudo ilegível tem **duas formas**: sozinha e depois do truncamento.

| Parte | Condição | Texto exato |
|---|---|---|
| Abertura | só truncamento, ou truncamento + ilegível | `Arquivo pronto, mas parcial.` |
| Abertura | só ilegível | `Arquivo pronto, mas incompleto.` |
| Truncamento, plural | `{d}` ≥ 2 | `Só entraram os {limit} laudos mais recentes de {total} (pela data de envio); os {d} mais antigos ficaram de fora e continuam no histórico completo.` |
| Truncamento, singular | `{d}` = 1 | `Só entraram os {limit} laudos mais recentes de {total} (pela data de envio); o mais antigo ficou de fora e continua no histórico completo.` |
| Ilegível sozinho, singular | sem truncamento, `{n}` = 1 | `1 laudo concluído não pôde ser lido pelo sistema e ficou de fora. Confira esse laudo antes de usar o arquivo.` |
| Ilegível sozinho, plural | sem truncamento, `{n}` ≥ 2 | `{n} laudos concluídos não puderam ser lidos pelo sistema e ficaram de fora. Confira esses laudos antes de usar o arquivo.` |
| Ilegível com truncamento, singular | com truncamento, `{n}` = 1 | `Dos {limit}, 1 não pôde ser lido pelo sistema e também ficou de fora. Confira esse laudo antes de usar o arquivo.` |
| Ilegível com truncamento, plural | com truncamento, `{n}` ≥ 2 | `Dos {limit}, {n} não puderam ser lidos pelo sistema e também ficaram de fora. Confira esses laudos antes de usar o arquivo.` |
| Fecho | sempre que há aviso | `Se o download não aparecer, tente de novo.` |

Exemplos montados (por script fora da árvore, `/tmp/claude-0/s/944647417887/scratchpad/ux-b78-len.py`; contagem de caracteres medida por ele):

- 250 de 200 (210 caracteres): `Arquivo pronto, mas parcial. Só entraram os 200 laudos mais recentes de 250 (pela data de envio); os 50 mais antigos ficaram de fora e continuam no histórico completo. Se o download não aparecer, tente de novo.`
- 201 de 200 (202): `Arquivo pronto, mas parcial. Só entraram os 200 laudos mais recentes de 201 (pela data de envio); o mais antigo ficou de fora e continua no histórico completo. Se o download não aparecer, tente de novo.`
- 1 ilegível (184): `Arquivo pronto, mas incompleto. 1 laudo concluído não pôde ser lido pelo sistema e ficou de fora. Confira esse laudo antes de usar o arquivo. Se o download não aparecer, tente de novo.`
- 3 ilegíveis (194): `Arquivo pronto, mas incompleto. 3 laudos concluídos não puderam ser lidos pelo sistema e ficaram de fora. Confira esses laudos antes de usar o arquivo. Se o download não aparecer, tente de novo.`
- 250 de 200 e 2 ilegíveis (328): `Arquivo pronto, mas parcial. Só entraram os 200 laudos mais recentes de 250 (pela data de envio); os 50 mais antigos ficaram de fora e continuam no histórico completo. Dos 200, 2 não puderam ser lidos pelo sistema e também ficaram de fora. Confira esses laudos antes de usar o arquivo. Se o download não aparecer, tente de novo.`
- 201 de 200 e 1 ilegível (312): `Arquivo pronto, mas parcial. Só entraram os 200 laudos mais recentes de 201 (pela data de envio); o mais antigo ficou de fora e continua no histórico completo. Dos 200, 1 não pôde ser lido pelo sistema e também ficou de fora. Confira esse laudo antes de usar o arquivo. Se o download não aparecer, tente de novo.`

Para comparação, o `success` de hoje tem 58 caracteres (`web/src/lib/lab/export-download.ts:22`).

### Decisões e motivos

1. **"Parcial" ou "incompleto": mantidos os dois, sem unificar.** A abertura repete a primeira palavra do aviso que o arquivo traz por dentro: "AVISO: arquivo parcial." no truncamento (`web/src/lib/lab/export-selection.ts:31`) e "AVISO: arquivo incompleto." no ilegível (`:43`, `:45`). Nos dois juntos o aviso de dentro começa por "parcial" (truncamento primeiro, `route.ts:220`) e o nome do arquivo termina em `_parcial` em qualquer caso (`route.ts:223`); por isso a abertura do caso combinado é "parcial". Quem abre o arquivo encontra a mesma palavra que leu na tela.
2. **"Mais recentes (pela data de envio)".** O corte é por `created_at` (`route.ts:129`, `.order('created_at', { ascending: false })`), não pela data de coleta, que é a ordem das linhas do arquivo (`export-selection.ts:16-25`). A B-49 já usa "(pela data de envio)" no 404 (`export-selection.ts:103`); repetir evita que o veterinário entenda "os exames coletados por último".
3. **"Só entraram" em vez de "Ele contém os {limit} laudos".** Os laudos ilegíveis são contados dentro dos `{limit}` lidos (`route.ts:145-151`, laço sobre a consulta com `.limit(EXPORT_LAUDO_LIMIT)`, `:130`). Com os dois avisos juntos, dizer que o arquivo "contém" os 200 seria falso; "Só entraram os 200 mais recentes" + "Dos 200, {n} ... também ficaram de fora" diz exatamente o que aconteceu.
4. **Ação oferecida só onde existe.** Truncamento: "continuam no histórico completo" é verdade conferida: a ficha tem o link "Ver histórico completo →" (`web/src/app/lab/pacientes/[petId]/page.tsx:338-342`) para `/lab/pacientes/[petId]/laudos`, que lista todos os laudos do paciente, sem filtro de status, paginados por `created_at` (`web/src/app/lab/pacientes/[petId]/laudos/page.tsx:85-91`). Não prometo filtro de período nem aumento do limite: a ficha não pede período (`exportDownloadUrl` só leva `petId` e `format`, `export-download.ts:53-54`) e, mesmo com período, o corte de 200 vem antes do filtro (`route.ts:130` e `:155-156`). Ilegível: "Confira esse laudo antes de usar o arquivo" **não diz onde**, de propósito. O aviso de laudo ilegível da ficha só olha os 50 mais recentes (`page.tsx:150`, `PATIENT_LAUDO_WINDOW`; `LaudoIlegivelAviso.tsx:16`) e a lista do histórico não marca o laudo ilegível (nenhuma ocorrência de "não pôde" ou de `isStoredResultadoIA` em `laudos/page.tsx`); dizer "nesta ficha", como no rascunho, prometeria um lugar onde o laudo pode não aparecer. "Antes de usar o arquivo" repete o aviso de dentro (`export-selection.ts:43`). Sem "fale com o suporte": não há fluxo para isso.
5. **Fecho mantido.** O aviso substitui o `success` (item abaixo); sem o fecho, a orientação "Se o download não aparecer, tente de novo." sumiria justamente no caso em que o arquivo foi entregue.
6. **Leitor de tela.** Ponto e vírgula e parênteses são lidos como pausa, não como palavra, na verbosidade padrão (não conferido em leitor real). Números vêm sempre como algarismos, sem separador de milhar (o código interpola o inteiro; `{n}` grande fica legível como número). Nada de sigla, nome de cabeçalho ou "CSV"/"XLSX" no texto.
7. **Limite no plural.** "os {limit} laudos" só tem forma plural: a rota sempre envia `limit=200` (`export-selection.ts:9`, `route.ts:225`). Um `limit=1` válido pela regra de hoje daria "os 1 laudos". Recomendação ao `@po` (D3): aceitar só `limit` ≥ 2, ou exigir `limit` = 200; não decido aqui.

### Mesma região, no lugar de "Arquivo pronto"

O aviso **substitui** `EXPORT_MESSAGES.success` na região única `<div role="status" aria-live="polite">` (`web/src/components/lab/ExportDownloadLinks.tsx:101-106`); não vem junto nem em segunda região. A região passa de "Preparando o arquivo." (`:40`) direto para o aviso: um anúncio educado, sem repetir "Arquivo pronto" (a abertura já o diz). Sem `role="alert"` (proibido pelo guardrail, `web/tests/unit/guardrails/exportacao-download.test.ts:54`) e sem `aria-live="assertive"`: o arquivo já foi entregue, não há ação urgente a interromper. Se `triggerBlobDownload` devolve `unexpected`, vale o `unexpected` e o aviso de parcial não aparece (como no Desenho e no AC7).

### Estilo

Usar `WARNING_CLASS` já existente (`ExportDownloadLinks.tsx:17`: `border-amber-200 bg-amber-50 text-amber-800`, escuro `dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300`), os mesmos tons do aviso de laudo ilegível da ficha (`web/src/components/lab/LaudoIlegivelAviso.tsx:21`). Nenhuma classe, token ou ícone novo. Sem ícone: a região de status só tem texto hoje, e um `AlertTriangle` mudaria o componente sem ganho para o leitor de tela.

Contraste, claro: `amber-800` sobre `amber-50` = **14,08:1** (AA e AAA para texto pequeno), calculado por script (`/tmp/claude-0/s/944647417887/scratchpad/ux-b78-calc.py`) a partir dos valores OKLCH do Tailwind 4.3.0 instalado (`node_modules/tailwindcss/theme.css:34` e `:42`), convertidos para sRGB. Contraste, escuro: **não medido** (o fundo é `amber-500` a 10% sobre o fundo da página, que não conferi).

### Cabeçalho ausente ou inválido

- **Ausente (os dois):** é a exportação completa; a tela fica como hoje (`success`, classe neutra). Não é escolha: AC1 e AC9.
- **Presente e inválido, sem nenhum válido no outro:** é pergunta ao dono (D5 e pergunta 2). **Recomendação do `@ux-design-expert` (não é decisão):** mostrar um texto genérico, sem número, em vez de calar. Motivo: um cabeçalho presente quer dizer que o servidor marcou o arquivo como parcial (a rota só o envia junto do aviso de dentro, `route.ts:220-227`); calar devolve "Arquivo pronto" e esconde o risco que a story existe para mostrar. Texto proposto, se o dono escolher o genérico (127 caracteres): `Arquivo pronto, mas pode estar parcial. Veja se há aviso na última linha do arquivo. Se o download não aparecer, tente de novo.` "Última linha" é onde o aviso de dentro fica no CSV (`web/src/lib/lab/export-csv.ts:52`) e no XLSX (`web/src/lib/lab/export-xlsx.ts:66`); "veja se há" porque, com cabeçalho estragado, não dá para garantir o que veio no arquivo. Se o dono preferir calar, a story fica como o Desenho propõe.
- **Um válido e outro inválido:** mostra só a parte válida (AC2), sem o genérico.

### Não conferido (`@ux-design-expert`)

- Leitura real por leitor de tela (NVDA, VoiceOver, TalkBack) do ponto e vírgula, dos parênteses e de números grandes.
- Contraste no tema escuro.
- Quebra de linha do texto combinado (até 328 caracteres no exemplo) em tela de celular; só o comprimento foi medido.
- Se o histórico completo deixa o veterinário achar o laudo ilegível (a lista não o marca; não abri a página de cada laudo).

## Critérios de Aceitação

Todos testáveis por unidade (módulo puro e componente com o React simulado de `web/tests/unit/support/componente/`); sem navegador. Os literais abaixo são os textos do `@ux-design-expert` (seção "Texto"), aceitos pelo `@po` (D1); o teste os escreve **à mão, letra a letra** (sem montar o esperado pela mesma função). O rascunho do `@sm` ("Ele contém os...", "ficou fora do arquivo", "nesta ficha") não vale mais.

1. **AC1 (cabeçalho ausente).** Resposta 200 sem `X-Export-Truncated` e sem `X-Export-Skipped`: `runExportDownload` devolve exatamente `{ ok: true, blob, filename }` (sem a chave `partialNotice`, nem `undefined`); `exportPartialNotice` devolve `null`; o texto da região é `Arquivo pronto. Se o download não aparecer, tente de novo.` com a classe neutra. O teste existente `lab-export-download.test.ts:327` segue verde sem edição.
2. **AC2 (cabeçalho inválido).** Para cada valor da lista abaixo, em cada um dos dois cabeçalhos (sozinho e junto de um válido no outro), o cabeçalho inválido é ignorado: nenhuma contagem sua aparece, nenhum erro, nenhum log, e o resto do resultado é o do caso sem aviso (ou só o aviso do cabeçalho válido). Truncated: `''`, `total=250`, `limit=200`, `total=250;limit=200`, `total=250; limit=200 ` (espaço no fim), `total=200; limit=200`, `total=100; limit=200`, `total=0250; limit=200`, `total=-1; limit=200`, `total=1e3; limit=200`, `total=250.5; limit=200`, `total=9007199254740993; limit=200`, `total=<b>x</b>; limit=200`, `Total=250; Limit=200`, `total=250; limit=1`, `total=3; limit=1`, `total=250; limit=0` (D3: `limit` tem de ser ≥ 2), e um valor de 5000 caracteres. Skipped: `''`, `0`, `-1`, `01`, `1.5`, `1e2`, `abc`, ` 3`, `3 `, `9007199254740992`, `<script>`, e um valor de 5000 caracteres. Junto de `X-Export-Truncated: total=250; limit=200` válido, `X-Export-Skipped` `200` e `201` também são inválidos (D8: com corte, ilegíveis têm de ser menos que `limit`) e o texto é exatamente o do truncamento sozinho do AC3; `199` é válido (forma plural combinada). Nenhum caractere de nenhum desses valores aparece no texto montado. Cabeçalho presente e inválido sem nenhum válido no outro: `null` e a tela de hoje (D5, caminho conservador; pergunta 1 ao dono, condição de parada do merge).
3. **AC3 (truncamento válido).** `X-Export-Truncated: total=250; limit=200` sozinho: a região mostra, com a classe `WARNING_CLASS`, `Arquivo pronto, mas parcial. Só entraram os 200 laudos mais recentes de 250 (pela data de envio); os 50 mais antigos ficaram de fora e continuam no histórico completo. Se o download não aparecer, tente de novo.`; com `total=201; limit=200`: `Arquivo pronto, mas parcial. Só entraram os 200 laudos mais recentes de 201 (pela data de envio); o mais antigo ficou de fora e continua no histórico completo. Se o download não aparecer, tente de novo.` (singular); com `total=3; limit=2` (menor `limit` aceito, D3): `Arquivo pronto, mas parcial. Só entraram os 2 laudos mais recentes de 3 (pela data de envio); o mais antigo ficou de fora e continua no histórico completo. Se o download não aparecer, tente de novo.`.
4. **AC4 (ilegível válido).** `X-Export-Skipped: 1` sozinho: `Arquivo pronto, mas incompleto. 1 laudo concluído não pôde ser lido pelo sistema e ficou de fora. Confira esse laudo antes de usar o arquivo. Se o download não aparecer, tente de novo.`; `X-Export-Skipped: 3` sozinho: `Arquivo pronto, mas incompleto. 3 laudos concluídos não puderam ser lidos pelo sistema e ficaram de fora. Confira esses laudos antes de usar o arquivo. Se o download não aparecer, tente de novo.`.
5. **AC5 (os dois válidos).** Abertura "parcial" uma vez, frase de truncamento, frase de ilegível na forma combinada ("Dos {limit}, ..."), fecho uma vez, nessa ordem (a mesma do aviso de dentro do arquivo, truncamento primeiro, `route.ts:220`). `total=250; limit=200` e `Skipped: 2`: `Arquivo pronto, mas parcial. Só entraram os 200 laudos mais recentes de 250 (pela data de envio); os 50 mais antigos ficaram de fora e continuam no histórico completo. Dos 200, 2 não puderam ser lidos pelo sistema e também ficaram de fora. Confira esses laudos antes de usar o arquivo. Se o download não aparecer, tente de novo.`; `total=201; limit=200` e `Skipped: 1`: `Arquivo pronto, mas parcial. Só entraram os 200 laudos mais recentes de 201 (pela data de envio); o mais antigo ficou de fora e continua no histórico completo. Dos 200, 1 não pôde ser lido pelo sistema e também ficou de fora. Confira esse laudo antes de usar o arquivo. Se o download não aparecer, tente de novo.`.
6. **AC6 (texto fixo).** O texto é montado só de literais fixos mais inteiros que o código recalculou a partir dos valores validados (`total`, `limit`, `total - limit`, `skipped`). Teste: com um valor válido seguido de lixo (`total=250; limit=200; <img>` e `3<img>`), nada do lixo aparece e o cabeçalho inteiro é descartado (AC2). Guardrail: `web/tests/unit/guardrails/exportacao-download.test.ts` (`moduleProblems` e `componentProblems`) verde **sem edição** (o módulo continua sem import, sem `console.`, sem `.message`, sem `.json(`, sem `.text(`; o componente sem `role="alert"`).
7. **AC7 (leitor de tela e estado).** A região continua única, `role="status"` e `aria-live="polite"` (`lab-export-download-links.test.ts:54`); o aviso ocupa a mesma região no lugar de `success`; o aviso não aparece se `triggerBlobDownload` devolve `unexpected` (teste com `createObjectURL` que lança, junto de cabeçalho válido: texto `Não foi possível baixar o arquivo. Atualize a página e tente de novo.` com a classe de aviso, sem o aviso de parcial); novo download e desmonte durante o download seguem como em `LAB-FIX-016 AC16 (f)` e `(g)` (testes existentes verdes sem edição).
8. **AC8 (rota sem mudança).** `git diff 11449ba -- web/src/app/api/lab/export/route.ts` vazio; `web/tests/unit/api-handlers-lab.test.ts` (as asserções dos dois cabeçalhos, `:320-323`, `:357`, `:410-411`, `:451-452`, `:639`) e `web/tests/unit/guardrails/rotas-e-autorizacao.test.ts:966` verdes sem edição; nenhum `Access-Control-Expose-Headers`.
9. **AC9 (exportação completa sem mudança de tela).** Com 200 ou menos laudos legíveis (sem os dois cabeçalhos), o texto, a classe e o `aria` da região são os de hoje (AC1); os 25 testes de `lab-export-download.test.ts` e os de `lab-export-download-links*.test.ts` passam sem edição.
10. **AC10 (sem PII).** Nenhum `console.*` novo; o aviso não contém nome de paciente, nome de arquivo, id nem texto da rota; teste com a sentinela `SENTINELA_INTERNA_export` (já usada em `lab-export-download-links-comportamento.test.ts:22`) nos cabeçalhos de nome e de erro: ela nunca aparece na região.
11. **AC11 (gate).** `npm run lint`, `npm run typecheck`, `npm test` verdes e "Piso de cobertura: OK." (`src/lib/**` e `export-download.ts` com a cobertura de hoje); teste novo escrito antes (vermelho: a função não existe) e depois verde.

## Mutantes que `@dev` e `@qa` devem matar

M1 aceitar `total=0250` (regex frouxa sem `^[1-9]`); M2 aceitar `total <= limit`; M3 usar `parseInt` (aceita `250abc`, `1e3`); M4 tirar `Number.isSafeInteger`; M5 não ancorar a regex (`^`/`$`); M6 montar o texto com o valor bruto do cabeçalho; M7 trocar `total - limit` por `total`; M8 singular/plural invertido; M9 aviso de parcial mesmo quando `triggerBlobDownload` devolve `unexpected`; M10 `undefined` em vez de chave ausente (quebra `:327`); M11 abertura repetida quando os dois avisos vêm juntos; M12 ordem trocada (ilegível antes do truncamento); M13 classe neutra no aviso; M14 `Number(x)` sem a regex (aceita ` 3`, `0x10`, `1e2`); M15 `console.error` com o valor do cabeçalho.

Acrescentados pelo `@po` (decisões D1, D3, D5 e D8): M16 aceitar `limit` 1 ou 0 (D3; daria "os 1 laudos"); M17 aceitar `skipped` ≥ `limit` junto do truncamento (D8; daria "Dos 200, 200 não puderam..."); M18 abertura trocada ("incompleto" no truncamento ou no combinado, "parcial" no só ilegível); M19 frase de ilegível na forma errada (a sozinha no combinado ou a "Dos {limit}, ..." sem truncamento); M20 qualquer texto (genérico ou não) com cabeçalho presente e inválido e nenhum válido (D5); M21 fecho ausente ou repetido; M22 `skipped` inválido no combinado derruba também o truncamento (o válido tem de continuar, AC2); M23 `partialNotice` anexado ao resultado de falha ou de `aborted`; M24 o texto antigo do rascunho do `@sm` ("Ele contém os", "nesta ficha"). Equivalente aceitável só com motivo por leitura escrito no gate (ex.: `Number(x)` depois da regex ancorada, que é o mesmo que M14 com regex).

## Tarefas (ordem TDD)

- [x] 1. `@ux-design-expert` revisa o rascunho de texto e devolve a tabela final (D1); `@po` valida a story (GO 9/10, 2026-12-15).
- [x] 2. Testes vermelhos em `web/tests/unit/lab-export-download.test.ts` para `exportPartialNotice` (AC1, AC2, AC3, AC4, AC5, AC6, AC10) e em `web/tests/unit/lab-export-download-links-comportamento.test.ts` para o componente (AC3, AC4, AC5, AC7, AC9, AC10), com `fakeResponse` (`lab-export-download.test.ts:57-71`) e `resposta` (`lab-export-download-links-comportamento.test.ts`, hoje com `cabecalhos` só de `content-type` e `content-disposition`) estendidos por parâmetro opcional para `x-export-truncated` e `x-export-skipped`, sem mudar as chamadas existentes. Comentários e títulos dos testes: os da seção "Validação do `@po`".
- [x] 3. `exportPartialNotice` e o campo condicional `partialNotice` em `web/src/lib/lab/export-download.ts` (sem import).
- [x] 4. `ExportDownloadLinks.tsx`: usar `result.partialNotice` depois de `triggerBlobDownload` (AC7).
- [x] 5. Conferir que a rota e os testes de rota/guardrail seguem sem diff (AC8); rodar o gate (AC11); preencher a File List real.

## Riscos

- **Texto longo na região polida**: o anúncio fica maior que o de hoje; o `@ux-design-expert` avalia (D1).
- **Cabeçalho que some no caminho (CDN, proxy)**: o aviso simplesmente não aparece e a tela fica como hoje, que já é o comportamento atual; o arquivo continua avisando por dentro e pelo `_parcial`. Não é regressão, mas a prova em produção não existe (D4).
- **Mudança futura do formato do cabeçalho na rota**: o parse estrito deixa de reconhecer e o aviso some em silêncio. Mitigação: AC8 mantém a rota e os testes dela fixos, e o teste do módulo fixa o literal `total=250; limit=200`, o mesmo de `api-handlers-lab.test.ts:357`; uma mudança de formato derruba os dois testes (um dos lados).
- **Conflito com guardrail**: o módulo puro não pode importar `EXPORT_LAUDO_LIMIT` (`moduleProblems` proíbe import); por isso o limite vem do cabeçalho, não da constante (D3).
- **Número do cabeçalho divergir da realidade**: é o que a própria rota calcula (`count: 'exact'`, `route.ts:125`); a tela repete o que o servidor disse, não recalcula contra o banco.

## Fora de escopo

Mudar a rota, o arquivo (CSV/XLSX), o nome do arquivo ou o `_parcial`; ler corpo de resposta; avisar no 404 (B-49, já feita); paginar ou aumentar o limite de 200; explicar a causa do laudo ilegível; prova em navegador (D4); qualquer texto fora do aviso de parcial; calculadoras, valores clínicos ou unidades.

## Não conferido (registro do `@sm`)

- `npm run lint`, `typecheck`, `npm test` e o piso de cobertura: não rodados (worktree sem `node_modules`); a base de 2680 testes é a do orquestrador (`main` em `d7eba56`), a conferir pelo `@dev`.
- Comportamento em navegador real e em produção (cabeçalhos `X-Export-*` chegando ao `fetch` atrás da Vercel): não conferido; a conclusão "mesma origem, sem `Access-Control-Expose-Headers`" é por leitura e pela regra do navegador, sem execução.
- O teste Playwright `web/tests/e2e/local-extraction-auth.spec.ts:134` (caminho feliz da `LAB-FIX-016`) não foi executado (COND-LF16-01, com o dono, junto da A-09); esta story não o altera.
- Onde o aviso de dentro aparece no XLSX: lido só no CSV (`web/src/lib/lab/export-csv.ts:50-52`, última linha); XLSX não lido.
- Texto final: depende do `@ux-design-expert`; o rascunho não foi revisado por ele.
- Protótipo `proto.mjs` testa só a validação e a montagem do texto em Node puro; não é código da story.

## Invariantes respeitados

Rota e autorização inalteradas (`authorizeClinicalRoute`, tenancy por `clinic_id`, cota); sem service role; sem migration; sem PII em log ou na tela; texto fixo; nenhum valor clínico novo; calculadoras não tocadas; guardrails existentes sem afrouxar.

## File List (prevista)

- `docs/stories/REL-FIX-111.exportacao-da-ficha-avisa-arquivo-parcial-pelos-cabecalhos-x-export.md` (esta story)
- `web/src/lib/lab/export-download.ts` (função `exportPartialNotice` e campo condicional)
- `web/src/components/lab/ExportDownloadLinks.tsx` (uso do aviso)
- `web/tests/unit/lab-export-download.test.ts` (testes da função e do campo; `fakeResponse` com os dois cabeçalhos)
- `web/tests/unit/lab-export-download-links-comportamento.test.ts` (testes do componente)
- `web/tests/unit/lab-export-download-links.test.ts` (só se o `@dev` precisar fixar a região única com o aviso)
- Sem diff: `web/src/app/api/lab/export/route.ts`, `web/tests/unit/api-handlers-lab.test.ts`, `web/tests/unit/guardrails/exportacao-download.test.ts`, `web/tests/unit/guardrails/rotas-e-autorizacao.test.ts`, `supabase/`, `docs/plano-conclusao-2026-12.md` e `docs/STATUS.md` (o orquestrador edita o plano depois).

### File List (real, `@dev`)

- `docs/stories/REL-FIX-111.exportacao-da-ficha-avisa-arquivo-parcial-pelos-cabecalhos-x-export.md` (status, checkboxes, File List, Dev Agent Record, Change Log)
- `web/src/lib/lab/export-download.ts` (`exportPartialNotice`, validação dos dois cabeçalhos e `partialNotice` condicional no resultado de sucesso)
- `web/src/components/lab/ExportDownloadLinks.tsx` (aviso no lugar de `success`, `WARNING_CLASS`, só quando `triggerBlobDownload` devolve `success`)
- `web/tests/unit/lab-export-download.test.ts` (8 testes novos; `fakeResponse` com `truncated` e `skipped` opcionais; import de `exportPartialNotice`)
- `web/tests/unit/lab-export-download-links-comportamento.test.ts` (4 testes novos; `resposta` com o 4.º parâmetro opcional `exportacao`)
- `web/tests/unit/lab-export-download-links.test.ts`: não tocado (a região única já é fixada pelos testes novos do comportamento).
- Sem diff (conferido com `git diff --stat 11449ba`, saída vazia): `web/src/app/api/lab/export/route.ts`, `web/tests/unit/api-handlers-lab.test.ts`, `web/tests/unit/guardrails/`, `supabase/`.

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1 — Texto do aviso.** Proposta: a tabela do rascunho, depois de revisada pelo `@ux-design-expert` (tom, "incompleto" ou "parcial", fecho, anúncio por leitor de tela). Sem revisão dele, a story não passa de Draft.
- **D2 — Teto do número.** Proposta: **nenhum teto inventado**; só inteiro positivo, dígitos canônicos e `Number.isSafeInteger`. Alternativa: um teto declarado (por exemplo, 9 dígitos); o `@sm` não tem número de origem para escolher, e o valor, se existir, é decisão do `@po` (e não de memória).
- **D3 — Limite: do cabeçalho ou da constante.** Proposta: usar o `limit` do cabeçalho (validado, `total > limit`), sem importar `EXPORT_LAUDO_LIMIT` (o módulo é puro e o guardrail proíbe import). Alternativa: exigir `limit === 200` com a constante duplicada no módulo (dois lugares para mudar).
- **D4 — Prova em navegador.** Proposta: não bloqueia o Done (mesma condição da `LAB-FIX-016`, D5); fica registrada como condição com o dono, se o `@po` quiser, vira a linha **B-174** (renumerada pelo `@po`).
- **D5 — Cabeçalho presente mas inválido.** Proposta: ignorar em silêncio (tela como hoje, o arquivo já avisa por dentro). Alternativa: um texto genérico sem número ("pode estar incompleto"), que é mais seguro e acrescenta um texto novo a revisar pelo `@ux-design-expert`.
- **D6 — Campo condicional no resultado.** Proposta: `partialNotice` só quando há aviso, para não editar `lab-export-download.test.ts:327`. Alternativa: sempre presente, editando essa asserção (precisa de decisão explícita: regra da casa, edita-se, não se apaga).
- **D7 — Aviso e "Arquivo pronto".** Proposta: o aviso **substitui** o `success` (uma frase só, um anúncio). Alternativa: mostrar `success` e o aviso numa segunda região (dois anúncios; o guardrail e `lab-export-download-links.test.ts:54` exigem uma única região `role="status"`, teria de ser editado).

## Perguntas ao dono (linguagem simples)

1. Quando a planilha sair incompleta, o aviso deve aparecer **no lugar** de "Arquivo pronto" (uma frase só, recomendado) ou junto dela?
2. Se o sistema não conseguir entender o aviso que o servidor mandou (por exemplo, um número estranho), prefere que a tela **não diga nada** (como hoje, e o arquivo já avisa por dentro) ou que diga de forma geral "o arquivo pode estar incompleto"?
3. Para o texto, "arquivo parcial" ou "arquivo incompleto" soa melhor para o dia a dia da clínica? (Hoje o arquivo usa "parcial" quando passa de 200 laudos e "incompleto" quando um laudo não pôde ser lido.)

## Divergências entre a linha B-78 do plano e o código desta árvore

| Linha B-78 | Código em `11449ba` |
|---|---|
| Cabeçalhos em `route.ts:218-221` | `route.ts:224-227` (montagem) e `:237`, `:252` (uso); o plano está defasado |
| "Decidir junto com a B-49" | B-49 concluída; só mexeu no 404 (`route.ts:213`); nada a decidir sobre o 200 |
| "Depois da B-41 a ficha mostra só 'Arquivo pronto'" | Confere: `EXPORT_MESSAGES.success`, `export-download.ts:22`, usado em `ExportDownloadLinks.tsx:62` |
| "Estimativa 0,25 d" | Mantida (palpite) |

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Objetivo e valor claros, problema em linguagem simples | OK |
| Relação com o plano e dependências (B-41, B-49 Done) | OK |
| Arquivos a mudar identificados; rota e testes de rota sem diff | OK |
| Referências com `arquivo:linha` conferidas por leitura | OK |
| ACs testáveis: ausente, inválido e válido; texto letra a letra; rota sem mudança; exportação completa sem mudança de tela | OK |
| Texto novo marcado como rascunho para o `@ux-design-expert` | OK (pendente a revisão dele) |
| Sem invenção (Art. IV): números só de leitura ou do protótipo; teto não inventado (D2) | OK |
| Execução do gate | Pendente (não rodado) |

`[AUTO-DECISION]` Função pura nova no módulo existente em vez de módulo novo → motivo: `export-download.ts` já é o módulo puro guardado por `moduleProblems`; módulo novo exigiria guardrail novo.
`[AUTO-DECISION]` Campo `partialNotice` só quando há aviso → motivo: `lab-export-download.test.ts:327` usa `deepEqual`; a regra pede não editar teste existente sem decisão.
`[AUTO-DECISION]` Sem teto numérico inventado → motivo: Art. IV; vira D2.

## Texto proposto para o plano

Linha física única, 6 colunas e 7 barras (tabela B). Reescrita pelo `@po` a partir da linha B-78 do `origin/main` (`11449ba`, `docs/plano-conclusao-2026-12.md:136`, que já abre com a decisão do dono); substitui a proposta do `@sm`. O orquestrador troca `{PR}`, `{merge}` e `{CI}` quando houver:

| B-78 | **Decisão do dono em 2026-12-15: entra, com prioridade baixa**; **Implementada pela `REL-FIX-111`** (GO 9/10 do `@po` em 2026-12-15; PR {PR}, merge {merge}, CI {CI}). Exportação na ficha: avisar na própria ficha quando o arquivo baixado é parcial. No 200 a rota já manda `X-Export-Truncated` (`total=<n>; limit=200`) e `X-Export-Skipped` (`<n>`) (`web/src/app/api/lab/export/route.ts:224-227`; o plano citava `:218-221`), e o arquivo já avisa por dentro e pelo sufixo `_parcial`; depois da B-41 a ficha mostrava só "Arquivo pronto". A ficha passa a ler só esses dois cabeçalhos (mesma origem, sem `Access-Control-Expose-Headers`): inteiro positivo seguro, `total` maior que `limit`, `limit` de 2 para cima e, com corte, ilegíveis menos que `limit`; texto fixo do `@ux-design-expert` ("Arquivo pronto, mas parcial." ou "…incompleto.", com as contagens recalculadas) no lugar de "Arquivo pronto", na mesma região `role="status"` polida e com a classe de aviso; cabeçalho ausente ou inválido deixa a tela como hoje (pergunta aberta ao dono: se ele pedir texto genérico antes do merge, o merge para); rota sem mudança. A B-49 só mexeu no 404 e não deixou nada a decidir sobre o 200 (origem: D4 da `LAB-FIX-016`). Prova em navegador: B-174. Baixa prioridade | `@ux-design-expert` `@sm` `@po` `@dev` `@qa` | B-41, B-49 | 0,25 d | Decisão do dono registrada; teste de unidade com cabeçalho ausente, inválido e válido e texto fixo letra a letra; componente com a região única `role="status"`; mutantes M1 a M24 da story mortos ou equivalentes declarados; rota, testes de rota e guardrail sem diff; `lint`, `typecheck` e `test` verdes com o piso de cobertura |

Linha nova **só se o `@po` cortar a prova em navegador (D4)**; o `@po` cortou, então ela entra, com o número **B-174** (renumerada: o número reservado pelo `@sm` foi tomado por outro item). Linha física única, 6 colunas e 7 barras:

| B-174 | Aviso de arquivo parcial na ficha (B-78, `REL-FIX-111`): prova em navegador. O teste de unidade cobre o módulo e o componente com React simulado; falta provar, em navegador, com um paciente de mais de 200 laudos concluídos ou com um laudo ilegível, que os cabeçalhos `X-Export-Truncated` e `X-Export-Skipped` chegam ao `fetch` (inclusive atrás da Vercel) e que a região `role="status"` anuncia o aviso. Depende de paciente real ou massa de teste e de decisão do dono (junto da A-09, como a COND-LF16-01). Baixa prioridade | `@qa` `@dev` | B-78 | 0,25 d (palpite) | Teste Playwright escrito e execução registrada; se não executado, condição com o dono; sem dado clínico real no repositório |

## Validação do `@po` (validate-next-story, 10 pontos)

Pax, 2026-12-15, árvore em `9ba7171` (`local/b78`). Cada `arquivo:linha` da story e da seção do `@ux-design-expert` foi relido no código (lista em "O que o `@po` conferiu"). Sondas fora da árvore: cópia `git archive HEAD` em `/tmp/claude-0/s/944647417887/scratchpad/po-b78/copy/` (com `node_modules` por link só na cópia) e protótipo descartável `/tmp/claude-0/s/944647417887/scratchpad/po-b78/probe.mjs` (não é a implementação).

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Título claro e objetivo | PASS | diz onde (ficha), o quê (aviso de arquivo parcial) e de onde vem (cabeçalhos `X-Export-*`) |
| 2 | Descrição completa (problema, por quê) | PASS | "Em linguagem simples" para o dono; "No código" conferido linha a linha |
| 3 | Critérios de aceitação testáveis | PASS | AC1 a AC11 com literais letra a letra (agora os do `@ux-design-expert`), listas de inválidos e diff vazio da rota |
| 4 | Escopo (dentro e fora) | PASS | rota, arquivo, nome, 404 e navegador fora; navegador vira B-174 |
| 5 | Dependências | PASS | B-41 e B-49 no `main`; a B-49 só mexeu no 404 (`route.ts:213`) |
| 6 | Estimativa | PASS | 0,25 d (a do plano; palpite) |
| 7 | Valor | PASS | aviso na hora, sem abrir o arquivo; prioridade baixa do dono |
| 8 | Riscos | PASS | cabeçalho que some no caminho, formato que muda, guardrail; acrescentado o "Dos 200, 200" (D8) |
| 9 | Critério de pronto | PASS | gate, mutantes M1 a M24, regra de parada do `@qa` abaixo |
| 10 | Alinhamento com plano e épico | PARTIAL | a linha B-78 cita `route.ts:218-221` (hoje `:224-227`) e "decidir junto com a B-49" (já resolvido); o número de linha reservado pelo `@sm` foi tomado por outro item (renumerado para B-174); D5 segue com o dono |

**Veredito: GO, 9/10. Status: Draft → Ready.** Confiança alta: mudança pequena, num módulo puro e num componente já cobertos por 46 testes e por um guardrail de fonte.

### Decisões do `@po` (fecham as D1 a D7 do `@sm` e a pendência do `@ux-design-expert`)

- **D1 (texto): aceito o texto do `@ux-design-expert`, sem mudança.** Conferido: "pela data de envio" é a ordem do corte (`route.ts:129`); "Dos {limit}" é verdade porque os ilegíveis são contados dentro dos lidos (`route.ts:145-151`, consulta com `.limit`, `:130`); "continuam no histórico completo" aponta para o link que existe (`page.tsx:338-342`) e para a lista sem filtro de status (`laudos/page.tsx:85-91`); "nesta ficha" do rascunho prometeria lugar errado (`page.tsx:150`, janela de 50). Comprimentos medidos pela sonda do `@po`: 210, 202, 184, 194, 328 e 312 caracteres, iguais aos do `@ux-design-expert`. AC3 a AC5 atualizados.
- **D2 (teto): sem teto inventado.** Só a regex ancorada e `Number.isSafeInteger`. Valor de 5000 caracteres continua inválido pela regex.
- **D3 (`limit`): do cabeçalho, aceito só com `limit` ≥ 2.** Não duplico `EXPORT_LAUDO_LIMIT` no módulo (o guardrail proíbe import e a cópia seria um segundo lugar para mudar). O ≥ 2 vem só da gramática ("os {limit} laudos" só tem plural) e não muda nada para a rota de hoje, que manda 200 (`export-selection.ts:9`). Abaixo de 2: cabeçalho inválido.
- **D4 (navegador): não bloqueia o Done; vira a linha B-174.** Mesma condição da `LAB-FIX-016` (COND-LF16-01, junto da A-09).
- **D5 (cabeçalho presente e inválido): calar, como hoje.** É o caminho que não inventa comportamento: nenhum texto novo sem o dono, e a tela fica exatamente como já está no `main` (o arquivo continua avisando por dentro e pelo `_parcial`). A recomendação do `@ux-design-expert` (texto genérico de 127 caracteres) fica registrada como alternativa, **não implementada**. **Pergunta aberta ao dono (pergunta 1 abaixo). Condição de parada:** se o dono responder pelo texto genérico (ou por qualquer texto) antes do merge, o merge para, a story volta ao `@sm` para um AC novo (e o AC2/M20 mudam por edição, com a decisão citada), o texto passa pelo `@ux-design-expert` e pelo `@po`; isso não conta como iteração do `@dev`. Se ele responder depois do merge, vira story nova.
- **D6 (campo condicional): aceito.** `partialNotice` só quando há aviso; o `deepEqual` de `lab-export-download.test.ts:327` segue sem edição.
- **D7 (aviso no lugar de "Arquivo pronto"): aceito**, uma região, um anúncio polido (guardrail `exportacao-download.test.ts:54` e `lab-export-download-links.test.ts:54`). A pergunta 1 do `@sm` ao dono fica respondida pelo `@po` (substitui) e a pergunta 3 pelo `@ux-design-expert` (as duas palavras, como no arquivo).
- **D8 (nova, do `@po`): com truncamento válido, `X-Export-Skipped` só vale se for menor que `limit`.** Motivo, pelo código: a rota lê no máximo `limit` laudos (`route.ts:130`); se todos fossem ilegíveis, nada sobraria e a resposta seria 404 sem cabeçalho (`route.ts:209-215`); então num 200 com corte os ilegíveis são no máximo `limit - 1`. Sem esta regra, um cabeçalho estragado daria "Dos 200, 500 não puderam ser lidos". Fora da regra, o `Skipped` é tratado como inválido (D5: só ele cala; o truncamento válido continua).

### Notas ao `@dev` (do código, não opinião)

- O guardrail lê o texto da fonte, **comentários incluídos**: no módulo, nada de `.message`, `statusText`, `console.`, `.json(`, `.text(` (`exportacao-download.test.ts:53`); no componente, também `.focus(` e `role="alert"` (`:54`). Os casos de mutação do guardrail procuram trechos exatos do componente que têm de continuar iguais: `      if (controller.signal.aborted) return\n`, `        busyRef.current = false\n`, `        setBusy(false)\n`, `event.preventDefault()`, `role="status"` (`:176-201`), e a âncora `export function exportDownloadUrl(` no módulo (`:155`).
- `ExportDownloadResult` (`export-download.ts:125-128`) ganha `partialNotice?: string` só no ramo `ok: true`.
- A sonda do `@po` mostra a ordem de validação que bate com os AC: valida truncamento; valida skipped; com truncamento válido, descarta skipped ≥ `limit`; sem nada válido, `null`.

### Texto exato para os testes (o `@dev` copia; o `@qa` confere)

Em `web/tests/unit/lab-export-download.test.ts`, comentário logo antes do primeiro teste novo:

```ts
// REL-FIX-111 (B-78): aviso de arquivo parcial lido só dos cabeçalhos X-Export-Truncated e
// X-Export-Skipped do 200. Esperados escritos à mão, letra a letra (textos do
// @ux-design-expert aceitos pelo @po); nunca montados pela função testada. Cabeçalho
// ausente ou inválido dá null, sem texto e sem registro (D5, caminho conservador; pergunta
// aberta ao dono: se ele pedir texto genérico antes do merge, o merge para).
```

Em `web/tests/unit/lab-export-download-links-comportamento.test.ts`, comentário logo antes do primeiro teste novo:

```ts
// REL-FIX-111 (B-78): com cabeçalho válido, o aviso de arquivo parcial ocupa a mesma região
// role="status" polida no lugar de "Arquivo pronto", com a classe de aviso. Sem cabeçalho ou
// com cabeçalho inválido, a tela é a de hoje. Se createObjectURL lança, vale unexpected e o
// aviso de parcial não aparece. Esperados literais escritos à mão.
```

Títulos dos testes novos (prefixo fixo `REL-FIX-111 ACn:`; um teste pode cobrir mais de um caso por laço):

- `REL-FIX-111 AC1: 200 sem os dois cabeçalhos devolve exatamente { ok, blob, filename } e exportPartialNotice dá null`
- `REL-FIX-111 AC2: cada valor inválido de X-Export-Truncated é ignorado, sozinho e junto de um X-Export-Skipped válido`
- `REL-FIX-111 AC2: cada valor inválido de X-Export-Skipped é ignorado, sozinho e junto de um X-Export-Truncated válido`
- `REL-FIX-111 AC2: com corte, X-Export-Skipped igual ou maior que o limite é ignorado e o truncamento continua (D8)`
- `REL-FIX-111 AC3: truncamento válido, plural, singular e menor limite aceito, letra a letra`
- `REL-FIX-111 AC4: laudo ilegível sozinho, singular e plural, letra a letra`
- `REL-FIX-111 AC5: os dois juntos, abertura e fecho uma vez, truncamento antes do ilegível, letra a letra`
- `REL-FIX-111 AC6: valor válido seguido de lixo descarta o cabeçalho inteiro e nada do lixo aparece`
- `REL-FIX-111 AC7: na ficha, o aviso substitui "Arquivo pronto" na região única com a classe de aviso`
- `REL-FIX-111 AC7: createObjectURL que lança com cabeçalho válido mostra unexpected, sem o aviso de parcial`
- `REL-FIX-111 AC9: na ficha, sem os cabeçalhos, texto, classe e região são os de hoje`
- `REL-FIX-111 AC10: a sentinela nos cabeçalhos de nome e de erro nunca aparece na região`

Comentário de uma linha na função nova do módulo (sem `.message` nem `console.` no texto):

```ts
/** REL-FIX-111 (B-78): texto fixo do aviso de arquivo parcial a partir dos cabeçalhos X-Export-*, ou null (ausente ou inválido). */
```

### Regra de parada do gate do `@qa`

**Volta ao `@dev` (conta iteração; no máximo 2; na terceira reprovação, para e escala ao `@po`):**

1. qualquer literal diferente dos AC3 a AC5 (letra, espaço, acento, pontuação) ou esperado montado pela própria função;
2. qualquer mutante M1 a M24 vivo sem motivo de equivalência escrito por leitura e aceito pelo `@qa`;
3. algum texto na região com cabeçalho presente e inválido e nenhum válido (D5), ou `partialNotice` presente como `undefined`;
4. teste existente editado, removido, pulado ou afrouxado; guardrail editado; diff em `route.ts`, `api-handlers-lab.test.ts` ou `rotas-e-autorizacao.test.ts`; `Access-Control-Expose-Headers` em qualquer lugar;
5. `lint`, `typecheck` ou `test` vermelhos, ou "Piso de cobertura" sem OK;
6. `console.` novo, PII, `role="alert"`, `aria-live="assertive"` ou segunda região `role="status"`;
7. File List real diferente dos arquivos tocados.

**Vira registro sem iteração (achado low no gate; linha nova do plano só se o orquestrador decidir, nunca bloqueia o PASS):** prova em navegador e atrás da Vercel (já é a B-174, não abrir outra); contraste do tema escuro; leitura real por leitor de tela; quebra de linha no celular; mutante equivalente fora do diff; sugestão de redação (o texto é do `@ux-design-expert` e do `@po`, não se troca no gate).

**Parada externa (não é iteração):** resposta do dono à pergunta 1 diferente de "calar" antes do merge: o merge para (ver D5).

### Perguntas abertas ao dono (linguagem simples)

1. Se a tela receber do servidor um aviso de planilha incompleta que ela não consegue entender, você prefere que ela fique calada como hoje (a planilha continua avisando por dentro) ou que mostre "Arquivo pronto, mas pode estar parcial. Veja se há aviso na última linha do arquivo."?
2. A prova no navegador de verdade, com um paciente de mais de 200 laudos ou com laudo ilegível, pode ficar para quando você fizer o teste combinado da A-09, sem segurar esta entrega?
3. Os textos novos do aviso (por exemplo, "Arquivo pronto, mas parcial. Só entraram os 200 laudos mais recentes de 250…") estão claros para o dia a dia da clínica, ou quer mudar alguma palavra?

### O que o `@po` conferiu

- Por leitura, todas as referências da story e do `@ux-design-expert`: `route.ts:125`, `:129`, `:130`, `:145-151`, `:155-156`, `:213-214`, `:220`, `:223`, `:224-227`, `:237`, `:252`; `export-download.ts:21`, `:22`, `:53-54`, `:125-128`, `:139`, `:140-153`, `:160`, `:200`; `ExportDownloadLinks.tsx:16`, `:17`, `:37`, `:40`, `:62`, `:101-106`; `export-selection.ts:9`, `:30`, `:31`, `:40-46`, `:103`; `page.tsx:150`, `:338-342`, `:355`; `laudos/page.tsx:85-91` (sem "não pôde" nem `isStoredResultadoIA`); `LaudoIlegivelAviso.tsx:16`, `:21`; `export-csv.ts:52`; `export-xlsx.ts:66`; guardrail `exportacao-download.test.ts:53`, `:54`, `:57`; `lab-export-download.test.ts:57-71`, `:327`; `lab-export-download-links.test.ts:54`; `lab-export-download-links-comportamento.test.ts:22`; `api-handlers-lab.test.ts:320`, `:323`, `:357`, `:410-411`, `:451-452`, `:639`; `rotas-e-autorizacao.test.ts:966`. Todas conferem.
- `grep` de `X-Export`/`x-export` em `web/src` e `web/tests`: só a rota escreve (`route.ts:225-226`); nenhum leitor em `src`. `grep` de `Access-Control`/`cors` em `web/src` e `web/next.config.*`: nada.
- Medido na cópia: `lab-export-download.test.ts` 25 testes, `lab-export-download-links.test.ts` 6, `lab-export-download-links-comportamento.test.ts` 15, os quatro arquivos juntos (com o guardrail) 51 de 51 verdes.
- Sonda `probe.mjs`: as regras D2, D3 e D8 e os textos do `@ux-design-expert` dão os literais dos AC3 a AC5; `total=250; limit=1`, `total=3; limit=1`, `total=250; limit=0`, `Skipped` 200 e 201 com corte, lixo depois do valor e `9007199254740992` dão o resultado esperado pelo AC2.
- Linha B-78 do `origin/main` (`11449ba`): `docs/plano-conclusao-2026-12.md:136`, 7 barras.

### Não conferido pelo `@po`

- `npm run lint`, `typecheck`, `npm test` inteiro e o piso de cobertura (só os quatro arquivos acima); o total de 2680 testes no `main` `d7eba56` é do orquestrador.
- Navegador, leitor de tela, Vercel; contraste escuro; o 14,08:1 do `@ux-design-expert` (não refiz o cálculo nem li `theme.css`).
- Ocupação dos números B-163 a B-173 (informada pelo orquestrador; no `origin/main` desta árvore o maior B é B-162).
- CodeRabbit (CLI só no WSL do dono); `core-config.yaml` tem `coderabbit_integration.enabled: true`, mas a story, como as irmãs, não traz a seção.

## Dev Agent Record (`@dev`, Dex, 2026-12-15)

**Árvore:** worktree `wt-b78`, branch `local/b78`, base `bba4fb3`. Execução em cópias `git archive` fora da árvore, com link para `node_modules` só na cópia (`/tmp/claude-0/s/944647417887/scratchpad/dev-b78/{red,green,base,mut}`).

**TDD.** Testes escritos antes do código e rodados contra a base (cópia `red`: `HEAD` + só os dois arquivos de teste novos): `lab-export-download.test.ts` falha no carregamento (`does not provide an export named 'exportPartialNotice'`), e no componente falham `REL-FIX-111 AC7: na ficha, o aviso substitui...` e `REL-FIX-111 AC10`; `AC7 createObjectURL` e `AC9` já passavam na base (guardam o comportamento de hoje). Depois do código: os quatro arquivos da exportação (com o guardrail) 63 de 63.

**Gate** (cópia `green` = `HEAD` + diff desta story, da raiz): `npm run lint` exit 0; `npm run typecheck` exit 0; `npm test` exit 0, **2730** testes, 2730 pass, 0 fail, "Piso de cobertura: OK."; `npm run check:migrations`: "Migration integrity PASS: 45 active file(s)". Base medida na cópia `base` (`HEAD` `bba4fb3` sem diff): 2718 testes, todos verdes; diferença +12 = 8 do módulo + 4 do componente.

**Mutantes** (cópia `mut`, um por vez, sobre os quatro arquivos da exportação, 63 testes; script `/tmp/claude-0/s/944647417887/scratchpad/dev-b78/tools/mutants.py`). Número = testes que falham.

| Mutante | Alteração aplicada | Falham |
|---|---|---|
| M1 | `POSITIVE_INTEGER` = `/^[0-9]+$/` | 3 |
| M2 | sem `total <= limit` | 4 |
| M3 | `Number.parseInt` sem a regex | 4 |
| M4 | sem `Number.isSafeInteger` | 2 |
| M5a | `POSITIVE_INTEGER` sem `^`/`$` | 3 |
| M5b | `TRUNCATED_HEADER` sem `^`/`$` | 2 |
| M6a | valor bruto do cabeçalho acrescentado ao texto | 9 |
| M6b | `total`/`limit` como texto capturado, sem `Number` | 0, equivalente |
| M7 | `older = total` | 7 |
| M8a | singular/plural invertido no truncamento | 7 |
| M8b | singular/plural invertido no ilegível (as duas formas) | 7 |
| M9 | aviso mesmo com `unexpected` | 1 |
| M10 | `partialNotice: undefined` sempre presente | 4 (inclui o existente `LAB-FIX-016 AC4`, o `:327` da base) |
| M11 | abertura repetida no combinado | 4 |
| M12 | ilegível antes do truncamento | 4 |
| M13 | classe neutra no aviso | 1 |
| M14 | `Number(x)` sem a regex | 3 |
| M15 | `console.error(skippedRaw)` | 1 (guardrail `LAB-FIX-016 AC11`) |
| M16a | aceita `limit` 1 | 2 |
| M16b | aceita `limit` 0 e 1 | 2 |
| M17 | sem a regra D8 | 1 |
| M18 | aberturas trocadas | 9 |
| M19a | forma sozinha no combinado | 4 |
| M19b | formas trocadas (`limit !== null`) | 7 |
| M20 | texto genérico com cabeçalho presente e inválido | 4 |
| M21a | fecho ausente | 9 |
| M21b | fecho repetido | 9 |
| M22a | `Skipped` inválido derruba tudo | 2 |
| M22b | D8 derruba também o truncamento | 1 |
| M23a | `partialNotice` na falha de status | 2 |
| M23b | `partialNotice` no `aborted` | 2 |
| M24a | frase de truncamento do rascunho ("Ele contém os") | 7 |
| M24b | frase de ilegível do rascunho ("nesta ficha") | 3 |

**Equivalente declarado, M6b (por leitura):** depois de `positiveInteger`, cada número passou por `^[1-9][0-9]*$` e `Number.isSafeInteger`, então o texto capturado é a forma canônica e `String(Number(s)) === s`; a interpolação dá a mesma letra, e `-`, `<` e `>=` convertem o texto em número. É o caso que o `@po` cita como exemplo ("`Number(x)` depois da regex ancorada"). A forma não equivalente de M6 (valor bruto no texto) é a M6a, morta.

**Decisões do `@dev`:**

- `[AUTO-DECISION]` Textos novos fora de `EXPORT_MESSAGES` → motivo: o teste existente `LAB-FIX-016 AC1` faz `deepEqual` do objeto inteiro com a tabela de hoje; acrescentar chaves o editaria.
- `[AUTO-DECISION]` Casos de M23 (falha de status, tipo inesperado e `aborted` com os dois cabeçalhos válidos) dentro do teste `REL-FIX-111 AC1`, e cabeçalho presente e inválido (D5) no laço do teste `REL-FIX-111 AC9` do componente → motivo: a lista de títulos do `@po` é fechada; AC1 trata da forma exata do resultado e o comentário do componente fixado pelo `@po` já diz "com cabeçalho inválido, a tela é a de hoje".
- `[AUTO-DECISION]` Valor de 5000 caracteres: `total=` + 4983 noves + `; limit=200` (cai por `isSafeInteger`) e `'1'` repetido 5000 vezes no `Skipped` (idem) → motivo: o AC2 só pede o comprimento; o teste confere que o valor tem 5000 caracteres.
- IDS: REUSE de `export-download.ts` (módulo puro já guardado pelo guardrail), de `WARNING_CLASS` e da região `role="status"`; ADAPT de `fakeResponse` e `resposta` (parâmetros opcionais, chamadas existentes sem mudança); nada criado.

**Não conferido (`@dev`):** navegador, Vercel e leitor de tela (B-174); contraste do tema escuro; CodeRabbit (CLI só no WSL do dono); o Playwright `local-extraction-auth.spec.ts:134` não foi rodado.

## QA Results

### Review Date: 2026-12-15

### Reviewed By: Quinn (`@qa`)

Base `11449ba`, cabeça `d9114fa` (código em `42c3a30`), branch `local/b78`. Tudo medido em cópias `git archive` fora da árvore (`/tmp/claude-0/s/944647417887/scratchpad/qa-b78/`), com `node_modules` por link só nas cópias, Node v22.23.5, com ferramentas do `@qa` (nenhum script do `@dev` reaproveitado).

- **Gate da raiz:** base `lint` 0, `typecheck` 0, `npm test` 2718/2718, piso OK, `check:migrations` PASS (45); cabeça `lint` 0, `typecheck` 0, `npm test` 2730/2730, piso OK, `check:migrations` PASS (45). Diferença +12.
- **Diff:** os 5 arquivos da File List real e nada mais; `route.ts`, `supabase/`, `web/tests/unit/guardrails/`, `api-handlers-lab.test.ts` e `lab-export-download-links.test.ts` sem diff; nenhum `Access-Control-Expose-Headers`. As 3 linhas removidas são o helper `resposta()`, estendido por parâmetro opcional (Tarefa 2); nenhum teste afrouxado.
- **Literais:** os 7 dos AC3 a AC5, tirados da story por script, iguais à saída de `exportPartialNotice` (7 de 7) e presentes, idênticos, nos testes; 12 títulos e os três comentários fixados pelo `@po` presentes.
- **Contra a base:** `lab-export-download.test.ts` não carrega (`exportPartialNotice` não existe); no componente AC7 (aviso) e AC10 falham, AC7 (`createObjectURL`) e AC9 passam (guardam o comportamento de hoje).
- **Mutantes:** 34 variantes de M1 a M24, 33 mortas; M6b viva e aceita como equivalente (por leitura e por varredura de 198675 textos canônicos, `String(Number(s)) === s` em todos). 15 mutantes do `@qa` fora da lista: 10 mortos, 5 equivalentes por leitura.
- **Comportamento** (sonda com `Response` e `Headers` reais): ausente → sem a chave `partialNotice`; inválido sozinho, `limit` 1 e 0 → sem a chave (D5 e D3); D8: `Skipped` 200 e 500 com corte → só o truncamento; 199 → forma combinada.
- **Invisíveis e PII:** 0 Cf, Zs fora de U+0020 e CR nos 5 arquivos e no gate; sem PII; nenhum `console.`, `role="alert"` ou `aria-live="assertive"`.
- **Achado low, sem iteração:** OBS-RF111-01 (o Fetch apara espaço nas pontas do valor; " 3", "3 " e o truncamento com espaço no fim do AC2 só são inválidos com cabeçalho sintético). Proposto como B-170, só se o orquestrador decidir.
- **Condições:** COND-RF111-01 (parada externa da D5, aberta, bloqueia o merge se o dono pedir texto); COND-RF111-02 (B-174, não bloqueia); COND-RF111-03 (CI do PR com base + 12 e piso OK).
- `[AUTO-DECISION]` Status não alterado (fica InReview) → motivo: a missão autoriza só QA Results e Change Log, e a D5 está pendente com o dono; o orquestrador põe Done depois do merge.
- **Não conferido:** navegador, leitor de tela, Vercel (B-174); contraste escuro; gate sobre o `main` `99be7ab` (andou só em `docs/`); CI; CodeRabbit.

### Gate Status

Gate: PASS → docs/qa/gates/REL-FIX-111-exportacao-da-ficha-avisa-arquivo-parcial-pelos-cabecalhos-x-export.yml

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-15 | `@ux-design-expert` (Uma) | Seção "Texto (`@ux-design-expert`)": textos exatos do aviso (abertura "parcial"/"incompleto", truncamento e ilegível no singular e no plural, forma combinada, fecho), aviso no lugar de "Arquivo pronto" na região única, `WARNING_CLASS` com contraste claro de 14,08:1, recomendação de texto genérico para cabeçalho inválido (decisão do dono, D5). ACs não editados [B-78] |
| 2026-12-15 | `@po` (Pax) | Validação GO 9/10, Status Draft → Ready; textos do `@ux-design-expert` nos AC3 a AC5; D3 (`limit` ≥ 2), D5 (calar, com pergunta ao dono e condição de parada do merge), D8 (com corte, ilegíveis < `limit`); mutantes M16 a M24; textos dos testes e regra de parada do gate; linha condicional renumerada para B-174; linha B-78 do plano reescrita [B-78] |
| 2026-12-15 | `@dev` (Dex) | `exportPartialNotice` e `partialNotice` condicional em `export-download.ts`; aviso no lugar de "Arquivo pronto" em `ExportDownloadLinks.tsx`; 12 testes novos (vermelhos antes do código); gate verde com 2730 testes; mutantes M1 a M24 mortos, M6b equivalente declarado; Status Ready → InReview [B-78] |
| 2026-12-15 | `@qa` (Quinn) | QA gate PASS, sem iteração: 2718 → 2730, literais iguais, 33 de 34 variantes de M1 a M24 mortas e M6b equivalente aceita, 15 mutantes do `@qa` (10 mortos, 5 equivalentes); achado low OBS-RF111-01; condições COND-RF111-01 a 03; seção QA Results e gate em `docs/qa/gates/`; Status mantido InReview [B-78] |
| 2026-12-15 | Orquestrador | Status: InReview → Done. PR #184 mesclado (`bd946b2`); CI do PR run `49586818225` (cabeça `e57f1d7`), tentativa 1: 11 jobs success e 1 skipped, 2748 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; CI do `main`, run `49588800153` (`bd946b2`), tentativa 1, 11 jobs success e 1 skipped, 2748 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; deployment de Production `8573649829` success. Total do CI do PR = base do `main` (2736) + 12. O dono não respondeu à pergunta 1 do `@po` (cabeçalho inválido) antes do merge: vale a D5, tela calada. Sobras na linha B-174 do plano |
