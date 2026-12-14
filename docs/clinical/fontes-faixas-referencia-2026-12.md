# Fontes das faixas de referência laboratoriais (dezembro/2026)

- **Story:** ITER-001, AC6. **Autor:** @analyst. **Data:** 2026-12-01.
- **Método:** leitura direta dos três lugares do repositório que guardam ou guardavam faixas. Nenhum valor foi conferido contra a obra original nesta story e nenhuma fonte foi inferida: onde o código não cita fonte, está escrito "sem fonte".
- **Base:** `main` em `6af9705` (antes da story) para a coluna "TS legado".

## Decisão vigente

Decisão D1 do dono (2026-12-01): **nenhuma faixa fixa aprovada**. A classificação de um resultado usa somente a faixa impressa no próprio laudo (`web/src/lib/lab/canonical-observation.ts`). Consequências:

| Lugar | Situação após a ITER-001 |
|---|---|
| TS legado, `web/src/lib/lab/reference-values.ts` (`CANINE_REF`/`FELINE_REF`) | **Removido** do código. Ficam só rótulo e categoria. |
| Biblioteca, `web/src/lib/lab/clinical-references/reference-library.json` | Mantida sem alteração, status `draft-awaiting-clinical-approval`, sem nenhum consumidor. |
| SQL, função `populate_exam_result_items` | **Inalterado** (esta sprint não cria migration). Continua gravando `exam_result_items.status_ref` com as faixas abaixo. O app não lê essa coluna (teste `clinical-reference-single-source.test.ts`). Pendência da Sprint 2, item 7. |

Decisão D4 (usar faixa aprovada como reserva quando o laudo não traz faixa): aprovada em princípio, sem efeito enquanto não houver faixa aprovada.

## Fontes citadas no repositório

| Sigla | Citação registrada em `reference-library.json` | População / instrumento registrados |
|---|---|---|
| `knoll-tufts` | Knoll JS. Apendice 1: Tabelas de Valores Laboratoriais Normais. In: Exames Laboratoriais e Procedimentos Diagnosticos: Canino e Felino. p. 1211-1212 do PDF | Cummings School of Veterinary Medicine, Tufts University; CellDyn 3700 (hematologia, diferencial manual); Hitachi 911 (bioquimica) |
| `thrall-schalm` | Thrall MA et al. Hematologia e Bioquimica Clinica Veterinaria, 2a ed., Tabela 10.1. p. 266 do PDF | Diretrizes derivadas do trabalho original de Schalm; instrumento não registrado |
| `iris-2026` | IRIS Staging of CKD (Modified 2026). International Renal Interest Society (IRIS) Ltd. iris-kidney.com — IRIS_staging_guidelines 2026.pdf | Caes e gatos com DRC diagnosticada, estaveis e hidratados; SDMA: metodologia proprietaria IDEXX (a propria diretriz adverte que outros ensaios podem nao ser equivalentes) |

A transcrição da biblioteca foi marcada como verificada em 2026-08-31 (campo `transcriptionVerifiedAt`); a aprovação clínica nunca ocorreu.

Para o **SQL** e para o **TS legado** o código não cita fonte bibliográfica, população, método nem data: **sem fonte**.

## Faixas por parâmetro

Formato: mínimo–máximo. "SQL" = `supabase/migrations/20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql` (linha indicada). Unidades como escritas em cada lugar.

| Parâmetro | Espécie | SQL (sem fonte) | TS legado (sem fonte, removido) | Biblioteca (rascunho) | Fonte da biblioteca |
|---|---|---|---|---|---|
| `hemacias` | cão | 5,5–8,5 ×10⁶/µL (l. 924) | 5,5–8,5 ×10⁶/µL | 5,8–8,5 ×10⁶/µL | `knoll-tufts` |
| `hemacias` | gato | 5–10 ×10⁶/µL (l. 924) | 5–10 ×10⁶/µL | 6,8–10 ×10⁶/µL | `knoll-tufts` |
| `hemoglobina` | cão | 12–18 g/dL (l. 925) | 12–18 g/dL | 14–19,1 g/dL | `knoll-tufts` |
| `hemoglobina` | gato | 8–15 g/dL (l. 925) | 8–15 g/dL | 10,5–14,9 g/dL | `knoll-tufts` |
| `hematocrito` | cão | 37–55 % (l. 926) | 37–55 % | 40–56 % | `knoll-tufts` |
| `hematocrito` | gato | 24–45 % (l. 926) | 24–45 % | 31–49 % | `knoll-tufts` |
| `vcm` | cão | 60–74 fL (l. 927) | 60–74 fL | 60–75 fL | `knoll-tufts` |
| `vcm` | gato | 39–55 fL (l. 927) | 39–55 fL | 39–56 fL | `knoll-tufts` |
| `hcm` | cão | 19,5–24,5 pg (l. 928) | 19,5–24,5 pg | 19,1–26,2 pg | `knoll-tufts` |
| `hcm` | gato | 13–17 pg (l. 928) | 12,5–17,5 pg | 13,8–17,1 pg | `knoll-tufts` |
| `chcm` | cão | 32–36 g/dL (l. 929) | 32–36 g/dL | 33–36 g/dL | `knoll-tufts` |
| `chcm` | gato | 30–36 g/dL (l. 929) | 30–36 g/dL | 30,5–36,2 g/dL | `knoll-tufts` |
| `rdw` | cão | 14–17 % (l. 930) | 14–17 % | 14,5–19,9 % | `knoll-tufts` |
| `rdw` | gato | 14–18 % (l. 930) | 14–18 % | 17,9–24,8 % | `knoll-tufts` |
| `leucocitos_totais` | cão | 6000–17000 /µL (l. 932) | 6000–17000 /µL | 4900–16900 /µL | `knoll-tufts`; diverge de `thrall-schalm` (6000–17000) |
| `leucocitos_totais` | gato | 5500–19500 /µL (l. 932) | 5500–19500 /µL | 4500–15700 /µL | `knoll-tufts`; diverge de `thrall-schalm` (5500–19500) |
| `neutrofilos_segmentados` | cão | 3000–11500 /µL (l. 933) | 3000–11500 /µL | 2800–11500 /µL | `knoll-tufts`; diverge de `thrall-schalm` (3000–11500) |
| `neutrofilos_segmentados` | gato | 2500–12500 /µL (l. 933) | 2500–12500 /µL | 2100–10100 /µL | `knoll-tufts`; diverge de `thrall-schalm` (2500–12500) |
| `neutrofilos_bastoes` | cão | 0–300 /µL (l. 934) | 0–300 /µL | 0–300 /µL | `knoll-tufts` |
| `neutrofilos_bastoes` | gato | 0–300 /µL (l. 934) | 0–300 /µL | 0–300 /µL | `knoll-tufts` |
| `linfocitos` | cão | 1000–4800 /µL (l. 935) | 1000–4800 /µL | 1000–4800 /µL | `knoll-tufts`; diverge de `thrall-schalm` (1000–5000) |
| `linfocitos` | gato | 1500–7000 /µL (l. 935) | 1500–7000 /µL | 1100–6000 /µL | `knoll-tufts`; diverge de `thrall-schalm` (1500–7000) |
| `monocitos` | cão | 150–1350 /µL (l. 936) | 150–1350 /µL | 100–1500 /µL | `knoll-tufts`; diverge de `thrall-schalm` (0–1200) |
| `monocitos` | gato | 0–850 /µL (l. 936) | 0–850 /µL | 0–1600 /µL | `knoll-tufts`; diverge de `thrall-schalm` (0–800) |
| `eosinofilos` | cão | 100–1250 /µL (l. 937) | 100–1250 /µL | 100–1250 /µL | `knoll-tufts`; diverge de `thrall-schalm` (100–1200) |
| `eosinofilos` | gato | 0–1500 /µL (l. 937) | 0–1500 /µL | 0–1900 /µL | `knoll-tufts`; diverge de `thrall-schalm` (0–1500) |
| `basofilos` | cão | 0–100 /µL (l. 938) | 0–100 /µL | 0–300 /µL | `knoll-tufts`; diverge de `thrall-schalm` (0–100) |
| `basofilos` | gato | 0–100 /µL (l. 938) | 0–100 /µL | 0–300 /µL | `knoll-tufts`; diverge de `thrall-schalm` (0–100) |
| `plaquetas_contagem` | cão | 200–500 ×10³/µL (l. 940) | 175000–500000 /µL | 181000–525000 /µL | `knoll-tufts` |
| `plaquetas_contagem` | gato | 180–550 ×10³/µL (l. 940) | 175000–500000 /µL | 183000–643000 /µL | `knoll-tufts` |
| `plaquetas_vpm` | cão | 7–12 fL (l. 941) | 6,1–10,1 fL | sem faixa | sem fonte: Ausente nas tabelas de Knoll e Thrall consultadas. |
| `plaquetas_vpm` | gato | 12–18 fL (l. 941) | 5–12 fL | sem faixa | sem fonte: Ausente nas tabelas de Knoll e Thrall consultadas. |
| `ureia` | cão | 15–40 mg/dL (l. 943) | 21–60 mg/dL | 8–30 mg/dL | `knoll-tufts` |
| `ureia` | gato | 20–50 mg/dL (l. 943) | 42–64 mg/dL | 15–32 mg/dL | `knoll-tufts` |
| `creatinina` | cão | 0,5–1,5 mg/dL (l. 944) | 0,5–1,8 mg/dL | 0,6–2 mg/dL | `knoll-tufts` |
| `creatinina` | gato | 0,8–2,4 mg/dL (l. 944) | 0,8–1,8 mg/dL | 0,9–2,1 mg/dL | `knoll-tufts` |
| `fosforo` | cão | 2,5–6 mg/dL (l. 945) | 2,6–6,2 mg/dL | 2,6–7,2 mg/dL | `knoll-tufts` |
| `fosforo` | gato | 3,1–7,5 mg/dL (l. 945) | 3,1–6,8 mg/dL | 3–6,3 mg/dL | `knoll-tufts` |
| `potassio` | cão | 3,6–5,5 mEq/L (l. 946) | 4–5,8 mEq/L | 3,9–5,6 mEq/L | `knoll-tufts` |
| `potassio` | gato | 3,5–5,8 mEq/L (l. 946) | 4–5,3 mEq/L | 3,6–5,4 mEq/L | `knoll-tufts` |
| `sodio` | cão | 140–154 mEq/L (l. 947) | 140–155 mEq/L | 143–154 mEq/L | `knoll-tufts` |
| `sodio` | gato | 149–162 mEq/L (l. 947) | 147–156 mEq/L | 149–162 mEq/L | `knoll-tufts` |
| `albumina` | cão | 2,6–3,3 g/dL (l. 948) | 2,6–3,3 g/dL | 2,8–4 g/dL | `knoll-tufts` |
| `albumina` | gato | 2,1–3,3 g/dL (l. 948) | 2,1–3,3 g/dL | 2,4–4 g/dL | `knoll-tufts` |
| `proteina_total` | cão | 5,4–7,1 g/dL (l. 949) | 5,4–7,1 g/dL | 5,5–7,8 g/dL | `knoll-tufts` |
| `proteina_total` | gato | 5,2–8,8 g/dL (l. 949) | 5,7–7,8 g/dL | 6–8,4 g/dL | `knoll-tufts` |
| `alt_tgp` | cão | 0–65 U/L (l. 951) | 10–125 U/L | 18–86 U/L | `knoll-tufts` |
| `alt_tgp` | gato | 0–75 U/L (l. 951) | 12–130 U/L | 29–145 U/L | `knoll-tufts` |
| `ast_tgo` | cão | 0–40 U/L (l. 952) | 10–88 U/L | 16–54 U/L | `knoll-tufts` |
| `ast_tgo` | gato | 0–40 U/L (l. 952) | 12–40 U/L | 12–42 U/L | `knoll-tufts` |

## Observações que pedem decisão clínica

Não afirmo qual valor está correto; registro o que os arquivos mostram.

1. **Ureia × nitrogênio ureico.** O documento de extração registra a linha de Knoll como "Ureia (BUN) 8–30 / 15–32 mg/dl" (`docs/clinical/referencias-laboratoriais-extracao-2026-08-30.md:111`), e a biblioteca a guarda sob a chave `ureia`. O catálogo do parser trata `bun` e `nitrogenio ureico` como sinônimos de `ureia` (`web/src/lib/lab/local-extraction/parameter-catalog.ts:41`). Se a tabela de Knoll se refere a nitrogênio ureico, a faixa não vale para ureia, e um laudo que reporte BUN seria lançado como ureia. Precisa de conferência na obra e de decisão.
2. **Plaquetas em escalas diferentes.** O SQL usa `×10³/µL` (200–500 / 180–550) e o TS legado usava `/µL` (175000–500000). Mesma grandeza, escalas com fator 1.000.
3. **VPM** não tem fonte localizada (declarado em `unsourced` na biblioteca); SQL e TS legado traziam números diferentes entre si.
4. **Série branca:** a biblioteca marca `requiresArbitration` onde Knoll e Thrall divergem.
5. **Espécie não resolvida no SQL** (apontado na auditoria clínica de 2026-08-23). *Errata de 2026-12-14 (tarefa D-11 do plano de conclusão; item 4 da seção 4 do pacote de assinatura da `ITER-001`):* este item dizia que o SQL usa espécie canina quando a espécie do paciente não é resolvida, o que vale só para a versão anterior da função (`supabase/migrations/20260823000300_pdf_lifecycle_and_populate.sql:102` e `:108-111`). Na definição vigente (`supabase/migrations/20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql:910-919`, a última migration que redefine `populate_exam_result_items`), pet não encontrado ou espécie fora de `canino`/`cao`/`cão`/`felino`/`gato` vira `outro`, com `ref_min` e `ref_max` nulos (`:960-969`) e `status_ref = 'indisponivel'` (`:974`). Nenhuma faixa ou valor muda com esta errata.

## Critério de Δ creatinina na IRA (decisão D2)

- **Decisão do dono (2026-12-01):** aumento de creatinina **≥ 0,3 mg/dL em até 48 h**.
- **Fonte citada no código:** "IRIS AKI Grading Guidelines 2026 (iris-kidney.com)", em `web/src/components/ferramentas/IRACalculator.tsx:29` (linha conferida em 2026-12-14; o texto de 2026-12-01 apontava `:25`). O documento da IRIS não foi consultado diretamente nesta story.
- **O que foi consultado:** busca na web em 2026-12-01 retornou duas reproduções da tabela IRIS AKI em artigos, ambas com a redação "≥ 0.3 mg/dL (≥ 26.4 µmol/l) within 48 hours": [PMC7152133, tabela 3](https://pmc.ncbi.nlm.nih.gov/articles/PMC7152133/table/t0015) e [PMC4584495, tabela 2](https://pmc.ncbi.nlm.nih.gov/articles/PMC4584495/table/tbl2). Li apenas o resumo devolvido pela busca, não os artigos completos. Recomenda-se conferência do dono no documento original da IRIS.
