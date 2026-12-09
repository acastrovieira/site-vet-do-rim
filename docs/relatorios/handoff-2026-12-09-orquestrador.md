# Handoff do orquestrador — 2026-12-09

Para retomar a Sprint B do [plano de conclusão](../plano-conclusao-2026-12.md) numa sessão nova. Estado oficial: [`STATUS.md`](../STATUS.md); este arquivo só diz onde parou e como seguir.

## Onde parou

| Item | Estado | O que falta |
|---|---|---|
| B-114 (`REL-FIX-061`) `/lab/pacientes` | Mesclado, PR #129, `1ca983b`, em produção | Dono conferir lista, busca e página 2 (COND-RF61-02) |
| B-101 (`REL-FIX-063`) aviso de limite indisponível | Mesclado, PR #128, `4de1224`, em produção | Dono ver o aviso no navegador |
| B-105 (`REL-FIX-062`) espécie na exportação (canino = Cão, felino = Gato) | **Mesclado**, PR #130, `5028aa6`; CI do `main` (run `48302010827`) success; deploy Production `8409337456` | **Pós-merge não registrado**: linha B-105 do plano ainda diz "aguardando CI"; fechar bloco no gate da `REL-FIX-050` (chave `closure_rel_fix_050` da `REL-FIX-062`); linha do `main` no STATUS. Dados do PR: run `48300613638`, cabeça `36c7a51`, 2228 testes, `src/lib/**` 95.06/94.40/94.87, `src/app/api/**` 93.95/91.94/95.12 |
| B-115 (`REL-FIX-064`) demo da home "Canino" → "Cão" | Gate PASS; commits `4be96b4`, `ff0c7e4`, `3ffb897` já na branch | Inserir a linha B-115 no plano (texto em `closure_proposals.b_115_nova` do gate `docs/qa/gates/REL-FIX-064-*.yml`), gate local, abrir PR (pode levar junto o pós-merge do B-105), CI, merge, pós-merge |

Numeração livre: story `REL-FIX-065`, linha `B-117`. Testes no `main`: 2228 (B-115 soma 3).

## Decisões do dono pendentes

1. **B-116** (registro de óbito trava com 503 `RATE_LIMIT_UNAVAILABLE`): escolher o comportamento do modal.
2. **Novo modelo de acesso tutor → veterinário** ([requisitos do dono](../prd/vinculo-tutor-veterinario-requisitos-do-dono.md)): muda a invariante 2 do `CLAUDE.md` (tenancy por clínica). Não abrir épico sem: respostas às perguntas abertas do PRD (acesso automático de quem cadastrou, tutor sem conta no portal, migração dos dados atuais, auditoria do acesso do administrador, edição entre veterinários, "monitorar as taxas") e aprovação explícita para mudar a invariante. Caminho: Spec Pipeline (`@pm` → `@architect` → `@qa`).
3. **B-36** keep-alive do Supabase vermelho (dono conferindo).
4. Itens antigos de dono: A-04, A-05, A-07, A-08, A-09, A-12, B-03, B-08, B-54, B-62, C-01, D-06, E-01, E-07, F-05, F-06.

## Próximas tarefas dos agentes (ordem sugerida)

1. Fechar B-105 (pós-merge) e B-115 (PR).
2. B-113 (planilha pública, testes do aviso "Dados atualizados em outra aba").
3. Só teste, baixo risco: B-89, B-90, B-93, B-94, B-96, B-98, B-99, B-95, B-88, B-79.
4. Código: B-78 (aviso de exportação parcial na ficha), B-91 (controle de peso), B-30 (creatinina em µmol/L com ponto de milhar, clínico), B-42 (dieta renal contida).
5. CI: B-34 (job "Database Types"), B-26 (Firefox, estouro de 60 s).
6. Depois da Fase B: Fase D (D-05 é de agente e curta), Fase E quando houver a decisão de retenção.

## Como cada item foi feito nesta sessão

- Fluxo por item: `@sm` → `@po` → `@dev` → `@qa` → orquestrador; um PR por item, mesclado quando o CI passa.
- Cada agente trabalha num worktree próprio a partir do `origin/main` (`git worktree add <dir> -b local/bNN origin/main`), com briefing escrito em arquivo.
- O orquestrador traz os commits com `cherry-pick` para a branch de trabalho, atualiza a linha do plano por script, roda `npm run lint`, `typecheck` e `test`, abre o PR por `gh api`, acompanha o CI, confere check-runs, `mergeable` e o log do "Quality Gates" (contagem de testes e piso de cobertura), mescla com `gh api -X PUT .../merge`, confere o CI do `main` e o deploy da Vercel (`deployments?sha=`), e registra o pós-merge no plano, no gate e no STATUS num commit `docs:`.
- Os scripts auxiliares da sessão ficaram no scratchpad e não sobrevivem; refazer quando preciso.
