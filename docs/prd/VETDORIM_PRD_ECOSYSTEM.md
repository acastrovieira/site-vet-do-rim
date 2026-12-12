# 📄 PRD & Arquitetura Técnica: Ecossistema Digital "Vet do Rim"

> **Estado vigente: ver [`docs/STATUS.md`](../STATUS.md)** (fonte única: produção, migrations, gates, pendências e decisões). O que falta e em que ordem: [`docs/plano-conclusao-2026-12.md`](../plano-conclusao-2026-12.md). Este PRD foi conferido contra o repositório em 2026-12-12 (item F-01 do plano, `@pm`): visão e decisões estratégicas do texto de 2026-07-06 mantidas; stack, rotas, modelo de dados, status e roadmap corrigidos ao estado real, com evidência. Se este documento contradisser o `STATUS.md`, vale o `STATUS.md`.

*Documento Estratégico - Engenharia de Produto & Arquitetura de Software*
*Nível: Arquiteto Staff / Solo Founder*

---

## 1. Visão Geral do Produto e Estratégia

O ecossistema "Vet do Rim" unificará a presença institucional premium, a autoridade em SEO e a aplicação SaaS ("Lab Evolution") em uma **única plataforma digital coesa**. Focado no nicho de nefrologia e urologia veterinária de alta complexidade.

**Objetivo Central:** Construir autoridade orgânica (SEO), capturar leads (veterinários/tutores) por meio de ferramentas úteis gratuitas, e convertê-los para o SaaS/Consultorias em um ambiente "AI-first" e premium.

**Restrições vigentes do projeto (não são texto de visão; vêm de `.claude/CLAUDE.md`):** o site lida com dados pessoais e clínicos reais, e segurança e LGPD vêm antes de velocidade; calculadoras não homologadas ficam contidas, e reativá-las exige homologação clínica (invariante 5; `docs/clinical/`).

---

## 2. Arquitetura Técnica (Pragmatismo Extremo para Solo Founder)

A arquitetura selecionada é o **Modular Monolith (Monolito Modular)**. Microserviços adicionariam overhead operacional massivo. O monolito modular permite código centralizado, deploy único, mas isolamento lógico.

Na prática: um único app Next.js em `web/`, publicado pela Vercel, sobre um projeto Supabase (banco, Auth, Storage e a Edge Function `parse-laudo`).

**Stack de 2026-07 (intenção e justificativas do texto original, mantidas como registro; o estado real está na tabela seguinte):**

- **Frontend/Core:** Next.js (App Router). Combina perfeitamente renderização estática (para o Blog/Institucional SEO) com renderização cliente (para o SaaS Lab Evolution).
- **Styling/UI:** TailwindCSS + shadcn/ui. Maior velocidade de mercado, sem arquivos CSS espalhados. Garante design system uniforme e premium.
- **Backend/Database:** Supabase (PostgreSQL). Evita criar e manter uma API Node.js/Express do zero. Entrega Banco de Dados, Autenticação, Storage de exames e Realtime.
- **Deploy/Infraestrutura:** Vercel. Zero devops. Push para o GitHub faz o build, cache na borda (Edge Network) global para o site carregar instantaneamente.
- **Content (Blog):** MDX (arquivos locais parseados em tempo de build). Custo zero, versão via Git. Quando escalar muito, pluga um CMS Headless (ex: Sanity).
- **Comunicações:** Resend. Simples, focado em desenvolvedores, alta entregabilidade de emails.
- **Analytics/UX:** PostHog (eventos, funil e gravação de sessão) em substituição a múltiplas ferramentas fragmentadas.

**Stack real (conferida em 2026-12-12 em `web/package.json` e `supabase/`):**

| Camada | Previsto em 2026-07 | Real hoje | Evidência |
|---|---|---|---|
| Frontend/Core | Next.js (App Router) | **Next.js 16.4.5** (App Router) com **React 19.2.4**. O antigo middleware é o `proxy.ts` do Next 16 | `web/package.json`; `web/src/proxy.ts`; `web/AGENTS.md` |
| Styling/UI | TailwindCSS + shadcn/ui | **Tailwind CSS 4** com tokens próprios em `globals.css`; **sem shadcn/ui**: componentes próprios (`Field`, `Toast`, `ThemeToggle` e outros); tema claro e escuro com `next-themes`; ícones `lucide-react`; animação `framer-motion` | `web/package.json`; `web/src/app/globals.css`; `web/src/components/ui/` |
| Backend/Database | Supabase (PostgreSQL): banco, Auth, Storage e Realtime | Supabase: banco com RLS forçada, Auth, Storage (bucket privado de laudos) e Edge Function. **Realtime não é usado** | `@supabase/ssr` 0.10.3, `@supabase/supabase-js` 2.105.4; `supabase/migrations/`; `supabase/functions/parse-laudo/` |
| Deploy/Infraestrutura | Vercel | Vercel: o painel informa que a produção é atualizada a cada push no `main`; Preview por PR | `docs/STATUS.md` §2.1, V-03; §1.1 (deployments de Preview) |
| Content (Blog) | MDX local | MDX local com `next-mdx-remote`; CMS headless não adotado (a opção continua como intenção de 2026-07) | `web/src/content/blog/`; `web/src/lib/blog.ts` |
| Comunicações | Resend | **Não implementado.** Não há Resend no código; e-mails de Auth saem pelo Supabase. SMTP próprio é decisão pendente do dono (D9; ver plano, item E-07) | `web/package.json`; `docs/STATUS.md` §4 |
| Analytics/UX | PostHog (eventos, funil e gravação de sessão) | PostHog (`posthog-js`) **só com consentimento**, sem autocapture, sem pageview automático e **sem gravação de sessão**; hoje um único evento (`iris_staging_used`) | `web/src/components/providers/PostHogProvider.tsx`; `web/src/components/ferramentas/IRISStagingModel.tsx`; `docs/architecture/ADR-004-telemetry-privacy-and-metrics-framework.md` §0 |
| IA de laudo | API da OpenAI (Structured Outputs) | Edge Function `parse-laudo`: Gemini quando há chave configurada, senão OpenAI; o resultado é gravado no laudo como aguardando revisão e só vale depois da revisão humana | `supabase/functions/parse-laudo/index.ts`; `web/src/app/api/laudos/` |
| Leitura local de laudo | — | Leitura de PDF e OCR no navegador, sem IA (`pdfjs-dist`, `tesseract.js`) | `web/src/lib/lab/local-extraction/` |
| Gráficos e exportação | — | `recharts` (planilha pública); exportação CSV e XLSX no `/lab` | `web/src/components/ferramentas/lab-free/`; `web/src/lib/lab/export-*.ts` |

**Vantagem Solo Founder:** Você codifica apenas regras de negócios e UI. O resto (infra, auth, DB) é gerenciado.

---

## 3. Estrutura do Domínio

Tudo sob `vetdorim.com.br` para alavancar o **Domain Authority (SEO)**. Subdomínios (ex: `app.vetdorim.com.br`) dividem o SEO do site. Decisão mantida: o app usa `https://www.vetdorim.com.br` como URL padrão (`web/src/app/sitemap.ts`).

**Rotas reais** (`web/src/app/`, conferidas por `find`):

| Rota | O que é | Estado |
|---|---|---|
| `/` | Institucional | Existe |
| `/blog`, `/blog/[slug]` | Artigos em MDX | Existe; 3 artigos em `web/src/content/blog/` |
| `/ferramentas` | Calculadoras clínicas | Existe; ver §4 |
| `/lab` | "Lab Evolution", área logada da equipe veterinária: painel, tutores, pacientes, laudos, revisão de leitura por IA, lançamento manual, exportação, registro de óbito, perfil | Existe |
| `/portal` | Portal do tutor | **Só uma casca:** saudação e atalhos para o site, o blog e as ferramentas, sem dado clínico (`web/src/app/portal/page.tsx`). Portal de verdade: plano, item F-04 |
| `/auth/*` | Login, cadastro, confirmação de e-mail, callback, recuperar e redefinir senha | Existe |
| `/legal/privacidade`, `/legal/termos` | Política de privacidade e termos | Existe |
| `/api/*` | Rotas de servidor (`lab`, `laudos`, `pets`, `tutores`, `cron`, `health`) | Existe; rotas de cron exigem `CRON_SECRET` |

*Intenção de 2026-07 para as rotas públicas:* `/` institucional de alta conversão e branding premium; `/blog` com artigos científicos, cluster de SEO, gerado no servidor; `/ferramentas` com calculadoras renais como lead magnets.

**Estrutura de pastas real** (substitui a "estrutura sugerida" de 2026-07, que previa route groups `(marketing)`, `(conteudo)`, `(ferramentas)`, `(auth)`, `(saas)`; o código não usa route groups):

```text
web/src
  proxy.ts            # sessão Supabase e área por papel (antigo middleware)
  /app
    page.tsx          # institucional
    /blog             # lista e [slug]
    /ferramentas      # calculadoras públicas e contidas
    /lab              # Lab Evolution (logado)
    /portal           # portal do tutor (casca)
    /auth             # fluxos de entrada
    /legal            # privacidade e termos
    /api              # rotas de servidor
  /components
    /ui               # componentes próprios (sem shadcn/ui)
    /marketing /ferramentas /lab /auth /providers
  /content/blog       # artigos .mdx
  /lib
    /supabase         # clientes server/client/service
    json-ld.ts        # dados estruturados (não há /lib/seo)
    server-authorization.ts  # authorizeClinicalRoute() nas rotas clínicas
```

---

## 4. SEO — Prioridade Máxima (Mecanismo de Crescimento)

- **Topical Authority:** Criar "Clusters" de conteúdo sobre Doença Renal Crônica, Hemodiálise Veterinária e Urolitíase. *Hoje:* 3 artigos (estadiamento IRIS da DRC, manejo nutricional na doença renal, taxa de filtração glomerular); nenhum sobre hemodiálise ou urolitíase. Sem item no plano.
- **EEAT (Expertise, Authoritativeness, Trustworthiness):** Fundamental no nicho médico (YMYL - Your Money or Your Life). Todo artigo terá Schema Markup do tipo `MedicalWebPage` e `Person` com seu CRMV atrelado. *Hoje:* a estrutura `MedicalWebPage` com autor `Person` está em `web/src/app/blog/[slug]/page.tsx`, e o CRMV só entra se o artigo o declarar; nenhum dos 3 artigos declara CRMV e o autor de todos é a marca "Vet do Rim" (`web/src/content/blog/*.mdx`).
- **Technical SEO:**
  - *Core Web Vitals*: Foco total em LCP (carregamento < 2s) usando `next/image` e `next/font`. *Hoje:* `next/font` em uso (`web/src/app/layout.tsx`); medição de LCP sem evidência no repositório.
  - *Semantic HTML*: H1 único, H2 hierárquicos, tags `<article>` e `<aside>`.
  - *Sitemap e robots:* gerados por `web/src/app/sitemap.ts` e `web/src/app/robots.ts`; `robots` bloqueia as áreas logadas (`/lab/`, `/portal`, `/admin/`, `/dashboard/`), `/api/` e `/auth/`.
- **Growth Funnel (Lead Magnets):** Ferramentas clínicas abertas na web.
  - *Texto de 2026-07:* "O Vet preenche os dados do paciente, vê um resultado parcial, e precisa criar conta gratuita para salvar e ver os insights completos da TFG."
  - **Alterado por decisão do dono (2026-12-02, ramo A, `STATUS.md` §4):** o resultado da IRIS (estágios 2 a 4) fica aberto, com aviso de que deve ser confirmado pelo médico-veterinário; o funil não oferece "criar conta" para desbloquear conduta.

**Ferramentas hoje** (`web/src/app/ferramentas/`):

| Ferramenta | Situação |
|---|---|
| Estadiamento IRIS da DRC (usa o cálculo de TFG de `web/src/lib/tfg-calculator.ts`; não há página própria de TFG) | Pública e indexada |
| Classificação de Injúria Renal Aguda | Página indexada; a calculadora fica atrás do `VetOnlyGate`, só para usuário logado com papel `vet` ou `admin` (`web/src/app/ferramentas/injuria-renal-aguda/page.tsx`; `web/src/components/ferramentas/VetOnlyGate.tsx`) |
| Planilha laboratorial (acompanhamento evolutivo, dados só no navegador) | Pública e indexada |
| Controle de peso | Pública e indexada |
| Fluidoterapia, Reposição eletrolítica, Dieta renal | **Contidas:** `ClinicalReviewNotice` na página e `robots: { index: false }`, fora do sitemap. Reativar exige homologação clínica assinada (plano, Sprint C: C-02, C-05, C-06) |

---

## 5. Estratégia IA - Evolução AI-First

Não complique o MVP, mas deixe a base pronta:

- **Base:** o texto de 2026-07 dizia "PostgreSQL no Supabase já suporta `pgvector`" e marcava como pronto. *Hoje:* nenhuma migration habilita a extensão `vector`. Sem item no plano.
- **Fase 2 (Automação de Exames):** *Texto de 2026-07:* Vet faz upload do PDF de hemograma. Usar API da OpenAI (Structured Outputs) para ler o PDF, extrair ureia, creatinina, fósforo, e salvar formatado no JSONB do Supabase. Reduz tempo de digitação a zero. *Hoje: implementada.* O destino em JSONB se manteve; o que mudou foi o provedor, o fluxo de reserva e claim e a revisão humana:
  - envio do PDF por reserva de upload ao Storage privado (`web/src/app/api/laudos/reserve/`);
  - leitura pela Edge Function `parse-laudo` (Gemini quando há chave configurada, senão OpenAI), com cota de IA por usuário e ciclo de claim, finalização e estorno da cota;
  - a Edge Function grava o resultado no laudo com estado "aguardando revisão"; ele só vale depois da **revisão humana** (`web/src/app/api/laudos/[id]/review/`, `web/src/components/lab/AiResultReview.tsx`);
  - o resultado revisado fica em `laudos_pdf.resultado_ia` (JSONB validado por contrato), que é a fonte de verdade lida pela tabela evolutiva e pela exportação; `exam_result_items` deixou de ser escrita ([ADR-005](../architecture/ADR-005-exam-result-items-destino.md) §2);
  - alternativas sem IA: leitura local de PDF e OCR no navegador, lançamento manual e entrada por foto (story `LAB-ING-002`).
- **Fase 3 (Agente Clínico RAG):** Um chatbot no painel que analisa o histórico do paciente do Lab e sugere manejo baseado apenas em diretrizes da literatura veterinária embutidas no seu banco vetorial. *Hoje:* não implementado; sem item no plano. A parte "IRIS a partir do histórico", sem RAG, é o item F-03 do plano.

---

## 6. UX/UI e Branding Premium

- **"Clinical Luxury":** Design minimalista, focado em ciência e empatia.
- **Paleta de Cores:** *Texto de 2026-07:* Fundo principal `White` (#FFFFFF) ou `Off-white` (#FAFAFA). Acentos em Tons de `Slate` (Cinza Azulado) para sobriedade e `Sky Blue` (#0ea5e9) para tecnologia/confiança. *Hoje:* tokens próprios `brand` (azul-marinho), `science` e `gold` em `web/src/app/globals.css`, inspirados no [`manual-marca-vet-do-rim.md`](../manual-marca-vet-do-rim.md) mas com valores que não coincidem com os do manual; a conferência paleta × manual e o tema escuro nativo são o item D-01 do plano.
- **Tipografia:** *Texto de 2026-07:* `Inter` para clareza em dashboards com muitos números, ou `Plus Jakarta Sans` para marketing. *Hoje:* `Inter` para texto e `Playfair Display` para títulos (`web/src/app/layout.tsx`); `Plus Jakarta Sans` não é usada.
- **Interações:** *Texto de 2026-07:* Zero telas de carregamento brancas (usar skeletons no shadcn/ui). Animações de micro-interação suaves (`transition-all duration-300`). *Hoje:* estado de carregamento do `/lab` em `web/src/app/lab/loading.tsx`, sem shadcn/ui.
- **Acessibilidade:** Contrastes estritos na área de laudos (médicos podem estar com pressa ou em ambientes muito iluminados). *Hoje:* contraste e componente `Field` medidos nas páginas públicas (`docs/ux/especificacao-contraste-e-field.md`); acessibilidade do `/lab`: plano, item B-07 (`ITER-005.1`).

---

## 7. Estrutura de Banco de Dados (Visão Macro Supabase)

Arquitetura RDBMS limpa com políticas Row Level Security (RLS). O esboço SQL de 2026-07 (tabelas `patients` e `exams`, RLS por `vet_id = auth.uid()`) **não corresponde ao banco real** e foi retirado. O modelo real está em `supabase/migrations/` (append-only, protegidas por `supabase/migration-integrity.json`) e na [ADR-001](../architecture/ADR-001-tenancy-clinica-rls.md).

**Tenancy por clínica (invariante 2 de `.claude/CLAUDE.md`):** todo dado clínico pertence a uma clínica (`clinic_id`) e só é acessado por membership ativa em `clinic_memberships` (papéis `clinic_admin`, `vet`, `recepcao`), com RLS forçada (FORCE RLS). Nas rotas clínicas, o servidor autoriza por `authorizeClinicalRoute()` (`web/src/lib/server-authorization.ts`) antes de ler o corpo e de qualquer uso da service role: exige sessão, papel de perfil `vet` ou `admin` e membership ativa `vet` ou `clinic_admin` na clínica ativa (`recepcao` fica fora das rotas clínicas). O `profiles.role` (`vet`, `tutor`, `admin`) escolhe a área (`/lab` ou `/portal`) no `proxy.ts` e é pré-condição nas rotas clínicas e no `parse-laudo`, nunca suficiente: o acesso a dado clínico exige membership ativa.

| Tabela (schema `public`) | Papel |
|---|---|
| `profiles` | Extensão de `auth.users`: papel de área (`vet`, `tutor`, `admin`) e nome |
| `clinics`, `clinic_memberships` | Clínicas e vínculo usuário–clínica com papel |
| `tutores`, `pets` | Tutores e pacientes, por clínica |
| `laudos_pdf` | Laudos enviados, estado da leitura e resultado revisado (`resultado_ia`, JSONB), fonte de verdade dos exames |
| `pet_death_events` | Registro de óbito, só acréscimo |
| `exam_result_items` | Não é mais escrita nem lida pelo app; linhas antigas mantidas como estão ([ADR-005](../architecture/ADR-005-exam-result-items-destino.md)) |
| `colaboradores`, `triagens`, `follow_ups` | Tabelas herdadas (`colaboradores` guarda o CRMV); nenhuma é lida pelas telas de `web/src` hoje |

Tabelas de controle (claims de IA, limites de taxa, submissões) ficam no schema `private`.

O dono registrou em 2026-12-09 requisitos para outro modelo de acesso (vínculo pet–tutor, veterinário liberado pelo tutor): [`vinculo-tutor-veterinario-requisitos-do-dono.md`](vinculo-tutor-veterinario-requisitos-do-dono.md). O épico não foi aberto nem aprovado; até decisão explícita do dono, vale a tenancy por clínica descrita acima.

---

## 8. Roadmap de Execução (Evolutivo)

**Estado e ordem atuais:** [`docs/STATUS.md`](../STATUS.md) (o que está no `main` e em produção) e [`docs/plano-conclusao-2026-12.md`](../plano-conclusao-2026-12.md) (Sprints A a G; produto na Sprint F). As fases abaixo são as de 2026-07; os prazos originais ("Semanas 1-4", "Meses 2-3", "Meses 4+") venceram e foram retirados.

### Fase 1: MVP & Dominação Orgânica

| Entrega | Situação |
|---|---|
| Setup do Next.js App Router (Monolito) | Feito |
| Landing pages institucionais | Feito (`/`) |
| Blog MDX focado em SEO + primeiros 5 artigos | Parcial: blog feito, 3 artigos. Sem item no plano para os demais |
| Autenticação Supabase | Feito (`/auth`) |
| "Lab Evolution" na rota `/lab` | Feito |

### Fase 2: Conversão & Inteligência

| Entrega | Situação |
|---|---|
| "Ferramentas Abertas" (lead magnets de SEO) | Parcial: 3 abertas, 1 restrita a profissional logado (IRA) e 3 contidas até a homologação (plano, Sprint C) |
| Upload de arquivos no Supabase Storage | Feito (laudos em bucket privado) |
| IA: upload de PDF de laudo e extração automática | Feito, além de POC (§5) |
| Gráficos renais longitudinais dos pacientes | Não implementado no `/lab` (há tabela evolutiva; gráficos só na planilha pública). Ver plano, item F-03 |

### Fase 3: SaaS Pleno e Comunidade

| Entrega | Situação |
|---|---|
| Integração Stripe Checkout (Freemium → Premium) | Não implementado; sem item no plano |
| Multiusuário (clínica com sub-contas de vets) | Parcial: o modelo de dados existe (clínicas, memberships, seletor de clínica no `/lab`); gestão de clínica e membros não existe. Ver plano, item F-02 |
| RAG inteligente ("Baseado nestes últimos 3 exames, qual o estadiamento IRIS?") | Não implementado; RAG sem item no plano. IRIS a partir do histórico: plano, item F-03 |
| (fora do texto de 2026-07) Portal do tutor | Casca (§3). Ver plano, item F-04 |

---

## 9. DevOps e Infraestrutura

- **Controle de Versão:** GitHub (`main` = Prod). Segundo o painel da Vercel, a produção é atualizada a cada push no `main` (`STATUS.md` §2.1, V-03).
- **Ambientes:**
  - `Local` (Supabase CLI + Next.js localhost). CLI como dependência de desenvolvimento (`supabase` em `web/package.json`).
  - `Preview` (Vercel gera URLs únicos por PR).
  - `Production` (Branch main).
  - `Staging` e E2E autenticado hospedado: prontos no repositório e dormentes até a ativação pelo dono (plano, item A-09; runbook `docs/runbooks/iter-004-ativacao-ci-staging.md`).
- **Segurança:** `web/src/proxy.ts` (antigo middleware) exige sessão em `/lab` e `/portal` e escolhe a área pelo papel; dado clínico só com membership ativa, autorizada no servidor por `authorizeClinicalRoute()` e por RLS forçada (§7); CSP em `web/src/lib/security-headers.ts`; rotas de cron com `CRON_SECRET`; nada em produção sem runbook em `docs/runbooks/` e confirmação do dono.
- **Testes:** testes unitários (`web/tests/unit`), E2E com Playwright (`web/tests/e2e`) e pgTAP (`supabase/tests/`) no CI. Resultados e contagens: `STATUS.md`.

---

## 10. Checklist de Lançamento

Situação de cada item em 2026-12-12. O checklist de lançamento final é o item G-02 do plano.

- [ ] Conectar Vercel ao Domínio `vetdorim.com.br` (Cloudflare DNS proxy desativado para o deploy inicial da Vercel gerenciar os certificados SSL). *Sem evidência no repositório*: o `STATUS.md` (V-01) registra que o domínio próprio não aparecia na captura do painel; a configuração de DNS não está registrada.
- [ ] Executar Lighthouse SEO > 95 em mobile e desktop. *Sem evidência de medição.*
- [ ] Sitemap e Robots.txt gerados e validados no Google Search Console. *Gerados* (`sitemap.ts`, `robots.ts`); validação no Search Console sem evidência.
- [ ] RLS do Supabase amplamente testado (usuário A tentando acessar paciente de usuário B recebe array vazio). *Em local e CI:* pgTAP de isolamento entre clínicas (`supabase/tests/tenancy_negative_test.sql` e outros). Estado em produção: `STATUS.md` §2.
- [ ] Configuração DKIM/SPF do Resend no DNS para evitar que emails de "Recuperação de Senha" caiam no Spam. *Não implementado:* Resend não é usado; SMTP próprio com SPF/DKIM/DMARC é a decisão D9 (plano, item E-07).
- [ ] Analytics (PostHog) configurado focado em rastrear o funil: `Artigo` -> `Ferramenta` -> `Cadastro Lab`. *Não implementado:* um único evento hoje (§2). Sem item no plano; a ADR-004 §0 lista o utilitário central de eventos como pendência.

---

## 11. Registro de alterações

| Data | Alteração | Quem |
|---|---|---|
| 2026-07-06 | Versão original (autoria não registrada no documento) | — |
| 2026-12-01 | Aviso de desatualização no topo (`ITER-000`) | `@po` |
| 2026-12-12 | F-01: conferência contra o repositório. Mantidas visão (§1), decisão de domínio único (§3), estratégia de SEO e de IA (§4, §5) e princípios de UX (§6). Corrigidos stack e versões (§2), rotas e pastas reais (§3), ferramentas contidas (§4), modelo de dados e tenancy por `clinic_id` (§7), segurança pelo `proxy.ts` (§9). Status e roadmap passam a apontar para `STATUS.md` e para o plano, com a situação de cada entrega (§8, §10). Funil de cadastro marcado como alterado pela decisão do dono de 2026-12-02. Corrigidos "Vete do Rim" e "Validadada" | `@pm` |
| 2026-12-12 | F-01, iteração 2 (gate FAIL do `@qa`): resultado de exame em `laudos_pdf.resultado_ia` conforme a ADR-005 (§5, §7); autorização das rotas por `authorizeClinicalRoute()` (§3, §7, §9); IRA restrita a profissional (§4, §8); CRMV ausente nos artigos (§4); paleta como tokens próprios, conferência no D-01 (§6). Restaurados como registro os textos de 2026-07 que a iteração 1 tinha tirado sem registro: justificativas da stack (inclusive a opção de CMS headless), propósito das rotas, frase da Fase 2 ("Reduz tempo de digitação a zero"), paleta, tipografia e interações originais. Continuam fora, com motivo: o esboço SQL (não corresponde ao banco, §7), a estrutura de pastas com route groups (não existe, §3) e os prazos das fases (vencidos, §8) | `@pm` |
| 2026-12-12 | F-01, iteração 3 (gate CONCERNS do `@qa`): prefixo *Texto de 2026-07* nos textos restaurados da Fase 2, Tipografia e Interações (§5, §6); redação do provedor de IA igual à §2 (§5); `exam_result_items` com "linhas antigas mantidas como estão" (§7); adjetivos de 2026-07 das rotas públicas movidos para nota de intenção abaixo da tabela (§3) | `@pm` |
