# Story ITER-001: Integridade do dado clínico (Sprint 1)

## Status

InReview

**Executor:** @dev (Dex), com @analyst (Alex) na proveniência das faixas e @qa (Quinn) no gate.
**Quality gate:** @qa `*qa-gate`.
**Modo de desenvolvimento:** interativo, com TDD (teste vermelho antes de cada correção).
**Fonte:** `docs/plano-iteracao-2026-12.md` (Sprint 1) e `docs/relatorios/auditoria-geral-2026-12-01.md` (P0-1, P0-2, P1 "referências divergentes", P2 funcional).

## Story

**Como** veterinário que acompanha pacientes renais no Vet do Rim,
**quero** que nenhum valor clínico errado entre ou seja exibido em silêncio,
**para que** eu possa confiar na planilha evolutiva, na planilha gratuita e nos arquivos exportados.

## Contexto

Reproduzido em `main` (`6af9705`) antes da redação desta story:

| # | Defeito | Evidência reproduzida |
|---|---|---|
| 1 | Faixa escrita com "até" vira valor do paciente | `Ureia 21 até 60 mg/dL 85` → valor **21**, referência 60–85, item pré-selecionado. Com "a" sai correto (85, 21–60). Regex em `web/src/lib/lab/local-extraction/text-parser.ts:127` aceita `ate`, não `até`. |
| 1b | Faixa unilateral "até N" vira limite **inferior** | `Ureia 85 mg/dL VR: até 60` → `referenceMin = 60`, `referenceMax = null`. Achado novo desta story, mesma causa. |
| 2 | Milhar pt-BR lido como decimal | `ManualExamForm.parseNumericField` troca a primeira vírgula por ponto e aceita `12.500` como 12,5 (`ManualExamForm.tsx:112-118`). `parseLabNumber` da planilha gratuita faz o mesmo (`lab-free/reference-status.ts:12-16`). |
| 3a | Data de coleta futura aceita | `parseManualLabEntryPayload` aceita `collectionDate: 2099-01-01` (`manual-entry.ts:63`). |
| 3b | Unidade padrão de hemácias não canônica | `defaultUnit: 'milhões/µL'` (`ManualExamForm.tsx:56`); `canonicalizeLaboratoryUnit` devolve `null` para ela, então a observação nunca é classificada nem comparada. |
| 3c | Valor com 3 decimais rejeitado | O formulário envia `valueText: String(numero)`; `6.123` é ambíguo para `parseLocalNumber` e o servidor responde "Evidencia do valor 1 invalida". |
| 4 | Δ creatinina: código × texto | `aki-grading.ts:46` exige `> 0,3`; `IRACalculator.tsx:33` promete `≥ 0,3`; `production-safety.test.ts` fixa o comportamento `>`. |
| 5 | Três fontes de faixas divergentes | Ver tabela abaixo. |
| 6 | PDF da planilha gratuita mistura unidades | `buildCategoryTable` usa a primeira unidade encontrada para a linha inteira (`lab-free/pdf-export.ts:135-140`). |
| 7 | Export trunca nos 200 laudos mais antigos, sem aviso | `.order('created_at', { ascending: true }).limit(200)` (`api/lab/export/route.ts:104-105`). |

### Faixas de ureia e creatinina hoje no repositório (mg/dL)

| Fonte | Cão ureia | Cão creatinina | Gato ureia | Gato creatinina | Proveniência | Quem lê |
|---|---|---|---|---|---|---|
| SQL `populate` (`20260830000000…sql:943-944`) | 15–40 | 0,5–1,5 | 20–50 | 0,8–2,4 | nenhuma no código | grava `exam_result_items.status_ref`; o app não lê essa coluna |
| `web/src/lib/lab/reference-values.ts:68-69,108-109` | 21–60 | 0,5–1,8 | 42–64 | 0,8–1,8 | nenhuma; arquivo marcado `@deprecated` | ninguém (só rótulo e categoria são usados) |
| `clinical-references/reference-library.json` | 8–30 | 0,6–2,0 | 15–32 | 0,9–2,1 | Knoll, Tufts, p. 1211-1212; status `draft-awaiting-clinical-approval` | ninguém |

Fato relevante: a classificação exibida hoje no `/lab` usa **somente** a faixa impressa no próprio laudo (`canonical-observation.ts`, decisão da auditoria clínica de 2026-08-23). Nenhuma das três tabelas classifica resultado na tela.

Ponto de atenção para o dono (não é correção desta story): o documento de extração registra a linha de Knoll como "Ureia (BUN) 8–30" (`docs/clinical/referencias-laboratoriais-extracao-2026-08-30.md:111`), e o catálogo do parser trata `bun` e `nitrogenio ureico` como sinônimos de `ureia` (`parameter-catalog.ts:41`). Ureia e nitrogênio ureico são mensurandos diferentes; confirmar com o dono se isso precisa de story própria.

## Restrições explícitas

- **Nenhum valor de referência clínico é alterado, criado ou removido sem decisão registrada na seção "Decisões do dono" desta story.** Vale para `reference-values.ts`, `reference-library.json`, `aki-grading.ts`, `tfg-calculator.ts` e para o SQL.
- Nenhuma migration é criada e nada é aplicado em banco (o plano reserva alterações de banco para depois da Sprint 0).
- TDD: cada defeito tem um teste que falha antes da correção e passa depois; a saída vermelha é registrada no Dev Agent Record.
- Sem `git push`/PR fora de @devops.
- Sem alterar o comportamento fail-closed de `canonical-observation.ts` (classificar só contra a faixa do próprio laudo), salvo decisão D4.

## Dependências

- Decisões do dono D1 e D2 (bloqueiam AC4 e AC5). D3 bloqueia a parte de 3 decimais do AC3. D4 define o alcance do AC5.
- Sprint 0 (ITER-000) corre em paralelo; não há dependência técnica.
- Sprint 2 herda: alinhamento ou remoção do SQL de `exam_result_items` (item 7 da Sprint 2).

## Decisões do dono

| # | Decisão | Opções levantadas | Resposta | Data |
|---|---|---|---|---|
| D1 | Faixas de ureia e creatinina por espécie | SQL; `reference-values.ts`; Knoll/Tufts; nenhuma faixa fixa; outra informada pelo dono | **Nenhuma faixa fixa.** Vale só a faixa impressa no laudo; os números sem fonte saem do código TypeScript; o SQL fica para a Sprint 2 | 2026-12-01 |
| D2 | Δ creatinina na IRA em 48 h | `> 0,3` (código atual) ou `≥ 0,3` (texto atual) | **≥ 0,3 mg/dL** | 2026-12-01 |
| D3 | Número digitado com separador único e 3 dígitos (`12.500`, `6,123`) | rejeitar sempre; vírgula é decimal e ponto com 3 dígitos é rejeitado; outra | **Vírgula é decimal** (`6,123` = 6,123); ponto único com 3 dígitos (`12.500`) é recusado com mensagem; `1.8` continua aceito | 2026-12-01 |
| D4 | A faixa aprovada em D1 passa a classificar resultado quando o laudo não traz faixa? | não nesta sprint (só fonte única registrada); sim | **Sim, como reserva**, quando existir faixa aprovada. Como D1 não aprovou nenhuma, não há o que usar como reserva nesta sprint: a tela segue classificando só pela faixa do laudo | 2026-12-01 |

Respostas dadas pelo dono (acastrovieira) na sessão de desenvolvimento de 2026-12-01, por pergunta direta do agente.

## Critérios de aceitação

1. **Parser, "até" na faixa.** `Ureia 21 até 60 mg/dL 85` produz valor 85 e referência 21–60, igual à forma com "a"; vale para `até`, `ate`, `ATÉ` e com a faixa antes ou depois do resultado. Uma faixa unilateral (`até 60`, sem limite inferior) nunca é gravada como `referenceMin`: o item sai sem limites de referência e o valor medido continua correto. Linha que só tem a faixa continua sem gerar valor. `LOCAL_PARSER_VERSION` é incrementada.
2. **Número pt-BR único.** `ManualExamForm` e `lab-free/reference-status.ts` usam `parseLocalNumber` (não existe mais parser numérico próprio nesses dois pontos). `12.500` nunca é gravado nem classificado como 12,5. Caso ambíguo é rejeitado no formulário com mensagem que nomeia o campo, mostra o texto digitado e diz como reescrever. O lançamento manual envia em `valueText` o texto que o usuário digitou (não `String(numero)`), e o mesmo vale para o texto da faixa de referência. Na planilha gratuita, valor ambíguo já salvo fica com status "indisponível", fora do gráfico e do destaque de anormalidade, e o texto original continua visível.
3. **Lançamento manual.** (a) Data de coleta posterior a hoje (data civil em `America/Sao_Paulo`) é rejeitada no servidor e no formulário, assim como data de resultado futura; (b) a unidade padrão de hemácias é `×10⁶/µL`, e `canonicalizeLaboratoryUnit` reconhece `milhões/µL` e `milhões/mm³` como a mesma unidade, sem mudar o número, para que exames já salvos continuem comparáveis; (c) valores com 3 casas decimais são aceitos conforme a regra de D3.
4. **Δ creatinina.** `aki-grading.ts`, o texto de `IRACalculator.tsx` e os testes expressam o mesmo critério, o decidido em D2, com golden cases de borda (0,29 / 0,30 / 0,31 em 48 h; 0,30 em 49 h) assinados pelo dono nesta story.
5. **Fonte única de faixas.** Existe um único lugar no código TypeScript com faixas de normalidade (a biblioteca versionada em `clinical-references/`), com fonte, quem aprovou e data por faixa; `reference-values.ts` deixa de carregar números de faixa e mantém só rótulo, categoria e chaves. As faixas de ureia e creatinina seguem D1. Um teste de contrato falha se (i) algum arquivo de `web/src` voltar a declarar faixa numérica fora da biblioteca ou (ii) o app passar a ler `status_ref` de `exam_result_items`. A divergência do SQL fica registrada como pendência da Sprint 2, sem migration aqui. Golden cases de ureia e creatinina por espécie assinados pelo dono.
6. **Proveniência (@analyst).** `docs/clinical/fontes-faixas-referencia-2026-12.md` lista, para cada parâmetro e espécie, o valor em cada uma das três fontes, a fonte bibliográfica quando existe e "sem fonte" quando não existe. Nenhuma fonte é inferida ou inventada.
7. **PDF da planilha gratuita.** Quando um parâmetro tem unidades diferentes entre exames, cada célula mostra o valor com a sua própria unidade e a coluna "Unidade" não afirma uma unidade única; quando a unidade é a mesma em todos os exames, o PDF fica como hoje.
8. **Export.** O export usa os 200 laudos **mais recentes** e ordena as linhas da coleta mais recente para a mais antiga. Quando há mais laudos do que o limite, o arquivo (CSV e XLSX) traz uma linha de aviso com o total e o limite, o nome do arquivo ganha o sufixo `_parcial` e a resposta leva o cabeçalho `X-Export-Truncated`.
9. **Gates.** `npm run lint`, `npm run typecheck` e `npm test` verdes em `web/`; os testes novos entram na lista do script `test`; story com checklist e File List atualizados. `graphify update .` executado (gate comum do plano); se a ferramenta não estiver disponível no ambiente, isso fica registrado em QA Results como pendência, sem bloquear.

## Definição de pronto

- AC1 a AC9 atendidos; cada defeito com teste que falhou antes e passa depois (evidência no Dev Agent Record).
- Golden cases dos AC4 e AC5 assinados na seção "Golden cases" (data e identificação do dono: nome, se o dono autorizar gravá-lo no repositório público, ou "dono" quando não autorizar), conforme a "Decisão do `@po` sobre o registro da assinatura (B-03, F-09)".
- `@qa *qa-gate` com veredito registrado.
- Se D1, D2 ou D4 não forem respondidas, os ACs correspondentes ficam abertos, a story fica em `InProgress` e os demais itens seguem.

## Fora de escopo

- Migrations, `exam_result_items` e qualquer alteração de banco (Sprint 2).
- Cortes IRIS de DRC, graus de IRA por creatinina, fluidoterapia, eletrólitos e dieta (itens 3 a 8 de "Requer decisão do veterinário" na auditoria).
- Revisão humana do resultado de IA e captura de unidade no fluxo de IA (Sprint 2).
- Correção ou exclusão de exame já concluído (Sprint 7).
- Testes que executam o handler HTTP das rotas (Sprint 4); aqui a lógica do export é extraída para função pura e testada.
- Ureia × nitrogênio ureico (BUN): só registrado como ponto de atenção.

## Tasks / Subtasks

### @dev (TDD: vermelho → verde → refatorar, um item por vez)
- [x] T1 (AC1): testes de "até" e de faixa unilateral em `tests/unit/local-extraction.test.ts`; corrigir `findPrintedReferenceInterval`; incrementar `LOCAL_PARSER_VERSION`
- [x] T2 (AC2): extrair a leitura dos campos do `ManualExamForm` para módulo puro (`web/src/lib/lab/manual-entry-input.ts`) com testes; trocar o parser do formulário; enviar o texto digitado em `valueText`
- [x] T3 (AC2): `parseLabNumber` delega a `parseLocalNumber`; mensagem de rejeição no `FreeExamForm`; testes
- [x] T4 (AC3a): relógio injetável em `parseManualLabEntryPayload`; rejeitar data futura; `max` no campo de data; testes
- [x] T5 (AC3b): unidade padrão de hemácias e sinônimo em `canonicalizeLaboratoryUnit`; testes
- [x] T6 (AC3c): 3 decimais conforme D3; testes
- [x] T7 (AC7): extrair `buildCategoryTable` para `web/src/lib/lab-free/pdf-table.ts`; testes; corrigir
- [x] T8 (AC8): extrair seleção, ordenação e aviso do export para função pura; testes; corrigir rota, CSV e XLSX
- [x] T9 (AC4, após D2): golden cases; alinhar código, texto e testes
- [x] T10 (AC5, após D1 e D4): módulo de leitura da biblioteca; remover números de `reference-values.ts`; teste de contrato de fonte única
- [x] Atualizar o script `test` de `web/package.json` com os arquivos de teste novos (AC9)

### @analyst
- [x] Redigir `docs/clinical/fontes-faixas-referencia-2026-12.md` (AC6)
- [x] Registrar a fonte do critério de Δ creatinina consultada para D2

### @qa
- [ ] Conferir que cada defeito tem evidência de teste vermelho anterior à correção
- [ ] `npm run lint`, `npm run typecheck`, `npm test`
- [ ] `*qa-gate` e veredito em QA Results

### Dono (humano)
- [x] Responder D1 a D4
- [ ] Assinar os golden cases dos AC4 e AC5

## Dev Notes

- Testes: `node --test` com `--experimental-strip-types`; os arquivos são listados um a um no script `test` de `web/package.json`. Módulos importados por teste precisam de imports relativos com extensão `.ts` e não podem importar React, Next ou `jspdf`. Por isso a lógica de `ManualExamForm`, `pdf-export.ts` e da rota de export é extraída para módulos puros.
- `parseLocalNumber` (`web/src/lib/lab/local-extraction/number-parser.ts`) já trata pt-BR e en-US e marca como ambíguo o separador único seguido de 3 dígitos. É o parser único exigido pelo AC2.
- O servidor valida que `parseLocalNumber(valueText).value === value` (`reviewed-result.ts:68-72`). Essa trava não é afrouxada.
- `page: 0` é o sentinela de lançamento manual (`manual-entry.ts:26`).
- Data civil: usar `web/src/lib/civil-date.ts`; "hoje" em `America/Sao_Paulo`, com relógio injetável para teste.
- Export: o limite de 200 é aplicado por `created_at` do laudo (a data de coleta fica dentro do JSON); a ordenação das linhas usa a data de coleta, com `created_at` como desempate.
- `tests/unit/clinical-references.test.ts` fixa hoje `status === 'draft-awaiting-clinical-approval'`. Só muda com D1 registrada.
- `tests/unit/production-safety.test.ts:118-150` fixa o comportamento `>` do Δ creatinina. Só muda com D2 registrada.

## Testing

- Unitários novos em `web/tests/unit/` (um arquivo por tema: `manual-entry-input`, `lab-free-numbers`, `lab-free-pdf-table`, `lab-export-selection`, `clinical-reference-single-source`), além de casos novos em `local-extraction.test.ts`.
- Cada teste de regressão cita no nome o defeito que reproduz.
- Sem dados identificáveis nas fixtures.

## Riscos

- Mudar o parser numérico da planilha gratuita muda o status de valores já salvos no navegador do usuário (de errado para "indisponível"). Mitigação: texto original preservado e visível.
- Trocar a ordenação do export muda a ordem das linhas para quem já consome o arquivo. Mitigação: registrado no Change Log e no aviso do arquivo.
- D1 e D2 sem resposta deixam AC4 e AC5 abertos.

## Complexidade

M (2 a 3 dias de agente, mais as decisões do dono).

## Golden cases

### AC4 — Δ creatinina (critério D2: ≥ 0,3 mg/dL em até 48 h)

Executados em `web/tests/unit/aki-delta-golden.test.ts`.

| Creatinina anterior | Creatinina atual | Intervalo | Δ | Qualifica IRA pelo Δ? |
|---|---|---|---|---|
| 1,00 | 1,29 | 48 h | 0,29 | não |
| 1,00 | 1,30 | 48 h | 0,30 | sim |
| 0,90 | 1,20 | 48 h | 0,30 | sim |
| 0,70 | 1,00 | 48 h | 0,30 | sim |
| 1,00 | 1,31 | 48 h | 0,31 | sim |
| 1,00 | 1,30 | 24 h | 0,30 | sim |
| 1,00 | 1,30 | 49 h | 0,30 | não |
| 1,00 | 1,50 | 72 h | 0,50 | não |
| 1,30 | 1,00 | 24 h | −0,30 | não |

### AC5 — ureia e creatinina (critério D1: nenhuma faixa fixa)

Executados em `web/tests/unit/clinical-reference-single-source.test.ts`.

| Caso | Resultado esperado |
|---|---|
| Creatinina 2,1 mg/dL, laudo imprime 0,5–1,8 mg/dL (cão ou gato) | acima da faixa do laudo |
| Ureia 85 mg/dL, laudo imprime 21–60 mg/dL | acima da faixa do laudo |
| Creatinina 2,1 mg/dL, laudo sem faixa impressa | sem classificação |
| Ureia 85 mg/dL, laudo sem faixa impressa | sem classificação |
| Qualquer valor, qualquer espécie | nenhuma faixa por espécie vinda do código é aplicada |

**Assinatura do dono:** _pendente_ (nome e data). As decisões D1 e D2 foram dadas na sessão; falta a conferência destas tabelas.

## Dev Agent Record

**Agente:** @dev (Dex). **Modo:** interativo. **Data:** 2026-12-01. **Baseline:** 198 testes verdes em `6af9705`.

### Evidência de teste vermelho antes de cada correção

| AC | Teste | Falha observada antes da correção |
|---|---|---|
| AC1 | `local-extraction.test.ts`, 3 testes "ITER-001" | `expected: 85, actual: 21` (valor); `referenceMin` 60 na faixa unilateral |
| AC2 | `manual-entry-input.test.ts` | 7 de 12 falhando contra o servidor e o formulário antigos (texto × número, 3 decimais, formulário com parser próprio) |
| AC2 | `lab-free-integrity.test.ts` | execução direta do código antigo: `parseLabNumber("12.500") = 12.5`; status `normal` contra 6–17 |
| AC3a | `manual-entry-input.test.ts` | `collectionDate: 2099-01-01` aceito |
| AC3b | idem | `canonicalizeLaboratoryUnit('milhões/µL')` devolvia `null`; formulário com `milhões/µL` |
| AC3c | idem | `6.123` recusado com "Evidencia do valor 1 invalida" |
| AC4 | `aki-delta-golden.test.ts` | "Δ 0,30 em 48 h qualifica" falhou; texto com `> 0,3 mg/dL` |
| AC5 | `clinical-reference-single-source.test.ts` | 3 de 5 falhando (faixas em `reference-values.ts`) |
| AC7 | `lab-free-integrity.test.ts` | código antigo devolvia `['Creatinina','mg/dL','1,9','168','—']`; o módulo novo nasceu com o teste (função era privada e dependia de `jspdf`) |
| AC8 | `lab-export-selection.test.ts` | 2 de 4 falhando (`ascending: true`, sem aviso) |

Nos ACs em que a lógica estava presa a componente React ou a `jspdf`, o primeiro vermelho foi "módulo inexistente"; por isso o comportamento errado foi reproduzido também por execução direta do código antigo (tabela de Contexto e linhas acima).

### Decisões de implementação

- `parseLocalNumber` ganhou a opção `decimalComma` (D3). Só o lançamento manual e a planilha gratuita a usam; texto de PDF/OCR continua tratando `6,123` como ambíguo.
- A trava do servidor "texto e número precisam concordar" foi mantida e agora recebe o texto digitado.
- Faixa unilateral `até N`: o número sai da evidência e nenhum limite é gravado (o tratamento de faixa unilateral segue pendente de decisão do patologista).
- Δ creatinina usa tolerância de 1e-9 para ponto flutuante (0,9 → 1,2 resulta em 0,29999999999999993).
- Export: o aviso de arquivo parcial vai na última linha, para não deslocar o cabeçalho de quem importa.
- `LOCAL_PARSER_VERSION` 1.0.0 → 1.1.0.

### Testes existentes alterados (e por quê)

- `production-safety.test.ts`: Δ 0,30 passou a qualificar (D2); removida a asserção de `getRefForSpecies` (D1).
- `frontend-safety.test.ts`: `parseLabNumber('-2.5e-2')` passou de −0,025 para `null`. O parser único não lê notação científica; o valor fica sem classificação.

### Verificação

- `npm run lint`, `npm run typecheck`: sem erros. `npm test`: 250/250. `npm run build`: concluído.
- Não verificado: uso dos formulários no navegador e E2E (dependem de credenciais e de Supabase local).
- `graphify update .`: não executado; a instalação da ferramenta foi bloqueada pela política de permissões da sessão.

### Correções após o primeiro QA gate (FAIL)

Cada achado ganhou teste vermelho antes da correção (9 testes falhando: `ITER-001 QA-1` a `QA-5`).

| Achado | Correção |
|---|---|
| QA-1 (HIGH): `Ureia 85 mg/dL até 60 mg/dL` sumia; `... Anterior: 1,1` trocava o valor | A unidade vira separador na evidência numérica; faixa com mínimo > máximo é recusada; `N até M` sozinho na linha vira item sem valor, não selecionado, com flag `ambiguous_upper_limit` |
| QA-2 (MEDIUM): `12.5,3` virava 125,3 | Com vírgula e ponto, milhar só em grupos de 3 dígitos; o resto é ambíguo |
| QA-3 (MEDIUM): sugestão de reescrita enganosa | Sugestão só para ponto único seguido de 3 dígitos; nos demais casos, orientação genérica |
| QA-4 (LOW): "até" cortava datas | `removeOneSidedUpperLimit` não toca em `dd/mm/aaaa`; referência posicional invertida é descartada |
| QA-5 (LOW): `.5` virava "indisponível" | `.5` e `,5` voltam a ser lidos na planilha gratuita. `1e3` (notação científica) segue sem leitura, por desenho |
| QA-7 (LOW): terceiro parser numérico em `LocalExtractionReview.tsx` | Passou a usar `parseLocalNumber` |

`LOCAL_PARSER_VERSION` 1.1.0 → 1.1.1.

### Rodadas 2 a 5 do QA gate (todas FAIL) e o que mudou no parser

A primeira correção do "até" era um remendo sobre a regex original, e cada remendo seguinte abriu outra regressão. A partir da rodada 4 a detecção de faixa foi reescrita (`findPrintedReferenceInterval`, `LOCAL_PARSER_VERSION` 1.2.3):

- todas as unidades da linha viram um marcador, sem mexer no espaçamento;
- cada par de números vizinhos separado só por conector (com unidade opcional antes) é candidato a faixa, se mínimo ≤ máximo;
- vale a primeira faixa da linha; a força do conector (palavra > traço colado > traço com espaços) só desempata três números encadeados;
- empate em cadeia (`0,3 – 0,5 – 1,8`) e `N até M` sem mais nada na linha saem sem valor, não selecionados, com flag (`ambiguous_interval`, `ambiguous_upper_limit`): o parser não adivinha;
- saem da evidência: datas com separadores iguais, horas de jejum, temperatura de método e números após "Anterior:";
- referência posicional só vale com dois números em ordem crescente.

| Rodada | Achado principal do QA | Correção |
|---|---|---|
| 2 | Unidade trocada por separador quebrava `0,5 mg/dL - 1,8 mg/dL 2,1` | Marcador de unidade aceito entre limite e conector |
| 3 | `Albumina 2,1 g/dL – 2,6 a 3,3` lia 3,3 como valor; "anterior" sem `:` engolia números | Busca por candidatos vizinhos; "Anterior" exige `:` ou `=` |
| 4 | Conector forte em data, lote ou idade vencia a faixa real | Primeira faixa da linha; força só em cadeia; remoção de datas e horas |
| 5 | `60.0-77.0` lido como data; marca "H" apagava o resultado alto | Data exige separadores iguais; hora só com "jejum" ou intervalo com `h` minúsculo |
| 6 | `Creatinina em jejum 2,1` virava 1; `21-60h` perdia a faixa | Hora só é removida com "jejum" + inteiro + unidade de hora explícita; regra de hora solta retirada |

**Verificação própria além da suíte:** gerador de linhas com resposta conhecida, comparando com o parser de `6af9705` (três baterias, 196.992 linhas: vírgula decimal; com ruído no fim da linha; ponto decimal com marca "H"). Resultado: nenhuma linha com valor errado selecionado nem com faixa errada; 91.394 corretas antes e depois; 100.846 que o original lia errado (valor ou faixa) agora corretas; 3.308 que o original lia errado agora vão para conferência; 1.444 que o original lia corretamente (três números encadeados pelo mesmo tipo de traço) agora vão para conferência. O gerador não está no repositório; cobre só os formatos que eu soube imaginar.

### Dívida registrada (achados aceitos, não corrigidos)

- Linhas que o parser original já lia errado e continuam assim: ruído **antes** da faixa (`Creatinina (cães 1 a 7 anos) 2,1 mg/dL 0,5 - 1,8`, `Ureia 85 mg/dL Lote 12-34 21 - 60`), "Anterior" sem dois-pontos, faixa por idade (`3 a 5 anos: 0,5 a 1,8`) e OCR com espaço dentro do número (`2 , 1` lido como 2). O último deixa passar valor errado e merece story própria.
- R7-1 (rodada 7): resultado omitido quando "jejum" precede um inteiro seguido de `h` minúsculo. J3 (rodada 6): `2,1 °C mg/dL`, entrada artificial, sem item.
- QA-6: no export, o limite de 200 laudos é aplicado antes do filtro `from`/`to`; com período antigo e mais de 200 laudos a API responde 404 sem avisar do corte. A tela não usa `from`/`to`. Candidato à Sprint 4 (testes de rota) ou 7.
- QA-8: o teste de fonte única cobre as pastas de laboratório e o padrão `min: N, max: N`. Existe um texto de demonstração com faixa em `web/src/components/marketing/ProductDemo.tsx:241` ("referência: 0.5–1.4"), fora do alcance do teste. Decisão do dono: manter, trocar ou remover.
- QA-9: o AC5 pedia "fonte, quem aprovou e data por faixa" na biblioteca. Com D1 (nenhuma faixa aprovada) não há aprovador a registrar; a biblioteca ficou inalterada. Leitura a confirmar pelo @po.
- Parte dos ACs 2, 3b e 8 é verificada por leitura do código-fonte, não por execução da rota ou do componente (testes de rota são escopo da Sprint 4).

### Achados fora do escopo

- Ureia × nitrogênio ureico (BUN) no catálogo do parser e na biblioteca: ver `docs/clinical/fontes-faixas-referencia-2026-12.md`.
- O SQL de `populate_exam_result_items` segue com faixas sem fonte e espécie canina como padrão (Sprint 2).
- Graus de IRA têm lacunas entre faixas (1,6; 2,55; 5,05), tratadas como "sem grau" por desenho; item 4 de "Requer decisão do veterinário" na auditoria.

## File List

**Criados**
- `docs/stories/ITER-001.integridade-dado-clinico.md`
- `docs/clinical/fontes-faixas-referencia-2026-12.md`
- `web/src/lib/lab/manual-entry-input.ts`
- `web/src/lib/lab/export-selection.ts`
- `web/src/lib/lab-free/pdf-table.ts`
- `web/tests/unit/manual-entry-input.test.ts`
- `web/tests/unit/lab-free-integrity.test.ts`
- `web/tests/unit/lab-export-selection.test.ts`
- `web/tests/unit/aki-delta-golden.test.ts`
- `web/tests/unit/clinical-reference-single-source.test.ts`

**Alterados**
- `web/package.json` (script `test`)
- `web/src/lib/lab/local-extraction/text-parser.ts`
- `web/src/lib/lab/local-extraction/number-parser.ts`
- `web/src/lib/lab/local-extraction/reviewed-result.ts`
- `web/src/lib/lab/manual-entry.ts`
- `web/src/lib/lab/canonical-observation.ts`
- `web/src/lib/lab/reference-values.ts`
- `web/src/lib/civil-date.ts`
- `web/src/lib/aki-grading.ts`
- `web/src/lib/lab-free/reference-status.ts`
- `web/src/lib/lab-free/pdf-export.ts`
- `web/src/components/lab/ManualExamForm.tsx`
- `web/src/components/ferramentas/lab-free/FreeExamForm.tsx`
- `web/src/components/ferramentas/IRACalculator.tsx`
- `web/src/components/lab/LocalExtractionReview.tsx`
- `web/src/app/api/lab/export/route.ts`
- `web/tests/unit/local-extraction.test.ts`
- `web/tests/unit/production-safety.test.ts`
- `web/tests/unit/frontend-safety.test.ts`

**Trazidos de outro branch (cherry-pick de `claude/practical-albattani-qnh8nn`, sem alteração)**
- `docs/plano-iteracao-2026-12.md`
- `docs/relatorios/auditoria-geral-2026-12-01.md`

## QA Results

**Revisor:** @qa (Quinn), em agente independente, sem acesso de escrita ao repositório. **Data:** 2026-12-01.

```yaml
storyId: ITER-001
verdict: CONCERNS
iterations: 7   # 5 do loop + 2 autorizadas pelo dono após a escalação
issues:
  - severity: low
    category: code
    description: "R7-1: com a palavra 'jejum' antes de um resultado inteiro seguido de 'h'/'hs' minúsculo (marca de alto), o resultado é omitido ('Ureia jejum 85 h 21 a 60'). Nunca é trocado por valor errado."
    recommendation: "Dívida. Escopo do parser de texto congelado."
  - severity: medium
    category: tests
    description: "Partes dos ACs 2, 3b e 8 verificadas por leitura de código-fonte, não por execução de rota ou componente."
    recommendation: "Sprint 4 (testes que executam as rotas)."
  - severity: low
    category: code
    description: "Heurísticas do parser de texto ficaram complexas após sete rodadas."
    recommendation: "Não ampliar; qualquer mudança futura entra com o gerador de linhas como teste permanente."
  - severity: low
    category: requirements
    description: "Golden cases dos ACs 4 e 5 sem assinatura do dono; graphify update não executado."
    recommendation: "Dono assina (condição da Definição de Pronto); graphify depende de permissão de instalação."
```

| Rodada | Veredito | Motivo |
|---|---|---|
| 1 | FAIL | Regressão do "até" com unidade; milhar malformado aceito; sugestão de reescrita enganosa |
| 2 | FAIL | Faixa com unidade nos dois limites deixou de ser reconhecida |
| 3 | FAIL | Resultado abaixo da faixa separado por travessão virava limite inferior |
| 4 | FAIL | Data, lote ou idade venciam a faixa real |
| 5 | FAIL | `60.0-77.0` lido como data; marca "H" apagava o resultado |
| 6 | FAIL | Regra de "jejum" larga demais: `Creatinina em jejum 2,1` virava 1 |
| 7 | CONCERNS | Nenhum valor errado selecionado; resta R7-1 (baixa) |

Checks na rodada 7: code review CONCERNS; testes CONCERNS; ACs PASS (ressalva no AC5, lido à luz de D1); regressões CONCERNS (R7-1); performance PASS; segurança PASS; documentação CONCERNS. Restrição "nenhum valor de referência alterado sem decisão": respeitada.

**Estado:** gate CONCERNS. A story fica em `InReview` e só vai a `Done` quando o dono assinar os golden cases dos ACs 4 e 5, como exige a Definição de Pronto. Se o dono preferir aprovar sem assinar, o veredito passa a WAIVED, com a dispensa registrada aqui.

## Decisão do `@po` sobre o registro da assinatura (B-03, F-09)

**Agente:** @po (Pax). **Data:** 2026-12-13. **Origem:** achado F-09 do gate do pacote `docs/clinical/iter-001-golden-cases-pacote-de-assinatura.md` (seção 6: "a definir pelo `@po`"); `docs/relatorios/handoff-2026-12-13-orquestrador.md`, seção 2.2, item 1. Esta decisão não assina, não aprova mérito clínico e não preenche campo do dono.

### 1. Quem registra e com que fonte

- **Fonte única:** as respostas literais do dono no chat da sessão do orquestrador (handoff, seção 2.3, último parágrafo). Relatório de agente não assina, não aprova e não completa célula em branco.
- **Quem registra:** o orquestrador da sessão em que o dono responder. Ele transcreve, sem reescrever, as respostas no pacote (colunas do dono e seção 6) e, nesta story, substitui a linha "**Assinatura do dono:** _pendente_" da seção "Golden cases" pelo registro do item 2 e acrescenta a linha do Change Log com autor "orquestrador (transcrição das respostas do dono no chat)". Marca o checkbox "Assinar os golden cases dos AC4 e AC5" (seção Dono) só nos desfechos A e B do item 3.
- **Status:** o orquestrador não muda o Status no registro da assinatura, salvo no desfecho C do item 3 (`InReview` → `InProgress`).

### 2. Formato do registro na seção "Golden cases"

Antes de gravar, o orquestrador pergunta ao dono se nome e CRMV podem ir para o repositório público (handoff, seção 2.2, item 2). E-mail nunca é gravado.

- (i) Dono autoriza: `**Assinatura do dono:** <nome>, CRMV <UF> <número>, em <AAAA-MM-DD>, no chat da sessão do orquestrador. Decisão: "<aprova | aprova com ressalvas | não aprova>". AC5 "por espécie": "<resposta literal>". Linhas "não confere": <IDs ou "nenhuma">. Linhas com observação: <IDs ou "nenhuma">. Respostas linha a linha no pacote, seção 6; código conferido: `1097db7`.`
- (ii) Dono não autoriza: `**Assinatura do dono:** dono (médico veterinário responsável), em <AAAA-MM-DD>, no chat da sessão do orquestrador; nome e CRMV não gravados por decisão do dono (repositório público).` seguido das mesmas frases de Decisão, AC5, linhas e código do caso (i). No pacote, os campos Nome e CRMV ficam "não gravado por decisão do dono".
- O caso (ii) satisfaz a Definição de Pronto: a frase foi ajustada nesta versão de "nome e data do dono" para "data e identificação do dono: nome, se o dono autorizar gravá-lo no repositório público, ou "dono" quando não autorizar".

### 3. Efeito das respostas: regra de parada

As 34 linhas assináveis do pacote (seções 2.1, 2.2, 2.3, 3.1 e 3.3) se dividem assim:

| Grupo | Linhas | "Não confere" nesta linha |
|---|---|---|
| AC4 (D2) | AC4-01 a AC4-09, T-03, Δ-01, Δ-02, Δ-03, Δ-05, Δ-06, Δ-07 | bloqueia o Done |
| AC5 (D1, D4) | AC5-01 a AC5-06, T-01, T-02, T-04, T-05, T-06, T-07, R-01 | bloqueia o Done |
| Regras de segurança do software, sem fonte clínica no repositório, fora dos ACs | R-02, R-03, R-04, Δ-04, Δ-08 | não bloqueia, salvo se o dono escrever que bloqueia; vira linha nova do plano |

Δ-06 fica no grupo AC4 porque é o que faz o AC4-03 qualificar.

**Regra de parada.** Antes de colher a assinatura: se `git diff 1097db7 origin/main -- web/src/lib/aki-grading.ts web/src/lib/lab/canonical-observation.ts web/tests/unit/aki-delta-golden.test.ts web/tests/unit/clinical-reference-single-source.test.ts` não for vazio, parar (o `@analyst` atualiza o pacote e o `@qa` confere antes). Depois das respostas, aplicar na ordem e parar no primeiro desfecho que casar; vale sempre o mais restritivo entre a decisão geral, as marcas por linha e a escolha do AC5:

1. **Desfecho D (pendente).** Alguma das 34 linhas sem marca, com as duas marcas, ou a decisão geral ou a escolha do AC5 em branco: não há assinatura completa. Status continua `InReview`; registrar a conferência parcial e as linhas pendentes; perguntar ao dono só essas linhas. Nenhum agente completa.
2. **Desfecho C (Done bloqueado).** Qualquer um: decisão geral "não aprova"; "não confere" em linha dos grupos AC4 ou AC5; "não confere" em linha do terceiro grupo que o dono disse bloquear; AC5 "exijo golden cases por espécie". Status `InReview` → `InProgress` (como na Definição de Pronto, AC aberto deixa a story em `InProgress`). A correção é trabalho desta story, não linha nova: o `@po` acrescenta a tarefa (T11 em diante) a partir da saída esperada escrita pelo dono; se a expectativa do dono contradiz D1, D2 ou D4, primeiro se registra decisão nova (D5 em diante) em "Decisões do dono". No caso da espécie, a tarefa é ter os casos do AC5 por espécie (cão e gato) no teste citado. Toda mudança em `aki-grading.ts`, `canonical-observation.ts` ou nos testes citados exige nova conferência do dono das seções afetadas (pacote, seção 6). A B-03 continua aberta. "Não aprova" sem motivo: o orquestrador pede o motivo ao dono e grava o texto literal.
3. **Desfecho B (Done liberado com ressalvas).** Nada de D ou C, e pelo menos um: decisão geral "aprova com ressalvas"; linha com observação; "não confere" em linha do terceiro grupo sem pedido de bloqueio; item da seção 4 que o dono quer como story. Cada observação que pede ação, cada "não confere" do terceiro grupo e cada item da seção 4 escolhido vira uma linha nova do plano (B-132 em diante), com o texto literal do dono. Observação que só comenta (não pede ação) fica registrada no pacote e não vira linha. Segue para o passo 4 abaixo ("O que falta para o Done").
4. **Desfecho A (Done liberado).** Decisão geral "aprova", as 34 linhas "confere" sem observação, AC5 "aceito que está atendido". Segue para o passo 4 abaixo ("O que falta para o Done").

"Confere com observação" conta como "confere". A marca governa: o orquestrador não reclassifica uma linha pela leitura da observação; se a observação parecer contradizer a marca, pergunta ao dono uma vez qual marca vale e grava a resposta.

### 4. O que falta para o Done além da assinatura, e em que ordem

1. Orquestrador: grava pacote, seção "Golden cases", Change Log, linha B-03 do plano e linha da `ITER-001` no STATUS (textos no relatório do `@po` ao orquestrador).
2. `@qa`: refaz o gate (rodada 8) e marca os três checkboxes da seção @qa: confere a evidência de teste vermelho; roda `npm run lint`, `npm run typecheck`, `npm test` e o comando da seção 5 do pacote (9 testes, 9 passando); confere que o registro na story bate com o pacote; tenta `graphify update .`. Pelo AC9, se a ferramenta não estiver disponível, isso fica em QA Results como pendência e **não bloqueia**.
3. Com veredito PASS, CONCERNS sem bloqueio ou WAIVED: PR só de documentação (handoff, seção 5). O Status passa a `Done` no pós-merge, com linha no Change Log; antes do merge continua `InReview`.

**QA-9, decidido:** o AC5 pede "fonte, quem aprovou e data por faixa" para as faixas que a biblioteca passar a fornecer. Com D1 nenhuma faixa foi aprovada, então não há faixa a registrar e a exigência está atendida. A biblioteca ficar inalterada é o correto (Restrições explícitas: nenhum valor de referência muda sem decisão do dono), e a trava T-05 falha se alguém mudar o status de rascunho sem passar por decisão. O registro de fonte, aprovador e data passa a valer na story que um dia aprovar uma faixa (reserva de D4). Não gera linha nova nem bloqueia o Done.

### 5. WAIVED

Só se aplica se o dono declarar no chat que aprova sem conferir, por inteiro ou em linhas que ele nomear (QA Results, "Estado"; pacote, seção 1). Nesse caso o `@qa` registra o veredito WAIVED com a lista do que foi dispensado. Se o dono marcar as 34 linhas, não há WAIVED: o veredito é o do gate refeito pelo `@qa`. Linha em branco não é dispensa (desfecho D).

## Change Log

| Data | Versão | Descrição | Autor |
|------|--------|-----------|-------|
| 2026-12-01 | 0.1 | Story criada em Draft a partir da Sprint 1 do plano de iteração | @sm (River) |
| 2026-12-01 | 0.2.0 | Validated GO (9/10) — Status: Draft → Ready. Ajuste: AC9 passa a incluir `graphify update .`, gate comum do plano. Observações aceitas: faixa unilateral (AC1) e sinônimo de unidade (AC3b) não constam do plano, mas derivam de evidência reproduzida e da mesma causa; AC4, AC5 e a parte (c) do AC3 só iniciam com D1–D4 registradas | @po (Pax) |
| 2026-12-01 | 0.3.0 | Status: Ready → InProgress. Decisões D1–D4 registradas pelo dono | @dev (Dex) |
| 2026-12-01 | 0.4.0 | Status: InProgress → InReview. AC1–AC8 implementados com TDD; AC5 cumprido na forma da decisão D1 (nenhuma faixa fixa: faixas legadas removidas do TypeScript, biblioteca segue rascunho sem consumidor); documento de proveniência entregue (AC6). Pendente: assinatura dos golden cases e `graphify update .` | @dev (Dex) |
| 2026-12-01 | 0.5.0 | QA gate FAIL em 5 rodadas (limite do loop). Status: InReview → InProgress. Detecção de faixa impressa reescrita (parser 1.2.2); número com milhar malformado recusado; mensagens de reescrita corrigidas; `LocalExtractionReview` usa o parser único. Mudança de comportamento: linhas indecidíveis (`N até M` sozinho, três números encadeados pelo mesmo traço) passam a ir para conferência manual em vez de serem lidas | @qa (Quinn) / @dev (Dex) |
| 2026-12-01 | 0.6.0 | QA gate CONCERNS na rodada 7. Status: InProgress → InReview, aguardando assinatura dos golden cases pelo dono. Parser 1.2.3; escopo do parser de texto congelado | @qa (Quinn) |
| 2026-12-13 | 0.6.1 | Decisão do `@po` sobre o F-09 do gate do pacote de assinatura (B-03): quem registra a assinatura e com que fonte, formato com e sem nome, regra de parada por desfecho, QA-9 decidido (atendido à luz de D1), ordem até o Done e alcance do WAIVED. Definição de Pronto: "nome e data do dono" passa a "data e identificação do dono" (nome só com autorização do dono). Status sem mudança: `InReview` | @po (Pax) |
