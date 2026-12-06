# LAB-FIX-010 — Exportação: o 404 "nada exportado" nomeia as duas causas e o descarte ganha teste junto da cota degradada

**Status:** Done (2026-12-06; mesclada pelo PR #72, merge `567a51c`; gate do `@qa` PASS; CI do PR: run `47700955822` (`pull_request`, cabeça `86d561c`, tentativa 1): 12 jobs success e 1 skipped; "Quality Gates" com 1158 testes, `src/lib/**` 94.04%, 93.24% e 93.97% contra o piso 93/92/92 e `src/app/api/**` 91.86%, 86.25% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 178 passed e 4 skipped, os três "E2E Smoke" 3 passed cada, sem teste instável nem repetido; nenhum artefato `playwright-*`.)
**Tipo:** correção de mensagem e de teste (SDC) · **Data:** 2026-12-06 · **Validação:** GO 8/10 (@po, 2026-12-06; ver "Validação do @po")
**Ordem de merge:** o PR desta story entra **depois** do PR #71 (piso de `src/app/api/**` 91 / 84 / 94); ver AC10.
**Origem:** item **B-28** de `docs/plano-conclusao-2026-12.md:88`. Dois achados `low`, abertos e não bloqueantes, do gate `docs/qa/gates/LAB-FIX-003-exportacao-avisa-descarte-exame-manual-falha-fechado-e-testes-do-cartao-iris.yml`: `REQ-LF3-01` (`:130-146`) e `TEST-LF3-02` (`:147-157`).
**Executor:** @dev · **Gate:** @qa · **Estimativa:** 0,25 d (a do plano). Sem banco, sem migration, sem E2E, sem mudança de tela.

## Problema

### 1. REQ-LF3-01: o 404 da exportação culpa só o laudo ilegível

`GET /api/lab/export` devolve 404 quando, depois do laço, não sobrou nenhum item (`web/src/app/api/lab/export/route.ts:201-206`):

```
if (items.length === 0) {
  return privateApiJson(
    { error: exportSkippedEmptyMessage(skippedLaudos) ?? 'Nenhum resultado encontrado para este pet no período.' },
    { status: 404 })
}
```

A escolha do texto depende **só** da contagem de laudos descartados (`skippedLaudos`, `:138-146`, laudo concluído cujo `resultado_ia` não passa em `isStoredResultadoIA`). Com pelo menos um descartado, sai a mensagem do descarte (`web/src/lib/lab/export-selection.ts:68-74`), **mesmo quando havia laudo legível que ficou de fora por outro motivo**. Os dois motivos que a mensagem não diz:

- o laudo legível está fora do período pedido (`route.ts:147-149`: sem data de coleta válida ou fora de `from`/`to`, o laudo é pulado; o `continue` não conta);
- o laudo legível não tem nenhum valor extraível (`route.ts:155-157`: `extractResultValue` devolve `null` para todas as chaves).

Textos literais hoje:

| Id | Onde | Texto literal |
|---|---|---|
| M-GEN | `route.ts:203` | `Nenhum resultado encontrado para este pet no período.` |
| M-SKIP-1 | `export-selection.ts:71` | `Nenhum resultado pôde ser exportado: 1 laudo concluído deste paciente não pôde ser lido pelo sistema. Confira esse laudo na ficha do paciente.` |
| M-SKIP-N | `export-selection.ts:73` | `Nenhum resultado pôde ser exportado: ${skipped} laudos concluídos deste paciente não puderam ser lidos pelo sistema. Confira esses laudos na ficha do paciente.` |

Todos saem em 404 com corpo `{ error }` (sem `ok` nem `code`), por `privateApiJson`. Com `skippedLaudos > 0` sai também o log `[Export] skipped_laudos { count, code: 'RESULT_MALFORMED' }` (`route.ts:196-199`), inclusive no 404, e **não** sai o cabeçalho `X-Export-Skipped` (só no 200, `:216`).

**Tabela de casos × mensagem de hoje** (conferida por leitura de `route.ts:119-206`; os casos C4 e C5 têm teste hoje, ver a coluna final):

| Caso | Situação do pet (laudos `concluido` da clínica, até 200 mais recentes) | `skippedLaudos` | Status e mensagem de hoje | Correta? | Teste hoje |
|---|---|---|---|---|---|
| C1 | Nenhum laudo concluído (ou só pendentes, ou só de outra clínica) | 0 | 404 M-GEN | Só com período pedido; sem período a frase diz "no período" sem ter havido período (ver D1b) | **nenhum** [correção do @po: `:349-351` usa `exportTables()` com `from=2025-10-01`, e o laudo concluído da clínica A é de `2025-09-30`: é o caso **C2**, não C1] |
| C2 | Só legíveis, todos fora do período pedido | 0 | 404 M-GEN | Sim | `:349-351` e `:471-475` |
| C3 | Só legíveis, nenhum com valor extraível | 0 | 404 M-GEN | Não sem período (mesmo motivo de C1; ver D1b) | **não achei** teste desse caso [@po: confirmado, nenhum] |
| C4 | Só ilegíveis (n ≥ 1) | n | 404 M-SKIP-1 ou M-SKIP-N | **Sim** | `:448-456` (n = 1); plural só em `lab-export-selection.test.ts:57-66` |
| C5 | Ilegível (n ≥ 1) **e** legível fora do período | n | 404 M-SKIP-* | **Não**: nada diz que também não havia resultado legível no período | **não achei** (a sonda do @qa foi apagada) |
| C6 | Ilegível (n ≥ 1) **e** legível sem valor extraível | n | 404 M-SKIP-* | **Não**, mesma imprecisão | **não achei** |
| C7 | Ilegível (n ≥ 1) e legível com valor no período | n | **200** com arquivo e aviso (não é 404) | Sim | `:389-407`, `:458-466` |

A direção do erro é segura (manda conferir a ficha e não esconde o ilegível); o defeito é de precisão do texto, como diz o gate (`:140-142`).

### 2. TEST-LF3-02: falta teste de `X-Export-Skipped` com `X-RateLimit-Policy: degraded-read-only`

Os dois cabeçalhos saem juntos, mas em pontos diferentes do mesmo arquivo:

- `X-Export-Skipped` é montado em `truncationHeaders` (`route.ts:214-217`, linha `:216`, só com `skippedLaudos > 0`) e espalhado em `headers` do CSV (`:227`) e do XLSX (`:242`).
- `X-RateLimit-Policy: degraded-read-only` é espalhado **depois**, com outra chave, no CSV (`:228`) e no XLSX (`:243`), quando `rateLimitDegraded` (`:94`, `rateLimit.state === 'unavailable'`).

Nada se sobrescreve (chaves diferentes). Só a leitura do código prova isso: o gate diz "só foi conferido pela leitura" (`TEST-LF3-02`, `:153-156`) e `AC2` do gate fecha "com X-RateLimit-Policy, só pela leitura" (`:191`).

Teste existente de cota degradada: `web/tests/unit/api-handlers-lab.test.ts:499-510`, "cota negada → 429 sem leitura; contador indisponível → leitura liberada com cabeçalho degradado". O trecho degradado (`:506-509`) usa `exportTables()` (`:227-235`: só laudos legíveis), então `skippedLaudos` é 0 e o `X-Export-Skipped` nunca aparece junto do degradado. O par com `X-Export-Truncated` já tem teste (`:433-446`, AC6c).

## O que mudou na rota desde o gate da `LAB-FIX-003` (conferido em `git log` e na leitura)

- Commits na rota depois do gate: só `344a10c` (`REL-FIX-011`, B-17): pet com falha do banco vira 503 `LOOKUP_FAILED` (`route.ts:97-115`). Isso deslocou as linhas citadas no gate (o 404 do `AC5`, `:205-208` no gate, está hoje em `:201-206`; os cabeçalhos, em `:214-217`) mas **não mexeu** na lógica do 404 de "nada exportado" nem nos cabeçalhos. O 503 sai antes da leitura de `laudos_pdf`, então não interage com os dois achados.
- `LAB-FIX-005` (B-15): não tocou a rota. Acrescentou em `export-selection.ts` o `patientLaudosUnreadableNotice` (aviso da **ficha**, janela de 50 laudos) e em `transform-laudo-data.ts` o predicado `isUnreadableConcluidoLaudo`. O descarte da exportação continua usando `isStoredResultadoIA` direto (`route.ts:143`); o predicado novo é o mesmo critério, sem alterar a rota.
- Os dois achados **continuam valendo como descritos**; nenhum foi resolvido de passagem. `exportSkippedEmptyMessage` e o teste de cota degradada estão intactos desde o gate.
- O gate sugeria "pode ir junto do B-15". B-15 já está concluída e não precisou da rota; não há dependência pendente. O plano lista a dependência B-17 (concluída).

## Quem consome a mensagem do 404 (contexto, sem ampliar escopo)

A ficha do paciente usa **links simples** (`<a href>`) para "Baixar CSV" e "Baixar Excel" (`web/src/app/lab/pacientes/[petId]/page.tsx:371-383`, conforme a `REL-FIX-011`; **não reconferi as linhas nesta redação**). Num 404 ou 503, o navegador navega para a resposta e mostra o JSON cru (`{"error":"…"}`). A mensagem é lida, portanto, como texto de uma página de JSON, fora da ficha. Trocar isso por download via `fetch` com aviso na ficha é a linha **B-41** do plano e está **fora de escopo** aqui. Efeito para a redação: a frase tem de se bastar (a pessoa não está vendo a ficha ao lê-la) e deve apontar para ela ("na ficha do paciente").

**[Conferido pelo @po em `bc6a318`]** Os dois links estão em `page.tsx:371-384` (`href` em `:372` e `:379`) e só aparecem quando algum dos 50 laudos carregados passa em `isLaudoInEvolution` (`:364`). Os dois `href` levam só `petId` e `format`: **nenhuma tela do produto envia `from` ou `to`** (`grep` de `api/lab/export` em `web/src` acha só esses dois links). Consequências: (1) quem usa a tela nunca está no caso C2 nem no C5; esses casos só existem para quem monta a URL à mão; (2) quem usa a tela e cai em C1 ou C3 lê hoje "… no período" sem ter escolhido período; (3) quem cai em C6 pela tela também não pediu período. Por isso a redação nova não pode falar em período (D1).

## Valor

Quem exporta um período sem resultado, tendo laudos que o sistema não leu, passa a ler as duas verdades (nada no período **e** laudo ilegível) em vez de só uma, e a regressão do descarte junto da cota degradada passa a ser pega por teste.

## Redação da mensagem: opções para o @po (D1)

A função hoje recebe só `skipped`. Qualquer opção abaixo que diferencie "há laudo legível" precisa de um segundo dado: `readable = (laudos?.length ?? 0) - skippedLaudos`, calculado no laço já existente (sem consulta nova, sem ramo novo na rota além do já existente `laudos ?? []`). [Correção do @po: `laudos?.length ?? 0` **cria** dois ramos novos na rota (`?.` e `??`) cujo lado nulo nenhum teste alcança (sem `queryError` o dublê sempre devolve lista), o que consome folga do piso. Decisão: `readable` é um contador incrementado no laço, logo depois da guarda `isStoredResultadoIA` e **antes** do filtro de período (`route.ts:146-147`), sem `?.` nem `??` novos (AC10).]

Tom: o dos avisos da rota (frases curtas, "pôde/puderam ser lido(s) pelo sistema", "Confira … na ficha do paciente"). Todas mantêm o corpo `{ error }` sem `ok`/`code`.

**Opção A (juntar as duas causas só quando há laudo legível; recomendada).** C4 fica como está (M-SKIP-1/N inalteradas). C5 e C6 (`skipped ≥ 1` e `readable ≥ 1`) ganham texto novo:

- Singular: `Nenhum resultado encontrado para este pet no período. Além disso, 1 laudo concluído deste paciente não pôde ser lido pelo sistema e ficou fora desta busca. Confira esse laudo na ficha do paciente.`
- Plural: `Nenhum resultado encontrado para este pet no período. Além disso, ${skipped} laudos concluídos deste paciente não puderam ser lidos pelo sistema e ficaram fora desta busca. Confira esses laudos na ficha do paciente.`

Vantagens: nenhuma mensagem hoje correta muda (C1 a C4); o ilegível continua avisado (segurança clínica do REQ-001 preservada); a frase diz as duas coisas na ordem em que a pessoa as procura. Custo: +2 literais, +1 parâmetro e 1 ramo novo na função.

**Opção B (limitar a mensagem atual ao caso "todos os laudos são ilegíveis").** M-SKIP-* só quando `readable === 0` (C4). C5 e C6 caem em M-GEN. Mais simples (1 ramo, nenhum literal novo), **mas apaga o aviso do ilegível em C5 e C6**: a pessoa lê "Nenhum resultado encontrado … no período", sem saber que um laudo concluído não foi lido, e o `X-Export-Skipped` não existe no 404. É uma regressão do que o REQ-001 da `LAB-FIX-003` fechou (D1 do @po: o ilegível não pode sumir sem aviso). **Não recomendada.**

**Opção C (um texto único e neutro para qualquer `skipped ≥ 1`, sem distinguir).** Troca M-SKIP-1/N por frases que não afirmam que o ilegível é a causa:

- Singular: `Nenhum resultado encontrado para exportar. Atenção: 1 laudo concluído deste paciente não pôde ser lido pelo sistema e ficou fora da busca. Confira esse laudo na ficha do paciente.`
- Plural: `Nenhum resultado encontrado para exportar. Atenção: ${skipped} laudos concluídos deste paciente não puderam ser lidos pelo sistema e ficaram fora da busca. Confira esses laudos na ficha do paciente.`

Não precisa do parâmetro novo (menos código), mas **troca literais hoje corretos e testados** (C4) e perde a menção ao período. Aceitável se o @po preferir uma só família de textos.

**Recomendação do @sm: Opção A.** É a única que corrige C5/C6 sem remover aviso nem trocar texto de caso que hoje está certo. A decisão é do @po.

### Decisão do @po (D1 e D1b): Opção A sem "no período", e a frase genérica deixa de falar em período quando não houve período

Literais finais (os únicos aceitos; o `${skipped}` é o inteiro, nada mais):

| Id | Quando (laudos concluídos da clínica lidos pela consulta) | Texto literal final |
|---|---|---|
| M-SKIP-1 (inalterado) | `skipped = 1` e `readable = 0` (C4) | `Nenhum resultado pôde ser exportado: 1 laudo concluído deste paciente não pôde ser lido pelo sistema. Confira esse laudo na ficha do paciente.` |
| M-SKIP-N (inalterado) | `skipped ≥ 2` e `readable = 0` (C4) | `Nenhum resultado pôde ser exportado: ${skipped} laudos concluídos deste paciente não puderam ser lidos pelo sistema. Confira esses laudos na ficha do paciente.` |
| **M-MIX-1 (novo)** | `skipped = 1` e `readable ≥ 1` (C5, C6) | `Nenhum resultado foi encontrado para exportar. Além disso, 1 laudo concluído deste paciente não pôde ser lido pelo sistema e ficou fora desta busca. Confira esse laudo na ficha do paciente.` |
| **M-MIX-N (novo)** | `skipped ≥ 2` e `readable ≥ 1` (C5, C6) | `Nenhum resultado foi encontrado para exportar. Além disso, ${skipped} laudos concluídos deste paciente não puderam ser lidos pelo sistema e ficaram fora desta busca. Confira esses laudos na ficha do paciente.` |
| M-GEN-P (inalterado) | `skipped = 0`, período pedido (`from` ou `to` não vazio, a mesma regra de `route.ts:148-149`) (C1, C2, C3 com período) | `Nenhum resultado encontrado para este pet no período.` |
| **M-GEN-0 (novo)** | `skipped = 0`, sem período (C1, C3 sem período: o caminho real da tela) | `Nenhum resultado encontrado para este pet.` |

`readable` = laudos devolvidos pela consulta que **passam** em `isStoredResultadoIA`, contados **antes** do filtro de período (um laudo legível fora do período conta como legível: é o que diferencia C5 de C4).

Por que não a Opção A literal: a frase "Nenhum resultado encontrado para este pet no período" seria mostrada, pela tela, só em C6, e a tela nunca pede período (seção acima). A frase nova diz o que aconteceu (nada para exportar), o fato à parte (laudo não lido, com a contagem) e o que fazer (conferir na ficha), sem afirmar a causa e sem culpar ninguém; é verdadeira em C5 e em C6, com ou sem período, e se basta lida sozinha numa página de JSON. Quem montou a URL com período (C5) sabe que pediu período; o texto não o contradiz.

Por que D1b entra aqui (e não fica fora de escopo): é o mesmo 404, a mesma imprecisão ("a frase não diz o que de fato aconteceu") e é exatamente o que a pessoa da clínica lê hoje ao clicar "Baixar CSV" num paciente sem valor exportável (C3). Custa um literal e uma condição; os literais de hoje com período (`:351`, `:475`) não mudam. B e C rejeitadas: B apaga o aviso do ilegível (regressão do REQ-001 da `LAB-FIX-003`); C troca literais corretos e testados de C4.

## Critérios de Aceitação

Reescritos pelo @po na validação (D1 a D7). Números de linha são da árvore `bc6a318` e servem só de localização; nenhum teste depende deles. Os literais são os da tabela "Decisão do @po (D1 e D1b)" e entram nos testes **escritos por extenso**, nunca montados pela mesma expressão do código.

1. **AC1 — tabela de casos coberta na rota.** Existe teste de rota (`web/tests/unit/api-handlers-lab.test.ts`) para **cada** linha abaixo, com status e corpo exatos (`deepEqual` em `{ error: '<literal>' }`), sem `X-Export-Skipped` nos 404, e `logs` exatos (`[]` sem descarte; só `[skippedLog(n)]` com descarte; `assertLogsClean(EXPORT_PII)` em todos):

    | Caso | Fixture (só dados sintéticos) | Consulta | Esperado | Teste |
    |---|---|---|---|---|
    | C1-0 | `laudos_pdf: []` | sem período | 404 M-GEN-0 | novo |
    | C2 | `exportTables()` | `from=2025-10-01` | 404 M-GEN-P | existente `:349-351`, **sem edição** |
    | C2 | só legível de `2025-08-01` | `from=2025-09-01` | 404 M-GEN-P | existente `:471-475`, **sem edição** |
    | C2-to | só legível de `2025-09-30` | **só** `to=2025-09-01` | 404 M-GEN-P | novo (prende a regra "`from` **ou** `to`") |
    | C3-0 | só legível sem valor extraível (`resultado_ia: { data_coleta: '2025-09-30' }`) | sem período | 404 M-GEN-0 | novo |
    | C4 | só `malformedLaudo()` | sem período | 404 M-SKIP-1 | existente `:448-456`, **sem edição** |
    | C5 | legível de `2025-08-01` + `malformedLaudo()` | `from=2025-10-01` | 404 M-MIX-1 | novo (a reprodução do @qa, `REQ-LF3-01`) |
    | C6 | legível sem valor extraível + dois malformados (`malformedLaudo(IDS.laudoB)`, `malformedLaudo(IDS.eventA, '2025-09-28')`) | sem período | 404 M-MIX-N com `2 laudos` | novo |

    A fixture "sem valor extraível" foi conferida pelo @po no dublê (`isStoredResultadoIA` aceita e o 404 sai; evidência fora do repositório, ver "Validação do @po").
2. **AC2 — literais na função pura.** Em `web/src/lib/lab/export-selection.ts`, `exportSkippedEmptyMessage(skipped, readable)` devolve: `null` com `skipped ≤ 0` (inclusive `skipped = 0, readable = 5`); M-SKIP-1/M-SKIP-N **byte a byte como hoje** com `readable = 0`; M-MIX-1/M-MIX-N com `readable ≥ 1`. As duas frases genéricas (M-GEN-P e M-GEN-0) saem de uma função pura do mesmo módulo (sugestão: `exportNothingFoundMessage(periodRequested: boolean)`) ou, se o @dev preferir mantê-las na rota, valem as mesmas exigências de teste do AC10. Teste em `web/tests/unit/lab-export-selection.test.ts`, ao lado de `:57-66`, com: `(0, 0)` e `(0, 5)` → `null`; `(1, 0)` → M-SKIP-1; `(3, 0)` → M-SKIP-N com 3; `(1, 1)` → M-MIX-1; `(3, 2)` → M-MIX-N com 3; e, se a função genérica existir, `true` → M-GEN-P e `false` → M-GEN-0. O teste de `:57-66` é atualizado só na assinatura (segundo argumento `0`), mantendo os literais de hoje.
3. **AC3 — `readable` contado antes do período.** O contador de legíveis cresce no laço da rota logo depois da guarda `isStoredResultadoIA` e antes dos `continue` de período (`route.ts:147-149`). Prova: C5 do AC1 (o legível está fora do período e mesmo assim conta).
4. **AC4 — período pedido = mesma regra do filtro.** "Período pedido" é `from` ou `to` não vazio, a mesma verdade usada em `route.ts:148-149` (`searchParams.get` devolve `''` para `from=`; `''` conta como sem período, como hoje no filtro). Prova: C1-0, C3-0 e C2-to do AC1.
5. **AC5 — nenhum sucesso muda.** Nenhum status, cabeçalho ou corpo de resposta 200 muda; os testes de sucesso existentes (`:300-338`, `:340-352`, `:389-446`, `:458-477`, `:479-497`) continuam verdes **sem edição**. Todo 404 continua `{ error }` sem `ok`/`code`, pelo `privateApiJson`, sem `X-Export-Skipped`. O log `[Export] skipped_laudos` continua uma linha só com `{ count, code }`; sem descarte, nenhum log.
6. **AC6 — TEST-LF3-02, CSV.** No teste existente de `:499-510` (D5), o trecho degradado usa `laudos_pdf: [...exportTables().laudos_pdf, malformedLaudo()]` e afirma, no mesmo 200: `x-ratelimit-policy === 'degraded-read-only'`, `x-export-skipped === '1'`, `content-disposition` terminando em `_parcial.csv"` e `logs` igual a `[skippedLog(1)]` com `assertLogsClean(EXPORT_PII)`. A metade "cota negada → 429" do teste não é alterada.
7. **AC7 — TEST-LF3-02, XLSX.** Teste irmão, logo depois do de `:499-510`, com `withGlobalRequire` (`:377-387`) e a mesma fixture: `format=xlsx`, `rateLimit: 'unavailable'`, afirma `x-ratelimit-policy === 'degraded-read-only'`, `x-export-skipped === '1'` e `content-disposition` terminando em `_parcial.xlsx"`. (Hoje **nenhum** teste afirma `X-RateLimit-Policy` no XLSX: o teste degradado de `:499-510` é só CSV.)
8. **AC8 — mutações do @qa** (cada uma aplicada, teste rodado, desfeita; todas mortas):

    | Mut. | Mutação | Teste que deve matar |
    |---|---|---|
    | M1 | `skippedLaudos > 0` → `skippedLaudos > 0 && !rateLimitDegraded` em `route.ts:216` | AC6 e AC7. **Sobrevive hoje** (sonda do @po: nenhum teste junta os dois) |
    | M2 | Só no XLSX: apagar `...(rateLimitDegraded ? { 'X-RateLimit-Policy': … } : {})` (`route.ts:243`), **ou** trocar `...truncationHeaders` (`:242`) por `...(rateLimitDegraded ? {} : truncationHeaders)` | AC7. [Correção do @po: a M2 do rascunho, "omitir `...truncationHeaders` em `:242`", **já morre hoje** no teste XLSX de `:409-420` (`x-export-skipped === '2'`, `:415`); não prova o AC7] |
    | M3 | Só no CSV: `...(rateLimitDegraded && skippedLaudos === 0 ? { 'X-RateLimit-Policy': … } : {})` em `route.ts:228` | AC6 |
    | M4 | Ignorar `readable` (devolver sempre M-SKIP-*) | AC2, C5 e C6 |
    | M5 | Usar M-MIX-* também com `readable = 0` | C4 (`:448-456`) e AC2 |
    | M6 | Trocar singular por plural (ou o inverso) em M-MIX-*, ou tirar o "Além disso" | AC2, C5 (singular) e C6 (plural) |
    | M7 | Contar `readable` depois do filtro de período | C5 |
    | M8 | Devolver a frase genérica com `skipped ≥ 1` (a Opção B por engano) | C4, C5 e C6 |
    | M9 | Ignorar a ausência de período (devolver sempre M-GEN-P) | C1-0 e C3-0 |
    | M10 | Considerar só `from` como período pedido | C2-to |
    | M11 | Devolver M-GEN-0 mesmo com período pedido | C2 (`:349-351`, `:471-475`) |

    Mutantes equivalentes, se houver, são declarados com o motivo.
9. **AC9 — invariantes.** Autorização inalterada: `authorizeClinicalRoute` (`route.ts:77`; o `authorizeClinicAccess` de `server-authorization.ts` não é tocado) antes da cota (`:79`) antes de ler; `.eq('clinic_id', authorization.clinicId)` das duas consultas (`:101`, `:123`) intacto. Cota, formato e conteúdo do arquivo e cabeçalhos de sucesso não mudam. Sem PII em log, mensagem, evento ou relatório: as mensagens têm só a contagem; os testes usam só dados sintéticos (`Pet Sintetico`, `Lab Sintetico`, `laudo-sintetico.pdf`, ids de `IDS`). Nenhuma migration e nenhum arquivo em `supabase/`.
10. **AC10 — cobertura sem consumir folga.** Piso de `src/app/api/**` depois do PR #71: 91 / 84 / 94 (linhas / branches / funções), folga de 12 branches e **0 funções**; nesta árvore `web/tests/coverage-floor.json` ainda diz 91 / 78 / 93, e o PR #71 deve ser mesclado antes do PR desta story (se não estiver, o @dev rebaseia sobre ele antes do gate). `npm test` aplica o piso (`web/scripts/run-unit-tests.mjs:55-59` chama `scripts/check-coverage-floor.mjs` depois dos testes; falha de piso dá saída ≠ 0). Exigências:
    - **cada ramo novo da rota** é executado por teste nos dois sentidos (ex.: a condição de período, com `from` só, `to` só e nenhum: C2, C2-to, C1-0); nenhum `?.` ou `??` novo na rota;
    - **nenhuma função nova em `src/app/api/**`** sem teste que a execute (folga 0: uma função nova não exercitada derruba o piso); a preferência é não criar função nova na rota (a lógica fica em `src/lib/lab/export-selection.ts`);
    - **cada ramo e cada função nova em `src/lib/lab/export-selection.ts`** coberto pelo AC2;
    - o @dev registra a saída do verificador de cobertura (os dois escopos) antes e depois.
11. **AC11 — gate de saída e falha antes/passa depois.** Da raiz: `npm run lint`, `npm run typecheck`, `npm test` e `npm run check:migrations` verdes. O @dev registra a execução dos testes novos contra a árvore **sem** a mudança de código (reprovam: AC2, C1-0, C3-0, C5, C6; passam: C2-to, AC6 e AC7, que são de regressão e cuja prova é a morte de M1, M2, M3 e M10) e depois com ela. Nenhum `skip`, `timeout` ou `retries` alterado.

## Tarefas

- [x] 1. Testes primeiro (vermelho): AC2 em `lab-export-selection.test.ts`; C1-0, C2-to, C3-0, C5 e C6 em `api-handlers-lab.test.ts` (perto de `:448-477`); registrar quais reprovam contra a árvore atual (AC11).
- [x] 2. `web/src/lib/lab/export-selection.ts`: segundo parâmetro de `exportSkippedEmptyMessage`, os dois literais M-MIX e as frases genéricas (D1, D1b); atualizar o comentário da função (`:64-67`).
- [x] 3. `web/src/app/api/lab/export/route.ts`: contador de legíveis no laço (AC3) e a escolha da mensagem do 404 em `:201-206` (AC4). Nenhuma outra linha da rota muda.
- [x] 4. AC6 (CSV, no teste existente) e AC7 (XLSX, teste irmão).
- [x] 5. `lint`, `typecheck`, `test`, `check:migrations`; saída do piso de cobertura (AC10).
- [x] 6. Preparar para o @qa as mutações M1 a M11 (comando e diff de cada uma) e registrar o resultado.
- [x] 7. `git diff --name-only`, File List, Dev Agent Record, Change Log.

## Fora de escopo

- Trocar os links "Baixar CSV"/"Baixar Excel" da ficha por download via `fetch` com aviso na tela: **B-41**.
- `results-local` (falha do storage em 409, textos sem acento): **B-39** e **B-40**.
- Qualquer mudança de autorização, de cota, de tenancy ou do formato e do conteúdo do arquivo exportado (CSV, XLSX, nome `_parcial`, textos de aviso dentro do arquivo).
- Os demais 404 e erros da rota (`Pet não encontrado.`, 400, 429, 500 de `laudos_pdf` em `route.ts:128-131`, 503).
- O filtro de período depois do `.limit(200)`: **B-49** (abaixo).
- Mudar o aviso da ficha do paciente (`patientLaudosUnreadableNotice`, B-15).

## Riscos

- **Opção B apagaria um aviso clínico.** Rejeitada (D1).
- **Mensagem lida como JSON cru.** Enquanto a B-41 não sair, o texto aparece numa página de JSON. Os literais foram escolhidos para se bastarem lidos sozinhos. Não perde dado.
- **C5 só é alcançável por URL montada à mão.** A tela não envia período; o valor prático da story para quem usa a tela está em C6 (M-MIX) e em C1/C3 (M-GEN-0). C5 continua testado porque a API aceita período.
- **Filtro de período depois do `.limit(200)` (B-49).** Com mais de 200 laudos concluídos, um laudo mais antigo dentro do período pedido não é lido e o 404 diz "… no período" (sem mencionar o limite: o aviso de truncamento só sai no 200). Não é corrigido aqui.
- **Assinatura nova.** `exportSkippedEmptyMessage` só é chamada na rota (`route.ts:203`; `grep` em `web/src`) e no teste de `lab-export-selection.test.ts:57-66`, que muda só na assinatura.
- **Ordem de merge com o PR #71.** Sem ele, o piso efetivo ainda é 91 / 78 / 93 e a exigência de folga do AC10 fica mais frouxa do que a decidida; por isso a ordem.
- **Falta de prova com banco real.** Os testes usam o dublê; a mensagem é função pura dos dados. Nada a conferir em produção além de, se o dono quiser, clicar "Baixar CSV" num paciente de teste sem valor exportável (A-09).

## Limites de verificação (declarados)

- O @sm não executou teste. O @po executou uma sonda **fora do repositório** (cópia de `web/` em diretório de rascunho, sem tocar `web/` do worktree) que confirmou o comportamento de hoje em C1-0, C3-0, C5, C6, cota degradada com descarte (CSV e XLSX) e B-49 no dublê; ver "Validação do @po".
- Linhas da ficha do paciente: reconferidas pelo @po (`page.tsx:364`, `:371-384`).
- PR #71 e o piso novo (91 / 84 / 94): citados do pedido do orquestrador; o @po **não** conferiu o PR #71 (não está nesta árvore). `npm test` aplicar o piso: conferido (`run-unit-tests.mjs:7-8`, `:55-59`).
- A fixture do C3/C6 (`{ data_coleta }`): conferida na sonda; o @dev a usa como está.

## Decisões do @po

- **D1 — Redação.** Opção A, sem "no período" na frase nova; literais M-MIX-1 e M-MIX-N na tabela "Decisão do @po". B e C rejeitadas.
- **D1b — "no período" sem período (C1, C3).** Entra nesta story: M-GEN-0 `Nenhum resultado encontrado para este pet.` quando não há `from` nem `to`; M-GEN-P inalterado com período.
- **D2 — Singular e plural.** Os dois, para M-MIX (e M-SKIP como hoje).
- **D3 — XLSX no teste degradado.** Incluído (AC7), com a M2 corrigida.
- **D4 — Falso "no período" acima de 200 laudos.** Fora desta story; linha nova **B-49** no plano (não B-48, já usada no PR #71).
- **D5 — AC6.** Estende o teste existente (`:499-510`) para o CSV; XLSX em teste irmão.
- **D6 — `readable`.** Contador no laço, antes do período, sem `?.`/`??` novos (AC3, AC10).
- **D7 — Ordem de merge.** PR #71 antes; estimativa mantida em 0,25 d.

## Texto proposto para o plano

**Linha B-28 (substituta), em `docs/plano-conclusao-2026-12.md:88`:**

| B-28 | Exportação do laboratório, achados low do gate da `LAB-FIX-003` (story `LAB-FIX-010`, GO 8/10, Ready): REQ-LF3-01 (o 404 "nada exportado" põe a culpa só no laudo ilegível quando há laudo legível fora do período pedido ou sem valor extraível) e TEST-LF3-02 (`X-Export-Skipped` junto de `X-RateLimit-Policy: degraded-read-only`). Decisão do `@po`: com laudo ilegível e laudo legível, "Nenhum resultado foi encontrado para exportar. Além disso, N laudo(s) … ficou/ficaram fora desta busca. Confira … na ficha do paciente." (singular e plural); só ilegíveis, texto de hoje; sem descarte e sem período, "Nenhum resultado encontrado para este pet." (a tela nunca envia período); com período, texto de hoje. Teste de cota degradada com descarte no CSV e no XLSX. Sem migration, sem mudança de tela, de autorização, de cota ou de formato do arquivo; nenhum ramo ou função nova sem teste (folga do piso de `src/app/api/**`); entra depois do PR #71 | `@po` `@dev` `@qa` | B-17, PR #71 | 0,25 d | Literais decididos testados por extenso (C1-0, C2-to, C3-0, C5, C6 na rota; função pura com singular e plural); `X-Export-Skipped` e `X-RateLimit-Policy` afirmados juntos no CSV e no XLSX; mutações M1 a M11 mortas; `lint`, `typecheck`, `test` (com piso) e `check:migrations` verdes |

**Linha nova B-49:**

| B-49 | Exportação do laboratório com mais de 200 laudos concluídos e período pedido: a consulta ordena por `created_at` e corta em 200 (`web/src/app/api/lab/export/route.ts:119-126`) e o filtro de `from`/`to` roda depois, no laço, sobre a `data_coleta` do JSON (`:147-149`); um laudo mais antigo que os 200 mais recentes, mesmo dentro do período pedido, não é lido, e se nada sobrar o 404 diz "Nenhum resultado encontrado para este pet no período", sem mencionar o limite (o aviso de truncamento só sai no 200, `:133`, `:210`). Achado por **leitura de código** (`@sm`, `LAB-FIX-010`); confirmado pelo `@po` só **no dublê** de teste (201 laudos, o antigo na posição 201, `from`/`to` em 2024 → 404; com 200 → 200), **não reproduzido contra banco**. Alcance: só quem monta a URL com período (a tela não envia `from`/`to`). Decidir entre filtrar o período na consulta (a data de coleta está no JSON, não em coluna), avisar no 404 que a busca cobriu só os 200 mais recentes, ou aceitar e documentar | `@po` `@sm` `@dev` `@qa` | B-28 | a estimar | Decisão do `@po` registrada; se corrigido, teste de rota com mais de 200 laudos e literal |

## File List

| Arquivo | Mudança prevista |
|---|---|
| `docs/stories/LAB-FIX-010.exportacao-404-sem-resultado-nomeia-as-duas-causas-e-teste-do-descarte-com-cota-degradada.md` | esta story (status, tarefas, File List, Dev Agent Record, Change Log) |
| `web/src/lib/lab/export-selection.ts` | **feito:** `exportSkippedEmptyMessage(skipped, readable)` com M-MIX-1/N e comentário novo; função nova `exportNothingFoundMessage(periodRequested)` com M-GEN-P/M-GEN-0 (D1, D1b, D2) |
| `web/src/app/api/lab/export/route.ts` | **feito:** import, `readableLaudos` contado logo depois da guarda `isStoredResultadoIA` e antes do período, e a escolha do texto do 404 (4 linhas mudadas/acrescentadas; nenhuma função nova) |
| `web/tests/unit/lab-export-selection.test.ts` | **feito:** teste `LAB-FIX-003 AC5` só com o segundo argumento `0`; quatro testes novos do AC2 |
| `web/tests/unit/api-handlers-lab.test.ts` | **feito:** C1-0, C2-to, C3-0, C5, C6 (AC1); trecho degradado do teste de cota estendido com descarte (AC6); teste irmão XLSX (AC7) |
| `docs/qa/gates/LAB-FIX-003-…yml` | (QA) fechar `REQ-LF3-01` e `TEST-LF3-02` depois do gate; não tocado pelo @dev |
| `docs/plano-conclusao-2026-12.md` | (orquestrador) linha B-28 e linha nova B-49 |

## Validação do @po (Pax, 2026-12-06)

**Veredito: GO 8/10. Status: Ready.** Árvore `bc6a318` (worktree `local/b28`).

Checklist de 10 pontos: (1) título claro ✔; (2) problema descrito com código e gate ✔; (3) ACs testáveis ✔ depois da reescrita (o rascunho dizia que C1 já tinha teste e que M2 provava o AC7: as duas afirmações estavam erradas); (4) escopo dentro e fora ✔; (5) dependências ✔ (B-17 concluída; PR #71 antes, D7); (6) estimativa ✔ 0,25 d; (7) valor ✔; (8) riscos ✔; (9) pronto ✔ (AC10 e AC11); (10) alinhamento com o plano e o gate ✔. Pontos perdidos: −1 pelas duas citações de teste erradas no rascunho (C1 em `:349-351`; M2 já morta hoje); −1 pelo `readable` proposto com `?.`/`??`, que criaria ramos inalcançáveis num escopo com folga apertada.

Conferências por leitura (cite `bc6a318`): condições do 404 em `route.ts:201-206` e `export-selection.ts:68-74` ✔; descarte em `route.ts:139-146` e período em `:147-149` ✔; valor extraível em `:155-157` ✔; log em `:196-199` ✔; `truncationHeaders` em `:214-217` (`X-Export-Skipped` em `:216`), espalhados em `:227`/`:242`, `X-RateLimit-Policy` em `:228`/`:243`, `rateLimitDegraded` em `:94` ✔; testes citados (`:389-407`, `:409-431`, `:433-446`, `:448-456`, `:458-477`, `:499-510`; `lab-export-selection.test.ts:57-66`) ✔; gate `REQ-LF3-01` em `:130-146` e `TEST-LF3-02` em `:147-157` ✔; commits na rota e no módulo desde o gate (`344a10c`, `d075d8a`) ✔.

Sonda executada (cópia descartável de `web/` em diretório de rascunho; `web/` do worktree intacto), saída em `/tmp/claude-0/s/414586641564/scratchpad/po-b28/probe-output.txt`: C1-0 e C3-0 → 404 "Nenhum resultado encontrado para este pet no período." sem log; C5 → 404 M-SKIP-1, sem `X-Export-Skipped`, log de 1; C6 sem período → 404 M-SKIP-N com 2; cota degradada + 1 malformado → 200 com `degraded-read-only`, `X-Export-Skipped: 1` e `_parcial` no CSV e no XLSX (logo AC6/AC7 passam antes da mudança, como o AC11 prevê); B-49 no dublê → 404 com 201 laudos, 200 com 200.

### O que o @po não conferiu

- O PR #71 e o piso 91 / 84 / 94 (citados do orquestrador).
- Comportamento contra banco real (nenhuma credencial; nem necessário para uma função pura).
- A medida de cobertura desta árvore (não rodei `npm test` inteiro).

## Registro do @sm

- `[AUTO-DECISION]` Número `LAB-FIX-010` → é o próximo livre da série (`LAB-FIX-001` a `-009` existem; `-010` não) (reason: `ls docs/stories`).
- `[AUTO-DECISION]` Recomendar a Opção A → única que corrige C5/C6 sem apagar o aviso nem trocar textos corretos (reason: REQ-001 da `LAB-FIX-003`).
- `[AUTO-DECISION]` AC6 e AC7 como testes de regressão que **passam** antes da mudança → o código já se comporta assim; o valor está na mutação M1/M2 (reason: o gate pede só teste).
- `[AUTO-DECISION]` XLSX incluído (AC7) → dois pontos de espalhamento no código (reason: a mutação M2 sobreviveria só com CSV).
- Não conferido: execução de qualquer teste, o PR #71, as linhas de `page.tsx`, o caso C3 e a fixture do AC4 por execução.

## Dev Agent Record (Dex, @dev, 2026-12-06)

Árvore: worktree `local/b28`, base `d56e1d4` (story sobre `b4c675f`, `main` com o PR #71 e o piso 93/92/92 e 91/84/94 já em `web/tests/coverage-floor.json`). Commits: `bcf0a56` (testes, vermelho) e `796eca0` (correção). Saídas guardadas fora do repositório em `/tmp/claude-0/s/414586641564/scratchpad/dev-b28/`.

### O que foi feito

- `exportSkippedEmptyMessage(skipped, readable)`: `null` com `skipped ≤ 0`; com `readable > 0`, M-MIX-1 ou M-MIX-N; senão M-SKIP-1 ou M-SKIP-N como hoje. Função nova `exportNothingFoundMessage(periodRequested)`: M-GEN-P ou M-GEN-0. Literais copiados da tabela "Decisão do @po (D1 e D1b)".
- Rota: `let readableLaudos = 0`, `readableLaudos += 1` logo depois do `continue` do descarte e antes do filtro de período (D6: sem `?.` nem `??` novos); 404 com `exportSkippedEmptyMessage(skippedLaudos, readableLaudos) ?? exportNothingFoundMessage(Boolean(fromDate || toDate))`. "Período pedido" é a mesma verdade do filtro (`from=` vazio conta como sem período). Nenhuma outra linha da rota mudou; nenhuma função nova em `src/app/api/**`.
- Testes por extenso (literais escritos à mão, não montados pela expressão do código). Fixtures só sintéticas (`laudoRow`, `malformedLaudo`, ids de `IDS`); "sem valor extraível" = `resultado_ia: { data_coleta: '2025-09-30' }`, como decidido.

### Antes e depois (AC11)

| Caso | Teste | Antes (`d56e1d4` + testes) | Depois (`796eca0`) |
|---|---|---|---|
| AC2 | `lab-export-selection.test.ts`, 4 testes `LAB-FIX-010 AC2` + assinatura do `LAB-FIX-003 AC5` | reprova (o arquivo inteiro falha no import: `exportNothingFoundMessage` não existe) | passa (12/12) |
| C1-0 | `[LAB-FIX-010 C1-0]` | reprova (recebe "… no período.") | passa |
| C2-to | `[LAB-FIX-010 C2-to]` | passa (regressão; prova = M10) | passa |
| C3-0 | `[LAB-FIX-010 C3-0]` | reprova (recebe "… no período.") | passa |
| C5 | `[LAB-FIX-010 C5]` | reprova (recebe M-SKIP-1) | passa |
| C6 | `[LAB-FIX-010 C6]` | reprova (recebe M-SKIP-N) | passa |
| C2, C4 | existentes `período sem dados → 404`, `AC6f`, `AC5, AC6e` | passam | passam, sem edição |
| AC6 | `cota negada → 429 …; contador indisponível …` (estendido) | passa (prova = M1, M3) | passa |
| AC7 | `(XLSX) [LAB-FIX-010 AC7]` | passa (prova = M1, M2) | passa |

`api-handlers-lab.test.ts` antes: 42 testes, 38 passam, 4 reprovam (C1-0, C3-0, C5, C6). Depois: 42/42.

### Mutações (AC8), todas mortas

Cada uma aplicada por script sobre a árvore da correção, os dois arquivos de teste rodados e o arquivo restaurado; `git status` limpo depois. Registro com a substituição exata e os testes que falharam: `dev-b28/mutacoes.txt` (script `dev-b28/mutar.py`).

| Mut. | Aplicada como | Morta por |
|---|---|---|
| M1 | `skippedLaudos > 0 && !rateLimitDegraded` no `X-Export-Skipped` | AC6 (teste de cota) e AC7 |
| M2a | XLSX sem o espalhamento de `X-RateLimit-Policy` | AC7 |
| M2b | XLSX com `...(rateLimitDegraded ? {} : truncationHeaders)` | AC7 |
| M3 | CSV com `rateLimitDegraded && skippedLaudos === 0` | AC6 |
| M4 | `readable > 0` → `readable < 0` (ignora legíveis) | C5, C6, AC2 |
| M5 | `readable > 0` → `readable >= 0` (M-MIX com `readable = 0`) | C4 (`AC5, AC6e`), AC2, `LAB-FIX-003 AC5` |
| M6a | singular e plural trocados em M-MIX | C5, C6, AC2 |
| M6b, M6c | sem "Além disso, " em M-MIX-1 e em M-MIX-N | C5 e AC2; C6 e AC2 |
| M7 | `readableLaudos += 1` depois dos `continue` de período | C5 |
| M8 | só a frase genérica (sem `exportSkippedEmptyMessage`) | C4, C5, C6 |
| M9 | `exportNothingFoundMessage(true)` | C1-0, C3-0 |
| M10 | `Boolean(fromDate)` | C2-to |
| M11 | `exportNothingFoundMessage(false)` | C2 (`período sem dados → 404`, `AC6f`), C2-to |

Nenhum mutante equivalente.

### Gate local (raiz do worktree, depois da correção)

`npm run lint` 0; `npm run typecheck` 0; `npm run check:migrations` 0 (PASS, 45 arquivos); `npm test` 0: 1157 testes, 1157 passam (antes: 1147/1147), piso OK.

| Escopo (AC10) | Antes (`d56e1d4`) linhas / branches / funções | Depois (`796eca0`) | Piso |
|---|---|---|---|
| `src/lib/**` (83/89 carregados) | 94,04 / 93,21 / 93,96 | 94,04 / 93,24 / 93,97 | 93 / 92 / 92 |
| `src/app/api/**` (21/21) | 91,85 / 85,93 / 95,12 | 91,86 / 86,25 / 95,12 | 91 / 84 / 94 |

Por arquivo (lcov): `route.ts` funções 2/2 → 2/2, branches 90/94 → 93/95, linhas 246/246 → 250/250; `export-selection.ts` funções 6/6 → 7/7, branches 29/29 → 38/38, linhas 74/74 → 93/93. Nenhuma folga consumida; o único ramo novo da rota (`fromDate || toDate`) é exercido com só `from` (C2), só `to` (C2-to) e nenhum (C1-0).

### Decisões e desvios

- `[AUTO-DECISION]` Frases genéricas na lib (`exportNothingFoundMessage`) e não na rota → sugestão do AC2 e folga 0 de funções em `src/app/api/**` (reason: AC10).
- `[AUTO-DECISION]` Teste e correção em dois commits (`test(lab)` vermelho, depois `fix(lab)`) → mesmo padrão de `710bf2a`/`fff807b` (B-21).
- `[AUTO-DECISION]` AC7 também afirma `logs` igual a `[skippedLog(1)]` e `assertLogsClean(EXPORT_PII)`, como o AC6 → mais estrito, não muda escopo.
- Desvio de forma no AC11: o vermelho do AC2 é falha de import do arquivo inteiro (a função nova não existia), não uma asserção por literal; o comportamento por literal está provado pelas mutações M4 a M6c.
- Nenhum desvio de AC, escopo ou título. Não tocados: `docs/plano-conclusao-2026-12.md`, `docs/STATUS.md`, `page.tsx`, `results-local`, `web/scripts/`, `web/tests/coverage-floor.json`, `supabase/`, o `.limit(200)` (B-49).

### Não conferido

- Comportamento contra banco real (só o dublê; a mensagem é função pura dos dados).
- CI do PR (sem push, por regra).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho a partir do item B-28 do plano (REQ-LF3-01 e TEST-LF3-02 do gate da `LAB-FIX-003`): tabela de casos, três opções de redação com recomendação, AC1 a AC11, linha B-48 proposta | River (@sm) |
| 2026-12-06 | 0.2 | Validação do @po: GO 8/10, Status Ready. D1: Opção A sem "no período" (M-MIX-1/N: "Nenhum resultado foi encontrado para exportar. Além disso, …ficou/ficaram fora desta busca. Confira … na ficha do paciente."); D1b: sem período, "Nenhum resultado encontrado para este pet." (a tela nunca envia `from`/`to`); D2 singular e plural; D3 XLSX incluído; D4 filtro depois do `.limit(200)` vira B-49 (não B-48, já usada no PR #71), confirmado só no dublê; D5 teste existente + irmão XLSX; D6 `readable` contador no laço, sem `?.`/`??` novos; D7 PR #71 antes. Correções: C1 não tem teste (`:349-351` é C2); M2 do rascunho já morria hoje (reescrita); ACs reescritos (C1-0, C2-to, C3-0, C5, C6; M1 a M11; AC10 com folga 0 de funções) | Pax (@po) |
| 2026-12-06 | 0.3 | Implementada com TDD: testes vermelhos (`bcf0a56`) e correção (`796eca0`); M1 a M11 mortas; gate local verde (1157 testes; `src/app/api/**` 91,86/86,25/95,12; `src/lib/**` 94,04/93,24/93,97). Status InReview | Dex (@dev) |
| 2026-12-06 | 0.4 | `*qa-gate`: **PASS** com condição aberta (CI do PR). Vermelho/verde refeito; 25 mutações próprias (24 mortas, 1 viva equivalente); teste novo do @qa para `from=`/`to=` vazios (`ce3cf69`, TEST-LF10-01); gate local verde (1158 testes, piso OK). Status mantido InReview | Quinn (@qa) |
| 2026-12-06 | 1.0 | Gate do @qa PASS. PR #72 mesclado (`567a51c`); CI do PR: run `47700955822` (`pull_request`, cabeça `86d561c`, tentativa 1): 12 jobs success e 1 skipped; "Quality Gates" com 1158 testes, `src/lib/**` 94.04%, 93.24% e 93.97% contra o piso 93/92/92 e `src/app/api/**` 91.86%, 86.25% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 178 passed e 4 skipped, os três "E2E Smoke" 3 passed cada, sem teste instável nem repetido; nenhum artefato `playwright-*`. run `47701646746` (`push`, `main` em `567a51c`, tentativa 1): 12 jobs success e 1 skipped; "E2E Public" 178 passed e 4 skipped, os três "E2E Smoke" 3 passed cada, sem teste instável nem repetido; Vercel "Deployment has completed". Plano atualizado (B-28 Concluída, B-49 criada); REQ-LF3-01 e TEST-LF3-02 anotados como fechados no gate da LAB-FIX-003. Status: Done | orquestrador (@devops) |

## QA Results

**Gate: PASS** (Quinn, @qa, 2026-12-06). Arquivo: `docs/qa/gates/LAB-FIX-010-exportacao-404-sem-resultado-nomeia-as-duas-causas-e-teste-do-descarte-com-cota-degradada.yml`. Base `b4c675f`, cabeça revisada `1df0714`, mais o commit de teste do @qa `ce3cf69`. Evidências fora do repositório em `/tmp/claude-0/s/414586641564/scratchpad/qa-b28/`.

- **Literais (D1, D1b, D2):** os seis textos da tabela do @po estão no código byte a byte (acentuação, pontuação, NFC); nos testes, por extenso.
- **Vermelho antes / verde depois (refeito em cópia fora do repositório):** com a produção de `b4c675f` reprovam C1-0, C3-0, C5, C6 (corpo errado) e o arquivo da função pura (import); com stub, os dois testes do AC2 que devem reprovar reprovam pelo literal; passam C2-to, AC6 e AC7, como o AC11 prevê. Na cabeça, 55/55 nos dois arquivos.
- **Mutações (script próprio):** M1 a M11, as pedidas (a) a (e) e X1 a X6: 25, 24 mortas, 1 viva equivalente (`skipped <= 1` no ramo novo; a guarda `skipped <= 0` vem antes). Antes do teste do @qa, X3 (`searchParams.has` no lugar de "não vazio") sobrevivia: buraco de teste do AC4, fechado.
- **Sondas de borda (dublê):** `from=&to=` → M-GEN-0; só espaços ou data inválida → 400 antes de ler; 150 ilegíveis → plural com 150 (com e sem legível); C5 no plural por `from` e por `to` → M-MIX-N; XLSX dá o mesmo 404 JSON. Todo 404 sem `X-Export-Skipped` e só `{ error }`.
- **Não regressão:** testes de sucesso sem edição; mudanças em testes antigos só as autorizadas (AC6 e assinatura do AC2); autorização, cota, tenancy e log de descarte fora do diff; nenhum log novo; fixtures sintéticas.
- **Cobertura (AC10):** `src/lib/**` 94,04/93,24/93,97 (piso 93/92/92); `src/app/api/**` 91,86/86,25/95,12 (piso 91/84/94), funções 39/41 antes e depois: nenhuma função nova na rota.
- **Gate local da raiz:** `lint` 0, `typecheck` 0, `check:migrations` 0 (45 arquivos), `npm test` 0 com 1158/1158 e piso OK.

| Id | Severidade | Bloqueia? | Situação |
|---|---|---|---|
| TEST-LF10-01 | low | não | resolvido pelo @qa (`ce3cf69`): teste de `from=`/`to=` vazios |
| INFO-LF10-02 | info | não | mutante equivalente declarado |
| INFO-LF10-03 | info | não | vermelho do AC2 por import (desvio declarado pelo @dev); refeito por literal |
| INFO-LF10-04 | info | não | duas aberturas de frase no mesmo 404; decisão do @po (D1) |
| INFO-LF10-05 | info | não | fechar REQ-LF3-01 e TEST-LF3-02 no gate da `LAB-FIX-003` depois do merge |
| COND-LF10-01 | info | não | CI do PR verde (com piso) antes do merge, pelo @devops |

Não conferido pelo @qa: cobertura de `src/lib/**` na base (a cópia fora do repositório reprova testes que leem `docs/` e `supabase/`; o escopo `src/app/api/**` da base bate com o @dev), banco real, build, E2E e CI.
