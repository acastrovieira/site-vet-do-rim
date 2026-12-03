# 05 — Suíte automatizada e evidência: Reposição Eletrolítica

- **Story:** `HOMOL-001` (artefato 5; checklist §3 item 5). Refeito em 2026-12-03 (tarefa A-R1) para as regras da "Revisão clínica do dono após conferência das obras (2026-12-03)".
- **Motor:** `eletrolitos-1.0.0` · **Fontes:** `eletrolitos-fontes-PENDENTE`
- **Estado deste registro:** RASCUNHO. A evidência que vale para o termo é a da execução sobre o pacote **assinado** (Onda D, AC25: os hashes do termo têm de ser iguais aos daqui).

## Suítes

| Suíte | O que prova |
|---|---|
| `web/tests/unit/homologacao-eletrolitos.test.ts` | golden cases K01–K30, B01–B08, C01–C17 e I01–I03 contra o motor novo, com igualdade exata (bruto e exibido); fronteiras 2,0 / 2,5 / 3,0 / 3,5 / 4,9 / 5,0; igualdade ao teto (K15, K17); K⁺ do fluido-base; faixas do cálcio por espécie e apresentação; `blocked` sem número; propriedades (dobrar peso e vazão mantém a dose por kg; aumentar o K⁺ do fluido-base nunca reduz a dose; nenhuma saída negativa); estado do motor (`ELE_SUSPENSO`); fósforo P01–P08 executados pelo motor (Onda F), cortes 1,5 e 3,0, propriedade "taxa sempre 0,02 mmol/kg/h"; D-T2 sem tolerância (6 kg, 50 mL/h, 60 mEq/L dá exatamente 0,5 e não excede) |
| `web/tests/unit/caracterizacao-eletrolitos-delta.test.ts` | os 39 casos antigos de potássio contra o motor novo (K⁺ do fluido-base 0), cada um "igual" ou classificado; os 15 de bicarbonato e 13 de cálcio listados como substituídos pelos golden |
| `web/tests/unit/caracterizacao-eletrolitos.test.ts` | linha de base congelada (85 casos, valores não editados) contra o código legado |
| `web/tests/unit/eletrolitos-form.test.ts` | leitor do formulário: vírgula decimal, malformado, cada limite preservado (I04) e o K⁺ do fluido-base (I05) |
| `web/tests/unit/engine-result.test.ts` | contrato `ClinicalEngineResult<T>` |
| `web/tests/unit/eletrolitos-apresentacao.test.ts` | apresentação pura da interface (Onda C/F): cada texto é o do inventário do `01` §6 com o mesmo ID; todo código de aviso do motor tem texto; os golden de K, HCO₃⁻, Ca²⁺ e P formatados como na tela; estado `blocked` mostra só `ELE_SUSPENSO`; mudança de entrada limpa o resultado |
| `web/tests/unit/reposicao-eletrolitica-interface.test.ts` | HTML do componente novo renderizado no servidor com React real (harness `tests/unit/support/render/`): 4 abas e só a nota do magnésio; nenhum texto revogado ou contido; rótulos, `Field`, grupos de opção sem escolha prévia; regiões vivas montadas e vazias antes do resultado; sem `action`/`method`; envio desabilitado até a hidratação; cartões de resultado e de bloqueio para todos os golden; contraste ≥ 4,5:1 nos dois temas |
| `web/tests/unit/guardrails/reposicao-eletrolitica-interface.test.ts` | por AST/texto: nenhum arquivo de `src/` passa o estado ao motor; enquanto `ELETROLITOS_ESTADO` for `blocked`, nenhuma página, layout ou template alcança o componente, o motor ou a apresentação; sem rede, armazenamento, analytics, cookie nem console; limpeza do resultado a cada mudança (mutação 9); sem `type="number"` nem texto literal no JSX |
| `web/tests/e2e/reposicao-eletrolitica-autenticado.spec.ts` | AC24 (b), grupo `authenticated-local`, **dormente**: pula enquanto o estado for `blocked` ou sem credencial vet; execução [Dono/@qa] antes da Onda D |
| `web/tests/unit/homologacao-eletrolitos-docs.test.ts` | estes artefatos: existência, cabeçalhos, campos do dono não preenchidos por agente, fontes com o status declarado pelo dono, ausência de regra revogada fora do `01` §7, termo com as 7 ressalvas, 04 × fixture, matriz × `ruleId` × código × golden |

## Execuções

Rascunho das Ondas B, C e F (2026-12-03), ambiente local do @dev, Node v22.23.5. Não vale para o termo: a evidência do termo é a reexecução sobre o pacote assinado (Onda D).

| Comando (da raiz) | Resultado |
|---|---|
| `npm run lint` | sem erro |
| `npm run typecheck` | sem erro |
| `npm test` (testes unitários com piso de cobertura) | 848 testes, 848 passam, 0 falham; piso de cobertura OK (`src/lib/**` 92,84 / 92,53 / 94,56) |

Suítes desta homologação na execução acima:

| Suíte | Testes | Resultado |
|---|---:|---|
| `homologacao-eletrolitos.test.ts` | 18 | todos passam: K01–K30, B01–B08, C01–C17 e P01–P08 com igualdade exata; D-T2 sem tolerância |
| `caracterizacao-eletrolitos-delta.test.ts` | 3 | todos passam: 19 iguais, 6 P1, 3 TETO-BLOQUEIO, 11 D-T1a, 0 ORDEM-D-T2 (caso de 6 kg / 50 mL/h resolvido pela reordenação, 01 §3) (`01` §7.2); 28 substituídos |
| `caracterizacao-eletrolitos.test.ts` | linha de base legada | todos passam (85 casos, nenhum valor editado) |
| `eletrolitos-form.test.ts` | 11 | todos passam |
| `eletrolitos-state.test.ts` | 3 | todos passam (versões congeladas; estado `blocked`) |
| `eletrolitos-apresentacao.test.ts` | 8 | todos passam |
| `reposicao-eletrolitica-interface.test.ts` | 8 | todos passam |
| `guardrails/reposicao-eletrolitica-interface.test.ts` | 5 | todos passam |

Cobertura por arquivo (linhas / branches / funções; piso 95 / 90 / 100):

| Arquivo | Medido |
|---|---|
| `web/src/lib/reposicao-eletrolitica-calculator.ts` (motor novo) | 100 / 100 / 100 |
| `web/src/lib/reposicao-eletrolitica-legado.ts` (linha de base) | 100 / 100 / 100 |
| `web/src/lib/forms/eletrolitos-form.ts` | 100 / 100 / 100 |
| `web/src/lib/clinical/eletrolitos-state.ts` | 100 / 100 / 100 |
| `web/src/lib/clinical/eletrolitos-versions.ts` | 100 / 100 / sem função |
| `web/src/lib/clinical/engine-result.ts` | 100 / 100 / 100 |
| `web/src/lib/clinical/eletrolitos-apresentacao.ts` (piso novo 95 / 90 / 100) | 100 / 100 / 100 |
| `web/src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx` (sem piso; só o HTML do servidor é executado, os handlers são provados pela apresentação e pelos guardrails) | 82,71 / 96,97 / 58,97 |
