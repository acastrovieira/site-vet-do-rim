# Runbook — Observabilidade & Alertas de Segurança (Zero-PII)

Este runbook documenta os eventos estruturados, limiares de alerta e o endpoint operacional de leitura adicionados na **Iteração A**, preservando integralmente a política de não registrar PII, e-mails, IPs brutos, cookies, payloads clínicos ou UUIDs reais em logs.

---

## 1. Arquitetura de Telemetria

- **Módulo central:** [`security-telemetry.ts`](../../web/src/lib/security-telemetry.ts) (compatível com Proxy/Edge e Node.js, sem dependências `node:*`).
- **Formato de log (Next.js / Vercel):**
  ```text
  [security] event=<tipo_allowlisted> {"event":"...","status":429,"layer":"rate_limit_db","scope":"laudo_reserve","timestamp":"...","code":"RATE_LIMITED","retryAfterSeconds":60}
  ```
- **Formato de log (Edge Function `parse-laudo`):**
  - `[parse-laudo] event=authorization_unavailable`
  - `[parse-laudo] event=rate_limit_exceeded` (`{ layer: "instance" | "distributed" }`)
  - Demais eventos existentes (`event=processing_failed`, `event=distributed_rate_limit_unavailable`, etc.).
- **Garantia Zero-PII:**
  - `sanitizeTelemetryRoutePath` reduz qualquer UUID e segmento numérico longo (`>= 4` dígitos) para `:id` e remove query strings/fragmentos.
  - `sanitizeTelemetryScope` substitui por `redacted` qualquer valor contendo `@`, `?`, `=`, espaço, `eyJ`, `bearer` ou UUID.
  - Nenhum log foi adicionado a [`/auth/callback`](../../web/src/app/auth/callback/route.ts) (preservando o contrato de higienização de callback).
  - ITER-003: o `POST /auth/confirmar/verificar` (link de e-mail) registra só `csrf_rejected` com `scope=auth_confirm` ([`auth-email-confirmation.ts`](../../web/src/lib/auth-email-confirmation.ts)); nunca token, e-mail ou erro bruto do provedor.

---

## 2. Catálogo de Eventos & Limiares (Janela Deslizante de 15 Minutos)

| Evento Allowlisted | Severidade do Alerta | Limiar (15 min) | Camadas Instrumentadas | Código(s) Comuns |
| --- | --- | --- | --- | --- |
| `extraction_storage_mismatch` | **critical** | `1` | `api` (`/api/laudos/:id/abandon`, `/api/laudos/:id/results-local`) | `PATH_MISMATCH` |
| `authorization_unavailable` | **critical** | `3` | `authz` (`profiles`, `clinic_memberships`) + `parse-laudo` | `AUTHORIZATION_UNAVAILABLE` |
| `rate_limit_unavailable` | **high** | `3` | `rate_limit_db` (`consume_clinical_rate_limit`) | `RATE_LIMIT_UNAVAILABLE` |
| `csrf_rejected` | **high** | `5` | `api` (`assertSameOriginMutation`, `/api/lab/export`, `/auth/confirmar/verificar` com `scope=auth_confirm`) | `CSRF_REJECTED` |
| `cron_auth_failed` | **high** | `5` | `cron` (`keep-alive`, `cleanup-storage`, `purge-claim-events`, `health/security`) | `CRON_UNAUTHORIZED` |
| `rls_denied` | **high** | `5` | `api` (`/api/pets*`, `/api/tutores*`) | `RLS_DENIED` |
| `proxy_invalid_path` | **medium** | `10` | `proxy` (`normalizePathname`) | `INVALID_PATH` |
| `authorization_forbidden` | **medium** | `15` | `authz` (`profiles_role`) | `FORBIDDEN` |
| `rate_limit_exceeded` | **medium** | `20` | `rate_limit_ip`, `rate_limit_db` + `parse-laudo` | `IP_RATE_LIMITED`, `RATE_LIMITED` |

**Status agregado calculado pelo snapshot:**
- `healthy`: nenhum alerta ativo na janela de 15 minutos.
- `elevated`: um ou mais alertas `medium` ou `high` ativos.
- `degraded`: ao menos um alerta `critical` ativo.

---

## 3. Consulta ao Snapshot Operacional (`GET /api/health/security`)

- **Endpoint:** [`route.ts`](../../web/src/app/api/health/security/route.ts)
- **Autenticação obrigatória:** `Authorization: Bearer <CRON_SECRET>` (comparado via `SHA-256` + `timingSafeEqual`; secret `< 32` chars responde `503`).
- **Rate limit:** `20 req/min` por IP (`health_security`).
- **Headers:** `Cache-Control: no-store, no-cache, max-age=0, must-revalidate`.
- **Exemplo de leitura (sem expor segredo no histórico):**
  ```bash
  curl -sS -H "Authorization: Bearer $CRON_SECRET" https://www.vetdorim.com.br/api/health/security
  ```
- **Limitação arquitetural em serverless:** os contadores em memória no `GET /api/health/security` refletem a instância que atendeu à requisição; a visão consolidada entre réplicas deve consultar os drenos de log da Vercel e Supabase Logs filtrando por `"[security] event="` e `"[parse-laudo] event="`.

---

## 4. Ações Recomendadas por Alerta

1. **`extraction_storage_mismatch` (`critical`, limiar 1):** investigar imediatamente divergência entre `clinic_id`/`storage_path` gravado em `laudos_pdf` e o caminho canônico esperado (`clinics/<clinic>/laudos/<laudo>/original.pdf`). Conferir se houve tentativa de manipulação de ID ou dado legado pré-constraint.
2. **`authorization_unavailable` / `rate_limit_unavailable` (`critical`/`high`):** verificar conectividade e saúde do projeto Supabase (Data API, Postgres, RPC `consume_clinical_rate_limit`, permissões em `profiles`/`clinic_memberships`).
3. **`csrf_rejected` / `cron_auth_failed` / `rls_denied` (`high`):** checar nos logs agregados qual `scope` concentrou rejeições (sem expor PII) para distinguir origem de ataque automatizado, token de cron expirado ou bug de UI chamando mutação sem vínculo de clínica.
4. **`proxy_invalid_path` / `rate_limit_exceeded` (`medium`):** confirmar se há varredura automatizada nas rotas públicas/auth e avaliar ajuste fino de regras no WAF/Vercel Firewall caso o volume persista.
5. **`[parse-laudo] event=distributed_rate_limit_unavailable`:** a leitura por IA está recusando pedidos (falha fechada da ITER-003, AC19). Verificar a RPC `consume_clinical_rate_limit` e o segredo `SUPABASE_ANON_KEY` da Edge Function.

---

## 5. Alerta real: log drain e regras (ITER-003, AC21)

Os contadores do §3 vivem em memória de cada instância e se perdem. O alerta real depende de enviar os logs a um destino externo (*log drain*) que conte as linhas e avise o dono. **O destino, a conta e quem recebe o aviso são decisão do dono (D11)**; nenhuma credencial do destino entra no repositório. Passo a passo da ativação e teste ponta a ponta: [`iter-003-aplicacao-producao.md`](iter-003-aplicacao-producao.md), passo 9.

### 5.1 Origem dos logs

| Origem | Prefixo da linha | Como chega ao destino |
|---|---|---|
| App na Vercel (rotas, proxy) | `[security] event=<evento>` seguido de JSON | *Log Drain* da Vercel, ambiente Production (disponibilidade no plano atual: **não verificada**) |
| Edge Function `parse-laudo` | `[parse-laudo] event=<evento>` | drain do Supabase (disponibilidade no plano Free: **não verificada**); sem ele, leitura semanal em *Edge Functions* → `parse-laudo` → *Logs* |

### 5.2 Regras (evento → regra → limiar)

Janela de 15 minutos, contagem de linhas em **todas** as instâncias (o destino soma; o snapshot do §3 não). Limiares e severidades iguais a `SECURITY_ALERT_THRESHOLDS` em `security-telemetry.ts`, salvo indicação.

| Evento | Regra no destino (texto procurado) | Limiar (15 min) | Severidade | Ação (§4) |
|---|---|---|---|---|
| `extraction_storage_mismatch` | `[security] event=extraction_storage_mismatch` | ≥ 1 | critical | item 1 |
| `authorization_unavailable` | `event=authorization_unavailable` (app e `parse-laudo`) | ≥ 3 | critical | item 2 |
| `rate_limit_unavailable` | `[security] event=rate_limit_unavailable` | ≥ 3 | high | item 2 |
| `csrf_rejected` | `[security] event=csrf_rejected` | ≥ 5 | high | item 3 |
| `cron_auth_failed` | `[security] event=cron_auth_failed` | ≥ 5 | high | item 3 (evento usado no teste ponta a ponta) |
| `rls_denied` | `[security] event=rls_denied` | ≥ 5 | high | item 3 |
| `proxy_invalid_path` | `[security] event=proxy_invalid_path` | ≥ 10 | medium | item 4 |
| `authorization_forbidden` | `[security] event=authorization_forbidden` | ≥ 15 | medium | item 4 |
| `rate_limit_exceeded` | `event=rate_limit_exceeded` (app e `parse-laudo`) | ≥ 20 | medium | item 4 |
| `distributed_rate_limit_unavailable` (Edge Function) | `[parse-laudo] event=distributed_rate_limit_unavailable` | ≥ 1 (proposta do @devops; não está em `SECURITY_ALERT_THRESHOLDS`, que é só do app) | high | item 5 |
| Eventos novos da ITER-003 no app (por exemplo falha do contador sem login nas rotas de autenticação, falha de captcha, falha de confirmação de e-mail) | **PENDENTE-@dev**: o @dev lista aqui cada evento acrescentado a `SECURITY_EVENT_TYPES` nos blocos 2a/2c, com limiar e severidade iguais aos do código | | | |

Eventos allowlisted hoje em `SECURITY_EVENT_TYPES` (conferido em 2026-12-02): `rate_limit_exceeded`, `rate_limit_unavailable`, `csrf_rejected`, `authorization_unavailable`, `authorization_forbidden`, `proxy_invalid_path`, `cron_auth_failed`, `extraction_storage_mismatch`, `rls_denied`.

### 5.3 Teste ponta a ponta (dono, depois de ligar o alerta)

Abrir 6 vezes seguidas `https://<domínio-do-site>/api/cron/keep-alive` no navegador, sem segredo: cada resposta é 401 e gera `cron_auth_failed` (limiar 5). O alerta deve chegar ao destino em poucos minutos. Nada é executado no banco. Registrar em `docs/STATUS.md` só "recebido sim/não" e o tempo.

### 5.4 Privacidade no destino

O destino recebe só as linhas acima (evento, status, camada, escopo saneado, rota com `:id`, código). Se o drain exigir enviar **todo** o log da função, conferir antes que nenhuma outra linha do app registra PII (contrato do ADR-004); na dúvida, filtrar no próprio drain pelos prefixos `[security]` e `[parse-laudo]`.
