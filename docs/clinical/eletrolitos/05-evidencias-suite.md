# 05 — Suíte automatizada e evidência: Reposição Eletrolítica

- **Story:** `HOMOL-001` (artefato 5; checklist §3 item 5). Refeito em 2026-12-03 (tarefa A-R1) para as regras da "Revisão clínica do dono após conferência das obras (2026-12-03)".
- **Motor:** `eletrolitos-1.0.0` · **Fontes:** `eletrolitos-fontes-PENDENTE`
- **Estado deste registro:** RASCUNHO. A evidência que vale para o termo é a da execução sobre o pacote **assinado** (Onda D, AC25: os hashes do termo têm de ser iguais aos daqui).

## Suítes

| Suíte | O que prova |
|---|---|
| `web/tests/unit/homologacao-eletrolitos.test.ts` | golden cases K01–K30, B01–B08, C01–C17 e I01–I03 contra o motor novo, com igualdade exata (bruto e exibido); fronteiras 2,0 / 2,5 / 3,0 / 3,5 / 4,9 / 5,0; igualdade ao teto (K15, K17); K⁺ do fluido-base; faixas do cálcio por espécie e apresentação; `blocked` sem número; propriedades (dobrar peso e vazão mantém a dose por kg; aumentar o K⁺ do fluido-base nunca reduz a dose; nenhuma saída negativa); estado do motor (`ELE_SUSPENSO`). P01–P08 na Onda F |
| `web/tests/unit/caracterizacao-eletrolitos-delta.test.ts` | os 39 casos antigos de potássio contra o motor novo (K⁺ do fluido-base 0), cada um "igual" ou classificado; os 15 de bicarbonato e 13 de cálcio listados como substituídos pelos golden |
| `web/tests/unit/caracterizacao-eletrolitos.test.ts` | linha de base congelada (85 casos, valores não editados) contra o código legado |
| `web/tests/unit/eletrolitos-form.test.ts` | leitor do formulário: vírgula decimal, malformado, cada limite preservado (I04) e o K⁺ do fluido-base (I05) |
| `web/tests/unit/engine-result.test.ts` | contrato `ClinicalEngineResult<T>` |
| `web/tests/unit/homologacao-eletrolitos-docs.test.ts` | estes artefatos: existência, cabeçalhos, campos do dono não preenchidos por agente, fontes com o status declarado pelo dono, ausência de regra revogada fora do `01` §7, termo com as 7 ressalvas, 04 × fixture, matriz × `ruleId` × código × golden |

## Execuções

Rascunho da Onda B (2026-12-03), ambiente local do @dev, Node v22.23.5. Não vale para o termo: a evidência do termo é a reexecução sobre o pacote assinado (Onda D).

| Comando (da raiz) | Resultado |
|---|---|
| `npm run lint` | sem erro |
| `npm run typecheck` | sem erro |
| `npm test` (testes unitários com piso de cobertura) | 823 testes, 823 passam, 0 falham; piso de cobertura OK |

Suítes desta homologação na execução acima:

| Suíte | Testes | Resultado |
|---|---:|---|
| `homologacao-eletrolitos.test.ts` | 14 | todos passam: K01–K30, B01–B08 e C01–C17 com igualdade exata; P01–P08 aguardam `calcularFosforoIV` (Onda F) |
| `caracterizacao-eletrolitos-delta.test.ts` | 3 | todos passam: 18 iguais, 6 P1, 3 TETO-BLOQUEIO, 11 D-T1a, 1 ORDEM-D-T2 (`01` §7.2); 28 substituídos |
| `caracterizacao-eletrolitos.test.ts` | linha de base legada | todos passam (85 casos, nenhum valor editado) |
| `eletrolitos-form.test.ts` | 11 | todos passam |
| `eletrolitos-state.test.ts` | 3 | todos passam (versões congeladas; estado `blocked`) |

Cobertura por arquivo (linhas / branches / funções; piso 95 / 90 / 100):

| Arquivo | Medido |
|---|---|
| `web/src/lib/reposicao-eletrolitica-calculator.ts` (motor novo) | 100 / 100 / 100 |
| `web/src/lib/reposicao-eletrolitica-legado.ts` (linha de base) | 100 / 100 / 100 |
| `web/src/lib/forms/eletrolitos-form.ts` | 100 / 100 / 100 |
| `web/src/lib/clinical/eletrolitos-state.ts` | 100 / 100 / 100 |
| `web/src/lib/clinical/eletrolitos-versions.ts` | 100 / 100 / sem função |
| `web/src/lib/clinical/engine-result.ts` | 100 / 100 / 100 |
