# Story SITE-001: Assinatura "Desenvolvido por Anderflow Labs" em todas as páginas públicas e na área logada

> **ID.** `SITE-001` abre a série `SITE-` (identidade e elementos transversais do site). Não cabe em `ITER-` (sprints do plano de 2026-12, que não prevê esta entrega), `HOMOL-` (homologação clínica), `LAB-` (Lab Evolution) nem `AUDIT-` (achados de auditoria). O nome do arquivo segue o padrão `ITER-002.1.reenvio-laudo-e-refund.md`.

## Status

**Done** (2026-12-04; `@qa *qa-gate` PASS, 3 achados low para follow-up: TEST-SITE-01, TEST-SITE-02, DOC-SITE-03 corrigido; código em `63f3393`). Antes: **Ready for Review** (@dev, `*develop` YOLO, 2026-12-04; ver Dev Agent Record). Antes: **Ready** (@po, `*validate-story-draft`, 2026-12-04, GO 9/10). Rascunho do @sm (2026-12-04) revisto pelo @po com as respostas do dono e o kit de assinatura v2 (seções finais, literais). Próximo passo: `@dev *develop SITE-001`. As perguntas que restam (fim do arquivo) não bloqueiam: cada uma tem padrão. Nada em produção; sem migration.

**Executor:** @dev (ativo, componente, encaixe nos layouts, testes, evidências). @ux-design-expert consultado só para posição no `LabShell` e nas telas de auth (sem alterar a marca, ver Restrições).
**Quality gate:** @qa (`*qa-gate`), diferente do executor. CodeRabbit indisponível neste ambiente (a CLI só roda em WSL); revisão manual do @qa em QA Results.
**Quality gate tools:** `npm run lint`, `npm run typecheck`, `npm test` (inclui o piso de cobertura), `npm run build` e o grupo E2E `public` (`check:predeploy`).
**Fonte:** (1) pedido literal do dono, 2026-12-04: "lembra de colocar uma assinatura da anderflow labs em todas as páginas e ferramentas do projeto"; (2) três definições iniciais (texto "Desenvolvido por Anderflow Labs"; link "anderflow.com"; "no rodapé e área logada"); (3) respostas às perguntas abertas e (4) kit `Anderflow_Labs_Assinatura_Universal_v2.zip` com o pedido que o acompanha. (3) e (4) estão transcritos nas duas últimas seções deste arquivo; em conflito, vale o kit (é o mais recente e é material do dono).

## Story

**Como** dono do Vet do Rim e da Anderflow Labs,
**quero** a assinatura clicável do kit Anderflow (símbolo + "Desenvolvido por" / "Anderflow Labs", abrindo `https://anderflow.com` em nova aba) no fim de toda tela do site — rodapé público, ferramentas, login/cadastro/recuperação, erro, 404 e área logada —, com o texto ajustado à cor de fundo de cada página,
**para que** o crédito de desenvolvimento esteja em todo o site, vindo de um único componente, como crédito secundário à marca Vet do Rim, sem alterar avisos clínicos, indexação, a política de segurança de conteúdo nem a privacidade dos usuários.

## Contexto

### Estado de partida (fatos conferidos por leitura, branch `claude/epic-babbage-iwn0h6`, HEAD `4da62ae`)

- `web/src/components/marketing/Footer.tsx` é um Server Component. A faixa inferior (linhas ~186 a 202) é um `<div>` com `style={{ color: 'rgba(200,230,215,0.28)' }}` que contém o copyright, "Privacidade", `CookiePreferencesButton` e "Conteúdo educacional…". **Não cita Anderflow.** Busca por "anderflow" em `web/`: nenhuma ocorrência.
- Essa cor `rgba(200,230,215,0.28)` sobre o azul-marinho `#0F2244`→`#091530` **não foi medida** e parece abaixo de 4,5:1. Uma assinatura colocada **dentro** dessa faixa herdaria essa cor (AC6 trata).
- O `Footer` é montado **por página** (não por layout). O layout raiz (`web/src/app/layout.tsx`) só renderiza `children`, `WhatsAppFloat` (`fixed bottom-6 right-6 z-50`) e `CookieBanner` (`fixed bottom-0 z-[100]`); os dois flutuantes podem cobrir a assinatura no fim da página.
- Os layouts de segmento (`blog`, `ferramentas`, `legal`: `StaticDocumentTheme`; `auth`, `portal`: `NonceDocumentTheme`) só aplicam o tema. Cada página de `/auth/*` monta o próprio fundo (ex.: `login/page.tsx`: `min-h-screen … bg-science-50 dark:bg-[#0A0A0C]`); `/portal` usa `bg-science-50 dark:bg-[#0C1E3D]`. O `lab/layout.tsx` monta o `LabShell` (`'use client'`, barra lateral + `<main>`), **sem rodapé**. Existe `web/src/app/lab/loading.tsx` (tela transitória).
- `error.tsx`: fundo `bg-science-50`, Tailwind. `global-error.tsx`: substitui o layout raiz, não carrega `globals.css`, já usa só `style={{…}}` (fundo `#f8fafc`).
- **CSP** (`web/src/lib/security-headers.ts`, `documentDirectives`): `img-src 'self' data: blob: <supabase>` (um SVG servido de `web/public/` é `'self'`, sem mudança); `style-src 'self' 'unsafe-inline' …` (atributo `style` não é bloqueado pela CSP); `font-src` não precisa mudar (sem fonte nova). Um `<a href>` externo não é governado por `connect-src` nem `frame-src`. **Conclusão: a assinatura não exige diff na CSP.**
- **Convenção do projeto sobre `style` inline:** a CSP permite, mas os guardrails de componentes novos proíbem `style={{` (`tests/unit/guardrails/field-e-graficos.test.ts:124`, `iris-e-funil.test.ts:189`, `reposicao-eletrolitica-interface.test.ts:202`) e a UI usa tokens Tailwind (`globals.css`, `dark:`). Por isso o componente usa classes, não `style` (AC2); `global-error.tsx` é a exceção, porque não tem CSS.
- Imagens: o projeto serve marca de `web/public/logo/` e usa `next/image` no `Footer`; `next.config.ts` tem bloco `images` próprio. O guardrail `tests/unit/guardrails/ui-e-textos.test.ts` (linhas ~235 a 265) fixa os logos Vet do Rim usados; não pode quebrar.
- Helpers de contraste: `web/tests/unit/support/contrast.ts` (`contrastRatio`), usados por `iter005-contraste-*.test.ts`.

### Medição prévia do símbolo do kit (feita pelo @po, fórmula WCAG de luminância relativa)

O símbolo `anderflow-af-fluido-symbol-mint.svg` tem preenchimento único `#70CBB9`. Razão de contraste contra os fundos reais: `#FFFFFF` 1,92:1; `#F8FAFC` (global-error) 1,84:1; `#0F2244` 8,20:1; `#091530` 9,41:1; `#0A0A0C` 10,30:1; `#0C1E3D` 8,62:1. Em fundo claro o símbolo fica abaixo de 3:1. A imagem é decorativa (`alt=""`, o nome vem do texto), então isso não reprova WCAG; mas o dono pediu "observando a cor de fundo" e o kit proíbe recolorir: a legibilidade visual em fundo claro é **pergunta ao dono** (pergunta 1, com padrão), confirmada por screenshot no AC14.

### Mapa de layouts e páginas (rodapé hoje)

**Layouts e telas globais**

| Arquivo | O que é | Rodapé hoje |
|---|---|---|
| `web/src/app/layout.tsx` | raiz (`WhatsAppFloat`, `CookieBanner`) | Não |
| `web/src/app/blog/layout.tsx`, `ferramentas/layout.tsx`, `legal/layout.tsx` | tema estático (classe B da CSP) | Não (o `Footer` vem da página) |
| `web/src/app/auth/layout.tsx` | tema com nonce (classe A) | Não |
| `web/src/app/portal/layout.tsx` | tema com nonce (classe A) | Não |
| `web/src/app/lab/layout.tsx` + `components/lab/LabShell.tsx` | área logada (`noindex`, `force-dynamic`) | **Não** |
| `web/src/app/lab/loading.tsx` | tela transitória de carregamento | Não (fica sem assinatura, AC15) |
| `web/src/app/not-found.tsx` | 404 global | **Sim** (`<Footer />`) |
| `web/src/app/error.tsx` | boundary de erro (dentro do layout raiz) | Não |
| `web/src/app/global-error.tsx` | boundary raiz (próprio `<html>`, estilos inline, sem CSS global) | Não |

**Páginas (29 `page.tsx`, conferido com `find web/src/app -name page.tsx`)**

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

Resumo: das 29 páginas, **13 têm `Footer`** (raiz, 2 `blog`, 2 `legal`, 8 `ferramentas`) e **16 não têm rodapé** (5 `auth`, 1 `portal`, 10 `lab`). O `not-found` tem `Footer`; `error.tsx` e `global-error.tsx` não. O guardrail do AC15 enumera do disco e não depende desta tabela.

## Restrições explícitas

1. **Artigo IV (No Invention).** A marca vem só do kit v2 do dono: símbolo `anderflow-af-fluido-symbol-mint.svg`, textos "Desenvolvido por" / "Anderflow Labs", destino `https://anderflow.com`, nome acessível "Desenvolvido por Anderflow Labs — abre em nova aba", `title` "Visitar Anderflow Labs — abre em nova aba", medidas de `COPIAR_ASSINATURA.html` e regras do `LEIA-ME.md`. Nada de slogan, cor de marca nova, texto adicional, UTM ou outra URL. O logo completo (`light`/`dark`, 280 px) **não** entra nesta story (ver Fora de escopo e pergunta 2).
2. **Ativos intocáveis.** SVG oficial copiado byte a byte, sem redesenho, recorte, filtro, máscara, recoloração, distorção, otimização (SVGO), conversão ou incorporação inline do markup. Só os ativos usados são copiados.
3. **Um componente, uma constante.** Textos, URL, nome acessível, `title` e caminho do símbolo existem em **um só lugar** (`web/src/lib/site-signature.ts`). Nenhum layout ou página repete a string.
4. **Sem JavaScript novo, sem fonte externa, sem recurso remoto, sem rastreador.** Server Component sem hooks; imagem servida pelo próprio site; nenhum `NEXT_PUBLIC_*` novo; nenhum evento (PostHog) no clique.
5. **CSP inalterada.** `web/src/lib/security-headers.ts` sem diff (Contexto mostra que não é preciso).
6. **Não interferir em avisos clínicos nem em indexação.** `ClinicalReviewNotice`, o aviso de responsabilidade das calculadoras, `noindex`, `metadata`, `robots` e `sitemap` ficam sem diff de comportamento. A assinatura fica **fora** da região desses avisos.
7. **Páginas estáticas continuam estáticas.** O componente não lê `headers()`, `cookies()` nem nonce (classe B da CSP híbrida, ITER-003 D12).
8. **Sem PII** em texto, atributos, logs, eventos ou screenshots de evidência.
9. **Só telas.** Nada em laudos, PDFs gerados, exportações CSV/XLSX, impressão nem e-mails automáticos (resposta 6 do dono).
10. **Fora de escopo:** troca do e-mail de suporte do rodapé; qualquer mudança nas calculadoras; reativação de calculadoras contidas.
11. Next 16: ler o guia relevante em `web/node_modules/next/dist/docs/` antes de mexer em layout ou imagem (aviso de `web/AGENTS.md`).

## Dependências

- Kit v2 do dono: disponível (extraído na sessão de 2026-12-04; ver "Kit de assinatura entregue pelo dono"). O @dev copia o símbolo e o `AVISO-DE-USO.md` do ZIP do dono e confere o SHA-256 contra o `MANIFEST.json` (AC5). Se o ZIP não estiver acessível na sessão do @dev, **HALT** e pedir o arquivo ao dono; não redesenhar nem baixar de outro lugar.
- Nenhuma dependência de código, migration ou produção. Convive com `HOMOL-001.2` (não toca `web/src/app/ferramentas/reposicao-eletrolitica/` nem calculadoras; o `Footer` já é montado lá). Se `ITER-006.1` (tokens e tema escuro) estiver em curso, a cor do texto usa os tokens vigentes no momento do `*develop`.
- Evidência de `/lab` e `/portal` (AC14) depende de credencial de teste no ambiente (como `lab-crud.spec.ts`); sem ela, o @dev registra a lacuna e o @qa decide no gate.

## Critérios de aceitação

**AC1 (componente único).** Dado o site, quando uma assinatura é exibida, então ela vem de um único Server Component `AnderflowSignature` (sem `'use client'`, sem hooks, sem manipulador de evento) e os textos, a URL, o nome acessível, o `title` e o caminho do símbolo vêm de uma única constante em `web/src/lib/site-signature.ts`; nenhum outro arquivo de `web/src/` contém os literais "Anderflow Labs", "anderflow.com" ou o nome do arquivo do símbolo (identificadores como `AnderflowSignature` e caminhos de import não contam). `global-error.tsx` importa a mesma constante (AC10).

**AC2 (forma compacta do kit, adaptada a React).** Dado o componente, então ele reproduz `COPIAR_ASSINATURA.html` com classes Tailwind (sem atributo `style`): um `<a>` `inline-flex`, `items-center`, `flex-wrap`, espaço de 10 px, `max-width: 100%`, altura mínima de 44 px, `box-sizing: border-box`, `padding` vertical de 8 px, `line-height` 1,4, cantos de 4 px, sem sublinhado no `<a>`, fonte e cor herdadas; dentro dele, nesta ordem, o `<img>` do símbolo (`alt=""`, largura 40 px, altura proporcional, `flex: 0 0 40px`, `display: block`, sem borda) e um bloco de texto (`min-width: 0`, quebra com `overflow-wrap: anywhere`) com "Desenvolvido por" (11 px, peso 400) em uma linha e "Anderflow Labs" (14 px, peso 600, sublinhado com deslocamento de 3 px) na linha seguinte. Nenhum outro texto, ícone, slogan ou logo.

**AC3 (link inteiro, nova aba, seguro).** Dado o `<a>`, então `href` é exatamente `https://anderflow.com` (sem `www`, caminho, consulta ou UTM), `target="_blank"`, `rel` contém `noopener` e `noreferrer`, `aria-label="Desenvolvido por Anderflow Labs — abre em nova aba"` e `title="Visitar Anderflow Labs — abre em nova aba"`; é um `<a>` simples (não `next/link`) e a assinatura inteira (símbolo e texto) é a área clicável.

**AC4 (acessibilidade e teclado).** Dado um leitor de tela, então o nome acessível do link é o `aria-label` do AC3, que contém o texto visível (WCAG 2.5.3), e o símbolo não é anunciado (`alt=""`). Dado o teclado, então o link é alcançável por Tab na ordem natural (fim da página), mostra foco visível usando o padrão de foco já usado no projeto (anel/contorno existente, sem cor nova) com contraste de pelo menos 3:1 contra cada fundo do AC6, e a área de toque tem pelo menos 44 px de altura (kit; supera o mínimo de 24 px da WCAG 2.5.8).

**AC5 (ativo oficial, byte a byte, com aviso).** Dado o repositório, então `web/public/brand/anderflow-af-fluido-symbol-mint.svg` existe e seu SHA-256 é `87b137f0092689b04e3bb0c1cc3102fe01485d98a6c2152c0482fb2fb472beb7` (2025 bytes, valor do `MANIFEST.json` do kit v2), verificado por teste unitário; `web/public/brand/AVISO-DE-USO.md` é cópia byte a byte do aviso do kit (SHA-256 `de232bd1c57fbd6e19a9b8b283819dbd997799728c41b806800be67af5fdf788`), também verificada por teste; nenhum outro ativo do kit (PNGs, logos completos, prévia, HTML) é copiado para o repositório. A imagem é servida como arquivo estático do próprio site (`src="/brand/anderflow-af-fluido-symbol-mint.svg"`, sem passar por `/_next/image` nem por otimizador) e não recebe `filter`, `mask`, `fill`/`color` sobreposto, `object-fit: cover`, recorte nem proporção forçada.

**AC6 (cor do texto observando o fundo; símbolo sem recolorir).** Dado cada fundo real onde a assinatura aparece — rodapé público azul-marinho (`#0F2244` e `#091530`, os dois extremos do gradiente), área logada clara e escura (`LabShell`/conteúdo do `/lab` e `/portal`), telas de auth clara e escura, `error.tsx`, 404 (dentro do `Footer`) e `global-error.tsx` (`#f8fafc`) —, então o texto herda a cor do contexto (`color: inherit`) e "Desenvolvido por" e "Anderflow Labs" têm contraste de pelo menos 4,5:1 em cada um, medido em teste unitário com `web/tests/unit/support/contrast.ts`; onde a cor herdada não passar (é o caso esperado da faixa `rgba(200,230,215,0.28)` do `Footer`), o ponto de encaixe define a cor com um valor **já existente** no tema/rodapé que passe, sem cor de marca nova. O símbolo nunca é recolorido: suas razões contra cada fundo ficam registradas no teste e na story (ver "Medição prévia") e a legibilidade em fundo claro é conferida por screenshot (AC14), sem trocar o ativo.

**AC7 (rodapé público).** Dado qualquer página pública (home, `/blog`, `/blog/[slug]`, `/legal/*`, `/ferramentas`, as 7 ferramentas, inclusive as contidas) e a 404, quando carregada, então a assinatura aparece **uma única vez**, dentro do `Footer` (o `Footer` renderiza o componente), em **linha própria** na faixa inferior, sem alterar o texto nem a ordem do copyright, de "Privacidade", do `CookiePreferencesButton` e do aviso "Conteúdo educacional…".

**AC8 (login, cadastro, recuperação).** Dado `/auth/login`, `/auth/cadastro`, `/auth/confirmar`, `/auth/recuperar-senha` e `/auth/redefinir-senha`, então a assinatura aparece uma vez, no fim do conteúdo, **sobre o mesmo fundo da página** medido no AC6 (não numa faixa de outra cor abaixo do contêiner `min-h-screen`), sem alterar formulários, captcha nem o `ThemeToggle`.

**AC9 (área logada).** Dado qualquer página de `/lab/**` e `/portal`, então a assinatura aparece uma vez, no fim do conteúdo de cada página (não fixa na barra lateral), no `LabShell` para o lab (recebida do `lab/layout.tsx` por prop ou `children`, porque o `LabShell` é cliente) e no `portal/layout.tsx` ou equivalente para o portal, sem alterar o menu, a navegação, o `<main id="main-content">` nem o fluxo de sair.

**AC10 (erro e erro global).** Dado `error.tsx`, então ele renderiza `AnderflowSignature`. Dado `global-error.tsx` (sem CSS global), então ele exibe a mesma assinatura com `style` inline equivalente ao AC2 (única exceção permitida à regra "sem `style`", já aceita pela CSP `style-src 'unsafe-inline'`), com `href`, `target`, `rel`, `aria-label`, `title`, textos e `src` vindos da constante do AC1, e texto com contraste de pelo menos 4,5:1 sobre `#f8fafc`.

**AC11 (só telas, sem duplicar).** Dado o diff, então nenhum módulo de laudo, PDF, exportação (CSV/XLSX) ou e-mail importa o componente ou a constante; a assinatura tem `print:hidden` (não sai na impressão do navegador); e nenhuma tela exibe mais de uma assinatura (a 404, que já monta o `Footer`, não ganha uma segunda; nenhuma página com `Footer` fica sob layout que também a renderize).

**AC12 (crédito secundário e não interferência).** Dado qualquer tela, então a marca Vet do Rim continua em destaque (o logo Vet do Rim no `Footer`, no topo das telas de auth e na barra do `LabShell` mantém tamanho e posição; a assinatura é menor e vem depois); `web/src/lib/security-headers.ts` e `web/tests/unit/iter003-csp-*.test.ts` sem diff; nenhuma fonte, script, biblioteca ou recurso remoto novo; `ClinicalReviewNotice`, aviso de responsabilidade, `noindex`, `metadata`, `robots` e `sitemap` sem diff; o HTML de uma página estática (ex.: `/legal/termos`) continua pré-renderizado no `npm run build`.

**AC13 (sem sobreposição com os flutuantes).** Dado 320 px, 375 px e desktop, quando o usuário rola até o fim, então a assinatura não fica coberta pelo `WhatsAppFloat` nem pelo `CookieBanner` (com o banner aberto, a assinatura fica alcançável depois de fechá-lo ou visível acima dele), sem quebrar `mobile-layout.spec.ts`.

**AC14 (conferência em celular e desktop, com evidência).** Dado 320 px, 375 px e 1280 px, então, em `/`, uma ferramenta, `/auth/login` (tema claro e escuro), a 404 e uma tela de `error`: a imagem carrega (`naturalWidth > 0`), o clique abre nova aba com destino `https://anderflow.com` (destino interceptado no teste, sem rede externa no CI), o foco por Tab é visível, nada é cortado e não há rolagem horizontal (`scrollWidth <= clientWidth`); o @dev anexa screenshots da assinatura nos fundos escuro (rodapé azul-marinho, auth escuro) e claro (auth claro, erro) em `docs/qa/evidencias/SITE-001/` e cita-os na story. `/lab` e `/portal` (claro e escuro) entram com conta de teste sem dados reais; sem credencial, a lacuna fica registrada (Dependências). Screenshots sem PII.

**AC15 (guardrail que falha).** Dado um teste `node:test` que enumera do disco todos os `page.tsx` de `web/src/app/` e as telas `not-found`, `error` e `global-error`, então ele **falha** se alguma não tiver a assinatura por exatamente um caminho (a própria tela, um layout ancestral ou o `LabShell` renderiza `AnderflowSignature`; ou renderiza o `Footer`; ou, só no `global-error`, usa a constante); falha também se houver dois caminhos (duplicata), se o SVG ou o aviso divergirem do SHA-256 do AC5, se os literais do AC1 aparecerem fora da constante ou se o componente tiver `style=`. Exceções só em lista explícita com motivo (`lab/loading.tsx`, tela transitória). O teste tem **controle positivo** (a regra aplicada a um fixture sem assinatura falha), e uma página nova sem assinatura quebra o `npm test`.

**AC16 (teste do componente).** Dado `renderToStaticMarkup(<AnderflowSignature />)`, então o teste afirma: os dois textos exatos; `href`, `target`, `rel`, `aria-label` e `title` do AC3; um único `<img>` com `src` `/brand/anderflow-af-fluido-symbol-mint.svg`, `alt=""` e largura 40; a classe `print:hidden`; ausência de `<script>`, `<iframe>`, `<svg>` inline, atributo `style`, manipuladores `on*` e `data-*` de rastreio.

**AC17 (E2E e axe no grupo público).** Dado o grupo E2E `public`, então (a) um cenário em `public-smoke.spec.ts` (ou equivalente existente) confere a assinatura visível, uma vez, com `href`, `target`, `rel` e nome acessível do AC3, em `/`, `/ferramentas`, uma ferramenta, `/blog`, `/legal/privacidade`, `/auth/login` e a 404; (b) o axe de `accessibility-axe.spec.ts` segue com **0 violações** nos cenários de `a11y-scenarios.ts`, nos dois temas, sem nova exceção em `a11y-exceptions.json`. Não há cenário axe de `/lab` hoje (depende de `ITER-005.1`); esta story não o cria.

**AC18 (gates).** Dado o fim da story, então `npm run lint`, `npm run typecheck`, `npm test` (com piso de cobertura, sem rebaixar) e `npm run build` passam.

## Decisões

Decisões do dono (respostas literais e kit, nas duas últimas seções):

- Link `https://anderflow.com` (resposta 1 e kit), **nova aba** com `rel="noopener noreferrer"` (resposta 2 e kit).
- Login, cadastro, erro e 404 levam a assinatura (resposta 3).
- Área logada: no fim do conteúdo de cada página (resposta 4).
- Rodapé: linha própria, sem mexer no copyright (resposta 5).
- Só telas: nada em laudos, PDFs, exportações, impressão nem e-mails (resposta 6).
- Assinatura com o símbolo do kit, "observando a cor de fundo", conferida "no celular e desktop", preservando a identidade do projeto (mensagem e pedido do kit).

Decisões de desenho do @po (`[AUTO-DECISION]`, dentro do que o kit permite):

- `[AUTO-DECISION]` Versão do kit → só a **compacta** (símbolo de 40 px + texto), em todas as telas (razão: o `LEIA-ME` a define como padrão e manda usar a compacta "quando não couber"; os rodapés e o fim de página do lab são estreitos em 320 px; o logo completo fica como opção do dono, pergunta 2).
- `[AUTO-DECISION]` Estilo → classes Tailwind no componente; `style` inline só no `global-error.tsx` (razão: a CSP permite `style` inline, mas a convenção do projeto, fixada por guardrails, proíbe `style={{` em componentes novos e usa tokens de tema; o `global-error` não carrega CSS).
- `[AUTO-DECISION]` Cor do texto → herdar do contexto; onde a herdada reprovar 4,5:1, o encaixe usa uma cor já existente que passe (razão: o kit manda herdar e preservar contraste; o dono pediu ajuste à cor de fundo; nenhuma cor nova).
- `[AUTO-DECISION]` Símbolo em fundo claro → usar o original (decorativo, `alt=""`), registrar a medição (1,84 a 1,92:1) e perguntar ao dono (pergunta 1) (razão: o kit proíbe recolorir e o pedido manda não decidir a marca pelo dono).
- `[AUTO-DECISION]` Ativo servido de `web/public/brand/` como arquivo estático, sem `/_next/image` (razão: garante bytes idênticos ao kit e dispensa mudança de `images` no `next.config.ts`).
- `[AUTO-DECISION]` `AVISO-DE-USO.md` copiado ao lado do SVG em `web/public/brand/` (razão: o aviso acompanha o ativo, sem PII; fica publicamente acessível em `/brand/AVISO-DE-USO.md`, o que é coerente com o conteúdo).
- `[AUTO-DECISION]` `print:hidden` no componente (razão: resposta 6, "nada em impressão").
- `[AUTO-DECISION]` `title` do `COPIAR_ASSINATURA.html` mantido (razão: faz parte do trecho oficial; não altera o nome acessível).
- `[AUTO-DECISION]` Encaixe → `Footer` (13 páginas e 404), telas de auth, `LabShell` (via `lab/layout.tsx`), portal, `error.tsx`, `global-error.tsx` (razão: um ponto por região, sem repetir por página). Layout raiz descartado: duplicaria com o `Footer` e não cobre `global-error`.
- `[AUTO-DECISION]` Guardrail por enumeração do disco, com detecção de duplicata (razão: página nova sem assinatura falha sozinha; o kit proíbe duplicatas).

## Fora de escopo

- Logo completo `anderflow-labs-af-fluido-light`/`-dark` (280 px) em qualquer tela (opção do dono, pergunta 2) e os PNGs do kit.
- E-mail de suporte do rodapé e qualquer outro texto do `Footer`.
- Slogan, cor de marca nova ou página "Sobre a Anderflow".
- Rastreamento de cliques, UTM, parâmetros de referência no link.
- Assinatura em laudos, PDFs, planilhas exportadas, CSV/XLSX, impressão e e-mails.
- Cenário axe de `/lab` e `/portal` autenticados (depende de `ITER-005.1`).
- Domínio, `robots`, `sitemap`, `metadata` de autoria (`authors`/`creator` do layout raiz ficam como estão).
- Qualquer mudança nas calculadoras, inclusive as contidas.
- Conferir a disponibilidade de `https://anderflow.com` (o kit registra que não foi confirmada; o endereço é decisão do dono).

## CodeRabbit Integration

> **CodeRabbit Integration**: habilitado em `core-config.yaml`, **indisponível neste ambiente** (a CLI só roda em WSL). Revisão manual do @qa em QA Results, com foco em: SHA-256 do SVG e do aviso; textos e URL só na constante; `target`/`rel`/`aria-label`; nenhum `style` fora do `global-error`; nenhum script, fonte, recurso remoto ou rastreador; `security-headers.ts` sem diff; páginas estáticas continuam estáticas; avisos clínicos e `noindex` intactos; sem duplicata.

**Story Type Analysis**
- **Primary Type**: Frontend (componente transversal com ativo de marca).
- **Secondary Type(s)**: Accessibility, Security/Privacy (link externo, CSP), Testing (guardrail, E2E).
- **Complexity**: M.

**Specialized Agents**
- Primário: @dev (pre-commit), @qa (gate).
- Consulta: @ux-design-expert (posição no `LabShell` e nas telas de auth; espaço contra os flutuantes). **Dono** (perguntas restantes). @devops só para push/PR, com confirmação do dono.

**Quality Gates (manuais)**
- [x] Pre-Commit (@dev): `lint`, `typecheck`, `test` a cada AC.
- [ ] Pre-PR (@devops): `build`, `check:predeploy` (grupo `public`, axe).
- [ ] Pre-Deployment: não se aplica (sem migration; invariante 6 só vale para produção de dados).

**Self-Healing Configuration**: @dev light, máximo de 2 iterações, filtro CRITICAL; sem CLI, o equivalente é o QA Loop do @qa (máx. 5).

**Focus Areas**: ativo intacto; marca só do kit; link seguro em nova aba; contraste do texto por fundo; sem rastreador; CSP e `noindex` intactos; avisos clínicos intactos; sem duplicata.

## Tasks / Subtasks

- [x] **T1 (AC5).** Copiar do kit só `assets/brand/anderflow-af-fluido-symbol-mint.svg` e `AVISO-DE-USO.md` para `web/public/brand/`; conferir os SHA-256 do `MANIFEST.json` antes de commitar.
- [x] **T2 (AC1 a AC4, AC16).** Criar `web/src/lib/site-signature.ts` (constante) e `web/src/components/ui/AnderflowSignature.tsx` (Server Component, classes Tailwind, `print:hidden`), com teste de componente por `renderToStaticMarkup`.
- [x] **T3 (AC6, AC7, AC13).** Renderizar no `Footer` em linha própria; medir o contraste do texto nos dois extremos do marinho e escolher cor existente se a herdada reprovar; reservar espaço contra `WhatsAppFloat` e `CookieBanner`.
- [x] **T4 (AC6, AC8 a AC10).** Encaixar nas telas de auth (sobre o fundo da página), no `LabShell` (via `lab/layout.tsx`), no portal, em `error.tsx` e em `global-error.tsx` (estilo inline, mesma constante); medir o contraste em cada fundo, claro e escuro.
- [x] **T5 (AC11, AC12, AC15).** Guardrail `web/tests/unit/guardrails/assinatura-anderflow.test.ts`: enumeração do disco, exatamente um caminho por tela, controle positivo, SHA-256, literais do AC1 só na constante, sem `style` no componente, nenhum import em módulos de laudo/PDF/exportação/e-mail, exceção só `lab/loading.tsx`.
- [x] **T6 (AC14, AC17).** Cenários no E2E `public` (visibilidade, atributos, imagem carregada, nova aba interceptada, foco, sem rolagem horizontal em 320/375/1280) e axe em 0 violações; screenshots em `docs/qa/evidencias/SITE-001/`.
- [x] **T7 (AC18).** Rodar `lint`, `typecheck`, `test` (piso), `build`; checar `coverage-floor.json` se o arquivo novo de `src/lib` exigir entrada (`coverage-floor.test.ts`).
- [x] **T8.** Atualizar `docs/STATUS.md` e `docs/README.md` (linha da story) e a File List; `graphify update .`.

## Dev Notes

- Ler primeiro `web/AGENTS.md` e os guias de layout e de imagem do Next 16 em `web/node_modules/next/dist/docs/`.
- `<img>` simples ou `next/image` com `unoptimized`: os dois cumprem o AC5 se o `src` final for `/brand/anderflow-af-fluido-symbol-mint.svg`. Se o ESLint (`@next/next/no-img-element`) avisar, `LaudoUploader.tsx` já tem precedente de `<img>`; não desligar a regra globalmente. Para evitar salto de layout, pode declarar `width={40}` e `height={28}` (proporção 489×340 ≈ 40×27,8) desde que o CSS mantenha `height: auto` (sem distorção).
- Medidas do kit em Tailwind: `text-[11px] font-normal` / `text-sm font-semibold underline underline-offset-[3px]`, `gap-2.5`, `min-h-11`, `py-2`, `leading-[1.4]`, `rounded`, `max-w-full`, `inline-flex flex-wrap items-center`, `[overflow-wrap:anywhere]`, `shrink-0 basis-10 w-10 h-auto block`.
- `StaticDocumentTheme`/`NonceDocumentTheme`: o componente não lê `headers()`; Server Component puro serve às duas classes da CSP.
- `LabShell` é `'use client'`: passar a assinatura renderizada pelo `lab/layout.tsx` como prop (ex.: `footer`) ou `children`; o componente não tem hooks nem handlers, então também é importável do cliente, mas a prop evita incluí-lo no bundle cliente.
- `Footer`: a faixa inferior tem `color: rgba(200,230,215,0.28)`; colocar a assinatura numa linha própria fora desse `<div>` ou com cor própria que passe. Cores já usadas no próprio `Footer` (ex.: `rgba(220,235,255,0.72)`, linha ~90) são candidatas; medir antes.
- `global-error.tsx` substitui o layout raiz e não carrega `globals.css`: `style` inline equivalente ao kit, valores da constante, cor do texto que passe sobre `#f8fafc` (ex.: `#475569`, já usado no arquivo; medir).
- Guardrails existentes que leem o `Footer`: `web/tests/unit/guardrails/ui-e-textos.test.ts` (logos Vet do Rim e `loading="eager"`); não quebrar.
- `a11y-scenarios.ts`: adicionar rota só se faltar cobertura de alguma tela do AC17.

## Testing

- Unitário: `web/tests/unit/guardrails/assinatura-anderflow.test.ts` (AC5, AC11, AC12, AC15), `web/tests/unit/assinatura-anderflow-componente.test.ts` (AC1 a AC4, AC16), contraste com `tests/unit/support/contrast.ts` (AC6, AC10).
- E2E `public`: `web/tests/e2e/public-smoke.spec.ts` (AC17 a), axe existente (AC17 b), `mobile-layout.spec.ts` (AC13, AC14).
- Mutações mínimas que o @qa deve ver mortas: remover a assinatura de um encaixe; duplicá-la numa página com `Footer`; trocar o `rel` ou o `target`; alterar um byte do SVG; hardcodar o texto em um segundo arquivo; adicionar `style=` ao componente; adicionar `<script>`; importar o componente num módulo de PDF; criar `page.tsx` sem assinatura.
- Sem integração com banco; sem PII em fixtures nem em screenshots.

## Riscos

| # | Risco | Mitigação |
|---|---|---|
| R1 | Texto herda a cor de baixo contraste da faixa do `Footer` | AC6 mede por fundo; cor existente que passe |
| R2 | Símbolo mint pouco legível em fundo claro (1,84 a 1,92:1) | Decorativo; screenshot (AC14); pergunta 1 ao dono; sem recolorir |
| R3 | `WhatsAppFloat` e `CookieBanner` cobrem a assinatura em telas pequenas | AC13 e `mobile-layout.spec.ts` |
| R4 | Layout cliente (`LabShell`) | Dev Notes: prop/children |
| R5 | `global-error.tsx` sem CSS | `style` inline, mesma constante (AC10) |
| R6 | Ativo alterado por otimizador ou edição | SHA-256 no teste (AC5, AC15); sem `/_next/image` |
| R7 | Página nova nasce sem assinatura ou com duas | Guardrail por enumeração com detecção de duplicata (AC15) |
| R8 | Nova aba sem proteção | `rel="noopener noreferrer"` (AC3); teste do componente |
| R9 | Alguém "melhorar" com logo completo, cor nova ou tracker | Restrições 1 a 4; mutações do @qa |
| R10 | Uso dos ativos fora do autorizado | `AVISO-DE-USO.md` junto do SVG (AC5) |

## Complexidade

**M.** Um ativo, um componente, uma constante, 6 pontos de encaixe (um deles com estilo inline), contraste por fundo, 2 testes unitários novos, cenários E2E e screenshots em três larguras. O esforço está no contraste por fundo, no espaço contra os flutuantes, nas telas de auth (fundo por página) e no guardrail com detecção de duplicata.

## Validação do SM (story-draft-checklist)

**Data:** 2026-12-04 · **Validador:** @sm (River), modo autônomo · **Resultado: READY com ressalvas** (para o @po). Registro histórico; os ACs citados são da versão 0.1 (substituídos na 0.2).

| Seção | Resultado | Observação |
|---|---|---|
| 1. Objetivo e contexto | PASS | Pedido literal e três definições do dono citados; estado de partida conferido no código |
| 2. Escopo | PASS | Dentro e fora de escopo explícitos; e-mail de suporte e calculadoras fora |
| 3. Critérios de aceitação | PASS | 13 ACs testáveis; AC9 com controle positivo |
| 4. Dependências | PASS | Nenhuma bloqueante; padrão para cada pergunta |
| 5. Riscos e segurança | PASS | CSP, `rel`, sem rastreador, sem PII, páginas estáticas |
| 6. Testes e gates | PASS | Unitário, componente, E2E `public`, axe; gates do projeto |
| Artigo IV (No Invention) | PASS | Único texto e única URL vieram do dono; "https://" e "sem www" são **padrão provisório** marcado como pergunta 1 |

**Ressalvas para o @po:** (1) a contagem autoritativa (29 `page.tsx`; 13 com `Footer`, 16 sem) é recalculada pelo guardrail. (2) Auth, `error` e `global-error` por leitura literal de "todas as páginas". (3) Não há axe de `/lab` hoje.

## Validação do PO (`*validate-story-draft`, checklist de 10 pontos)

**Data:** 2026-12-04 · **Validador:** @po (Pax), modo YOLO · **Decisão: GO, 9/10** · Status Draft → Ready.

| # | Critério | Resultado | Evidência |
|---|---|---|---|
| 1 | Título claro e objetivo | PASS | Diz o quê (assinatura Anderflow) e onde (públicas e área logada) |
| 2 | Descrição completa | PASS | Story atualizada com o kit; Contexto com estado do código, CSP, convenção de estilo e medição do símbolo |
| 3 | ACs testáveis | PASS | 18 ACs Dado/Então, cada um com verificação (teste unitário, guardrail, E2E, axe, SHA-256, screenshot) |
| 4 | Escopo bem definido | PASS | Restrições 1 a 11 e Fora de escopo (logo completo, PNGs, documentos, e-mails, calculadoras) |
| 5 | Dependências mapeadas | PASS | Kit (com HALT se ausente), `HOMOL-001.2`, `ITER-006.1`, credencial de teste para `/lab` |
| 6 | Estimativa de complexidade | PASS | M, com justificativa (subiu de S: ativo, contraste por fundo, evidências) |
| 7 | Valor de negócio | PASS | Crédito de desenvolvimento pedido pelo dono, secundário à marca Vet do Rim |
| 8 | Riscos documentados | PASS | R1 a R10, inclusive o símbolo em fundo claro e a integridade do ativo |
| 9 | Critério de pronto | PASS | AC18 (gates), guardrail (AC15), E2E/axe (AC17), evidências (AC14) |
| 10 | Alinhamento com a fonte | PARTIAL | Tudo rastreia às respostas e ao kit; resta a decisão do dono sobre o símbolo mint em fundo claro (pergunta 1, com padrão que não bloqueia) |

**Anti-alucinação:** caminhos conferidos no disco (29 `page.tsx`, layouts, `lab/loading.tsx`, `security-headers.ts` com `img-src 'self'` e `style-src 'unsafe-inline'`, guardrails que proíbem `style={{`, `tests/unit/support/contrast.ts`); SHA-256 do SVG e do aviso recalculados sobre os arquivos extraídos e iguais ao `MANIFEST.json`; razões do símbolo calculadas pela fórmula WCAG. Nenhum valor de marca fora do kit.

**Should-fix resolvidos nesta revisão:** AC2 antigo ("sem imagem/logo") substituído pela forma compacta do kit; AC3 com nova aba; AC4 antigo ("sem `aria-label`") trocado pelo nome acessível do kit (contém o texto visível); alvo de toque 24 → 44 px; ativo com SHA-256; impressão excluída; duplicata detectada; perguntas respondidas removidas.

**Executor:** @dev (frontend) com gate do @qa, executor ≠ revisor. CodeRabbit indisponível; revisão manual.

## File List

Atualizada pelo @dev em 2026-12-04 (nada commitado; ver Dev Agent Record).

- **Criados:** `web/public/brand/anderflow-af-fluido-symbol-mint.svg`; `web/public/brand/AVISO-DE-USO.md`; `web/src/lib/site-signature.ts`; `web/src/components/ui/AnderflowSignature.tsx`; `web/tests/unit/assinatura-anderflow-componente.test.ts`; `web/tests/unit/guardrails/assinatura-anderflow.test.ts`; `docs/qa/evidencias/SITE-001/*.png` (42 arquivos).
- **Alterados (código):** `web/src/components/marketing/Footer.tsx`; `web/src/app/auth/{login,cadastro,confirmar,recuperar-senha,redefinir-senha}/page.tsx`; `web/src/components/lab/LabShell.tsx` (prop `footer`); `web/src/app/lab/layout.tsx`; `web/src/app/portal/layout.tsx`; `web/src/app/error.tsx`; `web/src/app/global-error.tsx`.
- **Alterados (testes):** `web/tests/e2e/public-smoke.spec.ts` (7 cenários da assinatura). `mobile-layout.spec.ts`, `a11y-scenarios.ts` e `coverage-floor.json` sem mudança (não foi preciso).
- **Alterados (documentos):** `docs/STATUS.md`, `docs/README.md`, esta story.
- **Diff vazio conferido:** `web/src/lib/security-headers.ts`, `web/next.config.ts`, `web/src/proxy.ts`, `web/tests/unit/iter003-csp-*.test.ts`, `web/src/components/ferramentas/**` (inclui `ClinicalReviewNotice`), calculadoras, arquivos de eletrólitos, `docs/clinical/**`, `supabase/`, `metadata`/`robots`/`sitemap`.

## Dev Agent Record

**Agente:** @dev (Dex), modo YOLO, 2026-12-04. Branch `claude/epic-babbage-iwn0h6`, HEAD `90d4831`.

### Commits

Nenhum. A tentativa de commit local foi **negada pela permissão da sessão**; o @dev não contornou. Os arquivos ficam no working tree para o coordenador commitar.

### AUTO-DECISIONs

- `[AUTO-DECISION]` `<img>` simples em vez de `next/image` → `<img>` com `eslint-disable-next-line @next/next/no-img-element` local (razão: `next/image` injeta `style="color:transparent"`, que o AC16 proíbe; precedente em `LaudoUploader.tsx`; regra não desligada globalmente).
- `[AUTO-DECISION]` `loading="lazy"` e `decoding="async"` no símbolo (razão: sem isso o React 19 emite `<link rel="preload" as="image">` do símbolo em toda página; a assinatura fica no fim da página; o kit não fixa o carregamento). As evidências confirmam `naturalWidth > 0` após rolar.
- `[AUTO-DECISION]` Espaço (`{' '}`) entre "Desenvolvido por" e o nome (razão: sem ele o texto visível vira "Desenvolvido porAnderflow Labs" e o axe acusou `label-content-name-mismatch` em todas as rotas; no HTML do kit a quebra de linha entre os `<span>` já produz esse espaço; sem efeito visual, os `<span>` são `block`).
- `[AUTO-DECISION]` Foco → `focus-visible:outline-2 outline-offset-2 outline-current` (razão: o projeto usa anel de 2 px com afastamento de 2 px, mas em `brand-500`/`gold-400`, que no rodapé marinho e no auth escuro não garantem 3:1; a cor do próprio texto já passa de 4,5:1 em cada fundo, logo o contorno passa de 3:1 sem cor nova).
- `[AUTO-DECISION]` `text-[14px]` em vez de `text-sm` (razão: `text-sm` do Tailwind v4 também fixa `line-height` ≈ 1,43; o kit pede 1,4 herdado do `<a>`).
- `[AUTO-DECISION]` Footer: linha própria abaixo da faixa do copyright, alinhada à esquerda, cor `rgba(220,235,255,0.72)` (a dos textos do rodapé) por classe arbitrária (razão: a cor da faixa, `rgba(200,230,215,0.28)`, mede 2,16:1; alinhar à direita, como no exemplo do dono, poria a assinatura sob o `WhatsAppFloat` no celular).
- `[AUTO-DECISION]` Auth: assinatura no fim do contêiner `min-h-screen` de cada página (`mt-10`, centralizada), cor herdada do `<html>` (`--text-body`). `error.tsx`: `text-science-700` fixo (o fundo `science-50` não muda no escuro e o `--text-body` escuro reprova ali). `global-error.tsx`: `#475569` (já usado no arquivo).
- `[AUTO-DECISION]` Lab: prop `footer` no `LabShell`, renderizada depois do `</main>` com a largura e a margem do conteúdo (razão: AC9 pede não alterar o `<main id="main-content">`; a assinatura vem do servidor e não entra no módulo cliente do shell). Portal: no `portal/layout.tsx`, com o mesmo fundo do `<main>` do portal (`bg-science-50 dark:bg-[#0C1E3D]`).
- `[AUTO-DECISION]` `global-error.tsx` sem equivalente de `print:hidden` (razão: a tela não carrega CSS; um `<style>` de impressão seria recurso novo numa tela de falha; registrado como limitação para o @qa).
- `[AUTO-DECISION]` Guardrail: além do padrão laudo/PDF/exportação/e-mail, exige a lista exata de importadores da assinatura e que todo `loading/template/default.tsx` esteja na lista de exceções.

### Contraste medido (fórmula WCAG de `tests/unit/support/contrast.ts`)

| Fundo | Texto | Razão do texto | Símbolo (registro) |
|---|---|---|---|
| Footer `#0F2244` | `rgba(220,235,255,0.72)` | 7,37:1 | 8,20:1 |
| Footer `#091530` | idem | 8,14:1 | 9,41:1 |
| (faixa do copyright, não usada) | `rgba(200,230,215,0.28)` | 2,16:1 | — |
| Auth claro `#F5F8FF` / `#FFFFFF` | `#2B4A7A` (herdado) | 8,35:1 / 8,88:1 | 1,80:1 / 1,92:1 |
| Auth escuro `#0A0A0C` / `#0C1E3D` / `#091530` | `#ACC5E7` (herdado) | 11,20:1 / 9,37:1 / 10,24:1 | 10,29:1 / 8,61:1 / 9,41:1 |
| Lab/portal claro `#F5F8FF` | `#2B4A7A` | 8,35:1 | 1,80:1 |
| Lab/portal escuro `#0C1E3D` | `#ACC5E7` | 9,37:1 | 8,61:1 |
| `error.tsx` `#F5F8FF` | `science-700` `#2B4A7A` | 8,35:1 | 1,80:1 |
| `global-error.tsx` `#f8fafc` | `#475569` | 7,24:1 | 1,83:1 |

O contorno de foco usa a cor do texto (≥ 7,24:1 em todos os fundos). Símbolo original sem recolorir, por decisão do dono.

### Gates (local)

- `npm run lint`: verde. `npm run typecheck`: verde.
- `npm test`: **911/911**, piso OK (`src/lib/**` 93,60 / 93,11 / 95,11; `src/app/api/**` 91,72 / 85,12 / 95,35), sem rebaixar.
- `npm run build`: verde, env Supabase de placeholder; as públicas continuam estáticas (`/legal/termos` `○`, HTML pré-renderizado já com a assinatura).
- E2E grupo `public` (16 specs de `tests/e2e-groups.json`) contra `next start` do build local, config **temporária não commitada** com `executablePath: '/opt/pw-browsers/chromium'` (Chromium 1243 do sistema) e `--trace off`: **168 passados, 4 pulados** (autenticados de `auth.spec.ts`), 0 falhas; axe 0 violações nos cenários de `a11y-scenarios.ts`, claro e escuro, sem exceção nova. Na primeira rodada o axe acusou `label-content-name-mismatch` (corrigido, ver AUTO-DECISION do espaço) e o `iris-unificada` CLIN-007 falhou uma vez; na rodada final passou sem alteração (instabilidade conhecida).
- Mutações no guardrail, todas mortas: duplicar a assinatura numa página com `Footer`; removê-la do login; `page.tsx` nova sem assinatura; um byte a mais no `AVISO-DE-USO.md`; `style=` no componente.
- `graphify update .`: rodado (saída em `graphify-out/`, ignorado pelo git).
- Não rodou: `check:predeploy` literal (fixa Chromium 1228), grupo `cross-browser` (Firefox/WebKit), CodeRabbit (só WSL).

### Evidências (AC14) — `docs/qa/evidencias/SITE-001/`

Build local de produção, `deviceScaleFactor: 2`, rede externa bloqueada (destino `https://anderflow.com` respondido localmente). Rotas: `/` (home), `/ferramentas/estadiamento-iris`, `/ferramentas/reposicao-eletrolitica` (contida; só o rodapé), `/auth/login`, 404 (`/rota-inexistente-site-001`); 320, 375 e 1280 px; claro e escuro. Nas 30 combinações: uma assinatura, `href`/`target`/`rel` corretos, `naturalWidth > 0` (símbolo 40 × 27,8 px), link com 51 px de altura, sem rolagem horizontal, sem corte, sem sobreposição com o `WhatsAppFloat`, foco por Tab casando `:focus-visible` com contorno de 2 px, clique abre nova aba em `https://anderflow.com/` com `window.opener === null`.

- `{rota}-{largura}px-{tema}.png` (30): fim da página rolada; assinatura no rodapé marinho (home, ferramentas, 404) ou sobre o fundo do login (claro `#F5F8FF`, escuro `#0A0A0C`).
- `{rota}-375px-{tema}-foco-tab.png` (10): recorte da assinatura com o contorno de foco por Tab.
- `home-320px-light-banner-cookies-aberto.png` / `-fechado.png`: com o banner aberto ele cobre o fim da página; depois de "Somente necessários" a assinatura fica visível (AC13).

Lacunas: `/lab` e `/portal` exigem login e não há credencial de teste nesta sessão (sem evidência inventada; cobertos pelo guardrail AC15 e pelo teste de contraste). `error.tsx` e `global-error.tsx` não têm rota que os provoque no build (cobertos por guardrail, teste de contraste e leitura).

### Observações visuais

- Símbolo menta no login claro: visível e reconhecível, mais suave que no escuro (1,80 a 1,92:1), como no exemplo do dono; sem recolorir.
- Duas linhas ("Desenvolvido por" / nome) em todas as larguras; nenhuma quebra extra em 320 px.
- Sem sobreposição com o `WhatsAppFloat` (assinatura à esquerda, botão à direita).

### Pendências

- Commit (negado pela permissão da sessão), push e PR.
- 42 PNGs; reduzidos pelo coordenador de ~9,6 MB para 4,9 MB antes do commit (capturas de 1280 px a 50% e recompressão).

## QA Results

### Gate técnico (`*qa-gate`): **PASS** (2026-12-04, Quinn @qa, iteração 1)

Gate: [`docs/qa/gates/SITE-001-assinatura-anderflow-labs.yml`](../qa/gates/SITE-001-assinatura-anderflow-labs.yml). Faixa revisada: `90d4831..63f3393` (um commit). A revisão foi manual, porque a CLI do CodeRabbit não existe aqui.

**Status da story.** O @qa não mudou o campo Status; neste gate ele só escreve esta seção. Pela regra do ciclo, PASS leva a story a Done. A transição e a linha do Change Log ficam com o coordenador/@po (o Status atual é "Ready for Review", não "InReview").

**Gates reexecutados.**
- `npm run lint` 0 e `npm run typecheck` 0.
- `npm test` 911/911, piso OK (`src/lib/**` 93,60 / 93,11 / 95,11), sem rebaixar.
- `npm run build` 0, com env de placeholder. As páginas públicas continuam estáticas (`○`/`●`), e o HTML pré-renderizado de `/legal/termos`, `/` e `_not-found` já traz a assinatura.
- E2E do grupo `public` (16 specs), com config local temporária (Chromium 1243, `--trace off`) já apagada: 167 passados, 4 pulados (autenticados) e 1 falha, o CLIN-007 da IRIS (instabilidade conhecida, 3/3 quando rodado isolado).
- Axe: 0 violações nos dois temas, inclusive em `planilha-dois-exames`. Segunda rodada de axe + smoke + mobile-layout: 81/81.
- **Não rodaram:** `check:predeploy` literal (outro Chromium fixado), cross-browser, CodeRabbit, deno, docker e graphify.

**Ativos.** Recalculei os SHA-256 contra o `MANIFEST.json` do kit e conferi com `cmp`:
- Símbolo: `87b137f0…beb7` (2025 bytes). Aviso: `de232bd1…f788` (710 bytes).
- O SVG servido pelo `next start` tem os mesmos bytes.
- Nenhum outro ativo do kit está no repositório (comparei por hash).
- Os literais só aparecem em `site-signature.ts:16-26`.
- O componente não tem `style`. O `global-error.tsx:56-81` usa a mesma constante.

**Não regressão.** O commit não tem diff em:
- `security-headers.ts`, `next.config.ts` e `proxy.ts`;
- `components/ferramentas/**`, `app/ferramentas/**` e os arquivos de eletrólitos;
- `docs/clinical/**` e `supabase/`;
- layout raiz, metadata, robots e sitemap;
- `a11y-scenarios`, `coverage-floor` e `package*.json`.

A Reposição Eletrolítica segue contida: `ClinicalReviewNotice` + `noindex` e `ELETROLITOS_ESTADO = 'blocked'`. O diff não traz script, recurso remoto, rastreador nem PII. Nenhum teste ou script lê os PNGs de evidência, então a recompressão não afeta a suíte.

**Mutações: 22, uma por vez, 18 mortas e 4 sobreviventes.** Fontes revertidos e `git status` limpo de código.
- **Mortas:**
  - remoções: Footer, `<Footer />` do `/blog`, login, `LabShell`, `lab/layout`, portal e `error.tsx`;
  - duplicata na home e `page.tsx` novo sem assinatura (também quebra o `npm test` inteiro);
  - na constante: `rel` só `noopener`, `target="_self"`, `www`, UTM;
  - 1 byte do SVG, `style=` e `<script>` no componente, literal num segundo arquivo, import num módulo de PDF.
- **Sobreviveram:**
  - M19 a M21: `rel` literal, `target` removido e cor clara no link inline do `global-error`;
  - M22: cor da linha do Footer trocada pela da faixa do copyright (2,16:1).

**Verificação visual própria** (Playwright do sistema contra `next start`, rede externa bloqueada, destino interceptado; capturas só no scratchpad):
- **Matriz pública:** `/`, `/ferramentas/estadiamento-iris`, `/auth/login`, `/auth/cadastro` e 404, em 320, 375 e 1280 px, claro e escuro. Resultado: 30/30 sem problema. Em cada caso:
  - exatamente 1 assinatura, com `naturalWidth` 489 (exibido 40 × 27,8) e link de 51 px de altura;
  - sem rolagem horizontal e sem sobreposição com o `WhatsAppFloat` (folga mínima de 67 px em 320);
  - foco por Tab com contorno de 2 px na cor do texto;
  - o clique abre nova aba em `https://anderflow.com/` com `opener === null` e sem referrer.
- **Banner de cookies** aberto em 320: cobre a assinatura. Fechado, ela fica acessível (AC13).
- **`error.tsx`:** forcei com uma página temporária não versionada num build próprio, apagada depois. Mesmos resultados nas 3 larguras. A tela fica clara mesmo com o tema escuro preferido, então a cor fixa `science-700` está certa.
- **`global-error.tsx`:** rendi com `renderToStaticMarkup` (o fluxo real exige quebrar o layout raiz). Atributos da constante, texto `#475569` sobre `#f8fafc`, foco padrão visível e nova aba com `opener` nulo.
- **Capturas vistas:** 9 minhas e 3 do repositório. Não vi quebra de linha extra, desalinhamento, corte nem texto ilegível. O símbolo menta fica mais suave em fundo claro, mas reconhecível, como no exemplo do dono. As capturas de `docs/qa/evidencias/SITE-001/` correspondem ao que vi.

**Achados.**
1. **TEST-SITE-01 (low):** `global-error.tsx:56-81` e guardrail `:70`. Só o `href` do link inline é verificado (M19 a M21 sobrevivem). O código atual está certo. Recomendação: teste de render com stub de `next/link`, ou guardrail que exija `target`, `rel`, `aria-label` e `title` da constante e a cor inline.
2. **TEST-SITE-02 (low):** `assinatura-anderflow-componente.test.ts:107,123`, contra `Footer.tsx:208` e `error.tsx:72`. O contraste é medido sobre cores escritas no teste, não sobre as classes do encaixe (M22 sobrevive). As cores reais estão certas (conferidas no navegador). Recomendação: o guardrail exige a classe de cor de cada encaixe.
3. **DOC-SITE-03 (low):** `docs/STATUS.md:16` e esta story (`:279`, `:293`, `:353`) ainda dizem "sem commit" e "~9,6 MB". O código está em `63f3393` e os PNGs somam 4,9 MB. A correção é do coordenador/@po.
4. **AC14-GAP (info):** `/lab` e `/portal` sem evidência visual (sem credencial). A cobertura por guardrail (M4 a M6 mortas), pelo componente idêntico e pelo contraste medido (8,35:1 e 9,37:1) é aceitável para o gate técnico. O `error.tsx` agora tem evidência do @qa.
5. **INFO-SITE-04 / INFO-SITE-05:** o `global-error` não tem `print:hidden` e usa o foco padrão do navegador (aceitável). Nas rotas com Footer, as capturas de foco claro e escuro são iguais (rodapé marinho nos dois temas).

**Para o dono conferir depois de publicar:**
- Clique na assinatura no celular e no desktop.
- `/lab` e `/portal` com a própria conta, nos temas claro e escuro.
- Aceitação final do símbolo menta em fundo claro.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-04 | 0.1 | Rascunho a partir do pedido do dono e das três respostas dele; mapa de layouts e páginas levantado no código | @sm (River) |
| 2026-12-04 | 0.2 | ACs reescritos com as respostas do dono e o kit v2 (forma compacta com símbolo, nova aba, ativo com SHA-256, cor por fundo, telas, conferência 320/375/desktop, guardrail com duplicata, aviso de uso); perguntas respondidas removidas | @po (Pax) |
| 2026-12-04 | 0.3 | Validated GO (9/10) — Status: Draft → Ready | @po (Pax) |
| 2026-12-04 | 0.4 | Status: Ready → InProgress (`*develop`, YOLO) | @dev (Dex) |
| 2026-12-04 | 0.5 | Implementação, testes, evidências do AC14 e gates locais — Status: InProgress → Ready for Review | @dev (Dex) |

## Perguntas abertas ao dono

As perguntas 1 a 8 da versão 0.1 foram respondidas (ver as duas seções seguintes). Restam duas; nenhuma bloqueia, e a coluna "Padrão até a resposta" é o que o @dev implementa.

| # | Pergunta | Padrão até a resposta |
|---|---|---|
| 1 | O símbolo menta (`#70CBB9`) fica com contraste baixo em fundo claro (1,84 a 1,92:1 contra branco e `#F8FAFC`; acima de 8:1 nos fundos escuros). Nas telas claras (login claro, erro, área logada clara), mantém o símbolo como está, ou você manda uma variante oficial para fundo claro? | Símbolo original em todos os fundos, sem recolorir; o texto leva o nome. Screenshots do AC14 vão para você conferir |
| 2 | O logo completo (`light`/`dark`, 280 px) deve entrar em algum lugar (por exemplo, o rodapé público no desktop), ou fica só a versão compacta? | Só a compacta, em todas as telas |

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

## Exemplo de aplicação enviado pelo dono (2026-12-04)

O dono enviou uma imagem (a mesma composição da `PREVIA.png` do kit) com a mensagem literal:

```text
Segue exemplo
Da aplicação em fundo claro e em
Fundo escuro
```

A imagem mostra a assinatura compacta alinhada à direita, abaixo de uma linha divisória, em dois painéis: fundo claro e fundo escuro. Nos dois, o símbolo aparece na cor menta original; o texto "Desenvolvido por" / "Anderflow Labs" (sublinhado) aparece escuro no fundo claro e claro no fundo escuro.

Leitura do coordenador (interpretação; o dono pode corrigir):

- Pergunta 1 do @po (símbolo menta em fundo claro): o exemplo do dono usa o **símbolo original também em fundo claro**. Fica o padrão: sem variante e sem recoloração; só o texto muda de cor conforme o fundo.
- Pergunta 2 (logo completo): o exemplo mostra só a versão compacta. Fica o padrão: só a compacta.
- O alinhamento à direita e a linha divisória são do exemplo; a story não os exige. O @dev segue o layout de cada rodapé existente e pode usar o exemplo como referência visual onde couber.
