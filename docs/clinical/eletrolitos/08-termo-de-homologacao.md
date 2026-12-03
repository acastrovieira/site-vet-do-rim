# 08 — Termo de homologação: Reposição Eletrolítica

Status: AGUARDANDO ASSINATURA

- **Story:** `HOMOL-001` (artefato 8; checklist §3 item 8 e §4)
- **Versão do motor:** `eletrolitos-1.0.0`
- **sourceSetVersion:** `eletrolitos-fontes-PENDENTE`
- **Commit do pacote:** [PREENCHER NA ONDA D]
- **Data:** [PREENCHER NA ONDA D]
- **Estado a liberar:** `pilot` (D-acesso: [PREENCHER — DONO]; recomendação da story: só veterinários logados, `VetOnlyGate`)
- **Indexação:** [PREENCHER — DONO] (padrão da story: `noindex` e fora do sitemap durante o piloto)
- conferência pessoal das fontes: PENDENTE

## 1. Escopo exato

Homologa: potássio (K⁺, com bloqueio a partir de 5,0 mEq/L e tetos graduados por faixa), bicarbonato (HCO₃⁻, como está), cálcio (Ca²⁺, gluconato 10% ou cloreto 10%, como está) e fósforo IV só com fósforo sérico < 1,5 mg/dL, a 0,02 mmol/kg/h por 6 h.

**Exclui:** magnésio; fósforo 0,045 mmol/kg/h ("grave"); Fluidoterapia; Dieta renal.

Documentos do pacote: `01-especificacao-clinica.md` a `09-plano-monitoramento-rollback.md` nesta pasta.

## 2. Hashes do pacote (sha256; AC25)

Preenchidos na Onda D por `web/scripts/hash-pacote-homologacao.mjs`; devem ser iguais aos registrados em `05-evidencias-suite.md`.

| Arquivo | sha256 |
|---|---|
| `docs/clinical/eletrolitos/01-especificacao-clinica.md` | [PREENCHER NA ONDA D] |
| `docs/clinical/eletrolitos/03-matriz-inputs-regras-bloqueios.md` | [PREENCHER NA ONDA D] |
| `docs/clinical/eletrolitos/04-golden-cases.md` | [PREENCHER NA ONDA D] |
| `web/tests/unit/support/homologacao/eletrolitos.golden.ts` | [PREENCHER NA ONDA D] |
| `web/src/lib/reposicao-eletrolitica-calculator.ts` | [PREENCHER NA ONDA D] |
| `web/src/lib/clinical/engine-result.ts` | [PREENCHER NA ONDA D] |
| `web/src/lib/clinical/eletrolitos-versions.ts` | [PREENCHER NA ONDA D] |
| `web/src/lib/forms/eletrolitos-form.ts` | [PREENCHER NA ONDA D] |
| `web/src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx` | [PREENCHER NA ONDA D] |

## 3. Ressalvas ao plano de revalidação (uma linha cada; nenhuma muda o cálculo)

| # | Ressalva | Aceita (sim/não) | Justificativa do dono |
|---|---|---|---|
| 1 | Potássio: o plano (§3 `:40`) bloqueia com função renal/diurese não avaliadas; decisão P2 é **só avisar** | [PREENCHER — DONO] | [PREENCHER — DONO] |
| 2 | Bicarbonato: o plano (§3 `:41`) exige gasometria/contexto, amostra com data, alvo homologado, perfusão, ventilação, sódio e causa provável; decisão é reativar **como está** | [PREENCHER — DONO] | [PREENCHER — DONO] |
| 3 | Cálcio: o plano (§3 `:42`) exige indicação, monitoramento e limite específico do produto; decisão é reativar **como está** | [PREENCHER — DONO] | [PREENCHER — DONO] |
| 4 | Potássio: o plano (§3 `:40`, K-06) exige bomba de infusão e monitoramento; não há esses campos | [PREENCHER — DONO] | [PREENCHER — DONO] |
| 5 | Fósforo: o plano (§3 `:43`) bloqueia sem função renal, fósforo medido, unidade e plano de monitoramento e pede cálcio e magnésio; decisão exige só o fósforo medido e **só avisa** sobre oligúria/hipercalcemia | [PREENCHER — DONO] | [PREENCHER — DONO] |
| 6 | Fontes: o plano (§6 `:184`) exige URL primária direta e checksum; as fontes informadas são livro e revista impressos, sem URL | [PREENCHER — DONO] | [PREENCHER — DONO] |

## 4. Assinatura (checklist §4)

- **Clínico e Administrador responsável (Nefrologia / Governança Clínica e Técnica):**
  - Nome / CRMV: `________________________________________` · Data: `____/____/______` · Commit / Versão: `______________` · Assinatura: `____________________`

Sem esta assinatura, sem a conferência das fontes marcada no `02` e sem os golden cases assinados no `04`, a página continua contida: o teste `web/tests/unit/guardrails/homologacao-liberacao.test.ts` (Onda D, AC28) impede a reativação.
