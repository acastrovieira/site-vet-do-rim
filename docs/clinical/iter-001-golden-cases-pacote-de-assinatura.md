# ITER-001: pacote de assinatura dos golden cases (Δ creatinina e faixas de ureia e creatinina)

Status: ASSINADO PELO DONO em 2026-12-13, decisão "aprova" (17 linhas "confere", 14 "confere com observação", 3 "não confere" fora dos critérios de aceitação: R-02, R-03 e Δ-08). As respostas estão nas tabelas das seções 2, 3.1 e 3.3, no bloco da seção 6 e, literais, na seção 7. O texto das seções 1 a 5 é o de 2026-12-12, sem alteração além da última coluna das tabelas; as referências `arquivo:linha` das seções 1 a 6 valem para `1097db7`.

- **Story:** [`ITER-001`](../stories/ITER-001.integridade-dado-clinico.md), AC4 e AC5; Definição de Pronto: "Golden cases dos AC4 e AC5 assinados" (`docs/stories/ITER-001.integridade-dado-clinico.md:87`). Item **B-03** de `docs/plano-conclusao-2026-12.md:63`.
- **Preparado por:** `@analyst`, em 2026-12-12, sobre o `main` em `1097db7`. Este documento não tem autoridade do dono: só organiza o que o código faz hoje para o dono conferir.
- **Método:** cada número abaixo foi lido no código, num teste ou num documento do repositório (indicado com `arquivo:linha`) e, nos casos, também obtido por execução do código. Nenhum valor clínico foi trazido de fora do repositório. Onde não há fonte no repositório, a célula diz "sem fonte no repositório". Este documento não avalia se um valor está clinicamente certo.
- **Gate do `@qa`:** não há arquivo da ITER-001 em `docs/qa/gates/`; o gate está na própria story, veredito CONCERNS na rodada 7, com a story parada em `InReview` principalmente pela falta desta assinatura (`docs/stories/ITER-001.integridade-dado-clinico.md:357`). Também estão abertos na story os itens de conferência do `@qa` (`:120-122`), o `graphify update .` (`:226`) e a leitura do QA-9 pelo `@po` (`:270`).

## 1. O que está sendo assinado e por quê

Em 2026-12-01 o dono decidiu duas regras clínicas da ITER-001: **D1**, nenhuma faixa fixa de ureia ou creatinina, valendo só a faixa impressa no próprio laudo (`docs/stories/ITER-001.integridade-dado-clinico.md:65`); e **D2**, aumento de creatinina **≥ 0,3 mg/dL em até 48 h** qualifica IRA (`:66`). O código e os testes foram alinhados a essas respostas. O que falta é o dono conferir, caso a caso, que a saída que o sistema produz hoje é a que ele espera, e assinar. Sem essa assinatura a story não vai a `Done` (`:87`, `:357`). Se o dono preferir aprovar sem conferir, o veredito do gate passa a WAIVED, com a dispensa registrada (`:357`).

Na seção 2, cada linha é um caso. Na seção 3 estão as faixas e regras por trás deles. A seção 4 lista o que não bate ou não tem fonte. Basta marcar a última coluna das seções 2, 3.1 e 3.3 e preencher a seção 6.

## 2. Golden cases

### 2.1 AC4: Δ creatinina na IRA (regra D2)

Todos os casos usam débito urinário "não avaliado" e nenhuma outra evidência clínica de IRA, para que **só o Δ** decida (`web/tests/unit/aki-delta-golden.test.ts:11-17`). "Qualifica" significa que o sistema devolve um grau de IRA; "não qualifica" significa que não devolve grau. O cálculo **não recebe espécie** (`web/src/lib/aki-grading.ts:10-16`): nenhum caso foi rodado separadamente para cão e para gato.

Na coluna do dono, "confere" significa: **o sistema qualifica ou não qualifica como esperado**. Não vale para o grau mostrado na saída (os cortes de grau estão na seção 3.4, fora desta assinatura).

Fonte clínica de todos os casos AC4: decisão D2 do dono (`docs/stories/ITER-001.integridade-dado-clinico.md:66`; `docs/STATUS.md:156`); citação "IRIS AKI Grading Guidelines 2026 (iris-kidney.com)" num comentário do código (`web/src/components/ferramentas/IRACalculator.tsx:29`), **sem transcrição do documento da IRIS no repositório**; registro da consulta feita para D2 em `docs/clinical/fontes-faixas-referencia-2026-12.md:98-102` (resumos de busca na web, não o documento original).

| ID | Espécie | Entrada: creatinina anterior → atual (mg/dL); intervalo | Δ | Saída do código hoje | Teste | Dono: confere / não confere / observação |
|---|---|---|---|---|---|---|
| AC4-01 | não se aplica: a função não recebe espécie (espécie não foi variável testada) | 1,00 → 1,29; 48 h | 0,29 | não qualifica (sem grau) | `web/tests/unit/aki-delta-golden.test.ts:20` | (x) confere ( ) não confere. Obs.: |
| AC4-02 | não se aplica: a função não recebe espécie (espécie não foi variável testada) | 1,00 → 1,30; 48 h | 0,30 | qualifica: grau I, Δ 0,30 | `web/tests/unit/aki-delta-golden.test.ts:21` | (x) confere ( ) não confere. Obs.: |
| AC4-03 | não se aplica: a função não recebe espécie (espécie não foi variável testada) | 0,90 → 1,20; 48 h | 0,30 | qualifica: grau I, Δ 0,30 | `web/tests/unit/aki-delta-golden.test.ts:22` | (x) confere ( ) não confere. Obs.: |
| AC4-04 | não se aplica: a função não recebe espécie (espécie não foi variável testada) | 0,70 → 1,00; 48 h | 0,30 | qualifica: grau I, Δ 0,30 | `web/tests/unit/aki-delta-golden.test.ts:23` | (x) confere ( ) não confere. Obs.: |
| AC4-05 | não se aplica: a função não recebe espécie (espécie não foi variável testada) | 1,00 → 1,31; 48 h | 0,31 | qualifica: grau I, Δ 0,31 | `web/tests/unit/aki-delta-golden.test.ts:24` | (x) confere ( ) não confere. Obs.: |
| AC4-06 | não se aplica: a função não recebe espécie (espécie não foi variável testada) | 1,00 → 1,30; 24 h | 0,30 | qualifica: grau I, Δ 0,30 | `web/tests/unit/aki-delta-golden.test.ts:25` | (x) confere ( ) não confere. Obs.: |
| AC4-07 | não se aplica: a função não recebe espécie (espécie não foi variável testada) | 1,00 → 1,30; 49 h | 0,30 | não qualifica (fora da janela de 48 h) | `web/tests/unit/aki-delta-golden.test.ts:26` | (x) confere ( ) não confere. Obs.: confere com observação. "confere com observação eu quero que a resposta seja não avaliavel (fora da janela de 48 horas)." Resultado escrito pelo dono para este caso: "Não avaliável por este par: intervalo > 48 h". Ver seção 7.1. |
| AC4-08 | não se aplica: a função não recebe espécie (espécie não foi variável testada) | 1,00 → 1,50; 72 h | 0,50 | não qualifica (fora da janela de 48 h) | `web/tests/unit/aki-delta-golden.test.ts:27` | (x) confere ( ) não confere. Obs.: confere com observação. "confere com observação eu quero que a resposta seja não avaliavel (fora da janela de 48 horas)." Resultado escrito pelo dono para este caso: "Não avaliável por este par: intervalo > 48 h". Ver seção 7.1. |
| AC4-09 | não se aplica: a função não recebe espécie (espécie não foi variável testada) | 1,30 → 1,00; 24 h | −0,30 | não qualifica (queda) | `web/tests/unit/aki-delta-golden.test.ts:28` | (x) confere ( ) não confere. Obs.: confere com observação. "ja o 09 está fora dos criterios porque a creatinina reduziu sugere avaliar o motivo da melhora e pensar em azotemia pre renal." Resultado escrito pelo dono para este caso: "Não atende ao critério: houve queda". Ver seção 7.1. |

Notas sobre a saída:

- O teste confere o grau (I) e o Δ devolvido nos casos que qualificam, e a ausência de grau nos demais (`web/tests/unit/aki-delta-golden.test.ts:31-40`).
- O grau I aparece em todos os casos que qualificam porque a creatinina atual de todos eles é menor que 1,6 mg/dL (corte do grau I em `web/src/lib/aki-grading.ts:71`). Os cortes de grau não fazem parte das decisões D1 e D2; estão na seção 3.4 só para a saída ser legível.
- Por aritmética de ponto flutuante, 1,20 − 0,90 dá 0,29999999999999993 no computador; uma tolerância de 1e-9 faz esse caso qualificar como 0,30 (`web/src/lib/aki-grading.ts:31-36`; decisão de implementação registrada em `docs/stories/ITER-001.integridade-dado-clinico.md:213`).
- Os casos AC4-01, AC4-02 e AC4-05 também estão em `web/tests/unit/production-safety.test.ts:135-159`.

### 2.2 AC5: ureia e creatinina classificadas só pela faixa do laudo (regras D1 e D4)

A função que classifica (`assessLaboratoryReference`, `web/src/lib/lab/canonical-observation.ts:116-159`) **não recebe espécie nem nome do analito**: recebe valor, unidade, faixa e de onde a faixa veio. Por isso "ureia" e "creatinina" abaixo são os rótulos da story (`docs/stories/ITER-001.integridade-dado-clinico.md:177-183`), e o resultado é o mesmo para cão e gato por construção: a espécie não foi variável testada. O AC5 pede golden cases "por espécie" (`docs/stories/ITER-001.integridade-dado-clinico.md:78`); a seção 6 pede ao dono que escolha se aceita esta leitura.

Fonte clínica de todos os casos AC5: decisão D1 do dono (`docs/stories/ITER-001.integridade-dado-clinico.md:65`; `docs/STATUS.md:155`); decisão D4, que mantém a tela classificando só pela faixa do laudo enquanto não houver faixa aprovada (`docs/stories/ITER-001.integridade-dado-clinico.md:68`); advertência da obra de Knoll, transcrita no repositório, de usar o intervalo do laboratório que analisou a amostra (`docs/clinical/referencias-laboratoriais-extracao-2026-08-30.md:54-57`). Nenhuma faixa numérica por espécie é fonte destes casos.

| ID | Espécie | Entrada | Saída do código hoje | Teste | Dono: confere / não confere / observação |
|---|---|---|---|---|---|
| AC5-01 | não se aplica: a função não recebe espécie (espécie não foi variável testada) | creatinina 2,1 mg/dL; laudo imprime 0,5–1,8 mg/dL | acima da faixa do laudo | `web/tests/unit/clinical-reference-single-source.test.ts:56` | (x) confere ( ) não confere. Obs.: |
| AC5-02 | não se aplica: a função não recebe espécie (espécie não foi variável testada) | ureia 85 mg/dL; laudo imprime 21–60 mg/dL | acima da faixa do laudo | `web/tests/unit/clinical-reference-single-source.test.ts:57` | (x) confere ( ) não confere. Obs.: |
| AC5-03 | não se aplica: a função não recebe espécie (espécie não foi variável testada) | creatinina 1,2 mg/dL; laudo imprime 0,5–1,8 mg/dL | dentro da faixa do laudo | `web/tests/unit/clinical-reference-single-source.test.ts:58` | (x) confere ( ) não confere. Obs.: |
| AC5-04 | não se aplica: a função não recebe espécie (espécie não foi variável testada) | creatinina 2,1 mg/dL; laudo sem faixa impressa | sem classificação | `web/tests/unit/clinical-reference-single-source.test.ts:59` | (x) confere ( ) não confere. Obs.: confere com observação. "04, 05 e 06 conferem mas com observação, qdo o laudo não tiver valor de referencia usar os valores de referencia da literatura e mostrar a fonte na observação valores de referencia da literatura , o laboratorio não fornecer valores de referencia." Ver seção 7.2. |
| AC5-05 | não se aplica: a função não recebe espécie (espécie não foi variável testada) | ureia 85 mg/dL; laudo sem faixa impressa | sem classificação | `web/tests/unit/clinical-reference-single-source.test.ts:60` | (x) confere ( ) não confere. Obs.: confere com observação. "04, 05 e 06 conferem mas com observação, qdo o laudo não tiver valor de referencia usar os valores de referencia da literatura e mostrar a fonte na observação valores de referencia da literatura , o laboratorio não fornecer valores de referencia." Ver seção 7.2. |
| AC5-06 | não se aplica: a função não recebe espécie (espécie não foi variável testada) | ureia 85 mg/dL; faixa 21–60 mg/dL vinda de catálogo do sistema, não do laudo | sem classificação (motivo: faixa não veio do laudo) | `web/tests/unit/clinical-reference-single-source.test.ts:62-73` | (x) confere ( ) não confere. Obs.: confere com observação. "04, 05 e 06 conferem mas com observação, qdo o laudo não tiver valor de referencia usar os valores de referencia da literatura e mostrar a fonte na observação valores de referencia da literatura , o laboratorio não fornecer valores de referencia." Ver seção 7.2. |

Notas:

- As faixas 0,5–1,8 e 21–60 mg/dL são **dados de teste que simulam o que um laudo imprimiria**. Não são faixas de referência aprovadas. São os mesmos números do catálogo antigo removido por falta de fonte (ver seção 4, item 1).
- O AC5-03 não está na tabela da story (`docs/stories/ITER-001.integridade-dado-clinico.md:177-183`); o teste o tem a mais. A linha "Qualquer valor, qualquer espécie: nenhuma faixa por espécie vinda do código é aplicada" da story corresponde ao AC5-06 e às travas da seção 2.3.

### 2.3 Travas que sustentam a regra D1 (não são casos clínicos)

Estes testes não têm entrada clínica; garantem que nenhuma faixa fixa volte ao código sem nova decisão. Entram na contagem do comando da seção 5.

| ID | O que o teste garante | Teste | Dono: confere / não confere / observação |
|---|---|---|---|
| T-01 | O catálogo antigo não exporta mais `CANINE_REF`, `FELINE_REF` nem `getRefForSpecies` | `web/tests/unit/clinical-reference-single-source.test.ts:17-21` | (x) confere ( ) não confere. Obs.: confere com observação. "T 01 CONFERE COM OBSERVAÇÃO: VAMOS UTILIZAR A FONTE QUE TE FORNECI AGORA A POUCO" (a primeira resposta foi "NÃO CONFERE"; o dono mudou a marca depois da explicação). Ver seção 7.3. |
| T-02 | Rótulo e categoria de cada exame continuam existindo (só os números saíram) | `web/tests/unit/clinical-reference-single-source.test.ts:23-34` | (x) confere ( ) não confere. Obs.: confere com observação. "T 02 CONFERE COM OBSERVAÇÃO : A BIBLIOTECA DEVE UTILIZAR A REFERENCIA DA FONTE QUE FORNECI AGORA A POUCO QUER O ARQUIVO PARA VC SALVAR AI?" Ver seção 7.3. |
| T-03 | O texto da calculadora de IRA diz "≥ 0,3 mg/dL" nas 3 menções e nunca "> 0,3 mg/dL" | `web/tests/unit/guardrails/referencias-clinicas.test.ts:19-30` | (x) confere ( ) não confere. Obs.: |
| T-04 | Nenhum arquivo do laboratório declara faixa `min: N, max: N` fora da biblioteca versionada | `web/tests/unit/guardrails/referencias-clinicas.test.ts:283-290` | (x) confere ( ) não confere. Obs.: confere com observação. "4 CONFERE COM OBSERVAÇÃO (QUANDO OS VALORES DE REFERENCIA DO LABORATORIO FOREM DIFERENTES DA LITERATURA DEVEMOS COLOCAR UMA OBSERVAÇÃO PARA MOSTRAR QUE ESTA SENDO UTILIZADO O VALOR DE REFERENCIA FORNECIDO PELO LABORATORIO E QUE DIFERE DA FONTE QUE UTILIZAMOS" Ver seção 7.3. |
| T-05 | A biblioteca de faixas segue em rascunho (`draft-awaiting-clinical-approval`) e nenhum código a usa | `web/tests/unit/guardrails/referencias-clinicas.test.ts:292-299` | (x) confere ( ) não confere. Obs.: confere com observação. "T 05 CONFERE COM OBSERVAÇÃO, ASSIM QUE VC APRESENTAR O RESULTADO DA BIBLIOTECA BASEADA NAS REFERENCIAS E FONTES QUE TE PASSEI EU CONFIRO E CONFIRMO PARA DESBLOQUEAR ELA." Ver seção 7.3. |
| T-06 | O app nunca lê `exam_result_items` (tabela onde a função SQL antiga gravava um status calculado com faixas próprias; desde a ITER-002 nada chama essa função, ver seção 3.2) | `web/tests/unit/guardrails/referencias-clinicas.test.ts:301-312` | (x) confere ( ) não confere. Obs.: "6 CONFERE, QUERO GRAVAR APENAS OS NUMEROS NO HISTORICO NÃO INTERPRETAÇÕES" (registrada como "confere", a marca que o dono escreveu; o que muda no histórico está na B-137 do plano). Ver seção 7.3. |
| T-07 | O arquivo do catálogo antigo não contém mais `min:` nem `max:` numéricos | `web/tests/unit/guardrails/referencias-clinicas.test.ts:469-476` | (x) confere ( ) não confere. Obs.: confere com observação. "T 07 CONFERE COM OBSERVAÇÃO OS VALORES DE REFERENCIA SÃO EXPRESSOS EM UM FAIXA DE NORMALIDADE NÃO SE TRATA DE MIN OU MAX E SIM DE FAIXA DE DISTRUIBIÇÃO NORMAL" Ver seção 7.3. |

## 3. Faixas de referência e regras

### 3.1 Faixa que classifica resultado hoje

No `/lab` e na exportação do laboratório, só uma: **a faixa impressa no próprio laudo** (`web/src/lib/lab/canonical-observation.ts:129-131`; a exportação usa o status dessa classificação em `web/src/app/api/lab/export/route.ts:167-176`). Regras do código:

| ID | Regra | Código | Fonte no repositório | Dono: confere / não confere / observação |
|---|---|---|---|---|
| R-01 | Faixa que não veio do laudo não classifica | `web/src/lib/lab/canonical-observation.ts:129-131` | D1 e D4 (`docs/stories/ITER-001.integridade-dado-clinico.md:65`, `:68`) | (x) confere ( ) não confere. Obs.: confere com observação. "01 CONFERE COM OBSERVAÇÃO NESSE CASO USAR A FAIXA DA LITERATURA DA BIBLIOTECA" Ver seção 7.4. |
| R-02 | Faixa sem texto impresso, sem um dos limites, ou com mínimo maior que o máximo não classifica | `web/src/lib/lab/canonical-observation.ts:132-144` | sem fonte clínica no repositório (regra de segurança do software) | ( ) confere (x) não confere. Obs.: "02 NÃO CONFERE NESSES CASOS VAMOS UTILIZAR A FONTE DA NOSSA BIBLIOTECA E COLOCAR A REFERENCIA" Ver seção 7.4. |
| R-03 | Unidade do resultado diferente da unidade da faixa: não classifica (não converte) | `web/src/lib/lab/canonical-observation.ts:145-151` | sem fonte clínica no repositório (regra de segurança do software) | ( ) confere (x) não confere. Obs.: "R 03 NÃO CONFERE EU ACHO MELHOR A GENTE CONVERTER PARA MG /DL E UTILIZAR ESSA UNIDADE COMO PADRÃO SENDO NECESSARIA A CONVERSÃO DE µmol/L em mg/dL ANTES DE COLOCAR NA TABELA E FAZER AS ANALISES, ASSIM PADRONIZAMOS AS UNIDADES E FACILITA A INTERPRETAÇÃO E MINIZA O RISCO DE ERROS, QUERO FAZER O MESMO PARA CONVERTER O NITROGENIO UREICO (BUN) EM UREIA PARA EVITAR O RISCO DE COMPARAR UM COM OUTRO SEM CRITERIO VAMOS PADRONIZAR A REFERENCIA PARA UREIA E CONVERTER OS RESULTADO APRESENTADO EM BUN" Ver seção 7.4. |
| R-04 | Abaixo se valor < mínimo; acima se valor > máximo; valor igual a um limite conta como dentro | `web/src/lib/lab/canonical-observation.ts:152-158` | sem fonte no repositório para a inclusão dos limites | (x) confere ( ) não confere. Obs.: |

Nota: a planilha laboratorial gratuita (`/ferramentas/planilha-laboratorial`) não usa estas regras. Ela compara o valor com a faixa que o próprio usuário digitou, com limites inclusivos e sem conferir unidade (`web/src/lib/lab-free/reference-status.ts:74-84`; `docs/clinical/homologacao-clinica-checklist-2026-11-19.md:15`). Não faz parte dos golden cases da ITER-001.

### 3.2 Faixas numéricas de ureia e creatinina que existem no repositório e **não** classificam nada na tela

Listadas só para o dono ver tudo o que está escrito; nenhuma delas é aplicada a paciente na tela hoje. **Esta tabela não tem coluna de conferência e não entra na assinatura:** nenhuma faixa daqui é aprovada pelo pacote.

| Analito | Espécie | Unidade | Mín. | Máx. | Onde está | Fonte no repositório | Quem usa hoje |
|---|---|---|---|---|---|---|---|
| Ureia | cão | mg/dL | 8 | 30 | `web/src/lib/lab/clinical-references/reference-library.json:693-694` | Knoll (Tufts), p. 1211-1212 do PDF, linha "Ureia (BUN)" (`docs/clinical/referencias-laboratoriais-extracao-2026-08-30.md:111`); status rascunho (`reference-library.json:4`) | ninguém (trava T-05) |
| Ureia | gato | mg/dL | 15 | 32 | `web/src/lib/lab/clinical-references/reference-library.json:697-698` | idem (`docs/clinical/referencias-laboratoriais-extracao-2026-08-30.md:111`) | ninguém (trava T-05) |
| Creatinina | cão | mg/dL | 0,6 | 2 | `web/src/lib/lab/clinical-references/reference-library.json:205-206` | Knoll (Tufts), p. 1211-1212 do PDF (`docs/clinical/referencias-laboratoriais-extracao-2026-08-30.md:97`); status rascunho | ninguém (trava T-05) |
| Creatinina | gato | mg/dL | 0,9 | 2,1 | `web/src/lib/lab/clinical-references/reference-library.json:209-210` | idem (`docs/clinical/referencias-laboratoriais-extracao-2026-08-30.md:97`) | ninguém (trava T-05) |
| Ureia | cão | mg/dL | 15 | 40 | `supabase/migrations/20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql:943` | sem fonte no repositório | ninguém chama a função desde a ITER-002 (ADR-005); linhas gravadas antes continuam no banco, com `status_ref`, que o app não lê (trava T-06) |
| Ureia | gato | mg/dL | 20 | 50 | `supabase/migrations/20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql:943` | sem fonte no repositório | idem |
| Creatinina | cão | mg/dL | 0,5 | 1,5 | `supabase/migrations/20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql:944` | sem fonte no repositório | idem |
| Creatinina | gato | mg/dL | 0,8 | 2,4 | `supabase/migrations/20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql:944` | sem fonte no repositório | idem |
| Ureia | sem espécie (dado de teste) | mg/dL | 21 | 60 | `web/tests/unit/clinical-reference-single-source.test.ts:57`, `:66-67` | sem fonte no repositório (simula faixa impressa no laudo) | só os testes AC5-02 e AC5-06 |
| Creatinina | sem espécie (dado de teste) | mg/dL | 0,5 | 1,8 | `web/tests/unit/clinical-reference-single-source.test.ts:56`, `:58` | sem fonte no repositório (simula faixa impressa no laudo) | só os testes AC5-01 e AC5-03 |

O catálogo TypeScript antigo (ureia 21–60 cão e 42–64 gato; creatinina 0,5–1,8 cão e 0,8–1,8 gato, sem fonte) **foi removido do código** pela ITER-001 e só aparece no histórico (`docs/stories/ITER-001.integridade-dado-clinico.md:40`; `docs/clinical/fontes-faixas-referencia-2026-12.md:69-72`). As faixas do SQL estão na função `private.populate_exam_result_items`, que ainda existe no banco, assim como um invólucro público restrito ao service role (`supabase/migrations/20260823234842_sprint0_security_forward_hardening.sql:380-397`). Desde a ITER-002 nada a chama: a decisão D4 do ADR-005 tirou as chamadas (`docs/architecture/ADR-005-exam-result-items-destino.md:25-29`); a Edge Function registra isso em `supabase/functions/parse-laudo/index.ts:904-905`; as RPCs da ITER-002 não escrevem na tabela (`supabase/migrations/20261201120300_iter002_review_and_transactional_results.sql:13`); e não há chamada em `web/src`. A tabela, a função e os dados gravados antes ficam como estão (`docs/architecture/ADR-005-exam-result-items-destino.md:29`). A story previa alinhar ou remover o SQL na Sprint 2 (`docs/stories/ITER-001.integridade-dado-clinico.md:65`, `:93`).

### 3.3 Regras do Δ creatinina (D2)

| ID | Regra | Valor no código | Código | Fonte no repositório | Dono: confere / não confere / observação |
|---|---|---|---|---|---|
| Δ-01 | Aumento mínimo que qualifica | 0,3 mg/dL | `web/src/lib/aki-grading.ts:29` | D2 (`docs/stories/ITER-001.integridade-dado-clinico.md:66`); citação IRIS AKI 2026 sem transcrição (`web/src/components/ferramentas/IRACalculator.tsx:29`) | (x) confere ( ) não confere. Obs.: |
| Δ-02 | Comparação | "maior ou igual" (≥) | `web/src/lib/aki-grading.ts:60` | D2 (`docs/stories/ITER-001.integridade-dado-clinico.md:66`) | (x) confere ( ) não confere. Obs.: |
| Δ-03 | Janela | até 48 h, inclusive 48 h | `web/src/lib/aki-grading.ts:30`, `:59` | D2 (`docs/stories/ITER-001.integridade-dado-clinico.md:66`) | (x) confere ( ) não confere. Obs.: |
| Δ-04 | Intervalo de 0 h ou negativo não qualifica | intervalo > 0 | `web/src/lib/aki-grading.ts:58` | sem fonte no repositório (regra de segurança do software) | (x) confere ( ) não confere. Obs.: confere com observação. "04 CONFERE COM OBSERVÇÃO O SISTEMA DEVE OBRIGAR A INSERÇÃO DO TEMPO DE INTERVALO E O 0 NÃO PODE SER ACEITO COMO INTERVALO VALIDO NESSA SITUAÇÃO" Ver seção 7.5. |
| Δ-05 | Queda de creatinina não qualifica | Δ negativo nunca atinge 0,3 | `web/src/lib/aki-grading.ts:60` | D2 fala em "aumento" (`docs/stories/ITER-001.integridade-dado-clinico.md:66`) | (x) confere ( ) não confere. Obs.: |
| Δ-06 | Tolerância de arredondamento do computador | 1e-9 mg/dL | `web/src/lib/aki-grading.ts:36` | decisão de implementação (`docs/stories/ITER-001.integridade-dado-clinico.md:213`), sem fonte clínica | (x) confere ( ) não confere. Obs.: confere com observação. "06 CONFERE COM OBSERVAÇÃO OS VALORES DEVEM SER COM DUAS CASAS DECIMAIS E O CRITERIO É ARRENDONDAR A PARTIR DA TERCEIRA CASA DECIMAL SEMPRE PARA BAIXO"; perguntado se vale para os valores digitados, para a diferença ou para os dois: "06 PARA OS DOIS"; perguntado se o AC4-03 continua qualificando: "SIM QUALIFICA". Ver seção 7.5. |
| Δ-07 | Texto mostrado ao usuário na calculadora | "aumento ≥ 0,3 mg/dL em 48h"; "(≥ 0,3 mg/dL / 48h)"; "critério de Δ ≥ 0,3 mg/dL / 48h" | `web/src/components/ferramentas/IRACalculator.tsx:37`, `:141`, `:329` | D2 (`docs/stories/ITER-001.integridade-dado-clinico.md:66`) | (x) confere ( ) não confere. Obs.: |
| Δ-08 | Unidade | o número é interpretado como mg/dL pelo nome do campo; não há verificação nem conversão de unidade (um valor digitado em µmol/L seria lido como mg/dL) | `web/src/lib/aki-grading.ts:11-12` | sem fonte no repositório para outra unidade; a equivalência em µmol/L citada em `docs/clinical/fontes-faixas-referencia-2026-12.md:102` não está no código | ( ) confere (x) não confere. Obs.: "08 NÃO CONFERE OS VALORES DIGITADOS EM µmol/L DEVEM SER CONVERTIDOS PARA MG/DL SEMPRE" Ver seção 7.5. |

### 3.4 Cortes de grau da IRA (contexto; fora das decisões D1 e D2)

Aparecem na saída dos casos AC4 ("grau I"). A auditoria de 2026-12-01 os lista como pendentes de decisão do veterinário (`docs/relatorios/auditoria-geral-2026-12-01.md:91`) e a story os deixa fora de escopo (`docs/stories/ITER-001.integridade-dado-clinico.md:94`). Não precisam de assinatura neste pacote.

| Grau | Creatinina (mg/dL) no código | Código | Texto da calculadora | Fonte no repositório |
|---|---|---|---|---|
| I | < 1,6 | `web/src/lib/aki-grading.ts:71` | `web/src/components/ferramentas/IRACalculator.tsx:36-37` | sem fonte no repositório (só a citação IRIS AKI 2026, `IRACalculator.tsx:29`) |
| II | 1,7 a 2,5 | `web/src/lib/aki-grading.ts:72` | `web/src/components/ferramentas/IRACalculator.tsx:43-45` | idem |
| III | 2,6 a 5,0 | `web/src/lib/aki-grading.ts:73` | `web/src/components/ferramentas/IRACalculator.tsx:51-53` | idem |
| IV | 5,1 a 10,0 | `web/src/lib/aki-grading.ts:74` | `web/src/components/ferramentas/IRACalculator.tsx:59-61` | idem |
| V | > 10,0 | `web/src/lib/aki-grading.ts:75` | `web/src/components/ferramentas/IRACalculator.tsx:67-68` | idem |
| sem grau | de 1,6 a menos de 1,7; entre 2,5 e 2,6; entre 5,0 e 5,1 | `web/src/lib/aki-grading.ts:76` | não aparece no texto | lacuna intencional registrada em `docs/clinical/homologacao-clinica-checklist-2026-11-19.md:14` |

## 4. Divergências e lacunas

Listadas, não resolvidas.

**Divergências (valor ou afirmação diferente entre lugares)**

1. **Dados de teste iguais ao catálogo removido.** As faixas "impressas" usadas nos casos AC5 (creatinina 0,5–1,8; ureia 21–60 mg/dL) são os números do catálogo TypeScript removido por falta de fonte (`docs/stories/ITER-001.integridade-dado-clinico.md:40`; `web/tests/unit/clinical-reference-single-source.test.ts:56-57`). Não afetam paciente; podem ser lidas por engano como faixas aprovadas.
2. **Faixas de ureia e creatinina seguem divergentes entre biblioteca e SQL** (seção 3.2): ureia de cão 8–30 na biblioteca contra 15–40 no SQL; creatinina de gato 0,9–2,1 contra 0,8–2,4; e assim por diante. Nenhuma das duas classifica na tela. A função SQL ainda existe, mas desde a ITER-002 (ADR-005) nada a chama; as linhas gravadas antes continuam com `status_ref`, que o app não lê (T-06). Detalhes e citações no fim da seção 3.2.
3. **Ureia × nitrogênio ureico (BUN).** A biblioteca guarda sob a chave `ureia` a linha que a extração registra como "Ureia (BUN)" (`docs/clinical/referencias-laboratoriais-extracao-2026-08-30.md:111`; `web/src/lib/lab/clinical-references/reference-library.json:687-701`), e o leitor de laudos trata `bun` e `nitrogenio ureico` como sinônimos de `ureia` (`web/src/lib/lab/local-extraction/parameter-catalog.ts:41`). Ponto já aberto na story (`docs/stories/ITER-001.integridade-dado-clinico.md:45`, `:98`); sem decisão.
4. **Espécie não resolvida no SQL: documento × código.** `docs/clinical/fontes-faixas-referencia-2026-12.md:96` e `docs/stories/ITER-001.integridade-dado-clinico.md:276` dizem que o SQL usa espécie canina como padrão quando a espécie não é resolvida. A definição vigente da função (`supabase/migrations/20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql:910-919`, a última migration que redefine `populate_exam_result_items`) classifica a espécie como `outro`, e o status sai `indisponivel` (`:974`). As duas afirmações não batem com o código atual (valiam para a versão anterior da função, `supabase/migrations/20260823000300_pdf_lifecycle_and_populate.sql`).
5. **Linha citada desatualizada.** `docs/clinical/fontes-faixas-referencia-2026-12.md:101` aponta a citação da IRIS em `IRACalculator.tsx:25`; hoje ela está em `web/src/components/ferramentas/IRACalculator.tsx:29`.
6. **Texto de demonstração com faixa fora da trava.** `web/src/components/marketing/ProductDemo.tsx:241` mostra "Creatinina: 2.8 mg/dL ↑ (referência: 0.5–1.4)", faixa sem fonte no repositório e fora do alcance da trava T-04. Registrado como QA-8, aguardando decisão do dono (`docs/stories/ITER-001.integridade-dado-clinico.md:269`).

**Valores sem fonte no repositório**

7. Critério do Δ (0,3 mg/dL; 48 h): a única fonte no repositório é a decisão D2 do dono; a IRIS AKI 2026 é só citada (`IRACalculator.tsx:29`) e a consulta registrada foi a resumos de busca, não ao documento (`docs/clinical/fontes-faixas-referencia-2026-12.md:102`).
8. Faixas do SQL (seção 3.2): sem fonte no repositório.
9. Cortes de grau da IRA (seção 3.4): sem transcrição da fonte no repositório.
10. Limites inclusivos na classificação (R-04) e tolerância 1e-9 (Δ-06): sem fonte clínica; são decisões de implementação.

**Lacunas de teste (comportamento observado por execução, sem golden case)**

Os itens 11 a 14 foram medidos em 2026-12-12 no commit `1097db7`, chamando diretamente as funções do código com as entradas abaixo. **Não há teste no repositório para nenhuma destas sondas.** Nos itens 11 a 13 a chamada é `gradeAKI` (`web/src/lib/aki-grading.ts:42`) com débito urinário "não avaliado" e sem outra evidência clínica, como no golden do AC4. No item 14 a chamada é `assessLaboratoryReference` (`web/src/lib/lab/canonical-observation.ts:116`) com unidade mg/dL no valor e na faixa e faixa vinda do laudo, como no golden do AC5.

11. **Δ que qualifica com creatinina atual na faixa sem grau.** Entrada: 1,35 → 1,65 mg/dL em 48 h (Δ 0,30). Saída: "sem grau" (resultado nulo), ou seja, o Δ qualificante não aparece como IRA. Nenhum golden case cobre Δ qualificante com creatinina atual ≥ 1,6; o teste das lacunas (`web/tests/unit/clinical-homologation-gates.test.ts:108-119`) só usa "evidência clínica", sem Δ.
12. **Δ qualificante com grau acima de I.** Entrada: 1,60 → 1,90 mg/dL em 48 h. Saída: grau II, Δ 0,30. Sem golden case.
13. **Horas fracionadas junto ao limite.** Entradas: 1,00 → 1,30 mg/dL em 48,5 h e em 47,9 h. Saídas: 48,5 h não qualifica; 47,9 h qualifica (grau I, Δ 0,30); sem golden case (o golden usa 48 e 49 h). O intervalo de 0 h é testado fora do golden (`web/tests/unit/clinical-homologation-gates.test.ts:154-163`).
14. **Valor igual ao limite da faixa do laudo.** Entrada: 1,8 mg/dL com faixa impressa 0,5–1,8 mg/dL. Saída: "dentro". Sem golden case. Também não há golden case de valor abaixo da faixa (entrada 0,4 mg/dL com 0,5–1,8 mg/dL; saída "abaixo").
15. **Espécie.** Não há caso por espécie no AC5 nem no AC4: as duas funções não recebem espécie (seções 2.1 e 2.2). O AC5 pede golden cases "por espécie" (`docs/stories/ITER-001.integridade-dado-clinico.md:78`) e a tabela da story diz "(cão ou gato)" (`:179`). A escolha fica com o dono na seção 6.
16. **Motivo do "sem classificação".** Nos casos AC5-04 e AC5-05 o código devolve o motivo "faixa não veio do laudo" (porque a origem é "não informada"), não "faixa ausente"; o teste confere só o status, não o motivo.

## 5. Como conferir

Da raiz do repositório, depois de `npm ci` em `web/` (os testes T-03 a T-07 precisam do pacote `typescript`):

```bash
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test --test-reporter=spec --test-name-pattern="ITER-001" web/tests/unit/aki-delta-golden.test.ts web/tests/unit/clinical-reference-single-source.test.ts web/tests/unit/guardrails/referencias-clinicas.test.ts
```

Total esperado: **9 testes, 9 passando, 0 falhando**. Os 9 casos do AC4 estão dentro de um único teste e os 6 do AC5 dentro de outro; os outros 7 são as travas T-01 a T-07. Saída registrada em 2026-12-12 sobre `1097db7`:

```text
✔ ITER-001 AC4: Δ creatinine golden cases follow the ≥ 0.3 mg/dL in 48 h criterion
✔ ITER-001 AC5: the legacy catalog no longer carries reference intervals [comportamento]
✔ ITER-001 AC5: label and category metadata survive for every lab key
✔ ITER-001 AC5 golden cases: urea and creatinine are classified only against the printed interval
✔ ITER-001 AC4: calculator text states the same criterion as the code
✔ ITER-001 AC5: no lab module declares a normality interval outside the versioned library
✔ ITER-001 D1: the versioned library stays an unapproved draft that nothing consumes
✔ ITER-001 AC5: the app never reads the SQL-computed status_ref
✔ ITER-001 AC5: the legacy catalog no longer carries reference intervals [guardrail]
ℹ tests 9
ℹ pass 9
ℹ fail 0
```

A suíte completa (`npm test`, da raiz) também roda estes testes, junto com todos os outros.

## 6. Assinatura

Ao assinar, o dono declara que conferiu as linhas marcadas "confere" nas **seções 2, 3.1 e 3.3** e que a saída do sistema nesses casos é a esperada. A assinatura vale para o código em `1097db7`; mudança em `web/src/lib/aki-grading.ts`, em `web/src/lib/lab/canonical-observation.ts` ou nos testes citados exige nova conferência. A assinatura não aprova nenhuma faixa numérica da seção 3.2 nem os cortes de grau da seção 3.4.

**Registro na story.** A Definição de Pronto pede a assinatura na seção "Golden cases" da story, com nome e data do dono (`docs/stories/ITER-001.integridade-dado-clinico.md:87`, `:185`); a seção QA Results diz que, se o dono preferir aprovar sem assinar, o veredito passa a WAIVED (`:357`). A story não diz quem leva o resultado deste pacote para essa seção nem o efeito de "aprova com ressalvas" ou "não aprova" sobre o status: a definir pelo `@po`.

| Campo | Preenchimento |
|---|---|
| Data | 2026-12-13 |
| Nome | Anderson de Castro Vieira (gravado com autorização do dono, dada no chat) |
| CRMV | ES 0839 (gravado com autorização do dono, dada no chat) |
| Decisão | (x) aprova ( ) aprova com ressalvas ( ) não aprova. Resposta literal: "1 aprova" |
| AC5 "por espécie" (`docs/stories/ITER-001.integridade-dado-clinico.md:78`) | (x) aceito que está atendido, porque a classificação não depende de espécie ( ) exijo golden cases por espécie. Resposta literal: "2 aceito" |
| Ressalvas (IDs das linhas e motivo) | O dono não ditou este campo. As ressalvas são as que ele escreveu linha a linha: "confere com observação" em AC4-07, AC4-08, AC4-09, AC5-04, AC5-05, AC5-06, T-01, T-02, T-04, T-05, T-07, R-01, Δ-04 e Δ-06; "não confere" em R-02, R-03 e Δ-08. O motivo de cada uma é o texto literal na célula da linha e na seção 7 |
| Itens da seção 4 que o dono quer transformar em story | Todos (1 a 16). Resposta literal: "todos eles mas tambem ja traga as decisões que ja tinhamos registradas ate aqui" |

## 7. Respostas do dono, transcritas do chat (2026-12-13)

Registrado pelo orquestrador da sessão, conforme a "Decisão do `@po` sobre o registro da assinatura (B-03, F-09)" da story `ITER-001`. A única fonte são as mensagens do dono no chat da sessão; os blocos abaixo trazem o texto como ele escreveu, sem correção. As perguntas e explicações do orquestrador aparecem resumidas, fora dos blocos. Antes da conferência, o orquestrador verificou que `git diff 1097db7 origin/main` nos quatro arquivos da regra de parada do `@po` (`aki-grading.ts`, `canonical-observation.ts`, `aki-delta-golden.test.ts`, `clinical-reference-single-source.test.ts`) estava vazio (`origin/main` em `39552e2`) e rodou o comando da seção 5: 9 testes, 9 passando, 0 falhando.

Nada do que o dono pediu aqui muda o código nesta entrega: as observações e os "não confere" viram linhas novas do plano de conclusão.

### 7.1 Seção 2.1 (AC4-01 a AC4-09)

Primeira resposta:

```text
1 confere , 2 confere, 3 confere, 4 confere, 5 confere, 6 confere, 7 precisa ajustar, 8 precisa ajustar e 9 precisa ajustar:
Creatinina (mg/dL)	Intervalo	Δ (mg/dL)	Resultado do critério de aumento
1,00 → 1,30	49 h	+0,30	Não avaliável por este par: intervalo > 48 h
1,00 → 1,50	72 h	+0,50	Não avaliável por este par: intervalo > 48 h
1,30 → 1,00	24 h	−0,30	Não atende ao critério: houve queda

Para a calculadora: use a data e a hora reais das coletas, sem arredondar o intervalo. Se faltar horário e não der pra confirmar a janela, marque «intervalo indeterminado». Se houver uma coleta intermediária, avalie outro par válido em vez de estimar quando ocorreu a subida. O consenso recomenda usar o mesmo analisador nas dosagens seriadas. Em nenhum desses cenários a saída deve ser «IRA excluída».
```

O orquestrador perguntou qual marca vale para AC4-07, AC4-08 e AC4-09 ("confere com observação" ou "não confere"), informando o que o código faz hoje nesses casos. Segunda resposta, seguida da mesma tabela e do mesmo parágrafo "Para a calculadora" da primeira:

```text
confere com observação eu quero que a resposta seja não avaliavel (fora da janela de 48 horas).
o problema e devido a coleta e intervalo e não porque o paciente não tem ira no 07 e no 08 so não da pra gente afirmar devido ao intervalo de coleta entre as amostras. ja o 09 está fora dos criterios porque a creatinina reduziu sugere avaliar o motivo da melhora e pensar em azotemia pre renal.
```

Na conferência da Δ-06 (seção 7.5), o orquestrador perguntou se o AC4-03 (0,90 → 1,20 em 48 h) continua "confere", isto é, deve qualificar. Resposta:

```text
SIM QUALIFICA
```

### 7.2 Seção 2.2 (AC5-01 a AC5-06)

```text
01, 02, 03 conferem
04, 05 e 06 conferem mas com observação, qdo o laudo não tiver valor de referencia usar os valores de referencia da literatura e mostrar a fonte na observação valores de referencia da literatura , o laboratorio não fornecer valores de referencia.
```

### 7.3 Seção 2.3 (T-01 a T-07)

Primeira resposta:

```text
01 NÃO CONFERE PRECISAMOS SIM DE UMA REFERENCIA NA NOSSA BIBLIOTECA PARA UTILIZAR QDO O LABORATORIO NÃO USAR A DELE USA A LITERATURA PARA ENCONTRAR ESSA FAIXA DE REFERENCIA SE PRECISAR TE ENVIO AQUI A FAIXA DE REFERENCIA E VOCE ANEXA A FONTE 
2 NÃO ENTENDI O QUE SIGNIFICA ISSO, O QUE E ROTULO E O QUE CATEGORIA DE CADA EXAME E PORQUE OS NUMEROS SAIRAM? ME EXPLICA MELHOR ISSO.
3 CONFERE
4 CONFERE COM OBSERVAÇÃO (QUANDO OS VALORES DE REFERENCIA DO LABORATORIO FOREM DIFERENTES DA LITERATURA DEVEMOS COLOCAR UMA OBSERVAÇÃO PARA MOSTRAR QUE ESTA SENDO UTILIZADO O VALOR DE REFERENCIA FORNECIDO PELO LABORATORIO E QUE DIFERE DA FONTE QUE UTILIZAMOS 
5 NÃO SEI TE DIZER SE CONFERE OU NAO CONFERE ME EXPLICA MELHOR SOBRE ISSO
6 CONFERE, QUERO GRAVAR APENAS OS NUMEROS NO HISTORICO NÃO INTERPRETAÇÕES 
7 NÃO SEI DO QUE SE TRATA ME EXPLICA MELHOR SOBRE ESSA QUESTÃO
```

O orquestrador explicou T-01, T-02, T-05 e T-07 com o que está no repositório (a T-01 trava só o catálogo antigo sem fonte, não a biblioteca versionada) e perguntou de novo as quatro marcas. Segunda resposta:

```text
01 VAMOS USAR ESSA LITERATURA COMO REFERENCIA PARA BIOQUIMICA SERICA QUANDO NÃO HOUVER O VALOR DE REFERENCIA DO LABORATORIO E QUANDO OS VALORES DA REFERENCIA DO LABORATORIO FOREM DIFERENTES DEVEMOS SINALIZAR ESSA OBSERVAÇÃO, SEGUE A CITAÇÃO DA FONTE:
KANEKO, J. J.; HARVEY, J. W.; BRUSS, M. L. (ed.). Clinical biochemistry of domestic animals. 6. ed. San Diego: Academic Press, 2008. 928 p. ISBN 978-0-12-370491-7.

ESSA SERA A FONTE DE REFERENCIA MESTRA PARA USAR NA BIBLIOTECA QUANDO NÃO TIVERMOS O VALOR DE REFENCIA DO LABORATORIO
```

A mensagem não trazia marca; o orquestrador perguntou de novo. O dono perguntou sobre a T-02:

```text
T 02 CERTO MAS ISSO SERVE PARA QDO O EXAME NÃO FOI REALIZADO OU O RESULTADO NÃO FOI APRESENTADO NÉ DAI FICA EM BRANCO O VALOR MAS PERMANECEM OS ROTULOS E CATEGORIAS CORRETO?
```

O orquestrador respondeu que a T-02 não testa isso (ela garante que a lista de exames manteve rótulo e categoria depois de as faixas saírem) e que o comportamento da tela para exame sem resultado não foi conferido. Resposta final:

```text
T 01 CONFERE COM OBSERVAÇÃO: VAMOS UTILIZAR A FONTE QUE TE FORNECI AGORA A POUCO
T 02 CONFERE COM OBSERVAÇÃO : A BIBLIOTECA DEVE UTILIZAR A REFERENCIA DA FONTE QUE FORNECI AGORA A POUCO QUER O ARQUIVO PARA VC SALVAR AI?
T 05 CONFERE COM OBSERVAÇÃO, ASSIM QUE VC APRESENTAR O RESULTADO DA BIBLIOTECA BASEADA NAS REFERENCIAS E FONTES QUE TE PASSEI EU CONFIRO E CONFIRMO PARA DESBLOQUEAR ELA.
T 07 CONFERE COM OBSERVAÇÃO OS VALORES DE REFERENCIA SÃO EXPRESSOS EM UM FAIXA DE NORMALIDADE NÃO SE TRATA DE MIN OU MAX E SIM DE FAIXA DE DISTRUIBIÇÃO NORMAL
```

Sobre o arquivo oferecido na T-02: o orquestrador respondeu para não enviar o arquivo agora e que a obra não será gravada no repositório, que é público. Nenhum número da fonte citada foi trazido para o repositório nesta entrega.

### 7.4 Seção 3.1 (R-01 a R-04)

```text
01 CONFERE COM OBSERVAÇÃO NESSE CASO USAR A FAIXA DA LITERATURA DA BIBLIOTECA
02 NÃO CONFERE NESSES CASOS VAMOS UTILIZAR A FONTE DA NOSSA BIBLIOTECA E COLOCAR A REFERENCIA
R 03 NÃO CONFERE EU ACHO MELHOR A GENTE CONVERTER PARA MG /DL E UTILIZAR ESSA UNIDADE COMO PADRÃO SENDO NECESSARIA A CONVERSÃO DE µmol/L em mg/dL ANTES DE COLOCAR NA TABELA E FAZER AS ANALISES, ASSIM PADRONIZAMOS AS UNIDADES E FACILITA A INTERPRETAÇÃO E MINIZA O RISCO DE ERROS, QUERO FAZER O MESMO PARA CONVERTER O NITROGENIO UREICO (BUN) EM UREIA PARA EVITAR O RISCO DE COMPARAR UM COM OUTRO SEM CRITERIO VAMOS PADRONIZAR A REFERENCIA PARA UREIA E CONVERTER OS RESULTADO APRESENTADO EM BUN
R 04 CONFERE
```

O dono não escreveu que R-02 ou R-03 bloqueiam a story.

### 7.5 Seção 3.3 (Δ-01 a Δ-08)

Primeira resposta:

```text
01 CONFERE
02 CONFERE
03 CONFERE
04 CONFERE COM OBSERVÇÃO O SISTEMA DEVE OBRIGAR A INSERÇÃO DO TEMPO DE INTERVALO E O 0 NÃO PODE SER ACEITO COMO INTERVALO VALIDO NESSA SITUAÇÃO
05 CONFERE
06 CONFERE COM OBSERVAÇÃO OS VALORES DEVEM SER COM DUAS CASAS DECIMAIS E O CRITERIO É ARRENDONDAR A PARTIR DA TERCEIRA CASA DECIMAL SEMPRE PARA BAIXO
```

O orquestrador pediu as marcas de Δ-07 e Δ-08 e perguntou se o arredondamento da Δ-06 vale para os valores digitados, para a diferença calculada ou para os dois. Segunda resposta:

```text
06 PARA OS DOIS
07 CONFERE
08 NÃO CONFERE OS VALORES DIGITADOS EM µmol/L DEVEM SER CONVERTIDOS PARA MG/DL SEMPRE
```

O dono não escreveu que Δ-08 bloqueia a story. A confirmação do AC4-03 ("SIM QUALIFICA") está na seção 7.1.

### 7.6 Seções 3.2 e 3.4 (mostradas como contexto, fora da assinatura)

```text
NOS VAMOS PRECISAR MODIFICAR ESSA TABELAS E AJUSTAR A LITERATURA E NOVAS DECISÃOES QUE REPASSAMOS AGORA A POUCO MAS QUE FICARAM PARA UM PROXIMO STORY, PORQUE TEMOS DIVERGENCIAS ENTRE AS LITERATURAS QUE EU USO E AS TABELAS QUE VC ME MOSTROU AGORA
```

### 7.7 Seção 4 (mostrada como contexto) e seção 6

Pergunta: quais itens da seção 4, de 1 a 16, viram story.

```text
todos eles mas tambem ja traga as decisões que ja tinhamos registradas ate aqui
```

Perguntas: 1, decisão geral; 2, AC5 "por espécie"; 3, como a assinatura fica gravada no repositório, que é público (com nome e CRMV, só com nome, ou sem nome e sem CRMV).

```text
1 aprova
2 aceito
3 Anderson de Castro Vieira
CRMV ES 0839
```
