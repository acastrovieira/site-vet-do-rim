# REL-FIX-121 — Legenda da tabela evolutiva da ficha do paciente: o contraste efetivo já passa de 4,5:1 nos dois modos (a conta de 2,63:1 usou a cor errada); fixar texto e cor com teste (só teste)

**Status:** Draft (2026-12-15)
**Tipo:** só teste (SDC) · **Data:** 2026-12-15
**Origem:** item **B-169** de `docs/plano-conclusao-2026-12.md:219` (linha que começa com `| B-169 |`), aberta pela `REL-FIX-109` (`docs/stories/REL-FIX-109.tabela-evolutiva-valor-sem-unidade-marcado-na-propria-celula.md`, seção "3. Estilo e contraste" e "Texto proposto para o plano").
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,1 d (a do plano; palpite, não medido).
**Dependência:** B-54 (`REL-FIX-109`, no `main`).
**Base:** `main` em `c0cd651`; `npm test` na raiz do worktree: **2755 testes, 2755 pass, 0 fail**, "Piso de cobertura: OK." (medido hoje; o número de `regras-comuns.md` é de outra base).
**Sem banco, sem migration, sem E2E, sem tela, sem `.github/`, sem `supabase/`, sem `.aiox-core/`.** Muda no máximo um arquivo de teste novo; nenhuma linha de `web/src`.
**Como foi conferido:** leitura (arquivo:linha) mais execução fora da árvore: (a) o auxiliar do projeto `web/tests/unit/support/contrast.ts` (`loadProjectTheme`) sobre `web/src/app/globals.css` e a paleta instalada do Tailwind; (b) o CSS compilado de verdade pelo `@tailwindcss/postcss` do projeto sobre `globals.css`, em pasta fora da árvore (`/tmp/claude-0/s/944647417887/scratchpad/b169-css/`). `web/node_modules` por link temporário, removido antes do commit. Nenhum navegador.

## Problema

### Em linguagem simples

Embaixo da tabela de exames da ficha do paciente há uma fileira de explicações pequenas ("Acima da referência", "Abaixo da referência", "Subindo", "Descendo", "Estável", e, quando existe, "sem unidade"). A linha B-169 dizia que esse texto cinza era claro demais para ler (2,63:1, abaixo do mínimo de 4,5:1 que a norma de acessibilidade pede para letra pequena).

**Essa conta usou a cor errada.** O 2,63:1 é o da cor "cinza 400" da paleta do Tailwind sobre branco. Mas este projeto, desde a `ITER-005` (AC2), **troca** essa cinza por outra, mais escura, só quando é usada como cor de letra (`web/src/app/globals.css:86-93`). A cor que o usuário realmente vê hoje na legenda, medida com as cores lidas do próprio repositório, é:

- **Modo claro:** cinza-azulado `#53647D` sobre o fundo da página `#F5F8FF`: **5,66:1** (sobre branco, 6,02:1). Passa.
- **Modo escuro:** azul-acinzentado `#7A9BC8` sobre o fundo `#0C1E3D`: **5,79:1**. Passa.

Ou seja: **hoje a legenda já é legível pela norma** nos dois modos, e o que a B-169 pedia (contraste de pelo menos 4,5:1) **já está atendido sem mudar nada na tela**. O que falta é só uma **trava**: nenhum teste hoje prende a cor da legenda; se alguém trocar a classe por uma mais clara (ou tirar a troca de cor do tema), o contraste volta a falhar e nada avisa. Esta story não muda como a tela parece: ela acrescenta o teste que avisa.

### Técnico

O componente (`web/src/components/lab/LabEvolutionTable.tsx:200`) escreve a legenda com `text-[11px] text-slate-400 dark:text-science-400`. Duas camadas de cor decidem o que aparece:

1. `globals.css:92` (`@theme`): `--text-color-slate-400: var(--text-muted)`. No Tailwind 4 a utilidade `text-*` procura `--text-color-*` antes de `--color-*`, então `text-slate-400` vira `--text-muted`: `#53647D` no claro (`globals.css:100-107`, `:root`), `#90A1B9` no escuro (`globals.css:682`, `.dark`).
2. `dark:text-science-400` (`web/src/components/lab/LabEvolutionTable.tsx:200`) usa `--color-science-400 = #7A9BC8` (`globals.css:62`); não há `--text-color-science-400`, então a troca não o alcança. No escuro essa regra vence a de `text-slate-400` (mesma especificidade, vem depois no CSS compilado).

O 2,63:1 da `REL-FIX-109` (`docs/stories/REL-FIX-109...md:278`, `:300`, `:333`) é `--color-slate-400` da paleta (`#90A1B9`) sobre branco: confere com a conta abaixo (2,63:1), mas esse não é o valor aplicado à letra no claro.

## Medidas (hoje, `c0cd651`)

### Fundo real atrás da legenda

A legenda é o último filho do `<div className="space-y-3">` do componente (`LabEvolutionTable.tsx:112`, legenda `:199-224`), **fora** da tabela e sem fundo próprio. Subindo: `<div id="evolucao-laboratorial" className="scroll-mt-6">` (`web/src/app/lab/pacientes/[petId]/page.tsx:350`, sem fundo) → `<div className="space-y-6">` (`:194`, sem fundo) → `<main id="main-content" ... className="mx-auto w-full min-w-0 max-w-6xl flex-1 p-6 lg:p-8">` (`web/src/components/lab/LabShell.tsx:283`, sem fundo) → `<div className="flex min-h-screen w-full min-w-0 overflow-x-hidden">` (`LabShell.tsx:159`, sem fundo) → `<body className="min-h-full flex flex-col transition-colors duration-300">` (`web/src/app/layout.tsx:93`, sem fundo em classe) → `body { background: var(--bg-main) }` (`globals.css:125-126`) e `html { background-color: var(--bg-main) }` (`globals.css:119-121`). A página do Lab não é `.ilha-clara` (`grep ilha-clara web/src`: só três páginas de `ferramentas`), então a troca do escuro vale.

| Modo | Fundo | Origem (arquivo:linha) |
|---|---|---|
| Claro | `--bg-main` = `#F5F8FF` | `globals.css:101` |
| Escuro | `--bg-main` = `#0C1E3D` | `globals.css:677` (`.dark`) |

### Contraste atual (WCAG 2.x; script do projeto, valores truncados a duas casas como em `iter005-contraste-texto.test.ts`)

| Cor | Valor | Sobre claro `#F5F8FF` | Sobre branco `#FFFFFF` | Sobre escuro `#0C1E3D` |
|---|---|---|---|---|
| `slate-400` da paleta (`--color-slate-400`; conta antiga da 109) | `#90A1B9` | 2,47 | **2,63** | 6,29 |
| `text-slate-400` efetivo no claro (`--text-muted`) | `#53647D` | **5,66** | 6,02 | 2,74 (não é usada no escuro) |
| `dark:text-science-400` efetivo no escuro (`--color-science-400`) | `#7A9BC8` | 2,68 (não usada no claro) | 2,85 | **5,79** |

O CSS compilado confirma a cadeia: `.text-slate-400 { color: var(--text-color-slate-400) }`, `--text-color-slate-400: var(--text-muted)` (`globals.css:92`) e `.dark\:text-science-400:where(.dark, .dark *) { color: var(--color-science-400) }` vem depois (`out.css` compilado, linhas 2909-2911, 221 e 5488-5491; em `globals.css` a declaração é a linha 92).

### O que só um navegador confirmaria

- Que a classe `dark` está mesmo no `<html>` quando o veterinário usa o modo escuro (o provedor de tema `NonceDocumentTheme`, `web/src/components/providers/DocumentTheme.tsx`, não foi executado).
- A cor final pintada na tela (suavização, `transition-colors duration-300` do `<body>`, perfis de cor do monitor) e o fundo exato de pixel; a conta usa os valores declarados no CSS.
- Leitura real em celular/sol; a conta é só razão de luminância.

## Candidatas de cor já existentes na paleta (para o caso de o `@po` ou o `@ux-design-expert` querer mais margem; **não há mudança proposta**)

Como a cor efetiva já passa, **nenhuma troca é necessária** para cumprir o 4,5:1 da B-169. Por completude, valores medidos pelo mesmo script para tokens que já existem em `globals.css` (letra, nenhum token novo):

| Token (letra) | Valor | Claro `#F5F8FF` | Branco | Escuro `#0C1E3D` | Passa nos dois modos? |
|---|---|---|---|---|---|
| `text-slate-400` + `dark:text-science-400` (hoje) | `#53647D` / `#7A9BC8` | 5,66 | 6,02 | 5,79 | sim |
| `text-slate-400` + `dark:text-slate-400` (escuro vira `--text-muted` = `#90A1B9`) | `#53647D` / `#90A1B9` | 5,66 | 6,02 | 6,29 | sim (um pouco mais de margem no escuro) |
| `text-slate-500` + `dark:text-science-400` | `#53647D` / `#7A9BC8` (`globals.css:92`, mesmo `--text-muted`) | 5,66 | 6,02 | 5,79 | sim, **igual a hoje** (slate-500 também aponta para `--text-muted`) |
| `science-500` (letra) | `#4F72A6` no claro | 4,60 | 4,89 | 3,38 (no escuro vale `science-400`, 5,79) | sim, com margem menor no claro |

Cores da paleta usadas **direto** sem a troca (`--color-slate-500` `#62748E`, `--color-science-500` `#4F72A6` fora da troca) não são candidatas melhores: `slate-500` da paleta dá 4,48 no `--bg-main` claro (abaixo de 4,5). Não escolho cor: a decisão, se houver, é do `@ux-design-expert`/`@po`.

**Pergunta ao dono:** nenhuma. A aparência não muda (nenhuma classe muda). Se o `@po` preferir **escurecer** a legenda para ter folga maior, isso muda a aparência e seria decisão do dono; não está nesta story.

## Decisão pedida ao `@po` (antes do `@dev`)

A B-169 foi escrita com a conta errada; o critério dela ("contraste medido ... de pelo menos 4,5:1") **já está satisfeito**. Duas saídas:

- **Opção A (recomendada, proposta aqui):** fechar a B-169 como "premissa desatualizada, medida" e fazer só o teste que trava a cor (esta story, só teste, 0,1 d).
- **Opção B:** fechar a B-169 sem código nem teste, só com a medida registrada (custo ~0; o risco de regressão sem aviso permanece, pois nenhum teste pega a legenda hoje: `grep -rn "LabEvolutionTable" web/tests` só toca `lab-evolucao-*` e guardrails de texto, nenhum prende cor).

As seções abaixo descrevem a Opção A.

## Escopo

**Dentro:** a legenda (`web/src/components/lab/LabEvolutionTable.tsx:199-224`): o contêiner `text-[11px] text-slate-400 dark:text-science-400` e o texto dos rótulos. Um arquivo de teste novo, sem alterar o componente nem `globals.css`.

**Fora:** qualquer mudança de classe, de cor ou de tamanho; a amostra "sem unidade" (tem cor própria, `text-amber-800 dark:text-amber-300`, fixada pela `REL-FIX-109`, 6,61:1 / 8,87:1); os outros `text-slate-400` do arquivo (`:104`, `:120`, `:266`, `:268`, `:321`; todos já passam pela mesma troca do tema, mas não foram medidos um a um aqui: dos de `:266`/`:268` são ícones `<svg>`), e os do resto do projeto. **Se o `@dev` ou o `@qa` encontrarem algum que não passe, vira linha nova do plano a partir de B-190** (último número usado no plano: B-182; B-183 a B-189 podem estar reservadas a outras stories), não entra aqui.

## Critérios de aceite

- [ ] **AC1 (medido, claro).** Um teste novo em `web/tests/unit/` lê as classes reais do contêiner da legenda (renderizando o componente com o auxiliar `carregarTsx`/`renderizar` de `web/tests/unit/support/render/render.ts`, como em `web/tests/unit/lab-evolucao-valor-sem-unidade.test.ts:11`) e calcula, com `loadProjectTheme`, o contraste da cor de letra do modo claro sobre `--bg-main` claro **e** sobre branco: **≥ 4,5:1** (hoje 5,66 e 6,02).
- [ ] **AC2 (medido, escuro).** Mesmo teste: a cor de letra do modo escuro (a classe `dark:text-*` do contêiner; se não houver, a de `text-*` no escuro) sobre `--bg-main` escuro: **≥ 4,5:1** (hoje 5,79).
- [ ] **AC3 (texto e cor fixados).** O mesmo teste afirma, com literais escritos à mão (o componente não é oráculo), as classes `text-[11px]`, `text-slate-400` e `dark:text-science-400` no contêiner da legenda e os cinco rótulos hoje presentes em ordem (`Acima da referência`, `Abaixo da referência`, `Subindo`, `Descendo`, `Estável`), de modo que trocar a cor ou o texto sem decisão quebre o teste.
- [ ] **AC4 (a troca do tema é pré-condição).** O teste também afirma que `theme.textColor('slate-400', 'light')` **não** é a cor da paleta (`#90A1B9`) para que o 5,66 não passe por acidente se alguém tirar `--text-color-slate-400` de `globals.css:92` (o teste `iter005-contraste-texto.test.ts` já tem a asserção equivalente em `--text-muted`; esta é a ligação específica da legenda).
- [ ] **AC5 (nada mais muda).** `git diff` do componente, de `globals.css` e de qualquer outro `web/src/**` é vazio; só aparece o arquivo de teste novo (mais, na revisão do `@po`, o texto do plano).
- [ ] **AC6 (gate).** `npm run lint`, `npm run typecheck` e `npm test` verdes na raiz do worktree; `npm test` com **2756 ou mais** testes (base 2755) e "Piso de cobertura: OK."; sem teste existente removido nem afrouxado.

## Mutantes candidatos (não executados; o `@qa` roda em cópia `git archive HEAD` fora da árvore)

Cada um deve ser pego por pelo menos um AC; se algum sobreviver, o teste é insuficiente.

| # | Mutação no componente ou no tema | AC que deve falhar |
|---|---|---|
| M1 | `text-slate-400` → `text-slate-300` na legenda (letra mais clara no claro) | AC1 e AC3 |
| M2 | `dark:text-science-400` → `dark:text-science-700` (letra escura demais no escuro) | AC2 e AC3 |
| M3 | Tirar `dark:text-science-400` (no escuro vira `#90A1B9`, 6,29: contraste passa, mas a classe muda) | AC3 (e só ele: deixa claro que AC3 trava a classe, AC1/AC2 travam o valor) |
| M4 | `globals.css:92`: remover `--text-color-slate-400: var(--text-muted)` (`text-slate-400` volta a `#90A1B9`, 2,63:1 sobre branco, a conta antiga) | AC1 e AC4 |
| M5 | Trocar `Estável` por outro rótulo ou reordenar `Subindo`/`Descendo` | AC3 |
| M6 | `text-[11px]` → `text-[8px]` (tamanho menor; não muda o contraste, só fixa o tamanho) | AC3 |

## Riscos e pontos de atenção

| Risco | Tratamento |
|---|---|
| O teste vira espelho do componente (lê a classe e confere a classe) | AC3 usa literais escritos à mão; AC1/AC2 calculam do tema real, não de um número copiado |
| `loadProjectTheme` não interpreta uma classe nova (por exemplo `dark:text-science-400` sem variante de `text-color`) | `theme.textColor('science-400', 'dark')` já devolve `#7A9BC8` hoje (medido); se o auxiliar não reconhecer uma classe futura, o teste quebra em voz alta, não passa calado |
| Quem mexer na cor da legenda depois não sabe o limite | O comentário do teste cita `docs/ux/especificacao-contraste-e-field.md` e esta story |

## Não conferido

- Nada no navegador (ver "O que só um navegador confirmaria").
- Os outros `text-slate-400` do componente e do projeto não foram medidos um a um aqui (o teste `iter005-contraste-texto.test.ts` mede o token contra uma lista de fundos reais, não classe por classe).
- Não verifiquei se B-183 a B-189 estão reservadas; o plano só tem linhas até B-182 e a instrução do orquestrador manda começar a partir de B-190.
- Não conferi a lista exata dos rótulos da legenda renderizados com `temValorSemUnidade` falso em todos os caminhos além da leitura do JSX (`LabEvolutionTable.tsx:199-224`).

## Texto proposto para o plano

Linha **B-169** reescrita (uma linha física, 6 colunas, 7 barras; marcadores `{PR}`, `{merge}`, `{CI}` para o orquestrador preencher):

| B-169 | Legenda da tabela evolutiva da ficha do paciente (`web/src/components/lab/LabEvolutionTable.tsx:200`, `text-[11px] text-slate-400 dark:text-science-400`): o 2,63:1 da `REL-FIX-109` era a cor `slate-400` da paleta sobre branco; a cor aplicada à letra (`ITER-005` AC2, `globals.css:92`) mede 5,66:1 no claro (fundo `--bg-main` `#F5F8FF`; 6,02:1 sobre branco) e 5,79:1 no escuro (fundo `#0C1E3D`), ambos acima de 4,5:1, medidos hoje sem navegador. Nenhum teste prendia a cor da legenda. `REL-FIX-121` (só teste, PR {PR}, merge {merge}, CI {CI}) fixa o texto e a cor com cálculo do tema real; nenhuma classe muda. Outros `text-slate-400` fora do escopo; achado novo vira linha a partir de B-190 | `@sm` `@po` `@dev` `@qa` | B-54 (`REL-FIX-109` mesclada) | 0,1 d (palpite, não medido) | contraste ≥ 4,5:1 medido no claro e no escuro sobre o fundo real da página; teste que fixa texto e cor; `lint`, `typecheck` e `test` verdes |

## Tarefas

- [ ] `@po`: escolher a Opção A ou B (ver "Decisão pedida ao `@po`") e validar (`*validate-story-draft`).
- [ ] `@dev` (se A): criar `web/tests/unit/lab-evolucao-legenda-contraste.test.ts` com AC1 a AC4; sem tocar `web/src`.
- [ ] `@qa`: rodar M1 a M6 em cópia fora da árvore; `lint`, `typecheck`, `test`.

## File List

- `docs/stories/REL-FIX-121.legenda-da-tabela-evolutiva-contraste-efetivo-ja-passa-fixar-com-teste-so-teste.md` (esta story)
- (a criar pelo `@dev`) `web/tests/unit/lab-evolucao-legenda-contraste.test.ts`

## Change Log

| Data | Quem | O quê |
|---|---|---|
| 2026-12-15 | `@sm` (River) | Story criada em Draft a partir da B-169; medida do contraste efetivo (5,66 / 5,79) e achado de que a conta de 2,63:1 usou a cor da paleta, não a cor aplicada |
