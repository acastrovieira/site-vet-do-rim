# 05 — Suíte automatizada e evidência: Reposição Eletrolítica

- **Story:** `HOMOL-001` (artefato 5; checklist §3 item 5). Refeito em 2026-12-03 (tarefa A-R1) para as regras da "Revisão clínica do dono após conferência das obras (2026-12-03)" e atualizado na Onda E (tarefa E5) com as respostas finais do dono. Atualizado em 2026-12-04 com a suíte da `HOMOL-001.2` (63 golden candidatos, mutações do AC21 e hash do pacote em rascunho) e, no mesmo dia, com o `*apply-qa-fixes` (`eletrolitos-1.2.1`: DIL-ELE-01, TEST-ELE-03 e A11Y-ELE-04 do QA gate; 70 candidatos); e com o `*apply-qa-fixes` da iteração 2 do QA (TEST-ELE-08, QA-ELE-09 e DOC-ELE-09; sem mudança de regra, mesmo motor).
- **Motor:** `eletrolitos-1.2.2` · **Fontes:** `eletrolitos-fontes-PENDENTE`
- **Estado deste registro:** RASCUNHO. A evidência que vale para o termo é a da execução sobre o pacote **assinado** (Onda D, AC25: os hashes do termo têm de ser iguais aos daqui).

## Suítes

| Suíte | O que prova |
|---|---|
| `web/tests/unit/homologacao-eletrolitos.test.ts` | os 88 golden (K01–K34, B01–B10, C01–C29, P01–P08 e I01–I07, onde se aplicam ao motor) contra o motor novo, com igualdade exata (bruto e exibido); fronteiras 2,0 / 2,5 / 3,0 / 3,5 / 4,9 / 5,0; igualdade ao teto (K15, K17); K⁺ do fluido-base; aviso > 60 mEq/L sobre o K total (K31 sem aviso, K32–K34 com aviso); BE com sinal (déficit = |BE|; zero, −0 e positivo bloqueiam `ELE_HC_BE_NAO_NEGATIVO`); total do bicarbonato; cálcio em mmol/L, volume truncado em 2 casas e apresentação sem escolha como entrada inválida (C29, I06); faixas do cálcio por espécie e apresentação; `blocked` sem número; propriedades (dobrar peso e vazão mantém a dose por kg; aumentar o K⁺ do fluido-base nunca reduz a dose; nenhuma saída negativa); estado do motor (`ELE_SUSPENSO`); fósforo P01–P08 executados pelo motor (Onda F), cortes 1,5 e 3,0, propriedade "taxa sempre 0,02 mmol/kg/h"; D-T2 sem tolerância (6 kg, 50 mL/h, 60 mEq/L dá exatamente 0,5 e não excede) |
| `web/tests/unit/homologacao-eletrolitos-1-2.test.ts` | `HOMOL-001.2`: os 70 golden candidatos (F, PM, DL, KF, CE, BM, FX, TX, HD; 63 da 1.2.0 e 7 da 1.2.1) conferidos pelo motor, pelo leitor ou pela apresentação com igualdade exata, um verificador por ID e nenhum assinado; resposta "Não" = resultado da 1.1.0 nos 34 golden de potássio; K⁺ do fosfato nunca reduz a dose e o veredito segue a forma sem divisão (K01 + 0,55 mmol/h = teto; 0,56 bloqueia); sem produto, nada de mL, mg ou K⁺; mg de Ca elementar pelo volume exato; diluição de cada dose do bicarbonato e do fosfato; dois campos ligados com os casos do dono (dose 5 mL: total 20 → diluente 15; diluente 10 → total 15; total 12 → diluente 7); **1.2.1:** só o lado que manda vai ao motor, que monta o volume final exato com o diluente (DIL-ELE-01), diluente 0 = sem diluição, volume final igual à dose aceito; a sincronização dos dois campos é a função pura `sincronizarDiluicao`, testada por comportamento (casos do dono, troca de quem manda, mudança de dose com cada lado no comando, campos que ficam vazios; TEST-ELE-03); catálogo com os valores do material e sem 27,2/Plasma-Lyte; brutos do motor com 1,1 e 2 nunca trocados; envio lê o campo digitado e a confirmação é desfeita a cada valor novo; TEST-ELE-08: a ligação dos grupos de diluição ao formulário (`DILUICAO_FOSFATO`, `DILUICAO_BICARBONATO`, `aplicarDiluicao`, `comandoDaDiluicao`, `criarLigacaoDiluicao`, em `forms/eletrolitos-form.ts`) por comportamento: nomes e fração de cada grupo, sequência do dono, propagação de peso, BE, confirmação e produto, persistência de quem manda e o encadeamento ligação → leitor → motor → apresentação |
| `web/tests/unit/caracterizacao-eletrolitos-delta.test.ts` | os 39 casos antigos de potássio contra o motor novo (K⁺ do fluido-base 0), cada um "igual" ou classificado; os 15 de bicarbonato e 13 de cálcio listados como substituídos pelos golden |
| `web/tests/unit/caracterizacao-eletrolitos.test.ts` | linha de base congelada (85 casos, valores não editados) contra o código legado |
| `web/tests/unit/eletrolitos-form.test.ts` | leitor do formulário: vírgula decimal, malformado, cada limite preservado (I04), o K⁺ do fluido-base (I05), seletores sem escolha ("Escolha uma das opções da lista", I06), base excess com "−" (U+2212) ou "-" (I07) e o volume do cálcio truncado em decimal exato |
| `web/tests/unit/eletrolitos-teto-exato.test.ts` | CLIN-ELE-01: veredito do teto do potássio (leitor → motor) contra um oráculo em aritmética racional exata escrito no teste: censo das 6.012 combinações com dose exatamente 0,5 (vazão de até 2 casas) e vizinhos ±0,01; todo peso de 0,5 a 200 kg × 5 faixas × fluido-base 0 a 10 na vizinhança da igualdade; vazões de 12 casas logo abaixo e acima; motor chamado direto com números. 0 divergência nos dois sentidos (antes da correção: 44 + 14 bloqueios de dose igual a 0,5, 30 liberações acima de 0,5 com vazões de 15 dígitos e 29 divergências na sonda direta). Rodada final: **ELE-K-08** (aviso > 60 mEq/L, estrito, em decimal exato) contra o oráculo em 35.016 combinações, 25.805 com aviso, 0 divergência; **ELE-CA-06** (volume truncado em 2 casas) contra o oráculo em 131.138 combinações, 0 divergência (`Math.floor` sobre o ponto flutuante erraria em 6.072); limites exatos da faixa do cálcio (ELE-CA-03, 18 casos) |
| `web/tests/unit/eletrolitos-decimal-exato.test.ts` | aritmética exata (`clinical/decimal-exato.ts`), inclusive `menorQue` e `textoTruncado` (trunca na direção do zero, nunca arredonda); PARSE-ELE-01 (o leitor recusa mais de 15 dígitos significativos ou número que não volta sem perda); UX-ELE-02 (nenhum número exibido em notação científica, de 1e-300 a 1e308, e leitor → motor → apresentação com magnitudes extremas) |
| `web/tests/unit/engine-result.test.ts` | contrato `ClinicalEngineResult<T>` |
| `web/tests/unit/eletrolitos-apresentacao.test.ts` | apresentação pura da interface (Onda C/F): cada texto é o do inventário do `01` §6 com o mesmo ID; todo código de aviso do motor tem texto; os golden de K, HCO₃⁻, Ca²⁺ e P formatados como na tela; estado `blocked` mostra só `ELE_SUSPENSO`; mudança de entrada limpa o resultado |
| `web/tests/unit/reposicao-eletrolitica-interface.test.ts` | HTML do componente novo renderizado no servidor com React real (harness `tests/unit/support/render/`): 4 abas e só a nota do magnésio; nenhum texto revogado ou contido (inclusive "NaHCO₃ 8,4%", "1 mEq/mL", "infusão separada", "bomba", "seringa"); seletores sem opção marcada (I06); aviso de responsabilidade `TXT-GER-08` (AC36) em todo primeiro render das 4 abas, fora dos painéis, e dentro de todo cartão de resultado e de bloqueio dos golden; rótulos, `Field`, grupos de opção sem escolha prévia; regiões vivas montadas e vazias antes do resultado; sem `action`/`method`; envio desabilitado até a hidratação; cartões de resultado e de bloqueio para todos os golden; contraste ≥ 4,5:1 nos dois temas medido com a cor e o fundo **efetivos** de cada trecho de texto do HTML (inclusive a regra global dos títulos h1–h4, A11Y-ELE-01) |
| `web/tests/unit/guardrails/reposicao-eletrolitica-interface.test.ts` | por AST/texto: nenhum arquivo de `src/` passa o estado ao motor; enquanto `ELETROLITOS_ESTADO` for `blocked`, nenhuma página, layout ou template alcança o componente, o motor ou a apresentação; sem rede, armazenamento, analytics, cookie nem console; limpeza do resultado a cada mudança (mutação 9); sem `type="number"` nem texto literal no JSX; AC36: 3 usos incondicionais do aviso de responsabilidade, nenhum dentro do painel, sem padrão que o esconda (`hidden`, `sr-only`, `aria-hidden`, `&&`); QA-ELE-09: nenhum arquivo de `src/app/**` passa as props de teste `inicial` ou `abaInicial` (atributo JSX ou objeto literal, por AST, com amostra que prova a varredura) |
| `web/tests/e2e/reposicao-eletrolitica-axe-html.spec.ts` | decisão C0/D-T5 do @qa (2), grupo `public`: axe WCAG 2.x A/AA sobre o HTML do servidor do componente (renderizado por `tests/unit/support/render/estados-eletrolitos.ts`) com o CSS que o build serve para a rota contida, nos 2 temas, em 27 estados (primeiro render das 4 abas com o aviso de responsabilidade; resultados e bloqueios dos golden, inclusive B07, C28 e C29, e os cartões novos da `HOMOL-001.2`; desde a 1.2.1, A11Y-ELE-04, 6 estados condicionais do formulário com estado inicial forçado só no teste: taxa do fosfato, diluição do fosfato e do bicarbonato, confirmação "Conferi o valor e a unidade" e os erros novos); confere também que a rota continua contida. Complementa, não substitui, o spec autenticado |
| `web/tests/e2e/reposicao-eletrolitica-autenticado.spec.ts` | AC24 (b), grupo `authenticated-local`, **dormente**: pula enquanto o estado for `blocked` ou sem credencial vet; execução [Dono/@qa] antes da Onda D; desde a iteração 2 do QA, também a ligação dos dois campos de diluição no DOM real (bicarbonato 25% e 50% e fosfato; casos do dono e mudança de peso; TEST-ELE-08), não executada neste ambiente |
| `web/tests/unit/homologacao-eletrolitos-docs.test.ts` | estes artefatos: existência, cabeçalhos, campos do dono não preenchidos por agente, fontes com o status declarado pelo dono, ausência de regra revogada fora do `01` §7, termo com as 7 ressalvas aceitas pela resposta 17 (justificativa do dono), 04 × fixture (88 e 70 candidatos), 27,2 e Plasma-Lyte só como pergunta pendente, constantes da 1.2.0 só com a linha de fonte no 06 ("DECLARADA…") e no catálogo versionado, matriz × `ruleId` × código (motor, catálogo, leitor e componente) × golden; DOC-ELE-09: aviso de 60 mEq/L sem fonte e pendente de aprovação clínica do dono, sem a página da cópia digital do Bryant, referência do KCl do material de 2026-12-04, *Compendium* nunca `CONFERIDA` por agente, nenhum e-mail além do canal público do rodapé, 9 perguntas abertas |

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

`HOMOL-001.2` (2026-12-04, mesmo ambiente, Node v22.23.5): `npm run lint` e `npm run typecheck` sem erro; `npm test` **887 testes, 887 passam, 0 falham**; piso OK (`src/lib/**` 93,46 / 92,95 / 94,99); `npm run build` sem erro (env de placeholder do Supabase, sem credencial); `npm run check:migrations` PASS sem mudança (44 arquivos). Os 88 golden passam com igualdade exata sem nenhum valor esperado alterado (só a versão e os campos novos); os 63 candidatos conferem com igualdade exata. **Não rodados:** `npm run check:predeploy` literal, axe/E2E (Playwright não instalado neste ambiente; sem config temporária nesta execução), CodeRabbit (só WSL), `deno` e `docker`.

`*apply-qa-fixes` da `HOMOL-001.2` (2026-12-04, mesmo ambiente, Node v22.23.5; motor `eletrolitos-1.2.1`): `npm run lint` e `npm run typecheck` sem erro; `npm test` **889 testes, 889 passam, 0 falham**; piso OK (`src/lib/**` 93,53 / 93,09 / 95,04; `eletrolitos-form.ts` 100 / 97,58 / 100; motor, apresentação, produtos e versões 100 / 100 / 100; `decimal-exato.ts` 100 / 98,48 / 100); `npm run build` sem erro (env de placeholder do Supabase, sem credencial; nenhuma marca da interface nova no `.next`); `npm run check:migrations` PASS sem mudança (44). Os 88 golden e os 63 candidatos da 1.2.0 passam sem nenhum valor esperado alterado; 7 candidatos novos (DL06–DL09, HD09–HD11). `reposicao-eletrolitica-axe-html.spec.ts` **3/3** contra o build (config local temporária não versionada, Chromium 1243 do sistema, servidor de produção, 1 worker, `--trace off`): **0 violações nos 27 estados, claro e escuro**, e a rota continua contida. **Não rodados:** `npm run check:predeploy` literal (o `@playwright/test` do projeto fixa outro Chromium), os demais specs E2E, CodeRabbit (só WSL), `deno`, `docker`.

Mutações do `*apply-qa-fixes`, uma a uma, revertidas, contra `homologacao-eletrolitos-1-2.test.ts`: **11 de 11 mortas**, inclusive as duas que sobreviveram ao QA gate (Q22 e Q23, agora na função pura). No primeiro censo sobreviveu uma (o volume final exato trocado pelo valor que o motor devolve em ponto flutuante: nenhum golden cai numa borda em que a diferença de 10⁻¹⁵ apareça); ganhou teste direto de `volumeFinalExato` e morreu.

| Mutação | Morta por |
|---|---|
| Q22: com a dose alterada (peso, BE, produto), o outro campo não é recalculado (`manda = editado`, sem o lado anterior) | TEST-ELE-03 (mudança de dose com cada lado no comando) |
| Q23: o valor recalculado é escrito no campo errado (o próprio campo que manda) | TEST-ELE-03; AC16 (DL06, HD09) |
| Q22 no componente: o lado anterior não é passado (`null`) ou não é guardado (`manda[i] = null`) | DIL-ELE-01 (leitura do fonte: o componente só aplica a função pura) |
| Q23 no componente: escreve no campo editado em vez do indicado pela função pura | DIL-ELE-01 (leitura do fonte) |
| o envio não informa o lado que manda | DIL-ELE-01 (leitura do fonte) |
| com o diluente no comando, o leitor manda ao motor o volume final recalculado (truncado) | AC16 (DL06, HD09); DIL-ELE-01 |
| diluente 0 tratado como diluição | AC16 (HD09, DL06); DIL-ELE-01 |
| volume final exato trocado pelo bruto ou pelo volume digitado | DIL-ELE-01 (fração exata 11,0909…) |
| diluente negativo aceito | DIL-ELE-01 |

`*apply-qa-fixes` da iteração 2 do QA (2026-12-04, mesmo ambiente, Node v22.23.5; motor `eletrolitos-1.2.1`, sem mudança de regra nem de golden): `npm run lint` e `npm run typecheck` sem erro; `npm test` **892 testes, 892 passam, 0 falham** (3 testes novos: TEST-ELE-08, QA-ELE-09 e DOC-ELE-09); piso OK (`src/lib/**` 93,58 / 93,12 / 95,11; `eletrolitos-form.ts` 100 / 97,76 / 100; motor, apresentação, produtos e versões 100 / 100 / 100); `npm run build` sem erro (env de placeholder do Supabase, sem credencial; nenhuma marca da ligação nova no `.next`); `npm run check:migrations` PASS sem mudança (44). Nenhum valor esperado dos 88 golden nem dos 70 candidatos mudou. **Não rodados:** o spec autenticado (dormente: página contida e sem credencial vet), o axe (nenhuma marcação mudou), `check:predeploy` literal, CodeRabbit (só WSL), `deno`, `docker`.

Mutações da iteração 2, uma a uma, revertidas, contra `homologacao-eletrolitos-1-2.test.ts`, `eletrolitos-form.test.ts`, `reposicao-eletrolitica-interface.test.ts` e `homologacao-eletrolitos.test.ts`: **7 de 7 mortas por comportamento** (as 4 que sobreviveram ao QA gate, Q22 evasiva, V6, V7 e V8, e três variantes). V7 e V8 morrem também com as asserções de configuração removidas (só pelo efeito nos campos).

| Mutação | Morta por |
|---|---|
| Q22 evasiva: quem manda não persiste, com o literal mantido (`manda[i] = r.manda && null` em `aplicarDiluicao`; `manda = aplicada.manda && []` em `criarLigacaoDiluicao`) | TEST-ELE-08 (mudança de peso depois de editar o diluente: o volume final tem de ser recalculado) |
| V6: peso, BE ou produto não propagam (retorno antecipado quando o campo editado não é da diluição) | TEST-ELE-08 (propagação de peso, BE, confirmação e produto) |
| V7: grupo de 25% com a fração de 50% (na configuração e, separado, só na dose) | TEST-ELE-08 (volume final 20 → diluente 12,50, e não 5,00) |
| V8: nomes do grupo de 50% trocados; campo de comando do grupo de 25% trocado | TEST-ELE-08 (volume final 30 → diluente50 15,00; `comandoDaDiluicao`) |

Resíduo declarado: a casca do componente (leitura do formulário com `FormData` e escrita em `form.elements`) só roda no navegador. Trocar a ligação de um formulário pela do outro morre pela leitura do fonte; escrever texto vazio no campo sobrevive à suíte unitária e é coberto só pelo spec autenticado (dormente até a Onda D). O projeto não tem DOM no `node:test` (`tests/unit/support/render/` só faz o HTML do servidor).

Rodada de 2026-12-04, decisões do dono (`eletrolitos-1.2.2`, revogação 3: K⁺ do fluido-base sem faixa de conferência; mesmo ambiente, Node v22.23.5; gates rodados um por vez): `npm run lint` e `npm run typecheck` sem erro; `npm test` **896 testes, 896 passam, 0 falham** (4 testes novos: o guardrail de ausência da faixa e do `TXT-GER-11` no código, o HTML do potássio sem caixa de conferência, a FX4 e o `TXT-GER-11` marcados revogados nos documentos e a declaração do dono no 04 e na fixture sem `assinado: true`); piso OK (`src/lib/**` 93,59 / 93,11 / 95,11; `eletrolitos-form.ts` 100 / 97,71 / 100; motor, apresentação, produtos e versões 100 / 100 / 100; `decimal-exato.ts` 100 / 98,48 / 100; `coverage-floor.json` sem mudança); `npm run build` sem erro (env de placeholder do Supabase, anon key `sb_publishable_...`, sem credencial; nenhuma marca da interface nova no `.next` da rota); `npm run check:migrations` PASS sem mudança. **Axe** (`reposicao-eletrolitica-axe-html.spec.ts`, porque o estado de confirmação do potássio deixou de existir): rodado contra o build com configuração local temporária não versionada (Chromium 1243 do ambiente, `--trace off`, servidor de produção, env de placeholder), **3 de 3 passam, 0 violações nos 27 estados, claro e escuro**; o spec passou a exigir a confirmação de faixa no BE, no cálcio ionizado e no fósforo, a aba de potássio sem caixa e nenhum estado com `kFluidoBaseConfirmado` ou "suplementada"; configuração e `test-results` apagados. Os 88 golden e os outros 68 candidatos não mudaram de valor; F07 e F08 reescritos com os mesmos IDs. **Não rodaram aqui:** `check:predeploy` literal, os demais specs E2E (o autenticado continua dormente), CodeRabbit (só WSL), `deno` e `docker`.

Mutação da rodada 1.2.2, aplicada, suíte rodada e revertida (`git diff` conferido depois): **reintroduzir a faixa do K⁺ do fluido-base** (`kFluidoBase: { min: 0, max: 5, … }` de volta em `FAIXAS_DE_DIGITACAO` e `conferirFaixa(…, 'kFluidoBase', …)` de volta no leitor do potássio): **morta**, 8 testes falham (AC16 F08; catálogo; guardrail AC12 do código; HTML do potássio sem caixa; e, pelo leitor, os censos do teto e do aviso de 60 em `eletrolitos-teto-exato.test.ts`, que passam valores acima de 5 sem confirmação).

Mutações do AC21 (`HOMOL-001.2`), uma a uma, revertidas, contra as 9 suítes da homologação: **33 de 33 mortas**. No primeiro censo sobreviveram duas (o motor dividindo o volume do fosfato por 2 mEq/mL em vez de 1,1 mmol/mL, porque a tela recalcula em decimal exato e nenhum teste lia o bruto; e o envio lendo o valor da lista em vez do campo digitado, porque o handler não roda no teste do HTML) e uma ficou ambígua (a confirmação mantida, presente em dois handlers); ganharam teste próprio em `homologacao-eletrolitos-1-2.test.ts` e morreram. As do componente (confirmação, envio) são mortas por leitura do código-fonte, não por execução do handler (limite declarado).

| Mutação | Morta por |
|---|---|
| 2 mEq/mL no lugar de 1,1 mmol/mL (motor; exibição) | brutos do fosfato (AC21); catálogo e AC16 |
| trocar 1,1; trocar 2 mEq/mL; trocar 1 mEq/mL do NaHCO₃; trocar 9,3 | AC16, AC15 e, E5 (linha de fonte no 06), golden B e C |
| omitir o mL do total do bicarbonato; rotulá-lo como dose | golden B na tela; inventário do 01 §6 |
| devolver `ELE_CA_AVISO_ECG` | golden C; interface |
| mg a partir do volume exibido | AC5 (2,645 mL → 24,59 mg) |
| arredondar em vez de truncar (mL do fosfato) | AC16 (PM03 1,09 mL) |
| faixa inclusiva → exclusiva; calcular sem a confirmação | leitor (I05, faixas); AC16 (FX) |
| manter a confirmação ao mudar o valor (nos dois handlers) | AC21 (AC8 d) |
| BE com duas casas; ">16,1" como 16,1 | AC16 (FX05, FX06, FX11) |
| valor da lista em vez do digitado | AC21 (AC2 c) |
| mg sem gluconato; mL sem produto | AC15 e; golden C e P |
| não somar o K⁺ do fosfato; fator errado; `≥` no teto; somar com "Não" | AC15 e (borda K01 + 0,55); KF; golden K |
| aceitar volume final menor (fosfato; bicarbonato) | AC16 (DL03, HD04, HD06); AC26 |
| mL/h diluído com a concentração original | AC16 (DL01 3,33 mL/h) |
| mostrar o fator 27,2 | catálogo; E5 |
| omitir o texto de infusão (cloreto em cão; gluconato); mostrá-lo em `blocked` | golden C; TX; interface (AC19 por condição) |
| remover o aviso de responsabilidade de um cartão | AC36 (guardrail e HTML) |
| diluente não recalcula o volume final | dois campos ligados (casos do dono) |

Hash do pacote (sha256), **rascunho** de 2026-12-04, sobre o pacote da `eletrolitos-1.2.2` (rodada das decisões do dono de 2026-12-04; mudaram o 01, o 02, o 03, o 04, a fixture, o motor (só o comentário de versão), as versões, o catálogo, o leitor e o componente) (o termo usa a reexecução sobre o pacote assinado, Onda D):

| Arquivo | sha256 |
|---|---|
| `docs/clinical/eletrolitos/01-especificacao-clinica.md` | `07a639b1167df089dd1f5a8d98dd620ba1d27bb25eaa0abcafc9cde7852e66b3` |
| `docs/clinical/eletrolitos/02-registro-de-fontes.md` | `6abf546f1892dea9fb95916bc7ffbf0cba61cd0886253a90324e1bb794afa3ab` |
| `docs/clinical/eletrolitos/03-matriz-inputs-regras-bloqueios.md` | `e9e6005101728adbd3e8dfbf086524f634f3dc6bfe29784b27127e449fbeab7e` |
| `docs/clinical/eletrolitos/04-golden-cases.md` | `8994dc8f841d4ea607a07b3a22bf6786dc061a71864b661b5a306cee57f517e2` |
| `web/tests/unit/support/homologacao/eletrolitos.golden.ts` | `fb0f87960be1cd1b4d5082709b998877053c8b10c036f669c84e1f686c03eefd` |
| `web/src/lib/reposicao-eletrolitica-calculator.ts` | `895517149812d41ea17282ff0d223518909e557a12b446e9b39a68d274978699` |
| `web/src/lib/clinical/engine-result.ts` | `ed0f91c22619a5fa23ce1a7c7cb03bbaf9dbcf5662c296d48579a208c58ab996` |
| `web/src/lib/clinical/eletrolitos-versions.ts` | `a77e47478be33b9a3ff66169bd2b5134f9df310a53ccd14ed29e749b7624755b` |
| `web/src/lib/clinical/eletrolitos-state.ts` | `db394b05d54f115d0c5b86d5b5b47752cac1c0127e27086ad4a34d3ecb46131d` |
| `web/src/lib/clinical/eletrolitos-apresentacao.ts` | `72100f481aefa202052fa6ca9a3841793894597a9853de5818b7c9117bca91ca` |
| `web/src/lib/clinical/decimal-exato.ts` | `c41ccd6e283da881d4700b6d8c580d46bb9dca66211836849c1db777751110ba` |
| `web/src/lib/clinical/eletrolitos-produtos.ts` | `185edf35e0f31abe7615c31a75dfb274720dc8c885972d552625af9288244b52` |
| `web/src/lib/forms/eletrolitos-form.ts` | `4d7b8068dd439afad98f5b5f63967c84f3add7b8188075f0f81ce8b42ead45e7` |
| `web/src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx` | `6c18ecbf43e0a0e3fa85243123e1d52b041eb1bae92f09353cf8496f0003b25d` |

Cobertura por arquivo (linhas / branches / funções; piso 95 / 90 / 100):

| Arquivo | Medido |
|---|---|
| `web/src/lib/reposicao-eletrolitica-calculator.ts` (motor novo) | 100 / 100 / 100 |
| `web/src/lib/reposicao-eletrolitica-legado.ts` (linha de base) | 100 / 100 / 100 |
| `web/src/lib/forms/eletrolitos-form.ts` | 100 / 97,71 / 100 (`eletrolitos-1.2.2`; 97,76 na iteração 2 do QA da 1.2.1; 97,58 no primeiro `*apply-qa-fixes`, 96,65 na 1.2.0 e 98,84 antes da `HOMOL-001.2`) |
| `web/src/lib/clinical/eletrolitos-state.ts` | 100 / 100 / 100 |
| `web/src/lib/clinical/eletrolitos-versions.ts` | 100 / 100 / sem função |
| `web/src/lib/clinical/engine-result.ts` | 100 / 100 / 100 |
| `web/src/lib/clinical/eletrolitos-apresentacao.ts` (piso novo 95 / 90 / 100) | 100 / 100 / 100 |
| `web/src/lib/clinical/decimal-exato.ts` (piso novo 95 / 90 / 100) | 100 / 98,48 / 100 |
| `web/src/lib/clinical/eletrolitos-produtos.ts` (`HOMOL-001.2`, piso novo 95 / 90 / 100) | 100 / 100 / 100 |
| `web/src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx` (sem piso; só o HTML do servidor é executado, os handlers são provados pela apresentação e pelos guardrails; desde a 1.2.1 a sincronização da diluição é a função pura `sincronizarDiluicao` do leitor e, desde a iteração 2 do QA, os grupos, a propagação e quem manda também estão no leitor, testados por comportamento; o componente só lê e escreve os campos) | 71,59 / 92,16 / 55,36 (medição do `npm test` de 2026-12-04, `eletrolitos-1.2.2`; 71,88 / 91,67 / 55,36 na iteração 2 da 1.2.1) |
