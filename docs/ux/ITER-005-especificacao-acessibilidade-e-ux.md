# ITER-005 — Especificação de acessibilidade e UX (Onda 0)

**Story:** `docs/stories/ITER-005.acessibilidade-e-ux.md` (AC1, itens a–h). **Autor:** @ux-design-expert (Uma), com o método do squad design-chief (roteamento: sistema visual e tokens, acessibilidade, conteúdo de interface). **Data:** 2026-12-02. **Base do código:** `HEAD` `4778b8e` (sem diff em `web/` e `supabase/` em relação a `a67c640`, conferido com `git diff --stat a67c640 HEAD -- web supabase`).

**Natureza deste documento:** especificação. Nenhum código de produto foi alterado. Foram criados só dois scripts de medição em `web/scripts/` (seção 0). Caminhos `src/…`, `tests/…`, `scripts/…` são relativos a `web/`. Afirmações sobre o código trazem `arquivo:linha` conferido nesta data; o que não foi verificado está marcado **não verificado**.

**Regra de conteúdo:** nenhuma redação clínica nova. Todo texto de interface proposto aqui é (a) cópia de texto existente, com `arquivo:linha`, ou (b) marcado **novo** (microtexto de interface sem conteúdo clínico, para o @po; ou, no caso do aviso IRIS, para o dono).

## Sumário das decisões

| # | Decisão | Resumo |
|---|---|---|
| D1 (limite do @po: opção A) | Tokens de contraste | `--text-muted` claro `#7A9BC8 → #4A6A9C` e exposto como utilitário `text-muted` (um só nome para os dois temas; escuro mantém `#6F98D1`); dourado como texto no claro passa a `gold-700` = `#6B5318` (alias do `sand-700` que já existe, nenhuma cor nova); `.dark .text-gradient-brand` passa a usar as paradas da `.text-gradient-gold` existente; paleta `slate-*` do Tailwind intocada. **Escalonamento ao @po:** a lista de arquivos com texto reprovado nas páginas do AC26/AC27 passa de 25 (seção 1.6) |
| D2 | API do `Field` | **render-prop** (`children(controlProps)`), `useId` para ids, `aria-describedby` = erro + dica, `required` só muda o rótulo e `aria-required` (não muda validação nativa) |
| D4 | Tela única de IRIS | Base `IRISStagingModel`; URL canônica `/ferramentas/estadiamento-iris`; `/ferramentas/calculadora-tfg` com redirecionamento permanente; cálculo **por botão** "Classificar faixa de estadiamento IRIS" (não ao vivo); seletores com `aria-pressed`; região `role="status"` sempre montada |
| D5 | Texto do aviso IRIS | Proposta montada só com frases existentes (seção 3.5); **aguarda o dono** |
| D6 | Política de toasts | `error`/`warning` persistentes; `success`/`info` 8 s com pausa por mouse e foco na área de notificações; erro nunca é despejado; repetidos se agrupam; duas regiões vivas fixas no provider |
| D7 (do @dev; padrão proposto) | Diálogo de confirmação | `ConfirmDialog` + `useConfirm()` (promessa), `role="alertdialog"`, foco inicial em "Cancelar" |
| D10 (decidida pelo @po) | CTAs do funil | "Entrar" (`/auth/login`, `<a href>`) + frase existente de `VetOnlyGate.tsx:137`; bloco "Portal do Tutor" sai; nenhum gate profissional leva a `/auth/cadastro` (seção 4) |
| D14 | Alternativa dos gráficos | **ambos**: nome e descrição do gráfico (fatos dos dados, sem interpretação) **e** tabela de dados visível sob `<details>` "Ver dados do gráfico" |

---

## 0. Método de medição e reprodução

### 0.1 Scripts entregues (versionados)

| Script | O que faz | Dependências |
|---|---|---|
| `web/scripts/a11y-contrast.mjs` | Lê os tokens **atuais** de `src/app/globals.css` (`@theme`, `:root`, `.dark`, `.text-gradient-brand`, `.text-gradient-gold`) e a paleta instalada do Tailwind (`node_modules/tailwindcss/theme.css`, `oklch` convertido para sRGB 8 bits, com as sobrescritas do `@theme` do projeto). Compõe cores com alfa sobre o fundo. Imprime a tabela antes/depois e sai com código ≠ 0 se algum par **proposto** ficar abaixo do alvo | só Node 22 |
| `web/scripts/a11y-contrast-probe.mjs` | Sonda **renderizada**: abre as páginas públicas do AC26 (e estados) em Chromium nos temas claro e escuro (`colorScheme`, `reducedMotion: 'reduce'`), mede a cor computada de cada nó com texto próprio contra o fundo efetivo (camadas compostas; gradiente de fundo = pior parada; opacidade dos ancestrais aplicada ao texto) e lista reprovados e todas as ocorrências de `text-gold-400` | `playwright` instalado (`require('playwright')`), app servida |

Fórmula (WCAG 2.x, luminância relativa): canal `c<=0.04045 ? c/12.92 : ((c+0.055)/1.055)^2.4` (o limiar `0.03928` do texto original dá o mesmo resultado em 8 bits); `L = 0.2126 R + 0.7152 G + 0.0722 B`; razão `(Lmax+0.05)/(Lmin+0.05)`. Conversões de cor no navegador: canvas 2D (`fillStyle` + `getImageData`), que aceita `oklch`, `color-mix` e `rgba` computados.

Os dois scripts passam em `npx eslint` e não alteram o resultado de `npm test` (663 testes, 57 arquivos, piso OK, executado depois de criá-los). **Não são o teste do AC2**: a função pura em `src/lib/` e o teste em `tests/unit/` são do @dev (Onda 1); os pares e alvos deste documento (Apêndice A) são a lista que esse teste deve cobrir.

### 0.2 Como foi rodado (2026-12-02)

```bash
cd web
NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co \
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiJ9.placeholder \
  npm run build                                   # exit 0 (placeholders públicos de .github/workflows/ci.yml:113-114)
NEXT_PUBLIC_SUPABASE_URL=… NEXT_PUBLIC_SUPABASE_ANON_KEY=… npx next start -p 3100
node scripts/a11y-contrast.mjs                    # exit 0 (nenhum par proposto reprovado) — saída no Apêndice A
PW_CHROMIUM=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome \
  node scripts/a11y-contrast-probe.mjs http://localhost:3100 <saida.json>   # exit 0 — saída no Apêndice B
```

O Chromium esperado pelo `playwright` 1.61.1 (`chromium-1228`) não existe no ambiente; o instalado é `chromium-1243`, passado por `PW_CHROMIUM` (sem `playwright install`). O tema escuro foi conferido pela classe `.dark` aplicada no `<html>` (coluna ".dark aplicado" do Apêndice B: `true` em todas as páginas no escuro, `false` no claro).

### 0.3 Limites da medição

- Sonda renderizada só nas páginas **públicas**; `/lab` exige sessão (stack Supabase local parado, AC27): os pares do `/lab` foram medidos por leitura do código com o script estático (grupos 5, 7 e 8 do Apêndice A). **Não verificado renderizado.**
- Planilha laboratorial foi medida **vazia**; os estados "com paciente, exame, tabela e gráficos" foram medidos por leitura (cores do `FreeChartsView.tsx:17-18,46-47,163-170` e do cabeçalho de `FreeEvolutionTable.tsx:189-199`).
- "Fundo incerto" na sonda = havia gradiente ou imagem no caminho; a razão registrada é a da **pior parada**, portanto conservadora (pode reprovar algo que o axe aprovaria; o inverso não). Na home (`/`), texto sobre foto (`url(...)`) não é medível pela sonda e fica para o axe e para a revisão visual do @qa.

---

## 1. Tokens de contraste (AC1a; D1; AC2 a AC6)

### 1.1 Alvos por uso

| Uso | Critério | Alvo |
|---|---|---|
| Texto normal (corpo, dicas, legendas, unidades, rodapés, pastilhas, botões de texto) | 1.4.3 | **4,5:1** |
| Texto grande: ≥ 24 px, ou ≥ 18,66 px em negrito (títulos com `.text-gradient-brand` em `text-4xl/5xl font-bold`) | 1.4.3 | **3:1** (em **cada** parada do gradiente) |
| Componentes de interface e estados (borda de campo, anel de foco, amostra de cor de série, ícone de fechar) | 1.4.11 | **3:1** |
| Logotipo ("VET DO RIM", `Header.tsx:97-103`, `Footer.tsx:78-84`, `aria-hidden`) | isento (1.4.3, logotipos) | registrado e, mesmo assim, passa (4,60–5,18:1, Apêndice B) |
| Controle desabilitado (ex.: "Enviar link de recuperação" desabilitado em `/auth/recuperar-senha`) | isento (componente inativo) | — |

### 1.2 Fundos reais de página (medidos)

| Tema | Fundo | Onde (conferido) |
|---|---|---|
| claro | `#F5F8FF` (`--bg-main`, `globals.css:87`; `bg-science-50`) | `html`/`body`; `main` das ferramentas e de `/auth` |
| claro | `#FFFFFF` | cartões (`bg-white`, `.card-clinical`) |
| claro | `#EBF1FC` (`--bg-alt`), `#F8FAFC` (`slate-50`) | seções alternadas da home; cartões `bg-slate-50` da planilha |
| escuro | `#0C1E3D` (`--bg-main`, `globals.css:640`) | `html`/`body`; `main` da planilha |
| escuro | `#0A1628` | `main` de `calculadora-tfg/page.tsx:42`, `estadiamento-iris/page.tsx:35`, `controle-de-peso/page.tsx:45` |
| escuro | `#0F2244` (`--card-bg`) | cartões |
| escuro | `#091530` (`--bg-alt`) | Footer, seções alternadas |
| escuro | `#132952` | célula fixa das linhas alternadas de `LabEvolutionTable.tsx:285` |
| escuro | `#0A0A0C` | `/auth/*` (`auth/login/page.tsx:38`) |

### 1.3 Tabela antes → depois (resumo; todos os pares no Apêndice A)

Valores medidos pelo `scripts/a11y-contrast.mjs` (razão contra **cada** fundo da coluna; mostro o pior caso).

| # | Uso | Tema | Antes | Razão antes (pior fundo) | Depois | Razão depois (pior fundo) | Alvo |
|---|---|---|---|---:|---|---:|---:|
| T1 | `--text-muted` (hoje sem consumidor) | claro | `#7A9BC8` | 2,52 (`#EBF1FC`) | **`#4A6A9C`** | **4,83** (`#EBF1FC`); 5,15 no `#F5F8FF`; 5,48 no branco | 4,5 |
| T2 | texto secundário `text-slate-400` (Tailwind 4.3 = `#90A1B9`) | claro | `#90A1B9` | 2,32 (`#EBF1FC`); 2,47 no `#F5F8FF` | `text-muted` (= T1) | 4,83 | 4,5 |
| T3 | texto secundário `text-slate-500` (`#62748E`) **achado da renderização** | claro | `#62748E` | 4,20 (`#EBF1FC`); **4,48** no `#F5F8FF` | `text-muted` | 4,83 | 4,5 |
| T4 | `dark:text-science-400` (`#7A9BC8`) | escuro | `#7A9BC8` | 5,01 (`#132952`) — **passa** | `text-muted` escuro `#6F98D1` (mantido) | 4,83 (`#132952`); 5,32 no `#0F2244` | 4,5 |
| T5 | `dark:text-science-500` (`/auth`, `/ferramentas`) | escuro | `#4F72A6` | 2,92 (`#132952`); 3,38 no `#0C1E3D`; 4,04 no `#0A0A0C` | `text-muted` escuro | 4,83 | 4,5 |
| T6 | `dark:text-white/40` (`/blog`) | escuro | branco 40 % | 3,53 | `text-muted` escuro | 4,83 | 4,5 |
| T7 | dourado `text-gold-400` como texto sobre fundo claro | claro | `#C8A97A` | 1,93 (pastilha `bg-gold-400/20` no branco); 2,10 no `#F5F8FF` | **`text-gold-700 dark:text-gold-400`**, `gold-700` = `#6B5318` (alias novo do `sand-700` existente, `globals.css:43`) | 6,33 (pastilha); 6,87 no `#F5F8FF` | 4,5 |
| T7b | `gold-600` (`#8E7020`) como alternativa | claro | — | **4,40** no `#F5F8FF`, 4,13 no `#EBF1FC` (reprova) | descartado | — | 4,5 |
| T8 | `.text-gradient-brand` (7 títulos sem variante escura) | escuro | paradas `#3E71B8` / `#1A3A6B` / `#091530` | 3,36 / **1,47** / **1,00** (`#0A1628`) | `.dark .text-gradient-brand` = paradas da `.text-gradient-gold` existente `#D8C8A4` / `#C8A97A` / `#B8922A` | 9,54 / 7,06 / **5,39** (pior: `#0F2244`) | 3 |
| T9 | `.text-gradient-brand` | claro | paradas acima | 4,35 / 9,95 / 15,94 (pior: `#EBF1FC`) — **passa** | mantido | igual | 3 |
| T10 | badges de estágio e subestágio de `IRISStagingModel` (`*-800`/`*-700` sobre `*-100`; escuro `*-200` sobre `*-500/20`) | ambos | — | mínimo 4,52 (`amber-700` sobre `amber-100`) — **passam** | mantidos; **remover a opacidade** dos cartões passados e futuros (T11) | — | 4,5 |
| T11 | texto nos cartões de estágio com `opacity-50/60` (`IRISStagingModel.tsx:341,343`) **achado da renderização** | ambos | texto `slate-400/500/600` (escuro `science-*`) × opacidade | claro **1,52** a 3,39; escuro 2,48 a 4,39 | sem `opacity` no texto; estado por rótulo "Estágio atual" e `aria-current` (seção 3.3) | ≥ 4,83 com `text-muted` | 4,5 |
| T12 | pastilhas dourada/esmeralda/céu/âmbar de `/ferramentas` (`app/ferramentas/page.tsx:124,155`, pastilhas `access`) | claro | `gold-400` / `emerald-400` / `sky-400` / `amber-600` sobre `*-400/10` | 1,96 / 1,69 / 2,33 / 2,86 | `gold-700` / `emerald-800` / `sky-700` / `amber-800` (claro); no escuro só a pastilha céu muda: `dark:text-sky-300` (hoje 4,28 sobre `#203A5C`); as demais passam | 6,43 / 6,64 / 6,78 / 6,33; escuro 6,11 | 4,5 |
| T13 | pastilha `text-gold-400` sobre `bg-gold-400/20` nos cartões coloridos de `FerramentasShowcase.tsx:124` (home) | ambos | `#C8A97A` | 3,45 a 4,28 (fundo = pior parada do gradiente do cartão) | `text-sand-300` (`#D8C8A4`, existente) | ≥ 4,66 | 4,5 |
| T14 | `text-white/40` e `/50` nos cartões de `FerramentasShowcase` ("Acessar", descrição) | ambos | branco 40–50 % | 3,07 a 4,48 | `text-white/75` | ≥ 5,19 | 4,5 |
| T15 | rodapé do Footer `rgba(200,230,215,.28)` (`Footer.tsx:191`) — **todas** as páginas públicas | ambos | `#3E505F` | **2,17** (`#091530`) | mesma cor dos links do Footer `rgba(220,235,255,.72)` (`Footer.tsx:90,153,176`) | 7,40 (`#0F2244`); 8,14 (`#091530`) | 4,5 |
| T16 | cabeçalho das tabelas evolutivas `text-white/40` e `/60` sobre `brand-500→600` (`LabEvolutionTable.tsx:134,137,153,161`; `FreeEvolutionTable.tsx:192,199`; o ícone do botão de excluir exame em `FreeEvolutionTable.tsx:204`, `text-white/40`, também sobe para `/80` por 1.4.11) | ambos | branco 40 % / 60 % | 2,70 / 4,16 (`brand-500`) | `text-white/80` | 6,03 | 4,5 |
| T17 | chips de parâmetro selecionados de `FreeChartsView.tsx:118-127` (texto branco sobre a cor da série) | claro / escuro | branco | 3,56 (`#ea580c`) / **1,48** (`#5eead4`) | chip com fundo do cartão, texto `--text-heading`, borda + amostra na cor da série, estado por `aria-pressed` + ícone | 16,43 / 14,13 | 4,5 |
| T18 | rótulos "Mín"/"Máx" das linhas de referência (`FreeChartsView.tsx:164,170`) | claro / escuro | `#f59e0b` / `#ef4444` | 2,15 / 4,19 | claro `amber-700`/`red-700`; escuro `amber-300`/`red-300` | 5,03 / 6,42; 10,89 / 8,21 | 4,5 |
| T19 | botão e link `teal-600` de `controle-de-peso` (`ControlePesoTool.tsx:298`, botão "Registrar primeiro peso", link "WSAVA" da página) | claro | branco sobre `#009689`; `#009689` sobre `#F5F8FF` | 3,67; 3,45 | `teal-700` | 5,36; 5,04 | 4,5 |
| T20 | pastilha "Ferramenta Clínica" `text-red-600` sobre `bg-red-50` (`injuria-renal-aguda`) | ambos (fundo claro fixo) | `#E7000B` | 4,36 | `text-red-700` | 5,87 | 4,5 |
| T21 | mensagem de erro de campo `text-red-600` / `dark:text-red-400` | claro / escuro | — | **4,49** no `#F5F8FF`; 5,46 no `#0F2244` | `text-red-700` / `dark:text-red-300` (no `Field`) | 6,04 / 8,21 | 4,5 |
| T22 | valor acima da referência `text-red-600` sobre `bg-red-50/70` (`LabEvolutionTable.tsx:316-325`) | claro | `#E7000B` | 4,48 | `text-red-700` (`blue-600` abaixo da referência já passa, 4,96: mantém) | 6,03 | 4,5 |
| T23 | borda do campo `border-slate-200` / `dark:border-white/10` (1.4.11) | ambos | — | 1,16 / 1,31 | no `Field`: `border-slate-500` / `dark:border-white/40` (recomendado; o axe não mede) | 4,48 / 3,64 | 3 |
| T24 | anel de foco: `brand-500` (claro), `gold-400` (escuro, e em Header/Footer navy nos dois temas) | ambos | — | — | — | 7,92 (`#F5F8FF`) / 7,06 (`#0F2244`) | 3 |
| T26 | texto do mock escuro da home (`ProductDemo.tsx`, `text-white/30`, `/40`, `/45`) | ambos (mock sempre escuro) | branco 30–45 % | 2,63 a 3,82 | `text-white/70` | ≥ 6,41 | 4,5 |
| T25 | toasts (fundo quase preto; mensagem branco 55 %, ícone fechar 40 %) | — | — | 6,16 / 3,81 — **passam** | sem mudança de cor | — | 4,5 / 3 |

### 1.4 Regras de implementação dos tokens (para o @dev, Onda 1)

1. **`--text-muted`** (`globals.css:91`): `#7A9BC8 → #4A6A9C`. O escuro (`:644`) fica `#6F98D1`. Expor como utilitário num só nome que troca com o tema: `@theme inline { --color-muted: var(--text-muted); }` (gera `text-muted`; conferir na doc do Tailwind 4.3 instalada; alternativa equivalente: `@utility text-muted { color: var(--text-muted); }`). O token deixa de ser morto (AC3).
2. **Migração do texto secundário** (sem tocar a paleta): nos arquivos do limite (1.6), trocar o **par** inteiro por `text-muted`: `text-slate-400 dark:text-science-400`, `text-slate-400 dark:text-science-300`, `text-slate-400 dark:text-science-500`, `text-slate-400 dark:text-white/40`, `text-slate-400` sem `dark:`, `text-slate-500 …` quando sobre `--bg-main`/`--bg-alt`, `dark:text-science-500`. Ícones decorativos com `text-slate-400` (`aria-hidden`) **não** precisam mudar (não são texto nem informação; 1.4.11 só vale para ícone que transmite estado).
3. **Dourado no claro:** `--color-gold-700: #6B5318;` no `@theme` (alias do `--color-sand-700`, `globals.css:43`; nenhuma cor nova). Usos de `text-gold-400` sem `dark:` **sobre fundo claro** viram `text-gold-700 dark:text-gold-400`. Os que ficam sobre navy (Header, Footer, `LabShell`, `ClinicSwitcher`, `TestimonialsCarousel`, `ProductDemo` sobre o mock escuro) **passam** e não mudam (Apêndice B, tabela do dourado).
4. **Gradiente:** acrescentar depois da regra de `globals.css:153-159`:
   ```css
   .dark .text-gradient-brand,
   .dark .text-gradient-clinical {
     background: linear-gradient(135deg, #D8C8A4 0%, #C8A97A 50%, #B8922A 100%);
     -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;
   }
   ```
   Um arquivo, cobre os 9 usos (inclusive os 2 que já têm `dark:text-gradient-gold`, que ficam redundantes e inofensivos) e repete o padrão visual já adotado em `blog/page.tsx:47` e `ferramentas/page.tsx:128`. O título "Laboratorial" (`planilha-laboratorial/page.tsx:58`) é medido nominalmente: no escuro hoje 1,09:1 na parada final (Apêndice B: `/ferramentas/planilha-laboratorial`, `#091530` sobre `#0C1E3D`); depois ≥ 5,39:1.
5. **`--tw-prose-quotes`** do blog (`globals.css:565`, `#7A9BC8`, citação "Atenção: …" do post de IRIS medida a 2,69:1): `var(--text-muted)`.
6. **Foco visível global** (não existe hoje, Contexto da story): em `@layer base`, `:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }` com `--focus-ring: #1E4D8C` no `:root` e `#C8A97A` no `.dark`; Header e Footer (navy nos dois temas) definem `--focus-ring: #C8A97A` no próprio contêiner. Componentes com `focus:outline-none focus:ring-2` continuam com o anel deles (o utilitário vence a camada base).
7. **Estágio nunca só por cor** (AC6): os badges de `IRISStagingModel` já têm o texto "Estágio N" (`:367-369`) e o número (`:239`); o estado atual ganha texto (seção 3.3).
8. `.badge-clinical` (0 usos) não é tocado (Sprint 6).

### 1.5 Onde está o `text-gold-400` sem `dark:` (medido renderizando)

Resultado da sonda (Apêndice B, última tabela): **claro sobre fundo claro, reprova**: só `app/ferramentas/page.tsx` (4 usos: pastilha `:124`, pastilha `:155`, "Acessar ferramenta" `:191`, link "IRIS 2026" `:228`; 1,96–2,10:1). **Sobre navy, passa** (5,13 a 8,08:1): Header `:97,101` e Footer `:78,82` (logotipo, `aria-hidden`), `TestimonialsCarousel.tsx:40`, `ProductDemo.tsx` (mock escuro). **Sobre os cartões coloridos da home, reprova nos dois temas**: `FerramentasShowcase.tsx:124` (3,45–4,28:1; T13). `LabShell.tsx` e `ClinicSwitcher.tsx` são navy por leitura (`LabShell` não renderizável sem sessão: **não verificado renderizado**).

### 1.6 Limite de D1 — **escalonamento ao @po (bloqueia o item de tokens da Onda 1, não a Onda 0)**

A regra de D1 manda parar e chamar o @po se o limite passar de ~25 arquivos de código. Medido:

- **Linha de base:** `text-slate-400` sem `dark:` = **169 ocorrências em 47 arquivos** (comando na seção 6). Destes 47, só 3 são contidas (D3) e 1 sai com o IRIS (`TFGCalculator`); **43 são renderizados pelas páginas do AC26 ou do AC27**.
- **Arquivos com texto reprovado medido** (sonda + leitura), além de `globals.css`:
  - **já tocados por outros ACs** (custo marginal baixo, ~22): `IRISStagingModel`, `estadiamento-iris/page`, `ControlePesoTool`, `IRACalculator`, `VetOnlyGate`, `injuria-renal-aguda/page`, `FreeChartsView`, `FreeDashboard`, `FreeExamForm`, `LabEvolutionTable`, `ManualExamForm`, `PacienteForm`, `TutorForm`, `ProfileForm`, `ReviewFields`, `TutorPetActions`, `Footer`, `Header` (só foco), `app/page.tsx`, `not-found`, `ferramentas/page`, `FerramentasShowcase`;
  - **só por cor** (~22): `controle-de-peso/page`, `planilha-laboratorial/page`, `FreePatientList`, `FreePatientForm`, `FreeEvolutionTable` (cabeçalho, T16), `ProductDemo`, `blog/page`, `blog/[slug]/page`, `legal/privacidade/page`, `auth/login/page`, `LoginForm`, `auth/cadastro/page`, `CadastroForm`, `auth/recuperar-senha/page`, `RecoverForm`, `CaptchaWidget`, `dieta-renal/page` (página contida; só o texto do rodapé, componente intocado), `lab/pacientes/page`, `lab/pacientes/novo/page`, `lab/tutores/novo/page`, `lab/pacientes/[petId]/page`, `lab/pacientes/[petId]/laudos/page`.
- **Total ≈ 44 arquivos > 25.** O AC26 exige 0 violação do axe (inclusive `color-contrast`) em `/`, `/blog`, post, `/legal/privacidade` e `/auth/*`, e o AC3/AC4 exigem ≥ 4,5:1 nessas páginas: com o limite de 25, os ACs ficam contraditórios.
- **Opções para o @po:** (a) **recomendada:** ampliar o limite para esta **lista fechada** (mudança só de classe de cor, mecânica, revisável por diff; a proibição de sobrescrever a paleta continua); o restante de `text-slate-400` (fora das páginas do AC26/AC27) segue como débito; (b) manter 25: corrigir só a primeira lista + `globals.css` + `Footer`, e o @po ajusta AC3/AC4/AC26 para aceitar exceções `color-contrast` versionadas por página (home, blog, legal, auth, páginas do lab sem formulário) com motivo "débito D1, Sprint 6".

### 1.7 `.text-gradient-sky` (adendo, 2026-12-02)

Escopo pelo @po (Change Log 0.9, AC5). Uso único: `app/page.tsx:240`, a palavra "especializada" do `<h1>` do hero (`font-display text-5xl sm:text-6xl lg:text-[4.5rem] font-bold`, ou seja 48/60/72 px, peso 700). **Alvo: 3:1** (texto grande: ≥ 24 px, ou ≥ 18,66 px em negrito; 48 px bold passa com folga já no celular).

**Fundo:** não é cor sólida. A seção tem `background` inline (`app/page.tsx:189`, `linear-gradient(160deg, #F5F8FF 0%, #EBF1FC 45%, #E2ECFA 100%)`) e é **igual nos dois temas** (estilo inline, sem variante `.dark`; a sonda mediu o mesmo par no claro e no escuro, Apêndice B). Por cima: `.aurora-light::before` (`rgba(30,77,140,0.06)` no centro, animada, pode passar sob o título) e o `.medical-grid` (pontos de 1 px, `rgba(30,77,140,0.055)`, a cada 28 px). **Pior ponto adotado:** aurora no pico sobre a parada mais escura da seção = `#D6E2F3`. O ponto de 1 px da grade fica fora do alvo (decoração de 1 px, não é o fundo adjacente ao traço), mas está na saída como informação.

**Medição** (lib `src/lib/a11y-contrast.ts`, mesmas `parseColor`/`compositeOver`/`contrastRatio` do teste do AC2; script descartável fora do repositório, sem renderização):

```
$ cd web && node --experimental-strip-types <scratchpad>/sky.mts
ANTES
#38A4F5 #F5F8FF (0%): 2.53 | #EBF1FC (45%): 2.38 | #E2ECFA (100%): 2.26 | aurora #D6E2F3: 2.06
#0E87E0 #F5F8FF (0%): 3.55 | #EBF1FC (45%): 3.33 | #E2ECFA (100%): 3.17 | aurora #D6E2F3: 2.88
#0068BF #F5F8FF (0%): 5.29 | #EBF1FC (45%): 4.96 | #E2ECFA (100%): 4.72 | aurora #D6E2F3: 4.30

#38A4F5 HSL h=205.7 s=90.4% l=59.0%
  primeiro >=3,05 no pior fundo: #0B82DC (l=45.3%) pior=3.06

#0E87E0 HSL h=205.4 s=88.2% l=46.7%
  primeiro >=3,05 no pior fundo: #0D82D8 (l=44.9%) pior=3.08

DEPOIS (proposta)
#0B82DC #F5F8FF (0%): 3.77 | #EBF1FC (45%): 3.53 | #E2ECFA (100%): 3.36 | aurora #D6E2F3: 3.06
#0D82D8 #F5F8FF (0%): 3.80 | #EBF1FC (45%): 3.56 | #E2ECFA (100%): 3.39 | aurora #D6E2F3: 3.08
#0068BF #F5F8FF (0%): 5.29 | #EBF1FC (45%): 4.96 | #E2ECFA (100%): 4.72 | aurora #D6E2F3: 4.30

aurora+ponto (1px, informativo): #0B82DC 2.83 | #0D82D8 2.85 | #0068BF 3.97
```

Método da menor mudança: mesma matiz e saturação HSL de cada parada, escurecendo só a luminosidade até o primeiro valor ≥ 3,05:1 (folga de arredondamento) no pior fundo; a parada que já passa não muda.

| Parada | Tema | Antes | Razão (`#E2ECFA` / pior `#D6E2F3`) | Depois | Razão (`#E2ECFA` / pior `#D6E2F3`) | Alvo |
|---|---|---|---|---|---|---|
| 0% | claro e escuro (mesmo fundo) | `#38A4F5` | 2,26 / 2,06 — reprova | `#0B82DC` | 3,36 / 3,06 — passa | 3:1 |
| 50% | claro e escuro | `#0E87E0` | 3,17 / 2,88 — reprova no pior | `#0D82D8` | 3,39 / 3,08 — passa | 3:1 |
| 100% | claro e escuro | `#0068BF` | 4,72 / 4,30 — passa | `#0068BF` (sem mudança) | 4,72 / 4,30 | 3:1 |

**Valor a aplicar** (`globals.css`, regra `.text-gradient-sky`; sem variante por tema, porque o fundo não muda com o tema):

```css
background: linear-gradient(135deg, #0B82DC 0%, #0D82D8 50%, #0068BF 100%);
```

Para o teste do AC2: as três paradas contra `#E2ECFA` composto com `rgba(30, 77, 140, 0.06)` (= `#D6E2F3`), ≥ 3:1, nos dois temas (mesmo par).

**Para o dono:** a palavra "especializada" fica um azul médio mais firme do começo ao meio (some o azul-céu claro do início) e termina no mesmo azul de hoje; a cor e a família continuam, o degradê fica mais curto e menos brilhante.

**Limite da medição:** cálculo por leitura do CSS, sem renderizar (o `.next` está em uso por outro agente; nada de `next build`/`next start`). A posição real da aurora sob o título não foi capturada; por isso a medição usa o pico dela como pior caso. Confirmação renderizada: rodar a sonda (`scripts/a11y-contrast-probe.mjs`) depois que o @dev aplicar.

---

## 2. Componente `Field`, foco e erro (AC1b, AC1c; D2; AC7 a AC10)

### 2.1 Decisão de API (D2): render-prop

| Opção | Por que não / por que sim |
|---|---|
| `cloneElement` | Frágil com controle aninhado (o input do IRIS fica dentro de `<div className="relative">` com a unidade ao lado, `IRISStagingModel.tsx:212-224`); esconde props; tipagem fraca |
| Contexto + `useId` + hook no controle | Obriga cada controle a chamar um hook ou usar um wrapper (`FieldControl`), mais API |
| **render-prop (escolhida)** | Explícita e tipada; funciona com `input`, `select`, `textarea` e controles aninhados; o consumidor espalha as props onde quiser; nenhuma mágica |

### 2.2 Contrato

```tsx
// src/components/ui/Field.tsx  ('use client'; sem headers()/cookies(); sem script inline)
export interface FieldControlProps {
  id: string
  'aria-invalid'?: true
  'aria-describedby'?: string     // ids existentes, na ordem: erro, depois dica
  'aria-required'?: true          // só quando required; NÃO injeta o atributo nativo `required`
}
export interface FieldProps {
  label: React.ReactNode
  hint?: React.ReactNode
  error?: string | null           // texto da mensagem, IGUAL ao de hoje (AC8)
  required?: boolean              // muda o rótulo (texto) e aria-required
  optional?: boolean              // alternativa: rótulo "(opcional)" quando a maioria é obrigatória
  id?: string                     // id estável do controle (preserva ids usados em testes: 'creatinina', 'nomePaciente'...)
  className?: string
  children: (control: FieldControlProps) => React.ReactElement
}
```

Comportamento:

1. `id = props.id ?? useId()`; `hintId = ${id}-dica`; `errorId = ${id}-erro`.
2. `<label htmlFor={id}>` sempre (nada de rótulo por aninhamento; `ReviewFields.tsx:64,102,122,165,175,185` migram para `htmlFor`).
3. Obrigatório **em texto**: `required` → `Rótulo <span>(obrigatório)</span>` (**novo**, microtexto). O asterisco colorido sai (hoje `text-brand-500` "*", medido 1,87:1 no escuro, Apêndice B). Onde o formulário já marca o opcional (`IRISStagingModel.tsx:210`, "(opcional)"), usar `optional` e manter esse padrão; não misturar os dois no mesmo formulário.
4. `required` **não** injeta o atributo nativo: quem já tinha `required` no controle continua com ele (formulários com `form.reportValidity()`, como `PacienteForm.tsx:70`, mantêm o comportamento nativo). Isso garante que nenhuma regra de validação muda (AC8).
5. Dica: `<p id={hintId} className="text-muted text-xs">` sempre que houver `hint`.
6. Erro: quando `error` não vazio, `<p id={errorId} className="text-xs text-red-700 dark:text-red-300">` com ícone `aria-hidden`; o controle recebe `aria-invalid` e `aria-describedby="${errorId} ${hintId}"` (só ids que existem). **Sem `role="alert"` por campo** (evita anúncios em cascata); o anúncio vem do foco (2.3).
7. Estilos do controle (o `Field` exporta classes para o consumidor usar, não força): borda `border-slate-500 dark:border-white/40` (T23); erro `border-red-600 dark:border-red-400` (4,49–6,28:1, 1.4.11); foco `focus-visible:ring-2 ring-brand-500 dark:ring-gold-400` (T24). Texto do controle e placeholder: placeholder não substitui rótulo; `placeholder:text-muted`.
8. Restrição D3: nenhuma das três calculadoras contidas importa `Field` (guardrail do AC10 com lista de exceção fechada: `DietaRenalCalculator.tsx:34`, `FluidoterapiaCalculator.tsx:32`, `ReposicaoEletroliticaCalculator.tsx:31`). O stub de `react` do harness não muda.

### 2.3 Padrão de erro e foco (AC9)

- **Ao enviar com erro:** os campos inválidos recebem `error`; depois da renderização, o foco vai ao **primeiro** `[aria-invalid="true"]` do formulário na ordem do DOM (hook `useFocusFirstInvalid(formRef, submitAttempt)` com `useEffect` disparado por um contador de tentativas; não usar `setTimeout` fixo).
- **Um erro:** o foco no campo basta (leitor anuncia rótulo, "inválido" e a mensagem via `aria-describedby`).
- **Mais de um erro:** além do foco, um **resumo** `<div role="alert" id="{form}-resumo">` acima dos botões, sempre montado (vazio quando não há erro), com o texto "Corrija {n} campos:" (**novo**) e a lista das mensagens existentes, cada uma como link `<a href="#{id}">` para o campo.
- **Erro geral do formulário** (ex.: `ManualExamForm.tsx:250-255`, `role="alert"` geral): mantido como está, dentro do mesmo bloco do resumo.
- **Formulários que hoje validam só por toast** (`PacienteForm.tsx:61-66`, `TutorForm` com o mesmo padrão): o texto do toast é mantido e **repetido** no resumo do formulário (mesma frase, sem redação nova); os campos vazios obrigatórios recebem `aria-invalid` e `aria-describedby` apontando para o resumo (único elemento que contém a mensagem; AC8).

### 2.4 Exemplo de migração — formulário simples (`ControlePesoTool`, "Nome do paciente")

Antes (`ControlePesoTool.tsx:323-346`, padrão local com id de erro e asterisco):

```tsx
<InputField id="nomePaciente" label="Nome do paciente" hint="Usado com a espécie para separar o histórico de cada paciente" required>
  <input id="nomePaciente" … aria-invalid={Boolean(erros.nomePaciente)}
         aria-describedby={erros.nomePaciente ? 'nomePaciente-erro' : undefined} … />
  {erros.nomePaciente && <p id="nomePaciente-erro" className="mt-1 text-xs text-red-600 dark:text-red-400">{erros.nomePaciente}</p>}
</InputField>
```

Depois:

```tsx
<Field id="nomePaciente" label="Nome do paciente" required
       hint="Usado com a espécie para separar o histórico de cada paciente"
       error={erros.nomePaciente}>
  {(control) => (
    <input {...control} value={form.nomePaciente}
           onChange={(e) => setForm({ ...form, nomePaciente: e.target.value })}
           placeholder="Ex: Thor, Mia…" maxLength={120} required className={fieldInputClass} />
  )}
</Field>
```

O id `nomePaciente-erro` passa a ser gerado pelo `Field` (`${id}-erro`), compatível com o atual; a dica passa a entrar em `aria-describedby` (hoje não entra).

### 2.5 Exemplo de migração — formulário complexo (`PacienteForm`, validação por toast + validação nativa)

Antes (`PacienteForm.tsx:56-67,146-157`): rótulo com `*` em `text-red-500`; validação de obrigatórios por `toast({ type: 'warning', title: 'Campos obrigatórios', message: 'Preencha o nome do animal, espécie e selecione um tutor.' })`; depois `form.reportValidity()`.

Depois:

```tsx
const [faltando, setFaltando] = useState<Set<'nome'|'especie'|'tutor_id'>>(new Set())
const [tentativa, setTentativa] = useState(0)
useFocusFirstInvalid(formRef, tentativa)
// em handleSubmit, no mesmo ponto do toast de hoje:
if (!nome || !tutor_id || !especie) {
  setFaltando(new Set([!nome && 'nome', !especie && 'especie', !tutor_id && 'tutor_id'].filter(Boolean)))
  setTentativa((n) => n + 1)
  toast({ type: 'warning', title: 'Campos obrigatórios', message: 'Preencha o nome do animal, espécie e selecione um tutor.' }) // inalterado
  return
}
…
<FormErrorSummary id="paciente-resumo" messages={faltando.size ? ['Preencha o nome do animal, espécie e selecione um tutor.'] : []} />
<Field id="nome" label="Nome do animal" required>
  {(control) => <input {...control} name="nome" type="text" required maxLength={120}
                       aria-invalid={faltando.has('nome') || undefined}
                       aria-describedby={faltando.has('nome') ? 'paciente-resumo' : control['aria-describedby']} … />}
</Field>
```

A regra (quais campos são obrigatórios), a ordem (`reportValidity` depois) e as mensagens são as mesmas; muda só a associação e o foco.

---

## 3. Estadiamento IRIS: tela única e aviso (AC1d; D4, D5; AC12 a AC14, AC21)

### 3.1 Componente e URL

- **Base:** `IRISStagingModel` (`src/components/ferramentas/IRISStagingModel.tsx`). Motivos: já é a tela da URL canônica, sem gate, com o modo Tutor/Veterinário, subestadiamento e a progressão dos 4 estágios; seus textos já estão públicos sem conta (a decisão #3 não amplia a exposição deles). `TFGCalculator` é removido.
- **URL canônica:** `/ferramentas/estadiamento-iris` (as duas páginas já declaram esse canonical, `calculadora-tfg/page.tsx:17`, `estadiamento-iris/page.tsx:12`). `/ferramentas/calculadora-tfg` → **redirecionamento permanente (308)** para a canônica; mecanismo é D11 do @dev (`redirects()` ou `permanentRedirect`), sem tornar nenhuma página pública dinâmica. Sitemap só com a canônica (`sitemap.ts:10` sai).
- **Metadados e título:** os da página canônica (`estadiamento-iris/page.tsx:8-13`); H1 "Estadiamento IRIS da DRC".
- **Cálculo:** a composição de hoje do `IRISStagingModel` (`:130-151`, com as funções puras de `lib/tfg-calculator.ts`, que fica com `git diff` vazio). Sem atraso artificial.

### 3.2 Padrão de interação (D4)

- **Cálculo por botão, não ao vivo.** O formulário ganha `<form noValidate onSubmit>` e o botão "Classificar faixa de estadiamento IRIS" (texto existente, `TFGCalculator.tsx:406`). Motivos: (1) um anúncio por ação, previsível (AC14e), sem anúncio a cada tecla; (2) validação com foco no primeiro erro exige um evento de envio (AC9, AC28c); (3) evita mostrar estágios intermediários enquanto se digita (digitar "3" antes de "3,2" mostra outro estágio); (4) o E2E atual já clica num botão.
- **Resultado desatualizado:** ao mudar qualquer valor ou a espécie depois de um resultado, o resultado some e a área volta ao estado vazio (texto existente `IRISStagingModel.tsx:302-303`); a região viva **não** anuncia a remoção. Trocar a linguagem (Tutor/Veterinário) **não** invalida: só troca os textos exibidos, sem anúncio.
- **Validação:** só a creatinina é obrigatória (como hoje, `:132` e `:202`). Mensagem existente: "Creatinina inválida (0–30 mg/dL)" (`TFGCalculator.tsx:247`). **Atenção, decisão do dono:** hoje a tela canônica aceita qualquer creatinina > 0, e a tela do TFG recusa > 30 mg/dL (`TFGCalculator.tsx:246`). Unificar obriga a escolher um dos dois comportamentos (seção 9, item 3). Os campos opcionais seguem sem validação (como nas duas telas).
- **Seletores de Espécie e Linguagem:** botões alternáveis com `aria-pressed` e `type="button"`, dentro de `<div role="group" aria-labelledby>` apontando para o rótulo visível ("Espécie", `:162`; "Linguagem", `:182`). Emoji em `<span aria-hidden="true">`; nome acessível = "Cão", "Gato", "Tutor", "Veterinário". **Por que não `radiogroup`:** são dois controles de duas opções, o padrão de botão alternável já é pedido pelo AC28a, Enter/Espaço funcionam nativamente em `<button>`; `radiogroup` ARIA exigiria `tabindex` itinerante e setas implementadas à mão (mais código e mais risco). Estado visual não só por cor: o botão ativo ganha ícone de marca (`Check`, `aria-hidden`) além do fundo.
- **Campos:** os 4 via `Field` (`id` estáveis: `creatinina`, `sdma`, `upc`, `pressao`, os mesmos do `TFGCalculator`, para reaproveitar seletores de teste); unidade dentro do rótulo ou na dica, não só no sufixo visual (o sufixo `:222-224` fica `aria-hidden`).

### 3.3 Região viva, nomes e estado do estágio

- `<div role="status" aria-live="polite" aria-atomic="true" className="sr-only" id="iris-anuncio">` **montada desde a primeira renderização**, fora do bloco condicional do resultado (hoje não existe nenhuma, e no TFG ela só monta junto do resultado, `TFGCalculator.tsx:413-414`).
- **Quando:** só no envio bem-sucedido (texto trocado no mesmo nó; para reanunciar um resultado idêntico, limpar e reescrever no próximo quadro).
- **O que (montado só com rótulos existentes):** `"{label} — {sub}, via {basis}. Proteinúria: {PROT.label}. PA: {BP.label}. {frase 2 do aviso}"`, omitindo o que não foi informado. Exemplo para o caso do E2E (gato, creatinina 2,4, SDMA 25, UPC 0,7, PA 165): "Estágio 2 — Azotemia Leve, via creatinina. Proteinúria: Proteinúrico. PA: Hipertenso. O resultado precisa ser confirmado pelo médico-veterinário." Os rótulos vêm de `IRISStagingModel.tsx:63-64,112,118` e a frase final de `estadiamento-iris/page.tsx:47`. (O E2E não deve depender do texto exato do aviso, que aguarda o dono.)
- **Foco depois do envio:** fica no botão (a região viva anuncia). Com erro: vai ao campo inválido (2.3).
- **Estado do estágio** (AC14d): o cartão do estágio atual recebe `aria-current="true"` e um rótulo visível "Estágio atual" (**novo**, microtexto). Cartões passados e futuros **perdem a `opacity`** (`:341,343`), que derrubava o texto para 1,52–3,39:1 (T11); a distinção visual fica por borda e fundo. O ícone de status (`:348-365`) fica `aria-hidden`.
- O resultado continua com `<h2>` (`:247`); o bloco do aviso fica **dentro** do mesmo contêiner do resultado (AC13).

### 3.4 Remoções ligadas ao gate (AC12, AC23)

`LeadGateOverlay`, `isUnlocked`, leitura de `localStorage` (`vetdorim_leads_unlocked`) e `createClient().auth.getSession()` somem com o `TFGCalculator`. O evento `iris_staging_used` passa a ser enviado pela tela única no envio bem-sucedido com `species` e `stage` (sem `requires_auth`). `requiresAuth` fica na lib, sem consumidor.

### 3.5 Aviso do resultado (proposta; **aguarda aprovação do dono**, D5)

Exibido em todos os estágios (1 a 4), dentro do bloco do resultado, logo abaixo do título do estágio; ícone `Info` `aria-hidden`; texto em `text-body` (não `text-muted`), `text-sm`; fundo do próprio cartão; contraste ≥ 4,5:1 nos dois temas.

| # | Frase proposta | Origem |
|---|---|---|
| Título | **"Aviso"** | **novo** — rótulo de interface, sem conteúdo clínico |
| 1 | "Ferramenta educativa baseada nas faixas IRIS 2026." | `src/app/ferramentas/calculadora-tfg/page.tsx:63` (sem o emoji) |
| 2 | "O resultado precisa ser confirmado pelo médico-veterinário." | `src/app/ferramentas/estadiamento-iris/page.tsx:47` |
| 3 | "O estadiamento só se aplica após diagnóstico de DRC em paciente estável e hidratado, com resultados confirmados." | `src/app/ferramentas/calculadora-tfg/page.tsx:63-64` |
| 4 | "Este resultado isolado não estabelece diagnóstico." | `src/lib/tfg-calculator.ts:123` (segunda oração; só a maiúscula inicial e o ponto final foram ajustados) |
| 5 | "Não substitui avaliação clínica presencial nem o julgamento do médico-veterinário." | `src/app/ferramentas/calculadora-tfg/page.tsx:64-65` |

Os rodapés atuais das duas páginas (`calculadora-tfg/page.tsx:62-66`, `estadiamento-iris/page.tsx:53-56`) deixam de ser necessários na página única; se o dono quiser manter um rodapé, fica o de `estadiamento-iris/page.tsx:54-55` (já publicado na URL canônica), com `text-muted`.

### 3.6 Textos por estágio: divergência entre os dois componentes (decisão do dono)

Por leitura, os textos **não são equivalentes** (nomes diferentes para o mesmo estágio; descrições com conteúdo diferente; recomendações diferentes). Não escolho qual é clinicamente correto. Proposta padrão (sujeita ao dono): **manter os textos do `IRISStagingModel`**, porque são os que já estão públicos sem conta na URL canônica; os do `TFGCalculator`/lib deixam de aparecer na interface (continuam na lib, intactos).

| Estágio | `IRISStagingModel` (tela canônica hoje) — nome; texto Veterinário; texto Tutor | `lib/tfg-calculator.ts` (tela do TFG hoje) — nome; descrição |
|---|---|---|
| 1 | "Estágio 1" + "Não Azotêmico" (`:46-47`); "Faixa não azotêmica; exige outro indício de doença renal e confirmação em paciente estável." (`:51`); "A função renal ainda está relativamente preservada. Alterações precoces podem ser detectadas pelos exames antes de qualquer sintoma aparecer." (`:50`) | "Estágio 1 — DRC Precoce" (`:57`); "Função renal adequada. Marcadores de dano renal podem estar presentes (proteinúria, imagiologia)." (`:58`) |
| 2 | "Azotemia Leve" (`:64`); "Faixa de azotemia leve. O estadiamento só se aplica após confirmação de DRC em paciente estável." (`:68`); "A função renal está reduzida, mas muitos pets ainda parecem saudáveis. Pode haver aumento na ingestão de água e na produção de urina." (`:67`) | "Estágio 2 — DRC Leve" (`:63`); "Azotemia leve. Sinais clínicos geralmente ausentes ou discretos (PU/PD)." (`:64`) |
| 3 | "Azotemia Moderada" (`:81`); "Faixa de azotemia moderada. Correlacionar com sinais clínicos, tendência e complicações." (`:85`); tutor `:84` | "Estágio 3 — DRC Moderada" (`:69`); "Azotemia moderada com sinais clínicos presentes. Risco de complicações sistêmicas." (`:70`) |
| 4 | "Azotemia Grave" (`:98`); "Faixa de azotemia grave. Requer avaliação imediata do estado clínico e das complicações." (`:102`); tutor `:101` | "Estágio 4 — DRC Grave (Uremia)" (`:75`); "Azotemia grave com risco iminente de crise urêmica. Hospitalização pode ser necessária." (`:76`) |
| Recomendações | por estágio e por modo (`tutorRecs`/`vetRecs`, `:52-53,69-70,86-87,103-104`) e "Sinais clínicos" (`:54,71,88,105`) | iguais para todos os estágios, condicionais a UPC e PA (`getRecommendations`, `:118-134`) + "Defina o intervalo de monitoramento com o veterinário responsável." (`:60`) |
| Subestágios | "Não Proteinúrico", "Limítrofe", "Proteinúrico" (`:110-112`); "Normotenso", "Pré-hipertenso", "Hipertenso", "Hiper. Grave" (`:116-119`) | `TFGCalculator.tsx:107-120`: "Não proteinúrico", "Borderline", "Proteinúrico"; "Normotenso", "Pré-hipertensivo", "Hipertensivo", "Gravemente hipertensivo" |

Faixas numéricas: iguais por leitura (Contexto da story); não validei clinicamente. Diferença de entrada (não de lib): na tela canônica UPC = 0 conta como "Não Proteinúrico" (`:148`); no TFG, 0 vira "não avaliado" (`TFGCalculator.tsx:260`, `|| undefined`). Mantida a da tela canônica.

---

## 4. Funil e navegação (AC1h; D10 decidida; AC22, AC24)

Regra aplicada (D10, @po): ação primária para o anônimo diante de recurso profissional = **"Entrar"** (`/auth/login`, `<a href>`), acompanhada da frase existente **"O auto cadastro profissional permanece indisponível até a implantação do processo seguro de aprovação."** (`VetOnlyGate.tsx:137`); nenhum gate profissional leva a `/auth/cadastro`; nada de prazo, lista de espera ou aprovação. Navegação de página pública (classe B) para `/lab`, `/portal`, `/dashboard`, `/admin`, `/auth/**` (classe A): **`<a href>`** (documento novo; SEC-003). Entre páginas da mesma classe, `Link` continua.

| Onde | Texto hoje | Texto proposto | Destino | Navegação |
|---|---|---|---|---|
| `lab-free/LeadGate.tsx:19-20` (padrões do componente) | "Criar Conta Gratuita" → `/auth/cadastro` | **"Entrar"** → `/auth/login`; abaixo do botão, a frase de `VetOnlyGate.tsx:137` | `/auth/login` | `<a href>` (já é `<a>`, `:35`) |
| `FreeDashboard.tsx:226-229` (IA) | título e descrição de recurso do Lab | mantém título e descrição (`:227-228`) | `/auth/login` | `<a href>` |
| `FreeDashboard.tsx:230-233` (nuvem) | idem | mantém (`:231-232`) | `/auth/login` | `<a href>` |
| `FreeDashboard.tsx:234-237` ("Portal do Tutor") | promete compartilhar evolução e laudos com o tutor | **sai** (o `/portal` hoje só tem Início, Blog e Ferramentas, `app/portal/page.tsx:70-93`) | — | — |
| `FreeDashboard.tsx:238-241` (prontuário) | "…e muito mais criando uma conta gratuita." | descrição sem a oração final: "Armazenamento na nuvem com histórico, laudos de imagem (ultrassom, raio-x) e muito mais." (corte do texto de `:240`) | `/auth/login` | `<a href>` |
| Aba "advanced" do `FreeDashboard` (cabeçalho do grupo) | sem cabeçalho | "Recursos da área profissional (Lab Evolution)" (**novo**, para o @po) | — | — |
| `FreeExamForm.tsx:186-189` | "…Crie uma conta gratuita para testar." | descrição sem a última frase (corte de `:188`) + padrões do `LeadGate` | `/auth/login` | `<a href>` |
| Banner `FreeLabApp.tsx:246-253` | "Para backup na nuvem, sincronização segura e leitura automática de PDFs via Inteligência Artificial, crie sua conta gratuita." | mantém "💡 Seus dados ficam salvos neste navegador (localStorage)." (`:248`, emoji `aria-hidden`) + "Backup na nuvem e leitura de PDFs por IA fazem parte da área profissional (Lab Evolution)." (**novo**) + link **"Entrar"** + frase de `VetOnlyGate.tsx:137` | `/auth/login` | `<a href>` |
| `VetOnlyGate.tsx:152-157` (anônimo, primário) | "Ver situação do acesso profissional" → `/auth/cadastro` | **removido**; o primário passa a ser **"Entrar"** (hoje "Já tenho conta — entrar", `:163`) | `/auth/login` | `<a href>` |
| `VetOnlyGate.tsx:136-137` (texto) | — | mantém | — | — |
| `VetOnlyGate.tsx:143-149` (tutor) | "Ir para o Portal do Tutor" | mantém | `/portal` | `<a href>` |
| `VetOnlyGate.tsx:107-112` (erro) | "Entrar novamente" | mantém | `/auth/login` | `<a href>` |
| `TFGCalculator.tsx:58-101,184-196` | overlay e CTA "Salve este resultado no prontuário…" | **removidos** com o componente | — | — |
| `Header.tsx:9-13,112-116,174-178` | "Lab Evolution" | mantém | `/lab` | `<a href>` |
| `Header.tsx:130-143` (desktop) | "Entrar" | mantém | `/auth/login` | `<a href>` |
| `Header.tsx:184-197` (móvel) | "Entrar no Lab" | **"Entrar"** (igual ao desktop; tutor também entra por aqui e vai ao `/portal`) | `/auth/login` | `<a href>` |
| `Footer.tsx:27` | "Estadiamento IRIS" → `/ferramentas/calculadora-tfg` | mantém texto | `/ferramentas/estadiamento-iris` | `Link` (pública→pública) |
| `Footer.tsx:32,171-173` | "Lab Evolution" | mantém | `/lab` | `<a href>` |
| `app/page.tsx:663-670` | "Conhecer o Lab Evolution" | mantém | `/lab` | `<a href>` |
| `app/page.tsx:902-909` | "Acessar gratuitamente" → `/auth/login` | **"Entrar no Lab Evolution"** (**novo**, para o @po: "gratuitamente" promete acesso que o profissional anônimo não obtém sozinho) | `/auth/login` | `<a href>` |
| `app/page.tsx:910-916` | "Consultar faixas IRIS" | mantém | `/ferramentas/estadiamento-iris` | `Link` |
| `app/page.tsx:261` | link para a ferramenta IRIS | mantém texto | `/ferramentas/estadiamento-iris` | `Link` |
| `not-found.tsx:60-65` | "Estadiamento IRIS gratuito" | mantém | `/ferramentas/estadiamento-iris` | `Link` |
| `not-found.tsx:74` | "Lab Evolution" → `/auth/login` | mantém | `/auth/login` | `<a href>` |
| `IRACalculator.tsx:417-419` (só para vet/admin) | "Acessar Lab" | mantém | `/lab` | `<a href>` |
| `FerramentasShowcase.tsx:18-37` | dois cartões ("Faixas IRIS 2026" → TFG, "Mais usado"; "Estadiamento IRIS" → canônica) | **um** cartão: título "Estadiamento IRIS", descrição de `:21`, selo "Mais usado" (`:25`) | `/ferramentas/estadiamento-iris` | `Link` |
| `FerramentasShowcase.tsx:85`, `ferramentas/page.tsx` (`access` da planilha) | "Freemium" | **"Sem cadastro"** (rótulo existente, `ferramentas/page.tsx:34`) — para o @po: "Freemium" sugere plano pago | — | — |
| `/auth/cadastro` (`page.tsx:34-35`) | "Auto cadastro disponível para tutores. O acesso profissional permanece indisponível…" | mantém (já honesto); único destino de cadastro | — | — |

Observação para o @po (fora de D10, não alterado aqui): a descrição da planilha em `FerramentasShowcase.tsx:81` fala em "interpretação clínica automática"; vale conferir se a planilha entrega isso.

---

## 5. Lab: tabela, gráficos, toasts, `error.tsx`, confirmação (AC1e, AC1f; D6, D14; AC15 a AC20)

### 5.1 `LabEvolutionTable` (AC15) — modelo: `FreeEvolutionTable.tsx:181-199,290,305`

- Contêiner `overflow-x-auto` (`:120`): `role="region"`, `tabIndex={0}`, `aria-label="Tabela evolutiva; deslize horizontalmente para consultar todas as datas"` (adaptação de `FreeEvolutionTable.tsx:183`), `outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-inset` (anel 4,93:1 no claro, 3,20:1 no escuro). Setas rolam nativamente quando o contêiner tem foco.
- `<th scope="col">` em todos os cabeçalhos de `:128-161`; "Ref." e "Tend." com texto completo para leitor: `<abbr title="Referência">Ref.</abbr>`/`<span className="sr-only">Tendência</span>`.
- Nome do parâmetro (`:293-297`, hoje `<td>`): `<th scope="row">` com as mesmas classes.
- Linha de categoria (`:230-251`): `<th scope="rowgroup" colSpan=…>` contendo o botão com `aria-expanded` (mantido).
- `<caption className="sr-only">` (`:122`) mantido.
- Cores: T16 (cabeçalho), T22 (valor acima da referência), unidade (`:300`), coluna "por laudo" `text-slate-300 dark:text-science-500` (`:305`), legenda (`:91,107,187`) e placeholder de valor ausente `text-slate-200` (`:320`) → `text-muted`. Estado acima/abaixo já tem texto `sr-only` (`:336`); para quem enxerga, o ponto colorido é só cor: acrescentar seta ↑/↓ `aria-hidden` ao lado do ponto.

### 5.2 Gráficos (AC16; **D14: tabela visível recolhível + nome e descrição**)

Por que os dois: a tabela atende teclado, leitor de tela, baixa visão e leitura cognitiva (comparar números); `sr-only` esconderia conteúdo útil de quem enxerga e usa teclado. `<details>` é nativo (sem JS, teclado e leitor funcionam) e não muda o layout fechado.

Para cada gráfico de parâmetro (`FreeChartsView.tsx:147-180`):

```tsx
<figure aria-labelledby={`${id}-titulo`} aria-describedby={`${id}-resumo`}>
  <h4 id={`${id}-titulo`}>{param}{unit && ` (${unit})`}</h4>            {/* já existe, :148-151 */}
  <p id={`${id}-resumo`} className="text-muted text-xs">{resumo}</p>
  <LineChart title={`${param}${unit ? ` (${unit})` : ''}`} desc={resumo} …/>  {/* recharts 3.8.1: accessibilityLayer padrão = role="application" tabIndex=0; title/desc viram <title>/<desc> */}
  <details><summary>Ver dados do gráfico</summary>
    <table><caption className="sr-only">{param}: valores por data</caption>
      <thead><tr><th scope="col">Data</th><th scope="col">Valor{unit && ` (${unit})`}</th></tr></thead>
      <tbody>{pontos.map(p => <tr><th scope="row">{p.date}</th><td>{p.valorExibido}</td></tr>)}</tbody>
    </table>
    {refs && <p>Referência: mín. {refs.min ?? '—'}; máx. {refs.max ?? '—'}</p>}
  </details>
</figure>
```

- `resumo` (**novo**, modelo de frase, só fatos dos dados): `"{n} valores entre {primeiraData} e {últimaData}."`; com referência: `"Linhas de referência: mínimo {min}, máximo {max}."`. Sem tendência, sem "alto/baixo", sem interpretação.
- Datas e valores exatamente como exibidos (`exam.examDate`; valor de `parseLabNumber`); datas sem valor para o parâmetro aparecem com "—" (não somem; o gráfico também não conecta, `connectNulls={false}`).
- Gráfico comparativo (> 3 parâmetros, `:185-209`): mesma estrutura, tabela com uma coluna por parâmetro; resumo `"{k} parâmetros, {n} exames entre {d1} e {d2}."`.
- Seletor de parâmetros (`:110-133`): `role="group"` com `aria-labelledby` no rótulo "Parâmetros" (`:111`), cada chip com `aria-pressed` (hoje sem estado acessível) e o estilo de T17.
- Estado "menos de 2 exames" (`:95-104`) mantido.
- `ControlePesoTool.tsx:62` (sparkline `aria-hidden`) não muda (valores em texto na lista, `:552-580`).

### 5.3 Toasts (AC17; **D6**)

Função pura em `src/lib/toast-policy.ts` (com teste; conta no piso):

```ts
export const TOAST_EXPIRING_MS = 8000
export function toastDuration(type: ToastType): number | null   // error, warning → null (persistente); success, info → 8000
export function addToast(list: ToastEntry[], incoming: NewToast, maxVisible = 5): { list: ToastEntry[]; evictedIds: string[] }
export function visibleToasts(list: ToastEntry[], maxVisible = 5): { shown: ToastEntry[]; hiddenCount: number }
```

Regras:

1. **Persistência:** `error` e `warning` ficam até o usuário dispensar; sem barra de progresso. `success` e `info` expiram em **8 s** (hoje 6 s para todos, `Toast.tsx:191`), com barra só para eles.
2. **Pausa:** o tempo de todos os toasts que expiram **pausa** enquanto o ponteiro ou o foco estiver dentro da área de notificações (`pointerenter`/`focusin` no contêiner) e retoma do tempo restante ao sair; a barra pausa junto. Com `prefers-reduced-motion`, sem animação de entrada e barra estática (o provider de movimento já respeita a preferência).
3. **Agrupamento:** toast idêntico (mesmo `type`, `title`, `message`) já visível não cria outro cartão: incrementa `count` (exibe "×2", **novo**), move para o fim e reinicia o tempo se expira; é reanunciado.
4. **Limite e despejo:** até 5 cartões visíveis. Ao passar de 5, sai o **mais antigo que expira** (`success`/`info`). **Erro e aviso nunca são despejados.** Se houver mais de 5 persistentes, os mais antigos ficam ocultos atrás de um botão "Mais {n} notificações" (**novo**) que expande a lista.
5. **Anúncio:** duas regiões vivas fixas no `ToastProvider`, montadas desde o início, visualmente ocultas: `role="status" aria-live="polite"` (success, info) e `role="alert"` (error, warning). Ao chegar um toast, escrever "{título}. {mensagem}" na região certa. Os cartões deixam de ter `role` e `aria-live` próprios (`Toast.tsx:97-98`), para não anunciar em dobro. O contêiner vira `<section aria-label="Notificações">` (hoje `div` com `aria-label` sem papel, `:200-203`).
6. **Foco:** o toast nunca recebe foco sozinho. Botão "Fechar notificação" (`:147`) com alvo ≥ 24×24 px; `Escape` com o foco dentro de um toast o dispensa.
7. **Compatibilidade:** `useToast().toast({ type, title, message })` inalterado; os 3 consumidores e as 12 chamadas não mudam.

### 5.4 `app/lab/error.tsx` (AC18)

- Cliente; renderiza dentro do `LabShell` (o layout do `/lab` não é coberto, limite do Next 16 registrado na story).
- Conteúdo: `<h1 tabIndex={-1}>` "Não foi possível carregar esta página" (**novo**); parágrafo "Ocorreu um erro inesperado. Tente novamente ou volte ao início." (`app/error.tsx`, mesma frase); referência `Ref: {digest}` como em `app/error.tsx`; ações: botão "Tentar novamente" (`retry` ou `reset`, D9) e link "Voltar ao Lab" (**novo**) para `/lab` (`Link`, mesma classe).
- Foco: no `h1` ao montar (`useEffect`), sem `role="alert"` adicional. Nunca renderiza `error.message`, stack ou dado de paciente; loga só `digest` e `name` (como `app/error.tsx:21-24`).

### 5.5 `ConfirmDialog` no lugar de `window.confirm` (AC20; padrão para D7)

- `ConfirmDialog` sobre `useAccessibleDialog` (`hooks/useAccessibleDialog.ts`: foco preso, Escape, restauração do foco) + `useConfirm()` que devolve `Promise<boolean>`, para a troca nas duas chamadas ser de uma linha (`const ok = await confirm({...})`).
- `role="alertdialog"`, `aria-modal="true"`, `aria-labelledby` (título) e `aria-describedby` (descrição). Foco inicial no botão **Cancelar** (ação segura). Escape = cancelar. Foco volta ao botão que abriu. Botão de confirmar com estilo de perigo; ordem visual [Cancelar] [Confirmar].

| Uso | Título | Descrição (texto preservado) | Confirmar | Cancelar |
|---|---|---|---|---|
| `AiResultReview.tsx:85-88` | "Rejeitar a leitura da IA?" (1ª frase de `:86`) | "Nada será incluído na evolução. Esta leitura já consumiu 1 análise da sua cota e ela não é devolvida. Reenviar o laudo para a IA consome outra análise." (resto de `:86-87`) | "Rejeitar leitura da IA" (`:201`) | "Cancelar" |
| `LaudoUploader.tsx:324-328` | "Trocar o arquivo enviado?" (**novo**) | texto integral de `:326` (foto) ou `:327` (PDF), conforme o caso | "Trocar arquivo" (**novo**, a partir de "Trocar", `:677`) | "Cancelar" |

### 5.6 Temporizadores avaliados (AC19)

| Onde | Hoje | Proposta | Justificativa |
|---|---|---|---|
| `TFGCalculator.tsx:281` | espera artificial de 600 ms | sai com o componente | AC19 |
| `DietaRenalCalculator.tsx:233` | 500 ms (contido) | **não tocar** (D3); débito Sprint 6 | — |
| `ProfileForm.tsx:89,171,220` | mensagem de **sucesso** some em 3–4 s; `StatusFeedback` monta a região já com o texto (`:455-472`) | **ajustar:** sem apagamento por tempo (a mensagem fica até a próxima edição ou envio da seção) e região `role="status"` sempre montada | mensagem que some sozinha pode não ser lida (2.2.1) e região montada com conteúdo pode não ser anunciada |
| `ResetForm.tsx:58-63` | redireciona 3 s depois de "Senha atualizada!" | **manter**, acrescentando `role="status"` ao bloco de sucesso (`:158-166`) | nenhum dado se perde; o destino confirma o estado; mexer no fluxo de recuperação (classe A, sessão) foge do escopo; risco residual registrado para o @qa |

---

## 6. Linha de base (critério de saída da Onda 0)

Medido em 2026-12-02 sobre `4778b8e` (código igual a `a67c640`).

**`text-slate-400`** (de `web/`):

```bash
grep -rnoE "(^|[^:a-z-])text-slate-400\b" src --include=*.tsx --include=*.ts --include=*.css | wc -l   # 169  (sem prefixo dark:)
grep -rlE "(^|[^:a-z-])text-slate-400\b" src --include=*.tsx --include=*.ts --include=*.css | wc -l    # 47 arquivos
grep -rnoE "text-slate-400\b" src --include=*.tsx --include=*.ts --include=*.css | wc -l               # 193  (total, com dark:)
grep -rnoE "dark:text-science-400\b" src | wc -l                                                     # 89
grep -rn "var(--text-muted)" src | wc -l                                                             # 0
```

**Caracterização dos motores clínicos** (de `web/`, `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test --test-reporter=tap <arquivo>`):

| Arquivo | Testes (`# tests`) | pass | fail | Casos nas fixtures (`*.cases.ts`) |
|---|---:|---:|---:|---|
| `tests/unit/caracterizacao-dieta.test.ts` | 7 | 7 | 0 | 190 (`CALCULAR_DIETA_RENAL` 151, `ESTIMAR_PESO_IDEAL` 17, `GET_LINHA` 10, `CALCULAR_DIETA_MULTIMARCA` 9, `LINHAS_DISPONIVEIS` 3) |
| `tests/unit/caracterizacao-eletrolitos.test.ts` | 12 | 12 | 0 | 85 (`POTASSIO` 39, `BICARBONATO` 15, `CALCIO` 13, `FOSFORO` 9, `MAGNESIO` 9) |
| `tests/unit/caracterizacao-fluidoterapia.test.ts` | 7 | 7 | 0 | 98 (`CALCULATE` 59, `FORMULARIO_FLUIDOTERAPIA` 18, `ARREDONDAMENTO` 11, `CALC_MAINTENANCE` 10) |
| **Total** | **26** | 26 | 0 | **373** |

Os três juntos: `# tests 26 / # pass 26 / # fail 0`. Contagem de casos por `import` dos `*.cases.ts` (arrays exportados).

`git ls-tree HEAD` dos protegidos (para o `git diff` vazio do AC11/AC30): `src/lib/tfg-calculator.ts` `0c54d8d0`; `src/lib/dieta-renal-calculator.ts` `7239489b`; `src/lib/fluidoterapia-calculator.ts` `a452c425`; `src/lib/reposicao-eletrolitica-calculator.ts` `e8b5ea4d`; `DietaRenalCalculator.tsx` `e25f8e22`; `FluidoterapiaCalculator.tsx` `8c20b9d1`; `ReposicaoEletroliticaCalculator.tsx` `cfdddaaa`; árvore `tests/unit/support/characterization` `05ccfb32`.

`npm test` completo (depois de criar os scripts desta onda): **57 arquivos, 663 testes, 663 pass, 0 fail, piso de cobertura OK.**

**Rotas do `next build`** (Next 16.4.5, placeholders do CI, exit 0):

```
Route (app)
┌ ○ /
├ ○ /_not-found
├ ƒ /api/cron/cleanup-storage
├ ƒ /api/cron/keep-alive
├ ƒ /api/cron/purge-claim-events
├ ƒ /api/cron/recover-laudo-claims
├ ƒ /api/health
├ ƒ /api/health/readiness
├ ƒ /api/health/security
├ ƒ /api/lab/active-clinic
├ ƒ /api/lab/export
├ ƒ /api/lab/pacientes/[petId]/exames-manuais
├ ƒ /api/laudos/[id]/abandon
├ ƒ /api/laudos/[id]/results-local
├ ƒ /api/laudos/[id]/review
├ ƒ /api/laudos/[id]/review/reject
├ ƒ /api/laudos/[id]/status
├ ƒ /api/laudos/reserve
├ ƒ /api/pets
├ ƒ /api/pets/[id]
├ ƒ /api/pets/[id]/obito
├ ƒ /api/tutores
├ ƒ /api/tutores/[id]
├ ○ /apple-icon.png
├ ƒ /auth/cadastro
├ ƒ /auth/callback
├ ƒ /auth/confirmar
├ ƒ /auth/confirmar/verificar
├ ƒ /auth/login
├ ƒ /auth/recuperar-senha
├ ƒ /auth/redefinir-senha
├ ƒ /auth/redefinir-senha/concluir
├ ○ /blog
├   /blog/[slug]
│ ├ ● /blog/manejo-nutricional-doenca-renal
│ ├ ● /blog/estadiamento-iris-doenca-renal-cronica
│ └ ● /blog/taxa-filtracao-glomerular-veterinaria
├ ○ /ferramentas
├ ○ /ferramentas/calculadora-tfg
├ ○ /ferramentas/controle-de-peso
├ ○ /ferramentas/dieta-renal
├ ○ /ferramentas/estadiamento-iris
├ ○ /ferramentas/fluidoterapia
├ ƒ /ferramentas/injuria-renal-aguda
├ ○ /ferramentas/planilha-laboratorial
├ ○ /ferramentas/reposicao-eletrolitica
├ ○ /icon.png
├ ƒ /lab
├ ƒ /lab/pacientes
├ ƒ /lab/pacientes/[petId]
├ ƒ /lab/pacientes/[petId]/laudos
├ ƒ /lab/pacientes/[petId]/laudos/[laudoId]/revisao
├ ƒ /lab/pacientes/novo
├ ƒ /lab/perfil
├ ƒ /lab/tutores
├ ƒ /lab/tutores/[id]
├ ƒ /lab/tutores/novo
├ ○ /legal/privacidade
├ ○ /legal/termos
├ ƒ /portal
├ ○ /robots.txt
└ ○ /sitemap.xml


ƒ Proxy (Middleware)

○  (Static)   prerendered as static content
●  (SSG)      prerendered as static HTML (uses generateStaticParams)
ƒ  (Dynamic)  server-rendered on demand
```

Públicas dinâmicas hoje: só `/ferramentas/injuria-renal-aguda` (fora a classe A de `/auth`). Depois da Onda 2, `/ferramentas/calculadora-tfg` deve continuar não dinâmica (redirecionamento por `redirects()` some da tabela de rotas, ou fica estática com `permanentRedirect`; o @dev confere).

---

## 7. Páginas e estados para o axe e para o teclado (insumo do AC26 a AC28; a lista final é do @qa)

### 7.1 Lista (cada item nos temas claro e escuro)

| # | Página / estado | Como chegar ao estado | Observação de medição |
|---|---|---|---|
| P1 | `/` | carregar e rolar até o fim (animações em `reducedMotion: 'reduce'`) | texto sobre foto: axe + revisão visual |
| P2 | `/ferramentas` | carregar | pastilhas T12 |
| P3 | `/ferramentas/estadiamento-iris` vazia | carregar | região viva presente e vazia |
| P4 | idem com resultado estágio 3 e aviso | Gato; creatinina 3,2; SDMA 30; UPC 0,7; PA 165; "Classificar…" | conferir aviso dentro do bloco do resultado |
| P5 | idem com erro | "Classificar…" sem creatinina | foco em `#creatinina`, `aria-describedby` → `creatinina-erro` |
| P6 | `/ferramentas/calculadora-tfg` | `GET` | chega à P3 (redirecionamento) |
| P7 | `/ferramentas/controle-de-peso` vazio | carregar | — |
| P8 | idem com erro de campo | "Registrar Peso" → "Salvar Registro" vazio | foco em `#nomePaciente` |
| P9 | `/ferramentas/injuria-renal-aguda` anônimo bloqueado | carregar sem sessão (aguardar o fim do estado "Validando acesso…") | CTA "Entrar" |
| P10 | `/ferramentas/planilha-laboratorial` vazia | carregar | — |
| P11 | idem com 1 paciente e 2 exames sintéticos, aba tabela | criar pela interface (nome fictício; 2 exames com o mesmo parâmetro numérico) | rolagem horizontal da tabela |
| P12 | idem, aba gráficos com `<details>` aberto | abrir "Ver dados do gráfico" | 2 exames: mínimo para o gráfico (`FreeChartsView.tsx:95`) |
| P13 | idem, aba "advanced" (blocos do funil) | abrir a aba | CTAs "Entrar" |
| P14–P16 | `/ferramentas/dieta-renal`, `/fluidoterapia`, `/reposicao-eletrolitica` | carregar | só o aviso; componentes contidos não renderizados |
| P17 | `/blog` | carregar | — |
| P18 | `/blog/estadiamento-iris-doenca-renal-cronica` | carregar | citação "Atenção" (prose quotes) |
| P19 | `/legal/privacidade` | carregar | — |
| P20 | `/auth/login` | carregar | página de classe A: injeção do axe sob CSP com nonce (D8, não verificado) |
| P21–P22 | `/auth/cadastro` vazio e com erro | enviar vazio | — |
| P23 | `/auth/recuperar-senha` | carregar | — |
| L1–L8 (autenticado, AC27) | `/lab`, `/lab/pacientes`, `/lab/pacientes/novo` (vazio e com erro), `/lab/tutores/novo` (com erro), `/lab/perfil`, lançamento manual, revisor (`ReviewFields`), paciente sintético com tabela evolutiva | ciclo `scripts/e2e-*-cycle.mjs --local` | inclui `ConfirmDialog` aberto e toast de erro persistente |

### 7.2 Ordem de tabulação esperada

- **Comum às páginas públicas:** "Pular para o conteúdo principal" (`Header.tsx:57`) → logotipo (início) → "Blog Científico" → "Ferramentas" → "Lab Evolution" → alternar tema → "Entrar" → conteúdo → links do Footer → "Privacidade" → "Preferências de cookies". (Em viewport móvel: logotipo → tema → "Abrir menu"; menu aberto acrescenta os links e "Entrar".)
- **IRIS (P3–P5):** Cão → Gato → Tutor → Veterinário → Creatinina → SDMA → UPC → Pressão arterial sistólica → "Classificar faixa de estadiamento IRIS" → (resultado sem elementos focáveis) → Footer. Enter/Espaço alternam `aria-pressed` nos quatro botões. Com erro: foco direto em Creatinina.
- **Controle de peso (P8):** "Registrar Peso" → Nome do paciente → Data → Espécie → demais campos na ordem visual → "Salvar Registro" → "Cancelar".
- **Planilha (P11–P12):** abas na ordem visual → contêiner rolável da tabela (foco visível; setas ←/→ rolam) → botões de categoria; aba gráficos: chips de parâmetro (cada um com `aria-pressed`) → gráfico (`role="application"` do recharts, setas movem o tooltip) → "Ver dados do gráfico" (Enter abre).
- **Diálogo de confirmação (L, autenticado):** abre com foco em "Cancelar"; Tab circula entre "Cancelar" e o botão de confirmar sem sair do diálogo; Escape fecha e devolve o foco ao disparador.
- **Toasts (L):** não entram no fluxo automaticamente; com foco num toast, Tab alcança "Fechar notificação"; Escape dispensa.

### 7.3 O que só o leitor de tela real verifica (AC29, não verificável aqui)

Anúncio efetivo e momento da região viva do IRIS e das regiões de toast; leitura da tabela com cabeçalhos de linha e de coluna; o comportamento do `role="application"` do recharts em NVDA/VoiceOver; verbosidade do resumo de erros.

---

## 8. Riscos e itens não verificados

1. **Limite de D1 estourado (seção 1.6):** precisa de decisão do @po antes do item de tokens da Onda 1.
2. **Validação da creatinina (0–30) na tela única:** muda o comportamento de uma das telas atuais; decisão do dono (seção 9).
3. **Textos por estágio:** a tela única mostra um conjunto só; decisão do dono (seção 9).
4. **axe sob a CSP com nonce** (`/auth/*`): injeção não verificada (D8).
5. **`role="application"` do recharts 3.8.1** (padrão `accessibilityLayer`): pode mudar o modo do leitor de tela; mitigado pela tabela de dados; verificar no roteiro do AC29 e, se o axe reclamar de nome, `title`/`desc` resolvem (não verificado).
6. **Sonda renderizada sem a área logada e sem a planilha preenchida:** medidas desses estados são por leitura do código.
7. **Home (`/`):** texto sobre fotografia e cartões com gradiente; a sonda usa a pior parada (conservadora) e não mede foto. O axe do AC26 e a revisão visual decidem.
8. **`text-science-600`** é usado em `AnimatedStats.tsx:49`, mas `--color-science-600` não existe no `@theme` (`globals.css:58-65` tem 50, 100, 200, 300, 400, 500, 700, 900): a classe não gera cor e o texto herda. Achado lateral, fora do escopo; registrar como débito da Sprint 6 (paleta).
9. **Toasts persistentes empilhando** em formulários com validação por toast (`PacienteForm`, `TutorForm`): mitigado pelo agrupamento de repetidos e pelo resumo no próprio formulário.

---

## 9. Para aprovação do dono

> Linguagem simples. Nada aqui foi publicado. A ferramenta de estadiamento IRIS vai mostrar o resultado completo para qualquer pessoa, sem cadastro, como o senhor decidiu. Preciso da sua aprovação em três pontos antes de o código ir ao ar.

**1. Texto do aviso que aparece junto de todo resultado.** Todas as frases já existem hoje no site; só juntei e aproximei do resultado.

> **Aviso**
> Ferramenta educativa baseada nas faixas IRIS 2026. O resultado precisa ser confirmado pelo médico-veterinário. O estadiamento só se aplica após diagnóstico de DRC em paciente estável e hidratado, com resultados confirmados. Este resultado isolado não estabelece diagnóstico. Não substitui avaliação clínica presencial nem o julgamento do médico-veterinário.

De onde vem cada frase: rodapé da página antiga da calculadora (frases 1, 3 e 5), introdução da página de estadiamento (frase 2), recomendações da calculadora antiga (frase 4). A palavra "Aviso" é a única coisa nova.
☐ Aprovo como está ☐ Aprovo com mudanças: ______

**2. Textos de cada estágio.** Hoje existem duas telas, e elas descrevem os estágios com palavras diferentes (por exemplo, o estágio 3 é "Azotemia Moderada" numa e "DRC Moderada" na outra; as descrições e recomendações também mudam). Vai ficar só uma tela. Proposta: manter os textos da tela de estadiamento que já está aberta ao público hoje (nomes "Não Azotêmico", "Azotemia Leve", "Azotemia Moderada", "Azotemia Grave", com textos para tutor e para veterinário). A comparação completa está na seção 3.6 deste documento.
☐ Manter os textos da tela de estadiamento ☐ Usar os da calculadora antiga ☐ Outra orientação: ______

**3. Limite da creatinina.** A calculadora antiga recusa creatinina acima de 30 mg/dL com a mensagem "Creatinina inválida (0–30 mg/dL)"; a tela de estadiamento aceita qualquer valor acima de zero. A tela única precisa seguir um dos dois.
☐ Recusar acima de 30 mg/dL (como a calculadora antiga) ☐ Aceitar qualquer valor acima de zero (como a tela de estadiamento)

---

## Apêndice A — Saída de `node scripts/a11y-contrast.mjs` (2026-12-02, exit 0)

Comando (de `web/`): `node scripts/a11y-contrast.mjs` — 228 pares (150 "antes", 78 "depois"); nenhum par "depois" reprovado.

Tokens lidos de globals.css: --text-muted claro #7A9BC8, escuro #6F98D1; .text-gradient-brand #3E71B8 > #1A3A6B > #091530; .text-gradient-gold #D8C8A4 > #C8A97A > #B8922A; slate-400 do Tailwind = #90A1B9

### 1. texto secundário

| Momento | Uso | Texto | Fundo | Alvo | Razão | Resultado |
|---|---|---|---|---:|---:|---|
| antes | --text-muted claro / text-slate-400 | #7A9BC8 | #F5F8FF (claroPagina) | 4.5:1 | 2.69:1 | **reprova** |
| antes | --text-muted claro / text-slate-400 | #7A9BC8 | #EBF1FC (claroAlt) | 4.5:1 | 2.52:1 | **reprova** |
| antes | --text-muted claro / text-slate-400 | #7A9BC8 | #FFFFFF (claroCard) | 4.5:1 | 2.86:1 | **reprova** |
| antes | --text-muted claro / text-slate-400 | #7A9BC8 | #F8FAFC (claroSlate50) | 4.5:1 | 2.73:1 | **reprova** |
| antes | text-slate-400 (Tailwind 4.3) | #90A1B9 | #F5F8FF (claroPagina) | 4.5:1 | 2.47:1 | **reprova** |
| antes | text-slate-400 (Tailwind 4.3) | #90A1B9 | #EBF1FC (claroAlt) | 4.5:1 | 2.32:1 | **reprova** |
| antes | text-slate-400 (Tailwind 4.3) | #90A1B9 | #FFFFFF (claroCard) | 4.5:1 | 2.63:1 | **reprova** |
| antes | text-slate-400 (Tailwind 4.3) | #90A1B9 | #F8FAFC (claroSlate50) | 4.5:1 | 2.51:1 | **reprova** |
| depois | novo text-muted claro | #4A6A9C | #F5F8FF (claroPagina) | 4.5:1 | 5.15:1 | passa |
| depois | novo text-muted claro | #4A6A9C | #EBF1FC (claroAlt) | 4.5:1 | 4.83:1 | passa |
| depois | novo text-muted claro | #4A6A9C | #FFFFFF (claroCard) | 4.5:1 | 5.48:1 | passa |
| depois | novo text-muted claro | #4A6A9C | #F8FAFC (claroSlate50) | 4.5:1 | 5.24:1 | passa |
| antes | dark:text-science-400 (#7A9BC8) | #7A9BC8 | #0C1E3D (escuroPagina) | 4.5:1 | 5.79:1 | passa |
| antes | dark:text-science-400 (#7A9BC8) | #7A9BC8 | #0A1628 (escuroFerramentas) | 4.5:1 | 6.35:1 | passa |
| antes | dark:text-science-400 (#7A9BC8) | #7A9BC8 | #0F2244 (escuroCard) | 4.5:1 | 5.52:1 | passa |
| antes | dark:text-science-400 (#7A9BC8) | #7A9BC8 | #091530 (escuroAlt) | 4.5:1 | 6.33:1 | passa |
| antes | dark:text-science-400 (#7A9BC8) | #7A9BC8 | #132952 (escuroLinhaAlt) | 4.5:1 | 5.01:1 | passa |
| antes | dark:text-science-400 (#7A9BC8) | #7A9BC8 | #0A0A0C (escuroAuth) | 4.5:1 | 6.92:1 | passa |
| antes | dark:text-science-500 (/auth) | #4F72A6 | #0C1E3D (escuroPagina) | 4.5:1 | 3.38:1 | **reprova** |
| antes | dark:text-science-500 (/auth) | #4F72A6 | #0A1628 (escuroFerramentas) | 4.5:1 | 3.70:1 | **reprova** |
| antes | dark:text-science-500 (/auth) | #4F72A6 | #0F2244 (escuroCard) | 4.5:1 | 3.22:1 | **reprova** |
| antes | dark:text-science-500 (/auth) | #4F72A6 | #091530 (escuroAlt) | 4.5:1 | 3.69:1 | **reprova** |
| antes | dark:text-science-500 (/auth) | #4F72A6 | #132952 (escuroLinhaAlt) | 4.5:1 | 2.92:1 | **reprova** |
| antes | dark:text-science-500 (/auth) | #4F72A6 | #0A0A0C (escuroAuth) | 4.5:1 | 4.04:1 | **reprova** |
| antes | dark:text-white/40 (/blog) | #6D788B (#FFFFFF a 40%) | #0C1E3D (escuroPagina) | 4.5:1 | 3.71:1 | **reprova** |
| antes | dark:text-white/40 (/blog) | #6C737E (#FFFFFF a 40%) | #0A1628 (escuroFerramentas) | 4.5:1 | 3.79:1 | **reprova** |
| antes | dark:text-white/40 (/blog) | #6F7A8F (#FFFFFF a 40%) | #0F2244 (escuroCard) | 4.5:1 | 3.64:1 | **reprova** |
| antes | dark:text-white/40 (/blog) | #6B7383 (#FFFFFF a 40%) | #091530 (escuroAlt) | 4.5:1 | 3.79:1 | **reprova** |
| antes | dark:text-white/40 (/blog) | #717F97 (#FFFFFF a 40%) | #132952 (escuroLinhaAlt) | 4.5:1 | 3.53:1 | **reprova** |
| antes | dark:text-white/40 (/blog) | #6C6C6D (#FFFFFF a 40%) | #0A0A0C (escuroAuth) | 4.5:1 | 3.77:1 | **reprova** |
| depois | novo text-muted escuro (= --text-muted escuro) | #6F98D1 | #0C1E3D (escuroPagina) | 4.5:1 | 5.59:1 | passa |
| depois | novo text-muted escuro (= --text-muted escuro) | #6F98D1 | #0A1628 (escuroFerramentas) | 4.5:1 | 6.12:1 | passa |
| depois | novo text-muted escuro (= --text-muted escuro) | #6F98D1 | #0F2244 (escuroCard) | 4.5:1 | 5.32:1 | passa |
| depois | novo text-muted escuro (= --text-muted escuro) | #6F98D1 | #091530 (escuroAlt) | 4.5:1 | 6.10:1 | passa |
| depois | novo text-muted escuro (= --text-muted escuro) | #6F98D1 | #132952 (escuroLinhaAlt) | 4.5:1 | 4.83:1 | passa |
| depois | novo text-muted escuro (= --text-muted escuro) | #6F98D1 | #0A0A0C (escuroAuth) | 4.5:1 | 6.68:1 | passa |

### 2. dourado claro

| Momento | Uso | Texto | Fundo | Alvo | Razão | Resultado |
|---|---|---|---|---:|---:|---|
| antes | text-gold-400 | #C8A97A | #F5F8FF (claroPagina) | 4.5:1 | 2.10:1 | **reprova** |
| antes | text-gold-400 | #C8A97A | #EBF1FC (claroAlt) | 4.5:1 | 1.97:1 | **reprova** |
| antes | text-gold-400 | #C8A97A | #FFFFFF (claroCard) | 4.5:1 | 2.23:1 | **reprova** |
| antes | text-gold-400 | #C8A97A | #F8FAFC (claroSlate50) | 4.5:1 | 2.13:1 | **reprova** |
| antes | text-gold-600 | #8E7020 | #F5F8FF (claroPagina) | 4.5:1 | 4.40:1 | **reprova** |
| antes | text-gold-600 | #8E7020 | #EBF1FC (claroAlt) | 4.5:1 | 4.13:1 | **reprova** |
| antes | text-gold-600 | #8E7020 | #FFFFFF (claroCard) | 4.5:1 | 4.68:1 | passa |
| antes | text-gold-600 | #8E7020 | #F8FAFC (claroSlate50) | 4.5:1 | 4.47:1 | **reprova** |
| depois | novo text-gold-700 (= sand-700) | #6B5318 | #F5F8FF (claroPagina) | 4.5:1 | 6.87:1 | passa |
| depois | novo text-gold-700 (= sand-700) | #6B5318 | #EBF1FC (claroAlt) | 4.5:1 | 6.44:1 | passa |
| depois | novo text-gold-700 (= sand-700) | #6B5318 | #FFFFFF (claroCard) | 4.5:1 | 7.30:1 | passa |
| depois | novo text-gold-700 (= sand-700) | #6B5318 | #F8FAFC (claroSlate50) | 4.5:1 | 6.98:1 | passa |
| antes | pastilha: texto sobre bg-gold-400/10 em claroPagina | #C8A97A | #F1F0F2 (#F1F0F2) | 4.5:1 | 1.96:1 | **reprova** |
| depois | pastilha: novo text-gold-700 sobre bg-gold-400/10 em claroPagina | #6B5318 | #F1F0F2 (#F1F0F2) | 4.5:1 | 6.43:1 | passa |
| antes | pastilha: texto sobre bg-gold-400/20 em claroCard | #C8A97A | #F4EEE4 (#F4EEE4) | 4.5:1 | 1.93:1 | **reprova** |
| depois | pastilha: novo text-gold-700 sobre bg-gold-400/20 em claroCard | #6B5318 | #F4EEE4 (#F4EEE4) | 4.5:1 | 6.33:1 | passa |

### 2. dourado escuro (controle)

| Momento | Uso | Texto | Fundo | Alvo | Razão | Resultado |
|---|---|---|---|---:|---:|---|
| antes | dark:text-gold-400 | #C8A97A | #0C1E3D (escuroPagina) | 4.5:1 | 7.42:1 | passa |
| antes | dark:text-gold-400 | #C8A97A | #0A1628 (escuroFerramentas) | 4.5:1 | 8.13:1 | passa |
| antes | dark:text-gold-400 | #C8A97A | #0F2244 (escuroCard) | 4.5:1 | 7.06:1 | passa |
| antes | dark:text-gold-400 | #C8A97A | #091530 (escuroAlt) | 4.5:1 | 8.10:1 | passa |
| antes | dark:text-gold-400 | #C8A97A | #132952 (escuroLinhaAlt) | 4.5:1 | 6.42:1 | passa |
| antes | dark:text-gold-400 | #C8A97A | #0A0A0C (escuroAuth) | 4.5:1 | 8.87:1 | passa |

### 3. .text-gradient-brand

| Momento | Uso | Texto | Fundo | Alvo | Razão | Resultado |
|---|---|---|---|---:|---:|---|
| antes | parada #3E71B8 (tema claro) | #3E71B8 | #F5F8FF (claroPagina) | 3:1 | 4.64:1 | passa |
| antes | parada #3E71B8 (tema claro) | #3E71B8 | #EBF1FC (claroAlt) | 3:1 | 4.35:1 | passa |
| antes | parada #1A3A6B (tema claro) | #1A3A6B | #F5F8FF (claroPagina) | 3:1 | 10.61:1 | passa |
| antes | parada #1A3A6B (tema claro) | #1A3A6B | #EBF1FC (claroAlt) | 3:1 | 9.95:1 | passa |
| antes | parada #091530 (tema claro) | #091530 | #F5F8FF (claroPagina) | 3:1 | 17.01:1 | passa |
| antes | parada #091530 (tema claro) | #091530 | #EBF1FC (claroAlt) | 3:1 | 15.94:1 | passa |
| antes | parada #3E71B8 (tema escuro) | #3E71B8 | #0C1E3D (escuroPagina) | 3:1 | 3.36:1 | passa |
| antes | parada #3E71B8 (tema escuro) | #3E71B8 | #0A1628 (escuroFerramentas) | 3:1 | 3.68:1 | passa |
| antes | parada #1A3A6B (tema escuro) | #1A3A6B | #0C1E3D (escuroPagina) | 3:1 | 1.47:1 | **reprova** |
| antes | parada #1A3A6B (tema escuro) | #1A3A6B | #0A1628 (escuroFerramentas) | 3:1 | 1.61:1 | **reprova** |
| antes | parada #091530 (tema escuro) | #091530 | #0C1E3D (escuroPagina) | 3:1 | 1.09:1 | **reprova** |
| antes | parada #091530 (tema escuro) | #091530 | #0A1628 (escuroFerramentas) | 3:1 | 1.00:1 | **reprova** |
| depois | parada #3E71B8 (tema claro, mantida) | #3E71B8 | #F5F8FF (claroPagina) | 3:1 | 4.64:1 | passa |
| depois | parada #3E71B8 (tema claro, mantida) | #3E71B8 | #EBF1FC (claroAlt) | 3:1 | 4.35:1 | passa |
| depois | parada #1A3A6B (tema claro, mantida) | #1A3A6B | #F5F8FF (claroPagina) | 3:1 | 10.61:1 | passa |
| depois | parada #1A3A6B (tema claro, mantida) | #1A3A6B | #EBF1FC (claroAlt) | 3:1 | 9.95:1 | passa |
| depois | parada #091530 (tema claro, mantida) | #091530 | #F5F8FF (claroPagina) | 3:1 | 17.01:1 | passa |
| depois | parada #091530 (tema claro, mantida) | #091530 | #EBF1FC (claroAlt) | 3:1 | 15.94:1 | passa |
| depois | escuro: parada dourada #D8C8A4 | #D8C8A4 | #0C1E3D (escuroPagina) | 3:1 | 10.02:1 | passa |
| depois | escuro: parada dourada #D8C8A4 | #D8C8A4 | #0A1628 (escuroFerramentas) | 3:1 | 10.98:1 | passa |
| depois | escuro: parada dourada #D8C8A4 | #D8C8A4 | #0F2244 (escuroCard) | 3:1 | 9.54:1 | passa |
| depois | escuro: parada dourada #C8A97A | #C8A97A | #0C1E3D (escuroPagina) | 3:1 | 7.42:1 | passa |
| depois | escuro: parada dourada #C8A97A | #C8A97A | #0A1628 (escuroFerramentas) | 3:1 | 8.13:1 | passa |
| depois | escuro: parada dourada #C8A97A | #C8A97A | #0F2244 (escuroCard) | 3:1 | 7.06:1 | passa |
| depois | escuro: parada dourada #B8922A | #B8922A | #0C1E3D (escuroPagina) | 3:1 | 5.66:1 | passa |
| depois | escuro: parada dourada #B8922A | #B8922A | #0A1628 (escuroFerramentas) | 3:1 | 6.20:1 | passa |
| depois | escuro: parada dourada #B8922A | #B8922A | #0F2244 (escuroCard) | 3:1 | 5.39:1 | passa |

### 4. badges IRIS

| Momento | Uso | Texto | Fundo | Alvo | Razão | Resultado |
|---|---|---|---|---:|---:|---|
| antes | emerald: text-emerald-800 sobre bg-emerald-100 (claro) | #006045 | #D0FAE5 (#D0FAE5) | 4.5:1 | 6.70:1 | passa |
| antes | emerald: text-emerald-700 sobre bg-emerald-100 (claro, subestágio) | #007A55 | #D0FAE5 (#D0FAE5) | 4.5:1 | 4.72:1 | passa |
| antes | emerald: dark:text-emerald-200 sobre bg-emerald-500/20 (cartão) | #A4F4CF | #053E37 (#053E37) | 4.5:1 | 9.38:1 | passa |
| antes | emerald: dark:text-emerald-200 sobre bg-emerald-500/20 (cartão #0F2244) | #A4F4CF | #0C414F (#0C414F) | 4.5:1 | 8.71:1 | passa |
| antes | amber: text-amber-800 sobre bg-amber-100 (claro) | #973C00 | #FEF3C6 (#FEF3C6) | 4.5:1 | 6.36:1 | passa |
| antes | amber: text-amber-700 sobre bg-amber-100 (claro, subestágio) | #BB4D00 | #FEF3C6 (#FEF3C6) | 4.5:1 | 4.52:1 | passa |
| antes | amber: dark:text-amber-200 sobre bg-amber-500/20 (cartão) | #FEE685 | #4E3113 (#4E3113) | 4.5:1 | 9.52:1 | passa |
| antes | amber: dark:text-amber-200 sobre bg-amber-500/20 (cartão #0F2244) | #FEE685 | #3F3A36 (#3F3A36) | 4.5:1 | 9.02:1 | passa |
| antes | orange: text-orange-800 sobre bg-orange-100 (claro) | #9F2D00 | #FFEDD4 (#FFEDD4) | 4.5:1 | 6.43:1 | passa |
| antes | orange: text-orange-700 sobre bg-orange-100 (claro, subestágio) | #CA3500 | #FFEDD4 (#FFEDD4) | 4.5:1 | 4.56:1 | passa |
| antes | orange: dark:text-orange-200 sobre bg-orange-500/20 (cartão) | #FFD6A7 | #4D2615 (#4D2615) | 4.5:1 | 9.62:1 | passa |
| antes | orange: dark:text-orange-200 sobre bg-orange-500/20 (cartão #0F2244) | #FFD6A7 | #3F3036 (#3F3036) | 4.5:1 | 9.14:1 | passa |
| antes | red: text-red-800 sobre bg-red-100 (claro) | #9F0712 | #FFE2E2 (#FFE2E2) | 4.5:1 | 6.85:1 | passa |
| antes | red: text-red-700 sobre bg-red-100 (claro, subestágio) | #C10007 | #FFE2E2 (#FFE2E2) | 4.5:1 | 5.27:1 | passa |
| antes | red: dark:text-red-200 sobre bg-red-500/20 (cartão) | #FFC9C9 | #4D1621 (#4D1621) | 4.5:1 | 9.95:1 | passa |
| antes | red: dark:text-red-200 sobre bg-red-500/20 (cartão #0F2244) | #FFC9C9 | #3E2441 (#3E2441) | 4.5:1 | 9.42:1 | passa |

### 4. badges TFG (removido no AC21)

| Momento | Uso | Texto | Fundo | Alvo | Razão | Resultado |
|---|---|---|---|---:|---:|---|
| antes | texto branco sobre bg-emerald-500 (text-lg negrito = grande) | #FFFFFF | #00BC7D (#00BC7D) | 3:1 | 2.47:1 | **reprova** |
| antes | texto branco sobre bg-amber-500 (text-lg negrito = grande) | #FFFFFF | #FE9A00 (#FE9A00) | 3:1 | 2.13:1 | **reprova** |
| antes | texto branco sobre bg-orange-500 (text-lg negrito = grande) | #FFFFFF | #FF6900 (#FF6900) | 3:1 | 2.89:1 | **reprova** |
| antes | texto branco sobre bg-red-500 (text-lg negrito = grande) | #FFFFFF | #FB2C36 (#FB2C36) | 3:1 | 3.81:1 | passa |

### 5. cabeçalho das tabelas evolutivas

| Momento | Uso | Texto | Fundo | Alvo | Razão | Resultado |
|---|---|---|---|---:|---:|---|
| antes | text-white/40 (laboratório) sobre brand-500 | #7894BA (#FFFFFF a 40%) | #1E4D8C (#1E4D8C) | 4.5:1 | 2.70:1 | **reprova** |
| antes | text-white/60 (Unidade, Ref., Tend.) sobre brand-500 | #A5B8D1 (#FFFFFF a 60%) | #1E4D8C (#1E4D8C) | 4.5:1 | 4.16:1 | **reprova** |
| depois | proposta text-white/80 sobre brand-500 | #D2DBE8 (#FFFFFF a 80%) | #1E4D8C (#1E4D8C) | 4.5:1 | 6.03:1 | passa |
| antes | text-white/40 (laboratório) sobre brand-600 | #7689A6 (#FFFFFF a 40%) | #1A3A6B (#1A3A6B) | 4.5:1 | 3.17:1 | **reprova** |
| antes | text-white/60 (Unidade, Ref., Tend.) sobre brand-600 | #A3B0C4 (#FFFFFF a 60%) | #1A3A6B (#1A3A6B) | 4.5:1 | 5.14:1 | passa |
| depois | proposta text-white/80 sobre brand-600 | #D1D8E1 (#FFFFFF a 80%) | #1A3A6B (#1A3A6B) | 4.5:1 | 7.85:1 | passa |

### 5. FreeChartsView

| Momento | Uso | Texto | Fundo | Alvo | Razão | Resultado |
|---|---|---|---|---:|---:|---|
| antes | claro: chip, texto branco sobre #1A2E5A | #FFFFFF | #1A2E5A (#1A2E5A) | 4.5:1 | 13.27:1 | passa |
| antes | claro: chip, texto branco sobre #0d9488 | #FFFFFF | #0D9488 (#0d9488) | 4.5:1 | 3.74:1 | **reprova** |
| antes | claro: chip, texto branco sobre #8E7020 | #FFFFFF | #8E7020 (#8E7020) | 4.5:1 | 4.68:1 | passa |
| antes | claro: chip, texto branco sobre #dc2626 | #FFFFFF | #DC2626 (#dc2626) | 4.5:1 | 4.83:1 | passa |
| antes | claro: chip, texto branco sobre #7c3aed | #FFFFFF | #7C3AED (#7c3aed) | 4.5:1 | 5.70:1 | passa |
| antes | claro: chip, texto branco sobre #db2777 | #FFFFFF | #DB2777 (#db2777) | 4.5:1 | 4.60:1 | passa |
| antes | claro: chip, texto branco sobre #0f766e | #FFFFFF | #0F766E (#0f766e) | 4.5:1 | 5.47:1 | passa |
| antes | claro: chip, texto branco sobre #ea580c | #FFFFFF | #EA580C (#ea580c) | 4.5:1 | 3.56:1 | **reprova** |
| antes | escuro: chip, texto branco sobre #7DC4F9 | #FFFFFF | #7DC4F9 (#7DC4F9) | 4.5:1 | 1.89:1 | **reprova** |
| antes | escuro: chip, texto branco sobre #5eead4 | #FFFFFF | #5EEAD4 (#5eead4) | 4.5:1 | 1.48:1 | **reprova** |
| antes | escuro: chip, texto branco sobre #D8C8A4 | #FFFFFF | #D8C8A4 (#D8C8A4) | 4.5:1 | 1.65:1 | **reprova** |
| antes | escuro: chip, texto branco sobre #fca5a5 | #FFFFFF | #FCA5A5 (#fca5a5) | 4.5:1 | 1.90:1 | **reprova** |
| antes | escuro: chip, texto branco sobre #c4b5fd | #FFFFFF | #C4B5FD (#c4b5fd) | 4.5:1 | 1.85:1 | **reprova** |
| antes | escuro: chip, texto branco sobre #f9a8d4 | #FFFFFF | #F9A8D4 (#f9a8d4) | 4.5:1 | 1.81:1 | **reprova** |
| antes | escuro: chip, texto branco sobre #2dd4bf | #FFFFFF | #2DD4BF (#2dd4bf) | 4.5:1 | 1.86:1 | **reprova** |
| antes | escuro: chip, texto branco sobre #fdba74 | #FFFFFF | #FDBA74 (#fdba74) | 4.5:1 | 1.69:1 | **reprova** |
| depois | claro: chip proposto, --text-heading sobre cartão branco | #0D1F3C | #FFFFFF (claroCard) | 4.5:1 | 16.43:1 | passa |
| depois | escuro: chip proposto, --text-heading sobre cartão #0F2244 | #EEF3FA | #0F2244 (escuroCard) | 4.5:1 | 14.13:1 | passa |
| antes | claro: linha #1A2E5A sobre cartão branco | #1A2E5A | #FFFFFF (claroCard) | 3:1 | 13.27:1 | passa |
| antes | claro: linha #0d9488 sobre cartão branco | #0D9488 | #FFFFFF (claroCard) | 3:1 | 3.74:1 | passa |
| antes | claro: linha #8E7020 sobre cartão branco | #8E7020 | #FFFFFF (claroCard) | 3:1 | 4.68:1 | passa |
| antes | claro: linha #dc2626 sobre cartão branco | #DC2626 | #FFFFFF (claroCard) | 3:1 | 4.83:1 | passa |
| antes | claro: linha #7c3aed sobre cartão branco | #7C3AED | #FFFFFF (claroCard) | 3:1 | 5.70:1 | passa |
| antes | claro: linha #db2777 sobre cartão branco | #DB2777 | #FFFFFF (claroCard) | 3:1 | 4.60:1 | passa |
| antes | claro: linha #0f766e sobre cartão branco | #0F766E | #FFFFFF (claroCard) | 3:1 | 5.47:1 | passa |
| antes | claro: linha #ea580c sobre cartão branco | #EA580C | #FFFFFF (claroCard) | 3:1 | 3.56:1 | passa |
| antes | escuro: linha #7DC4F9 sobre cartão #0F2244 | #7DC4F9 | #0F2244 (escuroCard) | 3:1 | 8.36:1 | passa |
| antes | escuro: linha #5eead4 sobre cartão #0F2244 | #5EEAD4 | #0F2244 (escuroCard) | 3:1 | 10.65:1 | passa |
| antes | escuro: linha #D8C8A4 sobre cartão #0F2244 | #D8C8A4 | #0F2244 (escuroCard) | 3:1 | 9.54:1 | passa |
| antes | escuro: linha #fca5a5 sobre cartão #0F2244 | #FCA5A5 | #0F2244 (escuroCard) | 3:1 | 8.30:1 | passa |
| antes | escuro: linha #c4b5fd sobre cartão #0F2244 | #C4B5FD | #0F2244 (escuroCard) | 3:1 | 8.54:1 | passa |
| antes | escuro: linha #f9a8d4 sobre cartão #0F2244 | #F9A8D4 | #0F2244 (escuroCard) | 3:1 | 8.69:1 | passa |
| antes | escuro: linha #2dd4bf sobre cartão #0F2244 | #2DD4BF | #0F2244 (escuroCard) | 3:1 | 8.47:1 | passa |
| antes | escuro: linha #fdba74 sobre cartão #0F2244 | #FDBA74 | #0F2244 (escuroCard) | 3:1 | 9.34:1 | passa |
| antes | rótulo "Mín" #f59e0b sobre cartão branco | #F59E0B | #FFFFFF (claroCard) | 4.5:1 | 2.15:1 | **reprova** |
| antes | rótulo "Máx" #ef4444 sobre cartão branco | #EF4444 | #FFFFFF (claroCard) | 4.5:1 | 3.76:1 | **reprova** |
| antes | rótulo "Mín" #f59e0b sobre cartão #0F2244 | #F59E0B | #0F2244 (escuroCard) | 4.5:1 | 7.34:1 | passa |
| antes | rótulo "Máx" #ef4444 sobre cartão #0F2244 | #EF4444 | #0F2244 (escuroCard) | 4.5:1 | 4.19:1 | **reprova** |
| depois | proposta "Mín" amber-700 sobre cartão branco | #BB4D00 | #FFFFFF (claroCard) | 4.5:1 | 5.03:1 | passa |
| depois | proposta "Máx" red-700 sobre cartão branco | #C10007 | #FFFFFF (claroCard) | 4.5:1 | 6.42:1 | passa |
| depois | proposta "Mín" amber-300 sobre cartão #0F2244 | #FFD230 | #0F2244 (escuroCard) | 4.5:1 | 10.89:1 | passa |
| depois | proposta "Máx" red-300 sobre cartão #0F2244 | #FFA2A2 | #0F2244 (escuroCard) | 4.5:1 | 8.21:1 | passa |

### 5. toast (sem mudança)

| Momento | Uso | Texto | Fundo | Alvo | Razão | Resultado |
|---|---|---|---|---:|---:|---|
| antes | error: mensagem rgba(255,255,255,.55) | #989393 (#FFFFFF a 55%) | #1B0F0F (#1B0F0F) | 4.5:1 | 6.18:1 | passa |
| antes | error: ícone do botão fechar rgba(255,255,255,.4) (1.4.11) | #766F6F (#FFFFFF a 40%) | #1B0F0F (#1B0F0F) | 3:1 | 3.81:1 | passa |
| antes | success: mensagem rgba(255,255,255,.55) | #919794 (#FFFFFF a 55%) | #0B1711 (#0B1711) | 4.5:1 | 6.17:1 | passa |
| antes | success: ícone do botão fechar rgba(255,255,255,.4) (1.4.11) | #6D7470 (#FFFFFF a 40%) | #0B1711 (#0B1711) | 3:1 | 3.83:1 | passa |
| antes | warning: mensagem rgba(255,255,255,.55) | #989692 (#FFFFFF a 55%) | #19150C (#19150C) | 4.5:1 | 6.16:1 | passa |
| antes | warning: ícone do botão fechar rgba(255,255,255,.4) (1.4.11) | #75736D (#FFFFFF a 40%) | #19150C (#19150C) | 3:1 | 3.84:1 | passa |
| antes | info: mensagem rgba(255,255,255,.55) | #919498 (#FFFFFF a 55%) | #0B111B (#0B111B) | 4.5:1 | 6.21:1 | passa |
| antes | info: ícone do botão fechar rgba(255,255,255,.4) (1.4.11) | #6D7076 (#FFFFFF a 40%) | #0B111B (#0B111B) | 3:1 | 3.81:1 | passa |

### 6. achados da renderização

| Momento | Uso | Texto | Fundo | Alvo | Razão | Resultado |
|---|---|---|---|---:|---:|---|
| antes | text-slate-500 (intro das páginas, claroPagina) | #62748E | #F5F8FF (claroPagina) | 4.5:1 | 4.48:1 | **reprova** |
| antes | text-slate-500 (intro das páginas, claroAlt) | #62748E | #EBF1FC (claroAlt) | 4.5:1 | 4.20:1 | **reprova** |
| depois | proposta text-muted (claroPagina) | #4A6A9C | #F5F8FF (claroPagina) | 4.5:1 | 5.15:1 | passa |
| depois | proposta text-muted (claroAlt) | #4A6A9C | #EBF1FC (claroAlt) | 4.5:1 | 4.83:1 | passa |
| antes | rodapé do Footer rgba(200,230,215,.28) sobre #091530 | #3E505F | #091530 (escuroAlt) | 4.5:1 | 2.17:1 | **reprova** |
| depois | proposta: mesma cor dos links do Footer rgba(220,235,255,.72) | #A1AFC5 | #091530 (escuroAlt) | 4.5:1 | 8.14:1 | passa |
| depois | proposta: mesma cor dos links do Footer rgba(220,235,255,.72) sobre #0F2244 | #A3B3CB | #0F2244 (escuroCard) | 4.5:1 | 7.40:1 | passa |
| antes | botão branco sobre bg-teal-600 (controle-de-peso) | #FFFFFF | #009689 (tw:teal-600) | 4.5:1 | 3.67:1 | **reprova** |
| depois | proposta botão branco sobre bg-teal-700 | #FFFFFF | #00786F (tw:teal-700) | 4.5:1 | 5.36:1 | passa |
| antes | link text-teal-600 sobre bg-main (controle-de-peso) | #009689 | #F5F8FF (claroPagina) | 4.5:1 | 3.45:1 | **reprova** |
| depois | proposta link text-teal-700 sobre bg-main | #00786F | #F5F8FF (claroPagina) | 4.5:1 | 5.04:1 | passa |
| antes | pastilha text-red-600 sobre bg-red-50 (IRA) | #E7000B | #FEF2F2 (tw:red-50) | 4.5:1 | 4.36:1 | **reprova** |
| depois | proposta text-red-700 sobre bg-red-50 | #C10007 | #FEF2F2 (tw:red-50) | 4.5:1 | 5.87:1 | passa |
| antes | pastilha /ferramentas: emerald-400 sobre bg-emerald-400/10 | #00D492 | #DDF4F4 (#DDF4F4) | 4.5:1 | 1.69:1 | **reprova** |
| depois | proposta: emerald-800 sobre bg-emerald-400/10 | #006045 | #DDF4F4 (#DDF4F4) | 4.5:1 | 6.64:1 | passa |
| antes | pastilha /ferramentas: sky-400 sobre bg-sky-400/10 | #38A4F5 | #E2F0FE (#E2F0FE) | 4.5:1 | 2.33:1 | **reprova** |
| depois | proposta: sky-700 sobre bg-sky-400/10 | #00529A | #E2F0FE (#E2F0FE) | 4.5:1 | 6.78:1 | passa |
| antes | pastilha /ferramentas: amber-600 sobre bg-amber-400/10 | #E17100 | #F6F2E6 (#F6F2E6) | 4.5:1 | 2.86:1 | **reprova** |
| depois | proposta: amber-800 sobre bg-amber-400/10 | #973C00 | #F6F2E6 (#F6F2E6) | 4.5:1 | 6.33:1 | passa |
| antes | escuro: pastilha text-sky-400 sobre #203A5C (medido pela sonda) | #38A4F5 | #203A5C (#203A5C) | 4.5:1 | 4.28:1 | **reprova** |
| depois | escuro: proposta dark:text-sky-300 sobre #203A5C | #7DC4F9 | #203A5C (#203A5C) | 4.5:1 | 6.11:1 | passa |
| antes | ProductDemo: text-white/30 sobre #0C0E16 | #55565C (#FFFFFF a 30%) | #0C0E16 (#0C0E16) | 4.5:1 | 2.63:1 | **reprova** |
| depois | ProductDemo: proposta text-white/70 sobre #0C0E16 | #B6B7B9 (#FFFFFF a 70%) | #0C0E16 (#0C0E16) | 4.5:1 | 9.60:1 | passa |
| antes | ProductDemo: text-white/30 sobre #1A1C24 | #5F6066 (#FFFFFF a 30%) | #1A1C24 (#1A1C24) | 4.5:1 | 2.71:1 | **reprova** |
| depois | ProductDemo: proposta text-white/70 sobre #1A1C24 | #BABBBD (#FFFFFF a 70%) | #1A1C24 (#1A1C24) | 4.5:1 | 8.85:1 | passa |
| antes | ProductDemo: text-white/40 sobre #15161E | #737378 (#FFFFFF a 40%) | #15161E (#15161E) | 4.5:1 | 3.82:1 | **reprova** |
| depois | ProductDemo: proposta text-white/70 sobre #15161E | #B9B9BC (#FFFFFF a 70%) | #15161E (#15161E) | 4.5:1 | 9.21:1 | passa |
| antes | ProductDemo: text-white/45 sobre #1A3A6B | #8193AE (#FFFFFF a 45%) | #1A3A6B (#1A3A6B) | 4.5:1 | 3.61:1 | **reprova** |
| depois | ProductDemo: proposta text-white/70 sobre #1A3A6B | #BAC4D3 (#FFFFFF a 70%) | #1A3A6B (#1A3A6B) | 4.5:1 | 6.41:1 | passa |

### 7. Field e foco

| Momento | Uso | Texto | Fundo | Alvo | Razão | Resultado |
|---|---|---|---|---:|---:|---|
| antes | erro text-red-600 (atual) sobre claroCard | #E7000B | #FFFFFF (claroCard) | 4.5:1 | 4.77:1 | passa |
| depois | erro proposto text-red-700 sobre claroCard | #C10007 | #FFFFFF (claroCard) | 4.5:1 | 6.42:1 | passa |
| depois | borda de erro border-red-600 sobre claroCard (1.4.11) | #E7000B | #FFFFFF (claroCard) | 3:1 | 4.77:1 | passa |
| antes | borda padrão border-slate-200 sobre claroCard (1.4.11; informativo) | #E2E8F0 | #FFFFFF (claroCard) | 3:1 | 1.23:1 | **reprova** |
| antes | candidata rejeitada border-slate-400 sobre claroCard (1.4.11) | #90A1B9 | #FFFFFF (claroCard) | 3:1 | 2.63:1 | **reprova** |
| depois | borda proposta do controle border-slate-500 sobre claroCard (1.4.11) | #62748E | #FFFFFF (claroCard) | 3:1 | 4.76:1 | passa |
| depois | anel de foco brand-500 sobre claroCard | #1E4D8C | #FFFFFF (claroCard) | 3:1 | 8.42:1 | passa |
| antes | erro text-red-600 (atual) sobre claroPagina | #E7000B | #F5F8FF (claroPagina) | 4.5:1 | 4.49:1 | **reprova** |
| depois | erro proposto text-red-700 sobre claroPagina | #C10007 | #F5F8FF (claroPagina) | 4.5:1 | 6.04:1 | passa |
| depois | borda de erro border-red-600 sobre claroPagina (1.4.11) | #E7000B | #F5F8FF (claroPagina) | 3:1 | 4.49:1 | passa |
| antes | borda padrão border-slate-200 sobre claroPagina (1.4.11; informativo) | #E2E8F0 | #F5F8FF (claroPagina) | 3:1 | 1.16:1 | **reprova** |
| antes | candidata rejeitada border-slate-400 sobre claroPagina (1.4.11) | #90A1B9 | #F5F8FF (claroPagina) | 3:1 | 2.47:1 | **reprova** |
| depois | borda proposta do controle border-slate-500 sobre claroPagina (1.4.11) | #62748E | #F5F8FF (claroPagina) | 3:1 | 4.48:1 | passa |
| depois | anel de foco brand-500 sobre claroPagina | #1E4D8C | #F5F8FF (claroPagina) | 3:1 | 7.92:1 | passa |
| antes | erro dark:text-red-400 (atual) sobre escuroCard | #FF6467 | #0F2244 (escuroCard) | 4.5:1 | 5.46:1 | passa |
| depois | erro proposto dark:text-red-300 sobre escuroCard | #FFA2A2 | #0F2244 (escuroCard) | 4.5:1 | 8.21:1 | passa |
| depois | borda de erro dark:border-red-400 sobre escuroCard (1.4.11) | #FF6467 | #0F2244 (escuroCard) | 3:1 | 5.46:1 | passa |
| antes | borda padrão dark:border-white/10 sobre escuroCard (1.4.11; informativo) | #273857 (#FFFFFF a 10%) | #0F2244 (escuroCard) | 3:1 | 1.34:1 | **reprova** |
| depois | borda proposta do controle dark:border-white/40 sobre escuroCard (1.4.11) | #6F7A8F (#FFFFFF a 40%) | #0F2244 (escuroCard) | 3:1 | 3.64:1 | passa |
| depois | anel de foco gold-400 sobre escuroCard | #C8A97A | #0F2244 (escuroCard) | 3:1 | 7.06:1 | passa |
| antes | erro dark:text-red-400 (atual) sobre escuroFerramentas | #FF6467 | #0A1628 (escuroFerramentas) | 4.5:1 | 6.28:1 | passa |
| depois | erro proposto dark:text-red-300 sobre escuroFerramentas | #FFA2A2 | #0A1628 (escuroFerramentas) | 4.5:1 | 9.45:1 | passa |
| depois | borda de erro dark:border-red-400 sobre escuroFerramentas (1.4.11) | #FF6467 | #0A1628 (escuroFerramentas) | 3:1 | 6.28:1 | passa |
| antes | borda padrão dark:border-white/10 sobre escuroFerramentas (1.4.11; informativo) | #232D3E (#FFFFFF a 10%) | #0A1628 (escuroFerramentas) | 3:1 | 1.31:1 | **reprova** |
| depois | borda proposta do controle dark:border-white/40 sobre escuroFerramentas (1.4.11) | #6C737E (#FFFFFF a 40%) | #0A1628 (escuroFerramentas) | 3:1 | 3.79:1 | passa |
| depois | anel de foco gold-400 sobre escuroFerramentas | #C8A97A | #0A1628 (escuroFerramentas) | 3:1 | 8.13:1 | passa |
| antes | erro dark:text-red-400 (atual) sobre escuroPagina | #FF6467 | #0C1E3D (escuroPagina) | 4.5:1 | 5.73:1 | passa |
| depois | erro proposto dark:text-red-300 sobre escuroPagina | #FFA2A2 | #0C1E3D (escuroPagina) | 4.5:1 | 8.62:1 | passa |
| depois | borda de erro dark:border-red-400 sobre escuroPagina (1.4.11) | #FF6467 | #0C1E3D (escuroPagina) | 3:1 | 5.73:1 | passa |
| antes | borda padrão dark:border-white/10 sobre escuroPagina (1.4.11; informativo) | #243550 (#FFFFFF a 10%) | #0C1E3D (escuroPagina) | 3:1 | 1.34:1 | **reprova** |
| depois | borda proposta do controle dark:border-white/40 sobre escuroPagina (1.4.11) | #6D788B (#FFFFFF a 40%) | #0C1E3D (escuroPagina) | 3:1 | 3.71:1 | passa |
| depois | anel de foco gold-400 sobre escuroPagina | #C8A97A | #0C1E3D (escuroPagina) | 3:1 | 7.42:1 | passa |

### 8. tabela evolutiva /lab

| Momento | Uso | Texto | Fundo | Alvo | Razão | Resultado |
|---|---|---|---|---:|---:|---|
| antes | valor fora da faixa text-red-600 sobre bg-red-50/70 | #E7000B | #FEF6F6 (#FEF6F6) | 4.5:1 | 4.48:1 | **reprova** |
| depois | depois: text-red-700 sobre bg-red-50/70 | #C10007 | #FEF6F6 (#FEF6F6) | 4.5:1 | 6.03:1 | passa |
| antes | valor fora da faixa text-blue-600 sobre bg-blue-50/70 | #155DFC | #F4F9FF (#F4F9FF) | 4.5:1 | 4.96:1 | passa |
| depois | depois: text-blue-600 sobre bg-blue-50/70 | #155DFC | #F4F9FF (#F4F9FF) | 4.5:1 | 4.96:1 | passa |
| depois | anel focus-visible ring-brand-400 sobre cartão branco | #3E71B8 | #FFFFFF (claroCard) | 3:1 | 4.93:1 | passa |
| depois | anel focus-visible ring-brand-400 sobre cartão #0F2244 | #3E71B8 | #0F2244 (escuroCard) | 3:1 | 3.20:1 | passa |

## Apêndice B — Saída de `node scripts/a11y-contrast-probe.mjs http://localhost:3100 <saida.json>` (2026-12-02, exit 0)

Primeira tabela: nós de texto e reprovados por página e tema. Segunda: reprovados agregados (tema, classes vigiadas, cor do texto já composta, fundo efetivo, pior razão). Terceira: todas as ocorrências de `text-gold-400` e o resultado. "Fundo incerto" = gradiente ou imagem no caminho (pior parada usada). A sonda mede o código **atual** (antes); as propostas da seção 1 não foram aplicadas.

| Página [estado] | Tema | .dark aplicado | Nós de texto | Reprovados | Reprovados com fundo incerto |
|---|---|---|---:|---:|---:|
| / | light | false | 191 | 66 | 57 |
| /ferramentas | light | false | 100 | 30 | 4 |
| /ferramentas/estadiamento-iris | light | false | 93 | 22 | 4 |
| /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] | light | false | 107 | 36 | 4 |
| /ferramentas/calculadora-tfg | light | false | 45 | 10 | 4 |
| /ferramentas/calculadora-tfg [resultado estágio 3 com gate (gato)] | light | false | 52 | 12 | 4 |
| /ferramentas/controle-de-peso | light | false | 42 | 12 | 4 |
| /ferramentas/controle-de-peso [formulário com erro de campo] | light | false | 60 | 14 | 4 |
| /ferramentas/injuria-renal-aguda | light | false | 59 | 7 | 4 |
| /ferramentas/planilha-laboratorial | light | false | 51 | 10 | 4 |
| /ferramentas/dieta-renal | light | false | 33 | 5 | 4 |
| /ferramentas/fluidoterapia | light | false | 36 | 4 | 4 |
| /ferramentas/reposicao-eletrolitica | light | false | 36 | 4 | 4 |
| /blog | light | false | 50 | 14 | 4 |
| /blog/estadiamento-iris-doenca-renal-cronica | light | false | 87 | 10 | 4 |
| /legal/privacidade | light | false | 77 | 6 | 4 |
| /auth/login | light | false | 19 | 4 | 0 |
| /auth/cadastro | light | false | 22 | 5 | 0 |
| /auth/recuperar-senha | light | false | 15 | 3 | 2 |
| / | dark | true | 191 | 53 | 47 |
| /ferramentas | dark | true | 100 | 13 | 4 |
| /ferramentas/estadiamento-iris | dark | true | 93 | 6 | 4 |
| /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] | dark | true | 107 | 16 | 4 |
| /ferramentas/calculadora-tfg | dark | true | 45 | 8 | 4 |
| /ferramentas/calculadora-tfg [resultado estágio 3 com gate (gato)] | dark | true | 52 | 9 | 4 |
| /ferramentas/controle-de-peso | dark | true | 42 | 6 | 4 |
| /ferramentas/controle-de-peso [formulário com erro de campo] | dark | true | 60 | 11 | 4 |
| /ferramentas/injuria-renal-aguda | dark | true | 59 | 7 | 4 |
| /ferramentas/planilha-laboratorial | dark | true | 51 | 6 | 4 |
| /ferramentas/dieta-renal | dark | true | 33 | 4 | 4 |
| /ferramentas/fluidoterapia | dark | true | 36 | 4 | 4 |
| /ferramentas/reposicao-eletrolitica | dark | true | 36 | 4 | 4 |
| /blog | dark | true | 50 | 13 | 4 |
| /blog/estadiamento-iris-doenca-renal-cronica | dark | true | 87 | 4 | 4 |
| /legal/privacidade | dark | true | 77 | 5 | 4 |
| /auth/login | dark | true | 19 | 1 | 0 |
| /auth/cadastro | dark | true | 22 | 1 | 0 |
| /auth/recuperar-senha | dark | true | 15 | 2 | 1 |

| Tema | Tipo | Classes vigiadas | Texto | Fundo | Alvo | Pior razão | Ocorrências | Páginas | Observação |
|---|---|---|---|---|---:|---:|---:|---|---|
| dark | texto | (sem classe vigiada) | #3E4F5E | #091530 | 4.5:1 | 2.14:1 | 64 | /, /ferramentas, /ferramentas/estadiamento-iris, /ferramentas/estadiamento-iris [resultado estágio 3 (gato)], /ferramentas/calculadora-tfg, /ferramentas/calculadora-tfg [resultado estágio 3 com gate (gato)], /ferramentas/controle-de-peso, /ferramentas/controle-de-peso [formulário com erro de campo], /ferramentas/injuria-renal-aguda, /ferramentas/planilha-laboratorial, /ferramentas/dieta-renal, /ferramentas/fluidoterapia, /ferramentas/reposicao-eletrolitica, /blog, /blog/estadiamento-iris-doenca-renal-cronica, /legal/privacidade | fundo incerto |
| dark | texto | (sem classe vigiada) | #1E4D8C | #0F2244 | 4.5:1 | 1.87:1 | 9 | /ferramentas/calculadora-tfg, /ferramentas/calculadora-tfg [resultado estágio 3 com gate (gato)], /ferramentas/controle-de-peso [formulário com erro de campo] |  |
| dark | texto | text-white/40 | #737378 | #15161E | 4.5:1 | 3.82:1 | 8 | / | fundo incerto |
| dark | texto | dark:text-science-500 | #4F72A6 | #1D2E4B | 4.5:1 | 2.78:1 | 7 | /ferramentas |  |
| dark | texto | text-slate-400 dark:text-white/40 | #778293 | #1D2E4B | 4.5:1 | 3.50:1 | 6 | /blog |  |
| dark | texto | text-white/30 | #54565B | #0C0E16 | 4.5:1 | 2.62:1 | 4 | / | fundo incerto |
| dark | gradiente | text-gradient-brand | #1A3A6B | #0A1628 | 3:1 | 1.61:1 | 4 | /ferramentas/estadiamento-iris, /ferramentas/estadiamento-iris [resultado estágio 3 (gato)], /ferramentas/calculadora-tfg, /ferramentas/calculadora-tfg [resultado estágio 3 com gate (gato)] |  |
| dark | gradiente | text-gradient-brand | #091530 | #0A1628 | 3:1 | 1.00:1 | 4 | /ferramentas/estadiamento-iris, /ferramentas/estadiamento-iris [resultado estágio 3 (gato)], /ferramentas/calculadora-tfg, /ferramentas/calculadora-tfg [resultado estágio 3 com gate (gato)] |  |
| dark | texto | (sem classe vigiada) | #FFFFFF | #009689 | 4.5:1 | 3.67:1 | 4 | /ferramentas/controle-de-peso, /ferramentas/controle-de-peso [formulário com erro de campo] |  |
| dark | texto | (sem classe vigiada) | #7A9BC8 | #E2ECFA | 4.5:1 | 2.40:1 | 3 | / | fundo incerto |
| dark | texto | (sem classe vigiada) | #1A3A6B | #1D2E4B | 4.5:1 | 1.21:1 | 3 | /blog |  |
| dark | texto | (sem classe vigiada) | #6D818E | #061F26 | 4.5:1 | 4.21:1 | 2 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| dark | texto | (sem classe vigiada) | #7B7D87 | #221718 | 4.5:1 | 4.26:1 | 2 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| dark | texto | text-slate-400 | #90A1B9 | #FFFFFF | 4.5:1 | 2.63:1 | 2 | /ferramentas/injuria-renal-aguda |  |
| dark | texto | text-slate-400 dark:text-science-500 | #4F72A6 | #0A0A0C | 4.5:1 | 4.04:1 | 2 | /auth/login, /auth/cadastro |  |
| dark | gradiente | text-gradient-sky | #38A4F5 | #E2ECFA | 3:1 | 2.26:1 | 1 | / |  |
| dark | texto | (sem classe vigiada) | #D4E2F5 | #E2ECFA | 4.5:1 | 1.10:1 | 1 | / | fundo incerto |
| dark | texto | (sem classe vigiada) | #C8A97A | #7F8797 | 4.5:1 | 1.62:1 | 1 | / | fundo incerto |
| dark | texto | (sem classe vigiada) | #D1E4FD | #E2ECFA | 4.5:1 | 1.09:1 | 1 | / | fundo incerto |
| dark | texto | (sem classe vigiada) | #0C1E3D | #A8780A | 4.5:1 | 4.22:1 | 1 | / | fundo incerto |
| dark | texto | (sem classe vigiada) | #333430 | #A8780A | 4.5:1 | 3.20:1 | 1 | / | fundo incerto |
| dark | texto | text-white/30 | #5E6065 | #1A1C24 | 4.5:1 | 2.70:1 | 1 | / | fundo incerto |
| dark | texto | text-white/45 | #8193AE | #1A3A6B | 4.5:1 | 3.61:1 | 1 | / | fundo incerto |
| dark | texto | text-gold-400 | #C8A97A | #394C6C | 4.5:1 | 3.88:1 | 1 | / | fundo incerto |
| dark | texto | text-white/50 | #8A9AB4 | #153469 | 4.5:1 | 4.26:1 | 1 | / | fundo incerto |
| dark | texto | text-white/40 | #7385A5 | #153469 | 4.5:1 | 3.26:1 | 1 | / | fundo incerto |
| dark | texto | text-white/50 | #9495B4 | #282B69 | 4.5:1 | 4.40:1 | 1 | / | fundo incerto |
| dark | texto | text-white/40 | #7E80A5 | #282B69 | 4.5:1 | 3.37:1 | 1 | / | fundo incerto |
| dark | texto | text-white/50 | #86A0A7 | #0C414F | 4.5:1 | 4.03:1 | 1 | / | fundo incerto |
| dark | texto | text-white/40 | #6D8D95 | #0C414F | 4.5:1 | 3.13:1 | 1 | / | fundo incerto |
| dark | texto | text-gold-400 | #C8A97A | #5A3C51 | 4.5:1 | 4.28:1 | 1 | / | fundo incerto |
| dark | texto | text-white/40 | #8C7A91 | #3F2147 | 4.5:1 | 3.49:1 | 1 | / | fundo incerto |
| dark | texto | text-gold-400 | #C8A97A | #325566 | 4.5:1 | 3.58:1 | 1 | / | fundo incerto |
| dark | texto | text-white/50 | #86A0B1 | #0C4062 | 4.5:1 | 3.99:1 | 1 | / | fundo incerto |
| dark | texto | text-white/40 | #6D8CA1 | #0C4062 | 4.5:1 | 3.07:1 | 1 | / | fundo incerto |
| dark | texto | text-gold-400 | #C8A97A | #5A5043 | 4.5:1 | 3.53:1 | 1 | / | fundo incerto |
| dark | texto | text-white/50 | #9F9D9B | #3F3A36 | 4.5:1 | 4.16:1 | 1 | / | fundo incerto |
| dark | texto | text-white/40 | #8C8986 | #3F3A36 | 4.5:1 | 3.23:1 | 1 | / | fundo incerto |
| dark | texto | text-gold-400 | #C8A97A | #525356 | 4.5:1 | 3.45:1 | 1 | / | fundo incerto |
| dark | texto | text-white/50 | #9A9EA7 | #343D4E | 4.5:1 | 4.07:1 | 1 | / | fundo incerto |
| dark | texto | text-white/40 | #858B95 | #343D4E | 4.5:1 | 3.18:1 | 1 | / | fundo incerto |
| dark | texto | text-gold-400 | #C8A97A | #59405C | 4.5:1 | 4.07:1 | 1 | / | fundo incerto |
| dark | texto | text-white/50 | #9E92AA | #3D2555 | 4.5:1 | 4.48:1 | 1 | / | fundo incerto |
| dark | texto | text-white/40 | #8B7C99 | #3D2555 | 4.5:1 | 3.41:1 | 1 | / | fundo incerto |
| dark | texto | (sem classe vigiada) | #1A3A6B | #0F2244 | 4.5:1 | 1.40:1 | 1 | / |  |
| dark | texto | (sem classe vigiada) | #0068BF | #0F2244 | 4.5:1 | 2.80:1 | 1 | / |  |
| dark | texto | (sem classe vigiada) | #8E7020 | #FAF7F2 | 4.5:1 | 4.38:1 | 1 | / |  |
| dark | texto | (sem classe vigiada) | #8E7020 | #0F2244 | 4.5:1 | 3.37:1 | 1 | / |  |
| dark | texto | (sem classe vigiada) | #617594 | #0C1E3D | 4.5:1 | 3.53:1 | 1 | / |  |
| dark | texto | (sem classe vigiada) | #38A4F5 | #203A5C | 4.5:1 | 4.28:1 | 1 | /ferramentas |  |
| dark | texto | text-science-500 | #4F72A6 | #0C1E3D | 4.5:1 | 3.38:1 | 1 | /ferramentas |  |
| dark | texto | (sem classe vigiada) | #559A83 | #053F37 | 4.5:1 | 3.57:1 | 1 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| dark | texto | text-slate-400 dark:text-science-400 | #405D77 | #061F26 | 4.5:1 | 2.48:1 | 1 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| dark | texto | (sem classe vigiada) | #A68C4C | #4E3113 | 4.5:1 | 3.65:1 | 1 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| dark | texto | text-slate-400 dark:text-science-400 | #4E5970 | #221718 | 4.5:1 | 2.48:1 | 1 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| dark | texto | (sem classe vigiada) | #B4878D | #442434 | 4.5:1 | 4.39:1 | 1 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| dark | texto | text-slate-400 dark:text-science-400 | #526B8C | #162233 | 4.5:1 | 2.93:1 | 1 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| dark | texto | (sem classe vigiada) | #FFFFFF | #FF6900 | 4.5:1 | 2.89:1 | 1 | /ferramentas/calculadora-tfg [resultado estágio 3 com gate (gato)] |  |
| dark | texto | (sem classe vigiada) | #E7000B | #FEF2F2 | 4.5:1 | 4.36:1 | 1 | /ferramentas/injuria-renal-aguda |  |
| dark | gradiente | text-gradient-brand | #1A3A6B | #0C1E3D | 3:1 | 1.47:1 | 1 | /ferramentas/planilha-laboratorial |  |
| dark | gradiente | text-gradient-brand | #091530 | #0C1E3D | 3:1 | 1.09:1 | 1 | /ferramentas/planilha-laboratorial |  |
| dark | texto | (sem classe vigiada) | #1A3A6B | #0C1E3D | 4.5:1 | 1.47:1 | 1 | /legal/privacidade |  |
| dark | texto | text-slate-400 dark:text-science-500 | #4F72A6 | #0C1E3D | 4.5:1 | 3.38:1 | 1 | /auth/recuperar-senha | fundo incerto |
| dark | texto | (sem classe vigiada) | #8FA6C6 | #1E4D8C | 4.5:1 | 3.38:1 | 1 | /auth/recuperar-senha |  |
| light | texto | (sem classe vigiada) | #3E4F5E | #091530 | 4.5:1 | 2.14:1 | 64 | /, /ferramentas, /ferramentas/estadiamento-iris, /ferramentas/estadiamento-iris [resultado estágio 3 (gato)], /ferramentas/calculadora-tfg, /ferramentas/calculadora-tfg [resultado estágio 3 com gate (gato)], /ferramentas/controle-de-peso, /ferramentas/controle-de-peso [formulário com erro de campo], /ferramentas/injuria-renal-aguda, /ferramentas/planilha-laboratorial, /ferramentas/dieta-renal, /ferramentas/fluidoterapia, /ferramentas/reposicao-eletrolitica, /blog, /blog/estadiamento-iris-doenca-renal-cronica, /legal/privacidade | fundo incerto |
| light | texto | text-slate-400 dark:text-science-400 | #90A1B9 | #FFFFFF | 4.5:1 | 2.63:1 | 35 | /ferramentas/estadiamento-iris, /ferramentas/estadiamento-iris [resultado estágio 3 (gato)], /ferramentas/calculadora-tfg, /ferramentas/calculadora-tfg [resultado estágio 3 com gate (gato)], /ferramentas/controle-de-peso [formulário com erro de campo] |  |
| light | texto | (sem classe vigiada) | #62748E | #F5F8FF | 4.5:1 | 4.48:1 | 16 | /ferramentas, /ferramentas/estadiamento-iris, /ferramentas/estadiamento-iris [resultado estágio 3 (gato)], /ferramentas/calculadora-tfg, /ferramentas/calculadora-tfg [resultado estágio 3 com gate (gato)], /ferramentas/controle-de-peso, /ferramentas/controle-de-peso [formulário com erro de campo], /ferramentas/planilha-laboratorial, /ferramentas/dieta-renal, /blog, /blog/estadiamento-iris-doenca-renal-cronica |  |
| light | texto | text-slate-400 dark:text-science-400 | #90A1B9 | #F5F8FF | 4.5:1 | 2.47:1 | 11 | /ferramentas/estadiamento-iris, /ferramentas/estadiamento-iris [resultado estágio 3 (gato)], /ferramentas/calculadora-tfg, /ferramentas/calculadora-tfg [resultado estágio 3 com gate (gato)], /ferramentas/controle-de-peso, /ferramentas/controle-de-peso [formulário com erro de campo], /ferramentas/planilha-laboratorial, /auth/recuperar-senha | fundo incerto |
| light | texto | text-white/40 | #737378 | #15161E | 4.5:1 | 3.82:1 | 8 | / | fundo incerto |
| light | texto | dark:text-science-500 | #62748E | #F6F8FF | 4.5:1 | 4.49:1 | 7 | /ferramentas |  |
| light | texto | text-gold-400 | #C8A97A | #F6F8FF | 4.5:1 | 2.10:1 | 7 | /ferramentas |  |
| light | texto | text-slate-400 dark:text-white/40 | #90A1B9 | #F6F8FF | 4.5:1 | 2.48:1 | 6 | /blog |  |
| light | texto | (sem classe vigiada) | #7A9BC8 | #EBF1FC | 4.5:1 | 2.52:1 | 5 | / | fundo incerto |
| light | texto | (sem classe vigiada) | #62748E | #F6F8FF | 4.5:1 | 4.49:1 | 5 | /blog, /auth/login, /auth/cadastro |  |
| light | texto | text-white/30 | #54565B | #0C0E16 | 4.5:1 | 2.62:1 | 4 | / | fundo incerto |
| light | texto | (sem classe vigiada) | #FFFFFF | #009689 | 4.5:1 | 3.67:1 | 4 | /ferramentas/controle-de-peso, /ferramentas/controle-de-peso [formulário com erro de campo] |  |
| light | texto | text-slate-400 | #90A1B9 | #FFFFFF | 4.5:1 | 2.63:1 | 4 | /ferramentas/controle-de-peso, /ferramentas/injuria-renal-aguda, /auth/login |  |
| light | texto | text-slate-400 dark:text-science-300 | #90A1B9 | #F5F8FF | 4.5:1 | 2.47:1 | 4 | /blog/estadiamento-iris-doenca-renal-cronica, /auth/cadastro |  |
| light | texto | (sem classe vigiada) | #7A9BC8 | #E2ECFA | 4.5:1 | 2.40:1 | 3 | / | fundo incerto |
| light | texto | (sem classe vigiada) | #4F72A6 | #EBF1FC | 4.5:1 | 4.32:1 | 3 | / | fundo incerto |
| light | texto | (sem classe vigiada) | #7A9BC8 | #FFFFFF | 4.5:1 | 2.86:1 | 3 | / |  |
| light | texto | (sem classe vigiada) | #E17100 | #F7F2E5 | 4.5:1 | 2.86:1 | 3 | /ferramentas |  |
| light | texto | text-slate-400 dark:text-science-400 | #90A1B9 | #F8FAFC | 4.5:1 | 2.51:1 | 3 | /ferramentas/planilha-laboratorial |  |
| light | texto | text-slate-400 dark:text-science-500 | #90A1B9 | #F5F8FF | 4.5:1 | 2.47:1 | 3 | /auth/login, /auth/cadastro, /auth/recuperar-senha | fundo incerto |
| light | texto | (sem classe vigiada) | #00D492 | #DDF4F4 | 4.5:1 | 1.69:1 | 2 | /ferramentas |  |
| light | texto | dark:text-gold-400 | #009689 | #F5F8FF | 4.5:1 | 3.45:1 | 2 | /ferramentas/controle-de-peso, /ferramentas/controle-de-peso [formulário com erro de campo] |  |
| light | texto | dark:text-slate-300 | #62748E | #F5F8FF | 4.5:1 | 4.48:1 | 2 | /legal/privacidade |  |
| light | texto | text-slate-400 dark:text-science-300 | #90A1B9 | #F6F8FF | 4.5:1 | 2.48:1 | 2 | /auth/cadastro |  |
| light | gradiente | text-gradient-sky | #38A4F5 | #E2ECFA | 3:1 | 2.26:1 | 1 | / |  |
| light | texto | (sem classe vigiada) | #D4E2F5 | #E2ECFA | 4.5:1 | 1.10:1 | 1 | / | fundo incerto |
| light | texto | (sem classe vigiada) | #C8A97A | #7F8797 | 4.5:1 | 1.62:1 | 1 | / | fundo incerto |
| light | texto | (sem classe vigiada) | #D1E4FD | #E2ECFA | 4.5:1 | 1.09:1 | 1 | / | fundo incerto |
| light | texto | (sem classe vigiada) | #0C1E3D | #A8780A | 4.5:1 | 4.22:1 | 1 | / | fundo incerto |
| light | texto | (sem classe vigiada) | #333430 | #A8780A | 4.5:1 | 3.20:1 | 1 | / | fundo incerto |
| light | texto | text-science-500 | #4F72A6 | #EBF1FC | 4.5:1 | 4.32:1 | 1 | / | fundo incerto |
| light | texto | text-white/30 | #5E6065 | #1A1C24 | 4.5:1 | 2.70:1 | 1 | / | fundo incerto |
| light | texto | text-white/45 | #8193AE | #1A3A6B | 4.5:1 | 3.61:1 | 1 | / | fundo incerto |
| light | texto | text-gold-400 | #C8A97A | #394C6C | 4.5:1 | 3.88:1 | 1 | / | fundo incerto |
| light | texto | text-white/50 | #8A9AB4 | #153469 | 4.5:1 | 4.26:1 | 1 | / | fundo incerto |
| light | texto | text-white/40 | #7385A5 | #153469 | 4.5:1 | 3.26:1 | 1 | / | fundo incerto |
| light | texto | text-white/50 | #9495B4 | #282B69 | 4.5:1 | 4.40:1 | 1 | / | fundo incerto |
| light | texto | text-white/40 | #7E80A5 | #282B69 | 4.5:1 | 3.37:1 | 1 | / | fundo incerto |
| light | texto | text-white/50 | #86A0A7 | #0C414F | 4.5:1 | 4.03:1 | 1 | / | fundo incerto |
| light | texto | text-white/40 | #6D8D95 | #0C414F | 4.5:1 | 3.13:1 | 1 | / | fundo incerto |
| light | texto | text-gold-400 | #C8A97A | #5A3C51 | 4.5:1 | 4.28:1 | 1 | / | fundo incerto |
| light | texto | text-white/40 | #8C7A91 | #3F2147 | 4.5:1 | 3.49:1 | 1 | / | fundo incerto |
| light | texto | text-gold-400 | #C8A97A | #325566 | 4.5:1 | 3.58:1 | 1 | / | fundo incerto |
| light | texto | text-white/50 | #86A0B1 | #0C4062 | 4.5:1 | 3.99:1 | 1 | / | fundo incerto |
| light | texto | text-white/40 | #6D8CA1 | #0C4062 | 4.5:1 | 3.07:1 | 1 | / | fundo incerto |
| light | texto | text-gold-400 | #C8A97A | #5A5043 | 4.5:1 | 3.53:1 | 1 | / | fundo incerto |
| light | texto | text-white/50 | #9F9D9B | #3F3A36 | 4.5:1 | 4.16:1 | 1 | / | fundo incerto |
| light | texto | text-white/40 | #8C8986 | #3F3A36 | 4.5:1 | 3.23:1 | 1 | / | fundo incerto |
| light | texto | text-gold-400 | #C8A97A | #525356 | 4.5:1 | 3.45:1 | 1 | / | fundo incerto |
| light | texto | text-white/50 | #9A9EA7 | #343D4E | 4.5:1 | 4.07:1 | 1 | / | fundo incerto |
| light | texto | text-white/40 | #858B95 | #343D4E | 4.5:1 | 3.18:1 | 1 | / | fundo incerto |
| light | texto | text-gold-400 | #C8A97A | #59405C | 4.5:1 | 4.07:1 | 1 | / | fundo incerto |
| light | texto | text-white/50 | #9E92AA | #3D2555 | 4.5:1 | 4.48:1 | 1 | / | fundo incerto |
| light | texto | text-white/40 | #8B7C99 | #3D2555 | 4.5:1 | 3.41:1 | 1 | / | fundo incerto |
| light | texto | (sem classe vigiada) | #899EBB | #2A3955 | 4.5:1 | 4.23:1 | 1 | / | fundo incerto |
| light | texto | (sem classe vigiada) | #8E7020 | #FAF7F2 | 4.5:1 | 4.38:1 | 1 | / |  |
| light | texto | (sem classe vigiada) | #FFFFFF | #F5F8FF | 3:1 | 1.06:1 | 1 | / |  |
| light | texto | (sem classe vigiada) | #C8A97A | #F5F8FF | 3:1 | 2.10:1 | 1 | / |  |
| light | texto | (sem classe vigiada) | #C8A97A | #F5F8FF | 4.5:1 | 2.10:1 | 1 | / |  |
| light | texto | (sem classe vigiada) | #E1EDFF | #F5F8FF | 4.5:1 | 1.11:1 | 1 | / |  |
| light | texto | text-gold-400 | #C8A97A | #F0F0F1 | 4.5:1 | 1.96:1 | 1 | /ferramentas |  |
| light | texto | (sem classe vigiada) | #38A4F5 | #E3F0FE | 4.5:1 | 2.33:1 | 1 | /ferramentas |  |
| light | texto | text-gold-400 | #C8A97A | #F1F0F1 | 4.5:1 | 1.96:1 | 1 | /ferramentas |  |
| light | texto | (sem classe vigiada) | #748194 | #E2E8F0 | 4.5:1 | 3.21:1 | 1 | /ferramentas |  |
| light | texto | (sem classe vigiada) | #8E9CB0 | #F5F8FF | 4.5:1 | 2.62:1 | 1 | /ferramentas |  |
| light | texto | text-gold-400 | #C8A97A | #F5F8FF | 4.5:1 | 2.10:1 | 1 | /ferramentas |  |
| light | texto | text-slate-400 dark:text-science-400 | #90A1B9 | #F6F9FD | 4.5:1 | 2.49:1 | 1 | /ferramentas/estadiamento-iris |  |
| light | texto | text-slate-400 dark:text-science-300 | #90A1B9 | #FFF7ED | 4.5:1 | 2.48:1 | 1 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| light | texto | (sem classe vigiada) | #68AD95 | #D0FAE5 | 4.5:1 | 2.31:1 | 1 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| light | texto | (sem classe vigiada) | #7E8A90 | #ECFDF5 | 4.5:1 | 3.36:1 | 1 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| light | texto | (sem classe vigiada) | #A7B9C2 | #ECFDF5 | 4.5:1 | 1.92:1 | 1 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| light | texto | text-slate-400 dark:text-science-400 | #BECFD7 | #ECFDF5 | 4.5:1 | 1.52:1 | 1 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| light | texto | (sem classe vigiada) | #99A9B1 | #ECFDF5 | 4.5:1 | 2.30:1 | 1 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| light | texto | (sem classe vigiada) | #CB9863 | #FEF3C6 | 4.5:1 | 2.30:1 | 1 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| light | texto | (sem classe vigiada) | #87898B | #FFFBEB | 4.5:1 | 3.39:1 | 1 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| light | texto | (sem classe vigiada) | #B1B8BD | #FFFBEB | 4.5:1 | 1.94:1 | 1 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| light | texto | text-slate-400 dark:text-science-400 | #C8CED2 | #FFFBEB | 4.5:1 | 1.53:1 | 1 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| light | texto | (sem classe vigiada) | #A2A8AC | #FFFBEB | 4.5:1 | 2.32:1 | 1 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| light | texto | (sem classe vigiada) | #62748E | #FFF7ED | 4.5:1 | 4.49:1 | 1 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| light | texto | text-slate-400 dark:text-science-400 | #90A1B9 | #FFF7ED | 4.5:1 | 2.48:1 | 1 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| light | texto | (sem classe vigiada) | #C55F65 | #FFE2E2 | 4.5:1 | 3.31:1 | 1 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| light | texto | (sem classe vigiada) | #9EAABA | #F8FAFC | 4.5:1 | 2.25:1 | 1 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| light | texto | text-slate-400 dark:text-science-400 | #BAC5D4 | #F8FAFC | 4.5:1 | 1.67:1 | 1 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| light | texto | (sem classe vigiada) | #8D97A6 | #F8FAFC | 4.5:1 | 2.82:1 | 1 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| light | texto | dark:text-science-300 | #62748E | #FFE2E2 | 4.5:1 | 3.91:1 | 1 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| light | texto | dark:text-science-300 | #62748E | #FFEDD4 | 4.5:1 | 4.16:1 | 1 | /ferramentas/estadiamento-iris [resultado estágio 3 (gato)] |  |
| light | texto | (sem classe vigiada) | #FFFFFF | #FF6900 | 4.5:1 | 2.89:1 | 1 | /ferramentas/calculadora-tfg [resultado estágio 3 com gate (gato)] |  |
| light | texto | (sem classe vigiada) | #BC6A47 | #FFF7ED | 4.5:1 | 3.74:1 | 1 | /ferramentas/calculadora-tfg [resultado estágio 3 com gate (gato)] |  |
| light | texto | (sem classe vigiada) | #E7000B | #FEF2F2 | 4.5:1 | 4.36:1 | 1 | /ferramentas/injuria-renal-aguda |  |
| light | texto | (sem classe vigiada) | #7A9BC8 | #F5F8FF | 4.5:1 | 2.69:1 | 1 | /blog/estadiamento-iris-doenca-renal-cronica |  |
| light | texto | text-slate-400 | #90A1B9 | #F5F8FF | 4.5:1 | 2.47:1 | 1 | /auth/login |  |
| light | texto | (sem classe vigiada) | #8FA6C6 | #1E4D8C | 4.5:1 | 3.38:1 | 1 | /auth/recuperar-senha |  |

| Tema | Página | Classe | Texto | Fundo | Razão | Alvo | Resultado |
|---|---|---|---|---|---:|---:|---|
| light | / | text-gold-400/80 | #A59070 | #1A2B48 | 4.60:1 | 4.5:1 | passa (aria-hidden) |
| light | / | text-gold-400 | #C8A97A | #2E2926 | 6.44:1 | 4.5:1 | passa |
| light | / | text-gold-400 | #C8A97A | #15161E | 8.08:1 | 4.5:1 | passa |
| light | / | text-gold-400 | #C8A97A | #394C6C | 3.88:1 | 4.5:1 | **reprova** |
| light | / | text-gold-400 | #C8A97A | #5A3C51 | 4.28:1 | 4.5:1 | **reprova** |
| light | / | text-gold-400 | #C8A97A | #325566 | 3.58:1 | 4.5:1 | **reprova** |
| light | / | text-gold-400 | #C8A97A | #5A5043 | 3.53:1 | 4.5:1 | **reprova** |
| light | / | text-gold-400 | #C8A97A | #525356 | 3.45:1 | 4.5:1 | **reprova** |
| light | / | text-gold-400 | #C8A97A | #59405C | 4.07:1 | 4.5:1 | **reprova** |
| light | / | text-gold-400/80 | #A38E6F | #0F2244 | 4.99:1 | 4.5:1 | passa (aria-hidden) |
| light | /ferramentas | text-gold-400/80 | #A59070 | #1A2B48 | 4.60:1 | 4.5:1 | passa (aria-hidden) |
| light | /ferramentas | text-gold-400 | #C8A97A | #F0F0F1 | 1.96:1 | 4.5:1 | **reprova** |
| light | /ferramentas | text-gold-400 | #C8A97A | #F6F8FF | 2.10:1 | 4.5:1 | **reprova** |
| light | /ferramentas | text-gold-400 | #C8A97A | #F1F0F1 | 1.96:1 | 4.5:1 | **reprova** |
| light | /ferramentas | text-gold-400 | #C8A97A | #F5F8FF | 2.10:1 | 4.5:1 | **reprova** |
| light | /ferramentas | text-gold-400/80 | #A38E6F | #0F2244 | 4.99:1 | 4.5:1 | passa (aria-hidden) |
| light | /ferramentas/estadiamento-iris | text-gold-400/80 | #A59070 | #1A2B48 | 4.60:1 | 4.5:1 | passa (aria-hidden) |
| light | /ferramentas/estadiamento-iris | text-gold-400/80 | #A38E6F | #0F2244 | 4.99:1 | 4.5:1 | passa (aria-hidden) |
| light | /ferramentas/calculadora-tfg | text-gold-400/80 | #A59070 | #1A2B48 | 4.60:1 | 4.5:1 | passa (aria-hidden) |
| light | /ferramentas/calculadora-tfg | text-gold-400/80 | #A38E6F | #0F2244 | 4.99:1 | 4.5:1 | passa (aria-hidden) |
| light | /ferramentas/controle-de-peso | text-gold-400/80 | #A59070 | #1A2B48 | 4.60:1 | 4.5:1 | passa (aria-hidden) |
| light | /ferramentas/controle-de-peso | text-gold-400/80 | #A38E6F | #0F2244 | 4.99:1 | 4.5:1 | passa (aria-hidden) |
| light | /ferramentas/controle-de-peso | text-gold-400/80 | #A38E6F | #112241 | 5.01:1 | 4.5:1 | passa (aria-hidden) |
| light | /ferramentas/injuria-renal-aguda | text-gold-400/80 | #A59070 | #1A2B48 | 4.60:1 | 4.5:1 | passa (aria-hidden) |
| light | /ferramentas/injuria-renal-aguda | text-gold-400/80 | #A38E6F | #0F2244 | 4.99:1 | 4.5:1 | passa (aria-hidden) |
| light | /ferramentas/planilha-laboratorial | text-gold-400/80 | #A59070 | #1A2B48 | 4.60:1 | 4.5:1 | passa (aria-hidden) |
| light | /ferramentas/planilha-laboratorial | text-gold-400/80 | #A38E6F | #0F2244 | 4.99:1 | 4.5:1 | passa (aria-hidden) |
| light | /ferramentas/dieta-renal | text-gold-400/80 | #A59070 | #1A2B48 | 4.60:1 | 4.5:1 | passa (aria-hidden) |
| light | /ferramentas/dieta-renal | text-gold-400/80 | #A38E6F | #0F2244 | 4.99:1 | 4.5:1 | passa (aria-hidden) |
| light | /ferramentas/fluidoterapia | text-gold-400/80 | #A59070 | #1A2B48 | 4.60:1 | 4.5:1 | passa (aria-hidden) |
| light | /ferramentas/fluidoterapia | text-gold-400/80 | #A38E6F | #0F2244 | 4.99:1 | 4.5:1 | passa (aria-hidden) |
| light | /ferramentas/reposicao-eletrolitica | text-gold-400/80 | #A59070 | #1A2B48 | 4.60:1 | 4.5:1 | passa (aria-hidden) |
| light | /ferramentas/reposicao-eletrolitica | text-gold-400/80 | #A38E6F | #0F2244 | 4.99:1 | 4.5:1 | passa (aria-hidden) |
| light | /blog | text-gold-400/80 | #A59070 | #1A2B48 | 4.60:1 | 4.5:1 | passa (aria-hidden) |
| light | /blog | text-gold-400/80 | #A38E6F | #0F2244 | 4.99:1 | 4.5:1 | passa (aria-hidden) |
| light | /blog/estadiamento-iris-doenca-renal-cronica | text-gold-400/80 | #A59070 | #1A2B48 | 4.60:1 | 4.5:1 | passa (aria-hidden) |
| light | /blog/estadiamento-iris-doenca-renal-cronica | text-gold-400/80 | #A38E6F | #0F2244 | 4.99:1 | 4.5:1 | passa (aria-hidden) |
| light | /legal/privacidade | text-gold-400/80 | #A59070 | #1A2B48 | 4.60:1 | 4.5:1 | passa (aria-hidden) |
| light | /legal/privacidade | text-gold-400/80 | #A38E6F | #0F2244 | 4.99:1 | 4.5:1 | passa (aria-hidden) |
| dark | / | text-gold-400/80 | #A28D6E | #0C1E3D | 5.18:1 | 4.5:1 | passa (aria-hidden) |
| dark | / | text-gold-400 | #C8A97A | #2E2926 | 6.44:1 | 4.5:1 | passa |
| dark | / | text-gold-400 | #C8A97A | #15161E | 8.08:1 | 4.5:1 | passa |
| dark | / | text-gold-400 | #C8A97A | #394C6C | 3.88:1 | 4.5:1 | **reprova** |
| dark | / | text-gold-400 | #C8A97A | #5A3C51 | 4.28:1 | 4.5:1 | **reprova** |
| dark | / | text-gold-400 | #C8A97A | #325566 | 3.58:1 | 4.5:1 | **reprova** |
| dark | / | text-gold-400 | #C8A97A | #5A5043 | 3.53:1 | 4.5:1 | **reprova** |
| dark | / | text-gold-400 | #C8A97A | #525356 | 3.45:1 | 4.5:1 | **reprova** |
| dark | / | text-gold-400 | #C8A97A | #59405C | 4.07:1 | 4.5:1 | **reprova** |
| dark | / | text-gold-400/80 | #A38E6F | #0F2244 | 4.99:1 | 4.5:1 | passa (aria-hidden) |
| dark | /ferramentas | text-gold-400/80 | #A28D6E | #0C1E3D | 5.18:1 | 4.5:1 | passa (aria-hidden) |
| dark | /ferramentas | text-gold-400 | #C8A97A | #1F2C43 | 6.28:1 | 4.5:1 | passa |
| dark | /ferramentas | text-gold-400 | #C8A97A | #1D2E4B | 6.09:1 | 4.5:1 | passa |
| dark | /ferramentas | text-gold-400 | #C8A97A | #2E3A4F | 5.13:1 | 4.5:1 | passa |
| dark | /ferramentas | text-gold-400 | #C8A97A | #0C1E3D | 7.42:1 | 4.5:1 | passa |
| dark | /ferramentas | text-gold-400/80 | #A38E6F | #0F2244 | 4.99:1 | 4.5:1 | passa (aria-hidden) |
| dark | /ferramentas/estadiamento-iris | text-gold-400/80 | #A28D6E | #0C1E3D | 5.18:1 | 4.5:1 | passa (aria-hidden) |
| dark | /ferramentas/estadiamento-iris | text-gold-400/80 | #A38E6F | #0F2244 | 4.99:1 | 4.5:1 | passa (aria-hidden) |
| dark | /ferramentas/calculadora-tfg | text-gold-400/80 | #A28D6E | #0C1E3D | 5.18:1 | 4.5:1 | passa (aria-hidden) |
| dark | /ferramentas/calculadora-tfg | text-gold-400/80 | #A38E6F | #0F2244 | 4.99:1 | 4.5:1 | passa (aria-hidden) |
| dark | /ferramentas/controle-de-peso | text-gold-400/80 | #A28D6E | #0C1E3D | 5.18:1 | 4.5:1 | passa (aria-hidden) |
| dark | /ferramentas/controle-de-peso | text-gold-400/80 | #A38E6F | #0F2244 | 4.99:1 | 4.5:1 | passa (aria-hidden) |
| dark | /ferramentas/injuria-renal-aguda | text-gold-400/80 | #A28D6E | #0C1E3D | 5.18:1 | 4.5:1 | passa (aria-hidden) |
| dark | /ferramentas/injuria-renal-aguda | text-gold-400/80 | #A38E6F | #0F2244 | 4.99:1 | 4.5:1 | passa (aria-hidden) |
| dark | /ferramentas/planilha-laboratorial | text-gold-400/80 | #A28D6E | #0C1E3D | 5.18:1 | 4.5:1 | passa (aria-hidden) |
| dark | /ferramentas/planilha-laboratorial | text-gold-400/80 | #A38E6F | #0F2244 | 4.99:1 | 4.5:1 | passa (aria-hidden) |
| dark | /ferramentas/dieta-renal | text-gold-400/80 | #A28D6E | #0C1E3D | 5.18:1 | 4.5:1 | passa (aria-hidden) |
| dark | /ferramentas/dieta-renal | text-gold-400/80 | #A38E6F | #0F2244 | 4.99:1 | 4.5:1 | passa (aria-hidden) |
| dark | /ferramentas/fluidoterapia | text-gold-400/80 | #A28D6E | #0C1E3D | 5.18:1 | 4.5:1 | passa (aria-hidden) |
| dark | /ferramentas/fluidoterapia | text-gold-400/80 | #A38E6F | #0F2244 | 4.99:1 | 4.5:1 | passa (aria-hidden) |
| dark | /ferramentas/reposicao-eletrolitica | text-gold-400/80 | #A28D6E | #0C1E3D | 5.18:1 | 4.5:1 | passa (aria-hidden) |
| dark | /ferramentas/reposicao-eletrolitica | text-gold-400/80 | #A38E6F | #0F2244 | 4.99:1 | 4.5:1 | passa (aria-hidden) |
| dark | /blog | text-gold-400/80 | #A28D6E | #0C1E3D | 5.18:1 | 4.5:1 | passa (aria-hidden) |
| dark | /blog | text-gold-400/80 | #A38E6F | #0F2244 | 4.99:1 | 4.5:1 | passa (aria-hidden) |
| dark | /blog/estadiamento-iris-doenca-renal-cronica | text-gold-400/80 | #A28D6E | #0C1E3D | 5.18:1 | 4.5:1 | passa (aria-hidden) |
| dark | /blog/estadiamento-iris-doenca-renal-cronica | text-gold-400/80 | #A38E6F | #0F2244 | 4.99:1 | 4.5:1 | passa (aria-hidden) |
| dark | /legal/privacidade | text-gold-400/80 | #A28D6E | #0C1E3D | 5.18:1 | 4.5:1 | passa (aria-hidden) |
| dark | /legal/privacidade | text-gold-400/80 | #A38E6F | #0F2244 | 4.99:1 | 4.5:1 | passa (aria-hidden) |
