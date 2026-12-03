# 07 — Parecer de privacidade/LGPD: Reposição Eletrolítica

- **Story:** `HOMOL-001` (artefato 7; checklist §3 item 7; invariante 7 de `.claude/CLAUDE.md`). Atualizado em 2026-12-03 (tarefa A-R1) só para os campos da revisão do dono; nenhuma regra clínica neste artefato.
- **Motor:** `eletrolitos-1.0.0` · **Redação:** @dev, 2026-12-03, com evidência por grep e leitura em `f3ab9cd` (código da calculadora igual ao de `4b4dc69`)
- **Estado:** RASCUNHO técnico; aprovação do responsável de privacidade e do dono no termo (`08`).

## 1. O que a calculadora recebe

Só números e escolhas de lista: K⁺ sérico, peso, vazão do fluido, frasco, concentração do KCl, **K⁺ do fluido-base**, **déficit de base**, **espécie** (cão ou gato, escolha de lista), apresentação e dose de cálcio, **cálcio ionizado** e, na Onda F, **fósforo sérico**. **Nenhum campo de nome, tutor, prontuário, CPF, e-mail ou identificador de paciente**; a espécie é categoria clínica de lista, não identifica ninguém. Os golden cases e as fixtures são só numéricos.

## 2. Evidência de que nada clínico é persistido ou transmitido

| Verificação | Comando / leitura | Resultado |
|---|---|---|
| Rede, armazenamento e telemetria no componente e no motor | `grep -nE "fetch\(\|localStorage\|sessionStorage\|posthog\|sendBeacon\|document\.cookie\|action="` no componente antigo (`ReposicaoEletroliticaCalculator.tsx` em `4b4dc69`, hoje `ReposicaoEletroliticaLegado.tsx`), no motor e em `web/src/lib/forms/eletrolitos-form.ts` | nenhuma ocorrência (refazer sobre o componente novo da Onda C, AC22) |
| Formulários | `grep -n "<form"` no componente antigo | 5 `<form onSubmit={calc}>` (`:87,206,266,321,373`), **sem** `action` e sem `method` |
| Telemetria global | `web/src/components/providers/PostHogProvider.tsx:32-35` | `autocapture: false`, `capture_pageview: false`, `capture_pageleave: false`, `disable_session_recording: true` (e `mask_personal_data_properties: true`, `:36`) |
| Montagem | `web/src/app/ferramentas/reposicao-eletrolitica/page.tsx` | a página não importa o componente (contida); nada roda no navegador hoje |

## 3. O que é tratado (quando a página for reativada, Onda D)

- **Sessão Supabase e `profiles.role`**, se o acesso for gateado (`VetOnlyGate`, D-acesso): os mesmos dados que a IRA já trata para decidir o papel `vet`/`admin`. Nenhum dado da calculadora vai ao servidor.
- **Log de acesso da hospedagem**: URL da página, IP e user agent, como qualquer página do site.
- **Log permitido do motor** (plano §4 `:79`): só `engineVersion`, `ruleId` e `reasonCode`, **sem valor clínico**. Hoje o motor não registra nada.

## 4. Hipótese a mitigar: envio nativo antes da hidratação

Um `<form>` sem `method` e sem `action`, enviado antes de o JavaScript hidratar a página, faz um GET para a própria URL com os valores digitados na query string (que então aparecem no histórico e no log de acesso). Hoje isso não acontece porque o componente não está montado. **Mitigação (AC22, Onda C):** botão de envio `disabled` até a hidratação (estado definido em `useEffect`) ou outro meio provado de impedir o envio nativo; guardrail que falha se aparecerem `fetch(`, `localStorage`, `sessionStorage`, `posthog`, `sendBeacon`, `document.cookie` ou `<form … action=` no componente e no leitor do formulário.

## 5. Conclusão (rascunho)

Não há dado identificável; nenhum dado clínico persistido ou enviado. A conclusão vale para o código atual e precisa ser reconfirmada sobre o componente da Onda C (guardrail AC22) antes do termo.

Aprovação do responsável de privacidade: [PREENCHER — DONO]
