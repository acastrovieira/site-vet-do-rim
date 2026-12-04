# Story SITE-001: Assinatura "Desenvolvido por Anderflow Labs" em todas as páginas públicas e na área logada

> **ID.** `SITE-001` abre a série `SITE-` (identidade e elementos transversais do site). Não cabe em `ITER-` (sprints do plano de 2026-12, que não prevê esta entrega), `HOMOL-` (homologação clínica), `LAB-` (Lab Evolution) nem `AUDIT-` (achados de auditoria). O nome do arquivo segue o padrão `ITER-002.1.reenvio-laudo-e-refund.md`.

## Status

**Draft** (@sm, `*draft`, 2026-12-04). Próximo passo: `@po *validate-story-draft SITE-001`. As respostas do dono às "Perguntas abertas" (fim do arquivo) não bloqueiam o início de nenhum AC: cada pergunta tem um **padrão até a resposta** (seção Decisões). Nada em produção; sem migration.

**Executor:** @dev (componente, encaixe nos layouts, testes). @ux-design-expert consultado só para posição e tamanho no `LabShell` e no `Footer` (sem inventar marca, ver Restrições).
**Quality gate:** @qa (`*qa-gate`), diferente do executor. CodeRabbit indisponível neste ambiente (a CLI só roda em WSL); revisão manual do @qa em QA Results.
**Quality gate tools:** `npm run lint`, `npm run typecheck`, `npm test` (inclui o piso de cobertura); `npm run build` e o grupo E2E `public` (`check:predeploy`) para o AC10.
**Fonte:** pedido literal do dono, 2026-12-04: "lembra de colocar uma assinatura da anderflow labs em todas as páginas e ferramentas do projeto". Definições do dono em resposta a três perguntas: (1) texto "Desenvolvido por Anderflow Labs" ("perfeito"); (2) link "anderflow.com"; (3) onde: "no rodapé e área logada".

## Story

**Como** dono do Vet do Rim e da Anderflow Labs,
**quero** que o texto "Desenvolvido por Anderflow Labs", com link para anderflow.com, apareça no rodapé de toda página pública (inclusive as ferramentas) e na área logada,
**para que** o crédito de autoria esteja em todo o site, vindo de um único componente, sem alterar avisos clínicos, indexação, política de segurança de conteúdo nem a privacidade dos usuários.

## Contexto

### Estado de partida (fatos conferidos por leitura, branch `claude/epic-babbage-iwn0h6`, HEAD `4cbcee4`)

- `web/src/components/marketing/Footer.tsx` é um Server Component. Termina em `<p>© {new Date().getFullYear()} Vet do Rim. Todos os direitos reservados.</p>`, ao lado de "Privacidade", `CookiePreferencesButton` e "Conteúdo educacional. Não substitui consulta veterinária presencial." (linhas 187 a 202). **Não cita Anderflow.** Busca por "anderflow" no repositório (fora de `node_modules` e `.git`): só uma menção em `docs/clinical/eletrolitos/material-do-dono-2026-12-03-complementos-e-fontes.md`; nenhuma em `web/`.
- A cor da linha do copyright é `rgba(200,230,215,0.28)` sobre o azul marinho `#0F2244`→`#091530`. **Não medido**; a razão de contraste parece abaixo de 4,5:1. A assinatura não deve herdar essa cor sem medir (AC6).
- O `Footer` é montado **por página** (não por layout). O layout raiz (`web/src/app/layout.tsx`) só renderiza `children`, `WhatsAppFloat` (`fixed bottom-6 right-6 z-50`) e `CookieBanner` (`fixed bottom-0 z-[100]`); os dois flutuantes podem cobrir a assinatura no fim da página (AC7).
- Os layouts de segmento (`blog`, `ferramentas`, `legal`: `StaticDocumentTheme`; `auth`, `portal`: `NonceDocumentTheme`) só aplicam o tema. O `lab/layout.tsx` monta o `LabShell` (cliente, barra lateral + `<main>`), **sem rodapé**.
- A CSP (`web/src/lib/security-headers.ts`) tem `form-action 'self'` e `connect-src` sem o domínio; um `<a href>` de navegação externa **não** é governado por `connect-src` nem por `frame-src`: o link não exige mudança na CSP.

### Mapa de layouts e páginas (rodapé hoje)

**Layouts e telas globais**

| Arquivo | O que é | Rodapé hoje |
|---|---|---|
| `web/src/app/layout.tsx` | raiz (`WhatsAppFloat`, `CookieBanner`) | Não |
| `web/src/app/blog/layout.tsx`, `ferramentas/layout.tsx`, `legal/layout.tsx` | tema estático (classe B da CSP) | Não (o `Footer` vem da página) |
| `web/src/app/auth/layout.tsx` | tema com nonce (classe A) | Não |
| `web/src/app/portal/layout.tsx` | tema com nonce (classe A) | Não |
| `web/src/app/lab/layout.tsx` + `components/lab/LabShell.tsx` | área logada (`noindex`, `force-dynamic`) | **Não** |
| `web/src/app/not-found.tsx` | 404 global | **Sim** (`<Footer />`) |
| `web/src/app/error.tsx` | boundary de erro (dentro do layout raiz) | Não |
| `web/src/app/global-error.tsx` | boundary raiz (próprio `<html>`, estilos inline, sem CSS global) | Não |

**Páginas (29 `page.tsx`)**

| Rota | Arquivo | Rodapé hoje |
|---|---|---|
| `/` | `app/page.tsx` | Sim |
| `/blog` | `app/blog/page.tsx` | Sim |
| `/blog/[slug]` | `app/blog/[slug]/page.tsx` | Sim |
| `/legal/privacidade`, `/legal/termos` | `app/legal/*/page.tsx` | Sim |
| `/ferramentas` | `app/ferramentas/page.tsx` | Sim |
| `/ferramentas/estadiamento-iris`, `injuria-renal-aguda`, `controle-de-peso`, `planilha-laboratorial` | `app/ferramentas/*/page.tsx` | Sim |
| `/ferramentas/dieta-renal`, `fluidoterapia`, `reposicao-eletrolitica` (contidas: `ClinicalReviewNotice` + `noindex`) | `app/ferramentas/*/page.tsx` | Sim |
| `/auth/login`, `cadastro`, `confirmar`, `recuperar-senha`, `redefinir-senha` | `app/auth/*/page.tsx` | **Não** |
| `/portal` | `app/portal/page.tsx` | **Não** |
| `/lab`, `/lab/perfil` | `app/lab/page.tsx`, `app/lab/perfil/page.tsx` | **Não** |
| `/lab/pacientes`, `/lab/pacientes/novo`, `/lab/pacientes/[petId]`, `/lab/pacientes/[petId]/laudos`, `/lab/pacientes/[petId]/laudos/[laudoId]/revisao` | `app/lab/pacientes/**/page.tsx` | **Não** |
| `/lab/tutores`, `/lab/tutores/novo`, `/lab/tutores/[id]` | `app/lab/tutores/**/page.tsx` | **Não** |

Resumo: das 29 páginas, **13 têm `Footer`** (raiz, 2 `blog`, 2 `legal`, 8 `ferramentas`, estas com `/ferramentas` e as 7 ferramentas) e **16 não têm rodapé** (5 `auth`, 1 `portal`, 10 `lab`). O `not-found` tem `Footer`; `error.tsx` e `global-error.tsx` não. O @dev confere com o guardrail do AC9, que enumera os arquivos do disco e não depende desta tabela.

> Nota de conferência (@sm): a lista autoritativa é `find web/src/app -name page.tsx` (29 arquivos: 5 `auth`, 2 `blog`, 8 `ferramentas`, 10 `lab`, 2 `legal`, 1 raiz, 1 `portal`). Públicas com `Footer`: raiz, 2 `blog`, 2 `legal`, 8 `ferramentas` = 13; sem rodapé: 5 `auth`, 1 `portal`, 10 `lab` = 16; total 29.

## Restrições explícitas

1. **Artigo IV (No Invention).** Nada de logo, slogan, cor de marca, texto adicional ou URL além do que o dono definiu: texto "Desenvolvido por Anderflow Labs" e destino "anderflow.com". A forma exata da URL é a pergunta 1 (padrão até a resposta no AC2).
2. **Um componente, um texto.** O texto e a URL existem em **um só lugar** (constante + componente). Nenhum layout ou página repete a string.
3. **Sem rastreador, sem script externo, sem imagem remota, sem fonte remota.** Só texto e `<a>`. Nenhum `NEXT_PUBLIC_*` novo. Nenhum evento (PostHog) no clique.
4. **CSP inalterada.** `web/src/lib/security-headers.ts` sem diff (o link não exige).
5. **Não interferir em avisos clínicos nem em indexação.** `ClinicalReviewNotice`, o aviso de responsabilidade das calculadoras, `noindex` e `metadata` das páginas ficam sem diff de comportamento. A assinatura fica **fora** da região desses avisos.
6. **Páginas estáticas continuam estáticas.** O componente não lê `headers()`, `cookies()` nem nonce (classe B da CSP híbrida, ITER-003 D12).
7. **Sem PII** em texto, atributos, logs ou eventos. A assinatura não carrega nome de clínica, usuário ou paciente.
8. **Fora de escopo:** troca do e-mail de suporte do rodapé (assunto separado, ainda não decidido); qualquer mudança nas calculadoras; reativação de calculadoras contidas.
9. Next 16: ler o guia relevante em `web/node_modules/next/dist/docs/` antes de mexer em layout (aviso de `web/AGENTS.md`).

## Dependências

- Resposta do dono às "Perguntas abertas" (fim). Nenhuma bloqueia o início; cada uma tem padrão.
- Nenhuma dependência de código, migration ou produção. Convive com `HOMOL-001.2` (não toca `web/src/app/ferramentas/reposicao-eletrolitica/` nem calculadoras; o `Footer` já é montado lá). Se `ITER-006.1` (tokens e tema escuro) estiver em curso, a cor da assinatura usa os tokens vigentes no momento do `*develop`.

## Critérios de aceitação

**AC1 (componente único).** Dado o site, quando uma assinatura é exibida, então ela vem de um único componente de servidor `AnderflowSignature` (sem `'use client'`, sem hooks) e o texto e a URL vêm de uma única constante; nenhum outro arquivo de `web/src/` contém a string "Anderflow".

**AC2 (texto e link).** Dado o componente, então ele exibe exatamente "Desenvolvido por Anderflow Labs", com "Anderflow Labs" como link de texto para o destino do dono (padrão até a resposta à pergunta 1: `https://anderflow.com`), sem imagem, ícone remoto, logo, slogan ou texto adicional.

**AC3 (link externo seguro).** Dado o link, então o `href` é absoluto `https`, o `rel` contém `noopener` e `noreferrer`, e o `target` segue a decisão da pergunta 2 (padrão: sem `target`, mesma aba; se o dono pedir nova aba, `target="_blank"` com o mesmo `rel` e o nome acessível informa "abre em nova aba").

**AC4 (nome acessível e teclado).** Dado um leitor de tela ou o teclado, então o link tem nome acessível por seu texto visível (sem `aria-label` que o substitua), é alcançável por Tab, mostra foco visível nos dois temas e tem alvo de toque de pelo menos 24 por 24 px (WCAG 2.2, 2.5.8).

**AC5 (rodapé público).** Dado qualquer página pública (home, `/blog`, `/blog/[slug]`, `/legal/*`, `/ferramentas`, as 7 ferramentas incluindo as contidas) e o `not-found`, quando carregada, então a assinatura aparece **uma única vez** dentro do `Footer` existente (o `Footer` renderiza o componente), na faixa inferior, sem alterar a linha de copyright, "Privacidade", `CookiePreferencesButton` e o aviso "Conteúdo educacional…" (a relação com a linha de copyright é a pergunta 6; padrão: linha própria, sem editar o texto existente).

**AC6 (contraste AA nos dois temas).** Dado o `Footer` (fundo marinho fixo) e o `LabShell` (claro e escuro), então a assinatura tem contraste de pelo menos 4,5:1 (texto) e 3:1 (foco e indicador de link) nos dois temas, medido com os helpers de contraste da ITER-005 (`web/tests/unit/iter005-contraste-*.test.ts`) e confirmado pelo axe do AC10; a cor **não** herda `rgba(200,230,215,0.28)`.

**AC7 (sem sobreposição).** Dado um viewport de 320 px de largura e um de desktop, quando o usuário rola até o fim, então a assinatura não fica coberta pelo `WhatsAppFloat` nem pelo `CookieBanner` (espaço inferior reservado ou posição que evite a sobreposição), sem quebrar o `mobile-layout.spec.ts`.

**AC8 (área logada e telas sem rodapé).** Dado qualquer página de `/lab/**` e `/portal`, então a assinatura aparece uma vez no fim do conteúdo (no `LabShell` para o lab; no `portal/layout.tsx` para o portal), sem alterar o menu, a navegação nem o `<main id="main-content">`. Dado `/auth/*`, `error.tsx` e `global-error.tsx`, então também exibem a assinatura (padrão até a resposta à pergunta 7: sim); no `global-error.tsx`, que não tem CSS global, o texto e a URL continuam vindo da mesma constante, com estilo inline equivalente.

**AC9 (guardrail que falha).** Dado um teste `node:test` que enumera do disco todos os `page.tsx` e `layout.tsx` de `web/src/app/` e as telas `not-found`, `error` e `global-error`, então ele **falha** se alguma página não tiver a assinatura por pelo menos um destes caminhos: a própria página ou layout ancestral renderiza `AnderflowSignature`, ou renderiza o `Footer` (que a contém), ou está em uma lista explícita de exceções com motivo (vazia ao fim da story, salvo decisão do dono). O teste tem **controle positivo** (a mesma regra aplicada a um fixture sem assinatura falha) e a página nova sem assinatura quebra o `npm test`.

**AC10 (E2E e axe onde o projeto já tem).** Dado o grupo E2E `public`, então: (a) um cenário em `public-smoke.spec.ts` (ou equivalente existente) confere a assinatura visível, com o `href` e o `rel` do AC3, em `/`, `/ferramentas`, uma ferramenta, `/blog`, `/legal/privacidade`, `/auth/login` e na 404; (b) o axe de `accessibility-axe.spec.ts` continua com **0 violações** nos cenários existentes (`a11y-scenarios.ts`) nos dois temas, sem novas exceções em `a11y-exceptions.json`. Para `/lab` e `/portal`, o E2E autenticado só roda com credencial (como `lab-crud.spec.ts`; skip por credencial é pré-existente): a cobertura obrigatória deles é o guardrail do AC9 e o teste de componente do AC11; **não há cenário axe de `/lab` hoje** (o corte do `/lab` da ITER-005 foi para a `ITER-005.1`, ainda não redigida) e esta story não o cria.

**AC11 (teste do componente e da constante).** Dado `renderToStaticMarkup` do componente, então o teste afirma: o texto exato, `href`, `rel` com `noopener` e `noreferrer`, ausência de `<img>`, `<script>`, `<iframe>`, `style` externo e de `data-*` de rastreio, e que a string "Anderflow" não existe em nenhum outro arquivo de `web/src/` (AC1).

**AC12 (não regressão de segurança, SEO e clínico).** Dado o diff da story, então: `web/src/lib/security-headers.ts` e `web/tests/unit/iter003-csp-*.test.ts` sem diff; nenhum `metadata`, `robots` ou `noindex` alterado; nenhuma calculadora, `ClinicalReviewNotice` ou aviso de responsabilidade alterado; o HTML pré-renderizado de uma página estática (ex.: `/legal/termos`) continua estático no `npm run build` (a rota não passa a dinâmica) e o `sitemap` não muda.

**AC13 (gates).** Dado o fim da story, então `npm run lint`, `npm run typecheck` e `npm test` (com piso de cobertura) passam; o piso não é rebaixado; `npm run build` passa.

## Decisões

Padrões até a resposta do dono (o @dev usa o padrão; mudar depois é trivial porque o texto e a URL são constantes):

- `[AUTO-DECISION]` Padrão da pergunta 1 → `https://anderflow.com` (sem `www`), exatamente o domínio que o dono escreveu, com esquema `https` (razão: link externo seguro; o dono não deu `www` nem caminho).
- `[AUTO-DECISION]` Padrão da pergunta 2 → mesma aba (razão: o dono não pediu nova aba; `noopener noreferrer` vale nos dois casos).
- `[AUTO-DECISION]` Padrão das perguntas 3, 4 e 5 → **não** entra em impressão/PDF, e-mails transacionais, laudos, PDFs, CSV e XLSX gerados; só páginas de tela (razão: o dono disse "página e ferramenta", "rodapé e área logada"; PDFs e laudos são documentos clínicos e e-mails saem de Supabase/Resend fora do código do site; a decisão segura é não tocar).
- `[AUTO-DECISION]` Padrão da pergunta 6 → linha própria no rodapé, sem editar a linha "© {ano} Vet do Rim…" (razão: não alterar texto jurídico existente sem pedido).
- `[AUTO-DECISION]` Padrão da pergunta 7 → `/auth/*`, `error.tsx`, `global-error.tsx` e a 404 também têm a assinatura (razão: "todas as páginas").
- `[AUTO-DECISION]` Encaixe no código → `Footer` renderiza o componente (cobre as 13 páginas públicas e a 404 sem tocar cada página); `LabShell`, `auth/layout.tsx`, `portal/layout.tsx`, `error.tsx` e `global-error.tsx` o renderizam diretamente (razão: um ponto por região, nenhuma página repetida). Alternativa descartada: colocar no layout raiz, porque duplicaria no `Footer` e apareceria dentro de `global-error`, que substitui o layout raiz.
- `[AUTO-DECISION]` Teste de cobertura por enumeração do disco, não por lista fixa (razão: página nova sem assinatura falha sozinha).

## Fora de escopo

- E-mail de suporte do rodapé (decisão separada ainda não tomada) e qualquer outro texto do `Footer`.
- Logo, ícone, slogan, cor de marca ou página "Sobre a Anderflow".
- Rastreamento de cliques, UTM, parâmetros de referência no link.
- Assinatura em laudos, PDFs, planilhas exportadas, CSV/XLSX, impressão e e-mails (ver padrão acima; só entram por decisão do dono).
- Cenário axe de `/lab` e `/portal` autenticados (depende de `ITER-005.1`).
- Troca ou criação de domínio, `robots`, `sitemap`, `metadata` de autoria (`authors`/`creator` do layout raiz ficam como estão).
- Qualquer mudança nas calculadoras, inclusive as contidas.

## CodeRabbit Integration

> **CodeRabbit Integration**: habilitado em `core-config.yaml`, **indisponível neste ambiente** (a CLI só roda em WSL). Revisão manual do @qa em QA Results, com foco em: texto e URL só na constante; `rel` do link; nenhum script, imagem ou rastreador; `security-headers.ts` sem diff; páginas estáticas continuam estáticas; avisos clínicos e `noindex` intactos.

**Story Type Analysis**
- **Primary Type**: Frontend (componente transversal).
- **Secondary Type(s)**: Accessibility, Security/Privacy (link externo, CSP), Testing (guardrail).
- **Complexity**: S.

**Specialized Agents**
- Primário: @dev (pre-commit), @qa (gate).
- Consulta: @ux-design-expert (posição no `LabShell` e espaço contra os flutuantes). **Dono** (perguntas). @devops só para push/PR, com confirmação do dono.

**Quality Gates (manuais)**
- [ ] Pre-Commit (@dev): `lint`, `typecheck`, `test` a cada AC.
- [ ] Pre-PR (@devops): `build`, `check:predeploy` (grupo `public`, axe).
- [ ] Pre-Deployment: não se aplica (sem migration; invariante 6 só vale para produção de dados).

**Self-Healing Configuration**: @dev light, máximo de 2 iterações, filtro CRITICAL; sem CLI, o equivalente é o QA Loop do @qa (máx. 5).

**Focus Areas**: nenhuma marca inventada; um único texto; link seguro; sem rastreador; CSP e `noindex` intactos; avisos clínicos intactos.

## Tasks / Subtasks

- [ ] **T1 (AC1, AC2, AC3, AC11).** Criar a constante `web/src/lib/site-signature.ts` (texto e URL) e o componente `web/src/components/ui/AnderflowSignature.tsx` (Server Component, só `<p>` e `<a>`), com teste de componente por `renderToStaticMarkup`.
- [ ] **T2 (AC5, AC6, AC7).** Renderizar o componente no `Footer`; medir contraste nos dois temas e reservar espaço contra `WhatsAppFloat` e `CookieBanner`.
- [ ] **T3 (AC8).** Renderizar no `LabShell` (fim do conteúdo), `portal/layout.tsx`, `auth/layout.tsx`, `error.tsx` e `global-error.tsx` (estilo inline, mesma constante).
- [ ] **T4 (AC9, AC12).** Guardrail `web/tests/unit/guardrails/assinatura-anderflow.test.ts`: enumeração do disco, controle positivo, `security-headers.ts` sem a string, "Anderflow" só na constante, nenhuma exceção.
- [ ] **T5 (AC10).** Cenário no E2E `public` (`public-smoke.spec.ts`) e conferência de que o axe segue em 0 violações; adicionar a rota à lista de `a11y-scenarios.ts` só se faltar cobertura (`/legal/*`).
- [ ] **T6 (AC13).** Rodar `lint`, `typecheck`, `test` (piso), `build`; checar `coverage-floor.json` se o arquivo novo de `src/lib` exigir entrada (`coverage-floor.test.ts`).
- [ ] **T7.** Atualizar `docs/STATUS.md` e `docs/README.md` (linha da story) e a File List; `graphify update .`.

## Dev Notes

- Ler primeiro `web/AGENTS.md` e o guia de layouts do Next 16 em `web/node_modules/next/dist/docs/`.
- `StaticDocumentTheme`/`NonceDocumentTheme`: o componente não pode ler `headers()`; é Server Component puro, então serve às duas classes da CSP.
- `LabShell` é `'use client'`: um Server Component importado por ele só funciona como filho passado por `children`/prop. Se o import direto não for permitido, passar a assinatura renderizada pelo `lab/layout.tsx` como prop (`footer`) ou mover o componente para uma variante sem hooks importável do cliente. O @dev escolhe; o teste do AC9 cobre as duas formas.
- `global-error.tsx` substitui o layout raiz e não carrega `globals.css`: usar estilo inline equivalente, texto e URL da constante.
- O `Footer` usa cores inline fixas (fundo marinho); a assinatura nele precisa de cor própria que passe em 4,5:1, e o `LabShell` usa tokens com `dark:`.
- Guardrails existentes que leem o `Footer`: `web/tests/unit/guardrails/ui-e-textos.test.ts` (logo WebP e `loading="eager"`); não quebrar.
- Não usar `next/link` para o destino externo (é navegação fora do app; `<a>` simples com `rel`).

## Testing

- Unitário: `web/tests/unit/guardrails/assinatura-anderflow.test.ts` (AC9, AC12) e `web/tests/unit/assinatura-anderflow-componente.test.ts` (AC1 a AC3, AC11); contraste com os helpers da ITER-005 (AC6).
- E2E `public`: `web/tests/e2e/public-smoke.spec.ts` (AC10 a) e axe existente (AC10 b).
- Mutações mínimas que o @qa deve ver mortas: remover a assinatura de um layout; trocar o `rel`; hardcodar o texto em um segundo arquivo; adicionar `<img>` ou `<script>`; incluir a string em `security-headers.ts`; criar `page.tsx` sem assinatura.
- Sem integração com banco; sem PII nos fixtures.

## Riscos

| # | Risco | Mitigação |
|---|---|---|
| R1 | Contraste insuficiente no `Footer` (a linha atual parece abaixo de AA) | AC6 mede; cor própria; sem herdar |
| R2 | `WhatsAppFloat` e `CookieBanner` cobrem a assinatura em telas pequenas | AC7 e `mobile-layout.spec.ts` |
| R3 | Layout cliente (`LabShell`) não importa Server Component | Dev Notes: passar por prop/children |
| R4 | `global-error.tsx` sem CSS | Estilo inline; mesma constante |
| R5 | Página nova nasce sem assinatura | Guardrail por enumeração do disco (AC9) |
| R6 | Vazamento de referrer ou aba aberta ao link | `noopener noreferrer`, sem `target` por padrão |
| R7 | Alguém "melhorar" com logo ou tracker | Restrições 1 e 3; mutações do @qa |
| R8 | Confusão com o `authors`/`creator` do `metadata` | Fora de escopo explícito |

## Complexidade

**S.** Um componente e uma constante, 5 pontos de encaixe, 2 testes novos e um cenário E2E. O esforço está no contraste, no espaço contra os flutuantes e no guardrail por enumeração.

## Validação do SM (story-draft-checklist)

**Data:** 2026-12-04 · **Validador:** @sm (River), modo autônomo · **Resultado: READY com ressalvas** (para o @po).

| Seção | Resultado | Observação |
|---|---|---|
| 1. Objetivo e contexto | PASS | Pedido literal e três definições do dono citados; estado de partida conferido no código |
| 2. Escopo | PASS | Dentro e fora de escopo explícitos; e-mail de suporte e calculadoras fora |
| 3. Critérios de aceitação | PASS | 13 ACs testáveis; AC9 com controle positivo |
| 4. Dependências | PASS | Nenhuma bloqueante; padrão para cada pergunta |
| 5. Riscos e segurança | PASS | CSP, `rel`, sem rastreador, sem PII, páginas estáticas |
| 6. Testes e gates | PASS | Unitário, componente, E2E `public`, axe; gates do projeto |
| Artigo IV (No Invention) | PASS | Único texto e única URL vieram do dono; "https://" e "sem www" são **padrão provisório** marcado como pergunta 1 |

**Ressalvas para o @po:** (1) a contagem autoritativa (29 `page.tsx`; 13 com `Footer`, 16 sem) é recalculada pelo guardrail do AC9. (2) AC8 inclui `/auth/*`, `error` e `global-error` por leitura literal de "todas as páginas" (pergunta 7). (3) Não há axe de `/lab` hoje (AC10).

## File List

_(prevista; o @dev atualiza.)_

- **Criar:** `web/src/lib/site-signature.ts`; `web/src/components/ui/AnderflowSignature.tsx`; `web/tests/unit/assinatura-anderflow-componente.test.ts`; `web/tests/unit/guardrails/assinatura-anderflow.test.ts`.
- **Modificar (código):** `web/src/components/marketing/Footer.tsx`; `web/src/components/lab/LabShell.tsx` (e `web/src/app/lab/layout.tsx` se a assinatura entrar por prop); `web/src/app/portal/layout.tsx`; `web/src/app/auth/layout.tsx`; `web/src/app/error.tsx`; `web/src/app/global-error.tsx`.
- **Modificar (testes):** `web/tests/e2e/public-smoke.spec.ts`; `web/tests/e2e/a11y-scenarios.ts` (só se faltar rota); `web/tests/coverage-floor.json` (só se o teste de piso exigir).
- **Modificar (documentos):** `docs/STATUS.md`, `docs/README.md`, esta story.
- **Diff vazio esperado:** `web/src/lib/security-headers.ts`, `web/src/proxy.ts`, `web/src/components/ferramentas/ClinicalReviewNotice.tsx`, calculadoras, `supabase/`, `.aiox-core/core/`, `metadata` e `robots` de qualquer página.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-04 | 0.1 | Rascunho a partir do pedido do dono e das três respostas dele; mapa de layouts e páginas levantado no código | @sm (River) |

## Perguntas abertas ao dono

Nenhuma bloqueia o início; a coluna "Padrão até a resposta" é o que o @dev implementa.

| # | Pergunta | Padrão até a resposta |
|---|---|---|
| 1 | Forma exata do link: `https://anderflow.com`, `https://www.anderflow.com` ou outra (com caminho)? | `https://anderflow.com` |
| 2 | O link abre em nova aba ou na mesma? | Mesma aba, com `rel="noopener noreferrer"` |
| 3 | Páginas de impressão ou PDF (ex.: impressão do navegador, PDF da planilha laboratorial) levam a assinatura? | Não |
| 4 | E-mails transacionais (confirmação de conta, recuperação de senha) levam a assinatura? | Não |
| 5 | A assinatura aparece também dentro de laudos e PDFs gerados e nas exportações CSV/XLSX? | **Não**, só páginas de tela (padrão seguro: documentos clínicos ficam sem marca de terceiro) |
| 6 | Relação com a linha "© {ano} Vet do Rim. Todos os direitos reservados.": linha separada, ao lado, ou unir as duas? | Linha própria, sem editar o copyright |
| 7 | Telas de login/cadastro/recuperação, de erro e a 404 também levam a assinatura? (O pedido diz "todas as páginas".) | Sim, todas |
| 8 | Na área logada, onde: no fim do conteúdo de cada página, ou fixa na barra lateral do Lab? | Fim do conteúdo (não fixa), a confirmar com o @ux-design-expert |

## Respostas do dono às perguntas abertas (2026-12-04, literal)

Registro feito pelo coordenador da sessão; a incorporação nos ACs é do @po na validação.

Perguntas feitas, na ordem: (1) endereço do link, padrão `https://anderflow.com`; (2) abre na mesma aba (padrão) ou em nova aba; (3) login, cadastro, telas de erro e 404 levam a assinatura, padrão sim; (4) na área logada, no fim do conteúdo de cada página (padrão) ou fixa na barra lateral; (5) assinatura em linha própria, sem mexer no copyright (padrão); (6) fora das telas (laudos e PDFs gerados, exportações, impressão, e-mails automáticos), padrão não.

```text
1 padrão
2 abre em nova aba
3 sim
4 padrão
5 padrão
6 padrão

O site está no ar sim
E vou te mandar a assinatura com a logo da anderflow já com o link clica el para vc aplicar nos rodapés observando a cor de fundo e
Ajustando de acordo com as cores de fundo da página estou finalizando o arquivo e instruções
```

### Leitura do coordenador (interpretação; o dono pode corrigir)

1. Link `https://anderflow.com`; o dono afirma que o site está no ar.
2. Abre em **nova aba** (com `rel="noopener noreferrer"`).
3. Login, cadastro, telas de erro e 404 levam a assinatura.
4. Área logada: no fim do conteúdo de cada página.
5. Linha própria, sem alterar o copyright.
6. Só páginas de tela; nada em laudos, PDFs, exportações, impressão ou e-mails.
7. **Mudança de escopo anunciada:** o dono vai enviar um arquivo de assinatura **com a logo** da Anderflow, já com link clicável, e instruções; a assinatura deve se adaptar à cor de fundo de cada página. Isso substitui a premissa "sem logo" do rascunho (AC2). **A story fica aguardando o arquivo e as instruções** antes da validação do @po; nada de logo, cor ou variação é definido até lá.

## Kit de assinatura entregue pelo dono (2026-12-04)

Pedido literal do dono, junto com o arquivo `Anderflow_Labs_Assinatura_Universal_v2.zip`:

```text
Aplique neste projeto a assinatura clicável “Desenvolvido por Anderflow Labs” usando o kit anexado. Siga o LEIA-ME.md, adapte o HTML à tecnologia existente e coloque no rodapé. O link deve abrir https://anderflow.com em nova aba. Preserve a identidade do projeto e confira no celular e desktop.
```

Conteúdo do kit (conferido pelo coordenador; hashes SHA-256 do `MANIFEST.json` batem para o símbolo, o HTML e o LEIA-ME): `LEIA-ME.md`, `AVISO-DE-USO.md`, `COPIAR_ASSINATURA.html`, `PREVIA.html`, `PREVIA.png`, `MANIFEST.json` e seis ativos em `assets/brand/` (símbolo `anderflow-af-fluido-symbol-mint` e logos completos `anderflow-labs-af-fluido-light` / `-dark`, cada um em SVG e PNG). Os três SVGs não contêm script, manipulador de evento, link, imagem embutida nem referência externa.

Regras do `LEIA-ME.md` (resumo; vale o arquivo):

- Padrão compacto: símbolo de 40 px ao lado do texto "Desenvolvido por" (11 px, peso 400) / "Anderflow Labs" (14 px, peso 600, sublinhado). O texto herda fonte e cor do rodapé.
- A assinatura inteira é um link para `https://anderflow.com`, `target="_blank"`, `rel="noopener noreferrer"`, com nome acessível "Desenvolvido por Anderflow Labs — abre em nova aba"; área mínima de toque de 44 px.
- Crédito secundário: a marca do projeto continua em destaque; sem duplicar assinatura.
- SVGs originais **sem** redesenho, recorte, filtro, recoloração ou distorção.
- Logo completo (280 px) só onde couber: `light` em fundo claro, `dark` em fundo escuro; senão, versão compacta.
- Copiar só os ativos necessários para a pasta pública do projeto; sem JavaScript, fontes externas ou bibliotecas.
- Conferir imagem, clique, foco de teclado e ausência de corte ou rolagem horizontal em celular e desktop.
- `AVISO-DE-USO.md`: os ativos são material de marca, sem licença de código aberto.

Efeito sobre o rascunho: substitui a premissa "só texto, sem logo" (AC2) e define nova aba (AC3). As respostas do dono da seção anterior continuam valendo (login/erro/404 incluídos; área logada no fim do conteúdo; linha própria; só páginas de tela).
