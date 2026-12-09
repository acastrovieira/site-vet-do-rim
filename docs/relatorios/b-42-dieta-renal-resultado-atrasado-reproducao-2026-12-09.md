# B-42: reprodução do resultado atrasado da Dieta Renal (2026-12-09)

**Agente:** `@qa` (Quinn). **Base:** `origin/main` = `de373dc` (worktree `local/b42`). **Escopo:** só reprodução, somente leitura do código do site.
**Veredito:** **reprodução confirmada** no Chromium (build de produção) e no React simulado dos testes de componente. O passo seguinte depende de decisão do dono (ver o fim).

## O que não foi tocado

- Nada em `web/src` do worktree. `DietaRenalCalculator.tsx` e `dieta-renal/page.tsx` ficaram sem alteração.
- Contenção intacta: `/ferramentas/dieta-renal` segue com `ClinicalReviewNotice` e `robots: { index: false }` (`page.tsx:22` e `:49`), sem entrada em `web/src/app/sitemap.ts` (nenhuma ocorrência de `dieta`). O teste existente `renal diet calculator is contained during clinical review` (`tools-functional.spec.ts:104`) passou no mesmo build (2 de 2, junto com `dieta-renal renders without layout overflow`).
- Nenhuma fórmula, faixa ou texto clínico foi avaliado. Os números abaixo servem só para identificar **de quais entradas** veio o resultado exibido; não são julgados.

## Achado de contexto: o componente não é alcançável no site

`DietaRenalCalculator` não é importado por nenhum arquivo de `web/src` (busca por `DietaRenalCalculator` em `web/src`: só a definição). A página pública mostra só o aviso de revisão, sem o botão "Calcular quantidade diária" (o teste de contenção confere `toHaveCount(0)`). **Hoje nenhum usuário consegue chegar a esse comportamento.** Ele passa a valer no dia em que a calculadora for reativada (homologação da `HOMOL-003`/C-06).

Para reproduzir no navegador, a cópia descartável ganhou uma rota de teste (`src/app/b42-harness/page.tsx`, só na cópia) que monta `<DietaRenalCalculator />` sem alteração.

## Como foi executado

Cópia fora da árvore em `/tmp/claude-0/s/745113839148/scratchpad/b42-qa/` (`git archive HEAD web supabase`, `web/node_modules` por `cp -al`), **apagada no fim**. Nada disso foi versionado.

1. **Unidade (React simulado):** `web/tests/unit/b42-reproducao-descartavel.test.ts`, com `tests/unit/support/componente/componente.ts` (fonte real do componente; o stub de `lucide-react` da cópia ganhou os 9 ícones do componente) e `mock.timers` do `node:test` para o `setTimeout` de 500 ms.
   `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test --test-reporter=spec tests/unit/b42-reproducao-descartavel.test.ts` (de `web/`): **6 de 6 passaram** (as asserções afirmam o defeito).
2. **Navegador:** `npm run build` (de `web/`, exit 0, rota `/b42-harness` listada), depois
   `PLAYWRIGHT_BROWSERS_PATH=<dir com links chromium-1228 e chromium_headless_shell-1228 para os 1243 de /opt/pw-browsers> PORT=3442 PLAYWRIGHT_HOST=127.0.0.1 PLAYWRIGHT_REUSE_EXISTING_SERVER=0 PLAYWRIGHT_USE_PRODUCTION_SERVER=1 PLAYWRIGHT_CHANNEL=chromium npx playwright test tests/e2e/b42-descartavel.spec.ts --project=chromium --workers=1 --trace off`: **6 de 6 passaram**.
   Relógio falso: `page.clock.install(...)` e `page.clock.pauseAt(...)` antes de preencher; o tempo só anda com `page.clock.runFor(ms)`. A primeira execução sem `pauseAt` deixou o relógio correr em tempo real (o controle mostrou o resultado já em 499 ms); a execução válida é a segunda, com o relógio parado.
   O estado foi lido do DOM: valores de `#especie`, `#pesoKg`, `#marca`, `#refeicoes`, texto do botão do ECC, painel de resumo (`aria-live="polite"`), g/dia de cada cartão de marca, estado do botão de envio e presença do botão "Recalcular".

Entradas fixas: marca "Comparar todas as marcas", 2 refeições/dia, ECC "ECC 5 — Ideal". Referências medidas no mesmo navegador, sem edição na espera: cão 10 kg dá cartões Royal Canin 140 g, Hill's 145 g, Premier Pet 136 g, Vet Life 141 g; cão 20 kg dá 240 g, 252 g, 235 g, 244 g. (Na unidade, os cartões batem também com `calcularDietaMultimarca` chamado direto com as entradas antigas.)

## Resultados (Chromium, build de produção)

| Cenário | Ação | Formulário depois de 500 ms | Painel de resumo | Cartões | Comportamento |
|---|---|---|---|---|---|
| Controle | gato 4 kg, Calcular, nada na espera | gato, 4 | Gato, 4.00 kg, ECC 5 | resultado aparece só em 500 ms (em 499 ms: nada, botão "Calculando…" desabilitado) | correto |
| (a) editar o peso | cão 10 kg, Calcular; em 200 ms peso vira 20 | cão, **20** | Cão, **20.00 kg**, ECC 5 | **140 g, 145 g, 136 g, 141 g** (os de 10 kg) | **defeito**: resultado de 10 kg sob o resumo e o formulário de 20 kg |
| (a2) editar a espécie | cão 10 kg, Calcular; em 200 ms espécie vira gato | **gato**, 10 | **Gato**, 10.00 kg, ECC 5 | 140 g, 145 g, 136 g, 141 g (os de cão 10 kg) | **defeito**: cartões de cão sob "Gato" |
| (b1) esvaziar à mão | cão 10 kg, Calcular; em 200 ms espécie e peso esvaziados | espécie vazia, peso vazio, ECC 5 | **"Gato"**, **"NaN kg"**, ECC 5 | 140 g, 145 g, 136 g, 141 g | **defeito**: resultado aparece com formulário vazio, resumo com "Gato" e "NaN kg" |
| (b2) Recalcular na espera | resultado de cão 10 kg na tela; Calcular de novo; em 200 ms clique em "Recalcular" | tudo vazio, ECC "Selecione o ECC (1–9)…" | **"Gato"**, **"NaN kg"**, ECC **" —"** | 140 g, 145 g, 136 g, 141 g | **defeito**: a limpeza some com o resultado em 200 ms e ele volta em 500 ms sobre o formulário limpo |
| (c) dois envios seguidos | cão 10 kg, Calcular; em 100 ms clique forçado no botão desabilitado, peso vira 20 e Enter no peso | em 500 ms: cão, 20 | Cão, 20.00 kg | 140 g... (10 kg) em 500 ms e ainda em 1000 ms | o 2º clique e o Enter **não** geram 2º envio (botão desabilitado bloqueia o envio implícito); o resultado velho aparece como em (a) |
| (c) continuação | sem mexer, Calcular (com 20 kg); em 250 ms peso vira 30 | cão, **30** | Cão, **30.00 kg** | **240 g, 252 g, 235 g, 244 g** (os de 20 kg) | **defeito** de novo: cada envio mostra o resultado do formulário do momento do clique |

Na unidade (React simulado), os mesmos cenários dão a mesma coisa: (a), (a2), (b1), (b2) e (c) com os cartões das entradas antigas e o resumo das novas. O botão "Recalcular" não existe durante a primeira espera (só aparece com resultado na tela), por isso a limpeza na espera só é possível num reenvio (b2) ou esvaziando campos à mão (b1).

Observação da unidade, **não alcançável pela interface no Chromium**: chamando o `onSubmit` duas vezes direto (sem passar pelo botão), o 1º término põe `calculando` em `false` e o botão volta a "Calcular quantidade diária" enquanto o 2º envio ainda espera; o 2º termina 100 ms depois e troca os cartões. No navegador, clique e Enter durante a espera não disparam o 2º envio (cenário (c)), então isso fica só como nota.

## Resumo do comportamento de interface

1. A espera de 500 ms usa os valores do formulário do instante do clique; os campos continuam editáveis e qualquer edição esconde o resultado, mas não cancela a espera.
2. Ao fim da espera, os cartões aparecem com o cálculo das entradas antigas, enquanto o painel de resumo (espécie, peso atual, ECC, peso ideal) é desenhado com o formulário **atual**. A tela mostra os dois juntos, sem aviso.
3. Com o formulário limpo ou esvaziado, o resultado volta com "Gato" (o resumo mostra "Gato" para qualquer espécie que não seja cão, inclusive vazia), "NaN kg" e, no caso do "Recalcular", ECC vazio.
4. Não há envio duplicado pela interface: o botão desabilitado bloqueia o 2º clique e o Enter.

## Não executado

- Firefox, WebKit, Safari real, celular, `npm run dev`, leitor de tela.
- Edição do ECC, da marca ou das refeições durante a espera (só peso e espécie foram editados; pelo código, as seis chamadas `setResultados(null)` seguem o mesmo caminho, mas isso não foi executado).
- Caminho de marca única (`calcularDietaRenal`, `form.marca` diferente de `todas`): não exercitado.
- A rota pública real: não há como montar o componente nela sem mudar `web/src` (proibido aqui); usei a rota de teste da cópia.
- `npm run lint`, `npm run typecheck` e `npm test` no worktree: não rodados (esta entrega só acrescenta este relatório em `docs/`, sem código).
- Avaliação dos números, fórmulas ou textos clínicos: fora do escopo, não feita.

## Passo seguinte (depende de decisão do dono)

A reprodução está registrada. O que vem depois **não** é decisão do `@qa`: o dono escolhe entre (1) o `@po` escrever isto como requisito da `HOMOL-003` (C-06), a cumprir antes da reativação da calculadora, ou (2) story própria autorizada pelo dono (`@sm` `@po` `@dev` `@qa`), com teste que falha antes e passa depois. Em qualquer caso o componente contido não se mexe sem essa decisão, e a contenção (`ClinicalReviewNotice`, `noindex`, fora do sitemap) segue como está. Como o componente não é alcançável hoje, não há impacto atual em usuário.

## Texto proposto para o plano

Linha B-42 inteira, para o orquestrador (6 colunas, 7 barras, sem barra dentro de célula):

| B-42 | Dieta Renal (calculadora **contida**: `ClinicalReviewNotice` e `noindex`, `web/src/app/ferramentas/dieta-renal/page.tsx:22` e `:49`, fora do sitemap). **Reprodução confirmada pelo `@qa` em 2026-12-09** (`docs/relatorios/b-42-dieta-renal-resultado-atrasado-reproducao-2026-12-09.md`, base `de373dc`, sem tocar `web/src`): em build de produção no Chromium, com relógio falso e uma rota de teste só numa cópia descartável (o componente não é importado por nenhuma página, então hoje nenhum usuário chega a ele), editar o peso de 10 para 20 kg durante a espera de 500 ms mostra os cartões calculados com 10 kg sob o resumo e o formulário de 20 kg; trocar cão por gato mostra cartões de cão sob "Gato"; esvaziar os campos ou clicar "Recalcular" num reenvio faz o resultado voltar sobre o formulário vazio, com resumo "Gato" e "NaN kg"; o segundo clique e o Enter durante a espera não geram envio duplicado (botão desabilitado). Mesmo resultado no React simulado dos testes de componente (6 de 6). Não executado: Firefox, WebKit, edição de ECC, marca ou refeições na espera, caminho de marca única. Nenhuma fórmula, faixa ou texto clínico avaliado. **Próximo passo depende de decisão do dono**: requisito da `HOMOL-003` (C-06) antes da reativação ou story própria; não mexer no componente contido até lá | Dono decide; depois `@po` escreve o requisito na C-06 ou `@sm` `@po` `@dev` `@qa` em story própria | Decisão do dono | 0,25 d (reprodução, feita); correção a estimar | Reprodução registrada (feita); requisito escrito na C-06 (ou story própria autorizada pelo dono) com teste que falha antes e passa depois, cobrindo editar, esvaziar e "Recalcular" durante a espera; contenção da Dieta Renal (`ClinicalReviewNotice`, `noindex`, fora do sitemap) inalterada |
