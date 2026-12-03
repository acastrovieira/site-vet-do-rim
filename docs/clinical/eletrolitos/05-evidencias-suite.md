# 05 — Suíte automatizada e evidência: Reposição Eletrolítica

- **Story:** `HOMOL-001` (artefato 5; checklist §3 item 5)
- **Motor:** `eletrolitos-1.0.0` · **Fontes:** `eletrolitos-fontes-PENDENTE`
- **Estado deste registro:** RASCUNHO. A evidência que vale para o termo é a da execução sobre o pacote **assinado** (Onda D, AC25: os hashes do termo têm de ser iguais aos daqui).

## Suítes

| Suíte | O que prova |
|---|---|
| `web/tests/unit/homologacao-eletrolitos.test.ts` | golden cases K01–K23, B01–B07, C01–C07 e I01–I03 contra o motor, com igualdade exata (valor exibido e bruto); fronteiras de faixa; igualdade ao teto; `blocked` sem número; propriedades (peso × 2 dobra o absoluto e mantém o por-kg; monotonicidade do déficit; nenhuma saída negativa); estado do motor (`ELE_SUSPENSO`) |
| `web/tests/unit/caracterizacao-eletrolitos-delta.test.ts` | os 39 + 15 + 13 casos antigos de potássio, bicarbonato e cálcio contra o motor novo; todo caso que muda está classificado (P1, P3, D-T1a) |
| `web/tests/unit/caracterizacao-eletrolitos.test.ts` | linha de base congelada (85 casos, valores não editados) contra o código contido |
| `web/tests/unit/eletrolitos-form.test.ts` | leitor do formulário: vírgula decimal, malformado e cada limite preservado (I04) |
| `web/tests/unit/engine-result.test.ts` | contrato `ClinicalEngineResult<T>` |
| `web/tests/unit/homologacao-eletrolitos-docs.test.ts` | estes 9 artefatos: existência, cabeçalhos, campos do dono não preenchidos por agente, matriz × `ruleId` × código × teste |

## Execuções

_(Onda B: comando, versão do Node, resultado e hashes; ver abaixo quando preenchido.)_
