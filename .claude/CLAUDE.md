# Vet do Rim — instruções para agentes

Site e plataforma clínica de nefrologia e urologia veterinária: ferramentas públicas (`/ferramentas`), área profissional de laboratório (`/lab`, laudos com IA) e portal. Dados pessoais e clínicos reais: segurança e LGPD vêm antes de velocidade.

**Estado do projeto:** [`docs/STATUS.md`](../docs/STATUS.md) é a fonte única (produção, migrations aplicadas, gates, pendências). Índice dos docs: [`docs/README.md`](../docs/README.md). Plano vigente: `docs/plano-conclusao-2026-12.md`.

## Mapa

| Caminho | O que é |
|---|---|
| `web/` | App Next.js 16 (React 19). Leia `web/AGENTS.md`: APIs do Next 16 diferem do que você conhece |
| `web/src/proxy.ts` | Proxy (antigo middleware): sessão Supabase e autorização de rota por papel (CSP em `web/src/lib/security-headers.ts`) |
| `web/src/app/api/` | Rotas (`lab`, `laudos`, `pets`, `tutores`, `cron`, `health`) |
| `web/src/lib/server-authorization.ts` | `authorizeClinicalRoute()` — autorização por clínica nas rotas |
| `web/tests/unit`, `web/tests/e2e` | Testes `node:test` e Playwright |
| `supabase/migrations/` | Migrations **append-only**, protegidas por `supabase/migration-integrity.json` |
| `supabase/tests/` | pgTAP rodado no CI |
| `supabase/functions/parse-laudo/` | Edge Function de leitura de laudo por IA |
| `supabase/migrations_staged/`, `supabase/tests_staged/` | SUPERSEDED — não promover |
| `docs/` | Docs ativos; histórico em `docs/_archive/` |

## Comandos (da raiz)

```bash
npm run lint            # ESLint do web/
npm run typecheck       # tsc do web/
npm test                # testes unitários (web/tests/unit)
npm run check:predeploy # gate local completo antes de entregar
npm run check:migrations # manifesto de integridade das migrations
npm run audit:staging   # valida offline o pacote SQL somente leitura
```

Gate de saída de toda story: `lint`, `typecheck` e `test` verdes.

## Invariantes (não negociáveis)

1. **Migrations append-only.** Nunca editar uma migration existente; correção = migration nova + atualização do manifesto (`check:migrations`).
2. **Tenancy por `clinic_id` + membership.** Todo dado clínico pertence a uma clínica; acesso só por membership ativa (RLS com FORCE RLS). Nunca autorizar por `profiles.role`, prefixo de path ou valor enviado pelo cliente.
3. **Service role só depois de autorizar no servidor** (`web/src/lib/supabase/service.ts`), nunca em código `'use client'` nem em `NEXT_PUBLIC_*`.
4. **Rotas de cron exigem `CRON_SECRET`** (`web/src/app/api/cron/*`).
5. **Calculadoras não homologadas ficam contidas** por `ClinicalReviewNotice` e `noindex`; reativar exige homologação clínica (`docs/clinical/`).
6. **Nada em produção sem runbook** ativo em `docs/runbooks/` e confirmação explícita do dono. Agentes não recebem credenciais de produção.
7. **Sem PII em logs, eventos ou relatórios** (nomes, e-mails, CPF, telefone, paths de storage, conteúdo clínico).

## Mapa de código com graphify

Consulte o grafo antes de ler arquivos inteiros. `graphify-out/` é ignorado pelo git.

```bash
uv tool install "graphifyy[sql]"
graphify extract . --code-only        # gera o grafo (AST local)
graphify cluster-only . --no-label    # comunidades
graphify explain "authorizeClinicalRoute()"
graphify affected "public.pets"       # raio de impacto
graphify path "LaudoUploader()" "public.laudos_pdf"
graphify query "<pergunta>"
graphify update .                     # ao fim de cada sprint
```

<!-- AIOX-MANAGED-START: constitution -->
## Constitution

Documento formal: `.aiox-core/constitution.md`. Gates bloqueiam violações.

| Artigo | Princípio | Severidade |
|---|---|---|
| I | CLI First | NON-NEGOTIABLE |
| II | Agent Authority | NON-NEGOTIABLE |
| III | Story-Driven Development | MUST |
| IV | No Invention | MUST |
| V | Quality First | MUST |
| VI | Absolute Imports | SHOULD |

Story-driven: todo trabalho parte de uma story em `docs/stories/`; marque checkboxes e mantenha a File List.
<!-- AIOX-MANAGED-END: constitution -->

<!-- AIOX-MANAGED-START: sistema-de-agentes -->
## Sistema de Agentes

Ative com `@agente`; comandos com `*` (`*help`, `*create-story`, `*task {nome}`, `*exit`).

| Agente | Escopo | Agente | Escopo |
|---|---|---|---|
| `@sm` | cria stories | `@dev` | implementa |
| `@po` | valida stories, backlog | `@qa` | testes, `*qa-gate` |
| `@pm` | PRD, épicos, specs | `@architect` | arquitetura |
| `@analyst` | pesquisa | `@data-engineer` | schema, RLS, SQL |
| `@ux-design-expert` | UX/UI | `@devops` | CI/CD, push, PR |

**`git push`, `gh pr create/merge` e gestão de MCP são exclusivos do `@devops`.** Fluxo: `@sm *draft → @po *validate → @dev *develop → @qa *qa-gate → @devops *push`.
<!-- AIOX-MANAGED-END: sistema-de-agentes -->

<!-- AIOX-MANAGED-START: framework-boundary -->
## Framework vs Project Boundary

- **L1 core** (`.aiox-core/core/`, `constitution.md`): nunca modificar.
- **L2 templates** (`.aiox-core/development/{tasks,templates,checklists,workflows}/`, `infrastructure/`): só estender.
- **L3 config** (`.aiox-core/data/`, `core-config.yaml`, `MEMORY.md` de agentes): mutável com cuidado.
- **L4 projeto** (`web/`, `supabase/`, `docs/`): trabalho normal. Não há deny rules versionadas em `.claude/settings.json`; a proteção desses caminhos depende destas instruções (bloqueio real: linha D-14 do plano de conclusão).
<!-- AIOX-MANAGED-END: framework-boundary -->

<!-- AIOX-MANAGED-START: rules-system -->
## Regras

`.claude/rules/` carrega regras contextuais (autoridade de agentes, ciclo de story, handoff, workflows). Algumas citam caminhos de outros projetos; na dúvida, vale este arquivo e `docs/STATUS.md`.
<!-- AIOX-MANAGED-END: rules-system -->
