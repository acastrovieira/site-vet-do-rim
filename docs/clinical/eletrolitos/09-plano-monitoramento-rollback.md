# 09 — Plano de monitoramento, incidente, suspensão imediata e rollback fail-closed: Reposição Eletrolítica

- **Story:** `HOMOL-001` (artefato 9; plano §9; checklist §3 item 9). Revisto em 2026-12-03 (tarefa A-R1) e na Onda E (tarefa E5) com a resposta 15 do dono (suspensão "Por novo deploy"). Conferido em 2026-12-04 para a `HOMOL-001.2` (versão nova do motor; mesmo interruptor, mesmo estado `blocked`; nenhum log novo) e de novo na `eletrolitos-1.2.2` (sem mudança de interruptor nem de log; e-mail de suporte informado pelo dono registrado no §2). Sem regra clínica.
- **Motor:** `eletrolitos-1.2.2` · **Estado atual:** `blocked`
- **Estado deste documento:** RASCUNHO. **Interruptor decidido pelo dono** (resposta 15, 2026-12-03: "Por novo deploy"; D-T4 fechado). Canal público de suporte declarado pelo dono em 2026-12-04 (contato@vetdorim.com.br, rodapé do site); e-mail de suporte informado pelo dono em 2026-12-04 (anderflowlabs@gmail.com); qual dos dois aparece ao usuário e qual recebe o incidente, função de quem responde e plantão: PENDENTES DO DONO (pergunta 3 do `PARA-O-DONO.md`). Runbook: a criar na Onda D (§6).

## 1. Mecanismo de suspensão (AC27)

| Item | Definição |
|---|---|
| Interruptor | **Um único**, versionado: `web/src/lib/clinical/eletrolitos-state.ts`, constante `ELETROLITOS_ESTADO: 'blocked' \| 'pilot' \| 'released' \| 'suspended'` (hoje `'blocked'`; vira `'pilot'` só na Onda D, com o termo assinado) |
| Efeito no motor | O motor lê o estado **a cada chamada** (parâmetro com padrão igual à constante; só os testes passam outro valor; o guardrail `reposicao-eletrolitica-interface.test.ts` falha se algum arquivo de `src/` chamar o motor com mais de um argumento ou se o componente, a apresentação ou o leitor citarem o estado): com valor diferente de `'pilot'`/`'released'`, devolve `blocked` (`ELE_SUSPENSO`) para qualquer entrada, inclusive com a página já carregada (plano §9 `:281`). Ativo desde a Onda B |
| Efeito na página | Com valor diferente de `'pilot'`/`'released'`, a página mostra `ClinicalReviewNotice` e não monta o componente (Onda D) |
| Como acionar | Trocar a constante para `'suspended'`, rodar `npm test` e `npm run build`, e publicar (deploy). Rollback fail-closed = reverter o commit de reativação |
| Quem aciona | O dono decide; o @devops publica (push/deploy exclusivos) |
| Tempo esperado | O tempo de um deploy (o interruptor exige novo deploy) |
| Como verificar | A página volta a mostrar "Ferramenta temporariamente indisponível" (E2E `tools-functional.spec.ts`); o motor devolve `ELE_SUSPENSO` para todos os golden cases (teste de estado) |
| Limite declarado | O interruptor **exige deploy**, como o dono decidiu (resposta 15, "Por novo deploy"). O interruptor sem deploy (variável de ambiente lida no servidor) **não** é adotado nesta story (D-T4 fechado) |

## 2. Canal de incidente e plantão

- Canal público de suporte (por onde a queixa chega): contato@vetdorim.com.br, o endereço configurado no rodapé do site, no ícone "Enviar e-mail" (material de 2026-12-04, "Fontes pendentes e canal de suporte", item 6; resposta anterior do dono: "canal de suporte deve receber a queixa que pode ser enviada por e-mail para o suporte técnico").
- E-mail de suporte informado pelo dono (2026-12-04, literal: "o e-mail do suport e anderflowlabs@gmail.com"): anderflowlabs@gmail.com. O dono disse que "preciso ajustar isso"; o rodapé do site usa hoje o canal público acima.
- Arranjo entre os dois endereços (qual aparece ao usuário e qual recebe o incidente): [PREENCHER — DONO]
- Função de quem responde: [PREENCHER — DONO]
- Responsável de plantão: [PREENCHER — DONO]
- Responsável por vigiar alteração de fonte ou produto: [PREENCHER — DONO]

Sem canal e plantão a Onda D não abre (condição 4 da Onda D; guardrail AC28).

## 3. Critérios objetivos de suspensão (plano §9 `:263-279`)

Suspender ao ocorrer qualquer um: fonte ausente, substituída ou sem versão; regra, limite, unidade ou arredondamento sem assinatura; input obrigatório inválido sem bloqueio; conversão implícita; borda com comportamento não especificado; resultado parcial, negativo, não finito ou fora da matriz homologada; teste golden, de fronteira, propriedade, integração ou regressão falhando; divergência entre motor e interface; impossibilidade de reconstruir versão e fonte do resultado; incidente clínico, near miss ou relato plausível não investigado; interface truncando unidade, alerta, motivo de bloqueio ou versão; acessibilidade insuficiente; falha de privacidade.

## 4. Rollback testado (AC31, Onda D)

Procedimento executado em local antes da reativação: trocar a constante para `'suspended'`, rodar `npm test` e `npm run build`, conferir o HTML da página (contenção) e o motor (`ELE_SUSPENSO`); resultado no Dev Agent Record da story.

## 5. Log permitido

Só `engineVersion`, `ruleId` e `reasonCode`, **sem valor clínico** e sem dado identificável (plano §4 `:79`; invariante 7). Nenhuma telemetria clínica nova sem parecer próprio.

## 6. Runbook (invariante 6)

- **Runbook de suspensão e rollback:** a criar na Onda D em `docs/runbooks/` (proposta de nome: `docs/runbooks/reposicao-eletrolitica-suspensao.md`), com o procedimento do §1, a verificação do §4 e a referência ao canal e ao plantão do §2. Estado: **não existe** (nada vai ao ar sem runbook ativo; o guardrail AC28 exige o caminho de um runbook existente).
