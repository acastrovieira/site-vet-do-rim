# Especificação de contraste, tokens e componente `Field` (ITER-005, Onda 0a)

**Story:** [`ITER-005`](../stories/ITER-005.acessibilidade-e-ux.md) · **ACs cobertos:** AC1 (a) a (d); decisões D2 (parte do @ux) e D5 · **Autor:** @ux-design-expert (Uma), com o olhar do squad design-chief · **Data:** 2026-12-02 · **Base:** branch `claude/great-euler-fw4v1w`, `HEAD` `c31839a` (código igual ao `a67c640` da story; os commits seguintes só mudam a story) · **Alvo:** WCAG 2.1 AA.

Este documento é a especificação que o @dev implementa nas Ondas 1 a 4. Não altera código. Onde a story não fecha uma escolha, a decisão aparece como **decisão do @ux** com o motivo; a lista completa está na seção 10. O que depende do @po está na seção 10.2.

---

## 1. Método de medição

- **Fórmula:** razão de contraste WCAG 2.x, `(L1 + 0,05) / (L2 + 0,05)`, com luminância relativa `L = 0,2126 R + 0,7152 G + 0,0722 B` sobre os canais linearizados (`c ≤ 0,04045 ? c/12,92 : ((c + 0,055)/1,055)^2,4`). Os valores são **truncados** em duas casas (4,499 vira 4,49, nunca 4,50).
- **Limiares:** 4,5:1 para texto normal; 3:1 para texto grande (≥ 24 px, ou ≥ 18,66 px em negrito) e para componentes de interface e objetos gráficos (1.4.11). Texto em negrito de 18 a 20 px (`text-lg`, `text-xl` dos círculos numerados) **não** é texto grande: vale 4,5:1.
- **Origem das cores:** os hex de `web/src/app/globals.css` (`@theme`, `:root`, `.dark`, gradientes) e a paleta do Tailwind **instalada** (`tailwindcss` 4.3.0, `node_modules/tailwindcss/theme.css`). A paleta do Tailwind v4 é definida em OKLCH; a conversão para sRGB segue o CSS Color 4 (OKLab → sRGB linear → sRGB codificado) com **recorte** ao gamut sRGB, que é o que uma tela sRGB mostra. Os valores obtidos coincidem com os hex de referência publicados pelo Tailwind v4 (ex.: `slate-400` = `#90A1B9`, `emerald-500` = `#00BC7D`).
- **Atenção à diferença com a story:** a story calculou com os hex do Tailwind **v3** (`slate-400` = `#94A3B8`, `emerald-500` = `#10B981`). O projeto usa v4; por isso `text-slate-400` sobre branco mede **2,63** aqui (a story diz 2,56) e os círculos numerados medem **2,13 a 3,80** (a story diz 2,15 a 3,76). Os vereditos não mudam; os números desta especificação substituem os da story.
- **Fundos compostos:** camadas semitransparentes (`bg-white/5`, `bg-gold-400/10`, `opacity-60`) foram compostas em sRGB codificado, camada por camada, sobre o fundo real da página, como o navegador pinta. Para `opacity-*` num cartão inteiro, texto e fundo foram compostos com o mesmo alfa sobre o fundo da página.
- **Gradientes de texto:** interpolação linear em sRGB (padrão do CSS para cores legadas), **201 amostras** ao longo do gradiente; o veredito usa a **menor** razão entre a amostra e o fundo. Isso cobre o caso que o axe devolve como "incompleto" (`background-clip: text`).
- **Ferramenta:** script Node escrito para esta onda, fora do repositório (scratchpad da sessão). Todo número das tabelas abaixo saiu dele. O núcleo do cálculo está no Apêndice A, para o @dev reproduzir no teste do AC6.
- **Limite:** a cascata proposta (seção 3) foi compilada com o Tailwind 4.3.0 do projeto e o CSS gerado foi lido; **não** foi conferida num navegador (o download do Chromium do Playwright foi recusado pelo proxy desta sessão). O axe da Onda 5 é a conferência em navegador.

---

## 2. Tabela de pares texto/fundo (AC1 a)

Fundos reais considerados, por tema:

| Tema | Fundo | Onde aparece |
|---|---|---|
| claro | `#FFFFFF` (`--card-bg`, `bg-white`) | cartões, formulários, diálogos |
| claro | `#F5F8FF` (`--bg-main`, `bg-science-50`) | corpo das páginas; `main` das ferramentas |
| claro | `#EBF1FC` (`--bg-alt`, `bg-science-100`) | faixas alternadas da home, gradientes `bg-theme-*` |
| claro | `bg-slate-50`, `bg-slate-100`, `bg-brand-50` (`#EEF3FA`), `bg-{emerald,amber,orange,red}-50` | caixas internas, cabeçalhos de tabela, cartão de resultado do IRIS |
| escuro | `#0C1E3D` (`--bg-main`) | corpo, planilha gratuita, blog, 404 |
| escuro | `#091530` (`--bg-alt`) | faixas alternadas |
| escuro | `#0F2244` (`--card-bg`) | cartões |
| escuro | `#0A1628` | `main` de IRIS e TFG |
| escuro | `#0A0A0C`, `#111827` | divisória do login; `select` da planilha |
| escuro | `bg-white/5` e `bg-white/10` compostos | campos e caixas internas |

Colunas: "Cor proposta" é o valor que a classe passa a renderizar depois da Onda 1; "= atual" quando nada muda.

Tabelas geradas em 2026-12-02 pelo script de medição (seção 1).

#### 1. Texto secundário no tema claro — `text-slate-400` (169 usos sem prefixo + `hover:`/`placeholder:`)

| Uso (classe) | Fundo | Cor atual | Razão atual | Veredito | Cor proposta | Razão proposta | Veredito |
|---|---|---|---|---|---|---|---|
| `text-slate-400` | branco / `--card-bg` / `bg-white` (#FFFFFF) | slate-400 (#90A1B9) | 2,63 | reprova | #53647D | 6,02 | passa |
| `text-slate-400` | `--bg-main` / `bg-science-50` (#F5F8FF) | slate-400 (#90A1B9) | 2,47 | reprova | #53647D | 5,66 | passa |
| `text-slate-400` | `--bg-alt` / `bg-science-100` (#EBF1FC) | slate-400 (#90A1B9) | 2,31 | reprova | #53647D | 5,31 | passa |
| `text-slate-400` | `bg-slate-50` (#F8FAFC) | slate-400 (#90A1B9) | 2,51 | reprova | #53647D | 5,75 | passa |
| `text-slate-400` | `bg-slate-100` (#F1F5F9) | slate-400 (#90A1B9) | 2,40 | reprova | #53647D | 5,49 | passa |
| `text-slate-400` | `bg-brand-50` / `bg-navy-50` (#EEF3FA) | slate-400 (#90A1B9) | 2,35 | reprova | #53647D | 5,40 | passa |
| `text-slate-400` | `bg-emerald-50` (resultado IRIS 1) (#ECFDF5) | slate-400 (#90A1B9) | 2,49 | reprova | #53647D | 5,71 | passa |
| `text-slate-400` | `bg-amber-50` (resultado IRIS 2) (#FFFBEB) | slate-400 (#90A1B9) | 2,53 | reprova | #53647D | 5,80 | passa |
| `text-slate-400` | `bg-orange-50` (resultado IRIS 3) (#FFF7ED) | slate-400 (#90A1B9) | 2,47 | reprova | #53647D | 5,67 | passa |
| `text-slate-400` | `bg-red-50` (resultado IRIS 4) (#FEF2F2) | slate-400 (#90A1B9) | 2,40 | reprova | #53647D | 5,50 | passa |

#### 2. Texto secundário no tema claro — `text-slate-500` (134 usos)

| Uso (classe) | Fundo | Cor atual | Razão atual | Veredito | Cor proposta | Razão proposta | Veredito |
|---|---|---|---|---|---|---|---|
| `text-slate-500` | branco / `--card-bg` / `bg-white` (#FFFFFF) | slate-500 (#62748E) | 4,76 | passa | #53647D | 6,02 | passa |
| `text-slate-500` | `--bg-main` / `bg-science-50` (#F5F8FF) | slate-500 (#62748E) | 4,48 | reprova | #53647D | 5,66 | passa |
| `text-slate-500` | `--bg-alt` / `bg-science-100` (#EBF1FC) | slate-500 (#62748E) | 4,20 | reprova | #53647D | 5,31 | passa |
| `text-slate-500` | `bg-slate-50` (#F8FAFC) | slate-500 (#62748E) | 4,55 | passa | #53647D | 5,75 | passa |
| `text-slate-500` | `bg-slate-100` (#F1F5F9) | slate-500 (#62748E) | 4,34 | reprova | #53647D | 5,49 | passa |
| `text-slate-500` | `bg-brand-50` / `bg-navy-50` (#EEF3FA) | slate-500 (#62748E) | 4,27 | reprova | #53647D | 5,40 | passa |
| `text-slate-500` | `bg-emerald-50` (resultado IRIS 1) (#ECFDF5) | slate-500 (#62748E) | 4,52 | passa | #53647D | 5,71 | passa |
| `text-slate-500` | `bg-amber-50` (resultado IRIS 2) (#FFFBEB) | slate-500 (#62748E) | 4,59 | passa | #53647D | 5,80 | passa |
| `text-slate-500` | `bg-orange-50` (resultado IRIS 3) (#FFF7ED) | slate-500 (#62748E) | 4,48 | reprova | #53647D | 5,67 | passa |
| `text-slate-500` | `bg-red-50` (resultado IRIS 4) (#FEF2F2) | slate-500 (#62748E) | 4,35 | reprova | #53647D | 5,50 | passa |

#### 3. Token `--text-muted` (sem consumidor hoje) no tema claro

| Uso (classe) | Fundo | Cor atual | Razão atual | Veredito | Cor proposta | Razão proposta | Veredito |
|---|---|---|---|---|---|---|---|
| `--text-muted` | branco / `--card-bg` / `bg-white` (#FFFFFF) | #7A9BC8 | 2,85 | reprova | #53647D | 6,02 | passa |
| `--text-muted` | `--bg-main` / `bg-science-50` (#F5F8FF) | #7A9BC8 | 2,68 | reprova | #53647D | 5,66 | passa |
| `--text-muted` | `--bg-alt` / `bg-science-100` (#EBF1FC) | #7A9BC8 | 2,51 | reprova | #53647D | 5,31 | passa |

#### 4. Texto secundário no tema escuro — `text-slate-400` sem `dark:` (mantém a cor)

| Uso (classe) | Fundo | Cor atual | Razão atual | Veredito | Cor proposta | Razão proposta | Veredito |
|---|---|---|---|---|---|---|---|
| `text-slate-400` no escuro | `--bg-main` escuro (#0C1E3D) | slate-400 (#90A1B9) | 6,29 | passa | #90A1B9 | 6,29 | passa |
| `text-slate-400` no escuro | `--bg-alt` escuro (#091530) | slate-400 (#90A1B9) | 6,87 | passa | #90A1B9 | 6,87 | passa |
| `text-slate-400` no escuro | `--card-bg` escuro / `dark:bg-[#0F2244]` (#0F2244) | slate-400 (#90A1B9) | 5,99 | passa | #90A1B9 | 5,99 | passa |
| `text-slate-400` no escuro | `dark:bg-[#0A1628]` (páginas de ferramentas) (#0A1628) | slate-400 (#90A1B9) | 6,89 | passa | #90A1B9 | 6,89 | passa |
| `text-slate-400` no escuro | `dark:bg-[#0A0A0C]` (login) (#0A0A0C) | slate-400 (#90A1B9) | 7,52 | passa | #90A1B9 | 7,52 | passa |
| `text-slate-400` no escuro | `dark:bg-[#111827]` (select da planilha) (#111827) | slate-400 (#90A1B9) | 6,74 | passa | #90A1B9 | 6,74 | passa |
| `text-slate-400` no escuro | `dark:bg-white/5` sobre `#0F2244` (#1B2D4D) | slate-400 (#90A1B9) | 5,21 | passa | #90A1B9 | 5,21 | passa |
| `text-slate-400` no escuro | `dark:bg-white/5` sobre `#0A1628` (#162233) | slate-400 (#90A1B9) | 6,10 | passa | #90A1B9 | 6,10 | passa |
| `text-slate-400` no escuro | `dark:bg-white/10` sobre `#0F2244` (#273857) | slate-400 (#90A1B9) | 4,45 | reprova | #90A1B9 | 4,45 | reprova |

#### 5. Texto secundário no tema escuro — `text-slate-500` sem `dark:`

| Uso (classe) | Fundo | Cor atual | Razão atual | Veredito | Cor proposta | Razão proposta | Veredito |
|---|---|---|---|---|---|---|---|
| `text-slate-500` no escuro | `--bg-main` escuro (#0C1E3D) | slate-500 (#62748E) | 3,47 | reprova | #90A1B9 | 6,29 | passa |
| `text-slate-500` no escuro | `--bg-alt` escuro (#091530) | slate-500 (#62748E) | 3,79 | reprova | #90A1B9 | 6,87 | passa |
| `text-slate-500` no escuro | `--card-bg` escuro / `dark:bg-[#0F2244]` (#0F2244) | slate-500 (#62748E) | 3,30 | reprova | #90A1B9 | 5,99 | passa |
| `text-slate-500` no escuro | `dark:bg-[#0A1628]` (páginas de ferramentas) (#0A1628) | slate-500 (#62748E) | 3,80 | reprova | #90A1B9 | 6,89 | passa |
| `text-slate-500` no escuro | `dark:bg-[#0A0A0C]` (login) (#0A0A0C) | slate-500 (#62748E) | 4,15 | reprova | #90A1B9 | 7,52 | passa |
| `text-slate-500` no escuro | `dark:bg-[#111827]` (select da planilha) (#111827) | slate-500 (#62748E) | 3,72 | reprova | #90A1B9 | 6,74 | passa |
| `text-slate-500` no escuro | `dark:bg-white/5` sobre `#0F2244` (#1B2D4D) | slate-500 (#62748E) | 2,87 | reprova | #90A1B9 | 5,21 | passa |
| `text-slate-500` no escuro | `dark:bg-white/5` sobre `#0A1628` (#162233) | slate-500 (#62748E) | 3,37 | reprova | #90A1B9 | 6,10 | passa |
| `text-slate-500` no escuro | `dark:bg-white/10` sobre `#0F2244` (#273857) | slate-500 (#62748E) | 2,46 | reprova | #90A1B9 | 4,45 | reprova |

#### 6. `dark:text-science-400` (89 usos; mantém)

| Uso (classe) | Fundo | Cor atual | Razão atual | Veredito | Cor proposta | Razão proposta | Veredito |
|---|---|---|---|---|---|---|---|
| `dark:text-science-400` | `--bg-main` escuro (#0C1E3D) | #7A9BC8 | 5,79 | passa | = atual | 5,79 | passa |
| `dark:text-science-400` | `--bg-alt` escuro (#091530) | #7A9BC8 | 6,32 | passa | = atual | 6,32 | passa |
| `dark:text-science-400` | `--card-bg` escuro / `dark:bg-[#0F2244]` (#0F2244) | #7A9BC8 | 5,51 | passa | = atual | 5,51 | passa |
| `dark:text-science-400` | `dark:bg-[#0A1628]` (páginas de ferramentas) (#0A1628) | #7A9BC8 | 6,34 | passa | = atual | 6,34 | passa |
| `dark:text-science-400` | `dark:bg-[#0A0A0C]` (login) (#0A0A0C) | #7A9BC8 | 6,92 | passa | = atual | 6,92 | passa |
| `dark:text-science-400` | `dark:bg-[#111827]` (select da planilha) (#111827) | #7A9BC8 | 6,20 | passa | = atual | 6,20 | passa |
| `dark:text-science-400` | `dark:bg-white/5` sobre `#0F2244` (#1B2D4D) | #7A9BC8 | 4,80 | passa | = atual | 4,80 | passa |
| `dark:text-science-400` | `dark:bg-white/5` sobre `#0A1628` (#162233) | #7A9BC8 | 5,62 | passa | = atual | 5,62 | passa |
| `dark:text-science-400` | `dark:bg-white/10` sobre `#0F2244` (#273857) | #7A9BC8 | 4,10 | reprova | = atual | 4,10 | reprova |

#### 7. `text-science-500` / `dark:text-science-500` no escuro (14 + 1 usos)

| Uso (classe) | Fundo | Cor atual | Razão atual | Veredito | Cor proposta | Razão proposta | Veredito |
|---|---|---|---|---|---|---|---|
| `science-500` no escuro | `--bg-main` escuro (#0C1E3D) | #4F72A6 | 3,38 | reprova | #7A9BC8 | 5,79 | passa |
| `science-500` no escuro | `--bg-alt` escuro (#091530) | #4F72A6 | 3,69 | reprova | #7A9BC8 | 6,32 | passa |
| `science-500` no escuro | `--card-bg` escuro / `dark:bg-[#0F2244]` (#0F2244) | #4F72A6 | 3,21 | reprova | #7A9BC8 | 5,51 | passa |
| `science-500` no escuro | `dark:bg-[#0A1628]` (páginas de ferramentas) (#0A1628) | #4F72A6 | 3,70 | reprova | #7A9BC8 | 6,34 | passa |

#### 8. `text-science-500` no claro (2 usos; mantém)

| Uso (classe) | Fundo | Cor atual | Razão atual | Veredito | Cor proposta | Razão proposta | Veredito |
|---|---|---|---|---|---|---|---|
| `text-science-500` | branco / `--card-bg` / `bg-white` (#FFFFFF) | #4F72A6 | 4,89 | passa | = atual | 4,89 | passa |
| `text-science-500` | `--bg-main` / `bg-science-50` (#F5F8FF) | #4F72A6 | 4,60 | passa | = atual | 4,60 | passa |
| `text-science-500` | `--bg-alt` / `bg-science-100` (#EBF1FC) | #4F72A6 | 4,31 | reprova | = atual | 4,31 | reprova |

#### 9. `--text-muted` no escuro

| Uso (classe) | Fundo | Cor atual | Razão atual | Veredito | Cor proposta | Razão proposta | Veredito |
|---|---|---|---|---|---|---|---|
| `--text-muted` escuro | `--bg-main` escuro (#0C1E3D) | #6F98D1 | 5,58 | passa | #90A1B9 | 6,29 | passa |
| `--text-muted` escuro | `--bg-alt` escuro (#091530) | #6F98D1 | 6,10 | passa | #90A1B9 | 6,87 | passa |
| `--text-muted` escuro | `--card-bg` escuro / `dark:bg-[#0F2244]` (#0F2244) | #6F98D1 | 5,31 | passa | #90A1B9 | 5,99 | passa |
| `--text-muted` escuro | `dark:bg-[#0A1628]` (páginas de ferramentas) (#0A1628) | #6F98D1 | 6,11 | passa | #90A1B9 | 6,89 | passa |

#### 10. Ilhas claras no tema escuro (`/ferramentas/injuria-renal-aguda`, `VetOnlyGate`): sem a regra de ilha × com a regra

| Uso (classe) | Fundo | Cor atual | Razão atual | Veredito | Cor proposta | Razão proposta | Veredito |
|---|---|---|---|---|---|---|---|
| `text-slate-400` em `bg-science-50` sem `dark:bg-` | `bg-science-50` (#F5F8FF) | #90A1B9 | 2,47 | reprova | #53647D | 5,66 | passa |
| `text-slate-400` em `bg-white` sem `dark:bg-` | `bg-white` (#FFFFFF) | #90A1B9 | 2,63 | reprova | #53647D | 6,02 | passa |

#### 11. Dourado como texto no tema claro — `text-gold-400`

| Uso (classe) | Fundo | Cor atual | Razão atual | Veredito | Cor proposta | Razão proposta | Veredito |
|---|---|---|---|---|---|---|---|
| `text-gold-400` | branco (#FFFFFF) | #C8A97A | 2,23 | reprova | #6B5318 | 7,30 | passa |
| `text-gold-400` | `--bg-main` / `bg-science-50` (#F5F8FF) | #C8A97A | 2,09 | reprova | #6B5318 | 6,86 | passa |
| `text-gold-400` | `--bg-alt` (#EBF1FC) | #C8A97A | 1,96 | reprova | #6B5318 | 6,44 | passa |
| `text-gold-400` | pílula `bg-gold-400/10` sobre `#F5F8FF` (#F1F0F2) | #C8A97A | 1,96 | reprova | #6B5318 | 6,42 | passa |
| `text-gold-400` | `glass-card` (branco 7%) sobre `#F5F8FF` (#F6F8FF) | #C8A97A | 2,10 | reprova | #6B5318 | 6,89 | passa |

#### 12. Dourado como texto no tema claro — `text-gold-500` (hover do título em `/ferramentas`)

| Uso (classe) | Fundo | Cor atual | Razão atual | Veredito | Cor proposta | Razão proposta | Veredito |
|---|---|---|---|---|---|---|---|
| `group-hover:text-gold-500` | branco (#FFFFFF) | #B8922A | 2,92 | reprova | #6B5318 | 7,30 | passa |
| `group-hover:text-gold-500` | `--bg-main` / `bg-science-50` (#F5F8FF) | #B8922A | 2,75 | reprova | #6B5318 | 6,86 | passa |
| `group-hover:text-gold-500` | `--bg-alt` (#EBF1FC) | #B8922A | 2,57 | reprova | #6B5318 | 6,44 | passa |

#### 13. Candidato do plano `#8E7020` (gold-600), para registro

| Uso (classe) | Fundo | Cor atual | Razão atual | Veredito | Cor proposta | Razão proposta | Veredito |
|---|---|---|---|---|---|---|---|
| `text-gold-600` | branco (#FFFFFF) | #8E7020 | 4,67 | passa | #6B5318 | 7,30 | passa |
| `text-gold-600` | `--bg-main` / `bg-science-50` (#F5F8FF) | #8E7020 | 4,40 | reprova | #6B5318 | 6,86 | passa |
| `text-gold-600` | `--bg-alt` (#EBF1FC) | #8E7020 | 4,12 | reprova | #6B5318 | 6,44 | passa |
| `text-gold-600` | pílula `bg-gold-400/10` sobre `#F5F8FF` (#F1F0F2) | #8E7020 | 4,11 | reprova | #6B5318 | 6,42 | passa |
| `text-gold-600` | `glass-card` (branco 7%) sobre `#F5F8FF` (#F6F8FF) | #8E7020 | 4,41 | reprova | #6B5318 | 6,89 | passa |

#### 14. Dourado no escuro (não muda)

| Uso (classe) | Fundo | Cor atual | Razão atual | Veredito | Cor proposta | Razão proposta | Veredito |
|---|---|---|---|---|---|---|---|
| `dark:text-gold-400` | `--bg-main` escuro (#0C1E3D) | #C8A97A | 7,41 | passa | = atual | 7,41 | passa |
| `dark:text-gold-400` | `#0F2244` (#0F2244) | #C8A97A | 7,06 | passa | = atual | 7,06 | passa |
| `dark:text-gold-400` | `#0A1628` (#0A1628) | #C8A97A | 8,12 | passa | = atual | 8,12 | passa |
| `text-gold-400` (Header, Footer, vitrine da home, sempre escuros) | Footer `#0F2244` (#0F2244) | #C8A97A | 7,06 | passa | = atual | 7,06 | passa |
| pílula `bg-gold-400/10` no escuro | `gold-400/10` sobre `#0C1E3D` (#1F2C43) | #C8A97A | 6,28 | passa | = atual | 6,28 | passa |

#### 15. `.text-gradient-brand` (e alias `.text-gradient-clinical`): menor razão ao longo do gradiente (201 amostras, interpolação sRGB), limiar 3:1 (texto grande)

| Tema | Fundo | Gradiente | Paradas (razão de cada parada) | Mínimo amostrado | Veredito |
|---|---|---|---|---|---|
| claro | `bg-science-50` | navy (atual, mantém) | #3E71B8 4,63 · #1A3A6B 10,61 · #091530 17,00 | 4,63 | passa |
| claro | branco | navy (atual, mantém) | #3E71B8 4,93 · #1A3A6B 11,28 · #091530 18,07 | 4,93 | passa |
| escuro | `#0A1628` (IRIS, TFG) | navy (atual) | #3E71B8 3,67 · #1A3A6B 1,60 · #091530 1,00 | 1,00 | reprova |
| escuro | `#0C1E3D` (planilha, blog, 404) | navy (atual) | #3E71B8 3,35 · #1A3A6B 1,46 · #091530 1,09 | 1,00 | reprova |
| escuro | `#0A1628` | dourado (proposto) | #D8C8A4 10,97 · #C8A97A 8,12 · #B8922A 6,20 | 6,20 | passa |
| escuro | `#0C1E3D` | dourado (proposto) | #D8C8A4 10,02 · #C8A97A 7,41 · #B8922A 5,66 | 5,66 | passa |
| escuro | `#0F2244` | dourado (proposto) | #D8C8A4 9,54 · #C8A97A 7,06 · #B8922A 5,39 | 5,39 | passa |

#### 16. Círculos numerados (`TFGCalculator`, `IRACalculator`): `text-white` sobre preenchimento `-500` (negrito 18–20px conta como texto normal, limiar 4,5). A proposta muda o **fundo**, não o texto

| Uso | Texto | Fundo atual | Razão atual | Veredito | Fundo proposto | Razão proposta | Veredito |
|---|---|---|---|---|---|---|---|
| estágio 1 / grau I-verde | branco | `bg-emerald-500` emerald-500 (#00BC7D) | 2,47 | reprova | `bg-emerald-700` emerald-700 (#007A55) | 5,36 | passa |
| estágio 2 / grau amarelo | branco | `bg-amber-500` amber-500 (#FE9A00) | 2,13 | reprova | `bg-amber-700` amber-700 (#BB4D00) | 5,03 | passa |
| estágio 3 / grau laranja | branco | `bg-orange-500` orange-500 (#FF6900) | 2,88 | reprova | `bg-orange-700` orange-700 (#CA3500) | 5,22 | passa |
| estágio 4 / grau IV vermelho | branco | `bg-red-500` red-500 (#FB2C36) | 3,80 | reprova | `bg-red-700` red-700 (#C10007) | 6,42 | passa |
| IRA grau V (`darkred`) | branco | `bg-red-700` red-700 (#C10007) | 6,42 | passa | `bg-red-900` red-900 (#82181A) | 10,02 | passa |

#### 17. Selos de estágio do IRIS (`-800` sobre `-100`) e subestágios (`-700` sobre `-100`): mantêm

| Uso (classe) | Fundo | Cor atual | Razão atual | Veredito | Cor proposta | Razão proposta | Veredito |
|---|---|---|---|---|---|---|---|
| `text-emerald-800` (selo) | `bg-emerald-100` (#D0FAE5) | emerald-800 (#006045) | 6,70 | passa | = atual | 6,70 | passa |
| `text-amber-800` (selo) | `bg-amber-100` (#FEF3C6) | amber-800 (#973C00) | 6,36 | passa | = atual | 6,36 | passa |
| `text-orange-800` (selo) | `bg-orange-100` (#FFEDD4) | orange-800 (#9F2D00) | 6,42 | passa | = atual | 6,42 | passa |
| `text-red-800` (selo) | `bg-red-100` (#FFE2E2) | red-800 (#9F0712) | 6,85 | passa | = atual | 6,85 | passa |
| `text-emerald-700` (PROT/BP) | `bg-emerald-100` (#D0FAE5) | emerald-700 (#007A55) | 4,72 | passa | = atual | 4,72 | passa |
| `text-amber-700` (PROT/BP) | `bg-amber-100` (#FEF3C6) | amber-700 (#BB4D00) | 4,51 | passa | = atual | 4,51 | passa |
| `text-orange-700` (PROT/BP) | `bg-orange-100` (#FFEDD4) | orange-700 (#CA3500) | 4,55 | passa | = atual | 4,55 | passa |
| `text-red-700` (PROT/BP) | `bg-red-100` (#FFE2E2) | red-700 (#C10007) | 5,26 | passa | = atual | 5,26 | passa |
| `dark:text-emerald-200` (selo no escuro) | `emerald-500/20` sobre `emerald-950/40` sobre `#0A1628` (#053E37) | emerald-200 (#A4F4CF) | 9,35 | passa | = atual | 9,35 | passa |
| `dark:text-amber-200` (selo no escuro) | `amber-500/20` sobre `amber-950/40` sobre `#0A1628` (#4E3114) | amber-200 (#FEE685) | 9,48 | passa | = atual | 9,48 | passa |
| `dark:text-orange-200` (selo no escuro) | `orange-500/20` sobre `orange-950/40` sobre `#0A1628` (#4E2615) | orange-200 (#FFD6A7) | 9,61 | passa | = atual | 9,61 | passa |
| `dark:text-red-200` (selo no escuro) | `red-500/20` sobre `red-950/40` sobre `#0A1628` (#4D1621) | red-200 (#FFC9C9) | 9,93 | passa | = atual | 9,93 | passa |

#### 18. Outros selos

| Uso (classe) | Fundo | Cor atual | Razão atual | Veredito | Cor proposta | Razão proposta | Veredito |
|---|---|---|---|---|---|---|---|
| `.badge-clinical` | `#EEF3FA` (#EEF3FA) | #1A3A6B | 10,11 | passa | = atual | 10,11 | passa |
| "Freemium" `/ferramentas` (claro) | `gold-400/10` sobre `#F5F8FF` (#F1F1F2) | #C8A97A | 1,97 | reprova | #6B5318 | 6,45 | passa |
| "Login vet" `/ferramentas` (claro) `text-sky-400` | `sky-400/10` sobre `#F5F8FF` (#E3F0FE) | #38A4F5 | 2,32 | reprova | #00529A | 6,79 | passa |
| "Login vet" `/ferramentas` (escuro) `text-sky-400` (proposto `dark:text-sky-300`) | `sky-400/10` sobre `#0C1E3D` (#203A5C) | #38A4F5 | 4,30 | reprova | #7DC4F9 | 6,15 | passa |
| vitrine da home "Mais usado" `text-gold-400` (cartão blue) | `gold-400/20` sobre cartão blue sobre topo da seção (#374865) | #C8A97A | 4,12 | reprova | #D8C8A4 | 5,56 | passa |
| vitrine da home "Mais usado" `text-gold-400` (cartão blue) | `gold-400/20` sobre cartão blue sobre base da seção (#333F58) | #C8A97A | 4,70 | passa | #D8C8A4 | 6,35 | passa |
| vitrine da home "Em revisão" `text-gold-400` (cartão rose) | `gold-400/20` sobre cartão rose sobre topo da seção (#513D51) | #C8A97A | 4,42 | reprova | #D8C8A4 | 5,97 | passa |
| vitrine da home "Em revisão" `text-gold-400` (cartão rose) | `gold-400/20` sobre cartão rose sobre base da seção (#4D3443) | #C8A97A | 4,99 | passa | #D8C8A4 | 6,74 | passa |
| vitrine da home "Em revisão" `text-gold-400` (cartão cyan) | `gold-400/20` sobre cartão cyan sobre topo da seção (#324F61) | #C8A97A | 3,87 | reprova | #D8C8A4 | 5,23 | passa |
| vitrine da home "Em revisão" `text-gold-400` (cartão cyan) | `gold-400/20` sobre cartão cyan sobre base da seção (#2E4653) | #C8A97A | 4,43 | reprova | #D8C8A4 | 5,99 | passa |
| vitrine da home "Login vet" `text-gold-400` (cartão amber) | `gold-400/20` sobre cartão amber sobre topo da seção (#514B47) | #C8A97A | 3,83 | reprova | #D8C8A4 | 5,18 | passa |
| vitrine da home "Login vet" `text-gold-400` (cartão amber) | `gold-400/20` sobre cartão amber sobre base da seção (#4D4339) | #C8A97A | 4,34 | reprova | #D8C8A4 | 5,87 | passa |
| vitrine da home "Em revisão" `text-gold-400` (cartão pink) | `gold-400/20` sobre cartão pink sobre topo da seção (#503F59) | #C8A97A | 4,28 | reprova | #D8C8A4 | 5,79 | passa |
| vitrine da home "Em revisão" `text-gold-400` (cartão pink) | `gold-400/20` sobre cartão pink sobre base da seção (#4C364C) | #C8A97A | 4,85 | passa | #D8C8A4 | 6,55 | passa |
| vitrine da home "Freemium" (cartão gold, topo) | `gold-400/20` sobre cartão gold sobre `#0F2244` (#4A4D55) | #C8A97A | 3,77 | reprova | #D8C8A4 | 5,10 | passa |
| IRA `URGENCY_LABELS` `text-emerald-700` | `bg-emerald-100` (#D0FAE5) | emerald-700 (#007A55) | 4,72 | passa | = atual | 4,72 | passa |
| Descrição do estágio no TFG `text-*-800 opacity-80` (laranja, pior caso) | `bg-orange-50` (#FFF7ED) | #B2552F | 4,65 | passa | orange-800 (#9F2D00) | 6,94 | passa |
| Descrição do estágio no TFG `opacity-70` (bloqueado; vermelho) | `bg-red-50` (#FEF2F2) | #BC4E55 | 4,43 | reprova | red-800 (#9F0712) | 7,63 | passa |

#### 19. Cartões da progressão do IRIS com `opacity-60` (futuro) / `opacity-50` (passado), tema claro: proposta = sem opacidade no cartão

| Uso (classe) | Fundo | Cor atual | Razão atual | Veredito | Cor proposta | Razão proposta | Veredito |
|---|---|---|---|---|---|---|---|
| futuro: `text-slate-400` "SDMA …" | `bg-slate-50` a 60% sobre `#F5F8FF` (#F7F9FD) | #B8C4D5 | 1,67 | reprova | #53647D | 5,71 | passa |
| futuro: `text-slate-500` faixa de creatinina | `bg-slate-50` a 60% sobre `#F5F8FF` (#F7F9FD) | #9DA9BB | 2,26 | reprova | #53647D | 5,71 | passa |
| passado: `text-slate-600` descrição (estágio 1) | `bg-emerald-50` a 50% sobre `#F5F8FF` (#F1FBFA) | #9DA7B6 | 2,30 | reprova | slate-600 (#45556C) | 7,16 | passa |
| passado: selo `text-emerald-800` sobre `bg-emerald-100` | `bg-emerald-100` a 50% (#E3F9F2) | #7BACA2 | 2,31 | reprova | emerald-800 (#006045) | 6,91 | passa |

#### 20. Mensagem de erro do `Field`

| Uso (classe) | Fundo | Cor atual | Razão atual | Veredito | Cor proposta | Razão proposta | Veredito |
|---|---|---|---|---|---|---|---|
| `text-red-600` (hoje) | branco (#FFFFFF) | red-600 (#E7000B) | 4,76 | passa | red-700 (#C10007) | 6,42 | passa |
| `text-red-600` (hoje) | `bg-slate-50` (#F8FAFC) | red-600 (#E7000B) | 4,55 | passa | red-700 (#C10007) | 6,13 | passa |
| `text-red-600` | `#F5F8FF` (#F5F8FF) | red-600 (#E7000B) | 4,48 | reprova | red-700 (#C10007) | 6,03 | passa |
| resumo `text-red-700` | `bg-red-50` (#FEF2F2) | red-700 (#C10007) | 5,86 | passa | = atual | 5,86 | passa |
| `dark:text-red-400` (hoje) | `#0F2244` (#0F2244) | red-400 (#FF6467) | 5,45 | passa | red-300 (#FFA2A2) | 8,21 | passa |
| `dark:text-red-400` | `white/5` sobre `#0F2244` (#1B2D4D) | red-400 (#FF6467) | 4,74 | passa | red-300 (#FFA2A2) | 7,14 | passa |
| resumo `dark:text-red-300` | `red-500/10` sobre `#0F2244` (#272343) | red-300 (#FFA2A2) | 7,78 | passa | = atual | 7,78 | passa |

#### 21. Indicador de foco (componente de interface, limiar 3:1 contra o fundo adjacente)

| Uso (classe) | Fundo | Cor atual | Razão atual | Veredito | Cor proposta | Razão proposta | Veredito |
|---|---|---|---|---|---|---|---|
| anel `ring-brand-500` | branco (#FFFFFF) | #1E4D8C | 8,41 | passa | = atual | 8,41 | passa |
| anel `ring-brand-500` | `#F5F8FF` (#F5F8FF) | #1E4D8C | 7,91 | passa | = atual | 7,91 | passa |
| anel `ring-brand-500` no escuro | `#0F2244` (#0F2244) | #1E4D8C | 1,87 | reprova | #C8A97A | 7,06 | passa |
| anel no escuro | `white/5` sobre `#0F2244` (#1B2D4D) | #1E4D8C | 1,63 | reprova | #C8A97A | 6,14 | passa |
| anel no escuro | `#0A1628` (#0A1628) | #1E4D8C | 2,15 | reprova | #C8A97A | 8,12 | passa |
| borda do campo `border-slate-200` (hoje) | branco (#FFFFFF) | slate-200 (#E2E8F0) | 1,23 | reprova | slate-500 (#62748E) | 4,76 | passa |
| borda do campo com erro `border-red-600` | branco (#FFFFFF) | red-600 (#E7000B) | 4,76 | passa | = atual | 4,76 | passa |
| borda do campo no escuro `dark:border-white/10` (hoje) | `#0F2244` (#0F2244) | #273857 | 1,34 | reprova | #6F7A8F | 3,65 | passa |

#### 22. Gráficos da planilha (`FreeChartsView`): rótulos de eixo e de referência (texto, 4,5) 

| Uso (classe) | Fundo | Cor atual | Razão atual | Veredito | Cor proposta | Razão proposta | Veredito |
|---|---|---|---|---|---|---|---|
| eixo `#64748b` (claro) | branco (#FFFFFF) | #64748B | 4,75 | passa | = atual | 4,75 | passa |
| eixo `#7A9BC8` (escuro) | `#0F2244` (#0F2244) | #7A9BC8 | 5,51 | passa | = atual | 5,51 | passa |
| rótulo "Mín" `#f59e0b` | branco (#FFFFFF) | #F59E0B | 2,14 | reprova | amber-700 (#BB4D00) | 5,03 | passa |
| rótulo "Máx" `#ef4444` | branco (#FFFFFF) | #EF4444 | 3,76 | reprova | red-700 (#C10007) | 6,42 | passa |
| rótulo "Mín" `#f59e0b` (escuro) | `#0F2244` (#0F2244) | #F59E0B | 7,33 | passa | = atual | 7,33 | passa |
| rótulo "Máx" `#ef4444` (escuro) | `#0F2244` (#0F2244) | #EF4444 | 4,18 | reprova | red-400 (#FF6467) | 5,45 | passa |

#### 23. Linhas dos gráficos (objeto gráfico, limiar 3:1 contra o fundo do cartão)

| Uso (classe) | Fundo | Cor atual | Razão atual | Veredito | Cor proposta | Razão proposta | Veredito |
|---|---|---|---|---|---|---|---|
| paleta clara [0] | branco (#FFFFFF) | #1A2E5A | 13,27 | passa | = atual | 13,27 | passa |
| paleta clara [1] | branco (#FFFFFF) | #0D9488 | 3,74 | passa | = atual | 3,74 | passa |
| paleta clara [2] | branco (#FFFFFF) | #8E7020 | 4,67 | passa | = atual | 4,67 | passa |
| paleta clara [3] | branco (#FFFFFF) | #DC2626 | 4,82 | passa | = atual | 4,82 | passa |
| paleta clara [4] | branco (#FFFFFF) | #7C3AED | 5,69 | passa | = atual | 5,69 | passa |
| paleta clara [5] | branco (#FFFFFF) | #DB2777 | 4,59 | passa | = atual | 4,59 | passa |
| paleta clara [6] | branco (#FFFFFF) | #0F766E | 5,47 | passa | = atual | 5,47 | passa |
| paleta clara [7] | branco (#FFFFFF) | #EA580C | 3,55 | passa | = atual | 3,55 | passa |
| paleta escura [0] | `#0F2244` (#0F2244) | #7DC4F9 | 8,35 | passa | = atual | 8,35 | passa |
| paleta escura [1] | `#0F2244` (#0F2244) | #5EEAD4 | 10,65 | passa | = atual | 10,65 | passa |
| paleta escura [2] | `#0F2244` (#0F2244) | #D8C8A4 | 9,54 | passa | = atual | 9,54 | passa |
| paleta escura [3] | `#0F2244` (#0F2244) | #FCA5A5 | 8,30 | passa | = atual | 8,30 | passa |
| paleta escura [4] | `#0F2244` (#0F2244) | #C4B5FD | 8,53 | passa | = atual | 8,53 | passa |
| paleta escura [5] | `#0F2244` (#0F2244) | #F9A8D4 | 8,68 | passa | = atual | 8,68 | passa |
| paleta escura [6] | `#0F2244` (#0F2244) | #2DD4BF | 8,46 | passa | = atual | 8,46 | passa |
| paleta escura [7] | `#0F2244` (#0F2244) | #FDBA74 | 9,34 | passa | = atual | 9,34 | passa |

#### 24. Outros pares observados nas rotas públicas do AC22, fora do mecanismo de tema (correção arquivo a arquivo)

| Uso (classe) | Fundo | Cor atual | Razão atual | Veredito | Cor proposta | Razão proposta | Veredito |
|---|---|---|---|---|---|---|---|
| `/blog` data e tempo de leitura `dark:text-white/40` | `dark:bg-white/5` sobre `#0C1E3D` (#182947) | #747F90 | 3,57 | reprova | #A3AAB5 | 6,15 | passa |
| `text-slate-300` como texto (ex.: `LaudoUploader` "PDF · máx. 10 MB", lab) | branco (#FFFFFF) | slate-300 (#CAD5E2) | 1,48 | reprova | #53647D | 6,02 | passa |
| ícone do botão "Remover parâmetro" `text-slate-300` (`FreeExamForm`, limiar 3:1) | branco (#FFFFFF) | slate-300 (#CAD5E2) | 1,48 | reprova | #53647D | 6,02 | passa |
| ícone do botão de excluir registro `text-slate-300` (`ControlePesoTool`, limiar 3:1) | branco (#FFFFFF) | slate-300 (#CAD5E2) | 1,48 | reprova | #53647D | 6,02 | passa |

Observação sobre a tabela 19: a razão proposta foi medida contra o mesmo fundo composto; sem a opacidade, o fundo é `bg-slate-50` ou `bg-emerald-50`, cujas razões estão nas tabelas 1 e 17 (5,75 e 5,71 para `#53647D`).

---

## 3. Tokens e mecanismo na camada de tema (AC1 b, D5, AC2 a AC4)

### 3.1 Como o projeto configura o Tailwind (verificado)

- `tailwindcss` 4.3.0 com `@tailwindcss/postcss`; sem `tailwind.config`; tema em `@theme { ... }` dentro de `globals.css`; tema escuro **por classe**, `@custom-variant dark (&:where(.dark, .dark *))`.
- O `next-themes` aplica `.dark` no `<html>` (`attribute: 'class'`, `components/providers/DocumentTheme.tsx`). Não há nenhum outro elemento com a classe `dark` em `web/src` (busca feita).
- No Tailwind v4 a utilidade `text-*` resolve a cor procurando primeiro o namespace **`--text-color-*`** e só depois `--color-*` (as utilidades `bg-*`, `border-*`, `fill-*`, `stroke-*`, `ring-*` e `placeholder-*` têm namespaces próprios e caem em `--color-*`). Verificado compilando com o Tailwind do projeto: com `--text-color-slate-400` definido, `.text-slate-400` vira `color: var(--text-color-slate-400)` e `.bg-slate-400`, `.border-slate-400`, `.fill-slate-400`, `.ring-slate-400` e `.placeholder-slate-400` continuam em `var(--color-slate-400)`.

### 3.2 Mecanismo escolhido

**Redefinir só a cor de texto** de `slate-400` e `slate-500` no namespace `--text-color-*` do `@theme`, apontando para o token `--text-muted` (que hoje não tem consumidor e passa a ter), com valor por tema. Uma mudança em `globals.css` alcança de uma vez as 169 ocorrências de `text-slate-400` sem prefixo, as 19 de `placeholder:text-slate-400`, as 5 de `dark:text-slate-400` e as 134 de `text-slate-500` (contagem por busca em `web/src`, 2026-12-02), em 47 e 56 arquivos respectivamente, sem tocar `bg-`, `border-` nem `placeholder-` e sem adotar as variáveis semânticas da Sprint 6.

Proposta para `globals.css` (o @dev ajusta os valores no lugar, não acrescenta blocos duplicados):

```css
@theme {
  /* ITER-005 AC2: só a COR DE TEXTO de slate-400/500. bg-, border-, fill-, stroke-,
     ring- e placeholder- continuam em --color-slate-*. */
  --text-color-slate-400: var(--text-muted);
  --text-color-slate-500: var(--text-muted);
  /* ITER-005 AC2: permite trocar o texto science-500 só no tema escuro. */
  --text-color-science-500: var(--color-science-500);
  /* ITER-005 AC3: dourado para TEXTO sobre fundo claro (mesmo valor de --color-sand-700). */
  --color-gold-700: #6B5318;
}

@layer base {
  :root {
    --text-muted: #53647D;          /* era #7A9BC8 */
    --text-muted-on-light: #53647D; /* constante; usada pelas ilhas claras no escuro */
  }
  .dark {
    --text-muted: #90A1B9;          /* era #6F98D1; = slate-400, sem mudança visual no escuro */
    --text-color-science-500: #7A9BC8; /* science-500 no escuro passa a valer science-400 */
  }
  /* Ilhas claras no tema escuro: superfícies brancas/claras sem variante dark:bg-
     (ex.: /ferramentas/injuria-renal-aguda e VetOnlyGate). */
  .dark :is(.bg-white, .bg-science-50):not([class*="dark:bg-"]):not(input, select, textarea) {
    --text-color-slate-400: var(--text-muted-on-light);
    --text-color-slate-500: var(--text-muted-on-light);
  }
}

/* ITER-005 AC4: no escuro, o gradiente de marca usa o gradiente dourado já existente. */
.dark .text-gradient-brand,
.dark .text-gradient-clinical {
  background: linear-gradient(135deg, #D8C8A4 0%, #C8A97A 50%, #B8922A 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}
/* ...exceto dentro das ilhas claras, onde o navy original passa (tabela 15, linhas "claro"). */
.dark :is(.bg-white, .bg-science-50):not([class*="dark:bg-"]) :is(.text-gradient-brand, .text-gradient-clinical) {
  background: linear-gradient(135deg, #3E71B8 0%, #1A3A6B 60%, #091530 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

/* Citação do blog: --tw-prose-quotes claro era #7A9BC8 (2,68:1 sobre #F5F8FF, tabela 3). */
.prose-vet { --tw-prose-quotes: var(--text-muted); }  /* .dark .prose-vet mantém #ACC5E7 */
```

Por que a cadeia funciona: o `@theme` emite `--text-color-slate-400: var(--text-muted)` em `:root, :host` na camada `theme`; `--text-muted` é definido em `:root` e em `.dark` na camada `base`, que vem depois. Como `.dark` está no próprio `<html>`, a variável é resolvida no `<html>` com o valor do tema ativo e herdada. A regra de ilha redefine `--text-color-slate-*` diretamente no elemento claro, e os descendentes herdam esse valor.

### 3.3 Tokens (D5)

| Token | Valor claro | Valor escuro | Substitui / alcança | Razões (pior caso medido) |
|---|---|---|---|---|
| `--text-muted` (existente, passa a ser consumido) | `#53647D` (era `#7A9BC8`) | `#90A1B9` (era `#6F98D1`) | toda `text-slate-400`, `text-slate-500`, `placeholder:text-slate-400`, `dark:text-slate-400`, `hover:text-slate-500`, via `--text-color-slate-400/500` | claro: 5,31 sobre `#EBF1FC`; escuro: 5,21 sobre `white/5`/`#0F2244` (tabelas 1, 2, 4, 5) |
| `--text-muted-on-light` (novo, constante) | `#53647D` | `#53647D` | ilhas claras no tema escuro | 5,66 sobre `#F5F8FF` (tabela 10) |
| `--text-color-science-500` (novo, namespace de texto) | `#4F72A6` (= `science-500`, mantém) | `#7A9BC8` (= `science-400`) | `text-science-500` e `dark:text-science-500` | claro: 4,60 sobre `#F5F8FF`; escuro: 5,51 sobre `#0F2244` (tabelas 7, 8) |
| `--color-gold-700` (novo alias de `--color-sand-700`, sem hex novo) | `#6B5318` | não usado (no escuro fica `gold-400`) | `text-gold-400/500` **só** onde o fundo é claro, por classe `text-gold-700 dark:text-gold-400` | 6,42 sobre a pílula `gold-400/10` (tabela 11) |
| gradiente `.text-gradient-brand` no escuro | navy, mantém | dourado `#D8C8A4 → #C8A97A → #B8922A` (o de `.text-gradient-gold`) | os 9 usos da classe, inclusive os 7 sem `dark:text-gradient-gold` | menor amostra 5,39 sobre `#0F2244` (tabela 15) |

**Decisões do @ux sobre os valores:**

- `#53647D` é o passo `oklch(50% 0,045 257,4)` da própria rampa `slate` do Tailwind (entre `slate-500`, 55,4%, e `slate-600`, 44,6%): continua cinza-azulado, com folga mínima de 5,31:1 nos fundos claros reais. Motivo: `slate-500` puro (`#62748E`) **reprova** sobre `#F5F8FF` (4,48), `#EBF1FC` (4,20), `bg-slate-100` (4,34) e `bg-brand-50` (4,27); `slate-600` (`#45556C`, 6,68 no pior caso) apagaria a diferença entre texto secundário e corpo (`text-slate-600`, 81 usos).
- `text-slate-500` entra no mecanismo junto com `text-slate-400`. Motivo: é texto secundário "afim" (134 usos) e reprova no fundo das páginas de ferramentas (`bg-science-50`, 4,48); sem isso o axe do AC22 acusaria, por exemplo, o subtítulo de `/ferramentas/estadiamento-iris` (`text-lg text-slate-500`). Consequência: no tema claro, `slate-400` e `slate-500` passam a ter a mesma cor (ver 3.4).
- O dourado de texto usa um valor que já existe na paleta (`sand-700`), não um hex novo. `#8E7020` (`gold-600`), candidato do plano, reprova em 4 dos 5 fundos claros (tabela 13).
- `.text-gradient-brand` no escuro adota o gradiente dourado que `blog/page.tsx` e `ferramentas/page.tsx` já usam (`dark:text-gradient-gold`). Critério: **cada amostra** do gradiente ≥ 3:1 contra o fundo da página (texto grande: os 9 usos são `h1` de 36 px ou mais em negrito, e o `404` de `not-found.tsx` é `text-8xl`). No claro nada muda (mínimo 4,63).

### 3.4 Efeitos colaterais avaliados

| Efeito | Onde | Avaliação |
|---|---|---|
| `slate-400` e `slate-500` ficam iguais no claro | 303 usos | A hierarquia entre "secundário" e "terciário" passa a vir de tamanho e peso, não de cor. Aceito: não há passo de cinza que fique ≥ 4,5:1 em `#EBF1FC` e ainda seja visivelmente mais claro que `#53647D`. Revisão visual do @ux nos dois temas depois da Onda 1. |
| Ícones `text-slate-400/500` escurecem | ícones Lucide (`ChevronDown`, `Info`, `User`, `CheckCircle2` etc.), que usam `currentColor` | Ganho para 1.4.11 nos ícones que informam; nos decorativos (`aria-hidden`) é só mais presença visual. Aceito. |
| Placeholders `placeholder:text-slate-400` escurecem | 19 usos | O W3C aplica 1.4.3 ao placeholder; passa a 6,02:1 sobre branco. Risco de confundir dica com valor digitado: o valor é `text-slate-900`, bem mais escuro, e os placeholders do projeto começam com "Ex:". Aceito. `placeholder-slate-300` (IRIS) **não** é alcançado (utilidade `placeholder-`, fora do namespace de texto). |
| Texto `slate-400/500` sobre superfície escura **no tema claro** ficaria pior (de 3,47 para cerca de 2,9 sobre navy) | busca nas seções escuras da home, `Header`, `Footer`, `ProductDemo`, vitrine e `ThemeToggle` | Nenhum caso encontrado: o `Header` usa `ThemeToggle inverted` (`text-white/70`); as seções escuras usam `text-white/*`. **Não verificado** uso a uso no `/lab`. |
| Tema escuro: `text-slate-400` sem `dark:` | cerca de 40 linhas | Sem mudança visual (`--text-muted` escuro = `#90A1B9`, o próprio `slate-400`). `text-slate-500` sem `dark:` clareia de `#62748E` (reprova, 3,30 a 4,15) para `#90A1B9` (passa). |
| Ilhas claras no escuro | `/ferramentas/injuria-renal-aguda` (`main bg-science-50`, cartões `bg-white` sem `dark:`), `VetOnlyGate`, `IRACalculator` | Sem a regra de ilha, o `.dark` devolveria `#90A1B9` sobre fundo claro (2,47). A regra usa o seletor de atributo `[class*="dark:bg-"]` para reconhecer quem tem fundo próprio no escuro. É frágil por natureza: falha se o fundo escuro vier de variante arbitrária do pai (`dark:[&_input]:bg-…`) ou de classe CSS (`.dark .card-clinical`). Mitigação: `:not(input, select, textarea)`, nenhum `bg-white` com classe de cartão escuro encontrado nas rotas públicas, e o axe no escuro (AC22) acusa falso positivo. Alternativa, se o @dev preferir: dar `dark:` às 3 páginas (fora das contidas), o que exige editar `injuria-renal-aguda/page.tsx`, `VetOnlyGate.tsx` e `IRACalculator.tsx` (rotas públicas do AC22; o IRA já é editado pelo AC9). |
| Gradiente dourado sobre ilha clara no escuro | `injuria-renal-aguda`, `fluidoterapia`, `reposicao-eletrolitica` (`main bg-science-50` sem `dark:`) | O dourado sobre `#F5F8FF` reprovaria (`#B8922A` 2,75). Coberto pela segunda regra de gradiente, que devolve o navy dentro das ilhas. As páginas das contidas não são editadas. |

### 3.5 O que o mecanismo não alcança (resíduo declarado)

| Resíduo | Medida | Destino |
|---|---|---|
| Texto secundário sobre `dark:bg-white/10` | `slate-400` 4,45; `science-400` 4,10 (tabelas 4 e 6) | Rotas públicas: o axe do AC22 aponta e o @dev corrige no arquivo (usar `dark:text-science-300`, 6,64 medido no mesmo fundo pelo script de sondagem). `/lab`: `ITER-005.1`. Usos não enumerados um a um. |
| `text-slate-300` como texto ou ícone de ação (17 usos; 1,48:1) | tabela 24 | Não entra no mecanismo (inclui controles desabilitados, isentos, e separadores). Rotas públicas, arquivo a arquivo: `FreeExamForm.tsx:297` e `ControlePesoTool.tsx:602` (ícones de botão, 1.4.11) passam a `text-slate-500`; `IRISStagingModel.tsx:301,363` são decorativos e recebem `aria-hidden`. `app/error.tsx:44` e os usos do `/lab`: `ITER-005.1`. |
| Dourado sobre fundo claro no `/lab` | `LabShell.tsx:177,197,205,214` (`text-gold-400` sobre `glass-card` claro, 2,10) | `ITER-005.1` (arquivo do `/lab` que nenhum AC desta story toca). |
| Dourado nas superfícies sempre escuras | `Header`, `Footer`, `ProductDemo`, `TestimonialsCarousel` (7,06 ou mais) | Não muda (passa). Logotipos e preenchimentos não são tocados. |
| `dark:text-white/40` no `/blog` | 3,57 (tabela 24) | Arquivo a arquivo em `app/blog/page.tsx:86,94` (rota do AC22): `dark:text-white/60` (6,15). |
| Cores em `style={{...}}` e hex literais | `Footer` (`rgba(220,235,255,0.72)`), CTA do `TFGCalculator` | Fora do mecanismo; o CTA sai com a unificação (seção 7.6). Eliminação dos hex: Sprint 6. |
| Texto com `opacity-*` | progressão do IRIS (1,67 a 2,31) e descrição do TFG com `opacity-70` (4,43) | Arquivo a arquivo (seção 5): sai a opacidade do cartão com texto. |
| Gráficos (SVG do `recharts`) | rótulos "Mín"/"Máx" 2,14 e 3,76 | Arquivo a arquivo (seção 8.2). |
| `.text-gradient-sky` (`app/page.tsx:240`) | não medido | Fora do AC4 (só `.text-gradient-brand`). |

### 3.6 Mapeamento arquivo a arquivo (só arquivos de rotas públicas do AC22 ou já editados por outro AC)

| Arquivo:linha | Hoje | Proposto | Tabela |
|---|---|---|---|
| `app/ferramentas/page.tsx:124` (pílula "Ferramentas clínicas") | `text-gold-400` | `text-gold-700 dark:text-gold-400` | 11 |
| `app/ferramentas/page.tsx:155` (selo "Freemium") | `text-gold-400` | `text-gold-700 dark:text-gold-400` | 18 |
| `app/ferramentas/page.tsx:159` (selo "Login vet") | `text-sky-400` | `text-sky-700 dark:text-sky-300` | 18 |
| `app/ferramentas/page.tsx:172` (título no hover) | `group-hover:text-gold-500` | `group-hover:text-gold-700` (o `dark:group-hover:text-gold-400` fica) | 12 |
| `app/ferramentas/page.tsx:191` (CTA do cartão) | `text-gold-400` | `text-gold-700 dark:text-gold-400` | 11 |
| `app/ferramentas/page.tsx:228` (link "IRIS 2026") | `text-gold-400` | `text-gold-700 dark:text-gold-400` | 11 |
| `components/marketing/FerramentasShowcase.tsx:124` (selos da vitrine, fundo sempre escuro) | `text-gold-400` | `text-sand-300` (fundo e borda ficam) | 18 |
| `components/ferramentas/IRACalculator.tsx:102-106` (`GRADE_COLORS.badge`) | `bg-{emerald,amber,orange,red}-500`, `bg-red-700` | `bg-{emerald,amber,orange,red}-700`, `bg-red-900` | 16 |
| `components/ferramentas/IRISStagingModel.tsx:337-345` (progressão) | `opacity-50`/`opacity-60` no cartão | sem opacidade no cartão (seção 5) | 19 |
| `app/blog/page.tsx:86,94` | `dark:text-white/40` | `dark:text-white/60` | 24 |
| `components/ferramentas/lab-free/FreeExamForm.tsx:297`, `ControlePesoTool.tsx:602` | ícone `text-slate-300` | `text-slate-500` | 24 |
| `components/ferramentas/lab-free/FreeChartsView.tsx:163-170` | rótulos `#f59e0b`, `#ef4444` | ver seção 8.2 | 22 |

`TFGCalculator.tsx` (círculos `-500`, descrição com `opacity-70/80`, CTA com `style`) **não** é corrigido: sai inteiro na unificação (AC21). As três calculadoras contidas não são tocadas (D3).

---

## 4. Foco visível e bordas de campo (insumo do `Field` e do AC23)

- O anel de foco atual `ring-brand-500` (`#1E4D8C`) passa no claro (8,41) e **reprova no escuro** (1,87 sobre `#0F2244`; tabela 21). **Decisão do @ux:** no escuro o anel é `dark:focus-visible:ring-gold-400` (7,06), com `ring-offset-2` e `dark:ring-offset-[#0F2244]` nos cartões. Vale no `Field` e nos botões `aria-pressed` do IRIS; o resto do site fica para o axe/teclado do AC22/AC23.
- A borda dos campos (`border-slate-200`, 1,23:1) não identifica o campo pelo critério 1.4.11. **Decisão do @ux:** só no `Field` (componente novo), borda `border-slate-500` no claro (4,76) e `dark:border-white/40` no escuro (3,65). Fora do `Field` não muda nesta story.

---

## 5. Estágio sem depender só da cor (AC5)

- **Selo do resultado (tela unificada):** o selo continua com o **número** do estágio em texto (`text-3xl`) e a palavra "IRIS"; ao lado, o título do estágio em texto ("Estágio 3 — DRC Moderada", de `lib/tfg-calculator.ts`) e o subtítulo em texto ("Azotemia Moderada"). A cor é redundante. Cores do selo: `-800` sobre `-100` (6,36 a 6,85) e `-200` sobre `-500/20` no escuro (9,35 a 9,93), sem mudança.
- **Círculos numerados do IRA:** o número do grau é o texto do círculo e o nome do grau está no título ao lado; só o fundo muda para `-700`/`red-900` (5,03 a 10,02).
- **Progressão (quatro cartões):** cada cartão já tem "Estágio N" e o subtítulo em texto. O estágio atual é marcado hoje por anel colorido, sombra e animação; **acrescentar `aria-current="true"`** no cartão ativo, sem texto visível novo. Os cartões passados e futuros **perdem a `opacity`** (que derrubava o texto para 1,67 a 2,31): passado = fundo e borda do estágio, sem opacidade, com o ícone `CheckCircle2`; futuro = `bg-slate-50 dark:bg-white/5`, sem opacidade, com o ícone `AlertTriangle`. Os dois ícones recebem `aria-hidden` (a posição em relação ao cartão `aria-current` já informa a ordem). A barra de progresso no topo é decorativa: `aria-hidden="true"`.
- **Subestágios (proteinúria e pressão):** o nome está em texto ("Proteinúria: Limítrofe", "PA: Hipertenso"); a linha marcada nas tabelas de subestadiamento recebe, além de `ring-1 ring-current`, `aria-current="true"`.

---

## 6. Componente `Field` (AC1 c, AC7, AC8, AC9)

### 6.1 Lugar e dependências

- `web/src/components/ui/Field.tsx` (caminho final do @dev), sem biblioteca nova. Ícone `AlertCircle` do `lucide-react` (já é dependência; o projeto não tem `icon-map.ts`, usa Lucide direto).
- Funções puras em `web/src/lib/forms/field-a11y.ts` (entram no piso de cobertura, então nascem com teste): `fieldIds(id)`, `describedBy(hintId, errorId)`, `errorSummaryText(labels)`.
- Pode usar `useId`, `useRef` e `useEffect`: com D3 = excluir, nenhuma calculadora caracterizada importa o `Field` (AC10 confere o diff vazio).
- CSP: só classes; nenhum `style={{}}`, `<style>` ou `<script>`; strings de classe literais (o Tailwind precisa enxergá-las).

### 6.2 API

```tsx
type FieldControlProps = {
  id: string                    // estável (prop `id` ou useId)
  name?: string                 // repassado para o FormData
  'aria-describedby'?: string   // "<id>-dica <id>-erro", só os que existem, nessa ordem
  'aria-invalid'?: true         // só quando há erro; ausente (não "false") sem erro
  required?: boolean            // quando requirement === 'required'
  disabled?: boolean
  className: string             // fieldControlClass, já com estados de foco, erro e desabilitado
}

interface FieldProps {
  label: string                 // texto do rótulo, sem asterisco
  id?: string
  name?: string
  hint?: React.ReactNode        // dica, unidade ou faixa; pode ter mais de uma linha
  error?: string | null         // presença = inválido
  requirement?: 'required' | 'optional'
  disabled?: boolean
  className?: string            // do contêiner
  children: (control: FieldControlProps) => React.ReactNode
}

interface FieldGroupProps {     // grupo de botões aria-pressed, checkboxes ou radios
  legend: string
  id?: string
  hint?: React.ReactNode
  error?: string | null
  requirement?: 'required' | 'optional'
  disabled?: boolean
  children: React.ReactNode
}
```

Uso:

```tsx
<Field id="creatinina" name="creatinina" label="Creatinina sérica (mg/dL)" requirement="required"
       hint="IRIS 2026: cão < 1,4 · gato < 1,6 no estágio 1" error={errors.creatinina}>
  {(control) => <input {...control} type="number" inputMode="decimal" step="0.1" placeholder="Ex: 2.4" />}
</Field>
```

**Decisão do @ux:** filho como função de renderização (e não `cloneElement`). Motivo: o controle recebe `id`, `aria-*` e classe de forma explícita e tipada, serve para `input`, `select`, `textarea` e para o botão do ECC, e não depende de inspecionar o filho.

### 6.3 Anatomia (ordem do DOM)

1. `<label htmlFor={id}>`: texto do rótulo + marca de exigência em texto, dentro do próprio rótulo: `(obrigatório)` ou `(opcional)`, em `font-normal text-slate-500 dark:text-science-300`.
2. Controle (do consumidor, com `FieldControlProps`).
3. Dica: `<p id="<id>-dica">` em `text-xs text-slate-500 dark:text-science-400`.
4. Erro, só quando existe: `<p id="<id>-erro">` em `text-xs font-medium text-red-700 dark:text-red-300`, com `AlertCircle` `aria-hidden` à esquerda e o prefixo `<span class="sr-only">Erro: </span>`. **Sem `role="alert"` e sem `aria-live`** (ver 6.6).

`FieldGroup`: `<fieldset aria-describedby="<id>-dica <id>-erro" data-field-invalid={erro ? '' : undefined}>` + `<legend>` com a mesma marca de exigência; dica e erro iguais aos do `Field`. Sem `aria-invalid` no `fieldset` nem nos botões (o ARIA 1.2 não o admite nos papéis `group` e `button`; o axe acusaria `aria-allowed-attr`). O erro chega ao leitor de tela pela descrição do grupo.

### 6.4 Estados

| Estado | Visual | Semântica |
|---|---|---|
| Padrão | borda `border-slate-500` / `dark:border-white/40`, fundo `bg-white` / `dark:bg-white/5`, texto `text-slate-900` / `dark:text-white` | `aria-describedby` só com a dica |
| Foco | `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:focus-visible:ring-gold-400 dark:focus-visible:ring-offset-[#0F2244]` | foco nativo |
| Erro | `aria-invalid:border-red-600 dark:aria-invalid:border-red-400` (variante `aria-invalid:` do Tailwind v4) + mensagem com ícone | `aria-invalid="true"`; `aria-describedby="<id>-dica <id>-erro"` |
| Desabilitado | `disabled:cursor-not-allowed disabled:bg-slate-100 dark:disabled:bg-white/5`; rótulo **sem** opacidade | `disabled` nativo |
| Obrigatório | "(obrigatório)" em texto no rótulo | `required` no controle (o formulário mantém `noValidate`, então não aparece balão nativo) |
| Opcional | "(opcional)" em texto, quando o formulário marca opcionais | nenhum atributo |

> **Divergência registrada no Foco (A11Y-005, LOW-FIX-001).** O código do `Field` usa `focus-within` e não `focus-visible` nas classes do anel (`focus-within:outline-none focus-within:ring-2 focus-within:ring-brand-500 focus-within:ring-offset-2 dark:focus-within:ring-gold-400 dark:focus-within:ring-offset-[#0F2244]`, em `fieldControlClass`). Motivo: no Chromium, quando o Tab chega ao botão do calendário dentro de `input type="date"`, o campo deixa de casar `:focus` e `:focus-visible` e o anel sumia (K3 da ITER-005; justificativa em `web/src/components/ui/Field.tsx:27-30`). Efeito: o anel também aparece no clique com mouse em `select` e `date` (em campos de texto o `focus-visible` já aparecia no clique); só estético, sem impacto em WCAG. Aceite: A11Y-005 (low, `accepted`, @qa) em `docs/qa/gates/ITER-005-acessibilidade-e-ux.yml:740`. A linha "Foco" da tabela acima fica como a especificação original; vale o `focus-within` do código.

**Decisão do @ux:** a exigência fica **dentro** do rótulo (entra no nome acessível) e o controle também recebe `required`. Alguns leitores dirão "obrigatório" duas vezes; é o custo de não depender do asterisco, e é o padrão mais robusto entre leitores (a confirmar no roteiro do AC24).

### 6.5 Mensagens de erro

- **Reaproveitar literalmente** as mensagens que já existem (os testes as procuram): `Selecione a espécie`, `Creatinina inválida (0–30 mg/dL)`, `Informe o nome do paciente`, `Use no máximo 120 caracteres`, `Peso inválido (0,1–200 kg)`, `Selecione o ECC`, `Informe a data`, `A data não pode estar no futuro`, `Nome do pet é obrigatório.`, `Nome do tutor é obrigatório.`, `A data de nascimento não pode estar no futuro.`, `Informe uma data de exame válida, igual ou anterior à data local de hoje.`, `Informe ao menos um parâmetro e seu respectivo valor.`
- **Mensagem nova**, quando inevitável: uma frase curta que diz o que fazer ("Informe…", "Selecione…"), com a faixa aceita entre parênteses e a unidade, decimal com vírgula; sem culpar ("você errou"), sem jargão ("NaN", "valor inválido" sozinho), sem repetir o rótulo inteiro, sem dado pessoal. Única mensagem nova desta especificação: `Informe a creatinina sérica atual` (IRA; hoje o envio vazio é ignorado em silêncio, `IRACalculator.tsx:228`). **Decisão do @ux**, texto de interface, não clínico; o @po pode vetar.
- O erro some do campo **assim que o usuário altera aquele campo** (sem revalidar a cada tecla, para não acender erros novos durante a digitação); a validação completa roda de novo no próximo envio.
- Erros que não são de campo (falha de armazenamento, conflito, `getFreeLabMutationErrorCopy`, a mensagem de classificação impossível do IRA) continuam como mensagem geral com `role="alert"`, fora do resumo.

### 6.6 Foco no primeiro inválido e resumo em região viva (AC8)

Peças:

- `FormErrorSummary`: `<div role="status" aria-live="polite" aria-atomic="true">`, **montado desde o primeiro render** no topo do formulário, vazio e sem caixa visual enquanto não há erro. Com erros, mostra uma caixa visível `border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300` (5,86 e 7,78; tabela 20) com o texto `errorSummaryText(rótulos)`:
  - 1 erro: `1 campo com erro: Creatinina sérica (mg/dL).`
  - n erros: `2 campos com erro: Espécie, Creatinina sérica (mg/dL).` (rótulos em ordem de DOM, sem a marca "(obrigatório)").
- `useFocusFirstInvalid(formRef, submitAttempt)`: efeito que roda depois do commit de um envio com erro e faz `focus()` no **primeiro** elemento, em ordem de DOM, que case com `[aria-invalid="true"], [data-field-invalid] :is(button, input, select, textarea)`. Sem erros, não move o foco. Rolagem: a do próprio `focus()`; nada de rolagem animada.

Sequência de um envio com erro (Enter num campo ou botão de envio):

1. `onSubmit` síncrono: `preventDefault`, valida, grava os erros e incrementa `submitAttempt`.
2. Render: campos com `aria-invalid` e mensagens; o resumo é **esvaziado**.
3. Efeito: foco no primeiro inválido; no quadro seguinte (`requestAnimationFrame`), o resumo recebe o texto.

**Quando anuncia:** só depois de um envio com erro. O leitor de tela lê primeiro o campo focado (nome, "inválido", dica e mensagem, via `aria-describedby`) e, na sequência, a região `polite` com a contagem e os nomes.

**Por que não anuncia duas vezes:**

- As mensagens dos campos **não** são regiões vivas (sem `role="alert"`), então inseri-las não gera anúncio; a mensagem do primeiro campo é lida **uma vez**, pelo foco.
- O resumo traz contagem e nomes, **não** as mensagens: não repete o que o foco já leu.
- `polite` (e não `assertive`/`alert`) para não interromper a leitura do campo focado.
- Esvaziar e repreencher a região a cada envio faz um segundo envio com os mesmos erros ser anunciado de novo (a região muda); corrigir um campo **não** mexe no texto do resumo (que é o retrato do último envio) e esvaziar a região não é anunciado.
- Na tela de IRIS, a região do resultado (seção 7.3) é esvaziada em silêncio quando há erro; nunca falam as duas regiões no mesmo envio.

Diálogos da planilha (`FreePatientForm`, `FreeExamForm`): o `aria-describedby` do `role="dialog"` deixa de apontar para a lista de erros (descrição de diálogo é lida na abertura, não quando muda). Ao salvar com sucesso o diálogo fecha e o `useAccessibleDialog` devolve o foco ao acionador.

### 6.7 Mapeamento para os formulários desta story

Só calculadoras **montadas** e a planilha gratuita. `DietaRenalCalculator`, `FluidoterapiaCalculator` e `ReposicaoEletroliticaCalculator` ficam **fora** (D3; diff vazio). Os formulários do `/lab` são da `ITER-005.1`.

| Formulário | Campo (id / `name`) | Rótulo no `Field` | Exigência | Dica | Erro (literal) |
|---|---|---|---|---|---|
| IRIS unificado | `species` (`FieldGroup`, botões `aria-pressed` + `input type="hidden" name="species"`) | Espécie | obrigatório | — | `Selecione a espécie` |
| | `creatinina` | Creatinina sérica (mg/dL) | obrigatório | ver 7.2 | `Creatinina inválida (0–30 mg/dL)` |
| | `sdma` | SDMA (µg/dL) | — | ver 7.2 | — |
| | `upc` | Razão UPC (proteína/creatinina urinária) | — | ver 7.2 | — |
| | `pressao` | Pressão arterial sistólica (mmHg) | — | ver 7.2 | — |
| | Linguagem (`FieldGroup` sem exigência, fora do envio) | Linguagem | — | — | — |
| `ControlePesoTool` | `nomePaciente` | Nome do paciente | obrigatório | `Usado com a espécie para separar o histórico de cada paciente` | `Informe o nome do paciente` / `Use no máximo 120 caracteres` |
| | `data` | Data | obrigatório | — | `Informe a data` / `A data não pode estar no futuro` |
| | `especie` | Espécie | obrigatório | — | `Selecione a espécie` |
| | `pesoKg` | Peso atual (kg) | obrigatório | — | `Peso inválido (0,1–200 kg)` |
| | `ecc` (botão do menu) | Escore de Condição Corporal (ECC) | obrigatório | — | `Selecione o ECC` |
| | `observacoes` | Observações | — | `Opcional — condição clínica, eventos relevantes…` | — |
| `IRACalculator` (atrás do `VetOnlyGate`) | `creat` | Creatinina sérica atual (mg/dL) | obrigatório | `A faixa de creatinina não diferencia IRA de DRC sem contexto clínico.` | `Informe a creatinina sérica atual` (nova, 6.5) |
| | `uoStatus` | Débito urinário (após fluidoterapia) | — | `IRIS 2026: subgrau O se < 1 mL/kg/h ou ausência de urina por 6h.` | — |
| | `cause` | Causa suspeita (informativo) | — | — | — |
| | `prevCreat`, `hours` | Creatinina anterior (mg/dL); Intervalo entre dosagens (horas) | — | — | — |
| | checkboxes `acuteEvidence` e "Tenho creatinina anterior" | ficam com o rótulo que envolve o `input` (já têm nome acessível); não viram `Field` | — | — | — |
| `FreePatientForm` | `petName` (`free-pet-name`) | Nome do Pet | obrigatório | — | `Nome do pet é obrigatório.` |
| | `species`, `sex` | Espécie; Sexo | obrigatório (têm valor padrão; erro impossível) | — | — |
| | `breed`, `birthDate` | Raça; Nascimento | — | — | `A data de nascimento não pode estar no futuro.` |
| | `tutorName` | Nome do Tutor | obrigatório | — | `Nome do tutor é obrigatório.` |
| `FreeExamForm` | `free-exam-date` | Data do Exame | obrigatório | — | `Informe uma data de exame válida, igual ou anterior à data local de hoje.` |
| | `free-exam-lab` | Laboratório | — | — | — |
| | tabela de parâmetros | continua tabela (cada `input` com o `aria-label` atual); o erro dos parâmetros vira `<p id="free-exam-params-erro">` abaixo da tabela, ligado por `aria-describedby` e `aria-invalid` ao(s) `input`(s) envolvido(s); foco no primeiro deles (sem índice conhecido: "Parâmetro 1") | — | — | `Informe ao menos um parâmetro e seu respectivo valor.` / mensagem de `findAmbiguousLabInput` |

Notas do mapeamento:

- Os rótulos perdem o `*` literal (`Nome do Pet *` vira `Nome do Pet` + "(obrigatório)"); o texto do rótulo não muda.
- **ECC:** o controle é um botão que abre um menu. O `Field` expõe também `labelId`; o botão usa `aria-labelledby="<labelId> <id>"` (nome = rótulo + valor escolhido), `aria-expanded` e `aria-describedby`; sem `aria-invalid` (não admitido em `button`). O foco no primeiro inválido o alcança por `[data-field-invalid] button`. O menu em si (semântica de lista e setas) fica como está: fora do escopo.
- **FreeExamForm:** hoje a validação para no primeiro erro. **Decisão do @ux:** a data e os parâmetros são validados juntos, para o resumo listar os dois; a mensagem de número ambíguo continua uma por vez (vem de `findAmbiguousLabInput`).
- Os testes E2E existentes que procuram `getByRole('alert')` com `Nome do pet é obrigatório` (`tools-functional.spec.ts:137`) precisam mudar para o texto do campo ou para o resumo (`role="status"`); responsabilidade do @qa/@dev na Onda 2.

---

## 7. Estadiamento IRIS (AC1 d, AC11, AC16, AC19 a AC21)

### 7.1 Componente sobrevivente e modelo de interação (D2, parte do @ux)

- Rota: `/ferramentas/estadiamento-iris` (D2). Componente: **evoluir `IRISStagingModel`**, que absorve do `TFGCalculator` o formulário com envio, a validação, o conteúdo do cartão de resultado vindo de `calcularTFG` e o evento `iris_staging_used`. `TFGCalculator.tsx` é removido (leva junto o `InputField` local, o atraso artificial, o `LeadGateOverlay`, o `getSession` e a leitura de `vetdorim_leads_unlocked`).
- **Decisão do @ux, modelo de interação: formulário com botão de envio**, não resultado ao vivo. Motivos: (1) o AC8 exige foco no primeiro inválido "nos formulários públicos (… IRIS)", o que pede um envio; (2) recalcular a cada tecla faria a região viva falar a cada dígito; (3) preserva o botão e o rótulo que o E2E já usa ("Classificar faixa de estadiamento IRIS").
- O cálculo é **síncrono** no envio (AC16): `calcularTFG(input)` para estágio, nome, descrição, referências, subestágios, recomendações e monitoramento; a base (`creatinina`/`sdma`/`ambos`) continua calculada no componente como hoje (`IRISStagingModel.tsx:138-140`). `lib/tfg-calculator.ts` não muda.
- **Espécie sem valor padrão.** **Decisão do @ux:** os botões Cão/Gato começam sem nenhum pressionado e o envio sem espécie mostra `Selecione a espécie` (regra do TFG). Motivo: hoje o modelo ao vivo assume "cão" em silêncio, e as faixas de creatinina e SDMA diferem entre as espécies.
- **Resultado desatualizado:** mudar espécie ou qualquer campo **depois** de um resultado esvazia o resultado (volta ao estado vazio) e esvazia a região viva em silêncio; o usuário envia de novo. A troca de linguagem (tutor/veterinário) **não** esvazia: só muda a apresentação. **Decisão do @ux**, motivo: evitar resultado clínico de uma espécie exibido com os dados de outra.
- Evento: `iris_staging_used` emitido a cada envio válido com `species` e `stage`, **sem** `requires_auth` (AC20).

### 7.2 Nomes acessíveis, botões e teclado (AC11)

- Campos: os rótulos do TFG, que trazem a unidade no nome (`Creatinina sérica (mg/dL)`, `SDMA (µg/dL)`, `Razão UPC (proteína/creatinina urinária)`, `Pressão arterial sistólica (mmHg)`); a unidade que hoje aparece dentro do campo no modelo (`mg/dL`, `μg/dL`, `mmHg`) fica visível com `aria-hidden="true"`, para não ser lida duas vezes.
- Dicas, ligadas por `aria-describedby` (as duas linhas são textos que já existem; ver inventário, itens 17 a 20):
  - creatinina: `IRIS 2026: cão < 1,4 · gato < 1,6 no estágio 1` e, com a espécie escolhida, `Normal: < 1,4` (cão) ou `Normal: < 1,6` (gato);
  - SDMA: `Opcional — IRIS detecta DRC mais precocemente` e `Normal: < 18`;
  - UPC: `Opcional — subestadiamento por proteinúria` e `Normal: < 0,2`;
  - pressão: `Opcional — subestadiamento hipertensivo` e `Normal: < 140`.
  Como as dicas do TFG já começam com "Opcional —", os campos opcionais do IRIS **não** recebem a marca "(opcional)" no rótulo (seria repetição).
- Espécie e Linguagem: `FieldGroup` (`fieldset` + `legend` "Espécie" / "Linguagem"), botões `type="button"` com `aria-pressed={selecionado}`. O emoji vai num `<span aria-hidden="true">`: o nome acessível fica "Cão", "Gato", "Tutor", "Veterinário". O estado pressionado é visível por fundo **e** por um ícone `Check` (`aria-hidden`) no botão ativo, para não depender só da cor.
- Teclado: tudo é nativo (botões e campos); Tab percorre Espécie → Linguagem → campos → botão de envio; Enter/Espaço alternam os botões; Enter num campo envia. Anel de foco da seção 4 nos dois temas.

### 7.3 Região viva do resultado

- Um `<p role="status" aria-live="polite" aria-atomic="true" class="sr-only">` **montado no primeiro render**, fora do bloco condicional do resultado, vazio até o primeiro envio válido. Nunca é recriado: só o texto muda.
- Texto anunciado a cada envio válido (só fragmentos que já existem na tela): `{stageName}, via {base}. O resultado precisa ser confirmado pelo médico-veterinário.` Exemplo: `Estágio 3 — DRC Moderada, via creatinina. O resultado precisa ser confirmado pelo médico-veterinário.`
- Não anuncia: troca de linguagem, digitação, esvaziamento por mudança de campo, erros de validação (esses vão para o resumo da seção 6.6).
- O cartão de resultado visível **não** é região viva (anunciá-lo inteiro seria verboso demais).

### 7.4 Aviso do ramo A (D1, AC20)

- **Texto escolhido:** `O resultado precisa ser confirmado pelo médico-veterinário.`
- **Origem:** `web/src/app/ferramentas/estadiamento-iris/page.tsx:47` (segunda frase do subtítulo da rota sobrevivente). Texto existente, sem redação nova.
- **Onde:** dentro do cartão de resultado, logo abaixo do título do estágio, para **todos os estágios (1 a 4)** e para qualquer visitante, em `text-sm font-medium text-slate-700 dark:text-science-200` com o ícone `Info` (`aria-hidden`); também no fim do texto da região viva (7.3). A frase continua também no subtítulo da página.
- **Por que este e não o de `calculadora-tfg/page.tsx:63-65`:** é curto o bastante para ficar colado ao resultado e ser lido junto com o anúncio, e é exatamente o conteúdo que o AC20 pede (confirmação pelo médico-veterinário). O aviso longo do TFG continua no rodapé da página (inventário, item 6).

### 7.5 Estrutura da tela unificada

1. Cabeçalho (página): selo, `h1` "Estadiamento IRIS da DRC", subtítulo (itens 1 a 3 do inventário).
2. Cartão de controles: Espécie, Linguagem, os quatro campos, resumo de erros, botão "Classificar faixa de estadiamento IRIS".
3. Região viva (oculta) e, antes do primeiro envio, o estado vazio (item 24).
4. Cartão de resultado (após envio válido): selo (número + "IRIS"), título `stageName`, subtítulo do modelo (`sub`), "via {base}", **aviso**, `stageDescription`, descrição por linguagem, métricas (Creatinina, SDMA, Proteinúria), subestágios do modelo (chips com descrição) e a linha "Pressão arterial:" do TFG, sinais clínicos, "Próximos passos"/"Pontos de avaliação", "Observações para interpretação — IRIS 2026" com as recomendações da `lib`, e o monitoramento.
5. Progressão e subestadiamentos do modelo (seção 5).
6. Rodapé: aviso científico (item 6).

Sem cores com `opacity` em texto, sem `style={{}}`, sem cliente Supabase, sem `getSession`: a página continua estática (classe B da CSP).

### 7.6 Convite de acesso profissional na tela de IRIS (AC19)

**Decisão do @ux: a tela de IRIS não tem convite.** O CTA atual do `ResultCard` ("Salve este resultado no prontuário do paciente" / "Acessar Lab Evolution", `TFGCalculator.tsx:185-196`, com `style` inline) **sai**: promete uma função profissional (prontuário) que o resultado aberto não mostra e manda qualquer visitante para `/lab`, que só admite `admin`/`vet`. O `LeadGateOverlay` sai pelo AC20. Se o @po quiser um convite, ele é **o mesmo bloco da planilha** (8.1), com o mesmo texto e só o link `/auth/login`, colocado depois das recomendações e nunca condicionado ao estágio.

### 7.7 Inventário dos textos clínicos das duas telas (AC1 d, base do AC21)

Legenda das telas: **E** = `/ferramentas/estadiamento-iris` (`estadiamento-iris/page.tsx` + `IRISStagingModel.tsx`); **T** = `/ferramentas/calculadora-tfg` (`calculadora-tfg/page.tsx` + `TFGCalculator.tsx` + `lib/tfg-calculator.ts`). Classificação: **duplicata literal** (mesma cadeia nas duas telas); **exclusivo E/T**; **equivalente não literal** (mesmo assunto com outras palavras). Regra do AC21: nenhum texto clínico novo; só sai, sem decisão do @po, o que for duplicata literal ou não clínico. Os equivalentes não literais **ficam** por padrão; as retiradas propostas (P1 a P7) só valem se o @po registrar.

Atenção para a conferência literal do @qa: E usa `μ` (U+03BC, letra grega) em `μg/dL`; T usa `µ` (U+00B5, sinal de micro) no rótulo `SDMA (µg/dL)` e na `lib` (`sdmaRef`). Não são a mesma cadeia.

| # | Texto | E (arquivo:linha) | T (arquivo:linha) | Classificação | Na tela unificada |
|---|---|---|---|---|---|
| 1 | "Compare os marcadores com as faixas IRIS após o diagnóstico de DRC." | `estadiamento-iris/page.tsx:46` | — | equivalente não literal do 4 | mantém (subtítulo) |
| 2 | "O resultado precisa ser confirmado pelo médico-veterinário." | `estadiamento-iris/page.tsx:47` | — | exclusivo E | mantém no subtítulo **e** como aviso do resultado (7.4) |
| 3 | "Esta ferramenta não mede nem estima a TFG." | — | `calculadora-tfg/page.tsx:55` | exclusivo T | mantém (subtítulo) |
| 4 | "Compare creatinina, SDMA, UPC e pressão arterial com as faixas IRIS 2026." | — | `calculadora-tfg/page.tsx:54` | equivalente não literal do 1 | mantém; **P1**: retirar (o 1 cobre) |
| 5 | "⚠️ Baseado nas diretrizes IRIS 2026. O estadiamento só se aplica a paciente estável, hidratado e com DRC diagnosticada. Não substitui avaliação clínica presencial." | `estadiamento-iris/page.tsx:54-55` | — | equivalente não literal do 6 | mantém; **P2**: retirar (o 6 é mais completo) |
| 6 | "⚠️ Ferramenta educativa baseada nas faixas IRIS 2026. O estadiamento só se aplica após diagnóstico de DRC em paciente estável e hidratado, com resultados confirmados. Não substitui avaliação clínica presencial nem o julgamento do médico-veterinário." | — | `calculadora-tfg/page.tsx:63-65` | equivalente não literal do 5 | mantém (rodapé) |
| 7 | Selo "🔬 Ferramenta gratuita · IRIS 2026" / "🧪 Ferramenta gratuita"; `h1` "Estadiamento IRIS da DRC" / "Calculadora de Estadiamento IRIS" | `:39`, `:41-43` | `:47`, `:50-51` | não clínico | fica o de E (rota sobrevivente) |
| 8 | "Espécie" | `IRISStagingModel.tsx:162` | `TFGCalculator.tsx:303` | duplicata literal | uma vez (legenda do grupo) |
| 9 | "Cão", "Gato" | `:174` (com emoji) | `:312-313` | duplicata literal (emoji decorativo) | uma vez (botões) |
| 10 | "Selecione…" | — | `:311` | não clínico | sai (controle vira botões) |
| 11 | "Creatinina sérica" (+ `*`) | `:202` | "Creatinina sérica (mg/dL)" `:321` | o de E está contido literalmente no de T | rótulo de T |
| 12 | "SDMA" + unidade "μg/dL" | `:203` | "SDMA (µg/dL)" `:341` | contido (mudam a unidade e o caractere µ/μ) | rótulo de T |
| 13 | "Razão P:C Urinária (UPC)" | `:204` | "Razão UPC (proteína/creatinina urinária)" `:359` | equivalente não literal | rótulo de T; **P3**: o de E sai (um só nome acessível) |
| 14 | "Pressão arterial sistólica" + "mmHg" | `:205` | "Pressão arterial sistólica (mmHg)" `:377` | contido literalmente | rótulo de T |
| 15 | "(opcional)" | `:210` | — | não clínico | sai (as dicas de T já dizem "Opcional —") |
| 16 | Placeholders "0,00" | `:219` | "Ex: 2.4", "Ex: 18", "Ex: 0.35", "Ex: 160" `:332,351,369,387` | não clínico | os de T |
| 17 | "Normal: < 1,4" (cão) / "Normal: < 1,6" (gato) | `:202` | "IRIS 2026: cão < 1,4 · gato < 1,6 no estágio 1" `:322` | equivalente não literal | os dois (dica em duas linhas, 7.2); **P4**: retirar o de E |
| 18 | "Normal: < 18" | `:203` | "Opcional — IRIS detecta DRC mais precocemente" `:342` | exclusivos (conteúdos diferentes) | os dois |
| 19 | "Normal: < 0,2" | `:204` | "Opcional — subestadiamento por proteinúria" `:360` | exclusivos | os dois |
| 20 | "Normal: < 140" | `:205` | "Opcional — subestadiamento hipertensivo" `:378` | exclusivos | os dois |
| 21 | "Selecione a espécie"; "Creatinina inválida (0–30 mg/dL)" | — | `:243`, `:247` | exclusivo T | mantém (erros) |
| 22 | "Classificar faixa de estadiamento IRIS" | — | `:406` | exclusivo T | mantém (botão) |
| 23 | "Calculando estadiamento IRIS…" | — | `:401` | não clínico | sai (AC16) |
| 24 | "Insira a creatinina sérica para calcular o estadiamento"; "Os demais campos são opcionais e refinam o resultado" | `:302-303` | — | exclusivo E | mantém (estado vazio) |
| 25 | Nome do estágio: "Estágio 1 — DRC Precoce", "Estágio 2 — DRC Leve", "Estágio 3 — DRC Moderada", "Estágio 4 — DRC Grave (Uremia)" | (E mostra "Estágio N", contido) `:46,63,80,97` | `lib/tfg-calculator.ts:57,63,69,75` | exclusivo T (o "Estágio N" de E está contido) | título do resultado |
| 26 | Subtítulo: "Não Azotêmico", "Azotemia Leve", "Azotemia Moderada", "Azotemia Grave" | `:47,64,81,98` | — | exclusivo E | mantém (resultado e progressão) |
| 27 | Descrição da `lib` (4 textos, ex.: "Azotemia leve. Sinais clínicos geralmente ausentes ou discretos (PU/PD).") | — | `lib/tfg-calculator.ts:58,64,70,76` | exclusivo T | mantém |
| 28 | `tutorDesc` (4) e `vetDesc` (4) | `:50-51,67-68,84-85,101-102` | — | exclusivo E | mantém, conforme a linguagem |
| 29 | "via creatinina" / "via sdma" / "via ambos"; selo "IRIS" | `:249`, `:240` | — | exclusivo E | mantém |
| 30 | Faixa de creatinina do estágio, ex.: "1,4–2,8 mg/dL", "< 1,6 mg/dL" (8 cadeias) | progressão `:48,65,82,99` | métrica `lib/tfg-calculator.ts:157-158,165` | duplicata literal (mesma cadeia, dois usos) | métrica do resultado (T) **e** cartões da progressão (E): não é texto novo |
| 31 | "SDMA" + valor digitado + "µg/dL" / "Não informado"; rótulos "Creatinina", "SDMA", "Proteinúria" | — | `lib:166`, `TFGCalculator.tsx:144-146` | exclusivo T | mantém (métricas) |
| 32 | Proteinúria: "Não proteinúrico", "Borderline", "Proteinúrico", "Não avaliado" | — | `TFGCalculator.tsx:108-111` | "Proteinúrico" é duplicata literal; "Não proteinúrico" × "Não Proteinúrico" e "Borderline" × "Limítrofe" são equivalentes não literais | mantém; **P5**: um só vocabulário (proposta: o de E, que também está nas tabelas de subestadiamento) |
| 33 | Proteinúria do modelo: "Não Proteinúrico" "UPC < 0,2 — sem perda proteica significativa"; "Limítrofe" "Faixa limítrofe específica da espécie"; "Proteinúrico" "Acima da faixa limítrofe da espécie"; prefixo "Proteinúria:" | `:110-112`, `:260` | — | exclusivo E (ver 32) | mantém (chip e tabela) |
| 34 | Pressão: "Pressão arterial:" + "Normotenso", "Pré-hipertensivo", "Hipertensivo", "Gravemente hipertensivo" | — | `TFGCalculator.tsx:115-118,160` | "Normotenso" é duplicata literal; os demais são equivalentes não literais de 35 | mantém; **P6**: retirar a linha de T (o chip de E traz rótulo e descrição) |
| 35 | Pressão do modelo: "Normotenso" "< 140 mmHg — pressão arterial normal"; "Pré-hipertenso" "140–159 mmHg — risco baixo de lesão orgânica"; "Hipertenso" "160–179 mmHg — risco moderado de lesão orgânica"; "Hiper. Grave" "≥ 180 mmHg — risco alto de lesão orgânica"; prefixo "PA:" | `:116-119`, `:267` | — | exclusivo E | mantém (chip e tabela) |
| 36 | "Sinais clínicos:" + `signs.tutor` (4) e `signs.vet` (4) | `:54,71,88,105`, `:277` | — | exclusivo E | mantém |
| 37 | "Próximos passos" / "Pontos de avaliação" + `tutorRecs` (12) e `vetRecs` (12) | `:52-53,69-70,86-87,103-104`, `:286` | — | exclusivo E | mantém |
| 38 | "Observações para interpretação — IRIS 2026" + recomendações da `lib` (5 possíveis, ex.: "Confirmar DRC em paciente estável e adequadamente hidratado; este resultado isolado não estabelece diagnóstico.") | — | `TFGCalculator.tsx:169`, `lib:123-132` | exclusivo T (a primeira é equivalente não literal de "Confirmar DRC em paciente estável e hidratado", `vetRecs` do estágio 1) | mantém; **P7**: nenhuma retirada proposta (as duas listas têm papéis diferentes) |
| 39 | "⏱ Defina o intervalo de monitoramento com o veterinário responsável." | — | `TFGCalculator.tsx:180`, `lib:60,66,72,78` | exclusivo T | mantém |
| 40 | "Progressão da Doença Renal Crônica"; "Faixas de estadiamento segundo as diretrizes IRIS 2026"; "Estágio {N}"; "SDMA {faixa}" (8, ex.: "SDMA 18–35 μg/dL") | `:309,311,368,372` | — | exclusivo E | mantém |
| 41 | "Sub-estadiamento por Proteinúria (UPC)"; "Sub-estadiamento por Pressão Arterial"; colunas com o trecho antes do "—" ("UPC < 0,2", "< 140 mmHg", "140–159 mmHg", "160–179 mmHg", "≥ 180 mmHg") | `:391,409,399,417` | — | exclusivo E | mantém |
| 42 | "Salve este resultado no prontuário do paciente"; "Acessar Lab Evolution" | — | `TFGCalculator.tsx:187,193` | não clínico (funil) | sai (7.6) |
| 43 | `LeadGateOverlay`: "Ver estadiamento completo", "Crie uma conta gratuita para acessar o protocolo IRIS completo, recomendações clínicas e exportação do resultado.", "Criar conta grátis", "Já tenho conta — entrar"; bloco parcial dos estágios 2–4 | — | `TFGCalculator.tsx:58-101,419-440` | não clínico (funil) | sai (AC20) |

Resumo: nenhum texto clínico novo. Saem só duplicatas literais (8, 9), rótulos contidos em outro (11, 12, 14), textos não clínicos (7 de T, 10, 15, 16 de E, 23, 42, 43). Os equivalentes não literais ficam até decisão do @po (P1 a P6). Depois da Onda 4, o @qa confere a tela unificada contra esta tabela (AC21).

---

## 8. Planilha gratuita (AC13, AC19)

### 8.1 `LeadGate` e banner alinhados à política de papéis (AC19)

Vocabulário do `VetOnlyGate` (`VetOnlyGate.tsx:137,163`). Textos exatos:

- **Linha de status** (nova no `LeadGate`, literal do `VetOnlyGate`): `O auto cadastro profissional permanece indisponível até a implantação do processo seguro de aprovação.`
- **Prefixo de contexto** (texto de interface novo, não clínico): `Recurso do acesso profissional.` antes da linha de status.
- **Único link:** `Já tenho conta — entrar` → `/auth/login` (literal do `VetOnlyGate`). Sai o CTA "Criar Conta Gratuita" e o ícone `Sparkles`; o padrão `ctaHref='/auth/cadastro'` deixa de existir. Nenhum link para `/auth/cadastro` nos gates.
- **Títulos dos gates:** ficam ("Leitura com Inteligência Artificial", "Sincronização na Nuvem", "Portal do Tutor", "Gestão de Prontuários Completa", "Upload Automático de Exames").
- **Descrições:** ficam, cortando só o trecho que condiciona a função à conta gratuita: em "Gestão de Prontuários Completa" sai " criando uma conta gratuita" (fica "…laudos de imagem (ultrassom, raio-x) e muito mais."); em "Upload Automático de Exames" sai a frase "Crie uma conta gratuita para testar.".
- **Banner de `FreeLabApp.tsx:246-253`:** fica `💡 Seus dados ficam salvos neste navegador (localStorage).`; o resto vira `Backup na nuvem, sincronização segura e leitura automática de PDFs via Inteligência Artificial fazem parte do acesso profissional, em implantação.` + link `Já tenho conta — entrar` → `/auth/login`. Texto de interface, sem conteúdo clínico.
- **Decisão do @ux:** não usar o link "Ver situação do acesso profissional" → `/auth/cadastro` do `VetOnlyGate`. Motivo: o teste do AC19/AC20 proíbe link para `/auth/cadastro` junto de promessa profissional, e a página de cadastro só cria tutor.
- Ícone `Lock` do `LeadGate` recebe `aria-hidden`; o título do gate é `h4` hoje e deve seguir a hierarquia da aba (o @dev confere com o axe `heading-order`).

### 8.2 Alternativa textual dos gráficos (AC13)

**Formato:** para cada gráfico, um `<figure>` com `<figcaption>` (o título atual "{parâmetro} ({unidade})" ou "Evolução Comparativa") e, logo abaixo do gráfico, um `<details>` fechado por padrão cujo `<summary>` é `Ver dados do gráfico em tabela` (texto de interface novo). O `<summary>` é alcançável por Tab e abre com Enter/Espaço; a tabela é a alternativa equivalente para leitor de tela e para quem usa teclado.

**O gráfico em si:** `LineChart` com `accessibilityLayer={false}` e o contêiner do `ResponsiveContainer` com `aria-hidden="true"`. Motivo (**decisão do @ux**): o `recharts` 3.8.1 instalado liga a camada de acessibilidade por padrão (SVG focável); o SVG não traz os valores de forma utilizável, e um elemento focável dentro de `aria-hidden` violaria `aria-hidden-focus` no axe. A tabela é a fonte equivalente.

**Conteúdo, modo até 3 parâmetros (um gráfico por parâmetro):**

- `<caption>`: `{parâmetro} ({unidade}): valores por data de exame`; quando houver referência (a mesma usada pelas linhas "Mín"/"Máx"), uma segunda linha `Referência: {mín}–{máx} {unidade}`; sem referência, omite.
- Colunas (`<th scope="col">`): `Data do exame` | `Valor ({unidade})` | `Situação`.
- Linhas: uma por exame, na mesma ordem do eixo X; a data como no eixo (`examDate`); o valor como digitado; `—` quando o exame não tem o parâmetro.
- `Situação`: os textos que a tabela evolutiva da planilha já usa (`FreeEvolutionTable.tsx:333-336`, sem a vírgula inicial): `fora do intervalo de referência`, `dentro do intervalo de referência informado`, `intervalo de referência não informado ou inválido`; `—` sem valor.

**Conteúdo, modo comparativo (mais de 3 parâmetros):** uma tabela só, `caption` `Evolução comparativa: valores por data de exame`; colunas `Data do exame` + uma por parâmetro selecionado (`{parâmetro} ({unidade})`); depois da tabela, uma lista `Referências:` com `{parâmetro}: {mín}–{máx} {unidade}` dos que têm referência.

**Acompanha a seleção:** as tabelas são derivadas dos mesmos `selected` e `chartData` do gráfico; selecionar ou desmarcar um parâmetro muda gráfico e tabela juntos.

**Seletor de parâmetros:** contêiner `role="group"` com `aria-labelledby` apontando para o "Parâmetros" (que ganha `id`); cada botão com `aria-pressed={selecionado}` e, quando selecionado, ícone `Check` (`aria-hidden`) além da cor. **Decisão do @ux:** o estado selecionado passa a ter estilo único por classe (`border-brand-600 bg-brand-600 text-white dark:border-gold-400 dark:bg-gold-400 dark:text-navy-900`) e o `style={{ backgroundColor }}` por parâmetro sai. Motivos: hoje o índice da cor do botão (posição em `allParams`) não bate com o da linha (posição em `selected`), então a cor do botão engana; e a retirada diminui o `style` inline.

**Cor não pode ser o único indicador:** no comparativo, as séries se distinguem por cor; acrescentar `strokeDasharray` diferente por série (recomendação) e manter a legenda com o nome. A tabela é a garantia normativa. Rótulos das linhas de referência: "Mín" em `#BB4D00` (`amber-700`) e "Máx" em `#C10007` (`red-700`) no claro; no escuro "Mín" mantém `#F59E0B` e "Máx" passa a `#FF6467` (`red-400`) (tabela 22). As cores das linhas passam 3:1 nos dois temas (tabela 23).

---

## 9. Verificável por máquina × exige leitor de tela real

| Item | Máquina (como) | Leitor de tela real (roteiro do AC24) |
|---|---|---|
| Contraste dos pares das tabelas 1 a 24, inclusive gradiente ponto a ponto | teste unitário do AC6 (lê `globals.css`, recalcula, falha abaixo do limiar) | — |
| Contraste renderizado nas rotas e estados do AC22 | axe `color-contrast` (exceto gradiente: "incompleto", coberto pelo AC6) | — |
| Cascata do mecanismo (namespace `--text-color-*`, `.dark`, ilhas) | axe nos dois temas; leitura do CSS compilado | — |
| Nome acessível dos campos e botões; `aria-pressed`; `aria-describedby` dica → erro; `aria-invalid` só com erro | `toMatchAriaSnapshot`, `getByRole(..., { name, pressed })`, atributos | se a dica e o erro são lidos ao focar, e em que ordem |
| Foco no primeiro inválido em ordem de DOM; foco não se move sem erro | Playwright com `page.keyboard` e `toBeFocused()` | — |
| Região viva montada desde o primeiro render, com o texto esperado após envio | Playwright: existe com `role="status"` antes do envio; texto depois | se é **anunciada**, quando, e se não há anúncio duplo |
| Resumo de erros anunciado uma vez por envio | texto e `role` por Playwright | se o anúncio acontece e não repete a mensagem do campo |
| "(obrigatório)" + `required` | árvore de acessibilidade | verbosidade real ("obrigatório" duas vezes?) |
| `FieldGroup`: erro pela descrição do `fieldset` | atributos | se o leitor lê a descrição do grupo ao entrar nele (varia entre NVDA, JAWS, VoiceOver e TalkBack) |
| ECC: `aria-labelledby` rótulo + valor | árvore de acessibilidade | se o nome soa natural |
| Operação só por teclado e foco visível | Playwright (Tab, Enter, Espaço; estilo de foco presente) | — |
| `aria-current` na progressão e nos subestágios | atributos | se é anunciado de forma útil |
| Alternativa dos gráficos acompanha a seleção; `details`/`summary` por Tab | Playwright (conteúdo da tabela muda com `aria-pressed`) | navegação na tabela, leitura de `caption` e cabeçalhos |
| Nenhum link `/auth/cadastro` junto de promessa profissional; aviso no resultado do estágio 3 | E2E público (AC19, AC20) | leitura do aviso junto do anúncio |
| Inventário de textos (AC21) | conferência textual pelo @qa (busca das cadeias) | — |
| Julgamento visual (hierarquia com `slate-400` = `slate-500`, dourado escuro, gradiente dourado) | — | revisão visual humana (@ux) |

---

## 10. Decisões e pendências

### 10.1 Decisões do @ux (motivo resumido)

1. Mecanismo do AC2 = namespace `--text-color-slate-400/500` → `--text-muted` (alcança tudo de uma vez, só texto).
2. `text-slate-500` entra no mecanismo (reprova a 4,48 no fundo das ferramentas).
3. `--text-muted` claro `#53647D` (passo da rampa slate, mínimo 5,31); escuro `#90A1B9` (sem mudança visual no escuro).
4. Regra de ilha clara no escuro por `[class*="dark:bg-"]` (alternativa arquivo a arquivo registrada).
5. `--color-gold-700` = `#6B5318` (valor existente de `sand-700`), aplicado por classe só onde o fundo é claro.
6. `.text-gradient-brand` no escuro = gradiente dourado existente, com exceção nas ilhas.
7. `science-500` no escuro passa a valer `science-400`.
8. Foco no escuro com anel `gold-400`; borda do `Field` `slate-500`/`white/40`.
9. `Field` com filho em função de renderização; `FieldGroup` sem `aria-invalid`.
10. "(obrigatório)" dentro do rótulo + `required`.
11. Resumo `role="status"` polite, esvaziado e repreenchido a cada envio, sem mensagens.
12. Mensagem nova única: `Informe a creatinina sérica atual` (IRA).
13. FreeExamForm valida data e parâmetros juntos.
14. IRIS: `IRISStagingModel` sobrevive; formulário com envio; espécie sem padrão; resultado esvazia ao mudar campo.
15. Região viva do IRIS em `sr-only`, com estágio, base e aviso.
16. Aviso do ramo A = `estadiamento-iris/page.tsx:47`.
17. Sem convite na tela de IRIS; CTA do prontuário sai.
18. Gates da planilha só com `/auth/login`.
19. Gráficos: `accessibilityLayer={false}` + `aria-hidden`, tabela em `details`; seletor com estilo único e sem `style`.

### 10.2 Para o @po decidir

- **P1 a P6** do inventário (retirada de equivalentes não literais). Sem decisão, a tela mostra os dois textos de cada par, como especificado.
- Confirmar a mensagem nova do IRA (`Informe a creatinina sérica atual`) ou mantê-lo silencioso.
- Confirmar "sem convite" na tela de IRIS (7.6).

---

## 11. Não medido ou em aberto

- **Cascata em navegador:** não conferida (download do Chromium recusado pelo proxy); só compilação e leitura do CSS gerado. O axe da Onda 5 confere.
- **Vitrine da home:** o fundo do cartão `bg-gradient-to-br from-{cor}-500/20 to-{cor}-600/10` foi **aproximado** no ponto médio, como `{cor}-500` a 15% sobre as duas pontas do gradiente da seção (`#0F2244` e `#091530`); a cor exata no canto do selo depende da geometria. A proposta (`text-sand-300`) tem folga (mínimo 5,10).
- **Auroras, `backdrop-filter` e brilhos** (`.aurora`, `.aurora-light`, `blur`, radiais com alfa ≤ 6%): ignorados; não medido.
- **Superfícies `dark:bg-white/10` com texto secundário:** medidas como fundo (4,45 e 4,10), mas os usos não foram enumerados um a um.
- **Ilhas claras e texto `slate` sobre superfície escura no `/lab`:** não verificado uso a uso (`ITER-005.1`).
- **`.text-gradient-sky`** (`app/page.tsx:240`): não medido (fora do AC4).
- **Fundos em degradê `bg-theme-*` da home:** medidos nas pontas (`#FFFFFF`, `#EBF1FC`, `#F5F8FF`); o texto fica entre elas, e a proposta passa nas três.
- **Leitor de tela real:** nada nesta especificação afirma o que um leitor anuncia; a coluna da direita da seção 9 é o insumo do roteiro do AC24, a executar pelo dono (AC24a).

---

## Apêndice A. Núcleo do cálculo (para o teste do AC6)

```js
// OKLCH (Tailwind v4) -> sRGB codificado, com recorte ao gamut
function oklchToSrgb(L, C, H) {            // L em 0..1 (ex.: 70.4% -> 0.704)
  const h = H * Math.PI / 180, a = C * Math.cos(h), b = C * Math.sin(h)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3
  const lin = [ 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
               -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
               -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s ]
  return lin.map(v => { v = Math.min(1, Math.max(0, v))
    return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)) })
}
const over = (fg, alpha, bg) => fg.map((v, i) => v * alpha + bg[i] * (1 - alpha))   // composição em sRGB
const lin = v => (v /= 255, v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
const ratio = (x, y) => { const [a, b] = [lum(x), lum(y)].sort((p, q) => q - p); return (a + 0.05) / (b + 0.05) }
// gradiente: amostrar t = 0..1 em 201 passos, interpolar entre as paradas em sRGB e guardar o mínimo de ratio(amostra, fundo)
```
