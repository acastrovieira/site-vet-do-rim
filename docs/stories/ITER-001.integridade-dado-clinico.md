# Story ITER-001: Integridade do dado clínico (Sprint 1)

## Status

Done (2026-12-14; golden cases assinados pelo dono em 2026-12-13, registro mesclado pelo PR #158, merge `1ec3377`; gate do `@qa` da rodada 8 CONCERNS, sem bloqueio)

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
| D5 | Fonte mestra da biblioteca para bioquímica sérica quando o laboratório não fornece a faixa | — (dada na conferência; pacote, linhas T-01 e T-02, seção 7.3) | "01 VAMOS USAR ESSA LITERATURA COMO REFERENCIA PARA BIOQUIMICA SERICA QUANDO NÃO HOUVER O VALOR DE REFERENCIA DO LABORATORIO E QUANDO OS VALORES DA REFERENCIA DO LABORATORIO FOREM DIFERENTES DEVEMOS SINALIZAR ESSA OBSERVAÇÃO, SEGUE A CITAÇÃO DA FONTE:" "KANEKO, J. J.; HARVEY, J. W.; BRUSS, M. L. (ed.). Clinical biochemistry of domestic animals. 6. ed. San Diego: Academic Press, 2008. 928 p. ISBN 978-0-12-370491-7." "ESSA SERA A FONTE DE REFERENCIA MESTRA PARA USAR NA BIBLIOTECA QUANDO NÃO TIVERMOS O VALOR DE REFENCIA DO LABORATORIO". Marcas finais: "T 01 CONFERE COM OBSERVAÇÃO: VAMOS UTILIZAR A FONTE QUE TE FORNECI AGORA A POUCO"; "T 02 CONFERE COM OBSERVAÇÃO : A BIBLIOTECA DEVE UTILIZAR A REFERENCIA DA FONTE QUE FORNECI AGORA A POUCO QUER O ARQUIVO PARA VC SALVAR AI?" | 2026-12-13 |
| D6 | Laudo sem faixa impressa | — (pacote, linhas AC5-04, AC5-05, AC5-06 e R-01; seções 7.2 e 7.4) | "04, 05 e 06 conferem mas com observação, qdo o laudo não tiver valor de referencia usar os valores de referencia da literatura e mostrar a fonte na observação valores de referencia da literatura , o laboratorio não fornecer valores de referencia."; "01 CONFERE COM OBSERVAÇÃO NESSE CASO USAR A FAIXA DA LITERATURA DA BIBLIOTECA" | 2026-12-13 |
| D7 | Faixa do laudo sem texto impresso, sem um dos limites ou com mínimo maior que o máximo (regra R-02) | — (pacote, linha R-02, "não confere"; seção 7.4) | "02 NÃO CONFERE NESSES CASOS VAMOS UTILIZAR A FONTE DA NOSSA BIBLIOTECA E COLOCAR A REFERENCIA" | 2026-12-13 |
| D8 | Faixa do laboratório diferente da literatura | — (pacote, linha T-04 e a mensagem de D5; seção 7.3) | "4 CONFERE COM OBSERVAÇÃO (QUANDO OS VALORES DE REFERENCIA DO LABORATORIO FOREM DIFERENTES DA LITERATURA DEVEMOS COLOCAR UMA OBSERVAÇÃO PARA MOSTRAR QUE ESTA SENDO UTILIZADO O VALOR DE REFERENCIA FORNECIDO PELO LABORATORIO E QUE DIFERE DA FONTE QUE UTILIZAMOS"; "QUANDO OS VALORES DA REFERENCIA DO LABORATORIO FOREM DIFERENTES DEVEMOS SINALIZAR ESSA OBSERVAÇÃO" | 2026-12-13 |
| D9 | Quando a biblioteca sai do rascunho | — (pacote, linhas T-05 e T-01; seção 7.3) | "T 05 CONFERE COM OBSERVAÇÃO, ASSIM QUE VC APRESENTAR O RESULTADO DA BIBLIOTECA BASEADA NAS REFERENCIAS E FONTES QUE TE PASSEI EU CONFIRO E CONFIRMO PARA DESBLOQUEAR ELA."; na primeira resposta à T-01 (marca depois trocada pelo dono por "confere com observação"): "SE PRECISAR TE ENVIO AQUI A FAIXA DE REFERENCIA E VOCE ANEXA A FONTE" | 2026-12-13 |
| D10 | Faixas da seção 3.2 e cortes de grau da seção 3.4 do pacote (fora da assinatura) | — (comentário do dono sobre as seções 3.2 e 3.4; seção 7.6) | "NOS VAMOS PRECISAR MODIFICAR ESSA TABELAS E AJUSTAR A LITERATURA E NOVAS DECISÃOES QUE REPASSAMOS AGORA A POUCO MAS QUE FICARAM PARA UM PROXIMO STORY, PORQUE TEMOS DIVERGENCIAS ENTRE AS LITERATURAS QUE EU USO E AS TABELAS QUE VC ME MOSTROU AGORA" | 2026-12-13 |
| D11 | Unidade padrão: µmol/L convertido para mg/dL | — (pacote, linhas R-03 e Δ-08, "não confere"; seções 7.4 e 7.5) | "R 03 NÃO CONFERE EU ACHO MELHOR A GENTE CONVERTER PARA MG /DL E UTILIZAR ESSA UNIDADE COMO PADRÃO SENDO NECESSARIA A CONVERSÃO DE µmol/L em mg/dL ANTES DE COLOCAR NA TABELA E FAZER AS ANALISES, ASSIM PADRONIZAMOS AS UNIDADES E FACILITA A INTERPRETAÇÃO E MINIZA O RISCO DE ERROS,"; "08 NÃO CONFERE OS VALORES DIGITADOS EM µmol/L DEVEM SER CONVERTIDOS PARA MG/DL SEMPRE" | 2026-12-13 |
| D12 | Nitrogênio ureico (BUN) convertido em ureia | — (pacote, linha R-03 e seção 4, item 3; seção 7.4) | "QUERO FAZER O MESMO PARA CONVERTER O NITROGENIO UREICO (BUN) EM UREIA PARA EVITAR O RISCO DE COMPARAR UM COM OUTRO SEM CRITERIO VAMOS PADRONIZAR A REFERENCIA PARA UREIA E CONVERTER OS RESULTADO APRESENTADO EM BUN" | 2026-12-13 |
| D13 | Saída do Δ creatinina quando o par não qualifica | — (pacote, linhas AC4-07, AC4-08 e AC4-09; seção 7.1) | Tabela do dono: "Não avaliável por este par: intervalo > 48 h" (AC4-07 e AC4-08); "Não atende ao critério: houve queda" (AC4-09); "Em nenhum desses cenários a saída deve ser «IRA excluída»."; "confere com observação eu quero que a resposta seja não avaliavel (fora da janela de 48 horas)."; "o problema e devido a coleta e intervalo e não porque o paciente não tem ira no 07 e no 08 so não da pra gente afirmar devido ao intervalo de coleta entre as amostras. ja o 09 está fora dos criterios porque a creatinina reduziu sugere avaliar o motivo da melhora e pensar em azotemia pre renal." | 2026-12-13 |
| D14 | Como medir o intervalo entre as coletas | — (pacote, parágrafo "Para a calculadora" das respostas às linhas AC4-07 a AC4-09; seção 7.1) | "Para a calculadora: use a data e a hora reais das coletas, sem arredondar o intervalo. Se faltar horário e não der pra confirmar a janela, marque «intervalo indeterminado». Se houver uma coleta intermediária, avalie outro par válido em vez de estimar quando ocorreu a subida. O consenso recomenda usar o mesmo analisador nas dosagens seriadas." | 2026-12-13 |
| D15 | Intervalo obrigatório; zero não é válido | — (pacote, linha Δ-04; seção 7.5) | "04 CONFERE COM OBSERVÇÃO O SISTEMA DEVE OBRIGAR A INSERÇÃO DO TEMPO DE INTERVALO E O 0 NÃO PODE SER ACEITO COMO INTERVALO VALIDO NESSA SITUAÇÃO" | 2026-12-13 |
| D16 | Casas decimais no Δ creatinina | — (pacote, linha Δ-06; pergunta do orquestrador: valores digitados, diferença ou os dois; e se o AC4-03 continua qualificando; seções 7.5 e 7.1) | "06 CONFERE COM OBSERVAÇÃO OS VALORES DEVEM SER COM DUAS CASAS DECIMAIS E O CRITERIO É ARRENDONDAR A PARTIR DA TERCEIRA CASA DECIMAL SEMPRE PARA BAIXO"; "06 PARA OS DOIS"; AC4-03 (0,90 → 1,20 em 48 h): "SIM QUALIFICA" | 2026-12-13 |
| D17 | O que o histórico grava | — (pacote, linha T-06, marcada "confere", a marca escrita pelo dono; seção 7.3) | "6 CONFERE, QUERO GRAVAR APENAS OS NUMEROS NO HISTORICO NÃO INTERPRETAÇÕES" | 2026-12-13 |
| D18 | AC5 "por espécie" | aceito que está atendido, porque a classificação não depende de espécie; exijo golden cases por espécie (pacote, seções 6 e 7.7) | "2 aceito" | 2026-12-13 |
| D19 | Itens da seção 4 do pacote que viram story | itens 1 a 16 (pacote, seções 6 e 7.7) | "todos eles mas tambem ja traga as decisões que ja tinhamos registradas ate aqui" | 2026-12-13 |

Respostas dadas pelo dono (acastrovieira) na sessão de desenvolvimento de 2026-12-01, por pergunta direta do agente.

D5 a D19: respostas do dono no chat da sessão do orquestrador de 2026-12-13, na conferência do pacote de assinatura dos golden cases (`docs/clinical/iter-001-golden-cases-pacote-de-assinatura.md`, item B-03 do plano), registradas pelo `@po` a partir da transcrição literal feita pelo orquestrador. O texto entre aspas é do dono, sem correção; o resto da linha é do `@po`. Nenhuma faixa numérica nem fator de conversão foi registrado: quem os fornece é o dono, nas stories que vão implementá-las.

**D5 em diante não mudam o código da `ITER-001`.** Foram dadas na conferência dos golden cases, não alteram as marcas nem a assinatura (seção "Decisão do `@po` sobre o registro da assinatura", item 6) e serão implementadas nas linhas novas do plano (B-132 em diante), cada uma com a sua story e, quando mexer em código clínico, com nova conferência do dono. Relação com D1, D2 e D4:

- **D5 detalha D4.** D4 já previa a faixa "como reserva, quando existir faixa aprovada"; D5 escolhe a fonte dessa reserva. Não aprova número nenhum: até D9 se cumprir, D1 continua valendo como está (nenhuma faixa fixa, só a do laudo) e a trava T-05 continua.
- **D6 detalha D4 e D7 a complementa.** D6 diz como a reserva aparece quando o laudo não traz faixa (com a fonte na observação). D7 acrescenta um caso que D4 não citava: faixa do laudo incompleta ou inválida, que hoje (R-02) não classifica. Quando a biblioteca for confirmada (D9), as duas substituem D1 na parte "vale só a faixa impressa no laudo" para esses casos; não é contradição, porque a substituição é a que a própria D4 previu.
- **D8 complementa D1.** A faixa do laudo continua prevalecendo quando existe; D8 só acrescenta o sinal de que ela difere da fonte da biblioteca.
- **D9 detalha D4.** "Faixa aprovada" passa a ser a biblioteca conferida e confirmada pelo dono.
- **D10 complementa D1 e o "Fora de escopo".** D1 deixou o SQL para depois e os cortes de grau ficaram fora desta story; D10 diz que as duas tabelas mudam em story própria.
- **D11 e D12 complementam D1 e D2.** D2 é expresso em mg/dL; D11 e D12 dizem o que fazer com resultado em outra unidade. D12 responde ao ponto de atenção ureia × BUN (Contexto; "Fora de escopo").
- **D13, D14, D15 e D16 detalham D2.** O critério "≥ 0,3 mg/dL" em até 48 h fica; mudam a saída quando o par não qualifica, a medida do intervalo, o intervalo inválido e o arredondamento. D16 substitui a decisão de implementação "tolerância de 1e-9" (Dev Agent Record), não D2; o AC4-03 continua qualificando ("SIM QUALIFICA").
- **D17 complementa D1.** Diz o destino do histórico na parte que D1 deixou para depois (SQL de `populate_exam_result_items`).
- **D18 e D19** não mudam D1, D2 nem D4: D18 é a leitura do AC5 escolhida pelo dono; D19 manda os 16 itens da seção 4 do pacote para o plano, com as decisões já registradas (D1 a D4 e D5 em diante) citadas em cada linha.

Nenhuma de D5 a D19 contradiz D1, D2 ou D4. Quatro pontos ficaram com dúvida de alcance; não bloqueiam esta story e vão ao dono pelo orquestrador junto com as linhas novas do plano.

**Perguntas para o dono** (não bloqueiam a `ITER-001`):

1. Na calculadora de IRA, quando faltar o horário de uma das coletas: a calculadora aceita e mostra "intervalo indeterminado" (como em D14), ou não deixa calcular até o intervalo ser preenchido (como em D15, "O SISTEMA DEVE OBRIGAR A INSERÇÃO DO TEMPO DE INTERVALO")?
2. As "DUAS CASAS DECIMAIS" com corte para baixo (D16) valem só para a conta do Δ creatinina, ou também para todo valor digitado no lançamento manual de exames, onde hoje 3 casas são aceitas (D3)?
3. Sobre a T-07 ("OS VALORES DE REFERENCIA SÃO EXPRESSOS EM UM FAIXA DE NORMALIDADE NÃO SE TRATA DE MIN OU MAX E SIM DE FAIXA DE DISTRUIBIÇÃO NORMAL"): é só um esclarecimento, ou você quer que a tela e a biblioteca mostrem a faixa de outro jeito? Se quiser, diga como.
4. Você perguntou se, quando o exame não foi feito ou o resultado não veio, o valor fica em branco e o rótulo e a categoria continuam. A trava T-02 não testa isso e a tela não foi conferida nesse caso. Quer que isso vire uma conferência própria?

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
- [x] Conferir que cada defeito tem evidência de teste vermelho anterior à correção
- [x] `npm run lint`, `npm run typecheck`, `npm test`
- [x] `*qa-gate` e veredito em QA Results

### Dono (humano)
- [x] Responder D1 a D4
- [x] Assinar os golden cases dos AC4 e AC5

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

**Assinatura do dono:** Anderson de Castro Vieira, CRMV ES 0839, em 2026-12-13, no chat da sessão do orquestrador. Decisão: "aprova". AC5 "por espécie": "aceito". Linhas "não confere": R-02, R-03 e Δ-08 (fora dos ACs 4 e 5; o dono não escreveu que bloqueiam). Linhas com observação: AC4-07, AC4-08, AC4-09, AC5-04, AC5-05, AC5-06, T-01, T-02, T-04, T-05, T-07, R-01, Δ-04 e Δ-06. Respostas linha a linha no pacote [`docs/clinical/iter-001-golden-cases-pacote-de-assinatura.md`](../clinical/iter-001-golden-cases-pacote-de-assinatura.md), seção 6, com o texto literal na seção 7; código conferido: `1097db7`. Nome e CRMV gravados com autorização do dono, dada no chat. Registro feito pelo orquestrador, por transcrição das respostas do dono, conforme a "Decisão do `@po` sobre o registro da assinatura (B-03, F-09)".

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
- O SQL de `populate_exam_result_items` segue com faixas sem fonte e espécie canina como padrão (Sprint 2). *Errata de 2026-12-14 (D-11 do plano de conclusão; não muda AC, escopo nem a assinatura):* "espécie canina como padrão" vale só para a versão anterior da função (`supabase/migrations/20260823000300_pdf_lifecycle_and_populate.sql:102` e `:108-111`); na vigente (`supabase/migrations/20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql:910-919`), espécie não resolvida vira `outro` e o status sai `indisponivel` (`:974`). As faixas sem fonte continuam como estão.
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
| 8 | CONCERNS | Assinatura do dono registrada (desfecho B: 17 "confere", 14 com observação, 3 "não confere" fora dos ACs; nenhum "não confere" nos grupos AC4 e AC5); gate local verde; vermelho antes da correção refeito por execução; `graphify update .` executado. Restam R7-1 (baixa) e partes dos ACs 2, 3b e 8 verificadas por leitura de código |

Checks na rodada 7: code review CONCERNS; testes CONCERNS; ACs PASS (ressalva no AC5, lido à luz de D1); regressões CONCERNS (R7-1); performance PASS; segurança PASS; documentação CONCERNS. Restrição "nenhum valor de referência alterado sem decisão": respeitada.

**Estado:** gate CONCERNS. A story fica em `InReview` e só vai a `Done` quando o dono assinar os golden cases dos ACs 4 e 5, como exige a Definição de Pronto. Se o dono preferir aprovar sem assinar, o veredito passa a WAIVED, com a dispensa registrada aqui.

### Rodada 8 (2026-12-14), depois da assinatura do dono

**Revisor:** @qa (Quinn), em agente independente. **Base:** branch do PR de documentação em `04fe9a1`, comparada com `origin/main` em `39552e2` (diff só em `docs/`).

- **Gate local (raiz):** `npm run lint` e `npm run typecheck` sem erros; `npm test`: 2455 testes, 2455 passando, 0 falhando, 0 skipped (o mesmo total do `main`); cobertura total 75,00% de linhas, 72,07% de branches e 64,10% de funções; `src/lib/**` 95,06% / 94,40% / 94,87% e `src/app/api/**` 93,95% / 91,94% / 95,12%, todos acima do piso; "Piso de cobertura: OK."; `npm run check:migrations`: PASS (45 arquivos ativos). Comando da seção 5 do pacote: 9 testes, 9 passando, 0 falhando.
- **Código assinado = código do `main`:** `git diff 1097db7 origin/main` vazio em `aki-grading.ts`, `canonical-observation.ts`, nos três testes da seção 5 do pacote (`aki-delta-golden`, `clinical-reference-single-source`, `guardrails/referencias-clinicas`), em `production-safety.test.ts`, `clinical-homologation-gates.test.ts` e `IRACalculator.tsx`.
- **Teste vermelho antes da correção (checkbox do `@qa`):** conferido por execução, não só pela tabela do Dev Agent Record. Para cada um dos 11 commits de correção do PR #28 (`344bda3`, `6ab1521`, `68def88`, `223206c`, `2dc8f79`, `0d5d868`, `df76a0a`, `8d873c2`, `3060d8e`, `6bc03c5`, `4f69b1e`), os arquivos de teste do commit rodaram contra o código do commit anterior e falharam (4, 2, 1, 3, 3, 9, 6, 3, 1, 2 e 1 testes, nessa ordem) e contra o próprio commit passaram (0 falhas). Os testes entraram no mesmo commit da correção, então o histórico do git sozinho não mostra a ordem; a reexecução mostra que cada teste separa o código antigo do novo. Em AC2 (`manual-entry-input`), AC7 (`pdf-table`) e AC8 (`export-selection`) o vermelho é "módulo inexistente"; o comportamento errado do código antigo nesses três está reproduzido por execução direta no Dev Agent Record. R7-1, QA-6 e QA-8 são dívida, sem correção.
- **Assinatura:** a linha "**Assinatura do dono:**" segue o formato (i) da decisão do `@po` e bate com a transcrição do chat (nome e CRMV conferem); checkbox do dono marcado. As 34 linhas do pacote foram conferidas por script contra a transcrição: 17 "confere", 14 "confere com observação", 3 "não confere" (R-02, R-03, Δ-08), as três no terceiro grupo da regra de parada, sem pedido de bloqueio. Grupo AC4 (16 linhas): 12 "confere" e 4 com observação; grupo AC5 (13 linhas): 4 "confere" e 9 com observação; nenhum "não confere" nos dois. Desfecho B confirmado. WAIVED não se aplica: o dono marcou as 34 linhas.
- **AC4:** atendido. Golden cases de borda assinados; AC4-03 confirmado ("SIM QUALIFICA"). As observações em AC4-07 a AC4-09 e Δ-06 pedem saída e arredondamento novos, em story própria (B-135 do plano), sem "não confere" no critério D2.
- **AC5:** atendido na leitura de D1; "por espécie" aceito pelo dono (D18); QA-9 decidido pelo `@po` (atendido). As observações seguem para B-132 e B-133.
- **AC9:** `graphify update .` executado nesta rodada (`uv tool install "graphifyy[sql]"`, `graphify extract . --code-only`, `graphify cluster-only . --no-label`, `graphify update .`): 20.277 nós, 27.874 arestas, 1.842 comunidades; `graphify-out/` ignorado pelo git. A pendência das rodadas anteriores está fechada.
- **Definição de Pronto:** AC1 a AC9 atendidos (AC5 lido por D1; partes dos ACs 2, 3b e 8 verificadas por leitura de código, dívida da Sprint 4); teste vermelho por defeito conferido; golden cases dos AC4 e AC5 assinados com data e identificação do dono; veredito registrado aqui. Nenhum AC aberto.
- **Documentos do PR** (pacote, esta story, plano e STATUS) conferidos contra a transcrição: nenhum achado alto; achados médios e baixos entregues ao orquestrador com o texto de correção, nenhum deles muda marca, assinatura ou desfecho.

Checks na rodada 8: code review CONCERNS (R7-1; nenhum código mudou desde a rodada 7); testes CONCERNS (2455/2455 e vermelho conferido; partes dos ACs 2, 3b e 8 sem execução de rota); ACs PASS (AC4 e AC5 assinados; AC5 por D1 e D18); regressões CONCERNS (R7-1); performance PASS; segurança PASS (PR só de documentação; nome e CRMV só onde o dono autorizou); documentação CONCERNS (achados médios nos documentos do PR, correções indicadas).

**Estado (rodada 8):** gate CONCERNS, sem bloqueio. A story continua `InReview` e pode ir a `Done` no pós-merge do PR de documentação, com linha no Change Log, nas condições: COND-1, CI do PR verde na cabeça mesclada (`lint`, `typecheck`, `test` com "Piso de cobertura: OK.", sem repetição de teste); COND-2, as correções médias da conferência dos documentos aplicadas no mesmo PR, sem mudar marca, assinatura nem desfecho, e conferidas por diff. Pendências que não bloqueiam: R7-1 (dívida); execução de rota para os ACs 2, 3b e 8 (Sprint 4); as ressalvas do dono, nas linhas B-132 a B-138 do plano; as perguntas ao dono em "Decisões do dono".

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

### 6. Aplicação da regra de parada ao resultado de 2026-12-13

**Fonte:** transcrição literal, feita pelo orquestrador, das respostas do dono no chat de 2026-12-13 (pacote, seções 2, 3.1, 3.3 e 6). **Resultado: desfecho B (Done liberado com ressalvas).** Esta aplicação não assina e não grava a assinatura: o orquestrador grava a linha "**Assinatura do dono:**" e marca o checkbox do dono depois.

- **Verificação anterior à coleta.** `git diff 1097db7 origin/main` nos quatro arquivos da regra (`aki-grading.ts`, `canonical-observation.ts`, `aki-delta-golden.test.ts`, `clinical-reference-single-source.test.ts`) é vazio, com `origin/main` em `39552e2`: feita pelo orquestrador antes da conferência (pacote, seção 7) e refeita pelo `@po` neste registro. A assinatura vale para o código conferido.
- **Desfecho D não casa.** As 34 linhas têm uma marca cada; decisão geral "aprova"; AC5 "por espécie": "aceito". Nas linhas em que a primeira resposta não era uma das marcas ou parecia contradizer a observação, o orquestrador perguntou uma vez e vale a marca final: AC4-07 a AC4-09 ("precisa ajustar" → "confere com observação"); T-01 ("NÃO CONFERE" → "CONFERE COM OBSERVAÇÃO"); T-02, T-05 e T-07 (pedido de explicação → "CONFERE COM OBSERVAÇÃO"); Δ-07 e Δ-08 (sem resposta → "CONFERE" e "NÃO CONFERE").
- **Desfecho C não casa.** Decisão geral "aprova", não "não aprova"; nenhum "não confere" nos grupos AC4 e AC5; AC5 "aceito", não "exijo golden cases por espécie"; os três "não confere" estão no terceiro grupo e o dono não escreveu que bloqueiam.
- **Desfecho B casa**, por três motivos: 14 linhas com observação, 3 "não confere" no terceiro grupo sem pedido de bloqueio e 16 itens da seção 4 escolhidos ("todos eles", D19).

| Marca | Linhas | Total |
|---|---|---|
| confere | AC4-01, AC4-02, AC4-03, AC4-04, AC4-05, AC4-06; AC5-01, AC5-02, AC5-03; T-03, T-06; R-04; Δ-01, Δ-02, Δ-03, Δ-05, Δ-07 | 17 |
| confere com observação | AC4-07, AC4-08, AC4-09; AC5-04, AC5-05, AC5-06; T-01, T-02, T-04, T-05, T-07; R-01; Δ-04, Δ-06 | 14 |
| não confere | R-02, R-03, Δ-08 | 3 |
| **Total** | | **34** |

Por grupo: AC4 (16 linhas) com 12 "confere" e 4 com observação (AC4-07, AC4-08, AC4-09, Δ-06); AC5 (13 linhas) com 4 "confere" (AC5-01, AC5-02, AC5-03, T-06) e 9 com observação; terceiro grupo (5 linhas) com R-04 "confere", Δ-04 com observação e R-02, R-03 e Δ-08 "não confere".

**Por que os 3 "não confere" não bloqueiam.** R-02, R-03 e Δ-08 são regras de segurança do software sem fonte clínica no repositório, fora dos ACs (terceiro grupo do item 3). Nesse grupo, "não confere" só bloqueia se o dono escrever que bloqueia, e ele não escreveu: nas três o texto dele diz o que quer que o sistema passe a fazer (D7, D11 e D12), o que é trabalho novo, não defeito da `ITER-001`. Viram linhas novas do plano.

**AC4-03 confirmado.** A observação da Δ-06 (D16) troca a tolerância de 1e-9 por duas casas com corte para baixo, e a Δ-06 é a linha que faz o AC4-03 qualificar. O orquestrador perguntou uma vez; o dono respondeu "SIM QUALIFICA". O AC4-03 segue "confere" e o grupo AC4 não tem "não confere".

**Observações e "não confere" → linhas novas.** As observações das linhas AC4-07 a AC4-09, AC5-04 a AC5-06, T-01, T-02, T-04, T-05, R-01, Δ-04 e Δ-06 pedem ação; os "não confere" R-02, R-03 e Δ-08 também. A observação da T-07 não pede ação explícita: fica registrada no pacote, vai como contexto na linha da biblioteca e tem a pergunta 3 ao dono ("Decisões do dono"). Cada uma vai para as linhas novas do plano (B-132 em diante) com o texto literal do dono e a decisão correspondente (D5 a D19). Toda linha nova que mudar `aki-grading.ts`, `canonical-observation.ts` ou os testes citados exige nova conferência do dono das seções afetadas do pacote, na story dela, não nesta.

**Efeito na story.** Status continua `InReview`. Segue o item 4 ("O que falta para o Done"): o orquestrador grava a assinatura, o `@qa` refaz o gate (rodada 8) e, com veredito PASS, CONCERNS sem bloqueio ou WAIVED, a story vai a `Done` no pós-merge.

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
| 2026-12-13 | 0.6.2 | Decisões novas do dono na conferência dos golden cases (B-03) registradas como D5 a D19, com o texto literal dele, a relação com D1, D2 e D4 e a ressalva de que não mudam o código desta story (vão para as linhas novas do plano, B-132 em diante). Regra de parada aplicada ao resultado de 2026-12-13 (seção da decisão do `@po`, item 6): desfecho B, 17 "confere", 14 "confere com observação", 3 "não confere" no terceiro grupo (R-02, R-03, Δ-08) sem pedido de bloqueio; AC4-03 confirmado ("SIM QUALIFICA"). Três perguntas ao dono, sem bloqueio (intervalo sem horário, alcance das duas casas decimais, T-07). Assinatura não gravada aqui (cabe ao orquestrador). Status sem mudança: `InReview` | @po (Pax) |
| 2026-12-13 | 0.6.3 | Assinatura do dono registrada na seção "Golden cases" (desfecho B da decisão do `@po` sobre o F-09): decisão "aprova", AC5 "por espécie" "aceito", 17 linhas "confere", 14 "confere com observação" e 3 "não confere" fora dos ACs (R-02, R-03, Δ-08); nome e CRMV gravados com autorização do dono; checkbox do dono marcado; respostas literais no pacote, seções 6 e 7. Status inalterado (`InReview`), aguardando o gate do `@qa` (rodada 8) | orquestrador (transcrição das respostas do dono no chat) |
| 2026-12-14 | 0.6.4 | QA gate CONCERNS na rodada 8, sem bloqueio: assinatura conferida (desfecho B; nenhum "não confere" nos grupos AC4 e AC5; WAIVED não se aplica); `lint`, `typecheck`, `test` (2455/2455, "Piso de cobertura: OK.") e `check:migrations` verdes; seção 5 do pacote 9 de 9; vermelho antes da correção refeito por execução nos 11 commits de correção do PR #28; `graphify update .` executado. Checkboxes do `@qa` marcados. Status sem mudança (`InReview`); `Done` no pós-merge do PR de documentação, com CI verde na cabeça mesclada e as correções médias dos documentos aplicadas | @qa (Quinn) |
| 2026-12-14 | 1.0.0 | PR #158 mesclado (`1ec3377`), só documentação. CI do PR, run `49271149841` (`pull_request`, cabeça `486e2dd`, tentativa 1): 11 jobs success e 1 skipped, nenhuma repetição de teste, "Quality Gates" com 2455 testes e "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `49274457430` (`push`, `1ec3377`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2455 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped; deployment de Production `8533408155` success (11:21 UTC). COND-1 e COND-2 da rodada 8 cumpridas (CI verde na cabeça mesclada; correções M1 a M4 do `@qa` no mesmo PR). Plano atualizado (B-03 concluída; ressalvas do dono nas linhas B-132 a B-138). Status: InReview → Done | orquestrador (`@devops`) |
| 2026-12-14 | 1.0.1 | Errata datada em "Achados fora do escopo" (tarefa D-11 do plano de conclusão, ponto 5): a frase "espécie canina como padrão" vale só para a versão anterior de `populate_exam_result_items`; a vigente (`20260830000000…sql:910-919`) usa `outro` e status `indisponivel`. Sem mudança de AC, escopo, decisões do dono, assinatura ou status | @po (Pax) |
