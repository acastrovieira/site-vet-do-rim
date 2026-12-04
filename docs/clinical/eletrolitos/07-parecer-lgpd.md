# 07 — Parecer de privacidade/LGPD: Reposição Eletrolítica

- **Story:** `HOMOL-001` (artefato 7; checklist §3 item 7; invariante 7 de `.claude/CLAUDE.md`). Atualizado em 2026-12-03 (tarefa A-R1) só para os campos da revisão do dono; nenhuma regra clínica neste artefato. Revisto em 2026-12-04 para os campos, seletores, confirmações e volumes finais da `HOMOL-001.2`.
- **Motor:** `eletrolitos-1.2.2` · **Redação:** @dev, 2026-12-03, com evidência por grep e leitura em `f3ab9cd` (código da calculadora igual ao de `4b4dc69`)
- **Estado:** RASCUNHO técnico; aprovação do responsável de privacidade e do dono no termo (`08`).

## 1. O que a calculadora recebe

Só números e escolhas de lista: K⁺ sérico, peso, vazão do fluido, frasco, concentração do KCl, **K⁺ do fluido-base**, **déficit de base**, **espécie** (cão ou gato, escolha de lista), apresentação e dose de cálcio, **cálcio ionizado** e **fósforo sérico** (Onda F). Desde a `HOMOL-001.2`: **solução-base** (lista de cinco soluções, que só escreve o K⁺ no campo), **resposta sobre fosfato de potássio** e **taxa do fosfato** (mmol/h), **produto de fosfato** (uma opção de lista), **volume final total** e **volume de diluente** da diluição (fosfato e cada dose do bicarbonato) e as **confirmações** "Conferi o valor e a unidade" (checkbox) das faixas de digitação (BE, cálcio ionizado e fósforo sérico; desde a 1.2.2 o K⁺ do fluido-base não tem faixa nem caixa, o que só retira um campo). Todos são números, escolhas de lista ou marcações; nenhum identifica paciente, tutor ou clínica. **Nenhum campo de nome, tutor, prontuário, CPF, e-mail ou identificador de paciente**; a espécie é categoria clínica de lista, não identifica ninguém. Os golden cases e as fixtures são só numéricos.

## 2. Evidência de que nada clínico é persistido ou transmitido

| Verificação | Comando / leitura | Resultado |
|---|---|---|
| Rede, armazenamento e telemetria no componente e no motor | `grep -nE "fetch\(\|localStorage\|sessionStorage\|posthog\|sendBeacon\|document\.cookie\|action="` no componente antigo (`ReposicaoEletroliticaCalculator.tsx` em `4b4dc69`, hoje `ReposicaoEletroliticaLegado.tsx`), no motor e em `web/src/lib/forms/eletrolitos-form.ts` | nenhuma ocorrência |
| Componente novo (Onda C/F) | guardrail `web/tests/unit/guardrails/reposicao-eletrolitica-interface.test.ts` (AC22): proíbe `fetch(`, `localStorage`, `sessionStorage`, `posthog`, `sendBeacon`, `document.cookie`, `action=`, `method=`, `console.`, `XMLHttpRequest` e `navigator.` no componente `ReposicaoEletroliticaCalculator.tsx`, na apresentação `clinical/eletrolitos-apresentacao.ts`, no leitor e no motor | nenhuma ocorrência em 2026-12-03 (mutação "`fetch(` no componente" detectada) |
| Formulários do componente novo | o mesmo guardrail e o teste do HTML renderizado (`reposicao-eletrolitica-interface.test.ts`) | 4 `<form onSubmit={aoEnviar} noValidate>` sem `action` e sem `method`; `e.preventDefault()` no envio; nenhum valor digitado vai a evento, URL, armazenamento ou log |
| Formulários | `grep -n "<form"` no componente antigo | 5 `<form onSubmit={calc}>` (`:87,206,266,321,373`), **sem** `action` e sem `method` |
| Telemetria global | `web/src/components/providers/PostHogProvider.tsx:32-35` | `autocapture: false`, `capture_pageview: false`, `capture_pageleave: false`, `disable_session_recording: true` (e `mask_personal_data_properties: true`, `:36`) |
| Campos da `HOMOL-001.2` | guardrail `web/tests/unit/guardrails/reposicao-eletrolitica-interface.test.ts` (o mesmo conjunto de proibições) sobre o componente, a apresentação, o leitor, o motor e o catálogo `web/src/lib/clinical/eletrolitos-produtos.ts`; teste do HTML renderizado com os estados novos | nenhuma ocorrência em 2026-12-04; os campos novos vivem só no estado do formulário (`FormData` no envio, sem `action`/`method`); a ligação dos dois campos da diluição e a escolha da solução-base só escrevem em outro campo do mesmo formulário; nada persiste nem é transmitido |
| Montagem | `web/src/app/ferramentas/reposicao-eletrolitica/page.tsx` | a página não importa o componente (contida); nada roda no navegador hoje. Guardrail AC18: enquanto o estado for `blocked`, nenhuma página, layout ou template alcança o componente novo, o motor ou a apresentação (mutação "página importa o componente" detectada) |

## 3. O que é tratado (quando a página for reativada, Onda D)

- **Sessão Supabase e `profiles.role`**, se o acesso for gateado (`VetOnlyGate`, D-acesso): os mesmos dados que a IRA já trata para decidir o papel `vet`/`admin`. Nenhum dado da calculadora vai ao servidor.
- **Log de acesso da hospedagem**: URL da página, IP e user agent, como qualquer página do site.
- **Log permitido do motor** (plano §4 `:79`): só `engineVersion`, `ruleId` e `reasonCode`, **sem valor clínico**. Hoje o motor não registra nada.

## 4. Hipótese a mitigar: envio nativo antes da hidratação

Um `<form>` sem `method` e sem `action`, enviado antes de o JavaScript hidratar a página, faz um GET para a própria URL com os valores digitados na query string (que então aparecem no histórico e no log de acesso). Hoje isso não acontece porque o componente não está montado. **Mitigação (AC22, implementada na Onda C):** o único botão de envio fica `disabled` até a hidratação (sinal de hidratação por `useSyncExternalStore`, falso no HTML do servidor), então sem JavaScript o formulário não envia nada; o HTML renderizado no servidor traz o botão desabilitado (teste) e o guardrail falha se a condição sumir (mutação "envio habilitado antes da hidratação" detectada). O guardrail também falha se aparecerem `fetch(`, `localStorage`, `sessionStorage`, `posthog`, `sendBeacon`, `document.cookie`, `action=` ou `method=` no componente, na apresentação, no leitor e no motor.

## 5. Conclusão (rascunho)

Não há dado identificável; nenhum dado clínico persistido ou enviado. A conclusão vale para o código atual, inclusive o componente novo da Onda C/F (guardrail AC22 em 2026-12-03) e os campos da `HOMOL-001.2` (2026-12-04), e é reexecutada sobre o pacote assinado antes do termo (Onda D).

Aprovação do responsável de privacidade: [PREENCHER — DONO]
