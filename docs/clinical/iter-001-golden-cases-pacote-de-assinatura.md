# ITER-001: pacote de assinatura dos golden cases (Δ creatinina e faixas de ureia e creatinina)

Status: AGUARDANDO ASSINATURA DO DONO

- **Story:** [`ITER-001`](../stories/ITER-001.integridade-dado-clinico.md), AC4 e AC5; Definição de Pronto: "Golden cases dos AC4 e AC5 assinados" (`docs/stories/ITER-001.integridade-dado-clinico.md:87`). Item **B-03** de `docs/plano-conclusao-2026-12.md:63`.
- **Preparado por:** `@analyst`, em 2026-12-12, sobre o `main` em `1097db7`. Este documento não tem autoridade do dono: só organiza o que o código faz hoje para o dono conferir.
- **Método:** cada número abaixo foi lido no código, num teste ou num documento do repositório (indicado com `arquivo:linha`) e, nos casos, também obtido por execução do código. Nenhum valor clínico foi trazido de fora do repositório. Onde não há fonte no repositório, a célula diz "sem fonte no repositório". Este documento não avalia se um valor está clinicamente certo.
- **Gate do `@qa`:** não há arquivo da ITER-001 em `docs/qa/gates/`; o gate está na própria story, veredito CONCERNS na rodada 7, com a story parada em `InReview` só pela falta desta assinatura (`docs/stories/ITER-001.integridade-dado-clinico.md:357`).

## 1. O que está sendo assinado e por quê

Em 2026-12-01 o dono decidiu duas regras clínicas da ITER-001: **D1**, nenhuma faixa fixa de ureia ou creatinina, valendo só a faixa impressa no próprio laudo (`docs/stories/ITER-001.integridade-dado-clinico.md:65`); e **D2**, aumento de creatinina **≥ 0,3 mg/dL em até 48 h** qualifica IRA (`:66`). O código e os testes foram alinhados a essas respostas. O que falta é o dono conferir, caso a caso, que a saída que o sistema produz hoje é a que ele espera, e assinar. Sem essa assinatura a story não vai a `Done` (`:87`, `:357`). Se o dono preferir aprovar sem conferir, o veredito do gate passa a WAIVED, com a dispensa registrada (`:357`).

Na seção 2, cada linha é um caso. Na seção 3 estão as faixas e regras por trás deles. A seção 4 lista o que não bate ou não tem fonte. Basta marcar a última coluna e preencher a seção 6.

## 2. Golden cases

### 2.1 AC4: Δ creatinina na IRA (regra D2)

Todos os casos usam débito urinário "não avaliado" e nenhuma outra evidência clínica de IRA, para que **só o Δ** decida (`web/tests/unit/aki-delta-golden.test.ts:11-17`). "Qualifica" significa que o sistema devolve um grau de IRA; "não qualifica" significa que não devolve grau. O cálculo **não recebe espécie**: vale igual para cão e gato (`web/src/lib/aki-grading.ts:10-16`).

Fonte clínica de todos os casos AC4: decisão D2 do dono (`docs/stories/ITER-001.integridade-dado-clinico.md:66`; `docs/STATUS.md:156`); citação "IRIS AKI Grading Guidelines 2026 (iris-kidney.com)" num comentário do código (`web/src/components/ferramentas/IRACalculator.tsx:29`), **sem transcrição do documento da IRIS no repositório**; registro da consulta feita para D2 em `docs/clinical/fontes-faixas-referencia-2026-12.md:98-102` (resumos de busca na web, não o documento original).

| ID | Espécie | Entrada: creatinina anterior → atual (mg/dL); intervalo | Δ | Saída do código hoje | Teste | Dono: confere / não confere / observação |
|---|---|---|---|---|---|---|
| AC4-01 | cão e gato (não entra no cálculo) | 1,00 → 1,29; 48 h | 0,29 | não qualifica (sem grau) | `web/tests/unit/aki-delta-golden.test.ts:20` | ( ) confere ( ) não confere. Obs.: |
| AC4-02 | cão e gato (não entra no cálculo) | 1,00 → 1,30; 48 h | 0,30 | qualifica: grau I, Δ 0,30 | `web/tests/unit/aki-delta-golden.test.ts:21` | ( ) confere ( ) não confere. Obs.: |
| AC4-03 | cão e gato (não entra no cálculo) | 0,90 → 1,20; 48 h | 0,30 | qualifica: grau I, Δ 0,30 | `web/tests/unit/aki-delta-golden.test.ts:22` | ( ) confere ( ) não confere. Obs.: |
| AC4-04 | cão e gato (não entra no cálculo) | 0,70 → 1,00; 48 h | 0,30 | qualifica: grau I, Δ 0,30 | `web/tests/unit/aki-delta-golden.test.ts:23` | ( ) confere ( ) não confere. Obs.: |
| AC4-05 | cão e gato (não entra no cálculo) | 1,00 → 1,31; 48 h | 0,31 | qualifica: grau I, Δ 0,31 | `web/tests/unit/aki-delta-golden.test.ts:24` | ( ) confere ( ) não confere. Obs.: |
| AC4-06 | cão e gato (não entra no cálculo) | 1,00 → 1,30; 24 h | 0,30 | qualifica: grau I, Δ 0,30 | `web/tests/unit/aki-delta-golden.test.ts:25` | ( ) confere ( ) não confere. Obs.: |
| AC4-07 | cão e gato (não entra no cálculo) | 1,00 → 1,30; 49 h | 0,30 | não qualifica (fora da janela de 48 h) | `web/tests/unit/aki-delta-golden.test.ts:26` | ( ) confere ( ) não confere. Obs.: |
| AC4-08 | cão e gato (não entra no cálculo) | 1,00 → 1,50; 72 h | 0,50 | não qualifica (fora da janela de 48 h) | `web/tests/unit/aki-delta-golden.test.ts:27` | ( ) confere ( ) não confere. Obs.: |
| AC4-09 | cão e gato (não entra no cálculo) | 1,30 → 1,00; 24 h | −0,30 | não qualifica (queda) | `web/tests/unit/aki-delta-golden.test.ts:28` | ( ) confere ( ) não confere. Obs.: |

Notas sobre a saída:

- O teste confere o grau (I) e o Δ devolvido nos casos que qualificam, e a ausência de grau nos demais (`web/tests/unit/aki-delta-golden.test.ts:31-40`).
- O grau I aparece em todos os casos que qualificam porque a creatinina atual de todos eles é menor que 1,6 mg/dL (corte do grau I em `web/src/lib/aki-grading.ts:71`). Os cortes de grau não fazem parte das decisões D1 e D2; estão na seção 3.4 só para a saída ser legível.
- Por aritmética de ponto flutuante, 1,20 − 0,90 dá 0,29999999999999993 no computador; uma tolerância de 1e-9 faz esse caso qualificar como 0,30 (`web/src/lib/aki-grading.ts:31-36`; decisão de implementação registrada em `docs/stories/ITER-001.integridade-dado-clinico.md:213`).
- Os casos AC4-01, AC4-02 e AC4-05 também estão em `web/tests/unit/production-safety.test.ts:135-159`.

### 2.2 AC5: ureia e creatinina classificadas só pela faixa do laudo (regras D1 e D4)

A função que classifica (`assessLaboratoryReference`, `web/src/lib/lab/canonical-observation.ts:116-159`) **não recebe espécie nem nome do analito**: recebe valor, unidade, faixa e de onde a faixa veio. Por isso "ureia" e "creatinina" abaixo são os rótulos da story (`docs/stories/ITER-001.integridade-dado-clinico.md:177-183`), e o resultado é o mesmo para cão e gato por construção, não por um teste por espécie.

Fonte clínica de todos os casos AC5: decisão D1 do dono (`docs/stories/ITER-001.integridade-dado-clinico.md:65`; `docs/STATUS.md:155`); decisão D4, que mantém a tela classificando só pela faixa do laudo enquanto não houver faixa aprovada (`docs/stories/ITER-001.integridade-dado-clinico.md:68`); advertência da obra de Knoll, transcrita no repositório, de usar o intervalo do laboratório que analisou a amostra (`docs/clinical/referencias-laboratoriais-extracao-2026-08-30.md:54-57`). Nenhuma faixa numérica por espécie é fonte destes casos.

| ID | Espécie | Entrada | Saída do código hoje | Teste | Dono: confere / não confere / observação |
|---|---|---|---|---|---|
| AC5-01 | cão e gato (não entra no cálculo) | creatinina 2,1 mg/dL; laudo imprime 0,5–1,8 mg/dL | acima da faixa do laudo | `web/tests/unit/clinical-reference-single-source.test.ts:56` | ( ) confere ( ) não confere. Obs.: |
| AC5-02 | cão e gato (não entra no cálculo) | ureia 85 mg/dL; laudo imprime 21–60 mg/dL | acima da faixa do laudo | `web/tests/unit/clinical-reference-single-source.test.ts:57` | ( ) confere ( ) não confere. Obs.: |
| AC5-03 | cão e gato (não entra no cálculo) | creatinina 1,2 mg/dL; laudo imprime 0,5–1,8 mg/dL | dentro da faixa do laudo | `web/tests/unit/clinical-reference-single-source.test.ts:58` | ( ) confere ( ) não confere. Obs.: |
| AC5-04 | cão e gato (não entra no cálculo) | creatinina 2,1 mg/dL; laudo sem faixa impressa | sem classificação | `web/tests/unit/clinical-reference-single-source.test.ts:59` | ( ) confere ( ) não confere. Obs.: |
| AC5-05 | cão e gato (não entra no cálculo) | ureia 85 mg/dL; laudo sem faixa impressa | sem classificação | `web/tests/unit/clinical-reference-single-source.test.ts:60` | ( ) confere ( ) não confere. Obs.: |
| AC5-06 | cão e gato (não entra no cálculo) | ureia 85 mg/dL; faixa 21–60 mg/dL vinda de catálogo do sistema, não do laudo | sem classificação (motivo: faixa não veio do laudo) | `web/tests/unit/clinical-reference-single-source.test.ts:62-73` | ( ) confere ( ) não confere. Obs.: |

Notas:

- As faixas 0,5–1,8 e 21–60 mg/dL são **dados de teste que simulam o que um laudo imprimiria**. Não são faixas de referência aprovadas. São os mesmos números do catálogo antigo removido por falta de fonte (ver seção 4, item 1).
- O AC5-03 não está na tabela da story (`docs/stories/ITER-001.integridade-dado-clinico.md:177-183`); o teste o tem a mais. A linha "Qualquer valor, qualquer espécie: nenhuma faixa por espécie vinda do código é aplicada" da story corresponde ao AC5-06 e às travas da seção 2.3.

### 2.3 Travas que sustentam a regra D1 (não são casos clínicos)

Estes testes não têm entrada clínica; garantem que nenhuma faixa fixa volte ao código sem nova decisão. Entram na contagem do comando da seção 5.

| ID | O que o teste garante | Teste | Dono: confere / não confere / observação |
|---|---|---|---|
| T-01 | O catálogo antigo não exporta mais `CANINE_REF`, `FELINE_REF` nem `getRefForSpecies` | `web/tests/unit/clinical-reference-single-source.test.ts:17-21` | ( ) confere ( ) não confere. Obs.: |
| T-02 | Rótulo e categoria de cada exame continuam existindo (só os números saíram) | `web/tests/unit/clinical-reference-single-source.test.ts:23-34` | ( ) confere ( ) não confere. Obs.: |
| T-03 | O texto da calculadora de IRA diz "≥ 0,3 mg/dL" nas 3 menções e nunca "> 0,3 mg/dL" | `web/tests/unit/guardrails/referencias-clinicas.test.ts:19-30` | ( ) confere ( ) não confere. Obs.: |
| T-04 | Nenhum arquivo do laboratório declara faixa `min: N, max: N` fora da biblioteca versionada | `web/tests/unit/guardrails/referencias-clinicas.test.ts:283-290` | ( ) confere ( ) não confere. Obs.: |
| T-05 | A biblioteca de faixas segue em rascunho (`draft-awaiting-clinical-approval`) e nenhum código a usa | `web/tests/unit/guardrails/referencias-clinicas.test.ts:292-299` | ( ) confere ( ) não confere. Obs.: |
| T-06 | O app nunca lê `exam_result_items` (onde o SQL grava um status calculado com faixas próprias) | `web/tests/unit/guardrails/referencias-clinicas.test.ts:301-312` | ( ) confere ( ) não confere. Obs.: |
| T-07 | O arquivo do catálogo antigo não contém mais `min:` nem `max:` numéricos | `web/tests/unit/guardrails/referencias-clinicas.test.ts:469-476` | ( ) confere ( ) não confere. Obs.: |

## 3. Faixas de referência e regras

### 3.1 Faixa que classifica resultado hoje

Só uma: **a faixa impressa no próprio laudo**. Regras do código:

| ID | Regra | Código | Fonte no repositório | Dono: confere / não confere / observação |
|---|---|---|---|---|
| R-01 | Faixa que não veio do laudo não classifica | `web/src/lib/lab/canonical-observation.ts:129-131` | D1 e D4 (`docs/stories/ITER-001.integridade-dado-clinico.md:65`, `:68`) | ( ) confere ( ) não confere. Obs.: |
| R-02 | Faixa sem texto impresso, sem um dos limites, ou com mínimo maior que o máximo não classifica | `web/src/lib/lab/canonical-observation.ts:132-144` | sem fonte clínica no repositório (regra de segurança do software) | ( ) confere ( ) não confere. Obs.: |
| R-03 | Unidade do resultado diferente da unidade da faixa: não classifica (não converte) | `web/src/lib/lab/canonical-observation.ts:145-151` | sem fonte clínica no repositório (regra de segurança do software) | ( ) confere ( ) não confere. Obs.: |
| R-04 | Abaixo se valor < mínimo; acima se valor > máximo; valor igual a um limite conta como dentro | `web/src/lib/lab/canonical-observation.ts:152-158` | sem fonte no repositório para a inclusão dos limites | ( ) confere ( ) não confere. Obs.: |

### 3.2 Faixas numéricas de ureia e creatinina que existem no repositório e **não** classificam nada na tela

Listadas para o dono ver tudo o que está escrito; nenhuma delas é aplicada a paciente na tela hoje.

| Analito | Espécie | Unidade | Mín. | Máx. | Onde está | Fonte no repositório | Quem usa hoje | Dono: confere / não confere / observação |
|---|---|---|---|---|---|---|---|---|
| Ureia | cão | mg/dL | 8 | 30 | `web/src/lib/lab/clinical-references/reference-library.json:693-694` | Knoll (Tufts), p. 1211-1212 do PDF, linha "Ureia (BUN)" (`docs/clinical/referencias-laboratoriais-extracao-2026-08-30.md:111`); status rascunho (`reference-library.json:4`) | ninguém (trava T-05) | ( ) confere ( ) não confere. Obs.: |
| Ureia | gato | mg/dL | 15 | 32 | `web/src/lib/lab/clinical-references/reference-library.json:697-698` | idem (`docs/clinical/referencias-laboratoriais-extracao-2026-08-30.md:111`) | ninguém (trava T-05) | ( ) confere ( ) não confere. Obs.: |
| Creatinina | cão | mg/dL | 0,6 | 2 | `web/src/lib/lab/clinical-references/reference-library.json:205-206` | Knoll (Tufts), p. 1211-1212 do PDF (`docs/clinical/referencias-laboratoriais-extracao-2026-08-30.md:97`); status rascunho | ninguém (trava T-05) | ( ) confere ( ) não confere. Obs.: |
| Creatinina | gato | mg/dL | 0,9 | 2,1 | `web/src/lib/lab/clinical-references/reference-library.json:209-210` | idem (`docs/clinical/referencias-laboratoriais-extracao-2026-08-30.md:97`) | ninguém (trava T-05) | ( ) confere ( ) não confere. Obs.: |
| Ureia | cão | mg/dL | 15 | 40 | `supabase/migrations/20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql:943` | sem fonte no repositório | banco grava `exam_result_items.status_ref`; o app não lê (trava T-06) | ( ) confere ( ) não confere. Obs.: |
| Ureia | gato | mg/dL | 20 | 50 | `supabase/migrations/20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql:943` | sem fonte no repositório | idem | ( ) confere ( ) não confere. Obs.: |
| Creatinina | cão | mg/dL | 0,5 | 1,5 | `supabase/migrations/20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql:944` | sem fonte no repositório | idem | ( ) confere ( ) não confere. Obs.: |
| Creatinina | gato | mg/dL | 0,8 | 2,4 | `supabase/migrations/20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql:944` | sem fonte no repositório | idem | ( ) confere ( ) não confere. Obs.: |
| Ureia | sem espécie (dado de teste) | mg/dL | 21 | 60 | `web/tests/unit/clinical-reference-single-source.test.ts:57`, `:66-67` | sem fonte no repositório (simula faixa impressa no laudo) | só os testes AC5-02 e AC5-06 | ( ) confere ( ) não confere. Obs.: |
| Creatinina | sem espécie (dado de teste) | mg/dL | 0,5 | 1,8 | `web/tests/unit/clinical-reference-single-source.test.ts:56`, `:58` | sem fonte no repositório (simula faixa impressa no laudo) | só os testes AC5-01 e AC5-03 | ( ) confere ( ) não confere. Obs.: |

O catálogo TypeScript antigo (ureia 21–60 cão e 42–64 gato; creatinina 0,5–1,8 cão e 0,8–1,8 gato, sem fonte) **foi removido do código** pela ITER-001 e só aparece no histórico (`docs/stories/ITER-001.integridade-dado-clinico.md:40`; `docs/clinical/fontes-faixas-referencia-2026-12.md:69-72`). O SQL só é alinhado ou removido na Sprint 2 (`docs/stories/ITER-001.integridade-dado-clinico.md:65`, `:93`).

### 3.3 Regras do Δ creatinina (D2)

| ID | Regra | Valor no código | Código | Fonte no repositório | Dono: confere / não confere / observação |
|---|---|---|---|---|---|
| Δ-01 | Aumento mínimo que qualifica | 0,3 mg/dL | `web/src/lib/aki-grading.ts:29` | D2 (`docs/stories/ITER-001.integridade-dado-clinico.md:66`); citação IRIS AKI 2026 sem transcrição (`web/src/components/ferramentas/IRACalculator.tsx:29`) | ( ) confere ( ) não confere. Obs.: |
| Δ-02 | Comparação | "maior ou igual" (≥) | `web/src/lib/aki-grading.ts:60` | D2 (`docs/stories/ITER-001.integridade-dado-clinico.md:66`) | ( ) confere ( ) não confere. Obs.: |
| Δ-03 | Janela | até 48 h, inclusive 48 h | `web/src/lib/aki-grading.ts:30`, `:59` | D2 (`docs/stories/ITER-001.integridade-dado-clinico.md:66`) | ( ) confere ( ) não confere. Obs.: |
| Δ-04 | Intervalo de 0 h ou negativo não qualifica | intervalo > 0 | `web/src/lib/aki-grading.ts:58` | sem fonte no repositório (regra de segurança do software) | ( ) confere ( ) não confere. Obs.: |
| Δ-05 | Queda de creatinina não qualifica | Δ negativo nunca atinge 0,3 | `web/src/lib/aki-grading.ts:60` | D2 fala em "aumento" (`docs/stories/ITER-001.integridade-dado-clinico.md:66`) | ( ) confere ( ) não confere. Obs.: |
| Δ-06 | Tolerância de arredondamento do computador | 1e-9 mg/dL | `web/src/lib/aki-grading.ts:36` | decisão de implementação (`docs/stories/ITER-001.integridade-dado-clinico.md:213`), sem fonte clínica | ( ) confere ( ) não confere. Obs.: |
| Δ-07 | Texto mostrado ao usuário na calculadora | "aumento ≥ 0,3 mg/dL em 48h"; "(≥ 0,3 mg/dL / 48h)"; "critério de Δ ≥ 0,3 mg/dL / 48h" | `web/src/components/ferramentas/IRACalculator.tsx:37`, `:141`, `:329` | D2 (`docs/stories/ITER-001.integridade-dado-clinico.md:66`) | ( ) confere ( ) não confere. Obs.: |
| Δ-08 | Unidade | só mg/dL | `web/src/lib/aki-grading.ts:11-12` | sem fonte no repositório para outra unidade; a equivalência em µmol/L citada em `docs/clinical/fontes-faixas-referencia-2026-12.md:102` não está no código | ( ) confere ( ) não confere. Obs.: |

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
2. **Faixas de ureia e creatinina seguem divergentes entre biblioteca e SQL** (seção 3.2): ureia de cão 8–30 na biblioteca contra 15–40 no SQL; creatinina de gato 0,9–2,1 contra 0,8–2,4; e assim por diante. Nenhuma das duas classifica na tela; o SQL continua gravando `status_ref` no banco até a Sprint 2.
3. **Ureia × nitrogênio ureico (BUN).** A biblioteca guarda sob a chave `ureia` a linha que a extração registra como "Ureia (BUN)" (`docs/clinical/referencias-laboratoriais-extracao-2026-08-30.md:111`; `web/src/lib/lab/clinical-references/reference-library.json:687-701`), e o leitor de laudos trata `bun` e `nitrogenio ureico` como sinônimos de `ureia` (`web/src/lib/lab/local-extraction/parameter-catalog.ts:41`). Ponto já aberto na story (`docs/stories/ITER-001.integridade-dado-clinico.md:45`, `:98`); sem decisão.
4. **Espécie não resolvida no SQL: documento × código.** `docs/clinical/fontes-faixas-referencia-2026-12.md:96` diz que o SQL usa espécie canina quando a espécie não é resolvida. A definição vigente da função (`supabase/migrations/20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql:910-919`, a última migration que redefine `populate_exam_result_items`) classifica a espécie como `outro`, e o status sai `indisponivel` (`:974`). A afirmação do documento não bate com o código atual.
5. **Linha citada desatualizada.** `docs/clinical/fontes-faixas-referencia-2026-12.md:101` aponta a citação da IRIS em `IRACalculator.tsx:25`; hoje ela está em `web/src/components/ferramentas/IRACalculator.tsx:29`.
6. **Texto de demonstração com faixa fora da trava.** `web/src/components/marketing/ProductDemo.tsx:241` mostra "Creatinina: 2.8 mg/dL ↑ (referência: 0.5–1.4)", faixa sem fonte no repositório e fora do alcance da trava T-04. Registrado como QA-8, aguardando decisão do dono (`docs/stories/ITER-001.integridade-dado-clinico.md:269`).

**Valores sem fonte no repositório**

7. Critério do Δ (0,3 mg/dL; 48 h): a única fonte no repositório é a decisão D2 do dono; a IRIS AKI 2026 é só citada (`IRACalculator.tsx:29`) e a consulta registrada foi a resumos de busca, não ao documento (`docs/clinical/fontes-faixas-referencia-2026-12.md:102`).
8. Faixas do SQL (seção 3.2): sem fonte no repositório.
9. Cortes de grau da IRA (seção 3.4): sem transcrição da fonte no repositório.
10. Limites inclusivos na classificação (R-04) e tolerância 1e-9 (Δ-06): sem fonte clínica; são decisões de implementação.

**Lacunas de teste (comportamento observado por execução, sem golden case)**

Obtidos rodando o código atual com `/tmp/claude-0/s/720494000742/scratchpad/an-b03/extrair-casos.ts`; nenhum teste fixa estes resultados como golden.

11. **Δ que qualifica com creatinina atual na faixa sem grau.** 1,35 → 1,65 mg/dL em 48 h (Δ 0,30) devolve "sem grau", ou seja, o Δ qualificante não aparece como IRA. Nenhum golden case cobre Δ qualificante com creatinina atual ≥ 1,6; o teste das lacunas (`web/tests/unit/clinical-homologation-gates.test.ts:107-117`) só usa "evidência clínica", sem Δ.
12. **Δ qualificante com grau acima de I.** 1,60 → 1,90 mg/dL em 48 h devolve grau II; sem golden case.
13. **Horas fracionadas junto ao limite.** 48,5 h não qualifica e 47,9 h qualifica; sem golden case (o golden usa 48 e 49 h). O intervalo de 0 h é testado fora do golden (`web/tests/unit/clinical-homologation-gates.test.ts:154-160`).
14. **Valor igual ao limite da faixa do laudo.** Creatinina 1,8 com faixa 0,5–1,8 sai "dentro"; sem golden case. Também não há golden case de valor abaixo da faixa (0,4 com 0,5–1,8 sai "abaixo").
15. **Espécie.** Não há caso por espécie no AC5 nem no AC4: as duas funções não recebem espécie (seções 2.1 e 2.2). A tabela da story diz "(cão ou gato)" (`docs/stories/ITER-001.integridade-dado-clinico.md:179`).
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

Ao assinar, o dono declara que conferiu as linhas marcadas "confere" nas seções 2 e 3 e que a saída do sistema nesses casos é a esperada. A assinatura vale para o código em `1097db7`; mudança em `web/src/lib/aki-grading.ts`, em `web/src/lib/lab/canonical-observation.ts` ou nos testes citados exige nova conferência. A assinatura não aprova nenhuma faixa numérica da seção 3.2 nem os cortes de grau da seção 3.4.

| Campo | Preenchimento |
|---|---|
| Data | |
| Nome | |
| CRMV | |
| Decisão | ( ) aprova ( ) aprova com ressalvas ( ) não aprova |
| Ressalvas (IDs das linhas e motivo) | |
| Itens da seção 4 que o dono quer transformar em story | |
