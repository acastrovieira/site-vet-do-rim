# 08 — Termo de homologação: Reposição Eletrolítica

Status: AGUARDANDO ASSINATURA

- **Story:** `HOMOL-001` (artefato 8; checklist §3 item 8 e §4). Refeito em 2026-12-03 (tarefa A-R1) com as regras da "Revisão clínica do dono após conferência das obras (2026-12-03)" e atualizado na Onda E (tarefa E5) com as respostas finais do dono (`respostas-do-dono-2026-12-03-rodada-final.md`). Escopo e exclusões revistos em 2026-12-04 pela `HOMOL-001.2` (complementos com o material do dono de 2026-12-03); assinatura continua PENDENTE.
- **Versão do motor:** `eletrolitos-1.2.2` (a `eletrolitos-1.1.0` e a `eletrolitos-1.2.0` nunca foram assinadas; sobre a `eletrolitos-1.2.1` o dono declarou em 2026-12-04 "Aprovado o texto por mim e assinado os casos", e ela foi substituída pela 1.2.2 antes de ir ao ar, pela revogação da faixa do K⁺ do fluido-base; a 1.2.2 precisa da confirmação do dono sobre essa diferença; a declaração não substitui a assinatura do §4; a assinatura vale só para esta versão; qualquer mudança de regra, texto ou arredondamento gera nova versão e nova assinatura, AC11)
- **sourceSetVersion:** `eletrolitos-fontes-PENDENTE`
- **Commit do pacote:** [PREENCHER NA ONDA D]
- **Data:** [PREENCHER NA ONDA D]
- **Estado a liberar:** `pilot`
- **Acesso:** só veterinário logado, `VetOnlyGate`, como a IRA (resposta 13 do dono, 2026-12-03, "Só veterinário logado")
- **Indexação:** ao reativar, sai o `noindex` e a página entra no sitemap (resposta 14 do dono, 2026-12-03, "Indexar já")
- **Suspensão de emergência:** constante versionada `ELETROLITOS_ESTADO`, por novo deploy (resposta 15 do dono, 2026-12-03, "Por novo deploy"); canal público de suporte declarado pelo dono: contato@vetdorim.com.br, no rodapé do site (material de 2026-12-04, item 6); e-mail de suporte informado pelo dono em 2026-12-04: anderflowlabs@gmail.com ("o e-mail do suport e anderflowlabs@gmail.com"); qual dos dois aparece ao usuário e qual recebe o incidente, função de quem responde e plantão PENDENTES DO DONO (`09` §2)
- **Aviso de responsabilidade (AC36, `TXT-GER-08`, proposta — PENDENTE de aprovação do dono):** fixo em todas as abas e em todo cartão de resultado e de bloqueio: "As doses e os cálculos desta ferramenta são uma recomendação, não uma prescrição. Exigem supervisão e podem ser ajustados pelo clínico. A responsabilidade final é do médico veterinário responsável pela prescrição e pelo uso da ferramenta."
- **Módulos liberados (AC37):** [PREENCHER NA ONDA D] (candidatos: potássio, bicarbonato, cálcio, fósforo IV; só entra o módulo com fonte completa marcada pelo dono no `02` e no `06`; a lista é a mesma da constante versionada lida pelo componente e pelo guardrail AC28)
- conferência pessoal das fontes: PENDENTE
- verificação da implementação do potássio e dos limites no código pelo dono: PENDENTE

A segunda linha vem da frase final do dono na revisão (item 5): "A implementação da P3 e os demais limites no código ainda precisam ser verificados antes da reativação." Só o dono troca `PENDENTE` por data, depois de ver a evidência do @qa (golden regenerados pelo motor; constantes e limites do motor e do leitor listados contra a revisão).

## 1. Escopo exato

**Homologa:** K⁺ pela tabela 5-2 com teto único de 0,5 mEq/kg/h sobre o K total (K⁺ do fluido-base + KCl), excedeu → bloqueio sem números, bloqueio a partir de K⁺ 5,0 mEq/L, aviso de diurese e função renal e aviso de concentração sempre que o K total na bolsa passar de 60 mEq/L (decisão clínica do dono (2026-12-04, resposta "1 a"), sem fonte bibliográfica, com o texto atual); HCO₃⁻ pelo base excess com sinal (déficit = |BE|; zero ou positivo bloqueia; 0,3 × peso × déficit), extremos 25%–50% e o total da fórmula identificado como total, não como dose; Ca²⁺ IV inicial por espécie e apresentação com cálcio ionizado obrigatório em mmol/L, fora da faixa bloqueia nos dois sentidos, volume com 2 casas truncado, sem cloreto no gato; P IV com fósforo sérico < 1,5 mg/dL a 0,02 mmol/kg/h por 6 h; aviso fixo de responsabilidade. **Complementos da `HOMOL-001.2` (motor `eletrolitos-1.2.0`):** lista de soluções-base que só preenche o K⁺ do fluido-base (cinco soluções Fresenius Kabi Brasil); pergunta obrigatória sobre fosfato de potássio na aba de potássio, com o K⁺ do fosfato VMG somado no teto e aviso de total incompleto para outro produto; NaHCO₃ 8,4% em mL (faixa de 25% a 50% e total, em linhas separadas) e diluição opcional de cada dose (25% e 50%) em dois campos ligados; mg de cálcio elementar só do gluconato de cálcio 10%; texto de tempo de infusão do BSAVA no cálcio (gluconato cão e gato; cloreto cão), sem o aviso antigo de ECG; fosfato VMG em mL e mL/h, K⁺ fornecido e diluição opcional em dois campos ligados; faixas de digitação com confirmação (BE, cálcio ionizado, fósforo sérico; o K⁺ do fluido-base não tem faixa desde a `eletrolitos-1.2.2`, decisão do dono de 2026-12-04), BE com uma casa e fósforo com sinal recusado; `TXT-P-02` novo.

**Exclui:** magnésio; fósforo 0,045 mmol/kg/h ("grave"); cálcio elementar do cloreto de cálcio 10% e Plasma-Lyte 148 (referência incompleta, pergunta 1 da `HOMOL-001.2`); reposição subsequente de cálcio; opções de reajuste do potássio; bomba separada de potássio e soma de outras infusões (`HOMOL-001.1`); qualquer regra de diluição (quando diluir, diluente, proporção); cálcio na cardiotoxicidade por hipercalemia (escopo novo); textos antigos conferidos; Fluidoterapia; Dieta renal.

Documentos do pacote: `01-especificacao-clinica.md` a `09-plano-monitoramento-rollback.md` nesta pasta.

## 2. Hashes do pacote (sha256; AC25)

Preenchidos na Onda D por `web/scripts/hash-pacote-homologacao.mjs`; devem ser iguais aos registrados em `05-evidencias-suite.md`. Além da lista do AC25, entram o estado versionado (`eletrolitos-state.ts`), a apresentação com os textos da tela (`eletrolitos-apresentacao.ts`) e a aritmética exata do veredito do teto e da leitura sem perda (`decimal-exato.ts`), pelos achados DOC-ELE-03 e CLIN-ELE-01 do QA gate parcial (a redação do AC25 é do @po); e, desde a `HOMOL-001.2`, o catálogo de produtos, soluções e faixas (`eletrolitos-produtos.ts`).

| Arquivo | sha256 |
|---|---|
| `docs/clinical/eletrolitos/01-especificacao-clinica.md` | [PREENCHER NA ONDA D] |
| `docs/clinical/eletrolitos/02-registro-de-fontes.md` | [PREENCHER NA ONDA D] |
| `docs/clinical/eletrolitos/03-matriz-inputs-regras-bloqueios.md` | [PREENCHER NA ONDA D] |
| `docs/clinical/eletrolitos/04-golden-cases.md` | [PREENCHER NA ONDA D] |
| `web/tests/unit/support/homologacao/eletrolitos.golden.ts` | [PREENCHER NA ONDA D] |
| `web/src/lib/reposicao-eletrolitica-calculator.ts` | [PREENCHER NA ONDA D] |
| `web/src/lib/clinical/engine-result.ts` | [PREENCHER NA ONDA D] |
| `web/src/lib/clinical/eletrolitos-versions.ts` | [PREENCHER NA ONDA D] |
| `web/src/lib/clinical/eletrolitos-state.ts` | [PREENCHER NA ONDA D] |
| `web/src/lib/clinical/eletrolitos-apresentacao.ts` | [PREENCHER NA ONDA D] |
| `web/src/lib/clinical/decimal-exato.ts` | [PREENCHER NA ONDA D] |
| `web/src/lib/clinical/eletrolitos-produtos.ts` | [PREENCHER NA ONDA D] |
| `web/src/lib/forms/eletrolitos-form.ts` | [PREENCHER NA ONDA D] |
| `web/src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx` | [PREENCHER NA ONDA D] |

## 3. Ressalvas ao plano de revalidação (uma linha cada; nenhuma muda o cálculo)

O dono aceitou as 7 ressalvas na rodada final (resposta 17, "Aceito todas"); a coluna "Aceita" transcreve essa resposta. A justificativa de cada uma e a assinatura do termo continuam do dono.

| # | Ressalva | Aceita (sim/não) | Justificativa do dono |
|---|---|---|---|
| 1 | Potássio: o plano (§3 `:40`) bloqueia com função renal/diurese não avaliadas; a decisão P2 **só avisa** | sim (resposta 17 do dono, 2026-12-03, "Aceito todas") | [PREENCHER — DONO] |
| 2 | Bicarbonato: o plano (§3 `:41`) exige gasometria/contexto, amostra com data, alvo homologado, perfusão, ventilação, sódio e causa provável; a decisão usa o déficit de base da gasometria, sem data da amostra, perfusão, ventilação, sódio nem causa | sim (resposta 17 do dono, 2026-12-03, "Aceito todas") | [PREENCHER — DONO] |
| 3 | Cálcio: o plano (§3 `:42`) exige indicação, monitoramento e limite do produto; a decisão exige o cálcio ionizado **sem corte** (não julga a indicação), traz limites por espécie e produto e só **avisa** a monitorização eletrocardiográfica | sim (resposta 17 do dono, 2026-12-03, "Aceito todas") | [PREENCHER — DONO] |
| 4 | Potássio: o plano (§3 `:40`, K-06) exige bomba de infusão e monitoramento; não exigidos | sim (resposta 17 do dono, 2026-12-03, "Aceito todas") | [PREENCHER — DONO] |
| 5 | Fósforo: o plano (§3 `:43`) exige função renal, unidade, plano de monitoramento, cálcio e magnésio; a decisão exige só o fósforo medido e só avisa a contraindicação | sim (resposta 17 do dono, 2026-12-03, "Aceito todas") | [PREENCHER — DONO] |
| 6 | Fontes: o plano (§6 `:184`) exige URL primária e checksum; as fontes são impressas | sim (resposta 17 do dono, 2026-12-03, "Aceito todas") | [PREENCHER — DONO] |
| 7 | Potássio: a tabela 5-2 inclui 5,0 na faixa 3,6–5,0; a P1 bloqueia 5,0 | sim (resposta 17 do dono, 2026-12-03, "Aceito todas") | [PREENCHER — DONO] |

## 4. Assinatura (checklist §4)

- **Clínico e Administrador responsável (Nefrologia / Governança Clínica e Técnica):**
  - Nome / CRMV: `________________________________________` · Data: `____/____/______` · Commit / Versão: `______________` · Assinatura: `____________________`

Sem esta assinatura, sem a conferência das fontes marcada no `02`, sem os golden cases assinados no `04`, sem os textos da tela aprovados no `01` §6 (inclusive o aviso de responsabilidade), sem o canal de incidente, o plantão e o runbook do `09` e sem a verificação do item 5 registrada acima, a página continua contida: o teste `web/tests/unit/guardrails/homologacao-liberacao.test.ts` (Onda D, AC28) impede a reativação.
