# 05 — Suíte automatizada e evidência: Reposição Eletrolítica

- **Story:** `HOMOL-001` (artefato 5; checklist §3 item 5). Refeito em 2026-12-03 (tarefa A-R1) para as regras da "Revisão clínica do dono após conferência das obras (2026-12-03)" e atualizado na Onda E (tarefa E5) com as respostas finais do dono.
- **Motor:** `eletrolitos-1.1.0` · **Fontes:** `eletrolitos-fontes-PENDENTE`
- **Estado deste registro:** RASCUNHO. A evidência que vale para o termo é a da execução sobre o pacote **assinado** (Onda D, AC25: os hashes do termo têm de ser iguais aos daqui).

## Suítes

| Suíte | O que prova |
|---|---|
| `web/tests/unit/homologacao-eletrolitos.test.ts` | os 88 golden (K01–K34, B01–B10, C01–C29, P01–P08 e I01–I07, onde se aplicam ao motor) contra o motor novo, com igualdade exata (bruto e exibido); fronteiras 2,0 / 2,5 / 3,0 / 3,5 / 4,9 / 5,0; igualdade ao teto (K15, K17); K⁺ do fluido-base; aviso > 60 mEq/L sobre o K total (K31 sem aviso, K32–K34 com aviso); BE com sinal (déficit = |BE|; zero, −0 e positivo bloqueiam `ELE_HC_BE_NAO_NEGATIVO`); total do bicarbonato; cálcio em mmol/L, volume truncado em 2 casas e apresentação sem escolha como entrada inválida (C29, I06); faixas do cálcio por espécie e apresentação; `blocked` sem número; propriedades (dobrar peso e vazão mantém a dose por kg; aumentar o K⁺ do fluido-base nunca reduz a dose; nenhuma saída negativa); estado do motor (`ELE_SUSPENSO`); fósforo P01–P08 executados pelo motor (Onda F), cortes 1,5 e 3,0, propriedade "taxa sempre 0,02 mmol/kg/h"; D-T2 sem tolerância (6 kg, 50 mL/h, 60 mEq/L dá exatamente 0,5 e não excede) |
| `web/tests/unit/caracterizacao-eletrolitos-delta.test.ts` | os 39 casos antigos de potássio contra o motor novo (K⁺ do fluido-base 0), cada um "igual" ou classificado; os 15 de bicarbonato e 13 de cálcio listados como substituídos pelos golden |
| `web/tests/unit/caracterizacao-eletrolitos.test.ts` | linha de base congelada (85 casos, valores não editados) contra o código legado |
| `web/tests/unit/eletrolitos-form.test.ts` | leitor do formulário: vírgula decimal, malformado, cada limite preservado (I04), o K⁺ do fluido-base (I05), seletores sem escolha ("Escolha uma das opções da lista", I06), base excess com "−" (U+2212) ou "-" (I07) e o volume do cálcio truncado em decimal exato |
| `web/tests/unit/eletrolitos-teto-exato.test.ts` | CLIN-ELE-01: veredito do teto do potássio (leitor → motor) contra um oráculo em aritmética racional exata escrito no teste: censo das 6.012 combinações com dose exatamente 0,5 (vazão de até 2 casas) e vizinhos ±0,01; todo peso de 0,5 a 200 kg × 5 faixas × fluido-base 0 a 10 na vizinhança da igualdade; vazões de 12 casas logo abaixo e acima; motor chamado direto com números. 0 divergência nos dois sentidos (antes da correção: 44 + 14 bloqueios de dose igual a 0,5, 30 liberações acima de 0,5 com vazões de 15 dígitos e 29 divergências na sonda direta). Rodada final: **ELE-K-08** (aviso > 60 mEq/L, estrito, em decimal exato) contra o oráculo em 35.016 combinações, 25.805 com aviso, 0 divergência; **ELE-CA-06** (volume truncado em 2 casas) contra o oráculo em 131.138 combinações, 0 divergência (`Math.floor` sobre o ponto flutuante erraria em 6.072); limites exatos da faixa do cálcio (ELE-CA-03, 18 casos) |
| `web/tests/unit/eletrolitos-decimal-exato.test.ts` | aritmética exata (`clinical/decimal-exato.ts`), inclusive `menorQue` e `textoTruncado` (trunca na direção do zero, nunca arredonda); PARSE-ELE-01 (o leitor recusa mais de 15 dígitos significativos ou número que não volta sem perda); UX-ELE-02 (nenhum número exibido em notação científica, de 1e-300 a 1e308, e leitor → motor → apresentação com magnitudes extremas) |
| `web/tests/unit/engine-result.test.ts` | contrato `ClinicalEngineResult<T>` |
| `web/tests/unit/eletrolitos-apresentacao.test.ts` | apresentação pura da interface (Onda C/F): cada texto é o do inventário do `01` §6 com o mesmo ID; todo código de aviso do motor tem texto; os golden de K, HCO₃⁻, Ca²⁺ e P formatados como na tela; estado `blocked` mostra só `ELE_SUSPENSO`; mudança de entrada limpa o resultado |
| `web/tests/unit/reposicao-eletrolitica-interface.test.ts` | HTML do componente novo renderizado no servidor com React real (harness `tests/unit/support/render/`): 4 abas e só a nota do magnésio; nenhum texto revogado ou contido (inclusive "NaHCO₃ 8,4%", "1 mEq/mL", "infusão separada", "bomba", "seringa"); seletores sem opção marcada (I06); aviso de responsabilidade `TXT-GER-08` (AC36) em todo primeiro render das 4 abas, fora dos painéis, e dentro de todo cartão de resultado e de bloqueio dos golden; rótulos, `Field`, grupos de opção sem escolha prévia; regiões vivas montadas e vazias antes do resultado; sem `action`/`method`; envio desabilitado até a hidratação; cartões de resultado e de bloqueio para todos os golden; contraste ≥ 4,5:1 nos dois temas medido com a cor e o fundo **efetivos** de cada trecho de texto do HTML (inclusive a regra global dos títulos h1–h4, A11Y-ELE-01) |
| `web/tests/unit/guardrails/reposicao-eletrolitica-interface.test.ts` | por AST/texto: nenhum arquivo de `src/` passa o estado ao motor; enquanto `ELETROLITOS_ESTADO` for `blocked`, nenhuma página, layout ou template alcança o componente, o motor ou a apresentação; sem rede, armazenamento, analytics, cookie nem console; limpeza do resultado a cada mudança (mutação 9); sem `type="number"` nem texto literal no JSX; AC36: 3 usos incondicionais do aviso de responsabilidade, nenhum dentro do painel, sem padrão que o esconda (`hidden`, `sr-only`, `aria-hidden`, `&&`) |
| `web/tests/e2e/reposicao-eletrolitica-axe-html.spec.ts` | decisão C0/D-T5 do @qa (2), grupo `public`: axe WCAG 2.x A/AA sobre o HTML do servidor do componente (renderizado por `tests/unit/support/render/estados-eletrolitos.ts`) com o CSS que o build serve para a rota contida, nos 2 temas, em 15 estados (primeiro render das 4 abas com o aviso de responsabilidade, 5 resultados, 6 bloqueios, inclusive B07, C28 e C29); confere também que a rota continua contida. Complementa, não substitui, o spec autenticado |
| `web/tests/e2e/reposicao-eletrolitica-autenticado.spec.ts` | AC24 (b), grupo `authenticated-local`, **dormente**: pula enquanto o estado for `blocked` ou sem credencial vet; execução [Dono/@qa] antes da Onda D |
| `web/tests/unit/homologacao-eletrolitos-docs.test.ts` | estes artefatos: existência, cabeçalhos, campos do dono não preenchidos por agente, fontes com o status declarado pelo dono, ausência de regra revogada fora do `01` §7, termo com as 7 ressalvas aceitas pela resposta 17 (justificativa do dono), 04 × fixture (88), fatores 9,3/27,2 e "1 mEq/mL" só como pergunta pendente, matriz × `ruleId` × código × golden |

## Execuções

Rascunho das Ondas B, C e F (2026-12-03), ambiente local do @dev, Node v22.23.5. Não vale para o termo: a evidência do termo é a reexecução sobre o pacote assinado (Onda D).

| Comando (da raiz) | Resultado |
|---|---|
| `npm run lint` | sem erro |
| `npm run typecheck` | sem erro |
| `npm test` (testes unitários com piso de cobertura) | 848 testes, 848 passam, 0 falham; piso de cobertura OK (`src/lib/**` 92,84 / 92,53 / 94,56) |

Correções do QA gate parcial (2026-12-03, mesmo ambiente): `npm run lint` e `npm run typecheck` sem erro; `npm test` 860 testes, 860 passam, 0 falham; piso OK (`src/lib/**` 92,94 / 92,64 / 94,67); `homologacao-eletrolitos.test.ts` 18/18 sem nenhum valor de fixture editado; `eletrolitos-teto-exato.test.ts` 5/5; `eletrolitos-decimal-exato.test.ts` 7/7; `reposicao-eletrolitica-interface.test.ts` 8/8; `reposicao-eletrolitica-axe-html.spec.ts` 3/3 (Chromium 1243 local, build com env de placeholder: 0 violações nos 12 estados, claro e escuro). Auditoria de dependências: `npm --prefix web run check:audit` (o script não existe na raiz).

Onda E (respostas finais do dono, 2026-12-03, mesmo ambiente, tarefas E0–E5): `npm run lint` e `npm run typecheck` sem erro; `npm test` 873 testes, 873 passam, 0 falham; piso OK (`src/lib/**` 93,01 / 92,70 / 94,70). Os 88 golden passam com igualdade exata (bruto e exibido) sem nenhum valor da fixture divergente da story. Tarefa E6 (mesmo ambiente): `npm run build` sem erro (env de placeholder do Supabase, sem credencial); E2E grupo `public` com Chromium 1243 local (config local não versionada, `--trace off`, servidor de produção): **160 passam, 4 pulados (autenticados), 1 falha intermitente** fora desta story (`iris-unificada.spec.ts` CLIN-007, região viva lida antes de atualizar), que passou 3 de 3 vezes na reexecução isolada; `reposicao-eletrolitica-axe-html.spec.ts` 3/3: **0 violações nos 15 estados, claro e escuro**, e a rota continua contida; `seo-metadata` (rota fora da indexação) e `tools-functional` (rota contida) passam.

Suítes desta homologação na execução da Onda E:

| Suíte | Testes | Resultado |
|---|---:|---|
| `homologacao-eletrolitos.test.ts` | 20 | todos passam: K01–K34, B01–B10, C01–C29 e P01–P08 com igualdade exata; D-T2 sem tolerância |
| `caracterizacao-eletrolitos-delta.test.ts` | 3 | todos passam: 19 iguais, 6 P1, 3 TETO-BLOQUEIO, 11 D-T1a, 0 ORDEM-D-T2 (`01` §7.2); 28 substituídos (B01–B10 e C01–C29 como referência) |
| `caracterizacao-eletrolitos.test.ts` | 12 | todos passam (linha de base legada, 85 casos, nenhum valor editado) |
| `eletrolitos-form.test.ts` | 11 | todos passam |
| `eletrolitos-state.test.ts` | 3 | todos passam (versões congeladas `eletrolitos-1.1.0`; estado `blocked`) |
| `eletrolitos-apresentacao.test.ts` | 8 | todos passam |
| `eletrolitos-teto-exato.test.ts` | 9 | todos passam (teto, ELE-K-08, ELE-CA-06, ELE-CA-03) |
| `eletrolitos-decimal-exato.test.ts` | 8 | todos passam |
| `reposicao-eletrolitica-interface.test.ts` | 12 | todos passam |
| `guardrails/reposicao-eletrolitica-interface.test.ts` | 6 | todos passam |
| `homologacao-eletrolitos-docs.test.ts` | 14 | todos passam |
| `engine-result.test.ts` | 5 | todos passam |

Cobertura por arquivo (linhas / branches / funções; piso 95 / 90 / 100):

| Arquivo | Medido |
|---|---|
| `web/src/lib/reposicao-eletrolitica-calculator.ts` (motor novo) | 100 / 100 / 100 |
| `web/src/lib/reposicao-eletrolitica-legado.ts` (linha de base) | 100 / 100 / 100 |
| `web/src/lib/forms/eletrolitos-form.ts` | 100 / 98,84 / 100 |
| `web/src/lib/clinical/eletrolitos-state.ts` | 100 / 100 / 100 |
| `web/src/lib/clinical/eletrolitos-versions.ts` | 100 / 100 / sem função |
| `web/src/lib/clinical/engine-result.ts` | 100 / 100 / 100 |
| `web/src/lib/clinical/eletrolitos-apresentacao.ts` (piso novo 95 / 90 / 100) | 100 / 100 / 100 |
| `web/src/lib/clinical/decimal-exato.ts` (piso novo 95 / 90 / 100) | 100 / 98,21 / 100 |
| `web/src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx` (sem piso; só o HTML do servidor é executado, os handlers são provados pela apresentação e pelos guardrails) | 84,93 / 97,22 / 60,00 |
